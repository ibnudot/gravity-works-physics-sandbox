# Gravity Works — Physics Sandbox

[![make.fun · best-physics-sandbox-game-20261129-0300](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/ibnudot/gravity-works-physics-sandbox/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/ibnudot/gravity-works-physics-sandbox/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)

Entered on [make.fun](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300) — "Make the best physics sandbox game" ($100).

A complete 2D physics sandbox with a hand-written rigid-body engine
(no library): drag balls, boxes, planks and motor wheels into the world,
rope them together, pin them to the sky, spring them apart — then set off
a bomb and watch your structure collapse in glorious slow physics.

## Three challenges, one sandbox

- **Bridge the Gap** (par 6) — span the chasm with planks and ropes and roll
  the steel ball into the golden cup.
- **Tower High** (par 8) — stack crates and planks above the red line and
  hold it for 3 seconds.
- **Knock Them Down** (par 3) — three balls only: knock every target crate
  off its platform.
- **Free Play** — no goal, no timer. A pyramid, a seesaw and a hanging ball
  to start from.

## How to play

Open `game/index.html` in a desktop browser (static files, no server and
no network needed), or run `node serve.ts` and open http://localhost:8080.

- **Mouse** — drag parts, fling them, build with the toolbar
- **Keys 1–0** — tools: Grab, Ball, Box, Plank, Wheel, Rope, Spring, Pin,
  Bomb, Erase
- **Space** — pause / resume · **R** — next challenge · **C** — clear ·
  **B** — fire a ball (Knock Them Down)
- **Gravity slider** — from zero-G float to 2× gravity crush
- All sound is synthesised WebAudio — no audio files, no network.

## Layout

- `game/index.html` + `game/src/*.js` — the game, vanilla JS + canvas:
  `physics.js` is the engine (circles, boxes, SAT collisions, ropes,
  springs, pins, motors), `world.js` the challenges, `render.js` the
  drawing, `input.js` the tools, `audio.js` the synth, `config.js` the
  deterministic screenshot scenes, `main.js` the loop.
- `main.ts` — the make.fun hand-in program (Node 22, standard library only)
- `screenshots/` — 4 real renders of the game's own code
- `shots.json` — the `?shot=` scenes behind the screenshots

## Screenshots

1. `1-start.jpg` — title screen over the free-play playground
2. `2-play.jpg` — the bridge challenge mid-attempt: roped planks, rolling ball
3. `3-collapse.jpg` — the tower mid-collapse, crates tumbling
4. `4-end.jpg` — goal reached: ball in the golden cup, confetti falling
