// Game rules. No DOM: used by the game and by the tests (node tests/engine.mjs).
// 9×9 board. Cell: null | object (see Special pipos) | HOLE. Colors: 'r','o','y','g','b'.
// Shaped boards (heart, star, Mochi...) mark the cells outside the shape as holes: nothing goes there,
// and a row or column is full when all its real cells are full.
import { rngOf, seeded, streams } from './rng.js';
import { P, CATALOG as C } from './catalog.js';

// Goes up when a rule changes how a game plays out: a replay only matches on the version it was played on.
export const ENGINE_VERSION = 18;

export const N = 9;
export const isHole = c => !!c?.hole;
// vapor: an empty square under Jefe Nube's cloud: nothing can go there, and it is not filled (see fullLines).
const real = c => c && !c.hole && !c.vapor;
const loose = c => real(c) && !c.baby;
export const PAL = ['r', 'o', 'y', 'g', 'b'];

// [shape, weight]. Big shapes show up less.
export const SHAPES = [
  [[[0, 0]], 2],
  [[[0, 0], [1, 0]], 3], [[[0, 0], [0, 1]], 3],
  [[[0, 0], [1, 0], [2, 0]], 3], [[[0, 0], [0, 1], [0, 2]], 3],
  [[[0, 0], [1, 0], [2, 0], [3, 0]], 2], [[[0, 0], [0, 1], [0, 2], [0, 3]], 2],
  [[[0, 0], [1, 0], [2, 0], [3, 0], [4, 0]], 1], [[[0, 0], [0, 1], [0, 2], [0, 3], [0, 4]], 1],
  [[[0, 0], [1, 0], [0, 1], [1, 1]], 3],
  [[[0, 0], [1, 0], [2, 0], [0, 1], [1, 1], [2, 1], [0, 2], [1, 2], [2, 2]], 1],
  [[[0, 0], [1, 0], [2, 0], [0, 1], [1, 1], [2, 1]], 1], [[[0, 0], [1, 0], [0, 1], [1, 1], [0, 2], [1, 2]], 1],
  [[[0, 0], [0, 1], [1, 1]], 2], [[[1, 0], [0, 1], [1, 1]], 2], [[[0, 0], [1, 0], [0, 1]], 2], [[[0, 0], [1, 0], [1, 1]], 2],
  [[[0, 0], [0, 1], [0, 2], [1, 2]], 1], [[[1, 0], [1, 1], [1, 2], [0, 2]], 1], [[[0, 0], [1, 0], [2, 0], [0, 1]], 1], [[[0, 0], [1, 0], [2, 0], [2, 1]], 1],
  [[[0, 0], [1, 0], [2, 0], [1, 1]], 1], [[[1, 0], [0, 1], [1, 1], [2, 1]], 1],
  [[[1, 0], [2, 0], [0, 1], [1, 1]], 1], [[[0, 0], [1, 0], [1, 1], [2, 1]], 1],
  [[[0, 0], [0, 1], [0, 2], [1, 2], [2, 2]], 1], [[[0, 0], [1, 0], [2, 0], [2, 1], [2, 2]], 1],
];
const WSUM = SHAPES.reduce((s, x) => s + x[1], 0);

export const emptyGrid = () => Array.from({ length: N }, () => Array(N).fill(null));
// Shape rows use '_' for a hole and anything else for a real cell; rows may be shorter than N (padded with holes).
export function shapedGrid(rows) {
  return Array.from({ length: N }, (_, y) => Array.from({ length: N }, (_, x) => (rows[y]?.[x] ?? '_') === '_' ? { hole: true } : null));
}
export const filledCount = grid => grid.flat().filter(real).length;
export const isEmptyBoard = grid => grid.every(r => r.every(c => !real(c)));
export const dims = shape => [Math.max(...shape.map(s => s[0])) + 1, Math.max(...shape.map(s => s[1])) + 1];

// Costura (Mau, 13 dic 2026): seams: [[x, y, 'v' | 'h']], one stitch per edge: 'v' between (x, y) and (x + 1, y), 'h'
// between (x, y) and (x, y + 1). No piece may cross a stitch (two of its squares side by side on its two sides). The
// engine keeps them on the grid too (grid.seams), so a placement check needs nothing else.
export const seamAt = (seams, x, y, d) => !!seams?.some(s => s[0] === x && s[1] === y && s[2] === d);
export function fits(grid, shape, gx, gy, seams = grid.seams) {
  if (!shape.every(([x, y]) => { const X = gx + x, Y = gy + y; return X >= 0 && Y >= 0 && X < N && Y < N && !grid[Y][X]; })) return false;
  if (!seams?.length) return true;
  const has = new Set(shape.map(([x, y]) => x + ',' + y));
  return !shape.some(([x, y]) => (has.has(x + 1 + ',' + y) && seamAt(seams, gx + x, gy + y, 'v')) || (has.has(x + ',' + (y + 1)) && seamAt(seams, gx + x, gy + y, 'h')));
}
export function spots(grid, shape, seams = grid.seams) {
  const out = [];
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (fits(grid, shape, x, y, seams)) out.push([x, y]);
  return out;
}
export const fitsAnywhere = (grid, shape, seams = grid.seams) => spots(grid, shape, seams).length > 0;
// Papel encerado (Mau, 13 dic 2026): paper { wax: [dx, dy], waxR: its region }. The squares of the piece just put that
// landed on wax slide that way, the leading ones first, until something is in the way: a pipo, the region's edge, the
// board's edge or a seam. A grandote does not slide. Moves them on the grid; returns [[x, y, to x, to y]].
export function waxSlide(g, paper, cells, seams = g.seams) {
  const out = [];
  if (!paper) return out;
  const lead = ([x, y]) => { const [dx, dy] = paper[y][x].wax; return dx * x + dy * y; };
  const on = cells.filter(([x, y]) => paper[y]?.[x]?.wax && real(g[y][x]) && !g[y][x].big).sort((a, b) => lead(b) - lead(a));
  for (const [x, y] of on) {
    const { wax: [dx, dy], waxR } = paper[y][x];
    let X = x, Y = y;
    const free = (X, Y) => inside(X + dx, Y + dy) && g[Y + dy][X + dx] === null && !seamAt(seams, Math.min(X, X + dx), Math.min(Y, Y + dy), dx ? 'v' : 'h');
    while (free(X, Y) && paper[Y + dy][X + dx]?.waxR === waxR) { X += dx; Y += dy; }
    // (Mau, 13 dic 2026: it carries on.) At the wax's last square, with the square past its edge free, it slides off onto
    // it and stops there.
    if (paper[Y][X]?.waxR === waxR && free(X, Y) && paper[Y + dy][X + dx]?.waxR !== waxR) { X += dx; Y += dy; }
    if (X !== x || Y !== y) { g[Y][X] = g[y][x]; g[y][x] = null; out.push([x, y, X, Y]); }
  }
  return out;
}
// Papel cuadriculado (Mau, 13 dic 2026): paper { quad: [dx, dy] } marks a square of a 2×2 region (from its top left).
// The four of a region full at once (any color; a clear pipo does not fill it) get a hit like a line's, once: returns
// the regions' top left squares.
export function quadHits(g, paper) {
  const out = [];
  paper?.forEach((row, y) => row.forEach((p, x) => { if (p?.quad && !p.quad[0] && !p.quad[1] && [[0, 0], [1, 0], [0, 1], [1, 1]].every(([a, b]) => real(g[y + b]?.[x + a]) && !g[y + b][x + a].glass)) out.push([x, y]); }));
  return out;
}

// A line counts only if it has real cells and all of them are filled (a hole counts as filled; the cloud's vapor and a
// clear pipo of Papel transparente do not).
const on = c => !!c && !c.vapor && !c.glass;
export function fullLines(grid) {
  const rows = [], cols = [];
  for (let i = 0; i < N; i++) {
    const row = grid[i], col = grid.map(r => r[i]);
    // (A line of babies only never counts: they stay, so it would clear again with every piece.)
    if (row.every(on) && row.some(loose)) rows.push(i);
    if (col.every(on) && col.some(loose)) cols.push(i);
  }
  return { rows, cols };
}
export const lineCells = (kind, i, grid) => [...Array(N)].map((_, k) => kind === 'row' ? [k, i] : [i, k]).filter(([x, y]) => !grid || !isHole(grid[y][x]));
// ---------- Special pipos ----------
// Cell: { c, holo?, layers?, gum?, star?, tape?, arrow?, old?, crate?, blob?, big?, painter?, rush?, strip?, mom?, baby?, gift?, rainbow? }
//  holo: the only one that shines; worth +50 when cleared (Infinito), +2 to each color goal its line holds (levels).
//  layers: colors of the stickers underneath, top first. A clear peels only the top one.
//  gum: when it peels it takes its same-color neighbors along (and keeps going through other gum).
//  star: goal sticker (a star in place of its face, shining); levels count how many you peel.
//  tape: a pipo made of tape that the roll drops; levels with a roll count how many you peel.
//  arrow: 'h' or 'v'. When it peels it takes its whole row ('h') or column ('v') along.
//  old: a pipo held down by N strips of tape, in a faded color of its own (shade); each clear tears one strip and with
//    the last one it is free: it stays on the board as a plain pipo of its color.
//  crate: a closed box held by one strip; a clear opens it and leaves what was inside in its place (inside: a cell, or
//    null for an empty box). Its color, or whether it holds anything, is a surprise until then.
//  blob: junk the boss spits; no color, one clear removes it.
//  big: [dx, dy], its corner in a 2×2 sticker (the grandote) whose top left corner is (x - dx, y - dy). It goes only when
//    the same move takes its four squares (two rows or two columns at once); otherwise none of it goes.
//  painter: when it is put down it paints its eight neighbors its color (a mom's babies take the color with her), and its
//    beret falls off: from then on it is a plain pipo.
//  rush: a count (3 to 9, each its own) that drops with every piece; at 0 it turns into a taped pipo (2 strips). Only on
//    the board. Prisa avanzada (Mau, 11 dic 2026): rushc (de color) drops only with a piece that brings its color, one
//    per piece (a painter that paints it changes which color counts); rushChain (en cadena), when it runs out, takes 1
//    off each Prisa beside it (side by side), which may run out and go on; rushPrize (con premio), peeled before it
//    runs out, gives +2 pieces (P.rush.prize; taped, the prize is lost).
//  strip: 'h' or 'v', a square of masking tape, part of a strip of 1 to 4 that sticks itself on the board every few
//    pieces; a: its first square, b: its last. No color; a line takes it, but that line does not count for a lines goal
//    and gives no points (the tape filled it, not you).
//  mom: turns until her next baby (every 2 pieces she puts one on an empty square around her, diagonals too).
//  baby: [mx, my], where its mom is. Lines never take a baby; it goes, with all its brothers, when its mom goes.
//  gift: a pipo wrapped as a present; when a line takes it, the player gets a help (main.js picks which).
//  rainbow: the rainbow help, a pipo of every color: in a full line it takes the color that line has most of.
//  clip: [dx, dy], a broche to its partner (always side by side). The two go only in the same move; if the move takes
//    one, the broche keeps it on the board. A Pipo Cangrejo beside it and the Despegador take the broche off.
//  staple: the broche is Remache's. rumple: the Pipo Arrugado is Arrugón's (it goes once ironed out).
//  snip: a Pipo Cangrejo (it was the Pipo Tijeras). When it goes it cuts each neighbor (side by side) the move did not touch: glue, a
//    crease, a broche, one strip of tape, one layer, or a square of masking tape.
//  sponge: Pipo Limpiador (Mau, 13 dic 2026). When it goes it cleans the paper of its square and its eight neighbors,
//    once: marks (stains, seals, prints of any color) and glue (a stuck pipo is free; a glue spot goes). Nothing else.
//  glass: Papel transparente (Mau, 13 dic 2026), a clear pipo: it takes its square but never fills a line. A line that
//    counts beside it (side by side) or an arrow through it makes it solid (a plain pipo from then on; a line it fills
//    waits for the next piece). glassBoss: Don Cristal's.
//  die: a Bordado (it was the Troquel). When it goes it opens the closed square (shut) nearest to it.
//  glue: it landed on a glue spot (Mancha de pegamento) and is stuck: the first hit only takes the glue off and it stays
//    (its color and its ability wait: no color goal, no tab, no gum or arrow, until it goes). It keeps its line full and
//    pure. Glue comes off before anything else it has (tape, layers, crease), never both in one move.
//  crease: a Pipo Arrugado's creases still to iron, 'h' and/or 'v'. A row (or an across arrow) irons 'h', a column (or a
//    down arrow) 'v'; ironed out it goes. Gum has no direction: it irons nothing. Only on the starting board.
//  grow: [dx, dy] on the end of a strip of masking tape that grows (Marea de cinta): every few pieces it grows one square
//    that way, onto an empty square only. Cut off, the rest of the strip stops.
//  mail: the Pipo Cartero (Entrega postal). No color; nothing takes it off (lines, gum, arrows, helps). Each full row
//    moves it one square up and each full column one to the right (up first; a line with masking tape moves nothing),
//    onto empty squares only: blocked, it waits (the steps it missed are lost). On a mailbox it delivers and goes.
//  blown: Jefe Ventilador moved it; a line that takes it for good hurts him (once per line, however many it holds).
//  mirror: a Pipo Espejo, silver and with no color (it fills a line but spoils a pure one, and nothing takes it off
//    until it copies: lines, arrows and gum leave it on its square, helps do not touch it). It copies the
//    first special pipo beside it (side by side; looked at up, left, down, right) for good: its color and its ability
//    (copyable). mirrored: it was a mirror (its silver edge stays).
//  acc: a Pipo Acordeón's face, [dx, dy] the way its bellows grow; accLeft: pieces until it grows. fold: [dx, dy] from
//    a square of its bellows to its face. One pipo over up to P.accordion.max squares, each of its color: whatever takes
//    one square takes all of it (if one square is held, by glue or ink, all of it stays). See accTurn.
//  magnet: a Pipo Imán, pieces until it pulls (magnetTurn).
//  shadow: Jefe Sombra's copy of a piece: no color (it fills a line but spoils a pure one; nothing paints it, gum does
//    not take it), it goes like a plain pipo.
//  blot: Jefe Tinta's ink. It keeps its color and ability underneath, but neither works: no color goal, tab, pure line,
//    gum, painter or ability until it goes. The first hit only wipes it (like glue), any hit: a line, an arrow, a Pipo
//    Cangrejo, Borrador, Despegador; Pincel wipes it and paints it.
// Holes that are not the board's shape: torn (papel rasgado: a line through a square beside it mends it), shut (a
// closed square a Bordado opens), folded (Papel plegado: folded paper over the board; state.folds keeps its count and
// what it hides) and gone (Papel perforado: torn off the board for good). Like a shape's holes, nothing goes there and a line is full without them.
// The paper under the pipos (state.paper, levels only): null | { mark, c?, carbon?, boss? }. mark: 'stain' (a stain to
// clean), 'seal' (a seal on the level's paper, or Matasellos' with boss) or 'print' (carbon paper's, of color c). A mark is cleaned
// when a pipo on it goes for good (not one that only loses a layer or a strip); a print only by a pipo of its color.
// carbon: carbon paper; a pipo that goes off it leaves a print of its color, once: cleaned, it is plain paper again.
// Never two marks on one square. glue: a glue spot (on its own or with a mark); a pipo the player puts on it takes it.
// mailbox: where a Pipo Cartero delivers its letter (its square is closed on the board: { hole, mailbox }). trace: a square of the figure to trace (Calcar).
// plate: a square of the hidden picture (Descubrir la lámina); shown once a pipo on it goes for good (not one that only
// loses a protection, nor masking tape or a blob), and it stays shown.
const NEIGH = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const AROUND = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]];
// What glue can stick: any pipo, a crate or a taped pipo; not masking tape, blobs or babies.
export const stickable = c => real(c) && !c.strip && !c.blob && !c.baby && !c.mail;
// A help or a Pipo Cangrejo irons one crease of a Pipo Arrugado (the across one first); ironed out, it is a plain pipo
// that stays.
const iron = c => { c.crease = c.crease.includes('h') ? c.crease.replace('h', '') : c.crease.slice(1); if (!c.crease) delete c.crease; };
const babiesOf = (g, mx, my) => g.flatMap((row, y) => row.flatMap((c, x) => c?.baby && c.baby[0] === mx && c.baby[1] === my ? [[x, y]] : []));
const inside = (x, y) => x >= 0 && y >= 0 && x < N && y < N;

// ---------- Event log ----------
// state.log (when there is one; the bot's trial boards have none): what happened, in order, to debug and replay.
// { at: the move it happened in, type, ...where and what }.
const LOG_MAX = 3000;
export function emit(state, type, data = {}) {
  const log = state.log;
  if (!log) return;
  log.push({ at: state.moves?.length ?? 0, type, ...data });
  if (log.length > LOG_MAX) log.splice(0, log.length - LOG_MAX);
}
const at = list => list.map(([x, y]) => [x, y]);

// A sleeping Dormilón keeps its color but spoils its line's one color.
export function isPure(grid, cells) {
  const c = grid[cells[0][1]][cells[0][0]]?.c;
  return !!c && cells.every(([x, y]) => grid[y][x].c === c && !grid[y][x].asleep && !grid[y][x].blot);
}

// Pipo Espejo (Mau, 11 dic 2026): what it copies (its color comes along); never another mirror, a mirrored one, a
// Camaleón, a mom or a baby, a grandote, a gift, the cartero, nor an ability that ink switched off.
const COPIES = ['holo', 'arrow', 'gum', 'star', 'painter', 'snip', 'die', 'sponge'];
// (The Espejo does not copy a Director: its hits would add up with the original's.)
const LOOK = [[0, -1], [-1, 0], [0, 1], [1, 0]];
export const copyable = t => real(t) && !!t.c && !t.blot && !t.glass && !t.mirror && !t.mirrored && !t.black && !t.mail && !t.gift && !t.big && t.mom == null && !t.baby && COPIES.some(k => t[k]);
// Every mirror with something to copy beside it copies it. Returns [[x, y, from x, from y]]. The «Copias» goal counts
// each copy as it happens.
export function reflect(state) {
  const g = state.grid, out = [];
  g.forEach((row, y) => row.forEach((c, x) => {
    if (!c?.mirror) return;
    const from = LOOK.map(([dx, dy]) => [x + dx, y + dy]).find(([X, Y]) => inside(X, Y) && copyable(g[Y][X]));
    if (!from) return;
    const t = g[from[1]][from[0]], now = { c: t.c, mirrored: true };
    for (const k of COPIES) if (t[k]) now[k] = t[k];
    if (c.blown) now.blown = true;
    row[x] = now;
    out.push([x, y, ...from]);
  }));
  if (!out.length) return out;
  emit(state, 'mirror', { cells: out });
  const goal = state.goals?.find(goal => goal.kind === 'mirror' && goal.have < goal.need);
  if (goal) { goal.have = Math.min(goal.need, goal.have + out.length); emit(state, 'goal', { kind: 'mirror', have: goal.have, need: goal.need }); }
  return out;
}
// What Jefe Tinta can ink: a pipo with a color, already free of anything that holds it or belongs to another.
export const blottable = c => real(c) && !!c.c && !c.blot && !c.glass && !c.sponge && !c.acc && !c.fold && !c.baby && c.mom == null && !c.big && !c.strip && !c.blob && !c.crate && !c.old && !c.tape && !c.mail && !c.glue && !c.crease && !c.clip && c.rush == null && !c.asleep && !c.gift && !c.rainbow;
// Descubrir la lámina: its squares (need) and how many are shown (have).
function plateCount(paper) {
  let need = 0, have = 0;
  paper?.forEach(row => row.forEach(p => { if (p?.plate) { need++; if (p.shown) have++; } }));
  return { need, have };
}

// Calcar: how many squares the figure has (need) and how many have a pipo on them (have).
function traceCount(paper, g) {
  let need = 0, have = 0;
  paper?.forEach((row, y) => row.forEach((p, x) => { if (p?.trace) { need++; if (real(g[y][x])) have++; } }));
  return { need, have };
}

// Entrega postal: each Pipo Cartero goes up `ups` squares, then right `rights`, onto empty squares only (blocked, it
// waits and the steps it missed are lost); on a mailbox it delivers its letter and leaves the board. The top ones move
// first going up and the right ones going right, so two carteros never block each other by turn order.
// Returns [[from x, from y, to x, to y, delivered]].
function deliver(state, ups, rights) {
  const g = state.grid, out = [];
  if (!ups && !rights) return out;
  const carteros = [];
  g.forEach((row, y) => row.forEach((c, x) => { if (c?.mail) carteros.push({ x, y, x0: x, y0: y }); }));
  const step = (m, dx, dy, n) => {
    for (let k = 0; k < n && !m.done; k++) {
      const X = m.x + dx, Y = m.y + dy;
      if (!inside(X, Y) || (g[Y][X] !== null && !g[Y][X].mailbox)) return;
      // (Into the mailbox he hands in his letter and is gone; the mailbox stays.)
      if (g[Y][X]?.mailbox) { g[m.y][m.x] = null; m.x = X; m.y = Y; m.done = true; return; }
      g[Y][X] = g[m.y][m.x]; g[m.y][m.x] = null; m.x = X; m.y = Y;
    }
  };
  for (const m of carteros.sort((a, b) => a.y - b.y)) step(m, 0, -1, ups);
  for (const m of carteros.sort((a, b) => b.x - a.x)) step(m, 1, 0, rights);
  for (const m of carteros) if (m.x !== m.x0 || m.y !== m.y0) out.push([m.x0, m.y0, m.x, m.y, !!m.done]);
  return out;
}

