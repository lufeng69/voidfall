// VOIDFALL logic — pure game state and rules. No DOM, no canvas, no audio
// here, so the whole quest can be simulated headlessly in Node.
// The renderer (render.js) only reads this state; input comes in as a plain
// object each tick; sounds and toasts leave through state.events / toasts.

import {
  WORLD_SIZE, SHIP, ECONOMY, UPGRADES, SCORES, MINING,
  FRAGMENT_SYSTEMS, SYSTEMS, QUEST_STAGES, systemById,
} from './config.js';
import { mulberry32, hashString, range } from './rng.js';
import { ANOMALY_EVENTS, LOGS, damageShip } from './content.js';

export { damageShip };

const TAU = Math.PI * 2;

function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

function makeAsteroid(rng, sys, def) {
  const roll = rng();
  let type = 'iron';
  if (roll > def.asteroids.iron) type = roll > def.asteroids.iron + def.asteroids.crystal ? 'he3' : 'crystal';
  const baseR = type === 'iron' ? range(rng, 18, 34) : type === 'crystal' ? range(rng, 16, 28) : range(rng, 14, 24);
  const verts = [];
  const n = 8 + Math.floor(rng() * 4);
  for (let i = 0; i < n; i++) verts.push(range(rng, 0.75, 1.15));
  return {
    x: range(rng, 150, WORLD_SIZE - 150),
    y: range(rng, 150, WORLD_SIZE - 150),
    vx: range(rng, -10, 10),
    vy: range(rng, -10, 10),
    r: baseR,
    type,
    amount: type === 'iron' ? 4 + Math.floor(rng() * 3) : 3 + Math.floor(rng() * 3),
    maxAmount: 6,
    verts,
    rot: rng() * TAU,
    vr: range(rng, -0.25, 0.25),
    depleted: false,
    respawnTimer: 0,
  };
}

function farEnough(a, points, minDist) {
  return points.every((p) => dist(a.x, a.y, p.x, p.y) > minDist);
}

function buildSystem(def, seed) {
  const rng = mulberry32(hashString(seed + ':' + def.id));
  const keepOut = [{ x: 1800, y: 1800, r: 320 }]; // the sun
  if (def.station) keepOut.push({ x: def.station.x, y: def.station.y, r: 300 });
  if (def.fragment) keepOut.push({ x: def.fragment.x, y: def.fragment.y, r: 320 });
  keepOut.push({ x: 1800, y: 1450, r: 260 }); // Solara spawn lane

  const asteroids = [];
  let guard = 0;
  while (asteroids.length < def.asteroids.count && guard++ < 800) {
    const a = makeAsteroid(rng, null, def);
    if (farEnough(a, keepOut, 200)) asteroids.push(a);
  }

  const drones = [];
  if (def.fragment) {
    for (let i = 0; i < def.drones; i++) {
      const ang = (i / def.drones) * TAU + rng() * 0.5;
      drones.push({
        x: def.fragment.x + Math.cos(ang) * range(rng, 220, 340),
        y: def.fragment.y + Math.sin(ang) * range(rng, 220, 340),
        vx: 0, vy: 0, hp: 3, fireTimer: range(rng, 1, 2.5), angle: 0,
      });
    }
  }

  const discoveries = def.discoveries.map((d) => ({ ...d, found: false }));
  const anomalies = [];
  for (let i = 0; i < def.anomalies; i++) {
    let x, y, ok = false, tries = 0;
    while (!ok && tries++ < 100) {
      x = range(rng, 300, WORLD_SIZE - 300);
      y = range(rng, 300, WORLD_SIZE - 300);
      ok = farEnough({ x, y }, keepOut, 260);
    }
    anomalies.push({ x, y, triggered: false });
  }

  return {
    id: def.id,
    def,
    asteroids,
    drones,
    discoveries,
    anomalies,
    pickups: [],
    fragmentSite: def.fragment ? { ...def.fragment, found: false } : null,
    flare: def.flares ? { timer: range(rng, 55, 80), phase: 'idle', t: 0 } : null,
  };
}

