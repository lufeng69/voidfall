# VOIDFALL — Journey Home

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/lufeng69/voidfall/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/lufeng69/voidfall/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

A space exploration game built for the make.fun "Make the best space exploration game" bounty. Your ship's Core Drive is shattered across three dead Arks. Mine, trade, upgrade, dodge solar flares, radiation and drones — recover all three fragments, rebuild the Drive at the Core Forge, and make the final jump home.

Play it: serve `game/` with any static server and open `game/index.html` in a desktop browser. Keyboard and mouse, no network, no install.

## Run it

```sh
node main.ts            # stage the submission bundle (game/ + screenshots/ + dossier.json) and exit
node main.ts --serve    # stage, then serve the game on http://127.0.0.1:8080 (PORT or --port to change it)
```

Bounty: [Make the best space exploration game](https://make.fun/bounty/best-space-exploration-game-20261204-1200).

## How to play

1. **Fly** — WASD or arrow keys thrust in any direction. Your ship has real inertia: thrust, coast, and watch your fuel.
2. **Mine** — hold SPACE near an asteroid to cut it open. Iron and Crystal sell for credits; Helium-3 refines straight into fuel.
3. **Trade** — dock at a station (press E) to refuel, repair, sell ore, and buy upgrades: Engine Mk II, Aegis Shielding, Cargo Hold Mk II, Drill Mk II.
4. **Explore** — five star systems on the star map (M): Solara, Ember Reach, Frostveil, Thorn Nebula, The Core. Jumps cost 15 fuel and only run between linked systems.
5. **Recover** — each of Ember Reach, Frostveil and Thorn Nebula hides one Core Drive fragment in a derelict Ark, guarded by drones, radiation and solar flares. Hold E at the Ark to extract it.
6. **Go home** — with all three fragments, dock at the Core Forge, assemble the Core Drive, and jump home. That is the ending; your score is discoveries, fragments and a time bonus.

- `Enter` start / play again, `P` pause, `H` help, `M` star map, `N` mute, `Click` / `X` fire the pulse cannon, `Esc` close menus.

## The exploration at its heart

Most space games hand you a sandbox and no reason to leave it. VOIDFALL is a journey with a destination: every system is a leg of one route home, every fragment is a reason to brave a worse neighborhood, and fuel is the clock that keeps you honest. The same rocks that pay for your upgrades are the fuel that gets you to the next star — spend too much getting rich in Solara and you will be calling a rescue tug in the Thorn Nebula.

## What is in here

- `game/` — the playable game: `index.html` plus ES modules under `game/src/` (world data, pure game logic, canvas rendering, input, synthesized sound, screenshot staging). All art is drawn in code, all sound is synthesized with WebAudio.
- `screenshots/` — four real renders of the game: title, mining in Solara, the star map, and the Helios Station trade menu.
- `main.ts` — the hand-in program (Node 22, standard library only): copies `game/` and `screenshots/` to `/output` and writes `dossier.json` with the vendored make.fun library.
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged.

Built with Muse. Referral code: `kcn5v9j0`
