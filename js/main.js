// Screens: home, daily challenge, shapes, game (endless, level, tutorial), end cards. Rules live in engine.js.
import { N, isHole, filledCount, dims, fits, fullLines, lineCells, play, newTray, fitsAnywhere, isOver, scoreGoals, goalsDone, levelState, bossTurn, rollDrop, starsFor, medalLeft } from './engine.js';
import { BOOKS, bookLevels, SHAPES, dailyLevel, dayKey } from './levels.js';
import { sfx, audio, sticker, floatPts, restart, flyMini, stamp, victory, burstWith, bits, puff, squareField } from './fx.js';
import * as stage from './stage.js';
import { haptic } from './haptics.js';
import { mascotSvg, iconSvg, logoSvg, handSvg, medalSvg, tabSvg, tint } from './art.js';

// White icons go wherever the markup asks for one.
for (const el of document.querySelectorAll('[data-icon]')) el.innerHTML = iconSvg(el.dataset.icon, +(el.dataset.size || 48));

const $ = s => document.querySelector(s);
const wait = ms => new Promise(r => setTimeout(r, ms));
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const EASE_OUT = 'cubic-bezier(0.23, 1, 0.32, 1)', EASE_IN = 'cubic-bezier(0.5, 0, 0.75, 0)';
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
// White text must read on the screen's panels and ribbons: their tone is darkened just enough for it (contrast 3.2:1,
// what large bold text needs), so each screen keeps its own color.
const lum = hex => { const n = parseInt(hex.slice(1), 16); return [16, 8, 0].reduce((sum, sh, i) => { const c = ((n >> sh) & 255) / 255; return sum + [0.2126, 0.7152, 0.0722][i] * (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4); }, 0); };
const mixHex = (a, b, t) => { const A = parseInt(a.slice(1), 16), B = parseInt(b.slice(1), 16); return '#' + [16, 8, 0].map(sh => Math.round(((A >> sh) & 255) * t + ((B >> sh) & 255) * (1 - t)).toString(16).padStart(2, '0')).join(''); };
function forWhite(hex, ratio = 3.2) { let c = hex, k = 0; while (1.05 / (lum(c) + 0.05) < ratio && k < 0.8) { k += 0.02; c = tint(hex, -k); } return c; }
function paint(mo, bg = tint(mo, 0.45)) {
  const deep = tint(mo, -0.35);
  colorsBefore = colors;
  colors = { '--mo': mo, '--bg': bg, '--deep': deep, '--panel': forWhite(mixHex(deep, bg, 0.3)), '--rib': forWhite(mo) };
  for (const k in colors) document.documentElement.style.setProperty(k, colors[k]);
  document.querySelector('meta[name="theme-color"]').content = bg;
}
const COLORS = { ...THEMES[0].pal };
stage.usePalette(COLORS);
// The confetti over the board goes on its canvas too.
burstWith(stage.burst);
const BASE = { ...THEMES[0].pal };
const ENDLESS_STICKERS = { arrow: 0.04 };
let CELL = 40;
const TRAY = { pc: 30 };
const GAP = 3;

// ---------- Pipo ----------
// As a page element: the few outside the board (goal icons, mechanic cards, the tutorial's hand). The board's are on the canvas.
function pipoEl(cell) {
  if (typeof cell === 'string') cell = { c: cell };
  stage.dress(cell);
  // Taped: a pipo stuck down with strips of tape (one per line it still needs), in a faded color of its own.
  if (cell.old) {
    const p = pipoEl({ c: cell.shade, face: cell.face });
    p.classList.add('taped');
    p.style.setProperty('--c', `color-mix(in srgb, ${COLORS[cell.shade]} 40%, #b9bfca)`);
    p.insertAdjacentHTML('beforeend', '<i class="tape a"></i>' + (cell.old > 1 ? '<i class="tape b"></i>' : ''));
    return p;
  }
  if (cell.crate || cell.blob) {
    const o = document.createElement('div');
    o.className = 'obj ' + (cell.blob ? 'blob' : 'crate');
    return o;
  }
  const p = document.createElement('div'); p.className = 'pipo';
  if (cell.face) p.classList.add(cell.face);
  p.style.setProperty('--c', COLORS[cell.c] || cell.c);
  p.style.setProperty('--bd', (Math.random() * 3).toFixed(2) + 's');
  let html = '';
  // Layered: the deeper sticker peeks out further.
  if (cell.layers) { p.classList.add('layered'); cell.layers.forEach((c, k) => { html = `<i class="under${k ? ' u2' : ''}" style="--uc:${COLORS[c]}"></i>` + html; }); }
  html += '<i class="bd"></i><i class="bl l"></i><i class="bl r"></i><i class="eye l"><i></i></i><i class="eye r"><i></i></i><i class="mo"></i>';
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
  // Only a scale: a filter on a whole screen is a full-screen layer of its own, too heavy for the phone.
  if (!calm) under.animate({ transform: back ? ['scale(0.96)', 'none'] : ['none', 'scale(0.96)'] }, { duration: back ? 380 : 460, easing: 'ease-out' });
  anim.onfinish = () => {
    for (const s of [from, to]) { s.getAnimations().forEach(a => a.cancel()); s.classList.remove('moving'); s.removeAttribute('style'); }
    from.classList.add('hide');
  };
}

// Home: the logo with Mochi peeking behind it; tapping him makes him hop.
// Every time home shows it builds itself, short and quick: two strips of tape, the sign stuck on from the front, Mochi
// rising from behind it and waving while the buttons grow in from behind. Home never just appears.
function homeIntro(delay = 0) {
  const svg = $('#logo svg'), sign = $('#logo .sign');
  const at = (el, frames, ms, t, easing = 'cubic-bezier(0.23, 1, 0.32, 1)') => el.animate(frames, { fill: 'both', duration: ms, delay: delay + t, easing });
  const items = menuItems().filter(el => !el.closest('.hide'));
  const anims = calm()
    ? [$('#logo'), ...items].map((el, k) => at(el, { opacity: [0, 1] }, 260, k * 30, 'ease'))
    : [
      ...[...svg.querySelectorAll('.tape')].map((el, k) => at(el, { transform: ['scaleX(0)', 'scaleX(1.06)', 'none'], opacity: [0, 1, 1] }, 240, k * 100)),
      at(sign, { transform: ['scale(1.9)', 'scale(0.93)', 'scale(1.02)', 'none'], opacity: [0, 1, 1, 1], offset: [0, 0.55, 0.8, 1] }, 460, 280),
      at(svg.querySelector('.rise'), { transform: ['translateY(92px)', 'translateY(92px)', 'translateY(-8px)', 'none'], opacity: [0, 1, 1, 1], offset: [0, 0.01, 0.7, 1] }, 500, 640),
      ...items.map((el, k) => at(el, { transform: ['scale(0.4)', 'none'], opacity: [0, 1] }, 380, 720 + k * 50, 'cubic-bezier(0.34, 1.56, 0.64, 1)')),
    ];
  // The record counts up from zero as its tile grows in.
  if (best && !calm()) { $('#home-best').textContent = 0; countUp($('#home-best'), best, delay + 820, short); }
  // Hidden until now so nothing flashes on load; the animations hold everything hidden until its turn.
  document.documentElement.classList.remove('boot');
  // Once everything is in place the animations let go, so the usual ones (bob, hop) carry on.
  Promise.all(anims.map(a => a.finished)).then(() => anims.forEach(a => a.cancel())).catch(() => {});
}
// A new player has only «Jugar» (it opens the tutorial, then level 1). Once a level has been started, the record, the
// other modes and settings join it.
const fresh = () => !seen.tutorial && !localStorage.getItem('pipo-progress') && !localStorage.getItem(SAVE);
const menuItems = () => [$('#next'), ...$('#home .modes').children, $('#gear')];
$('#logo').addEventListener('pointerdown', () => { audio(); sfx.pick(); haptic.pick(); animOnce($('#logo'), 'hi', 540); });