// Places the piece and clears full lines. Returns everything the screen needs to animate.
// state: { grid, combo, sinceClear, score }
// Every move resolves in this fixed order (move() below runs the whole of it):
//  1. The piece goes down (the state was copied before, for Deshacer).
//  2. Before any line: painters paint.
//  3. Full lines: rows, columns, pure ones.
//  4. The chain: gum and arrows, in a queue that takes each cell once, so nothing goes off twice in one move.
//  5. What holds: tape strips, layers, crates, grandotes (whole or not at all), babies (they go with their mom).
//     Each one takes one hit per move, however many lines cross it.
//  6. Results: points, combo, goals (scoreGoals), helps from gifts.
//  7. The board's own turn: boss, roll, rush, moms, masking tape. What they put down may fill a line, but the line
//     waits for the player's next piece (it goes in that move's step 3, like any other).
//  8. The end: won, out of pieces, out of room, new pieces.
export function play(state, piece, gx, gy) {
  const g = state.grid;
  if (state.seams) g.seams = state.seams;
  piece.shape.forEach(([x, y], k) => { g[gy + y][gx + x] = structuredClone(piece.cells?.[k] || { c: piece.c }); });
  emit(state, 'place', { cells: piece.shape.map(([x, y]) => [gx + x, gy + y]) });
  // Papel encerado: what landed on wax slides first; from here on the piece is where it ended up.
  const slid = waxSlide(g, state.paper, piece.shape.map(([x, y]) => [gx + x, gy + y]));
  if (slid.length) emit(state, 'slide', { cells: slid });
  const placed = piece.shape.map(([x, y]) => { const m = slid.find(s => s[0] === gx + x && s[1] === gy + y); return m ? [m[2], m[3]] : [gx + x, gy + y]; });
  // A pipo put on a glue spot is stuck.
  const stuck = [];
  if (state.paper) for (const [x, y] of placed) {
    const p = state.paper[y][x];
    if (!p?.glue || !stickable(g[y][x])) continue;
    g[y][x].glue = true; stuck.push([x, y]);
    const { glue, ...rest } = p;
    state.paper[y][x] = Object.keys(rest).length ? rest : null;
  }
  if (stuck.length) emit(state, 'stick', { cells: stuck });
  // A Camaleón negro takes the color of the first pipo put beside it (side by side, from the player's piece) and keeps
  // it: a plain pipo of that color from then on (with the face of its color), before painters and lines (so its line
  // can be pure).
  // tinted: [[x, y, the cell as it is now]].
  // (One in the piece itself waits for the next piece put beside it: Infinito brings them in pieces.)
  const tinted = [], own = new Set(placed.map(([x, y]) => y * N + x));
  for (const [x, y] of placed) for (const [dx, dy] of NEIGH) {
    const t = g[y + dy]?.[x + dx], c = g[y][x].c;
    if (t?.black && c && !own.has((y + dy) * N + x + dx)) { delete t.black; delete t.face; t.c = c; tinted.push([x + dx, y + dy, structuredClone(t)]); }
  }
  if (tinted.length) emit(state, 'tint', { cells: at(tinted) });
  // A Pipo Espejo beside the piece copies what came (before painters: a copied painter paints too, once).
  const mirrored = reflect(state);
  // A painter paints its eight neighbors (the whole grandote, a mom and her babies), before any line is looked at.
  // painted: [{ x, y, c, cells: [[x, y, the cell as painted]] }] (a line may take them right after); one per painter, even
  // with nothing to paint (its beret falls all the same).
  const painted = [];
  for (const [x, y] of [...placed, ...mirrored]) {
    const p = g[y][x];
    if (!p?.painter) continue;
    const cells = paintAround(g, x, y, p.c);
    delete p.painter;
    painted.push({ x, y, c: p.c, cells });
    emit(state, 'paint', { x, y, c: p.c, cells: at(cells) });
  }
  // Calcar: the whole figure taken at once, looked at with the piece down and before any line takes part of it.
  const traced = !!state.paper?.some((row, y) => row.some(p => p?.trace)) && state.paper.every((row, y) => row.every((p, x) => !p?.trace || real(g[y][x])));
  const { rows, cols } = fullLines(g);
  const lines = [...rows.map(i => ['row', i]), ...cols.map(i => ['col', i])];
  const taped = ([k, i]) => lineCells(k, i, g).some(([x, y]) => g[y][x].strip);
  const tapedLines = lines.filter(taped).length, counts = lines.filter(l => !taped(l));
  // The Pipo Cartero's steps: full rows up, full columns right (a line with masking tape moves nothing).
  const ups = rows.filter(i => !taped(['row', i])).length, rights = cols.filter(i => !taped(['col', i])).length;
  // A rainbow in a full line takes the color that line has most of (so the line can still be pure).
  for (const [k, i] of lines) {
    const cells = lineCells(k, i, g).map(([x, y]) => g[y][x]), count = {};
    for (const c of cells) if (c.c && !c.rainbow && !c.blot) count[c.c] = (count[c.c] || 0) + 1;
    const top = Object.keys(count).sort((a, b) => count[b] - count[a])[0] || PAL[0];
    for (const c of cells) if (c.rainbow && !c.c) c.c = top;
  }
  let points = piece.shape.length, pure = 0, holo = 0, boardClear = false;
  let shadows = 0, stars = 0, tapes = 0, bigs = 0, brushed = 0, stapled = 0, rumpled = 0, rolled = 0, clocked = 0, pleated = 0, moms = 0, marks = 0, clips = 0, blownLines = 0, post = [];
  const pureLines = [], holos = [], prizes = [], lit = [], shine = new Set(), light = {}, solid = [], scrubbed = [];
  let crystal = 0;
  const directors = [], directorExtra = [];
  let delayed = false;
  const tornOff = [], off = new Set(), extra = {}, unfolded = [], dissipated = [];
  const unglued = [], wiped = [], revealed = [], ironed = [], removed = [], peeled = [], torn = [], unstuck = [], freed = [], woke = [], snipped = [], cut = [], repaired = [], opened = [], cleaned = [], inked = [], gifts = [], gumExtra = [], arrowExtra = [], arrowLines = [], held = [], colors = {}, rowCount = {}, colCount = {};
  // Papel cuadriculado: its regions full now get their hit (no line: it does not add to the combo, it is not pure, it
  // irons no crease and takes no grandote).
  const quads = quadHits(g, state.paper);
  if (lines.length || quads.length) {
    if (lines.length) { state.combo++; state.sinceClear = 0; }
    for (const [k, i] of lines) { const cells = lineCells(k, i, g); if (isPure(g, cells)) { pure++; pureLines.push([k, i, g[cells[0][1]][cells[0][0]].c]); } }
    const set = new Map();
    // (A Pipo Espejo that has not copied yet stays, like the cartero: Mau, 11 dic 2026.)
    for (const [k, i] of lines) for (const [x, y] of lineCells(k, i, g)) if (!g[y][x].baby && !g[y][x].mail && !g[y][x].mirror) set.set(y * N + x, [x, y]);
    for (const [qx, qy] of quads) for (const [a, b] of SQUARE) { const X = qx + a, Y = qy + b, c = g[Y][X]; if (!c.baby && !c.mail && !c.mirror && !c.big) set.set(Y * N + X, [X, Y]); }
    // Gum and arrows take more cells along, and those can set off more gum and arrows.
    const queue = [...set.values()];
    const take = (X, Y, list) => {
      // (A clear pipo an arrow reaches is made solid, and stays.)
      if (inside(X, Y) && g[Y][X]?.glass) { if (!solid.some(([a, b]) => a === X && b === Y)) solid.push([X, Y]); return; }
      if (!inside(X, Y) || !real(g[Y][X]) || g[Y][X].baby || g[Y][X].mail || g[Y][X].mirror || set.has(Y * N + X)) return;
      set.set(Y * N + X, [X, Y]); list.push([X, Y]); queue.push([X, Y]);
    };
    // dirs: which ways each square is hit (a Pipo Arrugado irons a crease per way): rows and across arrows 'h', columns
    // and down arrows 'v'; gum none.
    const dirs = new Map(), hitWay = (x, y, d) => dirs.set(y * N + x, (dirs.get(y * N + x) || '') + d);
    for (const r of rows) for (const [x, y] of lineCells('row', r, g)) hitWay(x, y, 'h');
    for (const c of cols) for (const [x, y] of lineCells('col', c, g)) hitWay(x, y, 'v');
    while (queue.length) {
      const [x, y] = queue.shift(), cell = g[y][x];
      // Stuck or inked: its ability waits until it goes.
      if (cell.glue || cell.blot) continue;
      // (Gum does not know an inked pipo's color.)
      if (cell.gum) for (const [dx, dy] of NEIGH) if (g[y + dy]?.[x + dx]?.c === cell.c && !g[y + dy][x + dx].blot && !g[y + dy][x + dx].glass) take(x + dx, y + dy, gumExtra);
      // Pipo Director: up to two special pipos of its row or column (the nearest first; ties: row before column, then
      // left or up first) get a hit, and do their thing if they go. Never another Director nor a mom.
      if (cell.director) for (const [X, Y] of directed(g, x, y, set)) { directors.push([x, y, X, Y]); take(X, Y, directorExtra); }
      if (cell.arrow) {
        arrowLines.push(cell.arrow === 'h' ? ['row', y] : ['col', x]);
        for (let k = 0; k < N; k++) { cell.arrow === 'h' ? take(k, y, arrowExtra) : take(x, k, arrowExtra); hitWay(...(cell.arrow === 'h' ? [k, y] : [x, k]), cell.arrow); }
      }
    }
    // Glue first: the hit only takes it off and the pipo stays. Then a Pipo Arrugado irons the creases its hits cross;
    // with one left, it stays. (Before grandotes and broches: what stays holds them too.)
    const kept = new Set(); // what a hit reached but stays: nothing else touches it this move
    // Lamparita: the eight squares round a lamp already on shine (several lamps do not add up).
    g.forEach((row, y) => row.forEach((c, x) => { if (c?.lamp && c.lit) for (const [dx, dy] of AROUND) if (inside(x + dx, y + dy)) shine.add((y + dy) * N + x + dx); }));
    for (const [k, [x, y]] of [...set]) {
      const cell = g[y][x];
      // An unlit Lamparita: the hit only turns it on.
      if (cell.lamp && !cell.lit) { cell.lit = P.lamp.lasts; lit.push([x, y]); set.delete(k); kept.add(k); continue; }
      if (cell.glue) { delete cell.glue; unglued.push([x, y]); set.delete(k); kept.add(k); continue; }
      // Ink: the hit only wipes it, like glue.
      if (cell.blot) { delete cell.blot; wiped.push([x, y]); set.delete(k); kept.add(k); continue; }
      if (!cell.crease) continue;
      const left = [...cell.crease].filter(d => !dirs.get(k)?.includes(d)).join('');
      if (!left) continue;
      if (left !== cell.crease) { cell.crease = left; ironed.push([x, y]); }
      set.delete(k); kept.add(k);
    }
    // Papel transparente: a clear pipo beside a line that counts (side by side) is made solid.
    g.forEach((row, Y) => row.forEach((t, X) => {
      if (t?.glass && !solid.some(([a, b]) => a === X && b === Y) && NEIGH.some(([dx, dy]) => { const a = X + dx, b = Y + dy; return inside(a, b) && !isHole(g[b][a]) && counts.some(([k, i]) => k === 'row' ? i === b : i === a); })) solid.push([X, Y]);
    }));
    for (const [X, Y] of solid) { const t = g[Y][X]; delete t.glass; if (t.glassBoss) { delete t.glassBoss; crystal++; } }
    // A line (or what it set off) that touches any of a lamp's eight squares turns it on.
    g.forEach((row, y) => row.forEach((c, x) => {
      if (!c?.lamp || c.lit || set.has(y * N + x)) return;
      if (AROUND.some(([dx, dy]) => set.has((y + dy) * N + x + dx) || kept.has((y + dy) * N + x + dx))) { c.lit = P.lamp.lasts; lit.push([x, y]); }
    }));
    // A Pipo Acordeón goes whole: a hit on any square takes all of them; if a square of it is held (glue, ink), all
    // of it stays.
    const accs = new Map();
    for (const k of [...set.keys(), ...kept]) { const x = k % N, y = Math.floor(k / N), c = g[y][x]; if (c?.acc || c?.fold) { const parts = accParts(g, x, y); accs.set(parts[0].join(), parts); } }
    for (const parts of accs.values()) {
      const keys = parts.map(([x, y]) => y * N + x);
      // (A part the hit did not reach yet loses its glue or ink now, like one it reached.)
      parts.forEach(([x, y], j) => {
        const c = g[y][x], k = keys[j];
        if (set.has(k) || kept.has(k)) return;
        if (c.glue) { delete c.glue; unglued.push([x, y]); kept.add(k); } else if (c.blot) { delete c.blot; wiped.push([x, y]); kept.add(k); }
      });
      if (keys.some(k => kept.has(k))) for (const k of keys) { set.delete(k); kept.add(k); }
      else parts.forEach(([x, y], j) => set.set(keys[j], [x, y]));
    }
    // What each full line holds, by color (tabs count it), before anything moves: what goes, not what stays (taped pipos
    // and crates have no color yet).
    const tally = cells => cells.reduce((t, [x, y]) => { const cell = g[y][x]; return cell?.c && !cell.baby && set.has(y * N + x) ? { ...t, [cell.c]: (t[cell.c] || 0) + 1 } : t; }, {});
    for (const r of rows) rowCount[r] = tally(lineCells('row', r, g));
    for (const c of cols) colCount[c] = tally(lineCells('col', c, g));
    // A grandote goes only whole: if the move does not take its four squares, it keeps all four.
    for (const [k, [x, y]] of [...set]) {
      const b = g[y][x].big;
      if (!b) continue;
      const ax = x - b[0], ay = y - b[1], all = [[0, 0], [1, 0], [0, 1], [1, 1]].every(([a, c]) => set.has((ay + c) * N + ax + a));
      if (!all) { set.delete(k); if (!held.some(([X, Y]) => X === ax && Y === ay)) held.push([ax, ay]); }
    }
    // A broche: if the move takes only one of its two pipos, that one stays too.
    for (const [k, [x, y]] of [...set]) {
      const cl = g[y][x].clip;
      if (cl && !set.has((y + cl[1]) * N + x + cl[0])) { set.delete(k); held.push([x, y]); }
    }
    // Papel perforado (Mau, 11 dic 2026): its line full (not with masking tape) tears off the paper from it to the edge,
    // with everything on it: it all goes, whatever holds it (no strip, glue or layer to take off first; layers count
    // their colors; a crate goes unopened), and counts for the goals. Only that line counts as a line. What the paper
    // takes sets nothing off (gum and arrows went before; a Cangrejo or a Bordado on it does nothing).
    for (const perf of state.perf || []) {
      if (!counts.some(([k, i]) => k === perf.k && i === perf.i)) continue;
      if (perf.boss) pleated += P.pliegue.tear;
      for (let a = perf.i; a >= 0 && a < N; a += perf.side) for (let b = 0; b < N; b++) {
        const [x, y] = perf.k === 'row' ? [b, a] : [a, b], c = g[y][x], k = y * N + x;
        if (c?.gone) continue;
        tornOff.push([x, y]); off.add(k);
        if (!real(c)) continue;
        // (Remache's broche goes with it: its partner is free.)
        if (c.clip && c.staple) { const q = g[y + c.clip[1]]?.[x + c.clip[0]]; if (q) { delete q.clip; delete q.staple; } stapled++; }
        for (const f of ['glue', 'blot', 'crease', 'clip', 'staple', 'marked', 'asleep']) delete c[f];
        if (c.old) { g[y][x] = { c: c.shade, ...(c.face ? { face: c.face } : {}) }; }
        if (c.layers) { for (const lc of c.layers) extra[lc] = (extra[lc] || 0) + 1; delete c.layers; }
        if (c.crate) { removed.push([x, y, c]); g[y][x] = null; set.delete(k); continue; }
        set.set(k, [x, y]);
      }
    }
    // A mom that goes takes all her babies with her.
    for (const [x, y] of [...set.values()]) if (g[y][x].mom != null) for (const [bx, by] of babiesOf(g, x, y)) set.set(by * N + bx, [bx, by]);
    // A holo in a level: +2 to each color goal whose color is in its line (the lines and arrow lines that took it, read
    // before anything moves; one that only gum took counts its own color). holos: [{ x, y, colors }].
    const across = [...lines, ...arrowLines];
    for (const [x, y] of set.values()) {
      if (!g[y][x].holo) continue;
      const mine = across.filter(([k, i]) => k === 'row' ? i === y : i === x);
      // (Not the colors of what was inked: it was wiped this move, but its color did not show.)
      const colors = new Set(mine.length ? mine.flatMap(([k, i]) => lineCells(k, i, g).filter(([X, Y]) => !wiped.some(([a, b]) => a === X && b === Y)).map(([X, Y]) => g[Y][X]?.c).filter(Boolean)) : [g[y][x].c]);
      holos.push({ x, y, colors: [...colors] });
    }
    // Jefe Ventilador: each full line that takes a pipo he moved for good (not one that only loses a protection).
    const goes = c => !c.old && !c.crate && !c.layers?.length;
    blownLines = lines.filter(([k, i]) => lineCells(k, i, g).some(([x, y]) => g[y][x]?.blown && set.has(y * N + x) && goes(g[y][x]))).length;
    // Don Borrón's marks the move takes: each one takes 1 off him.
    for (const [x, y] of set.values()) if (g[y][x].marked) marks++;
    // Points: masking tape is worth nothing, and a line it filled does not multiply.
    const tape = [...set.values()].filter(([x, y]) => g[y][x].strip).length;
    const base = 10 * (set.size - tape) * (lines.length - tapedLines) + (lines.length ? 0 : 20 * set.size);
    for (const [x, y] of set.values()) {
      const cell = g[y][x];
      if (cell.holo) holo++;
      if (cell.big && !cell.big[0] && !cell.big[1]) bigs++;
      if (cell.brush && !cell.big[0] && !cell.big[1]) brushed += 4;
      if (cell.beret) brushed++;
      if (cell.mom != null) moms++;
      if (cell.clip && cell.clip[0] + cell.clip[1] > 0) { clips++; if (cell.staple) stapled++; }
      // Arrugón's crumpled pipo, ironed out and gone.
      if (cell.rumple) rumpled++;
      // Don Rollo's: a square of his tide, or his Prisa before 0.
      if (cell.tid != null || (cell.rushBoss && cell.rush > 0)) rolled++;
      // Contrarreloj's: his Prisa before 0.
      if (cell.rushBoss && cell.rush > 0) clocked++;
      if (cell.old) {
        if (--cell.old > 0) { torn.push([x, y, cell]); continue; }
        // Free: it stays, a plain pipo of its own color now.
        g[y][x] = { c: cell.shade, ...(cell.face ? { face: cell.face } : {}) };
        unstuck.push([x, y, g[y][x]]); continue;
      }
      if (cell.crate) {
        // Opened: whatever was inside stays in its place.
        g[y][x] = cell.inside ? structuredClone(cell.inside) : null;
        freed.push([x, y, cell, g[y][x]]); continue;
      }
      if (cell.c) colors[cell.c] = (colors[cell.c] || 0) + 1;
      // (In a lit lamp's light it counts twice for color goals: not for Colección or tabs.)
      if (cell.c && shine.has(y * N + x)) light[cell.c] = (light[cell.c] || 0) + 1;
      if (cell.rushPrize && cell.rush > 0) prizes.push([x, y]);
      if (cell.shadow) shadows++;
      if (cell.star) stars++;
      if (cell.tape) tapes++;
      if (cell.gift) gifts.push([x, y]);
      if (cell.layers?.length) {
        const [c, ...rest] = cell.layers;
        g[y][x] = rest.length ? { c, layers: rest } : { c };
        if (cell.blown) g[y][x].blown = true;
        peeled.push([x, y, cell]);
      } else { removed.push([x, y, cell]); g[y][x] = null; }
    }
    // A Dormilón next to a square the move took (side by side) wakes up: from now on it is a plain pipo of its color.
    for (const [x, y] of set.values()) for (const [dx, dy] of NEIGH) {
      const t = g[y + dy]?.[x + dx];
      if (t?.asleep && !set.has((y + dy) * N + x + dx)) { delete t.asleep; woke.push([x + dx, y + dy]); }
    }
    // A Pipo Cangrejo that went cuts each neighbor the move did not touch (side by side): a broche (both its pipos stay,
    // free), else one strip of tape, else one layer. One hit per move, like a line. cut: the squares its claws cut.
    const hit = new Set([...set.keys(), ...kept]);
    for (const [x, y, cell] of removed) if (cell.snip && !off.has(y * N + x)) for (const [dx, dy] of NEIGH) {
      const X = x + dx, Y = y + dy, t = g[Y]?.[X];
      if (!real(t) || hit.has(Y * N + X)) continue;
      if (t.blot) { delete t.blot; wiped.push([X, Y]); }
      else if (t.glue) { delete t.glue; unglued.push([X, Y]); }
      else if (t.crease) { iron(t); ironed.push([X, Y]); if (t.rumple && !t.crease) { delete t.rumple; rumpled++; } }
      // Masking tape beside it (a strip or the tide): that square goes.
      else if (t.strip) { removed.push([X, Y, t]); g[Y][X] = null; if (t.tid != null) rolled++; }
      else if (t.clip) {
        const px = X + t.clip[0], py = Y + t.clip[1];
        if (t.staple) stapled++;
        delete g[py][px].clip; delete t.clip; delete g[py][px].staple; delete t.staple; hit.add(py * N + px);
        snipped.push([X, Y], [px, py]);
      } else if (t.old) {
        if (--t.old > 0) torn.push([X, Y, t]);
        else { g[Y][X] = { c: t.shade, ...(t.face ? { face: t.face } : {}) }; unstuck.push([X, Y, g[Y][X]]); }
      } else if (t.layers?.length) {
        const [c, ...rest] = t.layers;
        g[Y][X] = rest.length ? { c, layers: rest } : { c };
        peeled.push([X, Y, t]);
      } else continue;
      hit.add(Y * N + X); cut.push([X, Y]);
    }
    // Torn paper beside a full line (side by side; the line's own squares, not its holes) is mended: an empty square.
    const mend = [];
    g.forEach((row, Y) => row.forEach((t, X) => {
      if (t?.torn && NEIGH.some(([dx, dy]) => { const a = X + dx, b = Y + dy; return inside(a, b) && !g[b][a]?.hole && (rows.includes(b) || cols.includes(a)); })) mend.push([X, Y]);
    }));
    for (const [X, Y] of mend) { g[Y][X] = null; repaired.push([X, Y]); }
    // A Bordado (it was the Troquel) that went opens the closed square nearest to it (the first in reading order if two are as near).
    for (const [x, y, cell] of removed) if (cell.die && !off.has(y * N + x)) {
      let best = null;
      g.forEach((row, Y) => row.forEach((t, X) => { const d = Math.abs(X - x) + Math.abs(Y - y); if (t?.shut && (!best || d < best[2])) best = [X, Y, d]; }));
      if (best) { g[best[1]][best[0]] = null; opened.push([best[0], best[1], x, y]); } // [square, Bordado it came from]
    }
    // The paper under what went for good: its mark is cleaned (a print only by a pipo of its color); then carbon paper
    // leaves a print of the pipo's color, where there is no mark left.
    if (state.paper) for (const [x, y, cell] of removed) {
      if (cell.strip || cell.blob) continue;
      // Descubrir la lámina: its square is shown for good.
      if (state.paper[y][x]?.plate && !state.paper[y][x].shown) { state.paper[y][x] = { ...state.paper[y][x], shown: true }; revealed.push([x, y]); }
      const p = state.paper[y][x];
      if (p?.mark && (p.mark !== 'print' || p.c === cell.c)) {
        cleaned.push([x, y, p]);
        state.paper[y][x] = p.carbon && p.mark !== 'print' ? { carbon: true } : null;
      }
      const now = state.paper[y][x];
      if (now?.mark) continue;
      if (now?.carbon && cell.c) { state.paper[y][x] = { carbon: true, mark: 'print', c: cell.c }; inked.push([x, y]); }
    }
    // Pipo Limpiador: the paper of its square and its eight neighbors is cleaned (what it cleans leaves no new print), and
    // a stuck pipo there loses its glue.
    for (const [x, y, cell] of removed) if (cell.sponge && !off.has(y * N + x)) for (const [dx, dy] of [[0, 0], ...AROUND]) {
      const X = x + dx, Y = y + dy, p = state.paper?.[Y]?.[X], t = g[Y]?.[X];
      if (!inside(X, Y)) continue;
      let done = false;
      // (A print this move just left is not made: no new print where it cleans.)
      const fresh = inked.findIndex(([a, b]) => a === X && b === Y);
      if (fresh >= 0) { inked.splice(fresh, 1); state.paper[Y][X] = { carbon: true }; done = true; }
      else if (p?.mark) { cleaned.push([X, Y, p]); state.paper[Y][X] = p.carbon ? { carbon: true } : null; done = true; }
      if (p?.glue) { state.paper[Y][X] = null; unglued.push([X, Y]); done = true; }
      if (t?.glue && !hit.has(Y * N + X)) { delete t.glue; unglued.push([X, Y]); done = true; }
      if (done) scrubbed.push([X, Y]);
    }
    if (scrubbed.length) emit(state, 'scrub', { cells: scrubbed });
    if (solid.length) emit(state, 'solid', { cells: solid });
    // Torn off: its squares are gone (and so is their paper), and so is that perforation.
    // (A mark on it goes with the paper and counts as cleaned, with or without a pipo on it.)
    for (const [x, y] of tornOff) { g[y][x] = { hole: true, gone: true }; const p = state.paper?.[y][x]; if (p?.mark) cleaned.push([x, y, p]); if (state.paper) state.paper[y][x] = null; }
    for (const [k, n] of Object.entries(extra)) colors[k] = (colors[k] || 0) + n;
    if (tornOff.length) { state.perf = state.perf.filter(p => !tornOff.some(([x, y]) => (p.k === 'row' ? y : x) === p.i)); emit(state, 'perforate', { cells: tornOff }); }
    // Papel plegado: each line that counts takes 1 off every fold; at 0 it unfolds, and what it kept is on the board
    // (as it is: nothing it holds goes off by itself; a line it fills waits for the next piece).
    const counted = lines.length - tapedLines;
    for (const f of state.folds || []) {
      if (f.left <= 0 || !counted) continue;
      f.left = Math.max(0, f.left - counted);
      if (f.left) continue;
      for (const [x, y, c] of f.cells) { g[y][x] = c ? structuredClone(c) : null; unfolded.push([x, y]); }
      if (f.boss) pleated += P.pliegue.unroll;
    }
    if (unfolded.length) emit(state, 'unfold', { cells: unfolded });
    // Jefe Nube: a line that counts or an arrow across any square of the cloud blows all of it away (the pipos under it
    // stay); each square hurts him.
    const cl = state.cloud;
    if (cl && [...counts, ...arrowLines].some(([k, i]) => cl.cells.some(([x, y]) => (k === 'row' ? y : x) === i))) {
      for (const [x, y] of cl.cells) { if (g[y][x]?.vapor) g[y][x] = null; dissipated.push([x, y]); }
      state.cloud = null;
      emit(state, 'clear', { cells: dissipated });
    }
    // Matasellos (Mau, 9 dic 2026): a seal cleaned in a combo (a second line in a row or more) puts his next stamping
    // off one piece.
    if (state.boss?.kind === 'matasellos' && state.combo >= 2 && cleaned.some(([, , p]) => p.mark === 'seal')) { state.boss.left++; delayed = true; emit(state, 'delay'); }
    points += Math.round(base * (1 + (Math.max(1, state.combo) - 1) * 0.5)) + pure * base + holo * P.holo.points + prizes.length * P.rush.points;
    post = deliver(state, ups, rights);
    if (post.length) emit(state, 'post', { moves: post });
    if (isEmptyBoard(g)) { boardClear = true; points += 300; }
    emit(state, 'lines', { rows, cols, pure, combo: state.combo, cells: set.size });
    if (gumExtra.length) emit(state, 'gum', { cells: at(gumExtra) });
    if (arrowLines.length) emit(state, 'arrow', { lines: arrowLines });
    if (unglued.length) emit(state, 'unglue', { cells: unglued });
    if (wiped.length) emit(state, 'wipe', { cells: wiped });
    if (revealed.length) emit(state, 'reveal', { cells: revealed });
    if (ironed.length) emit(state, 'iron', { cells: ironed });
    if (torn.length) emit(state, 'tear', { cells: at(torn) });
    if (unstuck.length) emit(state, 'unstick', { cells: at(unstuck) });
    if (freed.length) emit(state, 'crate', { cells: at(freed) });
    if (peeled.length) emit(state, 'layer', { cells: at(peeled) });
    if (held.length) emit(state, 'held', { cells: held });
    if (woke.length) emit(state, 'wake', { cells: woke });
    if (snipped.length) emit(state, 'snip', { cells: snipped });
    if (repaired.length) emit(state, 'mend', { cells: repaired });
    if (opened.length) emit(state, 'open', { cells: opened });
    if (cleaned.length) emit(state, 'clean', { cells: at(cleaned) });
    if (inked.length) emit(state, 'ink', { cells: inked });
    if (moms) emit(state, 'mom', { n: moms });
    if (prizes.length) emit(state, 'prize', { cells: prizes });
    if (boardClear) emit(state, 'boardClear');
    // The regions that got their hit are plain paper now.
    for (const [qx, qy] of quads) for (const [a, b] of SQUARE) { const p = state.paper[qy + b][qx + a]; if (!p) continue; const { quad, ...rest } = p; state.paper[qy + b][qx + a] = Object.keys(rest).length ? rest : null; }
    if (quads.length) emit(state, 'quad', { cells: quads });
  }
  if (!lines.length && state.combo) {
    state.sinceClear++;
    if (state.sinceClear >= 3) { state.combo = 0; state.sinceClear = 0; }
  }
  state.score += points;
  emit(state, 'points', { points, score: state.score });
  if (state.cloud) for (const [x, y] of state.cloud.cells) if (g[y][x] === null) g[y][x] = { vapor: true };
  const cleared = removed.length + peeled.length + torn.length + unstuck.length + freed.length + unglued.length + wiped.length + ironed.length;
  const traceHave = traceCount(state.paper, g).have;
  // Costura: each line that counts takes off the stitch it crosses (a row, the seam's stitch in that row; a column, in
  // that column); a Pipo Cangrejo that went cuts the stitches round its square.
  // Lamparita: a lamp on for so many pieces; the one this move turned on starts counting from the next.
  g.forEach((row, y) => row.forEach((c, x) => { if (c?.lamp && c.lit && !lit.some(([a, b]) => a === x && b === y) && --c.lit <= 0) delete c.lit; }));
  // Don Compás: a line that counts across any square of a wax strip of his scrapes all of it off.
  const scraped = [];
  let compassed = 0;
  if (state.paper && counts.length) {
    const ids = new Set();
    for (const [k, i] of counts) for (const [x, y] of lineCells(k, i, g)) if (state.paper[y][x]?.compas) ids.add(state.paper[y][x].waxR);
    for (const id of ids) {
      compassed += P.compas.scrape;
      state.paper.forEach((row, y) => row.forEach((p, x) => { if (p?.compas && p.waxR === id) { const { wax, waxR, compas, ...rest } = p; row[x] = Object.keys(rest).length ? rest : null; scraped.push([x, y]); } }));
    }
    if (scraped.length) emit(state, 'scrape', { cells: scraped });
  }
  const unstitched = [];
  if (state.seams?.length) {
    const cutBy = ([x, y, d]) => counts.some(([k, i]) => (k === 'row' && d === 'v' && y === i) || (k === 'col' && d === 'h' && x === i))
      || removed.some(([a, b, c]) => c.snip && ((d === 'v' && b === y && (a === x || a === x + 1)) || (d === 'h' && a === x && (b === y || b === y + 1))));
    for (let j = state.seams.length - 1; j >= 0; j--) if (cutBy(state.seams[j])) unstitched.push(...state.seams.splice(j, 1));
    if (unstitched.length) emit(state, 'unstitch', { cells: unstitched });
  }
  return { directors, scraped, compassed, slid, quads, solid, scrubbed, crystal: crystal + cleaned.filter(([, , p]) => p.boss && p.mark === 'stain').length, lit, light, unstitched, points, stapled, rolled, clocked, pleated, rumpled: rumpled + cleaned.filter(([, , p]) => p.boss && p.mark === 'print').length, lines: lines.length, rows, cols, pure, prizes, shadows, tornOff, unfolded, dissipated, traced, traceHave, post, blownLines, unglued, wiped, revealed, mirrored, ironed, stuck, removed, peeled, torn, unstuck, freed, woke, tinted, marks, brushed, clips, snipped, cut, repaired, opened, cleaned, inked, gumExtra, arrowExtra, arrowLines, colors, rowCount, colCount, cleared, holo, holos, pureLines, stars, tapes, bigs, moms, gifts, held, painted, tapedLines, boardClear, delayed, combo: state.combo };
}

