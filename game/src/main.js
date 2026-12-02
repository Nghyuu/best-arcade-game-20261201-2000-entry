// VEIN RUSH — main.js
// Wires everything together: the loop, the state machine (title / playing /
// paused / game over), input routing, sound triggers, and the deterministic
// ?shot= scenes the screenshots are taken from.

import { CONFIG, clamp, lerp } from './config.js';
import { Track } from './track.js';
import { Renderer } from './render.js';
import { SoundBank } from './audio.js';
import { Input } from './input.js';

const canvas = document.getElementById('game');
const renderer = new Renderer(canvas);
const sounds = new SoundBank();
const input = new Input(canvas);
const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const shotSeed = Number(params.get('seed') || 7);

const track = new Track(shotSeed);
let state = 'title'; // title | playing | paused | gameover
let scroll = 0;
let cartPixelX = 0;
let lastTime = performance.now();
let frozen = false; // shot scenes hold still for the camera
let readyFlag = false;

function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.floor(window.innerWidth * dpr);
  canvas.height = Math.floor(window.innerHeight * dpr);
  canvas.style.width = `${window.innerWidth}px`;
  canvas.style.height = `${window.innerHeight}px`;
}
window.addEventListener('resize', resize);
resize();

function startGame() {
  track.reset();
  track.cartX = renderer.layout().railXs[1];
  cartPixelX = track.cartX;
  scroll = 0;
  state = 'playing';
  sounds.unlock();
}

function toGameOver() {
  state = 'gameover';
  sounds.gameOver();
}

/** Fixed, deterministic scenes for screenshots (?shot=start|play|gold|end). */
function setupShot(name) {
  frozen = true;
  const lay = renderer.layout();
  track.reset();
  track.cartX = lay.railXs[1];
  cartPixelX = track.cartX;
  if (name === 'start') {
    state = 'title';
  } else if (name === 'play') {
    state = 'playing';
    track.score = 1250;
    track.wave = 3;
    track.streak = 3;
    track.combo = 3;
    track.depth = 412;
    track.entities = [
      { kind: 'nugget', rail: 1, y: lay.cartY - 190 },
      { kind: 'nugget', rail: 0, y: lay.cartY - 320 },
      { kind: 'golden', rail: 2, y: lay.cartY - 260 },
      { kind: 'boulder', rail: 2, y: lay.cartY - 430 },
      { kind: 'boulder', rail: 0, y: lay.cartY - 520 },
      { kind: 'nugget', rail: 1, y: lay.cartY - 470 },
    ];
    track.cartRail = 1;
  } else if (name === 'gold') {
    state = 'playing';
    track.score = 2310;
    track.wave = 4;
    track.streak = 4;
    track.combo = 4;
    track.depth = 588;
    track.entities = [
      { kind: 'golden', rail: 1, y: lay.cartY - 95 },
      { kind: 'nugget', rail: 1, y: lay.cartY - 240 },
      { kind: 'boulder', rail: 2, y: lay.cartY - 120 },
      { kind: 'boulder', rail: 0, y: lay.cartY - 300 },
      { kind: 'gap', rail: 0, y: lay.cartY - 430, len: 110 },
      { kind: 'nugget', rail: 2, y: lay.cartY - 380 },
    ];
    track.cartRail = 1;
    renderer.sparks(lay.railXs[1], lay.cartY - 95, 10);
  } else if (name === 'end') {
    state = 'gameover';
    track.score = 2840;
    track.wave = 6;
    track.depth = 912;
    track.lives = 0;
  }
}

function handleActions(actions) {
  for (const a of actions) {
    if (a.type === 'mute') {
      sounds.toggleMute();
      continue;
    }
    if (a.type === 'start') {
      sounds.unlock();
      if (state === 'title' || state === 'gameover') startGame();
      continue;
    }
    if (a.type === 'restart') {
      if (state === 'playing' || state === 'paused' || state === 'gameover') startGame();
      continue;
    }
    if (a.type === 'pause') {
      if (state === 'playing') state = 'paused';
      else if (state === 'paused') state = 'playing';
      continue;
    }
    if (a.type === 'click') {
      sounds.unlock();
      if (state === 'title' || state === 'gameover') {
        startGame();
        continue;
      }
      if (state === 'playing') {
        const lay = renderer.layout();
        const rail = nearestRail(a.x, lay);
        if (track.steerTo(rail)) sounds.click();
      }
      continue;
    }
    if (state !== 'playing') continue;
    if (a.type === 'left' && track.switchRail(-1)) sounds.click();
    if (a.type === 'right' && track.switchRail(1)) sounds.click();
  }
}

