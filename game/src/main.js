// VOIDFALL boot + game loop + screen wiring.
// Owns the canvas, the animation frame, camera, menus and sound triggers.
// All rules live in logic.js; this file only moves between screens.

import { createGame, updateGame, currentSystem, jumpTo, assembleDrive, callRescue,
  stationRefuel, stationRepair, stationSell, stationBuy, undock } from './logic.js';
import { drawGame, starMapNodes, stationMenuRows } from './render.js';
import { Input } from './input.js';
import { SoundEngine } from './audio.js';
import { stageShot } from './shots.js';
import { VIEW_W, VIEW_H, WORLD_SIZE } from './config.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const seedBase = params.get('seed') || 'voidfall-1';

let state = createGame(seedBase);
let bestScore = 0;
let runCount = 0;
let selectedSystem = 'solara';
let shotInput = null;

const input = new Input(canvas);
const sound = new SoundEngine();
input.onFirstGesture = () => sound.ensure();

// Screenshot staging (?shot=title|play|mining|map|station|win|gameover).
if (params.get('shot')) {
  shotInput = stageShot(state, params.get('shot'));
  if (state.screen === 'starmap') selectedSystem = 'ember';
  document.title = 'VOIDFALL — shot: ' + params.get('shot');
}

function restart() {
  runCount++;
  const keepBest = bestScore;
  state = createGame(seedBase + ':' + runCount);
  state.bestScore = keepBest;
  state.screen = 'playing';
  selectedSystem = state.systemId;
  sound.ensure();
}

function drainEvents() {
  for (const e of state.events) {
    if (e === 'shoot') sound.shoot();
    else if (e === 'mineTick') sound.mineTick();
    else if (e === 'pickup') sound.pickup();
    else if (e === 'coin') sound.coin();
    else if (e === 'discovery') sound.discovery();
    else if (e === 'fragment') sound.fragment();
    else if (e === 'explosion') sound.explosion();
    else if (e === 'hit') sound.hit();
    else if (e === 'jump') sound.jump();
    else if (e === 'dock') sound.dock();
    else if (e === 'alarm') sound.alarm();
    else if (e === 'denied') sound.denied();
  }
  state.events.length = 0;
}

function camera() {
  const s = state.ship;
  return {
    x: Math.max(0, Math.min(WORLD_SIZE - VIEW_W, s.x - VIEW_W / 2)),
    y: Math.max(0, Math.min(WORLD_SIZE - VIEW_H, s.y - VIEW_H / 2)),
  };
}

function stationRowAction(row) {
  if (!row || row.action === 'none') return;
  if (row.action === 'refuel') stationRefuel(state);
  else if (row.action === 'repair') stationRepair(state);
  else if (row.action === 'sell') stationSell(state);
  else if (row.action === 'undock') undock(state);
  else if (row.action.startsWith('buy:')) stationBuy(state, row.action.slice(4));
}

