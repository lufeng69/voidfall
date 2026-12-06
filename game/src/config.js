// VOIDFALL: Journey Home — configuration and world data.
// All numbers that tune the game live here: ship, economy, hazards, and the
// five star systems with their stations, fragment sites and discoveries.

export const WORLD_SIZE = 3600; // each star system is a 3600 x 3600 field
export const VIEW_W = 1280;
export const VIEW_H = 720;

export const SHIP = {
  radius: 14,
  thrust: 340, // acceleration, px/s^2 (engine Mk2 multiplies by 1.45)
  maxSpeed: 320, // engine Mk2 raises this to 420
  drag: 0.35, // velocity damping per second (fraction kept: e^-drag*dt)
  turnRate: 9, // how fast the nose eases toward the velocity direction
  thrustFuelPerSec: 1.1,
  maxHull: 100,
  maxFuel: 100,
};

export const ECONOMY = {
  jumpFuel: 15,
  ironPrice: 6,
  crystalPrice: 14,
  refuelCreditsPerFuel: 0.5, // 1 credit buys 2 fuel
  repairCreditsPerHull: 0.5, // 1 credit repairs 2 hull
  rescueCost: 50,
  rescueFuel: 30,
  cargoCap: 20,
  cargoCapUpgraded: 40,
};

export const UPGRADES = [
  { id: 'engine', name: 'Engine Mk II', cost: 120, desc: '+45% thrust, +100 top speed' },
  { id: 'shield', name: 'Aegis Shielding', cost: 150, desc: '+50 max hull, slow hull regen' },
  { id: 'cargo', name: 'Cargo Hold Mk II', cost: 90, desc: 'Cargo capacity 20 -> 40' },
  { id: 'drill', name: 'Drill Mk II', cost: 110, desc: 'Mine twice as fast' },
];

export const SCORES = {
  discovery: 100,
  fragment: 500,
  droneKill: 25,
  anomalyBonus: 100,
};

// Mining: one chunk per chunkTime seconds of holding the laser on a rock.
export const MINING = {
  range: 150,
  chunkTime: 0.9,
  he3Fuel: 12, // a Helium-3 chunk refines straight into fuel
};

// The Core Drive fragment lives in a derelict "Ark" in each of these systems.
export const FRAGMENT_SYSTEMS = ['ember', 'frostveil', 'thorn'];

