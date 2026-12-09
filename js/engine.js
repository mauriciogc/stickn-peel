// Game rules. No DOM: used by the game and by the tests (node tests/engine.mjs).
// 9×9 board. Cell: null | object (see Special pipos) | HOLE. Colors: 'r','o','y','g','b'.
// Shaped boards (heart, star, Mochi...) mark the cells outside the shape as holes: nothing goes there,
// and a row or column is full when all its real cells are full.
import { rngOf, seeded, streams } from './rng.js';
import { P, CATALOG as C } from './catalog.js';

// Goes up when a rule changes how a game plays out: a replay only matches on the version it was played on.
export const ENGINE_VERSION = 4;

export const N = 9;
export const isHole = c => !!c?.hole;
const real = c => c && !c.hole;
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

export function fits(grid, shape, gx, gy) {
  return shape.every(([x, y]) => { const X = gx + x, Y = gy + y; return X >= 0 && Y >= 0 && X < N && Y < N && !grid[Y][X]; });
}
export function spots(grid, shape) {
  const out = [];
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (fits(grid, shape, x, y)) out.push([x, y]);
  return out;
}
export const fitsAnywhere = (grid, shape) => spots(grid, shape).length > 0;

// A line counts only if it has real cells and all of them are filled.
export function fullLines(grid) {
  const rows = [], cols = [];
  for (let i = 0; i < N; i++) {
    const row = grid[i], col = grid.map(r => r[i]);
    // (A line of babies only never counts: they stay, so it would clear again with every piece.)
    if (row.every(Boolean) && row.some(loose)) rows.push(i);
    if (col.every(Boolean) && col.some(loose)) cols.push(i);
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
//    the board.
//  strip: 'h' or 'v', a square of masking tape, part of a strip of 1 to 4 that sticks itself on the board every few
//    pieces; a: its first square, b: its last. No color; a line takes it, but that line does not count for a lines goal
//    and gives no points (the tape filled it, not you).
//  mom: turns until her next baby (every 2 pieces she puts one on an empty square around her, diagonals too).
//  baby: [mx, my], where its mom is. Lines never take a baby; it goes, with all its brothers, when its mom goes.
//  gift: a pipo wrapped as a present; when a line takes it, the player gets a help (main.js picks which).
//  rainbow: the rainbow help, a pipo of every color: in a full line it takes the color that line has most of.
const NEIGH = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const AROUND = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]];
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

