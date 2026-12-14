// The game's sounds as recipes in the Sound Machine format (https://neobenjax.github.io/sound-machine-generator/):
// a JSON exported from there can be pasted here as is, under the sound's key. Short form allowed: a layer only needs
// what differs from the player's defaults (fx.js, LAYER). Played by fx.js with no audio files.
// semis in fx.js moves a whole recipe up or down (combo chimes, the score count).

const C5 = 523.25;

export const SOUNDS = {
  // Picking a piece up from the tray: a light peel.
  pick: { masterVolumeDb: -7, layers: [
    { type: 'noise', noiseType: 'white', durationMs: 45, envelope: { attack: 0.002, decay: 0.04, sustain: 0, release: 0.02 }, filter: { type: 'highpass', frequency: 2500, frequencyEnd: 6500, Q: 0.8 }, gain: 0.35 },
    { frequency: 700, frequencyEnd: 1150, durationMs: 50, envelope: { attack: 0.002, decay: 0.05, sustain: 0, release: 0.03 }, gain: 0.3 },
  ] },
  // The dragged piece lands on a new cell, or something small clicks into place.
  snap: { masterVolumeDb: -20, layers: [
    { frequency: 1700, durationMs: 18, envelope: { attack: 0.001, decay: 0.02, sustain: 0, release: 0.01 }, gain: 0.5 },
  ] },
  // A sticker pressed onto the board: a soft vinyl pat with a little body.
  place: { masterVolumeDb: -4, layers: [
    { type: 'noise', noiseType: 'brown', durationMs: 70, envelope: { attack: 0.002, decay: 0.07, sustain: 0, release: 0.03 }, filter: { type: 'lowpass', frequency: 1200, frequencyEnd: 300, Q: 0.7 }, gain: 0.7 },
    { frequency: 190, frequencyEnd: 85, durationMs: 100, envelope: { attack: 0.002, decay: 0.09, sustain: 0, release: 0.04 }, gain: 0.55 },
    { oscillatorType: 'triangle', frequency: 1000, durationMs: 25, delayMs: 5, envelope: { attack: 0.001, decay: 0.025, sustain: 0, release: 0.01 }, gain: 0.12 },
  ] },
  // It does not fit: two soft notes down.
  no: { masterVolumeDb: -9, layers: [
    { oscillatorType: 'triangle', frequency: 330, frequencyEnd: 290, durationMs: 90, envelope: { attack: 0.004, decay: 0.08, sustain: 0.2, release: 0.05 }, filter: { type: 'lowpass', frequency: 1400, frequencyEnd: 900, Q: 0.7 }, gain: 0.55 },
    { oscillatorType: 'triangle', frequency: 262, frequencyEnd: 220, delayMs: 100, durationMs: 120, envelope: { attack: 0.004, decay: 0.1, sustain: 0.2, release: 0.06 }, filter: { type: 'lowpass', frequency: 1200, frequencyEnd: 700, Q: 0.7 }, gain: 0.55 },
  ] },
  // One bell of a line cleared; several in a row go up the scale with the combo.
  chime: { masterVolumeDb: -9, reverbMix: 0.14, reverbDecaySec: 0.7, layers: [
    { type: 'fm', frequency: C5, durationMs: 160, harmonicity: 3.5, modulationIndex: 1.4, fmDecayMs: 110, envelope: { attack: 0.002, decay: 0.16, sustain: 0.15, release: 0.25 }, gain: 0.5 },
    { oscillatorType: 'triangle', frequency: C5 * 2, durationMs: 90, envelope: { attack: 0.002, decay: 0.08, sustain: 0, release: 0.08 }, gain: 0.14 },
  ] },
  // A line of one color: a sparkle on top.
  pure: { masterVolumeDb: -12, reverbMix: 0.25, reverbDecaySec: 1.1, layers: [0, 4, 7, 12].map((n, i) => (
    { type: 'fm', frequency: C5 * 2 * 2 ** (n / 12), delayMs: 250 + i * 50, durationMs: 90, harmonicity: 4, modulationIndex: 1.2, fmDecayMs: 60, envelope: { attack: 0.001, decay: 0.1, sustain: 0, release: 0.2 }, gain: 0.45, pan: -0.3 + i * 0.2 })) },
  // Big moments (record, combos, gifts): a short bright run.
  record: { masterVolumeDb: -9, reverbMix: 0.2, reverbDecaySec: 1, layers: [2, 4, 6, 9, 11, 14].map((n, i) => (
    { type: i === 5 ? 'fm' : 'tone', oscillatorType: 'triangle', frequency: C5 * 2 ** (n / 12), delayMs: i * 70, durationMs: i === 5 ? 260 : 90, harmonicity: 2, modulationIndex: 1.5, fmDecayMs: 150, envelope: { attack: 0.004, decay: 0.12, sustain: 0.3, release: i === 5 ? 0.35 : 0.08 }, filter: { type: 'lowpass', frequency: 5000, frequencyEnd: 3000, Q: 0.7 }, gain: 0.5, pan: -0.25 + i * 0.1 })) },
  // Out of moves: a sad brassy wah-wah, four notes sagging down, the last one long.
  over: { masterVolumeDb: -9, reverbMix: 0.12, layers: [[7, 6.4], [6, 5.4], [5, 4.4], [4, 2.5]].map(([a, b], i) => (
    { oscillatorType: 'sawtooth', frequency: 196 * 2 ** (a / 12), frequencyEnd: 196 * 2 ** (b / 12), delayMs: i * 330, durationMs: i === 3 ? 720 : 250, unisonVoices: 2, detuneCents: 9, envelope: { attack: 0.03, decay: 0.12, sustain: 0.6, release: 0.12 }, filter: { type: 'lowpass', frequency: 1300, frequencyEnd: 500, Q: 3 }, gain: 0.4 })) },
  // A fresh tray of pieces: three cards flicked onto the table, each with a little plink up.
  tray: { masterVolumeDb: -14, layers: [0, 1, 2].flatMap(i => [
    { type: 'noise', noiseType: 'pink', delayMs: i * 75, durationMs: 40, envelope: { attack: 0.004, decay: 0.035, sustain: 0, release: 0.02 }, filter: { type: 'bandpass', frequency: 2600, frequencyEnd: 1400, Q: 1.2 }, gain: 0.45, pan: -0.3 + i * 0.3 },
    { frequency: C5 * 2 ** ([4, 7, 11][i] / 12), delayMs: i * 75 + 15, durationMs: 50, envelope: { attack: 0.002, decay: 0.05, sustain: 0, release: 0.04 }, gain: 0.35, pan: -0.3 + i * 0.3 },
  ]) },
  // A button: a soft cardboard tock.
  button: { masterVolumeDb: -10, layers: [
    { frequency: 520, frequencyEnd: 720, durationMs: 40, envelope: { attack: 0.002, decay: 0.04, sustain: 0, release: 0.03 }, gain: 0.5 },
    { type: 'noise', noiseType: 'pink', durationMs: 15, envelope: { attack: 0.001, decay: 0.015, sustain: 0, release: 0.01 }, filter: { type: 'bandpass', frequency: 2500, Q: 1 }, gain: 0.3 },
  ] },
  // A notebook slammed on the table.
  slam: { masterVolumeDb: -3, layers: [
    { type: 'noise', noiseType: 'brown', durationMs: 150, envelope: { attack: 0.002, decay: 0.14, sustain: 0, release: 0.06 }, filter: { type: 'lowpass', frequency: 900, frequencyEnd: 200, Q: 0.8 }, gain: 0.8 },
    { frequency: 110, frequencyEnd: 50, durationMs: 200, envelope: { attack: 0.002, decay: 0.18, sustain: 0, release: 0.06 }, gain: 0.6 },
    { type: 'noise', noiseType: 'white', delayMs: 10, durationMs: 50, envelope: { attack: 0.002, decay: 0.05, sustain: 0, release: 0.03 }, filter: { type: 'highpass', frequency: 2400, Q: 0.7 }, gain: 0.15 },
  ] },
  // A cover or a sheet turning.
  page: { masterVolumeDb: -12, layers: [
    { type: 'noise', noiseType: 'pink', durationMs: 200, envelope: { attack: 0.03, decay: 0.15, sustain: 0.2, release: 0.06 }, filter: { type: 'bandpass', frequency: 1500, frequencyEnd: 3800, Q: 0.9 }, gain: 0.6 },
    { type: 'noise', noiseType: 'white', delayMs: 130, durationMs: 100, envelope: { attack: 0.01, decay: 0.08, sustain: 0, release: 0.04 }, filter: { type: 'highpass', frequency: 3600, Q: 0.7 }, gain: 0.3 },
  ] },
  // Tape or paper torn: two quick scratchy hisses.
  rip: { masterVolumeDb: -9, layers: [
    { type: 'noise', noiseType: 'white', durationMs: 110, envelope: { attack: 0.003, decay: 0.1, sustain: 0.3, release: 0.03 }, filter: { type: 'bandpass', frequency: 1800, frequencyEnd: 5000, Q: 2 }, gain: 0.7 },
    { type: 'noise', noiseType: 'white', delayMs: 80, durationMs: 70, envelope: { attack: 0.002, decay: 0.06, sustain: 0.2, release: 0.03 }, filter: { type: 'bandpass', frequency: 3000, frequencyEnd: 6500, Q: 2 }, gain: 0.5 },
  ] },
  // One tick of the score counting up (moved up the scale as it goes).
  count: { masterVolumeDb: -18, layers: [
    { frequency: C5 * 2, durationMs: 35, envelope: { attack: 0.001, decay: 0.035, sustain: 0, release: 0.02 }, gain: 0.5 },
  ] },
  // ---- Lines and combos ----
  // One pipo of a line peeling off: a bubbly blip with a tiny squeak (fx.js moves it up the scale along the wave).
  pop: { masterVolumeDb: -13, layers: [
    { frequency: 440, frequencyEnd: 880, durationMs: 45, envelope: { attack: 0.002, decay: 0.05, sustain: 0, release: 0.03 }, gain: 0.55 },
    { type: 'noise', noiseType: 'white', durationMs: 12, envelope: { attack: 0.001, decay: 0.012, sustain: 0, release: 0.008 }, filter: { type: 'bandpass', frequency: 3200, Q: 1.2 }, gain: 0.25 },
    { oscillatorType: 'triangle', frequency: 1320, frequencyEnd: 1760, delayMs: 30, durationMs: 35, envelope: { attack: 0.002, decay: 0.035, sustain: 0, release: 0.02 }, gain: 0.12 },
  ] },
  // A line goes: air sweeping up across the board.
  whoosh: { masterVolumeDb: -14, layers: [
    { type: 'noise', noiseType: 'pink', durationMs: 260, envelope: { attack: 0.08, decay: 0.15, sustain: 0.2, release: 0.08 }, filter: { type: 'bandpass', frequency: 500, frequencyEnd: 4200, Q: 1.4 }, gain: 0.7 },
  ] },
  // The board is hit: several lines at once, a big combo, an empty board.
  thump: { masterVolumeDb: -6, layers: [
    { frequency: 120, frequencyEnd: 42, durationMs: 220, envelope: { attack: 0.002, decay: 0.2, sustain: 0, release: 0.08 }, gain: 0.8 },
    { type: 'noise', noiseType: 'brown', durationMs: 120, envelope: { attack: 0.002, decay: 0.1, sustain: 0, release: 0.05 }, filter: { type: 'lowpass', frequency: 600, frequencyEnd: 150 }, gain: 0.6 },
  ] },
  // A combo step (x2, x4, x6, x8, x10): a power-up run, a tone higher each step.
  combo: { masterVolumeDb: -11, reverbMix: 0.18, reverbDecaySec: 0.9, layers: [
    ...[0, 4, 7, 12].map((n, i) => ({ type: 'fm', frequency: 392 * 2 ** (n / 12), delayMs: i * 45, durationMs: i === 3 ? 200 : 60, harmonicity: 2, modulationIndex: 0.9, fmDecayMs: 80, envelope: { attack: 0.002, decay: 0.08, sustain: i === 3 ? 0.3 : 0, release: i === 3 ? 0.25 : 0.05 }, gain: 0.45, pan: -0.2 + i * 0.13 })),
    { type: 'noise', noiseType: 'white', durationMs: 220, envelope: { attack: 0.05, decay: 0.15, sustain: 0, release: 0.1 }, filter: { type: 'highpass', frequency: 5000, frequencyEnd: 9000 }, gain: 0.18 },
  ] },
  // A cheering word sticks on.
  word: { masterVolumeDb: -16, layers: [
    { frequency: 700, frequencyEnd: 1050, durationMs: 50, envelope: { attack: 0.002, decay: 0.05, sustain: 0, release: 0.03 }, gain: 0.5 },
    { type: 'noise', noiseType: 'pink', durationMs: 40, envelope: { attack: 0.002, decay: 0.035, sustain: 0, release: 0.02 }, filter: { type: 'highpass', frequency: 2000 }, gain: 0.3 },
  ] },

  // ---- Winning, losing, medals, helps ----
  // Level won: a brassy ta-da and a big chord with a cymbal.
  fanfare: { masterVolumeDb: -9, reverbMix: 0.22, reverbDecaySec: 1.3, layers: [
    ...[[7, 0], [12, 110], [16, 220], [19, 330]].map(([n, d]) => ({ oscillatorType: 'sawtooth', frequency: 262 * 2 ** (n / 12), delayMs: d, durationMs: 90, unisonVoices: 2, detuneCents: 8, envelope: { attack: 0.01, decay: 0.08, sustain: 0.5, release: 0.06 }, filter: { type: 'lowpass', frequency: 2600, frequencyEnd: 1400, Q: 0.8 }, gain: 0.35 })),
    ...[12, 16, 19, 24].map(n => ({ oscillatorType: 'sawtooth', frequency: 262 * 2 ** (n / 12), delayMs: 470, durationMs: 650, unisonVoices: 2, detuneCents: 10, envelope: { attack: 0.02, decay: 0.3, sustain: 0.45, release: 0.4 }, filter: { type: 'lowpass', frequency: 3200, frequencyEnd: 1200, Q: 0.7 }, gain: 0.22 })),
    { type: 'fm', frequency: 262 * 8, delayMs: 470, durationMs: 300, harmonicity: 3.5, modulationIndex: 1.2, fmDecayMs: 200, envelope: { attack: 0.002, decay: 0.3, sustain: 0, release: 0.5 }, gain: 0.18 },
    { type: 'noise', noiseType: 'white', delayMs: 470, durationMs: 500, envelope: { attack: 0.005, decay: 0.4, sustain: 0, release: 0.3 }, filter: { type: 'highpass', frequency: 6000 }, gain: 0.15 },
    { frequency: 131, frequencyEnd: 120, delayMs: 470, durationMs: 300, envelope: { attack: 0.005, decay: 0.3, sustain: 0, release: 0.1 }, gain: 0.5 },
  ] },
  // «¡Puf!»: a puff of dust (the medal drops, a help comes or goes).
  puff: { masterVolumeDb: -10, layers: [
    { type: 'noise', noiseType: 'pink', durationMs: 180, envelope: { attack: 0.004, decay: 0.16, sustain: 0, release: 0.08 }, filter: { type: 'lowpass', frequency: 2200, frequencyEnd: 400, Q: 0.7 }, gain: 0.8 },
    { frequency: 300, frequencyEnd: 110, durationMs: 120, envelope: { attack: 0.002, decay: 0.1, sustain: 0, release: 0.05 }, gain: 0.35 },
  ] },
  // A gift opens: a magic run of little bells up, with a shimmer.
  sparkle: { masterVolumeDb: -12, reverbMix: 0.3, reverbDecaySec: 1.2, layers: [
    ...[0, 2, 4, 7, 9, 12, 14, 16, 19].map((n, i) => ({ type: 'fm', frequency: C5 * 2 ** (n / 12), delayMs: i * 38, durationMs: 70, harmonicity: 4.2, modulationIndex: 1, fmDecayMs: 50, envelope: { attack: 0.001, decay: 0.07, sustain: 0, release: 0.18 }, gain: 0.4, pan: Math.sin(i * 1.7) * 0.5 })),
    { type: 'noise', noiseType: 'white', durationMs: 400, envelope: { attack: 0.1, decay: 0.25, sustain: 0, release: 0.15 }, filter: { type: 'highpass', frequency: 7000 }, gain: 0.12 },
  ] },
  // A help drops into its coin.
  coin: { masterVolumeDb: -13, reverbMix: 0.12, layers: [
    { oscillatorType: 'square', frequency: 988, durationMs: 60, envelope: { attack: 0.001, decay: 0.05, sustain: 0.4, release: 0.02 }, filter: { type: 'lowpass', frequency: 3500 }, gain: 0.3 },
    { oscillatorType: 'square', frequency: 1319, delayMs: 65, durationMs: 220, envelope: { attack: 0.001, decay: 0.2, sustain: 0.2, release: 0.15 }, filter: { type: 'lowpass', frequency: 3500, frequencyEnd: 2000 }, gain: 0.3 },
    { type: 'fm', frequency: 2637, delayMs: 65, durationMs: 120, harmonicity: 3, modulationIndex: 0.8, fmDecayMs: 60, envelope: { attack: 0.001, decay: 0.1, sustain: 0, release: 0.2 }, gain: 0.12 },
  ] },
  // A help is ready to use.
  arm: { masterVolumeDb: -12, layers: [
    { oscillatorType: 'triangle', frequency: 660, frequencyEnd: 990, durationMs: 90, envelope: { attack: 0.003, decay: 0.08, sustain: 0.2, release: 0.06 }, gain: 0.45 },
    { type: 'fm', frequency: 1320, delayMs: 70, durationMs: 120, harmonicity: 3, modulationIndex: 0.8, fmDecayMs: 80, envelope: { attack: 0.002, decay: 0.1, sustain: 0, release: 0.15 }, gain: 0.25 },
  ] },
  // A piece with 5 or fewer left: a clock tick.
  tick: { masterVolumeDb: -15, layers: [
    { oscillatorType: 'triangle', frequency: 1000, durationMs: 25, envelope: { attack: 0.001, decay: 0.025, sustain: 0, release: 0.015 }, gain: 0.6 },
    { frequency: 500, durationMs: 40, envelope: { attack: 0.001, decay: 0.04, sustain: 0, release: 0.02 }, gain: 0.3 },
  ] },
  // A card comes up, and goes down.
  open: { masterVolumeDb: -16, layers: [
    { type: 'noise', noiseType: 'pink', durationMs: 160, envelope: { attack: 0.04, decay: 0.1, sustain: 0, release: 0.05 }, filter: { type: 'bandpass', frequency: 900, frequencyEnd: 2600, Q: 1 }, gain: 0.7 },
    { oscillatorType: 'triangle', frequency: 520, frequencyEnd: 780, delayMs: 110, durationMs: 60, envelope: { attack: 0.002, decay: 0.06, sustain: 0, release: 0.04 }, gain: 0.3 },
  ] },
  close: { masterVolumeDb: -17, layers: [
    { type: 'noise', noiseType: 'pink', durationMs: 130, envelope: { attack: 0.03, decay: 0.09, sustain: 0, release: 0.04 }, filter: { type: 'bandpass', frequency: 2400, frequencyEnd: 800, Q: 1 }, gain: 0.7 },
  ] },

  // ---- Bosses ----
  // A boss comes in: a deep boom and a dark brass stab.
  bossIn: { masterVolumeDb: -6, reverbMix: 0.25, reverbDecaySec: 1.2, layers: [
    { frequency: 90, frequencyEnd: 38, durationMs: 400, envelope: { attack: 0.003, decay: 0.35, sustain: 0, release: 0.15 }, gain: 0.8 },
    { type: 'noise', noiseType: 'brown', durationMs: 300, envelope: { attack: 0.003, decay: 0.25, sustain: 0, release: 0.12 }, filter: { type: 'lowpass', frequency: 700, frequencyEnd: 120 }, gain: 0.7 },
    ...[0, 6, 12].map(n => ({ oscillatorType: 'sawtooth', frequency: 110 * 2 ** (n / 12), frequencyEnd: 104 * 2 ** (n / 12), durationMs: 420, unisonVoices: 2, detuneCents: 14, envelope: { attack: 0.01, decay: 0.3, sustain: 0.3, release: 0.25 }, filter: { type: 'lowpass', frequency: 1600, frequencyEnd: 400, Q: 1.5 }, gain: 0.25 })),
  ] },
  // «¡Grr!»: the boss gets angrier.
  grr: { masterVolumeDb: -8, layers: [
    { type: 'fm', oscillatorType: 'sawtooth', frequency: 120, frequencyEnd: 85, durationMs: 380, harmonicity: 0.25, modulationIndex: 0.6, fmDecayMs: 600, envelope: { attack: 0.02, decay: 0.2, sustain: 0.5, release: 0.12 }, filter: { type: 'lowpass', frequency: 900, frequencyEnd: 500, Q: 3 }, gain: 0.6 },
    { type: 'noise', noiseType: 'brown', durationMs: 360, envelope: { attack: 0.03, decay: 0.2, sustain: 0.4, release: 0.1 }, filter: { type: 'bandpass', frequency: 400, Q: 2 }, gain: 0.35 },
  ] },
  // The boss loses grip: a comic bonk and a little whine.
  bonk: { masterVolumeDb: -7, layers: [
    { frequency: 520, frequencyEnd: 140, durationMs: 120, envelope: { attack: 0.001, decay: 0.11, sustain: 0, release: 0.05 }, gain: 0.7 },
    { oscillatorType: 'triangle', frequency: 1400, durationMs: 20, envelope: { attack: 0.001, decay: 0.02, sustain: 0, release: 0.01 }, gain: 0.3 },
    { type: 'noise', noiseType: 'pink', durationMs: 40, envelope: { attack: 0.001, decay: 0.04, sustain: 0, release: 0.02 }, filter: { type: 'bandpass', frequency: 1800, Q: 1 }, gain: 0.4 },
    { frequency: 1300, frequencyEnd: 700, delayMs: 110, durationMs: 140, envelope: { attack: 0.005, decay: 0.12, sustain: 0.2, release: 0.05 }, gain: 0.2 },
  ] },
  // The boss acts next turn: two alarm beeps.
  warn: { masterVolumeDb: -14, layers: [0, 160].map(d => (
    { oscillatorType: 'square', frequency: 880, frequencyEnd: 740, delayMs: d, durationMs: 90, envelope: { attack: 0.002, decay: 0.06, sustain: 0.4, release: 0.04 }, filter: { type: 'lowpass', frequency: 2400 }, gain: 0.35 })) },
  // The boss attacks: a swoosh down and a hit.
  attack: { masterVolumeDb: -9, layers: [
    { type: 'noise', noiseType: 'pink', durationMs: 220, envelope: { attack: 0.12, decay: 0.08, sustain: 0, release: 0.04 }, filter: { type: 'bandpass', frequency: 3500, frequencyEnd: 600, Q: 1.3 }, gain: 0.7 },
    { frequency: 150, frequencyEnd: 55, delayMs: 200, durationMs: 160, envelope: { attack: 0.002, decay: 0.15, sustain: 0, release: 0.05 }, gain: 0.7 },
    { oscillatorType: 'sawtooth', frequency: 220, frequencyEnd: 207, delayMs: 200, durationMs: 140, envelope: { attack: 0.003, decay: 0.12, sustain: 0, release: 0.06 }, filter: { type: 'lowpass', frequency: 900 }, gain: 0.25 },
  ] },
  // The boss is beaten: it deflates like a slide whistle and drops.
  deflate: { masterVolumeDb: -9, layers: [
    { oscillatorType: 'triangle', frequency: 1200, frequencyEnd: 180, durationMs: 700, envelope: { attack: 0.01, decay: 0.3, sustain: 0.6, release: 0.1 }, gain: 0.45 },
    { type: 'noise', noiseType: 'pink', durationMs: 650, envelope: { attack: 0.05, decay: 0.3, sustain: 0.4, release: 0.1 }, filter: { type: 'bandpass', frequency: 1500, frequencyEnd: 300, Q: 2 }, gain: 0.3 },
    { frequency: 100, frequencyEnd: 40, delayMs: 700, durationMs: 200, envelope: { attack: 0.002, decay: 0.18, sustain: 0, release: 0.06 }, gain: 0.7 },
  ] },

  // ---- Mechanics: each sounds like what it is made of ----
  // Paint, ink or glue splashes.
  splash: { masterVolumeDb: -10, layers: [
    { type: 'noise', noiseType: 'pink', durationMs: 160, envelope: { attack: 0.003, decay: 0.14, sustain: 0, release: 0.08 }, filter: { type: 'lowpass', frequency: 3000, frequencyEnd: 700, Q: 1 }, gain: 0.7 },
    { frequency: 260, frequencyEnd: 900, durationMs: 60, envelope: { attack: 0.002, decay: 0.06, sustain: 0, release: 0.03 }, gain: 0.4 },
    { frequency: 500, frequencyEnd: 1400, delayMs: 70, durationMs: 50, envelope: { attack: 0.002, decay: 0.05, sustain: 0, release: 0.03 }, gain: 0.25 },
  ] },
  // A pipo hops (wakes up, takes a color, copies).
  boing: { masterVolumeDb: -12, layers: [
    { type: 'fm', frequency: 220, frequencyEnd: 520, durationMs: 120, pitchCurve: 'linear', harmonicity: 1.5, modulationIndex: 0.5, fmDecayMs: 120, envelope: { attack: 0.003, decay: 0.1, sustain: 0.3, release: 0.08 }, gain: 0.5 },
  ] },
  // A baby is born: a tiny double squeak.
  squeak: { masterVolumeDb: -15, layers: [
    { frequency: 1300, frequencyEnd: 2000, durationMs: 60, envelope: { attack: 0.003, decay: 0.05, sustain: 0.3, release: 0.03 }, gain: 0.5 },
    { frequency: 1700, frequencyEnd: 2300, delayMs: 80, durationMs: 70, envelope: { attack: 0.003, decay: 0.06, sustain: 0.2, release: 0.03 }, gain: 0.4 },
  ] },
  // Claws or a stapler: two sharp clacks.
  clack: { masterVolumeDb: -10, layers: [
    ...[0, 70].map((d, i) => ({ oscillatorType: 'triangle', frequency: i ? 1500 : 1900, delayMs: d, durationMs: 18, envelope: { attack: 0.001, decay: 0.02, sustain: 0, release: 0.01 }, gain: 0.6 })),
    ...[0, 70].map(d => ({ type: 'noise', noiseType: 'white', delayMs: d, durationMs: 15, envelope: { attack: 0.001, decay: 0.015, sustain: 0, release: 0.01 }, filter: { type: 'bandpass', frequency: 4000, Q: 2 }, gain: 0.4 })),
  ] },
  // A rubber stamp comes down.
  stamp: { masterVolumeDb: -6, layers: [
    { frequency: 160, frequencyEnd: 60, durationMs: 120, envelope: { attack: 0.001, decay: 0.1, sustain: 0, release: 0.05 }, gain: 0.7 },
    { type: 'noise', noiseType: 'brown', durationMs: 80, envelope: { attack: 0.001, decay: 0.07, sustain: 0, release: 0.03 }, filter: { type: 'lowpass', frequency: 1500, frequencyEnd: 300 }, gain: 0.7 },
    { type: 'noise', noiseType: 'pink', delayMs: 60, durationMs: 90, envelope: { attack: 0.01, decay: 0.08, sustain: 0, release: 0.04 }, filter: { type: 'bandpass', frequency: 900, frequencyEnd: 2200, Q: 3 }, gain: 0.3 },
  ] },
  // An arrow shoots its streak.
  zap: { masterVolumeDb: -13, reverbMix: 0.1, layers: [
    { oscillatorType: 'triangle', frequency: 500, frequencyEnd: 2400, durationMs: 160, envelope: { attack: 0.003, decay: 0.14, sustain: 0.2, release: 0.06 }, gain: 0.4 },
    { type: 'noise', noiseType: 'white', durationMs: 220, envelope: { attack: 0.02, decay: 0.18, sustain: 0, release: 0.06 }, filter: { type: 'bandpass', frequency: 1500, frequencyEnd: 8000, Q: 1.5 }, gain: 0.45 },
  ] },
  // Gum stretches and snaps.
  stretch: { masterVolumeDb: -12, layers: [
    { type: 'fm', frequency: 140, frequencyEnd: 420, durationMs: 220, pitchCurve: 'linear', harmonicity: 0.5, modulationIndex: 0.4, fmDecayMs: 220, envelope: { attack: 0.01, decay: 0.2, sustain: 0.4, release: 0.05 }, filter: { type: 'lowpass', frequency: 1800 }, gain: 0.55 },
    { frequency: 900, frequencyEnd: 300, delayMs: 220, durationMs: 50, envelope: { attack: 0.001, decay: 0.05, sustain: 0, release: 0.02 }, gain: 0.4 },
  ] },
  // Glass: a clear pipo goes solid, Don Cristal.
  glass: { masterVolumeDb: -12, reverbMix: 0.25, reverbDecaySec: 1, layers: [
    { type: 'fm', frequency: 1760, durationMs: 90, harmonicity: 5.4, modulationIndex: 1.6, fmDecayMs: 40, envelope: { attack: 0.001, decay: 0.09, sustain: 0.1, release: 0.3 }, gain: 0.4 },
    { type: 'fm', frequency: 2350, delayMs: 30, durationMs: 80, harmonicity: 3.7, modulationIndex: 1, fmDecayMs: 40, envelope: { attack: 0.001, decay: 0.08, sustain: 0, release: 0.25 }, gain: 0.25, pan: 0.3 },
  ] },
  // A lamp lights up.
  ding: { masterVolumeDb: -12, reverbMix: 0.2, layers: [
    { type: 'fm', frequency: 1568, durationMs: 200, harmonicity: 2, modulationIndex: 0.6, fmDecayMs: 120, envelope: { attack: 0.001, decay: 0.2, sustain: 0.1, release: 0.3 }, gain: 0.45 },
  ] },
  // Paper crumpled.
  crumple: { masterVolumeDb: -10, layers: [0, 45, 80, 130, 170].map((d, i) => (
    { type: 'noise', noiseType: 'white', delayMs: d, durationMs: 30 + (i % 2) * 20, envelope: { attack: 0.002, decay: 0.03, sustain: 0, release: 0.02 }, filter: { type: 'bandpass', frequency: 1800 + i * 500, Q: 1.8 }, gain: 0.5 })) },
  // A cloud or a shadow puffs in.
  poof: { masterVolumeDb: -11, layers: [
    { type: 'noise', noiseType: 'pink', durationMs: 320, envelope: { attack: 0.08, decay: 0.2, sustain: 0, release: 0.12 }, filter: { type: 'lowpass', frequency: 600, frequencyEnd: 1800, Q: 0.8 }, gain: 0.8 },
    { frequency: 180, frequencyEnd: 260, durationMs: 250, envelope: { attack: 0.06, decay: 0.2, sustain: 0, release: 0.1 }, gain: 0.25 },
  ] },
  // A magnet pulls: a rising hum and a knock.
  magnet: { masterVolumeDb: -12, layers: [
    { oscillatorType: 'sawtooth', frequency: 110, frequencyEnd: 220, durationMs: 160, envelope: { attack: 0.02, decay: 0.12, sustain: 0.3, release: 0.05 }, filter: { type: 'lowpass', frequency: 800, frequencyEnd: 1600, Q: 4 }, gain: 0.35 },
    { oscillatorType: 'triangle', frequency: 1200, delayMs: 160, durationMs: 20, envelope: { attack: 0.001, decay: 0.02, sustain: 0, release: 0.01 }, gain: 0.5 },
  ] },
  // Steam from an ironed pipo.
  hiss: { masterVolumeDb: -14, layers: [
    { type: 'noise', noiseType: 'white', durationMs: 300, envelope: { attack: 0.03, decay: 0.25, sustain: 0, release: 0.1 }, filter: { type: 'highpass', frequency: 4000, frequencyEnd: 7000 }, gain: 0.6 },
  ] },
  // Rubbing back and forth: an eraser, a sponge.
  scrub: { masterVolumeDb: -12, layers: [0, 110, 220].map((d, i) => (
    { type: 'noise', noiseType: 'pink', delayMs: d, durationMs: 90, envelope: { attack: 0.02, decay: 0.06, sustain: 0.2, release: 0.03 }, filter: { type: 'bandpass', frequency: i % 2 ? 1400 : 2200, frequencyEnd: i % 2 ? 2200 : 1400, Q: 2 }, gain: 0.6 })) },
  // Tape slapped on.
  tape: { masterVolumeDb: -10, layers: [
    { type: 'noise', noiseType: 'white', durationMs: 90, envelope: { attack: 0.005, decay: 0.08, sustain: 0.1, release: 0.02 }, filter: { type: 'bandpass', frequency: 6000, frequencyEnd: 2000, Q: 1.5 }, gain: 0.6 },
    { frequency: 300, frequencyEnd: 120, delayMs: 80, durationMs: 60, envelope: { attack: 0.001, decay: 0.05, sustain: 0, release: 0.03 }, gain: 0.5 },
  ] },
};
