// VEIN RUSH — track.js
// The world model: rails, entities, spawning, waves, collisions, scoring.
// Pure logic — no canvas, no DOM — so it can be driven by the game loop or
// by a fixed scene for screenshots.

import { CONFIG, clamp, mulberry32 } from './config.js';

export const RAILS = 3;

export class Track {
  constructor(seed) {
    this.rng = mulberry32(seed >>> 0 || 1);
    this.reset();
  }

  reset() {
    this.entities = []; // {kind, rail, y, len?, taken?}
    this.score = 0;
    this.lives = CONFIG.startLives;
    this.wave = 1;
    this.streak = 0; // consecutive nuggets collected
    this.combo = 1; // multiplier, 1..maxCombo
    this.depth = 0; // metres ridden
    this.elapsed = 0;
    this.distanceSinceRow = 0;
    this.invulnerable = 0;
    this.shake = 0;
    this.cartRail = 1; // middle rail
    this.cartX = 0; // smoothed pixel position, set by the game
    this.over = false;
    this.crashFlash = 0;
    this.justCrashed = false;
    this.waveAnnounce = 0;
  }

  speed() {
    return Math.min(
      CONFIG.baseSpeed + (this.wave - 1) * CONFIG.speedPerWave,
      CONFIG.maxSpeed,
    );
  }

  rowGap() {
    return Math.max(
      CONFIG.rowGapStart - (this.wave - 1) * CONFIG.rowGapPerWave,
      CONFIG.rowGapMin,
    );
  }

  /** Move the world one step. `dt` seconds. Returns events for the game. */
  update(dt, cartY) {
    const events = [];
    if (this.over) return events;
    this.elapsed += dt;
    const newWave = 1 + Math.floor(this.elapsed / CONFIG.waveSeconds);
    if (newWave !== this.wave) {
      this.wave = newWave;
      this.waveAnnounce = 2.2;
      events.push({ type: 'wave', wave: this.wave });
    }
    this.waveAnnounce = Math.max(0, this.waveAnnounce - dt);
    this.invulnerable = Math.max(0, this.invulnerable - dt);
    this.shake = Math.max(0, this.shake - dt);
    this.crashFlash = Math.max(0, this.crashFlash - dt);

    const speed = this.speed();
    const travel = speed * dt;
    this.depth += travel / 12; // ~12 px per metre ridden
    this.distanceSinceRow += travel;

    // Spawn a new row when enough track has scrolled past.
    if (this.distanceSinceRow >= this.rowGap()) {
      this.distanceSinceRow -= this.rowGap();
      this._spawnRow();
    }

    // Move entities down and resolve what reaches the cart line.
    for (const e of this.entities) e.y += travel;
    this.entities = this.entities.filter((e) => {
      if (e.y > cartY + 160) {
        // It sailed past the cart.
        if (e.kind === 'nugget' || e.kind === 'golden') this._missNugget(events);
        return false;
      }
      return true;
    });

    // Collisions at the cart line.
    for (const e of this.entities) {
      if (e.rail !== this.cartRail || e.taken) continue;
      if (e.kind === 'nugget' || e.kind === 'golden') {
        if (Math.abs(e.y - cartY) < 34) {
          e.taken = true;
          this._collect(e, events);
        }
      } else if (e.kind === 'boulder') {
        if (Math.abs(e.y - cartY) < 34 && this.invulnerable <= 0) {
          e.taken = true;
          this._crash(events);
        }
      } else if (e.kind === 'gap') {
        // A gap is a missing stretch of rail: if the cart is over it, it falls.
        if (cartY > e.y && cartY < e.y + e.len && this.invulnerable <= 0) {
          e.taken = true;
          this._crash(events);
        }
      }
    }
    this.entities = this.entities.filter((e) => !e.taken);
    return events;
  }

  _collect(e, events) {
    this.streak += 1;
    this.combo = Math.min(this.streak, CONFIG.maxCombo);
    const base = e.kind === 'golden' ? CONFIG.goldenPoints : CONFIG.nuggetPoints;
    const gained = base * this.combo;
    this.score += gained;
    events.push({
      type: e.kind === 'golden' ? 'golden' : 'pickup',
      points: gained,
      combo: this.combo,
    });
  }

  _missNugget(events) {
    if (this.streak > 0) {
      this.streak = 0;
      this.combo = 1;
      events.push({ type: 'comboLost' });
    }
  }

  _crash(events) {
    this.lives -= 1;
    this.streak = 0;
    this.combo = 1;
    this.invulnerable = CONFIG.invulnerableSeconds;
    this.shake = CONFIG.crashShakeSeconds;
    this.crashFlash = 0.35;
    this.justCrashed = true;
    events.push({ type: 'crash', lives: this.lives });
    if (this.lives <= 0) {
      this.over = true;
      events.push({ type: 'gameover', score: this.score, wave: this.wave });
    }
  }

  /** One row of entities at the top of the track. Always leaves a way through. */
  _spawnRow() {
    const r = this.rng;
    // The opening seconds are nuggets only: learn the rails before dodging.
    const roll = this.elapsed < CONFIG.graceSeconds ? 0 : r();
    const freeRail = Math.floor(r() * RAILS);

    if (roll < 0.30) {
      // Nugget row: one or two nuggets on different rails.
      const rails = [0, 1, 2].sort(() => r() - 0.5);
      const count = r() < 0.5 ? 1 : 2;
      for (let i = 0; i < count; i++) {
        this._addNugget(rails[i], -40);
      }
      return;
    }
    if (roll < 0.30 + this._boulderChance()) {
      // Boulder row: a boulder on one rail, a nugget on another as bait.
      const boulderRail = Math.floor(r() * RAILS);
      this.entities.push({ kind: 'boulder', rail: boulderRail, y: -50 });
      if (r() < 0.6) {
        const other = (boulderRail + 1 + Math.floor(r() * 2)) % RAILS;
        this._addNugget(other, -50);
      }
      return;
    }
    if (this.wave >= CONFIG.gapFromWave && roll < 0.30 + this._boulderChance() + CONFIG.gapChance) {
      // Gap row: a missing stretch on one rail, gold on the safe side.
      const gapRail = Math.floor(r() * RAILS);
      this.entities.push({ kind: 'gap', rail: gapRail, y: -120, len: 110 });
      const safe = (gapRail + 1 + Math.floor(r() * 2)) % RAILS;
      if (r() < 0.5) this._addNugget(safe, -60);
      return;
    }
    // Quiet row: a single nugget to keep the rhythm.
    this._addNugget(freeRail, -40);
  }

  _addNugget(rail, y) {
    const golden = this.wave >= 2 && this.rng() < CONFIG.goldenChance;
    this.entities.push({ kind: golden ? 'golden' : 'nugget', rail, y });
  }

  _boulderChance() {
    return Math.min(
      CONFIG.boulderChance + (this.wave - 1) * CONFIG.boulderChancePerWave,
      0.55,
    );
  }

  /** Switch the cart to a neighbouring rail. Returns true if it moved. */
  switchRail(dir) {
    const next = clamp(this.cartRail + dir, 0, RAILS - 1);
    if (next === this.cartRail) return false;
    this.cartRail = next;
    return true;
  }

  /** Steer straight to a rail (mouse click / pointer). */
  steerTo(rail) {
    const next = clamp(rail, 0, RAILS - 1);
    if (next === this.cartRail) return false;
    this.cartRail = next;
    return true;
  }
}
