// Screenshot staging: arrange a real game state for each shot.
// Every scene is the game's own code rendering its own state — nothing is
// drawn by hand for the camera. main.js runs the normal loop behind it,
// so particles, lasers and pulsing markers are alive in the shot.

import { systemById } from './config.js';

function nearestIron(state) {
  const sys = state.systems[state.systemId];
  let best = null;
  let bestD = 1e9;
  for (const a of sys.asteroids) {
    if (a.type !== 'iron' || a.depleted) continue;
    const d = Math.hypot(a.x - 1800, a.y - 1500);
    if (d < bestD) { bestD = d; best = a; }
  }
  return best;
}

// Mutates a fresh game state into the requested scene. Returns a scripted
// input object the loop should hold while staging, or null.
export function stageShot(state, name) {
  const ship = state.ship;
  switch (name) {
    case 'title':
      state.screen = 'title';
      return null;
    case 'play': {
      state.screen = 'playing';
      state.credits = 120;
      state.cargo.iron = 6;
      state.cargo.crystal = 3;
      state.stats.ironMined = 5;
      const rock = nearestIron(state);
      if (rock) {
        ship.x = rock.x - 260;
        ship.y = rock.y + 120;
        ship.vx = 120;
        ship.vy = -40;
      }
      return null;
    }
    case 'mining': {
      state.screen = 'playing';
      state.credits = 86;
      state.cargo.iron = 3;
      state.stats.ironMined = 5;
      const rock = nearestIron(state);
      if (rock) {
        ship.x = rock.x - 110;
        ship.y = rock.y + 30;
        ship.vx = 0;
        ship.vy = 0;
        // A couple of extra rocks nearby so the frame reads as a field.
        const sys = state.systems[state.systemId];
        const extra = (type, dx, dy, r) => ({
          x: rock.x + dx, y: rock.y + dy, vx: 2, vy: -1, r, type,
          amount: 4, maxAmount: 6, verts: [1, 0.9, 1.1, 0.85, 1.05, 0.95, 1, 0.9],
          rot: 0.4, vr: 0.05, depleted: false, respawnTimer: 0,
        });
        sys.asteroids.push(extra('crystal', 190, -150, 24));
        sys.asteroids.push(extra('he3', 170, 170, 20));
      }
      return { up: false, down: false, left: false, right: false, mine: true, interact: false, interactPressed: false, firePressed: false, fireKeyPressed: false, fireX: null, fireY: null };
    }
    case 'map': {
      state.screen = 'starmap';
      state.credits = 210;
      state.fragments = [true, false, false];
      state.score = 780;
      state.stats.ironMined = 5;
      return null;
    }
    case 'station': {
      const st = systemById('solara').station;
      state.screen = 'station';
      state.docked = st;
      state.credits = 240;
      state.cargo.iron = 8;
      state.cargo.crystal = 4;
      state.stats.ironMined = 8;
      ship.hull = 62;
      ship.fuel = 45;
      ship.x = st.x;
      ship.y = st.y + 170;
      return null;
    }
    case 'win': {
      state.screen = 'win';
      state.won = true;
      state.assembled = true;
      state.fragments = [true, true, true];
      state.score = 2450;
      state.time = 930;
      state.discoveriesFound = ['a', 'b', 'c', 'd', 'e', 'f'];
      state.kills = 7;
      state.winStats = { time: 930, score: 2450, timeBonus: 570, discoveries: 6, kills: 7, jumps: 5, mined: 24 };
      return null;
    }
    case 'gameover': {
      state.screen = 'gameover';
      state.lost = true;
      state.score = 870;
      state.time = 640;
      ship.hull = 0;
      return null;
    }
    default:
      state.screen = 'title';
      return null;
  }
}
