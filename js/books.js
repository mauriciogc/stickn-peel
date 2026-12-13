// The notebooks outside a level (Mau, 11 dic 2026, dev/cuadernos.html): the shelf of notebooks standing on their
// planks, each notebook's sheet with its pencil path of levels up to its boss, and the little notebook stuck on home.
// Only drawing here (page elements and SVG); main.js decides what they show and what a tap does.
import { bossSvg, medalSvg, crownSvg, tint } from './art.js';

// A notebook's state: won (its boss beaten), now (the one being played) or shut (its turn has not come).
// list: medals per level (0 not won), as pipo-progress keeps them.

// ---------- The sheet ----------
// The path's points in a box 300 wide: level 1 at the bottom, the boss apart at the top with room for his name, the
// levels in a serpentine so neighbors never sit on top of each other.
export const SHEET_W = 300;
const STEP = 66, TOP = 124, BOSS_GAP = 118, BOTTOM = 86;
export const sheetHeight = n => TOP + BOSS_GAP + (n - 2) * STEP + BOTTOM;
function points(n) {
  const h = sheetHeight(n), pts = [];
  for (let k = 0; k < n - 1; k++) pts.push([SHEET_W * [0.27, 0.5, 0.73, 0.5][(k + 1) % 4], h - BOTTOM - k * STEP]);
  pts.push([SHEET_W / 2, TOP]);
  return pts;
}
// A smooth line through the points (Catmull-Rom as cubic Béziers).
const smooth = p => p.reduce((d, [x, y], i) => {
  if (!i) return `M${x} ${y}`;
  const a = p[i - 2] || p[i - 1], b = p[i - 1], c = p[i + 1] || p[i];
  return d + ` C${b[0] + (x - a[0]) / 6} ${b[1] + (y - a[1]) / 6} ${x - (c[0] - b[0]) / 6} ${y - (c[1] - b[1]) / 6} ${x} ${y}`;
}, '');
const pct = ([x, y], h) => `left:${(x / SHEET_W) * 100}%;top:${(y / h) * 100}%`;

// A small padlock for the levels whose turn has not come.
const LOCK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7.5 11V8.5a4.5 4.5 0 0 1 9 0V11" fill="none" stroke="currentColor" stroke-width="3.2"/><rect x="4" y="10" width="16" height="12" rx="3.5" fill="currentColor"/><circle cx="12" cy="15.6" r="1.8" fill="#fff"/></svg>';

// The sheet of notebook bk: from, its first level's number; list, its medals;
// bossColor, the boss's screen. Each level is a square sticker with a white edge and a lifted corner: won green
// with its medal, the next one big in the notebook's color with a dashed ring, the rest grey with a padlock. The boss: his face on his color, a crown over it.
export function sheetHtml(bk, levels, { from, list, bossColor = '#9a8bb0' }) {
  const n = levels.length, h = sheetHeight(n), pts = points(n), won = k => (list[k] || 0) > 0;
  const next = levels.findIndex((_, k) => !won(k)), deep = tint(bk.color, -0.35), boss = levels[n - 1];
  const nodes = pts.map((p, k) => {
    const cls = won(k) ? 'won' : k === next ? 'next' : 'shut', md = won(k) ? `<i class="md">${medalSvg(list[k], true, 26)}</i>` : '';
    if (k === n - 1) return `<button class="bk-boss ${cls}" data-k="${k}" style="${pct(p, h)};--bc:${bossColor}" aria-label="Jefe ${boss.name}${won(k) ? ', ganado' : ''}"><span class="crown">${crownSvg(40)}</span><span class="tile">${bossSvg(boss.boss?.kind || boss.kind || 'grumo', { mood: won(k) ? 'calm' : 'angry', size: 62 })}</span><b>${boss.name}</b>${md}</button>`;
    const tilt = [-4, 3, -2, 4, -3][k % 5];
    return `<button class="bk-node ${cls}" data-k="${k}" style="${pct(p, h)};--t:${tilt}deg" aria-label="Nivel ${from + k}${won(k) ? ', ganado' : cls === 'shut' ? ', cerrado' : ''}">`
      + `<span class="tile"><b>${from + k}</b></span>${cls === 'shut' ? `<i class="lock">${LOCK}</i>` : ''}${md}</button>`;
  }).join('');
  return `<div class="bk-page paper-${bk.id}" style="aspect-ratio:${SHEET_W}/${h};--deep:${deep}">
    <svg class="bk-path" viewBox="0 0 ${SHEET_W} ${h}" preserveAspectRatio="none" aria-hidden="true">
      <path d="${smooth(pts)}" fill="none" stroke="#fff" stroke-width="18" stroke-linecap="round"/>
      <path d="${smooth(pts)}" fill="none" stroke="${deep}" stroke-opacity=".42" stroke-width="4.5" stroke-linecap="round" stroke-dasharray="1 12"/></svg>
    ${nodes}</div>`;
}

