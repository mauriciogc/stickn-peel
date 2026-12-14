// Sound: recipes in the Sound Machine format (js/sounds.js) played with Web Audio, no audio files; and loose visual
// effects: sticker messages and floating points.
import { SOUNDS } from './sounds.js';

let ac = null, bus = null;
// Off unless the player turns it on in Ajustes (pipo-sound).
let soundOn = localStorage.getItem('pipo-sound') === '1';
export const soundIsOn = () => soundOn;
// save false: only for this page (the dev bench turns it on without touching the player's choice).
export function setSound(v, save = true) { soundOn = !!v; if (save) localStorage.setItem('pipo-sound', soundOn ? '1' : '0'); if (v) audio(); }
// iPhone: follow the silent switch and let the player's own music keep playing.
try { if (navigator.audioSession) navigator.audioSession.type = 'ambient'; } catch { }
export function audio() {
  if (!ac) {
    try {
      ac = new AudioContext();
      // The same glue as the Sound Machine's export: a gentle compressor before the speakers.
      bus = ac.createDynamicsCompressor(); bus.threshold.value = -14; bus.ratio.value = 3.5; bus.attack.value = 0.004; bus.release.value = 0.12;
      bus.connect(ac.destination);
    } catch { }
  }
  if (ac?.state === 'suspended') ac.resume();
  return ac;
}
addEventListener('pointerdown', audio, { capture: true });

// A layer's defaults: what a short-form recipe leaves out.
const LAYER = { enabled: true, type: 'tone', oscillatorType: 'sine', noiseType: 'white', delayMs: 0, durationMs: 120, frequency: 440,
  pitchCurve: 'exponential', harmonicity: 2, modulationIndex: 2, fmDecayMs: 120, unisonVoices: 1, detuneCents: 0, gain: 0.5, pan: 0 };
