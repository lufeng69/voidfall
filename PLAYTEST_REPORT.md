# VOIDFALL — Playtest Report

Tested 2026-12-06. Two harnesses, both written for this game in /tmp
(not part of the repo): a headless Node simulation of the pure logic
(`/tmp/vf-test/playthrough.mjs`) and a real-browser CDP driver
(`/tmp/vf-test/browser-test.mjs`, Playwright headless-shell Chromium 159,
Node stdlib only, throwaway static server on 127.0.0.1:8471).

## 1. Headless full playthrough — 43/43 PASS

A scripted autopilot drove the real `logic.js` from title to win:

- Initial state: title screen, Solara, 100 fuel / 100 hull, 40 credits,
  quest stage 0 ("Mine 5 Iron ore").
- Mined 5 iron; quest advanced to Fragment I; cargo held the iron.
- Thrust drains fuel (measured).
- Helios Station: sell cargo, refuel, repair; bought Engine Mk II;
  cannot buy the same upgrade twice; jump with 5 fuel correctly refused.
- Ember Reach: jump cost 15 fuel; 3 drones guarding the Ark; drones
  hunted down; Fragment I extracted (+500 score).
- Frostveil: outpost visit works; outpost correctly refuses to sell
  upgrades; Fragment II extracted.
- Thorn Nebula: Fragment III extracted; quest advanced to "assemble".
- The Core: docked at Core Forge; Core Drive assembled; quest advanced
  to "jump home"; final jump wins the game; win stats recorded.
- **Win run: score 3,480, time 1:10 sim, discoveries 1/8, kills 8,
  jumps 5, ore mined 6.** (Autopilot flies optimal direct lines; a human
  run is estimated at 15–25 minutes.)
- Unit checks: asteroid collision damages hull; out-of-fuel offers rescue
  (free tow costs half the cargo, paid tow costs 50 cr, both deliver to a
  station with 30 fuel); radiation can kill (game over screen); derelict
  discovery opens its captain's log (+100 score); no NaN in ship state
  after 60 s idle; fuel never goes below 0.

## 2. Browser test (real Chromium) — 16/16 PASS, 0 console errors

- All 4 screenshots captured from the live game (`?shot=` staging):
  1-title (cover), 2-mining, 3-starmap, 4-station — 1280x720 JPEGs.
- Boots to the title screen; Enter starts the game.
- WASD thrust moves the ship (measured displacement) and drains fuel.
- M opens the star map; Esc closes it. P pauses and resumes. H opens
  and closes help. Mouse click fires a pulse (projectile observed).
- Zero console errors, exceptions, or failed requests across all loads
  (title, 4 staged shots, interactive session).

## 3. Screenshots visually verified

All four were opened and inspected: title (full-bleed, prompt visible),
mining (ship, laser, iron/crystal/He-3 rocks, station ring, sun, full HUD),
star map (5 systems, links, fragment status, jump prompt), station menu
(refuel/repair/sell/upgrades with prices). Two visual bugs found this way
and fixed: canvas CSS sizing (game rendered small inside the window) and
the world-object camera bug (see BUILD_TRANSCRIPT.md).

## 4. Known issues / balance notes

- **Not a full human playthrough.** The win path is verified end-to-end
  by the autopilot; no human has played it. Estimated human time 15–25
  min for a focused run.
- **Fuel economy is deliberately tight:** 4 jumps cost 60 fuel of a
  100 tank; thrust drains 1.1/s. Helium-3 (+12 fuel/chunk) is common and
  stations refuel, and the rescue tug is the safety net. A player who
  ignores He-3 and thrusts constantly will get stranded — by design, but
  it is the most likely frustration point.
- **Discoveries are optional side content** (8 total). The autopilot only
  found 1/8 on the optimal route; a player exploring will find more.
- **No persistence:** best score is kept in memory only (no localStorage,
  no cookies — keeps the game safe under makefun.gg hosting rules).
- **Audio** is WebAudio-synthesized and starts on first gesture; in
  headless Chromium it initialized with no errors, but real-browser sound
  balance (thrust hum vs. effects) has not been ear-checked.
