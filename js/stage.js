// The board, the tray, the piece being dragged and the board's confetti, drawn on one WebGL canvas (PixiJS).
// To Safari one canvas is one layer however much moves on it: as page elements, every pipo was half a dozen boxes, a full
// board hundreds of GPU layers, and the iPhone ran out of memory and reloaded the page.
// The page keeps invisible slots and tray areas: they hold the layout, take the touches and are measured from here.
import { autoDetectRenderer, Container, Graphics, ColorMatrixFilter } from '../vendor/pixi.min.mjs';
import { N } from './engine.js';
import { sfx } from './fx.js';

const game = document.getElementById('game'), canvas = document.getElementById('stage');
const renderer = await autoDetectRenderer({ canvas, preference: 'webgl', backgroundAlpha: 0, antialias: devicePixelRatio < 2,
  resolution: Math.min(devicePixelRatio || 1, 3), autoDensity: true, width: innerWidth, height: innerHeight });

const PUPIL = '#2b3140', FG = '#3a4150', SLOT = '#e7eaef', SLOT2 = '#eef0f4', GOLD = '#f6c445';
// Diurex: the board's is clear bluish; the one on taped pipos and crates, yellow.
const TAPE = { color: '#dbe8f5', alpha: 0.72 }, YTAPE = { color: '#f4dc8c', alpha: 0.72 };
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const pick = a => a[Math.floor(Math.random() * a.length)];
const rnd = (a, b) => a + Math.random() * (b - a);

// ---------- Colors ----------
let PAL = {};
export const usePalette = p => { PAL = p; };
const color = c => PAL[c] || c;
// a weighted t against b, like color-mix(in srgb, a t, b).
function mix(a, b, t) {
  const A = parseInt(a.slice(1), 16), B = parseInt(b.slice(1), 16);
  return '#' + [16, 8, 0].map(s => Math.round(((A >> s) & 255) * t + ((B >> s) & 255) * (1 - t)).toString(16).padStart(2, '0')).join('');
}

// Faces: each color has its own personality, and one in four pipos comes with a face of its own. The face is kept on
// the cell, so the same sticker keeps it from the tray to the board (and in saved games).
const FACE_BY_COLOR = { r: 'f-angry', o: 'f-grin', y: 'f-happy', g: 'f-wink', b: '' };
const OTHER_FACES = ['f-sleepy', 'f-o', 'f-tongue', 'f-happy', 'f-grin', 'f-wink'];
export function dress(cell) {
  if (cell.crate || cell.blob) return cell;
  if (cell.old) cell.shade ??= pick(Object.keys(FACE_BY_COLOR));
  const c = cell.old ? cell.shade : cell.c;
  if (c in FACE_BY_COLOR) cell.face ??= Math.random() < 0.25 ? pick(OTHER_FACES) : FACE_BY_COLOR[c];
  return cell;
}

// ---------- Timing ----------
function bezier(x1, y1, x2, y2) {
  const f = (a, b, t) => 3 * a * t * (1 - t) ** 2 + 3 * b * t * t * (1 - t) + t ** 3;
  return x => {
    if (x <= 0 || x >= 1) return Math.max(0, Math.min(1, x));
    let lo = 0, hi = 1, t = x;
    for (let i = 0; i < 20; i++) { const v = f(x1, x2, t); if (Math.abs(v - x) < 1e-4) break; v < x ? lo = t : hi = t; t = (lo + hi) / 2; }
    return f(y1, y2, t);
  };
}
const EASE = {
  linear: t => t, out: bezier(0.23, 1, 0.32, 1), spring: bezier(0.34, 1.56, 0.64, 1), easeOut: bezier(0, 0, 0.58, 1),
  inOut: bezier(0.42, 0, 0.58, 1), in: bezier(0.5, 0, 0.75, 0), pop: bezier(0.3, 0.6, 0.4, 1), bits: bezier(0.2, 0.8, 0.4, 1),
  yank: bezier(0.5, 0, 0.6, 1),
};
// Keyframes: [[offset, { x, y (in cells), sx, sy, r (degrees), a }], ...]; what a frame leaves out is at rest.
const REST = { x: 0, y: 0, sx: 1, sy: 1, r: 0, a: 1 };
function sample(frames, k) {
  let i = 1;
  while (i < frames.length - 1 && frames[i][0] < k) i++;
  const [o0, f0] = frames[i - 1], [o1, f1] = frames[i], t = o1 > o0 ? Math.max(0, Math.min(1, (k - o0) / (o1 - o0))) : 1, out = {};
  for (const p in REST) out[p] = (f0[p] ?? REST[p]) + ((f1[p] ?? REST[p]) - (f0[p] ?? REST[p])) * t;
  return out;
}
// The pipos' moves (the same as the CSS ones they replace). before: the first frame holds while it waits.
const MOVES = {
  in: { ms: 340, ease: EASE.easeOut, f: [[0, { y: -0.14, sx: 1.12, sy: 1.12 }], [0.55, { sx: 1.06, sy: 0.92 }], [0.8, { sx: 0.98, sy: 1.02 }], [1, {}]] },
  hop: { ms: 520, ease: EASE.out, f: [[0, {}], [0.3, { y: -0.22, sx: 0.94, sy: 1.08 }], [0.55, { sx: 1.1, sy: 0.9 }], [0.75, { sx: 0.98, sy: 1.02 }], [1, {}]] },
  slam: { ms: 420, ease: EASE.easeOut, f: [[0, { y: -0.3, sx: 1.35, sy: 1.35, r: -8 }], [0.35, { sx: 1.22, sy: 0.72 }], [0.6, { sx: 0.93, sy: 1.09 }], [1, {}]] },
  born: { ms: 460, ease: EASE.spring, before: true, f: [[0, { sx: 0, sy: 0 }], [1, {}]] },
  shiver: { ms: 120, n: 6, ease: EASE.linear, f: [[0, {}], [0.5, { x: 0.015 }], [1, {}]] },
  tear: { ms: 420, ease: EASE.out, f: [[0, {}], [0.3, { r: -8, sx: 1.08, sy: 1.08 }], [0.6, { r: 4 }], [1, {}]] },
  slap: { ms: 420, ease: EASE.out, before: true, f: [[0, { sx: 1.8, sy: 1.8, r: -12, a: 0 }], [0.6, { sx: 0.94, sy: 0.94 }], [1, {}]] },
  jump: { ms: 260, ease: EASE.easeOut, f: [[0, {}], [0.45, { y: -0.24, sx: 1.1, sy: 0.94 }], [1, {}]] },
  pop: { ms: 220, ease: EASE.pop, hold: true, f: [[0, {}], [0.55, { sx: 1.16, sy: 1.1 }], [1, { sx: 0.3, sy: 0.3, a: 0 }]] },
  gone: { ms: 220, ease: EASE.in, hold: true, f: [[0, {}], [1, { sx: 0, sy: 0, a: 0 }]] },
};
const EXCITED = [[0, {}], [0.5, { y: -0.09, sx: 1.04, sy: 0.96 }], [1, {}]];

