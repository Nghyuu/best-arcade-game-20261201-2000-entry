// The painter: one canvas, a fixed 960x640 field scaled to the window, neon
// bricks and paddle, particles, the HUD (score top centre, wave beside it,
// lives as hearts top right) and the title / pause / game-over overlays.
import { BALL, FIELD, FONT, HUD_HEIGHT, LASER, PADDLE, POWERUPS } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

function hearts(ctx, lives, x, y) {
  ctx.save();
  ctx.fillStyle = '#ff5d73';
  ctx.shadowColor = '#ff5d73';
  ctx.shadowBlur = 10;
  for (let i = 0; i < lives; i += 1) {
    const hx = x + i * 26;
    ctx.beginPath();
    ctx.moveTo(hx + 8, y + 6);
    ctx.bezierCurveTo(hx + 8, y, hx, y, hx, y + 5);
    ctx.bezierCurveTo(hx, y + 11, hx + 8, y + 15, hx + 8, y + 18);
    ctx.bezierCurveTo(hx + 8, y + 15, hx + 16, y + 11, hx + 16, y + 5);
    ctx.bezierCurveTo(hx + 16, y, hx + 8, y, hx + 8, y + 6);
    ctx.fill();
  }
  ctx.restore();
}

function drawPanel(ctx, x, y, w, h) {
  ctx.save();
  ctx.fillStyle = 'rgba(8, 12, 24, 0.82)';
  ctx.strokeStyle = 'rgba(79, 195, 247, 0.55)';
  ctx.lineWidth = 2;
  ctx.shadowColor = '#4fc3f7';
  ctx.shadowBlur = 18;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 14);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function centreText(ctx, text, y, size, color, glow) {
  ctx.save();
  ctx.font = `800 ${size}px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  if (glow) {
    ctx.shadowColor = glow;
    ctx.shadowBlur = 16;
  }
  ctx.fillText(text, FIELD.width / 2, y);
  ctx.restore();
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(canvas.clientWidth * dpr);
    canvas.height = Math.floor(canvas.clientHeight * dpr);
  }
  resize();
  window.addEventListener('resize', resize);

  function drawBackground(t) {
    const g = ctx.createLinearGradient(0, 0, 0, FIELD.height);
    g.addColorStop(0, '#0b1026');
    g.addColorStop(0.55, '#131a3a');
    g.addColorStop(1, '#0a0d1d');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    // Faint starfield, drifting slowly with time.
    ctx.save();
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    for (let i = 0; i < 46; i += 1) {
      const sx = (i * 173 + 41) % FIELD.width;
      const sy = ((i * 97 + 13) % FIELD.height + t * (4 + (i % 5))) % FIELD.height;
      ctx.globalAlpha = 0.12 + ((i * 7) % 10) / 40;
      ctx.fillRect(sx, sy, 2, 2);
    }
    ctx.restore();
    // Horizon grid glow at the bottom of the field.
    ctx.save();
    ctx.strokeStyle = 'rgba(79, 195, 247, 0.14)';
    ctx.lineWidth = 1;
    for (let x = 0; x <= FIELD.width; x += 60) {
      ctx.beginPath();
      ctx.moveTo(x, FIELD.height - 46);
      ctx.lineTo(FIELD.width / 2 + (x - FIELD.width / 2) * 0.4, FIELD.height);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawHud(s, best) {
    ctx.save();
    ctx.fillStyle = 'rgba(6, 9, 20, 0.85)';
    ctx.fillRect(0, 0, FIELD.width, HUD_HEIGHT);
    ctx.strokeStyle = 'rgba(79, 195, 247, 0.4)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, HUD_HEIGHT);
    ctx.lineTo(FIELD.width, HUD_HEIGHT);
    ctx.stroke();
    ctx.textBaseline = 'middle';
    // Score, top centre, big.
    ctx.font = `800 30px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.shadowColor = '#4fc3f7';
    ctx.shadowBlur = 12;
    ctx.fillText(`SCORE ${String(s.score).padStart(6, '0')}`, FIELD.width / 2, 26);
    ctx.shadowBlur = 0;
    // Wave, left.
    ctx.font = `700 20px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#f2e14c';
    ctx.fillText(`WAVE ${s.wave}`, 20, 26);
    // Combo multiplier, under the wave.
    if (s.multiplier > 1) {
      ctx.fillStyle = '#ff9f43';
      ctx.font = `700 15px ${FONT}`;
      ctx.fillText(`COMBO x${s.multiplier}`, 20, 46);
    }
    // Best, right of centre-left? Keep best small under the score.
    ctx.font = `600 13px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#8b93a3';
    ctx.fillText(`BEST ${best}`, FIELD.width / 2, 48);
    // Lives as hearts, top right corner.
    hearts(ctx, s.lives, FIELD.width - 24 - Math.max(s.lives, 1) * 26, 14);
    ctx.font = `700 13px ${FONT}`;
    ctx.textAlign = 'right';
    ctx.fillStyle = '#8b93a3';
    ctx.fillText('LIVES', FIELD.width - 24 - Math.max(s.lives, 1) * 26 - 8, 26);
    ctx.restore();
  }

  function drawBricks(s) {
    for (const b of s.bricks) {
      if (!b.alive) continue;
      ctx.save();
      ctx.fillStyle = b.color;
      ctx.globalAlpha = b.maxHp > 1 && b.hp === 1 ? 0.55 : 1;
      ctx.shadowColor = b.color;
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.roundRect(b.x, b.y, b.w, b.h, 5);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.fillRect(b.x + 3, b.y + 3, b.w - 6, 5);
      if (b.maxHp > 1) {
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(b.x + 2, b.y + 2, b.w - 4, b.h - 4, 4);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  function drawPaddle(s) {
    const p = s.paddle;
    ctx.save();
    const g = ctx.createLinearGradient(p.x, 0, p.x + p.width, 0);
    g.addColorStop(0, '#4fc3f7');
    g.addColorStop(0.5, '#a06bff');
    g.addColorStop(1, '#ff7ad9');
    ctx.fillStyle = g;
    ctx.shadowColor = '#a06bff';
    ctx.shadowBlur = 16;
    ctx.beginPath();
    ctx.roundRect(p.x, PADDLE.y, p.width, PADDLE.height, 7);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.fillRect(p.x + 6, PADDLE.y + 2, p.width - 12, 3);
    // Laser cannons while the laser power-up lasts.
    if (s.time < p.laserUntil) {
      ctx.fillStyle = '#ff5d73';
      ctx.fillRect(p.x + 10, PADDLE.y - 8, 8, 8);
      ctx.fillRect(p.x + p.width - 18, PADDLE.y - 8, 8, 8);
    }
    ctx.restore();
  }

  function drawBalls(s) {
    for (const b of s.balls) {
      ctx.save();
      ctx.fillStyle = '#ffffff';
      ctx.shadowColor = '#4fc3f7';
      ctx.shadowBlur = 14;
      ctx.beginPath();
      ctx.arc(b.x, b.y, BALL.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#bfe9ff';
      ctx.beginPath();
      ctx.arc(b.x - 2.5, b.y - 2.5, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  function drawPowerups(s) {
    for (const up of s.powerups) {
      const def = POWERUPS.kinds[up.kind];
      if (!def) continue;
      ctx.save();
      ctx.translate(up.x, up.y);
      ctx.fillStyle = def.color;
      ctx.shadowColor = def.color;
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.arc(0, 0, POWERUPS.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#10131f';
      ctx.font = `800 15px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(up.kind, 0, 1);
      ctx.restore();
    }
  }

  function drawBolts(s) {
    ctx.save();
    ctx.fillStyle = '#ffe14c';
    ctx.shadowColor = '#ffe14c';
    ctx.shadowBlur = 10;
    for (const bolt of s.bolts) {
      ctx.beginPath();
      ctx.roundRect(bolt.x, bolt.y, LASER.width, LASER.height, 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawEffects(s) {
    for (const pt of s.particles) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
      ctx.restore();
    }
    ctx.save();
    ctx.font = `800 15px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const f of s.floats) {
      ctx.globalAlpha = Math.max(0, f.life / 0.9);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y);
    }
    ctx.restore();
  }

  function drawTitle(s, best) {
    drawPanel(ctx, 180, 150, 600, 330);
    centreText(ctx, 'NEON BREAKER', 205, 52, '#ffffff', '#a06bff');
    centreText(ctx, 'SMASH THE WALL. CATCH THE POWER-UPS.', 255, 17, '#4fc3f7', null);
    ctx.save();
    ctx.font = `600 17px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#dfe6f2';
    ctx.fillText('Move: mouse or ← → arrow keys', FIELD.width / 2, 300);
    ctx.fillText('Launch ball & fire laser: Space or click', FIELD.width / 2, 328);
    ctx.fillText('Pause: P or Esc — Restart: R', FIELD.width / 2, 356);
    ctx.fillStyle = '#ff9f43';
    ctx.font = `700 17px ${FONT}`;
    ctx.fillText('W wide  •  M multi-ball  •  L laser  •  S slow  •  + extra life', FIELD.width / 2, 396);
    ctx.fillStyle = '#8b93a3';
    ctx.font = `600 15px ${FONT}`;
    if (best > 0) ctx.fillText(`BEST SCORE ${best}`, FIELD.width / 2, 432);
    ctx.restore();
    centreText(ctx, 'PRESS SPACE OR CLICK TO PLAY', 512, 22, '#f2e14c', '#f2e14c');
  }

  function drawPaused() {
    drawPanel(ctx, 300, 240, 360, 130);
    centreText(ctx, 'PAUSED', 285, 36, '#ffffff', '#4fc3f7');
    centreText(ctx, 'Press P or click to resume', 335, 16, '#8b93a3', null);
  }

  function drawOver(s, best) {
    drawPanel(ctx, 210, 170, 540, 300);
    centreText(ctx, 'GAME OVER', 225, 52, '#ff5d73', '#ff5d73');
    centreText(ctx, `FINAL SCORE  ${s.score}`, 295, 30, '#ffffff', '#4fc3f7');
    centreText(ctx, `WAVE REACHED  ${s.wave}`, 335, 20, '#f2e14c', null);
    centreText(ctx, best > 0 ? `BEST  ${best}` : 'NO BEST YET — PLAY AGAIN!', 372, 18, '#8b93a3', null);
    centreText(ctx, 'PRESS R OR CLICK TO PLAY AGAIN', 430, 20, '#f2e14c', '#f2e14c');
  }

  function drawBanner(s) {
    if (!s.banner || s.time > s.bannerUntil) return;
    ctx.save();
    ctx.font = `800 44px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffffff';
    ctx.shadowColor = '#ff7ad9';
    ctx.shadowBlur = 24;
    ctx.globalAlpha = 0.95;
    ctx.fillText(s.banner, FIELD.width / 2, 330);
    ctx.restore();
  }

  function draw(s, screen, best) {
    const scale = Math.min(canvas.width / FIELD.width, canvas.height / FIELD.height);
    const ox = (canvas.width - FIELD.width * scale) / 2;
    const oy = (canvas.height - FIELD.height * scale) / 2;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#05070f';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    const sx = s.shake ? (Math.random() - 0.5) * s.shake : 0;
    const sy = s.shake ? (Math.random() - 0.5) * s.shake : 0;
    ctx.setTransform(scale, 0, 0, scale, ox + sx * scale, oy + sy * scale);
    drawBackground(s.time);
    drawBricks(s);
    drawPowerups(s);
    drawBolts(s);
    drawPaddle(s);
    drawBalls(s);
    drawEffects(s);
    drawHud(s, best);
    if (screen === SCREEN_TITLE) drawTitle(s, best);
    else if (screen === SCREEN_PAUSED) drawPaused();
    else if (screen === SCREEN_OVER) drawOver(s, best);
    else if (s.banner) drawBanner(s);
  }

  return { draw, resize };
}