function homeUI() {
  // At home Mochi is plain; costumes are only for the levels.
  $('#logo').innerHTML = logoSvg(SCREENS.home);
  // The record belongs to endless, so it lives on its tile (once there is one).
  $('#home-best').textContent = short(best);
  $('#home-rec').classList.toggle('hide', !best);
  const next = nextLevel();
  $('#next-label').textContent = next ? `Nivel ${next.n}` : 'Infinito';
  $('#play b').textContent = localStorage.getItem(SAVE) ? 'Seguir' : 'Infinito';
  $('#daily-ic').innerHTML = iconSvg('cal', 42);
  $('#daily-ok').classList.toggle('hide', !dailyDone.includes(dayKey()));
  for (const el of [$('#home .modes'), $('#gear')]) el.classList.toggle('hide', fresh());
}
function goHome() { G = null; stopHint(); peeling?.remove(); peeling = null; paint(SCREENS.home, HOME_BG); show('home'); homeUI(); homeIntro(250); }
$('#play').onclick = () => { tap(); const s = localStorage.getItem(SAVE); s ? resume(JSON.parse(s)) : newGame(); };
$('#next').onclick = () => { tap(); if (fresh()) return startTutorial(); const n = nextLevel(); n ? startLevel(n.b, n.i) : newGame(); };
$('#daily-btn').onclick = () => { tap(); showDaily(); };
$('#gear').onclick = () => { tap(); showSettings(); };
$('#to-home').onclick = () => {
  if (busy) return;
  tap(); save();
  goHome();
};
// Restart asks first: a stray tap must not throw away a level in progress.
$('#restart').onclick = () => {
  if (busy || drag) return;
  tap();
  modal({ title: '¿Empezar otra vez?', close: true, icon: mascotSvg('worried', 96, MO, wear()), body: '<p>Se borra lo que llevas en este nivel.</p>',
    buttons: [{ text: 'Seguir', cls: 'grey', fn: () => {} }, { text: 'Otra vez', cls: 'red', fn: again, swap: 'same' }] });
};
$('#daily-back').onclick = () => { tap(); goHome(); };
const isLevel = () => G?.mode === 'level';

// ---------- Size ----------
// A phone on its side plays in two columns (the same condition is in game.css).
const sideways = matchMedia('(orientation: landscape) and (max-height: 560px)');
function fit() {
  const cs = getComputedStyle($('#game')), safe = parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom);
  // The board's width is N cells, the gaps and its 9px padding. Tabs overlap the first cell of their line a little and
  // stick out OUT (TAB of a cell, less the padding) on the sides (8px clear of the screen's edge) and above and below.
  // Both rooms are kept in every game, so the board is the same size and in the same place in every level. (The top bar,
  // the sticker and the tray all take the board's width.)
  const fixed = (N - 1) * GAP + 18, TAB = 0.64, out = c => Math.max(10, Math.round(TAB * c - 9));
  let byW, byH;
  if (sideways.matches) {
    // Board on the left, the title, the sticker and the tray just as wide on the right.
    const w = innerWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    byW = ((w - 28) / 2 - (N - 1) * GAP - 16) / (N + 2 * TAB);
    byH = (innerHeight - safe - fixed + 18) / (N + 2 * TAB);
  } else {
    // The height leaves room for the top bar (56), the sticker (60 and its air), the tray (about 3.3 cells) and the tab rooms.
    byH = (innerHeight - safe - 56 - 72 - fixed - 24 + 22) / (N + 3.3 + 2 * TAB);
    byW = (Math.min(innerWidth, 540) - (N - 1) * GAP - 16) / (N + 2 * TAB);
  }
  CELL = Math.max(sideways.matches ? 18 : 22, Math.floor(Math.min(byW, byH, 50)));
  // The tray is exactly as wide as the board: three areas of 5×5 squares (smaller, so every piece fits on its squares).
  const bw = N * CELL + (N - 1) * GAP + 18;
  TRAY.pc = Math.floor((bw - 16 - 12 - 3 * 8) / 15);
  const root = document.documentElement.style;
  root.setProperty('--bw', bw + 'px');
  root.setProperty('--cell', CELL + 'px');
  root.setProperty('--pc', TRAY.pc + 'px');
  root.setProperty('--tabroom', out(CELL) + 3 + 'px');
  // The air kept between the sticker, the board and the tray: less than a tab sticks out; a tab may lie over their edge.
  root.setProperty('--tabgap', Math.max(6, out(CELL) - 7) + 'px');
  stage.layout({ cell: CELL, gap: GAP, pc: TRAY.pc });
}
// Turning the phone: size the board again once the new layout is in.
const refit = () => requestAnimationFrame(() => { if (!$('#game').classList.contains('hide')) fit(); });
addEventListener('resize', refit);
sideways.addEventListener('change', refit);

// ---------- Board ----------
// The board is drawn on the canvas (stage.js); the page keeps its empty slots for the layout and to be measured.
const board = $('#board');
const slots = [];
for (let i = 0; i < N * N; i++) { const s = document.createElement('div'); s.className = 'slot'; board.append(s); slots.push(s); }
const slot = (x, y) => slots[y * N + x];
const slotRect = (x, y) => slot(x, y).getBoundingClientRect();
const room = () => G.grid.flat().filter(c => !isHole(c)).length;
// how: { born, delay } pops it out of its square, surprised (same entrance as the tray); { move, delay } plays a move (in, slap, tear).
function drawCell(x, y, how) { const cell = G.grid[y][x]; stage.put(x, y, isHole(cell) ? null : cell, how); }
function drawBoard(enter) {
  stage.setVoids(G.grid.flat().map(isHole));
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) drawCell(x, y, enter && G.grid[y][x] ? { born: true, delay: 80 + (x + y) * 30 } : null);
  crowdUI();
}
function crowdUI() {
  const crowded = filledCount(G.grid) >= room() * 0.68;
  stage.setCrowded(crowded);
}

// ---------- Tray: a second, smaller board. Each piece sits on the squares of its own 5×5 area ----------
// Drawn on the canvas too; the page keeps the three areas, and the whole area grabs its piece: a bigger target for small fingers.
for (let i = 0; i < 3; i++) {
  const zone = document.createElement('div'); zone.className = 'zone';
  zone.addEventListener('pointerdown', e => { if (G?.tray[i]) startDrag(e, i); });
  $('#tray').append(zone);
}
// enter: they pop out of their squares one by one, surprised, then settle. The ones that fit nowhere fade.
const renderTray = (enter = false) => stage.setTray(G.tray, enter, G.tray.map(p => !!p && !fitsAnywhere(G.grid, p.shape)));
function freshTray() {
  const favor = G.goals?.find(g => g.c && g.have < g.need)?.c;
  G.tray = newTray(G.grid, Math.random, { ...(isLevel() ? G.def.stickers : ENDLESS_STICKERS), favor });
  renderTray(true); sfx.tray();
}

// ---------- Drag ----------
let drag = null;
function startDrag(e, i) {
  if (over || busy || drag) return;
  e.preventDefault(); audio(); sfx.pick(); haptic.pick();
  stopHint();
  const p = G.tray[i], [w, h] = dims(p.shape);
  const pw = w * CELL + (w - 1) * GAP, ph = h * CELL + (h - 1) * GAP;
  // With a finger the piece rides above it so it stays visible; with a mouse it is centered.
  const lift = e.pointerType === 'mouse' ? ph / 2 : ph + CELL * 1.1;
  drag = { i, p, pw, ph, lift, gx: null, gy: null, ok: false, id: e.pointerId };
  stage.dragStart(p); stage.pieceLift(i, true);
  moveDrag(e);
}
function moveDrag(e) {
  if (!drag || e.pointerId !== drag.id) return;
  const left = e.clientX - drag.pw / 2, top = e.clientY - drag.lift;
  stage.dragMove(left, top);
  const o = slotRect(0, 0);
  let gx = Math.round((left - o.left) / (CELL + GAP)), gy = Math.round((top - o.top) / (CELL + GAP));
  // Tutorial: close enough counts; anywhere else does not.
  if (G.mode === 'tutorial' && !G.free) { const near = Math.abs(gx - G.at[0]) <= 1 && Math.abs(gy - G.at[1]) <= 1; gx = near ? G.at[0] : -9; gy = near ? G.at[1] : -9; }
  if (gx === drag.gx && gy === drag.gy) return;
  drag.gx = gx; drag.gy = gy;
  drag.ok = fits(G.grid, drag.p.shape, gx, gy);
  if (!drag.ok) return stage.clearPreview();
  sfx.snap(); haptic.snap();
  // Its squares tint, and the lines it would fill turn gold.
  const g = G.grid.map(r => r.slice());
  for (const [x, y] of drag.p.shape) g[gy + y][gx + x] = { c: drag.p.c };
  const { rows, cols } = fullLines(g);
  stage.preview(drag.p.shape.map(([x, y]) => [gx + x, gy + y]), COLORS[drag.p.c],
    [...rows.flatMap(r => lineCells('row', r, g)), ...cols.flatMap(c => lineCells('col', c, g))]);
}
function endDrag(e) {
  if (!drag || e.pointerId !== drag.id) return;
  const { ok, gx, gy, i, p } = drag;
  drag = null; stage.clearPreview();
  if (ok) { stage.dragDrop(); place(i, p, gx, gy); return; }
  sfx.no(); haptic.no();
  stage.dragBack(i).then(() => { if (G?.mode === 'tutorial') pawHint(); });
}
addEventListener('pointermove', moveDrag);
addEventListener('pointerup', endDrag);
addEventListener('pointercancel', endDrag);