// Loose tweens: fn(k) every frame from delay to delay + ms (k eased, 0 to 1); from: k = 0 is applied right away.
const tweens = new Set();
function tween(ms, fn, { delay = 0, ease = EASE.linear, done, from = false } = {}) {
  const t = { t0: performance.now() + delay, ms, fn, ease, done };
  if (from) fn(ease(0));
  tweens.add(t); kick();
  return t;
}

// ---------- Shapes ----------
const K = 0.5523;
// A box with elliptic corners, each [rx, ry] (CSS border-radius).
function box(g, x, y, w, h, [tl, tr, br, bl]) {
  g.moveTo(x + tl[0], y).lineTo(x + w - tr[0], y)
    .bezierCurveTo(x + w - tr[0] * (1 - K), y, x + w, y + tr[1] * (1 - K), x + w, y + tr[1]).lineTo(x + w, y + h - br[1])
    .bezierCurveTo(x + w, y + h - br[1] * (1 - K), x + w - br[0] * (1 - K), y + h, x + w - br[0], y + h).lineTo(x + bl[0], y + h)
    .bezierCurveTo(x + bl[0] * (1 - K), y + h, x, y + h - bl[1] * (1 - K), x, y + h - bl[1]).lineTo(x, y + tl[1])
    .bezierCurveTo(x, y + tl[1] * (1 - K), x + tl[0] * (1 - K), y, x + tl[0], y).closePath();
  return g;
}
// Half an ellipse around (cx, cy): the lower half (a smile) or the upper one.
function half(g, cx, cy, rx, ry, down) {
  const s = down ? 1 : -1;
  return g.moveTo(cx - rx, cy).bezierCurveTo(cx - rx, cy + s * ry * K, cx - rx * K, cy + s * ry, cx, cy + s * ry)
    .bezierCurveTo(cx + rx * K, cy + s * ry, cx + rx, cy + s * ry * K, cx + rx, cy);
}
const pts = (x, y, w, h, p) => p.flatMap((v, i) => i % 2 ? y + v * h : x + v * w);
const STAR = [0.5, 0, 0.61, 0.35, 0.98, 0.35, 0.68, 0.57, 0.79, 0.91, 0.5, 0.7, 0.21, 0.91, 0.32, 0.57, 0.02, 0.35, 0.39, 0.35];
const GLINT = [0.5, 0, 0.62, 0.38, 1, 0.5, 0.62, 0.62, 0.5, 1, 0.38, 0.62, 0, 0.5, 0.38, 0.38];
// A flat block with the faint inset shadow along its bottom.
function block(g, u, c, r = 0.2) {
  g.roundRect(0, 0, u, u, r * u).fill(mix(c, '#000000', 0.89));
  return g.roundRect(0, 0, u, u - 0.07 * u, r * u).fill(c);
}

