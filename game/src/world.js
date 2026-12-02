// NEON BREAKER's world: the paddle, the balls, the brick wall, falling
// power-ups, laser bolts, particles and floating score text. It owns the
// rules — scoring, combos, lives, waves — and reports what happened each step
// as EVENT_* flags so the loop can play the matching sound and message.
// It knows nothing about the screen or the keyboard: the loop hands it a
// control { dir, mouseX, fire } every step.
import { BALL, BRICKS, FIELD, LASER, LIVES, PADDLE, POWERUPS, ROW_COLORS, SCORE } from './config.js';

export const EVENT_BRICK = 1;
export const EVENT_LOST = 2;
export const EVENT_OVER = 4;
export const EVENT_WAVE = 8;
export const EVENT_POWER = 16;
export const EVENT_LAUNCH = 32;

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

export function createWorld(random, sfx) {
  const sound = sfx ?? { paddle() {}, wall() {}, brick() {}, laser() {}, power() {}, life() {}, wave() {}, over() {} };
  const state = {
    score: 0, lives: LIVES, wave: 1, combo: 0, multiplier: 1,
    time: 0, shake: 0, banner: '', bannerUntil: 0,
    paddle: { x: (FIELD.width - PADDLE.width) / 2, width: PADDLE.width, wideUntil: 0, laserUntil: 0, cooldown: 0 },
    balls: [], bricks: [], powerups: [], bolts: [], particles: [], floats: [],
  };

  function ballSpeed() {
    return Math.min(BALL.baseSpeed + (state.wave - 1) * BALL.speedPerWave, BALL.maxSpeed);
  }

  function buildWave(wave) {
    const rows = Math.min(BRICKS.rows + Math.floor((wave - 1) / 2), BRICKS.rows + 2);
    const bricks = [];
    for (let row = 0; row < rows; row += 1) {
      for (let col = 0; col < BRICKS.cols; col += 1) {
        // Wave patterns leave holes: wave 2 is a checkerboard, wave 3+ a
        // diamond, later waves scatter single gaps. Wave 1 is a solid wall.
        let empty = false;
        if (wave === 2) empty = (row + col) % 2 === 0;
        else if (wave === 3) empty = Math.abs(col - 4.5) + Math.abs(row - (rows - 1) / 2) > 4.5;
        else if (wave >= 4) empty = random.next() < 0.08;
        if (empty) continue;
        const tough = row < 2 && wave >= 2 ? random.next() < 0.35 + wave * 0.03 : random.next() < 0.06 * wave;
        const hp = tough ? 2 : 1;
        bricks.push({
          x: BRICKS.left + col * (BRICKS.width + BRICKS.gap),
          y: BRICKS.top + row * (BRICKS.height + BRICKS.gap),
          w: BRICKS.width, h: BRICKS.height,
          hp, maxHp: hp, row, alive: true,
          color: ROW_COLORS[row % ROW_COLORS.length],
          points: SCORE.rowPoints[row % SCORE.rowPoints.length],
        });
      }
    }
    state.bricks = bricks;
  }

  function serveBall() {
    const p = state.paddle;
    state.balls = [{
      x: p.x + p.width / 2, y: PADDLE.y - BALL.radius - 1,
      vx: 0, vy: 0, served: false,
    }];
  }

  function launchBall(ball) {
    const speed = ballSpeed();
    const a = (random.next() - 0.5) * 1.0; // up to ~29 degrees off vertical
    ball.vx = Math.sin(a) * speed;
    ball.vy = -Math.cos(a) * speed;
    ball.served = true;
  }

  function burst(x, y, color, n) {
    for (let i = 0; i < n; i += 1) {
      const a = random.next() * Math.PI * 2;
      const sp = 60 + random.next() * 220;
      state.particles.push({
        x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 60,
        life: 0.5 + random.next() * 0.4, maxLife: 0.9, color, size: 2 + random.next() * 3,
      });
    }
  }

  function addFloat(x, y, text, color) {
    state.floats.push({ x, y, text, life: 0.9, color });
  }

  function damageBrick(brick, byLaser) {
    brick.hp -= 1;
    if (brick.hp > 0) {
      burst(brick.x + brick.w / 2, brick.y + brick.h / 2, brick.color, 4);
      return 0;
    }
    brick.alive = false;
    const gained = brick.points * state.multiplier + (byLaser ? 0 : 0);
    state.score += gained;
    state.combo += 1;
    state.multiplier = 1 + Math.min(SCORE.maxMultiplier - 1, Math.floor(state.combo / 5));
    state.shake = Math.min(state.shake + 2, 6);
    burst(brick.x + brick.w / 2, brick.y + brick.h / 2, brick.color, 14);
    addFloat(brick.x + brick.w / 2, brick.y, `+${gained}`, '#ffffff');
    sound.brick(state.combo);
    // A broken brick may drop a power-up: roll each kind's chance once.
    for (const [kind, def] of Object.entries(POWERUPS.kinds)) {
      if (random.next() < def.chance) {
        state.powerups.push({ x: brick.x + brick.w / 2, y: brick.y + brick.h / 2, vy: POWERUPS.fallSpeed, kind });
        break;
      }
    }
    return gained;
  }

  function applyPower(kind) {
    const p = state.paddle;
    if (kind === 'W') {
      p.wideUntil = state.time + PADDLE.wideSeconds;
      p.width = PADDLE.wideWidth;
      addFloat(p.x + p.width / 2, PADDLE.y - 24, 'WIDE PADDLE!', POWERUPS.kinds.W.color);
    } else if (kind === 'M') {
      const extra = [];
      for (const b of state.balls) {
        if (state.balls.length + extra.length >= BALL.maxBalls) break;
        const speed = Math.hypot(b.vx, b.vy) || ballSpeed();
        for (const da of [-0.45, 0.45]) {
          if (state.balls.length + extra.length >= BALL.maxBalls) break;
          const a = Math.atan2(b.vy, b.vx) + da;
          extra.push({ x: b.x, y: b.y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, served: true });
        }
      }
      state.balls.push(...extra);
      addFloat(p.x + p.width / 2, PADDLE.y - 24, 'MULTI-BALL!', POWERUPS.kinds.M.color);
    } else if (kind === 'L') {
      p.laserUntil = state.time + PADDLE.laserSeconds;
      addFloat(p.x + p.width / 2, PADDLE.y - 24, 'LASER!', POWERUPS.kinds.L.color);
    } else if (kind === 'S') {
      for (const b of state.balls) {
        const sp = Math.hypot(b.vx, b.vy) * 0.65;
        const a = Math.atan2(b.vy, b.vx);
        b.vx = Math.cos(a) * sp;
        b.vy = Math.sin(a) * sp;
      }
      addFloat(p.x + p.width / 2, PADDLE.y - 24, 'SLOW BALL', POWERUPS.kinds.S.color);
    } else if (kind === '+') {
      state.lives = Math.min(5, state.lives + 1);
      addFloat(p.x + p.width / 2, PADDLE.y - 24, 'EXTRA LIFE!', POWERUPS.kinds['+'].color);
    }
    sound.power();
  }

  function reset() {
    state.score = 0;
    state.lives = LIVES;
    state.wave = 1;
    state.combo = 0;
    state.multiplier = 1;
    state.time = 0;
    state.shake = 0;
    state.banner = '';
    state.bannerUntil = 0;
    state.powerups = [];
    state.bolts = [];
    state.particles = [];
    state.floats = [];
    state.paddle.x = (FIELD.width - PADDLE.width) / 2;
    state.paddle.width = PADDLE.width;
    state.paddle.wideUntil = 0;
    state.paddle.laserUntil = 0;
    state.paddle.cooldown = 0;
    buildWave(1);
    serveBall();
  }

  /** Drop a power-up of `kind` above the paddle (screenshot staging only). */
  function grantPower(kind) {
    state.powerups.push({ x: state.paddle.x + state.paddle.width / 2, y: PADDLE.y - 120, vy: POWERUPS.fallSpeed, kind });
  }

  function step(dt, control, demo) {
    let events = 0;
    state.time += dt;
    const p = state.paddle;

    // Paddle: the mouse steers directly, keys steer by speed, the demo and
    // the autopilot chase the lowest ball.
    if (demo || control.auto) {
      const ball = [...state.balls].sort((a, b) => b.y - a.y)[0];
      const target = ball ? ball.x - p.width / 2 : FIELD.width / 2 - p.width / 2;
      const maxStep = (control.autoSpeed ?? PADDLE.speed) * dt;
      p.x += clamp(target - p.x, -maxStep, maxStep);
    } else if (control.mouseX !== null && control.mouseX !== undefined) {
      const target = clamp(control.mouseX - p.width / 2, 0, FIELD.width - p.width);
      const maxStep = 1500 * dt;
      p.x += clamp(target - p.x, -maxStep, maxStep);
    } else if (control.dir) {
      p.x = clamp(p.x + control.dir * PADDLE.speed * dt, 0, FIELD.width - p.width);
    }
    p.x = clamp(p.x, 0, FIELD.width - p.width);

    // Power-up timers wear off.
    if (p.wideUntil && state.time > p.wideUntil) {
      p.width = PADDLE.width;
      p.wideUntil = 0;
    }

    // Laser fire while the laser power-up lasts.
    if (state.time < p.laserUntil && control.fire) {
      p.cooldown -= dt;
      if (p.cooldown <= 0) {
        p.cooldown = LASER.cooldown;
        state.bolts.push({ x: p.x + 14, y: PADDLE.y - LASER.height });
        state.bolts.push({ x: p.x + p.width - 14, y: PADDLE.y - LASER.height });
        sound.laser();
      }
    } else {
      p.cooldown = 0;
    }

    // Serve: an unserved ball rides the paddle until launch.
    for (const b of state.balls) {
      if (!b.served) {
        b.x = p.x + p.width / 2;
        b.y = PADDLE.y - BALL.radius - 1;
        if (control.fire) {
          launchBall(b);
          events |= EVENT_LAUNCH;
        }
      }
    }

    // Balls: move, bounce off walls and the ceiling, the paddle, and bricks.
    for (const b of state.balls) {
      if (!b.served) continue;
      const px = b.x;
      const py = b.y;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (b.x < BALL.radius) { b.x = BALL.radius; b.vx = Math.abs(b.vx); sound.wall(); }
      if (b.x > FIELD.width - BALL.radius) { b.x = FIELD.width - BALL.radius; b.vx = -Math.abs(b.vx); sound.wall(); }
      if (b.y < HUD_TOP + BALL.radius) { b.y = HUD_TOP + BALL.radius; b.vy = Math.abs(b.vy); sound.wall(); }
      // Paddle bounce: the angle follows where the ball lands on the paddle.
      if (b.vy > 0 && b.y + BALL.radius >= PADDLE.y && b.y - BALL.radius <= PADDLE.y + PADDLE.height
        && b.x >= p.x - BALL.radius && b.x <= p.x + p.width + BALL.radius) {
        const offset = clamp((b.x - (p.x + p.width / 2)) / (p.width / 2), -1, 1);
        const speed = Math.hypot(b.vx, b.vy);
        const angle = offset * 1.05; // up to 60 degrees off vertical
        b.vx = Math.sin(angle) * speed;
        b.vy = -Math.cos(angle) * speed;
        b.y = PADDLE.y - BALL.radius - 0.5;
        state.combo = 0;
        state.multiplier = 1;
        sound.paddle();
      }
      // Brick bounce: use the previous position to pick the bounce axis.
      for (const brick of state.bricks) {
        if (!brick.alive) continue;
        const cx = clamp(b.x, brick.x, brick.x + brick.w);
        const cy = clamp(b.y, brick.y, brick.y + brick.h);
        if ((b.x - cx) ** 2 + (b.y - cy) ** 2 > BALL.radius ** 2) continue;
        const wasAbove = py + BALL.radius <= brick.y;
        const wasBelow = py - BALL.radius >= brick.y + brick.h;
        if (wasAbove || wasBelow) {
          b.vy = -b.vy;
          b.y = wasAbove ? brick.y - BALL.radius - 0.5 : brick.y + brick.h + BALL.radius + 0.5;
        } else {
          const wasLeft = px + BALL.radius <= brick.x;
          b.vx = -b.vx;
          b.x = wasLeft ? brick.x - BALL.radius - 0.5 : brick.x + brick.w + BALL.radius + 0.5;
        }
        damageBrick(brick, false);
        events |= EVENT_BRICK;
        break; // one brick per ball per step keeps the bounce honest
      }
    }

    // Laser bolts fly up and chip bricks.
    for (const bolt of state.bolts) bolt.y -= LASER.speed * dt;
    state.bolts = state.bolts.filter((bolt) => bolt.y + LASER.height > HUD_TOP);
    for (const bolt of [...state.bolts]) {
      for (const brick of state.bricks) {
        if (!brick.alive) continue;
        if (bolt.x >= brick.x && bolt.x <= brick.x + brick.w && bolt.y <= brick.y + brick.h && bolt.y + LASER.height >= brick.y) {
          state.bolts.splice(state.bolts.indexOf(bolt), 1);
          damageBrick(brick, true);
          state.score += SCORE.laserBrick;
          events |= EVENT_BRICK;
          break;
        }
      }
    }

    // Falling power-ups drift down; the paddle catches them.
    for (const up of state.powerups) up.y += up.vy * dt;
    for (const up of [...state.powerups]) {
      if (up.y - POWERUPS.radius > FIELD.height) {
        state.powerups.splice(state.powerups.indexOf(up), 1);
        continue;
      }
      if (up.y + POWERUPS.radius >= PADDLE.y && up.y - POWERUPS.radius <= PADDLE.y + PADDLE.height
        && up.x >= p.x - POWERUPS.radius && up.x <= p.x + p.width + POWERUPS.radius) {
        state.powerups.splice(state.powerups.indexOf(up), 1);
        applyPower(up.kind);
        events |= EVENT_POWER;
      }
    }

    // Balls that fall past the paddle are lost.
    const before = state.balls.length;
    state.balls = state.balls.filter((b) => b.y - BALL.radius <= FIELD.height + 40);
    if (state.balls.length < before && !demo) {
      if (state.balls.length === 0) {
        state.lives -= 1;
        state.combo = 0;
        state.multiplier = 1;
        events |= EVENT_LOST;
        sound.life();
        if (state.lives <= 0) {
          events |= EVENT_OVER;
          sound.over();
        } else {
          serveBall();
        }
      }
    } else if (state.balls.length === 0 && demo) {
      serveBall();
      launchBall(state.balls[0]);
    }

    // Wave cleared: bonus, next wall, a fresh serve.
    if (state.bricks.every((brick) => !brick.alive)) {
      state.score += SCORE.waveBonus * state.wave;
      state.wave += 1;
      state.banner = `WAVE ${state.wave}`;
      state.bannerUntil = state.time + 2;
      buildWave(state.wave);
      state.powerups = [];
      state.bolts = [];
      serveBall();
      events |= EVENT_WAVE;
      sound.wave();
    }

    // Particles and floating text fade out.
    for (const pt of state.particles) {
      pt.life -= dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vy += 320 * dt;
    }
    state.particles = state.particles.filter((pt) => pt.life > 0);
    for (const f of state.floats) {
      f.life -= dt;
      f.y -= 34 * dt;
    }
    state.floats = state.floats.filter((f) => f.life > 0);
    state.shake = Math.max(0, state.shake - dt * 14);

    return events;
  }

  // The HUD's bottom edge, used as the ball's ceiling (imported lazily to
  // keep the constant in one place: the HUD occupies the top of the field).
  const HUD_TOP = 56;

  reset();
  return { state, reset, step, buildWave, serveBall, launchBall, grantPower };
}