// ---------- Play ----------
async function place(i, p, gx, gy) {
  busy = true;
  sfx.place();
  G.tray[i] = null;
  stage.pieceUsed(i);
  const res = play(G, p, gx, gy);
  const level = isLevel();
  if (level) { G.movesLeft--; scoreGoals(G, res); }
  // Haptics fire here, still inside the touch: iPhone only lets them through like this.
  if (!res.lines) haptic.place(); else if (res.combo > 1) haptic.combo(res.combo); else haptic.clear(res.lines);
  // The new ones stick (even if the line takes them right away).
  p.shape.forEach(([x, y], k) => stage.put(gx + x, gy + y, p.cells?.[k] || { c: p.c }, { move: 'slam' }));
  nudgeAround(p.shape.map(([x, y]) => [gx + x, gy + y]));
  const [w, h] = dims(p.shape);
  const cx = gx + (w - 1) / 2, cy = gy + (h - 1) / 2;

  if (level) bagUI();
  if (res.lines) await celebrate(res, cx, cy);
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
  else G.tray.forEach((t, k) => { if (t) stage.pieceDead(k, !fitsAnywhere(G.grid, t.shape)); });
  busy = false;
  if (level && G.movesLeft <= 0) return loseLevel('Sin piezas');
  if (isOver(G.grid, G.tray)) return level ? loseLevel('Sin espacio') : gameOver();
  save();
}

async function celebrate(res, cx, cy) {
  const br = board.getBoundingClientRect(), mx = br.left + br.width / 2;
  // The line warns first: its pipos hop in a wave from the piece, then peel in a quick chain.
  const going = [...res.removed, ...res.peeled, ...res.torn, ...res.unstuck, ...res.freed];
  // Confetti per block shrinks as more go at once (about 120 bits in all, on the canvas).
  const nb = Math.max(3, Math.min(7, Math.round(120 / going.length)));
  for (const [x, y] of going) stage.move(x, y, 'jump', { delay: Math.hypot(x - cx, y - cy) * 28 });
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
  // Each block swells and bursts into confetti of its own color; a taped one loses its last strip first.
  for (const [x, y] of res.removed) stage.pop(x, y, delay(x, y), nb);
  // Layered: the top sticker peels and the one underneath is already there.
  for (const [x, y] of res.peeled) stage.peel(x, y, G.grid[y][x], delay(x, y), nb);
  // Taped pipos lose one strip (pulled off along its length, and the pipo hops with relief); with the last one they get
  // their color back and stay.
  for (const [x, y] of res.torn) stage.tear(x, y, delay(x, y));
  for (const [x, y, cell] of res.unstuck) stage.tear(x, y, delay(x, y), cell);
  // Crates open: the box bursts and what it held (if anything) pops out in its place.
  for (const [x, y, , inside] of res.freed) stage.open(x, y, inside, delay(x, y), nb);
  // The ones left behind look surprised.
  stage.wowAll(700);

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
  if (res.unstuck.length) msgs.push(['¡Libre!', 'mint', false]);
  if (res.freed.length) msgs.push([res.freed.length > 1 ? '¡Cajas abiertas!' : '¡Caja abierta!', 'gold', false]);
  msgs.forEach(([t, tone, big], k) => setTimeout(() => sticker(mx, br.top + br.height * (0.38 + k * 0.14), t, { tone, big }), k * 170));
  if (res.pure) sfx.pure();
  if (res.boardClear) {
    sfx.record();
    // Empty board: a slap on the table and a burst of sticker confetti. The tutorial builds up to its last step.
    const n = G.mode === 'tutorial' ? [0, 16, 24, 44][G.step] : 34;
    setTimeout(() => { stage.boardFx('thump', n / 30); stage.burst(mx, br.top + br.height * 0.45, n, n > 30 ? 1.3 : 1); }, 380);
  }
  await wait(260);
}
function nudgeAround(cells) {
  const set = new Set(cells.map(([x, y]) => y * N + x));
  for (const [x, y] of cells) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const X = x + dx, Y = y + dy;
    if (X < 0 || Y < 0 || X >= N || Y >= N || set.has(Y * N + X) || !G.grid[Y][X]) continue;
    stage.nudge(X, Y, dx, dy);
  }
}

// ---------- HUD: the white sticker under the title ----------
// Levels: what it asks on the left, the medal it is still worth in the middle, the pieces left on the right. Endless:
// record and points. Tutorial: Mochi and what he says. Boss: its life, its face and the pieces.
// The medal: when the pieces left drop it to the next one down, it goes in a puff of dust and the new one pops out.
function medalUI() {
  const md = $('#hud-m .md'); if (!md) return;
  const s = starsFor(G, G.def), n = medalLeft(G, G.def), ml = $('#hud-m .ml');
  // Its little round sticker: how many more pieces it holds (none for bronze, which never drops).
  ml.textContent = n || ''; ml.classList.toggle('hide', !n); ml.setAttribute('aria-label', n ? `Baja en ${n} ${n === 1 ? 'pieza' : 'piezas'}` : '');
  if (md.dataset.m === String(s)) return;
  const first = !md.dataset.m;
  md.dataset.m = s;
  const put = () => { md.innerHTML = medalSvg(s, true, 30); md.setAttribute('aria-label', ['Bronce', 'Plata', 'Oro'][s - 1]); };
  if (first || calm()) return put();
  puff(md);
  md.animate([{ transform: 'none' }, { transform: 'scale(0)' }], { duration: 150, easing: 'ease-in' }).onfinish = () => {
    put(); md.animate([{ transform: 'scale(0)' }, { transform: 'scale(1.2)', offset: 0.6 }, { transform: 'none' }], { duration: 340, easing: 'ease-out' });
  };
}
// Mochi's costume: each notebook dresses him its way, the boss as a hero; elsewhere he goes as he is.
const wear = () => G?.mode === 'level' ? G.def.costume || (G.src === 'book' ? book().costume : '') || '' : '';
// Endless: just the icon (crown record, star points) and the number.
const statHTML = (icon, label, id) => `<div class="stat wide" role="group" aria-label="${label}"><span class="gi">${iconSvg(icon, 26)}</span><b id="${id}">0</b></div>`;
// Numbers: grouped with commas; in the sticker and on home, past a million, short («12.3 M», rounded down so it never claims more).
const COMPACT = new Intl.NumberFormat('es-MX', { notation: 'compact', maximumFractionDigits: 1, roundingMode: 'trunc' });
const fmt = n => n.toLocaleString('es-MX'), short = n => n < 1e6 ? fmt(n) : COMPACT.format(n);
// A number in the sticker: its character count goes to the CSS so the font fits (see .stat b).
function putNum(el, n) { const t = short(n); el.textContent = t; el.style.setProperty('--n', t.length); }
// Tutorial: Mochi peeking from behind the board, in a mood; hop: he jumps for joy.
function tutor(m, hop) { const el = $('#hud .tutor'); if (!el) return; el.innerHTML = mascotSvg(m, 96, MO); if (hop) restart(el, 'hop'); }
function hudSetup(stay) {
  const L = $('#hud-l'), M = $('#hud-m'), R = $('#hud-r');
  // From one tutorial step to the next Mochi and his bubble stay as they are (say() changes the words).
  if (stay && G.mode === 'tutorial' && M.querySelector('.tutor')) return;
  L.innerHTML = M.innerHTML = R.innerHTML = '';
  const hud = $('#hud'), wasTalk = hud.classList.contains('talk');
  hud.classList.toggle('talk', G.mode === 'tutorial');
  // Out of the tutorial the white sticker gets stuck on: big and crooked, then pressed flat.
  if (wasTalk && G.mode !== 'tutorial' && !calm()) go(hud.animate([{ transform: 'scale(1.12) rotate(-2.5deg)', opacity: 0 }, { transform: 'scale(0.98)', opacity: 1, offset: 0.6 }, { transform: 'none', opacity: 1 }],
    { duration: 420, delay: 120, easing: EASE_OUT, fill: 'backwards' }));
  if (G.mode === 'endless') {
    L.innerHTML = statHTML('crown', 'Récord', 'best');
    R.innerHTML = statHTML('star', 'Puntos', 'score');
    R.firstChild.insertAdjacentHTML('beforeend', '<i class="combo off" id="combo"></i><i class="fuel" id="fuel"><i></i><i></i><i></i></i>');
    putNum($('#best'), best); putNum($('#score'), G.score);
  } else if (G.mode === 'tutorial') {
    M.innerHTML = '<div class="tutor"></div>'; tutor('wave');
    R.innerHTML = '<div class="bubble" id="bubble" aria-live="polite"></div>';
    // He comes up from behind the board.
    if (!calm()) M.firstChild.animate([{ transform: 'translateY(70px)' }, { transform: 'none' }], { duration: 520, delay: 160, easing: EASE_OUT, fill: 'backwards' });
  } else if (G.boss) {
    L.innerHTML = `<div class="stat boss"><small>${G.def.name}</small><span class="hp"><i id="hp"></i><b id="hp-n"></b></span><span class="spit" aria-label="Turnos para que escupa"><i class="gi blob"></i><b id="turn"></b></span></div>`;
    M.innerHTML = `<div class="bface" style="--c:${G.def.color}"><i class="bd"></i><i class="eye l"><i></i></i><i class="eye r"><i></i></i><i class="mo"></i></div>`;
  } else { goalsSetup(); M.innerHTML = '<span class="mdw"><span class="md" role="img"></span><i class="ml hide"></i></span>'; }
  // Levels: the pieces left sit on the right. Its icon: a little piece of three squares in the screen's deep tone (not in a
  // pipo color, so it never reads as a color goal).
  if (isLevel()) R.insertAdjacentHTML('beforeend', '<div class="stat pieces" id="pieces" role="group" aria-label="Piezas que quedan">'
    + `<span class="gv"><span class="gi pcs"><i></i><i></i><i></i></span><b></b></span></div>`);
}

