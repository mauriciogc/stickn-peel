// Screens: home, daily challenge, shapes, game (endless, level, tutorial), end cards. Rules live in engine.js.
import { N, isHole, filledCount, dims, fits, fullLines, lineCells, play, newTray, fitsAnywhere, isOver, scoreGoals, goalsDone, levelState, bossTurn, rollDrop, starsFor } from './engine.js';
import { BOOKS, bookLevels, SHAPES, FIGURES, figureLevel, dailyLevel, dayKey } from './levels.js';
import { sfx, audio, sticker, floatPts, restart, flyMini, stamp, victory, stickerBurst, thump, bits, puff, squareField } from './fx.js';
import { haptic } from './haptics.js';
import { mascotSvg, iconSvg, logoSvg, handSvg, medalSvg, tint } from './art.js';

// White icons go wherever the markup asks for one.
for (const el of document.querySelectorAll('[data-icon]')) el.innerHTML = iconSvg(el.dataset.icon, +(el.dataset.size || 48));

const $ = s => document.querySelector(s);
const wait = ms => new Promise(r => setTimeout(r, ms));
const pick = a => a[Math.floor(Math.random() * a.length)];
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const store = (k, v) => localStorage.setItem(k, JSON.stringify(v));
const tap = () => { sfx.button(); haptic.button(); };

// Endless mode: every empty board turns to a new sheet, with its paper and its colors.
// Each sheet also changes Mochi's color, and the screen takes a lighter tone of him.
const THEMES = [
  { mo: '#3fb5a5', pal: { r: '#ee6b7d', o: '#f5a04e', y: '#f2cf4a', g: '#6cc46a', b: '#5aaee8' } },
  { mo: '#9b7fe0', pal: { r: '#f27a9b', o: '#f7a36b', y: '#f5d35e', g: '#5fcfa4', b: '#7d8cf0' } },
  { mo: '#f08a5d', pal: { r: '#e9677a', o: '#f3b049', y: '#efd04e', g: '#5cbd8c', b: '#5d9fe6' } },
  { mo: '#5b8def', pal: { r: '#ef7088', o: '#f39a58', y: '#f4cb52', g: '#76c867', b: '#5bc1d6' } },
];
// Screen colors from Mochi's color: the background is lighter than him, panels and modal bars a little deeper.
const SCREENS = { home: '#3fb5a5', daily: '#e86f9a', boss: '#9a8bb0' };
// Every level has its own color, in turn.
const LEVEL_COLORS = ['#5b8def', '#42b883', '#e86f9a', '#f08a5d', '#9b7fe0', '#3fb5a5', '#d99a2b', '#4fb0c6'];
let MO = SCREENS.home; // Mochi's color on this screen
// Home sits on a quiet near-white; inside, every screen takes Mochi's color.
const HOME_BG = '#eef0f3';
let colors = null, colorsBefore = null; // the screen colors now, and before the last paint (the screen being left keeps them)
function paint(mo, bg = tint(mo, 0.45)) {
  const deep = tint(mo, -0.35);
  colorsBefore = colors;
  colors = { '--mo': mo, '--bg': bg, '--bar': tint(mo, 0.22), '--deep': deep, '--back': `color-mix(in srgb, ${deep} 24%, ${bg})` };
  for (const k in colors) if (k !== '--back') document.documentElement.style.setProperty(k, colors[k]);
  document.querySelector('meta[name="theme-color"]').content = bg;
  // At home the drifting dots and squares take the pipos' colors; inside, the screen's own tone.
  $('#drift').classList.toggle('colors', bg === HOME_BG);
}
const COLORS = { ...THEMES[0].pal };
const BASE = { ...THEMES[0].pal };
const ENDLESS_STICKERS = { arrow: 0.04 };
// Faces: each color has its own personality, and one in four pipos comes with a face of its own.
const FACE_BY_COLOR = { r: 'f-angry', o: 'f-grin', y: 'f-happy', g: 'f-wink', b: '' };
const OTHER_FACES = ['f-sleepy', 'f-o', 'f-tongue', 'f-happy', 'f-grin', 'f-wink'];
let CELL = 40;
const TRAY = { pc: 30 };
const GAP = 3;

// ---------- Pipo ----------
function pipoEl(cell) {
  if (typeof cell === 'string') cell = { c: cell };
  if (cell.old || cell.crate || cell.blob) {
    const o = document.createElement('div');
    o.className = 'obj ' + (cell.blob ? 'blob' : cell.old ? 'old' : 'crate') + ((cell.old || cell.crate) === 1 ? ' t1' : '');
    return o;
  }
  const p = document.createElement('div'); p.className = 'pipo';
  // The face is kept on the cell so the same sticker keeps it (saved games too).
  if (cell.c in FACE_BY_COLOR) { cell.face ??= Math.random() < 0.25 ? pick(OTHER_FACES) : FACE_BY_COLOR[cell.c]; if (cell.face) p.classList.add(cell.face); }
  p.style.setProperty('--c', COLORS[cell.c] || cell.c);
  p.style.setProperty('--bd', (Math.random() * 3).toFixed(2) + 's');
  p.style.setProperty('--bk', (Math.random() * 5).toFixed(2) + 's');
  let html = '';
  // Layered: the deeper sticker peeks out further.
  if (cell.layers) { p.classList.add('layered'); cell.layers.forEach((c, k) => { html = `<i class="under${k ? ' u2' : ''}" style="--uc:${COLORS[c]}"></i>` + html; }); }
  html += '<i class="bd"></i><i class="bl l"></i><i class="bl r"></i><i class="eye l"><i></i></i><i class="eye r"><i></i></i><i class="mo"></i>';
  if (cell.holo) { p.classList.add('holo'); html += '<i class="glint"></i>'; }
  if (cell.gum) { p.classList.add('gum'); html += '<i class="bub"></i>'; }
  if (cell.star) html += '<i class="badge star"></i>';
  if (cell.arrow) html += `<i class="badge arrow ${cell.arrow}"></i>`;
  p.innerHTML = html;
  return p;
}
function animOnce(el, cls, ms) { el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); setTimeout(() => el.classList.remove(cls), ms); }
// Flat silhouette of a shaped board (daily, shapes, intro). fill: a color, or 'color' to paint it with pipo colors.
function shapeMini(rows, px, fill) {
  let k = 0;
  const cells = Array.from({ length: N }, (_, y) => Array.from({ length: N }, (_, x) => (rows[y]?.[x] ?? '_') !== '_'));
  // Trim the empty border so the silhouette sits centered.
  const ys = cells.map((r, y) => r.some(Boolean) ? y : -1).filter(y => y >= 0);
  const xs = [...Array(N).keys()].filter(x => cells.some(r => r[x]));
  const html = ys.map(y => xs.map(x => cells[y][x] ? `<i style="background:${fill === 'color' ? BASE['rybgo'[k++ % 5]] : fill}"></i>` : '<i class="v"></i>').join('')).join('');
  return `<span class="mini-shape" style="--w:${xs.length};--px:${px}px">${html}</span>`;
}

// ---------- State ----------
const SAVE = 'pipo-save';
const progress = load('pipo-progress', {}); // { bookId: [stars per level] }
const dailyDone = load('pipo-daily', []); // day keys won
const figsDone = load('pipo-figs', []); // shape ids won
const seen = load('pipo-seen', {}); // tutorial steps and mechanic cards already shown
const markSeen = k => { seen[k] = 1; store('pipo-seen', seen); };
let best = +(localStorage.getItem('pipo-best') || 0);
let G = null; // { mode: 'endless'|'level'|'tutorial', grid, tray, score, combo, sinceClear, ... } levels add { src, def, movesLeft, goals, boss, roll }
let busy = false, over = false, shown = 0;

// ---------- Screens ----------
// Changing screens: the new one rises whole over the old one, its color and all; going home, the old one drops away instead.
// Already there (next level, next tutorial step) nothing moves.
function show(id) {
  const to = $('#' + id), from = [...document.querySelectorAll('.screen')].find(s => s !== to && !s.classList.contains('hide'));
  document.querySelector('.say')?.remove();
  for (const s of document.querySelectorAll('.screen.moving')) { s.getAnimations().forEach(a => a.cancel()); s.classList.remove('moving'); s.removeAttribute('style'); if (s !== to) s.classList.add('hide'); }
  to.classList.remove('hide');
  if (id === 'game') fit();
  if (!from) return;
  // The screen being left keeps the colors it had.
  if (colorsBefore) for (const k in colorsBefore) from.style.setProperty(k, colorsBefore[k]);
  from.classList.add('moving'); to.classList.add('moving');
  const back = id === 'home', top = back ? from : to, under = back ? to : from;
  top.style.zIndex = 2;
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const anim = calm ? top.animate({ opacity: back ? [1, 0] : [0, 1] }, 200)
    : top.animate({ transform: back ? ['none', 'translateY(100%)'] : ['translateY(100%)', 'none'] }, { duration: back ? 380 : 460, easing: back ? 'cubic-bezier(0.55, 0, 0.75, 0.2)' : 'cubic-bezier(0.23, 1, 0.32, 1)' });
  if (!calm) under.animate({ transform: back ? ['scale(0.96)', 'none'] : ['none', 'scale(0.96)'], filter: back ? ['brightness(0.9)', 'none'] : ['none', 'brightness(0.9)'] }, { duration: back ? 380 : 460, easing: 'ease-out' });
  anim.onfinish = () => {
    for (const s of [from, to]) { s.getAnimations().forEach(a => a.cancel()); s.classList.remove('moving'); s.removeAttribute('style'); }
    from.classList.add('hide');
  };
}
// Locked things say no: a little shake and a dark label over them.
function nope(el, text) {
  sfx.no(); haptic.no();
  animOnce(el, 'no', 520);
  if (!text) return;
  document.querySelector('.say')?.remove();
  const r = el.getBoundingClientRect(), s = document.createElement('div');
  s.className = 'say'; s.textContent = text; s.style.left = r.left + r.width / 2 + 'px'; s.style.top = r.top + 'px';
  document.body.append(s); setTimeout(() => s.remove(), 1600);
}

