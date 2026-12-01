// entities.js — the things that fly in STAR SALVAGE.
// Factories only: each function builds a plain object with its own update
// data. The world owns the lists; render.js owns the drawing.

import { CONFIG } from './config.js';
import { angle, range, rimPoint } from './random.js';

// The salvage tug: a stubby hauler with a grapple claw at the nose.
export function createPlayer(x, y) {
  return {
    kind: 'player',
    x,
    y,
    vx: 0,
    vy: 0,
    radius: CONFIG.playerRadius,
    // The tug always points at the mouse; keyboard-only players aim with motion.
    aim: -Math.PI / 2,
    fireTimer: 0,
    invulnerable: 0, // seconds of mercy flashing left
    thrusting: false,
    trail: [], // recent positions for the engine glow trail
  };
}

// An asteroid: a tumbling rock. `big` ones split into two small ones when shot.
export function createAsteroid(rng, x, y, radius, speed, big = true) {
  const a = angle(rng);
  return {
    kind: 'asteroid',
    x,
    y,
    vx: Math.cos(a) * speed,
    vy: Math.sin(a) * speed,
    radius,
    big,
    spin: range(rng, -CONFIG.asteroidSpin, CONFIG.asteroidSpin),
    rot: angle(rng),
    // A fixed craggy outline, so each rock keeps its own shape.
    crags: Array.from({ length: 9 }, () => range(rng, 0.72, 1.12)),
    // Near-miss bookkeeping: paid once per pass.
    nearMissPaid: false,
    nearMissArmed: false,
  };
}

// Spawn an asteroid just outside a random edge, drifting inward.
export function spawnEdgeAsteroid(rng, width, height, wave) {
  const speed = CONFIG.asteroidBaseSpeed + wave * CONFIG.asteroidSpeedPerWave;
  const edge = Math.floor(rng() * 4);
  const m = CONFIG.asteroidSpawnMargin;
  let x;
  let y;
  if (edge === 0) {
    x = range(rng, 0, width);
    y = -m;
  } else if (edge === 1) {
    x = range(rng, 0, width);
    y = height + m;
  } else if (edge === 2) {
    x = -m;
    y = range(rng, 0, height);
  } else {
    x = width + m;
    y = range(rng, 0, height);
  }
  const radius = range(rng, CONFIG.asteroidRadiusMin, CONFIG.asteroidRadiusMax);
  const rock = createAsteroid(rng, x, y, radius, range(rng, speed * 0.7, speed * 1.3), radius >= 26);
  // Steer the drift roughly toward the middle so rocks cross the field.
  const toCentre = Math.atan2(height / 2 - y, width / 2 - x);
  const spread = range(rng, -0.7, 0.7);
  const dir = toCentre + spread;
  const sp = Math.hypot(rock.vx, rock.vy);
  rock.vx = Math.cos(dir) * sp;
  rock.vy = Math.sin(dir) * sp;
  return rock;
}

// A cargo pod: drift slowly, wait to be salvaged. Golden ones pay triple.
export function createPod(rng, x, y) {
  const golden = rng() < CONFIG.goldenPodChance;
  const a = angle(rng);
  return {
    kind: 'pod',
    x,
    y,
    vx: Math.cos(a) * CONFIG.podDrift,
    vy: Math.sin(a) * CONFIG.podDrift,
    radius: CONFIG.podRadius,
    golden,
    points: golden ? CONFIG.goldenPodPoints : CONFIG.podPoints,
    bob: angle(rng), // phase of the idle bob
    spin: range(rng, -0.6, 0.6),
    rot: angle(rng),
  };
}

// A harpoon bolt fired by the tug.
export function createBolt(x, y, aim) {
  return {
    kind: 'bolt',
    x,
    y,
    vx: Math.cos(aim) * CONFIG.boltSpeed,
    vy: Math.sin(aim) * CONFIG.boltSpeed,
    radius: CONFIG.boltRadius,
    life: CONFIG.boltLife,
  };
}

// A spark of an explosion or a pickup burst.
export function createParticle(rng, x, y, color, speed = 160, life = 0.7) {
  const a = angle(rng);
  const sp = range(rng, speed * 0.3, speed);
  return {
    kind: 'particle',
    x,
    y,
    vx: Math.cos(a) * sp,
    vy: Math.sin(a) * sp,
    radius: range(rng, 1.5, 3.5),
    color,
    life,
    maxLife: life,
  };
}

// A burst of particles around a point.
export function burst(rng, x, y, color, count, speed = 180) {
  const out = [];
  for (let i = 0; i < count; i++) out.push(createParticle(rng, x, y, color, speed, range(rng, 0.4, 0.9)));
  return out;
}

// A floating score popup that rises and fades.
export function createFloatingText(x, y, text, color) {
  return {
    kind: 'float',
    x,
    y,
    text,
    color,
    life: CONFIG.floatingTextLife,
    maxLife: CONFIG.floatingTextLife,
  };
}

// A point on a ring around the player, used by the screenshot states to
// place a near-miss rock at a dramatic distance.
export function nearMissRock(rng, player, distance) {
  const p = rimPoint(rng, player.x, player.y, distance);
  return createAsteroid(rng, p.x, p.y, 30, 90, true);
}
