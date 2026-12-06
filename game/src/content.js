// Flavor text: captain's logs found at derelicts and beacons, and the
// random events an anomaly can trigger. All original writing for this game.

export const LOGS = {
  'derelict-solara': {
    title: 'Derelict Freighter KS-9',
    lines: [
      '"Day 214. The holds are empty and the crew is gone,',
      'but the coffee machine still works. Priorities."',
      '— Last entry, Capt. I. Marsh',
    ],
  },
  'beacon-ember': {
    title: 'Ancient Beacon',
    lines: [
      '"We lit this beacon so no one else would have to',
      'guess where the dark begins. The Core Drive was',
      'real. It was here. It is in pieces now."',
    ],
  },
  'derelict-frostveil': {
    title: 'Frozen Derelict',
    lines: [
      '"The ice got in through a hull crack the size of',
      'a thumbnail. The crew sang to keep warm.',
      'Their song is still on the black box."',
    ],
  },
  'beacon-thorn': {
    title: 'Ancient Beacon',
    lines: [
      '"Three Arks carried the Drive apart, so no single',
      'hand could take it home. Whoever reads this:',
      'the Forge at the Core still remembers how."',
    ],
  },
};

// Anomaly events, weighted by the roll the game draws.
export const ANOMALY_EVENTS = [
  { id: 'fuel', weight: 3, text: 'Anomaly: a Helium bloom! +25 fuel.', apply: (s) => { s.ship.fuel = Math.min(s.ship.maxFuel, s.ship.fuel + 25); } },
  { id: 'credits', weight: 3, text: 'Anomaly: a cache of old trade credits! +50 credits.', apply: (s) => { s.credits += 50; } },
  { id: 'surge', weight: 2, text: 'Anomaly: an energy surge fries your hull! -10 hull.', apply: (s) => { damageShip(s, 10, true); } },
  { id: 'ripple', weight: 2, text: 'Anomaly: a time ripple. You feel faster. +100 score.', apply: (s) => { s.score += 100; } },
];

// Damage helper lives here so anomaly text and the logic share one rule:
// shields halve all damage; hull never drops below 0.
export function damageShip(state, amount, ignoreInvuln) {
  const s = state;
  if (!ignoreInvuln && s.ship.invuln > 0) return 0;
  let dmg = amount;
  if (s.upgrades.shield) dmg = Math.ceil(dmg / 2);
  s.ship.hull = Math.max(0, s.ship.hull - dmg);
  if (!ignoreInvuln) s.ship.invuln = 0.6;
  return dmg;
}