// Home: the logo with Mochi peeking behind it; tapping him makes him hop.
// Every time home shows it builds itself, short and quick: two strips of tape, the sign stuck on from the front, Mochi
// rising from behind it and waving while the buttons grow in from behind, and last the colored dots. Home never just appears.
function homeIntro(delay = 0) {
  const svg = $('#logo svg'), sign = $('#logo .sign');
  const at = (el, frames, ms, t, easing = 'cubic-bezier(0.23, 1, 0.32, 1)') => el.animate(frames, { fill: 'both', duration: ms, delay: delay + t, easing });
  const items = menuItems().filter(el => !el.closest('.hide'));
  const anims = calm()
    ? [$('#logo'), ...items, $('#drift')].map((el, k) => at(el, { opacity: [0, 1] }, 260, k * 30, 'ease'))
    : [
      ...[...svg.querySelectorAll('.tape')].map((el, k) => at(el, { transform: ['scaleX(0)', 'scaleX(1.06)', 'none'], opacity: [0, 1, 1] }, 240, k * 100)),
      at(sign, { transform: ['scale(1.9)', 'scale(0.93)', 'scale(1.02)', 'none'], opacity: [0, 1, 1, 1], offset: [0, 0.55, 0.8, 1] }, 460, 280),
      at(svg.querySelector('.rise'), { transform: ['translateY(92px)', 'translateY(92px)', 'translateY(-8px)', 'none'], opacity: [0, 1, 1, 1], offset: [0, 0.01, 0.7, 1] }, 500, 640),
      ...items.map((el, k) => at(el, { transform: ['scale(0.4)', 'none'], opacity: [0, 1] }, 380, 720 + k * 50, 'cubic-bezier(0.34, 1.56, 0.64, 1)')),
      at($('#drift'), { opacity: [0, 1] }, 700, 1050, 'ease'),
    ];
  // Hidden until now so nothing flashes on load; the animations hold everything hidden until its turn.
  document.documentElement.classList.remove('boot');
  // Once everything is in place the animations let go, so the usual ones (bob, hop) carry on.
  Promise.all(anims.map(a => a.finished)).then(() => anims.forEach(a => a.cancel())).catch(() => {});
}
// A new player has only «Jugar» (it opens the tutorial, then level 1). Once a level has been started, the record, the
// other modes and settings join it.
const fresh = () => !seen.tutorial && !localStorage.getItem('pipo-progress') && !localStorage.getItem(SAVE);
const menuItems = () => [$('#home .best'), $('#next'), ...$('#home .modes').children, $('#gear')];
$('#logo').addEventListener('pointerdown', () => { audio(); sfx.pick(); haptic.pick(); animOnce($('#logo'), 'hi', 540); });
// Background: dots and little squares drifting up.
$('#drift').innerHTML = Array.from({ length: 16 }, (_, k) => `<i class="${k % 3 ? '' : 'sq'}" style="left:${(k * 37 + 7) % 100}%;--s:${8 + (k * 7) % 14}px;--t:${14 + (k * 5) % 12}s;--d:-${(k * 3.1).toFixed(1)}s;--r:${k % 2 ? 180 : -120}deg"></i>`).join('');

function homeUI() {
  // At home Mochi is plain; costumes are only for the levels.
  $('#logo').innerHTML = logoSvg(SCREENS.home);
  $('#home-best').textContent = best;
  const next = nextLevel();
  $('#next-label').textContent = next ? `Nivel ${next.n}` : 'Infinito';
  $('#play b').textContent = localStorage.getItem(SAVE) ? 'Seguir' : 'Infinito';
  $('#daily-ic').innerHTML = iconSvg('cal', 42);
  $('#daily-ok').classList.toggle('hide', !dailyDone.includes(dayKey()));
  for (const el of [$('#home .best'), $('#home .modes'), $('#gear')]) el.classList.toggle('hide', fresh());
}
function goHome() { G = null; worn = null; stopHint(); paint(SCREENS.home, HOME_BG); show('home'); homeUI(); homeIntro(250); }
$('#play').onclick = () => { tap(); const s = localStorage.getItem(SAVE); s ? resume(JSON.parse(s)) : newGame(); };
$('#next').onclick = () => { tap(); if (fresh()) return startTutorial(); const n = nextLevel(); n ? startLevel(n.b, n.i) : newGame(); };
$('#daily-btn').onclick = () => { tap(); showDaily(); };
$('#figs-btn').onclick = () => { tap(); showFigs(); };
$('#gear').onclick = () => { tap(); showSettings(); };
$('#to-home').onclick = () => { if (busy) return; tap(); save(); goHome(); };
$('#restart').onclick = () => { if (busy || drag) return; tap(); swapTo(again); };
for (const id of ['#daily-back', '#figs-back']) $(id).onclick = () => { tap(); goHome(); };
const isLevel = () => G?.mode === 'level';

// ---------- Size ----------
function fit() {
  // The board fills the width; the height leaves room for the top bar, the HUD and the tray of pieces under it.
  const w = Math.min(innerWidth, 500), cs = getComputedStyle($('#game')), safe = parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom);
  // Potions hang off the sides of the board: they need room enough to sit clear of the screen's edges.
  const side = G?.goals?.some(g => g.kind === 'potion') ? 110 : 74;
  const byW = (w - side) / N, byH = (innerHeight - safe - 280) / (N + 3.3);
  CELL = Math.max(24, Math.floor(Math.min(byW, byH, 50)));
  // The tray is exactly as wide as the board: three areas of 5×5 squares (smaller, so every piece fits on its squares).
  const bw = N * CELL + (N - 1) * GAP + 18;
  TRAY.pc = Math.floor((bw - 16 - 12 - 3 * 8) / 15);
  document.documentElement.style.setProperty('--bw', bw + 'px');
  document.documentElement.style.setProperty('--cell', CELL + 'px');
  document.documentElement.style.setProperty('--pc', TRAY.pc + 'px');
}
addEventListener('resize', () => { if (!$('#game').classList.contains('hide')) fit(); });

// ---------- Board ----------
const board = $('#board');
const slots = [];
for (let i = 0; i < N * N; i++) { const s = document.createElement('div'); s.className = 'slot'; board.append(s); slots.push(s); }
const slot = (x, y) => slots[y * N + x];
const slotRect = (x, y) => slot(x, y).getBoundingClientRect();
const room = () => G.grid.flat().filter(c => !isHole(c)).length;
function drawCell(x, y, anim) {
  const s = slot(x, y), cell = G.grid[y][x];
  s.innerHTML = '';
  s.classList.toggle('void', isHole(cell));
  if (!cell || isHole(cell)) return;
  const p = pipoEl(cell); s.append(p);
  if (anim?.born) {
    // Same entrance as the tray: each one pops out of its square, surprised, then settles.
    p.style.setProperty('--d', anim.delay + 'ms'); p.classList.add('born', 'wow');
    setTimeout(() => p.classList.remove('born', 'wow'), 900 + anim.delay);
  } else if (anim) { p.style.animationDelay = anim.delay; animOnce(p, 'in', 520 + parseInt(anim.delay)); }
}
function drawBoard(enter) {
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) drawCell(x, y, enter && G.grid[y][x] ? { born: true, delay: 80 + (x + y) * 30 } : null);
  board.classList.toggle('shaped', G.grid.flat().some(isHole));
  crowdUI();
}
function crowdUI() {
  const crowded = filledCount(G.grid) >= room() * 0.68;
  board.classList.toggle('crowded', crowded);
  if (G.mode === 'endless' && !over && moodNow !== 'happy') mood(crowded ? 'worried' : 'idle');
}

// ---------- Tray: a second, smaller board. Each piece sits on the squares of its own 5×5 area ----------
const ZONE = 5;
const pieceEl = i => $('#tray').children[i]?.querySelector('.piece');
function renderTray(enter = false) {
  const tray = $('#tray'); tray.innerHTML = '';
  const pc = TRAY.pc;
  G.tray.forEach((p, i) => {
    const zone = document.createElement('div'); zone.className = 'zone';
    zone.innerHTML = '<i></i>'.repeat(ZONE * ZONE);
    tray.append(zone);
    if (!p) return;
    const [w, h] = dims(p.shape), el = document.createElement('div'); el.className = 'piece';
    el.style.setProperty('--px', Math.floor((ZONE - w) / 2) * (pc + 2) + 'px'); el.style.setProperty('--py', Math.floor((ZONE - h) / 2) * (pc + 2) + 'px');
    el.style.gridTemplateColumns = `repeat(${w}, var(--pc))`; el.style.gridTemplateRows = `repeat(${h}, var(--pc))`;
    p.shape.forEach(([x, y], k) => {
      const c = document.createElement('div'); c.className = 'cell'; c.style.gridColumn = x + 1; c.style.gridRow = y + 1;
      const pp = pipoEl(p.cells?.[k] || p.c); c.append(pp); el.append(c);
      // Born: they pop out of their squares one by one, surprised, then settle.
      if (enter) { pp.style.setProperty('--d', i * 110 + k * 45 + 'ms'); pp.classList.add('born', 'wow'); setTimeout(() => pp.classList.remove('born', 'wow'), 900 + i * 110 + k * 45); }
    });
    if (!fitsAnywhere(G.grid, p.shape)) el.classList.add('dead');
    zone.append(el);
    // The whole area grabs its piece: a bigger target for small fingers.
    zone.addEventListener('pointerdown', e => startDrag(e, i, el));
  });
}
function freshTray() {
  const favor = G.goals?.find(g => g.c && g.have < g.need)?.c;
  G.tray = newTray(G.grid, Math.random, { ...(isLevel() ? G.def.stickers : ENDLESS_STICKERS), favor });
  renderTray(true); sfx.tray();
}