// ---------- The pipo ----------
const alive = new Set();
let crowded = false;
class Pipo {
  constructor(cell, u) {
    this.cell = cell; this.u = u; this.obj = !!(cell.crate || cell.blob);
    this.root = new Container(); this.root.pivot.set(u / 2, u * 0.9);
    this.bx = this.by = 0; this.lx = this.ly = this.tx = this.ty = 0;
    this.m = null; this.rest = REST; this.phase = Math.random() * 9000; this.wow = this.will = this.happy = this.scared = false;
    this.unders = []; this.tapes = [];
    this.build(); alive.add(this);
  }
  build() {
    const { u, cell, root } = this;
    if (this.obj) { root.addChild(cell.blob ? blob(u) : crate(u)); return; }
    const c = this.color = cell.old ? mix(color(cell.shade), '#b9bfca', 0.4) : color(cell.c);
    // Layered: the deeper sticker peeks out further.
    this.unders = (cell.layers || []).map((lc, k) => {
      const ct = new Container(), g = block(new Graphics(), u, color(lc));
      g.position.set(-u / 2, -u / 2); ct.addChild(g);
      ct.position.set(u / 2 + (k ? 0.2 : 0.11) * u, u / 2 + (k ? 0.17 : 0.09) * u); ct.angle = k ? 16 : 8;
      return ct;
    }).reverse();
    for (const u of this.unders) root.addChild(u);
    if (cell.gum) root.addChild(new Graphics().roundRect(-0.06 * u, -0.06 * u, 1.12 * u, 1.12 * u, 0.26 * u).fill('#f59cc4'));
    const body = new Container();
    body.addChild(block(new Graphics(), u, c));
    // Crowded board: they sweat.
    this.sweat = new Graphics().circle(0.07 * u, 0.13 * u, 0.11 * u).fill('#8fd3f5').poly([0.07 * u, -0.06 * u, -0.035 * u, 0.09 * u, 0.175 * u, 0.09 * u]).fill('#8fd3f5');
    this.sweat.visible = crowded; body.addChild(this.sweat);
    // Holo: a flat band of light sweeps across it.
    if (cell.holo) {
      const clip = new Graphics().roundRect(0, 0, u, u, 0.2 * u).fill('#fff');
      this.band = new Graphics().rect(-0.2 * u, -0.6 * u, 0.4 * u, 1.2 * u).fill({ color: '#ffffff', alpha: 0.55 });
      this.band.skew.x = -0.36; this.band.y = u / 2;
      const ct = new Container(); ct.addChild(clip, this.band); this.band.mask = clip; body.addChild(ct);
    }
    root.addChild(body);
    this.eyes = [0, 1].map(() => { const e = new Container(); e.white = new Graphics(); e.pupil = new Graphics(); e.addChild(e.white, e.pupil); root.addChild(e); return e; });
    this.mouth = new Graphics(); root.addChild(this.mouth);
    if (cell.holo) { this.glint = new Graphics().poly(pts(-0.11 * u, -0.11 * u, 0.22 * u, 0.22 * u, GLINT)).fill('#fff'); this.glint.position.set(0.81 * u, 0.17 * u); root.addChild(this.glint); }
    if (cell.gum) { this.bub = new Graphics().circle(0, 0, 0.17 * u).fill('#f7a9cc'); this.bub.position.set(0.5 * u, 0.75 * u); root.addChild(this.bub); }
    this.lids = [0, 1].map(() => { const g = new Graphics(); root.addChild(g); return g; });
    if (cell.star) root.addChild(new Graphics().poly(pts(0.64 * u, -0.12 * u, 0.46 * u, 0.46 * u, STAR)).fill(GOLD));
    if (cell.arrow) root.addChild(arrow(u, cell.arrow));
    // Taped: two strips crossed over it (one per line it still needs).
    this.tapes = Array.from({ length: cell.old ? Math.min(2, cell.old) : 0 }, (_, k) => {
      const ct = new Container(), g = new Graphics().rect(-0.59 * u, -0.11 * u, 1.18 * u, 0.22 * u).fill(YTAPE);
      ct.addChild(g); ct.g = g; ct.position.set(u / 2, u / 2); ct.angle = k ? -32 : 32; root.addChild(ct);
      return ct;
    });
    this.drawFace();
  }
  // Eyes, lids and mouth for its face and its mood (surprised, excited, scared).
  drawFace() {
    if (this.obj) return;
    const { u } = this, f = this.cell.face || '', wow = this.wow;
    const ew = (wow ? 0.32 : 0.3) * u, eh = (wow ? 0.38 : 0.34) * u, et = (wow ? 0.26 : 0.28) * u, el = (wow ? 0.12 : 0.13) * u;
    this.ew = ew; this.eh = eh;
    this.eyes.forEach((e, i) => {
      const cx = i ? u - el - ew / 2 : el + ew / 2, cy = et + eh / 2;
      e.position.set(cx, cy); e.white.clear(); e.pupil.clear();
      e.arc = f === 'f-happy' || (i === 1 && f === 'f-wink');
      if (e.arc) {
        // Happy eyes: closed upward arcs.
        const sw = 0.045 * u, h = 0.14 * u;
        half(e.white, 0, 0.4 * u + h - cy, ew / 2 - sw / 2, h - sw / 2, false).stroke({ width: sw, color: PUPIL, cap: 'round' });
        return;
      }
      e.white.ellipse(0, 0, ew / 2, eh / 2).fill('#ffffff');
      const pw = 0.64 * ew, ph = 0.64 * eh;
      e.pupil.ellipse(0, 0, pw / 2, ph / 2).fill(PUPIL).circle(-0.16 * pw, -0.2 * ph, 0.028 * u).fill('#ffffff');
      e.pupil.scale.set(this.scared ? 0.55 : 1);
    });
    this.lids.forEach((g, i) => {
      g.clear();
      if (f !== 'f-angry' && f !== 'f-sleepy') return;
      const h = (f === 'f-sleepy' ? 0.18 : 0.16) * u, top = (f === 'f-sleepy' ? 0.26 : 0.22) * u;
      g.rect(-0.17 * u, -h / 2, 0.34 * u, h).fill(this.color);
      g.position.set(i ? u - 0.11 * u - 0.17 * u : 0.11 * u + 0.17 * u, top + h / 2); g.angle = f === 'f-angry' ? (i ? -16 : 16) : 0;
    });
    const m = this.mouth.clear(), sw = 0.035 * u;
    if (this.cell.gum) return;
    const grin = () => box(m, 0.41 * u, 0.66 * u, 0.18 * u, 0.13 * u, [[0.054 * u, 0.039 * u], [0.054 * u, 0.039 * u], [0.09 * u, 0.065 * u], [0.09 * u, 0.065 * u]]).fill(PUPIL);
    const ring = () => m.ellipse(0.5 * u, 0.73 * u, 0.06 * u - sw / 2, 0.06 * u - sw / 2).stroke({ width: sw, color: PUPIL });
    if (this.will || f === 'f-grin' || f === 'f-happy') grin();
    else if (f === 'f-o' || wow) ring();
    else if (this.scared) half(m, 0.5 * u, 0.78 * u, 0.06 * u - sw / 2, 0.07 * u - sw / 2, false).stroke({ width: sw, color: PUPIL, cap: 'round' });
    else if (this.happy) grin();
    else {
      half(m, 0.5 * u, 0.68 * u, 0.06 * u - sw / 2, 0.07 * u - sw / 2, true).stroke({ width: sw, color: PUPIL, cap: 'round' });
      if (f === 'f-tongue') box(m, 0.47 * u, 0.708 * u, 0.06 * u, 0.084 * u, [[0, 0], [0, 0], [0.03 * u, 0.042 * u], [0.03 * u, 0.042 * u]]).fill('#f28fa6');
    }
  }
  mood(k, on) { if (this[k] === on) return; this[k] = on; this.drawFace(); kick(); }
  at(x, y) { this.bx = x; this.by = y; this.pose(REST); return this; }
  pose(T) {
    const u = this.u;
    this.root.position.set(this.bx + u / 2 + T.x * u, this.by + u * 0.9 + T.y * u);
    this.root.scale.set(T.sx, T.sy); this.root.angle = T.r; this.root.alpha = T.a;
  }
  move(name, { delay = 0, done, f } = {}) {
    const M = MOVES[name] || name;
    if (calm() && !M.hold) { done?.(); return this; }
    this.m = { ...M, f: f || M.f, t0: performance.now() + delay, n: M.n || 1, done }; this.rest = REST;
    if (M.before) this.pose(sample(this.m.f, 0));
    kick(); return this;
  }
  update(now) {
    // rest: where it stays between moves; a move that holds its last frame (gone, pop) keeps it there until the next one,
    // so a pipo that shrank away does not spring back on the next frame.
    let live = false, T = this.rest;
    const m = this.m;
    if (m) {
      const k = (now - m.t0) / m.ms;
      if (k < 0) { live = true; T = m.before ? sample(m.f, 0) : this.rest; }
      else if (k >= m.n) { this.m = null; if (m.hold) T = this.rest = sample(m.f, 1); m.done?.(); if (!alive.has(this)) return false; }
      else { live = true; T = sample(m.f, m.ease(k % 1)); }
    }
    if (!this.m && this.rest === REST && (this.will || this.happy) && !calm()) { live = true; T = sample(EXCITED, EASE.inOut(((now + this.phase) % 420) / 420)); }
    this.pose(T);
    if (this.obj) return live;
    if (!calm()) {
      const t = now + this.phase;
      if (this.band) { const k = (t % 2200) / 2200; this.band.x = this.u * (-0.4 + 1.8 * EASE.inOut(Math.max(0, Math.min(1, (k - 0.3) / 0.4)))); live = true; }
      if (this.glint) { const s = 0.5 - 0.5 * Math.cos(2 * Math.PI * (t % 1600) / 1600); this.glint.scale.set(0.4 + 0.6 * s); this.glint.angle = 45 * s; this.glint.alpha = 0.5 + 0.5 * s; }
      if (this.bub) {
        const k = (t % 2600) / 2600;
        this.bub.scale.set(k < 0.3 ? 0.25 : k < 0.7 ? 0.25 + 0.75 * (k - 0.3) / 0.4 : k < 0.74 ? 1.08 : k < 0.76 ? 0.2 : 0.25);
        this.bub.alpha = k > 0.74 && k < 0.8 ? 0.6 : 1; live = true;
      }
    }
    // Pupils glide toward where they look.
    if (Math.abs(this.lx - this.tx) + Math.abs(this.ly - this.ty) > 0.004) {
      this.lx += (this.tx - this.lx) * 0.25; this.ly += (this.ty - this.ly) * 0.25; live = true;
    } else { this.lx = this.tx; this.ly = this.ty; }
    for (const e of this.eyes) e.pupil.position.set(this.lx * 0.115 * this.ew, 0.04 * this.eh + this.ly * 0.09 * this.eh);
    return live;
  }
  kill() { alive.delete(this); this.root.destroy({ children: true }); }
}
function blob(u) {
  const g = new Graphics(), r = [[0.44, 0.56], [0.56, 0.46], [0.5, 0.54], [0.5, 0.44]];
  box(g, 0, 0, u, u, r.map(([x, y]) => [x * u, y * u])).fill('#b0a7b3');
  return box(g, 0, 0, u - 0.05 * u, u - 0.07 * u, r.map(([x, y]) => [x * (u - 0.05 * u), y * (u - 0.07 * u)])).fill('#c9bfcc');
}
// A closed box with a peephole (nobody knows what is inside) and its one strip of tape.
function crate(u) {
  const g = block(new Graphics(), u, '#e2bb84', 0.14);
  g.ellipse(0.5 * u, 0.42 * u, 0.17 * u, 0.2 * u).fill('#6b4a2a').circle(0.38 * u, 0.42 * u, 0.042 * u).fill(PUPIL).circle(0.62 * u, 0.42 * u, 0.042 * u).fill(PUPIL);
  return g.rect(-0.06 * u, 0.64 * u, 1.12 * u, 0.18 * u).fill({ ...YTAPE, alpha: 0.8 });
}
function arrow(u, dir) {
  const s = 0.6 * u, x = 0.54 * u, y = -0.16 * u, g = new Graphics();
  g.circle(x + s / 2, y + s / 2 + 0.03 * u, s / 2).fill({ color: '#000000', alpha: 0.12 }).circle(x + s / 2, y + s / 2, s / 2).fill('#ffffff');
  if (dir === 'h') g.poly(pts(x + 0.12 * s, y + 0.3 * s, 0.28 * s, 0.4 * s, [1, 0, 0, 0.5, 1, 1])).fill(FG).poly(pts(x + 0.6 * s, y + 0.3 * s, 0.28 * s, 0.4 * s, [0, 0, 1, 0.5, 0, 1])).fill(FG);
  else g.poly(pts(x + 0.3 * s, y + 0.12 * s, 0.4 * s, 0.28 * s, [0, 1, 0.5, 0, 1, 1])).fill(FG).poly(pts(x + 0.3 * s, y + 0.6 * s, 0.4 * s, 0.28 * s, [0, 0, 0.5, 1, 1, 0])).fill(FG);
  return g;
}

