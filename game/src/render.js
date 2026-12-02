// VEIN RUSH — render.js
// Every pixel of the game, drawn with canvas paths: no images, no emoji
// (emoji render as tofu boxes in this VM's Chromium). The mine is warm and
// high-contrast: dark rock, timber supports, lantern glow, gold on steel.

import { CONFIG, clamp, mulberry32 } from './config.js';

const TAU = Math.PI * 2;

// Deterministic rock texture: blobs placed once per tile, scrolled by the game.
function makeRockBlobs(seed, count) {
  const rng = mulberry32(seed);
  const blobs = [];
  for (let i = 0; i < count; i++) {
    blobs.push({
      x: rng(), // fraction of width
      y: rng(), // fraction of tile height
      r: 14 + rng() * 42,
      shade: rng(),
    });
  }
  return blobs;
}

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.particles = [];
    this.rockBlobs = makeRockBlobs(1337, 46);
    this.tileH = 640;
    this.time = 0;
    // Pre-rendered scrolling tiles (built once per canvas size). Painting a
    // full-screen gradient plus dozens of blobs every frame is far too slow
    // under software rendering; two drawImage calls are not.
    this.bgTile = null;
    this.bgTileH = 960; // 3 x the 320 px timber-beam spacing, so beams tile
    this.lanternTile = null;
    this.lanternTileH = 860; // 2 x the 430 px lantern spacing, so lanterns tile
    this.tiledFor = '';
  }

  /** Resize the canvas to the window and return the layout for this size. */
  layout() {
    const W = this.canvas.width;
    const H = this.canvas.height;
    const s = Math.min(W / CONFIG.refWidth, H / CONFIG.refHeight);
    const railXs = CONFIG.railXs.map((f) => f * W);
    return { W, H, s, railXs, cartY: H - CONFIG.cartYFromBottom * s };
  }

  _buildTiles(lay) {
    const key = `${lay.W}x${lay.H}`;
    if (this.tiledFor === key) return;
    this.tiledFor = key;
    const { W, H } = lay;
    const wallW = Math.max(34, W * 0.055);

    // Background tile: symmetric vertical gradient (dark at both edges so
    // the seam is invisible), rock blobs, side walls, timber beams.
    const bg = document.createElement('canvas');
    bg.width = W;
    bg.height = this.bgTileH;
    const b = bg.getContext('2d');
    const g = b.createLinearGradient(0, 0, 0, this.bgTileH);
    g.addColorStop(0, CONFIG.colors.rockDark);
    g.addColorStop(0.5, CONFIG.colors.rockMid);
    g.addColorStop(1, CONFIG.colors.rockDark);
    b.fillStyle = g;
    b.fillRect(0, 0, W, this.bgTileH);
    for (const blob of this.rockBlobs) {
      b.fillStyle = blob.shade < 0.5 ? 'rgba(0,0,0,0.16)' : 'rgba(255,190,90,0.045)';
      b.beginPath();
      b.ellipse(blob.x * W, blob.y * this.bgTileH, blob.r, blob.r * 0.62, 0, 0, TAU);
      b.fill();
    }
    for (const side of [0, 1]) {
      const x0 = side === 0 ? 0 : W - wallW;
      b.fillStyle = '#170f09';
      b.fillRect(x0, 0, wallW, this.bgTileH);
      b.fillStyle = 'rgba(255,170,60,0.05)';
      b.fillRect(side === 0 ? wallW - 6 : W - wallW, 0, 6, this.bgTileH);
    }
    for (let y = 0; y < this.bgTileH; y += 320) {
      b.fillStyle = CONFIG.colors.timber;
      b.fillRect(wallW - 10, y, W - 2 * (wallW - 10), 16);
      b.fillStyle = CONFIG.colors.timberDark;
      b.fillRect(wallW - 10, y + 12, W - 2 * (wallW - 10), 4);
    }
    this.bgTile = bg;

    // Lantern tile: glow sprites + lantern bodies, two per tile.
    const lt = document.createElement('canvas');
    lt.width = W;
    lt.height = this.lanternTileH;
    const l = lt.getContext('2d');
    for (let y = 0; y < this.lanternTileH; y += 430) {
      for (const x of [wallW + 26, W - wallW - 26]) {
        const glow = l.createRadialGradient(x, y, 4, x, y, 110);
        glow.addColorStop(0, 'rgba(255,179,71,0.34)');
        glow.addColorStop(1, 'rgba(255,179,71,0)');
        l.fillStyle = glow;
        l.beginPath();
        l.arc(x, y, 110, 0, TAU);
        l.fill();
        l.fillStyle = '#8a6d1f';
        l.fillRect(x - 9, y - 16, 18, 5);
        l.fillStyle = '#ffd76a';
        l.beginPath();
        l.roundRect(x - 8, y - 11, 16, 20, 4);
        l.fill();
        l.fillStyle = '#5d4212';
        l.fillRect(x - 9, y + 9, 18, 5);
      }
    }
    this.lanternTile = lt;
  }

  // ---------------------------------------------------------- background

  drawBackground(lay, scroll) {
    this._buildTiles(lay);
    const { ctx } = this;
    const { W, H } = lay;
    const off = scroll % this.bgTileH;
    ctx.drawImage(this.bgTile, 0, off - this.bgTileH);
    ctx.drawImage(this.bgTile, 0, off);
    if (off + this.bgTileH < H) ctx.drawImage(this.bgTile, 0, off + this.bgTileH);
  }

  drawLanterns(lay, scroll, t) {
    const { ctx } = this;
    const { W, H } = lay;
    const off = scroll % this.lanternTileH;
    const flicker = 0.86 + 0.14 * Math.sin(t * 7);
    ctx.save();
    ctx.globalAlpha = flicker;
    ctx.drawImage(this.lanternTile, 0, off - this.lanternTileH);
    ctx.drawImage(this.lanternTile, 0, off);
    if (off + this.lanternTileH < H) ctx.drawImage(this.lanternTile, 0, off + this.lanternTileH);
    ctx.restore();
  }

  // ---------------------------------------------------------- track

  drawRails(lay, scroll) {
    const { ctx } = this;
    const { W, H, s, railXs } = lay;
    const tieGap = 52 * s;
    const tieOff = scroll % tieGap;
    // Wooden ties under all three rails.
    ctx.fillStyle = CONFIG.colors.tie;
    for (let y = -tieGap + tieOff; y < H + tieGap; y += tieGap) {
      ctx.fillRect(railXs[0] - 74 * s, y, (railXs[2] - railXs[0]) + 148 * s, 12 * s);
    }
    // Steel rails: two bright lines per rail with a dark bed between.
    for (const x of railXs) {
      ctx.fillStyle = '#241a10';
      ctx.fillRect(x - 26 * s, 0, 52 * s, H);
      for (const dx of [-16, 16]) {
        ctx.fillStyle = CONFIG.colors.railDark;
        ctx.fillRect(x + dx * s - 4 * s, 0, 8 * s, H);
        ctx.fillStyle = CONFIG.colors.railSteel;
        ctx.fillRect(x + dx * s - 4 * s, 0, 4 * s, H);
      }
    }
    // A faint gold glint line down the middle rail, for depth.
    ctx.fillStyle = 'rgba(245,179,1,0.10)';
    ctx.fillRect(railXs[1] - 1.5 * s, 0, 3 * s, H);
  }

  drawGap(lay, e) {
    const { ctx } = this;
    const { s, railXs } = lay;
    const x = railXs[e.rail];
    const y = e.y;
    const h = e.len * s;
    // The pit: near-black with jagged rock edges.
    ctx.fillStyle = '#050302';
    ctx.beginPath();
    ctx.moveTo(x - 34 * s, y);
    for (let i = 0; i <= 6; i++) {
      ctx.lineTo(x - 34 * s + (i % 2 === 0 ? 0 : 7 * s), y + (h / 6) * i);
    }
    ctx.lineTo(x + 34 * s, y + h);
    for (let i = 6; i >= 0; i--) {
      ctx.lineTo(x + 34 * s - (i % 2 === 0 ? 0 : 7 * s), y + (h / 6) * i);
    }
    ctx.closePath();
    ctx.fill();
    // Warning chevrons above the pit.
    ctx.fillStyle = CONFIG.colors.danger;
    for (let i = 0; i < 3; i++) {
      const cy = y - 14 * s - i * 16 * s;
      ctx.beginPath();
      ctx.moveTo(x - 18 * s, cy);
      ctx.lineTo(x, cy + 10 * s);
      ctx.lineTo(x + 18 * s, cy);
      ctx.lineTo(x + 18 * s, cy + 7 * s);
      ctx.lineTo(x, cy + 17 * s);
      ctx.lineTo(x - 18 * s, cy + 7 * s);
      ctx.closePath();
      ctx.fill();
    }
    // Broken rail stubs at the pit's edges.
    ctx.fillStyle = CONFIG.colors.railSteel;
    ctx.fillRect(x - 20 * s, y - 8 * s, 8 * s, 8 * s);
    ctx.fillRect(x + 12 * s, y - 8 * s, 8 * s, 8 * s);
    ctx.fillRect(x - 20 * s, y + h, 8 * s, 8 * s);
    ctx.fillRect(x + 12 * s, y + h, 8 * s, 8 * s);
  }

  drawNugget(lay, e, t) {
    const { ctx } = this;
    const { s, railXs } = lay;
    const x = railXs[e.rail];
    const y = e.y;
    const golden = e.kind === 'golden';
    const r = (golden ? 20 : 14) * s;
    if (golden) {
      const glow = ctx.createRadialGradient(x, y, 2, x, y, r * 2.6);
      glow.addColorStop(0, 'rgba(255,217,77,0.55)');
      glow.addColorStop(1, 'rgba(255,217,77,0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(x, y, r * 2.6, 0, TAU);
      ctx.fill();
    }
    // Irregular gold lump: a lumpy polygon with facet lines.
    const pts = [];
    const n = 7;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU - Math.PI / 2;
      const rr = r * (0.82 + 0.28 * Math.abs(Math.sin(i * 2.7 + 1.3)));
      pts.push([x + Math.cos(a) * rr, y + Math.sin(a) * rr]);
    }
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < n; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.closePath();
    ctx.fillStyle = golden ? CONFIG.colors.goldLight : CONFIG.colors.gold;
    ctx.fill();
    ctx.strokeStyle = CONFIG.colors.goldDark;
    ctx.lineWidth = 2 * s;
    ctx.stroke();
    // Facet highlight.
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.beginPath();
    ctx.ellipse(x - r * 0.25, y - r * 0.3, r * 0.34, r * 0.2, -0.5, 0, TAU);
    ctx.fill();
    // Sparkle.
    const tw = 0.5 + 0.5 * Math.sin(t * 6 + e.y * 0.02);
    ctx.fillStyle = `rgba(255,255,255,${0.35 + 0.55 * tw})`;
    this._star(x + r * 0.55, y - r * 0.55, 5 * s * (0.7 + tw * 0.5));
    if (golden) this._star(x - r * 0.6, y + r * 0.5, 4 * s);
  }

  _star(x, y, r) {
    const { ctx } = this;
    ctx.beginPath();
    ctx.moveTo(x, y - r);
    ctx.lineTo(x + r * 0.28, y - r * 0.28);
    ctx.lineTo(x + r, y);
    ctx.lineTo(x + r * 0.28, y + r * 0.28);
    ctx.lineTo(x, y + r);
    ctx.lineTo(x - r * 0.28, y + r * 0.28);
    ctx.lineTo(x - r, y);
    ctx.lineTo(x - r * 0.28, y - r * 0.28);
    ctx.closePath();
    ctx.fill();
  }

  drawBoulder(lay, e) {
    const { ctx } = this;
    const { s, railXs } = lay;
    const x = railXs[e.rail];
    const y = e.y;
    const r = 26 * s;
    const pts = [];
    const n = 9;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU;
      const rr = r * (0.8 + 0.3 * Math.abs(Math.sin(i * 1.9 + 0.7)));
      pts.push([x + Math.cos(a) * rr, y + Math.sin(a) * rr * 0.92]);
    }
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < n; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.closePath();
    ctx.fillStyle = CONFIG.colors.boulder;
    ctx.fill();
    ctx.strokeStyle = CONFIG.colors.boulderDark;
    ctx.lineWidth = 3 * s;
    ctx.stroke();
    // Cracks and shading.
    ctx.strokeStyle = 'rgba(0,0,0,0.45)';
    ctx.lineWidth = 2 * s;
    ctx.beginPath();
    ctx.moveTo(x - r * 0.5, y - r * 0.2);
    ctx.lineTo(x - r * 0.1, y + r * 0.1);
    ctx.lineTo(x + r * 0.3, y - r * 0.05);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    ctx.beginPath();
    ctx.ellipse(x - r * 0.3, y - r * 0.35, r * 0.36, r * 0.2, -0.4, 0, TAU);
    ctx.fill();
  }

  // ---------------------------------------------------------- cart

  drawCart(lay, cartX, cartY, opts) {
    const { ctx } = this;
    const { s } = lay;
    const { invulnerable, crashed, time } = opts;
    const blink = invulnerable > 0 && Math.floor(time * 12) % 2 === 0;
    ctx.save();
    ctx.translate(cartX, cartY);
    if (crashed) ctx.rotate(0.28);
    if (blink) ctx.globalAlpha = 0.35;
    const w = 92 * s;
    const h = 56 * s;
    // Headlamp beam up the track.
    const beam = ctx.createLinearGradient(0, -h / 2, 0, -260 * s);
    beam.addColorStop(0, 'rgba(255,200,90,0.28)');
    beam.addColorStop(1, 'rgba(255,200,90,0)');
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(-w * 0.22, -h / 2);
    ctx.lineTo(w * 0.22, -h / 2);
    ctx.lineTo(w * 0.62, -260 * s);
    ctx.lineTo(-w * 0.62, -260 * s);
    ctx.closePath();
    ctx.fill();
    // Body: chunky iron tub with gold trim.
    ctx.fillStyle = CONFIG.colors.cartBody;
    ctx.beginPath();
    ctx.moveTo(-w / 2, -h / 2 + 8 * s);
    ctx.lineTo(w / 2, -h / 2 + 8 * s);
    ctx.lineTo(w / 2 - 8 * s, h / 2 - 6 * s);
    ctx.lineTo(-w / 2 + 8 * s, h / 2 - 6 * s);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = CONFIG.colors.cartTrim;
    ctx.lineWidth = 3 * s;
    ctx.stroke();
    // Gold ore piled in the tub.
    ctx.fillStyle = CONFIG.colors.gold;
    ctx.beginPath();
    ctx.moveTo(-w / 2 + 12 * s, -h / 2 + 8 * s);
    ctx.lineTo(-w * 0.22, -h / 2 - 12 * s);
    ctx.lineTo(0, -h / 2 + 2 * s);
    ctx.lineTo(w * 0.22, -h / 2 - 14 * s);
    ctx.lineTo(w / 2 - 12 * s, -h / 2 + 8 * s);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = CONFIG.colors.goldLight;
    ctx.beginPath();
    ctx.arc(-w * 0.2, -h / 2 - 6 * s, 5 * s, 0, TAU);
    ctx.arc(w * 0.22, -h / 2 - 8 * s, 4 * s, 0, TAU);
    ctx.fill();
    // Wheels.
    for (const dx of [-w * 0.3, w * 0.3]) {
      ctx.fillStyle = '#14100c';
      ctx.beginPath();
      ctx.arc(dx, h / 2 + 2 * s, 11 * s, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#8b939e';
      ctx.beginPath();
      ctx.arc(dx, h / 2 + 2 * s, 4.5 * s, 0, TAU);
      ctx.fill();
    }
    // Little front lamp.
    ctx.fillStyle = '#ffd76a';
    ctx.beginPath();
    ctx.arc(0, -h / 2 - 2 * s, 6 * s, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  // ---------------------------------------------------------- particles

  burst(x, y, n, color, speed) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU;
      const v = speed * (0.4 + Math.random() * 0.8);
      this.particles.push({
        x, y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v - 60,
        life: 0.5 + Math.random() * 0.5,
        max: 1,
        r: 2 + Math.random() * 4,
        color,
      });
    }
  }

  sparks(x, y, n) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU;
      const v = 60 + Math.random() * 160;
      this.particles.push({
        x, y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v,
        life: 0.25 + Math.random() * 0.3,
        max: 0.55,
        r: 1.5 + Math.random() * 2.5,
        color: '#ffd94d',
      });
    }
  }

  updateParticles(dt) {
    for (const p of this.particles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 320 * dt;
      p.life -= dt;
    }
    this.particles = this.particles.filter((p) => p.life > 0);
  }

  drawParticles() {
    const { ctx } = this;
    for (const p of this.particles) {
      ctx.globalAlpha = clamp(p.life / p.max, 0, 1);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  // ---------------------------------------------------------- HUD

  _miniCart(x, y, s) {
    const { ctx } = this;
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = CONFIG.colors.cartBody;
    ctx.beginPath();
    ctx.moveTo(-14 * s, -6 * s);
    ctx.lineTo(14 * s, -6 * s);
    ctx.lineTo(10 * s, 8 * s);
    ctx.lineTo(-10 * s, 8 * s);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = CONFIG.colors.cartTrim;
    ctx.lineWidth = 2 * s;
    ctx.stroke();
    ctx.fillStyle = CONFIG.colors.gold;
    ctx.beginPath();
    ctx.moveTo(-10 * s, -6 * s);
    ctx.lineTo(-4 * s, -12 * s);
    ctx.lineTo(0, -7 * s);
    ctx.lineTo(5 * s, -13 * s);
    ctx.lineTo(10 * s, -6 * s);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#14100c';
    ctx.beginPath();
    ctx.arc(-8 * s, 10 * s, 4 * s, 0, TAU);
    ctx.arc(8 * s, 10 * s, 4 * s, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  drawHUD(lay, track, muted) {
    const { ctx } = this;
    const { W, H, s } = lay;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    // Score, top centre, big gold numerals.
    ctx.font = `bold ${Math.round(44 * s)}px "Arial Black", Arial, sans-serif`;
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillText(String(track.score), W / 2 + 3, 12 * s + 3);
    ctx.fillStyle = CONFIG.colors.goldLight;
    ctx.fillText(String(track.score), W / 2, 12 * s);
    ctx.font = `bold ${Math.round(15 * s)}px Arial, sans-serif`;
    ctx.fillStyle = CONFIG.colors.text;
    ctx.fillText('S C O R E', W / 2, 60 * s);
    // Combo meter under the score.
    if (track.combo > 1) {
      const bw = 150 * s;
      const bx = W / 2 - bw / 2;
      const by = 84 * s;
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      ctx.fillRect(bx - 2, by - 2, bw + 4, 16 * s + 4);
      ctx.fillStyle = '#3a2a12';
      ctx.fillRect(bx, by, bw, 16 * s);
      ctx.fillStyle = CONFIG.colors.gold;
      ctx.fillRect(bx, by, bw * (track.combo / CONFIG.maxCombo), 16 * s);
      ctx.fillStyle = '#fff3c4';
      ctx.font = `bold ${Math.round(13 * s)}px Arial, sans-serif`;
      ctx.fillText(`COMBO x${track.combo}`, W / 2, by + 1.5 * s);
    }
    // Lives, top left, as mine-cart icons.
    ctx.textAlign = 'left';
    ctx.font = `bold ${Math.round(15 * s)}px Arial, sans-serif`;
    ctx.fillStyle = CONFIG.colors.text;
    ctx.fillText('LIVES', 18 * s, 14 * s);
    for (let i = 0; i < track.lives; i++) {
      this._miniCart(38 * s + i * 44 * s, 52 * s, s);
    }
    // Wave and depth, top right.
    ctx.textAlign = 'right';
    ctx.font = `bold ${Math.round(22 * s)}px Arial, sans-serif`;
    ctx.fillStyle = CONFIG.colors.goldLight;
    ctx.fillText(`WAVE ${track.wave}`, W - 18 * s, 12 * s);
    ctx.font = `bold ${Math.round(15 * s)}px Arial, sans-serif`;
    ctx.fillStyle = CONFIG.colors.text;
    ctx.fillText(`${Math.floor(track.depth)} m DEEP`, W - 18 * s, 42 * s);
    if (muted) {
      ctx.textAlign = 'left';
      ctx.font = `bold ${Math.round(13 * s)}px Arial, sans-serif`;
      ctx.fillStyle = 'rgba(255,233,176,0.6)';
      ctx.fillText('MUTED (M)', 18 * s, H - 26 * s);
    }
  }

  _panel(lay, w, h) {
    const { ctx } = this;
    const { W, H, s } = lay;
    const x = (W - w) / 2;
    const y = (H - h) / 2;
    ctx.fillStyle = 'rgba(10,6,3,0.82)';
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 18 * s);
    ctx.fill();
    ctx.strokeStyle = CONFIG.colors.gold;
    ctx.lineWidth = 3 * s;
    ctx.stroke();
    return { x, y };
  }

  drawTitle(lay) {
    const { ctx } = this;
    const { W, s } = lay;
    const p = this._panel(lay, 620 * s, 400 * s);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.font = `bold ${Math.round(64 * s)}px "Arial Black", Arial, sans-serif`;
    ctx.fillStyle = CONFIG.colors.goldLight;
    ctx.fillText('VEIN RUSH', W / 2, p.y + 34 * s);
    ctx.font = `bold ${Math.round(20 * s)}px Arial, sans-serif`;
    ctx.fillStyle = CONFIG.colors.text;
    ctx.fillText('A mine-cart rail runner', W / 2, p.y + 116 * s);
    ctx.font = `${Math.round(17 * s)}px Arial, sans-serif`;
    ctx.fillStyle = '#e8c98a';
    ctx.fillText('Ride the rails. Grab the gold. Dodge the boulders.', W / 2, p.y + 152 * s);
    ctx.fillText('Mind the gaps — a missing rail means a long fall.', W / 2, p.y + 178 * s);
    ctx.font = `bold ${Math.round(17 * s)}px Arial, sans-serif`;
    ctx.fillStyle = '#ffffff';
    ctx.fillText('LEFT / RIGHT or A / D — switch rails', W / 2, p.y + 228 * s);
    ctx.fillText('MOUSE — move or click to steer', W / 2, p.y + 254 * s);
    ctx.fillText('P — pause      R — restart', W / 2, p.y + 280 * s);
    ctx.font = `bold ${Math.round(24 * s)}px Arial, sans-serif`;
    ctx.fillStyle = CONFIG.colors.gold;
    const pulse = 0.7 + 0.3 * Math.sin(this.time * 4);
    ctx.globalAlpha = pulse;
    ctx.fillText('CLICK OR PRESS ENTER TO RIDE', W / 2, p.y + 330 * s);
    ctx.globalAlpha = 1;
  }

  drawPause(lay) {
    const { ctx } = this;
    const { W, s } = lay;
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(0, 0, lay.W, lay.H);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.font = `bold ${Math.round(48 * s)}px "Arial Black", Arial, sans-serif`;
    ctx.fillStyle = CONFIG.colors.goldLight;
    ctx.fillText('PAUSED', W / 2, lay.H / 2 - 60 * s);
    ctx.font = `${Math.round(18 * s)}px Arial, sans-serif`;
    ctx.fillStyle = CONFIG.colors.text;
    ctx.fillText('Press P to keep riding', W / 2, lay.H / 2 + 10 * s);
  }

  drawGameOver(lay, track) {
    const { ctx } = this;
    const { W, s } = lay;
    const p = this._panel(lay, 620 * s, 380 * s);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.font = `bold ${Math.round(52 * s)}px "Arial Black", Arial, sans-serif`;
    ctx.fillStyle = CONFIG.colors.danger;
    ctx.fillText('GAME OVER', W / 2, p.y + 30 * s);
    ctx.font = `${Math.round(19 * s)}px Arial, sans-serif`;
    ctx.fillStyle = CONFIG.colors.text;
    ctx.fillText('The cart ran out of track.', W / 2, p.y + 104 * s);
    ctx.font = `bold ${Math.round(22 * s)}px Arial, sans-serif`;
    ctx.fillStyle = '#ffffff';
    ctx.fillText('FINAL SCORE', W / 2, p.y + 150 * s);
    ctx.font = `bold ${Math.round(56 * s)}px "Arial Black", Arial, sans-serif`;
    ctx.fillStyle = CONFIG.colors.goldLight;
    ctx.fillText(String(track.score), W / 2, p.y + 182 * s);
    ctx.font = `bold ${Math.round(20 * s)}px Arial, sans-serif`;
    ctx.fillStyle = CONFIG.colors.text;
    ctx.fillText(`Deepest wave reached: WAVE ${track.wave}`, W / 2, p.y + 258 * s);
    ctx.fillText(`${Math.floor(track.depth)} m deep into the mine`, W / 2, p.y + 288 * s);
    ctx.font = `bold ${Math.round(22 * s)}px Arial, sans-serif`;
    ctx.fillStyle = CONFIG.colors.gold;
    const pulse = 0.7 + 0.3 * Math.sin(this.time * 4);
    ctx.globalAlpha = pulse;
    ctx.fillText('PRESS R OR CLICK TO RIDE AGAIN', W / 2, p.y + 330 * s);
    ctx.globalAlpha = 1;
  }

  drawWaveBanner(lay, wave) {
    const { ctx } = this;
    const { W, H, s } = lay;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `bold ${Math.round(40 * s)}px "Arial Black", Arial, sans-serif`;
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillText(`WAVE ${wave}`, W / 2 + 3, H * 0.32 + 3);
    ctx.fillStyle = CONFIG.colors.goldLight;
    ctx.fillText(`WAVE ${wave}`, W / 2, H * 0.32);
    ctx.font = `bold ${Math.round(18 * s)}px Arial, sans-serif`;
    ctx.fillStyle = CONFIG.colors.text;
    ctx.fillText('Faster. Busier. Deeper.', W / 2, H * 0.32 + 34 * s);
  }
}
