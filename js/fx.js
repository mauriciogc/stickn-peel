// Synthesized sound (no files) and loose visual effects: sticker messages and floating points.

let ac = null, master = null;
// Off for now: sound gets polished at the end.
const soundOn = false;
export function audio() {
  if (!ac) { try { ac = new AudioContext(); master = ac.createGain(); master.gain.value = 0.9; master.connect(ac.destination); } catch { } }
  if (ac?.state === 'suspended') ac.resume();
  return ac;
}
addEventListener('pointerdown', audio, { once: true, capture: true });

function tone(freq, dur = 0.12, type = 'sine', vol = 0.18, when = 0, slide = 0) {
  if (!ac || !soundOn) return;
  const t = ac.currentTime + when;
  const o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(freq * slide, t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(master); o.start(t); o.stop(t + dur + 0.02);
}
function noise(dur = 0.1, vol = 0.2, when = 0, freq = 1200, type = 'lowpass') {
  if (!ac || !soundOn) return;
  const t = ac.currentTime + when;
  const buf = ac.createBuffer(1, Math.max(1, Math.floor(ac.sampleRate * dur)), ac.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 3);
  const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
  s.buffer = buf; f.type = type; f.frequency.value = freq; g.gain.value = vol;
  s.connect(f).connect(g).connect(master); s.start(t);
}
// Little bell: fundamental plus a bright harmonic, like the 'well done!' of learning apps.
function bell(freq, when = 0, vol = 0.12, dur = 0.35) { tone(freq, dur, 'sine', vol, when); tone(freq * 2, dur * 0.6, 'triangle', vol * 0.35, when); tone(freq * 3.01, dur * 0.3, 'sine', vol * 0.12, when); }
const SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 26, 28];
const note = i => 523.25 * Math.pow(2, SCALE[Math.max(0, Math.min(i, SCALE.length - 1))] / 12);

export const sfx = {
  pick: () => { tone(880, 0.05, 'sine', 0.07, 0, 1.4); noise(0.03, 0.06, 0, 4000, 'highpass'); },
  snap: () => tone(1400, 0.02, 'sine', 0.025),
  place: () => { noise(0.06, 0.35, 0, 900); tone(150, 0.1, 'sine', 0.3, 0, 0.55); tone(700, 0.04, 'triangle', 0.05, 0.01); },
  no: () => { tone(300, 0.09, 'triangle', 0.09, 0, 0.8); tone(240, 0.12, 'triangle', 0.09, 0.09, 0.8); },
  clear: (lines, combo) => {
    const b = Math.min(combo - 1, 6);
    for (let i = 0; i < 2 + lines; i++) bell(note(b + i * 2), i * 0.06, 0.1);
  },
  pure: () => [0, 4, 7, 12].forEach((n, i) => bell(note(n) * 2, 0.25 + i * 0.05, 0.06, 0.25)),
  record: () => [0, 2, 4, 7, 9, 12].forEach((n, i) => bell(note(n + 2), i * 0.07, 0.11)),
  over: () => [7, 4, 2, 0].forEach((n, i) => tone(note(n) / 2, 0.32, 'triangle', 0.12, i * 0.16)),
  tray: () => [0, 1, 2].forEach(i => tone(note(i * 2 + 4), 0.06, 'sine', 0.05, i * 0.07)),
  button: () => tone(660, 0.05, 'sine', 0.06, 0, 1.2),
  count: i => tone(note(Math.min(i, 9)) * 2, 0.04, 'sine', 0.035),
};

// ---------- Effects layer ----------
const layer = document.createElement('div'); layer.className = 'fx'; document.body.append(layer);
const rnd = (a, b) => a + Math.random() * (b - a);