// ---------- The notebook ----------
// One drawing for every size (home, the shelf, the one that opens): everything is measured in its own width (cqw), so
// a small one zooming into a big one looks the same all the way. Spiral rings through holes down its left edge; on the
// cover a faint print of its paper, the name and count on a white sticker with a lifted corner, its boss big at the
// bottom (cut by the edge) and two little stickers of his power about. Won: a gold star. Shut: grey, taped across.
export const NB = 0.64; // width / height
const RINGS = 9;
export const ringsHtml = () => `<span class="nb-rings" aria-hidden="true">${'<i></i>'.repeat(RINGS)}</span>`;
const st = (body, w = 40) => `<svg viewBox="0 0 40 40" width="${w}" aria-hidden="true">${body}</svg>`;
const out = (d, fill, extra = '') => `<path d="${d}" fill="${fill}" stroke="#fff" stroke-width="7.5" stroke-linejoin="round" paint-order="stroke"/>${extra}`;
// The boss's power, as a little sticker.
const POWER = {
  grumo: st(out('M8 26 C6 18 12 10 20 10 C28 9 34 15 33 23 C33 30 26 33 19 32 C12 32 9 30 8 26Z', '#b9b1a6', '<circle cx="16" cy="20" r="2" fill="#9d958a"/><circle cx="25" cy="25" r="2.6" fill="#9d958a"/>')),
  urraca: st(out('M20 6 L24.5 15.5 L35 16.5 L27 23.5 L29.5 34 L20 28.5 L10.5 34 L13 23.5 L5 16.5 L15.5 15.5Z', '#f6c445', '<path d="M20 6 L20 28.5 L10.5 34 L13 23.5 L5 16.5 L15.5 15.5Z" fill="#e3a52f"/>')),
  cucu: st(out('M5 15 L8 13 L11 15 L35 11 L37 14 L35 17 L36 21 L33 23 L9 27 L6 25 L7 21 L4 18Z', '#f4e3a6')),
  borron: st(out('M8 22 L22 8 Q25 5 28 8 L32 12 Q35 15 32 18 L18 32 Q15 35 12 32 L8 28 Q5 25 8 22Z', '#f29bb0', '<path d="M8 22 L15 15 L25 25 L18 32 Q15 35 12 32 L8 28 Q5 25 8 22Z" fill="#7fb3d5"/>')),
  matasellos: st(out('M8 8 H32 V32 H8Z', '#fff7e8', '<rect x="12" y="12" width="16" height="16" rx="2" fill="#e98a9c"/><circle cx="20" cy="20" r="4" fill="#fff7e8"/>')),
  pegamento: st(out('M20 6 C26 15 31 21 31 26 C31 32 26 35 20 35 C14 35 9 32 9 26 C9 21 14 15 20 6Z', '#e8bf5c', '<ellipse cx="15.5" cy="25" rx="2.2" ry="3.5" fill="#fff" opacity=".7"/>')),
  fan: st('<path d="M6 15 H24 Q31 15 31 9 Q31 5 27 5 M6 22 H30 Q36 22 36 28 Q36 33 31 33 M6 29 H18" fill="none" stroke="#fff" stroke-width="12" stroke-linecap="round"/><path d="M6 15 H24 Q31 15 31 9 Q31 5 27 5 M6 22 H30 Q36 22 36 28 Q36 33 31 33 M6 29 H18" fill="none" stroke="#7fb3d5" stroke-width="4" stroke-linecap="round"/>'),
  tinta: st(out('M20 7 C25 7 26 12 30 12 C35 12 35 19 32 22 C30 25 34 30 29 33 C25 35 23 31 19 33 C14 35 9 32 10 27 C11 23 6 22 7 17 C8 12 13 13 15 10 C16 8 18 7 20 7Z', '#5d5b88')),
  sombra: st(out('M9 11 Q9 8 12 8 H28 Q31 8 31 11 V29 Q31 32 28 32 H12 Q9 32 9 29Z', '#8c84ab', '<circle cx="16" cy="18" r="2.2" fill="#fff" opacity=".8"/><circle cx="24" cy="18" r="2.2" fill="#fff" opacity=".8"/>')),
  nube: st(out('M11 30 C5 30 4 22 10 21 C9 14 18 11 21 17 C24 11 33 13 32 20 C38 20 38 30 31 30Z', '#eef3fb')),
};
// Won: a round white sticker with a two-tone gold star, inside the cover's corner; its lower left edge folded back
// over it, on a hard shadow in the cover's deep tone.
const STAR_PTS = [[50, 0], [62, 35], [100, 37], [70, 60], [80, 98], [50, 76], [20, 98], [30, 60], [0, 37], [38, 35]];
const starAt = idx => idx.map(i => STAR_PTS[i].map(v => (16 + v * 0.68).toFixed(1)).join(',')).join(' ');
const DISC = 'M2.2 54.2 A48 48 0 1 1 41.7 97.3 Z';
// Its shade only under the round edge that is stuck down: none along the folded edge, which is lifted.
const SHADE = 'M2.2 54.2 L2.2 58.2 A48 48 0 1 1 41.7 101.3 L41.7 97.3 Z';
const STAR = `<svg viewBox="0 0 100 100" aria-hidden="true"><path d="${SHADE}" style="fill:var(--cd)"/><path d="${DISC}" fill="#fff"/>`
  + `<polygon points="${starAt([0, 1, 2, 3, 4, 5, 6, 7, 8, 9])}" fill="#f6c445"/><polygon points="${starAt([0, 5, 6, 7, 8, 9])}" fill="#e3a52f"/>`
  + `<path d="M2.2 54.2 Q36.7 62.5 41.7 97.3 Z" fill="#e3e6ed"/></svg>`;
