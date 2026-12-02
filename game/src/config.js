// NEON BREAKER — tuning constants. One place for every number the rules use,
// so a wave or a power-up can be rebalanced without touching the logic.
export const STEP = 1 / 60;
export const FIELD = { width: 960, height: 640 };
export const HUD_HEIGHT = 56;
export const LIVES = 3;
export const BEST_KEY = 'neon-breaker.best';

// The paddle the player steers with mouse or arrow keys.
export const PADDLE = {
  width: 112,
  wideWidth: 168,
  height: 14,
  y: 596,
  speed: 620, // px/s under keys; the mouse sets the position directly
  wideSeconds: 12,
  laserSeconds: 9,
};

// The ball: served stuck to the paddle, launched on Space / click.
export const BALL = {
  radius: 8,
  baseSpeed: 430,
  speedPerWave: 26,
  maxSpeed: 720,
  maxBalls: 3,
};

// The brick wall: 10 columns, rows grow with the wave, top rows are tougher.
export const BRICKS = {
  cols: 10,
  rows: 6,
  width: 84,
  height: 24,
  gap: 6,
  top: 84,
  left: 30,
};

// Points: a brick pays its row value times the combo multiplier; clearing a
// wave pays a bonus. The multiplier climbs one step per 5 combo hits, to x5.
export const SCORE = {
  rowPoints: [50, 50, 40, 40, 30, 30, 20, 20],
  toughBonus: 25,
  waveBonus: 500,
  laserBrick: 25,
  maxMultiplier: 5,
};

// Falling power-ups: letter, colour, drop chance when a brick breaks.
export const POWERUPS = {
  fallSpeed: 150,
  radius: 13,
  kinds: {
    W: { label: 'WIDE', color: '#37e0a0', chance: 0.16 },
    M: { label: 'MULTI', color: '#ff9f43', chance: 0.14 },
    L: { label: 'LASER', color: '#ff5d73', chance: 0.14 },
    S: { label: 'SLOW', color: '#4fc3f7', chance: 0.12 },
    '+': { label: '1UP', color: '#f2e14c', chance: 0.04 },
  },
};

// Laser bolts the paddle fires while the laser power-up lasts.
export const LASER = { width: 5, height: 18, speed: 760, cooldown: 0.22 };

// Neon palette, one colour per brick row (top row first).
export const ROW_COLORS = ['#ff5d73', '#ff9f43', '#f2e14c', '#37e0a0', '#4fc3f7', '#a06bff', '#ff7ad9', '#7dff6a'];

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