// ---------- Scene ----------
const root = new Container();
const boardL = new Container(), boardBg = new Graphics(), slotsG = new Graphics(), tapeG = new Graphics(), pipoL = new Container(), popL = new Container();
boardL.addChild(boardBg, slotsG, pipoL, tapeG, popL);
// Pipos drawn in reading order: a sticker peeking from under one (down and right) always goes under its neighbors there.
pipoL.sortableChildren = true;
const trayL = new Container(), trayBg = new Graphics(), piecesL = new Container(), bridgeG = new Graphics();
trayL.addChild(trayBg, piecesL, bridgeG);
const fxL = new Container(), dragL = new Container();
root.addChild(boardL, trayL, fxL, dragL);

let U = 40, GAP = 3, PC = 20, B = { x: 0, y: 0, w: 0, h: 0 }, T = { x: 0, y: 0, w: 0, h: 0, zones: [] }, off = { x: 0, y: 0 };
const views = Array(N * N).fill(null), voids = Array(N * N).fill(false);
const sx = x => 9 + x * (U + GAP);
const center = (x, y) => ({ x: B.x + sx(x) + U / 2, y: B.y + sx(y) + U / 2 });

// Sizes come from the page (fit() in main.js): the board's box, the tray and its three areas.
export function layout({ cell, gap, pc }) {
  U = cell; GAP = gap; PC = pc;
  const g = game.getBoundingClientRect(); off = { x: g.left, y: g.top };
  renderer.resize(game.clientWidth, game.clientHeight);
  const rel = el => { const r = el.getBoundingClientRect(); return { x: r.left - g.left, y: r.top - g.top, w: r.width, h: r.height }; };
  B = rel(document.getElementById('board')); T = rel(document.getElementById('tray'));
  T.zones = [...document.querySelectorAll('#tray .zone')].map(rel);
  boardL.pivot.set(B.w / 2, B.h / 2); boardL.position.set(B.x + B.w / 2, B.y + B.h / 2);
  trayL.position.set(T.x, T.y);
  drawBoardBg();
  views.forEach((v, i) => { if (v) put(i % N, Math.floor(i / N), v.cell); });
  if (tray) setTray(tray.pieces, false, tray.dead);
  kick();
}