function nearestRail(x, lay) {
  let best = 0;
  let bestDist = Infinity;
  lay.railXs.forEach((rx, i) => {
    const d = Math.abs(rx - x);
    if (d < bestDist) {
      bestDist = d;
      best = i;
    }
  });
  return best;
}

function update(dt) {
  const lay = renderer.layout();
  renderer.time += dt;

  // Mouse steering: glide toward the rail under the pointer.
  if (state === 'playing' && input.pointerX !== null) {
    const rail = nearestRail(input.pointerX, lay);
    if (rail !== track.cartRail) track.steerTo(rail);
  }

  // Smooth the cart's pixel position toward its rail.
  const targetX = lay.railXs[track.cartRail];
  const dx = targetX - cartPixelX;
  const step = CONFIG.switchSpeed * (lay.s / 1) * dt;
  cartPixelX += clamp(dx, -step, step);
  track.cartX = cartPixelX;

  if (state === 'playing' && !frozen) {
    scroll += track.speed() * dt;
    const events = track.update(dt, lay.cartY);
    for (const e of events) {
      if (e.type === 'pickup') {
        sounds.pickup(e.combo);
        renderer.sparks(cartPixelX, lay.cartY - 20, 8);
      } else if (e.type === 'golden') {
        sounds.golden();
        renderer.sparks(cartPixelX, lay.cartY - 20, 18);
      } else if (e.type === 'crash') {
        sounds.crash();
        renderer.burst(cartPixelX, lay.cartY, 26, '#8a7a5a', 260);
        renderer.burst(cartPixelX, lay.cartY, 12, '#f5b301', 180);
        if (e.lives <= 0) toGameOver();
      } else if (e.type === 'wave') {
        sounds.waveUp();
      }
    }
  }
  renderer.updateParticles(dt);
}

function render() {
  const lay = renderer.layout();
  const ctx = renderer.ctx;
  ctx.save();
  // Screen shake after a crash.
  if (track.shake > 0) {
    const m = track.shake * 22;
    ctx.translate((Math.random() - 0.5) * m, (Math.random() - 0.5) * m);
  }
  renderer.drawBackground(lay, scroll);
  renderer.drawRails(lay, scroll);
  renderer.drawLanterns(lay, scroll, renderer.time);

  // Entities, nearest last so the cart draws over the track.
  const sorted = [...track.entities].sort((a, b) => a.y - b.y);
  for (const e of sorted) {
    if (e.kind === 'gap') renderer.drawGap(lay, e);
    else if (e.kind === 'boulder') renderer.drawBoulder(lay, e);
    else renderer.drawNugget(lay, e, renderer.time);
  }

  const crashed = track.justCrashed;
  track.justCrashed = false;
  renderer.drawCart(lay, cartPixelX, lay.cartY, {
    invulnerable: track.invulnerable,
    crashed,
    time: renderer.time,
  });
  renderer.drawParticles();

  if (track.crashFlash > 0) {
    ctx.fillStyle = `rgba(255,60,30,${track.crashFlash * 0.9})`;
    ctx.fillRect(0, 0, lay.W, lay.H);
  }

  if (state === 'playing' || state === 'paused') {
    renderer.drawHUD(lay, track, sounds.muted);
    if (track.waveAnnounce > 0) renderer.drawWaveBanner(lay, track.wave);
    if (state === 'paused') renderer.drawPause(lay);
  } else if (state === 'title') {
    renderer.drawTitle(lay);
  } else if (state === 'gameover') {
    renderer.drawGameOver(lay, track);
  }
  ctx.restore();
}

function frame(now) {
  const dt = Math.min((now - lastTime) / 1000, 0.05);
  lastTime = now;
  handleActions(input.consume());
  update(dt);
  render();
  if (shotName && !readyFlag) {
    readyFlag = true;
    window.__shotReady = true;
  }
  requestAnimationFrame(frame);
}

// Test hooks: the play-tester reads these through CDP.
window.__game = {
  track,
  get state() {
    return state;
  },
  start: startGame,
};

if (shotName) setupShot(shotName);
requestAnimationFrame(frame);
