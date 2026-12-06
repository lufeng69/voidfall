// VOIDFALL renderer — every pixel is drawn procedurally on canvas.
// No images, no fonts, no external assets. The renderer only reads state.

import { VIEW_W, VIEW_H, WORLD_SIZE, SHIP, MINING, ECONOMY, systemById } from './config.js';
import { mulberry32, hashString } from './rng.js';
import { questStage, cargoCount, cargoCap, refuelCost, repairCost, sellValue } from './logic.js';

const TAU = Math.PI * 2;

// Per-system background decor, generated once and cached.
const decorCache = {};
function decorFor(systemId) {
  if (decorCache[systemId]) return decorCache[systemId];
  const rng = mulberry32(hashString('decor:' + systemId));
  const stars = [];
  for (let layer = 0; layer < 3; layer++) {
    const arr = [];
    for (let i = 0; i < 90 - layer * 20; i++) {
      arr.push({ x: rng() * VIEW_W, y: rng() * VIEW_H, r: 0.6 + rng() * (1.4 - layer * 0.3), tw: rng() * TAU });
    }
    stars.push(arr);
  }
  const nebulae = [];
  const def = systemById(systemId);
  for (let i = 0; i < 6; i++) {
    nebulae.push({
      x: rng() * WORLD_SIZE, y: rng() * WORLD_SIZE,
      r: 380 + rng() * 420,
      hue: (def.hue + Math.floor(rng() * 60) - 30 + 360) % 360,
      a: 0.05 + rng() * 0.07,
    });
  }
  const decor = { stars, nebulae };
  decorCache[systemId] = decor;
  return decor;
}

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function panel(ctx, x, y, w, h, alpha) {
  ctx.fillStyle = `rgba(8, 12, 24, ${alpha === undefined ? 0.82 : alpha})`;
  rr(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(140, 180, 255, 0.35)';
  ctx.lineWidth = 1;
  ctx.stroke();
}

function drawAsteroid(ctx, a, time) {
  ctx.save();
  ctx.translate(a.x, a.y);
  ctx.rotate(a.rot);
  ctx.beginPath();
  const n = a.verts.length;
  for (let i = 0; i < n; i++) {
    const ang = (i / n) * TAU;
    const r = a.r * a.verts[i];
    if (i === 0) ctx.moveTo(Math.cos(ang) * r, Math.sin(ang) * r);
    else ctx.lineTo(Math.cos(ang) * r, Math.sin(ang) * r);
  }
  ctx.closePath();
  if (a.depleted) {
    ctx.fillStyle = '#3a3f4a';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.15)';
    ctx.stroke();
  } else if (a.type === 'iron') {
    ctx.fillStyle = '#8b909c';
    ctx.fill();
    ctx.strokeStyle = '#5c616c';
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.beginPath();
    ctx.arc(-a.r * 0.25, -a.r * 0.3, a.r * 0.28, 0, TAU);
    ctx.fill();
  } else if (a.type === 'crystal') {
    ctx.fillStyle = '#4d8fb5';
    ctx.fill();
    ctx.strokeStyle = '#7fd4ff';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = 'rgba(160, 225, 255, 0.5)';
    ctx.beginPath();
    ctx.moveTo(0, -a.r * 0.7);
    ctx.lineTo(a.r * 0.4, 0);
    ctx.lineTo(0, a.r * 0.7);
    ctx.lineTo(-a.r * 0.4, 0);
    ctx.closePath();
    ctx.fill();
  } else {
    ctx.fillStyle = '#a8873c';
    ctx.fill();
    ctx.strokeStyle = '#ffe27a';
    ctx.stroke();
    ctx.fillStyle = 'rgba(255, 226, 122, 0.55)';
    ctx.beginPath();
    ctx.arc(a.r * 0.2, -a.r * 0.15, a.r * 0.22, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
  if (!a.depleted && a.amount > 0) {
    // Tiny resource pips under the rock.
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    for (let i = 0; i < a.amount; i++) {
      ctx.beginPath();
      ctx.arc(a.x - (a.amount - 1) * 4 + i * 8, a.y + a.r + 8, 2, 0, TAU);
      ctx.fill();
    }
  }
}

function drawShip(ctx, state, time) {
  const s = state.ship;
  ctx.save();
  ctx.translate(s.x, s.y);
  // Engine flame.
  if (s.thrusting) {
    const flick = 16 + Math.random() * 14;
    ctx.beginPath();
    ctx.moveTo(-12, 7);
    ctx.lineTo(-12 - flick, 0);
    ctx.lineTo(-12, -7);
    ctx.closePath();
    ctx.fillStyle = 'rgba(255, 170, 60, 0.9)';
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-12, 4);
    ctx.lineTo(-12 - flick * 0.55, 0);
    ctx.lineTo(-12, -4);
    ctx.closePath();
    ctx.fillStyle = 'rgba(255, 240, 160, 0.95)';
    ctx.fill();
  }
  ctx.rotate(s.angle);
  // Hull.
  ctx.beginPath();
  ctx.moveTo(20, 0);
  ctx.lineTo(-12, -11);
  ctx.lineTo(-7, 0);
  ctx.lineTo(-12, 11);
  ctx.closePath();
  const grad = ctx.createLinearGradient(-12, 0, 20, 0);
  grad.addColorStop(0, '#7fa8d8');
  grad.addColorStop(1, '#dfeefc');
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.strokeStyle = '#2c4a6b';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  // Cockpit.
  ctx.beginPath();
  ctx.arc(6, 0, 4.5, 0, TAU);
  ctx.fillStyle = '#17324a';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(6, 0, 2.5, 0, TAU);
  ctx.fillStyle = '#7fd4ff';
  ctx.fill();
  ctx.restore();
  // Invulnerability shimmer.
  if (s.invuln > 0 && Math.floor(time * 10) % 2 === 0) {
    ctx.beginPath();
    ctx.arc(s.x, s.y, 24, 0, TAU);
    ctx.strokeStyle = 'rgba(127, 212, 255, 0.7)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  // Mining laser.
  if (state.mining && state.mining.asteroid) {
    const a = state.mining.asteroid;
    const col = a.type === 'iron' ? '#e8e8e8' : a.type === 'crystal' ? '#7fd4ff' : '#ffe27a';
    ctx.strokeStyle = col;
    ctx.lineWidth = 2 + Math.random() * 1.5;
    ctx.beginPath();
    ctx.moveTo(s.x, s.y);
    const jx = (Math.random() - 0.5) * 6;
    const jy = (Math.random() - 0.5) * 6;
    ctx.lineTo(a.x + jx, a.y + jy);
    ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(a.x, a.y, 3 + Math.random() * 3, 0, TAU);
    ctx.fill();
  }
}

function drawStation(ctx, st, time) {
  const pulse = 0.6 + Math.sin(time * 2) * 0.25;
  ctx.save();
  ctx.translate(st.x, st.y);
  // Docking ring.
  ctx.beginPath();
  ctx.arc(0, 0, 130, 0, TAU);
  ctx.strokeStyle = `rgba(110, 255, 170, ${0.25 + pulse * 0.2})`;
  ctx.setLineDash([10, 8]);
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.setLineDash([]);
  // Rotating outer ring.
  ctx.rotate(time * 0.15);
  ctx.beginPath();
  ctx.arc(0, 0, 58, 0, TAU);
  ctx.strokeStyle = '#9fb6d8';
  ctx.lineWidth = 8;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, 58, 0, TAU);
  ctx.strokeStyle = '#dfeefc';
  ctx.lineWidth = 2;
  ctx.stroke();
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * 58, Math.sin(a) * 58, 5, 0, TAU);
    ctx.fillStyle = '#6effaa';
    ctx.fill();
  }
  ctx.rotate(-time * 0.15);
  // Hub.
  ctx.beginPath();
  ctx.arc(0, 0, 26, 0, TAU);
  ctx.fillStyle = '#c8d8ea';
  ctx.fill();
  ctx.strokeStyle = '#2c4a6b';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, 12, 0, TAU);
  ctx.fillStyle = '#17324a';
  ctx.fill();
  ctx.fillStyle = '#7fd4ff';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('◈', 0, 4);
  ctx.restore();
  // Label.
  ctx.fillStyle = 'rgba(220, 240, 255, 0.9)';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(st.name, st.x, st.y - 148);
  ctx.fillStyle = 'rgba(160, 200, 240, 0.75)';
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillText('Press E to dock', st.x, st.y - 132);
}