export function createGame(seed) {
  const systems = {};
  for (const def of SYSTEMS) systems[def.id] = buildSystem(def, seed);
  return {
    seed,
    time: 0,
    score: 0,
    screen: 'title',
    paused: false,
    muted: false,
    systemId: 'solara',
    systems,
    ship: {
      x: 1800, y: 1500, vx: 0, vy: 0, angle: -Math.PI / 2,
      hull: SHIP.maxHull, maxHull: SHIP.maxHull,
      fuel: SHIP.maxFuel, maxFuel: SHIP.maxFuel,
      invuln: 0, thrusting: false,
    },
    cargo: { iron: 0, crystal: 0 },
    credits: 40,
    fragments: [false, false, false],
    assembled: false,
    discoveriesFound: [],
    kills: 0,
    upgrades: { engine: false, shield: false, cargo: false, drill: false },
    projectiles: [],
    particles: [],
    toasts: [],
    events: [],
    mining: null,
    extracting: null,
    docked: null,
    rescue: false,
    logOpen: null,
    won: false,
    lost: false,
    winStats: null,
    rng: mulberry32(hashString(seed + ':global')),
    stats: { jumps: 0, mined: 0, ironMined: 0, shots: 0 },
    fireCooldown: 0,
    radAccum: 0,
  };
}

export function currentSystem(state) {
  return state.systems[state.systemId];
}

export function cargoCount(state) {
  return state.cargo.iron + state.cargo.crystal;
}

export function cargoCap(state) {
  return state.upgrades.cargo ? ECONOMY.cargoCapUpgraded : ECONOMY.cargoCap;
}

export function pushToast(state, text) {
  state.toasts.push({ text, t: 4.5 });
  if (state.toasts.length > 4) state.toasts.shift();
}

export function questStage(state) {
  let index = 0;
  if (state.stats.ironMined < 5) index = 0;
  else if (!state.fragments[0]) index = 1;
  else if (!state.fragments[1]) index = 2;
  else if (!state.fragments[2]) index = 3;
  else if (!state.assembled) index = 4;
  else if (!state.won) index = 5;
  else index = 6;
  const stage = QUEST_STAGES[index];
  let progress = null;
  if (index === 0) progress = { have: state.stats.ironMined, need: 5 };
  if (index >= 1 && index <= 3) progress = { have: state.fragments.filter(Boolean).length, need: 3 };
  return { index, title: stage.title, hint: stage.hint, progress };
}

// ---- Station actions (called from the station menu) ----

export function refuelCost(state) {
  return Math.ceil((state.ship.maxFuel - state.ship.fuel) * ECONOMY.refuelCreditsPerFuel);
}

export function repairCost(state) {
  return Math.ceil((state.ship.maxHull - state.ship.hull) * ECONOMY.repairCreditsPerHull);
}

export function sellValue(state) {
  return state.cargo.iron * ECONOMY.ironPrice + state.cargo.crystal * ECONOMY.crystalPrice;
}

export function stationRefuel(state) {
  if (!state.docked) return false;
  const cost = refuelCost(state);
  if (cost <= 0) return false;
  if (state.credits < cost) { state.events.push('denied'); return false; }
  state.credits -= cost;
  state.ship.fuel = state.ship.maxFuel;
  state.events.push('coin');
  pushToast(state, `Refueled to full (-${cost} cr).`);
  return true;
}

export function stationRepair(state) {
  if (!state.docked) return false;
  const cost = repairCost(state);
  if (cost <= 0) return false;
  if (state.credits < cost) { state.events.push('denied'); return false; }
  state.credits -= cost;
  state.ship.hull = state.ship.maxHull;
  state.events.push('coin');
  pushToast(state, `Hull repaired (-${cost} cr).`);
  return true;
}

export function stationSell(state) {
  if (!state.docked) return false;
  const value = sellValue(state);
  if (value <= 0) return false;
  state.credits += value;
  state.cargo.iron = 0;
  state.cargo.crystal = 0;
  state.events.push('coin');
  pushToast(state, `Sold cargo for +${value} credits.`);
  return true;
}

export function stationBuy(state, id) {
  if (!state.docked || !state.docked.upgrades) return false;
  const def = UPGRADES.find((u) => u.id === id);
  if (!def || state.upgrades[id]) return false;
  if (state.credits < def.cost) { state.events.push('denied'); return false; }
  state.credits -= def.cost;
  state.upgrades[id] = true;
  if (id === 'shield') {
    state.ship.maxHull += 50;
    state.ship.hull = Math.min(state.ship.maxHull, state.ship.hull + 50);
  }
  state.events.push('coin');
  pushToast(state, `${def.name} installed.`);
  return true;
}