export function isPure(grid, cells) {
  const c = grid[cells[0][1]][cells[0][0]]?.c;
  return !!c && cells.every(([x, y]) => grid[y][x].c === c);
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
  piece.shape.forEach(([x, y], k) => { g[gy + y][gx + x] = structuredClone(piece.cells?.[k] || { c: piece.c }); });
  emit(state, 'place', { cells: piece.shape.map(([x, y]) => [gx + x, gy + y]) });
  // A painter paints its eight neighbors (the whole grandote, a mom and her babies), before any line is looked at.
  // painted: [{ x, y, c, cells: [[x, y, the cell as painted]] }] (a line may take them right after); one per painter, even
  // with nothing to paint (its beret falls all the same).
  const painted = [];
  for (const [x, y] of piece.shape.map(([x, y]) => [gx + x, gy + y])) {
    const p = g[y][x];
    if (!p.painter) continue;
    const cells = [];
    const paint = (X, Y) => { const t = g[Y][X]; if (t.c !== p.c) { t.c = p.c; cells.push([X, Y, structuredClone(t)]); } };
    for (const [dx, dy] of AROUND) {
      const X = x + dx, Y = y + dy, t = inside(X, Y) && g[Y][X];
      if (!real(t) || !t.c || t.baby || t.strip || t.c === p.c) continue;
      if (t.big) { const ax = X - t.big[0], ay = Y - t.big[1]; for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) paint(ax + a, ay + b); }
      else paint(X, Y);
      if (t.mom) for (const [bx, by] of babiesOf(g, X, Y)) paint(bx, by);
    }
    delete p.painter;
    painted.push({ x, y, c: p.c, cells });
    emit(state, 'paint', { x, y, c: p.c, cells: at(cells) });
  }
  const { rows, cols } = fullLines(g);
  const lines = [...rows.map(i => ['row', i]), ...cols.map(i => ['col', i])];
  const tapedLines = lines.filter(([k, i]) => lineCells(k, i, g).some(([x, y]) => g[y][x].strip)).length;
  // A rainbow in a full line takes the color that line has most of (so the line can still be pure).
  for (const [k, i] of lines) {
    const cells = lineCells(k, i, g).map(([x, y]) => g[y][x]), count = {};
    for (const c of cells) if (c.c && !c.rainbow) count[c.c] = (count[c.c] || 0) + 1;
    const top = Object.keys(count).sort((a, b) => count[b] - count[a])[0] || PAL[0];
    for (const c of cells) if (c.rainbow && !c.c) c.c = top;
  }
  let points = piece.shape.length, pure = 0, holo = 0, boardClear = false;
  let stars = 0, tapes = 0, bigs = 0, moms = 0;
  const pureLines = [], holos = [];
  const removed = [], peeled = [], torn = [], unstuck = [], freed = [], gifts = [], gumExtra = [], arrowExtra = [], arrowLines = [], held = [], colors = {}, rowCount = {}, colCount = {};
  if (lines.length) {
    state.combo++; state.sinceClear = 0;
    for (const [k, i] of lines) if (isPure(g, lineCells(k, i, g))) { pure++; pureLines.push([k, i]); }
    // What each full line holds, by color (tabs count it), before anything moves. (Taped pipos and crates have no color yet.)
    const tally = cells => cells.reduce((t, cell) => (cell.c && !cell.baby ? { ...t, [cell.c]: (t[cell.c] || 0) + 1 } : t), {});
    for (const r of rows) rowCount[r] = tally(g[r]);
    for (const c of cols) colCount[c] = tally(g.map(row => row[c]));
    const set = new Map();
    for (const [k, i] of lines) for (const [x, y] of lineCells(k, i, g)) if (!g[y][x].baby) set.set(y * N + x, [x, y]);
    // Gum and arrows take more cells along, and those can set off more gum and arrows.
    const queue = [...set.values()];
    const take = (X, Y, list) => {
      if (!inside(X, Y) || !real(g[Y][X]) || g[Y][X].baby || set.has(Y * N + X)) return;
      set.set(Y * N + X, [X, Y]); list.push([X, Y]); queue.push([X, Y]);
    };
    while (queue.length) {
      const [x, y] = queue.shift(), cell = g[y][x];
      if (cell.gum) for (const [dx, dy] of NEIGH) if (g[y + dy]?.[x + dx]?.c === cell.c) take(x + dx, y + dy, gumExtra);
      if (cell.arrow) {
        arrowLines.push(cell.arrow === 'h' ? ['row', y] : ['col', x]);
        for (let k = 0; k < N; k++) cell.arrow === 'h' ? take(k, y, arrowExtra) : take(x, k, arrowExtra);
      }
    }
    // A grandote goes only whole: if the move does not take its four squares, it keeps all four.
    for (const [k, [x, y]] of [...set]) {
      const b = g[y][x].big;
      if (!b) continue;
      const ax = x - b[0], ay = y - b[1], all = [[0, 0], [1, 0], [0, 1], [1, 1]].every(([a, c]) => set.has((ay + c) * N + ax + a));
      if (!all) { set.delete(k); if (!held.some(([X, Y]) => X === ax && Y === ay)) held.push([ax, ay]); }
    }
    // A mom that goes takes all her babies with her.
    for (const [x, y] of [...set.values()]) if (g[y][x].mom != null) for (const [bx, by] of babiesOf(g, x, y)) set.set(by * N + bx, [bx, by]);
    // A holo in a level: +2 to each color goal whose color is in its line (the lines and arrow lines that took it, read
    // before anything moves; one that only gum took counts its own color). holos: [{ x, y, colors }].
    const across = [...lines, ...arrowLines];
    for (const [x, y] of set.values()) {
      if (!g[y][x].holo) continue;
      const mine = across.filter(([k, i]) => k === 'row' ? i === y : i === x);
      const colors = new Set(mine.length ? mine.flatMap(([k, i]) => lineCells(k, i, g).map(([X, Y]) => g[Y][X]?.c).filter(Boolean)) : [g[y][x].c]);
      holos.push({ x, y, colors: [...colors] });
    }
    // Points: masking tape is worth nothing, and a line it filled does not multiply.
    const tape = [...set.values()].filter(([x, y]) => g[y][x].strip).length;
    const base = 10 * (set.size - tape) * (lines.length - tapedLines);
    for (const [x, y] of set.values()) {
      const cell = g[y][x];
      if (cell.holo) holo++;
      if (cell.big && !cell.big[0] && !cell.big[1]) bigs++;
      if (cell.mom != null) moms++;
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
      if (cell.star) stars++;
      if (cell.tape) tapes++;
      if (cell.gift) gifts.push([x, y]);
      if (cell.layers?.length) {
        const [c, ...rest] = cell.layers;
        g[y][x] = rest.length ? { c, layers: rest } : { c };
        peeled.push([x, y, cell]);
      } else { removed.push([x, y, cell]); g[y][x] = null; }
    }
    points += Math.round(base * (1 + (state.combo - 1) * 0.5)) + pure * base + holo * P.holo.points;
    if (isEmptyBoard(g)) { boardClear = true; points += 300; }
    emit(state, 'lines', { rows, cols, pure, combo: state.combo, cells: set.size });
    if (gumExtra.length) emit(state, 'gum', { cells: at(gumExtra) });
    if (arrowLines.length) emit(state, 'arrow', { lines: arrowLines });
    if (torn.length) emit(state, 'tear', { cells: at(torn) });
    if (unstuck.length) emit(state, 'unstick', { cells: at(unstuck) });
    if (freed.length) emit(state, 'crate', { cells: at(freed) });
    if (peeled.length) emit(state, 'layer', { cells: at(peeled) });
    if (held.length) emit(state, 'held', { cells: held });
    if (moms) emit(state, 'mom', { n: moms });
    if (boardClear) emit(state, 'boardClear');
  } else if (state.combo) {
    state.sinceClear++;
    if (state.sinceClear >= 3) { state.combo = 0; state.sinceClear = 0; }
  }
  state.score += points;
  emit(state, 'points', { points, score: state.score });
  const cleared = removed.length + peeled.length + torn.length + unstuck.length + freed.length;
  return { points, lines: lines.length, rows, cols, pure, removed, peeled, torn, unstuck, freed, gumExtra, arrowExtra, arrowLines, colors, rowCount, colCount, cleared, holo, holos, pureLines, stars, tapes, bigs, moms, gifts, held, painted, tapedLines, boardClear, combo: state.combo };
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
  else if (rng() < P.holo.chance) cell().holo = true;
  return p;
}

