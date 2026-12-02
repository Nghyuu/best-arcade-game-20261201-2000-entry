// A tiny seeded random generator (mulberry32) with an explicit reset, so the
// screenshot scenes and the demo attract mode replay exactly from one seed.
export function createRandom(seed) {
  let state = seed >>> 0;
  function next() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  return {
    /** A float in [0, 1). */
    next,
    /** An integer in [min, max]. */
    int(min, max) {
      return min + Math.floor(next() * (max - min + 1));
    },
    /** One element of `items`. */
    pick(items) {
      return items[Math.floor(next() * items.length)];
    },
    /** Back to the start of the sequence for this seed. */
    reset(newSeed) {
      state = (newSeed === undefined ? seed : newSeed) >>> 0;
    },
  };
}