function drawFragmentSite(ctx, site, state, time) {
  const pulse = 0.5 + Math.sin(time * 3) * 0.3;
  ctx.save();
  ctx.translate(site.x, site.y);
  // Beacon ring.
  ctx.beginPath();
  ctx.arc(0, 0, 90 + Math.sin(time * 2) * 6, 0, TAU);
  ctx.strokeStyle = `rgba(255, 215, 106, ${pulse})`;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, 150, 0, TAU);
  ctx.strokeStyle = 'rgba(255, 215, 106, 0.25)';
  ctx.setLineDash([6, 10]);
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.setLineDash([]);
  // Broken Ark hull.
  ctx.rotate(0.5);
  ctx.beginPath();
  ctx.moveTo(-46, -14);
  ctx.lineTo(10, -20);
  ctx.lineTo(48, 0);
  ctx.lineTo(8, 18);
  ctx.lineTo(-40, 12);
  ctx.closePath();
  ctx.fillStyle = '#5a5148';
  ctx.fill();
  ctx.strokeStyle = '#ffd76a';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-46, -14);
  ctx.lineTo(-58, -26);
  ctx.lineTo(-30, -8);
  ctx.closePath();
  ctx.fillStyle = '#3d3833';
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#ffd76a';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('◆ ' + site.site + ' — hold E to extract', site.x, site.y - 168);
  // Extraction progress ring.
  if (state.extracting && state.extracting.site === site) {
    ctx.beginPath();
    ctx.arc(site.x, site.y, 110, -Math.PI / 2, -Math.PI / 2 + TAU * state.extracting.progress);
    ctx.strokeStyle = '#ffd76a';
    ctx.lineWidth = 6;
    ctx.stroke();
  }
}

function drawDiscovery(ctx, disc, time) {
  const found = disc.found;
  const bob = Math.sin(time * 1.5 + disc.x) * 4;
  ctx.save();
  ctx.translate(disc.x, disc.y + bob);
  ctx.beginPath();
  ctx.arc(0, 0, 26, 0, TAU);
  ctx.strokeStyle = found ? 'rgba(140, 180, 255, 0.35)' : `rgba(255, 215, 106, ${0.6 + Math.sin(time * 3) * 0.25})`;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = found ? 'rgba(140,180,255,0.5)' : '#ffd76a';
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(found ? '✓' : '?', 0, 6);
  ctx.restore();
  ctx.fillStyle = 'rgba(220, 235, 255, 0.85)';
  ctx.font = '12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(disc.name, disc.x, disc.y + 44 + bob);
}