// Words for good moves that pop and go. tone: 'gold' | 'hot' | 'cool' | 'mint' | 'plain'
export function sticker(x, y, text, { big = false, tone = 'plain', tilt = rnd(-8, 8), hold = 650 } = {}) {
  const t = document.createElement('div'); t.className = `stk ${tone}` + (big ? ' big' : '');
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
// Rubber stamp that thumps onto an element (new record).
export function stamp(el, text) {
  const r = el.getBoundingClientRect(), d = document.createElement('div'); d.className = 'stamp'; d.textContent = text;
  d.style.left = r.left + r.width / 2 + 'px'; d.style.top = r.top + r.height * 0.4 + 'px'; layer.append(d);
  d.animate([
    { transform: 'translate(-50%,-50%) scale(2.4) rotate(-4deg)', opacity: 0 },
    { transform: 'translate(-50%,-50%) scale(0.92) rotate(-12deg)', opacity: 1, offset: 0.18 },
    { transform: 'translate(-50%,-50%) scale(1) rotate(-12deg)', opacity: 1, offset: 0.26 },
    { transform: 'translate(-50%,-50%) scale(1) rotate(-12deg)', opacity: 1, offset: 0.85 },
    { transform: 'translate(-50%,-50%) scale(1) rotate(-12deg)', opacity: 0 },
  ], { duration: 1800, easing: 'cubic-bezier(.3,.9,.3,1)' }).onfinish = () => d.remove();
  el.animate([{ transform: 'none' }, { transform: 'scale(0.97)', offset: 0.12 }, { transform: 'none' }], { duration: 600 });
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
  v.innerHTML = `${squareField(BURST_COLORS, 40, 70, r.width * 0.55, 1.15, 0.8, 0.8, [10, 22])}<div class="vword">${[...text].map((ch, k) => `<span>${ch === ' ' ? '&nbsp;' : ch}</span>`).join('')}</div>`;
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
  setTimeout(() => { stickerBurst(r.left + 10, y + 30, 26, 1.2); stickerBurst(r.right - 10, y + 30, 26, 1.2); }, 200 + n * 55);
  setTimeout(() => stickerBurst(x, y, 30, 1.4), 520 + n * 55);
  word.animate([{ transform: 'none', opacity: 1 }, { transform: 'scale(0.4)', opacity: 0 }], { duration: 280, delay: 2050, easing: 'ease-in', fill: 'forwards' }).onfinish = () => v.remove();
}
// Sticker confetti: little stickers burst out of a point, then flutter down like paper and fade.
const BURST_COLORS = ['#ee6b7d', '#f5a04e', '#f2cf4a', '#6cc46a', '#5aaee8', '#ef8fb0'];
const SHAPES = ['sq', 'sq', 'dot', 'star', 'face'];
export function stickerBurst(x, y, n = 28, spread = 1) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  for (let k = 0; k < n; k++) {
    const d = document.createElement('i');
    d.className = 'conf ' + SHAPES[k % SHAPES.length];
    d.style.setProperty('--c', BURST_COLORS[k % BURST_COLORS.length]);
    d.style.left = x + 'px'; d.style.top = y + 'px';
    layer.append(d);
    const a = rnd(-Math.PI * 0.95, -Math.PI * 0.05), v = rnd(110, 240) * spread;
    const bx = Math.cos(a) * v, by = Math.sin(a) * v, fall = rnd(140, 260), sway = rnd(-40, 40), spin = rnd(-540, 540), s = rnd(0.7, 1.25);
    d.animate([
      { transform: `translate(-50%,-50%) scale(${s * 0.6}) rotate(0deg)`, opacity: 1 },
      { transform: `translate(calc(-50% + ${bx}px), calc(-50% + ${by}px)) scale(${s}) rotate(${spin * 0.4}deg)`, opacity: 1, offset: 0.3 },
      { transform: `translate(calc(-50% + ${bx + sway}px), calc(-50% + ${by + fall * 0.6}px)) scale(${s}) rotate(${spin * 0.7}deg) rotateX(60deg)`, opacity: 1, offset: 0.7 },
      { transform: `translate(calc(-50% + ${bx - sway}px), calc(-50% + ${by + fall}px)) scale(${s * 0.9}) rotate(${spin}deg) rotateX(0deg)`, opacity: 0 },
    ], { duration: rnd(1300, 1800), delay: k * 8, easing: 'cubic-bezier(0.23, 1, 0.32, 1)', fill: 'both' }).onfinish = () => d.remove();
  }
}
// A cleared block turns into confetti of its own color: a few flat bits burst out of its square, spin and fall away.
export function bits(r, color, n = 7) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const x = r.left + r.width / 2, y = r.top + r.height / 2, u = r.width;
  for (let k = 0; k < n; k++) {
    const d = document.createElement('i'); d.className = 'bit' + (k % 3 === 0 ? ' dot' : '');
    d.style.setProperty('--c', k % 4 === 3 ? '#fff' : color); d.style.left = x + 'px'; d.style.top = y + 'px';
    const s = rnd(0.5, 0.9) * u / 24; d.style.width = d.style.height = 11 * s + 'px';
    layer.append(d);
    const a = (k / n) * Math.PI * 2 + rnd(-0.4, 0.4), v = rnd(0.7, 1.3) * u, bx = Math.cos(a) * v, by = Math.sin(a) * v - u * 0.4, spin = rnd(-360, 360);
    d.animate([
      { transform: 'translate(-50%,-50%) scale(0.4) rotate(0deg)', opacity: 1 },
      { transform: `translate(calc(-50% + ${bx}px), calc(-50% + ${by}px)) scale(1) rotate(${spin * 0.5}deg)`, opacity: 1, offset: 0.4 },
      { transform: `translate(calc(-50% + ${bx * 1.2}px), calc(-50% + ${by + u * 1.1}px)) scale(0.8) rotate(${spin}deg)`, opacity: 0 },
    ], { duration: rnd(650, 900), easing: 'cubic-bezier(0.2, 0.8, 0.4, 1)', fill: 'both' }).onfinish = () => d.remove();
  }
}
// Costume change: a cloud of dust puffs out of him and a little «¡Puf!» pops up.
export function puff(el) {
  const r = el.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height * 0.62;
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) for (let k = 0; k < 11; k++) {
    const d = document.createElement('i'); d.className = 'dust'; const s = rnd(16, 30);
    d.style.cssText = `left:${x}px;top:${y}px;width:${s}px;height:${s}px`; layer.append(d);
    const a = (k / 11) * Math.PI * 2, v = rnd(30, 48);
    d.animate([{ transform: 'translate(-50%,-50%) scale(0.3)', opacity: 1 }, { transform: `translate(calc(-50% + ${Math.cos(a) * v}px), calc(-50% + ${Math.sin(a) * v * 0.7}px)) scale(1.2)`, opacity: 0.95, offset: 0.5 },
      { transform: `translate(calc(-50% + ${Math.cos(a) * v * 1.3}px), calc(-50% + ${Math.sin(a) * v * 0.9 - 10}px)) scale(0.6)`, opacity: 0 }], { duration: rnd(560, 760), easing: 'cubic-bezier(0.2, 0.8, 0.3, 1)' }).onfinish = () => d.remove();
  }
  sticker(x + r.width * 0.42, y - r.height * 0.3, '¡Puf!', { tone: 'plain', hold: 420 });
}
// A short thump: the element jolts a few pixels, like a hand slapping a sticker on the table.
export function thump(el, power = 1) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const p = 4 * power;
  el.animate([{ transform: 'none' }, { transform: `translate(${p}px, ${p * 0.6}px) rotate(${power * 0.6}deg)` }, { transform: `translate(${-p * 0.8}px, ${-p * 0.4}px) rotate(${-power * 0.5}deg)` }, { transform: `translate(${p * 0.4}px, 0)` }, { transform: 'none' }], { duration: 320, easing: 'ease-out' });
}
