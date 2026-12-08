// Game rules. No DOM: used by the game and by the tests (node tests/engine.mjs).
// 9×9 board. Cell: null | object (see Special pipos) | HOLE. Colors: 'r','o','y','g','b'.
// Shaped boards (heart, star, Mochi...) mark the cells outside the shape as holes: nothing goes there,
// and a row or column is full when all its real cells are full.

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
//  holo: the only one that shines; worth +50 when cleared.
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
const HOLO_CHANCE = 0.05;
const NEIGH = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const AROUND = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]];
const MOM_EVERY = 2;
const babiesOf = (g, mx, my) => g.flatMap((row, y) => row.flatMap((c, x) => c?.baby && c.baby[0] === mx && c.baby[1] === my ? [[x, y]] : []));
const inside = (x, y) => x >= 0 && y >= 0 && x < N && y < N;

export function isPure(grid, cells) {
  const c = grid[cells[0][1]][cells[0][0]]?.c;
  return !!c && cells.every(([x, y]) => grid[y][x].c === c);
}

// Places the piece and clears full lines. Returns everything the screen needs to animate.
// state: { grid, combo, sinceClear, score }
export function play(state, piece, gx, gy) {
  const g = state.grid;
  piece.shape.forEach(([x, y], k) => { g[gy + y][gx + x] = structuredClone(piece.cells?.[k] || { c: piece.c }); });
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
  const removed = [], peeled = [], torn = [], unstuck = [], freed = [], gifts = [], gumExtra = [], arrowExtra = [], arrowLines = [], held = [], colors = {}, rowCount = {}, colCount = {};
  if (lines.length) {
    state.combo++; state.sinceClear = 0;
    for (const [k, i] of lines) if (isPure(g, lineCells(k, i, g))) pure++;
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
    points += Math.round(base * (1 + (state.combo - 1) * 0.5)) + pure * base + holo * 50;
    if (isEmptyBoard(g)) { boardClear = true; points += 300; }
  } else if (state.combo) {
    state.sinceClear++;
    if (state.sinceClear >= 3) { state.combo = 0; state.sinceClear = 0; }
  }
  state.score += points;
  const cleared = removed.length + peeled.length + torn.length + unstuck.length + freed.length;
  return { points, lines: lines.length, rows, cols, pure, removed, peeled, torn, unstuck, freed, gumExtra, arrowExtra, arrowLines, colors, rowCount, colCount, cleared, holo, stars, tapes, bigs, moms, gifts, held, painted, tapedLines, boardClear, combo: state.combo };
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
    cell().layers = Array.from({ length: rng() < 0.3 ? 2 : 1 }, () => others[Math.floor(rng() * others.length)]);
  } else if (rng() < (opts.gum || 0)) cell().gum = true;
  else if (rng() < (opts.star || 0)) cell().star = true;
  else if (rng() < (opts.arrow || 0)) cell().arrow = rng() < 0.5 ? 'h' : 'v';
  else if (rng() < HOLO_CHANCE) cell().holo = true;
  return p;
}

