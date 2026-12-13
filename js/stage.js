// The board, the tray, the piece being dragged and the board's confetti, drawn on one WebGL canvas (PixiJS).
// To Safari one canvas is one layer however much moves on it: as page elements, every pipo was half a dozen boxes, a full
// board hundreds of GPU layers, and the iPhone ran out of memory and reloaded the page.
// The page keeps invisible slots and tray areas: they hold the layout, take the touches and are measured from here.
import { autoDetectRenderer, Assets, Container, FillPattern, Graphics, ColorMatrixFilter, Matrix, Text } from '../vendor/pixi.min.mjs';
import { N } from './engine.js';
import { sfx } from './fx.js';
import { CLIP, GOO, GOO_BACK, GOO_FRONT, GOO_STREAKS, GOO_SPOT, GOO_SPOT_STREAK, gooLike, crumpled, folds, PICTURE_ART } from './art.js';

const game = document.getElementById('game'), canvas = document.getElementById('stage');
const renderer = await autoDetectRenderer({ canvas, preference: 'webgl', backgroundAlpha: 0, antialias: devicePixelRatio < 2,
  resolution: Math.min(devicePixelRatio || 1, 3), autoDensity: true, width: innerWidth, height: innerHeight });

const PUPIL = '#2b3140', FG = '#3a4150', SLOT = '#e7eaef', SLOT2 = '#eef0f4', GOLD = '#f6c445';
// Diurex: the board's is clear bluish; the one on taped pipos and crates, yellow.
const TAPE = { color: '#dbe8f5', alpha: 0.72 }, YTAPE = { color: '#f4dc8c', alpha: 0.72 };
// Materials (baked by npm run icons, tiles at 2x): the board's and the tray's white paper has its fibers, clear tape its
// frosted haze. Pipos are vinyl stickers: smooth, no texture.
const pattern = tex => { const p = new FillPattern(tex, 'repeat'); p.setTransform(new Matrix().scale(0.5, 0.5)); return p; };
const [PAPER, FROST] = (await Promise.all(['img/paper.png', 'img/tape.png'].map(u => Assets.load(u)))).map(pattern);
// Glue (Mancha de pegamento, Jefe Pegamento): a pale yellow goo you can see through, and its drops a little deeper.
const GLUE = GOO.color, GLUE_DROP = GOO.shade;
// Entrega postal: the Pipo Cartero in a periwinkle of its own (no color of the five), his navy cap; the mailbox red.
const MAIL = '#93a6e0', CAP = '#3f4d7e', MAILBOX = '#e8676b';
// Calcar: the figure's tint and dashes.
const TRACE = '#8fb0dc';
const STEAM_SHADE = '#b9c4d8';
let quick = false;
const calm = () => quick || matchMedia('(prefers-reduced-motion: reduce)').matches;
// PipoLab's «skip animations»: everything plays as with reduced motion.
export const setQuick = on => { quick = on; };
const pick = a => a[Math.floor(Math.random() * a.length)];
const rnd = (a, b) => a + Math.random() * (b - a);

// ---------- Colors ----------
let PAL = {};
export const usePalette = p => { PAL = p; };
const color = c => PAL[c] || c;
// Camaleón negro: a soft ink black, not pure black, so it sits with the pastels (its face reads in white eyes).
const BLACK = '#3a4150';
// Pipo Espejo: silver, with a lighter edge once it copied. Jefe Tinta's ink: a deep ink blue (its face in white).
const MIRROR = '#dde3eb', MIRROR_EDGE = '#c3ccd8', BLOT = '#4a4870', BLOT_DEEP = '#36345a';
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
  if (cell.crate || cell.blob || cell.strip) return cell;
  // Babies look up wide-eyed; moms smile with their mouth open.
  if (cell.baby) cell.face ??= '';
  if (cell.mom != null) cell.face ??= 'f-grin';
  if (cell.rainbow) cell.face ??= 'f-happy';
  if (cell.black) cell.face ??= 'f-o';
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
// A square of tape, its top and bottom edges torn in a zigzag.
const TORN = [...Array(13).keys()].map(i => [i / 12, i % 2 ? 0 : 0.05]).concat([...Array(13).keys()].map(i => [1 - i / 12, i % 2 ? 1 : 0.95]));
const GLINT = [0.5, 0, 0.62, 0.38, 1, 0.5, 0.62, 0.62, 0.5, 1, 0.38, 0.62, 0, 0.5, 0.38, 0.38];
// A flat block with the faint inset shadow along its bottom.
function block(g, u, c, r = 0.2) {
  g.roundRect(0, 0, u, u, r * u).fill(mix(c, '#000000', 0.89));
  return g.roundRect(0, 0, u, u - 0.07 * u, r * u).fill(c);
}
// Glue (Mau's picture, shapes in art.js): ellipses in a 100 box, scaled to s and moved to x, y; streaks as curves.
function ovals(g, list, fill, x, y, s, dy = 0) {
  for (const [cx, cy, rx, ry] of list) g.ellipse(x + cx * s / 100, y + (cy + dy) * s / 100, rx * s / 100, ry * s / 100).fill(fill);
  return g;
}
function streaks(g, list, x, y, s, w) {
  for (const [a, b, c, d, e, f] of list) g.moveTo(x + a * s / 100, y + b * s / 100).quadraticCurveTo(x + c * s / 100, y + d * s / 100, x + e * s / 100, y + f * s / 100);
  return g.stroke({ width: w * s / 100, color: GOO.light, cap: 'round' });
}
// A stuck pipo: the goo behind it, wider than it, and the wavy band over its bottom. Pivots at its foot, to stretch.
function goo(u, front, v = 0) {
  // (The band has a hard shade along its top, so it stands out on a yellow pipo too.)
  const g = front ? streaks(ovals(ovals(new Graphics(), gooLike(GOO_FRONT, v), GLUE_DROP, 0, 0, u, -4), gooLike(GOO_FRONT, v), GLUE, 0, 0, u), gooLike(GOO_STREAKS, v, true), 0, 0, u, 5)
    : ovals(new Graphics(), gooLike(GOO_BACK, v), GLUE, 0, 0, u);
  g.pivot.set(0.5 * u, 0.9 * u); g.position.set(0.5 * u, 0.9 * u);
  return g;
}
// Pipo Arrugado: its body folded, a notch where each fold meets the edge, the facets shaded and lit (shapes in art.js).
function crumpledBlock(u, c, which) {
  const g = new Graphics().poly(crumpled(u, u, which)).fill(mix(c, '#000000', 0.89)).poly(crumpled(u, 0.93 * u, which)).fill(c);
  for (const [p, t] of folds(u, 0.93 * u, which)) g.poly(p).fill(t > 0 ? mix(c, '#ffffff', 0.6) : mix(c, '#000000', t < -1 ? 0.74 : 0.84));
  return g;
}
// Pipo Espejo: two bands of light across it, a wide one and a thin one, still (no shine going round: Mau's rule).
function reflection(u) {
  const ct = new Container(), clip = new Graphics().roundRect(0, 0, u, 0.93 * u, 0.2 * u).fill('#fff'), g = new Graphics();
  g.poly([0.12 * u, -0.1 * u, 0.42 * u, -0.1 * u, -0.1 * u, 0.42 * u, -0.1 * u, 0.12 * u]).fill({ color: '#ffffff', alpha: 0.75 });
  g.poly([0.52 * u, -0.1 * u, 0.6 * u, -0.1 * u, -0.1 * u, 0.6 * u, -0.1 * u, 0.52 * u]).fill({ color: '#ffffff', alpha: 0.75 });
  g.poly([1.1 * u, 0.56 * u, 1.1 * u, 0.7 * u, 0.66 * u, 1.1 * u, 0.52 * u, 1.1 * u]).fill({ color: MIRROR_EDGE, alpha: 0.8 });
  ct.addChild(clip, g); g.mask = clip;
  return ct;
}
// Ink over a pipo: a deeper band along its top with drips hanging from it, a little different on each square (v).
function inkDrips(u, v = 0) {
  const g = new Graphics(), drips = [[0.2, 0.3], [0.5, 0.42], [0.78, 0.24], [0.36, 0.2]].map(([x, h], k) => [(x + (k === v ? 0.06 : 0)) * u, h * u]);
  box(g, 0, 0, u, 0.2 * u, [[0.2 * u, 0.2 * u], [0.2 * u, 0.2 * u], [0, 0], [0, 0]]).fill(BLOT_DEEP);
  for (const [x, h] of drips) g.roundRect(x - 0.05 * u, 0.1 * u, 0.1 * u, h, 0.05 * u).fill(BLOT_DEEP).circle(x, 0.1 * u + h, 0.065 * u).fill(BLOT_DEEP);
  g.circle(0.84 * u, 0.12 * u, 0.04 * u).fill({ color: '#ffffff', alpha: 0.35 });
  return g;
}
// ---------- The pipo ----------
const alive = new Set();
let crowded = false;
class Pipo {
  constructor(cell, u, at = 0) {
    this.cell = cell; this.u = u; this.v = (at * 7 + (at >> 2)) % 4; this.obj = !!(cell.crate || cell.blob || cell.strip || cell.fold);
    this.root = new Container(); this.root.pivot.set(u / 2, u * 0.9);
    this.bx = this.by = 0; this.lx = this.ly = this.tx = this.ty = 0;
    this.m = null; this.rest = REST; this.phase = Math.random() * 9000; this.wow = this.will = this.happy = this.scared = false;
    this.unders = []; this.tapes = [];
    this.build(); alive.add(this);
  }
  build() {
    const { u, cell, root } = this;
    if (this.obj) { root.addChild(cell.blob ? blob(u) : cell.strip ? maskTape(u, cell) : cell.fold ? bellows() : crate(u)); return; }
    const c = this.color = cell.tint ? cell.tint : cell.rainbow ? RAINBOW[5] : cell.old ? mix(color(cell.shade), '#b9bfca', 0.4) : cell.tape ? mix(color(cell.c), '#f6f2e8', 0.55)
      : cell.baby ? mix(color(cell.c), '#ffffff', 0.55) : cell.black ? BLACK : cell.mail ? MAIL : cell.mirror ? MIRROR : cell.blot ? BLOT : cell.shadow ? SHADOW : color(cell.c);
    // Layered: the deeper sticker peeks out further.
    this.unders = (cell.layers || []).map((lc, k) => {
      const ct = new Container(), g = block(new Graphics(), u, color(lc));
      g.position.set(-u / 2, -u / 2); ct.addChild(g);
      ct.position.set(u / 2 + (k ? 0.2 : 0.11) * u, u / 2 + (k ? 0.17 : 0.09) * u); ct.angle = k ? 16 : 8;
      return ct;
    }).reverse();
    for (const u of this.unders) root.addChild(u);
    if (cell.gum) root.addChild(new Graphics().roundRect(-0.06 * u, -0.06 * u, 1.12 * u, 1.12 * u, 0.26 * u).fill('#f59cc4'));
    // Stuck: the goo spreads out from under it, with a couple of drips and drops around (it stretches and snaps when it goes).
    if (cell.glue) { this.glueG = goo(u, false, this.v); root.addChild(this.glueG); }
    const body = new Container();
    // Tape (dropped by the roll): a flat square of tinted clear tape, its top and bottom edges torn.
    body.addChild(cell.tape ? new Graphics().poly(TORN.flatMap(([x, y]) => [x * u, y * u])).fill({ color: c, alpha: 0.92 })
      : cell.rainbow ? rainbow(u) : cell.die ? embroidered(u, c) : cell.crease ? crumpledBlock(u, c, cell.crease) : block(new Graphics(), u, c));
    if (cell.gift) body.addChild(ribbon(u, cell.c));
    // Pipo Espejo: a still reflection across it; copied, a thin silver edge stays. Inked: drips run down from its top.
    if (cell.mirror) body.addChild(reflection(u));
    if (cell.mirrored) body.addChild(new Graphics().roundRect(0.04 * u, 0.04 * u, 0.92 * u, 0.85 * u, 0.17 * u).stroke({ width: 0.075 * u, color: MIRROR_EDGE }));
    if (cell.blot) body.addChild(inkDrips(u, this.v));
    // Crowded board: they sweat.
    this.sweat = new Graphics().circle(0.07 * u, 0.13 * u, 0.11 * u).fill('#8fd3f5').poly([0.07 * u, -0.06 * u, -0.035 * u, 0.09 * u, 0.175 * u, 0.09 * u]).fill('#8fd3f5');
    this.sweat.visible = crowded; body.addChild(this.sweat);
    // Star: a flat gold star in place of its face, split in a light half and a darker one like the medals (deeper on a
    // yellow pipo), over a hard shadow of its own a little below, so it never melts into the pipo.
    if (cell.star) {
      const [lt, dk] = cell.c === 'y' ? ['#f5b335', '#e0962a'] : [GOLD, '#e3a52f'], at = (dy = 0) => pts(0.17 * u, 0.12 * u + dy, 0.66 * u, 0.66 * u, STAR);
      body.addChild(new Graphics().poly(at(0.06 * u)).fill(mix(c, '#000000', 0.7)).poly(at()).fill(lt).poly(at().slice(0, 12)).fill(dk));
    }
    // Holo and star: a flat band of light sweeps across it.
    if (cell.holo || cell.star) {
      const clip = new Graphics().roundRect(0, 0, u, u, 0.2 * u).fill('#fff');
      // (A star shines softer than a holo: it is a goal, not a bonus.)
      this.band = new Graphics().rect(-0.2 * u, -0.6 * u, (cell.star ? 0.28 : 0.4) * u, 1.2 * u).fill({ color: '#ffffff', alpha: cell.star ? 0.3 : 0.55 });
      this.band.skew.x = -0.36; this.band.y = u / 2; this.band.x = -0.4 * u;
      // A star shines only now and then (every 9 to 15 seconds), so it does not pull the eye all the time.
      if (cell.star) this.shineAt = performance.now() + rnd(9000, 15000);
      const ct = new Container(); ct.addChild(clip, this.band); this.band.mask = clip; body.addChild(ct);
    }
    if (cell.acc) { this.ext = accBody(u, c, cell); body.addChild(this.ext); }
    root.addChild(body); this.body = body;
    this.glints = [];
    const glint = (k = 0.22) => { const g = new Graphics().poly(pts(-k / 2 * u, -k / 2 * u, k * u, k * u, GLINT)).fill('#fff'); g.position.set(0.81 * u, 0.17 * u); g.ph = 0; root.addChild(g); this.glints.push(g); };
    // A star has no face, just the holo's shine and twinkle.
    if (cell.star) {
      this.eyes = []; this.lids = []; this.mouth = null;
      glint(0.16);
      if (cell.arrow) root.addChild(arrow(u, cell.arrow, c));
      return;
    }
    this.eyes = [0, 1].map(() => { const e = new Container(); e.white = new Graphics(); e.pupil = new Graphics(); e.addChild(e.white, e.pupil); root.addChild(e); return e; });
    this.mouth = new Graphics(); root.addChild(this.mouth);
    if (cell.gum) { this.bub = new Graphics().circle(0, 0, 0.17 * u).fill('#f7a9cc'); this.bub.position.set(0.5 * u, 0.75 * u); root.addChild(this.bub); }
    this.lids = [0, 1].map(() => { const g = new Graphics(); root.addChild(g); return g; });
    // (Its twinkle goes over the lids.)
    if (cell.holo) glint();
    if (cell.glue) { this.glueF = goo(u, true, this.v); root.addChild(this.glueF); }
    if (cell.baby) root.addChild(pacifier(u, color(cell.c)));
    if (cell.mom != null) root.addChild(bow(u, color(cell.c)));
    if (cell.painter) root.addChild(beret(u));
    if (cell.arrow) root.addChild(arrow(u, cell.arrow, c));
    if (cell.rush) root.addChild(rushTag(u, cell.rush, c, cell));
    if (cell.magnet != null) root.addChild(magnetTag(u));
    if (cell.asleep) root.addChild(zzz(u));
    if (cell.marked) root.addChild(rubMark(u));
    if (cell.mail) root.addChild(postCap(u), letter(u));
    if (cell.blown) root.addChild(gustMark(u, c));
    if (cell.snip) root.addChild(claws(u, c));
    // A broche: drawn by the second of the two (it is drawn over the first), across the gap between them.
    if (cell.clip && cell.clip[0] + cell.clip[1] < 0) root.addChild(clipOn(u, cell.clip));
    // Taped: two strips crossed over it (one per line it still needs).
    this.tapes = Array.from({ length: cell.old ? Math.min(2, cell.old) : 0 }, (_, k) => {
      const ct = new Container(), g = new Graphics().rect(-0.59 * u, -0.11 * u, 1.18 * u, 0.22 * u).fill(YTAPE).rect(-0.59 * u, -0.11 * u, 1.18 * u, 0.22 * u).fill(FROST);
      ct.addChild(g); ct.g = g; ct.position.set(u / 2, u / 2); ct.angle = k ? -32 : 32; root.addChild(ct);
      return ct;
    });
    this.drawFace();
  }
  // Eyes, lids and mouth for its face and its mood (surprised, excited, scared).
  drawFace() {
    if (this.obj || this.cell.star) return;
    const { u } = this, f = this.cell.face || '', wow = this.wow;
    const ew = (wow ? 0.32 : 0.3) * u, eh = (wow ? 0.38 : 0.34) * u, et = (wow ? 0.26 : 0.28) * u, el = (wow ? 0.12 : 0.13) * u;
    this.ew = ew; this.eh = eh;
    // Dormilón: closed eyes (two arcs that hang down) and a small round mouth, whatever its mood.
    if (this.cell.asleep) {
      const sw = 0.045 * u;
      this.eyes.forEach((e, i) => {
        e.position.set(i ? u - 0.13 * u - 0.15 * u : 0.13 * u + 0.15 * u, 0.44 * u); e.white.clear(); e.pupil.clear(); e.arc = true;
        half(e.white, 0, 0, 0.1 * u, 0.08 * u, true).stroke({ width: sw, color: PUPIL, cap: 'round' });
      });
      this.lids.forEach((g, i) => { g.clear(); this.eyes[i].mask = null; });
      this.mouth.clear().ellipse(0.5 * u, 0.72 * u, 0.045 * u, 0.055 * u).fill(PUPIL);
      return;
    }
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
      e.pupil.scale.set(this.scared || this.cell.marked ? 0.55 : 1);
    });
    this.lids.forEach((g, i) => {
      g.clear(); this.eyes[i].mask = null;
      if (f !== 'f-angry' && f !== 'f-sleepy') return;
      const h = (f === 'f-sleepy' ? 0.18 : 0.16) * u, top = (f === 'f-sleepy' ? 0.26 : 0.22) * u;
      g.position.set(i ? u - 0.11 * u - 0.17 * u : 0.11 * u + 0.17 * u, top + h / 2); g.angle = f === 'f-angry' ? (i ? -16 : 16) : 0;
      // On a holo the lid is not painted (it would cover the band of light): it is a mask that cuts the top of its eye
      // off. Only there, since every mask costs the iPhone a draw call of its own.
      if (this.band && !this.cell.star) { g.rect(-0.3 * u, h / 2, 0.6 * u, 0.6 * u).fill('#fff'); this.eyes[i].mask = g; }
      else g.rect(-0.17 * u, -h / 2, 0.34 * u, h).fill(this.color);
    });
    const m = this.mouth.clear(), sw = 0.035 * u, ink = this.cell.black || this.cell.blot ? '#ffffff' : PUPIL;
    if (this.cell.gum || this.cell.baby) return;
    const grin = () => box(m, 0.41 * u, 0.66 * u, 0.18 * u, 0.13 * u, [[0.054 * u, 0.039 * u], [0.054 * u, 0.039 * u], [0.09 * u, 0.065 * u], [0.09 * u, 0.065 * u]]).fill(ink);
    const ring = () => m.ellipse(0.5 * u, 0.73 * u, 0.06 * u - sw / 2, 0.06 * u - sw / 2).stroke({ width: sw, color: ink });
    if (this.will || f === 'f-grin' || f === 'f-happy') grin();
    else if (f === 'f-o' || wow) ring();
    else if (this.scared) half(m, 0.5 * u, 0.78 * u, 0.06 * u - sw / 2, 0.07 * u - sw / 2, false).stroke({ width: sw, color: ink, cap: 'round' });
    else if (this.happy) grin();
    else {
      half(m, 0.5 * u, 0.68 * u, 0.06 * u - sw / 2, 0.07 * u - sw / 2, true).stroke({ width: sw, color: ink, cap: 'round' });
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
      if (this.shineAt) {
        // The star: one sweep of light and one twinkle, then still until the next one.
        let k = (now - this.shineAt) / 1000;
        if (k >= 1) { this.shineAt = now + rnd(9000, 15000); k = -1; }
        if (k < 0) { this.band.x = -0.4 * this.u; nextShine = Math.min(nextShine, this.shineAt); for (const g of this.glints) { g.scale.set(0.6); g.angle = 0; g.alpha = 0.8; } }
        else {
          this.band.x = this.u * (-0.4 + 1.8 * EASE.inOut(k)); live = true;
          const s = Math.sin(Math.PI * k);
          for (const g of this.glints) { g.scale.set(0.6 + 0.5 * s); g.angle = 45 * s; g.alpha = 0.8 + 0.2 * s; }
        }
      } else {
        if (this.band) { const k = (t % 2200) / 2200; this.band.x = this.u * (-0.4 + 1.8 * EASE.inOut(Math.max(0, Math.min(1, (k - 0.3) / 0.4)))); live = true; }
        for (const g of this.glints) { const s = 0.5 - 0.5 * Math.cos(2 * Math.PI * ((t + g.ph) % 1600) / 1600); g.scale.set(0.4 + 0.6 * s); g.angle = 45 * s; g.alpha = 0.5 + 0.5 * s; live = true; }
      }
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
  // Stamped by a seal on the paper under it: the face goes and the seal takes its place, big, in a deep tone of its
  // own color (white on the Camaleón negro).
  sealed(on) {
    if (!!this.sealG === on || this.obj || this.cell.big) return;
    for (const e of [...this.eyes, ...this.lids, this.mouth]) if (e) e.visible = !on;
    if (!on) { this.sealG.destroy(); this.sealG = null; return; }
    const u = this.u, ink = this.cell.black ? '#ffffff' : mix(this.color, '#2b1a20', 0.55);
    this.sealG = seal(new Graphics(), 0.4 * u, 0.48 * u, 0.26 * u, true, 1, ink);
    this.root.addChild(this.sealG);
  }
  // On a stain of the paper: the ink is part of its skin now (Mau, 10 dic 2026): blots of lilac under its face, cut to
  // its shape, a different one on each square (seed), with a splat when it lands on it.
  stained(on, seed = 0, fresh = true) {
    if (!!this.stainG === on || this.obj || this.cell.big) return;
    if (!on) { this.stainG.destroy({ children: true }); this.stainG = null; return; }
    const u = this.u, ct = this.stainG = new Container(), mask = new Graphics().roundRect(0, 0, u, u - 0.07 * u, 0.2 * u).fill('#ffffff');
    const g = skinInk(new Graphics(), u, mix(STAIN_INK, this.color, 0.78), seed);
    ct.addChild(mask, g); g.mask = mask; this.body.addChild(ct);
    if (calm() || !fresh) return;
    g.pivot.set(g.cx, g.cy); g.position.set(g.cx, g.cy);
    tween(340, k => { if (!g.destroyed) { g.scale.set(k); kick(); } }, { ease: EASE.spring, from: true });
    setTimeout(() => { if (!g.destroyed) { const p = g.getGlobalPosition(); bits(p.x, p.y, 0.6 * u, STAIN_INK, 4); } }, 60);
  }
  kill() { alive.delete(this); this.root.destroy({ children: true }); }
}
// Ink, a little different each time: a seeded random (the same square, the same stain).
function seeded(n) {
  let a = (n * 2654435761) >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), a | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