function drawDrone(ctx, d, time) {
  ctx.save();
  ctx.translate(d.x, d.y);
  ctx.rotate(d.angle);
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU;
    if (i === 0) ctx.moveTo(Math.cos(a) * 16, Math.sin(a) * 16);
    else ctx.lineTo(Math.cos(a) * 16, Math.sin(a) * 16);
  }
  ctx.closePath();
  ctx.fillStyle = '#7a2430';
  ctx.fill();
  ctx.strokeStyle = '#ff5a3c';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, 5, 0, TAU);
  ctx.fillStyle = '#ff2e4d';
  ctx.fill();
  ctx.restore();
  // HP pips.
  ctx.fillStyle = '#ff5a3c';
  for (let i = 0; i < d.hp; i++) {
    ctx.fillRect(d.x - 12 + i * 9, d.y - 28, 7, 3);
  }
}

function drawWorld(ctx, state, view) {
  const sys = state.systems[state.systemId];
  const def = sys.def;
  const time = view.time !== undefined ? view.time : state.time;
  const decor = decorFor(state.systemId);
  const camX = view.camX;
  const camY = view.camY;

  // Deep-space backdrop.
  const bg = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  bg.addColorStop(0, `hsl(${def.hue}, 45%, 7%)`);
  bg.addColorStop(1, `hsl(${(def.hue + 40) % 360}, 50%, 4%)`);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  // Nebulae (world-anchored, faint).
  for (const n of decor.nebulae) {
    const sx = n.x - camX;
    const sy = n.y - camY;
    if (sx < -n.r || sx > VIEW_W + n.r || sy < -n.r || sy > VIEW_H + n.r) continue;
    const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, n.r);
    g.addColorStop(0, `hsla(${n.hue}, 70%, 55%, ${n.a})`);
    g.addColorStop(1, 'hsla(0, 0%, 0%, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(sx - n.r, sy - n.r, n.r * 2, n.r * 2);
  }

  // Starfield (screen-space, three parallax layers).
  for (let layer = 0; layer < 3; layer++) {
    const par = 0.12 + layer * 0.14;
    for (const st of decor.stars[layer]) {
      const x = (((st.x - camX * par) % VIEW_W) + VIEW_W) % VIEW_W;
      const y = (((st.y - camY * par) % VIEW_H) + VIEW_H) % VIEW_H;
      const a = 0.35 + 0.4 * Math.abs(Math.sin(time * 0.8 + st.tw));
      ctx.fillStyle = `rgba(255, 255, 255, ${a})`;
      ctx.beginPath();
      ctx.arc(x, y, st.r, 0, TAU);
      ctx.fill();
    }
  }

  // Sun.
  const sun = def.sun;
  const sunX = sun.x - camX;
  const sunY = sun.y - camY;
  const glow = ctx.createRadialGradient(sunX, sunY, 0, sunX, sunY, sun.r * 3.2);
  glow.addColorStop(0, sun.color);
  glow.addColorStop(0.35, sun.color + '55');
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(sunX - sun.r * 3.2, sunY - sun.r * 3.2, sun.r * 6.4, sun.r * 6.4);
  ctx.beginPath();
  ctx.arc(sunX, sunY, sun.r, 0, TAU);
  ctx.fillStyle = sun.color;
  ctx.fill();

  // Planets.
  for (const p of def.planets) {
    const px = p.x - camX;
    const py = p.y - camY;
    const g = ctx.createRadialGradient(px - p.r * 0.35, py - p.r * 0.35, p.r * 0.1, px, py, p.r);
    g.addColorStop(0, p.color);
    g.addColorStop(1, '#0a0e18');
    ctx.beginPath();
    ctx.arc(px, py, p.r, 0, TAU);
    ctx.fillStyle = g;
    ctx.fill();
    if (p.ring) {
      ctx.beginPath();
      ctx.ellipse(px, py, p.r * 1.7, p.r * 0.42, -0.35, 0, TAU);
      ctx.strokeStyle = 'rgba(200, 210, 230, 0.5)';
      ctx.lineWidth = 3;
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(220, 235, 255, 0.8)';
    ctx.font = '12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(p.name, px, py + p.r + 18);
  }

  // Radiation zones.
  for (const z of def.radiation) {
    const zx = z.x - camX;
    const zy = z.y - camY;
    const g = ctx.createRadialGradient(zx, zy, 0, zx, zy, z.r);
    g.addColorStop(0, 'rgba(190, 60, 220, 0.16)');
    g.addColorStop(1, 'rgba(190, 60, 220, 0.02)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(zx, zy, z.r, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = 'rgba(220, 120, 255, 0.4)';
    ctx.setLineDash([8, 8]);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(zx, zy, z.r, 0, TAU);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = 'rgba(230, 160, 255, 0.8)';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('☢ RADIATION', zx, zy - z.r + 20);
  }

  // Anomalies.
  for (const an of sys.anomalies) {
    if (an.triggered) continue;
    const ax = an.x - camX;
    const ay = an.y - camY;
    const pulse = 0.5 + Math.sin(time * 2.5) * 0.3;
    ctx.beginPath();
    ctx.arc(ax, ay, 18 + Math.sin(time * 2.5) * 3, 0, TAU);
    ctx.strokeStyle = `rgba(180, 140, 255, ${pulse})`;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#c9a7ff';
    ctx.font = 'bold 16px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('?', ax, ay + 6);
  }

  // World objects live in world coordinates: translate the context once so
  // asteroids, stations, drones, pickups, projectiles, particles and the
  // ship all render relative to the camera.
  ctx.save();
  ctx.translate(-camX, -camY);
  if (def.station) drawStation(ctx, def.station, time);
  if (sys.fragmentSite && !sys.fragmentSite.found) drawFragmentSite(ctx, sys.fragmentSite, state, time);
  for (const disc of sys.discoveries) drawDiscovery(ctx, disc, time);
  for (const a of sys.asteroids) drawAsteroid(ctx, a, time);
  for (const d of sys.drones) drawDrone(ctx, d, time);
  for (const p of sys.pickups) {
    const px = p.x;
    const py = p.y;
    ctx.beginPath();
    ctx.arc(px, py, 9, 0, TAU);
    ctx.fillStyle = '#ffe27a';
    ctx.fill();
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = '#7a5c00';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('F', px, py + 4);
  }

  // Projectiles.
  for (const p of state.projectiles) {
    const px = p.x;
    const py = p.y;
    ctx.beginPath();
    ctx.arc(px, py, p.from === 'player' ? 4 : 5, 0, TAU);
    ctx.fillStyle = p.from === 'player' ? '#7fd4ff' : '#ff5a3c';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(px, py, p.from === 'player' ? 8 : 10, 0, TAU);
    ctx.fillStyle = p.from === 'player' ? 'rgba(127,212,255,0.25)' : 'rgba(255,90,60,0.25)';
    ctx.fill();
  }

  // Particles.
  for (const pt of state.particles) {
    ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
    ctx.fillStyle = pt.color;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, pt.size, 0, TAU);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Ship.
  drawShip(ctx, state, time);
  ctx.restore();

  // Radiation warning tint.
  if (state.inRadiation) {
    const g = ctx.createRadialGradient(VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.3, VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.75);
    g.addColorStop(0, 'rgba(190,60,220,0)');
    g.addColorStop(1, 'rgba(190,60,220,0.28)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }

  // Solar flare warning banner.
  if (sys.flare && sys.flare.phase === 'warning') {
    ctx.fillStyle = 'rgba(255, 80, 40, 0.85)';
    rr(ctx, VIEW_W / 2 - 260, 56, 520, 34, 8);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 16px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`⚠ SOLAR FLARE IN ${Math.ceil(sys.flare.t)}s — DOCK OR BRACE ⚠`, VIEW_W / 2, 79);
  }
}

function drawBar(ctx, x, y, w, h, frac, color, label, text) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  rr(ctx, x, y, w, h, 5);
  ctx.fill();
  ctx.fillStyle = color;
  rr(ctx, x + 1, y + 1, Math.max(0, (w - 2) * Math.min(1, Math.max(0, frac))), h - 2, 4);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(label, x + 6, y + h - 4);
  if (text) {
    ctx.textAlign = 'right';
    ctx.fillText(text, x + w - 6, y + h - 4);
  }
}

function drawMinimap(ctx, state) {
  const size = 168;
  const x0 = VIEW_W - size - 12;
  const y0 = 12;
  panel(ctx, x0, y0, size, size + 18, 0.7);
  const scale = size / WORLD_SIZE;
  const sys = state.systems[state.systemId];
  const def = sys.def;
  // Sun.
  ctx.beginPath();
  ctx.arc(x0 + def.sun.x * scale, y0 + def.sun.y * scale, 4, 0, TAU);
  ctx.fillStyle = def.sun.color;
  ctx.fill();
  // Radiation.
  for (const z of def.radiation) {
    ctx.beginPath();
    ctx.arc(x0 + z.x * scale, y0 + z.y * scale, Math.max(3, z.r * scale), 0, TAU);
    ctx.strokeStyle = 'rgba(220,120,255,0.6)';
    ctx.stroke();
  }
  // Asteroids.
  ctx.fillStyle = 'rgba(200,200,210,0.7)';
  for (const a of sys.asteroids) {
    if (a.depleted) continue;
    ctx.fillRect(x0 + a.x * scale - 1, y0 + a.y * scale - 1, 2, 2);
  }
  // Fragment site.
  if (sys.fragmentSite && !sys.fragmentSite.found) {
    ctx.fillStyle = '#ffd76a';
    ctx.beginPath();
    ctx.arc(x0 + sys.fragmentSite.x * scale, y0 + sys.fragmentSite.y * scale, 4, 0, TAU);
    ctx.fill();
  }
  // Station.
  if (def.station) {
    ctx.fillStyle = '#6effaa';
    ctx.fillRect(x0 + def.station.x * scale - 3, y0 + def.station.y * scale - 3, 6, 6);
  }
  // Drones.
  ctx.fillStyle = '#ff5a3c';
  for (const d of sys.drones) {
    ctx.beginPath();
    ctx.arc(x0 + d.x * scale, y0 + d.y * scale, 2.5, 0, TAU);
    ctx.fill();
  }
  // Ship.
  const s = state.ship;
  ctx.save();
  ctx.translate(x0 + s.x * scale, y0 + s.y * scale);
  ctx.rotate(s.angle);
  ctx.beginPath();
  ctx.moveTo(6, 0);
  ctx.lineTo(-4, -4);
  ctx.lineTo(-4, 4);
  ctx.closePath();
  ctx.fillStyle = '#fff';
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = 'rgba(220,235,255,0.85)';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(def.name, x0 + size / 2, y0 + size + 13);
}

function drawHUD(ctx, state) {
  const def = systemById(state.systemId);
  // Quest tracker, top-left.
  const q = questStage(state);
  panel(ctx, 12, 12, 330, 74, 0.78);
  ctx.fillStyle = '#ffd76a';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('◆ QUEST', 24, 32);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText(q.title, 24, 54);
  ctx.fillStyle = 'rgba(200,215,240,0.85)';
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillText(q.hint, 24, 74);
  if (q.progress) {
    ctx.fillStyle = '#ffd76a';
    ctx.textAlign = 'right';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.fillText(`${q.progress.have}/${q.progress.need}`, 330, 32);
  }

  // System name + clock, top-center.
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(def.name, VIEW_W / 2, 32);
  ctx.fillStyle = 'rgba(200,215,240,0.85)';
  ctx.font = '12px system-ui, sans-serif';
  const mins = Math.floor(state.time / 60);
  const secs = Math.floor(state.time % 60);
  ctx.fillText(`${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}   ·   Score ${state.score}`, VIEW_W / 2, 50);

  drawMinimap(ctx, state);

  // Fuel + hull, bottom-left.
  const fuelLow = state.ship.fuel < 20;
  drawBar(ctx, 12, VIEW_H - 58, 230, 20, state.ship.fuel / state.ship.maxFuel,
    fuelLow && Math.floor(state.time * 3) % 2 === 0 ? '#ff5a3c' : '#ffc93c',
    'FUEL', `${Math.ceil(state.ship.fuel)}`);
  drawBar(ctx, 12, VIEW_H - 32, 230, 20, state.ship.hull / state.ship.maxHull,
    state.ship.hull / state.ship.maxHull > 0.5 ? '#5ad68a' : state.ship.hull / state.ship.maxHull > 0.25 ? '#ffc93c' : '#ff5a3c',
    'HULL', `${Math.ceil(state.ship.hull)}`);

  // Credits, cargo, fragments, bottom-right.
  panel(ctx, VIEW_W - 252, VIEW_H - 58, 240, 46, 0.78);
  ctx.fillStyle = '#ffd76a';
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`◈ ${state.credits} cr`, VIEW_W - 240, VIEW_H - 40);
  ctx.fillStyle = '#fff';
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillText(`▣ Iron ${state.cargo.iron}   ◆ Crystal ${state.cargo.crystal}  (${cargoCount(state)}/${cargoCap(state)})`,
    VIEW_W - 240, VIEW_H - 22);
  // Fragment diamonds.
  for (let i = 0; i < 3; i++) {
    const fx = VIEW_W - 52 + i * 18;
    const fy = VIEW_H - 44;
    ctx.beginPath();
    ctx.moveTo(fx, fy - 7);
    ctx.lineTo(fx + 6, fy);
    ctx.lineTo(fx, fy + 7);
    ctx.lineTo(fx - 6, fy);
    ctx.closePath();
    ctx.fillStyle = state.fragments[i] ? '#ffd76a' : 'rgba(255,255,255,0.18)';
    ctx.fill();
    ctx.strokeStyle = '#ffd76a';
    ctx.stroke();
  }

  // Controls hint.
  ctx.fillStyle = 'rgba(200,215,240,0.6)';
  ctx.font = '11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('WASD fly · SPACE mine · Click / X fire · E interact · M star map · H help · P pause', VIEW_W / 2, VIEW_H - 10);

  // Toasts.
  let ty = VIEW_H - 108;
  for (let i = state.toasts.length - 1; i >= 0; i--) {
    const t = state.toasts[i];
    ctx.globalAlpha = Math.min(1, t.t);
    ctx.fillStyle = 'rgba(8,12,24,0.85)';
    const w = ctx.measureText(t.text).width + 28;
    rr(ctx, VIEW_W / 2 - w / 2, ty - 20, w, 26, 8);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = '13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(t.text, VIEW_W / 2, ty - 2);
    ctx.globalAlpha = 1;
    ty -= 32;
  }
}

// ---- Overlays ----

function drawTitle(ctx, state, t) {
  ctx.fillStyle = 'rgba(4, 8, 18, 0.55)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd76a';
  ctx.font = 'bold 84px system-ui, sans-serif';
  ctx.fillText('VOIDFALL', VIEW_W / 2, 240);
  ctx.fillStyle = '#fff';
  ctx.font = '28px system-ui, sans-serif';
  ctx.fillText('— Journey Home —', VIEW_W / 2, 285);
  ctx.fillStyle = 'rgba(200, 220, 245, 0.9)';
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillText('Your drive is shattered across three dead Arks. Find the fragments,', VIEW_W / 2, 340);
  ctx.fillText('rebuild the Core Drive at the Forge, and jump home.', VIEW_W / 2, 364);
  ctx.fillStyle = '#7fd4ff';
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillText('5 star systems  ·  mine, trade, upgrade  ·  dodge flares, drones and radiation', VIEW_W / 2, 408);
  ctx.fillStyle = 'rgba(200, 220, 245, 0.75)';
  ctx.font = '14px system-ui, sans-serif';
  ctx.fillText('WASD / arrows — fly      SPACE — mine      Click / X — fire      E — interact', VIEW_W / 2, 452);
  ctx.fillText('M — star map      H — help      P — pause      M — mute sound', VIEW_W / 2, 476);
  ctx.globalAlpha = 0.6 + 0.4 * Math.abs(Math.sin(t * 2));
  ctx.fillStyle = '#ffd76a';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText('Press ENTER to launch', VIEW_W / 2, 548);
  ctx.globalAlpha = 1;
  if (state.bestScore) {
    ctx.fillStyle = 'rgba(200,220,245,0.7)';
    ctx.font = '14px system-ui, sans-serif';
    ctx.fillText(`Best score: ${state.bestScore}`, VIEW_W / 2, 592);
  }
}

function drawHelp(ctx) {
  ctx.fillStyle = 'rgba(4, 8, 18, 0.72)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  panel(ctx, VIEW_W / 2 - 330, 90, 660, 540, 0.95);
  ctx.fillStyle = '#ffd76a';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('HOW TO PLAY', VIEW_W / 2, 130);
  const rows = [
    ['WASD / Arrows', 'Thrust (uses fuel)'],
    ['SPACE (hold)', 'Mine the nearest asteroid'],
    ['Click / X', 'Fire pulse cannon (X auto-aims)'],
    ['E', 'Dock at a station / extract a fragment'],
    ['M', 'Star map — jump between systems (15 fuel)'],
    ['H', 'This help screen'],
    ['P', 'Pause'],
    ['N', 'Mute / unmute sound'],
  ];
  ctx.font = '15px system-ui, sans-serif';
  let y = 170;
  for (const [k, v] of rows) {
    ctx.fillStyle = '#7fd4ff';
    ctx.textAlign = 'left';
    ctx.fillText(k, VIEW_W / 2 - 290, y);
    ctx.fillStyle = '#fff';
    ctx.fillText(v, VIEW_W / 2 - 130, y);
    y += 30;
  }
  ctx.fillStyle = '#ffd76a';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('THE GOAL', VIEW_W / 2 - 290, y + 10);
  ctx.fillStyle = '#fff';
  ctx.font = '14px system-ui, sans-serif';
  const goal = [
    '1. Mine Iron in Solara, sell it, upgrade your ship.',
    '2. Recover the 3 Core Drive fragments — one Ark each in',
    '    Ember Reach, Frostveil and Thorn Nebula.',
    '3. Dock at the Core Forge, assemble the Drive, jump home.',
    '',
    'Helium-3 refines straight into fuel. Watch for solar flares,',
    'radiation zones and drones. Out of fuel? A rescue tug can',
    'tow you — for a price.',
  ];
  let gy = y + 36;
  for (const line of goal) {
    ctx.fillText(line, VIEW_W / 2 - 290, gy);
    gy += 22;
  }
  ctx.fillStyle = 'rgba(200,220,245,0.75)';
  ctx.font = '13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Press H or Esc to close', VIEW_W / 2, 600);
}

