// render.js — everything STAR SALVAGE shows.
// One job: draw the world the world.js state describes. No rules live here,
// no state changes: the same state always draws the same frame, which is
// what makes the screenshot states deterministic.

import { CONFIG } from './config.js';
import { STATES } from './world.js';

const TAU = Math.PI * 2;

function circle(ctx, x, y, r) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawStars(ctx, world) {
  for (const s of world.stars) {
    const tw = 0.45 + 0.55 * Math.abs(Math.sin(world.time * s.speed + s.twinkle));
    ctx.globalAlpha = tw * 0.9;
    ctx.fillStyle = CONFIG.colors.star;
    circle(ctx, s.x, s.y, s.r);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawPods(ctx, world) {
  for (const pod of world.pods) {
    const bob = Math.sin(pod.bob) * 2;
    const x = pod.x;
    const y = pod.y + bob;
    // Glow ring so pods read at a glance against the dark field.
    ctx.globalAlpha = 0.22;
    ctx.fillStyle = pod.golden ? CONFIG.colors.podGold : CONFIG.colors.pod;
    circle(ctx, x, y, pod.radius + 7);
    ctx.fill();
    ctx.globalAlpha = 1;
    // The pod itself: a hexagonal cargo canister.
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(pod.rot);
    ctx.fillStyle = pod.golden ? CONFIG.colors.podGold : CONFIG.colors.pod;
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU;
      const px = Math.cos(a) * pod.radius;
      const py = Math.sin(a) * pod.radius;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(7,10,24,0.85)';
    ctx.lineWidth = 2;
    ctx.stroke();
    // Cargo bands.
    ctx.strokeStyle = 'rgba(7,10,24,0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-pod.radius * 0.6, 0);
    ctx.lineTo(pod.radius * 0.6, 0);
    ctx.stroke();
    ctx.restore();
    // Golden pods get a star mark.
    if (pod.golden) {
      ctx.fillStyle = '#7a5b00';
      ctx.font = 'bold 13px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('★', x, y + 0.5);
    }
  }
}

function drawAsteroids(ctx, world) {
  for (const rock of world.asteroids) {
    ctx.save();
    ctx.translate(rock.x, rock.y);
    ctx.rotate(rock.rot);
    ctx.beginPath();
    for (let i = 0; i < rock.crags.length; i++) {
      const a = (i / rock.crags.length) * TAU;
      const r = rock.radius * rock.crags[i];
      const px = Math.cos(a) * r;
      const py = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = CONFIG.colors.asteroid;
    ctx.fill();
    ctx.strokeStyle = CONFIG.colors.asteroidDark;
    ctx.lineWidth = 2;
    ctx.stroke();
    // Craters: two dark pits so the rock reads as rock, not a blob.
    ctx.fillStyle = CONFIG.colors.asteroidDark;
    circle(ctx, -rock.radius * 0.3, -rock.radius * 0.15, rock.radius * 0.22);
    ctx.fill();
    circle(ctx, rock.radius * 0.35, rock.radius * 0.3, rock.radius * 0.16);
    ctx.fill();
    ctx.restore();
    // Big rocks carry a faint red rim: the nearest threat stays visible.
    if (rock.big) {
      ctx.globalAlpha = 0.35;
      ctx.strokeStyle = CONFIG.colors.danger;
      ctx.lineWidth = 1.5;
      circle(ctx, rock.x, rock.y, rock.radius + 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
  }
}

function drawBolts(ctx, world) {
  for (const bolt of world.bolts) {
    ctx.strokeStyle = CONFIG.colors.bolt;
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(bolt.x - bolt.vx * 0.03, bolt.y - bolt.vy * 0.03);
    ctx.lineTo(bolt.x, bolt.y);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    circle(ctx, bolt.x, bolt.y, 2.5);
    ctx.fill();
  }
}

function drawParticles(ctx, world) {
  for (const pt of world.particles) {
    ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
    ctx.fillStyle = pt.color;
    circle(ctx, pt.x, pt.y, pt.radius);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawPlayer(ctx, world) {
  const p = world.player;
  // No tug on the title screen (it would poke out from behind the panel)
  // and none after game over (the wreck is particles, not a ship).
  if (world.state === STATES.OVER || world.state === STATES.TITLE) return;
  // Mercy flashing: blink while invulnerable.
  if (p.invulnerable > 0 && Math.floor(world.time * 12) % 2 === 0) return;

  // Engine trail.
  for (let i = 0; i < p.trail.length; i++) {
    const t = p.trail[i];
    ctx.globalAlpha = 0.25 * (1 - i / p.trail.length);
    ctx.fillStyle = CONFIG.colors.tugHull;
    circle(ctx, t.x, t.y, p.radius * 0.5 * (1 - i / p.trail.length));
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(p.aim);
  // Engine flame while thrusting.
  if (p.thrusting) {
    ctx.fillStyle = '#ff7a2e';
    ctx.beginPath();
    ctx.moveTo(-p.radius - 2, -5);
    ctx.lineTo(-p.radius - 14 - Math.random() * 6, 0);
    ctx.lineTo(-p.radius - 2, 5);
    ctx.closePath();
    ctx.fill();
  }
  // Hull: a stubby hauler with a grapple claw at the nose.
  ctx.fillStyle = CONFIG.colors.tugHull;
  ctx.beginPath();
  ctx.moveTo(p.radius + 10, 0);
  ctx.lineTo(p.radius * 0.4, -p.radius * 0.75);
  ctx.lineTo(-p.radius * 0.8, -p.radius * 0.6);
  ctx.lineTo(-p.radius, 0);
  ctx.lineTo(-p.radius * 0.8, p.radius * 0.6);
  ctx.lineTo(p.radius * 0.4, p.radius * 0.75);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = CONFIG.colors.tugTrim;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  // Cockpit glass.
  ctx.fillStyle = CONFIG.colors.tugGlass;
  circle(ctx, p.radius * 0.25, 0, 6);
  ctx.fill();
  // Grapple claw prongs at the nose.
  ctx.strokeStyle = CONFIG.colors.tugTrim;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(p.radius + 8, -4);
  ctx.lineTo(p.radius + 16, -8);
  ctx.moveTo(p.radius + 8, 4);
  ctx.lineTo(p.radius + 16, 8);
  ctx.stroke();
  ctx.restore();

  // Magnet ring: shows the grab radius while pods are near.
  ctx.globalAlpha = 0.12;
  ctx.strokeStyle = CONFIG.colors.pod;
  ctx.lineWidth = 1.5;
  circle(ctx, p.x, p.y, CONFIG.magnetRadius);
  ctx.stroke();
  ctx.globalAlpha = 1;
}

function drawFloats(ctx, world) {
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const f of world.floats) {
    ctx.globalAlpha = Math.max(0, f.life / f.maxLife);
    ctx.font = 'bold 17px sans-serif';
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1;
}

function drawHud(ctx, world) {
  const W = CONFIG.width;
  ctx.textBaseline = 'top';

  // Lives: little tugs in the top-left corner.
  ctx.textAlign = 'left';
  ctx.fillStyle = CONFIG.colors.dim;
  ctx.font = 'bold 13px sans-serif';
  ctx.fillText('LIVES', 16, 12);
  for (let i = 0; i < world.lives; i++) {
    const x = 24 + i * 30;
    const y = 44;
    ctx.fillStyle = CONFIG.colors.tugHull;
    ctx.beginPath();
    ctx.moveTo(x + 9, y);
    ctx.lineTo(x - 5, y - 6);
    ctx.lineTo(x - 8, y);
    ctx.lineTo(x - 5, y + 6);
    ctx.closePath();
    ctx.fill();
  }

  // Score: big, top centre.
  ctx.textAlign = 'center';
  ctx.fillStyle = CONFIG.colors.text;
  ctx.font = 'bold 30px sans-serif';
  ctx.fillText(String(world.score).padStart(6, '0'), W / 2, 8);
  ctx.fillStyle = CONFIG.colors.dim;
  ctx.font = 'bold 12px sans-serif';
  ctx.fillText('SCORE', W / 2, 40);

  // Combo meter under the score.
  if (world.combo > 1) {
    ctx.fillStyle = CONFIG.colors.podGold;
    ctx.font = 'bold 16px sans-serif';
    ctx.fillText(`COMBO x${world.combo}`, W / 2, 58);
    ctx.fillStyle = 'rgba(255,210,62,0.35)';
    const bw = 90;
    ctx.fillRect(W / 2 - bw / 2, 78, bw, 4);
    ctx.fillStyle = CONFIG.colors.podGold;
    ctx.fillRect(W / 2 - bw / 2, 78, bw * (world.comboTimer / CONFIG.comboWindow), 4);
  }

  // Wave: top-right corner.
  ctx.textAlign = 'right';
  ctx.fillStyle = CONFIG.colors.dim;
  ctx.font = 'bold 13px sans-serif';
  ctx.fillText('WAVE', W - 16, 12);
  ctx.fillStyle = CONFIG.colors.text;
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText(String(world.wave), W - 16, 28);
  ctx.fillStyle = CONFIG.colors.dim;
  ctx.font = 'bold 12px sans-serif';
  ctx.fillText(`PODS LEFT ${world.podsLeft}`, W - 16, 58);

  // Centre banner (wave announcements).
  if (world.bannerTimer > 0 && world.banner !== '') {
    ctx.globalAlpha = Math.min(1, world.bannerTimer);
    ctx.textAlign = 'center';
    ctx.font = 'bold 44px sans-serif';
    ctx.fillStyle = CONFIG.colors.text;
    ctx.fillText(world.banner, W / 2, CONFIG.height / 2 - 90);
    ctx.globalAlpha = 1;
  }
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(7,10,24,0.82)';
  roundRect(ctx, x, y, w, h, 14);
  ctx.fill();
  ctx.strokeStyle = 'rgba(205,215,255,0.35)';
  ctx.lineWidth = 2;
  ctx.stroke();
}

function drawTitle(ctx, world) {
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  panel(ctx, CONFIG.width / 2 - 330, 92, 660, 400);
  ctx.fillStyle = CONFIG.colors.podGold;
  ctx.font = 'bold 54px sans-serif';
  ctx.fillText('STAR SALVAGE', CONFIG.width / 2, 150);
  ctx.fillStyle = CONFIG.colors.text;
  ctx.font = '20px sans-serif';
  ctx.fillText('Pilot a salvage tug through the debris field.', CONFIG.width / 2, 196);
  ctx.fillStyle = CONFIG.colors.dim;
  ctx.font = '16px sans-serif';
  ctx.fillText('Grab cargo pods. Dodge the rocks — or blast them.', CONFIG.width / 2, 224);
  ctx.fillText('Near misses pay. Fast grabs build a combo up to x5.', CONFIG.width / 2, 248);
  ctx.fillStyle = CONFIG.colors.text;
  ctx.font = 'bold 16px sans-serif';
  ctx.fillText('WASD / ARROWS — fly      MOUSE — aim      CLICK / SPACE — fire harpoon', CONFIG.width / 2, 300);
  ctx.fillText('P — pause      R — restart', CONFIG.width / 2, 328);
  ctx.fillStyle = CONFIG.colors.podGold;
  ctx.font = 'bold 22px sans-serif';
  const blink = 0.6 + 0.4 * Math.sin(world.time * 4);
  ctx.globalAlpha = blink;
  ctx.fillText('CLICK OR PRESS ENTER TO LAUNCH', CONFIG.width / 2, 392);
  ctx.globalAlpha = 1;
  if (world.best > 0) {
    ctx.fillStyle = CONFIG.colors.dim;
    ctx.font = '15px sans-serif';
    ctx.fillText(`BEST SALVAGE THIS SESSION: ${world.best}`, CONFIG.width / 2, 440);
  }
  // Mini tug + pod + rock tableau under the panel.
  ctx.fillStyle = CONFIG.colors.tugHull;
  ctx.beginPath();
  ctx.moveTo(430, 540);
  ctx.lineTo(414, 530);
  ctx.lineTo(410, 540);
  ctx.lineTo(414, 550);
  ctx.closePath();
  ctx.fill();
}

function drawPaused(ctx, world) {
  ctx.fillStyle = 'rgba(7,10,24,0.6)';
  ctx.fillRect(0, 0, CONFIG.width, CONFIG.height);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = CONFIG.colors.text;
  ctx.font = 'bold 44px sans-serif';
  ctx.fillText('PAUSED', CONFIG.width / 2, CONFIG.height / 2 - 20);
  ctx.fillStyle = CONFIG.colors.dim;
  ctx.font = '18px sans-serif';
  ctx.fillText('P or click to keep salvaging', CONFIG.width / 2, CONFIG.height / 2 + 24);
}

function drawGameOver(ctx, world) {
  ctx.fillStyle = 'rgba(7,10,24,0.72)';
  ctx.fillRect(0, 0, CONFIG.width, CONFIG.height);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  panel(ctx, CONFIG.width / 2 - 300, 110, 600, 360);
  ctx.fillStyle = CONFIG.colors.danger;
  ctx.font = 'bold 50px sans-serif';
  ctx.fillText('GAME OVER', CONFIG.width / 2, 168);
  ctx.fillStyle = CONFIG.colors.text;
  ctx.font = '18px sans-serif';
  ctx.fillText(world.deathReason || 'The debris field claims another tug.', CONFIG.width / 2, 214);
  ctx.fillStyle = CONFIG.colors.dim;
  ctx.font = 'bold 14px sans-serif';
  ctx.fillText('FINAL SCORE', CONFIG.width / 2, 262);
  ctx.fillStyle = CONFIG.colors.podGold;
  ctx.font = 'bold 58px sans-serif';
  ctx.fillText(String(world.score), CONFIG.width / 2, 312);
  ctx.fillStyle = CONFIG.colors.text;
  ctx.font = '18px sans-serif';
  ctx.fillText(`WAVE ${world.wave}  •  BEST ${Math.max(world.best, world.score)}`, CONFIG.width / 2, 366);
  const blink = 0.6 + 0.4 * Math.sin(world.time * 4);
  ctx.globalAlpha = blink;
  ctx.fillStyle = CONFIG.colors.podGold;
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText('PRESS R OR CLICK TO FLY AGAIN', CONFIG.width / 2, 424);
  ctx.globalAlpha = 1;
}

// ---- the frame ----------------------------------------------------------
export function render(ctx, world) {
  ctx.save();
  // Screen shake: offset the whole scene by a decaying random jitter.
  if (world.shake > 0) {
    const s = world.shake;
    ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s);
  }
  // Deep-space backdrop.
  ctx.fillStyle = CONFIG.colors.background;
  ctx.fillRect(-20, -20, CONFIG.width + 40, CONFIG.height + 40);
  // A faint nebula wash so the field is not flat black.
  const neb = ctx.createRadialGradient(720, 130, 40, 720, 130, 420);
  neb.addColorStop(0, 'rgba(46,107,255,0.16)');
  neb.addColorStop(1, 'rgba(46,107,255,0)');
  ctx.fillStyle = neb;
  ctx.fillRect(0, 0, CONFIG.width, CONFIG.height);
  const neb2 = ctx.createRadialGradient(180, 480, 30, 180, 480, 380);
  neb2.addColorStop(0, 'rgba(255,178,46,0.10)');
  neb2.addColorStop(1, 'rgba(255,178,46,0)');
  ctx.fillStyle = neb2;
  ctx.fillRect(0, 0, CONFIG.width, CONFIG.height);

  drawStars(ctx, world);
  drawPods(ctx, world);
  drawAsteroids(ctx, world);
  drawBolts(ctx, world);
  drawParticles(ctx, world);
  drawPlayer(ctx, world);
  drawFloats(ctx, world);
  ctx.restore();

  // HUD and screens draw unshaken, on top.
  if (world.state !== STATES.TITLE) drawHud(ctx, world);
  if (world.state === STATES.TITLE) drawTitle(ctx, world);
  if (world.state === STATES.PAUSED) drawPaused(ctx, world);
  if (world.state === STATES.OVER) drawGameOver(ctx, world);
}