// ---------- Drag ----------
let drag = null;
function startDrag(e, i, el) {
  if (over || busy || drag) return;
  e.preventDefault(); audio(); sfx.pick(); haptic.pick();
  stopHint();
  const p = G.tray[i], [w, h] = dims(p.shape);
  const d = document.createElement('div'); d.className = 'drag';
  d.style.gridTemplateColumns = `repeat(${w}, var(--cell))`; d.style.gridTemplateRows = `repeat(${h}, var(--cell))`;
  p.shape.forEach(([x, y], k) => { const c = document.createElement('div'); c.className = 'cell'; c.style.gridColumn = x + 1; c.style.gridRow = y + 1; c.append(pipoEl(p.cells?.[k] || p.c)); d.append(c); });
  document.body.append(d);
  el.classList.add('lift');
  const pw = w * CELL + (w - 1) * GAP, ph = h * CELL + (h - 1) * GAP;
  // With a finger the piece rides above it so it stays visible; with a mouse it is centered.
  const lift = e.pointerType === 'mouse' ? ph / 2 : ph + CELL * 1.1;
  drag = { i, p, el, d, pw, ph, lift, gx: null, gy: null, ok: false, id: e.pointerId };
  moveDrag(e);
  const small = TRAY.pc / CELL;
  d.animate([{ scale: small }, { scale: 1.06, offset: 0.7 }, { scale: 1 }], { duration: 220, easing: 'cubic-bezier(0.34,1.56,0.64,1)' });
}
function clearPreview() { for (const s of slots) s.classList.remove('ghost', 'will'); }
function moveDrag(e) {
  if (!drag || e.pointerId !== drag.id) return;
  const left = e.clientX - drag.pw / 2, top = e.clientY - drag.lift;
  // translate (not transform) so the pick-up scale grows around the piece, not around the screen corner.
  drag.d.style.translate = `${left}px ${top}px`;
  const o = slotRect(0, 0);
  let gx = Math.round((left - o.left) / (CELL + GAP)), gy = Math.round((top - o.top) / (CELL + GAP));
  // Tutorial: close enough counts; anywhere else does not.
  if (G.mode === 'tutorial') { const near = Math.abs(gx - G.at[0]) <= 1 && Math.abs(gy - G.at[1]) <= 1; gx = near ? G.at[0] : -9; gy = near ? G.at[1] : -9; }
  if (gx === drag.gx && gy === drag.gy) return;
  drag.gx = gx; drag.gy = gy;
  clearPreview();
  drag.ok = fits(G.grid, drag.p.shape, gx, gy);
  if (!drag.ok) return;
  sfx.snap(); haptic.snap();
  for (const [x, y] of drag.p.shape) { const s = slot(gx + x, gy + y); s.classList.add('ghost'); s.style.setProperty('--gc', COLORS[drag.p.c]); }
  const g = G.grid.map(r => r.slice());
  for (const [x, y] of drag.p.shape) g[gy + y][gx + x] = { c: drag.p.c };
  const { rows, cols } = fullLines(g);
  for (const r of rows) for (const [x, y] of lineCells('row', r, g)) slot(x, y).classList.add('will');
  for (const c of cols) for (const [x, y] of lineCells('col', c, g)) slot(x, y).classList.add('will');
}
function endDrag(e) {
  if (!drag || e.pointerId !== drag.id) return;
  const { d, el, ok, gx, gy, i, p } = drag;
  drag = null; clearPreview();
  if (ok) { d.remove(); place(i, p, gx, gy); return; }
  sfx.no(); haptic.no();
  const r = el.getBoundingClientRect(), cur = d.getBoundingClientRect();
  d.animate([{ translate: d.style.translate }, { translate: `${r.left + r.width / 2 - cur.width / 2}px ${r.top + r.height / 2 - cur.height / 2}px`, scale: TRAY.pc / CELL }],
    { duration: 240, easing: 'cubic-bezier(0.23,1,0.32,1)' }).onfinish = () => { d.remove(); el.classList.remove('lift'); animOnce(el, 'back', 320); if (G?.mode === 'tutorial') pawHint(); };
}
addEventListener('pointermove', moveDrag);
addEventListener('pointerup', endDrag);
addEventListener('pointercancel', endDrag);

// ---------- Play ----------
async function place(i, p, gx, gy) {
  busy = true;
  sfx.place();
  G.tray[i] = null;
  pieceEl(i).classList.add('used');
  const res = play(G, p, gx, gy);
  const level = isLevel();
  if (level) { G.movesLeft--; scoreGoals(G, res); }
  // Haptics fire here, still inside the touch: iPhone only lets them through like this.
  if (!res.lines) haptic.place(); else if (res.combo > 1) haptic.combo(res.combo); else haptic.clear(res.lines);
  // The new ones stick (even if the line takes them right away).
  p.shape.forEach(([x, y], k) => { slot(gx + x, gy + y).innerHTML = ''; const pp = pipoEl(p.cells?.[k] || p.c); slot(gx + x, gy + y).append(pp); animOnce(pp, 'slam', 440); });
  nudgeAround(p.shape.map(([x, y]) => [gx + x, gy + y]));
  const [w, h] = dims(p.shape);
  const cx = gx + (w - 1) / 2, cy = gy + (h - 1) / 2;

  if (level) bagUI();
  if (res.lines) { await celebrate(res, cx, cy); if (G.mode !== 'tutorial' && !G.boss) cheer(); }
  crowdUI();
  if (G.mode === 'tutorial') { busy = false; return tutorialNext(); }
  if (level) {
    setTimeout(goalsUI, goalFlies(res) + 60);
    if (G.boss && res.cleared) bossUI('hurt');
    if (goalsDone(G)) { busy = false; return winLevel(); }
    const spit = bossTurn(G);
    if (spit.length) await bossSpit(spit); else if (G.boss) bossUI();
    const drop = rollDrop(G);
    if (drop) await rollFall(drop);
  } else {
    if (!res.lines) { const r = slotRect(Math.round(cx), Math.round(cy)); floatPts(r.left + r.width / 2, r.top, '+' + res.points); }
    if (res.lines) setTimeout(addScore, 700); else addScore();
    if (res.boardClear) { G.theme = ((G.theme || 0) + 1) % THEMES.length; await wait(350); applyTheme(G.theme, true); }
    comboUI(res.lines > 0);
  }

  if (G.tray.every(t => !t)) { await wait(120); freshTray(); }
  else G.tray.forEach((t, k) => { if (t) pieceEl(k).classList.toggle('dead', !fitsAnywhere(G.grid, t.shape)); });
  busy = false;
  if (level && G.movesLeft <= 0) return loseLevel('Sin piezas');
  if (isOver(G.grid, G.tray)) return level ? loseLevel('Sin espacio') : gameOver();
  save();
}