export function starMapNodes(state) {
  // Fixed node positions on the 1280x720 canvas.
  const nodes = [
    { id: 'solara', x: 250, y: 440 },
    { id: 'ember', x: 430, y: 320 },
    { id: 'frostveil', x: 600, y: 400 },
    { id: 'thorn', x: 770, y: 280 },
    { id: 'core', x: 940, y: 360 },
  ];
  if (state.assembled) nodes.push({ id: 'home', x: 1060, y: 180 });
  return nodes;
}

function drawStarMap(ctx, state, selected) {
  ctx.fillStyle = 'rgba(4, 8, 18, 0.78)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  panel(ctx, 90, 60, 1100, 600, 0.95);
  ctx.fillStyle = '#ffd76a';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('★ STAR MAP ★', VIEW_W / 2, 100);
  const nodes = starMapNodes(state);
  const byId = {};
  for (const n of nodes) byId[n.id] = n;
  // Links.
  ctx.strokeStyle = 'rgba(140, 180, 255, 0.45)';
  ctx.lineWidth = 2;
  const links = [['solara', 'ember'], ['ember', 'frostveil'], ['frostveil', 'thorn'], ['thorn', 'core']];
  for (const [a, b] of links) {
    ctx.beginPath();
    ctx.moveTo(byId[a].x, byId[a].y);
    ctx.lineTo(byId[b].x, byId[b].y);
    ctx.stroke();
  }
  if (state.assembled) {
    ctx.strokeStyle = 'rgba(255, 215, 106, 0.7)';
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.moveTo(byId.core.x, byId.core.y);
    ctx.lineTo(byId.home.x, byId.home.y);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  // Nodes.
  for (const n of nodes) {
    const isCurrent = n.id === state.systemId;
    const isSelected = n.id === selected;
    const name = n.id === 'home' ? 'HOME' : systemById(n.id).name.toUpperCase();
    ctx.beginPath();
    ctx.arc(n.x, n.y, isSelected ? 30 : 24, 0, TAU);
    ctx.fillStyle = n.id === 'home' ? '#1d3a24' : `hsl(${n.id === 'home' ? 150 : systemById(n.id).hue}, 55%, 22%)`;
    ctx.fill();
    ctx.strokeStyle = isCurrent ? '#6effaa' : isSelected ? '#ffd76a' : 'rgba(180,200,240,0.6)';
    ctx.lineWidth = isCurrent || isSelected ? 3.5 : 2;
    ctx.stroke();
    ctx.fillStyle = '#ffd76a';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('✦', n.x, n.y + 5);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.fillText(name, n.x, n.y + 46);
    if (isCurrent) {
      ctx.fillStyle = '#6effaa';
      ctx.font = '11px system-ui, sans-serif';
      ctx.fillText('YOU ARE HERE', n.x, n.y - 40);
    }
    if (n.id !== 'home' && systemById(n.id).fragment) {
      const got = state.fragments[['ember', 'frostveil', 'thorn'].indexOf(n.id)];
      ctx.fillStyle = got ? '#6effaa' : '#ffd76a';
      ctx.font = '11px system-ui, sans-serif';
      ctx.fillText(got ? '◆ Fragment recovered' : '◆ Fragment here', n.x, n.y + 62);
    }
  }
  // Info line.
  const sel = selected === 'home' ? null : systemById(selected);
  ctx.fillStyle = '#fff';
  ctx.font = '15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  if (selected === 'home') {
    ctx.fillText('HOME — the final jump. The long way back to Earth.', VIEW_W / 2, 540);
  } else if (sel) {
    ctx.fillText(`${sel.name} — ${sel.tagline}`, VIEW_W / 2, 540);
  }
  ctx.fillStyle = '#7fd4ff';
  ctx.font = '14px system-ui, sans-serif';
  const cur = systemById(state.systemId);
  const canJump = selected !== state.systemId && (cur.links.includes(selected) || selected === 'home');
  ctx.fillText(
    canJump ? `Press J or ENTER to jump  ·  costs ${ECONOMY.jumpFuel} fuel  ·  you have ${Math.floor(state.ship.fuel)}`
      : selected === state.systemId ? 'You are here — pick a linked system (click or arrow keys).'
      : 'That system is not linked to your current one — travel through the chain.',
    VIEW_W / 2, 568,
  );
  ctx.fillStyle = 'rgba(200,220,245,0.75)';
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillText('M or Esc to close the map', VIEW_W / 2, 600);
}