export function dockAt(state, station) {
  state.docked = station;
  state.screen = 'station';
  state.ship.vx = 0;
  state.ship.vy = 0;
  state.events.push('dock');
}

export function undock(state) {
  if (!state.docked) return;
  const st = state.docked;
  state.ship.x = st.x;
  state.ship.y = st.y + 170;
  state.docked = null;
  state.screen = 'playing';
  state.events.push('dock');
}

// ---- Travel ----

export function jumpTo(state, targetId) {
  const cur = systemById(state.systemId);
  if (targetId !== 'home' && !cur.links.includes(targetId)) return false;
  if (targetId === 'home' && !(state.assembled && state.systemId === 'core')) return false;
  if (state.ship.fuel < ECONOMY.jumpFuel) {
    state.events.push('denied');
    pushToast(state, 'Not enough fuel to jump (needs 15).');
    return false;
  }
  state.ship.fuel -= ECONOMY.jumpFuel;
  state.stats.jumps++;
  state.projectiles = [];
  state.mining = null;
  state.extracting = null;
  if (state.docked) state.docked = null;
  if (targetId === 'home') {
    state.won = true;
    state.screen = 'win';
    const timeBonus = Math.max(0, 1500 - Math.floor(state.time));
    state.score += timeBonus;
    state.winStats = {
      time: state.time,
      score: state.score,
      timeBonus,
      discoveries: state.discoveriesFound.length,
      kills: state.kills,
      jumps: state.stats.jumps,
      mined: state.stats.mined,
    };
    state.events.push('jump');
    return true;
  }
  state.systemId = targetId;
  // Arrive at the gate on the side facing the system we came from.
  state.ship.x = 500;
  state.ship.y = 1800;
  state.ship.vx = 60;
  state.ship.vy = 0;
  state.screen = 'playing';
  state.events.push('jump');
  pushToast(state, `Jumped to ${systemById(targetId).name} — ${systemById(targetId).tagline}`);
  return true;
}

export function assembleDrive(state) {
  if (!state.docked || state.docked.id !== 'core-forge') return false;
  if (!state.fragments.every(Boolean) || state.assembled) return false;
  state.assembled = true;
  state.score += 250;
  state.events.push('fragment');
  pushToast(state, 'Core Drive assembled! Open the star map (M) and jump home.');
  return true;
}

export function callRescue(state, paid) {
  if (paid) {
    if (state.credits < ECONOMY.rescueCost) return false;
    state.credits -= ECONOMY.rescueCost;
  } else {
    state.cargo.iron = Math.floor(state.cargo.iron / 2);
    state.cargo.crystal = Math.floor(state.cargo.crystal / 2);
  }
  // Tow to the nearest station: this system first, else the closest linked one.
  let target = currentSystem(state).def.station;
  let targetSystem = state.systemId;
  if (!target) {
    for (const link of systemById(state.systemId).links) {
      if (systemById(link).station) { target = systemById(link).station; targetSystem = link; break; }
    }
  }
  if (!target) { target = systemById('solara').station; targetSystem = 'solara'; }
  state.systemId = targetSystem;
  state.ship.x = target.x;
  state.ship.y = target.y + 170;
  state.ship.vx = 0;
  state.ship.vy = 0;
  state.ship.fuel = ECONOMY.rescueFuel;
  state.rescue = false;
  state.events.push('dock');
  pushToast(state, paid ? 'Rescue tug delivered you to a station.' : 'A freighter towed you to a station (half your cargo as payment).');
  return true;
}

// ---- Per-tick simulation ----

function burst(state, x, y, color, n, speed) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * TAU;
    const sp = range(Math.random, 20, speed);
    state.particles.push({
      x, y,
      vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
      life: range(Math.random, 0.3, 0.8), maxLife: 0.8,
      color, size: range(Math.random, 1.5, 3.5),
    });
  }
  if (state.particles.length > 320) state.particles.splice(0, state.particles.length - 320);
}