// ---------- Levels ----------
// Goal kinds: color {c}, old (taped pipos freed), rescue (crates opened), tab {row or col, side, c}, star, tape (dropped by
// the roll), big (grandotes), mom (moms peeled), boss, lines.
// All have { need, have }. A tab is a sticky arrow flag at the end of a row (side 'L' / 'R') or a column ('T' / 'B'); it
// fills with the pipos of its color peeled in that line.
export function scoreGoals(state, res) {
  for (const goal of state.goals) {
    if (goal.kind === 'color') goal.have += res.colors[goal.c] || 0;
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
    if (t === 'O') return { old: 2, shade: PAL[Math.floor(rng() * 5)] };
    if (t === 'X') { const k = contents.length ? contents.shift() : PAL[Math.floor(rng() * 5)]; return { crate: 1, inside: token(k) }; }
    if (t === 'S') return { c: PAL[Math.floor(rng() * 5)], star: true };
    if (t === 'H' || t === 'V') return { c: PAL[Math.floor(rng() * 5)], arrow: t === 'H' ? 'h' : 'v' };
    if (t === 'P') return { c: PAL[Math.floor(rng() * 5)], rush: 3 + Math.floor(rng() * 7) };
    if (t === 'M') return { c: PAL[Math.floor(rng() * 5)], mom: MOM_EVERY };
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
    boss: def.boss ? { every: def.boss.every, left: def.boss.every, spit: def.boss.spit } : null,
    roll: def.roll ? { left: def.roll } : null,
    strips: def.strips ? stripClock(def.strips, rng) : null,
  };
}
// Puts up to n cells made by make() on random empty cells that do not complete a line. Returns where.
function dropOn(state, n, make, rng) {
  const out = [];
  for (let t = 0; t < 80 && out.length < n; t++) {
    const x = Math.floor(rng() * N), y = Math.floor(rng() * N);
    if (state.grid[y][x]) continue;
    state.grid[y][x] = make();
    const { rows, cols } = fullLines(state.grid);
    if (rows.length || cols.length) { state.grid[y][x] = null; continue; }
    out.push([x, y]);
  }
  return out;
}
// Tape roll: after every piece one tape pipo drops from the roll. Returns the cell or null.
export function rollDrop(state, rng = Math.random) {
  const r = state.roll;
  if (!r || r.left <= 0) return null;
  const [at] = dropOn(state, 1, () => ({ c: PAL[Math.floor(rng() * 5)], tape: true }), rng);
  if (at) r.left--;
  return at || null;
}
// Rush: every count drops with each piece; at 0 the pipo gets taped down (2 strips). Returns { ticked, taped }.
export function rushTurn(state) {
  const ticked = [], taped = [];
  state.grid.forEach((row, y) => row.forEach((c, x) => {
    if (!c?.rush) return;
    if (--c.rush > 0) { ticked.push([x, y]); return; }
    row[x] = { old: 2, shade: c.c, ...(c.face ? { face: c.face } : {}) };
    taped.push([x, y]);
  }));
  return { ticked, taped };
}
// Moms: every MOM_EVERY pieces each one puts a baby of her color on an empty square around her (diagonals too) that
// does not complete a line. Returns [[x, y, momX, momY]].
export function momTurn(state, rng = Math.random) {
  const out = [], g = state.grid;
  g.forEach((row, y) => row.forEach((c, x) => {
    if (c?.mom == null || --c.mom > 0) return;
    c.mom = MOM_EVERY;
    const free = AROUND.map(([dx, dy]) => [x + dx, y + dy]).filter(([X, Y]) => inside(X, Y) && !g[Y][X]);
    while (free.length) {
      const [X, Y] = free.splice(Math.floor(rng() * free.length), 1)[0];
      g[Y][X] = { c: c.c, baby: [x, y] };
      const { rows, cols } = fullLines(g);
      if (!rows.length && !cols.length) { out.push([X, Y, x, y]); break; }
      g[Y][X] = null;
    }
  }));
  return out;
}
// The masking tape's clock: every: pieces between strips, a number or [min, max].
export const stripClock = (every, rng = Math.random) => ({ every, left: stripGap(every, rng) });
const stripGap = (every, rng) => Array.isArray(every) ? every[0] + Math.floor(rng() * (every[1] - every[0] + 1)) : every;
// Masking tape: every few pieces a strip of 1 to 4 squares, across or down, sticks itself on empty squares without
// completing a line. Returns its squares in order, or [].
export function stripTurn(state, rng = Math.random) {
  const s = state.strips, g = state.grid;
  if (!s || --s.left > 0) return [];
  s.left = stripGap(s.every, rng);
  for (let t = 0; t < 120; t++) {
    const len = [1, 2, 2, 3, 3, 4][Math.floor(rng() * 6)], dir = rng() < 0.5 ? 'h' : 'v';
    const x = Math.floor(rng() * N), y = Math.floor(rng() * N);
    const cells = Array.from({ length: len }, (_, k) => dir === 'h' ? [x + k, y] : [x, y + k]);
    if (!cells.every(([X, Y]) => inside(X, Y) && !g[Y][X])) continue;
    cells.forEach(([X, Y], k) => { g[Y][X] = { strip: dir, ...(k === 0 ? { a: true } : {}), ...(k === len - 1 ? { b: true } : {}) }; });
    const { rows, cols } = fullLines(g);
    if (!rows.length && !cols.length) return cells;
    for (const [X, Y] of cells) g[Y][X] = null;
  }
  return [];
}
// Boss turn: counts down; at 0 spits blobs on empty cells that do not complete a line. Returns the new cells.
export function bossTurn(state, rng = Math.random) {
  const b = state.boss;
  if (!b || --b.left > 0) return [];
  b.left = b.every;
  return dropOn(state, b.spit, () => ({ blob: true }), rng);
}
// Stars from the pieces left over.
export const starsFor = (state, def) => state.movesLeft >= def.moves * 0.3 ? 3 : state.movesLeft >= def.moves * 0.12 ? 2 : 1;
// How many more pieces until the medal drops to the next one down (it drops on that piece); none for bronze.
export const medalLeft = (state, def) => { const s = starsFor(state, def); return s === 1 ? 0 : state.movesLeft - Math.ceil(def.moves * (s === 3 ? 0.3 : 0.12)) + 1; };