export function stationMenuRows(state) {
  const st = state.docked;
  const rows = [];
  let y = 216;
  const step = 46;
  rows.push({ action: 'refuel', label: `Refuel to full`, detail: `${refuelCost(state)} cr`, y });
  y += step;
  rows.push({ action: 'repair', label: `Repair hull to full`, detail: `${repairCost(state)} cr`, y });
  y += step;
  rows.push({ action: 'sell', label: `Sell all cargo`, detail: `+${sellValue(state)} cr`, y });
  y += step;
  if (st && st.upgrades) {
    for (const u of ['engine', 'shield', 'cargo', 'drill']) {
      const def = { engine: 'Engine Mk II', shield: 'Aegis Shielding', cargo: 'Cargo Hold Mk II', drill: 'Drill Mk II' }[u];
      const cost = { engine: 120, shield: 150, cargo: 90, drill: 110 }[u];
      rows.push({ action: 'buy:' + u, label: def, detail: state.upgrades[u] ? 'INSTALLED' : `${cost} cr`, y });
      y += step;
    }
  } else {
    rows.push({ action: 'none', label: 'Outpost — no upgrades here, refuel and repairs only', detail: '', y });
    y += step;
  }
  rows.push({ action: 'undock', label: 'Undock and fly', detail: 'Esc', y });
  return rows;
}

