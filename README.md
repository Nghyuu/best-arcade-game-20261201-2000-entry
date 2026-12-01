# STAR SALVAGE

[![bounty](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/Nghyuu/best-arcade-game-20261201-2000-entry/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/Nghyuu/best-arcade-game-20261201-2000-entry/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000)

**STAR SALVAGE** is an original arcade game: pilot a salvage tug through a
debris field, grab drifting cargo pods, and dodge — or blast — tumbling
asteroids. One rule learned in ten seconds, a hundred waves to master.

## How to play

- **WASD / Arrow keys** — fly the tug (same-frame thrust)
- **Mouse** — aim the harpoon
- **Click / Space** — fire a harpoon bolt (big rocks split into two small ones)
- **P** — pause, **R** — instant restart

## The rules

- Touch a cargo pod to salvage it: **+50**, golden pods pay **+150**.
- Grab pods quickly to build a **combo up to x5**; the multiplier applies to
  everything, including near misses.
- Fly close past an asteroid without touching it: **NEAR MISS +25** — risk pays.
- Shooting a big asteroid scores **+40** and splits it; small ones pay **+60**.
- Clear every pod in a wave for a **wave-clear bonus** and a harder next wave:
  more rocks, faster rocks, more pods.
- Three lives. A hit costs one and resets the combo; the tug flashes with
  mercy invulnerability while it recovers. The game-over screen always says
  exactly what killed you.

## Tech

- Plain Canvas 2D + vanilla JavaScript ES modules, no libraries, no network:
  every sprite is drawn with canvas primitives and every sound is
  synthesised live with the WebAudio API.
- Source is split by job: `config.js` (tuning), `random.js` (seeded RNG),
  `input.js` (keyboard + mouse), `audio.js` (synth SFX), `entities.js`
  (tug / rocks / pods / bolts / particles), `world.js` (state, waves,
  scoring, collisions), `render.js` (all drawing), `shots.js`
  (deterministic screenshot states), `main.js` (loop + boot).
- Screenshot states via URL: `?shot=title`, `?shot=play`, `?shot=action`,
  `?shot=over` — fixed-seed renders of the game's own running code.

Open `game/index.html` in a desktop browser and play. No build step.