// ---------- Levels ----------
// Goal kinds: color {c}, old (taped pipos freed), rescue (crates opened), tab {row or col, side, c}, star, tape (dropped by
// the roll), big (grandotes), mom (moms peeled), boss, lines, pure (lines of one color), combo (reach combo ×need).
// All have { need, have }. A tab is a sticky arrow flag at the end of a row (side 'L' / 'R') or a column ('T' / 'B'); it
// fills with the pipos of its color peeled in that line.
export function scoreGoals(state, res) {
  for (const goal of state.goals) {
    const was = goal.have;
    if (goal.kind === 'color') goal.have += (res.colors[goal.c] || 0) + P.holo.goal * (res.holos || []).filter(h => h.colors.includes(goal.c)).length;
    if (goal.kind === 'pure') goal.have += res.pure;
    // Combo: the combo right now (it goes back down when it breaks); reached once, it stays done.
    if (goal.kind === 'combo' && goal.have < goal.need) goal.have = res.combo;
    if (goal.kind === 'old') goal.have += res.unstuck.length;
    if (goal.kind === 'rescue') goal.have += res.freed.length;
    if (goal.kind === 'star') goal.have += res.stars;
    if (goal.kind === 'tape') goal.have += res.tapes;
    if (goal.kind === 'big') goal.have += res.bigs;
    if (goal.kind === 'mom') goal.have += res.moms;
    if (goal.kind === 'tab') goal.have += (goal.col != null ? res.colCount[goal.col] : res.rowCount[goal.row])?.[goal.c] || 0;
    if (goal.kind === 'boss') goal.have += res.cleared;
    if (goal.kind === 'lines') goal.have += res.lines - res.tapedLines;
    goal.have = Math.min(goal.have, goal.need);
    if (goal.have !== was) emit(state, 'goal', { kind: goal.kind, c: goal.c, have: goal.have, need: goal.need });
  }
}
export const goalsDone = state => state.goals.every(g => g.have >= g.need);