// The cover. info: { state, done, total }.
export function coverHtml(bk, boss, { state, done, total }) {
  const kind = boss.boss?.kind || boss.kind || 'grumo', pw = POWER[kind] || POWER.grumo;
  return `<span class="nb ${state}" style="--c:${bk.color}">${ringsHtml()}
    <span class="nb-face cov-${bk.id}">
      <span class="face">${bossSvg(kind, { mood: state === 'won' ? 'calm' : 'angry', whole: true })}</span>
      <span class="pw p1">${pw}</span><span class="pw p2">${pw}</span>
      <span class="lbl"><b>${bk.name}</b><small>${state === 'shut' ? 'Cerrado' : `${done}/${total}`}</small></span>
      ${state === 'shut' ? '<i class="tape t1"></i><i class="tape t2"></i>' : ''}
    </span>${state === 'won' ? `<i class="star">${STAR}</i>` : ''}</span>`;
}
// The shelf: every notebook's cover, two by two.
export function shelfHtml(books, info, bossOf) {
  return books.map((bk, i) => `<button class="nb-slot" data-b="${i}" aria-label="${bk.name}${info(i).state === 'shut' ? ', cerrado' : `, ${info(i).done} de ${info(i).total}`}">${coverHtml(bk, bossOf(bk), info(i))}</button>`).join('');
}
