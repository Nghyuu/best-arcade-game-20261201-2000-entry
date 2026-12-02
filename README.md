# VEIN RUSH

[![make.fun bounty](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/Nghyuu/best-arcade-game-20261201-2000-entry/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/Nghyuu/best-arcade-game-20261201-2000-entry/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000)

A mine-cart rail runner. You ride a cart down three parallel rails deep
inside a gold mine. Switch rails, grab the gold, dodge the boulders, and
mind the gaps — a missing stretch of rail means a long fall.

## How to play

Open `game/index.html` in a desktop browser. No build step, no network:
the whole game is static files under `game/`, and every sound is
synthesized live with WebAudio.

- **Collect gold nuggets** on the rails to score. Nuggets collected in a
  row without a miss build a **combo multiplier up to ×5**.
- **Golden nuggets** are rare, worth 5× a normal nugget, and sit on the
  riskier rails.
- **Boulders** block rails. Hitting one costs a life; the cart crashes and
  respawns with a brief invulnerability flash.
- **Gaps** in the rails appear from wave 3 on. Switch rails before a gap
  or lose a life.
- Speed and obstacle density rise every wave. You have **3 lives**.

## Controls

| Key / input | Action |
| --- | --- |
| Left / Right arrows or A / D | Switch rails |
| Mouse move / click | Steer to the rail under the pointer |
| P | Pause |
| R | Restart |
| Enter / Space / click | Start, or ride again after game over |
| M | Mute / unmute |

## Screens

Title screen, gameplay with score (top centre), lives as mine-cart icons
(top left), wave and depth (top right), and a combo meter — and a game-over
screen showing the final score and the deepest wave reached.

## Files

- `main.ts` — hands the entry in: copies `game/` and `screenshots/` to
  `$MAKEFUN_OUTPUT_DIR` and writes `dossier.json` (Node 22, stdlib only).
- `vendor/makefun-game.ts` — the make.fun dossier library, copied from the
  kit unchanged.
- `game/index.html` — the page.
- `game/src/config.js` — tuning: speeds, spawn rates, scoring, waves.
- `game/src/track.js` — the world model: entities, spawning, collisions.
- `game/src/render.js` — all canvas art: mine, rails, cart, HUD, screens.
- `game/src/audio.js` — WebAudio synth effects (pickup, fanfare, crash).
- `game/src/input.js` — keyboard and mouse.
- `game/src/main.js` — the loop, the state machine, and the `?shot=`
  scenes used for the screenshots.

## License

MIT — see `LICENSE`.