function drawStationMenu(ctx, state) {
  ctx.fillStyle = 'rgba(4, 8, 18, 0.72)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const st = state.docked;
  panel(ctx, VIEW_W / 2 - 300, 80, 600, 560, 0.96);
  ctx.fillStyle = '#6effaa';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('◈ ' + st.name.toUpperCase() + ' ◈', VIEW_W / 2, 122);
  ctx.fillStyle = '#fff';
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillText(`Credits: ${state.credits}   ·   Fuel ${Math.floor(state.ship.fuel)}/${state.ship.maxFuel}   ·   Hull ${Math.ceil(state.ship.hull)}/${state.ship.maxHull}`, VIEW_W / 2, 150);
  ctx.fillStyle = 'rgba(200,220,245,0.8)';
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillText(`Cargo: Iron ${state.cargo.iron} · Crystal ${state.cargo.crystal} (${cargoCount(state)}/${cargoCap(state)})`, VIEW_W / 2, 174);
  if (state.assembled) {
    ctx.fillStyle = '#ffd76a';
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.fillText('✓ Core Drive assembled — jump home from the star map!', VIEW_W / 2, 196);
  } else if (st.id === 'core-forge' && state.fragments.every(Boolean)) {
    ctx.fillStyle = '#ffd76a';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillText('★ All 3 fragments aboard — press 0 to ASSEMBLE THE CORE DRIVE ★', VIEW_W / 2, 196);
  }
  const rows = stationMenuRows(state);
  rows.forEach((row, i) => {
    const hover = state.menuHover === i;
    if (hover) {
      ctx.fillStyle = 'rgba(127, 212, 255, 0.15)';
      rr(ctx, VIEW_W / 2 - 270, row.y - 24, 540, 38, 8);
      ctx.fill();
    }
    ctx.fillStyle = row.action === 'none' ? 'rgba(200,220,245,0.6)' : '#fff';
    ctx.font = '15px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`${row.action === 'undock' ? 'Esc' : (i + 1)}  ${row.label}`, VIEW_W / 2 - 260, row.y);
    ctx.fillStyle = '#ffd76a';
    ctx.textAlign = 'right';
    ctx.fillText(row.detail, VIEW_W / 2 + 260, row.y);
  });
  ctx.fillStyle = 'rgba(200,220,245,0.75)';
  ctx.font = '13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Press 1–7 to buy, Esc to undock', VIEW_W / 2, 614);
}

