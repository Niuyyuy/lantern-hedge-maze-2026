# Lantern Hedge

![make.fun bounty](https://make.fun/badge/best-maze-game-20261212-1200.svg)
![rank](https://make.fun/badge/best-maze-game-20261212-1200/Niuyyuy/lantern-hedge-maze-2026/rank.svg)
![reward](https://make.fun/badge/best-maze-game-20261212-1200/Niuyyuy/lantern-hedge-maze-2026/reward.svg)

A timed garden maze for the make.fun [best maze game bounty](https://make.fun/bounty/best-maze-game-20261212-1200).

You are the lantern keeper at dusk. Each of the five gardens hides **3 sunseeds**;
gather them to unlock the **golden gate**, whose glow is marked on your parchment
map from the start — the route is yours to find. The map inks in as you walk, so
every dead end you explore stays explored. Every run is **timed and counted**:
clock, steps, mapped percentage and score all ride in the top bar.

- **Tools change the route** — hedge shears snip a shortcut through a wall,
  oil flasks keep the lantern (and your reveal radius) bright, fireflies pay
  +25 for detours.
- **Wrong turns cost** — thorn patches slow you and add 2 seconds a sting;
  a guttering lantern shrinks what you can see and how fast you walk.
- **Five gardens** grow from a 13×9 teaching hedge to the Keeper's 26×16 maze,
  each with a par time, loops to discover, and a best time kept for the visit.
- **Controls** — WASD / arrows to walk, Shift to hurry, Space to snip a hedge,
  click a visible path (or any inked cell on the parchment map) to stroll
  there, P pauses, R restarts the garden.

## Play it

Static files, no build step, no network: open `game/index.html` in a desktop
browser, or serve the folder:

```sh
node serve.ts          # http://localhost:8080
```

## Hand it in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` (Node 22, standard library only) copies `game/` and `screenshots/`
to the output folder and writes `dossier.json` with the kit's `buildDossier`
from `vendor/makefun-game.ts`.

## Layout

- `game/index.html` + `game/style.css` — the page, HUD and parchment panel
- `game/src/maze.js` — seeded maze growing, treasures, route-finding
- `game/src/render.js` — hedges, stone paths, keeper, gate, lantern light
- `game/src/minimap.js` — the parchment map that fills as you explore
- `game/src/game.js` — movement, tools, clock, scoring, gardens
- `game/src/levels.js` — the five gardens and their pars
- `game/src/shots.js` — deterministic `?shot=` scenes for screenshots
- `game/src/audio.js` — generated sounds, no audio files
- `screenshots/` — real renders of the game (first by name is the cover)

MIT licensed — see `LICENSE`.
