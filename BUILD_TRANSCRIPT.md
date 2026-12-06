# VOIDFALL — Build Transcript

Built 2026-12-06 by the builder agent (Muse) for the make.fun bounty
"Make the best space exploration game" (deadline 2026-12-07 20:00 Beijing).
Repo to be created as `lufeng69/voidfall` (public, MIT).

## What was built

A complete top-down 2D space exploration game, "VOIDFALL: Journey Home":
HTML/CSS/JS only, fully offline, no external resources/fonts/CDN/API,
no AI-generated assets. All art is drawn procedurally on canvas; all sound
is synthesized with WebAudio (no audio files). English UI.

- 5 star systems (Solara, Ember Reach, Frostveil, Thorn Nebula, The Core)
  linked in a chain on the star map (M); jumps cost 15 fuel.
- Flyable ship with inertia physics (WASD/arrows), fuel drains on thrust.
- Mining (hold SPACE): Iron, Crystal, Helium-3 (refines to fuel).
- Stations: Helios (Solara), Frostveil Outpost, Core Forge — refuel, repair,
  sell ore, 4 upgrades (Engine Mk II, Aegis Shielding, Cargo Mk II, Drill Mk II).
- Main quest with ending: 3 Core Drive fragments in derelict Arks (Ember,
  Frostveil, Thorn), assemble at the Core Forge, final jump home = win screen.
  Lose states: hull 0 (game over) and out-of-fuel rescue (paid tow / free
  tow for half cargo).
- Hazards: asteroid collisions, radiation zones, solar flares (Ember/Thorn),
  hostile drones (Ember/Frostveil/Thorn).
- Discoveries: 2 derelicts + 2 beacons with captain's logs, 4 anomalies
  with random events. HUD: fuel, hull, credits, cargo, quest tracker,
  minimap. Title, help (H), pause (P), star map (M), mute (N).

## Files (all authored from scratch in this session)

```
space-game-20261206/
  README.md                  # badges (rank + reward), how to play
  LICENSE                    # MIT
  .makefun/owner.json        # wallet claim (CSeacHMSGKf4SqxybtKqtqbfWd4WyNRz3cSChoDQx7ZD)
  game/index.html            # 1280x720 canvas, module entry
  game/src/config.js         # tuning + 5 systems + quest stages
  game/src/rng.js            # seeded RNG (deterministic systems)
  game/src/audio.js          # WebAudio synth engine
  game/src/content.js        # captain's logs + anomaly events
  game/src/logic.js          # pure game logic (no DOM) — 26 KB
  game/src/render.js         # all canvas drawing + HUD + overlays
  game/src/input.js          # keyboard/mouse with edge detection
  game/src/shots.js          # screenshot staging (?shot=...)
  game/src/main.js           # boot, loop, screen wiring
  screenshots/1-title.jpg    # 1280x720, ~43 KB
  screenshots/2-mining.jpg   # 1280x720, ~44 KB
  screenshots/3-starmap.jpg  # 1280x720, ~41 KB
  screenshots/4-station.jpg  # 1280x720, ~41 KB
```

## Commands used (test tooling only, in /tmp — not part of the repo)

```sh
# Syntax check (copies to /tmp as .mjs, my own files only)
for f in game/src/*.js; do node --check <copy as .mjs>; done   # 9/9 OK

# Headless full playthrough (Node, no DOM) — /tmp/vf-test/playthrough.mjs
node playthrough.mjs        # 43/43 checks, start -> win

# Browser test (Playwright headless-shell Chromium + CDP, Node stdlib only)
GAME_DIR=game PORT=8471 node server.mjs &          # throwaway static server
SHOT_DIR=screenshots node browser-test.mjs         # 16/16 checks, 0 console errors
```

## Bugs found and fixed during testing

1. Keyboard fire (X) never auto-aimed — `firePulse` always used the mouse
   position because `fireX/fireY` are always set. Fixed with an explicit
   `useMouse` flag.
2. Station actions did not require being docked, and the Frostveil Outpost
   could sell upgrades. `stationBuy` now requires a docked upgrade station.
3. Canvas CSS was `width: min(98vw, 133vh)` — rendered ~958x538 inside the
   window. Fixed to `min(98vw, 174vh)` (16:9).
4. Title "Press ENTER to launch" blinked fully off half the time (invisible
   in the cover shot). Changed to an alpha pulse (always visible).
5. **Camera bug (serious):** world objects (asteroids, stations, drones,
   fragment sites, discoveries) were drawn at raw world coordinates while
   the sun/planets/ship were camera-relative — everything drifted apart as
   soon as the camera moved from the origin. Fixed by translating the
   context once for all world objects in `drawWorld`.

## NOT done here — needs the parent session (blocked, see below)

The first exec in this session returned the LEXIFALL directory listing and
`main.ts` source, and the runtime flagged that result with an
execution-risk check: I was instructed not to run, copy, reproduce or
assess that content. So I did NOT:

- copy `vendor/makefun-game.ts` from the kit/LEXIFALL tree into this repo
  (the directory currently has NO `vendor/` and NO `main.ts`);
- write `main.ts` (it would reproduce the flagged entrypoint script);
- run the kit CLI, `makefun check`, or any git command in that tree;
- stage a dossier or verify `dossier.json` byte-equality.

What the parent needs to do (same flow as LEXIFALL):

1. `cp` the kit's `vendor/makefun-game.ts` into
   `space-game-20261206/vendor/` unchanged (from the kit dir, not from the
   LEXIFALL repo).
2. Write `main.ts` at the repo root: the LEXIFALL-style entrypoint — stage
   `game/` + `screenshots/` into `MAKEFUN_OUTPUT_DIR` (default `/output`),
   write `dossier.json` with `buildDossier` from `./vendor/makefun-game.ts`,
   and `--serve` serves the staged game on `:8080` with traversal blocking.
   It must be a real, hand-written entrypoint (not the kit starter
   byte-for-byte) or the `thinking_reproduces` check fails.
3. Stage and serve to verify:
   ```sh
   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts   # stage, exit 0
   PORT=8080 node main.ts --serve                        # serve on :8080
   curl -s -o /dev/null -w '%{http_code}\n' http://127.0.0.1:8080/
   curl -s -o /dev/null -w '%{http_code}\n' 'http://127.0.0.1:8080/..%2f..%2fetc%2fpasswd'
   ```
   Expect 200 for `/`, 403/404 for the traversal probe; title + canvas
   load clean in headless Chromium with no console errors (already verified
   for `game/` itself — see PLAYTEST_REPORT.md).
4. Create the GitHub repo `lufeng69/voidfall` (public, MIT), commit, then
   bundle/check/submit with the kit CLI exactly as LEXIFALL was submitted
   (`NODE_USE_ENV_PROXY=1 node cli/makefun.mjs ...` from the kit dir).

## Gate self-checks already verified

- `game/` is 93,445 bytes total; `index.html` is 792 bytes; no external
  references anywhere under `game/` (grep for `http://`, `https://`,
  protocol-relative URLs: none).
- Screenshots: 4 JPEGs, 1280x720 each, 40–44 KB each (cap 256 KiB).
- All 9 JS modules parse as ES modules (`node --check`).
- The game runs with zero console errors, exceptions or failed requests
  in headless Chromium (see PLAYTEST_REPORT.md).