function handleKeys() {
  // A discovery log is open: any key or click closes it.
  if (state.logOpen) {
    if (input.pressed.size > 0 || input.mouseClicked) {
      state.logOpen = null;
      sound.click();
    }
    return;
  }

  if (state.screen === 'title') {
    if (input.wasPressed('Enter') || input.wasPressed('Space') || input.mouseClicked) {
      sound.ensure();
      sound.click();
      state.screen = 'playing';
    }
    return;
  }

  if (state.screen === 'gameover' || state.screen === 'win') {
    if (state.screen === 'win' && state.score > bestScore) bestScore = state.score;
    if (state.screen === 'gameover' && state.score > bestScore) bestScore = state.score;
    if (input.wasPressed('Enter')) restart();
    return;
  }

  if (state.screen === 'paused') {
    if (input.wasPressed('KeyP') || input.wasPressed('Escape')) state.screen = 'playing';
    return;
  }

  if (state.screen === 'help') {
    if (input.wasPressed('KeyH') || input.wasPressed('Escape')) state.screen = 'playing';
    return;
  }

  if (state.screen === 'starmap') {
    if (input.wasPressed('KeyM') || input.wasPressed('Escape')) {
      state.screen = 'playing';
      return;
    }
    const nodes = starMapNodes(state).map((n) => n.id);
    const idx = nodes.indexOf(selectedSystem);
    if (input.wasPressed('ArrowRight') || input.wasPressed('ArrowDown')) {
      selectedSystem = nodes[(idx + 1) % nodes.length];
      sound.click();
    }
    if (input.wasPressed('ArrowLeft') || input.wasPressed('ArrowUp')) {
      selectedSystem = nodes[(idx - 1 + nodes.length) % nodes.length];
      sound.click();
    }
    if (input.wasPressed('Enter') || input.wasPressed('KeyJ')) {
      if (jumpTo(state, selectedSystem)) selectedSystem = state.systemId;
    }
    if (input.mouseClicked) {
      for (const n of starMapNodes(state)) {
        if (Math.hypot(input.mouseX - n.x, input.mouseY - n.y) < 34) {
          if (selectedSystem === n.id) {
            if (jumpTo(state, n.id)) selectedSystem = state.systemId;
          } else {
            selectedSystem = n.id;
            sound.click();
          }
          break;
        }
      }
    }
    return;
  }

  if (state.screen === 'station') {
    if (input.wasPressed('Escape')) {
      undock(state);
      return;
    }
    if (input.wasPressed('Digit0')) {
      if (assembleDrive(state)) sound.fragment();
      return;
    }
    const rows = stationMenuRows(state);
    for (let i = 0; i < rows.length; i++) {
      if (input.wasPressed('Digit' + (i + 1))) {
        stationRowAction(rows[i]);
        return;
      }
    }
    // Mouse hover + click on rows.
    state.menuHover = -1;
    rows.forEach((row, i) => {
      if (input.mouseX > VIEW_W / 2 - 270 && input.mouseX < VIEW_W / 2 + 270 &&
          input.mouseY > row.y - 24 && input.mouseY < row.y + 14) {
        state.menuHover = i;
        if (input.mouseClicked) stationRowAction(row);
      }
    });
    return;
  }

  // Screen: playing.
  if (state.rescue) {
    if (input.wasPressed('Digit1')) {
      if (!callRescue(state, true)) {
        state.events.push('denied');
      }
    } else if (input.wasPressed('Digit2')) {
      callRescue(state, false);
    }
    return;
  }
  if (input.wasPressed('KeyP')) {
    state.screen = 'paused';
    return;
  }
  if (input.wasPressed('KeyH')) {
    state.screen = 'help';
    return;
  }
  if (input.wasPressed('KeyM')) {
    selectedSystem = state.systemId;
    state.screen = 'starmap';
    return;
  }
  if (input.wasPressed('KeyN')) {
    state.muted = !state.muted;
    sound.setMuted(state.muted);
    return;
  }
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const animTime = now / 1000;

  handleKeys();

  if (state.screen === 'playing' && !state.paused) {
    const cam = camera();
    const mouseWorld = { x: input.mouseX + cam.x, y: input.mouseY + cam.y };
    const li = shotInput || input.toLogicInput(mouseWorld);
    updateGame(state, li, dt);
    drainEvents();
    sound.setThrust(state.ship.thrusting && !state.docked);
  } else {
    sound.setThrust(false);
    // Toasts still fade on menu screens.
    for (const t of state.toasts) t.t -= dt;
    state.toasts = state.toasts.filter((t) => t.t > 0);
    drainEvents();
  }

  const cam = camera();
  drawGame(ctx, state, {
    camX: cam.x,
    camY: cam.y,
    time: animTime,
    selectedSystem,
  });

  input.clearEdges();
  requestAnimationFrame(frame);
}

// Test handle: the automated playtest drives the real game through this.
window.VOIDFALL = {
  get state() { return state; },
  restart,
  version: 'voidfall-1.0.0',
};

requestAnimationFrame(frame);
