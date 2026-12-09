// Seeded random numbers for the rules (no DOM). The same seeds and the same moves give the same game: that is what
// replays, bug reports and balancing need. The player still gets new pieces every time: every new attempt gets a new seed.
// Each stream keeps its state as a plain number in state.rng, so saving, Deshacer (a copy of the state) and replays carry
// it along. Particles, faces and animations keep Math.random and never touch these.

// One stream per job, each derived from the attempt seed, so changing how often a mom puts babies down does not move
// the pieces: shapes (the pieces), colors (their colors and stickers), mechanics (mom, roll, masking tape), boss,
// rewards (which help a gift brings).
const STREAMS = ['shapes', 'colors', 'mechanics', 'boss', 'rewards'];

// A 32-bit number from any text (FNV-1a).
export function hashSeed(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}
export const newSeed = () => Math.floor(Math.random() * 2 ** 32) >>> 0;
export const streams = seed => Object.fromEntries(STREAMS.map(k => [k, hashSeed(`${seed}:${k}`)]));

// A function returning [0, 1) that moves state.rng[name] along (mulberry32).
export function rngOf(state, name) {
  return () => {
    let t = state.rng[name] = (state.rng[name] + 0x6d2b79f5) >>> 0;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
// A one-off stream from a seed (a level's board).
export const seeded = seed => rngOf({ rng: { s: seed >>> 0 } }, 's');