const ENV = { attack: 0.005, decay: 0.1, sustain: 0, release: 0.05 };
// Noise of each color, made once (2 s; each sound starts at a random spot of it).
const noiseBufs = {};
function noiseBuf(color) {
  if (noiseBufs[color]) return noiseBufs[color];
  const len = ac.sampleRate * 2, buf = ac.createBuffer(1, len, ac.sampleRate), d = buf.getChannelData(0);
  let b0 = 0, b1 = 0, b2 = 0, last = 0;
  for (let i = 0; i < len; i++) {
    const w = Math.random() * 2 - 1;
    if (color === 'pink') { b0 = 0.99765 * b0 + w * 0.099046; b1 = 0.963 * b1 + w * 0.296516; b2 = 0.57 * b2 + w * 1.052691; d[i] = (b0 + b1 + b2 + w * 0.1848) * 0.2; }
    else if (color === 'brown') { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; }
    else d[i] = w;
  }
  return noiseBufs[color] = buf;
}
// The reverb tail of each length, made once.
const tails = {};
function tail(sec) {
  const k = sec.toFixed(2);
  if (tails[k]) return tails[k];
  const len = Math.max(1, Math.floor(ac.sampleRate * sec)), buf = ac.createBuffer(2, len, ac.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch); let smooth = 0;
    for (let i = 0; i < len; i++) { const p = i / len; smooth = smooth * 0.48 + (Math.random() * 2 - 1) * 0.52; d[i] = smooth * Math.pow(1 - p, 2.4) * Math.exp(-2.2 * p) * 0.65; }
  }
  return tails[k] = buf;
}
// Plays a recipe (an exported Sound Machine JSON, or a bundle of them: the first one).
// semis: moves it all up or down in semitones; vol: times its volume; when: seconds from now.
export function play(recipe, { semis = 0, vol = 1, when = 0 } = {}) {
  if (!ac || !soundOn || !recipe) return;
  if (recipe.recipes) recipe = recipe.recipes[0];
  const now = ac.currentTime + 0.01 + when, k = 2 ** (semis / 12);
  const master = ac.createGain(); master.gain.value = 10 ** ((recipe.masterVolumeDb ?? -6) / 20) * vol; master.connect(bus);
  let end = 0;
  if (recipe.reverbMix > 0) {
    const wet = ac.createGain(), conv = ac.createConvolver(), dec = recipe.reverbDecaySec ?? 0.65;
    wet.gain.value = recipe.reverbMix; conv.buffer = tail(dec);
    master.connect(wet).connect(conv).connect(bus); end = dec;
  }
  const all = (recipe.layers || []).map(l => ({ ...LAYER, ...l, envelope: { ...ENV, ...l.envelope } })).filter(l => l.enabled);
  const solo = all.some(l => l.solo);
  for (const l of all) {
    if (solo && !l.solo) continue;
    const t = now + l.delayMs / 1000, dur = Math.max(0.005, l.durationMs / 1000), { attack, decay, sustain, release } = l.envelope;
    const stop = t + dur + release + 0.05; end = Math.max(end, stop - now);
    const f0 = Math.max(20, l.frequency * k), f1 = Math.max(20, (l.frequencyEnd ?? l.frequency) * k);
    const ramp = l.pitchCurve === 'linear' ? 'linearRampToValueAtTime' : 'exponentialRampToValueAtTime';
    const voices = l.type === 'noise' ? 1 : Math.min(3, Math.max(1, Math.round(l.unisonVoices)));
    for (let v = 0; v < voices; v++) {
      const off = voices === 1 ? 0 : (v / (voices - 1)) * 2 - 1, g = l.type === 'noise' ? l.gain : l.gain / Math.sqrt(voices);
      // Envelope: up in the attack, down to the sustain, out by the end of the release.
      const env = ac.createGain(), peak = Math.max(0.001, g), te = t + dur + release, td = Math.min(t + attack + decay, te - 0.002);
      env.gain.setValueAtTime(0.0001, t); env.gain.linearRampToValueAtTime(peak, t + Math.min(attack, td - t - 0.001));
      env.gain.exponentialRampToValueAtTime(Math.max(0.0001, peak * sustain), td); env.gain.exponentialRampToValueAtTime(0.0001, te);
      let last = env;
      if (l.pan || off) { const p = ac.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, l.pan + off * 0.22)); env.connect(p); last = p; }
      last.connect(master);
      let into = env;
      if (l.filter) {
        const f = ac.createBiquadFilter(); f.type = l.filter.type; f.Q.value = Math.max(0.1, l.filter.Q ?? 1);
        f.frequency.setValueAtTime(Math.max(20, l.filter.frequency), t);
        if (l.filter.frequencyEnd && Math.abs(l.filter.frequencyEnd - l.filter.frequency) > 1) f.frequency.exponentialRampToValueAtTime(Math.max(20, l.filter.frequencyEnd), t + dur);
        f.connect(env); into = f;
      }
      if (l.type === 'noise') {
        const s = ac.createBufferSource(), b = noiseBuf(l.noiseType); s.buffer = b; s.loop = true;
        s.connect(into); s.start(t, Math.random() * b.duration); s.stop(stop);
        continue;
      }
      const o = ac.createOscillator(); o.type = l.oscillatorType; o.frequency.setValueAtTime(f0, t);
      if (off && l.detuneCents) o.detune.value = off * l.detuneCents;
      if (Math.abs(f1 - f0) > 0.5) o.frequency[ramp](f1, t + dur);
      if (l.type === 'fm') {
        // FM: a sine wobbles the pitch, hard at first and settling (fmDecayMs), for bells and plucks.
        const h = Math.max(0.1, l.harmonicity), m = ac.createOscillator(), mg = ac.createGain(), dev = Math.max(1, f0 * Math.max(0.1, l.modulationIndex));
        m.frequency.setValueAtTime(f0 * h, t); if (Math.abs(f1 - f0) > 0.5) m.frequency[ramp](f1 * h, t + dur);
        mg.gain.setValueAtTime(dev, t); mg.gain.exponentialRampToValueAtTime(Math.max(0.5, dev * 0.04), t + Math.max(0.005, l.fmDecayMs / 1000));
        m.connect(mg).connect(o.frequency); m.start(t); m.stop(stop);
      }
      o.connect(into); o.start(t); o.stop(stop);
    }
  }
  setTimeout(() => master.disconnect(), (end + when + 0.3) * 1000);
}
// The pentatonic steps the line chimes climb with the combo.
const SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 26, 28];
const step = i => SCALE[Math.max(0, Math.min(i, SCALE.length - 1))];
const S = SOUNDS;