// Gives a piece its cells: the piece color and, sometimes, one special sticker.
// opts: { layers, gum, star, arrow, painter, big, gift } chances per piece, favor: a color that shows up more (levels only).
// big: a 2×2 piece comes as one grandote.
export function dressPiece(p, rng = Math.random, opts = {}) {
  p.cells = p.shape.map(() => ({ c: p.c }));
  const cell = () => p.cells[Math.floor(rng() * p.cells.length)];
  const square = p.shape.length === 4 && p.shape.every(([x, y]) => x < 2 && y < 2);
  if (square && rng() < (opts.big || 0)) p.cells = p.shape.map(([x, y]) => ({ c: p.c, big: [x, y] }));
  else if (rng() < (opts.gift || 0)) cell().gift = true;
  else if (rng() < (opts.painter || 0)) cell().painter = true;
  else if (rng() < (opts.layers || 0)) {
    const others = PAL.filter(c => c !== p.c);
    cell().layers = Array.from({ length: rng() < P.layers.double ? 2 : 1 }, () => others[Math.floor(rng() * others.length)]);
  } else if (rng() < (opts.gum || 0)) cell().gum = true;
  else if (rng() < (opts.star || 0)) cell().star = true;
  else if (rng() < (opts.arrow || 0)) cell().arrow = rng() < 0.5 ? 'h' : 'v';
  else if (rng() < (opts.holo ?? P.holo.chance)) cell().holo = true;
  // Infinito's own (stages): a Camaleón negro, a Pipo Cangrejo or a Prisa con premio in the piece. (Only drawn when on,
  // so the levels' luck stays as it was.)
  else if (opts.black && rng() < opts.black) { const t = cell(); delete t.c; t.black = true; }
  else if (opts.snip && rng() < opts.snip) cell().snip = true;
  else if (opts.sponge && rng() < opts.sponge) cell().sponge = true;
  else if (opts.rushPrize && rng() < opts.rushPrize) Object.assign(cell(), { rush: P.rush.from + Math.floor(rng() * (P.rush.to - P.rush.from + 1)), rushPrize: true });
  return p;
}

// ---------- Levels ----------
// Goal kinds: color {c}, old (taped pipos freed), rescue (crates opened), tab {row or col, side, c}, star, tape (dropped by
// the roll), big (grandotes), mom (moms peeled), boss, lines, pure (lines of one color), combo (reach combo ×need),
// peel (layers peeled off: each top sticker that comes off and shows the one underneath), clip (broches: each pair that
// goes together), clean (marks cleaned off the paper: stains, seals and prints), tidy {max} (Limpieza profunda: at most
// max squares taken once a whole move is done; need 1, and `over` says how many squares are still too many), mail
// (letters delivered), trace (Calcar:
// need is its squares, have how many are covered), plate (Descubrir la lámina: need is its squares, have how many are
// shown), mirror (Pipo Espejo: copies made).
// All have { need, have }. A tab is a sticky arrow flag at the end of a row (side 'L' / 'R') or a column ('T' / 'B'); it
// fills with the pipos of its color peeled in that line.
// What a move takes off Maestro Pipo: what hurts the boss of his act; in the last one, his figure covered whole ends it.
function maestroHurt(state, goal, res) {
  const by = MAESTRO[state.boss?.act || 0].by;
  if (by === 'cristal' && res.traced) return Math.max(0, goal.need - goal.have);
  return by === 'guard' ? res.peeled.length + res.torn.length + res.unstuck.length : by === 'glue' ? res.unglued?.length || 0 : by === 'clock' ? res.clocked || 0 : by === 'blot' ? res.wiped?.length || 0 : res.crystal || 0;
}
export function scoreGoals(state, res) {
  for (const goal of state.goals) {
    const was = goal.have;
    if (goal.kind === 'color') goal.have += (res.colors[goal.c] || 0) + (res.light?.[goal.c] || 0) + P.holo.goal * (res.holos || []).filter(h => h.colors.includes(goal.c)).length;
    if (goal.kind === 'pure') goal.have += res.pure;
    // Colección (Mau, 11 dic 2026): sets of colors peeled in one move (more is fine; each whole set counts once).
    if (goal.kind === 'set') goal.have += Math.min(...Object.entries(goal.set).map(([c, n]) => Math.floor((res.colors[c] || 0) / n)));
    // Combo: the combo right now (it goes back down when it breaks); reached once, it stays done.
    if (goal.kind === 'combo' && goal.have < goal.need) goal.have = res.combo;
    if (goal.kind === 'old') goal.have += res.unstuck.length;
    if (goal.kind === 'rescue') goal.have += res.freed.length;
    if (goal.kind === 'peel') goal.have += res.peeled.length;
    if (goal.kind === 'clip') goal.have += res.clips || 0;
    // Limpiar papel: marks cleaned and glue taken off.
    if (goal.kind === 'clean') goal.have += (res.cleaned?.length || 0) + (res.unglued?.length || 0);
    if (goal.kind === 'star') goal.have += res.stars;
    if (goal.kind === 'tape') goal.have += res.tapes;
    if (goal.kind === 'big') goal.have += res.bigs;
    if (goal.kind === 'mom') goal.have += res.moms;
    if (goal.kind === 'tab') goal.have += (goal.col != null ? res.colCount[goal.col] : res.rowCount[goal.row])?.[goal.c] || 0;
    // (Don Borrón's goal says by: 'marks': only his marked pipos hurt him; Matasellos' by: 'clean': only marks cleaned.)
    // (Pegamento's says by: 'glue': only glue taken off.)
    // (Ventilador's says by: 'blown': each line that takes a pipo he moved.)
    // (Tinta's says by: 'blot': each ink wiped off. Sombra's by: 'shadow': each of his pipos that goes. Nube's by:
    // 'cloud': each square of a cloud blown away.)
    if (goal.kind === 'boss') goal.have += goal.by === 'marks' ? res.marks || 0 : goal.by === 'clean' ? res.cleaned?.length || 0 : goal.by === 'glue' ? res.unglued?.length || 0 : goal.by === 'blown' ? res.blownLines || 0 : goal.by === 'blot' ? res.wiped?.length || 0 : goal.by === 'shadow' ? res.shadows || 0 : goal.by === 'cloud' ? res.dissipated?.length || 0 : goal.by === 'guard' ? res.peeled.length + res.torn.length + res.unstuck.length : goal.by === 'brush' ? res.brushed || 0 : goal.by === 'staple' ? res.stapled || 0 : goal.by === 'rollo' ? res.rolled || 0 : goal.by === 'clock' ? res.clocked || 0 : goal.by === 'pliegue' ? res.pleated || 0 : goal.by === 'rumple' ? res.rumpled || 0 : goal.by === 'cristal' ? res.crystal || 0 : goal.by === 'compas' ? res.compassed || 0 : goal.by === 'maestro' ? maestroHurt(state, goal, res) : res.cleared;
    if (goal.kind === 'plate') goal.have += res.revealed?.length || 0;
    if (goal.kind === 'lines') goal.have += res.lines - res.tapedLines;
    if (goal.kind === 'mail') goal.have += res.post?.filter(m => m[4]).length || 0;
    // (Calcar counts the figure's squares covered now: it goes down when a line takes some; reached, it stays.)
    if (goal.kind === 'trace' && goal.have < goal.need) goal.have = res.traced ? goal.need : res.traceHave;
    goal.have = Math.min(goal.have, goal.need);
    if (goal.have !== was) emit(state, 'goal', { kind: goal.kind, c: goal.c, have: goal.have, need: goal.need });
  }
}
export const goalsDone = state => state.goals.every(g => g.have >= g.need);


