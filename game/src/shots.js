// shots.js — deterministic screenshot states for STAR SALVAGE.
// ?shot=title | play | action | over renders a fixed, seeded moment of the
// game's own running code: no composited or edited images, just the world
// frozen at a chosen state. The loop never advances a shot state, so the
// frame a screenshot captures is the same every time.
//
//   ?shot=title   the title screen
//   ?shot=play    mid-play: score, lives and wave all visible, pods and rocks in play
//   ?shot=action  a hotter moment: a near-miss rock, a fresh pickup burst, combo x3
//   ?shot=over    game over with a final score

import { CONFIG } from './config.js';
import { mulberry32, range } from './random.js';
import { burst, createAsteroid, createFloatingText, createPod, nearMissRock, spawnEdgeAsteroid } from './entities.js';
import { STATES } from './world.js';

function seedField(api, seed, wave, score, lives) {
  const w = api.world;
  const rng = mulberry32(seed);
  w.rng = rng;
  w.state = STATES.PLAYING;
  w.score = score;
  w.lives = lives;
  w.wave = wave;
  w.combo = 0;
  w.comboTimer = 0;
  w.time = 0;
  w.shake = 0;
  w.freezeTimer = 0;
  w.banner = '';
  w.bannerTimer = 0;
  w.particles = [];
  w.floats = [];
  w.bolts = [];
  // A fixed tug position, nose toward the action.
  w.player.x = CONFIG.width * 0.42;
  w.player.y = CONFIG.height * 0.55;
  w.player.vx = 60;
  w.player.vy = -30;
  w.player.aim = -0.5;
  w.player.invulnerable = 0;
  w.player.thrusting = true;
  w.player.trail = [];
  for (let i = 0; i < 12; i++) {
    w.player.trail.push({ x: w.player.x - i * 6, y: w.player.y + i * 3 });
  }
  return rng;
}

function scatterPods(api, rng, count, goldenAt = -1) {
  const w = api.world;
  w.pods = [];
  for (let i = 0; i < count; i++) {
    const pod = createPod(rng, range(rng, 90, CONFIG.width - 90), range(rng, 100, CONFIG.height - 90));
    if (i === goldenAt) {
      pod.golden = true;
      pod.points = CONFIG.goldenPodPoints;
    } else if (i !== goldenAt) {
      pod.golden = false;
      pod.points = CONFIG.podPoints;
    }
    w.pods.push(pod);
  }
  w.podsLeft = count;
}

function scatterRocks(api, rng, count, wave) {
  const w = api.world;
  w.asteroids = [];
  for (let i = 0; i < count; i++) {
    w.asteroids.push(spawnEdgeAsteroid(rng, CONFIG.width, CONFIG.height, wave));
  }
  // Pull the rocks onto the field so the frame reads as mid-play.
  for (const rock of w.asteroids) {
    rock.x = range(rng, 60, CONFIG.width - 60);
    rock.y = range(rng, 90, CONFIG.height - 60);
  }
}

export function applyShot(api, shot) {
  const w = api.world;
  if (shot === 'title') {
    w.state = STATES.TITLE;
    w.score = 0;
    w.lives = CONFIG.livesStart;
    w.wave = 1;
    w.time = 1.3;
    w.asteroids = [];
    w.pods = [];
    w.bolts = [];
    w.particles = [];
    w.floats = [];
    w.best = 0;
    return true;
  }
  if (shot === 'play') {
    const rng = seedField(api, 0x5eed, 4, 1250, 3);
    scatterPods(api, rng, 6, 2);
    scatterRocks(api, rng, 7, 4);
    w.combo = 2;
    w.comboTimer = 2.1;
    w.banner = 'WAVE 4';
    w.bannerTimer = 0.9;
    return true;
  }
  if (shot === 'action') {
    const rng = seedField(api, 0xa77100, 6, 3420, 2);
    scatterPods(api, rng, 5, 0);
    scatterRocks(api, rng, 9, 6);
    // A rock screaming past the tug's nose: the near-miss moment.
    const close = nearMissRock(rng, w.player, w.player.radius + CONFIG.nearMissRadius - 6);
    close.vx = 240;
    close.vy = -60;
    w.asteroids.push(close);
    // A fresh pickup burst and its popup.
    const pod = w.pods[0];
    w.particles.push(...burst(rng, pod.x, pod.y, CONFIG.colors.podGold, 12, 150));
    w.floats.push(createFloatingText(pod.x, pod.y - 10, '+450', CONFIG.colors.podGold));
    w.combo = 3;
    w.comboTimer = 2.6;
    return true;
  }
  if (shot === 'over') {
    const rng = seedField(api, 0x0de5, 6, 4870, 0);
    w.state = STATES.OVER;
    w.score = 4870;
    w.wave = 6;
    w.best = 4870;
    w.deathReason = 'Your tug slammed into a tumbling asteroid.';
    w.time = 2.0;
    scatterPods(api, rng, 3, -1);
    scatterRocks(api, rng, 5, 6);
    // The wreck: embers where the tug was.
    w.particles.push(...burst(rng, CONFIG.width / 2, CONFIG.height / 2, CONFIG.colors.danger, 22, 200));
    w.particles.push(...burst(rng, CONFIG.width / 2, CONFIG.height / 2, CONFIG.colors.tugHull, 12, 140));
    return true;
  }
  return false;
}

// The ?shot= value from the page URL, or null for normal play.
export function shotFromUrl() {
  try {
    const params = new URLSearchParams(window.location.search);
    const shot = params.get('shot');
    return shot === 'title' || shot === 'play' || shot === 'action' || shot === 'over' ? shot : null;
  } catch (err) {
    return null;
  }
}
