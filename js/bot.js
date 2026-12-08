// The test bot (test mode only): it plans the tray's pieces in every order, keeping the best few boards at each step,
// and plays the first move of the best plan. A board is worth what the level's goals got from it, then how open it is.
import { N, fits, play, scoreGoals } from './engine.js';

const WIDTH = 10; // boards kept at each step of the plan

// Returns { i, x, y } (tray index and where), or null if nothing fits.
export function botMove(state) {
  const pieces = state.tray.map((p, i) => p && { p, i }).filter(Boolean);
  let beam = [{ s: { grid: state.grid, goals: state.goals, combo: state.combo, sinceClear: state.sinceClear, score: 0 }, first: null, used: [], v: 0 }];
  for (let depth = 0; depth < pieces.length; depth++) {
    const next = [];
    for (const b of beam) for (const { p, i } of pieces) {
      if (b.used.includes(i)) continue;
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
        if (!fits(b.s.grid, p.shape, x, y)) continue;
        const s = { grid: structuredClone(b.s.grid), goals: b.s.goals.map(g => ({ ...g })), combo: b.s.combo, sinceClear: b.s.sinceClear, score: 0 };
        scoreGoals(s, play(s, p, x, y));
        next.push({ s, first: b.first || { i, x, y }, used: [...b.used, i], v: worth(s) });
      }
    }
    if (!next.length) break;
    next.sort((a, b) => b.v - a.v);
    beam = next.slice(0, WIDTH);
  }
  return beam[0].first;
}

// What a board is worth: the goals first (a finished level beats anything), then room to keep playing.
function worth(s) {
  const g = s.grid;
  let v = 0;
  if (s.goals.length && s.goals.every(goal => goal.have >= goal.need)) v += 1e6;
  for (const goal of s.goals) v += 3000 * Math.min(goal.have, goal.need) / goal.need;
  let empty = 0, holes = 0;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    if (g[y][x]) continue;
    empty++;
    // A square boxed in on all four sides only takes a single.
    if ([[1, 0], [-1, 0], [0, 1], [0, -1]].every(([dx, dy]) => g[y + dy]?.[x + dx] !== null)) holes++;
  }
  v += empty * 6 - holes * 25;
  // Room for the big pieces.
  const sq = [0, 1, 2].flatMap(a => [0, 1, 2].map(b => [a, b])), bar = [0, 1, 2, 3, 4];
  if (anywhere(g, sq)) v += 60;
  if (anywhere(g, bar.map(k => [k, 0]))) v += 25;
  if (anywhere(g, bar.map(k => [0, k]))) v += 25;
  // Lines close to full are lines about to clear, more so when they hold what the goals want.
  const open = s.goals.filter(goal => goal.have < goal.need);
  for (let i = 0; i < N; i++) for (const kind of ['row', 'col']) {
    const line = [...Array(N).keys()].map(k => kind === 'row' ? g[i][k] : g[k][i]), real = line.filter(c => !c?.hole);
    const full = real.filter(Boolean).length / (real.length || 1);
    let want = 0;
    for (const c of real) if (c) for (const goal of open) want += wanted(goal, c, kind, i);
    v += full * full * (20 + 90 * want);
  }
  return v + s.combo * 15;
}
// How much a goal wants this cell taken by a line (kind and i: the line).
function wanted(goal, c, kind, i) {
  // A line with masking tape does not count as a line.
  if (c.strip) return goal.kind === 'lines' ? -1.5 : 0;
  switch (goal.kind) {
    case 'color': return c.c === goal.c || (c.mom != null && c.c === goal.c) ? 1 : 0;
    case 'tab': return c.c === goal.c && (goal.col != null ? kind === 'col' && i === goal.col : kind === 'row' && i === goal.row) ? 3 : 0;
    case 'old': return c.old ? 4 : 0;
    case 'rescue': return c.crate ? 2 : 0;
    case 'star': return c.star ? 2 : 0;
    case 'tape': return c.tape ? 2 : 0;
    case 'big': return c.big ? 3 : 0;
    case 'mom': return c.mom != null ? 3 : 0;
    case 'boss': return 0.3;
    case 'lines': return 0.4;
    default: return 0;
  }
}
function anywhere(g, shape) {
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (fits(g, shape, x, y)) return true;
  return false;
}