// Board tokens: '.' empty · '_' hole (outside the shape) · r o y g b color · 'O' taped pipo (2 strips) · 'X' crate (1 strip)
// · 'D' layered sticker · 'S' star (goal sticker) · 'H' / 'V' arrow that takes its row / column · 'B' a grandote's square
// (four of them in a 2×2 block) · 'P' rush (a count from 3 to 9) · 'M' mom · 'W' gift (a wrapped pipo) · 'K' Camaleón
// negro · 'Z' Dormilón · 'L' a broche's pipo (two side by side make one broche, read left to right and top down) · 'T'
// Pipo Cangrejo · 'Q' Bordado · 'R' torn paper · 'C' a closed square · 'U' Pipo Arrugado (both creases) · 'G' a pipo
// already stuck with glue · 'A' Pipo Cartero · 'E' Pipo Espejo · 'J' holo · 'I' a pipo inked by Jefe Tinta · 'F' Prisa de
// color · 'N' Prisa en cadena · '$' Prisa con premio · '>' '<' '^' 'v' Pipo Acordeón, growing that way · '@' Pipo Imán
// · 'h' a Jefe Sombra pipo · '*' Lamparita (off) · '%' Pipo Limpiador · '~' a clear pipo (Papel transparente) · '!' Pipo Director.
// def.sheet: the paper under the board (not the notebook's paper), rows like the board's: 'n' a stain, 's' a seal, 'm' a
// Matasellos seal (it heals him if it is still there when he stamps),
// 'c' carbon paper, 'g' a glue spot, 'x' a mailbox, 't' a square of the figure to trace (Calcar), 'l' a square of the
// hidden picture (Descubrir la lámina; def.picture says which: its drawing is in art.js PICTURE_ART).
// 'q' Papel cuadriculado (each 2×2 block of them, a region). 'R' 'O' 'Y' 'G' 'B' Papel magnético of that color. def.wax: Papel encerado's regions, [[x, y, w, h, way]].
// def.pieces: Calcar's pieces, dealt in this order three at a time, each as rows of 'x' and '.' split by '/' ('xx/x.');
// once they run out (Multipipo), pieces come as always.
// def.tide: { every, strips: [[x, y, length, 'r' | 'l' | 'u' | 'd'], ...] }: strips of masking tape that grow (Marea de
// cinta): from (x, y) towards that way, the far end grows one square that way every `every` pieces.
// Missing rows and columns (boards smaller than 9×9) are holes.
// def.roll: tape pipos on the roll; one drops on the board after every piece.
// def.strips: a strip of masking tape sticks itself on the board every that many pieces (or [min, max]: each time a
// count in between).
// def.crates: what each crate holds, in reading order, as board tokens ('.' nothing); without it, a pipo of any color.
// def.fold: Papel plegado's count of lines (sheet 'f'). def.perf: Papel perforado, { k: 'row' | 'col', i, side: 1 | -1 }
// (or a list): that line, full, tears off the paper from it to the edge on that side.
export function levelState(def, rng = Math.random) {
  const contents = [...(def.crates || [])];
  const token = t => {
    if (t === '.') return null;
    if (t === '_') return { hole: true };
    if (t === 'O') return { old: P.old.strips, shade: PAL[Math.floor(rng() * 5)] };
    if (t === 'X') { const k = contents.length ? contents.shift() : PAL[Math.floor(rng() * 5)]; return { crate: 1, inside: token(k) }; }
    if (t === 'S') return { c: PAL[Math.floor(rng() * 5)], star: true };
    if (t === 'H' || t === 'V') return { c: PAL[Math.floor(rng() * 5)], arrow: t === 'H' ? 'h' : 'v' };
    if (t === 'K') return { black: true };
    if (t === 'L') return { c: PAL[Math.floor(rng() * 5)], clip: true };
    if (t === 'T') return { c: PAL[Math.floor(rng() * 5)], snip: true };
    if (t === 'Q') return { c: PAL[Math.floor(rng() * 5)], die: true };
    if (t === 'R') return { hole: true, torn: true };
    if (t === 'C') return { hole: true, shut: true };
    if (t === 'Z') return { c: PAL[Math.floor(rng() * 5)], asleep: true };
    if (t === '*') return { c: PAL[Math.floor(rng() * 5)], lamp: true };
    if (t === '%') return { c: PAL[Math.floor(rng() * 5)], sponge: true };
    if (t === '~') return { c: PAL[Math.floor(rng() * 5)], glass: true };
    if (t === '!') return { c: PAL[Math.floor(rng() * 5)], director: true };
    if (t === 'U') return { c: PAL[Math.floor(rng() * 5)], crease: 'hv' };
    if (t === 'G') return { c: PAL[Math.floor(rng() * 5)], glue: true };
    if (t === 'A') return { mail: true };
    if (t === 'E') return { mirror: true };
    if (t === 'J') return { c: PAL[Math.floor(rng() * 5)], holo: true };
    if (t === 'I') return { c: PAL[Math.floor(rng() * 5)], blot: true };
    if (t === 'P' || t === 'F' || t === 'N' || t === '$') return { c: PAL[Math.floor(rng() * 5)], rush: P.rush.from + Math.floor(rng() * (P.rush.to - P.rush.from + 1)), ...{ F: { rushc: true }, N: { rushChain: true }, $: { rushPrize: true } }[t] };
    if (ACC_WAYS[t]) return { c: PAL[Math.floor(rng() * 5)], acc: ACC_WAYS[t], accLeft: P.accordion.every };
    if (t === '@') return { c: PAL[Math.floor(rng() * 5)], magnet: P.magnet.every };
    if (t === 'h') return { shadow: true };
    if (t === 'M') return { c: PAL[Math.floor(rng() * 5)], mom: P.mom.every };
    if (t === 'W') return { c: PAL[Math.floor(rng() * 5)], gift: true };
    if (t === 'B') return { big: true };
    if (t === 'D') { const [c, u] = [PAL[Math.floor(rng() * 5)], PAL[Math.floor(rng() * 5)]]; return { c, layers: [u === c ? PAL[(PAL.indexOf(c) + 1) % 5] : u] }; }
    return { c: t };
  };
  const grid = Array.from({ length: N }, (_, y) => Array.from({ length: N }, (_, x) => token(def.board[y]?.[x] ?? '_')));
  // Grandotes: each 2×2 block of 'B' is one, in one color (its squares are counted from its top left one).
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    if (grid[y][x]?.big !== true) continue;
    const c = PAL[Math.floor(rng() * 5)];
    for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) grid[y + b][x + a] = { c, big: [a, b] };
  }
  // Broches: each 'L' takes the next free 'L' on its right, else the one below it.
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    if (grid[y][x]?.clip !== true) continue;
    const [dx, dy] = grid[y][x + 1]?.clip === true ? [1, 0] : grid[y + 1]?.[x]?.clip === true ? [0, 1] : [0, 0];
    if (!dx && !dy) { delete grid[y][x].clip; continue; }
    grid[y][x].clip = [dx, dy]; grid[y + dy][x + dx].clip = [-dx, -dy];
  }
  const PAPER = { n: { mark: 'stain' }, s: { mark: 'seal' }, m: { mark: 'seal', boss: true }, c: { carbon: true }, g: { glue: true }, x: { mailbox: true }, t: { trace: true }, l: { plate: true }, q: { quad: true }, R: { pull: 'r' }, O: { pull: 'o' }, Y: { pull: 'y' }, G: { pull: 'g' }, B: { pull: 'b' } };
  const paper = Array.from({ length: N }, (_, y) => Array.from({ length: N }, (_, x) => (PAPER[def.sheet?.[y]?.[x]] && !grid[y][x]?.hole ? { ...PAPER[def.sheet[y][x]] } : null)));
  // Papel cuadriculado: each 2×2 block of 'q' is a region (read from its top left; a 'q' left alone is plain paper).
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    if (paper[y][x]?.quad !== true) continue;
    const ok = SQUARE.every(([a, b]) => paper[y + b]?.[x + a]?.quad === true);
    for (const [a, b] of ok ? SQUARE : [[0, 0]]) { if (ok) paper[y + b][x + a].quad = [a, b]; else paper[y][x] = null; }
  }
  // Papel encerado: def.wax [[x, y, w, h, 'r' | 'l' | 'u' | 'd']], a region of wax and the way its pipos slide.
  (def.wax || []).forEach(([x0, y0, w, h, way], k) => { for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) if (inside(x, y) && !grid[y][x]?.hole) paper[y][x] = { ...paper[y][x], wax: WAYS[way], waxR: k }; });
  // A glue spot under a pipo on the starting board: the pipo is stuck already.
  paper.forEach((row, y) => row.forEach((p, x) => { if (p?.glue && grid[y][x]) { if (stickable(grid[y][x])) grid[y][x].glue = true; row[x] = null; } }));
  // A mailbox closes its square (like torn paper): nothing is put there and a line is full without it; only a cartero goes in.
  paper.forEach((row, y) => row.forEach((p, x) => { if (p?.mailbox && !grid[y][x]) grid[y][x] = { hole: true, mailbox: true }; }));
  // Growing strips (Marea de cinta), laid on empty squares.
  for (const [x, y, len, way] of def.tide?.strips || []) {
    const [dx, dy] = WAYS[way], dir = dx ? 'h' : 'v', cells = Array.from({ length: len }, (_, k) => [x + dx * k, y + dy * k]);
    if (!cells.every(([X, Y]) => inside(X, Y) && !grid[Y][X])) continue;
    cells.forEach(([X, Y]) => { grid[Y][X] = { strip: dir }; });
    grid[cells[len - 1][1]][cells[len - 1][0]].grow = [dx, dy];
    stripEnds(grid, cells);
  }
  // Costura: def.seams [[x, y, 'v' | 'h', len]]: a seam on the right of column x from row y down ('v'), or under row y
  // from column x right ('h'), len stitches long.
  const seams = (def.seams || []).flatMap(([x, y, d, len]) => Array.from({ length: len }, (_, k) => d === 'v' ? [x, y + k, 'v'] : [x + k, y, 'h']));
  if (seams.length) grid.seams = seams;
  // Papel plegado: the squares marked 'f' on the sheet are folded paper; each group of them that touch (side by side)
  // is one fold, def.fold its count of lines (a number, or one per fold in reading order). What the board has there is
  // what it hides.
  const folds = [], seen = new Set();
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    if (def.sheet?.[y]?.[x] !== 'f' || seen.has(y * N + x)) continue;
    const cells = [], todo = [[x, y]]; seen.add(y * N + x);
    while (todo.length) {
      const [a, b] = todo.pop(); cells.push([a, b, grid[b][a]]); grid[b][a] = { hole: true, folded: folds.length };
      for (const [dx, dy] of NEIGH) { const X = a + dx, Y = b + dy; if (inside(X, Y) && def.sheet[Y]?.[X] === 'f' && !seen.has(Y * N + X)) { seen.add(Y * N + X); todo.push([X, Y]); } }
    }
    folds.push({ left: Array.isArray(def.fold) ? def.fold[folds.length] ?? def.fold[0] : def.fold || P.fold.lines, cells: cells.sort((p, q) => p[1] - q[1] || p[0] - q[0]) });
  }
  // Remache's and Arrugón's levels: what the board starts with is theirs already (it hurts them from the first move):
  // every broche is a staple of Remache's, every Pipo Arrugado crumpled by Arrugón, and his prints (def.prints:
  // [[x, y, c]]) are on the paper.
  if (def.boss?.kind === 'remache') for (const c of grid.flat()) if (c?.clip) c.staple = true;
  // Don Cristal's board: its clear pipos and its stains are his.
  if (def.boss?.kind === 'cristal') { for (const c of grid.flat()) if (c?.glass) c.glassBoss = true; for (const p of paper.flat()) if (p?.mark === 'stain') p.boss = true; }
  if (['rollo', 'contrarreloj'].includes(def.boss?.kind)) for (const c of grid.flat()) if (c?.rush != null) c.rushBoss = true;
  if (def.boss?.kind === 'arrugon') {
    for (const c of grid.flat()) if (c?.crease) c.rumple = true;
    for (const [x, y, c] of def.prints || []) if (!grid[y][x] && !paper[y][x]?.mark) paper[y][x] = { ...paper[y][x], mark: 'print', c, boss: true };
  }
  const goals = def.goals.map(g => ({ ...g, have: 0, ...(g.kind === 'tidy' ? { need: 1, over: filledCount(grid) - g.max } : g.kind === 'trace' ? traceCount(paper, grid) : g.kind === 'plate' ? plateCount(paper) : {}) }));
  return {
    grid, paper, tray: [], score: 0, combo: 0, sinceClear: 0, movesLeft: def.moves, goals,
    boss: def.boss ? { kind: def.boss.kind || 'grumo', every: def.boss.every, left: bossCount(def.boss.every, rng), spit: def.boss.spit, ...(def.boss.min ? { min: def.boss.min } : {}), ...(def.boss.phases ? { phases: def.boss.phases } : {}), ...(def.boss.kind === 'remache' ? { snipLeft: P.remache.snip } : {}), ...(def.boss.kind === 'cristal' ? { spongeLeft: P.cristal.sponge } : {}) } : null,
    roll: def.roll ? { left: def.roll, next: null } : null,
    momLimit: def.momBabies ?? P.mom.limit,
    strips: def.strips ? stripClock(def.strips, rng) : null,
    tide: def.tide ? { every: def.tide.every || P.tide.every, left: def.tide.every || P.tide.every } : null,
    ...(folds.length ? { folds } : {}), ...(def.perf ? { perf: [].concat(def.perf).map(p => ({ ...p })) } : {}),
    ...(seams.length ? { seams } : {}),
    ...(def.pieces ? { queue: def.pieces.map(shapeOf) } : {}),
  };
}
// 'xx/x.' → [[0, 0], [1, 0], [0, 1]].
export const shapeOf = rows => rows.split('/').flatMap((r, y) => [...r].flatMap((t, x) => t === 'x' ? [[x, y]] : []));
// What the board puts down on its own (boss, roll, moms, masking tape) may fill the last square of a line, but it never
// clears it by itself: the line waits, full, and goes with the player's next piece (play() takes every full line).
// Puts up to n cells made by make() on random empty cells. Returns where.
function dropOn(state, n, make, rng) {
  const out = [];
  for (let t = 0; t < 80 && out.length < n; t++) {
    const x = Math.floor(rng() * N), y = Math.floor(rng() * N);
    if (state.grid[y][x]) continue;
    state.grid[y][x] = make();
    out.push([x, y]);
  }
  return out;
}
// Tape roll: after every piece one tape pipo drops from the roll, on the square it showed ahead (r.next); if the player
// covered it, on another empty one. Then it picks the next one. Returns the cell or null.
export function rollDrop(state, rng = Math.random) {
  const r = state.roll;
  if (!r || r.left <= 0) return null;
  let cell = null;
  if (r.next && !state.grid[r.next[1]][r.next[0]]) { cell = r.next; state.grid[cell[1]][cell[0]] = { c: PAL[Math.floor(rng() * 5)], tape: true }; }
  else [cell] = dropOn(state, 1, () => ({ c: PAL[Math.floor(rng() * 5)], tape: true }), rng);
  if (cell) { r.left--; emit(state, 'roll', { cell }); }
  rollNext(state, rng);
  return cell || null;
}
// Where the roll's next pipo will land: an empty square, shown on the board ahead of time (none once it is empty).
export function rollNext(state, rng = Math.random) {
  const r = state.roll;
  if (!r) return;
  const free = [];
  if (r.left > 0) state.grid.forEach((row, y) => row.forEach((c, x) => { if (!c) free.push([x, y]); }));
  r.next = free.length ? free[Math.floor(rng() * free.length)] : null;
}
// Rush: every count drops with each piece (a Prisa de color only with a piece that brought its color: brought, the
// colors of the piece just played); at 0 the pipo gets taped down (2 strips). A Prisa en cadena that runs out takes 1
// off each Prisa beside it; one that runs out that way gets taped too, and goes on if it is en cadena as well. Each
// goes off once (it is taped then). Returns { ticked, taped, chained: [[from x, from y, to x, to y]] }.
export function rushTurn(state, brought = null) {
  const g = state.grid, ticked = [], taped = [], chained = [], out = [];
  g.forEach((row, y) => row.forEach((c, x) => {
    if (!c?.rush || (c.rushc && !brought?.has(c.c))) return;
    if (--c.rush > 0) ticked.push([x, y]); else out.push([x, y, c]);
  }));
  while (out.length) {
    const [x, y, c] = out.shift();
    g[y][x] = { old: P.old.strips, shade: c.c, ...(c.face ? { face: c.face } : {}) };
    taped.push([x, y]);
    if (!c.rushChain) continue;
    for (const [dx, dy] of NEIGH) {
      const X = x + dx, Y = y + dy, t = g[Y]?.[X];
      if (!t?.rush) continue;
      chained.push([x, y, X, Y]);
      if (--t.rush > 0) ticked.push([X, Y]); else out.push([X, Y, t]);
    }
  }
  if (taped.length) emit(state, 'rush', { cells: taped });
  if (chained.length) emit(state, 'chain', { cells: chained });
  return { ticked, taped, chained };
}
// Pipo Acordeón (Mau, 11 dic 2026): its squares, its face first and then its bellows outwards (x, y: any of them).
const ACC_WAYS = { '>': [1, 0], '<': [-1, 0], '^': [0, -1], v: [0, 1] };
export function accParts(g, x, y) {
  const c = g[y]?.[x], hx = c?.fold ? x + c.fold[0] : x, hy = c?.fold ? y + c.fold[1] : y, head = g[hy]?.[hx];
  if (!head?.acc) return [[x, y]];
  const out = [[hx, hy]];
  for (let X = hx + head.acc[0], Y = hy + head.acc[1]; g[Y]?.[X]?.fold && X + g[Y][X].fold[0] === hx && Y + g[Y][X].fold[1] === hy; X += head.acc[0], Y += head.acc[1]) out.push([X, Y]);
  return out;
}
// Every P.accordion.every pieces each Pipo Acordeón grows one square its way (its color, part of it), up to
// P.accordion.max squares, onto an empty square only; blocked, it waits for its next time. Returns [[x, y, face x, face y]].
export function accTurn(state) {
  const g = state.grid, out = [];
  // (len: its squares, on its face, which draws all of it.)
  for (const [X, Y, x, y] of accAim(state, true)) { g[Y][X] = { c: g[y][x].c, fold: [x - X, y - Y] }; g[y][x].len = accParts(g, x, y).length; out.push([X, Y, x, y]); }
  g.forEach(row => row.forEach(c => { if (c?.acc && --c.accLeft <= 0) c.accLeft = P.accordion.every; }));
  if (out.length) emit(state, 'grow', { cells: out });
  return out;
}
// Where the accordions grow with the next piece (shown ahead, the piece before). now: the ones growing this turn.
// Returns [[x, y, face x, face y]].
export function accAim(state, now = false) {
  const g = state.grid, out = [];
  g.forEach((row, y) => row.forEach((c, x) => {
    if (!c?.acc || c.accLeft !== 1) return;
    const parts = accParts(g, x, y);
    if (parts.length >= P.accordion.max) return;
    const [tx, ty] = parts[parts.length - 1], X = tx + c.acc[0], Y = ty + c.acc[1];
    if (inside(X, Y) && g[Y][X] === null) out.push([X, Y, x, y]);
  }));
  return out;
}
// An accordion broken up (Cucú pushed part of it off the board): what is left of its bellows is a plain pipo.
function accMend(g) {
  g.forEach((row, y) => row.forEach((c, x) => {
    if (!c?.fold) return;
    const parts = accParts(g, x, y);
    if (!parts.some(([a, b]) => a === x && b === y) || !g[parts[0][1]][parts[0][0]]?.acc) delete c.fold;
  }));
  g.forEach((row, y) => row.forEach((c, x) => { if (c?.acc) c.len = accParts(g, x, y).length; }));
}
// Pipo Imán (Mau, 11 dic 2026): every P.magnet.every pieces each magnet pulls the first pipo on each side (up, down,
// left, right) one square towards it, if there is at least one empty square between them. It looks through empty
// squares only: a hole, masking tape or anything that does not move stops it there (it does not look behind). It
// does not move what is held (tape, glue, a crate), a grandote, an accordion, the cartero, a broche's pipos, nor
// another magnet. Two magnets after one pipo: the nearer wins (ties: the first magnet in reading order); each pipo
// moves once. A mom takes her babies' link along. Returns [[from x, from y, to x, to y]].
export const pullable = c => real(c) && !c.glass && !c.old && !c.glue && !c.crate && !c.strip && !c.blob && !c.big && !c.acc && !c.fold && !c.mail && !c.clip && c.magnet == null;
export function magnetTurn(state) {
  const g = state.grid, pulls = [];
  g.forEach((row, y) => row.forEach((c, x) => {
    if (c?.magnet == null || --c.magnet > 0) return;
    c.magnet = P.magnet.every;
    pulls.push(...magnetPulls(g, x, y));
  }));
  pulls.sort((a, b) => a.d - b.d || a.m - b.m);
  const moved = new Set(), out = [];
  for (const { x, y, dx, dy } of pulls) {
    const c = g[y][x], X = x - dx, Y = y - dy;
    if (!c || moved.has(c) || g[Y][X] !== null) continue;
    g[Y][X] = c; g[y][x] = null; moved.add(c);
    if (c.mom != null) for (const [bx, by] of babiesOf(g, x, y)) g[by][bx].baby = [X, Y];
    out.push([x, y, X, Y]);
  }
  if (out.length) emit(state, 'pull', { moves: out });
  return out;
}
// Pipo Director (Mau, 13 dic 2026): what it reaches, nearest first.
const SPECIAL = ['holo', 'arrow', 'gum', 'star', 'snip', 'die', 'sponge', 'lamp', 'layers', 'old', 'glue', 'crease', 'rush', 'clip', 'big', 'magnet', 'mirrored', 'blot', 'asleep', 'crate', 'gift', 'glass', 'acc'];
const special = c => real(c) && !c.director && c.mom == null && !c.baby && !c.strip && !c.blob && !c.mail && SPECIAL.some(k => c[k] != null && c[k] !== false);
function directed(g, x, y, set) {
  const list = [];
  for (let k = 0; k < N; k++) {
    if (k !== x && special(g[y][k]) && !set.has(y * N + k)) list.push([k, y, Math.abs(k - x), 0, k]);
    if (k !== y && special(g[k][x]) && !set.has(k * N + x)) list.push([x, k, Math.abs(k - y), 1, k]);
  }
  return list.sort((a, b) => a[2] - b[2] || a[3] - b[3] || a[4] - b[4]).slice(0, 2).map(([X, Y]) => [X, Y]);
}
// Papel magnético de colores (Mau, 13 dic 2026): paper { pull: c }. After each piece (after the Pipos Imán), each such
// square still empty pulls the first plain pipo of its color in its row or column, with nothing in between, one square
// closer: the nearest one (ties: right, left, down, up), one per square, and nothing moves twice in a turn. A seam is in
// the way; glue, tape, a broche, a grandote or an accordion do not move (pullable). Returns [[x, y, to x, to y]].
export function padTurn(state, before = []) {
  const g = state.grid, out = [], moved = new Set(before.map(([, , X, Y]) => g[Y][X]));
  state.paper?.forEach((row, y) => row.forEach((p, x) => {
    if (!p?.pull || g[y][x] !== null) return;
    let best = null;
    for (const [dx, dy] of NEIGH) {
      let X = x + dx, Y = y + dy, d = 1;
      while (inside(X, Y) && g[Y][X] === null) { X += dx; Y += dy; d++; }
      const c = inside(X, Y) && g[Y][X];
      if (c && plain(c) && pullable(c) && c.c === p.pull && !moved.has(c) && !seamAt(g.seams || state.seams, Math.min(X, X - dx), Math.min(Y, Y - dy), dx ? 'v' : 'h') && (!best || d < best.d)) best = { X, Y, dx, dy, d };
    }
    if (!best) return;
    const { X, Y, dx, dy } = best, c = g[Y][X];
    g[Y - dy][X - dx] = c; g[Y][X] = null; moved.add(c);
    out.push([X, Y, X - dx, Y - dy]);
  }));
  if (out.length) emit(state, 'pull', { moves: out });
  return out;
}
function magnetPulls(g, x, y) {
  const out = [];
  for (const [dx, dy] of NEIGH) {
    let X = x + dx, Y = y + dy, d = 1;
    while (inside(X, Y) && g[Y][X] === null) { X += dx; Y += dy; d++; }
    if (d >= 2 && inside(X, Y) && pullable(g[Y][X])) out.push({ x: X, y: Y, dx, dy, d, m: y * N + x });
  }
  return out;
}
// The magnets that pull with the next piece, and what they would pull: [[magnet x, magnet y, [[x, y, to x, to y]]]].
export function magnetAim(state) {
  const g = state.grid, out = [];
  g.forEach((row, y) => row.forEach((c, x) => { if (c?.magnet === 1) out.push([x, y, magnetPulls(g, x, y).map(p => [p.x, p.y, p.x - p.dx, p.y - p.dy])]); }));
  return out;
}
// Moms: every P.mom.every pieces each one (until she has her limit of babies) puts a baby of her color on an empty square around her (diagonals too).
// Returns [[x, y, momX, momY]].
export function momTurn(state, rng = Math.random) {
  const out = [], g = state.grid, limit = state.momLimit ?? P.mom.limit;
  g.forEach((row, y) => row.forEach((c, x) => {
    if (c?.mom == null || --c.mom > 0) return;
    c.mom = P.mom.every;
    // Each mom puts down so many babies at most (the level says how many); then she stops.
    if (babiesOf(g, x, y).length >= limit) return;
    const free = AROUND.map(([dx, dy]) => [x + dx, y + dy]).filter(([X, Y]) => inside(X, Y) && !g[Y][X]);
    if (!free.length) return;
    const [X, Y] = free[Math.floor(rng() * free.length)];
    g[Y][X] = { c: c.c, baby: [x, y] };
    out.push([X, Y, x, y]);
  }));
  if (out.length) emit(state, 'baby', { cells: out });
  return out;
}
// The masking tape's clock: every: pieces between strips, a number or [min, max].
export const stripClock = (every, rng = Math.random) => ({ every, left: stripGap(every, rng) });
const stripGap = (every, rng) => Array.isArray(every) ? every[0] + Math.floor(rng() * (every[1] - every[0] + 1)) : every;
// Masking tape: every few pieces a strip of 1 to 4 squares, across or down, sticks itself on empty squares. Returns its
// squares in order, or [].
export function stripTurn(state, rng = Math.random) {
  const s = state.strips, g = state.grid;
  if (!s || --s.left > 0) return [];
  s.left = stripGap(s.every, rng);
  for (let t = 0; t < 120; t++) {
    const len = P.strip.lengths[Math.floor(rng() * P.strip.lengths.length)], dir = rng() < 0.5 ? 'h' : 'v';
    const x = Math.floor(rng() * N), y = Math.floor(rng() * N);
    const cells = Array.from({ length: len }, (_, k) => dir === 'h' ? [x + k, y] : [x, y + k]);
    if (!cells.every(([X, Y]) => inside(X, Y) && !g[Y][X])) continue;
    cells.forEach(([X, Y], k) => { g[Y][X] = { strip: dir, ...(k === 0 ? { a: true } : {}), ...(k === len - 1 ? { b: true } : {}) }; });
    // Infinito with the tide open: some strips grow from their far end.
    if (s.grow && rng() < s.grow) g[cells[len - 1][1]][cells[len - 1][0]].grow = dir === 'h' ? [1, 0] : [0, 1];
    emit(state, 'strip', { cells });
    return cells;
  }
  return [];
}
// Marea de cinta: a strip's squares get their torn ends again ('h': a left, b right; 'v': a top, b bottom).
const WAYS = { r: [1, 0], l: [-1, 0], d: [0, 1], u: [0, -1] };
function stripEnds(g, cells) {
  for (const [x, y] of cells) {
    const c = g[y][x];
    if (!c?.strip) continue;
    const [dx, dy] = c.strip === 'h' ? [1, 0] : [0, 1], same = (X, Y) => g[Y]?.[X]?.strip === c.strip;
    delete c.a; delete c.b;
    if (!same(x - dx, y - dy)) c.a = true;
    if (!same(x + dx, y + dy)) c.b = true;
  }
}
// Every tide.every pieces each growing end grows one square its way, onto an empty square only (a pipo, tape or a hole
// there: not this time; it tries again next time). Returns [[x, y, from x, from y]].
export function tideTurn(state) {
  const t = state.tide, g = state.grid;
  if (!t || --t.left > 0) return [];
  t.left = t.every;
  const out = [];
  for (const [x, y] of tideAim(state, true)) {
    const c = g[y][x], X = x + c.grow[0], Y = y + c.grow[1];
    g[Y][X] = { strip: c.strip, grow: c.grow, ...(c.tid != null ? { tid: c.tid } : {}) }; delete c.grow;
    // Don Rollo's tide stops at P.rollo.len squares.
    if (c.tid != null && g.flat().filter(t => t?.tid === c.tid).length >= P.rollo.len) delete g[Y][X].grow;
    stripEnds(g, [[x, y], [X, Y]]);
    out.push([X, Y, x, y]);
  }
  if (out.length) emit(state, 'tide', { cells: out });
  return out;
}
// The squares the tide grows onto with the next piece (shown ahead, the piece before). now: the ends that grow now,
// [[x, y]] of the end itself.
export function tideAim(state, now = false) {
  if (!state.tide || (!now && state.tide.left !== 1)) return [];
  const out = [];
  state.grid.forEach((row, y) => row.forEach((c, x) => {
    if (!c?.grow) return;
    const X = x + c.grow[0], Y = y + c.grow[1];
    if (inside(X, Y) && !state.grid[Y][X]) out.push(now ? [x, y] : [X, Y]);
  }));
  return out;
}
// Boss turn: counts down; at 0 the boss does its thing. Returns the cells it touched.
//  grumo: spits `spit` blobs on empty cells. With phases ([every, spit] for calm, angry and mad: the three stretches
//    of its life, as its face shows them) he spits more, and sooner, as he loses life.
//  urraca: steals `spit` plain pipos from the fullest row that is not full (ties: one at random). [x, y, cell] each.
//  cucu: a row of masking tape comes in from below and pushes everything up one square (column by column, over the
//    holes of a shaped board); what was at the top of a column is pushed off. The tape leaves one gap, so the row can be
//    finished. Each time it comes sooner (every goes down by one, to min). Returns the tape's squares.
//  matasellos: stamps `spit` seals on the paper (on squares with no mark, free or under a pipo). If any of his seals is
//    still there when he stamps again, he gets 1 back (healed, never above full). Only cleaned marks hurt him (his goal: by 'clean'). A seal
//    cleaned in a combo puts him off one piece (play: res.delayed).
//  pegamento: the turn before (cells.aiming) he picks `spit` squares, free or with a pipo, never one with glue already;
//    then he glues them: the pipo there is stuck, a free square gets a glue spot. Only glue taken off hurts him (by 'glue').
//  fan (Jefe Ventilador): the turn before (cells.aiming, b.aim: [{ k: 'row' | 'col', i, d: 1 | -1 }]) he picks `spit`
//    lines and which way the wind goes (calm: rows only; then rows or columns); then he blows them: their pipos move one
//    square that way (blow()). Returns [[from x, from y, to x, to y]]. Each line that takes a pipo he moved hurts him
//    (by 'blown').
//  tinta (Jefe Tinta): the turn before (cells.aiming) he picks `spit` pipos he can ink (blottable), in the fullest lines
//    first; then he inks the ones still there. Only ink wiped off hurts him (by 'blot').
//  brochazo (Don Brochazo, Mau 13 dic 2026: the exam of Grandote and Pintor): the turn before (cells.aiming, b.aim) he
//    shows what he will do: a square of four pipos of one color he will make one of his grandotes (never calm; two of
//    his at most), or else the pipo he will make a painter of and its color. Then the square, still whole, becomes his
//    grandote (brush), or the pipo takes the color, paints its eight neighbors as a painter does and keeps his beret.
//    Each grandote of his that goes takes 4 off him, each beret 1 (by 'brush'; a beret in his grandote counts only there).
//  contrarreloj (Contrarreloj, Mau 13 dic 2026: the exam of Prisa en cadena and Prisa con premio): the turn before
//    (b.aim, aimClock) he shows the pipos he will rush; then he makes them Prisas en cadena (side by side) and one con
//    premio (it still gives +2 pieces), each with its own count, in steps (P.contrarreloj.steps). Four of his at most.
//    Each of his Prisas taken off before 0 takes 1 off him (by 'clock'). One at 0 tapes as always.
//  pliegue (Don Pliegue, Mau 13 dic 2026: the exam of Papel enrollado and Papel perforado): the turn before (b.aim,
//    aimPleat) he shows the corner he will roll up ('rollup') and the edge he will perforate ('perf', [k, i, side]);
//    then he rolls the corner up (a fold of his, P.pliegue.lines lines to unroll, with what it covered) and perforates
//    the edge line. One roll and one perforation of his at once, P.pliegue.perfs perforations in the whole fight, never
//    a perforation over what is rolled or across a grandote or an accordion, and the board keeps P.pliegue.least rows
//    and columns. A roll of his won back takes P.pliegue.unroll off him, a perforation torn off P.pliegue.tear (by 'pliegue').
//  rollo (Don Rollo, Mau 13 dic 2026: the exam of Marea de cinta and Prisa): the turn before (b.aim, aimRollo) he
//    shows where a tide of his will start and which way it grows, and the pipos he will rush; then he lays the tide
//    (one square of masking tape that grows like the tide, up to P.rollo.len squares; tid) and rushes the pipos still
//    plain (rushBoss). Two of his tides and three of his Prisas at most. Each square of his tide taken off and each of
//    his Prisas taken off before 0 takes 1 off him (by 'rollo'). A Prisa of his at 0 is taped as always.
//  remache (Remache, Mau 13 dic 2026: the exam of Broche and Pipo Cangrejo): the turn before (b.aim: [[x, y, 'staple',
//    [dx, dy]]]) he picks `spit` pairs of free plain pipos side by side (aimStaple); then he joins the pairs still free
//    with a broche of his (staple), four at most. Each of his broches taken off (both pipos together, a Cangrejo, the
//    Despegador) takes 1 off him (by 'staple'). Every P.remache.snip trays one piece brings a Pipo Cangrejo.
//  arrugon (Arrugón, Mau 13 dic 2026: the exam of Papel carbón and Pipo Arrugado): the turn before (b.aim: [[x, y,
//    'rumple'] | [x, y, 'print', c]]) he picks what aimRumple says; then he crumples the pipo (crease 'hv', rumple) and
//    prints the empty square (paper { mark: 'print', c, boss }) if they are still free, four of each at most. Each of
//    his crumpled pipos ironed out and each of his prints cleaned takes 1 off him (by 'rumple').
//  compas (Don Compás, Mau 13 dic 2026: the exam of Papel cuadriculado and Papel encerado): the turn before (b.aim,
//    aimCompas) he shows strips of wax he will lay where the player builds (3 squares, then 4), each sliding towards
//    the nearer edge; then he lays the ones still free (paper wax, compas). Three of his at most. A line that counts
//    across a strip of his scrapes all of it off and takes P.compas.scrape off him (by 'compas').
//  cristal (Don Cristal, Mau 13 dic 2026: the exam of Pipo Limpiador and Papel transparente): the turn before (b.aim:
//    [[x, y, 'glass' | 'smudge']], aimCristal) he shows what he will do; then the pipos still plain turn clear (glass,
//    glassBoss) and the squares still free of marks get a stain of his. Four of each at most. Each clear pipo of his made
//    solid and each stain of his cleaned takes 1 off him (by 'cristal'). Every P.cristal.sponge trays one piece brings a
//    Pipo Limpiador.
//  capitas (Jefe Capitas, Mau 13 dic 2026: the first boss, the exam of Diurex and Doble capa): the turn before
//    (cells.aiming, b.aim: [[x, y, 'layer' | 'old', c]]) he picks `spit` plain pipos in the fullest lines and what goes on
//    each (calm: a layer of another color on top; angry: two strips of tape; mad: either). Then he sticks it on the ones
//    still plain: never on one that already has something. Each layer or strip of tape taken off hurts him (by 'guard').
// A boss's count: a number, or [min, max] and each time a count in between (Urraca, from 3 to 5).
const bossCount = (every, rng) => Array.isArray(every) ? every[0] + Math.floor(rng() * (every[1] - every[0] + 1)) : every;
// Maestro Pipo (Mau, 13 dic 2026): the last boss examines the whole game in five acts, each one the attack of an
// earlier boss (its own aim, count and damage); his life is split evenly among them. Passing to the next act clears
// what the last one left (glue, his Prisas, ink); an act also ends after P.maestro.attacks attacks. And in the fifth, a figure to trace (Calcar) appears on
// the paper: covered whole at once, it is the final blow.
export const MAESTRO = [
  { kind: 'capitas', by: 'guard', name: 'Los comienzos' },
  { kind: 'pegamento', by: 'glue', name: 'El papel rebelde' },
  { kind: 'contrarreloj', by: 'clock', name: 'Contra el tiempo' },
  { kind: 'tinta', by: 'blot', name: 'El tablero cambia' },
  { kind: 'cristal', by: 'cristal', name: 'La obra maestra' },
];
const FIGURE = ['.x.', 'xxx', '.x.'];
export const bossAct = state => state.boss?.kind === 'maestro' ? MAESTRO[state.boss.act || 0].kind : state.boss?.kind;
const maestroAct = state => { const g = state.goals?.find(x => x.kind === 'boss'); return g ? Math.min(MAESTRO.length - 1, Math.floor(g.have / (g.need / MAESTRO.length))) : 0; };
function maestroTurn(state, rng) {
  // (An act also ends after P.maestro.attacks attacks of his: the exam goes on to the end.)
  const b = state.boss, g = state.grid, now = Math.min(MAESTRO.length - 1, Math.max(maestroAct(state), (b.act || 0) + ((b.done || 0) >= P.maestro.attacks ? 1 : 0)));
  if (now !== (b.act || 0)) {
    const was = MAESTRO[b.act || 0].kind, cells = [];
    // What the last act left goes.
    g.forEach((row, y) => row.forEach((c, x) => {
      if (!c) return;
      if (was === 'pegamento' && c.glue) { delete c.glue; cells.push([x, y]); }
      if (was === 'contrarreloj' && c.rushBoss) { for (const k of ['rush', 'rushBoss', 'rushChain', 'rushPrize']) delete c[k]; cells.push([x, y]); }
      if (was === 'tinta' && c.blot) { delete c.blot; cells.push([x, y]); }
    }));
    if (was === 'pegamento') state.paper?.forEach((row, y) => row.forEach((p, x) => { if (p?.glue) { const { glue, ...rest } = p; row[x] = Object.keys(rest).length ? rest : null; cells.push([x, y]); } }));
    b.act = now; b.done = 0; b.aim = null; b.left = bossCount(b.every, rng);
    delete b.spongeLeft;
    if (MAESTRO[now].kind === 'cristal') b.spongeLeft = P.cristal.sponge;
    // The fifth act: his figure on the paper, where the board has most room (so pieces can cover it).
    const traced = [];
    if (now === MAESTRO.length - 1) {
      let best = null;
      for (let y = 0; y + FIGURE.length <= N; y++) for (let x = 0; x + FIGURE[0].length <= N; x++) {
        const sq = FIGURE.flatMap((r, b2) => [...r].map((t, a) => t === 'x' ? [x + a, y + b2] : null)).filter(Boolean);
        if (sq.some(([X, Y]) => isHole(g[Y][X]))) continue;
        const k = sq.filter(([X, Y]) => !g[Y][X]).length - Math.abs(x + 1 - 4) * 0.1 - Math.abs(y + 1 - 4) * 0.1;
        if (!best || k > best.k) best = { k, sq };
      }
      state.paper ||= emptyGrid();
      for (const [X, Y] of best?.sq || []) { state.paper[Y][X] = { ...state.paper[Y][X], trace: true }; traced.push([X, Y]); }
      // (It shows as a goal too, Calcar's: how much of it is covered.)
      if (traced.length && !state.goals.some(x => x.kind === 'trace')) state.goals.push({ kind: 'trace', ...traceCount(state.paper, g) });
    }
    emit(state, 'act', { act: now, cells, traced });
    return Object.assign([], { act: now, cleared: cells, traced });
  }
  b.kind = MAESTRO[now].kind;
  const acts = b.left <= 1;
  try { return bossTurn(state, rng); } finally { b.kind = 'maestro'; if (acts) b.done = (b.done || 0) + 1; }
}
export function bossTurn(state, rng = Math.random) {
  const b = state.boss;
  if (!b) return [];
  if (b.kind === 'maestro') return maestroTurn(state, rng);
  // Don Borrón: the turn before he acts he marks pipos (cells.marking); the ones still marked when his count runs out
  // he rubs out (they count for nothing). Each marked one the player peels first takes 1 off him (play: res.marks).
  // Phases ([every, spit] for calm, angry and mad: the three stretches of its life, as its face shows them): every boss
  // acts more, and sooner, as it loses life (Mau, 10 dic 2026). every may be [min, max] (Urraca).
  if (b.phases) {
    const [every, spit] = b.phases[mood(state)], top = Array.isArray(every) ? every[1] : every;
    b.spit = spit;
    if (String(every) !== String(b.every)) { b.every = every; b.left = Math.min(b.left, top); }
  }
  if (b.kind === 'borron') {
    if (--b.left === 1) { const cells = mark(state, b.spit, rng); emit(state, 'mark', { cells: at(cells) }); return Object.assign(cells, { marking: true }); }
    if (b.left > 0) return [];
    b.left = bossCount(b.every, rng);
    const cells = [];
    state.grid.forEach((row, y) => row.forEach((c, x) => { if (c?.marked) { cells.push([x, y, c]); row[x] = null; } }));
    emit(state, 'rub', { cells: at(cells) });
    return cells;
  }
  if (b.kind === 'pegamento') {
    if (--b.left === 1) { b.aim = aimGlue(state, b.spit, rng); emit(state, 'aim', { cells: b.aim }); return Object.assign(b.aim.slice(), { aiming: true }); }
    if (b.left > 0) return [];
    b.left = bossCount(b.every, rng);
    const cells = [];
    for (const [x, y] of b.aim || aimGlue(state, b.spit, rng)) {
      const c = state.grid[y][x];
      if (c ? !stickable(c) || c.glue : state.paper?.[y][x]?.glue) continue;
      if (c) c.glue = true;
      else { state.paper ||= emptyGrid(); state.paper[y][x] = { ...state.paper[y][x], glue: true }; }
      cells.push([x, y]);
    }
    b.aim = null;
    emit(state, 'glue', { cells });
    return cells;
  }
  if (b.kind === 'tinta') {
    if (--b.left === 1) { b.aim = aimInk(state, b.spit, rng); emit(state, 'aim', { cells: b.aim }); return Object.assign(b.aim.slice(), { aiming: true }); }
    if (b.left > 0) return [];
    b.left = bossCount(b.every, rng);
    const cells = [];
    for (const [x, y] of b.aim || aimInk(state, b.spit, rng)) if (blottable(state.grid[y][x])) { state.grid[y][x].blot = true; cells.push([x, y]); }
    b.aim = null;
    emit(state, 'blot', { cells });
    return cells;
  }
  if (b.kind === 'brochazo') {
    if (--b.left === 1) { b.aim = aimBrush(state, rng); emit(state, 'aim', { cells: b.aim }); return Object.assign(b.aim.slice(), { aiming: true }); }
    if (b.left > 0) return [];
    b.left = bossCount(b.every, rng);
    const g = state.grid, [aim] = b.aim || [], cells = [];
    b.aim = null;
    // (What he showed and the player undid is dropped: he never does something he did not show.)
    if (aim?.[2] === 'square') {
      const [x, y, , c] = aim, sq = SQUARE.map(([a, d]) => [x + a, y + d]);
      if (sq.every(([X, Y]) => squarable(g[Y]?.[X]) && g[Y][X].c === c)) sq.forEach(([X, Y], k) => { g[Y][X] = { c, big: SQUARE[k], brush: true }; cells.push([X, Y, 'big']); });
    } else if (aim?.[2] === 'beret') {
      const [x, y, , c] = aim, t = g[y][x];
      if (squarable(t)) { t.c = c; t.beret = true; delete t.face; cells.push([x, y, 'beret', paintAround(g, x, y, c)]); }
    }
    emit(state, 'brush', { cells: cells.map(([x, y, k]) => [x, y, k]) });
    return cells;
  }
  if (b.kind === 'contrarreloj') {
    if (--b.left === 1) { b.aim = aimClock(state, rng); emit(state, 'aim', { cells: b.aim }); return Object.assign(b.aim.slice(), { aiming: true }); }
    if (b.left > 0) return [];
    b.left = bossCount(b.every, rng);
    const g = state.grid, cells = [];
    for (const [x, y, kind, n] of b.aim || []) {
      if (!guardable(g[y][x]) || clockCount(g) >= P.contrarreloj.max) continue;
      Object.assign(g[y][x], { rush: n, rushBoss: true }, kind === 'chain' ? { rushChain: true } : { rushPrize: true });
      cells.push([x, y, kind]);
    }
    b.aim = null;
    emit(state, 'clock', { cells });
    return cells;
  }
  if (b.kind === 'pliegue') {
    if (--b.left === 1) { b.aim = aimPleat(state, rng); emit(state, 'aim', { cells: b.aim }); return Object.assign(b.aim.slice(), { aiming: true }); }
    if (b.left > 0) return [];
    b.left = bossCount(b.every, rng);
    const g = state.grid, cells = [], aim = b.aim || [];
    b.aim = null;
    // (What he showed and is no longer free is dropped.)
    const roll = aim.filter(a => a[2] === 'rollup'), perf = aim.find(a => a[2] === 'perf');
    if (roll.length && !pleatRoll(state) && roll.every(([x, y]) => rollable(g[y][x]) && !onPerf(state, x, y))) {
      state.folds ||= [];
      const id = state.folds.length;
      state.folds.push({ left: P.pliegue.lines, boss: true, cells: roll.map(([x, y]) => [x, y, g[y][x]]).sort((p, q) => p[1] - q[1] || p[0] - q[0]) });
      for (const [x, y] of roll) { g[y][x] = { hole: true, folded: id }; cells.push([x, y, 'roll']); }
    }
    if (perf && perfOk(state, perf[3])) {
      const [k, i, side] = perf[3];
      (state.perf ||= []).push({ k, i, side, boss: true });
      b.perfs = (b.perfs || 0) + 1;
      for (let j = 0; j < N; j++) { const [x, y] = k === 'row' ? [j, i] : [i, j]; if (!g[y][x]?.hole) cells.push([x, y, 'perf']); }
    }
    emit(state, 'pliegue', { cells });
    return cells;
  }
  if (b.kind === 'rollo') {
    if (--b.left === 1) { b.aim = aimRollo(state, b.spit, rng); emit(state, 'aim', { cells: b.aim }); return Object.assign(b.aim.slice(), { aiming: true }); }
    if (b.left > 0) return [];
    b.left = bossCount(b.every, rng);
    const g = state.grid, cells = [];
    for (const [x, y, kind, way] of b.aim || []) {
      const { tides, rushes } = rolloCount(g);
      if (kind === 'tide' && tides < P.rollo.tides && g[y][x] === null) {
        const id = (b.tid = (b.tid || 0) + 1), dir = way[0] ? 'h' : 'v';
        g[y][x] = { strip: dir, grow: way, tid: id, a: true, b: true };
        state.tide ||= { every: P.tide.every, left: P.tide.every };
        cells.push([x, y, 'tide']);
      } else if (kind === 'rush' && rushes < P.rollo.rushes && guardable(g[y][x])) {
        Object.assign(g[y][x], { rush: P.rollo.count[0] + Math.floor(rng() * (P.rollo.count[1] - P.rollo.count[0] + 1)), rushBoss: true });
        cells.push([x, y, 'rush']);
      }
    }
    b.aim = null;
    emit(state, 'rollo', { cells });
    return cells;
  }
  if (b.kind === 'remache') {
    if (--b.left === 1) { b.aim = aimStaple(state, b.spit, rng); emit(state, 'aim', { cells: b.aim }); return Object.assign(b.aim.slice(), { aiming: true }); }
    if (b.left > 0) return [];
    b.left = bossCount(b.every, rng);
    const g = state.grid, cells = [];
    // (A pair he showed that is no longer two free plain pipos, or one past his four broches, is dropped.)
    for (const [x, y, , [dx, dy]] of b.aim || []) {
      if (staples(g) >= P.remache.max || !guardable(g[y]?.[x]) || !guardable(g[y + dy]?.[x + dx])) continue;
      Object.assign(g[y][x], { clip: [dx, dy], staple: true }); Object.assign(g[y + dy][x + dx], { clip: [-dx, -dy], staple: true });
      cells.push([x, y, 'staple', [dx, dy]]);
    }
    b.aim = null;
    emit(state, 'staple', { cells });
    return cells;
  }
  if (b.kind === 'compas') {
    if (--b.left === 1) { b.aim = aimCompas(state, b.spit, rng); emit(state, 'aim', { cells: b.aim }); return Object.assign(b.aim.slice(), { aiming: true }); }
    if (b.left > 0) return [];
    b.left = bossCount(b.every, rng);
    const cells = [], strips = {};
    for (const a of b.aim || []) (strips[a[4]] ||= []).push(a);
    for (const strip of Object.values(strips)) {
      if (compasStrips(state) >= P.compas.max || !strip.every(([x, y]) => waxable(state, x, y))) continue;
      const id = 'c' + (b.waxN = (b.waxN || 0) + 1);
      state.paper ||= emptyGrid();
      for (const [x, y, , way] of strip) { state.paper[y][x] = { ...state.paper[y][x], wax: way, waxR: id, compas: true }; cells.push([x, y, 'wax', way]); }
    }
    b.aim = null;
    // (Mau, 13 dic 2026: more of an effect.) The pipos already where he lays it slide on it like a new piece's, off its
    // edge too; what does not move for a magnet (glue, tape, a broche, a grandote...) stays.
    const slid = waxSlide(state.grid, state.paper, cells.map(([x, y]) => [x, y]).filter(([x, y]) => pullable(state.grid[y][x]) && !state.grid[y][x].tape && state.grid[y][x].mom == null && !state.grid[y][x].baby), state.seams);
    emit(state, 'compas', { cells, slid });
    return Object.assign(cells, { slid });
  }
  if (b.kind === 'cristal') {
    if (--b.left === 1) { b.aim = aimCristal(state, b.spit, rng); emit(state, 'aim', { cells: b.aim }); return Object.assign(b.aim.slice(), { aiming: true }); }
    if (b.left > 0) return [];
    b.left = bossCount(b.every, rng);
    const g = state.grid, cells = [];
    for (const [x, y, kind] of b.aim || []) {
      const { glass, smudges } = cristalCount(state);
      if (kind === 'glass' && glass < P.cristal.max && guardable(g[y][x])) { Object.assign(g[y][x], { glass: true, glassBoss: true }); cells.push([x, y, 'glass']); }
      else if (kind === 'smudge' && smudges < P.cristal.max && smudgeable(state, x, y)) {
        state.paper ||= emptyGrid();
        state.paper[y][x] = { ...state.paper[y][x], mark: 'stain', boss: true };
        cells.push([x, y, 'smudge']);
      }
    }
    b.aim = null;
    emit(state, 'cristal', { cells });
    return cells;
  }
  if (b.kind === 'arrugon') {
    if (--b.left === 1) { b.aim = aimRumple(state, rng); emit(state, 'aim', { cells: b.aim }); return Object.assign(b.aim.slice(), { aiming: true }); }
    if (b.left > 0) return [];
    b.left = bossCount(b.every, rng);
    const g = state.grid, cells = [], { rumples, prints } = arrugonCount(state);
    for (const [x, y, kind, c] of b.aim || []) {
      if (kind === 'rumple' && rumples < P.arrugon.max && guardable(g[y][x])) { Object.assign(g[y][x], { crease: 'hv', rumple: true }); cells.push([x, y, 'rumple']); }
      else if (kind === 'print' && prints < P.arrugon.max && printable(state, x, y)) {
        state.paper ||= emptyGrid();
        state.paper[y][x] = { ...state.paper[y][x], mark: 'print', c, boss: true };
        cells.push([x, y, 'print', c]);
      }
    }
    b.aim = null;
    emit(state, 'rumple', { cells });
    return cells;
  }
  if (b.kind === 'capitas') {
    if (--b.left === 1) { b.aim = aimGuard(state, b.spit, rng); emit(state, 'aim', { cells: b.aim }); return Object.assign(b.aim.slice(), { aiming: true }); }
    if (b.left > 0) return [];
    b.left = bossCount(b.every, rng);
    const cells = [];
    for (const [x, y, kind, c] of b.aim || aimGuard(state, b.spit, rng)) {
      const t = state.grid[y][x];
      if (!guardable(t)) continue;
      state.grid[y][x] = kind === 'old' ? { old: P.old.strips, shade: t.c, ...(t.face ? { face: t.face } : {}) } : { c, layers: [t.c] };
      cells.push([x, y, kind]);
    }
    b.aim = null;
    emit(state, 'guard', { cells });
    return cells;
  }
  if (b.kind === 'fan') {
    if (--b.left === 1) { b.aim = aimWind(state, b.spit, rng); emit(state, 'aim', { lines: b.aim }); return Object.assign(b.aim.slice(), { aiming: true }); }
    if (b.left > 0) return [];
    b.left = bossCount(b.every, rng);
    const lines = b.aim || aimWind(state, b.spit, rng), moves = lines.flatMap(a => blow(state.grid, a));
    b.aim = null;
    emit(state, 'blow', { moves });
    // (lines: the gusts, for the screen; a gust that moved nothing still blows.)
    return Object.assign(moves, { lines });
  }
  if (b.kind === 'nube') {
    // Its cloud goes away on its own after so many pieces (no harm to him): faded, on what he returns. One cloud at a
    // time: while there is one, his attack is skipped.
    const cl = state.cloud, faded = [];
    if (cl && --cl.left <= 0) {
      for (const [x, y] of cl.cells) { if (state.grid[y][x]?.vapor) state.grid[y][x] = null; faded.push([x, y]); }
      state.cloud = null;
      emit(state, 'fade', { cells: faded });
    }
    if (--b.left === 1) {
      b.aim = state.cloud ? null : aimCloud(state, rng);
      if (b.aim) emit(state, 'aim', { cells: b.aim });
      return Object.assign((b.aim || []).slice(), { aiming: true, faded });
    }
    if (b.left > 0) return Object.assign([], { faded });
    b.left = bossCount(b.every, rng);
    const aim = b.aim; b.aim = null;
    if (!aim || state.cloud) return Object.assign([], { faded });
    for (const [x, y] of aim) if (state.grid[y][x] === null) state.grid[y][x] = { vapor: true };
    state.cloud = { cells: aim, left: P.nube.lasts };
    emit(state, 'cloud', { cells: aim });
    return Object.assign(aim.slice(), { faded });
  }
  if (b.kind === 'sombra') {
    // The turn before he says he will copy the next piece (cells.aiming); then he copies the piece just played.
    if (--b.left === 1) { emit(state, 'aim', {}); return Object.assign([], { aiming: true }); }
    if (b.left > 0) return [];
    b.left = bossCount(b.every, rng);
    const cells = shade(state, state.played, mood(state) === 2, rng);
    emit(state, 'shade', { cells });
    return cells;
  }
  if (--b.left > 0) return [];
  if (b.kind === 'matasellos') {
    b.left = bossCount(b.every, rng);
    state.paper ||= emptyGrid();
    const goal = state.goals?.find(x => x.kind === 'boss'), free = [];
    let healed = 0;
    state.paper.forEach((row, y) => row.forEach((p, x) => { if (p?.boss) healed++; else if (!p?.mark && !state.grid[y][x]?.hole) free.push([x, y]); }));
    // However many of his seals are still there, he gets 1 back (Mau, 9 dic 2026: one per seal undid the player's work).
    healed = Math.min(healed, 1, goal?.have || 0);
    if (goal && healed) goal.have -= healed;
    const cells = [];
    while (cells.length < b.spit && free.length) cells.push(free.splice(Math.floor(rng() * free.length), 1)[0]);
    for (const [x, y] of cells) state.paper[y][x] = { ...state.paper[y][x], mark: 'seal', boss: true };
    emit(state, 'stamp', { cells, healed });
    return Object.assign(cells, { healed });
  }
  if (b.kind === 'cucu') {
    const cells = push(state, rng);
    if (!b.phases) b.every = Math.max(b.min || 3, b.every - 1);
    b.left = bossCount(b.every, rng);
    emit(state, 'push', { cells });
    return cells;
  }
  b.left = bossCount(b.every, rng);
  if (b.kind === 'urraca') {
    const cells = steal(state, b.spit, rng);
    emit(state, 'steal', { cells: at(cells) });
    return cells;
  }
  const cells = dropOn(state, b.spit, () => ({ blob: true }), rng);
  emit(state, 'spit', { cells });
  return cells;
}
// Jefe Nube's cloud (Mau, 11 dic 2026): 2×2 while he is calm, 3×2 or 2×3 angry, 3×3 mad; over where the player is
// building: one of its rows or columns all on pipos and more than half full on the whole board (so a line can blow it
// away), at most a third of it on empty squares (it takes those from the player); never over a hole. None fits: no
// cloud. Returns its squares.
const CLOUDS = [[[2, 2]], [[3, 2], [2, 3]], [[3, 3]]];
function aimCloud(state, rng) {
  const g = state.grid;
  let best = null, top = 0;
  for (const [w, h] of CLOUDS[mood(state)]) for (let y = 0; y + h <= N; y++) for (let x = 0; x + w <= N; x++) {
    const cells = [];
    for (let b = 0; b < h; b++) for (let a = 0; a < w; a++) cells.push([x + a, y + b]);
    if (cells.some(([X, Y]) => g[Y][X]?.hole || g[Y][X]?.vapor)) continue;
    const empty = cells.filter(([X, Y]) => !g[Y][X]).length;
    if (empty * 3 > w * h) continue;
    // Its rows and columns all on pipos (a line can go through), and how close each is to full on the whole board.
    const open = [...[...Array(h).keys()].filter(b => cells.slice(b * w, b * w + w).every(([X, Y]) => real(g[Y][X]))).map(b => fill(g[y + b])),
      ...[...Array(w).keys()].filter(a => cells.filter((_, j) => j % w === a).every(([X, Y]) => real(g[Y][X]))).map(a => fill(g.map(r => r[x + a])))].filter(f => f < 1);
    const near = Math.max(0, ...open);
    if (near < 0.55) continue;
    // (Where the player is building: the line about to be full, and the empty squares it takes from him.)
    const score = near + 0.15 * empty + rng() * 0.01;
    if (score > top) { top = score; best = cells; }
  }
  return best;
}
// Jefe Sombra's copy: the shape of the piece just played (last: { shape, x, y }), no color, on the empty squares
// farthest from it (distance between the two middles; ties: rng). Mad, it comes turned (90, 180 or 270, in a random
// order; the first that fits). No room: no copy. Returns its squares.
function shade(state, last, turned, rng) {
  if (!last) return [];
  const g = state.grid, mid = sh => [sh.reduce((t, [x]) => t + x, 0) / sh.length, sh.reduce((t, [, y]) => t + y, 0) / sh.length];
  const [mx, my] = mid(last.shape), ox = last.x + mx, oy = last.y + my;
  const ks = turned ? [1, 2, 3].map(k => [rng(), k]).sort((a, b) => a[0] - b[0]).map(([, k]) => k) : [0];
  for (const k of ks) {
    const sh = turnPiece({ shape: last.shape }, k).shape, [cx, cy] = mid(sh);
    let best = [], far = -1;
    for (const [x, y] of spots(g, sh)) {
      const d = Math.round(Math.hypot(x + cx - ox, y + cy - oy) * 1000);
      if (d > far) { far = d; best = [[x, y]]; } else if (d === far) best.push([x, y]);
    }
    if (!best.length) continue;
    const [x, y] = best[Math.floor(rng() * best.length)], cells = sh.map(([a, b]) => [x + a, y + b]);
    for (const [X, Y] of cells) g[Y][X] = { shadow: true };
    return cells;
  }
  return [];
}
// The boss's stretch of life: 0 calm (more than 2/3 left), 1 angry (more than 1/3), 2 mad.
export function mood(state) {
  const g = state.goals?.find(x => x.kind === 'boss');
  if (!g) return 0;
  const life = g.need - g.have;
  return life > g.need * 2 / 3 ? 0 : life > g.need / 3 ? 1 : 2;
}
// A painter's paint: its eight neighbors take color c (a whole grandote, an accordion's parts, a mom's babies with her);
// not a baby on its own, masking tape or ink. Returns [[x, y, the cell as painted]].
function paintAround(g, x, y, c) {
  const cells = [];
  const paint = (X, Y) => { const t = g[Y][X]; if (t.c !== c) { t.c = c; cells.push([X, Y, structuredClone(t)]); } };
  for (const [dx, dy] of AROUND) {
    const X = x + dx, Y = y + dy, t = inside(X, Y) && g[Y][X];
    if (!real(t) || !t.c || t.baby || t.strip || t.blot || t.glass || t.c === c) continue;
    if (t.big) { const ax = X - t.big[0], ay = Y - t.big[1]; for (const [a, b] of SQUARE) paint(ax + a, ay + b); }
    else if (t.acc || t.fold) for (const [a, b] of accParts(g, X, Y)) paint(a, b);
    else paint(X, Y);
    if (t.mom) for (const [bx, by] of babiesOf(g, X, Y)) paint(bx, by);
  }
  return cells;
}
const SQUARE = [[0, 0], [1, 0], [0, 1], [1, 1]];
// Don Brochazo's pipos: plain ones (a beret of his too) that are not asleep, black, marked or a painter.
const squarable = c => plain(c) && !c.asleep && !c.black && !c.marked && !c.painter;
// What Don Brochazo will do next (Mau, 13 dic 2026), [[x, y, 'square' | 'beret', c]] or [] (nothing worth doing):
// angry or mad and with fewer than two grandotes of his, a square of four pipos of one color (the fullest lines first);
// else the pipo whose paint sets up most squares, in the color most of its neighbors already have.
function aimBrush(state, rng) {
  const g = state.grid, mine = g.flat().filter(c => c?.brush && c.big && !c.big[0] && !c.big[1]).length;
  const at = (x, y) => SQUARE.map(([a, b]) => g[y + b]?.[x + a]);
  if (mood(state) > 0 && mine < 2) {
    const list = [];
    for (let y = 0; y < N - 1; y++) for (let x = 0; x < N - 1; x++) {
      const q = at(x, y);
      if (q.every(c => squarable(c) && c.c === q[0].c)) list.push({ x, y, c: q[0].c, k: fill(g[y]) + fill(g[y + 1]) + rng() * 0.05 });
    }
    list.sort((a, b) => b.k - a.k);
    if (list.length) return [[list[0].x, list[0].y, 'square', list[0].c]];
  }
  const list = [];
  g.forEach((row, y) => row.forEach((c, x) => {
    if (!squarable(c)) return;
    // The squares round it that its paint would make whole (all four pipos he can use).
    let k = 0;
    for (const [a, b] of SQUARE) { const X = x - a, Y = y - b; if (X >= 0 && Y >= 0 && X < N - 1 && Y < N - 1 && at(X, Y).every(squarable)) k++; }
    if (!k) return;
    const near = {};
    for (const [dx, dy] of AROUND) { const t = g[y + dy]?.[x + dx]; if (squarable(t)) near[t.c] = (near[t.c] || 0) + 1; }
    const tone = Object.entries(near).sort((p, q) => q[1] - p[1])[0]?.[0] || c.c;
    list.push({ x, y, c: tone, k: k + rng() * 0.5 });
  }));
  list.sort((a, b) => b.k - a.k);
  return list.length ? [[list[0].x, list[0].y, 'beret', list[0].c]] : [];
}
// Contrarreloj's Prisas still counting.
const clockCount = g => g.flat().filter(c => c?.rushBoss && c.rush != null).length;
// What Contrarreloj will do next (Mau, 13 dic 2026), by his stretch of life (P.contrarreloj.steps): Prisas en cadena side
// by side along a row, and a Prisa con premio, each with its own count, in steps so they do not all tape at once. On
// free plain pipos in the emptiest lines (the hardest to take off in time); the prize one apart from the chain.
// [[x, y, 'chain' | 'prize', count]]. Never past P.contrarreloj.max of his.
function aimClock(state, rng) {
  const g = state.grid, [chain, prize] = P.contrarreloj.steps[mood(state)], col = x => g.map(r => r[x]), out = [];
  let room = P.contrarreloj.max - clockCount(g);
  const hard = (x, y) => -Math.max(fill(g[y]), fill(col(x)));
  const runs = [];
  for (let y = 0; y < N; y++) for (let x = 0; x + chain.length <= N; x++) {
    const cells = chain.map((_, k) => [x + k, y]);
    if (cells.every(([X, Y]) => guardable(g[Y][X]))) runs.push({ cells, k: cells.reduce((t, [X, Y]) => t + hard(X, Y), 0) / cells.length + rng() * 0.05 });
  }
  runs.sort((a, b) => b.k - a.k);
  if (runs.length) for (const [k, [x, y]] of runs[0].cells.entries()) if (room-- > 0) out.push([x, y, 'chain', chain[k]]);
  if (prize && room > 0) {
    const list = [];
    g.forEach((row, y) => row.forEach((c, x) => { if (guardable(c) && !out.some(([a, b]) => Math.abs(a - x) + Math.abs(b - y) <= 1)) list.push({ x, y, k: hard(x, y) + rng() * 0.05 }); }));
    list.sort((a, b) => b.k - a.k);
    if (list.length) out.push([list[0].x, list[0].y, 'prize', prize]);
  }
  return out;
}
// Don Pliegue (Mau, 13 dic 2026). A square he may roll up: empty, or a pipo that holds nothing to another square.
const rollable = c => c === null || (real(c) && !c.big && !c.acc && !c.fold && !c.clip && c.mom == null && !c.baby && !c.strip && !c.mail && c.magnet == null && !c.gift);
const onPerf = (state, x, y) => (state.perf || []).some(p => (p.k === 'row' ? y : x) === p.i);
// His roll still rolled up, and his perforation still there.
const pleatRoll = state => (state.folds || []).some(f => f.boss && f.left > 0);
const pleatPerf = state => (state.perf || []).some(p => p.boss);
// The rows (or columns) of the board still there.
const landLines = (g, k) => [...Array(N).keys()].filter(i => [...Array(N).keys()].some(j => { const c = k === 'row' ? g[i][j] : g[j][i]; return !c?.hole || c.folded != null; }));
// An edge line he may perforate: [k, i, side], the outermost line on that side, with the board keeping its least rows
// or columns, nothing rolled on it and no grandote or accordion across it.
function perfOk(state, [k, i, side], avoid = []) {
  const g = state.grid, land = landLines(g, k);
  if (land.length - 1 < P.pliegue.least || i !== (side < 0 ? land[0] : land[land.length - 1]) || pleatPerf(state)) return false;
  for (let j = 0; j < N; j++) {
    const [x, y] = k === 'row' ? [j, i] : [i, j], c = g[y][x];
    if (c?.folded != null || c?.big || c?.acc || c?.fold || avoid.some(([a, b]) => a === x && b === y)) return false;
  }
  return true;
}
// What Don Pliegue will do next (Mau, 13 dic 2026): calm, roll up a corner; angry, perforate an edge (or roll if he
// cannot); mad, both. The corner: a size×size block of free squares against the edge of the board, the one with the most
// empty squares (it takes the room the player has). The edge: the fullest one (he gives the player a fair chance at it).
// [[x, y, 'rollup'] ... , [x, y, 'perf', [k, i, side]]].
function aimPleat(state, rng) {
  const g = state.grid, b = state.boss, m = mood(state), S = P.pliegue.size, out = [];
  const canPerf = (b.perfs || 0) < P.pliegue.perfs && !pleatPerf(state);
  const wantRoll = !pleatRoll(state) && (m !== 1 || !canPerf), wantPerf = m >= 1 && canPerf;
  if (wantRoll) {
    const edge = (x, y) => !inside(x, y) || g[y][x]?.hole && g[y][x].folded == null;
    const room = g.flat().filter(c => !c?.hole).length;
    const list = [];
    for (let y = 0; y + S <= N; y++) for (let x = 0; x + S <= N; x++) {
      const sq = []; for (let b2 = 0; b2 < S; b2++) for (let a = 0; a < S; a++) sq.push([x + a, y + b2]);
      if (room - sq.length < 36 || !sq.every(([X, Y]) => rollable(g[Y][X]) && !onPerf(state, X, Y))) continue;
      // Against the edge on two sides (a corner) is best; on one side, next.
      const sides = [[x - 1, y], [x + S, y], [x, y - 1], [x, y + S]].filter(([X, Y]) => edge(X, Y)).length;
      if (!sides) continue;
      list.push({ sq, k: sides * 10 + sq.filter(([X, Y]) => g[Y][X] === null).length + rng() * 0.5 });
    }
    list.sort((p, q) => q.k - p.k);
    if (list.length) for (const [x, y] of list[0].sq) out.push([x, y, 'rollup']);
  }
  if (wantPerf) {
    const opts = [];
    for (const k of ['row', 'col']) {
      const land = landLines(g, k);
      for (const [i, side] of [[land[0], -1], [land[land.length - 1], 1]]) {
        if (!perfOk(state, [k, i, side], out)) continue;
        const cells = [...Array(N).keys()].map(j => k === 'row' ? g[i][j] : g[j][i]).filter(c => !c?.hole);
        opts.push({ p: [k, i, side], k: cells.filter(real).length / (cells.length || 1) + rng() * 0.05 });
      }
    }
    opts.sort((p, q) => q.k - p.k);
    if (opts.length) {
      const [k, i, side] = opts[0].p;
      for (let j = 0; j < N; j++) { const [x, y] = k === 'row' ? [j, i] : [i, j]; if (!g[y][x]?.hole) out.push([x, y, 'perf', opts[0].p]); }
    }
  }
  return out;
}
// Don Rollo's things on the board: his tides (one id each) and his Prisas still counting.
const rolloCount = g => ({ tides: new Set(g.flat().filter(c => c?.tid != null).map(c => c.tid)).size, rushes: g.flat().filter(c => c?.rushBoss && c.rush != null).length });
// What Don Rollo will do next (Mau, 13 dic 2026): calm, a tide; angry, `n` Prisas; mad, a tide and a Prisa. A tide starts
// on an empty square with room to grow (three empty squares ahead), in the fullest line it can lie along: it spoils what
// the player is building. A Prisa goes on a free plain pipo in the emptiest lines (the hardest to take off in time).
// [[x, y, 'tide', [dx, dy]] | [x, y, 'rush']]. Past his two tides or three Prisas, that kind is skipped.
function aimRollo(state, n, rng) {
  const g = state.grid, m = mood(state), { tides, rushes } = rolloCount(g), out = [], col = x => g.map(r => r[x]);
  if (m !== 1 && tides < P.rollo.tides) {
    const list = [];
    g.forEach((row, y) => row.forEach((c, x) => {
      if (c !== null) return;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        if (![1, 2, 3].every(k => inside(x + dx * k, y + dy * k) && g[y + dy * k][x + dx * k] === null)) continue;
        const f = dx ? fill(row) : fill(col(x));
        list.push({ x, y, way: [dx, dy], k: f + rng() * 0.05 });
      }
    }));
    list.sort((a, b) => b.k - a.k);
    if (list.length) out.push([list[0].x, list[0].y, 'tide', list[0].way]);
  }
  if (m !== 0) {
    const list = [];
    g.forEach((row, y) => row.forEach((c, x) => { if (guardable(c)) list.push({ x, y, k: -Math.max(fill(row), fill(col(x))) + rng() * 0.05 }); }));
    list.sort((a, b) => b.k - a.k);
    const k = Math.min(m === 1 ? n : 1, P.rollo.rushes - rushes);
    for (const p of list.slice(0, Math.max(0, k))) out.push([p.x, p.y, 'rush']);
  }
  return out;
}
// Remache's broches on the board (pairs).
const staples = g => g.flat().filter(c => c?.staple && c.clip && c.clip[0] + c.clip[1] > 0).length;
// What Remache will staple next (Mau, 13 dic 2026), [[x, y, 'staple', [dx, dy]]]: pairs of free plain pipos side by side,
// the ones hardest to take together first: the line they share the emptiest and the lines across them the fullest (one of
// those fills and only takes one of the two, so the broche holds it). Never past his four broches.
function aimStaple(state, n, rng) {
  const g = state.grid, list = [], room = P.remache.max - staples(g), col = x => g.map(r => r[x]);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) for (const [dx, dy] of [[1, 0], [0, 1]]) {
    const a = g[y][x], b = g[y + dy]?.[x + dx];
    if (!guardable(a) || !guardable(b)) continue;
    const shared = dx ? fill(g[y]) : fill(col(x)), across = dx ? Math.max(fill(col(x)), fill(col(x + 1))) : Math.max(fill(g[y]), fill(g[y + 1]));
    list.push({ x, y, dx, dy, k: across - shared + rng() * 0.05 });
  }
  list.sort((a, b) => b.k - a.k);
  const out = [], used = new Set();
  for (const p of list) {
    if (out.length >= Math.min(n, room)) break;
    const keys = [p.y * N + p.x, (p.y + p.dy) * N + p.x + p.dx];
    if (keys.some(k => used.has(k))) continue;
    keys.forEach(k => used.add(k)); out.push([p.x, p.y, 'staple', [p.dx, p.dy]]);
  }
  return out;
}
// Arrugón's things on the board: his Pipos Arrugados still creased and his prints still on the paper.
const arrugonCount = state => ({ rumples: state.grid.flat().filter(c => c?.rumple && c.crease).length, prints: (state.paper || []).flat().filter(p => p?.boss && p.mark === 'print').length });
// An empty square he can print on: no pipo, no hole and no mark on its paper.
const printable = (state, x, y) => state.grid[y][x] === null && !state.paper?.[y][x]?.mark;
// What Arrugón will do next (Mau, 13 dic 2026), by his stretch of life: calm, crumple a pipo; angry, print an empty square;
// mad, both. A pipo in the lines closest to full; a square beside his creased pipos (else in the fullest lines), of a
// color the tray or the board has most of (one the player can clean it with). Each kind skipped past his four.
// [[x, y, 'rumple'] | [x, y, 'print', c]].
// Don Compás (Mau, 13 dic 2026: the exam of Papel cuadriculado and Papel encerado): strips of wax of his.
const compasStrips = state => new Set((state.paper || []).flat().filter(p => p?.compas).map(p => p.waxR)).size;
const waxable = (state, x, y) => inside(x, y) && !isHole(state.grid[y][x]) && !state.paper?.[y][x]?.wax && !state.paper?.[y][x]?.quad;
// `n` strips (3 squares long while calm, then 4) where the player builds: the most empty squares in lines close to
// full. Each slides towards the nearer edge of the board along it. [[x, y, 'wax', [dx, dy], strip]].
function aimCompas(state, n, rng) {
  const g = state.grid, len = mood(state) ? 4 : 3, room = P.compas.max - compasStrips(state), out = [];
  const near = (x, y) => { const f = c => c < 1 ? c : 0; return Math.max(f(fill(g[y])), f(fill(g.map(r => r[x])))); };
  const list = [];
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) for (const [dx, dy] of [[1, 0], [0, 1]]) {
    const cells = Array.from({ length: len }, (_, k) => [x + dx * k, y + dy * k]);
    if (!cells.every(([a, b]) => waxable(state, a, b))) continue;
    const empty = cells.filter(([a, b]) => g[b][a] === null).length;
    if (empty < 2) continue;
    const mid = dx ? x + (len - 1) / 2 : y + (len - 1) / 2, way = mid < (N - 1) / 2 ? [-dx, -dy] : [dx, dy];
    list.push({ cells, way, k: empty + cells.reduce((t, [a, b]) => t + near(a, b), 0) + rng() * 0.3 });
  }
  list.sort((a, b) => b.k - a.k);
  for (const { cells, way } of list) {
    if (out.length / len >= Math.min(n, room)) break;
    if (cells.some(([a, b]) => out.some(([X, Y]) => Math.abs(X - a) + Math.abs(Y - b) <= 1))) continue;
    const id = out.length / len;
    for (const [x, y] of cells) out.push([x, y, 'wax', way, id]);
  }
  return out;
}
// Don Cristal (Mau, 13 dic 2026: the exam of Pipo Limpiador and Papel transparente): his clear pipos and his stains.
const cristalCount = state => ({ glass: state.grid.flat().filter(c => c?.glassBoss).length, smudges: (state.paper || []).flat().filter(p => p?.boss && p.mark === 'stain').length });
const smudgeable = (state, x, y) => !isHole(state.grid[y][x]) && !state.grid[y][x]?.vapor && !state.paper?.[y][x]?.mark && !state.paper?.[y][x]?.glue;
// Calm: `n` plain pipos in the lines closest to full turn clear; angry: `n` stains, where the player builds (under a
// pipo first); mad: both. Four of each of his at most.
function aimCristal(state, n, rng) {
  const g = state.grid, m = mood(state), { glass, smudges } = cristalCount(state), out = [];
  const near = (x, y) => { const f = c => c < 1 ? c : 0; return Math.max(f(fill(g[y])), f(fill(g.map(r => r[x])))); };
  if (m !== 1 && glass < P.cristal.max) {
    const list = [];
    g.forEach((row, y) => row.forEach((c, x) => { if (guardable(c)) list.push({ x, y, k: near(x, y) + rng() * 0.05 }); }));
    for (const { x, y } of list.sort((a, b) => b.k - a.k).slice(0, Math.min(n, P.cristal.max - glass))) out.push([x, y, 'glass']);
  }
  if (m !== 0 && smudges < P.cristal.max) {
    const list = [];
    g.forEach((row, y) => row.forEach((c, x) => { if (smudgeable(state, x, y) && !out.some(([a, b]) => a === x && b === y)) list.push({ x, y, k: near(x, y) + (real(c) ? 0.3 : 0) + rng() * 0.05 }); }));
    for (const { x, y } of list.sort((a, b) => b.k - a.k).slice(0, Math.min(n, P.cristal.max - smudges))) out.push([x, y, 'smudge']);
  }
  return out;
}
function aimRumple(state, rng) {
  const g = state.grid, m = mood(state), { rumples, prints } = arrugonCount(state), out = [];
  const line = (x, y) => { const f = c => c < 1 ? c : 0; return Math.max(f(fill(g[y])), f(fill(g.map(r => r[x])))); };
  if (m !== 1 && rumples < P.arrugon.max) {
    const list = [];
    g.forEach((row, y) => row.forEach((c, x) => { if (guardable(c)) list.push({ x, y, k: line(x, y) + rng() * 0.05 }); }));
    list.sort((a, b) => b.k - a.k);
    if (list.length) out.push([list[0].x, list[0].y, 'rumple']);
  }
  if (m !== 0 && prints < P.arrugon.max) {
    const list = [], mine = (x, y) => AROUND.some(([dx, dy]) => g[y + dy]?.[x + dx]?.rumple);
    g.forEach((row, y) => row.forEach((c, x) => { if (inside(x, y) && printable(state, x, y) && !out.some(([a, b]) => a === x && b === y)) list.push({ x, y, k: (mine(x, y) ? 1 : 0) + Math.max(fill(row), fill(g.map(r => r[x]))) * 0.5 + rng() * 0.05 }); }));
    list.sort((a, b) => b.k - a.k);
    const have = {};
    for (const p of state.tray || []) if (p) for (const c of p.cells || [{ c: p.c }]) if (c.c) have[c.c] = (have[c.c] || 0) + 2;
    for (const c of g.flat()) if (c?.c && !c.hole) have[c.c] = (have[c.c] || 0) + 1;
    const c = Object.entries(have).sort((a, b) => b[1] - a[1] || PAL.indexOf(a[0]) - PAL.indexOf(b[0]))[0]?.[0] || PAL[0];
    if (list.length) out.push([list[0].x, list[0].y, 'print', c]);
  }
  return out;
}
// How full a line is (its real squares).
const fill = cells => cells.filter(c => c && !c.hole).length / (cells.filter(c => !c?.hole).length || 1);
// Jefe Tinta's pipos: the ones in the lines closest to full (a full one waits for the next piece: not worth his ink).
function aimInk(state, n, rng) {
  const g = state.grid, list = [], near = cells => { const f = fill(cells); return f < 1 ? f : 0; };
  g.forEach((row, y) => row.forEach((c, x) => { if (blottable(c)) list.push({ x, y, k: Math.max(near(row), near(g.map(r => r[x]))) + rng() * 0.05 }); }));
  return list.sort((a, b) => b.k - a.k).slice(0, n).map(({ x, y }) => [x, y]);
}
// Don Borrón marks plain pipos (no special one), the ones in the fullest lines first: what the player was building.
function mark(state, n, rng) {
  const g = state.grid;
  const list = [];
  g.forEach((row, y) => row.forEach((c, x) => { if (plain(c) && !c.asleep && !c.black && !c.painter && !c.marked) list.push({ x, y, k: Math.max(fill(row), fill(g.map(r => r[x]))) + rng() * 0.05 }); }));
  list.sort((a, b) => b.k - a.k);
  return list.slice(0, n).map(({ x, y }) => { g[y][x].marked = true; return [x, y, g[y][x]]; });
}
// Jefe Capitas's pipos: plain ones (nothing on them yet, so he never piles up), in the lines closest to full, and what
// goes on each: a layer while he is calm, tape when angry, either when mad (a layer's color: one of the other four).
const guardable = c => plain(c) && !c.asleep && !c.black && !c.painter && !c.marked;
function aimGuard(state, n, rng) {
  const g = state.grid, m = mood(state), list = [];
  g.forEach((row, y) => row.forEach((c, x) => { if (guardable(c)) list.push({ x, y, k: Math.max(fill(row), fill(g.map(r => r[x]))) + rng() * 0.05 }); }));
  list.sort((a, b) => b.k - a.k);
  return list.slice(0, n).map(({ x, y }) => {
    const kind = m === 0 ? 'layer' : m === 1 ? 'old' : rng() < 0.5 ? 'layer' : 'old', others = PAL.filter(c => c !== g[y][x].c);
    return [x, y, kind, others[Math.floor(rng() * others.length)]];
  });
}
// What the wind moves: pipos of any kind, layers and creases too; not what is held down (tape, glue, crates, masking
// tape, blobs, the roll's tape pipos) nor the Pipo Cartero.
const windy = c => real(c) && !c.glass && !c.old && !c.glue && !c.crate && !c.strip && !c.blob && !c.tape && !c.mail;
// Ventilador's lines: `n` different ones with something the wind can move, rows only while he is calm.
function aimWind(state, n, rng) {
  const g = state.grid, kinds = mood(state) ? ['row', 'col'] : ['row'], list = [];
  for (const k of kinds) for (let i = 0; i < N; i++) if (lineCells(k, i, g).some(([x, y]) => windy(g[y][x]))) list.push({ k, i });
  const out = [];
  while (out.length < n && list.length) out.push({ ...list.splice(Math.floor(rng() * list.length), 1)[0], d: rng() < 0.5 ? 1 : -1 });
  return out;
}
// One gust down a line: from the end the wind blows towards, each pipo moves one square that way if it is empty (so a
// run of them all move), each at most once. A grandote moves only whole (its other row or column too) and a broche's
// pair only together. They keep everything they have, and get `blown`. Returns [[from x, from y, to x, to y]].
export function blow(g, { k, i, d }) {
  // a: along the line, b: across it.
  const xy = (a, b) => k === 'row' ? [a, b] : [b, a], cell = (a, b) => { const [x, y] = xy(a, b); return inside(x, y) ? g[y][x] : undefined; };
  const free = (a, b) => cell(a, b) === null, moved = new Set(), out = [];
  const shift = list => {
    for (const [a, b] of list) { const [x, y] = xy(a, b), [X, Y] = xy(a + d, b); g[Y][X] = g[y][x]; g[y][x] = null; g[Y][X].blown = true; moved.add(Y * N + X); out.push([x, y, X, Y]); }
  };
  for (let n = 0, a = d > 0 ? N - 1 : 0; n < N; n++, a -= d) {
    const c = cell(a, i), [x, y] = xy(a, i);
    if (!windy(c) || moved.has(y * N + x)) continue;
    if (c.big) {
      // Its two squares in this line and the two beside them, the leading ones first.
      const ax = x - c.big[0], ay = y - c.big[1], [pa, pb] = k === 'row' ? [ax, ay] : [ay, ax];
      const sq = [0, 1].flatMap(u => [0, 1].map(v => [pa + u, pb + v])).sort((p, q) => d * (q[0] - p[0]));
      const lead = sq.filter(([a2]) => a2 === (d > 0 ? pa + 1 : pa));
      if (lead.every(([a2, b2]) => free(a2 + d, b2))) shift(sq);
      continue;
    }
    if (c.acc || c.fold) {
      // A Pipo Acordeón moves only whole, and only if all of it fits one square on.
      const sq = accParts(g, x, y).map(([X, Y]) => k === 'row' ? [X, Y] : [Y, X]), own = new Set(sq.map(q => q.join()));
      if (sq.every(([a2, b2]) => own.has([a2 + d, b2].join()) || free(a2 + d, b2))) shift(sq.sort((p, q) => d * (q[0] - p[0])));
      continue;
    }
    if (c.clip) {
      const [px, py] = [x + c.clip[0], y + c.clip[1]], [pa, pb] = k === 'row' ? [px, py] : [py, px];
      if (pb !== i) { if (free(a + d, i) && windy(cell(pa, pb)) && free(pa + d, pb)) shift([[a, i], [pa, pb]]); continue; }
    }
    if (free(a + d, i)) shift([[a, i]]);
  }
  return out;
}
// Pegamento's squares: any with no glue that glue can take (free, or a pipo it sticks to).
function aimGlue(state, n, rng) {
  const free = [];
  state.grid.forEach((row, y) => row.forEach((c, x) => { if (c ? stickable(c) && !c.glue : !state.paper?.[y][x]?.glue) free.push([x, y]); }));
  const out = [];
  while (out.length < n && free.length) out.push(free.splice(Math.floor(rng() * free.length), 1)[0]);
  return out;
}
// A pipo the magpie may take: a plain one with a color (nothing special, nothing that belongs to another).
const plain = c => c && c.c && !c.lamp && !c.glass && !c.sponge && !c.director && !c.hole && !c.acc && !c.fold && c.magnet == null && !c.baby && c.mom == null && !c.big && !c.tape && !c.old && !c.crate && !c.strip && !c.blob && !c.star && !c.gift && !c.layers && !c.arrow && !c.gum && c.rush == null && !c.holo && !c.clip && !c.snip && !c.die && !c.glue && !c.crease && !c.blot;
function steal(state, n, rng) {
  const g = state.grid, out = [];
  for (let k = 0; k < n; k++) {
    const rows = g.map((row, y) => ({ y, full: row.filter(c => c && !c.hole).length, room: row.filter(c => !c?.hole).length, plain: row.map((c, x) => plain(c) ? x : -1).filter(x => x >= 0) }))
      .filter(r => r.full < r.room && r.plain.length);
    if (!rows.length) break;
    const top = Math.max(...rows.map(r => r.full)), pick = rows.filter(r => r.full === top), r = pick[Math.floor(rng() * pick.length)];
    const x = r.plain[Math.floor(rng() * r.plain.length)];
    out.push([x, r.y, g[r.y][x]]); g[r.y][x] = null;
  }
  return out;
}
function push(state, rng) {
  const g = state.grid, bottom = [], to = new Map(); // to: old square → new square (a column's squares, holes skipped)
  const before = g.map(row => row.slice());
  for (let x = 0; x < N; x++) {
    const ys = [...Array(N).keys()].filter(y => !g[y][x]?.hole);
    if (!ys.length) continue;
    for (let k = 1; k < ys.length; k++) { g[ys[k - 1]][x] = before[ys[k]][x]; to.set(ys[k] * N + x, [x, ys[k - 1]]); }
    g[ys[ys.length - 1]][x] = null;
    bottom.push([x, ys[ys.length - 1]]);
  }
  // What belongs together follows: a baby its mom (her new square; pushed off, it is a plain pipo), a grandote stays
  // one only if its four squares are still four together, and a strip of tape keeps its ends.
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const c = g[y][x];
    if (c?.baby) { const m = to.get(c.baby[1] * N + c.baby[0]); if (m && g[m[1]][m[0]]?.mom != null) c.baby = m; else delete c.baby; }
  }
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const c = g[y][x];
    if (!c?.big) continue;
    const ax = x - c.big[0], ay = y - c.big[1];
    const whole = [[0, 0], [1, 0], [0, 1], [1, 1]].every(([a, b]) => g[ay + b]?.[ax + a]?.big?.[0] === a && g[ay + b][ax + a].big[1] === b && g[ay + b][ax + a].c === c.c);
    if (!whole) delete c.big;
  }
  // A broche whose partner did not come along (pushed off the top, or parted by a hole) lets go.
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const c = g[y][x], p = c?.clip && g[y + c.clip[1]]?.[x + c.clip[0]];
    if (c?.clip && !(p?.clip && p.clip[0] === -c.clip[0] && p.clip[1] === -c.clip[1])) { delete c.clip; delete c.staple; }
  }
  accMend(g);
  const gap = Math.floor(rng() * bottom.length), tape = bottom.filter((_, k) => k !== gap);
  for (const [x, y] of tape) g[y][x] = { strip: 'h' };
  const across = (x, y) => g[y]?.[x]?.strip === 'h';
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const c = g[y][x];
    if (c?.strip !== 'h') continue;
    delete c.a; delete c.b;
    if (!across(x - 1, y)) c.a = true;
    if (!across(x + 1, y)) c.b = true;
  }
  return tape;
}
// Stars from the pieces left over.
export const starsFor = (state, def) => state.movesLeft >= def.moves * P.medals.gold ? 3 : state.movesLeft >= def.moves * P.medals.silver ? 2 : 1;
// How many more pieces until the medal drops to the next one down (it drops on that piece); none for bronze.
export const medalLeft = (state, def) => { const s = starsFor(state, def); return s === 1 ? 0 : state.movesLeft - Math.ceil(def.moves * (s === 3 ? P.medals.gold : P.medals.silver)) + 1; };