// ---------- Score, combo, record ----------
function addScore() {
  const el = $('#score'); if (!el) return;
  restart(el, 'bump');
  const from = shown, to = G.score, t0 = performance.now();
  const step = t => { const k = Math.max(0, Math.min(1, (t - t0) / 450)); shown = Math.round(from + (to - from) * (1 - Math.pow(1 - k, 3))); putNum(el, shown); if (k < 1) requestAnimationFrame(step); };
  requestAnimationFrame(step);
  if (G.score > best) {
    best = G.score; localStorage.setItem('pipo-best', best); putNum($('#best'), best);
    if (!G.recorded && G.bestAtStart > 0) {
      G.recorded = true;
      setTimeout(() => { stamp(board, 'RÉCORD'); stage.boardFx('press'); sfx.record(); haptic.record(); }, 500);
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

// ---------- Eyes on the board follow the finger (a piece being dragged, not the finger under it) ----------
addEventListener('pointermove', e => stage.look({ x: e.clientX, y: drag ? e.clientY - drag.lift + drag.ph / 2 : e.clientY }));

// ---------- Game ----------
function save() { if (G?.mode === 'endless' && !over) store(SAVE, { grid: G.grid, tray: G.tray, score: G.score, combo: G.combo, sinceClear: G.sinceClear, bestAtStart: G.bestAtStart, recorded: G.recorded, theme: G.theme || 0 }); }
function applyTheme(k, anim) {
  const t = THEMES[k] || THEMES[0];
  Object.assign(COLORS, t.pal);
  // Mochi's color sets the screen: each level has its own, the boss is grey-lilac, endless changes with every empty board.
  MO = G.mode === 'tutorial' ? SCREENS.home : G.boss ? SCREENS.boss : G.src === 'book' ? LEVEL_COLORS[(levelNumber(G.book, G.level) - 1) % LEVEL_COLORS.length] : isLevel() ? SCREENS.daily : t.mo;
  paint(MO);
  if (!anim) return;
  stage.boardFx('newpaper');
  renderTray(false);
}
// ---------- Title: a name tag that Mochi swaps ----------
// When the title changes inside the game (next level, tutorial to level 1) Mochi comes down from the top, takes the old
// tag by its peeled corner and pulls it away (titleOut), then brings the new one and presses it on (titleIn). Coming in
// from home the tag is just there; the same title (the tutorial's steps, «Otra vez») is not touched.
const titleText = () => G.mode === 'tutorial' ? 'Tutorial' : G.src === 'book' ? `Nivel ${levelNumber(G.book, G.level)}` : G.src === 'daily' ? 'Reto del día' : 'Infinito';
function setTitle(text) { const el = $('#title'); el.style.setProperty('--n', text.length); el.querySelector('.t').textContent = text; }
let peeling = null; // Mochi, waiting above the screen between taking the old tag and bringing the new one
// Where Mochi hangs: his raised paws on the tag's top right corner (coordinates in the game screen).
function hang(mo, r) {
  const scr = $('#game').getBoundingClientRect();
  mo.style.left = r.right - scr.left - 40 + 'px'; mo.style.top = r.top - scr.top - 24 + 'px';
  return -(r.bottom - scr.top + 90); // how far up is off the screen
}
async function titleOut() {
  const el = $('#title');
  if (calm()) { await el.animate({ opacity: [1, 0] }, { duration: 160, fill: 'forwards' }).finished; el.classList.add('away'); el.getAnimations().forEach(a => a.cancel()); return; }
  const r = el.getBoundingClientRect(), scr = $('#game').getBoundingClientRect(), cs = getComputedStyle(el);
  // The old tag: a copy, in its place and colors, that leaves with him.
  const old = el.cloneNode(true);
  old.removeAttribute('id'); old.querySelector('#help')?.removeAttribute('id'); old.classList.add('old');
  Object.assign(old.style, { left: r.left - scr.left + 'px', top: r.top - scr.top + 'px', width: r.width + 'px', height: r.height + 'px', fontSize: cs.fontSize, background: cs.backgroundColor });
  const mo = document.createElement('div'); mo.className = 'peeler'; mo.innerHTML = mascotSvg('cheer', 60, MO, wear());
  const up = hang(mo, r);
  $('#game').append(old, mo); el.classList.add('away');
  await go(mo.animate([{ transform: `translateY(${up}px)` }, { transform: 'none' }], { duration: 300, easing: EASE_OUT })).finished;
  // The corner lifts first, then the whole tag comes away with him.
  old.style.transformOrigin = '0% 100%';
  const pull = { duration: 400, easing: EASE_IN, fill: 'forwards' };
  go(old.animate([{ transform: 'none' }, { transform: 'rotate(-8deg)', offset: 0.3 }, { transform: `translate(24px, ${up}px) rotate(-18deg)` }], pull));
  await go(mo.animate([{ transform: 'none' }, { transform: 'translateY(-4px)', offset: 0.3 }, { transform: `translate(24px, ${up}px)` }], pull)).finished;
  old.remove(); mo.getAnimations().forEach(a => a.cancel()); mo.style.visibility = 'hidden';
  peeling = mo;
}
async function titleIn(text) {
  const el = $('#title');
  setTitle(text); el.getAnimations().forEach(a => a.cancel()); el.classList.remove('away');
  const mo = peeling; peeling = null;
  if (!mo || calm()) { mo?.remove(); if (calm()) el.animate({ opacity: [0, 1] }, 200); return; }
  mo.innerHTML = mascotSvg('cheer', 60, MO, wear());
  const up = hang(mo, el.getBoundingClientRect());
  mo.style.visibility = '';
  // He brings it down, crooked, presses it flat on the bar, and goes.
  go(mo.animate([{ transform: `translateY(${up}px)` }, { transform: 'none', offset: 0.55 }, { transform: 'translateY(4px)', offset: 0.7 }, { transform: 'none' }], { duration: 640, easing: EASE_OUT, fill: 'forwards' }));
  await go(el.animate([{ transform: `translateY(${up}px) rotate(6deg)` }, { transform: 'translateY(-4px) rotate(1deg)', offset: 0.55 }, { transform: 'scale(1.05, 0.9)', offset: 0.7 }, { transform: 'none' }], { duration: 640, easing: EASE_OUT })).finished;
  await go(mo.animate([{ transform: 'none' }, { transform: `translateY(${up}px)` }], { duration: 300, easing: EASE_IN, fill: 'forwards' })).finished;
  mo.remove();
}
// stay: the game screen was already up.
function whereUI(stay) {
  const text = titleText(), el = $('#title');
  if (stay && peeling) return titleIn(text);
  if (stay && el.querySelector('.t').textContent === text) return;
  el.getAnimations().forEach(a => a.cancel()); el.classList.remove('away'); setTitle(text);
}
function begin() {
  over = false; busy = false; shown = G.score;
  stage.unscare();
  closeModal();
  $('#skip').classList.toggle('hide', G.mode !== 'tutorial');
  $('#restart').classList.toggle('hide', !isLevel());
  $('#dev-tag').classList.toggle('hide', !G.dev);
  const help = $('#help'), g = G;
  help.classList.toggle('hide', !isLevel() || !mechanics(G.def).length);
  applyTheme(isLevel() ? 0 : G.theme || 0);
  board.querySelectorAll('.tab').forEach(e => e.remove());
  const stay = !$('#game').classList.contains('hide');
  show('game'); whereUI(stay); hudSetup(stay); drawBoard(true);
  // The «?» sticker goes on once the tag is down, then wiggles for attention twice early on (not once it has been opened).
  if (!help.classList.contains('hide') && !calm()) {
    help.style.setProperty('--d', stay ? '760ms' : '360ms'); animOnce(help, 'enter', 1400);
    for (const t of [3200, 9000]) setTimeout(() => { if (G === g && !over && !g.asked) animOnce(help, 'nudge', 720); }, t);
  }
  trail(titleText());
  if (G.mode === 'endless') comboUI(false);
  if (isLevel()) { bagUI(true); if (G.boss) bossUI(); }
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
  sfx.over(); haptic.over();
  scare();
  await wait(1100);
  const isRecord = G.score > 0 && G.score >= best && G.score > G.bestAtStart;
  modal({
    title: isRecord ? '¡Nuevo récord!' : 'Sin espacio', icon: isRecord ? iconSvg('crown', 76) : mascotSvg('worried', 96, MO, wear()),
    // A record shows by how much the old one fell (not the same number twice); otherwise the record and how far it was.
    body: `<div class="big" id="over-score" style="--n:${fmt(G.score).length}">0</div>`
      + (isRecord ? (G.bestAtStart > 0 ? `<span class="new gain" id="over-gain">+${fmt(G.score - G.bestAtStart)}</span>` : '')
        : `<p>Récord: ${fmt(best)}<br>${best > G.score ? `Te faltaron ${fmt(best - G.score)}` : '¡Empataste tu récord!'}</p>`),
    buttons: [HOME, { text: 'Otra vez', cls: 'yellow', fn: newGame, swap: 'same' }],
  });
  // The score counts up.
  const el = $('#over-score'), t0 = performance.now(); let last = -1;
  const step = t => { const k = Math.max(0, Math.min(1, (t - t0) / 900)), v = Math.round(G.score * (1 - Math.pow(1 - k, 3))); el.textContent = fmt(v); const n = Math.floor(k * 12); if (n !== last) { last = n; sfx.count(n); } if (k < 1) requestAnimationFrame(step); else if (isRecord) { sfx.record(); haptic.record(); $('#over-gain')?.classList.add('on'); } };
  requestAnimationFrame(step);
}
// Lost: every pipo gets scared and its color drains, on the board and in the tray.
const scare = () => stage.scare();

// ---------- Levels ----------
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
  if (g.kind === 'color') { i.classList.add('sq'); i.style.setProperty('--c', COLORS[g.c]); }
  else if (g.kind === 'star' && G.roll) { i.classList.add('roll'); i.innerHTML = '<em></em>'; }
  else if (g.kind === 'star') i.innerHTML = iconSvg('star', 26);
  else if (g.kind === 'lines') { i.classList.add('lines'); i.innerHTML = '<i></i><i></i><i></i>'; }
  else if (g.kind === 'old') { i.classList.add('pp'); i.append(pipoEl({ old: 2, shade: 'b' })); }
  else i.classList.add('crate');
  return i;
}
// A tab on the board: at the end of its row or column, pointing along it.
const PAL_ORDER = ['r', 'o', 'y', 'g', 'b'];
const tabLine = g => g.col != null ? g.col : g.row;
// A tab's color: deepened just enough for the white number to read on it (small bold text: 3.8:1); yellow and orange
// would turn olive and brown that way, so they keep their own color and take a dark number.
const LITE = ['y', 'o'], tabColor = c => LITE.includes(c) ? COLORS[c] : forWhite(COLORS[c], 3.8);
function goalsSetup() {
  // The left of the sticker lists everything the level asks, one entry per goal (no label: the icon and the number say it).
  // All its tabs are a single entry: the pipos they still need in total (each tab shows its own share on the board), so
  // every number up here counts pipos. Never more than four entries (tests/engine.mjs).
  const box = document.createElement('div'); box.className = 'goals';
  G.goals.forEach((g, i) => {
    if (g.kind === 'boss' || g.kind === 'tab') return;
    const row = document.createElement('span'); row.className = 'gv gl'; row.dataset.i = i;
    row.append(goalIcon(g)); row.insertAdjacentHTML('beforeend', '<b></b>');
    box.append(row);
  });
  const tabs = G.goals.filter(g => g.kind === 'tab');
  // Its icon is always a rainbow tab, whatever colors the level's tabs are: it reads as «the tabs».
  if (tabs.length) box.insertAdjacentHTML('beforeend', `<span class="gv gl" data-tabs><span class="gi">${tabSvg(PAL_ORDER.map(c => COLORS[c]), 26)}</span><b></b></span>`);
  box.classList.toggle('many', box.children.length > 2);
  $('#hud-l').append(box);
  // The tabs get stuck on at the ends of their lines, one after another, after the board's pipos.
  G.goals.forEach((g, i) => {
    if (g.kind !== 'tab') return;
    const e = document.createElement('div'); e.className = `tab ${g.side}${LITE.includes(g.c) ? ' lite' : ''}`; e.dataset.i = i;
    e.style.setProperty('--c', tabColor(g.c)); e.style.setProperty('--i', tabLine(g));
    e.innerHTML = '<b></b>'; board.append(e);
    e.style.setProperty('--d', 520 + i * 160 + 'ms'); e.classList.add('enter');
    setTimeout(() => e.classList.remove('enter'), 1000 + i * 160);
  });
  goalsUI();
}
function goalsUI() {
  if (!isLevel()) return;
  const left = $('#hud .gi.roll em');
  if (left) { left.textContent = G.roll.left || ''; left.classList.toggle('hide', !G.roll.left); }
  const tabs = $('#hud [data-tabs]');
  if (tabs) {
    const n = G.goals.reduce((s, g) => s + (g.kind === 'tab' ? Math.max(0, g.need - g.have) : 0), 0), b = tabs.querySelector('b'), was = b.textContent;
    b.textContent = n || ''; tabs.classList.toggle('ok', !n);
    if (was && was !== b.textContent) restart(tabs, 'gulp');
  }
  G.goals.forEach((g, i) => {
    const left = g.need - g.have;
    for (const el of document.querySelectorAll(`#hud [data-i="${i}"], #board .tab[data-i="${i}"]`)) {
      const b = el.querySelector('b'), was = b.textContent;
      b.textContent = left > 0 ? left : '';
      el.classList.toggle('ok', left <= 0);
      if (was && was !== b.textContent) restart(el, 'gulp');
    }
  });
}
// What a move took flies up to its goal, and the count goes down as each one arrives. Returns when the last one lands.
function goalFlies(res) {
  const colored = [...res.removed, ...res.peeled].filter(([, , c]) => c.c).map(([x, y, c]) => [x, y, c.c]);
  let end = 0;
  G.goals.forEach((g, i) => {
    const el = g.kind === 'tab' ? board.querySelector(`.tab[data-i="${i}"]`) : $(`#hud [data-i="${i}"]`);
    if (!el) return;
    let src = [];
    if (g.kind === 'color') src = colored.filter(([, , c]) => c === g.c);
    if (g.kind === 'tab') src = colored.filter(([x, y, c]) => c === g.c && (g.col != null ? x === g.col && res.cols.includes(x) : y === g.row && res.rows.includes(y)));
    if (g.kind === 'old') src = res.unstuck.map(([x, y, c]) => [x, y, c.c]);
    if (g.kind === 'rescue') src = res.freed.map(([x, y]) => [x, y, '#e2bb84']);
    if (g.kind === 'star') src = res.removed.filter(([, , c]) => c.star).map(([x, y]) => [x, y, '#f6c445']);
    if (g.kind === 'lines') src = [...res.rows.map(r => [Math.floor(N / 2), r]), ...res.cols.map(c => [c, Math.floor(N / 2)])].map(([x, y]) => [x, y, '#f6c445']);
    const fly = src.slice(0, 12), b = el.querySelector('b'), from = +b.textContent || 0, to = Math.max(0, g.need - g.have);
    fly.forEach(([x, y, c], k) => {
      const at = 250 + k * 60;
      flyMini(slotRect(x, y), el, COLORS[c] || c, at);
      if (from > to) setTimeout(() => {
        const v = from - Math.round((from - to) * (k + 1) / fly.length);
        b.textContent = v > 0 ? v : ''; el.classList.toggle('ok', v <= 0); restart(el, 'gulp');
      }, at + 600);
      end = Math.max(end, at + 650);
    });
  });
  return end;
}
// The bag of pieces sits next to the pieces. With 5 or fewer it turns red and jumps with every piece.
function bagUI(quiet) {
  const el = $('#pieces'), low = G.movesLeft <= 5;
  if (!el) return;
  el.querySelector('b').textContent = G.movesLeft;
  el.classList.toggle('low', low);
  if (!quiet) restart(el.querySelector('.gv'), low ? 'tick' : 'gulp');
  medalUI();
}
function bossUI(anim) {
  const g = G.goals.find(g => g.kind === 'boss');
  $('#hp').style.width = (1 - g.have / g.need) * 100 + '%';
  $('#hp-n').textContent = g.need - g.have;
  const t = $('#turn'); if (t.textContent !== String(G.boss.left)) { t.textContent = G.boss.left; restart(t.closest('.spit'), 'gulp'); }
  if (anim) restart($('#hud .bface'), anim);
}
async function bossSpit(cells) {
  bossUI('acts');
  await wait(350);
  cells.forEach(([x, y], k) => setTimeout(() => drawCell(x, y, { move: 'slap' }), k * 140));
  await wait(cells.length * 140 + 300);
}
// The roll lets go of a star sticker: it flies from the goal to its cell and sticks.
async function rollFall([x, y]) {
  const from = $('#hud .gi.roll');
  goalsUI();
  if (from) { restart(from, 'spin'); flyMini(from.getBoundingClientRect(), slot(x, y), '#f6c445'); }
  await wait(560);
  drawCell(x, y, { move: 'in' });
}
// Every goal-based game: notebook levels, the daily challenge and the shapes.
function startPlay(def, src) {
  G = { ...levelState(def), mode: 'level', def, ...src, bestAtStart: best, recorded: true };
  const stay = !$('#game').classList.contains('hide');
  begin(); freshTray();
  const intro = def.intro || (def.shape ? 'shape' : null), g = G;
  // The new mechanic is explained once the board and the pieces have come in.
  // Test mode shows it every time and remembers nothing.
  if (intro && (src.dev || !seen['intro-' + intro])) { if (!src.dev) markSeen('intro-' + intro); setTimeout(() => { if (G === g && !over) introCard(intro); }, stay ? 1300 : 650); }
}
const startLevel = (b, i, dev = false) => startPlay(bookLevels(BOOKS[b])[i], { src: 'book', book: b, level: i, dev });
const startDaily = () => startPlay(dailyLevel(), { src: 'daily', day: dayKey() });
const again = () => G.src === 'book' ? startLevel(G.book, G.level, G.dev) : startDaily();

async function winLevel() {
  over = true; trail('ganó ' + $('#title').textContent);
  const stars = starsFor(G, G.def), where = $('#title').textContent;
  let title = G.boss ? '¡Jefe vencido!' : '¡Nivel listo!', go = null;
  if (G.dev) {
    // Test mode: nothing is saved; «Siguiente» goes to the next level in the list.
    const n = levelNumber(G.book, G.level), at = DEV_LEVELS[n];
    if (at) go = () => startLevel(at.b, at.i, true);
  } else if (G.src === 'book') {
    const list = progress[book().id] ||= [];
    list[G.level] = Math.max(list[G.level] || 0, stars);
    store('pipo-progress', progress);
    const next = nextLevel();
    if (next) go = () => startLevel(next.b, next.i);
  } else {
    if (!dailyDone.includes(G.day)) { dailyDone.push(G.day); store('pipo-daily', dailyDone); }
    title = '¡Reto listo!';
  }
  sfx.record(); haptic.record();
  await wait(450);
  victory(board, title);
  await wait(2100);
  const left = G.movesLeft, box = G.src === 'daily' ? '<p>Mañana hay otra figura</p>'
    : `<div class="score-box"><small>Te ${left === 1 ? 'sobró' : 'sobraron'}</small><b id="win-left">0</b><span>${left === 1 ? 'pieza' : 'piezas'}</span></div>`;
  modal({
    title: where, cls: 'win flip', medals: stars,
    body: `<div class="headline">${letters(title)}</div>${box}`,
    buttons: [HOME, { icon: 'restart', cls: 'yellow', label: 'Otra vez', fn: again, swap: 'same' },
      go ? { icon: 'play', cls: 'green', label: 'Siguiente', fn: go, swap: true } : { icon: 'home', cls: 'green', label: 'Listo', fn: goHome }],
  });
  countUp($('#win-left'), left, 1500);
}
// The win card's headline, one letter each so they drop in one after another.
const letters = t => [...t].map((ch, k) => `<span style="--k:${k}">${ch === ' ' ? '&nbsp;' : ch}</span>`).join('');
function countUp(el, to, delay = 0, f = String) {
  if (!el) return;
  setTimeout(() => {
    const t0 = performance.now();
    const step = t => { const k = Math.min(1, (t - t0) / 600); el.textContent = f(Math.round(to * (1 - Math.pow(1 - k, 3)))); if (k < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  }, delay);
}
// What was missing, in numbers: «¡Te faltaron 2 rojos!».
const NAMES = { r: ['rojo', 'rojos'], o: ['naranja', 'naranjas'], y: ['amarillo', 'amarillos'], g: ['verde', 'verdes'], b: ['azul', 'azules'] };
function missing() {
  const g = G.goals.find(g => g.have < g.need); if (!g) return 'Te faltó poquito';
  const n = g.need - g.have, one = n === 1;
  if (g.kind === 'boss') return `A ${G.def.name} le quedaba ${n} de vida`;
  const what = g.kind === 'color' || g.kind === 'tab' ? NAMES[g.c][one ? 0 : 1] + (g.kind === 'tab' ? ' en la pestaña' : '')
    : g.kind === 'old' ? (one ? 'pipo con diurex' : 'pipos con diurex') : g.kind === 'rescue' ? (one ? 'caja' : 'cajas')
    : g.kind === 'star' ? (one ? 'estrella' : 'estrellas') : (one ? 'línea' : 'líneas');
  return `¡Te ${one ? 'faltó' : 'faltaron'} ${n} ${what}!`;
}
async function loseLevel(why) {
  over = true; trail('perdió ' + $('#title').textContent);
  sfx.over(); haptic.over();
  scare();
  await wait(1000);
  modal({ title: why, icon: mascotSvg('worried', 96, MO, wear()), body: `<p>${missing()}</p>`, buttons: [HOME, { text: 'Otra vez', cls: 'yellow', fn: again, swap: 'same' }] });
}
// Modal: a title bar in this screen's deeper tone (with a close cross only when it can be closed), then an icon or medals, the text and the buttons.
// A button: { text } or { icon, label } (never both), plus { cls, fn, swap? }. An icon makes it a square button. swap: the screen changes with the level-change animation.
const HOME = { icon: 'home', cls: 'blue', label: 'Inicio', fn: () => goHome() };
let closable = false;
function modal({ title, close = false, icon = '', medals = null, body = '', buttons = [], cls = '' }) {
  const card = $('#card');
  closing?.cancel(); closing = null;
  closable = close;
  card.getAnimations().forEach(a => a.cancel());
  // Every card is the same sticker with two corners peeled (only its color and content change).
  card.className = 'card peel ' + cls;
  card.innerHTML = `<div class="bar"><span>${title}</span>${close ? `<button class="x" aria-label="Cerrar">${iconSvg('x', 22)}</button>` : ''}</div><div class="body">`
    + (icon ? `<div class="icon-big">${icon}</div>` : '')
    // Only the medal that was won, big, over a cloud of colored squares.
    + (medals ? `<div class="medals">${squareField(Object.values(COLORS), 18, 62, 148, 1.35, 0.62, 0.42, [8, 18])}<i class="won on" style="--d:420ms">${medalSvg(medals, true, 80)}</i></div>` : '')
    + body + (buttons.length ? '<div class="btns"></div>' : '') + '</div>';
  card.querySelector('.x')?.addEventListener('click', () => { tap(); closeModal(true); });
  for (const o of buttons) {
    const b = document.createElement('button');
    b.className = `btn ${o.cls}` + (o.text ? '' : ' sq');
    b.innerHTML = o.text ? `<span>${o.text}</span>` : iconSvg(o.icon, 32);
    if (!o.text) b.setAttribute('aria-label', o.label);
    b.onclick = () => { tap(); if (o.swap) swapTo(o.fn, o.swap === 'same'); else { closeModal(true); o.fn(); } };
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
// Changing level: the card drops away, the sticker's contents and the tabs go, the board and the tray empty (their
// pipos shrink into their squares and stay gone), and Mochi takes the title's tag away (unless the title stays: the
// tutorial's steps, «Otra vez»). Then the new level comes in with its own color (see begin): Mochi brings the new tag,
// the sticker fills, the pipos pop out, the tabs stick on, and the new-mechanic card if there is one.
let swapping = false;
// A tap anywhere hurries it: what is moving jumps to its end, and what starts after the tap starts at its end (go).
let rushing = false, hurry = () => {}, rushEnd = 0;
const go = a => { if (rushing) a.finish(); return a; };
function rush() { rushing = true; document.getAnimations().forEach(a => { if (a.effect?.getComputedTiming().iterations !== Infinity) a.finish(); }); hurry(); }
async function swapTo(start, keepTitle = false) {
  if (swapping) return;
  swapping = true; busy = true; stopHint();
  clearTimeout(rushEnd); rushing = false; addEventListener('pointerdown', rush, true);
  const skip = new Promise(r => { hurry = r; });
  const card = $('#card'), ease = { easing: EASE_IN, fill: 'forwards' };
  if (!$('#overlay').classList.contains('hide')) {
    await card.animate([{ transform: 'none', opacity: 1 }, { transform: 'translateY(70px) scale(0.85)', opacity: 0 }], { duration: 260, ...ease }).finished;
    closeModal();
  }
  // A tutorial step keeps Mochi on the sticker; anything else empties it.
  const hud = !(keepTitle && G?.mode === 'tutorial');
  const parts = () => hud ? [...document.querySelectorAll('#hud-l > *, #hud-m > *, #hud-r > *')] : [];
  // Mochi ducks back down behind the board; the rest shrinks away.
  const outs = parts().map(el => el.animate(el.classList.contains('tutor') ? [{ transform: 'none' }, { transform: 'translateY(110px)' }]
    : [{ transform: 'none', opacity: 1 }, { transform: 'scale(0.4)', opacity: 0 }], { duration: 260, ...ease }));
  stage.shrinkAll();
  board.querySelectorAll('.tab').forEach(t => outs.push(t.animate([{ transform: 'none', opacity: 1 }, { transform: 'translateY(-10px) rotate(-20deg) scale(0.8)', opacity: 0 }], { duration: 260, ...ease })));
  const peel = keepTitle ? null : titleOut();
  await Promise.race([wait(560), skip]); await peel;
  outs.forEach(a => a.cancel());
  card.getAnimations().forEach(a => a.cancel());
  // The new level's colors fade in rather than switch at once.
  document.documentElement.classList.add('recolor');
  setTimeout(() => document.documentElement.classList.remove('recolor'), 600);
  start();
  if (!calm()) parts().forEach((el, k) => go(el.animate([{ transform: 'scale(0.4)', opacity: 0 }, { transform: 'none', opacity: 1 }],
    { duration: 380, delay: 40 + k * 60, easing: 'cubic-bezier(0.34, 1.56, 0.64, 1)', fill: 'backwards' })));
  swapping = false;
  // Mochi still brings the new tag after this; the tap keeps working until he is gone.
  rushEnd = setTimeout(() => { removeEventListener('pointerdown', rush, true); rushing = false; }, 1400);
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
// Four guided moves on a sample board; it can be skipped. First a piece of three on an empty board, floating in the
// middle, to show it goes anywhere (free); then the piece only goes into its hole, so nobody gets stuck.
const E = '.........';
const TUTORIAL = [
  { text: '¡Pon los pipos donde quieras!', at: [3, 4], free: true, piece: { shape: [[0, 0], [1, 0], [2, 0]], c: 'g' }, board: Array(9).fill(E) },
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
  G = { ...levelState({ moves: 99, board: t.board, goals: [] }), mode: 'tutorial', step, at: t.at, free: t.free, bestAtStart: best, recorded: true };
  G.tray = [null, { ...t.piece, cells: t.piece.shape.map(() => ({ c: t.piece.c })) }, null];
  begin(); renderTray(true);
  if (step > 0) tutor('idle');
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
  say(last ? '¡Lo lograste!' : ['¡Así!', '¡Muy bien!', '¡Eso!'][G.step], true);
  tutor(last ? 'cheer' : 'happy', true);
  if (!last) {
    await wait(1300);
    // Same change as between levels: everything goes out and the next step comes in.
    if (G?.mode === 'tutorial') { const next = G.step + 1; swapTo(() => startTutorial(next), true); }
    return;
  }
  // The end: a small card saying that's all, and on to level 1.
  markSeen('tutorial');
  $('#skip').classList.add('hide');
  await wait(1100);
  modal({ title: '¡Eso es todo!', medals: 3, body: '<p class="intro-txt">Llena filas o columnas para despegar a los pipos. Ya estás listo.</p>',
    buttons: [{ text: 'Jugar el Nivel 1', cls: 'go', fn: endTutorial, swap: true }] });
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
  const a = stage.pieceRect(k), b = slotRect(x, y), e = slotRect(x + w - 1, y + h - 1);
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
  if (!G.free) stage.target(p.shape.map(([sx, sy]) => [x + sx, y + sy]), MO);
  const from = `${ax}px ${ay}px`, to = `${bx}px ${by}px`;
  hint = { layer };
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
function stopHint() { if (!hint) return; hint.layer.remove(); stage.target([]); hint = null; }
// Card that explains a mechanic the first time it shows up. [title, text, sample cells]
const INTROS = {
  color: ['Junta pipos', 'Despega los pipos del color que pide arriba. Tus piezas se acaban: cuéntalas arriba a la derecha.', [{ c: 'r' }, { c: 'r' }, { c: 'r' }]],
  tab: ['Pestañas', 'Señalan una fila o una columna. Despega ahí pipos de su color hasta que su número llegue a cero.', 'tab'],
  old: ['Pipos con diurex', 'Están pegados con 2 tiras de diurex. Cada línea que los toca les quita una; sin tiras quedan libres y se quedan en el tablero.', [{ old: 2 }, { old: 1 }]],
  layers: ['Doble capa', 'Debajo hay otro pipo. Cada línea despega solo el de arriba.', [{ c: 'b', layers: ['y'] }, { c: 'r', layers: ['g', 'o'] }]],
  rescue: ['Cajas', 'Una línea les quita la cinta y se abren. Adentro puede haber cualquier pipo, o nada.', [{ crate: 1 }, { crate: 1 }]],
  gum: ['Chicle', 'Al despegarse se lleva a sus vecinos de su mismo color.', [{ c: 'g' }, { c: 'g', gum: true }, { c: 'g' }]],
  boss: ['Jefe', 'Cada pocos turnos escupe grumos al tablero. Despega pipos para bajarle la vida.', [{ blob: true }, { blob: true }]],
  star: ['Estrellas', 'Despega los pipos con estrella. También llegan dentro de tus piezas.', [{ c: 'b', star: true }, { c: 'y', star: true }]],
  arrow: ['Flechas', 'Al despegarse, la de lados se lleva toda su fila y la de arriba y abajo, toda su columna.', [{ c: 'o', arrow: 'h' }, { c: 'b', arrow: 'v' }]],
  roll: ['Rollo de stickers', 'Cada pieza que pones suelta una estrella del rollo. Despégalas todas.', [{ c: 'g', star: true }, { c: 'r', star: true }, { c: 'y', star: true }]],
  shape: ['Tablero con figura', 'Los huecos de afuera no cuentan: una fila se despega cuando sus casillas están llenas.', null],
};
// What a level uses, its own new mechanic first: the «?» button shows these cards again.
function mechanics(def) {
  const k = new Set(def.intro ? [def.intro] : []);
  for (const g of def.goals || []) if (INTROS[g.kind]) k.add(g.kind);
  for (const s in def.stickers || {}) if (INTROS[s]) k.add(s);
  const rows = (def.board || []).join('');
  if (rows.includes('O')) k.add('old');
  if (rows.includes('X')) k.add('rescue');
  if (rows.includes('D')) k.add('layers');
  if (/[HV]/.test(rows)) k.add('arrow');
  if (rows.includes('S')) k.add('star');
  if (def.roll) k.add('roll');
  if (def.shape || rows.includes('_')) k.add('shape');
  return [...k];
}
const askAgain = () => { if (busy || drag || !isLevel() || $('#help').classList.contains('hide') || !$('#overlay').classList.contains('hide')) return; tap(); G.asked = true; introCard(mechanics(G.def), 0); };
$('#help').onclick = askAgain;
// keys: one card, or a list shown one after another («Siguiente», then «Entendido»).
function introCard(keys, at = 0) {
  if (typeof keys === 'string') keys = [keys];
  const [title, text] = INTROS[keys[at]], more = at < keys.length - 1;
  let cells = INTROS[keys[at]][2];
  // No close cross: «Entendido» is the way out. A sticker with its bottom right corner peeled over.
  modal({ title, body: `<div class="intro-art"></div><p class="intro-txt">${text}</p>`,
    buttons: [more ? { text: 'Siguiente', cls: 'go', fn: () => introCard(keys, at + 1) } : { text: 'Entendido', cls: 'go', fn: () => {} }] });
  const art = $('.intro-art');
  // Two tabs side by side, one a little over the other, each a little crooked.
  if (cells === 'tab') {
    art.classList.add('tabs');
    art.innerHTML = [['r', 4, -6], ['b', 3, 5]].map(([c, n, r]) => `<div class="tab xl L" style="--c:${tabColor(c)};rotate:${r}deg"><b>${n}</b></div>`).join('');
    return;
  }
  if (!cells) { art.innerHTML = shapeMini(SHAPES[G.def.shape] || G.def.board, 12, 'color'); return; }
  cells.forEach((c, k) => { const s = document.createElement('div'); s.className = 'intro-cell'; const pp = pipoEl(c); s.append(pp); art.append(s); pp.style.animationDelay = k * 120 + 'ms'; pp.classList.add('in'); });
}

// ---------- Settings: a modal with two rows; wiping asks right there, inside the same modal ----------
function showSettings() {
  modal({ title: 'Ajustes', close: true, cls: 'settings', body: `
    <button class="set-row" id="set-tutorial" style="--b:var(--blue);--bd:var(--blue-d)"><span class="ri">${iconSvg('help', 28)}</span><span><b>Cómo se juega</b><small>Repite el tutorial</small></span></button>
    <button class="set-row" id="set-reset" style="--b:var(--red);--bd:var(--red-d)"><span class="ri">${iconSvg('trash', 26)}</span><span><b>Empezar de cero</b><small>Borra niveles, récord y retos</small></span></button>
    ${devOn ? `<button class="set-row" id="set-dev" style="--b:var(--grey);--bd:var(--grey-d)"><span class="ri">${iconSvg('play', 26)}</span><span><b>Pruebas</b><small>Mecánicas y niveles sin guardar nada</small></span></button>` : ''}
    <div class="set-confirm" id="set-confirm"><p>Esto no se puede deshacer.</p><div class="btns"><button class="btn grey" id="set-cancel">Cancelar</button><button class="btn red" id="set-wipe">Borrar todo</button></div></div>` });
  // Eight taps in a row on the title turn test mode on or off (as in the solitaire).
  let taps = 0, last = 0;
  $('#card .bar').onclick = () => {
    const now = performance.now(); taps = now - last < 600 ? taps + 1 : 1; last = now;
    if (taps < 8) return;
    devOn = !devOn; devOn ? localStorage.setItem(DEV, 1) : localStorage.removeItem(DEV); alive();
    showSettings();
  };
  $('#set-dev')?.addEventListener('click', () => { tap(); showDev(); });
  $('#set-tutorial').onclick = () => {
    tap(); closeModal();
    for (const k of Object.keys(seen)) delete seen[k];
    localStorage.removeItem('pipo-seen');
    startTutorial();
  };
  $('#set-reset').onclick = () => { tap(); $('#set-confirm').classList.add('on'); restart($('#set-confirm'), 'hop-in'); };
  $('#set-cancel').onclick = () => { tap(); $('#set-confirm').classList.remove('on'); };
  $('#set-wipe').onclick = () => {
    for (const k of ['pipo-save', 'pipo-best', 'pipo-progress', 'pipo-seen', 'pipo-daily']) localStorage.removeItem(k);
    location.reload();
  };
}

// ---------- Test mode: any mechanic or level, straight away, saving nothing ----------
const DEV = 'pipo-dev';
let devOn = !!localStorage.getItem(DEV);
// Every notebook level in play order, by number (1-based).
const DEV_LEVELS = [null, ...BOOKS.flatMap((bk, b) => bookLevels(bk).map((_, i) => ({ b, i })))];
function showDev() {
  // Each mechanic opens the level that introduces it.
  const mech = Object.keys(INTROS).map(k => [k, DEV_LEVELS.findIndex(at => at && bookLevels(BOOKS[at.b])[at.i].intro === k)]).filter(([, n]) => n > 0);
  const log = load(LOG, []);
  modal({ title: 'Pruebas', close: true, cls: 'dev', body: `<p>Nada de aquí cuenta: ni niveles, ni medallas, ni tarjetas vistas.</p>
    ${log.length ? `<h3>Fallas</h3><ul class="dev-log">${log.map(e => `<li><b>${ago(e.t)}</b> ${e.msg}${e.at ? ` · <i>${e.at}</i>` : ''}</li>`).join('')}</ul><button class="btn grey" id="dev-clear"><span>Borrar fallas</span></button>` : ''}
    <h3>Mecánicas</h3><div class="dev-mech">${mech.map(([k, n]) => `<button class="btn blue" data-n="${n}"><span>${INTROS[k][0]}</span></button>`).join('')}</div>
    <h3>Niveles</h3><div class="dev-lv">${DEV_LEVELS.slice(1).map(({ b, i }, k) => `<button class="btn ${bookLevels(BOOKS[b])[i].isBoss ? 'red' : 'grey'}" data-n="${k + 1}"><span>${k + 1}</span></button>`).join('')}</div>` });
  $('#dev-clear')?.addEventListener('click', () => { tap(); localStorage.removeItem(LOG); showDev(); });
  for (const el of document.querySelectorAll('#card [data-n]')) el.onclick = () => { tap(); const at = DEV_LEVELS[+el.dataset.n]; swapOrStart(() => startLevel(at.b, at.i, true)); };
}
// The crash trail (only in test mode): where the game was and every script error. If Safari kills the page while it is
// on screen (out of memory, it reloads), the «alive» mark is still there on the next start: that goes in the list too.
const LOG = 'pipo-log', AT = 'pipo-at', ALIVE = 'pipo-alive';
function trail(what) { if (devOn) localStorage.setItem(AT, what); }
function logFail(msg) {
  if (!devOn) return;
  const log = load(LOG, []); log.unshift({ t: Date.now(), msg, at: localStorage.getItem(AT) || '' }); store(LOG, log.slice(0, 12));
}
const ago = t => { const m = Math.round((Date.now() - t) / 60000); return m < 1 ? 'Ahora' : m < 60 ? `Hace ${m} min` : `Hace ${Math.round(m / 60)} h`; };
if (devOn && localStorage.getItem(ALIVE)) logFail('Se cerró de golpe');
const alive = () => devOn && !document.hidden ? localStorage.setItem(ALIVE, 1) : localStorage.removeItem(ALIVE);
alive();
document.addEventListener('visibilitychange', alive);
addEventListener('pagehide', () => localStorage.removeItem(ALIVE));
// A script error also shows at the bottom for a moment, so it can be read before anything else happens.
function failed(msg) {
  if (!devOn) return;
  logFail(msg);
  const bar = document.createElement('div'); bar.className = 'dev-err'; bar.textContent = msg;
  document.body.append(bar); setTimeout(() => bar.remove(), 8000);
}
addEventListener('error', e => failed(`${e.message} (${(e.filename || '').split('/').pop()}:${e.lineno})`));
addEventListener('unhandledrejection', e => failed(String(e.reason?.stack || e.reason).split('\n').slice(0, 2).join(' ')));
// From home the game screen rises; already in a game, the level changes in place.
const swapOrStart = fn => G ? swapTo(fn) : (closeModal(true), fn());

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