// ---------- Board ----------
function drawBoardBg() {
  boardBg.clear();
  if (voids.some(Boolean)) {
    // A shaped board has no white card: each slot brings its own white, and together they cut the shape.
    const e = GAP + 5, s = U + 2 * e;
    voids.forEach((v, i) => { if (!v) boardBg.roundRect(sx(i % N) - e, sx(Math.floor(i / N)) - e, s, s, 0.3 * s).fill('#ffffff'); });
  } else boardBg.roundRect(0, 6, B.w, B.h, 20).fill({ color: '#000000', alpha: 0.06 }).roundRect(0, 0, B.w, B.h, 20).fill('#ffffff');
  drawCorners(!voids.some(Boolean));
  drawSlots(performance.now());
}
// The board is a sheet stuck down with a strip of clear tape across each corner (the logo's tape: torn, zigzag ends), and
// one more in the middle of its bottom edge that holds the tray too. A shaped board has no sheet, so no tape.
// A strip L long and H wide, centered at (cx, cy), turned a degrees.
function strip(g, cx, cy, L, H, a) {
  const r = a * Math.PI / 180, c = Math.cos(r), s = Math.sin(r), h = L / 2, v = H / 2, z = H / 4;
  const shape = [[-h, -v], [h, -v], [h - z, -v / 3], [h, v / 3], [h - z, v], [-h, v], [-h + z, v / 3], [-h, -v / 3]];
  return g.poly(shape.flatMap(([x, y]) => [cx + x * c - y * s, cy + x * s + y * c])).fill(TAPE);
}
function drawCorners(on) {
  tapeG.clear(); bridgeG.clear();
  if (!on) return;
  // Each strip sits across its corner, half on the sheet and half off it, over the pipos (it is clear, so they show).
  const L = Math.max(34, U * 1.3), H = Math.max(12, U * 0.4), d = H * 0.75;
  for (const [cx, cy, a] of [[d, d, -45], [B.w - d, d, 45], [B.w - d, B.h - d, -45], [d, B.h - d, 45]]) strip(tapeG, cx, cy, L, H, a);
  // The shared one: down from the board's bottom edge, across the gap, onto the tray's top edge (drawn with the tray, over it).
  // A long strip, put on a little crooked.
  const gap = T.y - (B.y + B.h), grip = Math.max(16, U * 0.6);
  if (T.w && gap >= 0) strip(bridgeG, T.w / 2 + 3, -gap / 2, gap + 2 * grip, Math.max(16, U * 0.6), 81);
}
const ghost = new Map(), will = new Set();
let targets = [], targetColor = '#fff';
function drawSlots(now) {
  slotsG.clear();
  const pulse = targets.length && !calm() ? (k => k < 0.52 ? 0 : k < 0.64 ? (k - 0.52) / 0.12 : 1 - (k - 0.64) / 0.36)((now % 2800) / 2800) : 1;
  for (let i = 0; i < N * N; i++) {
    if (voids[i]) continue;
    const c = will.has(i) ? mix(GOLD, '#ffffff', 0.45) : ghost.has(i) ? mix(ghost.get(i), SLOT, 0.4)
      : targets.includes(i) ? mix(mix(targetColor, '#ffffff', 0.35), SLOT, EASE.inOut(pulse)) : SLOT;
    slotsG.roundRect(sx(i % N), sx(Math.floor(i / N)), U, U, 0.2 * U).fill(c);
  }
}
export function setVoids(list) { list.forEach((v, i) => { voids[i] = v; }); drawBoardBg(); kick(); }