// ---------- New pieces ----------
// rng: function returning [0,1). The three pieces can always all be placed, in some order.
export function randShape(rng) { let r = rng() * WSUM; for (const [s, w] of SHAPES) { if ((r -= w) < 0) return s; } return SHAPES[0][0]; }

function clone(grid) { return grid.map(r => r.slice()); }
// Can every piece be placed in some order? (pruned search; the board is small) Each try plays the piece with the real
// rules (play()), so tape, layers, crates, grandotes and babies stay where they would.
export function allPlaceable(grid, shapes, budget = { n: 4000 }) {
  if (!shapes.length) return true;
  for (let i = 0; i < shapes.length; i++) {
    const rest = shapes.filter((_, k) => k !== i);
    for (const [x, y] of spots(grid, shapes[i])) {
      if (--budget.n < 0) return false;
      const s = { grid: grid.map(r => r.map(c => c && { ...c })), combo: 0, sinceClear: 0, score: 0 };
      play(s, { shape: shapes[i], c: 'x' }, x, y);
      if (allPlaceable(s.grid, rest, budget)) return true;
    }
  }
  return false;
}
// Lines made by the best move of this shape (to help a little when the board is crowded).
export function bestLines(grid, shape) {
  let best = 0;
  for (const [x, y] of spots(grid, shape)) {
    const g = clone(grid);
    for (const [a, b] of shape) g[y + b][x + a] = { c: 'x' };
    const { rows, cols } = fullLines(g);
    best = Math.max(best, rows.length + cols.length);
  }
  return best;
}
// rng picks the shapes; colorRng their colors and stickers (its own stream, so the shapes do not move when the stickers
// change).
const BIG_SHAPE = [[0, 0], [1, 0], [0, 1], [1, 1]];
export function newTray(grid, rng = Math.random, opts = {}, colorRng = rng) {
  const filled = filledCount(grid), room = grid.flat().filter(c => !isHole(c)).length;
  let fallback = null;
  for (let t = 0; t < 60; t++) {
    // opts.bigOwed: a grandote left the board while the level still wants more, so the first piece is a 2×2 grandote.
    const set = [0, 1, 2].map(k => ({ shape: k === 0 && opts.bigOwed ? BIG_SHAPE : randShape(rng), c: opts.favor && colorRng() < P.color.favor ? opts.favor : PAL[Math.floor(colorRng() * PAL.length)] }));
    if (!set.every(p => fitsAnywhere(grid, p.shape))) continue;
    fallback ||= set;
    if (!allPlaceable(grid, set.map(p => p.shape))) continue;
    // On a crowded board, at least one piece should be able to clear a line (fair, not free).
    if (filled > room * 0.53 && t < 40 && !set.some(p => bestLines(grid, p.shape) > 0)) continue;
    return set.map((p, k) => k === 0 && opts.bigOwed ? { ...p, cells: p.shape.map(([x, y]) => ({ c: p.c, big: [x, y] })) } : dressPiece(p, colorRng, opts));
  }
  return (fallback || [0, 1, 2].map(() => ({ shape: [[0, 0]], c: PAL[Math.floor(colorRng() * PAL.length)] }))).map(p => dressPiece(p, colorRng, opts));
}
export const isOver = (grid, tray, seams = grid.seams) => !tray.some(p => p && fitsAnywhere(grid, p.shape, seams));