export const SYSTEMS = [
  {
    id: 'solara',
    name: 'Solara',
    tagline: 'Home system — calm lanes, rich iron fields.',
    hue: 210, // deep blue
    sun: { x: 1800, y: 1800, r: 150, color: '#ffd76a' },
    planets: [
      { x: 900, y: 700, r: 90, color: '#4a7fb5', ring: false, name: 'Terra Minor' },
      { x: 2800, y: 2600, r: 60, color: '#b5724a', ring: true, name: 'Rust Belt' },
    ],
    asteroids: { count: 26, iron: 0.55, crystal: 0.2, he3: 0.25 },
    drones: 0,
    radiation: [],
    anomalies: 1,
    station: { id: 'helios', name: 'Helios Station', x: 1800, y: 1150, upgrades: true },
    fragment: null,
    discoveries: [
      { id: 'derelict-solara', kind: 'derelict', name: 'Derelict Freighter KS-9', x: 700, y: 2700 },
    ],
    links: ['ember'],
  },
  {
    id: 'ember',
    name: 'Ember Reach',
    tagline: 'A scorched system — radiation storms and solar flares.',
    hue: 18, // burnt orange
    sun: { x: 1800, y: 1800, r: 210, color: '#ff7a3c' },
    planets: [
      { x: 2600, y: 900, r: 80, color: '#8a3b2e', ring: false, name: 'Cinder' },
    ],
    asteroids: { count: 24, iron: 0.45, crystal: 0.35, he3: 0.2 },
    drones: 3,
    radiation: [
      { x: 900, y: 1200, r: 230 },
      { x: 2700, y: 2400, r: 200 },
    ],
    anomalies: 1,
    station: null,
    fragment: { site: 'Ark of Embers', x: 2900, y: 700 },
    discoveries: [
      { id: 'beacon-ember', kind: 'beacon', name: 'Ancient Beacon', x: 600, y: 600 },
    ],
    links: ['solara', 'frostveil'],
    flares: true,
  },
  {
    id: 'frostveil',
    name: 'Frostveil',
    tagline: 'Frozen dark — crystal fields and a lonely outpost.',
    hue: 190, // ice cyan
    sun: { x: 1800, y: 1800, r: 110, color: '#bfe8ff' },
    planets: [
      { x: 800, y: 900, r: 110, color: '#9fd8e8', ring: true, name: 'Glacier' },
      { x: 2900, y: 2800, r: 55, color: '#6f8fa8', ring: false, name: 'Shard' },
    ],
    asteroids: { count: 26, iron: 0.3, crystal: 0.5, he3: 0.2 },
    drones: 2,
    radiation: [
      { x: 2400, y: 1100, r: 210 },
    ],
    anomalies: 1,
    station: { id: 'frostveil-outpost', name: 'Frostveil Outpost', x: 1800, y: 2400, upgrades: false },
    fragment: { site: 'Ark of Frost', x: 700, y: 2900 },
    discoveries: [
      { id: 'derelict-frostveil', kind: 'derelict', name: 'Frozen Derelict', x: 2900, y: 800 },
    ],
    links: ['ember', 'thorn'],
    flares: false,
  },
  {
    id: 'thorn',
    name: 'Thorn Nebula',
    tagline: 'A dense, hostile nebula — the last fragment waits here.',
    hue: 290, // violet
    sun: { x: 1800, y: 1800, r: 90, color: '#d9a7ff' },
    planets: [
      { x: 1000, y: 2600, r: 70, color: '#7a5aa8', ring: false, name: 'Briar' },
    ],
    asteroids: { count: 34, iron: 0.4, crystal: 0.35, he3: 0.25 },
    drones: 3,
    radiation: [],
    anomalies: 1,
    station: null,
    fragment: { site: 'Ark of Thorns', x: 2900, y: 2900 },
    discoveries: [
      { id: 'beacon-thorn', kind: 'beacon', name: 'Ancient Beacon', x: 700, y: 700 },
    ],
    links: ['frostveil', 'core'],
    flares: true,
  },
  {
    id: 'core',
    name: 'The Core',
    tagline: 'The heart of the sector — the Core Forge waits.',
    hue: 150, // green
    sun: { x: 1800, y: 1800, r: 170, color: '#a7ffd2' },
    planets: [
      { x: 900, y: 900, r: 100, color: '#4a9a7a', ring: true, name: 'Verdant' },
    ],
    asteroids: { count: 16, iron: 0.5, crystal: 0.3, he3: 0.2 },
    drones: 0,
    radiation: [],
    anomalies: 0,
    station: { id: 'core-forge', name: 'Core Forge', x: 1800, y: 1100, upgrades: true },
    fragment: null,
    discoveries: [],
    links: ['thorn'],
  },
];

export function systemById(id) {
  return SYSTEMS.find((s) => s.id === id);
}

// Quest stages, in order. The tracker shows the first stage that is not done.
export const QUEST_STAGES = [
  { id: 'mine', title: 'Mine 5 Iron ore in Solara', hint: 'Hold SPACE near a grey asteroid.' },
  { id: 'frag1', title: 'Recover Fragment I — Ember Reach', hint: 'Jump via the star map (M). Hold E at the Ark.' },
  { id: 'frag2', title: 'Recover Fragment II — Frostveil', hint: 'Beware the radiation zones.' },
  { id: 'frag3', title: 'Recover Fragment III — Thorn Nebula', hint: 'Drones guard the Ark. Click to fire.' },
  { id: 'assemble', title: 'Assemble the Core Drive at the Core Forge', hint: 'Dock at the Core Forge in The Core.' },
  { id: 'home', title: 'Make the final jump home', hint: 'Open the star map (M) and jump home.' },
  { id: 'done', title: 'Journey complete', hint: '' },
];