// Board tokens: '.' empty · '_' hole (outside the shape) · r o y g b color · 'O' taped pipo (2 strips) · 'X' crate (1 strip)
// · 'D' layered sticker · 'S' star (goal sticker) · 'H' / 'V' arrow that takes its row / column · 'B' a grandote's square
// (four of them in a 2×2 block) · 'P' rush (a count from 3 to 9) · 'M' mom · 'W' gift (a wrapped pipo).
// Missing rows and columns (boards smaller than 9×9) are holes.
// def.roll: tape pipos on the roll; one drops on the board after every piece.
// def.strips: a strip of masking tape sticks itself on the board every that many pieces (or [min, max]: each time a
// count in between).
// def.crates: what each crate holds, in reading order, as board tokens ('.' nothing); without it, a pipo of any color.
export function levelState(def, rng = Math.random) {
  const contents = [...(def.crates || [])];
  const token = t => {
    if (t === '.') return null;
    if (t === '_') return { hole: true };
    if (t === 'O') return { old: P.old.strips, shade: PAL[Math.floor(rng() * 5)] };
    if (t === 'X') { const k = contents.length ? contents.shift() : PAL[Math.floor(rng() * 5)]; return { crate: 1, inside: token(k) }; }
    if (t === 'S') return { c: PAL[Math.floor(rng() * 5)], star: true };
    if (t === 'H' || t === 'V') return { c: PAL[Math.floor(rng() * 5)], arrow: t === 'H' ? 'h' : 'v' };
    if (t === 'P') return { c: PAL[Math.floor(rng() * 5)], rush: P.rush.from + Math.floor(rng() * (P.rush.to - P.rush.from + 1)) };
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
  return {
    grid, tray: [], score: 0, combo: 0, sinceClear: 0, movesLeft: def.moves,
    goals: def.goals.map(g => ({ ...g, have: 0 })),
    boss: def.boss ? { kind: def.boss.kind || 'grumo', every: def.boss.every, left: bossCount(def.boss.every, rng), spit: def.boss.spit, ...(def.boss.min ? { min: def.boss.min } : {}) } : null,
    roll: def.roll ? { left: def.roll, next: null } : null,
    momLimit: def.momBabies ?? P.mom.limit,
    strips: def.strips ? stripClock(def.strips, rng) : null,
  };
}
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
// Rush: every count drops with each piece; at 0 the pipo gets taped down (2 strips). Returns { ticked, taped }.
export function rushTurn(state) {
  const ticked = [], taped = [];
  state.grid.forEach((row, y) => row.forEach((c, x) => {
    if (!c?.rush) return;
    if (--c.rush > 0) { ticked.push([x, y]); return; }
    row[x] = { old: P.old.strips, shade: c.c, ...(c.face ? { face: c.face } : {}) };
    taped.push([x, y]);
  }));
  if (taped.length) emit(state, 'rush', { cells: taped });
  return { ticked, taped };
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
    emit(state, 'strip', { cells });
    return cells;
  }
  return [];
}
// Boss turn: counts down; at 0 the boss does its thing. Returns the cells it touched.
//  grumo: spits `spit` blobs on empty cells.
//  urraca: steals `spit` plain pipos from the fullest row that is not full (ties: one at random). [x, y, cell] each.
//  cucu: a row of masking tape comes in from below and pushes everything up one square (column by column, over the
//    holes of a shaped board); what was at the top of a column is pushed off. The tape leaves one gap, so the row can be
//    finished. Each time it comes sooner (every goes down by one, to min). Returns the tape's squares.
// A boss's count: a number, or [min, max] and each time a count in between (Urraca, from 3 to 5).
const bossCount = (every, rng) => Array.isArray(every) ? every[0] + Math.floor(rng() * (every[1] - every[0] + 1)) : every;
export function bossTurn(state, rng = Math.random) {
  const b = state.boss;
  if (!b || --b.left > 0) return [];
  if (b.kind === 'cucu') {
    const cells = push(state, rng);
    b.every = Math.max(b.min || 3, b.every - 1); b.left = b.every;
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
// A pipo the magpie may take: a plain one with a color (nothing special, nothing that belongs to another).
const plain = c => c && c.c && !c.hole && !c.baby && c.mom == null && !c.big && !c.tape && !c.old && !c.crate && !c.strip && !c.blob && !c.star && !c.gift && !c.layers && !c.arrow && !c.gum && c.rush == null && !c.holo;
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
export const isOver = (grid, tray) => !tray.some(p => p && fitsAnywhere(grid, p.shape));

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
export const erasable = c => !!c?.c && Object.keys(c).every(k => k === 'c' || k === 'face' || k === 'baby');
export function erase(state, x, y) {
  if (!erasable(state.grid[y]?.[x])) return false;
  state.moves?.push({ help: 'eraser', x, y });
  state.grid[y][x] = null;
  emit(state, 'help', { kind: 'eraser', x, y });
  return true;
}
const fitsErased = (grid, p) => grid.some((row, y) => row.some((c, x) => {
  if (!erasable(c)) return false;
  const g = grid.map(r => r.slice()); g[y][x] = null;
  return fitsAnywhere(g, p.shape);
}));
// Despegador: one protection less, as if a line had touched it, but what is left free stays on its square. Tape: one
// strip less (with the last one it is a plain pipo of its color); a layer: the top one peels; a crate: it opens and
// leaves what it held; masking tape (a strip or Cucú's row): that square goes; a roll's tape pipo goes. Not blobs.
// No points, goals or line, no piece and no turn of the board. Returns { kind, cell: as it was, now }.
export const peelable = c => !!c && !c.blob && !!(c.old || c.layers?.length || c.crate || c.strip || c.tape);
export function peelOne(state, x, y) {
  const cell = state.grid[y]?.[x];
  if (!peelable(cell)) return null;
  state.moves?.push({ help: 'peeler', x, y });
  let kind, now;
  if (cell.old) {
    kind = cell.old > 1 ? 'tear' : 'unstick';
    now = cell.old > 1 ? { ...cell, old: cell.old - 1 } : { c: cell.shade, ...(cell.face ? { face: cell.face } : {}) };
  } else if (cell.layers?.length) { const [c, ...rest] = cell.layers; kind = 'layer'; now = rest.length ? { c, layers: rest } : { c }; }
  else if (cell.crate) { kind = 'crate'; now = cell.inside ? structuredClone(cell.inside) : null; }
  else { kind = 'gone'; now = null; }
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
// roll's tape pipos and the rainbow are not. Painting does nothing by itself (no line, no painter's paint).
// Returns the cells painted: [[x, y, cell]].
export const paintable = c => !!c?.c && !c.baby && !c.old && !c.strip && !c.crate && !c.blob && !c.tape && !c.rainbow;
export function brush(state, x, y, c) {
  const g = state.grid, cell = g[y]?.[x];
  if (!paintable(cell) || !PAL.includes(c) || cell.c === c) return null;
  state.moves?.push({ help: 'brush', x, y, c });
  let at = [[x, y]];
  if (cell.big) { const [ox, oy] = [x - cell.big[0], y - cell.big[1]]; at = [[ox, oy], [ox + 1, oy], [ox, oy + 1], [ox + 1, oy + 1]]; }
  if (cell.mom != null) at.push(...babiesOf(g, x, y));
  const cells = at.map(([X, Y]) => { g[Y][X].c = c; return [X, Y, structuredClone(g[Y][X])]; });
  emit(state, 'help', { kind: 'brush', x, y, c });
  return cells;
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
// Endless: arrows now and then, and a strip of masking tape every 15 to 20 pieces.
export const ENDLESS_STICKERS = { arrow: P.arrow.endless };
export const ENDLESS_STRIPS = P.strip.endless;
const RAINBOW = { shape: [[0, 0]], cells: [{ rainbow: true }] };

// opts.gifts: chance of a gift in a piece, until one comes (one at most per level); opts.won: a level already won, its
// gift pipos come plain; opts.helps: the helps its gifts can bring (helpsAt the level's number; without it, those from the start).
export function levelGame(def, seed, { gifts = 0, won = false, helps = helpsAt(0) } = {}) {
  const s = { ...levelState(def, seeded(seed.level)), mode: 'level', seed: { ...seed }, engine: ENGINE_VERSION, rng: streams(seed.attempt), moves: [], log: [], stickers: { ...def.stickers }, gifts, helps };
  if (won) s.grid.flat().forEach(c => { if (c) delete c.gift; });
  rollNext(s, rngOf(s, 'mechanics'));
  refill(s);
  return s;
}
export function endlessGame(attempt) {
  const s = { mode: 'endless', grid: emptyGrid(), tray: [], score: 0, combo: 0, sinceClear: 0, seed: { attempt }, engine: ENGINE_VERSION, rng: streams(attempt), moves: [], log: [], stickers: ENDLESS_STICKERS };
  s.strips = stripClock(ENDLESS_STRIPS, rngOf(s, 'mechanics'));
  refill(s);
  return s;
}
// Three new pieces. A level leans a little to the color its goals still want; a gift comes in one piece at most.
// keep: only those places of the tray get a piece (Repapel changes only the pieces that were left).
export function refill(state, keep) {
  const favor = state.goals?.find(g => g.c && g.have < g.need)?.c;
  const opts = { ...state.stickers, favor, bigOwed: state.bigOwed };
  delete state.bigOwed;
  if (state.gifts && opts.gift == null && !state.gave) opts.gift = state.gifts;
  state.tray = newTray(state.grid, rngOf(state, 'shapes'), opts, rngOf(state, 'colors'));
  if (keep) state.tray = state.tray.map((p, i) => keep[i] ? p : null);
  for (const c of state.tray.flatMap(p => p?.cells || [])) if (c.gift) { if (state.gave) delete c.gift; state.gave = true; }
  emit(state, 'tray', { pieces: state.tray.map(p => p && { shape: p.shape, c: p.c }) });
}

// One move, rules only, step by step: the screen animates each step before asking for the next one (so the board is
// never ahead of what is on screen), and a replay just runs through them.
// a: { i, x, y } the tray's piece i at (x, y), with turn: the quarter turns Girar gave it, or cut: the cells of the half
// Tijeras cut off (the other half stays in the tray; the two count as one piece, so the first costs none and the board
// waits for the second), and hold: the helps the player still holds after it (a piece that only fits turned, cut, with
// a pipo erased or peeled, with new pieces or after a rainbow fills a line keeps the game going) · { help: 'rainbow', x, y } (costs no piece; the board takes no turn).
// Steps: play { res } (res.helps: the help each gift brings) · win · boss { cells } · roll { cell } · rush { ticked, taped }
// · mom { kids } · strip { cells } · tray · lose { why: 'moves' | 'room' }.
export function* move(state, a) {
  const help = a.help === 'rainbow', level = state.mode === 'level';
  state.moves?.push(a);
  const whole = help ? null : state.tray[a.i];
  const p = help ? RAINBOW : a.cut ? pieceOf(whole, a.cut) : a.turn ? turnPiece(whole, a.turn) : whole;
  if (!help) state.tray[a.i] = a.cut ? pieceOf(whole, others(whole, a.cut)) : null;
  if (help || a.turn || a.cut) emit(state, 'help', { kind: help ? 'rainbow' : a.cut ? 'scissors' : 'rotate' });
  const res = play(state, p, a.x, a.y);
  if (level) {
    if (!help && !a.cut) state.movesLeft--; scoreGoals(state, res);
    // A grandote gone while the level wants more: the next tray brings one (Mau: waiting for a 2×2 piece lost levels).
    if (res.bigs && state.goals.some(g => g.kind === 'big' && g.have < g.need)) state.bigOwed = true;
  }
  const rewards = rngOf(state, 'rewards');
  const kinds = state.helps || helpsAt(0);
  res.helps = res.gifts.map(() => kinds[Math.floor(rewards() * kinds.length)]);
  for (const kind of res.helps) emit(state, 'gift', { kind });
  yield { step: 'play', res };
  if (state.mode === 'tutorial') return;
  if (level) {
    if (goalsDone(state)) { emit(state, 'win'); yield { step: 'win' }; return; }
    // PipoLab can freeze the board's own turn (state.lab.freeze).
    if (!help && !a.cut && !state.lab?.freeze) {
      const mech = rngOf(state, 'mechanics');
      yield { step: 'boss', act: state.boss?.kind, cells: bossTurn(state, rngOf(state, 'boss')) };
      yield { step: 'roll', cell: rollDrop(state, mech) };
      yield { step: 'rush', ...rushTurn(state) };
      yield { step: 'mom', kids: momTurn(state, mech) };
      yield { step: 'strip', cells: stripTurn(state, mech) };
    }
  } else yield { step: 'strip', cells: stripTurn(state, rngOf(state, 'mechanics')) };
  if (state.tray.every(t => !t)) { refill(state); yield { step: 'tray' }; }
  const turnable = a.hold && rescues(state.grid, state.tray, a.hold).length;
  const why = level && state.movesLeft <= 0 ? 'moves' : isOver(state.grid, state.tray) && !turnable ? 'room' : null;
  if (why && !state.lab?.invulnerable) { emit(state, 'lose', { why }); yield { step: 'lose', why }; }
}
// Multipipo: two more pieces.
export function addMore(state) {
  state.moves?.push({ help: 'more' });
  state.movesLeft += P.more.pieces;
  emit(state, 'help', { kind: 'more' });
}
// What Deshacer brings back: the game as it was, generators included (the log and the moves list only grow).
export const snapshot = s => structuredClone({ grid: s.grid, tray: s.tray, movesLeft: s.movesLeft, goals: s.goals, combo: s.combo, sinceClear: s.sinceClear, score: s.score, boss: s.boss, roll: s.roll, strips: s.strips, rng: s.rng, gave: s.gave, bigOwed: s.bigOwed, lab: s.lab });
export function undo(state, snap) {
  state.moves?.push({ undo: true });
  Object.assign(state, structuredClone(snap));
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