// ---------- A whole game: seeds, moves, replay ----------
// Two seeds: seed.level makes the board (the same every time for the same level design) and seed.attempt everything
// random after that (new for every attempt; the daily challenge takes it from the date). state.rng: the streams of
// rng.js; state.moves: every move made, in order; state.log: the event log.
export const HELP_KINDS = ['undo', 'rainbow', 'more', 'rotate', 'scissors', 'eraser', 'peeler', 'repaper', 'brush'];
// The helps a gift can bring in a level: each from the level its catalog entry says (from), the rest from the start.
export const helpsAt = n => HELP_KINDS.filter(k => (C[k].from || 0) <= n);
// Girar: the piece a quarter turn clockwise, k times. Its pipos go along, and an arrow turns with it (it sweeps the other line).
export function turnPiece(p, k = 1) {
  let { shape, cells } = p;
  for (let t = 0; t < ((k % 4) + 4) % 4; t++) {
    const [, h] = dims(shape);
    shape = shape.map(([x, y]) => [h - 1 - y, x]);
    cells = cells?.map(c => c.arrow ? { ...c, arrow: c.arrow === 'h' ? 'v' : 'h' } : c);
  }
  return { ...p, shape, cells };
}
// A piece that looks the same turned (one pipo, a square, a grandote) does not turn.
const shapeKey = shape => shape.map(c => c.join()).sort().join(' ');
export const turns = p => shapeKey(turnPiece(p).shape) !== shapeKey(p.shape);
const fitsTurned = (grid, p) => [1, 2, 3].some(k => fitsAnywhere(grid, turnPiece(p, k).shape));
// Tijeras: the straight cuts of a piece (between two columns or two rows) that leave both halves in one piece, the most
// even first. part: the indices of one half's cells (the other half is the rest); axis: 0 cut between columns, 1 rows.
// A single pipo and a grandote are not cut.
export function cuts(p) {
  if (p.shape.length < 2 || p.cells?.some(c => c.big)) return [];
  const n = p.shape.length, out = [], all = p.shape.map((_, k) => k);
  const joined = ks => { const seen = new Set([ks[0]]), todo = [ks[0]];
    while (todo.length) { const [x, y] = p.shape[todo.pop()]; for (const k of ks) if (!seen.has(k) && Math.abs(p.shape[k][0] - x) + Math.abs(p.shape[k][1] - y) === 1) { seen.add(k); todo.push(k); } }
    return seen.size === ks.length; };
  dims(p.shape).forEach((size, axis) => { for (let v = 1; v < size; v++) {
    const part = all.filter(k => p.shape[k][axis] < v), rest = all.filter(k => p.shape[k][axis] >= v);
    if (part.length && rest.length && joined(part) && joined(rest)) out.push({ part, axis });
  } });
  return out.sort((a, b) => Math.abs(2 * a.part.length - n) - Math.abs(2 * b.part.length - n));
}
// One half of a piece: the cells at those indices, moved to the corner.
export function pieceOf(p, idx) {
  const sh = idx.map(k => p.shape[k]), mx = Math.min(...sh.map(c => c[0])), my = Math.min(...sh.map(c => c[1]));
  return { ...p, shape: sh.map(([x, y]) => [x - mx, y - my]), cells: p.cells && idx.map(k => p.cells[k]) };
}
const others = (p, idx) => p.shape.map((_, k) => k).filter(k => !idx.includes(k));
const fitsCut = (grid, p) => cuts(p).some(c => fitsAnywhere(grid, pieceOf(p, c.part).shape) || fitsAnywhere(grid, pieceOf(p, others(p, c.part)).shape));
// Borrador: a plain pipo (or a baby; its mom may put another one later) comes off the board and its square is left
// empty. Anything special or protected stays (that is Despegador's job). It does nothing else: no line, no points, no
// goal, no piece and no turn of the board.
// On a stuck pipo it takes only the glue, on an inked one the ink, and on a Pipo Arrugado one crease (the pipo stays):
// returns 'unglue', 'wipe' or 'iron'.
export const erasable = c => !!c?.c && (!!c.glass || !!c.glue || !!c.blot || !!c.crease || Object.keys(c).every(k => ['c', 'face', 'baby', 'acc', 'accLeft', 'fold', 'len'].includes(k)));
export function erase(state, x, y) {
  const c = state.grid[y]?.[x];
  if (!erasable(c)) return false;
  state.moves?.push({ help: 'eraser', x, y });
  const what = c.glass ? 'solid' : c.glue ? 'unglue' : c.blot ? 'wipe' : c.crease ? 'iron' : true;
  if (c.glass) { delete c.glass; if (c.glassBoss) { delete c.glassBoss; hurts(state, 'cristal'); } }
  else if (c.glue) { delete c.glue; hurts(state, 'glue'); } else if (c.blot) { delete c.blot; hurts(state, 'blot'); } else if (c.crease) { iron(c); if (c.rumple && !c.crease) { delete c.rumple; hurts(state, 'rumple'); } }
  // (A Pipo Acordeón goes whole.)
  else for (const [X, Y] of c.acc || c.fold ? accParts(state.grid, x, y) : [[x, y]]) { state.grid[Y][X] = null; showPlate(state, X, Y); }
  emit(state, 'help', { kind: 'eraser', x, y, what });
  return what;
}
// Glue a help took off hurts Pegamento too, and ink, Tinta.
function hurts(state, by) {
  const goal = state.goals?.find(g => g.kind === 'boss' && (g.by === by || (g.by === 'maestro' && MAESTRO[state.boss?.act || 0].by === by)));
  if (goal) { goal.have = Math.min(goal.need, goal.have + 1); emit(state, 'goal', { kind: 'boss', have: goal.have, need: goal.need }); }
}
// Borrador takes a pipo off for good: its square of the picture is shown (Mau).
function showPlate(state, x, y) {
  const p = state.paper?.[y][x];
  if (!p?.plate || p.shown) return;
  state.paper[y][x] = { ...p, shown: true };
  emit(state, 'reveal', { cells: [[x, y]] });
  const goal = state.goals?.find(g => g.kind === 'plate');
  if (goal) { goal.have = Math.min(goal.need, goal.have + 1); emit(state, 'goal', { kind: 'plate', have: goal.have, need: goal.need }); }
}
const fitsErased = (grid, p) => grid.some((row, y) => row.some((c, x) => {
  if (!erasable(c) || c.glass || c.glue || c.blot || c.crease) return false;
  const g = grid.map(r => r.slice()); g[y][x] = null;
  return fitsAnywhere(g, p.shape);
}));
// Despegador: one protection less, as if a line had touched it, but what is left free stays on its square. Tape: one
// strip less (with the last one it is a plain pipo of its color); a layer: the top one peels; a crate: it opens and
// leaves what it held; masking tape (a strip or Cucú's row): that square goes; a roll's tape pipo goes; a broche comes
// off (both pipos stay, free). Not blobs.
// No points, goals or line, no piece and no turn of the board. Returns { kind, cell: as it was, now }.
// Glue and ink come off first (the pipo stays), and a Pipo Arrugado loses all its creases: a plain pipo, on its square.
export const peelable = c => !!c && !c.blob && !!(c.glass || c.glue || c.blot || c.crease || c.old || c.layers?.length || c.crate || c.strip || c.tape || c.clip);
export function peelOne(state, x, y) {
  const cell = state.grid[y]?.[x];
  if (!peelable(cell)) return null;
  state.moves?.push({ help: 'peeler', x, y });
  let kind, now;
  if (cell.glass) { kind = 'solid'; now = { ...cell }; delete now.glass; if (now.glassBoss) { delete now.glassBoss; hurts(state, 'cristal'); } }
  else if (cell.glue) { kind = 'unglue'; now = { ...cell }; delete now.glue; hurts(state, 'glue'); }
  else if (cell.blot) { kind = 'wipe'; now = { ...cell }; delete now.blot; hurts(state, 'blot'); }
  else if (cell.crease) { kind = 'iron'; now = { ...cell }; delete now.crease; if (now.rumple) { delete now.rumple; hurts(state, 'rumple'); } }
  else if (cell.old) {
    kind = cell.old > 1 ? 'tear' : 'unstick';
    now = cell.old > 1 ? { ...cell, old: cell.old - 1 } : { c: cell.shade, ...(cell.face ? { face: cell.face } : {}) };
  } else if (cell.layers?.length) { const [c, ...rest] = cell.layers; kind = 'layer'; now = rest.length ? { c, layers: rest } : { c }; }
  else if (cell.crate) { kind = 'crate'; now = cell.inside ? structuredClone(cell.inside) : null; }
  // A broche comes off both pipos: they stay, free.
  else if (cell.clip) {
    kind = 'unclip'; now = { ...cell }; delete now.clip; delete now.staple;
    const q = state.grid[y + cell.clip[1]][x + cell.clip[0]]; delete q.clip; delete q.staple;
    if (cell.staple) hurts(state, 'staple');
  }
  else { kind = 'gone'; now = null; if (cell.tid != null) hurts(state, 'rollo'); }
  state.grid[y][x] = now;
  emit(state, 'help', { kind: 'peeler', x, y, what: kind });
  return { kind, cell, now };
}
const fitsPeeled = (grid, p) => grid.some((row, y) => row.some((c, x) => {
  if (!peelable(c) || !(c.strip || c.tape || (c.crate && !c.inside))) return false;
  const g = grid.map(r => r.slice()); g[y][x] = null;
  return fitsAnywhere(g, p.shape);
}));
// Repapel: the pieces left in the tray (1, 2 or 3; a half Tijeras left counts) change for new ones, made as always.
// No piece and no turn of the board.
export function repaper(state) {
  const keep = state.tray.map(Boolean);
  if (!keep.some(Boolean)) return false;
  state.moves?.push({ help: 'repaper' });
  emit(state, 'help', { kind: 'repaper' });
  refill(state, keep);
  return true;
}
// Pincel: a pipo of the board takes another color and keeps whatever it is (star, rush, arrow, layers underneath...).
// A grandote is painted whole, a mom with her babies; a baby on its own, taped pipos, masking tape, crates, blobs, the
// roll's tape pipos and the rainbow are not. Painting does nothing by itself (no line, no painter's paint). An inked
// pipo has its ink wiped and takes the color (any, its own too), and that hurts Tinta.
// Returns the cells painted: [[x, y, cell]] (wiped: it had ink).
export const paintable = c => !!c?.c && !c.glass && !c.mirror && !c.baby && !c.old && !c.strip && !c.crate && !c.blob && !c.tape && !c.rainbow;
export function brush(state, x, y, c) {
  const g = state.grid, cell = g[y]?.[x];
  if (!paintable(cell) || !PAL.includes(c) || (cell.c === c && !cell.blot)) return null;
  state.moves?.push({ help: 'brush', x, y, c });
  let at = [[x, y]];
  if (cell.big) { const [ox, oy] = [x - cell.big[0], y - cell.big[1]]; at = [[ox, oy], [ox + 1, oy], [ox, oy + 1], [ox + 1, oy + 1]]; }
  if (cell.mom != null) at.push(...babiesOf(g, x, y));
  if (cell.acc || cell.fold) at = accParts(g, x, y);
  const wiped = !!cell.blot;
  if (wiped) { delete cell.blot; hurts(state, 'blot'); }
  const cells = at.map(([X, Y]) => { g[Y][X].c = c; return [X, Y, structuredClone(g[Y][X])]; });
  emit(state, 'help', { kind: 'brush', x, y, c });
  return Object.assign(cells, { wiped });
}
// Arcoíris: put down on an empty square, it fills a line and the line makes room (only where it fills one).
const fitsRainbow = (grid, p) => grid.some((row, y) => row.some((c, x) => {
  if (c) return false;
  const g = structuredClone(grid); g[y][x] = { rainbow: true };
  const { rows, cols } = fullLines(g);
  if (!rows.length && !cols.length) return false;
  g[y][x] = null;
  play({ grid: g, combo: 0, sinceClear: 0, score: 0 }, RAINBOW, x, y);
  return fitsAnywhere(g, p.shape);
}));
// Of the helps held, the ones that would make one of the tray's pieces fit.
const RESCUE = { rotate: fitsTurned, scissors: fitsCut, eraser: fitsErased, peeler: fitsPeeled, rainbow: fitsRainbow, repaper: grid => grid.some(r => r.some(c => !c)) };
export const rescues = (grid, tray, kinds) => kinds.filter(k => RESCUE[k] && tray.some(t => t && RESCUE[k](grid, t)));
// Endless: a strip of masking tape every 15 to 20 pieces (what the pieces bring: endlessStickers).
export const ENDLESS_STRIPS = P.strip.endless;
const RAINBOW = { shape: [[0, 0]], cells: [{ rainbow: true }] };

