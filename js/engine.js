// Game rules. No DOM: used by the game and by the tests (node tests/engine.mjs).
// 9×9 board. Cell: null | object (see Special pipos) | HOLE. Colors: 'r','o','y','g','b'.
// Shaped boards (heart, star, Mochi...) mark the cells outside the shape as holes: nothing goes there,
// and a row or column is full when all its real cells are full.

export const N = 9;
export const isHole = c => !!c?.hole;
const real = c => c && !c.hole;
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
    if (row.every(Boolean) && row.some(real)) rows.push(i);
    if (col.every(Boolean) && col.some(real)) cols.push(i);
  }
  return { rows, cols };
}
export const lineCells = (kind, i, grid) => [...Array(N)].map((_, k) => kind === 'row' ? [k, i] : [i, k]).filter(([x, y]) => !grid || !isHole(grid[y][x]));
// ---------- Special pipos ----------
// Cell: { c, holo?, layers?, gum?, star?, arrow?, old?, crate?, blob? }
//  holo: the only one that shines; worth +50 when cleared.
//  layers: colors of the stickers underneath, top first. A clear peels only the top one.
//  gum: when it peels it takes its same-color neighbors along (and keeps going through other gum).
//  star: goal sticker (gold star badge); levels count how many you peel.
//  arrow: 'h' or 'v'. When it peels it takes its whole row ('h') or column ('v') along.
//  old: a pipo held down by N strips of tape, in a faded color of its own (shade); each clear tears one strip and with
//    the last one it is free: it stays on the board as a plain pipo of its color.
//  crate: a closed box held by one strip; a clear opens it and leaves what was inside in its place (inside: a cell, or
//    null for an empty box). Its color, or whether it holds anything, is a surprise until then.
//  blob: junk the boss spits; no color, one clear removes it.
const HOLO_CHANCE = 0.05;
const NEIGH = [[1, 0], [-1, 0], [0, 1], [0, -1]];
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
  const { rows, cols } = fullLines(g);
  const lines = [...rows.map(i => ['row', i]), ...cols.map(i => ['col', i])];
  let points = piece.shape.length, pure = 0, holo = 0, boardClear = false;
  let stars = 0;
  const removed = [], peeled = [], torn = [], unstuck = [], freed = [], gumExtra = [], arrowExtra = [], arrowLines = [], colors = {}, rowCount = {}, colCount = {};
  if (lines.length) {
    state.combo++; state.sinceClear = 0;
    for (const [k, i] of lines) if (isPure(g, lineCells(k, i, g))) pure++;
    // What each full line holds, by color (tabs count it), before anything moves. (Taped pipos and crates have no color yet.)
    const tally = cells => cells.reduce((t, cell) => (cell.c ? { ...t, [cell.c]: (t[cell.c] || 0) + 1 } : t), {});
    for (const r of rows) rowCount[r] = tally(g[r]);
    for (const c of cols) colCount[c] = tally(g.map(row => row[c]));
    const set = new Map();
    for (const [k, i] of lines) for (const [x, y] of lineCells(k, i, g)) set.set(y * N + x, [x, y]);
    // Gum and arrows take more cells along, and those can set off more gum and arrows.
    const queue = [...set.values()];
    const take = (X, Y, list) => {
      if (!inside(X, Y) || !real(g[Y][X]) || set.has(Y * N + X)) return;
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
    for (const [x, y] of set.values()) {
      const cell = g[y][x];
      if (cell.holo) holo++;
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
      if (cell.layers?.length) {
        const [c, ...rest] = cell.layers;
        g[y][x] = rest.length ? { c, layers: rest } : { c };
        peeled.push([x, y, cell]);
      } else { removed.push([x, y, cell]); g[y][x] = null; }
    }
    const base = 10 * set.size * lines.length;
    points += Math.round(base * (1 + (state.combo - 1) * 0.5)) + pure * base + holo * 50;
    if (isEmptyBoard(g)) { boardClear = true; points += 300; }
  } else if (state.combo) {
    state.sinceClear++;
    if (state.sinceClear >= 3) { state.combo = 0; state.sinceClear = 0; }
  }
  state.score += points;
  const cleared = removed.length + peeled.length + torn.length + unstuck.length + freed.length;
  return { points, lines: lines.length, rows, cols, pure, removed, peeled, torn, unstuck, freed, gumExtra, arrowExtra, arrowLines, colors, rowCount, colCount, cleared, holo, stars, boardClear, combo: state.combo };
}