function drawPause(ctx) {
  ctx.fillStyle = 'rgba(4, 8, 18, 0.6)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 44px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('PAUSED', VIEW_W / 2, VIEW_H / 2 - 10);
  ctx.fillStyle = 'rgba(200,220,245,0.85)';
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillText('Press P to resume', VIEW_W / 2, VIEW_H / 2 + 26);
}

function drawGameOver(ctx, state) {
  ctx.fillStyle = 'rgba(20, 4, 6, 0.72)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.fillStyle = '#ff5a3c';
  ctx.font = 'bold 56px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('SHIP LOST', VIEW_W / 2, 260);
  ctx.fillStyle = '#fff';
  ctx.font = '18px system-ui, sans-serif';
  ctx.fillText('Your hull gave out among the stars. The fragments are still out there.', VIEW_W / 2, 310);
  ctx.fillStyle = 'rgba(220,235,255,0.9)';
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillText(`Score ${state.score}   ·   Fragments ${state.fragments.filter(Boolean).length}/3   ·   Discoveries ${state.discoveriesFound.length}/8   ·   Time ${Math.floor(state.time / 60)}:${String(Math.floor(state.time % 60)).padStart(2, '0')}`, VIEW_W / 2, 360);
  ctx.fillStyle = '#ffd76a';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText('Press ENTER to try again', VIEW_W / 2, 430);
}