// A soft irregular blot around (cx, cy), r its size.
function inkBlob(g, cx, cy, r, rnd) {
  const p1 = rnd() * 6.28, p2 = rnd() * 6.28, k1 = 0.1 + 0.1 * rnd(), k2 = 0.06 + 0.08 * rnd(), pts = [];
  for (let j = 0; j < 30; j++) { const a = j / 30 * 2 * Math.PI, q = r * (1 + k1 * Math.sin(3 * a + p1) + k2 * Math.sin(5 * a + p2)); pts.push(cx + Math.cos(a) * q, cy + Math.sin(a) * q * 0.9); }
  return g.poly(pts);
}
// A stain on the paper (Mau's picture): a pale halo, a deeper blot inside and a few drops around, in a square s wide.
function stainMark(g, x, y, s, seed) {
  const rnd = seeded(seed + 7), cx = x + s * (0.44 + 0.12 * rnd()), cy = y + s * (0.44 + 0.12 * rnd());
  inkBlob(g, cx, cy, 0.3 * s, rnd).fill(STAIN_HALO);
  inkBlob(g, cx + 0.03 * s, cy, 0.19 * s, rnd).fill(STAIN);
  for (let j = 0, n = 4 + Math.floor(rnd() * 3); j < n; j++) {
    const a = rnd() * 6.28, d = s * (0.3 + 0.1 * rnd());
    g.circle(cx + Math.cos(a) * d, cy + Math.sin(a) * d, s * (0.02 + 0.03 * rnd())).fill(j % 2 ? STAIN_HALO : STAIN);
  }
  return g;
}
// The ink on a pipo's skin: a big blot from one of its edges (cut by its shape) and a few drops near it.
function skinInk(g, u, c, seed) {
  const rnd = seeded(seed + 3), [fx, fy] = [[0.84, 0.84], [0.16, 0.86], [0.9, 0.5], [0.55, 0.95], [0.1, 0.55]][Math.floor(rnd() * 5)];
  const cx = fx * u, cy = fy * u;
  inkBlob(g, cx, cy, (0.26 + 0.08 * rnd()) * u, rnd).fill(c);
  for (let j = 0, n = 2 + Math.floor(rnd() * 3); j < n; j++) {
    const a = rnd() * 6.28, d = u * (0.3 + 0.1 * rnd());
    g.circle(cx + Math.cos(a) * d, cy + Math.sin(a) * d, u * (0.025 + 0.025 * rnd())).fill(c);
  }
  g.cx = cx; g.cy = cy;
  return g;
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
// A round white badge on its top right corner (arrows, rush), over a hard shadow in the pipo's own deep tone, so it reads
// on the white board and on the pipo. Returns it and its center.
function badge(u, c, left = false) {
  const d = 0.44 * u, cx = (left === 'bottom' ? 0.5 : left ? 0.14 : 0.86) * u, cy = (left === 'bottom' ? 0.74 : 0.12) * u;
  const g = new Graphics().circle(cx, cy + 0.06 * u, d / 2).fill(mix(c, '#2b3140', 0.55)).circle(cx, cy, d / 2).fill('#ffffff');
  return { g, cx, cy, d };
}
function arrow(u, dir, c) {
  const { g, cx, cy, d } = badge(u, c), w = 0.28 * d, h = 0.4 * d, k = 0.06 * d;
  if (dir === 'h') g.poly([cx - k, cy - h / 2, cx - k - w, cy, cx - k, cy + h / 2]).fill(FG).poly([cx + k, cy - h / 2, cx + k + w, cy, cx + k, cy + h / 2]).fill(FG);
  else g.poly([cx - h / 2, cy - k, cx, cy - k - w, cx + h / 2, cy - k]).fill(FG).poly([cx - h / 2, cy + k, cx, cy + k + w, cx + h / 2, cy + k]).fill(FG);
  return g;
}
// Don Borrón's mark: the pipo is already half rubbed out (he rubs it out when his count runs out). Its top right corner
// is bleached, three eraser strokes cross it, a few pink crumbs sit at its foot, and it looks scared (drawFace).
function rubMark(u) {
  const ct = new Container(), mask = new Graphics().roundRect(0, 0, u, u, 0.2 * u).fill('#fff'), g = new Graphics();
  g.poly([0.38 * u, 0, u, 0, u, 0.62 * u]).fill({ color: '#ffffff', alpha: 0.5 });
  for (const [x, y, k] of [[0.5, 0.08, 1], [0.62, 0.2, 0.9], [0.76, 0.34, 0.7]]) {
    const L = 0.5 * k * u, dx = L * 0.7, dy = L * 0.7, z = 0.05 * u;
    g.moveTo(x * u, y * u).lineTo(x * u + dx * 0.33 + z, y * u + dy * 0.33 - z).lineTo(x * u + dx * 0.66 - z, y * u + dy * 0.66 + z).lineTo(x * u + dx, y * u + dy);
  }
  g.stroke({ width: 0.07 * u, color: '#ffffff', alpha: 0.75, cap: 'round', join: 'round' });
  g.mask = mask; ct.addChild(mask, g);
  ct.addChild(new Graphics().circle(0.9 * u, 1.02 * u, 0.045 * u).circle(1.02 * u, 0.94 * u, 0.035 * u).circle(0.78 * u, 1.05 * u, 0.03 * u).fill('#f29bb0'));
  return ct;
}
// Pipo Cangrejo (Mau, 10 dic 2026; it was the Pipo Tijeras): two pink crab claws down at its bottom corners, like a
// crab's hands, inside the pipo, open up and out, each on a short arm from its middle, over a hard shade in its deep
// tone (up on its head they read as eyebrows or braids).
const CRAB = '#e8707f', CRAB_ARM = '#c9566b';
function claws(u, c) {
  const g = new Graphics(), shade = mix(c, '#2b3140', 0.55), fill = c === color('r') ? '#f6a7b2' : CRAB;
  for (const s of [-1, 1]) g.moveTo(0.5 + s * 0.12, 0.86).lineTo(0.5 + s * 0.27, 0.8);
  g.stroke({ width: 0.08, color: CRAB_ARM, cap: 'round' });
  for (const [x, a] of [[0.19, -2.25], [0.81, -0.89]]) { claw(g, x, 0.76, 0.16, a, 0.6, shade); claw(g, x, 0.73, 0.16, a, 0.6, fill); }
  g.scale.set(u);
  return g;
}
// One claw: a round pincer with its V open towards angle a (half: half the V's opening; near 0, shut).
function claw(g, cx, cy, r, a, half, c) {
  const p = [cx + Math.cos(a) * 0.12 * r, cy + Math.sin(a) * 0.12 * r];
  for (let t = 0; t <= 18; t++) { const b = a + half + (2 * Math.PI - 2 * half) * t / 18; p.push(cx + Math.cos(b) * r, cy + Math.sin(b) * r); }
  return g.poly(p).fill(c);
}
// Bordado (Mau, 10 dic 2026; it was the Troquel): it looks embroidered, clean: fine light lines across it like satin
// stitch and a running stitch round its edge in its strong tone. A closed square is the same in grey (paperSlot).
function stripes(g, x, y, s, c, alpha = 1) {
  const m = 0.14 * s, w = s - 2 * m;
  for (let t = w / 6; t < 2 * w; t += w / 6) g.moveTo(x + m + Math.min(t, w), y + m + Math.max(0, t - w)).lineTo(x + m + Math.max(0, t - w), y + m + Math.min(t, w));
  return g.stroke({ width: 0.035 * s, color: c, alpha, cap: 'round' });
}
function stitches(g, x, y, s, c) {
  const a = 0.11 * s, b = 0.89 * s, n = 4, L = (b - a) / n, w = 0.065 * s, l = L * 0.58;
  for (let k = 0; k < n; k++) {
    const t = a + k * L + (L - l) / 2;
    g.roundRect(x + t, y + a - w / 2, l, w, w / 2).roundRect(x + t, y + b - w / 2, l, w, w / 2).roundRect(x + a - w / 2, y + t, w, l, w / 2).roundRect(x + b - w / 2, y + t, w, l, w / 2);
  }
  return g.fill(c);
}
function embroidered(u, c) {
  const g = block(new Graphics(), u, c);
  stripes(g, 0, 0, u, '#ffffff', 0.28);
  return stitches(g, 0, 0, u, mix(c, '#000000', 0.62));
}
// A broche: a binder clip on the seam to its partner (dx, dy: where that one is; CLIP in art.js, the same as the cards').
function clipOn(u, [dx, dy]) {
  const p = a => a.map(v => v * u), w = CLIP.wire * u, r = 0.03 * u;
  const g = new Graphics()
    .poly(p(CLIP.back), false).stroke({ width: w, color: CLIP.backC, join: 'round', cap: 'round' })
    .poly(p(CLIP.front), false).stroke({ width: w, color: CLIP.frontC, join: 'round', cap: 'round' });
  const body = (dy0, c) => g.poly(p(CLIP.body).map((v, k) => k % 2 ? v + dy0 : v)).fill(c).stroke({ width: r, color: c, join: 'round' });
  body(0.04 * u, CLIP.shade); body(0, CLIP.fill);
  const [x1, y1, x2, y2] = p(CLIP.line);
  g.moveTo(x1, y1).lineTo(x2, y2).stroke({ width: r, color: CLIP.lineC, cap: 'round' });
  g.position.set(dx ? -GAP / 2 : u / 2, dy ? -GAP / 2 : CLIP.at * u);
  if (dy) g.angle = 90;
  return g;
}
// A seal: a postmark in rose ink, a little crooked: two rings, a star in the middle and, beside it (waves), the three
// wavy cancel lines that run off to its right.
const INK = '#d9798b';
function seal(g, cx, cy, r, waves = false, alpha = 1, color = INK) {
  const ink = { color, alpha }, rot = -0.26, P = (x, y) => [cx + x * Math.cos(rot) - y * Math.sin(rot), cy + x * Math.sin(rot) + y * Math.cos(rot)];
  g.circle(cx, cy, r).stroke({ width: 0.2 * r, ...ink }).circle(cx, cy, 0.64 * r).stroke({ width: 0.1 * r, ...ink });
  const star = []; for (let k = 0; k < STAR.length; k += 2) star.push(...P((STAR[k] - 0.5) * 0.8 * r, (STAR[k + 1] - 0.5) * 0.8 * r));
  g.poly(star).fill(ink);
  if (waves) for (const k of [-0.5, 0, 0.5]) {
    const pts = []; for (let t = 0; t <= 8; t++) pts.push(...P(1.2 * r + t * 0.1 * r, k * r + Math.sin(t * Math.PI / 2) * 0.12 * r));
    g.poly(pts, false).stroke({ width: 0.15 * r, cap: 'round', join: 'round', ...ink });
  }
  return g;
}
// Rush: its count in the badge; the number turns red when it is about to run out.
const HOT = '#d96262'; // --hot in game.css
const MAG = '#e3576c', SHADOW = '#9e97ba', MAG_BODY = '#565d6e', MAG_SHADE = '#3f4553', MAG_BAR = '#dde1e7', FIELD = '#9fb0c2'; // Pipo Imán's horseshoe; Jefe Sombra's pipos
// Dormilón: two small z's in its top right corner (inside it: white on the board's grey would get lost), still (they do not float: nothing moves on its own).
function zzz(u) {
  const g = new Graphics(), z = (x, y, k) => g.moveTo(x, y).lineTo(x + k, y).lineTo(x, y + k).lineTo(x + k, y + k);
  z(0.56 * u, 0.15 * u, 0.12 * u); z(0.76 * u, 0.07 * u, 0.1 * u);
  return g.stroke({ width: 0.05 * u, color: '#ffffff', cap: 'round', join: 'round' });
}
// Prisa avanzada (cell: rushc, rushChain, rushPrize): de color, a thick ring of its color round the badge; con premio,
// a gold one; en cadena, a ring of beads, like a little chain round it.
// Prisa (Mau, 11 dic 2026): its count at its bottom middle, held up by its two little hands.
function rushTag(u, n, c, cell = {}) {
  const low = n <= 2, { g, cx, cy, d } = badge(u, c, 'bottom'), r = d / 2;
  // Each kind its own badge (Mau: with the rings they all looked alike). De color: filled with a deep tone of its color,
  // a drop of paint on top, white number. Con premio: gold inside a white ring (it reads on a yellow pipo too), a
  // sparkle, dark number. En cadena: grey links out of both sides, in front of the hands that hold it.
  if (cell.rushc) { const f = mix(c, '#000000', 0.62); g.circle(cx, cy, r).fill(f).circle(cx, cy - r * 0.95, r * 0.32).fill(f).poly([cx - r * 0.28, cy - r * 1.05, cx, cy - r * 1.6, cx + r * 0.28, cy - r * 1.05]).fill(f); }
  if (cell.rushPrize) g.circle(cx, cy, r * 0.8).fill(GOLD).poly(pts(cx + r * 0.45, cy - r * 1.15, r * 0.7, r * 0.7, GLINT)).fill('#ffffff');
  const t = new Text({ text: String(n), style: { fontFamily: 'Baloo 2', fontWeight: '800', fontSize: Math.max(9, Math.round(0.8 * d)), fill: cell.rushc ? '#ffffff' : low ? HOT : FG },
    resolution: Math.min(devicePixelRatio || 1, 3) });
  t.anchor.set(0.5); t.position.set(cx, cy + 0.05 * d); g.addChild(t);
  const hands = new Graphics();
  for (const s of [-1, 1]) hands.ellipse(cx + s * d * 0.5, cy + 0.03 * u, 0.085 * u, 0.07 * u).fill(mix(c, '#000000', 0.86)).ellipse(cx + s * d * 0.5, cy, 0.085 * u, 0.07 * u).fill(c);
  g.addChild(hands);
  if (cell.rushChain) {
    const links = new Graphics();
    for (const s of [-1, 1]) links.ellipse(cx + s * r * 1.25, cy, r * 0.42, r * 0.26).stroke({ width: 0.05 * u, color: MAG_BODY }).ellipse(cx + s * r * 1.85, cy, r * 0.42, r * 0.26).stroke({ width: 0.05 * u, color: MAG_BODY });
    g.addChild(links);
  }
  return g;
}
// Pipo Imán: its four magnets.
function magnetTag(u) {
  // (Mau's picture: a magnet on each of its sides, dark grey, sticking out a little, with a light bar on its outer face.)
  const g = new Graphics(), w = 0.36 * u, t = 0.19 * u, o = 0.06 * u, r = 0.06 * u;
  for (const [x, y, across] of [[u / 2, -o + t / 2, true], [u / 2, 0.93 * u + o - t / 2, true], [-o + t / 2, 0.465 * u, false], [u + o - t / 2, 0.465 * u, false]]) {
    const [W, H] = across ? [w, t] : [t, w], out = across ? (y < u / 2 ? -1 : 1) : (x < u / 2 ? -1 : 1);
    g.roundRect(x - W / 2, y - H / 2 + 0.03 * u, W, H, r).fill(MAG_SHADE).roundRect(x - W / 2, y - H / 2, W, H, r).fill(MAG_BODY);
    if (across) g.roundRect(x - W * 0.36, y + out * H * 0.12 - H * 0.2, W * 0.72, H * 0.4, H * 0.2).fill(MAG_BAR);
    else g.roundRect(x + out * W * 0.12 - W * 0.2, y - H * 0.36, W * 0.4, H * 0.72, W * 0.2).fill(MAG_BAR);
  }
  return g;
}
// Pipo Acordeón (Mau's picture): drawn as if it grew to the right and turned to its way. Its pleats: dark and light
// bands with little V's of its color along the top and bottom edges, like folded paper; the end cap a rounded bar.
const ACC_ANGLE = ([dx, dy]) => dx > 0 ? 0 : dx < 0 ? 180 : dy > 0 ? 90 : -90;
function turned(u, angle) { const ct = new Container(); ct.pivot.set(u / 2, u / 2); ct.position.set(u / 2, u / 2); ct.angle = angle; return ct; }
function pleatRun(g, u, c, x0, x1, n, h = 0.93 * u) {
  const dark = mix(c, '#000000', 0.8), light = mix(c, '#ffffff', 0.72), p = (x1 - x0) / n, v = 0.09 * u;
  for (let k = 0; k < n; k++) {
    const a = x0 + k * p;
    g.rect(a, 0, p * 0.45, h).fill(dark).rect(a + p * 0.45, 0, p * 0.55, h).fill(light);
    g.poly([a, 0, a + p * 0.45, 0, a + p * 0.45, v]).fill(c).poly([a, h, a + p * 0.45, h, a + p * 0.45, h - v]).fill(c);
  }
  return g;
}
const cap = (g, u, c, x, h = 0.93 * u) => g.roundRect(x, -0.03 * u, 0.13 * u, h + 0.05 * u, 0.06 * u).fill(mix(c, '#000000', 0.86));
// The whole accordion, drawn by its face (len: its squares) as one piece: its body runs on from the face over the gaps,
// pleated, to the end cap; alone, one fold and the cap on the side it grows. Drawn growing to the right, then turned
// (or mirrored, so its shade stays below) to its way. ext: what stretches when it grows.
function accBody(u, c, cell) {
  const len = cell.len || 1, [dx, dy] = cell.acc, across = !!dx, h = across ? 0.93 * u : u, L = (len - 1) * (U + GAP) + u, g = new Graphics();
  if (len > 1) {
    if (across) g.rect(0.6 * u, h, L - 0.7 * u, 0.07 * u).fill(mix(c, '#000000', 0.89));
    g.rect(0.6 * u, 0, L - 0.66 * u, h).fill(c);
    pleatRun(g, u, c, 0.95 * u, L - 0.12 * u, Math.max(2, Math.round((L - 1.05 * u) / (0.3 * u))), h);
  } else pleatRun(g, u, c, 0.7 * u, 0.9 * u, 1, h);
  cap(g, u, c, L - 0.13 * u, h);
  const ct = new Container(); ct.addChild(g); ct.pivot.set(u / 2, u / 2); ct.position.set(u / 2, u / 2);
  if (dx < 0) ct.scale.x = -1; else if (dy) ct.angle = dy > 0 ? 90 : -90;
  return ct;
}
// Its bellows' squares: the face draws them.
function bellows() { return new Container(); }
// Painter: a dark beret, a little crooked, with its stalk.
// The Pipo Cartero's cap: a navy crown with a short peak and a little gold badge.
function postCap(u) {
  return new Graphics().roundRect(0.16 * u, -0.16 * u, 0.68 * u, 0.26 * u, 0.1 * u).fill(CAP)
    .roundRect(0.1 * u, 0.04 * u, 0.62 * u, 0.1 * u, 0.05 * u).fill(mix(CAP, '#000000', 0.8))
    .circle(0.5 * u, -0.04 * u, 0.055 * u).fill(GOLD);
}
// His letter, held at his bottom right: a white envelope with its flap and a red seal.
function letter(u) {
  const x = 0.56 * u, y = 0.62 * u, w = 0.4 * u, h = 0.28 * u;
  const g = new Graphics().roundRect(x, y + 0.03 * u, w, h, 0.04 * u).fill(mix(CAP, '#ffffff', 0.35)).roundRect(x, y, w, h, 0.04 * u).fill('#ffffff');
  g.poly([x, y, x + w / 2, y + h * 0.55, x + w, y]).stroke({ width: 0.03 * u, color: '#c9d1de', join: 'round' });
  g.circle(x + w / 2, y + h * 0.55, 0.045 * u).fill(MAILBOX);
  g.angle = -8;
  return g;
}
// Blown by Jefe Ventilador: a little white swirl of wind on its top left corner.
// Moved by the wind (Jefe Ventilador): three white gusts on its top left corner, the top and middle ones curling at
// their ends, on a hard shade of its own deep tone.
function gustMark(u, c) {
  const g = new Graphics(), cx = 0.22 * u, cy = 0.15 * u, k = 0.2 * u;
  for (const [color, o] of [[mix(c, '#2b3140', 0.55), 0.035 * u], ['#ffffff', 0]]) {
    g.moveTo(cx - 0.55 * k, cy - 0.32 * k + o).lineTo(cx + 0.2 * k, cy - 0.32 * k + o).arc(cx + 0.2 * k, cy - 0.5 * k + o, 0.18 * k, Math.PI / 2, -Math.PI / 2 - 0.6, true)
      .moveTo(cx - 0.6 * k, cy + 0.02 * k + o).lineTo(cx + 0.45 * k, cy + 0.02 * k + o).arc(cx + 0.45 * k, cy + 0.24 * k + o, 0.22 * k, -Math.PI / 2, Math.PI / 2 + 0.6)
      .moveTo(cx - 0.45 * k, cy + 0.36 * k + o).lineTo(cx + 0.05 * k, cy + 0.36 * k + o)
      .stroke({ width: 0.17 * k, color, cap: 'round', join: 'round' });
  }
  return g;
}
function beret(u) {
  const g = new Graphics().ellipse(0.46 * u, 0.02 * u, 0.38 * u, 0.15 * u).fill(PUPIL).circle(0.5 * u, -0.15 * u, 0.055 * u).fill(PUPIL)
    .ellipse(0.36 * u, -0.03 * u, 0.14 * u, 0.04 * u).fill({ color: '#ffffff', alpha: 0.14 });
  g.pivot.set(0.46 * u, 0.02 * u); g.position.set(0.46 * u, 0.02 * u); g.angle = -9;
  return g;
}
// Mom: a bow on her top right, two lobes in her deep tone around a lighter knot.
function bow(u, c) {
  const ct = new Container(), deep = mix(c, '#3a2030', 0.62);
  for (const s of [-1, 1]) {
    const g = new Graphics().ellipse(s * 0.2 * u, 0, 0.21 * u, 0.14 * u).fill(deep);
    g.angle = s * -14; ct.addChild(g);
  }
  ct.addChild(new Graphics().roundRect(-0.08 * u, -0.1 * u, 0.16 * u, 0.2 * u, 0.06 * u).fill(mix(c, '#7a4060', 0.75)));
  ct.position.set(0.7 * u, 0); ct.angle = 8;
  return ct;
}
// Baby: a pacifier in place of its mouth.
function pacifier(u, c) {
  const deep = mix(c, '#3a2030', 0.7);
  return new Graphics().ellipse(0.5 * u, 0.74 * u, 0.16 * u, 0.09 * u).fill(deep).circle(0.5 * u, 0.74 * u, 0.07 * u).fill('#ffffff').circle(0.5 * u, 0.74 * u, 0.035 * u).fill(deep);
}
// Masking tape: a square of a strip, stretched over the gaps to the next square so the strip is one. Pale yellow paper
// tape with fine lines across it and a soft shadow (the look of the idea pages); its two ends torn in a zigzag.
const MASK = '#f5dd8a', MASK_LINE = '#e9c96a';
function maskTape(u, cell) {
  const ct = new Container(), g = new Graphics(), e = GAP / 2 + 1, a = cell.a ? 0.03 * u : -e, b = cell.b ? u - 0.03 * u : u + e;
  const top = 0.16 * u, h = 0.68 * u, n = 6, d = 0.07 * u;
  const zig = (x0, dir) => [...Array(n + 1).keys()].map(k => [x0 + (k % 2 ? dir * d : 0), top + h * k / n]);
  const shape = [...(cell.a ? zig(a, 1).reverse() : [[a, top + h], [a, top]]), ...(cell.b ? zig(b, -1) : [[b, top], [b, top + h]])].flat();
  g.poly(shape.map((v, i) => i % 2 ? v + 0.03 * u : v)).fill({ color: '#3a2a1a', alpha: 0.1 }).poly(shape).fill({ color: MASK, alpha: 0.92 });
  for (let x = a + d + 4; x < b - d - 1; x += 7) g.rect(x, top, 1, h).fill({ color: MASK_LINE, alpha: 0.85 });
  g.poly(shape).fill(PAPER);
  ct.addChild(g);
  if (cell.strip === 'v') { ct.pivot.set(u / 2, u / 2); ct.position.set(u / 2, u / 2); ct.angle = 90; }
  return ct;
}

// Gift: a ribbon across it and down it, with a bow on top (yellow; coral on a yellow pipo).
function ribbon(u, c) {
  const r = c === 'y' ? '#ee6b7d' : '#f6d365', deep = mix(r, '#000000', 0.8), ct = new Container(), w = 0.2 * u, low = u - 0.07 * u;
  ct.addChild(new Graphics().rect(0, 0.4 * u, u, w).fill(r).rect(u / 2 - w / 2, 0, w, low).fill(r).rect(u / 2 - w / 2, low, w, 0.07 * u).fill(deep));
  for (const s of [-1, 1]) { const g = new Graphics().ellipse(s * 0.17 * u, 0, 0.19 * u, 0.12 * u).fill(r).ellipse(s * 0.17 * u, 0.02 * u, 0.08 * u, 0.05 * u).fill(deep); g.angle = s * -12; g.position.set(u / 2, 0.02 * u); ct.addChild(g); }
  ct.addChild(new Graphics().roundRect(u / 2 - 0.07 * u, -0.06 * u, 0.14 * u, 0.15 * u, 0.05 * u).fill(r));
  return ct;
}
// Rainbow: flat diagonal stripes of every color (the rainbow help).
const RAINBOW = ['#ee6b7d', '#f5a04e', '#f2cf4a', '#6cc46a', '#5aaee8', '#a98be6'];
function rainbow(u) {
  const ct = new Container(), clip = new Graphics().roundRect(0, 0, u, u, 0.2 * u).fill('#ffffff'), st = new Graphics(), w = u * Math.SQRT2 / 6;
  // Red in the bottom left corner, purple in the top right, each stripe running down to the right.
  RAINBOW.forEach((c, k) => st.rect(-u, (5 - k) * w, 3 * u, w + 0.5).fill(c));
  st.pivot.set(u / 2, 3 * w); st.position.set(u / 2, u / 2); st.angle = 45;
  const shade = new Graphics().rect(0, u - 0.07 * u, u, 0.07 * u).fill({ color: '#000000', alpha: 0.11 });
  const inner = new Container(); inner.addChild(st, shade); inner.mask = clip; ct.addChild(clip, inner);
  return ct;
}

// ---------- Scene ----------
const root = new Container();
// willZone: Papel perforado's box that a hovering piece would tear off (preview), drawn gold.
let willZone = null;
const boardL = new Container(), boardBg = new Graphics(), slotsG = new Graphics(), paperG = new Graphics(), snipG = new Graphics(), tapeG = new Graphics(), pipoL = new Container(), popL = new Container(), lightL = new Container();
// lightL: an arrow's streak, over the pipos it takes as they go.
// markG: a mark of the paper under a pipo, small in its bottom left corner, so it shows with the pipo on it.
const markG = new Graphics();
// plateL: Descubrir la lámina's picture, over the slots and under the pipos, masked to the squares already shown.
const plateL = new Container(), plateG = new Graphics(), plateMask = new Graphics();
plateL.addChild(plateG, plateMask); plateG.mask = plateMask;
// foldL: the count and hint on each fold of Papel plegado; cloudG: Jefe Nube's cloud, over the pipos.
const foldL = new Container(), cloudG = new Graphics();
let cloudAt = null; // Jefe Nube's cloud squares (setCloud)
// aimL: what the board's turn will do next (a boss's aim, a magnet, an accordion), each its own drawing so it can
// shrink away with its square when the level changes (aimK).
const aimL = new Container(), aimK = new Float32Array(N * N).fill(1);
boardL.addChild(boardBg, slotsG, paperG, foldL, plateL, pipoL, snipG, markG, aimL, cloudG, tapeG, popL, lightL);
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
// grow: each square's size (0 off the board, 1 on it; between while the board changes shape); sheet: how much of the
// square board's white sheet shows (1 on a square board, 0 on a shaped one).
const grow = new Float32Array(N * N).fill(1);
let sheet = 1;
// corners: how much each corner's strip of tape is on (0 pulled off, 1 stuck down).
const corners = [1, 1, 1, 1];
// A square of a cell's size k, centered on it.
const tile = (g, i, pad, k, r) => {
  const s = (U + 2 * pad) * k, c = U / 2;
  return g.roundRect(sx(i % N) + c - s / 2, sx(Math.floor(i / N)) + c - s / 2, s, s, r * s);
};
function drawBoardBg() {
  boardBg.clear(); paperG.clear();
  // A shaped board has no white card: each slot brings its own white, and together they cut the shape.
  if (sheet < 1) for (let i = 0; i < N * N; i++) if (grow[i] > 0) { tile(boardBg, i, GAP + 5, grow[i], 0.3).fill('#ffffff'); tile(paperG, i, GAP + 5, grow[i], 0.3).fill({ fill: PAPER, alpha: 1 - sheet }); }
  // The shade is only the strip that shows under the sheet (cut out under it): while the sheet fades away for a new
  // shape, a whole shade under it showed through and the board blinked dark.
  if (sheet > 0) boardBg.roundRect(0, 4, B.w, B.h, 20).fill({ color: SHADE, alpha: 0.7 * sheet }).roundRect(0, 0, B.w, B.h, 20).cut().roundRect(0, 0, B.w, B.h, 20).fill({ color: '#ffffff', alpha: sheet });
  if (sheet > 0) paperG.roundRect(0, 0, B.w, B.h, 20).fill({ fill: PAPER, alpha: sheet });
  drawCorners();
  drawSlots(performance.now());
  drawPlate(); foldTags(); drawCloud(cloudAt);
}
// The board is a sheet stuck down with a strip of clear tape across each corner (the logo's tape: torn, zigzag ends), and
// one more in the middle of its bottom edge that holds the tray too. A shaped board has no sheet, so no corner tape; the
// middle one is always there (Mau: it holds the board and the tray together).
// A strip L long and H wide, centered at (cx, cy), turned a degrees.
function strip(g, cx, cy, L, H, a, k = 1) {
  const r = a * Math.PI / 180, c = Math.cos(r), s = Math.sin(r), h = L / 2, v = H / 2, z = H / 4;
  const shape = [[-h, -v], [h, -v], [h - z, -v / 3], [h, v / 3], [h - z, v], [-h, v], [-h + z, v / 3], [-h, -v / 3]];
  const at = shape.flatMap(([x, y]) => [cx + x * c - y * s, cy + x * s + y * c]);
  return g.poly(at).fill(k < 1 ? { ...TAPE, alpha: TAPE.alpha * k } : TAPE).poly(at).fill({ fill: FROST, alpha: k });
}
function drawCorners() {
  tapeG.clear(); bridgeG.clear();
  // Each strip sits across its corner, half on the sheet and half off it, over the pipos (it is clear, so they show).
  // Coming off or going on, it is a little out from its corner, along the diagonal, and fainter.
  const L = Math.max(34, U * 1.3), H = Math.max(12, U * 0.4), d = H * 0.75, out = U * 0.7;
  [[d, d, -45, -1, -1], [B.w - d, d, 45, 1, -1], [B.w - d, B.h - d, -45, 1, 1], [d, B.h - d, 45, -1, 1]].forEach(([cx, cy, a, ox, oy], j) => {
    const k = corners[j]; if (k <= 0) return;
    const m = (1 - k) * out;
    strip(tapeG, cx + ox * m, cy + oy * m, L * (1 + (1 - k) * 0.15), H, a + (1 - k) * 12 * ox * oy, k);
  });
  // The shared one: down from the board's bottom edge, across the gap, onto the tray's top edge (drawn with the tray, over it).
  // A long strip, put on a little crooked.
  const gap = T.y - (B.y + B.h), grip = Math.max(16, U * 0.6);
  if (T.w && gap >= 0) strip(bridgeG, T.w / 2 + 3, -gap / 2, gap + 2 * grip, Math.max(16, U * 0.6), 81);
}
const ghost = new Map(), will = new Set(), waiting = new Set();
let rollAt = -1;
// Ahead of time: where a growing strip goes next (tide, like the roll's square) and where Pegamento glues (glueAim).
let tideAt = new Set(), glueAim = new Set(), windAim = [], inkAim = new Set(), growAt = new Map(), pullAim = [], cloudAim = [], pestAim = [];
let targets = [], targetColor = '#fff';
// Calcar's figure: is (x, y) one of its squares; its squares and the gaps between them, filled in one color.
const inFig = (x, y) => x >= 0 && y >= 0 && x < N && y < N && !!paperAt[y * N + x]?.trace;
function figure(g, fill, alpha = 1) {
  for (let i = 0; i < N * N; i++) {
    const x = i % N, y = Math.floor(i / N);
    if (!inFig(x, y) || !grow[i]) continue;
    tile(g, i, 0, grow[i], 0.2).fill({ color: fill, alpha });
    if (inFig(x + 1, y)) g.rect(sx(x) + U - 0.25 * U, sx(y), 0.5 * U + GAP, U).fill({ color: fill, alpha });
    if (inFig(x, y + 1)) g.rect(sx(x), sx(y) + U - 0.25 * U, U, 0.5 * U + GAP).fill({ color: fill, alpha });
    if (inFig(x + 1, y) && inFig(x, y + 1) && inFig(x + 1, y + 1)) g.rect(sx(x) + U - 0.25 * U, sx(y) + U - 0.25 * U, 0.5 * U + GAP, 0.5 * U + GAP).fill({ color: fill, alpha });
  }
}
function drawSlots(now) {
  slotsG.clear(); snipG.clear();
  const pulse = targets.length && !calm() ? (k => k < 0.52 ? 0 : k < 0.64 ? (k - 0.52) / 0.12 : 1 - (k - 0.64) / 0.36)((now % 2800) / 2800) : 1;
  // A full line waiting for the next piece: a gold band behind it, over the gaps, so it reads around its pipos.
  for (const i of waiting) if (grow[i]) tile(slotsG, i, GAP / 2 + 2, grow[i], 0.24).fill(mix(GOLD, '#ffffff', 0.75));
  // Papel perforado about to tear: one gold band over all that would go, its gaps and the board's edge too.
  if (willZone) {
    const [x0, y0, x1, y1] = willZone, e = sx(0), X0 = x0 ? sx(x0) - GAP / 2 - 2 : sx(0) - e, Y0 = y0 ? sx(y0) - GAP / 2 - 2 : sx(0) - e;
    const X1 = x1 < N - 1 ? sx(x1) + U + GAP / 2 + 2 : sx(N - 1) + U + e, Y1 = y1 < N - 1 ? sx(y1) + U + GAP / 2 + 2 : sx(N - 1) + U + e;
    slotsG.roundRect(X0, Y0, X1 - X0, Y1 - Y0, 0.24 * U).fill(mix(GOLD, '#ffffff', 0.75));
  }
  for (let i = 0; i < N * N; i++) {
    if (!grow[i]) continue;
    const c = will.has(i) || waiting.has(i) ? mix(GOLD, '#ffffff', 0.45) : ghost.has(i) ? mix(ghost.get(i), SLOT, 0.4)
      : targets.includes(i) ? mix(mix(targetColor, '#ffffff', 0.35), SLOT, EASE.inOut(pulse)) : i === rollAt || tideAt.has(i) ? mix(YTAPE.color, SLOT, 0.55)
      : glueAim.has(i) ? mix(GLUE, SLOT, 0.4) : growAt.has(i) ? mix(growAt.get(i).c, SLOT, 0.4) : SLOT;
    tile(slotsG, i, 0, grow[i], 0.2).fill(c);
    if (paperAt[i] || heal.has(i)) paperSlot(i, paperAt[i] || {});
  }
  // Calcar: its squares in a soft tint of the screen's color, each with a lighter ring inside, so they read as squares
  // to fill (its dashed outline goes with the marks).
  for (let i = 0; i < N * N; i++) {
    if (!grow[i] || !inFig(i % N, Math.floor(i / N))) continue;
    // (markK: it fades back to a plain square with the paper's wave when the level ends, and in with the next one.)
    tile(slotsG, i, 0, grow[i], 0.2).fill(mix(mix(BACK, SLOT, 0.5), SLOT, markK[i]));
    tile(slotsG, i, -0.08 * U, grow[i], 0.16).stroke({ width: 0.05 * U, color: mix(BACK, '#ffffff', 0.25), alpha: markK[i] });
  }
  // The roll's next square: tinted like the tape, with a short strip across it, so it reads before the pipo lands.
  for (const i of [rollAt, ...tideAt]) {
    if (i < 0 || !grow[i]) continue;
    const x = sx(i % N) + U / 2, y = sx(Math.floor(i / N)) + U / 2, w = U * 0.62 * grow[i], h = U * 0.2 * grow[i];
    slotsG.roundRect(x - w / 2, y - h / 2, w, h, h * 0.2).fill(YTAPE.color);
  }
  // Jefe Ventilador's next lines (cinta de viento): one light blue band over the whole line, its gaps too, under the
  // pipos, with wavy gusts that flow along it the way the wind will blow (for the turn he warns; still if calm).
  const flow = calm() ? 0.3 : (now % 1100) / 1100;
  for (const { k, i, d } of windAim) {
    const g = Math.min(...Array.from({ length: N }, (_, a) => grow[k === 'row' ? i * N + a : a * N + i]));
    if (!g) continue;
    const len = sx(N - 1) + U - sx(0), at = (along, across) => {
      const a = d > 0 ? along : len - along;
      return k === 'row' ? [sx(0) + a, sx(i) + U / 2 + across] : [sx(i) + U / 2 + across, sx(0) + a];
    };
    const x0 = k === 'row' ? sx(0) : sx(i), y0 = k === 'row' ? sx(i) : sx(0);
    slotsG.roundRect(x0, y0, k === 'row' ? len : U, k === 'row' ? U : len, 0.24 * U).fill({ color: mix(TRACE, '#ffffff', 0.55), alpha: g });
    const w = 0.26 * len;
    for (let j = 0; j < 4; j++) for (const [o, f, ph] of [[-0.22, 0.7, 0.5], [0.02, 1, 0], [0.24, 0.5, 0.3]]) {
      const head = ((j / 4 + ph / 4 + flow) % 1) * (len + w), a = Math.max(0, head - w * f), b = Math.min(len, head);
      if (b - a < 0.1 * U) continue;
      const fade = Math.min(1, head / (0.4 * len), (len + w - head) / (0.4 * len)), steps = 10, h = 0.035 * U, dd = o * U;
      slotsG.moveTo(...at(a, dd + Math.sin(a / U * 2.4) * h));
      for (let t = 1; t <= steps; t++) { const p = a + (b - a) * t / steps; slotsG.lineTo(...at(p, dd + Math.sin(p / U * 2.4) * h)); }
      slotsG.stroke({ width: Math.max(1.5, 0.035 * U), color: '#ffffff', alpha: 0.85 * g * fade, cap: 'round', join: 'round' });
    }
  }
  // Pegamento's next squares: a drop of glue in the middle (over a pipo it hangs from its top edge, drawn with the marks).
  for (const i of glueAim) if (grow[i] && !views[i]) slotsG.circle(sx(i % N) + U / 2, sx(Math.floor(i / N)) + U / 2, 0.14 * U * grow[i]).fill(GLUE_DROP);
  drawPlateMask();
}
// The paper under the board, square by square (setPaper): torn, shut, carbon and its marks.
const paperAt = Array(N * N).fill(null);
// markK: each square's marks and carbon edge, 0 to 1: they shrink away with the pipos when a level ends and grow in
// with the new board (markWave).
const markK = Array(N * N).fill(1), markTw = Array(N * N).fill(null);
function markWave(i, from, to, delay) {
  if (markTw[i]) tweens.delete(markTw[i]);
  markK[i] = from;
  markTw[i] = tween(260, e => { markK[i] = from + (to - from) * e; drawSlots(performance.now()); drawMarks(); }, { delay, ease: to ? EASE.out : EASE.in, done: () => { markTw[i] = null; } });
}
const STAIN = '#b9a3e2', STAIN_HALO = '#dcd0ef', STAIN_INK = '#a58bd6', SHUT = '#dfe3ea', SHUT_LINE = '#f6f7f9', SHUT_STITCH = '#a3aab6';
const CARBON_BACK = '#928da6', CARBON = '#b4afc4', CARBON_LINE = '#d6d3e2';
// The screen's own color (paint() in main.js): it shows through torn paper.
// SHADE: the hard shadow under the board and the tray, the screen's deep tone (the top bar's buttons have it too).
let BACK = '#dfe6f0', FIG = '#8fb0dc', SHADE = '#6f8fbf';
// c: the screen's background; mo: its own strong color (the pipos on Calcar's figure take it); shade: its deep tone.
// (The shade waits for the board and the tray to be drawn again: redrawing them here, before a new level's board is set,
// made the board blink between a level and a boss.)
export function setBackdrop(c, mo = FIG, shade = SHADE) { BACK = c; FIG = mo; SHADE = shade; drawSlots(performance.now()); kick(); }
// heal: torn squares being mended (1 open to 0 shut), still drawn while their paper closes up.
const heal = new Map();
function paperSlot(i, p) {
  const k = grow[i] * markK[i], s = U * k, x0 = sx(i % N) + (U - s) / 2, y0 = sx(Math.floor(i / N)) + (U - s) / 2;
  if (!k) return;
  if (p.torn || heal.has(i)) return torn(slotsG, x0, y0, s, heal.get(i) ?? 1);
  if (p.trace) return;
  // A square of the hidden picture: a lilac foil until it is shown (then the picture's layer shows through).
  if (p.plate) return p.shown ? null : plateCover(slotsG, x0, y0, s);
  if (p.mailbox) return mailbox(slotsG, x0, y0, s);
  // Papel plegado: folded paper, a little bigger than its square so a fold reads as one sheet, with a soft edge below.
  // Papel enrollado: its sheet is drawn whole (foldTags).
  if (p.fold) return;
  // Papel perforado: its line's squares are a cream sheet of paper with its fibers (Mau, 12 dic 2026), dotted all over
  // with tiny holes, so it reads as the one to fill.
  if (p.perf) slotsG.roundRect(x0, y0, s, s, 0.2 * s).fill(PERF_PAPER).roundRect(x0, y0, s, s, 0.2 * s).fill(PAPER);
  if (p.perf) for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) slotsG.circle(x0 + (a + 0.5 + (b % 2) * 0.5 - 0.25) * s / 4, y0 + (b + 0.5) * s / 4, 0.035 * s).fill(PERF_DOT);
  // A row of little holes along the edge where it tears, and scissors at both ends of it, cutting along (over the pipos).
  if (p.perf) {
    if (p.ends) {
      const [dx, dy] = p.perf, e = p.ends, along = dx ? [0, e] : [e, 0];
      const cx = dx ? x0 + (dx > 0 ? s + GAP / 2 : -GAP / 2) : x0 + (e > 0 ? s + 3 : -3);
      const cy = dy ? y0 + (dy > 0 ? s + GAP / 2 : -GAP / 2) : y0 + (e > 0 ? s + 3 : -3);
      scissors(snipG, cx, cy, -along[0], -along[1], 0.3 * U * k);
    }
    const [dx, dy] = p.perf, n = 5;
    for (let k = 0; k < n; k++) {
      const t = (k + 0.5) / n, px = dx ? x0 + (dx > 0 ? s + GAP / 2 : -GAP / 2) : x0 + t * s, py = dy ? y0 + (dy > 0 ? s + GAP / 2 : -GAP / 2) : y0 + t * s;
      slotsG.circle(px, py, 0.045 * s).fill(PERF);
    }
  }
  if (p.glue) glueSpot(slotsG, x0, y0, s);
  // Closed: grey, striped and stitched like the Bordado, so the two read as one thing.
  if (p.shut) return shut(slotsG, x0, y0, s);
  // A print: the pipo that went left its face on the carbon paper, pale (Mau's picture); the carbon went with it.
  if (p.mark === 'print') return print(slotsG, x0, y0, s, color(p.c));
  if (p.carbon) carbon(slotsG, x0, y0, s);
  if (p.mark === 'stain') return stainMark(slotsG, x0, y0, s, i);
  if (p.mark) mark(slotsG, p, x0 + s / 2, y0 + s / 2, 0.36 * s);
}
// Scissors at (cx, cy), their blades pointing along (ax, ay), about r long each way: two round handles behind, two blades.
function scissors(g, cx, cy, ax, ay, r) {
  const at = (f, o) => [cx + ax * f * r - ay * o * r, cy + ay * f * r + ax * o * r];
  for (const o of [-1, 1]) {
    g.poly([...at(0.1, 0), ...at(1.1, o * 0.06), ...at(0.95, o * 0.2), ...at(0, o * 0.12)]).fill(SCISSOR);
    g.circle(...at(-0.55, o * 0.34), 0.26 * r).stroke({ color: SCISSOR_H, width: 0.13 * r });
    g.poly([...at(0.05, 0), ...at(-0.35, o * 0.3), ...at(-0.45, o * 0.18)]).fill(SCISSOR_H);
  }
  g.circle(cx, cy, 0.08 * r).fill('#ffffff');
}
const SCISSOR = '#8d96a6', SCISSOR_H = '#e07a8a';
// Descubrir la lámina, a square still hidden: lilac foil with light stripes and a little sparkle in its corner.
const FOIL = '#d9d3ea', FOIL_LINE = '#ebe7f4', FOIL_EDGE = '#c4bcdc';
const FOLD = '#e8dfcb', FOLD_EDGE = '#c9bea4', ROLL = '#f5eedf', ROLL_SHINE = '#fffaf0', FOLD_TAG = '#b8a98c', PERF = '#9aa3b2', PERF_DOT = '#cdd2db', PERF_PAPER = '#f6f1e4', CLOUD = '#eef3fb', CLOUD_EDGE = '#c6d4ec';
function plateCover(g, x, y, s) {
  g.roundRect(x, y, s, s, 0.2 * s).fill(FOIL_EDGE).roundRect(x, y, s, 0.93 * s, 0.2 * s).fill(FOIL);
  stripes(g, x, y, s, FOIL_LINE);
  g.poly(pts(x + 0.6 * s, y + 0.08 * s, 0.3 * s, 0.3 * s, GLINT)).fill('#ffffff');
}
// The hidden picture (def.picture): drawn once over the whole block of its squares, gaps too, so the shown squares read
// as one picture; plateMask cuts it to the shown ones (each a little bigger than its square, so neighbors join).
// Each drawing (art.js PICTURE_ART) is made in a box of its own (W × H) and fits inside the block; its background fills
// all of the block.
let picture = null, plateShow = new Map(), plateTw = new Map();
export function setPicture(name) { if (name === picture) return; picture = name; drawPlate(); }
// The block of the picture's squares, in board pixels.
function plateBox() {
  let x0 = N, y0 = N, x1 = -1, y1 = -1;
  paperAt.forEach((p, i) => { if (!p?.plate) return; const x = i % N, y = Math.floor(i / N); x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); });
  return x1 < 0 ? null : { x: sx(x0), y: sx(y0), w: sx(x1) + U - sx(x0), h: sx(y1) + U - sx(y0) };
}
function drawPlate() {
  plateG.clear();
  const b = plateBox(), P = PICTURE_ART[picture];
  if (b && P) {
    plateG.roundRect(b.x, b.y, b.w, b.h, 0.2 * U).fill(P.bg);
    const k = Math.min(b.w / P.W, b.h / P.H) * 0.94, ox = b.x + (b.w - P.W * k) / 2, oy = b.y + (b.h - P.H * k) / 2;
    const X = v => ox + v * k, Y = v => oy + v * k;
    for (const [t, ...a] of P.shapes) {
      const c = a.pop();
      if (t === 'e') plateG.ellipse(X(a[0]), Y(a[1]), a[2] * k, a[3] * k);
      else if (t === 'c') plateG.circle(X(a[0]), Y(a[1]), a[2] * k);
      else if (t === 'r') plateG.roundRect(X(a[0]), Y(a[1]), a[2] * k, a[3] * k, a[4] * k);
      else plateG.poly(a[0].map((v, j) => j % 2 ? Y(v) : X(v)));
      plateG.fill(c);
    }
  }
  drawPlateMask();
}
function drawPlateMask() {
  plateMask.clear();
  let any = false;
  paperAt.forEach((p, i) => {
    if (!p?.plate || !p.shown || !grow[i]) return;
    const k = (plateShow.get(i) ?? 1) * markK[i] * grow[i];
    if (k <= 0) return;
    tile(plateMask, i, GAP / 2 + 0.5, k, 0.2).fill('#ffffff'); any = true;
  });
  plateL.visible = any;
}
// Shown: its square of the picture opens from the middle, with a few bits of the foil.
function reveal(i) {
  if (calm()) return;
  if (plateTw.has(i)) tweens.delete(plateTw.get(i));
  plateShow.set(i, 0);
  plateTw.set(i, tween(420, k => { plateShow.set(i, k); drawPlateMask(); }, { ease: EASE.spring, done: () => { plateShow.delete(i); plateTw.delete(i); drawPlateMask(); } }));
  const c = center(i % N, Math.floor(i / N));
  bits(c.x, c.y, U * 0.7, FOIL, 4); bits(c.x, c.y, U * 0.5, '#ffffff', 3);
}
// The whole picture shown (the level won): a light runs across it, in a wave from its middle.
// clear: the level is won, so the pipos on it go and the whole picture shows.
export function plateDone(clear) {
  if (calm()) return;
  const cells = [];
  paperAt.forEach((p, i) => { if (p?.plate) cells.push([i % N, Math.floor(i / N)]); });
  if (!cells.length) return;
  const mx = cells.reduce((s, [x]) => s + x, 0) / cells.length, my = cells.reduce((s, [, y]) => s + y, 0) / cells.length;
  if (clear) views.forEach((v, i) => { if (v && paperAt[i]?.plate) v.move('gone', { delay: Math.hypot(i % N - mx, Math.floor(i / N) - my) * 40, done: () => { if (views[i] === v) put(i % N, Math.floor(i / N), null); } }); });
  const shine = new Graphics(); lightL.addChild(shine);
  tween(1100, e => {
    shine.clear();
    for (const [x, y] of cells) {
      const k = Math.min(1, Math.max(0, (e - 0.25 - Math.hypot(x - mx, y - my) * 0.07) / 0.35));
      if (k > 0 && k < 1) tile(shine, y * N + x, GAP / 2, 1, 0.2).fill({ color: '#ffffff', alpha: 0.7 * Math.sin(k * Math.PI) });
    }
    kick();
  }, { done: () => shine.destroy() });
}
// A mailbox on the paper: a red box with a round top, its slot and a little flag.
function mailbox(g, x, y, s) {
  g.roundRect(x + 0.2 * s, y + 0.14 * s, 0.6 * s, 0.74 * s, 0.24 * s).fill(mix(MAILBOX, '#000000', 0.8));
  g.roundRect(x + 0.2 * s, y + 0.1 * s, 0.6 * s, 0.72 * s, 0.24 * s).fill(MAILBOX);
  g.roundRect(x + 0.3 * s, y + 0.3 * s, 0.4 * s, 0.08 * s, 0.04 * s).fill(mix(MAILBOX, '#000000', 0.55));
  g.rect(x + 0.74 * s, y + 0.2 * s, 0.05 * s, 0.3 * s).fill(FG).rect(x + 0.74 * s, y + 0.2 * s, 0.16 * s, 0.1 * s).fill(GOLD);
}
// A glue spot on the paper: a lumpy puddle on a hard shade of its own, a light streak and a loose drop.
function glueSpot(g, x, y, s) {
  ovals(ovals(g, GOO_SPOT, GLUE_DROP, x, y, s, 6), GOO_SPOT, GLUE, x, y, s);
  streaks(g, [GOO_SPOT_STREAK], x, y, s, 6).circle(x + 0.88 * s, y + 0.18 * s, 0.05 * s).fill(GLUE_DROP);
}
// Torn (Mau's picture): the paper is ripped across and the screen's color shows through, between a ragged white flap at
// the top (with its shade on the hole) and the ragged lower edge. h: how open it is (mending closes it to 0).
function torn(g, x, y, s, h) {
  if (h <= 0.02) return;
  const n = 6, mid = y + 0.55 * s, half = 0.19 * s * h;
  const top = [...Array(n + 1).keys()].map(j => [x + s * j / n, mid - half + (j % 2 ? 0.06 : -0.04) * s * h]);
  const low = [...Array(n + 1).keys()].map(j => [x + s * (n - j) / n, mid + half + ((n - j) % 2 ? 0.07 : -0.02) * s * h]);
  g.poly([...top, ...low].flat()).fill(BACK);
  g.poly([...top, ...top.slice().reverse().map(([a, b]) => [a, b + 0.06 * s * h])].flat()).fill('#aab2c0');
  g.poly([...top.map(([a, b], j) => [a, b - (j % 2 ? 0.08 : 0.15) * s * h]), ...top.slice().reverse()].flat()).fill('#ffffff');
}
// Closed: grey, striped, with the Bordado's thick stitches round it.
function shut(g, x, y, s) {
  g.roundRect(x, y, s, s, 0.2 * s).fill(SHUT);
  stripes(g, x, y, s, SHUT_LINE);
  return stitches(g, x, y, s, SHUT_STITCH);
}
// Carbon paper (Mau's picture): a sheet on another, like the double layer: lilac grey, the one under it deeper, a light
// streak along its top.
function carbon(g, x, y, s) {
  g.roundRect(x + 0.12 * s, y + 0.12 * s, 0.86 * s, 0.86 * s, 0.18 * s).fill(CARBON_BACK);
  g.roundRect(x + 0.02 * s, y + 0.02 * s, 0.86 * s, 0.84 * s, 0.18 * s).fill(CARBON);
  g.roundRect(x + 0.14 * s, y + 0.12 * s, 0.6 * s, 0.07 * s, 0.035 * s).fill(CARBON_LINE);
}
function print(g, x, y, s, c) {
  const m = 0.08 * s, w = s - 2 * m, eye = mix(c, '#5a6478', 0.62), pupil = mix(c, '#3a4150', 0.5);
  g.roundRect(x + m, y + m, w, w, 0.2 * w).fill(mix(c, '#ffffff', 0.5));
  for (const ex of [0.27, 0.73]) g.ellipse(x + m + ex * w, y + m + 0.42 * w, 0.14 * w, 0.16 * w).fill(eye).circle(x + m + ex * w, y + m + 0.44 * w, 0.07 * w).fill(pupil);
  half(g, x + m + 0.5 * w, y + m + 0.68 * w, 0.08 * w, 0.06 * w, true).stroke({ width: 0.045 * w, color: eye, cap: 'round' });
}
// A seal on the paper, r its size.
function mark(g, p, cx, cy, r) {
  if (p.mark === 'seal') return seal(g, cx - 0.4 * r, cy, 0.74 * r, true);
}
// Under a pipo the mark shows on it: a stain splashes its front (Pipo.stained), a seal takes its face (Pipo.sealed), and
// a print shows small in its bottom left corner, on a white dot.
// inked: squares whose pipo already wears its stain (it splats once, when it lands on it, not each time it is drawn again).
const inked = new Set();
// One aim's drawing, round the middle of square i (or cx, cy), at its aimK: null once it is gone.
function aimG(i, cx = sx(i % N) + U / 2, cy = sx(Math.floor(i / N)) + U / 2) {
  const k = aimK[i];
  if (k <= 0.01) return null;
  const g = new Graphics(); g.pivot.set(cx, cy); g.position.set(cx, cy); g.scale.set(k); g.alpha = Math.min(1, k * 1.5);
  aimL.addChild(g);
  return g;
}
function drawMarks() {
  markG.clear();
  aimL.removeChildren().forEach(c => c.destroy());
  views.forEach((v, i) => { v?.sealed(paperAt[i]?.mark === 'seal'); v?.stained(paperAt[i]?.mark === 'stain', i, !inked.has(i)); });
  inked.clear(); views.forEach((v, i) => { if (v && paperAt[i]?.mark === 'stain') inked.add(i); });
  // Jefe Ventilador's next lines: an arrow at the end the wind blows to, on a hard shade: on the free square nearest
  // that end, over a pipo only when the line is full.
  for (const { k, i, d } of windAim) {
    const sq = a => k === 'row' ? [a, i] : [i, a], ends = Array.from({ length: N }, (_, a) => d > 0 ? N - 1 - a : a);
    const [x, y] = sq(ends.find(a => { const [X, Y] = sq(a); return !views[Y * N + X]; }) ?? ends[0]);
    if (!grow[y * N + x]) continue;
    const cx = sx(x) + U / 2, cy = sx(y) + U / 2, r = 0.2 * U, [dx, dy] = k === 'row' ? [d, 0] : [0, d], g = aimG(y * N + x);
    if (!g) continue;
    for (const [w, color, alpha, o] of [[0.13 * U, '#000000', 0.16, 0.035 * U], [0.09 * U, '#ffffff', 1, 0]]) {
      g.moveTo(cx - dx * r, cy - dy * r + o).lineTo(cx + dx * r, cy + dy * r + o)
        .moveTo(cx + dx * 0.2 * r - dy * 0.8 * r, cy + dy * 0.2 * r - dx * 0.8 * r + o).lineTo(cx + dx * r, cy + dy * r + o)
        .lineTo(cx + dx * 0.2 * r + dy * 0.8 * r, cy + dy * 0.2 * r + dx * 0.8 * r + o)
        .stroke({ width: w, color, alpha, cap: 'round', join: 'round' });
    }
  }
  // Pegamento aims at a pipo: goo drips down from its top edge.
  for (const i of glueAim) {
    if (!views[i] || !grow[i]) continue;
    const x = sx(i % N), y = sx(Math.floor(i / N)), g = aimG(i);
    if (!g) continue;
    g.roundRect(x + 0.08 * U, y - 0.04 * U, 0.84 * U, 0.16 * U, 0.08 * U).fill(GLUE)
      .roundRect(x + 0.24 * U, y + 0.04 * U, 0.1 * U, 0.2 * U, 0.05 * U).fill(GLUE).circle(x + 0.29 * U, y + 0.25 * U, 0.06 * U).fill(GLUE_DROP)
      .roundRect(x + 0.64 * U, y + 0.04 * U, 0.08 * U, 0.13 * U, 0.04 * U).fill(GLUE);
  }
  // Infinito's board about to tape a pipo: two pale strips of tape already lying across it; about to rush it: its round
  // badge, empty, on a dashed red ring (in its top right corner, where the count will go).
  for (const [x, y, kind] of pestAim) {
    const i = y * N + x;
    if (!views[i] || !grow[i]) continue;
    const g = aimG(i), X = sx(x), Y = sx(y), c = U / 2;
    if (!g) continue;
    if (kind === 'old') for (const a of [32, -32]) {
      const r = a * Math.PI / 180, w = 1.18 * U, h = 0.22 * U, cos = Math.cos(r), sin = Math.sin(r);
      const pts = [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]].flatMap(([a, b]) => [X + c + a * cos - b * sin, Y + c + a * sin + b * cos]);
      g.poly(pts).fill({ color: YTAPE.color, alpha: 0.55 });
    }
    else {
      const bx = X + 0.82 * U, by = Y + 0.18 * U, R = 0.2 * U;
      g.circle(bx, by, R).fill({ color: '#ffffff', alpha: 0.9 });
      for (let k = 0; k < 10; k++) { const a = k / 10 * Math.PI * 2; g.moveTo(bx + R * Math.cos(a), by + R * Math.sin(a)).arc(bx, by, R, a, a + Math.PI / 10).stroke({ width: 0.05 * U, color: '#e86a7a' }); }
    }
  }
  // Jefe Nube's next cloud: a dotted outline round its squares.
  if (cloudAim.length) {
    const xs = cloudAim.map(([x]) => x), ys = cloudAim.map(([, y]) => y), x0 = sx(Math.min(...xs)) - 0.06 * U, y0 = sx(Math.min(...ys)) - 0.06 * U;
    const x1 = sx(Math.max(...xs)) + 1.06 * U, y1 = sx(Math.max(...ys)) + 1.06 * U, step = 0.22 * U;
    const g = aimG(cloudAim[0][1] * N + cloudAim[0][0], (x0 + x1) / 2, (y0 + y1) / 2);
    if (g) {
      for (let x = x0; x <= x1; x += step) g.circle(x, y0, 0.05 * U).circle(x, y1, 0.05 * U);
      for (let y = y0 + step; y < y1; y += step) g.circle(x0, y, 0.05 * U).circle(x1, y, 0.05 * U);
      g.fill(CLOUD_EDGE);
    }
  }
  // Pipo Acordeón about to stretch: the pleats it will fill, over its next square.
  for (const [i, c] of growAt) {
    if (!grow[i]) continue;
    const x = sx(i % N), y = sx(Math.floor(i / N)), g = aimG(i);
    if (!g) continue;
    // (Mau's picture: its square in a pale tint of it, dashed round, with a double arrow the way it grows.)
    const deep = mix(c.c, '#000000', 0.8), cx = x + U / 2, cy = y + U / 2, [dx, dy] = c.d, r = 0.2 * U;
    g.roundRect(x + 0.03 * U, y + 0.03 * U, 0.94 * U, 0.94 * U, 0.2 * U).fill(mix(c.c, '#ffffff', 0.45));
    for (let k = 0; k < 4; k++) for (let j = 0; j < 3; j++) {
      const t = 0.26 + j * 0.24, [px, py] = [[t, 0.07], [0.93, t], [1 - t, 0.93], [0.07, 1 - t]][k], along = k % 2 ? [0, 1] : [1, 0];
      g.moveTo(x + (px - along[0] * 0.07) * U, y + (py - along[1] * 0.07) * U).lineTo(x + (px + along[0] * 0.07) * U, y + (py + along[1] * 0.07) * U);
    }
    g.stroke({ width: 0.05 * U, color: deep, alpha: 0.6, cap: 'round' });
    for (const o of [-0.1, 0.12]) {
      const ax = cx + dx * o * U, ay = cy + dy * o * U;
      g.moveTo(ax - dx * r * 0.5 - dy * r * 0.7, ay - dy * r * 0.5 - dx * r * 0.7).lineTo(ax + dx * r * 0.5, ay + dy * r * 0.5).lineTo(ax - dx * r * 0.5 + dy * r * 0.7, ay - dy * r * 0.5 + dx * r * 0.7);
    }
    g.stroke({ width: 0.08 * U, color: deep, alpha: 0.6, cap: 'round', join: 'round' });
  }
  // Pipo Imán about to pull (Mau's picture): in each square between it and what it pulls, a dashed field line with an
  // arrow towards it, and an arc of its field in the square next to it.
  for (const [mx, my, list] of pullAim) {
    if (!views[my * N + mx] || !grow[my * N + mx]) continue;
    for (const [x, y] of list) {
      const dx = Math.sign(mx - x), dy = Math.sign(my - y);
      for (let X = x + dx, Y = y + dy; X !== mx || Y !== my; X += dx, Y += dy) {
        const g = grow[Y * N + X] && aimG(Y * N + X);
        if (!g) continue;
        const cx = sx(X) + U / 2, cy = sx(Y) + U / 2, near = X + dx === mx && Y + dy === my, px = -dy, py = dx;
        // Dashes from the far side towards it (to the arrow's tip in the square next to it).
        const end = near ? 0.18 : 0.5;
        for (let t = -0.5; t < end - 0.05; t += 0.17) g.moveTo(cx + dx * t * U, cy + dy * t * U).lineTo(cx + dx * Math.min(end, t + 0.09) * U, cy + dy * Math.min(end, t + 0.09) * U);
        g.stroke({ width: 0.055 * U, color: FIELD, cap: 'round' });
        if (!near) continue;
        const tip = [cx + dx * 0.2 * U, cy + dy * 0.2 * U], a = 0.13 * U;
        g.moveTo(tip[0] - dx * a + px * a, tip[1] - dy * a + py * a).lineTo(...tip).lineTo(tip[0] - dx * a - px * a, tip[1] - dy * a - py * a).stroke({ width: 0.055 * U, color: FIELD, cap: 'round', join: 'round' });
        // Its field: an arc bowing away from it, just before it.
        const ax = cx + dx * 0.3 * U, ay = cy + dy * 0.3 * U, b = 0.24 * U;
        g.moveTo(ax + px * b - dx * 0.08 * U, ay + py * b - dy * 0.08 * U).quadraticCurveTo(ax + dx * 0.06 * U, ay + dy * 0.06 * U, ax - px * b - dx * 0.08 * U, ay - py * b - dy * 0.08 * U).stroke({ width: 0.045 * U, color: mix(FIELD, '#ffffff', 0.7), cap: 'round' });
      }
    }
  }
  // Jefe Tinta aims at a pipo: a drop of ink hangs over its top edge, with a dark ring round the pipo.
  for (const i of inkAim) {
    if (!views[i] || !grow[i]) continue;
    const x = sx(i % N), y = sx(Math.floor(i / N)), g = aimG(i);
    if (!g) continue;
    g.roundRect(x - 0.04 * U, y - 0.04 * U, 1.08 * U, 1.08 * U, 0.24 * U).stroke({ width: 0.06 * U, color: BLOT, alpha: 0.7 });
    g.circle(x + 0.5 * U, y - 0.02 * U, 0.15 * U).fill(BLOT).poly([x + 0.37 * U, y - 0.06 * U, x + 0.5 * U, y - 0.32 * U, x + 0.63 * U, y - 0.06 * U]).fill(BLOT)
      .circle(x + 0.45 * U, y - 0.05 * U, 0.035 * U).fill({ color: '#ffffff', alpha: 0.5 });
  }
  paperAt.forEach((p, i) => {
    if (p?.mark !== 'print' || !views[i] || !grow[i]) return;
    const cx = sx(i % N) + 0.2 * U, cy = sx(Math.floor(i / N)) + 0.8 * U, k = markK[i] * U;
    if (!k) return;
    markG.circle(cx, cy + 0.03 * k, 0.19 * k).fill({ color: '#000000', alpha: 0.12 }).circle(cx, cy, 0.19 * k).fill('#ffffff');
    markG.roundRect(cx - 0.12 * k, cy - 0.12 * k, 0.24 * k, 0.24 * k, 0.05 * k).fill(mix(color(p.c), '#ffffff', 0.5));
  });
}
// list: per square null or { torn, shut, carbon, mark, c }. hop: squares whose paper just changed: a torn one is mended
// (its edges close up), a closed one opens (its stamp peels off and flies), the rest pop.
// enter: a new level's board, its paper grows in from then on (ms), in a wave like its pipos.
export function setPaper(list, hop = [], enter = null) {
  const was = paperAt.slice();
  list.forEach((p, i) => {
    paperAt[i] = p;
    if (markTw[i]) { tweens.delete(markTw[i]); markTw[i] = null; }
    markK[i] = 1;
    if (enter != null && !calm() && p) markWave(i, 0, 1, enter + ((i % N) + Math.floor(i / N)) * 30);
  });
  // A new level's rolled paper unrolls over its block, a little after its squares come in.
  // (Once the board has its new shape: its squares may still be growing in.) The last level's sheets roll up and go.
  if (enter != null && !calm()) {
    const gone = new Map();
    was.forEach(p => { if (p?.fold && !paperAt.some(q => q?.fold && q.id === p.id && q.box.join() === p.box.join())) gone.set(p.id + p.box.join(), p); });
    gone.forEach(p => rollUp(p.box, p.side, true));
  }
  if (enter != null && !calm() && paperAt.some(p => p?.fold)) {
    const delay = Math.max(enter + 120, morphEnd - performance.now() + 60);
    foldIn = performance.now() + delay;
    tween(520, () => foldTags(), { delay, ease: EASE.linear, done: () => { foldIn = 0; foldTags(); } });
  }
  drawPlate(); foldTags();
  const rolledUp = new Set();
  for (const [x, y] of hop) {
    const i = y * N + x, c = center(x, y);
    if (was[i]?.fold && !paperAt[i]?.fold) { if (!rolledUp.has(was[i].id)) { rolledUp.add(was[i].id); rollUp(was[i].box, was[i].side); } continue; }
    if (paperAt[i]?.plate) { if (paperAt[i].shown && !was[i]?.shown) reveal(i); continue; }
    if (was[i]?.torn && !paperAt[i]?.torn) { mend(i, c); continue; }
    if (was[i]?.shut && !paperAt[i]?.shut) { unstamp(x, y); continue; }
    if (!calm()) bits(c.x, c.y, U * 0.7, paperAt[i]?.mark === 'print' ? color(paperAt[i].c) : paperAt[i] ? INK : '#c7cdd6', 5);
  }
  drawSlots(performance.now()); drawMarks(); kick();
}
// Papel plegado: on the first square of each fold, its count of lines on a round tag, and what it keeps: a ribbon if a
// gift, dots of the colors of its pipos.
let foldIn = 0, morphEnd = 0;
function foldTags() {
  foldL.removeChildren().forEach(c => c.destroy());
  const done = new Set(), t = foldIn ? Math.min(1, Math.max(0, (performance.now() - foldIn) / 520)) : 1, k = 1 - (1 - t) ** 3;
  paperAt.forEach((p, i) => {
    if (!p?.fold || done.has(p.id) || !grow[i]) return;
    done.add(p.id);
    const g = rolled(p.box, p.side, k), b = sheetBox(p.box);
    if (k < 1) { if (k > 0) foldL.addChild(g); else g.destroy(); kick(); return; }
    // Its count on a round tag in the middle of its upper part, and the colors of what it keeps under it.
    const cx = b.x + b.w / 2 + (p.side === 'l' ? 0.2 * U : p.side === 'r' ? -0.2 * U : 0), cy = b.y + Math.min(b.h * 0.3, 1.6 * U) + (p.side === 't' ? 0.3 * U : 0), r = 0.42 * U;
    g.circle(cx, cy, r).fill(FOLD_TAG);
    const t = new Text({ text: String(p.n), style: { fontFamily: 'Baloo 2', fontWeight: '800', fontSize: Math.round(0.56 * U), fill: '#ffffff' }, resolution: Math.min(devicePixelRatio || 1, 3) });
    t.anchor.set(0.5); t.position.set(cx, cy + 0.03 * U); g.addChild(t);
    foldL.addChild(g);
  });
}
// The block's sheet in board pixels (a little bigger than its squares, over the gaps).
const sheetBox = ([x0, y0, x1, y1]) => ({ x: sx(x0) - GAP / 2, y: sx(y0) - GAP / 2, w: sx(x1) + U - sx(x0) + GAP, h: sx(y1) + U - sx(y0) + GAP });
// Papel enrollado (Mau's picture): the sheet, and the roll along its side that faces the board (side: l, r, t, b), a
// light cylinder with a deeper edge and a shine. k: how much of the sheet is still out (1 all of it, 0 rolled up at
// the far edge).
function rolled(box, side, k) {
  const b = sheetBox(box), g = new Graphics(), across = side === 'l' || side === 'r', len = across ? b.w : b.h, out = len * k, R = 0.42 * U;
  // The sheet left out: from the far edge back towards the board.
  const sheet = side === 'l' ? [b.x + len - out, b.y, out, b.h] : side === 'r' ? [b.x, b.y, out, b.h] : side === 't' ? [b.x, b.y + len - out, b.w, out] : [b.x, b.y, b.w, out];
  // (With the white paper's fibers over it, sheet and roll alike: Mau, 12 dic 2026.)
  g.roundRect(...sheet, 0.18 * U).fill(FOLD).roundRect(...sheet, 0.18 * U).fill(PAPER);
  // The roll at the sheet's open edge.
  const at = side === 'l' ? b.x + len - out : side === 'r' ? b.x + out - R : side === 't' ? b.y + len - out : b.y + out - R;
  const roll = across ? [at, b.y - 0.02 * U, R, b.h + 0.04 * U] : [b.x - 0.02 * U, at, b.w + 0.04 * U, R];
  g.roundRect(roll[0], roll[1] + (across ? 0.05 * U : 0), roll[2], roll[3], R / 2).fill(FOLD_EDGE).roundRect(...roll, R / 2).fill(ROLL).roundRect(...roll, R / 2).fill(PAPER);
  if (across) g.rect(roll[0] + R * 0.18, roll[1] + R * 0.3, R * 0.16, roll[3] - R * 0.6).fill(ROLL_SHINE).rect(roll[0] + R * 0.62, roll[1] + 0.06 * U, R * 0.08, roll[3] - 0.12 * U).fill(FOLD_EDGE);
  else g.rect(roll[0] + R * 0.3, roll[1] + R * 0.18, roll[2] - R * 0.6, R * 0.16).fill(ROLL_SHINE).rect(roll[0] + 0.06 * U, roll[1] + R * 0.62, roll[2] - 0.12 * U, R * 0.08).fill(FOLD_EDGE);
  return g;
}
// Opened: the sheet rolls itself up to the far edge, and the roll pops away («¡Plop!» on the screen).
function rollUp(box, side, quiet = false) {
  if (calm()) return;
  const host = new Container(); popL.addChild(host);
  let g = null;
  tween(560, k => { g?.destroy(); g = rolled(box, side, 1 - k); host.addChild(g); kick(); }, { ease: EASE.inOut, from: true, done: () => {
    const b = sheetBox(box), [cx, cy] = side === 'l' ? [b.x + b.w, b.y + b.h / 2] : side === 'r' ? [b.x, b.y + b.h / 2] : side === 't' ? [b.x + b.w / 2, b.y + b.h] : [b.x + b.w / 2, b.y];
    host.pivot.set(cx, cy); host.position.set(cx, cy);
    tween(220, k => { host.scale.set(1 + 0.25 * Math.sin(k * Math.PI) - k * 0.9); host.alpha = 1 - k * k; kick(); }, { done: () => host.destroy({ children: true }) });
    bits(B.x + cx, B.y + cy, U * 1.1, FOLD, 6); bits(B.x + cx, B.y + cy, U * 0.8, ROLL, 4); if (!quiet) sfx.snap();
  } });
}
// Jefe Nube's cloud over its squares (null: none), soft and pale so the pipos under it still show. anim: it rolls in, or
// blows away in puffs.
export function setCloud(cells, anim = false) {
  const had = cloudAt;
  cloudAt = cells?.length ? cells.map(([x, y]) => [x, y]) : null;
  if (!anim || calm()) { cloudG.alpha = 1; drawCloud(had && !cloudAt ? null : cloudAt); kick(); return; }
  if (cloudAt) { drawCloud(cloudAt); tween(420, k => { cloudG.alpha = k; kick(); }, { ease: EASE.out }); return; }
  if (!had) return;
  for (const [x, y] of had) { const c = center(x, y); bits(c.x, c.y, U * 0.6, CLOUD_EDGE, 3); }
  tween(380, k => { cloudG.alpha = 1 - k; kick(); }, { done: () => { drawCloud(null); cloudG.alpha = 1; } });
}
function drawCloud(cells) {
  cloudG.clear();
  if (!cells) return;
  const has = (x, y) => cells.some(([a, b]) => a === x && b === y);
  for (const [w, col, a] of [[0.1 * U, CLOUD_EDGE, 0.55], [0, CLOUD, 0.5]]) {
    for (const [x, y] of cells) {
      const X = sx(x), Y = sx(y), e = GAP / 2 + 1;
      cloudG.roundRect(X - (has(x - 1, y) ? e : 0) - w / 2, Y - (has(x, y - 1) ? e : 0) - w / 2, U + (has(x - 1, y) ? e : 0) + (has(x + 1, y) ? e : 0) + w, U + (has(x, y - 1) ? e : 0) + (has(x, y + 1) ? e : 0) + w, 0.3 * U).fill({ color: col, alpha: a });
      if (!has(x, y - 1)) for (const o of [0.28, 0.72]) cloudG.circle(X + o * U, Y + 0.04 * U, 0.2 * U + w / 2).fill({ color: col, alpha: a });
    }
  }
}
// Mended: the ragged edges close up and the square is whole again, with a little shine.
function mend(i, c) {
  if (calm()) return;
  heal.set(i, 1);
  tween(420, k => { heal.set(i, 1 - k); drawSlots(performance.now()); }, { ease: EASE.inOut, done: () => {
    heal.delete(i); drawSlots(performance.now()); bits(c.x, c.y, U * 0.6, '#ffffff', 4); bits(c.x, c.y, U * 0.5, BACK, 3);
  } });
}
// Opened: the grey patch lifts at a corner, comes off its square turning and flies up, fading.
function unstamp(x, y) {
  if (calm()) return;
  const g = shut(new Graphics(), -U / 2, -U / 2, U), c = center(x, y);
  g.position.set(sx(x) + U / 2, sx(y) + U / 2); popL.addChild(g); sfx.rip();
  tween(520, k => {
    const a = Math.min(1, k / 0.3), b = Math.max(0, (k - 0.3) / 0.7);
    g.position.set(sx(x) + U / 2 + 0.3 * U * b, sx(y) + U / 2 - 0.08 * U * a - 0.9 * U * b);
    g.scale.set(1 + 0.12 * a - 0.2 * b); g.angle = -10 * a + 30 * b; g.alpha = 1 - b * b;
  }, { ease: EASE.out, done: () => g.destroy() });
  bits(c.x, c.y, U * 0.8, '#c9ced6', 6);
}
// Bordado: as it goes, its thread runs stitch by stitch to the closed square it opens (c: its color), so it reads where
// the square came from.
export function thread(x, y, X, Y, c, delay = 0) {
  if (calm()) return;
  const g = new Graphics(), ax = sx(x) + U / 2, ay = sx(y) + U / 2, bx = sx(X) + U / 2, by = sx(Y) + U / 2;
  const L = Math.hypot(bx - ax, by - ay), n = Math.max(2, Math.round(L / (0.34 * U))), ink = mix(color(c), '#000000', 0.68);
  lightL.addChild(g);
  tween(560, k => {
    const run = Math.min(1, k / 0.6), fade = Math.max(0, (k - 0.7) / 0.3);
    g.clear(); g.alpha = 1 - fade;
    for (let j = 0; j < n * run; j++) {
      const t0 = j / n, t1 = (j + 0.6) / n;
      g.moveTo(ax + (bx - ax) * t0, ay + (by - ay) * t0).lineTo(ax + (bx - ax) * t1, ay + (by - ay) * t1);
    }
    g.stroke({ width: 0.09 * U, color: ink, cap: 'round' });
  }, { delay, done: () => g.destroy() });
}
// Pipo Cangrejo: two claws close on a square it cut, snip, and it plops.
export function pinch(x, y, delay = 0) {
  if (calm()) return;
  const g = new Graphics(), cx = sx(x) + U / 2, cy = sx(y) + U / 2;
  g.visible = false; popL.addChild(g);
  tween(340, k => {
    const shut = Math.min(1, Math.max(0, (k - 0.45) / 0.2)), r = 0.24 * U * Math.min(1, EASE.spring(Math.min(1, k / 0.35)));
    g.clear(); g.visible = true; g.alpha = k > 0.8 ? (1 - k) / 0.2 : 1;
    claw(g, cx - (0.42 - 0.12 * shut) * U, cy, r, 0, 0.5 * (1 - shut) + 0.04, CRAB);
    claw(g, cx + (0.42 - 0.12 * shut) * U, cy, r, Math.PI, 0.5 * (1 - shut) + 0.04, CRAB);
  }, { delay, done: () => {
    g.destroy(); const c = center(x, y); bits(c.x, c.y, U * 0.7, CRAB, 5); sfx.snap(); views[y * N + x]?.move('jump');
  } });
}
// The board takes a new shape. morph (a new level): the square sheet melts into its squares, the squares that are not
// in the new shape shrink away in a wave and the new ones pop in, and a square board gets its sheet (and its tape) back.
// Returns how long until the squares are in, so the pipos wait for them.
let morphing = 0;
// order: squares torn off by Papel perforado, each with its step from the line: they go right away, with the pipos.
export function setVoids(list, morph = false, order = null) {
  const was = voids.slice(), from = sheet;
  list.forEach((v, i) => { voids[i] = v; });
  const square = !voids.some(Boolean), id = ++morphing;
  morphEnd = 0;
  if (!morph || calm() || voids.every((v, i) => v === was[i])) {
    voids.forEach((v, i) => { grow[i] = v ? 0 : 1; }); sheet = square ? 1 : 0; corners.fill(sheet);
    drawBoardBg(); kick(); return 0;
  }
  const live = fn => k => { if (id === morphing) { fn(k); drawBoardBg(); } };
  // The corner tape is pulled off first, one strip after another; then the sheet goes (its squares stay), the squares
  // change, and a square board's sheet comes back with its tape stuck on again, strip by strip.
  // The sheet goes and comes back at once, never see-through: half faded, the screen showed through the whole board and
  // it blinked (the squares' own whites under it already make nearly the same sheet, so only its edge changes).
  const peel = from > 0 ? 300 : 0, melt = from > 0 ? 40 : 0, wave = (i, k) => ((i % N) + Math.floor(i / N)) * k;
  corners.forEach((c, j) => { if (c > 0) tween(200, live(k => { corners[j] = c * (1 - k); }), { delay: j * 50, ease: EASE.in }); });
  if (melt) tween(1, live(() => { sheet = 0; }), { delay: peel, done: () => { if (id === morphing) { sheet = 0; drawBoardBg(); } } });
  let end = melt;
  voids.forEach((v, i) => {
    const a = grow[i], b = v ? 0 : 1;
    if (a === b) return;
    const delay = order?.has(i) ? 320 + order.get(i) * 80 : peel + melt + wave(i, 22), ms = b ? 300 : 240;
    // Off: a little swell, then down to nothing. On: up past its size and settling.
    tween(ms, live(k => { grow[i] = b ? EASE.spring(k) : (1 - k) * (1 + 0.08 * Math.sin(Math.PI * Math.min(1, k * 2.2))); }),
      { delay, ease: b ? EASE.linear : EASE.in, done: () => { if (id === morphing) grow[i] = b; } });
    end = Math.max(end, delay + ms);
  });
  morphEnd = performance.now() + end;
  if (square) {
    tween(1, live(() => { sheet = 1; }), { delay: end, done: () => { if (id === morphing) { sheet = 1; drawBoardBg(); } } });
    corners.forEach((_, j) => tween(260, live(k => { corners[j] = k; }), { delay: end + 200 + j * 70, ease: EASE.easeOut, done: () => { if (id === morphing) corners[j] = 1; } }));
  }
  return peel + melt + 60;
}

