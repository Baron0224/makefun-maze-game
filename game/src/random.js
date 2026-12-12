// Seeded randomness: one seed always builds the same five descents, so a
// run can be shared, retried, and screenshot-staged deterministically.

/** Hash a string or number seed into a 32-bit integer. */
export function hashSeed(seed) {
  const text = String(seed);
  let hash = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

/** A small fast generator (mulberry32) with the helpers the maze needs. */
export function createRandom(seed) {
  let state = hashSeed(seed) || 1;
  function next() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  return {
    next,
    /** Integer in [0, limit). */
    int(limit) {
      return Math.floor(next() * limit);
    },
    /** One element of a non-empty list. */
    pick(list) {
      return list[Math.floor(next() * list.length)];
    },
    /** In-place Fisher-Yates shuffle; returns the same list. */
    shuffle(list) {
      for (let i = list.length - 1; i > 0; i -= 1) {
        const j = Math.floor(next() * (i + 1));
        const tmp = list[i];
        list[i] = list[j];
        list[j] = tmp;
      }
      return list;
    },
  };
}
