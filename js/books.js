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
// span(p, i, j): only the stretch from point i to point j, on the same curve as the whole line.
const curve = (p, i) => {
  const [x, y] = p[i], a = p[i - 2] || p[i - 1], b = p[i - 1], c = p[i + 1] || p[i];
  return ` C${b[0] + (x - a[0]) / 6} ${b[1] + (y - a[1]) / 6} ${x - (c[0] - b[0]) / 6} ${y - (c[1] - b[1]) / 6} ${x} ${y}`;
};
const span = (p, i, j) => { let d = `M${p[i][0]} ${p[i][1]}`; for (let k = i + 1; k <= j; k++) d += curve(p, k); return d; };
const smooth = p => span(p, 0, p.length - 1);
const pct = ([x, y], w, h) => `left:${(x / w) * 100}%;top:${(y / h) * 100}%`;

// A small padlock for the levels whose turn has not come.
const LOCK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7.5 11V8.5a4.5 4.5 0 0 1 9 0V11" fill="none" stroke="currentColor" stroke-width="3.2"/><rect x="4" y="10" width="16" height="12" rx="3.5" fill="currentColor"/><circle cx="12" cy="15.6" r="1.8" fill="#fff"/></svg>';

// The sheet of notebook bk: from, its first level's number; list, its medals;
// bossColor, the boss's screen; wide: the sheet lies on its side (a phone on its side, Mau 13 dic 2026), level 1 on the
// left and the boss at the right end, the same serpentine turned. Each level is a square of hand-cut cardstock: won green
// with its medal, the next one big in the notebook's color with a dashed ring, the rest grey with a padlock. The road
// (a torn strip of white paper on a hard shadow) up to the next level is solid pencil, the rest dotted. The boss: his sticker straight on the page, a crown askew on his head.
export function sheetHtml(bk, levels, { from, list, bossColor = '#9a8bb0', wide = false }) {
  const n = levels.length, long = sheetHeight(n), [W, h] = wide ? [long, SHEET_W] : [SHEET_W, long];
  const pts = wide ? points(n).map(([x, y]) => [long - y, x]) : points(n), won = k => (list[k] || 0) > 0;
  const next = levels.findIndex((_, k) => !won(k)), deep = tint(bk.color, -0.35), boss = levels[n - 1];
  // The road walked so far, up to the next level, in solid pencil; the rest still dotted. Its last stretch apart
  // (fresh), so a level just won can draw it.
  const at = next < 0 ? n - 1 : next;
  const nodes = pts.map((p, k) => {
    const cls = won(k) ? 'won' : k === next ? 'next' : 'shut', md = won(k) ? `<i class="md">${medalSvg(list[k], true, 26)}</i>` : '';
    if (k === n - 1) return `<button class="bk-boss ${cls}" data-k="${k}" style="${pct(p, W, h)};--bc:${bossColor}" aria-label="Jefe ${boss.name}${won(k) ? ', ganado' : ''}"><span class="crown">${crownSvg(40)}</span><span class="tile">${bossSvg(boss.boss?.kind || boss.kind || 'grumo', { mood: won(k) ? 'calm' : 'angry', size: 88 })}</span><b>${boss.name}</b>${md}</button>`;
    const tilt = [-4, 3, -2, 4, -3][k % 5];
    return `<button class="bk-node ${cls} c${k % 3}" data-k="${k}" style="${pct(p, W, h)};--t:${tilt}deg" aria-label="Nivel ${from + k}${won(k) ? ', ganado' : cls === 'shut' ? ', cerrado' : ''}">`
      + `<span class="tile"><b>${from + k}</b></span>${cls === 'shut' ? `<i class="lock">${LOCK}</i>` : ''}${md}</button>`;
  }).join('');
  return `<div class="bk-page paper-${bk.id}${wide ? ' wide' : ''}" style="aspect-ratio:${W}/${h};--deep:${deep}">
    <svg class="bk-path" viewBox="0 0 ${W} ${h}" preserveAspectRatio="none" aria-hidden="true">
      <filter id="bk-torn" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency="0.09 0.14" numOctaves="3" seed="${bk.id.length * 7}"/><feDisplacementMap in="SourceGraphic" scale="5"/></filter>
      <g filter="url(#bk-torn)"><path d="${smooth(pts)}" transform="translate(0 3)" fill="none" stroke="${deep}" stroke-opacity=".3" stroke-width="12" stroke-linecap="round"/>
      <path d="${smooth(pts)}" fill="none" stroke="#fff" stroke-width="12" stroke-linecap="round"/></g>
      ${at < n - 1 ? `<path d="${span(pts, at, n - 1)}" fill="none" stroke="${deep}" stroke-opacity=".42" stroke-width="4.5" stroke-linecap="round" stroke-dasharray="1 12"/>` : ''}
      ${at > 1 ? `<path d="${span(pts, 0, at - 1)}" fill="none" stroke="${deep}" stroke-opacity=".8" stroke-width="5" stroke-linecap="round"/>` : ''}
      ${at > 0 ? `<path class="fresh" d="${span(pts, at - 1, at)}" pathLength="1" fill="none" stroke="${deep}" stroke-opacity=".8" stroke-width="5" stroke-linecap="round"/>` : ''}</svg>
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
  // Don Brochazo: a drop of pink paint.
  brochazo: st(out('M20 5 Q31 19 31 26 A11 11 0 0 1 9 26 Q9 19 20 5Z', '#f2a0c4', '<ellipse cx="15" cy="24" rx="2.5" ry="4" fill="#fff" opacity=".6"/>')),
  // Contrarreloj: a stopwatch.
  contrarreloj: st(out('M20 9 A13 13 0 1 1 19.9 9Z', '#e0736b', '<rect x="17" y="3" width="6" height="5" rx="2" fill="#c95d57"/><circle cx="20" cy="22" r="9" fill="#fff6f2"/><path d="M20 22 L25 17" stroke="#e0736b" stroke-width="2" stroke-linecap="round"/>')),
  // Don Pliegue: a sheet rolling up.
  pliegue: st(out('M9 7 L27 7 L31 11 L31 26 L9 26Z', '#f6ecd2', '<path d="M27 7 L27 11 L31 11Z" fill="#e2cfa3"/><rect x="6" y="24" width="28" height="10" rx="5" fill="#d9a84e"/><circle cx="10" cy="29" r="4" fill="#e8c47c"/><circle cx="10" cy="29" r="1.6" fill="#b98a3a"/>')),
  // Maestro Pipo: a mortarboard.
  maestro: st(out('M4 16 L20 9 L36 16 L20 23Z', '#3a4150', '<rect x="13" y="19" width="14" height="8" fill="#2e3442"/><path d="M32 17 V27" stroke="#f6c445" stroke-width="2"/><circle cx="32" cy="28" r="2.2" fill="#f6c445"/>')),
  // Don Compás: a strip of wax with its arrow.
  compas: st(out('M6 13 H34 Q36 13 36 15 V25 Q36 27 34 27 H6 Q4 27 4 25 V15 Q4 13 6 13Z', '#f6edc8', '<path d="M12 16 L17 20 L12 24 M22 16 L27 20 L22 24" fill="none" stroke="#c9ad5a" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>')),
  // Don Cristal: a pane of glass with its shine.
  cristal: st(out('M9 7 H31 Q33 7 33 9 V31 Q33 33 31 33 H9 Q7 33 7 31 V9 Q7 7 9 7Z', '#cfe8f3', '<path d="M11 20 L20 10 H24 L13 24Z M25 30 L31 23 V26 L28 30Z" fill="#fff"/>')),
  // Don Rollo: a roll of masking tape.
  rollo: st(out('M20 6 A14 14 0 1 1 19.9 6Z', '#f0dc98', '<circle cx="20" cy="20" r="6" fill="#b98f5e"/><circle cx="20" cy="20" r="3.5" fill="#fff"/><path d="M31 27 L37 34 L33 36 L27 30Z" fill="#e6cf86"/>')),
  // Remache: a steel staple.
  remache: st(out('M8 26 V14 Q8 10 12 10 H28 Q32 10 32 14 V26 H27 V15 H13 V26Z', '#a6bfd4', '<path d="M11 13 H29" stroke="#e6ebf2" stroke-width="1.6" stroke-linecap="round"/>')),
  // Arrugón: a crumpled ball of kraft paper.
  arrugon: st(out('M11 10 L21 6 L30 9 L35 19 L33 29 L24 35 L13 33 L6 25 L7 15Z', '#e5c9a1', '<path d="M11 10 L17 19 L7 25 M21 6 L17 19 L27 22 L30 9 M27 22 L33 29 M27 22 L24 35 M17 19 L13 33" fill="none" stroke="#c9a674" stroke-width="1.4" stroke-linejoin="round"/>')),
  capitas: st(out('M13 7 H31 Q35 7 35 11 V27 Q35 31 31 31 H13 Q9 31 9 27 V11 Q9 7 13 7Z', '#f2cf4a', '<path d="M9 15 Q9 11 13 11 H27 Q31 11 31 15 V31 Q31 35 27 35 H9 Q5 35 5 31 V19 Q5 15 9 15Z" fill="#7fa6d9"/><path d="M3 20 L31 13 L32 18 L4 25Z" fill="#f4dc8c"/>')),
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
// The cover. info: { state, done, total, span } (span: its levels, «21–30», on a shut one's sticker).
export function coverHtml(bk, boss, { state, done, total, span }) {
  const kind = boss.boss?.kind || boss.kind || 'grumo', pw = POWER[kind] || POWER.grumo;
  return `<span class="nb ${state}" style="--c:${bk.color}">${ringsHtml()}
    <span class="nb-face cov-${bk.id}">
      <span class="face">${bossSvg(kind, { mood: state === 'won' ? 'calm' : 'angry', whole: true })}</span>
      <span class="pw p1">${pw}</span><span class="pw p2">${pw}</span>
      <span class="lbl"><b>${bk.name}</b><small>${state === 'shut' ? span : `${done}/${total}`}</small></span>
      ${state === 'shut' ? '<i class="tape t1"></i><i class="tape t2"></i>' : ''}
    </span>${state === 'won' ? `<i class="star">${STAR}</i>` : ''}</span>`;
}
// The shelf: every notebook's cover, two by two.
export function shelfHtml(books, info, bossOf) {
  return books.map((bk, i) => `<button class="nb-slot" data-b="${i}" aria-label="${bk.name}${info(i).state === 'shut' ? `, cerrado, niveles ${info(i).span}` : `, ${info(i).done} de ${info(i).total}`}">${coverHtml(bk, bossOf(bk), info(i))}</button>`).join('');
}