// Puts what a cell holds on the board (or clears it). how: { born, delay } pops it out of its slot, surprised;
// { move, delay } plays one of the moves (in, slap, tear...).
export function put(x, y, cell, how) {
  const i = y * N + x;
  views[i]?.kill(); views[i] = null;
  if (!cell || voids[i]) return kick();
  const p = views[i] = new Pipo(dress(cell), U).at(sx(x), sx(y));
  p.sweat && (p.sweat.visible = crowded);
  p.root.zIndex = i; pipoL.addChild(p.root);
  if (how?.born) {
    p.mood('wow', true); p.move('born', { delay: how.delay });
    setTimeout(() => views[i] === p && p.mood('wow', false), 900 + how.delay);
    p.tapes.forEach((t, k) => { t.scale.x = 0; tween(300, e => { t.scale.x = e; }, { delay: how.delay + 420 + k * 140, ease: EASE.out, from: true }); });
  } else if (how) p.move(how.move, { delay: how.delay || 0 });
  kick();
}
export function move(x, y, name, opts) { views[y * N + x]?.move(name, opts); }
export function nudge(x, y, dx, dy) {
  move(x, y, { ms: 320, ease: EASE.out, f: [[0, {}], [0.4, { x: dx * 0.18, y: dy * 0.18, sx: 0.92, sy: 0.92 }], [1, {}]] });
}
// A cleared block swells for a blink and bursts into confetti of its own color.
export function pop(x, y, delay, n = 7) {
  const i = y * N + x, p = views[i];
  if (!p) return;
  views[i] = null; popL.addChild(p.root);
  setTimeout(() => { const c = center(x, y); bits(c.x, c.y, U, p.obj ? (p.cell.blob ? '#c9bfcc' : '#e2bb84') : p.color, n); }, delay + 110);
  p.move('pop', { delay, done: () => p.kill() });
}
// Layered: the top sticker peels and the one underneath is already there.
export function peel(x, y, under, delay, n) {
  const p = views[y * N + x];
  if (!p) return;
  p.unders?.forEach(u => { u.visible = false; });
  views[y * N + x] = null; popL.addChild(p.root);
  put(x, y, under);
  setTimeout(() => { const c = center(x, y); bits(c.x, c.y, U, p.color, n); }, delay + 110);
  p.move('pop', { delay, done: () => p.kill() });
}
// A taped pipo loses a strip: it lifts at one end, slides off along its own length and is gone; the pipo hops with relief.
// free: that was its last one, so it gets its own color back (the cell it is now) and stays.
export function tear(x, y, delay, free) {
  setTimeout(() => {
    const p = views[y * N + x], t = p?.tapes.find(t => !t.gone);
    if (t) pull(p, t);
    setTimeout(() => {
      if (views[y * N + x] !== p) return;
      if (free) put(x, y, free, { move: 'hop' }); else p.move('hop');
    }, t ? 200 : 0);
  }, delay);
}
function pull(p, t) {
  t.gone = true; sfx.rip();
  if (calm()) { t.visible = false; return; }
  const u = p.u, g = t.g;
  tween(440, k => {
    if (g.destroyed) return; // its pipo was swapped for the freed one while it flew
    const a = Math.min(1, k / 0.28), b = Math.max(0, (k - 0.28) / 0.72);
    g.position.set(1.0 * u * b, -0.035 * u * a * (1 - b) - 0.2 * u * b);
    g.scale.set(1 - 0.2 * b, 1 + 0.15 * a * (1 - b)); g.angle = -14 * b; g.alpha = 1 - b;
  }, { ease: EASE.yank, done: () => { if (!t.destroyed) t.visible = false; } });
}
// A crate opens: the box bursts and what it held pops out of its square, surprised (an empty one leaves just the square).
export function open(x, y, inside, delay, n) {
  pop(x, y, delay, n);
  if (inside) setTimeout(() => { if (!views[y * N + x]) put(x, y, inside, { born: true, delay: 0 }); }, delay + 160);
}
// The ones left after a line look surprised for a moment.
export function wowAll(ms) {
  const list = views.filter(p => p && !p.obj);
  list.forEach(p => p.mood('wow', true));
  setTimeout(() => list.forEach(p => alive.has(p) && p.mood('wow', false)), ms);
}
// While a piece hovers over the board: its squares tint, and the lines it would fill turn gold, their pipos excited.
export function preview(cells, c, lines) {
  ghost.clear(); will.clear();
  for (const [x, y] of cells) ghost.set(y * N + x, c);
  for (const [x, y] of lines) will.add(y * N + x);
  views.forEach((p, i) => p?.mood('will', will.has(i)));
  drawSlots(performance.now()); kick();
}
export const clearPreview = () => preview([], null, []);
// Tutorial: the hole the hand points at glows now and then.
export function target(cells, c = '#fff') { targets = cells.map(([x, y]) => y * N + x); targetColor = c; drawSlots(performance.now()); kick(); }
export function setCrowded(on) {
  if (on === crowded) return;
  crowded = on;
  for (const p of views) if (p?.sweat) p.sweat.visible = on;
  kick();
}
// Lost: every pipo gets scared and the color drains out of the board and the tray (one filter each).
const lost = new ColorMatrixFilter(); lost.desaturate();
export function scare() {
  views.forEach((p, k) => p && !p.obj && setTimeout(() => { if (views[k] === p) { p.mood('scared', true); p.move('shiver'); } }, k * 10));
  boardL.filters = trayL.filters = [lost];
  tween(700, k => { lost.alpha = 0.88 * k; }, { ease: EASE.inOut, from: true });
}
export function unscare() { boardL.filters = trayL.filters = null; kick(); }
// The whole board: a thump (a hand slapping a sticker on the table), a new sheet, a press (a stamp).
export function boardFx(kind, power = 1) {
  if (calm()) return;
  const bx = B.x + B.w / 2, by = B.y + B.h / 2, p = 4 * power;
  if (kind === 'thump') {
    const f = [[0, {}], [0.25, { x: p, y: p * 0.6, r: power * 0.6 }], [0.5, { x: -p * 0.8, y: -p * 0.4, r: -power * 0.5 }], [0.75, { x: p * 0.4 }], [1, {}]];
    tween(320, k => { const s = sample(f, k); boardL.position.set(bx + s.x, by + s.y); boardL.angle = s.r; }, { ease: EASE.easeOut });
  } else {
    const at = kind === 'press' ? 0.12 : 0.4;
    tween(600, k => { const s = k < at ? 1 - 0.03 * k / at : 0.97 + 0.03 * (k - at) / (1 - at); boardL.scale.set(s); }, { ease: EASE.out, done: () => boardL.scale.set(1) });
  }
}
// Changing level: everything on the board and in the tray shrinks away into its square.
export function shrinkAll() {
  views.forEach((p, k) => p?.move('gone', { delay: ((k % N) + Math.floor(k / N)) * 14 }));
  let k = 0;
  for (const pc of pieces) for (const p of pc?.pipos || []) p.move('gone', { delay: k++ * 20 });
}

