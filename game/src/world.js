// world.js — the rules of STAR SALVAGE.
// One job: own the game state (title / playing / paused / over), move
// everything, score everything, and explain every death. render.js draws
// what this file decides; main.js only calls update() and hands it input.

import { CONFIG } from './config.js';
import { mulberry32, range } from './random.js';
import {
  burst,
  createAsteroid,
  createBolt,
  createFloatingText,
  createPlayer,
  createPod,
  spawnEdgeAsteroid,
} from './entities.js';

export const STATES = {
  TITLE: 'title',
  PLAYING: 'playing',
  PAUSED: 'paused',
  OVER: 'over',
};

export function createWorld(audio) {
  const world = {
    state: STATES.TITLE,
    rng: mulberry32((Date.now() ^ 0x9e3779b9) >>> 0),
    score: 0,
    lives: CONFIG.livesStart,
    wave: 1,
    combo: 0,
    comboTimer: 0,
    podsLeft: 0, // pods still to collect this wave
    player: createPlayer(CONFIG.width / 2, CONFIG.height / 2),
    asteroids: [],
    pods: [],
    bolts: [],
    particles: [],
    floats: [],
    stars: [], // background starfield, fixed per world
    time: 0,
    shake: 0,
    freezeTimer: 0, // frozen beat after a death
    banner: '', // centre-screen announcement ("WAVE 2", "NEAR MISS!")
    bannerTimer: 0,
    deathReason: '', // shown on the game-over screen
    best: 0, // best score this session (no storage: hosted pages set no cookies)
    shotMode: null, // 'title' | 'play' | 'action' | 'over' while rendering a screenshot
  };

  // ---- starfield -------------------------------------------------------
  function buildStars(seed) {
    const rng = mulberry32(seed);
    world.stars = [];
    for (let i = 0; i < 130; i++) {
      world.stars.push({
        x: rng() * CONFIG.width,
        y: rng() * CONFIG.height,
        r: range(rng, 0.5, 1.8),
        twinkle: range(rng, 0, Math.PI * 2),
        speed: range(rng, 0.2, 1.0),
      });
    }
  }
  buildStars(20261201);

  // ---- scoring ---------------------------------------------------------
  function addScore(points, x, y, label) {
    const gained = points * Math.max(1, world.combo);
    world.score += gained;
    if (x !== undefined) {
      world.floats.push(
        createFloatingText(x, y, label || `+${gained}`, world.combo >= 3 ? CONFIG.colors.podGold : CONFIG.colors.text),
      );
    }
    return gained;
  }

  function bumpCombo() {
    world.combo = Math.min(world.combo + 1, CONFIG.comboMax);
    world.comboTimer = CONFIG.comboWindow;
  }

  // ---- waves -----------------------------------------------------------
  function podsForWave(wave) {
    return CONFIG.podsPerWaveBase + (wave - 1) * CONFIG.podsPerWaveExtra;
  }

  function asteroidsForWave(wave) {
    return CONFIG.asteroidsPerWaveBase + (wave - 1) * CONFIG.asteroidsPerWaveExtra;
  }

  function spawnWave(wave) {
    const rng = world.rng;
    const podCount = podsForWave(wave);
    world.pods = [];
    for (let i = 0; i < podCount; i++) {
      let x;
      let y;
      let tries = 0;
      do {
        x = range(rng, 70, CONFIG.width - 70);
        y = range(rng, 80, CONFIG.height - 70);
        tries++;
      } while (tries < 20 && Math.hypot(x - world.player.x, y - world.player.y) < 120);
      world.pods.push(createPod(rng, x, y));
    }
    world.podsLeft = podCount;
    const rockCount = asteroidsForWave(wave);
    world.asteroids = [];
    for (let i = 0; i < rockCount; i++) {
      world.asteroids.push(spawnEdgeAsteroid(rng, CONFIG.width, CONFIG.height, wave));
    }
    world.banner = `WAVE ${wave}`;
    world.bannerTimer = 1.6;
  }

  function clearWave() {
    const bonus = CONFIG.waveClearBonus + world.wave * CONFIG.waveClearBonusPerWave;
    addScore(bonus, CONFIG.width / 2, CONFIG.height / 2 - 40, `WAVE CLEAR +${bonus}`);
    audio.waveClear();
    world.wave += 1;
    spawnWave(world.wave);
  }

  // ---- lifecycle -------------------------------------------------------
  function startGame() {
    world.score = 0;
    world.lives = CONFIG.livesStart;
    world.wave = 1;
    world.combo = 0;
    world.comboTimer = 0;
    world.bolts = [];
    world.particles = [];
    world.floats = [];
    world.deathReason = '';
    world.freezeTimer = 0;
    world.shake = 0;
    world.player = createPlayer(CONFIG.width / 2, CONFIG.height / 2);
    world.rng = mulberry32((Date.now() ^ 0x51ed) >>> 0);
    world.state = STATES.PLAYING;
    spawnWave(1);
    audio.start();
  }

  function loseLife(reason) {
    world.lives -= 1;
    world.combo = 0;
    world.comboTimer = 0;
    world.shake = CONFIG.shakeOnHit;
    world.freezeTimer = CONFIG.respawnPause;
    const p = world.player;
    world.particles.push(...burst(world.rng, p.x, p.y, CONFIG.colors.danger, CONFIG.particlesPerExplosion, 260));
    world.particles.push(...burst(world.rng, p.x, p.y, CONFIG.colors.tugHull, 14, 180));
    audio.explosion();
    if (world.lives <= 0) {
      world.deathReason = reason;
      world.best = Math.max(world.best, world.score);
      world.state = STATES.OVER;
      audio.gameOver();
    } else {
      world.player.invulnerable = CONFIG.invulnerableSeconds;
      world.player.x = CONFIG.width / 2;
      world.player.y = CONFIG.height / 2;
      world.player.vx = 0;
      world.player.vy = 0;
      world.banner = 'HULL BREACH!';
      world.bannerTimer = 1.2;
    }
  }

  // ---- collisions ------------------------------------------------------
  function dist(a, b) {
    return Math.hypot(a.x - b.x, a.y - b.y);
  }

  function collide() {
    const p = world.player;
    // Bolts vs asteroids.
    for (let i = world.bolts.length - 1; i >= 0; i--) {
      const bolt = world.bolts[i];
      let spent = false;
      for (let j = world.asteroids.length - 1; j >= 0; j--) {
        const rock = world.asteroids[j];
        if (dist(bolt, rock) < bolt.radius + rock.radius) {
          world.particles.push(...burst(world.rng, rock.x, rock.y, CONFIG.colors.asteroid, 12, 200));
          audio.rockBreak();
          const points = rock.big ? CONFIG.shootBigPoints : CONFIG.shootSmallPoints;
          addScore(points, rock.x, rock.y);
          if (rock.big && rock.radius >= 30) {
            // A big rock splits into two small ones that keep flying.
            for (let k = 0; k < 2; k++) {
              const shard = createAsteroid(world.rng, rock.x, rock.y, rock.radius * 0.45, 130, false);
              world.asteroids.push(shard);
            }
          }
          world.asteroids.splice(j, 1);
          spent = true;
          break;
        }
      }
      if (spent) world.bolts.splice(i, 1);
    }

    if (p.invulnerable > 0 || world.freezeTimer > 0) return;

    // Asteroids vs the tug: a hit is always the rock's fault, never a mystery.
    for (const rock of world.asteroids) {
      const d = dist(p, rock);
      if (d < p.radius + rock.radius) {
        loseLife('Your tug slammed into a tumbling asteroid.');
        return;
      }
      // Near miss: the rock swept past close without touching — risky flying pays.
      const ring = p.radius + CONFIG.nearMissRadius;
      if (!rock.nearMissPaid && d < ring) rock.nearMissArmed = true;
      if (rock.nearMissArmed && !rock.nearMissPaid && d > ring + 12) {
        rock.nearMissPaid = true;
        addScore(CONFIG.nearMissPoints, p.x, p.y - 30, `NEAR MISS +${CONFIG.nearMissPoints * Math.max(1, world.combo)}`);
        audio.nearMiss();
      }
    }

    // Pods vs the tug: the magnet does the grabbing.
    for (let i = world.pods.length - 1; i >= 0; i--) {
      const pod = world.pods[i];
      if (dist(p, pod) < p.radius + pod.radius + 6) {
        bumpCombo();
        addScore(pod.points, pod.x, pod.y, pod.golden ? `GOLD +${pod.points * Math.max(1, world.combo)}` : undefined);
        world.particles.push(...burst(world.rng, pod.x, pod.y, pod.golden ? CONFIG.colors.podGold : CONFIG.colors.pod, 10, 140));
        if (pod.golden) audio.golden();
        else audio.pickup(world.combo);
        world.pods.splice(i, 1);
        world.podsLeft -= 1;
        if (world.podsLeft <= 0) clearWave();
      }
    }
  }

  // ---- movement --------------------------------------------------------
  function wrap(e) {
    const m = 30;
    if (e.x < -m) e.x = CONFIG.width + m;
    if (e.x > CONFIG.width + m) e.x = -m;
    if (e.y < -m) e.y = CONFIG.height + m;
    if (e.y > CONFIG.height + m) e.y = -m;
  }

  function updatePlaying(dt, input) {
    const p = world.player;
    world.time += dt;

    // Combo clock: stop grabbing and the multiplier bleeds away.
    if (world.comboTimer > 0) {
      world.comboTimer -= dt;
      if (world.comboTimer <= 0) world.combo = 0;
    }
    if (world.bannerTimer > 0) world.bannerTimer -= dt;
    if (world.shake > 0) world.shake = Math.max(0, world.shake - dt * 30);
    if (p.invulnerable > 0) p.invulnerable -= dt;
    if (p.fireTimer > 0) p.fireTimer -= dt;

    if (world.freezeTimer > 0) {
      world.freezeTimer -= dt;
      return; // frozen beat after a death: nothing moves, the player reads why
    }

    // Aim: the mouse points the tug; keyboard-only players aim with motion.
    const steer = input.steer();
    const mouse = input.mouse;
    const mouseActive = mouse.x !== 0 || mouse.y !== 0;
    if (mouseActive) {
      p.aim = Math.atan2(mouse.y - p.y, mouse.x - p.x);
    } else if (steer.x !== 0 || steer.y !== 0) {
      p.aim = Math.atan2(steer.y, steer.x);
    }

    // Thrust: same-frame response, velocity with damping.
    p.vx += steer.x * CONFIG.playerThrust * dt;
    p.vy += steer.y * CONFIG.playerThrust * dt;
    const drag = Math.max(0, 1 - CONFIG.playerDrag * dt);
    p.vx *= drag;
    p.vy *= drag;
    const speed = Math.hypot(p.vx, p.vy);
    if (speed > CONFIG.playerMaxSpeed) {
      p.vx = (p.vx / speed) * CONFIG.playerMaxSpeed;
      p.vy = (p.vy / speed) * CONFIG.playerMaxSpeed;
    }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.x = Math.max(p.radius, Math.min(CONFIG.width - p.radius, p.x));
    p.y = Math.max(p.radius, Math.min(CONFIG.height - p.radius, p.y));
    p.thrusting = steer.x !== 0 || steer.y !== 0;
    p.trail.unshift({ x: p.x, y: p.y });
    if (p.trail.length > 14) p.trail.pop();

    // Fire a harpoon bolt toward the aim.
    if (input.firing() && p.fireTimer <= 0) {
      p.fireTimer = CONFIG.fireCooldown;
      input.consumeFireTap();
      const noseX = p.x + Math.cos(p.aim) * (p.radius + 8);
      const noseY = p.y + Math.sin(p.aim) * (p.radius + 8);
      world.bolts.push(createBolt(noseX, noseY, p.aim));
      world.shake = Math.max(world.shake, CONFIG.shakeOnShoot);
      audio.shoot();
    }

    // Pods drift, bob, and get pulled in by the magnet.
    for (const pod of world.pods) {
      pod.bob += dt * 2;
      pod.rot += pod.spin * dt;
      const d = dist(p, pod);
      if (d < CONFIG.magnetRadius && d > 1) {
        const pull = CONFIG.magnetPull * (1 - d / CONFIG.magnetRadius);
        pod.vx += ((p.x - pod.x) / d) * pull * dt;
        pod.vy += ((p.y - pod.y) / d) * pull * dt;
      }
      pod.x += pod.vx * dt;
      pod.y += pod.vy * dt;
      wrap(pod);
    }

    // Asteroids tumble across the field and wrap around.
    for (const rock of world.asteroids) {
      rock.rot += rock.spin * dt;
      rock.x += rock.vx * dt;
      rock.y += rock.vy * dt;
      wrap(rock);
    }

    // Bolts fly straight and fizzle.
    for (let i = world.bolts.length - 1; i >= 0; i--) {
      const bolt = world.bolts[i];
      bolt.x += bolt.vx * dt;
      bolt.y += bolt.vy * dt;
      bolt.life -= dt;
      if (bolt.life <= 0 || bolt.x < -20 || bolt.x > CONFIG.width + 20 || bolt.y < -20 || bolt.y > CONFIG.height + 20) {
        world.bolts.splice(i, 1);
      }
    }

    // Particles and floating text fade.
    for (let i = world.particles.length - 1; i >= 0; i--) {
      const pt = world.particles[i];
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vx *= 0.98;
      pt.vy *= 0.98;
      pt.life -= dt;
      if (pt.life <= 0) world.particles.splice(i, 1);
    }
    for (let i = world.floats.length - 1; i >= 0; i--) {
      const f = world.floats[i];
      f.y -= 34 * dt;
      f.life -= dt;
      if (f.life <= 0) world.floats.splice(i, 1);
    }

    collide();
  }

  // ---- top-level update -------------------------------------------------
  function update(dt, input) {
    if (world.state === STATES.TITLE) {
      world.time += dt;
      if (input.consumeConfirm() || input.clicked()) {
        audio.unlock();
        startGame();
      }
      return;
    }
    if (world.state === STATES.OVER) {
      world.time += dt;
      for (let i = world.particles.length - 1; i >= 0; i--) {
        const pt = world.particles[i];
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.life -= dt;
        if (pt.life <= 0) world.particles.splice(i, 1);
      }
      if (input.consumeRestart() || input.consumeConfirm() || input.clicked()) {
        audio.unlock();
        startGame();
      }
      return;
    }
    if (world.state === STATES.PAUSED) {
      if (input.consumePause() || input.clicked()) world.state = STATES.PLAYING;
      return;
    }
    // PLAYING
    if (input.consumePause()) {
      world.state = STATES.PAUSED;
      return;
    }
    if (input.consumeRestart()) {
      startGame();
      return;
    }
    updatePlaying(dt, input);
  }

  return {
    world,
    startGame,
    spawnWave,
    update,
    addScore,
    // Exposed for the screenshot states in shots.js.
    _setState(patch) {
      Object.assign(world, patch);
    },
  };
}