const jit = a => (Math.random() * 2 - 1) * a;
// One sound fired again within ms is dropped (a batch of cells, a row of stickers: one sound).
const lastAt = {};
const gap = (k, ms) => { const t = performance.now(); if (t - (lastAt[k] || 0) < ms) return false; lastAt[k] = t; return true; };

export const sfx = {
  pick: () => play(S.pick, { semis: jit(0.6) }),
  snap: () => play(S.snap),
  // n: the piece's squares; a small one lands a little higher, a big one lower.
  place: (n = 3) => play(S.place, { semis: Math.max(-3, Math.min(3, 3 - n)) + jit(0.7) }),
  no: () => play(S.no),
  // Lines: air across the board, a hit with two or more, and the bells up the scale with the combo.
  clear: (lines, combo) => {
    play(S.whoosh, { vol: Math.min(1.4, 0.7 + lines * 0.2) });
    if (lines >= 2) play(S.thump, { vol: Math.min(1, 0.35 + lines * 0.15) });
    const b = Math.min(combo - 1, 9);
    for (let i = 0; i < 2 + lines; i++) play(S.chime, { semis: step(b + i * 2), when: i * 0.06 });
  },
  // Each pipo of the lines pops as it goes (delays: ms from now), climbing the scale; close ones merge, 14 at most.
  pops: delays => {
    let prev = -1e9, k = 0;
    for (const d of [...delays].sort((a, b) => a - b)) {
      if (d - prev < 40 || k >= 14) continue;
      prev = d; play(S.pop, { semis: step(Math.min(k++, 6)) + jit(0.3), when: (d + 110) / 1000 });
    }
  },
  // A combo's step, 1 (x2) to 5 (x10): the same run, a tone higher each step.
  combo: s => play(S.combo, { semis: (s - 1) * 2 }),
  word: () => gap('word', 120) && play(S.word, { semis: jit(2) }),
  count: i => play(S.count, { semis: step(Math.min(i, 9)) }),
};
// Every other recipe plays by its own name (sfx.splash(), sfx.bossIn() ...), once per 50 ms at most.
// when: ms from now, for a cell that goes later.
for (const k in S) sfx[k] ??= (when = 0) => gap(k, 50) && play(S[k], { when: when / 1000 });

// ---------- Effects layer ----------
const layer = document.createElement('div'); layer.className = 'fx'; document.body.append(layer);
const rnd = (a, b) => a + Math.random() * (b - a);