async function celebrate(res, cx, cy) {
  const br = board.getBoundingClientRect(), mx = br.left + br.width / 2;
  // The line warns first: its pipos hop in a wave from the piece, then peel in a quick chain.
  const going = [...res.removed, ...res.peeled, ...res.torn, ...res.freed];
  for (const [x, y] of going) slot(x, y).querySelector('.pipo, .obj')?.animate([{ transform: 'none' }, { transform: 'translateY(-24%) scale(1.1, 0.94)', offset: 0.45 }, { transform: 'none' }], { duration: 260, delay: Math.hypot(x - cx, y - cy) * 28, easing: 'ease-out' });
  await wait(300);
  sfx.clear(res.lines, res.combo);
  // They pop one by one, in a wave from where the piece landed.
  const gum = new Set(res.gumExtra.map(([x, y]) => y * N + x)), arrow = new Set(res.arrowExtra.map(([x, y]) => y * N + x));
  const delay = (x, y) => Math.hypot(x - cx, y - cy) * 45 + (gum.has(y * N + x) ? 260 : 0) + (arrow.has(y * N + x) ? 220 : 0);
  // Endless: every pipo lets go of its points as it peels, and the stickers fly to the score.
  if (G.mode === 'endless') {
    const each = Math.max(1, Math.round(res.points / going.length));
    going.slice(0, 32).forEach(([x, y]) => setTimeout(() => { const r = slotRect(x, y); floatPts(r.left + r.width / 2, r.top + r.height * 0.3, '+' + each); }, delay(x, y) + 120));
    going.slice(0, 16).forEach(([x, y, c]) => flyMini(slotRect(x, y), $('#score'), COLORS[c.c] || '#c9c3b8', delay(x, y) + 160));
  }
  for (const [x, y] of res.removed) {
    const el = slot(x, y).querySelector('.pipo, .obj');
    if (el) popOff(el, slot(x, y), delay(x, y));
  }
  // Layered: the top sticker peels and the one underneath is already there.
  for (const [x, y] of res.peeled) {
    const s = slot(x, y), pp = s.querySelector('.pipo');
    if (!pp) continue;
    pp.querySelectorAll('.under').forEach(u => u.remove());
    s.prepend(pipoEl(G.grid[y][x]));
    popOff(pp, s, delay(x, y));
  }
  // Old stickers and crates lose one tape.
  for (const [x, y] of res.torn) setTimeout(() => { drawCell(x, y); animOnce(slot(x, y).firstChild, 'tear', 420); }, delay(x, y));
  // Crates open: the box peels and the pipo inside hops out.
  for (const [x, y] of res.freed) {
    const s = slot(x, y), box = s.querySelector('.obj');
    if (box) popOff(box, s, delay(x, y));
    const pp = pipoEl({ c: '#ff7aa8' }); pp.classList.add('happy'); s.append(pp);
    pp.animate([{ transform: 'scale(0)' }, { transform: 'translateY(-40%) scale(1.1)', offset: 0.4 }, { transform: 'translateY(-160%) scale(0.9)', opacity: 0 }], { duration: 1100, delay: delay(x, y) + 200, easing: 'ease-out', fill: 'both' }).onfinish = () => pp.remove();
  }
  // The ones left behind look surprised.
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (G.grid[y][x]) { const pp = slot(x, y).querySelector('.pipo'); if (pp) animOnce(pp, 'wow', 700); }

  // Congratulation stickers, one after another.
  const words = { 2: ['¡Doble!', 'gold'], 3: ['¡Triple!', 'hot'], 4: ['¡Bestial!', 'hot'], 5: ['¡Imposible!', 'hot'] };
  const msgs = [];
  if (res.lines >= 2) msgs.push([...words[Math.min(res.lines, 5)], res.lines >= 3]);
  if (res.combo >= 2) msgs.push([`Combo x${res.combo}`, 'cool', res.combo >= 4]);
  if (res.pure) msgs.push([res.pure > 1 ? `¡${res.pure} líneas puras!` : '¡Línea pura!', 'mint', false]);
  if (res.boardClear) msgs.push(['¡Tablero limpio!', 'gold', true]);
  if (res.holo && !isLevel()) msgs.push([`Brillo +${res.holo * 50}`, 'gold', false]);
  if (res.gumExtra.length) msgs.push([`¡Chicle! +${res.gumExtra.length}`, 'pink', false]);
  if (res.arrowLines.length) msgs.push([res.arrowLines.length > 1 ? `¡${res.arrowLines.length} flechas!` : '¡Flecha!', 'cool', false]);
  if (res.freed.length) msgs.push(['¡Rescatado!', 'mint', false]);
  msgs.forEach(([t, tone, big], k) => setTimeout(() => sticker(mx, br.top + br.height * (0.38 + k * 0.14), t, { tone, big }), k * 170));
  if (res.pure) sfx.pure();
  if (res.boardClear) {
    sfx.record();
    // Empty board: a slap on the table and a burst of sticker confetti. The tutorial builds up to its last step.
    const n = G.mode === 'tutorial' ? [16, 24, 44][G.step] : 34;
    setTimeout(() => { thump(board, n / 30); stickerBurst(mx, br.top + br.height * 0.45, n, n > 30 ? 1.3 : 1); }, 380);
  }
  await wait(260);
}
function popOff(pp, s, delay) {
  // The block swells for a blink and bursts into confetti of its own color.
  pp.style.zIndex = 5;
  const color = pp.style.getPropertyValue('--c') || '#c9c3b8';
  setTimeout(() => bits(s.getBoundingClientRect(), color), delay + 110);
  pp.animate([
    { transform: 'none', opacity: 1 },
    { transform: 'scale(1.16, 1.1)', opacity: 1, offset: 0.55 },
    { transform: 'scale(0.3)', opacity: 0 },
  ], { duration: 220, delay, easing: 'cubic-bezier(.3,.6,.4,1)', fill: 'both' }).onfinish = () => pp.remove();
}
function nudgeAround(cells) {
  const set = new Set(cells.map(([x, y]) => y * N + x));
  for (const [x, y] of cells) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const X = x + dx, Y = y + dy;
    if (X < 0 || Y < 0 || X >= N || Y >= N || set.has(Y * N + X) || !G.grid[Y][X]) continue;
    const pp = slot(X, Y).querySelector('.pipo'); if (!pp) continue;
    pp.style.setProperty('--nx', dx); pp.style.setProperty('--ny', dy);
    animOnce(pp, 'nudge', 340);
  }
}

