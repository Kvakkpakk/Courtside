// A seeded random number generator, so something made from an identity (a player's look, a team's kits) never uses Math.random and never changes the
// random stream that the rest of the generation and the matches use.

export function hashText(text) {
  let hash = 2166136261;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

// mulberry32: returns a function that gives numbers from 0 up to 1.
export function createSeededRandom(seed) {
  let state = seed;
  return function () {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