// ---------- New pieces ----------
// rng: function returning [0,1). The three pieces can always all be placed, in some order.
export function randShape(rng) { let r = rng() * WSUM; for (const [s, w] of SHAPES) { if ((r -= w) < 0) return s; } return SHAPES[0][0]; }

function clone(grid) { return grid.map(r => r.slice()); }
function clearLinesInPlace(g) {
  const { rows, cols } = fullLines(g);
  for (const r of rows) for (let x = 0; x < N; x++) if (!isHole(g[r][x])) g[r][x] = null;
  for (const c of cols) for (let y = 0; y < N; y++) if (!isHole(g[y][c])) g[y][c] = null;
  return rows.length + cols.length;
}
// Can every piece be placed in some order? (pruned search; the board is small)
export function allPlaceable(grid, shapes, budget = { n: 4000 }) {
  if (!shapes.length) return true;
  for (let i = 0; i < shapes.length; i++) {
    const rest = shapes.filter((_, k) => k !== i);
    for (const [x, y] of spots(grid, shapes[i])) {
      if (--budget.n < 0) return false;
      const g = clone(grid);
      for (const [a, b] of shapes[i]) g[y + b][x + a] = { c: 'x' };
      clearLinesInPlace(g);
      if (allPlaceable(g, rest, budget)) return true;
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
export function newTray(grid, rng = Math.random, opts = {}) {
  const filled = filledCount(grid), room = grid.flat().filter(c => !isHole(c)).length;
  let fallback = null;
  for (let t = 0; t < 60; t++) {
    const set = [0, 1, 2].map(() => ({ shape: randShape(rng), c: opts.favor && rng() < 0.3 ? opts.favor : PAL[Math.floor(rng() * PAL.length)] }));
    if (!set.every(p => fitsAnywhere(grid, p.shape))) continue;
    fallback ||= set;
    if (!allPlaceable(grid, set.map(p => p.shape))) continue;
    // On a crowded board, at least one piece should be able to clear a line (fair, not free).
    if (filled > room * 0.53 && t < 40 && !set.some(p => bestLines(grid, p.shape) > 0)) continue;
    return set.map(p => dressPiece(p, rng, opts));
  }
  return (fallback || [0, 1, 2].map(() => ({ shape: [[0, 0]], c: PAL[Math.floor(rng() * PAL.length)] }))).map(p => dressPiece(p, rng, opts));
}
export const isOver = (grid, tray) => !tray.some(p => p && fitsAnywhere(grid, p.shape));