// Puts what a cell holds on the board (or clears it). how: { born, delay } pops it out of its slot, surprised;
// { move, delay } plays one of the moves (in, slap, tear...).
// A grandote is drawn once, from its top left square, two squares wide; its other three squares draw nothing.
const isPart = cell => cell?.big && (cell.big[0] || cell.big[1]);
const big = (p, c) => p.cell.big ? { x: c.x + (p.u - U) / 2, y: c.y + (p.u - U) / 2 } : c;
export function put(x, y, cell, how) {
  const i = y * N + x;
  views[i]?.kill(); views[i] = null;
  if (!cell || voids[i] || isPart(cell)) { drawMarks(); return kick(); }
  // On Calcar's figure a pipo takes the screen's strong color, so the shape fills in as it is covered.
  const p = views[i] = new Pipo(dress(inFig(x, y) && !cell.big ? { ...cell, tint: FIG } : cell), cell.big ? 2 * U + GAP : U, i).at(sx(x), sx(y));
  p.sweat && (p.sweat.visible = crowded);
  p.root.zIndex = i; pipoL.addChild(p.root);
  if (how?.born) {
    p.mood('wow', true); p.move('born', { delay: how.delay });
    setTimeout(() => views[i] === p && p.mood('wow', false), 900 + how.delay);
    p.tapes.forEach((t, k) => { t.scale.x = 0; tween(300, e => { if (!t.destroyed) t.scale.x = e; }, { delay: how.delay + 420 + k * 140, ease: EASE.out, from: true }); });
  } else if (how?.taped) {
    // Rush ran out: the pipo is slapped down and its two strips stretch across it, one after the other.
    p.move('slam');
    // (The pipo may be drawn again before its strips are on: a strip gone stops.)
    p.tapes.forEach((t, k) => { t.scale.x = 0; tween(260, e => { if (!t.destroyed) t.scale.x = e; }, { delay: 120 + k * 170, ease: EASE.out, from: true, done: () => sfx.rip() }); });
  } else if (how) p.move(how.move, { delay: how.delay || 0 });
  drawMarks(); kick();
}
// Painter: its color spreads out of it like a wave of paint: a ring opens from it, and the new colors fill its eight
// neighbors as the wave reaches them (the new pipos are uncovered by a growing circle). cells: [[x, y, cell]].
// hat: a painter's beret falls off after (Pincel paints with the same wave, with no beret).
export function paint(x, y, cells, c, delay = 0, hat = true) {
  return new Promise(res => setTimeout(() => {
    const o = { x: sx(x) + U / 2, y: sx(y) + U / 2 }, reach = 1.75 * (U + GAP);
    if (calm()) { for (const [X, Y, cell] of cells) put(X, Y, cell); if (hat) put(x, y, views[y * N + x]?.cell); return res(); }
    const fresh = new Container(), mask = new Graphics(), ring = new Graphics();
    popL.addChild(fresh, mask); fresh.mask = mask; lightL.addChild(ring);
    const temp = cells.filter(([, , cell]) => !isPart(cell)).map(([X, Y, cell]) => {
      const q = new Pipo(dress(cell), cell.big ? 2 * U + GAP : U).at(sx(X), sx(Y)); fresh.addChild(q.root); return q;
    });
    const tint = mix(color(c), '#ffffff', 0.4);
    tween(520, k => {
      const r = 0.3 * U + reach * k;
      mask.clear().circle(o.x, o.y, r).fill('#ffffff');
      ring.clear().circle(o.x, o.y, r).stroke({ width: 0.22 * U * (1 - k) + 1, color: tint, alpha: 0.9 * (1 - k) });
    }, { ease: EASE.out, done: () => {
      temp.forEach(q => q.kill()); fresh.destroy(); mask.destroy(); ring.destroy();
      for (const [X, Y, cell] of cells) put(X, Y, cell, { move: 'hop' });
      res();
    } });
    // A splash of paint bursts out of it, and each one it reaches gets splashed too.
    const cc = center(x, y);
    bits(cc.x, cc.y, U * 1.3, color(c), 14);
    for (const [X, Y, cell] of cells) {
      if (isPart(cell)) continue;
      const d = Math.hypot(X - x, Y - y) * (U + GAP), at = 520 * Math.min(1, Math.max(0, (d - 0.3 * U) / reach)) ** 0.6;
      setTimeout(() => { const t = center(X, Y); bits(t.x, t.y, U, color(c), 6); }, at);
    }
    if (hat) hatOff(x, y);
  }, delay));
}
// The painter's beret falls off once it has painted: it pops up, tumbles down off the board and fades; the painter is a
// plain pipo now (drawn again without it, with a hop).
function hatOff(x, y) {
  const i = y * N + x, p = views[i];
  if (!p) return;
  const cell = { ...p.cell }; delete cell.painter;
  put(x, y, cell, { move: 'hop' });
  const hat = beret(U), c = center(x, y), side = x < N / 2 ? -1 : 1;
  hat.pivot.set(0.46 * U, 0.02 * U); fxL.addChild(hat);
  const x0 = c.x - 0.04 * U, y0 = c.y - 0.48 * U;
  tween(900, k => {
    hat.position.set(x0 + side * 0.9 * U * k, y0 - 0.9 * U * Math.sin(Math.min(1, k * 1.6) * Math.PI / 2) + 2.6 * U * k * k);
    hat.angle = -9 + side * 260 * k; hat.alpha = k < 0.7 ? 1 : 1 - (k - 0.7) / 0.3;
  }, { ease: EASE.linear, done: () => hat.destroy() });
}
// A mom puts a baby down: it pops out of her and hops onto its square.
export function baby(x, y, mx, my, cell) {
  put(x, y, cell, { move: { ms: 560, ease: EASE.out, before: true, f: [[0, { x: mx - x, y: my - y, sx: 0.2, sy: 0.2 }], [0.55, { y: -0.3, sx: 1.08, sy: 0.92 }], [0.8, { sx: 0.96, sy: 1.04 }], [1, {}]] } });
  views[my * N + mx]?.move('hop');
  const p = views[y * N + x];
  p?.mood('wow', true); setTimeout(() => views[y * N + x] === p && p.mood('wow', false), 900);
}
// Masking tape sticks itself on: square by square along the strip, each slapped down.
export function stick(cells, cellAt) {
  cells.forEach(([x, y], k) => setTimeout(() => { put(x, y, cellAt(x, y), { move: 'slap' }); if (!k) sfx.rip(); }, k * 90));
  return cells.length * 90 + 420;
}
export function move(x, y, name, opts) { views[y * N + x]?.move(name, opts); }
// Cucú pushed the board up: each pipo comes from dy squares lower to its square. cells: [[x, y, dy]].
export function rise(cells) {
  for (const [x, y, dy] of cells) views[y * N + x]?.move({ ms: 460, ease: EASE.out, before: true, f: [[0, { y: dy * (U + GAP) / U }], [0.8, { y: -0.06 }], [1, {}]] });
  kick();
}
export function nudge(x, y, dx, dy) {
  move(x, y, { ms: 320, ease: EASE.out, f: [[0, {}], [0.4, { x: dx * 0.18, y: dy * 0.18, sx: 0.92, sy: 0.92 }], [1, {}]] });
}
// A cleared block swells for a blink and bursts into confetti of its own color.
export function pop(x, y, delay, n = 7) {
  const i = y * N + x, p = views[i];
  if (!p) return;
  views[i] = null; popL.addChild(p.root);
  setTimeout(() => { const c = big(p, center(x, y)); bits(c.x, c.y, U, p.obj ? (p.cell.blob ? '#c9bfcc' : p.cell.strip ? MASK : '#e2bb84') : p.color, n); }, delay + 110);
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
// A crate opens: what it held shoves the box off, and the box flies at the camera, turning and fading (an empty one just
// flies off its square).
const SHOVE = { ms: 520, ease: EASE.out, before: true, f: [[0, { y: 0.08, sx: 1.12, sy: 0.8 }], [0.35, { y: -0.26, sx: 0.9, sy: 1.14 }], [0.7, { sx: 1.05, sy: 0.96 }], [1, {}]] };
export function open(x, y, inside, delay, n) {
  const i = y * N + x, p = views[i];
  if (!p) return;
  views[i] = null; popL.addChild(p.root);
  const side = x < N / 2 ? -1 : 1;
  p.move({ ms: 640, ease: EASE.out, hold: true, f: [[0, {}], [0.14, { sx: 1.14, sy: 0.82 }], [0.34, { y: -0.4, sx: 1.3, sy: 1.3, r: side * 10 }],
    [1, { x: side * 0.9, y: -1.5, sx: 2.8, sy: 2.8, r: side * 40, a: 0 }]] }, { delay, done: () => p.kill() });
  setTimeout(() => { const c = center(x, y); bits(c.x, c.y, U, '#e2bb84', Math.ceil(n / 2)); }, delay + 120);
  if (inside) setTimeout(() => {
    if (views[i]) return;
    put(x, y, inside, { move: SHOVE });
    const q = views[i]; q?.mood('wow', true);
    setTimeout(() => views[i] === q && q.mood('wow', false), 800);
  }, delay + 70);
}
// An arrow goes off: a streak of light shoots from it to both ends of its row ('h') or column ('v'), STEP ms a cell;
// the pipos it takes pop as it passes them.
export const STEP = 38;
export function sweep(x, y, dir, delay, c) {
  if (calm()) return;
  const g = new Graphics(), s = U + GAP, cx = sx(x) + U / 2, cy = sx(y) + U / 2, at = dir === 'h' ? x : y;
  const ends = [N - 1 - at, at].map(k => k * s + U / 2), trail = 2.4 * s, ms = (Math.max(...ends) + trail) / s * STEP;
  const glow = mix(color(c), '#ffffff', 0.45);
  lightL.addChild(g);
  tween(ms, k => {
    g.clear();
    const t = k * ms / STEP * s;
    ends.forEach((end, side) => {
      const head = Math.min(t, end), tail = Math.max(0, Math.min(t - trail, end)), sg = side ? -1 : 1;
      if (head - tail < 1) return;
      for (const [w, fill] of [[0.5 * U, { color: glow, alpha: 0.85 }], [0.2 * U, '#ffffff']]) {
        const a = Math.min(tail, head) * sg, b = head * sg, lo = Math.min(a, b), len = Math.abs(b - a);
        if (dir === 'h') g.roundRect(cx + lo, cy - w / 2, len, w, w / 2).fill(fill);
        else g.roundRect(cx - w / 2, cy + lo, w, len, w / 2).fill(fill);
      }
    });
  }, { delay, done: () => g.destroy() });
}
// Gum takes a neighbor: a pink band stretches from it to the neighbor, which digs in for a moment, then is yanked in and
// gone. Lasts PULL ms from delay.
export const PULL = 460;
export function stretch(x, y, gx, gy, delay, n) {
  const i = y * N + x, p = views[i];
  if (!p) return;
  views[i] = null; popL.addChild(p.root);
  const dx = gx - x, dy = gy - y, band = new Graphics(), a = { x: sx(gx) + U / 2, y: sx(gy) + U / 2 };
  popL.addChildAt(band, 0);
  p.move({ ms: PULL, ease: EASE.inOut, hold: true, f: [[0, {}], [0.45, { x: -dx * 0.26, y: -dy * 0.26, sx: 1.08, sy: 0.92 }],
    [0.82, { x: dx * 0.72, y: dy * 0.72, sx: 0.7, sy: 0.7 }], [1, { x: dx * 0.95, y: dy * 0.95, sx: 0.2, sy: 0.2, a: 0 }]] },
  { delay, done: () => { p.kill(); bits(B.x + a.x, B.y + a.y, U, p.color, Math.ceil(n / 2)); } });
  tween(PULL, k => {
    band.clear();
    if (k > 0.92 || p.root.destroyed) return;
    const b = { x: p.root.x, y: p.root.y - 0.4 * U * p.root.scale.y }, d = Math.hypot(b.x - a.x, b.y - a.y);
    // The further it stretches, the thinner the band.
    const w = Math.min(0.42, 0.42 * U / Math.max(d, 1)) * U * Math.min(1, k / 0.12);
    band.moveTo(a.x, a.y).lineTo(b.x, b.y).stroke({ width: Math.max(2, w), color: '#f59cc4', cap: 'round' });
  }, { delay, done: () => band.destroy() });
}
// ---------- Tape roll ----------
// The roll seen from above, like its goal icon: the tape wound round a cardboard core, its loose end sticking out.
function tapeRoll(r) {
  const g = new Graphics().roundRect(0.55 * r, -0.2 * r, 0.62 * r, 0.4 * r, 0.08 * r).fill('#e4e7ec');
  for (const [k, c] of [[1, '#e4e7ec'], [0.86, '#f5f6f8'], [0.8, '#d6dae1'], [0.6, '#ffffff'], [0.46, '#c49565'], [0.3, '#ffffff']]) g.circle(0, 0, k * r).fill(c);
  return g;
}
// The roll drops a tape pipo: it comes down from its goal icon (from: its client box), rolls down the cell from its top
// edge to its bottom one laying the tape, and goes back up. Resolves when the pipo is stuck; back() runs when the roll is home.
export function rollIn(from, x, y, cell, back) {
  return new Promise(res => {
    const i = y * N + x, home = { x: from.left + from.width / 2 - off.x, y: from.top + from.height / 2 - off.y }, s0 = from.width / 2;
    const c = center(x, y), r = 0.42 * U, top = c.y - U / 2, bottom = c.y + U / 2;
    if (calm()) { put(x, y, cell); back?.(); return res(); }
    const roll = tapeRoll(r); roll.position.set(home.x, home.y); roll.scale.set(s0 / r); fxL.addChild(roll);
    // Down: from the goal to the cell's top edge, spinning.
    tween(380, k => { roll.position.set(home.x + (c.x - home.x) * k, home.y + (top - home.y) * k); roll.scale.set(s0 / r + (1 - s0 / r) * k); roll.angle = -360 * k; }, {
      ease: EASE.inOut, done: () => {
        // Down the cell: the tape pipo appears behind it as it rolls.
        put(x, y, cell);
        const p = views[i], mask = new Graphics();
        if (p) { pipoL.addChild(mask); p.root.mask = mask; }
        sfx.rip();
        tween(300, k => {
          roll.position.set(c.x, top + (bottom - top) * k); roll.angle = 300 * k;
          if (!mask.destroyed) mask.clear().rect(sx(x) - 0.3 * U, sx(y) - 0.1 * U, 1.6 * U, U * 1.2 * k).fill('#ffffff');
        }, { ease: EASE.linear, done: () => {
          if (p && !p.root.destroyed) p.root.mask = null;
          mask.destroy();
          if (views[i] === p) p.move('in');
          res();
          // Up: back to its goal, shrinking.
          tween(360, k => { roll.position.set(c.x + (home.x - c.x) * k, bottom + (home.y - bottom) * k); roll.scale.set(1 + (s0 / r - 1) * k); roll.angle = 300 + 200 * k; roll.alpha = k < 0.8 ? 1 : 1 - (k - 0.8) / 0.2; },
            { ease: EASE.inOut, done: () => { roll.destroy(); back?.(); } });
        } });
      },
    });
  });
}

// The ones left after a line look surprised for a moment.
export function wowAll(ms) {
  const list = views.filter(p => p && !p.obj);
  list.forEach(p => p.mood('wow', true));
  setTimeout(() => list.forEach(p => alive.has(p) && p.mood('wow', false)), ms);
}
// While a piece hovers over the board: its squares tint, and the lines it would fill turn gold, their pipos excited.
export function preview(cells, c, lines, zone = null) {
  ghost.clear(); will.clear(); willZone = zone;
  for (const [x, y] of cells) ghost.set(y * N + x, c);
  for (const [x, y] of lines) will.add(y * N + x);
  views.forEach((p, i) => p?.mood('will', will.has(i)));
  drawSlots(performance.now()); kick();
}
export const clearPreview = () => preview([], null, []);
// Lines the board filled on its own wait, full and gold, for the player's next piece. hop: [[x, y]] that hop once, in
// a wave along their line, as they fill (never again after that: still while they wait).
export function waitLines(cells, hop = []) {
  waiting.clear();
  for (const [x, y] of cells) waiting.add(y * N + x);
  if (!calm()) hop.forEach(([x, y], k) => move(x, y, 'hop', { delay: k * 60 }));
  drawSlots(performance.now()); kick();
}
// Where the roll's next tape pipo will land ([x, y], or null when it has none left).
export function rollMark(cell) {
  const i = cell ? cell[1] * N + cell[0] : -1;
  if (i === rollAt) return;
  rollAt = i; drawSlots(performance.now()); kick();
}
// tide: squares a strip grows onto with the next piece; glue: Pegamento's squares for his next turn. [[x, y]] each.
// grow: [[x, y, face x, face y, its color]] where accordions stretch next; pull: magnets about to pull, [[x, y, [[x, y, to x, to y]]]].
// pest: [[x, y, 'old' | 'rush']] the pipo Infinito's board tapes or rushes with the next piece.
export function setAims({ tide = [], glue = [], wind = [], ink = [], grow: g = [], pull = [], cloud = [], pest = [] }) {
  cloudAim = cloud; pestAim = pest; aimK.fill(1);
  tideAt = new Set(tide.map(([x, y]) => y * N + x)); glueAim = new Set(glue.map(([x, y]) => y * N + x)); windAim = wind; inkAim = new Set(ink.map(([x, y]) => y * N + x));
  growAt = new Map(g.map(([x, y, hx, hy, c]) => [y * N + x, { c: color(c || 'g'), d: [Math.sign(x - hx), Math.sign(y - hy)] }])); pullAim = pull;
  drawSlots(performance.now()); drawMarks(); kick();
}
// Calcar done (Mau): every pipo off the figure goes, only the figure's colored ones stay, and they give a short shine in
// a wave from its middle.
export function traced() {
  if (calm()) return;
  const cells = [];
  for (let i = 0; i < N * N; i++) if (inFig(i % N, Math.floor(i / N))) cells.push([i % N, Math.floor(i / N)]);
  const mx = cells.reduce((s, [x]) => s + x, 0) / cells.length, my = cells.reduce((s, [, y]) => s + y, 0) / cells.length;
  // (Once gone they are taken off the canvas, or the level change would show them again for a blink.)
  views.forEach((v, i) => {
    const x = i % N, y = Math.floor(i / N);
    if (v && !inFig(x, y)) v.move('gone', { delay: Math.hypot(x - mx, y - my) * 30, done: () => { if (views[i] === v) put(x, y, null); } });
  });
  const shine = new Graphics(); lightL.addChild(shine);
  tween(900, e => {
    shine.clear();
    for (const [x, y] of cells) {
      const k = Math.min(1, Math.max(0, (e - 0.25 - Math.hypot(x - mx, y - my) * 0.06) / 0.35));
      if (k > 0 && k < 1) tile(shine, y * N + x, 0, 1, 0.2).fill({ color: '#ffffff', alpha: 0.75 * Math.sin(k * Math.PI) });
    }
    kick();
  }, { done: () => shine.destroy() });
}
// The gust down a line (Jefe Ventilador): the line flashes blue and five streaks rush down it, each a white core on a
// blue edge so it shows on the white board too, with a few puffs blown out of its far end.
export function wind({ k, i, d }) {
  if (calm()) return;
  const g = new Graphics(), s = U + GAP, len = N * s, ms = 820;
  const lanes = [0.14, 0.32, 0.5, 0.68, 0.86].map((o, j) => ({ o, lag: [0.2, 0.08, 0, 0.12, 0.24][j], w: (j === 2 ? 0.14 : j % 2 ? 0.1 : 0.07) * U }));
  const rect = (lo, o, L, w) => k === 'row' ? [sx(0) + lo, sx(i) + o * U - w / 2, L, w] : [sx(i) + o * U - w / 2, sx(0) + lo, w, L];
  lightL.addChild(g);
  tween(ms, e => {
    g.clear();
    const flash = 0.35 * Math.sin(Math.min(1, e * 1.4) * Math.PI);
    if (flash > 0.01) g.roundRect(...(k === 'row' ? [sx(0), sx(i), len - GAP, U] : [sx(i), sx(0), U, len - GAP]), 0.24 * U).fill({ color: TRACE, alpha: flash });
    for (const { o, lag, w } of lanes) {
      const t = Math.max(0, Math.min(1, (e - lag) / (1 - lag))), head = t * (len + 3 * s), tail = Math.max(0, head - 3 * s);
      const a = Math.min(head, len), b = Math.min(tail, len), lo = d > 0 ? b : len - a, L = a - b;
      if (L < 1) continue;
      const fade = 1 - t * 0.5;
      g.roundRect(...rect(lo, o, L, w * 1.7), w).fill({ color: mix(TRACE, '#ffffff', 0.4), alpha: 0.8 * fade });
      g.roundRect(...rect(lo, o, L, w), w / 2).fill({ color: '#ffffff', alpha: fade });
    }
    kick();
  }, { done: () => g.destroy() });
  // Puffs out of the far end, as the streaks get there.
  const end = d > 0 ? N - 1 : 0, [ex, ey] = k === 'row' ? [end, i] : [i, end], c = center(ex, ey);
  setTimeout(() => bits(c.x + (k === 'row' ? d * U * 0.5 : 0), c.y + (k === 'row' ? 0 : d * U * 0.5), U * 0.8, mix(TRACE, '#ffffff', 0.4), 6), ms * 0.5);
}
// Pipo Acordeón grew (its face at x, y, from: its squares before): its bellows stretch out from the face with a spring.
export function accStretch(x, y, from) {
  const v = views[y * N + x], e = v?.ext, len = v?.cell.len || 1;
  if (!e || calm() || from >= len) return;
  const sign = Math.sign(e.scale.x) || 1, r = ((from - 1) * (U + GAP) + U) / ((len - 1) * (U + GAP) + U);
  tween(520, k => { if (!e.destroyed) e.scale.x = sign * (r + (1 - r) * k); kick(); }, { ease: EASE.spring });
  v.move({ ms: 360, ease: EASE.out, f: [[0, {}], [0.3, { sx: 1.06, sy: 0.94 }], [1, {}]] });
}
// Prisa en cadena: a spark runs from the one that ran out to the one beside it.
export function spark(x, y, X, Y) {
  if (calm()) return;
  const a = center(x, y), b = center(X, Y), g = new Graphics(); lightL.addChild(g);
  tween(260, e => { g.clear().circle(a.x + (b.x - a.x) * e - B.x, a.y + (b.y - a.y) * e - B.y, 0.14 * U * (1 - e * 0.4)).fill('#f6c445'); kick(); },
    { done: () => { g.destroy(); bits(b.x, b.y - U * 0.3, U * 0.5, '#f6c445', 4); } });
}
// Pipo Imán pulled: a few red sparks where each pipo lands.
// Pulled: each pipo slides to it; one that ends up stuck to the magnet hits it with a little knock (it squashes against
// it and bounces back a bit, the magnet jolts, a few sparks fly between them).
export function pullFx(moves) {
  if (calm()) return;
  for (const [x, y, X, Y] of moves) {
    const dx = Math.sign(X - x), dy = Math.sign(Y - y), m = views[(Y + dy) * N + X + dx];
    if (m?.cell.magnet == null) continue;
    setTimeout(() => {
      views[Y * N + X]?.move({ ms: 300, ease: EASE.out, f: [[0, {}], [0.3, { x: dx * 0.1, y: dy * 0.1, sx: dx ? 0.86 : 1.1, sy: dy ? 0.86 : 1.1 }], [0.65, { x: -dx * 0.05, y: -dy * 0.05 }], [1, {}]] });
      m.move({ ms: 260, ease: EASE.out, f: [[0, {}], [0.3, { x: dx * 0.06, y: dy * 0.06, r: (dx || dy) * 4 }], [1, {}]] });
      const c = center(X, Y); bits(c.x + dx * U / 2, c.y + dy * U / 2, U * 0.4, MAG_BAR, 4);
      sfx.snap(); kick();
    }, 470);
  }
}
// Blown pipos slide one square, leaning hard into the wind, overshoot a little and settle.
export function slide(cells, ms = 560) {
  for (const [x, y, X, Y] of cells) views[Y * N + X]?.move({ ms, ease: EASE.out, before: true, f: [[0, { x: (x - X) * (U + GAP) / U, y: (y - Y) * (U + GAP) / U, r: (X - x) * 16 }], [0.55, { x: (X - x) * 0.12, y: (Y - y) * 0.12, r: (X - x) * -6, sx: 1.06, sy: 0.94 }], [0.8, { x: (X - x) * -0.03, y: (Y - y) * -0.03 }], [1, {}]] });
  kick();
}
// Stuck no more: the goo under it stretches down and snaps, a few drops fly, and the pipo hops free (cell: as it is now).
export function unglue(x, y, cell, delay = 0) {
  const v = views[y * N + x], c = center(x, y);
  if (!v?.glueG || calm()) return setTimeout(() => put(x, y, cell), delay);
  tween(360, e => {
    v.glueG.scale.set(1 - e * 0.25, 1 + e * 1.1); v.glueG.alpha = 1 - e * e;
    if (v.glueF) { v.glueF.scale.set(1 + e * 0.1, 1 - e * 0.5); v.glueF.alpha = 1 - e; }
    kick();
  }, { delay, ease: EASE.in, done: () => {
    put(x, y, cell, { move: 'hop' }); bits(c.x, c.y + U * 0.35, U * 0.6, GLUE_DROP, 5); sfx.rip();
  } });
}
// Glue lands (Pegamento's splat, a pipo put on a glue spot): goo drops fly out round the square.
export function splat(x, y, delay = 0) {
  if (calm()) return;
  const c = center(x, y);
  setTimeout(() => { bits(c.x, c.y + U * 0.2, U * 0.8, GLUE, 6); bits(c.x, c.y + U * 0.2, U * 0.6, GLUE_DROP, 4); }, delay);
}
// Pipo Espejo copies (cell: what it is now): it turns on its upright axis, silver, and comes round as the copy, with
// a few silver bits and a flash from the one it copied (from: [x, y]).
export function mirrorFlip(x, y, cell, from, delay = 0) {
  const v = views[y * N + x], c = center(x, y);
  if (!v || calm()) return setTimeout(() => put(x, y, cell), delay);
  views[from[1] * N + from[0]]?.move('jump', { delay });
  v.move({ ms: 200, ease: EASE.in, hold: true, f: [[0, {}], [1, { sx: 0.04, sy: 1.06 }]] }, { delay, done: () => {
    put(x, y, cell, { move: { ms: 380, ease: EASE.out, before: true, f: [[0, { sx: 0.04, sy: 1.06 }], [0.6, { sx: 1.12, sy: 0.96 }], [1, {}]] } });
    bits(c.x, c.y, U * 0.8, MIRROR_EDGE, 5); bits(c.x, c.y, U * 0.6, '#ffffff', 3);
  } });
}
// Jefe Tinta inks a pipo: it is splashed and goes ink blue, with ink drops flying.
export function blot(x, y, cell, delay = 0) {
  setTimeout(() => {
    put(x, y, cell, { move: 'slap' });
    if (calm()) return;
    const c = center(x, y);
    bits(c.x, c.y, U * 0.9, BLOT, 6); bits(c.x, c.y, U * 0.6, BLOT_DEEP, 3);
  }, delay);
}
// Ink wiped off: the pipo hops with its color back, and the ink runs off in drops.
export function wipe(x, y, cell, delay = 0) {
  setTimeout(() => {
    put(x, y, cell, { move: 'hop' });
    if (calm()) return;
    const c = center(x, y);
    bits(c.x, c.y + U * 0.3, U * 0.6, BLOT, 5);
  }, delay);
}
// A crease ironed out: the pipo hops, smoother, with a few white bits.
// A crease ironed out: the pipo is pressed flat and hops back, smoother, with a puff of steam and a few white bits.
export function iron(x, y, cell, delay = 0) {
  const c = center(x, y);
  setTimeout(() => {
    put(x, y, cell, { move: 'hop' });
    if (calm()) return;
    bits(c.x, c.y, U * 0.7, '#ffffff', 5);
    // Steam: little clouds, white on a hard grey-blue shade so they show on the white board too.
    for (let k = 0; k < 3; k++) {
      const g = new Graphics(), dx = (k - 1) * 0.4 * U, r = 0.2 * U;
      for (const [col, dy] of [[STEAM_SHADE, 0.05 * U], ['#ffffff', 0]]) g.circle(-r * 0.8, dy, r * 0.75).circle(r * 0.8, dy, r * 0.75).circle(0, dy - r * 0.45, r).fill(col);
      flyBit(g, c.x + dx, c.y - 0.35 * U, [[0, { sx: 0.3, sy: 0.3, a: 0 }], [0.2, { y: -0.2 * U, sx: 1, sy: 1, a: 1 }], [0.7, { x: dx * 0.3, y: -0.75 * U, sx: 1.25, sy: 1.25, a: 1 }], [1, { x: dx * 0.4, y: -1 * U, sx: 1.4, sy: 1.4, a: 0 }]], 1250, k * 120, EASE.out);
    }
  }, delay);
}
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
  if (!calm()) paperAt.forEach((p, k) => { if (p) markWave(k, 1, 0, ((k % N) + Math.floor(k / N)) * 14); });
  // What the board was about to do (a boss's aim, a magnet, an accordion) shrinks away with its square; the cloud fades.
  // (One tween for all of them, in the pipos' wave: drawMarks once a frame.)
  const wave = k => ((k % N) + Math.floor(k / N)) * 14, ms = 280, total = ms + wave(N * N - 1);
  if (calm()) { aimK.fill(0); drawMarks(); } else tween(total, e => { for (let k = 0; k < N * N; k++) aimK[k] = 1 - EASE.in(Math.min(1, Math.max(0, (e * total - wave(k)) / ms))); drawMarks(); kick(); }, { ease: EASE.linear });
  if (cloudAt) setCloud(null, true);
  let k = 0;
  for (const pc of pieces) for (const p of pc?.pipos || []) p.move('gone', { delay: k++ * 20 });
}

