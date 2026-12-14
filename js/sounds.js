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
  // Out of moves: four notes going down, gently.
  over: { masterVolumeDb: -8, reverbMix: 0.12, layers: [7, 4, 2, 0].map((n, i) => (
    { oscillatorType: 'triangle', frequency: C5 / 2 * 2 ** (n / 12), delayMs: i * 160, durationMs: i === 3 ? 380 : 240, envelope: { attack: 0.01, decay: 0.15, sustain: 0.35, release: 0.15 }, filter: { type: 'lowpass', frequency: 1800, frequencyEnd: 700, Q: 0.7 }, gain: 0.5 })) },
  // A fresh tray of pieces: three little plinks up.
  tray: { masterVolumeDb: -16, layers: [4, 7, 11].map((n, i) => (
    { frequency: C5 * 2 ** (n / 12), delayMs: i * 70, durationMs: 50, envelope: { attack: 0.002, decay: 0.05, sustain: 0, release: 0.04 }, gain: 0.5 })) },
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
};
