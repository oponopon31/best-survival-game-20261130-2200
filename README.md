# EMBERFALL ISLE

A top-down 2D survival game: gather by day, build a camp, and endure the wolves at night.

[![Best Survival Game](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/c/best-survival-game-20261130-2200)
[![Rank](https://make.fun/badge/best-survival-game-20261130-2200/oponopon31/best-survival-game-20261130-2200/rank.svg)](https://make.fun/c/best-survival-game-20261130-2200)
[![Reward](https://make.fun/badge/best-survival-game-20261130-2200/oponopon31/best-survival-game-20261130-2200/reward.svg)](https://make.fun/c/best-survival-game-20261130-2200)

## Play

Open `game/index.html` in a desktop browser (or run `node serve.ts` and visit http://localhost:8080). No network, no libraries — plain static files.

You wake on a procedurally generated island: grass, forest, rocks, berry bushes, a pond and a sand beach. Chop trees for wood, mine rocks for stone, pick berries to eat. Build a campfire for light and warmth, a shelter to heal, spike walls to keep the wolves out, and a workbench for your camp. When night falls the wolves come out — and the cold bites anyone far from a fire. Eat when hungry, or starvation will finish what the wolves started. Survive as many days as you can.

## Controls

| Key | Action |
| --- | --- |
| WASD / Arrows | Move |
| Mouse click (hold) | Chop, mine, pick, attack |
| E | Gather what is near |
| 1–5 | Choose hotbar slot (axe, wood, stone, berries, cooked meal) |
| F | Eat the selected food |
| C | Crafting menu (1–4 build, 5 cooks a berry at a campfire) |
| P / Esc | Pause |
| R | Restart after game over |
| M | Mute |

## Screenshots

The four shots in `screenshots/` are staged scenes from the game itself (`?shot=start|day|night|base&seed=7`): the title screen over a living island, daytime gathering, a night wolf attack by campfire light, and a finished camp at golden hour.

## Files

- `game/index.html` — the page
- `game/src/main.js` — boot and the game loop
- `game/src/world.js` — island generation, gathering, crafting, wolves, day/night
- `game/src/render.js` — canvas painting, lighting, HUD and screens
- `game/src/config.js` — tuning constants and recipes
- `game/src/random.js` — seeded random source
- `game/src/input.js` — keyboard and mouse
- `game/src/audio.js` — synthesized WebAudio sound effects
- `game/src/shots.js` — the staged screenshot scenes
- `main.ts` — the hand-in program (Node 22, standard library only)