// opts.gifts: chance of a gift in a piece, until one comes (one at most per level); opts.won: a level already won, its
// gift pipos come plain; opts.helps: the helps its gifts can bring (helpsAt the level's number; without it, those from the start).
export function levelGame(def, seed, { gifts = 0, won = false, helps = helpsAt(0) } = {}) {
  // giftHelp: the level that brings a help in (8 Deshacer, 10 Arcoíris, 16 Multipipo, 31 Girar, 38 Tijeras): its gifts bring that one.
  const s = { ...levelState(def, seeded(seed.level)), mode: 'level', seed: { ...seed }, engine: ENGINE_VERSION, rng: streams(seed.attempt), moves: [], log: [], stickers: { ...def.stickers }, gifts, helps: def.giftHelp ? [def.giftHelp] : helps };
  if (won) s.grid.flat().forEach(c => { if (c) delete c.gift; });
  rollNext(s, rngOf(s, 'mechanics'));
  refill(s);
  return s;
}
// open: the mechanics the player has unlocked in the notebooks (their level won); Infinito brings them in by stages.
export function endlessGame(attempt, { open = [] } = {}) {
  const s = { mode: 'endless', grid: emptyGrid(), tray: [], score: 0, combo: 0, sinceClear: 0, seed: { attempt }, engine: ENGINE_VERSION, rng: streams(attempt), moves: [], log: [], open: [...open], stage: 0 };
  s.strips = stripClock(ENDLESS_STRIPS, rngOf(s, 'mechanics'));
  s.stickers = endlessStickers(s);
  refill(s);
  return s;
}
// ---------- Infinito by stages (catalog: stages) ----------
const ST = P.stages;
export const stageAt = score => ST.at.findLastIndex(a => score >= a);
// The stage a mechanic comes in at, and whether it is on now (holo and arrows need no notebook).
const stageOf = k => ST.adds.findIndex(list => list.includes(k));
const isOn = (s, k) => (k === 'holo' || k === 'arrow' || s.open?.includes(k)) && stageOf(k) >= 0 && stageOf(k) <= (s.stage || 0);
const GOOD = ['gum', 'painter', 'black', 'snip', 'rushPrize', 'big', 'holo', 'arrow'];
// What the pieces bring at this stage: each one on with its chance (fewer good ones in Dominio).
function endlessStickers(s) {
  const k = s.stage >= ST.at.length - 1 ? ST.good : 1;
  const out = { holo: isOn(s, 'holo') ? P.holo.chance * k : 0 };
  for (const m of ['arrow', 'gum', 'layers', 'painter', 'black', 'snip', 'big', 'rushPrize']) if (isOn(s, m)) out[m] = P[m].endless * (GOOD.includes(m) ? k : 1);
  return out;
}
// The points reached a new stage: its mechanics come in (the next tray on), the tide starts growing, the board starts
// its pests. Returns the stage, or null when it stays.
function stageUp(s) {
  const now = stageAt(s.score);
  if (now <= (s.stage || 0)) return null;
  s.stage = now;
  s.stickers = endlessStickers(s);
  if (isOn(s, 'tide') && !s.tide) { s.strips.grow = P.tide.endless; s.tide = { every: P.tide.every, left: P.tide.every }; }
  const range = ST.pest[now], kinds = ['old', 'rush'].filter(k => isOn(s, k));
  if (range && kinds.length) {
    const gap = rng => range[0] + Math.floor(rng() * (range[1] - range[0] + 1));
    s.pest = { ...(s.pest || {}), left: s.pest?.at ? s.pest.left : Math.min(s.pest?.left ?? Infinity, gap(rngOf(s, 'mechanics'))) };
  }
  emit(s, 'stage', { stage: now });
  return now;
}
// The board's tough ones (Infinito, from Complicaciones): every few pieces it marks a plain pipo (state.pest.at, shown
// the piece before) and then tapes it (2 strips) or turns it into a Prisa. A marked pipo peeled in time is spared; never
// right after an empty board (cleared: this move emptied it). Returns [[x, y, kind]] of what it did.
function pestTurn(s, rng, cleared) {
  const p = s.pest; if (!p) return [];
  const range = ST.pest[s.stage], kinds = ['old', 'rush'].filter(k => isOn(s, k));
  if (!range || !kinds.length) return [];
  const gap = () => range[0] + Math.floor(rng() * (range[1] - range[0] + 1));
  if (cleared) { p.at = null; p.left = Math.max(p.left, 3); return []; }
  const g = s.grid, out = [];
  if (p.at) {
    const [x, y] = p.at, c = g[y][x];
    if (plain(c) && !c.black && !c.painter) {
      if (p.kind === 'old') g[y][x] = { old: P.old.strips, shade: c.c, ...(c.face ? { face: c.face } : {}) };
      else c.rush = P.rush.from + Math.floor(rng() * (P.rush.to - P.rush.from + 1));
      out.push([x, y, p.kind]);
      emit(s, 'pest', { kind: p.kind, cells: [[x, y]] });
    }
    p.at = null; p.left = gap();
    return out;
  }
  if (--p.left > 1) return [];
  // The piece before: one plain pipo, in the fullest line (where it gets in the way most).
  const list = [];
  g.forEach((row, y) => row.forEach((c, x) => { if (plain(c) && !c.black && !c.painter) list.push([x, y]); }));
  if (!list.length) { p.left = 2; return []; }
  const fill = ([x, y]) => Math.max(g[y].filter(real).length, g.filter(r => real(r[x])).length) + rng() * 0.5;
  p.at = list.reduce((a, b) => fill(b) > fill(a) ? b : a);
  p.kind = kinds[Math.floor(rng() * kinds.length)];
  return [];
}
// The pipo the board will tape or rush with the next piece: [[x, y, kind]] (none when nothing is marked).
// (Jefe Capitas's next layers and tape show the same way.)
export const pestAim = s => [...(s.pest?.at ? [[...s.pest.at, s.pest.kind]] : []), ...(['capitas', 'brochazo', 'remache', 'arrugon', 'rollo', 'contrarreloj', 'pliegue', 'cristal', 'compas'].includes(bossAct(s)) && s.boss.aim || [])];
// Three new pieces. A level leans a little to the color its goals still want; a gift comes in one piece at most.
// keep: only those places of the tray get a piece (Repapel changes only the pieces that were left).
export function refill(state, keep) {
  // The pieces lean to the color still wanted.
  const favor = state.goals?.find(g => g.c && g.have < g.need)?.c;
  const opts = { ...state.stickers, favor, bigOwed: state.bigOwed };
  delete state.bigOwed;
  if (state.gifts && opts.gift == null && !state.gave) opts.gift = state.gifts;
  // Calcar: its own pieces, in order (a color each, nothing else on them).
  if (state.queue?.length) {
    const colors = rngOf(state, 'colors');
    state.tray = [0, 1, 2].map(i => !keep || keep[i] ? state.queue.shift() : null).map(shape => shape && { shape, c: PAL[Math.floor(colors() * PAL.length)] });
    emit(state, 'tray', { pieces: state.tray.map(p => p && { shape: p.shape, c: p.c }) });
    return;
  }
  state.tray = newTray(state.grid, rngOf(state, 'shapes'), opts, rngOf(state, 'colors'));
  if (keep) state.tray = state.tray.map((p, i) => keep[i] ? p : null);
  for (const c of state.tray.flatMap(p => p?.cells || [])) if (c.gift) { if (state.gave) delete c.gift; state.gave = true; }
  // Remache's level: every few trays one piece brings a Pipo Cangrejo, so the player can count on them (not only luck).
  const b = state.boss;
  if (b?.snipLeft != null && --b.snipLeft <= 0) {
    b.snipLeft = P.remache.snip;
    const colors = rngOf(state, 'colors'), free = state.tray.filter(p => p?.cells && !p.cells.some(c => c.big || c.snip));
    if (free.length && !state.tray.some(p => p?.cells?.some(c => c.snip))) { const p = free[Math.floor(colors() * free.length)], c = p.cells[Math.floor(colors() * p.cells.length)]; for (const k of Object.keys(c)) if (k !== 'c') delete c[k]; c.snip = true; }
  }
  // Don Cristal's level: every few trays one piece brings a Pipo Limpiador.
  if (b?.spongeLeft != null && --b.spongeLeft <= 0) {
    b.spongeLeft = P.cristal.sponge;
    const colors = rngOf(state, 'colors'), free = state.tray.filter(p => p?.cells && !p.cells.some(c => c.big || c.sponge));
    if (free.length && !state.tray.some(p => p?.cells?.some(c => c.sponge))) { const p = free[Math.floor(colors() * free.length)], c = p.cells[Math.floor(colors() * p.cells.length)]; for (const k of Object.keys(c)) if (k !== 'c') delete c[k]; c.sponge = true; }
  }
  emit(state, 'tray', { pieces: state.tray.map(p => p && { shape: p.shape, c: p.c }) });
}