// ---------- Tray ----------
let tray = null, pieces = [];
const gray = new ColorMatrixFilter(); gray.desaturate(); gray.alpha = 0.85;
// pieces: the tray's three (or null); enter: they pop out of their squares one by one; dead: the ones that fit nowhere.
function drawTrayBg() {
  trayBg.clear().roundRect(0, 4, T.w, T.h, 18).fill({ color: SHADE, alpha: 0.7 }).roundRect(0, 0, T.w, T.h, 18).fill('#ffffff');
  for (const z of T.zones) for (let k = 0; k < 25; k++) trayBg.roundRect(z.x - T.x + (k % 5) * (PC + 2), z.y - T.y + Math.floor(k / 5) * (PC + 2), PC, PC, 0.22 * PC).fill(SLOT2);
  trayBg.roundRect(0, 0, T.w, T.h, 18).fill(PAPER);
}
export function setTray(list, enter = false, dead = []) {
  tray = { pieces: list, dead };
  for (const pc of pieces) pc?.pipos.forEach(p => p.kill());
  piecesL.removeChildren().forEach(c => c.destroy({ children: true }));
  drawTrayBg();
  pieces = list.map((p, i) => {
    const z = T.zones[i];
    if (!p || !z) return null;
    const [w, h] = dims(p.shape), ct = new Container(), s = PC + 2;
    const px = z.x - T.x + Math.floor((5 - w) / 2) * s, py = z.y - T.y + Math.floor((5 - h) / 2) * s;
    ct.pivot.set((w * s - 2) / 2, (h * s - 2) / 2); ct.position.set(px + ct.pivot.x, py + ct.pivot.y);

    const pipos = p.shape.map(([x, y], k) => [x, y, p.cells?.[k] || { c: p.c }, k]).filter(([, , c]) => !isPart(c)).map(([x, y, cell, ci], k) => {
      const v = new Pipo(dress(cell), cell.big ? 2 * s - 2 : PC).at(x * s, y * s);
      // Tijeras: how far this pipo moved off when the piece was cut (laid out by main.js), so it can slide there.
      v.ci = ci; v.gap = (p.split?.gap[ci] || [0, 0]).map(d => d * s);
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
// Girar: the piece was just drawn turned; it swings in from the angle it had (degrees) to its place, with a little overshoot.
export function pieceTurn(i, from) {
  const pc = pieces[i]; if (!pc || !from) return;
  if (calm()) return kick();
  pc.ct.angle = from;
  tween(320, k => { if (!pc.ct.destroyed) pc.ct.angle = from * (1 - k); }, { ease: EASE.spring });
}
// A piece that will not do what was asked shakes its head.
export function pieceShake(i) {
  const pc = pieces[i]; if (!pc || calm()) return;
  tween(360, k => { if (!pc.ct.destroyed) pc.ct.angle = 9 * Math.sin(k * Math.PI * 3) * (1 - k); });
}
// keep: only the pipos of those cells go (a half of a cut piece); the rest stays in the tray.
export function pieceLift(i, on, keep) {
  const pc = pieces[i]; if (!pc) return;
  if (keep && on) pc.pipos.forEach(v => { v.root.visible = !keep.includes(v.ci); });
  else { pc.ct.visible = !on; pc.pipos.forEach(v => { v.root.visible = true; }); }
  kick();
}
// Tijeras cut a piece: the far half slides off from where it was, with a little spring.
export function pieceSnip(i) {
  const pc = pieces[i]; if (!pc || calm()) return;
  const home = pc.pipos.map(v => [v.root.x, v.root.y, ...v.gap]);
  tween(320, k => pc.pipos.forEach((v, n) => { const [x, y, gx, gy] = home[n]; if (!v.root.destroyed) v.root.position.set(x - gx * (1 - k), y - gy * (1 - k)); }), { ease: EASE.spring });
}
// A piece's box on the screen (client coordinates).
export function pieceRect(i) {
  const pc = pieces[i]; if (!pc) return null;
  // (From where the piece is drawn: a piece open at a cut sits in the middle of its area, maybe smaller.)
  const s = PC + 2, k = pc.ct.scale.x, width = (pc.w * s - 2) * k, height = (pc.h * s - 2) * k;
  const left = off.x + T.x + pc.ct.x - pc.ct.pivot.x * k, top = off.y + T.y + pc.ct.y - pc.ct.pivot.y * k;
  return { left, top, width, height, right: left + width, bottom: top + height };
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
  const pipos = p.shape.map(([x, y], k) => [x, y, p.cells?.[k] || { c: p.c }]).filter(([, , c]) => !isPart(c))
    .map(([x, y, cell]) => { const v = new Pipo(dress(cell), cell.big ? 2 * s - GAP : U).at(x * s, y * s); v.tx = v.lx = 0; v.ty = v.ly = 1; ct.addChild(v.root); return v; });
  ct.pivot.set(pw / 2, ph / 2); dragL.addChild(ct);
  // Above everything of the game screen while it moves (the tabs, the HUD).
  canvas.style.zIndex = 5;
  drag = { ct, pipos, pw, ph };
  const small = PC / U;
  if (!calm()) tween(220, k => ct.destroyed || ct.scale.set(sample([[0, { sx: small }], [0.7, { sx: 1.06 }], [1, { sx: 1 }]], k).sx), { ease: EASE.spring, from: true });
  kick();
}
export function dragMove(left, top) { if (drag && !drag.ct.destroyed) { drag.ct.position.set(left - off.x + drag.pw / 2, top - off.y + drag.ph / 2); kick(); } }
function dragEnd(d = drag) {
  if (!d) return;
  d.pipos.forEach(p => p.kill()); if (!d.ct.destroyed) d.ct.destroy({ children: true });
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
    tween(240, k => { if (d.ct.destroyed) return; d.ct.position.set(x0 + (x1 - x0) * k, y0 + (y1 - y0) * k); d.ct.scale.set(s0 + (s1 - s0) * k); }, {
      ease: EASE.out, done: () => {
        dragEnd(d); pieceLift(i, false);
        const pc = pieces[i];
        // (The tray may be drawn again meanwhile: a piece already gone is left alone.)
        if (pc && !calm()) tween(320, k => pc.ct.destroyed || pc.ct.scale.set(sample([[0, { sx: 0.8 }], [0.6, { sx: 1.08 }], [1, {}]], k).sx), { ease: EASE.spring });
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
let raf = 0, nextShine = Infinity, shineT = 0;
function kick() { if (!raf) raf = requestAnimationFrame(frame); }
function frame(now) {
  raf = 0;
  if (game.classList.contains('hide')) return;
  let live = false;
  nextShine = Infinity;
  for (const t of tweens) {
    const k = (now - t.t0) / t.ms;
    if (k < 0) { live = true; continue; }
    // One that breaks (what it moved was taken away) is dropped; it never stops the board from drawing.
    try { t.fn(t.ease(Math.min(1, k))); if (k >= 1) { tweens.delete(t); t.done?.(); } else live = true; }
    catch (e) { tweens.delete(t); reportError(e); }
  }
  for (const p of [...alive]) if (p.update(now)) live = true;
  if ((targets.length || windAim.length) && !calm()) { drawSlots(now); live = true; }
  renderer.render(root);
  if (live) kick();
  // Still: wake up for the next star's shine.
  else if (nextShine < Infinity) { clearTimeout(shineT); shineT = setTimeout(kick, Math.max(16, nextShine - performance.now())); }
}
export const redraw = kick;