// ---------- Tray ----------
let tray = null, pieces = [];
const gray = new ColorMatrixFilter(); gray.desaturate(); gray.alpha = 0.85;
// pieces: the tray's three (or null); enter: they pop out of their squares one by one; dead: the ones that fit nowhere.
export function setTray(list, enter = false, dead = []) {
  tray = { pieces: list, dead };
  for (const pc of pieces) pc?.pipos.forEach(p => p.kill());
  piecesL.removeChildren().forEach(c => c.destroy({ children: true }));
  trayBg.clear().roundRect(0, 5, T.w, T.h, 18).fill({ color: '#000000', alpha: 0.06 }).roundRect(0, 0, T.w, T.h, 18).fill('#ffffff');
  for (const z of T.zones) for (let k = 0; k < 25; k++) trayBg.roundRect(z.x - T.x + (k % 5) * (PC + 2), z.y - T.y + Math.floor(k / 5) * (PC + 2), PC, PC, 0.22 * PC).fill(SLOT2);
  pieces = list.map((p, i) => {
    const z = T.zones[i];
    if (!p || !z) return null;
    const [w, h] = dims(p.shape), ct = new Container(), s = PC + 2;
    const px = z.x - T.x + Math.floor((5 - w) / 2) * s, py = z.y - T.y + Math.floor((5 - h) / 2) * s;
    ct.pivot.set((w * s - 2) / 2, (h * s - 2) / 2); ct.position.set(px + ct.pivot.x, py + ct.pivot.y);
    const pipos = p.shape.map(([x, y], k) => {
      const v = new Pipo(dress(p.cells?.[k] || { c: p.c }), PC).at(x * s, y * s);
      ct.addChild(v.root);
      if (enter) { const d = i * 110 + k * 45; v.mood('wow', true); v.move('born', { delay: d }); setTimeout(() => alive.has(v) && v.mood('wow', false), 900 + d); }
      return v;
    });
    piecesL.addChild(ct);
    const pc = { ct, pipos, w, h, px, py };
    pc.dead = false; markDead(pc, dead[i]);
    return pc;
  });
  kick();
}
const dims = shape => [Math.max(...shape.map(c => c[0])) + 1, Math.max(...shape.map(c => c[1])) + 1];
function markDead(pc, on) { if (!pc || pc.dead === !!on) return; pc.dead = !!on; pc.ct.alpha = on ? 0.45 : 1; pc.ct.filters = on ? [gray] : null; kick(); }
export const pieceDead = (i, on) => { if (tray) tray.dead[i] = on; markDead(pieces[i], on); };
export function pieceUsed(i) { const pc = pieces[i]; if (pc) tween(200, k => { pc.ct.alpha = 1 - k; }); }
export function pieceLift(i, on) { const pc = pieces[i]; if (pc) { pc.ct.visible = !on; kick(); } }
// A piece's box on the screen (client coordinates).
export function pieceRect(i) {
  const pc = pieces[i]; if (!pc) return null;
  const s = PC + 2, left = off.x + T.x + pc.px, top = off.y + T.y + pc.py;
  return { left, top, width: pc.w * s - 2, height: pc.h * s - 2, right: left + pc.w * s - 2, bottom: top + pc.h * s - 2 };
}

// ---------- Drag ----------
let drag = null;
// The piece rides on the finger at the board's size; it grows from the tray's size as it is picked up.
export function dragStart(p) {
  const [w, h] = dims(p.shape), ct = new Container(), s = U + GAP;
  const pw = w * s - GAP, ph = h * s - GAP;
  // Its shadow: a soft dark copy a little below.
  const sh = new Graphics();
  for (const [x, y] of p.shape) sh.roundRect(x * s - 2, y * s + 6, U + 4, U + 4, 0.24 * U).fill({ color: '#000000', alpha: 0.07 }).roundRect(x * s, y * s + 8, U, U, 0.2 * U).fill({ color: '#000000', alpha: 0.08 });
  ct.addChild(sh);
  const pipos = p.shape.map(([x, y], k) => { const v = new Pipo(dress(p.cells?.[k] || { c: p.c }), U).at(x * s, y * s); v.tx = v.lx = 0; v.ty = v.ly = 1; ct.addChild(v.root); return v; });
  ct.pivot.set(pw / 2, ph / 2); dragL.addChild(ct);
  // Above everything of the game screen while it moves (the tabs, the HUD).
  canvas.style.zIndex = 5;
  drag = { ct, pipos, pw, ph };
  const small = PC / U;
  if (!calm()) tween(220, k => ct.destroyed || ct.scale.set(sample([[0, { sx: small }], [0.7, { sx: 1.06 }], [1, { sx: 1 }]], k).sx), { ease: EASE.spring, from: true });
  kick();
}
export function dragMove(left, top) { if (drag) { drag.ct.position.set(left - off.x + drag.pw / 2, top - off.y + drag.ph / 2); kick(); } }
function dragEnd(d = drag) {
  if (!d) return;
  d.pipos.forEach(p => p.kill()); d.ct.destroy({ children: true });
  if (d === drag) { drag = null; canvas.style.zIndex = ''; }
  kick();
}
export const dragDrop = () => dragEnd();
// Not placed: it flies back to its area, shrinking, and the piece there bounces.
export function dragBack(i) {
  return new Promise(res => {
    const r = pieceRect(i), d = drag;
    if (!d || !r) { dragEnd(d); return res(); }
    const x0 = d.ct.x, y0 = d.ct.y, x1 = r.left - off.x + r.width / 2, y1 = r.top - off.y + r.height / 2, s0 = d.ct.scale.x, s1 = PC / U;
    tween(240, k => { d.ct.position.set(x0 + (x1 - x0) * k, y0 + (y1 - y0) * k); d.ct.scale.set(s0 + (s1 - s0) * k); }, {
      ease: EASE.out, done: () => {
        dragEnd(d); pieceLift(i, false);
        const pc = pieces[i];
        if (pc && !calm()) tween(320, k => pc.ct.scale.set(sample([[0, { sx: 0.8 }], [0.6, { sx: 1.08 }], [1, {}]], k).sx), { ease: EASE.spring });
        res();
      },
    });
  });
}

