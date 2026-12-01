// random.js — small deterministic random helpers for STAR SALVAGE.
// mulberry32 is a tiny seeded generator: the same seed always deals the same
// field, which is what the screenshot states (?shot=play etc.) rely on.
// Gameplay uses a live seed from the clock; screenshots use fixed seeds.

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

// Roll a number in [min, max) from a generator function.
export function range(rng, min, max) {
  return min + rng() * (max - min);
}

// Pick one element of an array.
export function pick(rng, list) {
  return list[Math.floor(rng() * list.length)];
}

// A random angle in radians, 0..2PI.
export function angle(rng) {
  return rng() * Math.PI * 2;
}

// A point on the rim of a circle of radius r around (cx, cy).
export function rimPoint(rng, cx, cy, r) {
  const a = angle(rng);
  return { x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r };
}
