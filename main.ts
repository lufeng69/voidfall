// VOIDFALL — the hand-in entrypoint.
//
// Run it plain and it stages the entry: it copies game/ and screenshots/
// from this repository into the output directory and writes dossier.json
// there with the vendored make.fun dossier library. Run it with --serve
// and it stages first, then serves the staged game on :8080 for local
// play in a desktop browser.
//
//   node main.ts            stage only, then exit
//   node main.ts --serve    stage, then serve on http://127.0.0.1:8080
//   node main.ts --serve --port 8901
//
// The output directory is MAKEFUN_OUTPUT_DIR outside the grader, and
// /output inside it. Only the Node standard library is used, so the
// program runs as-is under Node 22 with no install and no network.

import { buildDossier } from './vendor/makefun-game.ts';
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { createServer } from 'node:http';
import { dirname, extname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

// The dossier caps the bounty hands buildDossier: the text budget, the
// screenshot count and size, and the game tree limits. They match the
// gate the scorer runs, so staging fails here exactly where it would
// fail there, instead of handing in something the scorer refuses.
const DOSSIER_CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
} as const;

const SERVE_DEFAULT_PORT = 8080;
const SERVE_HOST = '127.0.0.1';

// The two trees this repository hands in, relative to the repository root.
const HANDED_IN = ['game', 'screenshots'] as const;

function repositoryRoot(): string {
  return dirname(fileURLToPath(import.meta.url));
}

function outputRoot(): string {
  return resolve(process.env.MAKEFUN_OUTPUT_DIR ?? '/output');
}

// Copy one tree, files and directories alike, from src to dst. The
// destination is cleared first so a stale file from an earlier stage
// can never leak into a later one.
function copyTree(src: string, dst: string): number {
  rmSync(dst, { recursive: true, force: true });
  mkdirSync(dst, { recursive: true });
  let copied = 0;
  const walk = (from: string, to: string): void => {
    for (const entry of readdirSync(from, { withFileTypes: true })) {
      const fromPath = join(from, entry.name);
      const toPath = join(to, entry.name);
      if (entry.isDirectory()) {
        mkdirSync(toPath, { recursive: true });
        walk(fromPath, toPath);
      } else if (entry.isFile()) {
        copyFileSync(fromPath, toPath);
        copied += 1;
      }
      // Anything else (a symlink, a socket) is left behind: the
      // dossier refuses it anyway, so it never reaches the output.
    }
  };
  walk(src, dst);
  return copied;
}

// Stage the entry into outDir and write its dossier. Returns the paths
// that were produced, for the log line at the end of a plain run.
function stageEntry(outDir: string): { files: number; dossierBytes: number } {
  const root = repositoryRoot();
  mkdirSync(outDir, { recursive: true });
  let files = 0;
  for (const tree of HANDED_IN) {
    files += copyTree(join(root, tree), join(outDir, tree));
  }
  const dossier = buildDossier(outDir, DOSSIER_CAPS);
  writeFileSync(join(outDir, 'dossier.json'), dossier);
  return { files, dossierBytes: dossier.length };
}

function contentTypeFor(path: string): string {
  switch (extname(path).toLowerCase()) {
    case '.html':
      return 'text/html; charset=utf-8';
    case '.js':
    case '.mjs':
      return 'text/javascript; charset=utf-8';
    case '.css':
      return 'text/css; charset=utf-8';
    case '.json':
      return 'application/json; charset=utf-8';
    case '.png':
      return 'image/png';
    case '.jpg':
    case '.jpeg':
      return 'image/jpeg';
    default:
      return 'application/octet-stream';
  }
}

// Resolve a request path against the staged root and refuse anything
// that climbs out of it. Percent-decoding happens first, so an encoded
// "..%2f" is judged by where it actually points, not by how it looks.
function resolveInside(root: string, requestPath: string): string | null {
  let decoded: string;
  try {
    decoded = decodeURIComponent(requestPath);
  } catch {
    return null;
  }
  const target = resolve(root, '.' + decoded.replace(/\\/g, '/'));
  if (target !== root && !target.startsWith(root + sep)) {
    return null;
  }
  return target;
}

function serveStaged(outDir: string, port: number): void {
  const server = createServer((req, res) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.writeHead(405, { 'content-type': 'text/plain; charset=utf-8' });
      res.end('method not allowed\n');
      return;
    }
    const rawPath = (req.url ?? '/').split('?')[0].split('#')[0] || '/';
    const target = resolveInside(outDir, rawPath);
    if (target === null) {
      res.writeHead(403, { 'content-type': 'text/plain; charset=utf-8' });
      res.end('forbidden\n');
      return;
    }
    // The staged root holds game/, screenshots/ and dossier.json; the
    // game itself lives under game/, so the bare root sends a browser
    // straight there instead of a 404.
    if (target === outDir) {
      res.writeHead(302, { location: '/game/' });
      res.end();
      return;
    }
    let file = target;
    if (existsSync(file) && statSync(file).isDirectory()) {
      file = join(file, 'index.html');
    }
    if (!existsSync(file) || !statSync(file).isFile()) {
      res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' });
      res.end('not found\n');
      return;
    }
    res.writeHead(200, { 'content-type': contentTypeFor(file) });
    if (req.method === 'GET') {
      // One synchronous read per request: the staged files are small,
      // and this keeps the server to a single code path.
      res.end(readFileSync(file));
    } else {
      res.end();
    }
  });
  server.listen(port, SERVE_HOST, () => {
    console.log(`VOIDFALL staged at ${outDir}`);
    console.log(`Serving at http://${SERVE_HOST}:${port}/`);
  });
}

function readFlag(argv: string[], name: string): string | null {
  const at = argv.indexOf(name);
  if (at === -1 || at + 1 >= argv.length) {
    return null;
  }
  return argv[at + 1];
}

function main(argv: string[]): number {
  if (argv.includes('--help') || argv.includes('-h')) {
    console.log('usage: node main.ts [--serve [--port <n>]]');
    console.log('  (no flags)  stage game/ + screenshots/ and write dossier.json');
    console.log('  --serve     stage, then serve the staged game on :8080');
    return 0;
  }
  const outDir = outputRoot();
  const staged = stageEntry(outDir);
  console.log(
    `Staged ${staged.files} files to ${outDir} (dossier.json ${staged.dossierBytes} bytes).`,
  );
  if (!argv.includes('--serve')) {
    return 0;
  }
  const portText = readFlag(argv, '--port') ?? process.env.PORT;
  const port = portText === undefined ? SERVE_DEFAULT_PORT : Number(portText);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    console.error(`Bad port: ${portText}`);
    return 1;
  }
  serveStaged(outDir, port);
  return 0;
}

process.exitCode = main(process.argv.slice(2));
