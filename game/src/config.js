// VEIN RUSH — config.js
// Every tunable number of the game in one place: layout, speed, spawning,
// scoring and waves. Nothing here touches the canvas or the DOM.

export const CONFIG = {
  // Logical playfield. The canvas is resized to the window, and the layout
  // below is scaled from these reference dimensions.
  refWidth: 960,
  refHeight: 640,

  // The three rails, as fractions of the reference width.
  railXs: [0.32, 0.5, 0.68],
  // Cart height above the bottom of the screen (reference px).
  cartYFromBottom: 110,
  // How far a rail switch travels, in px per second (reference px).
  switchSpeed: 1400,

  // Speed of the world scrolling down, in reference px per second.
  baseSpeed: 210,
  speedPerWave: 34,
  maxSpeed: 520,

  // Spawning. Rows of entities arrive every `rowGap` px of travel; the gap
  // shrinks as waves rise, so the track gets busier.
  rowGapStart: 300,
  rowGapMin: 165,
  rowGapPerWave: 16,
  // Chance a row carries a boulder / a golden nugget (golden only wave 2+).
  boulderChance: 0.28,
  boulderChancePerWave: 0.03,
  goldenChance: 0.10,
  // No boulders until the rider has had a few seconds to learn the rails.
  graceSeconds: 6,
  // Gaps in the rails appear from this wave on.
  gapFromWave: 3,
  gapChance: 0.22,

  // Scoring.
  nuggetPoints: 10,
  goldenPoints: 50,
  maxCombo: 5,
  // A nugget that sails past the cart uncollected breaks the combo.
  comboMissResets: true,

  // Lives and punishment.
  startLives: 3,
  invulnerableSeconds: 1.6,
  crashShakeSeconds: 0.45,

  // Waves. A new wave every this many seconds of riding.
  waveSeconds: 22,

  // Look. Warm mine palette: dark rock, timber, gold, lantern light.
  colors: {
    rockDark: '#1c130c',
    rockMid: '#2e2115',
    rockLight: '#4a3421',
    timber: '#6b4423',
    timberDark: '#4a2e16',
    railSteel: '#9aa3ad',
    railDark: '#5d6670',
    tie: '#54371d',
    gold: '#f5b301',
    goldLight: '#ffd94d',
    goldDark: '#b97f00',
    boulder: '#6f6a63',
    boulderDark: '#45403a',
    cartBody: '#3a3f45',
    cartTrim: '#f5b301',
    lampGlow: '#ffb347',
    text: '#ffe9b0',
    danger: '#ff5a3c',
  },
};

/** Small deterministic PRNG (mulberry32) so shot scenes can be seeded. */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Clamp a number into [min, max]. */
export function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

/** Linear interpolation. */
export function lerp(a, b, t) {
  return a + (b - a) * t;
}