function firePulse(state, input, useMouse) {
  if (state.fireCooldown > 0) return;
  state.fireCooldown = 0.25;
  state.stats.shots++;
  const ship = state.ship;
  let tx, ty;
  if (useMouse && input.fireX !== null && input.fireX !== undefined) {
    tx = input.fireX;
    ty = input.fireY;
  } else {
    // Keyboard fire (X): aim at the nearest drone, else straight ahead.
    const sys = currentSystem(state);
    let best = null;
    let bestD = 520;
    for (const d of sys.drones) {
      const dd = dist(ship.x, ship.y, d.x, d.y);
      if (dd < bestD) { bestD = dd; best = d; }
    }
    if (best) { tx = best.x; ty = best.y; }
    else { tx = ship.x + Math.cos(ship.angle) * 100; ty = ship.y + Math.sin(ship.angle) * 100; }
  }
  const a = Math.atan2(ty - ship.y, tx - ship.x);
  state.projectiles.push({
    x: ship.x + Math.cos(a) * 22, y: ship.y + Math.sin(a) * 22,
    vx: Math.cos(a) * 540 + ship.vx * 0.4,
    vy: Math.sin(a) * 540 + ship.vy * 0.4,
    life: 1.1, from: 'player', damage: 1,
  });
  state.events.push('shoot');
}

function explodeDrone(state, drone) {
  burst(state, drone.x, drone.y, '#ff6a4a', 26, 220);
  state.events.push('explosion');
  state.kills++;
  state.score += SCORES.droneKill;
  pushToast(state, `Drone destroyed! +${SCORES.droneKill} score.`);
  if (state.rng() < 0.35) {
    currentSystem(state).pickups.push({ x: drone.x, y: drone.y, kind: 'fuel', vx: 0, vy: 0 });
  }
}

function triggerAnomaly(state, anomaly) {
  anomaly.triggered = true;
  const total = ANOMALY_EVENTS.reduce((s, e) => s + e.weight, 0);
  let roll = state.rng() * total;
  let chosen = ANOMALY_EVENTS[0];
  for (const e of ANOMALY_EVENTS) {
    roll -= e.weight;
    if (roll <= 0) { chosen = e; break; }
  }
  chosen.apply(state);
  state.discoveriesFound.push('anomaly-' + anomaly.x + '-' + anomaly.y);
  state.score += SCORES.discovery;
  state.events.push('discovery');
  pushToast(state, chosen.text);
}

function checkDiscovery(state, disc) {
  const ship = state.ship;
  if (dist(ship.x, ship.y, disc.x, disc.y) < 110) {
    disc.found = true;
    state.discoveriesFound.push(disc.id);
    state.score += SCORES.discovery;
    state.events.push('discovery');
    const log = LOGS[disc.id];
    state.logOpen = log ? { title: log.title, lines: log.lines } : null;
    pushToast(state, `Discovery: ${disc.name} (+${SCORES.discovery})`);
  }
}

