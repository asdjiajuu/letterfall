// LETTERFALL — seeded RNG (mulberry32). Every run with the same seed deals the
// same words in the same order and drops the same tiles in the same places,
// so a game is fully reproducible from its seed.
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

// Small helper object so game code reads rng.int(lo, hi) instead of raw floats.
export function makeRng(seed) {
  const next = mulberry32(seed);
  return {
    next,
    // Integer in [lo, hi).
    int(lo, hi) {
      return lo + Math.floor(next() * (hi - lo));
    },
    // Float in [lo, hi).
    float(lo, hi) {
      return lo + next() * (hi - lo);
    },
    pick(arr) {
      return arr[Math.floor(next() * arr.length)];
    },
    // Fisher-Yates shuffle, returns a new array.
    shuffle(arr) {
      const out = arr.slice();
      for (let i = out.length - 1; i > 0; i--) {
        const j = Math.floor(next() * (i + 1));
        [out[i], out[j]] = [out[j], out[i]];
      }
      return out;
    },
  };
}
