// main.js — boot and the game loop for STAR SALVAGE.
// One job: wire the modules together, run requestAnimationFrame, and fit
// the canvas to the window. All rules live in world.js, all drawing in
// render.js; this file only moves time forward.

import { CONFIG } from './config.js';
import { createAudio } from './audio.js';
import { createInput } from './input.js';
import { render } from './render.js';
import { createWorld } from './world.js';
import { applyShot, shotFromUrl } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = CONFIG.width;
canvas.height = CONFIG.height;

const audio = createAudio();
const input = createInput(canvas);
const api = createWorld(audio);
const world = api.world;

// Fit the 960x600 playfield into the window, keeping its aspect.
function fitCanvas() {
  const scale = Math.min(window.innerWidth / CONFIG.width, window.innerHeight / CONFIG.height);
  canvas.style.width = `${Math.floor(CONFIG.width * scale)}px`;
  canvas.style.height = `${Math.floor(CONFIG.height * scale)}px`;
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

// First gesture unlocks audio (browsers require one).
window.addEventListener('pointerdown', () => audio.unlock(), { once: false });
window.addEventListener('keydown', () => audio.unlock(), { once: false });

// Screenshot mode: a fixed seeded state, drawn every frame, never advanced.
const shot = shotFromUrl();
if (shot !== null) {
  world.shotMode = shot;
  applyShot(api, shot);
  render(ctx, world);
} else {
  // Normal play: a fixed-step loop, clamped so a stalled tab cannot jump time.
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
    last = now;
    api.update(dt, input);
    render(ctx, world);
    input.endFrame();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

// Expose the world for debugging in the console (harmless in play).
window.__starSalvage = { world, api, CONFIG };