// ---------- Eyes and fidgets ----------
// Eyes on the board follow the finger (client coordinates); null: they rest.
export function look(at) {
  views.forEach((p, i) => {
    if (!p || p.obj) return;
    let lx = 0, ly = 0;
    if (at) {
      const c = center(i % N, Math.floor(i / N)), dx = at.x - off.x - c.x, dy = at.y - off.y - c.y, d = Math.hypot(dx, dy) || 1, f = Math.min(1, d / (U * 1.5));
      lx = dx / d * f; ly = dy / d * f;
    }
    p.tx = lx; p.ty = ly;
  });
  kick();
}
// ---------- Confetti ----------
const BURST = ['#ee6b7d', '#f5a04e', '#f2cf4a', '#6cc46a', '#5aaee8', '#ef8fb0'];
function flyBit(g, x, y, frames, ms, delay, ease) {
  g.position.set(x, y); g.visible = !delay; fxL.addChild(g);
  tween(ms, k => { const s = sample(frames, k); g.visible = true; g.position.set(x + s.x, y + s.y); g.scale.set(s.sx, s.sy); g.angle = s.r; g.alpha = s.a; },
    { delay, ease, done: () => g.destroy() });
}
// A cleared block turns into confetti of its own color: flat bits burst out of its square, spin and fall away (canvas coordinates).
function bits(x, y, u, c, n) {
  if (calm()) return;
  for (let k = 0; k < n; k++) {
    const s = rnd(0.5, 0.9) * u / 24 * 11, g = new Graphics(), col = k % 4 === 3 ? '#ffffff' : c;
    (k % 3 === 0 ? g.circle(0, 0, s / 2) : g.roundRect(-s / 2, -s / 2, s, s, 3)).fill(col);
    const a = (k / n) * Math.PI * 2 + rnd(-0.4, 0.4), v = rnd(0.7, 1.3) * u, bx = Math.cos(a) * v, by = Math.sin(a) * v - u * 0.4, spin = rnd(-360, 360);
    flyBit(g, x, y, [[0, { sx: 0.4, sy: 0.4 }], [0.4, { x: bx, y: by, r: spin * 0.5 }], [1, { x: bx * 1.2, y: by + u * 1.1, sx: 0.8, sy: 0.8, r: spin, a: 0 }]], rnd(650, 900), 0, EASE.bits);
  }
}
// Sticker confetti: little stickers burst out of a point (client coordinates), then flutter down like paper and fade.
export function burst(cx, cy, n = 28, spread = 1) {
  if (calm()) return;
  const x = cx - off.x, y = cy - off.y;
  for (let k = 0; k < n; k++) {
    const kind = ['sq', 'sq', 'dot', 'star', 'face'][k % 5], c = BURST[k % BURST.length], g = new Graphics();
    if (kind === 'sq') g.roundRect(-5.5, -5.5, 11, 11, 3).fill(c);
    else if (kind === 'dot') g.circle(0, 0, 5.5).fill(c);
    else if (kind === 'star') g.poly(pts(-7.5, -7.5, 15, 15, STAR)).fill(c);
    else g.roundRect(-7.5, -7.5, 15, 15, 4.5).fill(c).circle(-2.2, -0.8, 1.4).fill(PUPIL).circle(2.2, -0.8, 1.4).fill(PUPIL);
    const a = rnd(-Math.PI * 0.95, -Math.PI * 0.05), v = rnd(110, 240) * spread, bx = Math.cos(a) * v, by = Math.sin(a) * v;
    const fall = rnd(140, 260), sway = rnd(-40, 40), spin = rnd(-540, 540), s = rnd(0.7, 1.25);
    flyBit(g, x, y, [[0, { sx: s * 0.6, sy: s * 0.6 }], [0.3, { x: bx, y: by, sx: s, sy: s, r: spin * 0.4 }],
      [0.7, { x: bx + sway, y: by + fall * 0.6, sx: s, sy: s * 0.5, r: spin * 0.7 }], [1, { x: bx - sway, y: by + fall, sx: s * 0.9, sy: s * 0.9, r: spin, a: 0 }]],
    rnd(1300, 1800), k * 8, EASE.out);
  }
}

// ---------- Frames ----------
// Drawn only while something moves; a still board costs nothing.
let raf = 0;
function kick() { if (!raf) raf = requestAnimationFrame(frame); }
function frame(now) {
  raf = 0;
  if (game.classList.contains('hide')) return;
  let live = false;
  for (const t of tweens) {
    const k = (now - t.t0) / t.ms;
    if (k < 0) { live = true; continue; }
    // One that breaks (what it moved was taken away) is dropped; it never stops the board from drawing.
    try { t.fn(t.ease(Math.min(1, k))); if (k >= 1) { tweens.delete(t); t.done?.(); } else live = true; }
    catch (e) { tweens.delete(t); reportError(e); }
  }
  for (const p of [...alive]) if (p.update(now)) live = true;
  if (targets.length && !calm()) { drawSlots(now); live = true; }
  renderer.render(root);
  if (live) kick();
}
export const redraw = kick;