export function updateGame(state, input, dt) {
  if (state.screen !== 'playing' || state.paused || state.won || state.lost) return;
  if (state.logOpen) return; // reading a log pauses the world
  const ship = state.ship;
  const sys = currentSystem(state);
  const def = sys.def;
  state.time += dt;
  if (state.fireCooldown > 0) state.fireCooldown -= dt;
  if (ship.invuln > 0) ship.invuln -= dt;

  // Toasts and particles always tick.
  for (const t of state.toasts) t.t -= dt;
  state.toasts = state.toasts.filter((t) => t.t > 0);
  for (const p of state.particles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= 0.98;
    p.vy *= 0.98;
    p.life -= dt;
  }
  state.particles = state.particles.filter((p) => p.life > 0);

  // ---- Ship thrust (disabled while docked, stranded, or out of fuel) ----
  const docked = !!state.docked;
  let ix = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  let iy = (input.down ? 1 : 0) - (input.up ? 1 : 0);
  const mag = Math.hypot(ix, iy);
  ship.thrusting = false;
  if (!docked && mag > 0 && ship.fuel > 0) {
    ix /= mag;
    iy /= mag;
    const thrust = SHIP.thrust * (state.upgrades.engine ? 1.45 : 1);
    ship.vx += ix * thrust * dt;
    ship.vy += iy * thrust * dt;
    ship.fuel = Math.max(0, ship.fuel - SHIP.thrustFuelPerSec * dt);
    ship.thrusting = true;
  }
  const dragK = Math.exp(-SHIP.drag * dt);
  ship.vx *= dragK;
  ship.vy *= dragK;
  const maxSpeed = SHIP.maxSpeed * (state.upgrades.engine ? 1.31 : 1);
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > maxSpeed) {
    ship.vx = (ship.vx / speed) * maxSpeed;
    ship.vy = (ship.vy / speed) * maxSpeed;
  }
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  // Face the direction of travel.
  if (speed > 40) {
    const target = Math.atan2(ship.vy, ship.vx);
    let diff = target - ship.angle;
    while (diff > Math.PI) diff -= TAU;
    while (diff < -Math.PI) diff += TAU;
    ship.angle += diff * Math.min(1, SHIP.turnRate * dt);
  }
  // Soft world bounds.
  if (ship.x < 60) { ship.x = 60; ship.vx = Math.abs(ship.vx) * 0.5; }
  if (ship.x > WORLD_SIZE - 60) { ship.x = WORLD_SIZE - 60; ship.vx = -Math.abs(ship.vx) * 0.5; }
  if (ship.y < 60) { ship.y = 60; ship.vy = Math.abs(ship.vy) * 0.5; }
  if (ship.y > WORLD_SIZE - 60) { ship.y = WORLD_SIZE - 60; ship.vy = -Math.abs(ship.vy) * 0.5; }

  // Shield regeneration.
  if (state.upgrades.shield && ship.hull < ship.maxHull && ship.hull > 0) {
    ship.hull = Math.min(ship.maxHull, ship.hull + 1 * dt);
  }

  // ---- Asteroids drift, wrap, respawn ----
  for (const a of sys.asteroids) {
    a.x += a.vx * dt;
    a.y += a.vy * dt;
    a.rot += a.vr * dt;
    if (a.x < -60) a.x = WORLD_SIZE + 60;
    if (a.x > WORLD_SIZE + 60) a.x = -60;
    if (a.y < -60) a.y = WORLD_SIZE + 60;
    if (a.y > WORLD_SIZE + 60) a.y = -60;
    if (a.depleted) {
      a.respawnTimer -= dt;
      if (a.respawnTimer <= 0) {
        const fresh = makeAsteroid(state.rng, null, def);
        fresh.x = state.rng() < 0.5 ? 120 : WORLD_SIZE - 120;
        fresh.y = range(state.rng, 200, WORLD_SIZE - 200);
        Object.assign(a, fresh);
      }
    }
  }

  // ---- Ship / asteroid collisions ----
  if (!docked && ship.invuln <= 0) {
    for (const a of sys.asteroids) {
      const d = dist(ship.x, ship.y, a.x, a.y);
      if (d < SHIP.radius + a.r * 0.85) {
        const rel = Math.hypot(ship.vx - a.vx, ship.vy - a.vy);
        const dmg = Math.max(3, Math.min(14, Math.round(rel / 40)));
        const dealt = damageShip(state, dmg, false);
        if (dealt > 0) {
          state.events.push('hit');
          burst(state, ship.x, ship.y, '#ffb347', 14, 180);
          // Bounce away from the rock.
          const nx = (ship.x - a.x) / (d || 1);
          const ny = (ship.y - a.y) / (d || 1);
          ship.x = a.x + nx * (SHIP.radius + a.r * 0.85 + 2);
          ship.y = a.y + ny * (SHIP.radius + a.r * 0.85 + 2);
          ship.vx = nx * 140 + a.vx;
          ship.vy = ny * 140 + a.vy;
          if (ship.hull <= 0) {
            state.lost = true;
            state.screen = 'gameover';
            state.events.push('explosion');
            burst(state, ship.x, ship.y, '#ff5a3c', 60, 320);
            return;
          }
        }
        break;
      }
    }
  }

  // ---- Mining (hold SPACE near a rock) ----
  state.mining = null;
  if (!docked && input.mine) {
    let best = null;
    let bestD = MINING.range;
    for (const a of sys.asteroids) {
      if (a.depleted || a.amount <= 0) continue;
      const d = dist(ship.x, ship.y, a.x, a.y);
      if (d < bestD + a.r * 0.5) { bestD = d; best = a; }
    }
    if (best) {
      const full = best.type !== 'he3' && cargoCount(state) >= cargoCap(state);
      state.mining = { asteroid: best, full };
      if (!full) {
        if (!state.extracting) {
          const rate = state.upgrades.drill ? 2 : 1;
          best._prog = (best._prog || 0) + (dt * rate) / MINING.chunkTime;
          if (Math.random() < dt * 8) state.events.push('mineTick');
          if (best._prog >= 1) {
            best._prog = 0;
            best.amount--;
            state.stats.mined++;
            if (best.type === 'he3') {
              ship.fuel = Math.min(ship.maxFuel, ship.fuel + MINING.he3Fuel);
              pushToast(state, `Helium-3 refined: +${MINING.he3Fuel} fuel.`);
            } else {
              state.cargo[best.type]++;
              if (best.type === 'iron') state.stats.ironMined++;
              state.events.push('pickup');
            }
            burst(state, best.x, best.y, best.type === 'iron' ? '#c9c9c9' : best.type === 'crystal' ? '#7fd4ff' : '#ffe27a', 8, 120);
            if (best.amount <= 0) {
              best.depleted = true;
              best.respawnTimer = 25;
            }
          }
        }
      }
    }
  }

  // ---- Fragment extraction (hold E at the Ark) ----
  state.extracting = null;
  if (sys.fragmentSite && !sys.fragmentSite.found) {
    const fs = sys.fragmentSite;
    if (dist(ship.x, ship.y, fs.x, fs.y) < 150) {
      if (input.interact) {
        const prog = (fs._prog || 0) + dt / 2.5;
        fs._prog = prog;
        state.extracting = { site: fs, progress: Math.min(1, prog) };
        if (prog >= 1) {
          fs.found = true;
          const idx = FRAGMENT_SYSTEMS.indexOf(sys.id);
          if (idx >= 0) state.fragments[idx] = true;
          state.score += SCORES.fragment;
          state.events.push('fragment');
          pushToast(state, `Core Drive Fragment ${['I', 'II', 'III'][idx]} recovered! (+${SCORES.fragment})`);
          burst(state, fs.x, fs.y, '#ffd76a', 40, 260);
        }
      } else {
        fs._prog = 0;
      }
    } else {
      fs._prog = 0;
    }
  }

  // ---- Docking (E near a station) ----
  if (def.station && !state.docked && input.interactPressed) {
    if (dist(ship.x, ship.y, def.station.x, def.station.y) < 130) {
      dockAt(state, def.station);
    }
  }

  // ---- Discoveries, anomalies, pickups ----
  for (const disc of sys.discoveries) {
    if (!disc.found) checkDiscovery(state, disc);
  }
  for (const an of sys.anomalies) {
    if (!an.triggered && dist(ship.x, ship.y, an.x, an.y) < 100) {
      triggerAnomaly(state, an);
    }
  }
  for (let i = sys.pickups.length - 1; i >= 0; i--) {
    const p = sys.pickups[i];
    p.x += (p.vx || 0) * dt;
    p.y += (p.vy || 0) * dt;
    if (dist(ship.x, ship.y, p.x, p.y) < 34) {
      sys.pickups.splice(i, 1);
      if (p.kind === 'fuel') {
        ship.fuel = Math.min(ship.maxFuel, ship.fuel + 10);
        pushToast(state, 'Fuel cell collected: +10 fuel.');
        state.events.push('pickup');
      }
    }
  }

  // ---- Radiation zones ----
  let inRad = false;
  for (const z of def.radiation) {
    if (dist(ship.x, ship.y, z.x, z.y) < z.r) { inRad = true; break; }
  }
  state.inRadiation = inRad;
  if (inRad && !docked && ship.hull > 0) {
    state.radAccum += 3 * dt;
    if (state.radAccum >= 1) {
      const n = Math.floor(state.radAccum);
      state.radAccum -= n;
      damageShip(state, n, true);
      if (ship.hull <= 0) {
        state.lost = true;
        state.screen = 'gameover';
        state.events.push('explosion');
        burst(state, ship.x, ship.y, '#ff5a3c', 60, 320);
        return;
      }
    }
  }

  // ---- Solar flares (Ember Reach, Thorn Nebula) ----
  if (sys.flare) {
    const fl = sys.flare;
    if (fl.phase === 'idle') {
      fl.timer -= dt;
      if (fl.timer <= 0) {
        fl.phase = 'warning';
        fl.t = 4;
        state.events.push('alarm');
        pushToast(state, 'WARNING: solar flare incoming — dock or brace for impact!');
      }
    } else if (fl.phase === 'warning') {
      fl.t -= dt;
      if (fl.t <= 0) {
        fl.phase = 'idle';
        fl.timer = range(state.rng, 70, 95);
        if (!docked) {
          damageShip(state, 10, true);
          state.events.push('explosion');
          pushToast(state, 'Solar flare hit! Hull -10.');
          if (ship.hull <= 0) {
            state.lost = true;
            state.screen = 'gameover';
            burst(state, ship.x, ship.y, '#ff5a3c', 60, 320);
            return;
          }
        } else {
          pushToast(state, 'Solar flare washed over the station shields. You are safe.');
        }
      }
    }
  }

  // ---- Drones ----
  for (let i = sys.drones.length - 1; i >= 0; i--) {
    const d = sys.drones[i];
    const dd = dist(ship.x, ship.y, d.x, d.y);
    if (!docked && dd < 560) {
      const a = Math.atan2(ship.y - d.y, ship.x - d.x);
      d.vx += Math.cos(a) * 90 * dt;
      d.vy += Math.sin(a) * 90 * dt;
    } else {
      d.vx *= 0.98;
      d.vy *= 0.98;
    }
    const dsp = Math.hypot(d.vx, d.vy);
    if (dsp > 95) { d.vx = (d.vx / dsp) * 95; d.vy = (d.vy / dsp) * 95; }
    d.x += d.vx * dt;
    d.y += d.vy * dt;
    d.angle = Math.atan2(d.vy, d.vx);
    d.x = Math.max(80, Math.min(WORLD_SIZE - 80, d.x));
    d.y = Math.max(80, Math.min(WORLD_SIZE - 80, d.y));
    d.fireTimer -= dt;
    if (!docked && dd < 430 && d.fireTimer <= 0) {
      d.fireTimer = 2.4;
      const a = Math.atan2(ship.y - d.y, ship.x - d.x);
      sys.projectiles = sys.projectiles || [];
      state.projectiles.push({
        x: d.x, y: d.y,
        vx: Math.cos(a) * 280, vy: Math.sin(a) * 280,
        life: 3, from: 'drone', damage: 8,
      });
      state.events.push('shoot');
    }
    // Drone / asteroid bump: drones just slide around rocks.
    for (const a of sys.asteroids) {
      const ad = dist(d.x, d.y, a.x, a.y);
      if (ad < a.r + 16 && ad > 0.01) {
        d.x = a.x + ((d.x - a.x) / ad) * (a.r + 16);
        d.y = a.y + ((d.y - a.y) / ad) * (a.r + 16);
      }
    }
  }

  // ---- Projectiles ----
  for (let i = state.projectiles.length - 1; i >= 0; i--) {
    const p = state.projectiles[i];
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= dt;
    let dead = p.life <= 0;
    if (p.from === 'player') {
      for (let j = sys.drones.length - 1; j >= 0; j--) {
        const d = sys.drones[j];
        if (dist(p.x, p.y, d.x, d.y) < 20) {
          d.hp -= p.damage;
          burst(state, p.x, p.y, '#ff8a5a', 6, 140);
          dead = true;
          if (d.hp <= 0) {
            sys.drones.splice(j, 1);
            explodeDrone(state, d);
          }
          break;
        }
      }
      if (!dead) {
        for (const a of sys.asteroids) {
          if (dist(p.x, p.y, a.x, a.y) < a.r) { dead = true; burst(state, p.x, p.y, '#999', 4, 90); break; }
        }
      }
    } else if (p.from === 'drone') {
      if (!docked && dist(p.x, p.y, ship.x, ship.y) < SHIP.radius + 5) {
        dead = true;
        const dealt = damageShip(state, p.damage, false);
        if (dealt > 0) {
          state.events.push('hit');
          burst(state, ship.x, ship.y, '#ff5a3c', 10, 160);
          if (ship.hull <= 0) {
            state.lost = true;
            state.screen = 'gameover';
            state.events.push('explosion');
            burst(state, ship.x, ship.y, '#ff5a3c', 60, 320);
            return;
          }
        }
      }
    }
    if (dead) state.projectiles.splice(i, 1);
  }

  // ---- Firing (click = aim at cursor, X = auto-aim) ----
  if (!docked && (input.firePressed || input.fireKeyPressed)) {
    firePulse(state, input, !!input.firePressed);
  }

  // ---- Stranded check ----
  if (!docked && ship.fuel <= 0 && !state.rescue) {
    state.rescue = true;
    state.events.push('alarm');
    pushToast(state, 'Out of fuel! Call for rescue.');
  }
}