// ---------- HUD: Mochi (or the boss) peeks over the board between two stats ----------
const peek = $('#peek');
let moodNow = '', moodTimer = 0;
function mood(m, force) {
  if (G?.boss) return;
  if (m === moodNow && !force) return;
  moodNow = m; peek.innerHTML = mascotSvg(m, 100, MO, wear());
}
// A line peeled: Mochi cheers and hops, then settles.
function cheer() {
  if (G?.boss) return;
  clearTimeout(moodTimer);
  mood('happy'); restart(peek, 'hop');
  moodTimer = setTimeout(() => { if (G && !over) { moodNow = ''; G.mode === 'endless' ? crowdUI() : bagUI(true); } }, 1300);
}
// Mochi holds up the medal the level is still worth: gold first; when it slips to silver or bronze, he flips it for the new one.
const held = $('#held');
function heldUI() {
  const on = isLevel() && !G.boss, s = on ? starsFor(G, G.def) : 0;
  held.classList.toggle('hide', !on);
  held.parentElement.classList.toggle('holds', on); // his paws are on the medal, so his arms go
  if (!on) return;
  held.style.setProperty('--paw', tint(MO, -0.12));
  const put = () => { held.querySelector('.md').innerHTML = medalSvg(s, true, 26); held.dataset.m = s; };
  if (!held.querySelector('.md')) held.innerHTML = '<i class="paw l"></i><span class="md"></span><i class="paw r"></i>';
  if (held.dataset.m === String(s)) return;
  if (!held.dataset.m || calm()) return put();
  const md = held.querySelector('.md');
  md.animate([{ transform: 'none' }, { transform: 'scaleX(0)' }], { duration: 160, easing: 'ease-in' }).onfinish = () => {
    put(); md.animate([{ transform: 'scaleX(0)' }, { transform: 'scaleX(1.15)', offset: 0.6 }, { transform: 'none' }], { duration: 300, easing: 'ease-out' });
    bits(md.getBoundingClientRect(), '#cfd6e2', 6);
  };
}
// Costumes: each notebook dresses Mochi its way, the boss as a hero; elsewhere he goes as he is.
let worn = null;
const wear = () => G?.mode === 'level' ? G.def.costume || (G.src === 'book' ? book().costume : '') || '' : '';
const statHTML = (icon, label, id) => `<div class="stat"><small>${iconSvg(icon, 22)}${label}</small><b id="${id}">0</b></div>`;
function hudSetup() {
  const L = $('#hud-l'), R = $('#hud-r');
  L.innerHTML = R.innerHTML = '';
  peek.classList.toggle('boss', !!G.boss);
  if (G.mode === 'endless') {
    L.innerHTML = statHTML('crown', 'Récord', 'best');
    R.innerHTML = statHTML('star', 'Puntos', 'score');
    R.firstChild.insertAdjacentHTML('beforeend', '<i class="combo off" id="combo"></i><i class="fuel" id="fuel"><i></i><i></i><i></i></i>');
    $('#best').textContent = best; $('#score').textContent = G.score;
  } else if (G.mode === 'tutorial') {
    R.innerHTML = '<div class="bubble" id="bubble"></div>';
  } else if (G.boss) {
    L.innerHTML = `<div class="stat wide"><small>${G.def.name}</small><span class="hp"><i id="hp"></i><b id="hp-n"></b></span></div>`;
    R.innerHTML = `<div class="stat"><small><i class="gi blob"></i>Escupe en</small><b id="turn"></b></div>`;
    peek.innerHTML = `<div class="bface" style="--c:${G.def.color}"><i class="bd"></i><i class="eye l"><i></i></i><i class="eye r"><i></i></i><i class="mo"></i></div>`;
  } else goalsSetup();
  if (!G.boss) { moodNow = ''; mood(G.mode === 'tutorial' ? 'wave' : 'idle'); }
  // A new costume (next notebook) goes on with a puff once he is back up.
  const w = wear();
  if (worn !== null && w !== worn && !G.boss) setTimeout(() => puff(peek), 650);
  worn = w;
  restart(peek, 'rise');
  // The medal comes back up with him, appearing as it rises over the edge.
  held.animate(calm() ? [{ opacity: 0 }, { opacity: 1 }] : [{ transform: 'translateY(40px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 520, delay: 120, easing: 'cubic-bezier(.2,.8,.3,1)', fill: 'backwards' });
}

// ---------- Score, combo, record ----------
function addScore() {
  const el = $('#score'); if (!el) return;
  restart(el, 'bump');
  const from = shown, to = G.score, t0 = performance.now();
  const step = t => { const k = Math.max(0, Math.min(1, (t - t0) / 450)); shown = Math.round(from + (to - from) * (1 - Math.pow(1 - k, 3))); el.textContent = shown; if (k < 1) requestAnimationFrame(step); };
  requestAnimationFrame(step);
  if (G.score > best) {
    best = G.score; localStorage.setItem('pipo-best', best); $('#best').textContent = best;
    if (!G.recorded && G.bestAtStart > 0) {
      G.recorded = true;
      setTimeout(() => { stamp(board, 'RÉCORD'); sfx.record(); haptic.record(); }, 500);
    }
  }
}
// The combo lives inside the points: a tag on its corner and three dots for the moves it has left.
function comboUI(cleared) {
  const tag = $('#combo'); if (!tag) return;
  const left = G.combo ? 3 - G.sinceClear : 0;
  [...$('#fuel').children].forEach((d, k) => d.classList.toggle('on', G.combo >= 2 && k < left));
  tag.classList.toggle('off', G.combo < 2);
  tag.textContent = `x${G.combo}`;
  if (cleared && G.combo >= 2) restart(tag, 'pop');
}

// ---------- Eyes follow the finger; pipos fidget on their own ----------
let lookAt = null, raf = 0;
function updateEyes() {
  raf = 0;
  for (const pp of document.querySelectorAll('#board .pipo')) {
    const r = pp.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    let lx = 0, ly = 0;
    if (lookAt) { const dx = lookAt.x - cx, dy = lookAt.y - cy, d = Math.hypot(dx, dy) || 1, f = Math.min(1, d / (r.width * 1.5)); lx = dx / d * f; ly = dy / d * f; }
    pp.style.setProperty('--lx', lx.toFixed(2)); pp.style.setProperty('--ly', ly.toFixed(2));
  }
}
addEventListener('pointermove', e => { lookAt = { x: e.clientX, y: drag ? e.clientY - drag.lift + drag.ph / 2 : e.clientY }; if (!raf) raf = requestAnimationFrame(updateEyes); });
setInterval(() => {
  if (drag || over || calm()) return;
  if ($('#game').classList.contains('hide')) return;
  const filled = slots.filter(s => s.querySelector('.pipo:not(.in):not(.hop)'));
  if (!filled.length) return;
  const pp = pick(filled).querySelector('.pipo');
  if (Math.random() < 0.55) animOnce(pp, 'hop', 540);
  else { pp.style.setProperty('--lx', (Math.random() * 2 - 1).toFixed(2)); pp.style.setProperty('--ly', (Math.random() * 2 - 1).toFixed(2)); }
}, 1000);

// ---------- Game ----------
function save() { if (G?.mode === 'endless' && !over) store(SAVE, { grid: G.grid, tray: G.tray, score: G.score, combo: G.combo, sinceClear: G.sinceClear, bestAtStart: G.bestAtStart, recorded: G.recorded, theme: G.theme || 0 }); }
function applyTheme(k, anim) {
  const t = THEMES[k] || THEMES[0];
  Object.assign(COLORS, t.pal);
  // Mochi's color sets the screen: each level has its own, the boss is grey-lilac, endless changes with every empty board.
  MO = G.mode === 'tutorial' ? SCREENS.home : G.boss ? SCREENS.boss : G.src === 'book' ? LEVEL_COLORS[(levelNumber(G.book, G.level) - 1) % LEVEL_COLORS.length]
    : G.src === 'figure' ? LEVEL_COLORS[(G.fig + 2) % LEVEL_COLORS.length] : isLevel() ? SCREENS.daily : t.mo;
  paint(MO);
  if (!anim) return;
  restart(board, 'newpaper');
  renderTray(false);
  if (moodNow) mood(moodNow, true);
}
// Top bar: a plain title saying where you are.
function whereUI() {
  $('#title').textContent = G.mode === 'tutorial' ? 'Tutorial' : G.src === 'book' ? `Nivel ${levelNumber(G.book, G.level)}`
    : G.src === 'daily' ? 'Reto del día' : G.src === 'figure' ? FIGURES[G.fig].name : 'Infinito';
}
function begin() {
  over = false; busy = false; shown = G.score; moodNow = '';
  clearTimeout(moodTimer);
  closeModal();
  $('#skip').classList.toggle('hide', G.mode !== 'tutorial');
  $('#restart').classList.toggle('hide', !isLevel());
  $('#pieces-left').classList.toggle('hide', !isLevel());
  applyTheme(isLevel() ? 0 : G.theme || 0);
  board.querySelectorAll('.potion').forEach(e => e.remove());
  delete held.dataset.m; held.innerHTML = '';
  show('game'); whereUI(); hudSetup(); drawBoard(true);
  if (G.mode === 'endless') comboUI(false);
  if (isLevel()) { bagUI(); setTimeout(() => restart($('#pieces-left'), 'tick'), 600); if (G.boss) bossUI(); }
}
function newGame() {
  G = { mode: 'endless', grid: Array.from({ length: N }, () => Array(N).fill(null)), tray: [], score: 0, combo: 0, sinceClear: 0, bestAtStart: best, recorded: false, theme: 0 };
  begin(); freshTray(); save();
}
function resume(s) {
  // A game saved on the old 8×8 board does not fit the new one: start fresh.
  if (s.grid?.length !== N) { localStorage.removeItem(SAVE); return newGame(); }
  G = { ...s, mode: 'endless' }; begin(); renderTray(true);
  if (isOver(G.grid, G.tray)) gameOver();
}
async function gameOver() {
  over = true; localStorage.removeItem(SAVE);
  sfx.over(); haptic.over(); mood('worried');
  scare();
  await wait(1100);
  const isRecord = G.score > 0 && G.score >= best && G.score > G.bestAtStart;
  modal({
    title: isRecord ? '¡Nuevo récord!' : 'Sin espacio', icon: isRecord ? iconSvg('crown', 76) : mascotSvg('worried', 96, MO, wear()),
    body: `<div class="big" id="over-score">0</div><p>Récord: ${best}</p>`,
    buttons: [HOME, { text: 'Otra vez', icon: 'restart', cls: 'yellow', fn: newGame, swap: true }],
  });
  // The score counts up.
  const el = $('#over-score'), t0 = performance.now(); let last = -1;
  const step = t => { const k = Math.max(0, Math.min(1, (t - t0) / 900)), v = Math.round(G.score * (1 - Math.pow(1 - k, 3))); el.textContent = v; const n = Math.floor(k * 12); if (n !== last) { last = n; sfx.count(n); } if (k < 1) requestAnimationFrame(step); else if (isRecord) { sfx.record(); haptic.record(); } };
  requestAnimationFrame(step);
}
function scare() { slots.forEach((s, k) => { const pp = s.querySelector('.pipo'); if (pp) setTimeout(() => pp.classList.add('scared'), k * 10); }); }

// ---------- Levels ----------
// A potion: cork, neck, round glass flask with its liquid (height --f) and a shine; the count in a tag.
const POTION = '<i class="cork"></i><i class="neck"></i><div class="flask"><i class="liquid"><i class="bub1"></i><i class="bub2"></i></i><i class="shine"></i></div><b></b>';
const book = () => BOOKS[G?.book || 0];
// Levels are numbered across notebooks: the home button says «Nivel 12».
const levelNumber = (b, i) => BOOKS.slice(0, b).reduce((n, bk) => n + bookLevels(bk).length, 0) + i + 1;
const doneIn = b => (progress[BOOKS[b].id] || []).filter(v => v > 0).length;
const starsIn = b => (progress[BOOKS[b].id] || []).reduce((s, v) => s + (v || 0), 0);
function nextLevel() {
  for (let b = 0; b < BOOKS.length; b++) {
    const list = progress[BOOKS[b].id] || [], i = bookLevels(BOOKS[b]).findIndex((_, k) => !(list[k] > 0));
    if (i >= 0) return { b, i, n: levelNumber(b, i) };
  }
  return null;
}
function goalIcon(g) {
  const i = document.createElement('span'); i.className = 'gi';
  if (g.kind === 'color') { i.classList.add('pp'); i.append(pipoEl({ c: g.c })); }
  else if (g.kind === 'star' && G.roll) { i.classList.add('roll'); i.innerHTML = '<em></em>'; }
  else if (g.kind === 'star') i.innerHTML = iconSvg('star', 30);
  else if (g.kind === 'lines') { i.classList.add('lines'); i.innerHTML = '<i></i><i></i><i></i>'; }
  else i.classList.add(g.kind === 'rescue' ? 'crate' : 'old');
  return i;
}
function goalsSetup() {
  // Potions are not repeated up here: the one at the end of its row already shows its color, its row and what is left.
  const list = G.goals.map((g, i) => [g, i]).filter(([g]) => g.kind !== 'boss' && g.kind !== 'potion');
  const sides = [$('#hud-l'), $('#hud-r')];
  list.forEach(([g, i], k) => {
    // Same box as the other side, so the two read as a pair; no label, the icon and the number say it.
    const el = document.createElement('div'); el.className = 'stat gl'; el.dataset.i = i;
    el.innerHTML = '<span class="gv"></span>';
    el.lastChild.append(goalIcon(g)); el.lastChild.insertAdjacentHTML('beforeend', '<b></b>');
    sides[k % 2].append(el);
  });
  // Potions stand at the end of their row; their liquid rises as the goal fills.
  G.goals.forEach((g, i) => {
    if (g.kind !== 'potion') return;
    const e = document.createElement('div'); e.className = `potion ${g.side}`; e.dataset.i = i;
    e.style.setProperty('--c', COLORS[g.c]); e.style.setProperty('--row', g.row);
    e.innerHTML = POTION; board.append(e);
    // They pop up from their base after the board's pipos, one after another.
    e.style.setProperty('--d', 520 + i * 160 + 'ms'); e.classList.add('enter');
    setTimeout(() => e.classList.remove('enter'), 1200 + i * 160);
  });
  goalsUI();
}
function goalsUI() {
  if (!isLevel()) return;
  const left = $('#hud .gi.roll em');
  if (left) { left.textContent = G.roll.left || ''; left.classList.toggle('hide', !G.roll.left); }
  G.goals.forEach((g, i) => {
    const left = g.need - g.have;
    for (const el of document.querySelectorAll(`#hud [data-i="${i}"], #board .potion[data-i="${i}"]`)) {
      const b = el.querySelector('b'), was = b.textContent;
      b.textContent = left > 0 ? left : '';
      el.classList.toggle('ok', left <= 0);
      if (el.classList.contains('potion')) el.style.setProperty('--f', Math.min(1, g.have / g.need).toFixed(2));
      if (was && was !== b.textContent) restart(el, 'gulp');
    }
  });
}
// What a move took flies up to its goal, and the count goes down as each one arrives. Returns when the last one lands.
function goalFlies(res) {
  const colored = [...res.removed, ...res.peeled].filter(([, , c]) => c.c).map(([x, y, c]) => [x, y, c.c]);
  let end = 0;
  G.goals.forEach((g, i) => {
    const el = g.kind === 'potion' ? board.querySelector(`.potion[data-i="${i}"]`) : $(`#hud [data-i="${i}"]`);
    if (!el) return;
    let src = [];
    if (g.kind === 'color') src = colored.filter(([, , c]) => c === g.c);
    if (g.kind === 'potion' && res.rowCount[g.row]) src = colored.filter(([, y, c]) => y === g.row && c === g.c);
    if (g.kind === 'old') src = res.removed.filter(([, , c]) => c.old === 0).map(([x, y]) => [x, y, '#b9bfca']);
    if (g.kind === 'rescue') src = res.freed.map(([x, y]) => [x, y, '#ef8fb0']);
    if (g.kind === 'star') src = res.removed.filter(([, , c]) => c.star).map(([x, y]) => [x, y, '#f6c445']);
    if (g.kind === 'lines') src = [...res.rows.map(r => [Math.floor(N / 2), r]), ...res.cols.map(c => [c, Math.floor(N / 2)])].map(([x, y]) => [x, y, '#f6c445']);
    const fly = src.slice(0, 12), b = el.querySelector('b'), from = +b.textContent || 0, to = Math.max(0, g.need - g.have);
    fly.forEach(([x, y, c], k) => {
      const at = 250 + k * 60;
      flyMini(slotRect(x, y), el, COLORS[c] || c, at);
      if (from > to) setTimeout(() => {
        const v = from - Math.round((from - to) * (k + 1) / fly.length);
        b.textContent = v > 0 ? v : ''; el.classList.toggle('ok', v <= 0); restart(el, 'gulp');
        if (g.kind === 'potion') el.style.setProperty('--f', (1 - Math.max(0, v) / g.need).toFixed(2));
      }, at + 600);
      end = Math.max(end, at + 650);
    });
  });
  return end;
}
// The bag of pieces sits next to the pieces. With 5 or fewer it turns red and jumps with every piece.
function bagUI(quiet) {
  const el = $('#pieces-left'), low = G.movesLeft <= 5;
  $('#moves').textContent = G.movesLeft;
  $('#moves-w').textContent = G.movesLeft === 1 ? 'pieza' : 'piezas';
  el.classList.toggle('low', low);
  if (low && !quiet) restart(el, 'tick');
  if (!G.boss && !over && moodNow !== 'happy') mood(low ? 'worried' : 'idle');
  heldUI();
}
function bossUI(anim) {
  const g = G.goals.find(g => g.kind === 'boss');
  $('#hp').style.width = (1 - g.have / g.need) * 100 + '%';
  $('#hp-n').textContent = g.need - g.have;
  const t = $('#turn'); if (t.textContent !== String(G.boss.left)) { t.textContent = G.boss.left; restart(t.closest('.stat'), 'gulp'); }
  if (anim) restart(peek, anim);
}
async function bossSpit(cells) {
  bossUI('acts');
  await wait(350);
  cells.forEach(([x, y], k) => setTimeout(() => { drawCell(x, y); animOnce(slot(x, y).firstChild, 'slap', 420); }, k * 140));
  await wait(cells.length * 140 + 300);
}
// The roll lets go of a star sticker: it flies from the goal to its cell and sticks.
async function rollFall([x, y]) {
  const from = $('#hud .gi.roll');
  goalsUI();
  if (from) { restart(from, 'spin'); flyMini(from.getBoundingClientRect(), slot(x, y), '#f6c445'); }
  await wait(560);
  drawCell(x, y, { delay: '0ms' });
}
// Every goal-based game: notebook levels, the daily challenge and the shapes.
function startPlay(def, src) {
  G = { ...levelState(def), mode: 'level', def, ...src, bestAtStart: best, recorded: true };
  begin(); freshTray();
  const intro = def.intro || (def.shape ? 'shape' : null), g = G;
  // The new mechanic is explained once the board and the pieces have come in.
  if (intro && !seen['intro-' + intro]) { markSeen('intro-' + intro); setTimeout(() => { if (G === g && !over) introCard(intro); }, 650); }
}
const startLevel = (b, i) => startPlay(bookLevels(BOOKS[b])[i], { src: 'book', book: b, level: i });
const startDaily = () => startPlay(dailyLevel(), { src: 'daily', day: dayKey() });
const startFigure = k => startPlay(figureLevel(FIGURES[k]), { src: 'figure', fig: k });
const again = () => G.src === 'book' ? startLevel(G.book, G.level) : G.src === 'daily' ? startDaily() : startFigure(G.fig);
const figOpen = k => k === 0 || figsDone.includes(FIGURES[k - 1].id);

async function winLevel() {
  over = true;
  const stars = starsFor(G, G.def), where = $('#title').textContent;
  let title = G.boss ? '¡Jefe vencido!' : '¡Nivel listo!', go = null;
  if (G.src === 'book') {
    const list = progress[book().id] ||= [];
    list[G.level] = Math.max(list[G.level] || 0, stars);
    store('pipo-progress', progress);
    const next = nextLevel();
    if (next) go = () => startLevel(next.b, next.i);
  } else if (G.src === 'daily') {
    if (!dailyDone.includes(G.day)) { dailyDone.push(G.day); store('pipo-daily', dailyDone); }
    title = '¡Reto listo!';
  } else {
    const id = FIGURES[G.fig].id;
    if (!figsDone.includes(id)) { figsDone.push(id); store('pipo-figs', figsDone); }
    title = '¡Figura lista!';
    const k = FIGURES.findIndex(f => !figsDone.includes(f.id));
    if (k >= 0) go = () => startFigure(k);
  }
  sfx.record(); haptic.record();
  if (!G.boss) mood('cheer', true);
  await wait(450);
  victory(board, title);
  await wait(2100);
  const left = G.movesLeft, box = G.src === 'daily' ? '<p>Mañana hay otra figura</p>'
    : `<div class="score-box"><small>Te ${left === 1 ? 'sobró' : 'sobraron'}</small><b id="win-left">0</b><span>${left === 1 ? 'pieza' : 'piezas'}</span></div>`;
  modal({
    title: where, cls: 'win', medals: stars,
    body: `<div class="headline">${letters(title)}</div>${box}`,
    buttons: [HOME, { icon: 'restart', cls: 'yellow', label: 'Otra vez', fn: again, swap: true },
      go ? { icon: 'play', cls: 'green', label: 'Siguiente', fn: go, swap: true } : { icon: 'home', cls: 'green', label: 'Listo', fn: goHome }],
  });
  countUp($('#win-left'), left, 1500);
}
// The win card's headline, one letter each so they drop in one after another.
const letters = t => [...t].map((ch, k) => `<span style="--k:${k}">${ch === ' ' ? '&nbsp;' : ch}</span>`).join('');
function countUp(el, to, delay = 0) {
  if (!el) return;
  setTimeout(() => {
    const t0 = performance.now();
    const step = t => { const k = Math.min(1, (t - t0) / 600); el.textContent = Math.round(to * (1 - Math.pow(1 - k, 3))); if (k < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  }, delay);
}
// What was missing, in numbers: «¡Te faltaron 2 rojos!».
const NAMES = { r: ['rojo', 'rojos'], o: ['naranja', 'naranjas'], y: ['amarillo', 'amarillos'], g: ['verde', 'verdes'], b: ['azul', 'azules'] };
function missing() {
  const g = G.goals.find(g => g.have < g.need); if (!g) return 'Te faltó poquito';
  const n = g.need - g.have, one = n === 1;
  if (g.kind === 'boss') return `A ${G.def.name} le quedaba ${n} de vida`;
  const what = g.kind === 'color' || g.kind === 'potion' ? NAMES[g.c][one ? 0 : 1] + (g.kind === 'potion' ? ' en la pócima' : '')
    : g.kind === 'old' ? (one ? 'sticker viejo' : 'stickers viejos') : g.kind === 'rescue' ? (one ? 'caja' : 'cajas')
    : g.kind === 'star' ? (one ? 'estrella' : 'estrellas') : (one ? 'línea' : 'líneas');
  return `¡Te ${one ? 'faltó' : 'faltaron'} ${n} ${what}!`;
}
async function loseLevel(why) {
  over = true;
  sfx.over(); haptic.over(); mood('worried', true);
  scare();
  await wait(1000);
  modal({ title: why, icon: mascotSvg('worried', 96, MO, wear()), body: `<p>${missing()}</p>`, buttons: [HOME, { text: 'Otra vez', icon: 'restart', cls: 'yellow', fn: again, swap: true }] });
}
// Modal: a title bar in this screen's deeper tone (with a close cross only when it can be closed), then an icon or medals, the text and the buttons.
// A button: { text?, icon?, cls, fn, label?, swap? }. Only an icon makes it a square button. swap: the screen changes with the level-change animation.
const HOME = { icon: 'home', cls: 'blue', label: 'Inicio', fn: () => goHome() };
let closable = false;
function modal({ title, close = false, icon = '', medals = null, body = '', buttons = [], cls = '' }) {
  const card = $('#card');
  closing?.cancel(); closing = null;
  closable = close;
  card.getAnimations().forEach(a => a.cancel());
  card.className = 'card ' + cls;
  card.innerHTML = `<div class="bar"><span>${title}</span>${close ? `<button class="x" aria-label="Cerrar">${iconSvg('x', 22)}</button>` : ''}</div><div class="body">`
    + (icon ? `<div class="icon-big">${icon}</div>` : '')
    // Only the medal that was won, big, over a cloud of colored squares.
    + (medals ? `<div class="medals">${squareField(Object.values(COLORS), 30, 62, 148, 1.35, 0.62, 0.42, [8, 18])}<i class="won on" style="--d:420ms">${medalSvg(medals, true, 80)}</i></div>` : '')
    + body + (buttons.length ? '<div class="btns"></div>' : '') + '</div>';
  card.querySelector('.x')?.addEventListener('click', () => { tap(); closeModal(true); });
  for (const o of buttons) {
    const b = document.createElement('button');
    b.className = `btn ${o.cls}` + (o.text ? '' : ' sq');
    b.innerHTML = (o.icon ? iconSvg(o.icon, o.text ? 26 : 32) : '') + (o.text ? `<span>${o.text}</span>` : '');
    if (!o.text) b.setAttribute('aria-label', o.label);
    b.onclick = () => { tap(); if (o.swap) swapTo(o.fn); else { closeModal(true); o.fn(); } };
    card.querySelector('.btns').append(b);
  }
  $('#overlay').classList.remove('hide');
  restart(card, 'in');
  // The medal lands with a tick and a pinch of confetti of its metal.
  if (medals) setTimeout(() => {
    sfx.count(medals * 3); haptic.snap();
    const m = card.querySelector('.won'); if (m) bits(m.getBoundingClientRect(), ['#e59a62', '#cfd6e2', '#f6c445'][medals - 1], 12);
  }, 900);
}
// Changing level: the card drops away, the sides slide out, Mochi ducks with his medal, the board and the tray empty (the tray itself stays);
// then the new level comes in with its own color (see begin) and, if it has one, its new-mechanic card.
let swapping = false;
async function swapTo(start) {
  if (swapping) return;
  swapping = true; busy = true; stopHint();
  const card = $('#card'), ease = { easing: 'cubic-bezier(.5,0,.75,0)', fill: 'forwards' };
  if (!$('#overlay').classList.contains('hide')) {
    await card.animate([{ transform: 'none', opacity: 1 }, { transform: 'translateY(70px) scale(0.85)', opacity: 0 }], { duration: 260, ...ease }).finished;
    closeModal();
  }
  const outs = [
    $('#hud-l').animate([{ transform: 'none', opacity: 1 }, { transform: 'translateX(-70px)', opacity: 0 }], { duration: 320, ...ease }),
    $('#hud-r').animate([{ transform: 'none', opacity: 1 }, { transform: 'translateX(70px)', opacity: 0 }], { duration: 320, ...ease }),
    $('#pieces-left').animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200, fill: 'forwards' }),
  ];
  if (peek.firstElementChild) outs.push(peek.firstElementChild.animate([{ transform: 'none' }, { transform: 'translateY(90px)' }], { duration: 340, ...ease }));
  // The medal is not cut by the board's edge like him, so it fades as it goes down.
  if (held.firstChild) outs.push(held.animate([{ transform: 'none', opacity: 1 }, { transform: 'translateY(40px)', opacity: 0 }], { duration: 300, ...ease }));
  slots.forEach((s, k) => { const el = s.querySelector('.pipo, .obj'); if (el) outs.push(el.animate([{ transform: 'none', opacity: 1 }, { transform: 'scale(0)', opacity: 0 }], { duration: 220, delay: ((k % N) + Math.floor(k / N)) * 14, ...ease })); });
  // The tray stays; only its pipos shrink away into their squares, like the board's.
  $('#tray').querySelectorAll('.pipo').forEach((el, k) => outs.push(el.animate([{ transform: 'none', opacity: 1 }, { transform: 'scale(0)', opacity: 0 }], { duration: 220, delay: k * 20, ...ease })));
  board.querySelectorAll('.potion').forEach(j => outs.push(j.animate([{ opacity: 1 }, { opacity: 0, transform: 'scale(0.6)' }], { duration: 220, fill: 'forwards' })));
  await wait(560);
  outs.forEach(a => a.cancel());
  card.getAnimations().forEach(a => a.cancel());
  // The new level's colors fade in rather than switch at once.
  document.documentElement.classList.add('recolor');
  setTimeout(() => document.documentElement.classList.remove('recolor'), 600);
  start();
  const ins = { duration: 460, delay: 180, easing: 'cubic-bezier(0.34, 1.56, 0.64, 1)', fill: 'backwards' };
  $('#hud-l').animate([{ transform: 'translateX(-70px)', opacity: 0 }, { transform: 'none', opacity: 1 }], ins);
  $('#hud-r').animate([{ transform: 'translateX(70px)', opacity: 0 }, { transform: 'none', opacity: 1 }], ins);
  swapping = false;
}
// soft: the card drops a little and shrinks while the shade fades; otherwise it goes at once (a new screen is coming).
let closing = null;
function closeModal(soft = false) {
  const ov = $('#overlay'), card = $('#card');
  closable = false;
  if (!soft || calm() || ov.classList.contains('hide')) {
    closing?.cancel(); closing = null;
    card.getAnimations().forEach(a => a.cancel()); ov.classList.add('hide'); return;
  }
  card.animate([{ transform: 'none', opacity: 1 }, { transform: 'translateY(40px) scale(0.88)', opacity: 0 }], { duration: 220, easing: 'cubic-bezier(.5,0,.75,0)', fill: 'forwards' });
  const a = closing = ov.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 260, easing: 'ease-in', fill: 'forwards' });
  a.onfinish = () => { if (closing !== a) return; closing = null; ov.classList.add('hide'); a.cancel(); card.getAnimations().forEach(x => x.cancel()); };
}
$('#overlay').addEventListener('click', e => { if (closable && e.target === e.currentTarget) { tap(); closeModal(true); } });

// ---------- Tutorial ----------
// Three guided moves on a sample board. The piece only goes into its hole, so nobody gets stuck; it can be skipped.
const TUTORIAL = [
  { text: '¡Llévalo al hueco!', at: [5, 8], piece: { shape: [[0, 0]], c: 'b' },
    board: ['.........', '.........', '.........', '.........', '.........', '.........', '.........', '.........', 'gyrbo.ryg'] },
  { text: 'También en columna', at: [3, 0], piece: { shape: [[0, 0], [0, 1]], c: 'r' },
    board: ['.........', '.........', '...g.....', '...y.....', '...o.....', '...b.....', '...g.....', '...y.....', '...r.....'] },
  { text: 'Fila y columna a la vez', at: [5, 8], piece: { shape: [[0, 0]], c: 'y' },
    board: ['.....r...', '.....b...', '.....g...', '.....o...', '.....y...', '.....r...', '.....b...', '.....g...', 'gobrg.ogb'] },
];
let hint = null;

function startTutorial(step = 0) {
  const t = TUTORIAL[step];
  G = { ...levelState({ moves: 99, board: t.board, goals: [] }), mode: 'tutorial', step, at: t.at, bestAtStart: best, recorded: true };
  G.tray = [null, { ...t.piece, cells: t.piece.shape.map(() => ({ c: t.piece.c })) }, null];
  begin(); renderTray(true);
  if (step > 0) mood('idle', true);
  say(t.text);
  setTimeout(pawHint, 700);
}
// Mochi says it in a bubble: the old line peels off, the new one slaps on.
function say(text, good = false) {
  const el = $('#bubble'); if (!el) return;
  const put = () => { el.classList.remove('off'); el.classList.toggle('good', good); el.textContent = text; restart(el, 'pop'); };
  if (el.textContent) { el.classList.add('off'); setTimeout(put, 240); } else put();
}
async function tutorialNext() {
  stopHint();
  const last = G.step === TUTORIAL.length - 1;
  say(last ? '¡Lo lograste!' : ['¡Muy bien!', '¡Eso!'][G.step], true);
  mood(last ? 'cheer' : 'happy', true); restart(peek, 'hop');
  if (!last) {
    await wait(1300);
    // Same change as between levels: everything goes out and the next step comes in.
    if (G?.mode === 'tutorial') { const next = G.step + 1; swapTo(() => startTutorial(next)); }
    return;
  }
  // The end: a small card saying that's all, and on to level 1.
  markSeen('tutorial');
  $('#skip').classList.add('hide');
  await wait(1100);
  modal({ title: '¡Eso es todo!', icon: medalSvg(3, true, 76), body: '<p class="intro-txt">Llena filas o columnas para despegar a los pipos. Ya estás listo.</p>',
    buttons: [{ text: 'Jugar el Nivel 1', icon: 'play', cls: 'go', fn: endTutorial, swap: true }] });
}
function endTutorial() { stopHint(); markSeen('tutorial'); startLevel(0, 0); }
$('#skip').onclick = () => { if (busy) return; tap(); swapTo(endTutorial); };
// A pointing hand carries the piece from the tray to its hole, over and over, until the player grabs it.
// A dotted trail shows the way and the hole glows when the hand gets there.
function pawHint() {
  stopHint();
  if (G?.mode !== 'tutorial' || over) return;
  const k = G.tray.findIndex(Boolean); if (k < 0) return;
  const p = G.tray[k], [x, y] = G.at, [w, h] = dims(p.shape);
  const a = pieceEl(k).getBoundingClientRect(), b = slotRect(x, y), e = slotRect(x + w - 1, y + h - 1);
  const ax = a.left + a.width / 2, ay = a.top + a.height / 2, bx = (b.left + e.right) / 2, by = (b.top + e.bottom) / 2;
  const layer = document.createElement('div'); layer.className = 'guide'; document.body.append(layer);
  for (let t = 1; t < 9; t++) {
    const d = document.createElement('i'); d.className = 'trail';
    d.style.left = ax + (bx - ax) * t / 9 + 'px'; d.style.top = ay + (by - ay) * t / 9 + 'px'; d.style.animationDelay = t * 60 + 'ms';
    layer.append(d);
  }
  const paw = document.createElement('div'); paw.className = 'hand-guide';
  const carry = document.createElement('div'); carry.className = 'carry';
  carry.style.gridTemplateColumns = `repeat(${w}, ${CELL * 0.8}px)`;
  p.shape.forEach(([cx, cy]) => { const c = document.createElement('div'); c.className = 'cell'; c.style.gridColumn = cx + 1; c.style.gridRow = cy + 1; c.style.width = c.style.height = c.style.fontSize = CELL * 0.8 + 'px'; c.append(pipoEl(p.c)); carry.append(c); });
  paw.append(carry); paw.insertAdjacentHTML('beforeend', handSvg(64));
  layer.append(paw);
  for (const [sx, sy] of p.shape) slot(x + sx, y + sy).classList.add('target');
  const from = `${ax}px ${ay}px`, to = `${bx}px ${by}px`;
  hint = { layer, cells: p.shape.map(([sx, sy]) => slot(x + sx, y + sy)) };
  if (calm()) { paw.style.translate = to; paw.style.opacity = 1; return; }
  const loop = () => {
    if (!hint || hint.layer !== layer) return;
    paw.animate([
      { translate: from, scale: 1, opacity: 0 }, { translate: from, scale: 1, opacity: 1, offset: 0.1 },
      { translate: from, scale: 0.88, offset: 0.18 }, { translate: to, scale: 0.88, offset: 0.62 },
      { translate: to, scale: 1, opacity: 1, offset: 0.72 }, { translate: to, scale: 1, opacity: 0, offset: 0.86 }, { translate: to, opacity: 0 },
    ], { duration: 2800, easing: 'ease-in-out' }).onfinish = loop;
    carry.animate([{ opacity: 0 }, { opacity: 0, offset: 0.16 }, { opacity: 1, offset: 0.2 }, { opacity: 1, offset: 0.62 }, { opacity: 0, offset: 0.66 }, { opacity: 0 }], { duration: 2800 });
  };
  loop();
}
function stopHint() { if (!hint) return; hint.layer.remove(); hint.cells.forEach(s => s.classList.remove('target')); hint = null; }
// Card that explains a mechanic the first time it shows up. [title, text, sample cells]
const INTROS = {
  color: ['Junta pipos', 'Despega pipos del color que pide la meta de arriba. Ojo: tus piezas se acaban; arriba de ellas ves cuántas te quedan.', [{ c: 'r' }, { c: 'r' }, { c: 'r' }]],
  potion: ['Pócimas', 'Están al final de una fila. Se llenan con los pipos de su color que despegues en esa fila.', 'potion'],
  old: ['Stickers viejos', 'Tienen 2 cintas. Cada línea que los toca arranca una; con la última se despegan.', [{ old: 2 }, { old: 1 }]],
  layers: ['Doble capa', 'Debajo hay otro sticker. Cada línea despega solo el de arriba.', [{ c: 'b', layers: ['y'] }, { c: 'r', layers: ['g', 'o'] }]],
  rescue: ['Rescate', 'Alguien está atrapado en la caja. Dos líneas le quitan las cintas y sale.', [{ crate: 2 }, { crate: 1 }]],
  gum: ['Chicle', 'Al despegarse se lleva a sus vecinos de su mismo color.', [{ c: 'g' }, { c: 'g', gum: true }, { c: 'g' }]],
  boss: ['Jefe', 'Cada pocos turnos escupe grumos al tablero. Despega pipos para bajarle la vida.', [{ blob: true }, { blob: true }]],
  star: ['Estrellas', 'Despega los pipos con estrella. También llegan dentro de tus piezas.', [{ c: 'b', star: true }, { c: 'y', star: true }]],
  arrow: ['Flechas', 'Al despegarse, la de lados se lleva toda su fila y la de arriba y abajo, toda su columna.', [{ c: 'o', arrow: 'h' }, { c: 'b', arrow: 'v' }]],
  roll: ['Rollo de stickers', 'Cada pieza que pones suelta una estrella del rollo. Despégalas todas.', [{ c: 'g', star: true }, { c: 'r', star: true }, { c: 'y', star: true }]],
  shape: ['Tablero con figura', 'Los huecos de afuera no cuentan: una fila se despega cuando sus casillas están llenas.', null],
};
function introCard(key) {
  const [title, text, cells] = INTROS[key];
  // No close cross: «Entendido» is the way out. The bar has the level's color.
  modal({ title, body: `<div class="intro-art"></div><p class="intro-txt">${text}</p>`, buttons: [{ text: 'Entendido', cls: 'go', fn: () => {} }] });
  const art = $('.intro-art');
  // The potion: a big one, half full, bubbling.
  if (cells === 'potion') {
    art.innerHTML = `<div class="potion xl" style="--c:${COLORS.r};--f:0.5">${POTION}</div>`;
    art.querySelector('b').textContent = 4;
    return;
  }
  if (!cells) { art.innerHTML = shapeMini(SHAPES[G.def.shape] || G.def.board, 12, 'color'); return; }
  cells.forEach((c, k) => { const s = document.createElement('div'); s.className = 'intro-cell'; const pp = pipoEl(c); s.append(pp); art.append(s); pp.style.animationDelay = k * 120 + 'ms'; pp.classList.add('in'); });
}

// ---------- Settings: a modal with two rows; wiping asks right there, inside the same modal ----------
function showSettings() {
  modal({ title: 'Ajustes', close: true, cls: 'settings', body: `
    <button class="set-row" id="set-tutorial" style="--b:var(--blue);--bd:var(--blue-d)"><span class="ri">${iconSvg('help', 28)}</span><span><b>Cómo se juega</b><small>Repite el tutorial</small></span></button>
    <button class="set-row" id="set-reset" style="--b:var(--red);--bd:var(--red-d)"><span class="ri">${iconSvg('trash', 26)}</span><span><b>Empezar de cero</b><small>Borra niveles, récord y figuras</small></span></button>
    <div class="set-confirm" id="set-confirm"><p>Esto no se puede deshacer.</p><div class="btns"><button class="btn grey" id="set-cancel">Cancelar</button><button class="btn red" id="set-wipe">Borrar todo</button></div></div>` });
  $('#set-tutorial').onclick = () => {
    tap(); closeModal();
    for (const k of Object.keys(seen)) delete seen[k];
    localStorage.removeItem('pipo-seen');
    startTutorial();
  };
  $('#set-reset').onclick = () => { tap(); $('#set-confirm').classList.add('on'); restart($('#set-confirm'), 'hop-in'); };
  $('#set-cancel').onclick = () => { tap(); $('#set-confirm').classList.remove('on'); };
  $('#set-wipe').onclick = () => {
    for (const k of ['pipo-save', 'pipo-best', 'pipo-progress', 'pipo-seen', 'pipo-daily', 'pipo-figs']) localStorage.removeItem(k);
    location.reload();
  };
}

// ---------- Daily challenge ----------
const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
function showDaily() {
  G = null; paint(SCREENS.daily);
  const now = new Date(), today = dayKey(now), won = dailyDone.includes(today);
  const monday = new Date(now); monday.setDate(now.getDate() - (now.getDay() + 6) % 7);
  $('#week').innerHTML = ['L', 'M', 'M', 'J', 'V', 'S', 'D'].map((d, k) => {
    const day = new Date(monday); day.setDate(monday.getDate() + k);
    const key = dayKey(day), done = dailyDone.includes(key), isToday = key === today;
    const inner = done ? shapeMini(SHAPES[dailyLevel(day).shape], 2.4, '#ef8fb0') : isToday ? `<b>${day.getDate()}</b>` : '';
    return `<div class="day ${done ? 'done' : ''} ${isToday ? 'now' : ''}"><i>${inner}</i>${d}</div>`;
  }).join('');
  const lvl = dailyLevel(now);
  $('#today').innerHTML = `<div class="ttl">Hoy: ${lvl.name.toLowerCase()}</div>${shapeMini(SHAPES[lvl.shape], 17, won ? 'color' : '#e2e6ee')}`
    + (won ? `<div class="btn off">Vuelve mañana</div>` : '<button class="btn go" id="daily-go">Jugar</button>');
  $('#daily-go')?.addEventListener('click', () => { tap(); startDaily(); });
  const month = dailyDone.filter(k => k.startsWith(today.slice(0, 7))).length;
  $('#month').innerHTML = `<span>${MONTHS[now.getMonth()]}</span><b>${month} ${month === 1 ? 'reto' : 'retos'}</b>`;
  show('daily');
}

// ---------- Shapes collection ----------
function showFigs() {
  G = null; paint(SCREENS.daily);
  const grid = $('#fig-grid'); grid.innerHTML = '';
  FIGURES.forEach((f, k) => {
    const done = figsDone.includes(f.id), open = figOpen(k);
    const el = document.createElement('button');
    el.className = 'fig ' + (done ? 'done' : open ? 'open' : 'lock');
    el.innerHTML = `<span class="fr">${shapeMini(SHAPES[f.id], 8, done ? 'color' : open ? '#d5dae3' : '#fff')}${open || done ? '' : `<span class="lock-ic">${iconSvg('lock', 30)}</span>`}</span><b>${open || done ? f.name : '???'}</b>`;
    el.onclick = () => { if (!open) return nope(el.querySelector('.fr'), `Primero ${FIGURES[k - 1].name.toLowerCase()}`); tap(); startFigure(k); };
    grid.append(el);
  });
  show('figs');
}

paint(SCREENS.home, HOME_BG); homeUI();
// Home builds itself on load, once the fonts and the logo's picture are in (or after a moment): the loading bar fills up and fades, then the
// intro. A new player gets only «Jugar», which leads into the tutorial and then level 1.
Promise.race([Promise.all([document.fonts.load('40px "Lilita One"'), document.fonts.load('800 20px "Baloo 2"'), $('#logo .sign').decode()]), wait(1500)]).catch(() => {}).then(async () => {
  const loader = $('#loader'), bar = loader.firstElementChild, from = getComputedStyle(bar).width;
  bar.style.animation = 'none';
  await bar.animate({ width: [from, '100%'] }, { duration: 240, easing: 'ease-out', fill: 'forwards' }).finished;
  await loader.animate({ opacity: [1, 0] }, { duration: 200, delay: 80, fill: 'forwards' }).finished;
  loader.remove(); homeIntro(0);
});
// Installed on the phone it also plays offline (sw.js). Browsers only allow it over https or on localhost.
if ('serviceWorker' in navigator && isSecureContext) navigator.serviceWorker.register('sw.js').catch(() => {});