// Words for good moves that pop and go. tone: 'gold' | 'hot' | 'cool' | 'mint' | 'plain'
// size: its own font size in px, over big (the combo grows with it).
export function sticker(x, y, text, { big = false, tone = 'plain', tilt = rnd(-8, 8), hold = 650, size = 0 } = {}) {
  const t = document.createElement('div'); t.className = `stk ${tone}` + (big ? ' big' : '');
  if (size) t.style.fontSize = size + 'px';
  sfx.word();
  t.textContent = text; t.style.left = x + 'px'; t.style.top = y + 'px'; t.style.setProperty('--tilt', tilt + 'deg');
  layer.append(t);
  t.animate([
    { transform: `translate(-50%,-50%) scale(1.8) rotate(${tilt * 2}deg)`, opacity: 0 },
    { transform: `translate(-50%,-50%) scale(0.92) rotate(${tilt}deg)`, opacity: 1, offset: 0.18 },
    { transform: `translate(-50%,-50%) scale(1) rotate(${tilt}deg)`, opacity: 1, offset: 0.26 },
    { transform: `translate(-50%,-50%) scale(1) rotate(${tilt}deg)`, opacity: 1, offset: 0.8 },
    { transform: `translate(-50%,-90%) scale(0.9) rotate(${tilt}deg)`, opacity: 0 },
  ], { duration: hold + 500, easing: 'cubic-bezier(0.2, 0.9, 0.3, 1)' }).onfinish = () => t.remove();
}
export function floatPts(x, y, text) {
  const t = document.createElement('div'); t.className = 'pts'; t.textContent = text;
  t.style.left = x + 'px'; t.style.top = y + 'px'; layer.append(t);
  t.animate([
    { transform: 'translate(-50%,-30%) scale(0.5)', opacity: 0 },
    { transform: 'translate(-50%,-60%) scale(1.1)', opacity: 1, offset: 0.25 },
    { transform: 'translate(-50%,-150%) scale(1)', opacity: 0 },
  ], { duration: 800, easing: 'cubic-bezier(0.2, 0.9, 0.3, 1)' }).onfinish = () => t.remove();
}
export function restart(el, cls) { el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); }
// A mini sticker flies from a board cell to a goal and the goal gulps it.
export function flyMini(from, toEl, color, delay = 0) {
  const t = toEl.getBoundingClientRect();
  const d = document.createElement('i'); d.className = 'mini'; d.style.setProperty('--c', color);
  const x = from.left + from.width / 2 - 9, y = from.top + from.height / 2 - 9;
  d.style.left = x + 'px'; d.style.top = y + 'px'; layer.append(d);
  const dx = t.left + t.width / 2 - 9 - x, dy = t.top + t.height / 2 - 9 - y;
  d.animate([
    { transform: 'scale(0)' },
    { transform: 'scale(1.3) rotate(-20deg)', offset: 0.2 },
    { transform: `translate(${dx * 0.5}px, ${dy * 0.5 - 40}px) rotate(10deg)`, offset: 0.6 },
    { transform: `translate(${dx}px, ${dy}px) scale(0.6)` },
  ], { duration: 650, delay, easing: 'ease-in-out', fill: 'both' }).onfinish = () => d.remove();
}
// Little squares in the given colors scattered in a wide ring (radius r0 to r1, squashed by sx, sy; sy2 below the middle).
// They pop out from the middle outwards, then float. Used behind the won medal and the won words.
export function squareField(pal, n, r0, r1, sx, sy, sy2, [s0, s1]) {
  let h = '';
  for (let k = 0; k < n; k++) {
    const a = (k / n) * Math.PI * 2 + Math.random() * 0.25, d = r0 + Math.random() * (r1 - r0), up = Math.sin(a) <= 0;
    h += `<b style="--x:${(Math.cos(a) * d * sx).toFixed(0)}px;--y:${(Math.sin(a) * d * (up ? sy : sy2)).toFixed(0)}px;--s:${s0 + Math.round(Math.random() * (s1 - s0))}px;`
      + `--c:${pal[k % pal.length]};--r:${Math.round(Math.random() * 90)}deg;--d:${380 + Math.round((d - r0) / (r1 - r0) * 360)}ms;--f:-${(Math.random() * 2.6).toFixed(2)}s"></b>`;
  }
  return `<i class="field">${h}</i>`;
}
// Level won: colored squares open behind the board, the words fall in letter by letter (one color),
// bounce, and confetti bursts from both sides. Then it all shrinks away.
export function victory(el, text) {
  const r = el.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height * 0.45;
  const v = document.createElement('div'); v.className = 'victory'; v.style.left = x + 'px'; v.style.top = y + 'px';
  v.innerHTML = `${squareField(BURST_COLORS, 20, 70, r.width * 0.55, 1.15, 0.8, 0.8, [10, 22])}<div class="vword">${[...text].map((ch, k) => `<span>${ch === ' ' ? '&nbsp;' : ch}</span>`).join('')}</div>`;
  layer.append(v);
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  v.querySelector('.field').animate([{ opacity: 1, transform: 'none' }, { opacity: 1, transform: 'scale(1.06)', offset: 0.85 }, { opacity: 0, transform: 'scale(1.2)' }], { duration: 2300, easing: 'ease-out', fill: 'both' });
  [...v.querySelectorAll('.vword span')].forEach((s, k) => s.animate(calm ? [{ opacity: 0 }, { opacity: 1 }] : [
    { transform: 'translateY(-90px) scale(1.8) rotate(-20deg)', opacity: 0 },
    { transform: 'translateY(8px) scale(0.9, 1.12)', opacity: 1, offset: 0.55 },
    { transform: 'translateY(-4px) scale(1.04, 0.96)', offset: 0.78 },
    { transform: 'none', opacity: 1 },
  ], { duration: 520, delay: 120 + k * 55, easing: 'cubic-bezier(0.2, 0.8, 0.3, 1)', fill: 'backwards' }));
  const word = v.querySelector('.vword'), n = text.length;
  word.animate([{ transform: 'none' }, { transform: 'scale(1.08) rotate(-3deg)', offset: 0.5 }, { transform: 'none' }], { duration: 420, delay: 160 + n * 55 + 420, easing: 'ease-in-out' });
  setTimeout(() => { stickerBurst(r.left + 10, y + 30, 18, 1.2); stickerBurst(r.right - 10, y + 30, 18, 1.2); }, 200 + n * 55);
  setTimeout(() => stickerBurst(x, y, 22, 1.4), 520 + n * 55);
  word.animate([{ transform: 'none', opacity: 1 }, { transform: 'scale(0.4)', opacity: 0 }], { duration: 280, delay: 2050, easing: 'ease-in', fill: 'forwards' }).onfinish = () => v.remove();
}
// Sticker confetti bursting out of a point: the game draws it on its canvas (stage.js), since dozens of flying page
// elements are too many layers for the phone.
const BURST_COLORS = ['#ee6b7d', '#f5a04e', '#f2cf4a', '#6cc46a', '#5aaee8', '#ef8fb0'];
let stickerBurst = () => {};
export const burstWith = f => { stickerBurst = f; };
// A cleared block turns into confetti of its own color: a few flat bits burst out of its square, spin and fall away.
// size: the bits' own size, as paper strips and dots (by default square bits that go with the square); ms: how long they fly.
export function bits(r, color, n = 7, { size, ms = [650, 900] } = {}) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const x = r.left + r.width / 2, y = r.top + r.height / 2, u = r.width;
  for (let k = 0; k < n; k++) {
    const d = document.createElement('i'); d.className = 'bit' + (k % 3 === 0 ? ' dot' : '');
    d.style.setProperty('--c', k % 4 === 3 ? '#fff' : color); d.style.left = x + 'px'; d.style.top = y + 'px';
    const s = rnd(0.5, 0.9) * (size || 11 * u / 24); d.style.width = s + 'px'; d.style.height = (size && k % 3 ? s * 0.6 : s) + 'px';
    layer.append(d);
    const a = (k / n) * Math.PI * 2 + rnd(-0.4, 0.4), v = rnd(0.7, 1.3) * u, bx = Math.cos(a) * v, by = Math.sin(a) * v - u * 0.4, spin = rnd(-360, 360);
    d.animate([
      { transform: 'translate(-50%,-50%) scale(0.4) rotate(0deg)', opacity: 1 },
      { transform: `translate(calc(-50% + ${bx}px), calc(-50% + ${by}px)) scale(1) rotate(${spin * 0.5}deg)`, opacity: 1, offset: 0.4 },
      { transform: `translate(calc(-50% + ${bx * 1.2}px), calc(-50% + ${by + u * 1.1}px)) scale(0.8) rotate(${spin}deg)`, opacity: 0 },
    ], { duration: rnd(...ms), easing: 'cubic-bezier(0.2, 0.8, 0.4, 1)', fill: 'both' }).onfinish = () => d.remove();
  }
}
// Costume change: a cloud of dust puffs out of him and a little «¡Puf!» pops up (label false: only the dust).
// color: the dust's color (white by default; on a light screen it needs a grey to show); big: how much larger it goes.
export function puff(el, label = true, { color, big = 1 } = {}) {
  sfx.puff();
  const r = el.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height * 0.62;
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) for (let k = 0; k < 11; k++) {
    const d = document.createElement('i'); d.className = 'dust'; const s = rnd(16, 30) * big;
    d.style.cssText = `left:${x}px;top:${y}px;width:${s}px;height:${s}px${color ? ';background:' + color : ''}`; layer.append(d);
    const a = (k / 11) * Math.PI * 2, v = rnd(30, 48) * big;
    d.animate([{ transform: 'translate(-50%,-50%) scale(0.3)', opacity: 1 }, { transform: `translate(calc(-50% + ${Math.cos(a) * v}px), calc(-50% + ${Math.sin(a) * v * 0.7}px)) scale(1.2)`, opacity: 0.95, offset: 0.5 },
      { transform: `translate(calc(-50% + ${Math.cos(a) * v * 1.3}px), calc(-50% + ${Math.sin(a) * v * 0.9 - 10}px)) scale(0.6)`, opacity: 0 }], { duration: rnd(560, 760), easing: 'cubic-bezier(0.2, 0.8, 0.3, 1)' }).onfinish = () => d.remove();
  }
  if (label) sticker(x + r.width * 0.42, y - r.height * 0.3, '¡Puf!', { tone: 'plain', hold: 420 });
}