// Gives a piece its cells: the piece color and, sometimes, one special sticker.
// opts: { layers, gum, star, arrow } chances per piece, favor: a color that shows up more (levels only).
export function dressPiece(p, rng = Math.random, opts = {}) {
  p.cells = p.shape.map(() => ({ c: p.c }));
  const cell = () => p.cells[Math.floor(rng() * p.cells.length)];
  if (rng() < (opts.layers || 0)) {
    const others = PAL.filter(c => c !== p.c);
    cell().layers = Array.from({ length: rng() < 0.3 ? 2 : 1 }, () => others[Math.floor(rng() * others.length)]);
  } else if (rng() < (opts.gum || 0)) cell().gum = true;
  else if (rng() < (opts.star || 0)) cell().star = true;
  else if (rng() < (opts.arrow || 0)) cell().arrow = rng() < 0.5 ? 'h' : 'v';
  else if (rng() < HOLO_CHANCE) cell().holo = true;
  return p;
}

// ---------- Levels ----------
// Goal kinds: color {c}, old (taped pipos freed), rescue (crates opened), tab {row or col, side, c}, star, boss, lines.
// All have { need, have }. A tab is a sticky arrow flag at the end of a row (side 'L' / 'R') or a column ('T' / 'B'); it
// fills with the pipos of its color peeled in that line.
export function scoreGoals(state, res) {
  for (const goal of state.goals) {
    if (goal.kind === 'color') goal.have += res.colors[goal.c] || 0;
    if (goal.kind === 'old') goal.have += res.unstuck.length;
    if (goal.kind === 'rescue') goal.have += res.freed.length;
    if (goal.kind === 'star') goal.have += res.stars;
    if (goal.kind === 'tab') goal.have += (goal.col != null ? res.colCount[goal.col] : res.rowCount[goal.row])?.[goal.c] || 0;
    if (goal.kind === 'boss') goal.have += res.cleared;
    if (goal.kind === 'lines') goal.have += res.lines;
    goal.have = Math.min(goal.have, goal.need);
  }
}
export const goalsDone = state => state.goals.every(g => g.have >= g.need);

// Board tokens: '.' empty · '_' hole (outside the shape) · r o y g b color · 'O' taped pipo (2 strips) · 'X' crate (1 strip)
// · 'D' layered sticker · 'S' star (goal sticker) · 'H' / 'V' arrow that takes its row / column.
// Missing rows and columns (boards smaller than 9×9) are holes.
// def.roll: stickers on the roll; one drops on the board after every piece.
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
    if (t === 'D') { const [c, u] = [PAL[Math.floor(rng() * 5)], PAL[Math.floor(rng() * 5)]]; return { c, layers: [u === c ? PAL[(PAL.indexOf(c) + 1) % 5] : u] }; }
    return { c: t };
  };
  const grid = Array.from({ length: N }, (_, y) => Array.from({ length: N }, (_, x) => token(def.board[y]?.[x] ?? '_')));
  return {
    grid, tray: [], score: 0, combo: 0, sinceClear: 0, movesLeft: def.moves,
    goals: def.goals.map(g => ({ ...g, have: 0 })),
    boss: def.boss ? { every: def.boss.every, left: def.boss.every, spit: def.boss.spit } : null,
    roll: def.roll ? { left: def.roll } : null,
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
// Sticker roll: after every piece one star sticker drops from the roll. Returns the cell or null.
export function rollDrop(state, rng = Math.random) {
  const r = state.roll;
  if (!r || r.left <= 0) return null;
  const [at] = dropOn(state, 1, () => ({ c: PAL[Math.floor(rng() * 5)], star: true }), rng);
  if (at) r.left--;
  return at || null;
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