function drawWin(ctx, state) {
  ctx.fillStyle = 'rgba(4, 18, 10, 0.72)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.fillStyle = '#6effaa';
  ctx.font = 'bold 56px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('YOU MADE IT HOME', VIEW_W / 2, 220);
  ctx.fillStyle = '#fff';
  ctx.font = '18px system-ui, sans-serif';
  ctx.fillText('The Core Drive hums, the stars blur past — and Earth is on the scope.', VIEW_W / 2, 268);
  const s = state.winStats || { time: state.time, score: state.score, timeBonus: 0, discoveries: 0, kills: 0, jumps: 0, mined: 0 };
  const mins = Math.floor(s.time / 60);
  const secs = Math.floor(s.time % 60);
  const lines = [
    `Final score: ${s.score}  (time bonus +${s.timeBonus})`,
    `Time: ${mins}:${String(secs).padStart(2, '0')}   ·   Discoveries: ${s.discoveries}/8`,
    `Fragments: 3/3   ·   Drones destroyed: ${s.kills}   ·   Jumps: ${s.jumps}   ·   Ore mined: ${s.mined}`,
  ];
  ctx.fillStyle = 'rgba(220,235,255,0.95)';
  ctx.font = '17px system-ui, sans-serif';
  let y = 330;
  for (const line of lines) {
    ctx.fillText(line, VIEW_W / 2, y);
    y += 34;
  }
  ctx.fillStyle = '#ffd76a';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText('Press ENTER to fly again', VIEW_W / 2, 470);
}

function drawRescue(ctx, state) {
  ctx.fillStyle = 'rgba(4, 8, 18, 0.66)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  panel(ctx, VIEW_W / 2 - 280, VIEW_H / 2 - 130, 560, 260, 0.96);
  ctx.fillStyle = '#ff5a3c';
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('⚠ OUT OF FUEL ⚠', VIEW_W / 2, VIEW_H / 2 - 88);
  ctx.fillStyle = '#fff';
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillText('You are drifting dead in space. Call for help:', VIEW_W / 2, VIEW_H / 2 - 52);
  ctx.textAlign = 'left';
  ctx.fillText(`1 — Rescue tug to the nearest station  (${ECONOMY.rescueCost} cr, you have ${state.credits})`, VIEW_W / 2 - 240, VIEW_H / 2 - 8);
  ctx.fillText('2 — Freighter tow (free, but you lose half your cargo)', VIEW_W / 2 - 240, VIEW_H / 2 + 26);
  ctx.fillStyle = 'rgba(200,220,245,0.75)';
  ctx.font = '13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Press 1 or 2', VIEW_W / 2, VIEW_H / 2 + 66);
}

function drawLog(ctx, state) {
  const log = state.logOpen;
  if (!log) return;
  ctx.fillStyle = 'rgba(4, 8, 18, 0.66)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  panel(ctx, VIEW_W / 2 - 320, VIEW_H / 2 - 150, 640, 300, 0.97);
  ctx.fillStyle = '#ffd76a';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('📡 ' + log.title, VIEW_W / 2, VIEW_H / 2 - 106);
  ctx.fillStyle = '#e8f0ff';
  ctx.font = 'italic 16px system-ui, sans-serif';
  let y = VIEW_H / 2 - 62;
  for (const line of log.lines) {
    ctx.fillText(line, VIEW_W / 2, y);
    y += 28;
  }
  ctx.fillStyle = 'rgba(200,220,245,0.8)';
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillText('Press any key to continue', VIEW_W / 2, VIEW_H / 2 + 116);
}

// ---- Main entry ----

export function drawGame(ctx, state, view) {
  const t = view.time;
  if (state.screen === 'title') {
    // Living backdrop: Solara drifting behind the title.
    const saved = state.screen;
    state.screen = 'playing';
    drawWorld(ctx, state, { camX: 1800 - VIEW_W / 2 + Math.sin(t * 0.06) * 120, camY: 1800 - VIEW_H / 2 + Math.cos(t * 0.045) * 80, time: t });
    state.screen = saved;
    drawTitle(ctx, state, t);
    return;
  }
  drawWorld(ctx, state, { camX: view.camX, camY: view.camY, time: t });
  if (state.screen === 'playing' || state.screen === 'starmap' || state.screen === 'station' || state.screen === 'paused') {
    drawHUD(ctx, state);
  }
  if (state.screen === 'starmap') drawStarMap(ctx, state, view.selectedSystem || state.systemId);
  if (state.screen === 'station') drawStationMenu(ctx, state);
  if (state.screen === 'paused') drawPause(ctx);
  if (state.screen === 'gameover') drawGameOver(ctx, state);
  if (state.screen === 'win') drawWin(ctx, state);
  if (state.rescue && state.screen === 'playing') drawRescue(ctx, state);
  if (state.screen === 'help') drawHelp(ctx);
  if (state.logOpen) drawLog(ctx, state);
}