// One move, rules only, step by step: the screen animates each step before asking for the next one (so the board is
// never ahead of what is on screen), and a replay just runs through them.
// a: { i, x, y } the tray's piece i at (x, y), with turn: the quarter turns Girar gave it, or cut: the cells of the half
// Tijeras cut off (the other half stays in the tray; the two count as one piece, so the first costs none and the board
// waits for the second), and hold: the helps the player still holds after it (a piece that only fits turned, cut, with
// a pipo erased or peeled, with new pieces or after a rainbow fills a line keeps the game going) · { help: 'rainbow', x, y } (costs no piece; the board takes no turn).
// Steps: play { res } (res.helps: the help each gift brings) · mirror { cells } · win · boss { cells } · roll { cell } · rush { ticked, taped }
// · mom { kids } · strip { cells } · tide { cells } · magnet { moves } · grow { cells } · tray · lose { why: 'moves' | 'room' }.
export function* move(state, a) {
  const help = a.help === 'rainbow', level = state.mode === 'level';
  if (state.seams) state.grid.seams = state.seams;
  state.moves?.push(a);
  const whole = help ? null : state.tray[a.i];
  const p = help ? RAINBOW : a.cut ? pieceOf(whole, a.cut) : a.turn ? turnPiece(whole, a.turn) : whole;
  if (!help) state.tray[a.i] = a.cut ? pieceOf(whole, others(whole, a.cut)) : null;
  if (help || a.turn || a.cut) emit(state, 'help', { kind: help ? 'rainbow' : a.cut ? 'scissors' : 'rotate' });
  const res = play(state, p, a.x, a.y);
  // What the board's turn needs of this piece: its shape and place (Jefe Sombra) and its colors (Prisa de color).
  if (!help) state.played = { shape: p.shape, x: a.x, y: a.y, colors: [...new Set((p.cells || [p]).map(c => c.c).filter(Boolean))] };
  if (level) {
    if (!help && !a.cut) state.movesLeft--; scoreGoals(state, res);
    // Prisa con premio peeled in time: +2 pieces.
    if (res.prizes.length) state.movesLeft += res.prizes.length * P.rush.prize;
    // A grandote gone while the level wants more: the next tray brings one (Mau: waiting for a 2×2 piece lost levels).
    if (res.bigs && state.goals.some(g => g.kind === 'big' && g.have < g.need)) state.bigOwed = true;
  }
  const rewards = rngOf(state, 'rewards');
  const kinds = state.helps || helpsAt(0);
  res.helps = res.gifts.map(() => kinds[Math.floor(rewards() * kinds.length)]);
  for (const kind of res.helps) emit(state, 'gift', { kind });
  yield { step: 'play', res };
  if (state.mode === 'tutorial') return;
  // A mirror may find something to copy once the lines are gone (a crate opened beside it, the cartero walked).
  const late = reflect(state);
  if (late.length) yield { step: 'mirror', cells: late };
  if (level) {
    if (goalsDone(state)) { emit(state, 'win'); yield { step: 'win' }; return; }
    // PipoLab can freeze the board's own turn (state.lab.freeze).
    if (!help && !a.cut && !state.lab?.freeze) {
      const mech = rngOf(state, 'mechanics');
      const bossCells = bossTurn(state, rngOf(state, 'boss'));
      yield { step: 'boss', act: bossAct(state), cells: bossCells };
      yield { step: 'roll', cell: rollDrop(state, mech) };
      yield { step: 'rush', ...rushTurn(state, new Set(state.played?.colors)) };
      yield { step: 'mom', kids: momTurn(state, mech) };
      yield { step: 'strip', cells: stripTurn(state, mech) };
      yield { step: 'tide', cells: tideTurn(state) };
      const pulled = magnetTurn(state);
      yield { step: 'magnet', moves: [...pulled, ...padTurn(state, pulled)] };
      yield { step: 'grow', cells: accTurn(state) };
      // What the board moved may bring a mirror something to copy (the wind, Cucú's push).
      const moved = reflect(state);
      if (moved.length) { yield { step: 'mirror', cells: moved }; if (goalsDone(state)) { emit(state, 'win'); yield { step: 'win' }; return; } }
    }
    // Limpieza profunda: looked at once the whole move is done, the board's turn too (anything taking a square counts:
    // pipos, crates, tape, blobs; marks on the paper and holes do not). Reached once, it stays done.
    const tidy = state.goals.find(g => g.kind === 'tidy' && g.have < g.need);
    if (tidy) {
      tidy.over = filledCount(state.grid) - tidy.max;
      if (tidy.over <= 0) {
        tidy.have = 1;
        emit(state, 'goal', { kind: 'tidy', have: 1, need: 1 });
        yield { step: 'tidy' };
        if (goalsDone(state)) { emit(state, 'win'); yield { step: 'win' }; return; }
      } else yield { step: 'tidy', over: tidy.over };
    }
  } else {
    const stage = stageUp(state);
    if (stage != null) yield { step: 'stage', stage };
    const mech = rngOf(state, 'mechanics');
    yield { step: 'rush', ...rushTurn(state) };
    yield { step: 'strip', cells: stripTurn(state, mech) };
    yield { step: 'tide', cells: tideTurn(state) };
    yield { step: 'pest', cells: pestTurn(state, mech, res.boardClear) };
  }
  if (state.tray.every(t => !t)) { refill(state); yield { step: 'tray' }; }
  const turnable = a.hold && rescues(state.grid, state.tray, a.hold).length;
  const why = level && state.movesLeft <= 0 ? 'moves' : isOver(state.grid, state.tray, state.seams) && !turnable ? 'room' : null;
  if (why && !state.lab?.invulnerable) { emit(state, 'lose', { why }); yield { step: 'lose', why }; }
}
// Multipipo: two more pieces.
export function addMore(state) {
  state.moves?.push({ help: 'more' });
  state.movesLeft += P.more.pieces;
  emit(state, 'help', { kind: 'more' });
}
// What Deshacer brings back: the game as it was, generators included (the log and the moves list only grow).
export const snapshot = s => structuredClone({ seams: s.seams, grid: s.grid, paper: s.paper, tray: s.tray, movesLeft: s.movesLeft, goals: s.goals, combo: s.combo, sinceClear: s.sinceClear, score: s.score, boss: s.boss, roll: s.roll, strips: s.strips, tide: s.tide, queue: s.queue, rng: s.rng, gave: s.gave, bigOwed: s.bigOwed, played: s.played, folds: s.folds, perf: s.perf, cloud: s.cloud, lab: s.lab, stage: s.stage, pest: s.pest, stickers: s.stickers });
export function undo(state, snap) {
  state.moves?.push({ undo: true });
  Object.assign(state, structuredClone(snap));
  if (state.seams) state.grid.seams = state.seams;
  emit(state, 'undo');
}
// PipoLab changed the game by hand (a goal, a pipo, an attack, a flag): the moves list keeps the whole state as it was
// left, so a replay goes through the same change.
export function labMark(state, what) {
  state.moves?.push({ set: snapshot(state), what });
  emit(state, 'lab', { what });
}
// Plays a game again from how it started (levelGame or endlessGame with the same seeds and engine version) and its
// moves. Returns the game as it ended up (with otherVersion: the version it was played on, when that is not this one).
export function replay(start, moves) {
  const s = structuredClone(start);
  s.moves = [];
  // Another engine version may play the same moves out differently: say so instead of failing quietly.
  if (s.engine !== ENGINE_VERSION) s.otherVersion = s.engine ?? 0;
  // Undo takes back the last move (PipoLab's undo goes back as far as it likes: one at a time, each its own undo).
  const back = [];
  for (const a of moves) {
    if (a.undo) { const snap = back.pop(); if (snap) undo(s, snap); continue; }
    if (a.set) { s.moves.push(a); Object.assign(s, structuredClone(a.set)); emit(s, 'lab', { what: a.what }); continue; }
    back.push(snapshot(s));
    if (a.help === 'more') addMore(s);
    else if (a.help === 'eraser') erase(s, a.x, a.y);
    else if (a.help === 'peeler') peelOne(s, a.x, a.y);
    else if (a.help === 'repaper') repaper(s);
    else if (a.help === 'brush') brush(s, a.x, a.y, a.c);
    else for (const step of move(s, a)) if (step.step === 'win' || step.step === 'lose') return s;
  }
  return s;
}
