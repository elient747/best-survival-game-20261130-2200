# Emberwild — Survive the Hollow Night

[![make.fun · best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/elient747/best-survival-game-20261130-2200/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/elient747/best-survival-game-20261130-2200/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

An original top-down survival game that plays offline in a desktop browser
from static files — no network, no build step. Wren, a lone forager,
gathers wood, stone, berries and fibre by day, builds a campfire, spike
fence and lean-to before dark, and survives the shade-wolves that hunt
after dusk. Entry for make.fun's
[Make the best survival game](https://make.fun/bounty/best-survival-game-20261130-2200)
bounty ($100, 50 places).

## Play

Serve `game/` with any static server and open `index.html`, or run
`node serve.ts` if present. Controls:

- **WASD / arrows** — walk
- **Click** — chop, gather, place a selected building
- **1 / 2 / 3** — pick a blueprint: Campfire (4 wood + 2 stone), Spike fence
  (3 wood), Lean-to (5 wood + 2 fibre)
- **F** — eat a berry (+26 hunger)
- **R** — restart after the night takes you

## The loop

- **Day (90 s):** gather. Trees give wood, bushes give berries, stones
  give stone, flax gives fibre. Everything regrows at dawn.
- **Dusk:** build. A lit campfire warms you, heals you and keeps wolves
  circling outside its glow. A lean-to slows hunger; spikes hurt wolves
  that press in.
- **Night (60 s):** survive. Up to three shade-wolves hunt you; two axe
  hits end one, and its pelt becomes fibre. Hunger falls all the time —
  starving drains health.
- **Score:** days survived, resources gathered, things built, wolves
  driven off.

## Files

- `main.ts` — the hand-in program (Node 22, stdlib only): copies `game/`
  and `screenshots/` to the output folder and writes `dossier.json` with
  the vendored make.fun library. It never deletes the output folder
  itself, only the contents of `game/` and `screenshots/` inside it.
- `game/index.html` — the page; `game/src/` — the game, one file per job:
  `main.js` (loop + input), `world.js` (seeded vale), `player.js`
  (Wren), `wolves.js` (the threat), `crafting.js` (pouch + building),
  `render.js` (all drawing + day/night light), `audio.js` (procedural
  sounds), `shots.js` (deterministic screenshot scenes), `random.js`
  (seeded RNG).
- `screenshots/` — 4 real renders of the game's own code in desktop
  Chrome: day, gathering, night at the campfire, and the built camp.
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged.

## Screenshot scenes

The game reads `?shot=day|gather|night|build&seed=1` to stage one honest
moment of play deterministically — the same code path as live play, with
the clock, pouch, buildings and wolves set for that scene.

## Licence

MIT — see `LICENSE`.
