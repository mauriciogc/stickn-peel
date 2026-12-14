// Screens: home, daily challenge, shapes, game (endless, level, tutorial), end cards. Rules live in engine.js.
import { N, MAESTRO, waxSlide, isHole, filledCount, dims, fits, fullLines, lineCells, fitsAnywhere, isOver, starsFor, medalLeft, levelGame, endlessGame, move, addMore, snapshot, undo, HELP_KINDS, helpsAt, turnPiece, turns, cuts, pieceOf, erasable, erase, rescues, peelable, peelOne, repaper, paintable, brush, tideAim, goalsDone, PAL, accAim, magnetAim, pestAim } from './engine.js';
import { hashSeed, newSeed } from './rng.js';
import { CATALOG, TYPES, P } from './catalog.js';
import { BOOKS, bookLevels, SHAPES, dailyLevel, dayKey } from './levels.js';
import { sfx, audio, setSound, soundIsOn, sticker, floatPts, restart, flyMini, victory, burstWith, bits, puff, squareField } from './fx.js';
import * as stage from './stage.js';
import { sheetHtml, shelfHtml, coverHtml, ringsHtml, NB } from './books.js';
import { haptic, setHaptics, hapticsOn, canBuzz } from './haptics.js';
import { seamSvg, quadSvg, waxSvg, padSvg, crownSvg, mascotSvg, cutoutUrl, iconSvg, logoSvg, handSvg, medalSvg, tabSvg, tint, bossSvg, clipSvg, crabSvg, bowSvg, bigSvg, tapedSvg, layersSvg, dieSvg, inkSvg, stampSvg, carbonSvg, printSvg, tornSvg, stainSvg, glueSvg, gooSvg, gooFrontSvg, creaseSvg, tidySvg, mailboxSvg, traceSvg, windSvg, mirrorSvg, plateSvg, plateGoalSvg, pictureFullSvg, PICTURE_ART, foldSvg, perfSvg } from './art.js';

// White icons go wherever the markup asks for one.
for (const el of document.querySelectorAll('[data-icon]')) el.innerHTML = iconSvg(el.dataset.icon, +(el.dataset.size || 48));

const $ = s => document.querySelector(s);
// PipoLab may skip the animations (quick): the waits go to 0 and everything plays as with reduced motion.
let quick = false;
const wait = ms => new Promise(r => setTimeout(r, quick ? 0 : ms));
const calm = () => quick || matchMedia('(prefers-reduced-motion: reduce)').matches;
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
const SCREENS = { home: '#3fb5a5', daily: '#e86f9a', boss: '#9a8bb0', books: '#8a6a4c' };
// The shelf's own background: the warm brown of a wooden bookcase's back (Mau, 12 dic 2026: not green).
const SHELF_BG = '#c8ab8a';
// Each boss paints the screen its own way (its paper is the dark tone of it): Grumo gum lilac, Urraca night blue, Cucú wood.
const BOSS_SCREENS = { grumo: '#9a8bb0', urraca: '#6f78a8', cucu: '#c08a5a', borron: '#d98aa0', matasellos: '#c9788a', pegamento: '#d9b04e', fan: '#7fa8d2', tinta: '#6c6a9c', capitas: '#6f97cc', brochazo: '#f2a0c4', remache: '#a6bfd4', arrugon: '#e5c9a1', rollo: '#e9cf7f', contrarreloj: '#f0a5a0', pliegue: '#d9a84e', cristal: '#8fc9e0', compas: '#7ab8c9', maestro: '#b08cd9', sombra: '#7a7299', nube: '#8fa6cf' };
// Every level has its own color, in turn.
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
  stage.setBackdrop(bg, mo, colors['--panel']);
}
const COLORS = { ...THEMES[0].pal };
stage.usePalette(COLORS);
// The confetti over the board goes on its canvas too.
burstWith(stage.burst);
const BASE = { ...THEMES[0].pal };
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
  // Masking tape: a square of a strip (its torn ends on its first and last square).
  if (cell.strip) {
    const o = document.createElement('div');
    o.className = `obj strip${cell.a ? ' a' : ''}${cell.b ? ' b' : ''}`;
    return o;
  }
  const p = document.createElement('div'); p.className = 'pipo';
  if (cell.face) p.classList.add(cell.face);
  p.style.setProperty('--c', COLORS[cell.c] || cell.c || '#a98be6');
  p.style.setProperty('--bd', (Math.random() * 3).toFixed(2) + 's');
  let html = '';
  // Layered: the deeper sticker peeks out further.
  if (cell.layers) { p.classList.add('layered'); cell.layers.forEach((c, k) => { html = `<i class="under${k ? ' u2' : ''}" style="--uc:${COLORS[c]}"></i>` + html; }); }
  html += (cell.glue ? gooSvg() : '') + '<i class="bd"></i>' + (cell.crease ? creaseSvg(cell.crease) : '') + (cell.die ? dieSvg() : '') + (cell.stained ? inkSvg() : '') + (cell.gift ? '<i class="rib"></i>' : '') + '<i class="bl l"></i><i class="bl r"></i><i class="eye l"><i></i></i><i class="eye r"><i></i></i><i class="mo"></i>' + (cell.glue ? gooFrontSvg() : '');
  if (cell.gum) { p.classList.add('gum'); html += '<i class="bub"></i>'; }
  if (cell.marked) html += '<i class="rub"></i>';
  if (cell.snip) html += crabSvg();
  // A broche: drawn on the second pipo of the two, on the seam to the first.
  if (cell.clip && cell.clip[0] + cell.clip[1] < 0) html += `<i class="clip${cell.clip[1] ? ' v' : ''}">${clipSvg()}</i>`;
  if (cell.black) { p.classList.add('black'); p.style.setProperty('--c', '#3a4150'); }
  if (cell.asleep) { p.classList.add('asleep'); html += '<i class="zz"></i>'; }
  // Lamparita: its bulb in its hands; off, the pipo is darker.
  if (cell.lamp) {
    html += `<i class="bulb${cell.lit ? ' on' : ''}"></i>`;
    if (cell.lit) p.classList.add('lit'); else p.style.setProperty('--c', `color-mix(in srgb, ${COLORS[cell.c] || cell.c} 62%, #4a4f60)`);
  }
  // Pipo Director: a bow tie under its face and a baton in its hand.
  if (cell.director) html += '<i class="bowtie"></i><i class="baton"></i>';
  // Pipo Limpiador: sponge pores and suds. Papel transparente: faint, behind a pane with two streaks of shine.
  if (cell.sponge) { p.classList.add('sponge'); html += '<i class="pores"></i><i class="suds"></i>'; }
  if (cell.glass) { p.classList.add('glass'); html += '<i class="pane"></i>'; }
  // Star: a gold star in place of its face. Tape: a square of clear tape with torn edges.
  if (cell.star) { p.classList.add('starry'); if (cell.c === 'y') p.style.cssText += ';--lt:#f5b335;--dk:#e0962a'; html += '<i class="st sh"></i><i class="st"></i>'; }
  if (cell.big) p.classList.add('grand');
  if (cell.baby) { p.classList.add('baby'); html += '<i class="paci"></i>'; }
  if (cell.mom != null) { p.classList.add('mom', 'f-grin'); html += '<i class="bow"><i></i></i>'; }
  if (cell.painter) html += '<i class="beret"></i>';
  // Gift: a ribbon and a bow (coral on a yellow one). Rainbow: every color, smiling.
  if (cell.gift) { p.classList.add('gift'); if (cell.c === 'y') p.style.setProperty('--rb', '#ee6b7d'); html += '<i class="gbow"></i>'; }
  if (cell.rainbow) p.classList.add('rainbow');
  // Prisa: its count on a badge; de color, a ring of its color; en cadena, two links hang from it; con premio, a gold ring.
  if (cell.rush) html += `<i class="badge rushb${cell.rush <= 2 ? ' low' : ''}${cell.rushc ? ' rc' : ''}${cell.rushPrize ? ' prize' : ''}"><b>${cell.rush}</b></i><i class="mitt l"></i><i class="mitt r"></i>${cell.rushChain ? '<i class="link l"></i><i class="link r"></i>' : ''}`;
  // Pipo Imán: a horseshoe on its badge. Pipo Acordeón: pleats on the side its bellows grow; a square of its bellows is
  // only pleats (no face: it is the same pipo).
  if (cell.magnet != null) html += '<i class="pad t"></i><i class="pad b"></i><i class="pad l"></i><i class="pad r"></i>';
  if (cell.acc) { p.classList.add('acc'); html += `<i class="pleats ${accSide(cell.acc)}${cell.stretch ? ' long' : ''}"><i></i></i>`; }
  if (cell.fold) { p.classList.add('fold'); html = `<i class="bd"></i><i class="bellows ${accSide(cell.fold.map(v => -v))}${cell.tip ? ' tip' : ''}"><i></i></i>`; }
  // Jefe Sombra's pipo: lilac grey, no color, pale eyes.
  if (cell.shadow) { p.classList.add('shadow'); p.style.setProperty('--c', '#9e97ba'); }
  if (cell.tape) p.classList.add('tapey');
  if (cell.arrow) html += `<i class="badge arrow ${cell.arrow}"></i>`;
  // Pipo Cartero: his cap and his letter. Blown by Jefe Ventilador: a little swirl of wind.
  if (cell.mail) { p.classList.add('mail'); p.style.setProperty('--c', '#93a6e0'); html += '<i class="cap"></i><i class="letter"></i>'; }
  if (cell.blown) html += `<i class="gust">${windSvg()}</i>`;
  // Pipo Espejo: silver, a reflection across it; copied, a silver edge. Inked: ink blue, drips from its top, white mouth.
  if (cell.mirror) { p.classList.add('mirror'); p.style.setProperty('--c', '#dde3eb'); html = html.replace('<i class="bd"></i>', '<i class="bd"></i>' + mirrorSvg()); }
  if (cell.mirrored) p.classList.add('mirrored');
  // Holo: the board's band of light across it (it sweeps twice and stays) and the twinkle in its top right corner.
  if (cell.holo) { p.classList.add('holo'); html = html.replace('<i class="bd"></i>', '<i class="bd"></i><i class="shine"></i>') + '<i class="glint"></i>'; }
  // Under Jefe Nube's cloud: a soft cloud over it (an empty square under it is only the cloud).
  if (cell.cloud) { p.classList.add('clouded'); if (!cell.c) p.classList.add('vapor'); html += '<i class="puff"></i>'; }
  if (cell.blot) { p.classList.add('blot'); p.style.setProperty('--c', '#4a4870'); html += '<i class="drip"></i>'; }
  p.innerHTML = html;
  return p;
}
// Which side of a Pipo Acordeón its bellows come out of: r, l, u or d.
const accSide = ([dx, dy]) => dx > 0 ? 'r' : dx < 0 ? 'l' : dy < 0 ? 'u' : 'd';
// A help as a tile: the helps bar, its cards, the gift's surprise.
function helpEl(kind) {
  if (kind === 'undo') return `<span class="help undo">${iconSvg('undo', 32)}</span>`;
  if (kind === 'rainbow') return '<span class="help rainbow"></span>';
  if (kind === 'rotate') return `<span class="help rotate">${iconSvg('turn', 32)}</span>`;
  if (kind === 'scissors') return `<span class="help scissors">${iconSvg('scissors', 32)}</span>`;
  if (['eraser', 'peeler', 'repaper', 'brush'].includes(kind)) return `<span class="help ${kind}">${iconSvg(kind, 32)}</span>`;
  return `<span class="help more"><i></i><i></i>${pipoEl({ c: '#6fb5a8', face: '' }).outerHTML}<i class="plus">+2</i></span>`;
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
// The format of everything saved here. When what is stored changes shape, bump it and turn older data into the new shape
// right here, before anything reads it. 1: as of 8 dic 2026 (data without the mark is this one too).
const DATA = 'pipo-data', DATA_VERSION = 1;
if (+localStorage.getItem(DATA) !== DATA_VERSION) localStorage.setItem(DATA, DATA_VERSION);
const SAVE = 'pipo-save', LEVEL_SAVE = 'pipo-level';
const progress = load('pipo-progress', {}); // { bookId: [stars per level] }
const dailyDone = load('pipo-daily', []); // day keys won
const seen = load('pipo-seen', {}); // tutorial steps and mechanic cards already shown
const markSeen = k => { seen[k] = 1; store('pipo-seen', seen); };
let best = +(localStorage.getItem('pipo-best') || 0);
let G = null; // { mode: 'endless'|'level'|'tutorial', grid, tray, score, combo, sinceClear, ... } levels add { src, def, movesLeft, goals, boss, roll }
let busy = false, over = false, shown = 0, cardDue = false; // cardDue: a level's card is on its way, pieces wait for it

// ---------- Screens ----------
// Changing screens: the new one rises whole over the old one, its color and all; going home, the old one drops away instead.
// Already there (next level, next tutorial step) nothing moves.
function show(id, back = id === 'home') {
  if (id === 'home' && stale) location.reload();
  const to = $('#' + id), from = [...document.querySelectorAll('.screen')].find(s => s !== to && !s.classList.contains('hide'));
  for (const s of document.querySelectorAll('.screen.moving')) { s.getAnimations().forEach(a => a.cancel()); s.classList.remove('moving'); s.removeAttribute('style'); if (s !== to) s.classList.add('hide'); }
  to.classList.remove('hide'); unkeep(to);
  if (id === 'game') fit();
  if (!from) return;
  // The screen being left keeps the colors it had.
  if (colorsBefore) for (const k in colorsBefore) from.style.setProperty(k, colorsBefore[k]);
  from.classList.add('moving'); to.classList.add('moving');
  const top = back ? from : to, under = back ? to : from;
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

// The count home's notebook last showed, and the one to bump up from (see homeUI and homeIntro).
let homeCount = null, bump = null;
// Home's notebook slammed down from the front onto the bottom of the screen at t: a thump and a little dust.
function bookletSlam(t) {
  const bl = $('#booklet');
  if (calm()) return bl.animate({ opacity: [0, 1] }, { duration: 260, delay: t, easing: 'ease', fill: 'both' });
  setTimeout(() => {
    if ($('#home').classList.contains('hide')) return;
    sfx.slam(); haptic.place();
    const r = bl.getBoundingClientRect();
    // Grey dust, bigger, from both sides and the middle of where it lands (white dust did not show on home's light grey).
    for (const x of [r.left + 4, r.left + r.width / 2, r.right - 4]) puff({ getBoundingClientRect: () => ({ left: x - 22, top: Math.min(r.bottom, innerHeight) - 40, width: 44, height: 40 }) }, false, { color: '#d2d7e0', big: 1.4 });
  }, t + 320);
  return bl.animate([{ transform: 'translateY(-30vh) scale(2.3) rotate(-10deg)', opacity: 0 }, { transform: 'scale(0.96)', opacity: 1, offset: 0.72 }, { transform: 'none', opacity: 1 }],
    { duration: 440, delay: t, easing: 'cubic-bezier(0.55, 0, 0.8, 0.4)', fill: 'both' });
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
  // The notebook comes last, slammed down from the front onto the bottom of the screen: a thump and a little dust.
  const bl = $('#booklet'), slamAt = 760 + items.length * 50;
  if (!bl.classList.contains('hide')) {
    const t = slamAt;
    anims.push(bookletSlam(delay + t));
    // A level more won since home last showed: the old count, then it goes up once the notebook has landed.
    const sm = $('#front .lbl small'), now = sm?.textContent;
    if (bump != null && sm) {
      sm.textContent = now.replace(/^\d+/, bump); bump = null;
      setTimeout(() => { sm.textContent = now; if (!calm()) { animOnce(sm, 'up', 560); sfx.pick(); } }, delay + t + 520);
    }
  }
  // Today's challenge done: its sticker slaps onto the button with a splat, well after the notebook's thump (its own
  // hit lands about half a second later, never on top of it).
  const ok = $('#daily-ok');
  if (!ok.classList.contains('hide') && !$('#home .modes').classList.contains('hide')) {
    const t = delay + slamAt + 600;
    if (calm()) anims.push(at(ok, { opacity: [0, 1] }, 200, t - delay, 'ease'));
    else {
      anims.push(at(ok, [{ transform: 'scale(2.4) rotate(-25deg)', opacity: 0 }, { transform: 'scale(0.88)', opacity: 1, offset: 0.7 }, { transform: 'none', opacity: 1 }], 380, t - delay, 'cubic-bezier(0.55, 0, 0.8, 0.4)'));
      setTimeout(() => {
        if ($('#home').classList.contains('hide')) return;
        sfx.snap(); haptic.snap();
        const sp = document.createElement('span'); sp.className = 'splat';
        sp.style.cssText = `left:${ok.offsetLeft + ok.offsetWidth / 2}px;top:${ok.offsetTop + ok.offsetHeight / 2 - 2}px`;
        sp.innerHTML = [0, 45, 90, 135, 180, 225, 270, 315].map(a => `<i style="--a:${a}deg"></i>`).join('');
        ok.after(sp); setTimeout(() => sp.remove(), 500);
      }, t + 300);
    }
  }
  // Mochi pops up from behind the sign with a little confetti of the game's colors (Mau, 12 dic 2026).
  if (!calm()) setTimeout(() => {
    const m = svg.querySelector('.rise'); if (!m || $('#home').classList.contains('hide')) return;
    const r = m.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height * 0.3, u = Math.min(r.width, 90) * 0.95;
    'rybgo'.split('').forEach((c, k) => bits({ left: x - u / 2 + (k - 2) * u * 0.18, top: y - u / 2, width: u, height: u }, BASE[c], 6, { size: 12, ms: [800, 1150] }));
  }, delay + 960);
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
  // Test mode: a red sticker on the logo says nothing is saved.
  $('#logo').innerHTML = logoSvg(SCREENS.home) + (devOn ? '<span class="dev-tag">Modo pruebas</span>' : '');
  // The record belongs to endless, so it lives on its tile (once there is one).
  $('#home-best').textContent = short(best);
  $('#home-rec').classList.toggle('hide', !best);
  const next = nextLevel();
  const halfway = !devOn && load(LEVEL_SAVE, null);
  $('#next-label').textContent = devOn ? `Nivel ${devAt()}` : halfway ? `Nivel ${levelNumber(halfway.book, halfway.level)}` : next ? `Nivel ${next.n}` : 'Infinito';
  $('#next b').textContent = halfway ? 'Seguir' : 'Jugar';
  $('#play b').textContent = localStorage.getItem(SAVE) ? 'Seguir' : 'Infinito';
  $('#daily-ic').innerHTML = iconSvg('cal', 36);
  $('#daily-ok').classList.toggle('hide', !dailyDone.includes(dayKey()));
  for (const el of [$('#home .modes'), $('#gear')]) el.classList.toggle('hide', fresh());
  // The notebook being played, at the bottom: a tap opens its sheet (Mau, D4 of dev/cuadernos.html).
  const b = nowBook(), bk = BOOKS[b], info = bookInfo(b), front = $('#front');
  $('#booklet').classList.toggle('hide', fresh());
  front.innerHTML = coverHtml(bk, bookLevels(bk).at(-1), info);
  front.setAttribute('aria-label', `Cuaderno ${bk.name}`);
  // A level more won in it since home last showed: home's intro shows the old count and bumps it up.
  bump = homeCount?.b === b && info.done > homeCount.done ? homeCount.done : null;
  homeCount = { b, done: info.done };
  devBar();
}
// (Whatever card was up goes too: leaving test mode from the Lab in the middle of a boss's card left it open.)
// The top bar's buttons of screen scr are scraps of paper (a notebook's, or plain white): each one torn from
// somewhere else on the sheet, so its print (lines, dots, blobs) never sits the same way twice.
// On a screen in view (a new level in the game) each scrap flips over to show its new paper, one after the other.
function scraps(scr, paper) {
  const r = (a, b) => a + Math.random() * (b - a), btns = [...scr.querySelectorAll('.topbar .ib')];
  const tear = b => { for (const [k, v] of Object.entries({
    '--ax': r(10, 45) + '%', '--ay': r(10, 90) + '%', '--bx': r(55, 90) + '%', '--by': r(10, 90) + '%',
    '--sx': r(0, 9) + 'px', '--sy': r(0, 11) + 'px', '--mx': r(4, 14) + 'px', '--ang': r(-30, 30) + 'deg' })) b.style.setProperty(k, v); };
  const apply = () => { if (paper) scr.dataset.paper = paper; else delete scr.dataset.paper; };
  if (scr.classList.contains('hide') || calm()) { apply(); btns.forEach(tear); return; }
  btns.filter(b => b.offsetParent).forEach((b, k) => {
    const out = b.animate({ transform: ['none', 'scaleX(0) rotate(-6deg)'] }, { duration: 150, delay: k * 90, easing: 'cubic-bezier(0.55, 0, 1, 0.45)', fill: 'forwards' });
    out.finished.then(() => {
      if (k === 0) apply();
      tear(b); out.cancel();
      b.animate({ transform: ['scaleX(0) rotate(6deg)', 'scaleX(1.08)', 'none'], offset: [0, 0.65, 1] }, { duration: 320, easing: 'cubic-bezier(0.2, 0.8, 0.3, 1)' });
    }, () => {});
  });
  if (!btns.some(b => b.offsetParent)) apply();
}
// Out of the game: what was on screen for it goes.
function leaveGame() { if (G) forfeit(); G = null; closeModal(); document.querySelectorAll('.boss-in, .mochi-cheer').forEach(e => e.remove()); stopHint(); peeling?.remove(); peeling = null; }
function goHome() { leaveGame(); paint(SCREENS.home, HOME_BG); show('home'); homeUI(); homeIntro(250); }
$('#play').onclick = () => { tap(); const s = localStorage.getItem(SAVE); s ? resume(JSON.parse(s)) : newGame(); };
$('#next').onclick = () => {
  tap();
  // Test mode: one level after another in its own run, saving nothing of the real one.
  if (devOn) { const at = DEV_LEVELS[devAt()]; return startLevel(at.b, at.i, true); }
  if (fresh()) return startTutorial();
  playOn().go();
};
// Where «Jugar» goes now (also the tutorial's last button): the test run's level, the level left halfway,
// the next level to win, or endless when every one is won.
function playOn() {
  if (devOn) { const n = devAt(), at = DEV_LEVELS[n]; return { text: `Jugar nivel ${n}`, go: () => startLevel(at.b, at.i, true) }; }
  const halfway = load(LEVEL_SAVE, null);
  if (halfway) return { text: `Jugar nivel ${levelNumber(halfway.book, halfway.level)}`, go: () => resumeLevel(halfway) };
  const n = nextLevel();
  return n ? { text: `Jugar nivel ${n.n}`, go: () => startLevel(n.b, n.i) } : { text: 'Jugar Infinito', go: newGame };
}
// Home's way to the daily challenge, as to the shelf: home's things go, then the week builds.
$('#daily-btn').onclick = async () => {
  if (booking) return;
  tap(); booking = true;
  if (!calm()) {
    for (const el of document.querySelectorAll('#logo, #home .menu, #booklet')) anim(el, { opacity: [1, 0], transform: ['none', 'scale(0.97)'] }, 200, 0, 'ease', 'forwards');
    gearOut(); await wait(240);
  }
  showDaily(true); booking = false;
};
$('#gear').onclick = () => { tap(); showSettings(); };
// Home's way to the shelf (half of the last row, beside Reto del día): home's things go and the shelf builds.
$('#shelf-btn').onclick = async () => {
  if (booking) return;
  tap(); booking = true;
  if (!calm()) {
    for (const el of document.querySelectorAll('#logo, #home .menu, #booklet')) anim(el, { opacity: [1, 0], transform: ['none', 'scale(0.97)'] }, 200, 0, 'ease', 'forwards');
    gearOut(); await wait(240);
  }
  showShelf(true); booking = false;
};
$('#to-home').onclick = () => {
  if (busy) return;
  tap(); save();
  goHome();
};
// A notebook's level, however it was opened: the first button always goes home, the second to its notebook (Mau, 12 dic 2026).
$('#to-book').onclick = () => {
  if (busy) return;
  tap(); save();
  backToBook();
};
// Restart asks first: a stray tap must not throw away a level in progress.
$('#restart').onclick = () => {
  if (busy || drag) return;
  tap();
  modal({ title: '¿Empezar de nuevo?', close: true, cls: 'stacked', icon: mascotSvg('worried', 96, MO, wear()), body: '<p>Perderás el avance de este intento.</p>',
    buttons: [{ text: 'Seguir jugando', cls: 'grey', fn: () => {} }, { text: 'Reintentar', cls: 'red', fn: fromScratch, swap: 'same' }] });
};
// Back home from the daily challenge: its things go, then home builds itself again.
$('#daily-back').onclick = async () => {
  if (booking) return;
  tap(); booking = true;
  if (!calm()) {
    barOut($('#daily'), true); titleRun(false, 0, $('#daily-title'));
    [...document.querySelectorAll('#week .day, #today')].forEach((el, i) => anim(el, { transform: ['none', 'translateY(18px)'], opacity: [1, 0] }, 200, i * 16, EASE_IN, 'forwards'));
    keepColors($('#daily .bk-bar'), $('#daily-title'));
    paint(SCREENS.home, HOME_BG);
    await wait(620); // the tape is all off before home comes
  }
  // Home builds itself again, as always (Mau, 12 dic 2026).
  homeBack(); homeIntro(0);
  booking = false;
};
$('#front').onclick = () => { if (booking) return; tap(); openBook(nowBook(), $('#front .nb')); };
$('#book-home').onclick = () => { tap(); closeBook('home'); };
$('#book-shelf').onclick = () => { tap(); closeBook('shelf'); };
$('#books-home').onclick = () => { tap(); leaveShelf(); };
const isLevel = () => G?.mode === 'level';
// Helps belong to the notebooks: not in the daily challenge nor in endless (Mau, 12 dic 2026).
const withHelps = () => isLevel() && G.src === 'book';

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
    // The buttons in a column on the left (44, tucked 8 into the air beside the board), the board, and the title, the
    // sticker and the tray just as wide on the right.
    const w = innerWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    byW = ((w - 20 - 56) / 2 - (N - 1) * GAP - 16) / (N + 2 * TAB);
    byH = (innerHeight - safe - fixed + 18) / (N + 2 * TAB);
  } else {
    // The height leaves room for the top bar (56), the sticker (60 and its air), the tray (about 3.3 cells), the helps bar
    // (a cell, its 16px and 10px of air: kept in every game, so the board does not move when it comes) and the tab rooms.
    byH = (innerHeight - safe - 56 - 72 - fixed - 24 + 22 - 26) / (N + 4.3 + 2 * TAB);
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
  if (!$('#game').classList.contains('hide')) stage.layout({ cell: CELL, gap: GAP, pc: TRAY.pc });
}
// Turning the phone: size the board again once the new layout is in. Safari gives the new size late (sometimes after
// the resize event), so it measures on the next frame and again a little later, and on any change of the page's size.
let refitT = [];
// (Every screen takes the board's width, so it is measured whatever screen is up.)
const refitNow = () => fit();
const refit = () => {
  refitT.forEach(clearTimeout);
  requestAnimationFrame(refitNow);
  refitT = [150, 400, 800].map(ms => setTimeout(refitNow, ms));
};
addEventListener('resize', refit);
addEventListener('orientationchange', refit);
visualViewport?.addEventListener('resize', refit);
sideways.addEventListener('change', refit);
fit();
new ResizeObserver(refit).observe(document.documentElement);

// ---------- Board ----------
// The board is drawn on the canvas (stage.js); the page keeps its empty slots for the layout and to be measured.
const board = $('#board');
const slots = [];
for (let i = 0; i < N * N; i++) { const s = document.createElement('div'); s.className = 'slot'; board.append(s); slots.push(s); }
const slot = (x, y) => slots[y * N + x];
const slotRect = (x, y) => slot(x, y).getBoundingClientRect();
const room = () => G.grid.flat().filter(c => !isHole(c)).length;
// how: { born, delay } pops it out of its square, surprised (same entrance as the tray); { move, delay } plays a move (in, slap, tear).
function drawCell(x, y, how) { const cell = G.grid[y][x]; stage.put(x, y, isHole(cell) || cell?.vapor ? null : cell, how); }
// The paper under the board: torn and closed squares (holes that are not the shape), carbon paper and its marks.
// hop: squares that just changed.
// Papel plegado: each square of a fold (its first one says how many lines are left and hints at what it keeps). Papel
// perforado: its line's squares, dotted on the side that stays.
const paperOf = (x, y) => {
  const c = G.grid[y][x];
  if (c?.folded != null) {
    // Papel enrollado: one sheet over its block, rolled up along the side that faces the board (side), with its count
    // (no colors of what it keeps: Mau, they read as goals).
    const f = G.folds[c.folded], xs = f.cells.map(q => q[0]), ys = f.cells.map(q => q[1]), kept = f.cells.map(q => q[2]).filter(Boolean);
    const box = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
    const side = box[2] === N - 1 && box[0] > 0 ? 'l' : box[0] === 0 && box[2] < N - 1 ? 'r' : box[3] === N - 1 && box[1] > 0 ? 't' : 'b';
    return { fold: true, id: c.folded, box, side, n: f.left };
  }
  const perf = G.perf?.find(p => (p.k === 'row' ? y : x) === p.i), base = c?.torn ? { torn: true } : c?.shut ? { shut: true } : G.paper?.[y]?.[x] || null;
  // The line to fill is paler (Mau: only that line), and its two ends carry scissors (ends).
  if (!perf) return base;
  const out = { ...base };
  if (perf) { out.perf = perf.k === 'row' ? [0, -perf.side] : [-perf.side, 0]; const along = perf.k === 'row' ? x : y; out.ends = along === 0 ? -1 : along === N - 1 ? 1 : 0; }
  return out;
};
function paperUI(hop = [], enter = null) { stage.setSeams(G.seams || [], [], enter); stage.setLamps(G.grid.flatMap((r, y) => r.flatMap((c, x) => c?.lamp && c.lit ? [[x, y]] : [])), enter); stage.setPicture(G.def?.picture || null); stage.setPaper(G.grid.flatMap((row, y) => row.map((_, x) => paperOf(x, y))), hop, enter); }
const voidList = () => G.grid.flat().map(c => isHole(c) && !c.torn && !c.shut && !c.mailbox && c.folded == null);
function drawBoard(enter, morph = false) {
  // A new level's board may change shape first (see setVoids); its pipos wait for their squares.
  const lead = stage.setVoids(voidList(), morph);
  stage.setCloud(G.cloud?.cells || null, false);
  paperUI([], enter ? lead + 40 : null);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) drawCell(x, y, enter && G.grid[y][x] ? { born: true, delay: lead + 80 + (x + y) * 30 } : null);
  waitUI(false);
  crowdUI();
}
function crowdUI() {
  const crowded = filledCount(G.grid) >= room() * 0.68;
  stage.setCrowded(crowded);
}

// Girar and Tijeras (see toolOn): kind, the piece it works on, i, and k: Girar's quarter turns, or which of the piece's
// cuts Tijeras shows (0: none; cuts: the piece's cuts). The tray shows that piece turned, or open at the cut.
let tool = null;
const shownTray = () => G.tray.map((p, j) => {
  if (!p || tool?.i !== j || !tool.k) return p;
  return tool.kind === 'rotate' ? turnPiece(p, tool.k) : layCut(p, tool.cut);
});
// A cut piece in its area: the far half moves off along the cut, with an empty square between the halves; if that would
// spill out of the 5×5 area, it goes where it fits that moves it least (beside or under the other half).
function layCut(p, cut) {
  const near = new Set(cut.part), A = p.shape.filter((_, k) => near.has(k)), dir = cut.axis === 0 ? [1, 0] : [0, 1];
  let best = null;
  for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) {
    const all = p.shape.map(([x, y], k) => near.has(k) ? [x, y] : [x + dx, y + dy]);
    const B = all.filter((_, k) => !near.has(k));
    if (B.some(([x, y]) => A.some(([ax, ay]) => Math.abs(ax - x) + Math.abs(ay - y) < 2))) continue;
    const [w, h] = dims(all.map(([x, y]) => [x - Math.min(...all.map(c => c[0])), y - Math.min(...all.map(c => c[1]))]));
    if (w > 5 || h > 5) continue;
    const score = Math.abs(dx - dir[0]) + Math.abs(dy - dir[1]) + w * h / 100;
    if (!best || score < best.score) best = { score, all, dx, dy };
  }
  const mx = Math.min(...best.all.map(c => c[0])), my = Math.min(...best.all.map(c => c[1]));
  return { ...p, shape: best.all.map(([x, y]) => [x - mx, y - my]), split: { part: cut.part, gap: p.shape.map((_, k) => near.has(k) ? [0, 0] : [best.dx, best.dy]) } };
}
// ---------- Tray: a second, smaller board. Each piece sits on the squares of its own 5×5 area ----------
// Drawn on the canvas too; the page keeps the three areas, and the whole area grabs its piece: a bigger target for small fingers.
for (let i = 0; i < 3; i++) {
  const zone = document.createElement('div'); zone.className = 'zone';
  zone.addEventListener('pointerdown', e => {
    if (!G?.tray[i]) return;
    // With Girar or Tijeras on, a tap works the piece and only a real drag picks it up (no jump on a tap).
    if (tool && !over && !busy && !drag) { e.preventDefault(); pending = { i, id: e.pointerId, x: e.clientX, y: e.clientY }; return; }
    startDrag(e, i);
  });
  $('#tray').append(zone);
}
// enter: they pop out of their squares one by one, surprised, then settle. The ones that fit nowhere fade.
const renderTray = (enter = false) => { const t = shownTray(); stage.setTray(t, enter, t.map(p => !!p && !fitsAnywhere(G.grid, p.shape))); };
// The new pieces come in (the engine dealt them: refill).
function freshTray() { renderTray(true); sfx.tray(); }

// ---------- Drag ----------
let drag = null, pending = null;
addEventListener('pointermove', e => {
  if (!pending || e.pointerId !== pending.id || Math.hypot(e.clientX - pending.x, e.clientY - pending.y) < 10) return;
  const { i, x, y } = pending; pending = null; startDrag(e, i, null, { x, y });
});
addEventListener('pointerup', e => { if (!pending || e.pointerId !== pending.id) return; const { i, x, y } = pending; pending = null; toolTap(i, x, y); });
addEventListener('pointercancel', () => { pending = null; });
// i: the tray's piece; help: a piece that comes from the helps bar instead (the rainbow; i is -1).
// at: where the finger went down (a drag that waited to see it was not a tap).
function startDrag(e, i, help, at = { x: e.clientX, y: e.clientY }) {
  if (over || busy || drag || cardDue) return;
  e.preventDefault(); audio(); sfx.pick(); haptic.pick();
  stopHint();
  let p = help || shownTray()[i], keep;
  // A piece open at a cut: the finger takes the half it is on; the other half stays in the tray.
  if (p.split) {
    const r = stage.pieceRect(i), [pw0, ph0] = dims(p.shape), near = (k) => { const [x, y] = p.shape[k]; return Math.hypot(r.left + (x + 0.5) * r.width / pw0 - at.x, r.top + (y + 0.5) * r.height / ph0 - at.y); };
    const part = p.split.part, rest = p.shape.map((_, k) => k).filter(k => !part.includes(k));
    const mine = Math.min(...part.map(near)) <= Math.min(...rest.map(near)) ? part : rest;
    p = { ...pieceOf(G.tray[i], mine), cutIdx: mine }; keep = mine;
  }
  const [w, h] = dims(p.shape);
  const pw = w * CELL + (w - 1) * GAP, ph = h * CELL + (h - 1) * GAP;
  // With a finger the piece rides above it so it stays visible; with a mouse it is centered.
  const lift = e.pointerType === 'mouse' ? ph / 2 : ph + CELL * 1.1;
  drag = { i, p, pw, ph, lift, gx: null, gy: null, ok: false, id: e.pointerId };
  // While a piece is carried the board shows as always (Girar's and Tijeras' fade and ring wait in the tray).
  $('#game').classList.add('dragging');
  stage.dragStart(p); if (i >= 0) stage.pieceLift(i, true, keep);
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
  drag.ok = fits(G.grid, drag.p.shape, gx, gy, G.seams);
  if (!drag.ok) return stage.clearPreview();
  sfx.snap(); haptic.snap();
  // Its squares tint, and the lines it would fill turn gold.
  const g = G.grid.map(r => r.slice());
  for (const [x, y] of drag.p.shape) g[gy + y][gx + x] = { c: drag.p.c };
  // Papel encerado: the preview shows where each square will end up.
  const slid = waxSlide(g, G.paper, drag.p.shape.map(([x, y]) => [gx + x, gy + y]), G.seams);
  const dest = drag.p.shape.map(([x, y]) => { const m = slid.find(s => s[0] === gx + x && s[1] === gy + y); return m ? [m[2], m[3]] : [gx + x, gy + y]; });
  const { rows, cols } = fullLines(g);
  // Papel perforado: filling its line, all that would go with it turns gold too.
  const tearing = (G.perf || []).filter(p => (p.k === 'row' ? rows : cols).includes(p.i));
  const zone = tearing.flatMap(p => G.grid.flatMap((r, y) => r.map((c, x) => [x, y, c])).filter(([x, y, c]) => (!isHole(c) || c?.torn) && ((p.k === 'row' ? y : x) - p.i) * p.side >= 0).map(([x, y]) => [x, y]));
  const box = zone.length ? [Math.min(...zone.map(q => q[0])), Math.min(...zone.map(q => q[1])), Math.max(...zone.map(q => q[0])), Math.max(...zone.map(q => q[1]))] : null;
  stage.preview(dest, COLORS[drag.p.c] || drag.p.c,
    [...rows.flatMap(r => lineCells('row', r, g)), ...cols.flatMap(c => lineCells('col', c, g)), ...zone], box);
}
function endDrag(e) {
  if (!drag || e.pointerId !== drag.id) return;
  $('#game').classList.remove('dragging');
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
// i: the tray's piece, or -1 for the rainbow help (it costs no piece, and the board does not take a turn).
async function place(i, p, gx, gy) {
  busy = true;
  lab.before?.();
  sfx.place(p.shape.length);
  const help = i < 0, level = isLevel();
  // Deshacer can bring the game back to how it was before this piece.
  const turn = !help && tool?.kind === 'rotate' && tool.i === i ? tool.k : 0, cut = !help && p.cutIdx;
  const used = turn ? 'rotate' : cut ? 'scissors' : null;
  if (level) G.last = { kind: help ? 'rainbow' : 'piece', snap: snapshot(G), gained: [], used };
  if (help) spend('rainbow');
  else if (!cut) stage.pieceUsed(i);
  if (used) spend(used);
  const was = tool;
  if (tool) toolOff(false);
  // The engine resolves the move one step at a time; each step is animated before the next one happens.
  const a = help ? { help: 'rainbow', x: gx, y: gy } : { i, x: gx, y: gy, ...(turn && { turn }), ...(cut && { cut }) };
  const hold = RESCUERS.filter(k => bag()[k] > 0);
  if (level && hold.length) a.hold = hold;
  const steps = move(G, a);
  const { res } = steps.next().value;
  // The other half stays in the tray; another piece turned or opened while the tool was on goes back as it was.
  if (cut || was?.k) renderTray();
  if (was?.k && was.i !== i && was.kind === 'rotate') stage.pieceTurn(was.i, was.k * 90);
  waitUI(false);
  // Haptics fire here, still inside the touch: iPhone only lets them through like this.
  if (!res.lines) haptic.place(); else if (res.combo > 1) haptic.combo(res.combo); else haptic.clear(res.lines);
  // The new ones stick (even if the line takes them right away).
  // (One put on a glue spot lands stuck: the glue leaves the paper and spreads under it.)
  const stuck = new Set(res.stuck.map(([x, y]) => y * N + x));
  // (Papel encerado: a square that slid is drawn where it ended up and glides there from where it landed.)
  p.shape.forEach(([x, y], k) => {
    const s = res.slid?.find(m => m[0] === gx + x && m[1] === gy + y), [X, Y] = s ? [s[2], s[3]] : [gx + x, gy + y];
    const cell = p.cells?.[k] || { c: p.c }, on = stuck.has(Y * N + X);
    stage.put(X, Y, on ? { ...cell, glue: true } : cell, { move: s ? null : 'slam' });
    if (on) stage.splat(X, Y);
  });
  if (res.slid?.length) { stage.slide(res.slid, 420); sfx.boing(); await wait(360); }
  if (stuck.size) paperUI();
  nudgeAround(p.shape.map(([x, y]) => [gx + x, gy + y]));
  const [w, h] = dims(p.shape);
  const cx = gx + (w - 1) / 2, cy = gy + (h - 1) / 2;

  if (level) bagUI();
  // A Camaleón negro next to the piece takes its color with a hop, before anything else.
  if (res.tinted.length) { await wait(140); sfx.boing(); for (const [x, y, cell] of res.tinted) stage.put(x, y, cell, { move: 'hop' }); await wait(280); }
  // A Pipo Espejo beside the piece copies what came (a copied painter paints right after, with the others).
  if (res.mirrored.length) await mirrorUI(res.mirrored);
  // A painter spreads its color around before the lines go.
  if (res.painted.length) { await wait(200); await Promise.all(res.painted.map(({ x, y, c, cells }) => stage.paint(x, y, cells, c))); }
  // Papel perforado: the squares beyond the line go with their pipos, and the board is smaller.
  // Costura: the stitches the lines (or a Cangrejo) cut pop off.
  if (res.unstitched?.length) { stage.setSeams(G.seams || [], res.unstitched); sfx.snap(); }
  const tear = res.tornOff.length ? tearUI(res.tornOff) : null;
  if (res.lines || res.quads?.length) await celebrate(res, cx, cy);
  await tear;
  if (res.post.length) await postUI(res.post);
  // Papel plegado: the folds count down; one at 0 unfolds and shows what it kept.
  if (G.folds) { if (res.unfolded.length) await unfoldUI(res.unfolded); else paperUI(); }
  // Jefe Nube: a line or an arrow through his cloud blows it away.
  if (res.dissipated.length) { stage.setCloud(null, true); sfx.poof(); const [x, y] = res.dissipated[0], r = slotRect(x, y); sticker(r.left + r.width / 2, r.top, '¡Despejado!', { tone: 'cool' }); haptic.combo(2); await wait(500); }
  // Prisa con premio peeled in time: «+2 piezas» from where it was, into the bag.
  if (level && res.prizes.length) { const [x, y] = res.prizes[0], r = slotRect(x, y); sfx.coin(); sticker(r.left + r.width / 2, r.top, (n => n === 1 ? '+1 pieza' : `+${n} piezas`)(res.prizes.length * P.rush.prize), { tone: 'gold' }); haptic.combo(2); bagUI(); }
  // Descubrir la lámina: the last square shown, the picture shines.
  if (res.revealed.length && G.goals?.some(g => g.kind === 'plate' && g.have >= g.need)) await plateUI();
  // Calcar: the figure is covered.
  if (res.traced) { stage.traced(); const br = board.getBoundingClientRect(); sticker(br.left + br.width / 2, br.top + br.height * 0.4, '¡Calcada!', { tone: 'gold', big: true, hold: 1500 }); haptic.combo(3); sfx.record(); await wait(1700); }
  crowdUI();
  // What went flies to its goals first, while the board still shows where it was; a gift opens after (Mau: the
  // other way the flight started from an empty board).
  if (level) {
    const flies = goalFlies(res) + 60;
    if (res.gifts.length) { await wait(flies); goalsUI(); await giftsOpen(res.gifts, res.helps); } else setTimeout(goalsUI, flies);
  }
  if (G.mode === 'tutorial') { busy = false; return tutorialNext(); }
  if (level) {
    if (G.boss && res.cleared) bossUI('hurt');
    // Matasellos put off: a seal cleaned in a combo gives the player one more piece before he stamps.
    if (G.boss && res.delayed) { const r = $('#turn').closest('.spit').getBoundingClientRect(); sticker(r.left + r.width / 2, r.bottom, '+1 turno', { tone: 'cool' }); haptic.snap(); }
  } else {
    if (!res.lines) { const r = slotRect(Math.round(cx), Math.round(cy)); floatPts(r.left + r.width / 2, r.top, '+' + res.points); }
    if (res.lines) setTimeout(addScore, 700); else addScore();
    if (res.boardClear) { G.theme = ((G.theme || 0) + 1) % THEMES.length; await wait(350); applyTheme(G.theme, true); }
  }
  lampUI(res.lit || []);
  comboUI(res.lines > 0);
  // Then what the board does on its own: the boss spits, the roll drops a tape pipo, rush counts down (and at 0 gets
  // taped), moms put babies down, masking tape sticks itself on. Then new pieces, or the end.
  let fresh = false, end = null;
  for (const st of steps) {
    if (st.step === 'mirror') await mirrorUI(st.cells);
    if (st.step === 'win') { busy = false; lab.after?.(); return winLevel(); }
    if (st.step === 'boss' && st.cells.act != null) await maestroActUI(st.cells);
    else if (st.step === 'boss') { if (!st.cells.length && !st.cells.faded?.length && !(st.act === 'sombra' && st.cells.aiming)) { if (G.boss) bossUI(); } else { if (!st.cells.aiming) sfx.attack(); if (st.act === 'urraca') await bossSteal(st.cells); else if (st.act === 'cucu') await bossPush(st.cells); else if (st.act === 'borron') await bossRub(st.cells); else if (st.act === 'matasellos') await bossStamp(st.cells); else if (st.act === 'pegamento') await bossGlue(st.cells); else if (st.act === 'tinta') await bossInk(st.cells); else if (st.act === 'capitas') await bossGuard(st.cells); else if (st.act === 'brochazo') await bossDaub(st.cells); else if (st.act === 'remache') await bossStaple(st.cells); else if (st.act === 'rollo' || st.act === 'contrarreloj') await bossRollo(st.cells); else if (st.act === 'arrugon' || st.act === 'cristal' || st.act === 'compas') await bossRumple(st.cells); else if (st.act === 'pliegue') await bossPleat(st.cells); else if (st.act === 'fan') await bossBlow(st.cells); else if (st.act === 'sombra') await bossShade(st.cells); else if (st.act === 'nube') await bossCloud(st.cells); else await bossSpit(st.cells); } }
    if (st.step === 'roll' && st.cell) await rollFall(st.cell);
    if (st.step === 'rush') {
      for (const [x, y] of st.ticked) if (G.grid[y][x]?.rush) drawCell(x, y, G.grid[y][x].rush <= 2 ? { move: 'jump' } : undefined);
      if (st.taped.length) await rushTaped(st.taped, st.chained);
    }
    if (st.step === 'magnet' && st.moves.length) await magnetPull(st.moves);
    if (st.step === 'grow' && st.cells.length) await accGrow(st.cells);
    if (st.step === 'mom') {
      st.kids.forEach(([x, y, mx, my], k) => setTimeout(() => stage.baby(x, y, mx, my, G.grid[y][x]), k * 160));
      if (st.kids.length) await wait(st.kids.length * 160 + 420);
    }
    if (st.step === 'strip' && st.cells.length) await wait(stage.stick(st.cells, (x, y) => G.grid[y][x]));
    // Marea de cinta: each growing strip sticks one square further (its old end loses its torn edge).
    if (st.step === 'tide' && st.cells.length) { st.cells.forEach(([, , x, y]) => drawCell(x, y)); await wait(stage.stick(st.cells.map(([x, y]) => [x, y]), (x, y) => G.grid[y][x])); }
    // Infinito: a new stage (a big sticker and a new sheet of colors), and the board taping a pipo or rushing it.
    if (st.step === 'stage') await stageUI(st.stage);
    if (st.step === 'pest' && st.cells.length) {
      const old = st.cells.filter(([, , k]) => k === 'old'), rush = st.cells.filter(([, , k]) => k === 'rush');
      if (old.length) await rushTaped(old);
      rush.forEach(([x, y]) => drawCell(x, y, { move: 'jump' }));
      if (rush.length) { const [x, y] = rush[0], r = slotRect(x, y); sticker(r.left + r.width / 2, r.top, '¡Prisa!', { tone: 'hot' }); haptic.place(); await wait(560); }
    }
    if (st.step === 'tidy') { goalsUI(); if (st.over == null) { const br = board.getBoundingClientRect(); sticker(br.left + br.width / 2, br.top + br.height * 0.45, '¡Impecable!', { tone: 'gold', big: true }); haptic.combo(3); await wait(600); } }
    if (['boss', 'roll', 'mom', 'strip', 'tide', 'magnet', 'grow', 'pest'].includes(st.step)) waitUI(true);
    if (st.step === 'tray') { fresh = true; await wait(120); freshTray(); }
    if (st.step === 'lose') end = st.why;
  }
  if (!fresh) G.tray.forEach((t, k) => { if (t) stage.pieceDead(k, !fitsAnywhere(G.grid, t.shape)); });
  // Nothing fits as it is (but one would turned, cut or with a pipo erased): Girar, Tijeras or Borrador asks to be used.
  if (!end && level) stuckHint();
  busy = false;
  lab.after?.();
  if (end) return !level ? gameOver() : loseLevel(end === 'moves' ? 'Sin piezas' : 'Sin espacio');
  save();
}

// Pipo Espejo: each one that copied turns round as the copy; «¡Copiado!» and its goal.
async function mirrorUI(list) {
  await wait(120);
  list.forEach(([x, y, fx, fy], k) => stage.mirrorFlip(x, y, G.grid[y][x], [fx, fy], k * 140));
  const r = slotRect(list[0][0], list[0][1]);
  setTimeout(() => sticker(r.left + r.width / 2, r.top, list.length > 1 ? `¡Copiado! ×${list.length}` : '¡Copiado!', { tone: 'cool' }), 300);
  haptic.snap();
  await wait(list.length * 140 + 520);
  if (isLevel()) goalsUI();
}
// Descubrir la lámina, all of it shown: every pipo on it goes and the picture shines; then it comes off the board as a big
// sticker, like a help out of a gift (rays, sparkles, confetti, «¡Era un pez!»), and stays until a tap (or «Seguir»), so
// it can be seen; then it goes and the game goes on (the win, if that was the last goal).
async function plateUI() {
  if (G.plateSeen) return;
  G.plateSeen = true;
  await wait(400);
  stage.plateDone(goalsDone(G));
  haptic.combo(3); sfx.record();
  await wait(calm() ? 300 : 1100);
  await pictureReveal(G.def?.picture);
}
async function pictureReveal(name) {
  const P = PICTURE_ART[name] || PICTURE_ART.fish, br = inGame(board.getBoundingClientRect()), layer = document.createElement('div');
  const mid = { x: br.x + br.w / 2, y: br.y + br.h * 0.42 };
  layer.className = 'gift-fx picture-fx';
  layer.innerHTML = '<i class="gift-dim"></i>'
    + `<div class="greveal" style="left:${mid.x}px;top:${mid.y}px;--ch:${168 * Math.max(1, P.H / P.W)}px"><i class="grays"></i>`
    + `${[...Array(6).keys()].map(k => `<i class="spark" style="--a:${k * 60 - 50}deg;--r:${k % 2 ? 150 : 128}px;--s:${k % 2 ? 28 : 40}px"></i>`).join('')}`
    + `<div class="gcard pcard" style="--w:${Math.max(1, P.W / P.H)};--h:${Math.max(1, P.H / P.W)}"><div class="gsheet"><div class="pic">${pictureFullSvg(name)}</div></div><i class="gfold"></i></div>`
    + `<div class="gname">¡Era ${P.name}!</div><button class="btn go pgo">Seguir</button></div>`;
  $('#game').append(layer);
  const dim = layer.firstChild, box = layer.querySelector('.greveal'), card = box.querySelector('.gcard');
  const rays = box.querySelector('.grays'), name_ = box.querySelector('.gname'), go = box.querySelector('.pgo');
  box.style.setProperty('--hc', '#6c7bd6');
  const at = (el, frames, ms, o = {}) => el.animate(frames, { duration: ms, easing: EASE_OUT, fill: 'both', ...o });
  sfx.pure(); haptic.clear(2);
  if (calm()) at(box, { opacity: [0, 1] }, 200);
  else {
    at(dim, { opacity: [0, 1] }, 320, { easing: 'ease' });
    // Up off the board, turning, onto the middle with a little overshoot.
    at(card, [{ transform: 'translateY(60px) scale(0.3) rotate(-30deg)' }, { transform: 'translateY(-10px) scale(1.1) rotate(-1deg)', offset: 0.65 },
      { transform: 'rotate(-5deg)' }], 520, { easing: 'cubic-bezier(0.3, 0, 0.3, 1)' });
    await wait(260);
    at(rays, [{ transform: 'scale(0.5) rotate(0deg)', opacity: 0 }, { transform: 'scale(1.2) rotate(14deg)', opacity: 1, offset: 0.2 }, { transform: 'scale(1.3) rotate(40deg)', opacity: 1 }], 1300, { easing: 'linear' });
    const o = card.getBoundingClientRect(), from = { left: o.left + o.width / 2 - 110, top: o.top + o.height / 2 - 110, width: 220, height: 220 };
    const confetti = n => ['#ee6b7d', '#f5a04e', '#f2cf4a', '#6cc46a', '#5aaee8', '#a98be6'].forEach(col => bits(from, col, n, { size: 16, ms: [1500, 2100] }));
    confetti(6); setTimeout(() => confetti(3), 260);
    box.querySelectorAll('.spark').forEach((sp, k) => at(sp, [{ transform: 'scale(0) rotate(0deg)', opacity: 1 }, { transform: 'scale(1.1) rotate(45deg)', opacity: 1, offset: 0.4 },
      { transform: 'scale(0.9) rotate(70deg)', opacity: 1, offset: 0.7 }, { transform: 'scale(0) rotate(90deg)', opacity: 0 }], 900, { delay: k * 60, easing: 'ease-out' }));
    await at(name_, [{ transform: 'translateY(14px) scale(0.6) rotate(2deg)', opacity: 0 }, { transform: 'scale(1.06) rotate(2deg)', opacity: 1, offset: 0.6 }, { transform: 'rotate(2deg)', opacity: 1 }], 320).finished;
    sfx.record(); haptic.snap();
  }
  at(go, [{ transform: 'scale(0.6)', opacity: 0 }, { transform: 'none', opacity: 1 }], 240, { delay: calm() ? 0 : 400 });
  // It stays until a tap anywhere (the lab's bots and quick mode do not wait).
  if (!lab.quiet?.() && !quick) await new Promise(done => { layer.style.pointerEvents = 'auto'; layer.addEventListener('pointerup', done, { once: true }); });
  sfx.snap(); haptic.snap();
  if (!calm()) {
    for (const el of [rays, name_, go]) at(el, { opacity: [1, 0] }, 180, { easing: 'ease-in' });
    at(dim, { opacity: [1, 0] }, 380, { easing: 'ease' });
    await at(card, [{ transform: 'rotate(-5deg)' }, { transform: 'translateY(-14px) scale(1.06) rotate(-7deg)', offset: 0.3 }, { transform: 'scale(0) rotate(12deg)', opacity: 0 }], 380, { easing: 'cubic-bezier(0.5, 0, 0.6, 1)' }).finished;
  }
  layer.remove();
}
// The Pipo Cartero walks up and to the right, square by square; on the mailbox he hands in his letter and is gone.
async function postUI(moves) {
  await wait(160);
  for (const [x, y, X, Y, done] of moves) {
    drawCell(x, y);
    stage.put(X, Y, { mail: true });
    stage.slide([[x, y, X, Y]], 220 + 120 * (Math.abs(X - x) + Math.abs(Y - y)));
  }
  sfx.boing();
  await wait(560);
  for (const [, , X, Y, done] of moves) if (done) {
    stage.pop(X, Y, 0, 6); drawCell(X, Y);
    const r = slotRect(X, Y); sticker(r.left + r.width / 2, r.top, '¡Carta!', { tone: 'gold' }); haptic.combo(2);
  }
  if (moves.some(m => m[4])) { await wait(500); goalsUI(); }
}
async function celebrate(res, cx, cy) {
  const br = board.getBoundingClientRect(), mx = br.left + br.width / 2;
  // The line warns first: its pipos hop in a wave from the piece, then peel in a quick chain.
  const going = [...res.removed, ...res.peeled, ...res.torn, ...res.unstuck, ...res.freed];
  // Confetti per block shrinks as more go at once (about 120 bits in all, on the canvas).
  const nb = Math.max(3, Math.min(7, Math.round(120 / going.length)));
  for (const [x, y] of [...going, ...res.unglued, ...res.wiped, ...res.ironed]) stage.move(x, y, 'jump', { delay: Math.hypot(x - cx, y - cy) * 28 });
  // A grandote that a line went through but did not take whole digs in and stays.
  for (const [x, y] of res.held) stage.move(x, y, 'tear', { delay: 320 });
  await wait(300);
  sfx.clear(res.lines, res.combo);
  // They pop one by one, in a wave from where the piece landed. What an arrow takes goes as its streak passes; what gum
  // takes is pulled in by its band, and the gum waits for it before it goes.
  const key = (x, y) => y * N + x, cellAt = new Map(going.map(([x, y, c]) => [key(x, y), c]));
  const extra = new Set([...res.gumExtra, ...res.arrowExtra].map(([x, y]) => key(x, y)));
  const at = new Map(going.filter(([x, y]) => !extra.has(key(x, y))).map(([x, y]) => [key(x, y), Math.hypot(x - cx, y - cy) * 45]));
  // Pipo Director: what it reaches goes when its gold note gets there.
  for (const [x, y, X, Y] of res.directors || []) at.set(key(X, Y), (at.get(key(x, y)) ?? 0) + stage.BATON + (Math.abs(X - x) + Math.abs(Y - y)) * stage.BATON_STEP);
  const pulls = [];
  for (let grew = extra.size > 0; grew;) {
    grew = false;
    for (const [x, y] of res.arrowExtra) {
      if (at.has(key(x, y))) continue;
      for (const [k, t] of at) {
        const c = cellAt.get(k), ax = k % N, ay = Math.floor(k / N);
        if (!(c?.arrow === 'h' && ay === y) && !(c?.arrow === 'v' && ax === x)) continue;
        const d = t + 60 + (Math.abs(ax - x) + Math.abs(ay - y)) * stage.STEP;
        if (!at.has(key(x, y)) || d < at.get(key(x, y))) { at.set(key(x, y), d); grew = true; }
      }
    }
    for (const [x, y] of res.gumExtra) {
      if (at.has(key(x, y))) continue;
      const src = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => [x + dx, y + dy])
        .find(([X, Y]) => X >= 0 && Y >= 0 && X < N && Y < N && at.has(key(X, Y)) && cellAt.get(key(X, Y))?.gum);
      if (src) { const t = at.get(key(...src)); pulls.push([x, y, ...src, t]); at.set(key(x, y), t + stage.PULL); grew = true; }
    }
  }
  // Babies go right after their mom, one by one.
  going.filter(([, , c]) => c.baby).forEach(([x, y, c], k) => at.set(key(x, y), (at.get(key(...c.baby)) ?? 0) + 160 + k * 50));
  const popAt = new Map(at);
  for (const [, , gx, gy, t] of pulls) popAt.set(key(gx, gy), Math.max(popAt.get(key(gx, gy)), t + stage.PULL - 60));
  const delay = (x, y) => popAt.get(key(x, y)) ?? Math.hypot(x - cx, y - cy) * 45;
  sfx.pops(going.map(([x, y]) => delay(x, y)));
  // Arrows shoot their streak as they go.
  for (const [x, y, c] of going) if (c.arrow) stage.sweep(x, y, c.arrow, delay(x, y) + 60, c.c);
  // A Director points its baton at what it reaches.
  const conductors = new Map();
  for (const [x, y, X, Y] of res.directors || []) conductors.set(key(x, y), [...(conductors.get(key(x, y)) || []), [X, Y]]);
  for (const [k, list] of conductors) stage.conduct(k % N, Math.floor(k / N), list, delay(k % N, Math.floor(k / N)));
  // Gum: pulled ones go into it; a layered one only loses its top sticker, so it stays where it is.
  const pulled = new Set();
  for (const [x, y, gx, gy, t] of pulls) if (res.removed.some(([X, Y]) => X === x && Y === y)) { stage.stretch(x, y, gx, gy, t, nb); pulled.add(key(x, y)); }
  // Endless: every pipo lets go of its points as it peels, and the stickers fly to the score.
  if (G.mode === 'endless') {
    const each = Math.max(1, Math.round(res.points / going.length));
    going.slice(0, 32).forEach(([x, y]) => setTimeout(() => { const r = slotRect(x, y); floatPts(r.left + r.width / 2, r.top + r.height * 0.3, '+' + each); }, delay(x, y) + 120));
    going.slice(0, 16).forEach(([x, y, c]) => flyMini(slotRect(x, y), $('#score'), COLORS[c.c] || '#c9c3b8', delay(x, y) + 160));
  }
  // Each block swells and bursts into confetti of its own color; a taped one loses its last strip first.
  for (const [x, y] of res.removed) if (!pulled.has(key(x, y))) stage.pop(x, y, delay(x, y), nb);
  // Layered: the top sticker peels and the one underneath is already there.
  for (const [x, y] of res.peeled) stage.peel(x, y, G.grid[y][x], delay(x, y), nb);
  // Taped pipos lose one strip (pulled off along its length, and the pipo hops with relief); with the last one they get
  // their color back and stay.
  for (const [x, y] of res.torn) stage.tear(x, y, delay(x, y));
  // Stuck ones only lose their glue (it stretches and snaps) and stay; a Pipo Arrugado loses a crease and stays.
  for (const [x, y] of res.unglued) stage.unglue(x, y, G.grid[y][x], delay(x, y));
  // Inked ones only lose their ink (it runs off) and stay, their color back.
  for (const [x, y] of res.wiped) stage.wipe(x, y, G.grid[y][x], delay(x, y));
  for (const [x, y] of res.ironed) stage.iron(x, y, G.grid[y][x], delay(x, y));
  for (const [x, y, cell] of res.unstuck) stage.tear(x, y, delay(x, y), cell);
  // Crates open: the box bursts and what it held (if anything) pops out in its place.
  for (const [x, y, , inside] of res.freed) stage.open(x, y, inside, delay(x, y), nb);
  // A Dormilón next to what went wakes up with a hop, once the line is gone.
  const last = Math.max(0, ...popAt.values());
  for (const [x, y] of res.woke) setTimeout(() => { if (!G.grid[y][x]?.asleep) { stage.put(x, y, G.grid[y][x], { move: 'hop' }); sfx.boing(); } }, last + 260);
  // A Pipo Cangrejo cut a broche: both pipos hop, free. Then the paper changes: torn squares mended, closed ones opened,
  // marks cleaned or left behind.
  for (const [x, y] of res.snipped) setTimeout(() => stage.put(x, y, G.grid[y][x], { move: 'hop' }), last + 200);
  // Bordado: its thread runs to the closed square it opens.
  for (const [X, Y, x, y] of res.opened) stage.thread(x, y, X, Y, res.removed.find(([a, b]) => a === x && b === y)?.[2].c, delay(x, y) + 60);
  // Pipo Cangrejo: its claws snip each square it cut as it goes.
  for (const [X, Y] of res.cut) {
    const crab = res.removed.find(([x, y, c]) => c.snip && Math.abs(x - X) + Math.abs(y - Y) === 1);
    stage.pinch(X, Y, crab ? delay(crab[0], crab[1]) + 40 : last);
  }
  // Pipo Limpiador: its sponge scrubs the dirty squares round it.
  for (const [x, y, cell] of res.removed) if (cell.sponge) stage.scrub(x, y, cell.c, (res.scrubbed || []).filter(([X, Y]) => Math.abs(X - x) <= 1 && Math.abs(Y - y) <= 1), delay(x, y));
  // Papel transparente: a clear pipo beside a line hops, solid.
  for (const [x, y] of res.solid) stage.solidify(x, y, G.grid[y][x], last + 120);
  const paperNow = [...res.repaired, ...res.opened, ...res.cleaned, ...res.inked, ...res.revealed, ...res.scrubbed, ...(res.scraped || []), ...(res.quads || []).flatMap(([x, y]) => [[x, y], [x + 1, y], [x, y + 1], [x + 1, y + 1]])];
  if (paperNow.length) setTimeout(() => paperUI(paperNow), last + 240);
  // The ones left behind look surprised.
  stage.wowAll(700);

  cheer(res, br, mx, delay);
  await wait(260);
}
// Congratulation stickers, the combo's step and the empty board's slap: all the cheering of a move with lines (also
// played alone by the Lab's Animaciones tab). delay(x, y): when the square at x, y goes.
function cheer(res, br = board.getBoundingClientRect(), mx = br.left + br.width / 2, delay = () => 0) {
  // One after another.
  const words = { 2: ['¡Doble!', 'gold'], 3: ['¡Triple!', 'hot'], 4: ['¡Bestial!', 'hot'], 5: ['¡Imposible!', 'hot'] };
  const msgs = [];
  if (res.lines >= 2) msgs.push([...words[Math.min(res.lines, 5)], res.lines >= 3]);
  if (res.combo >= 2) msgs.push([`Combo x${res.combo}`, COMBO_TONES[comboStep(res.combo) - 1], false, COMBO_SIZES[comboStep(res.combo) - 1]]);
  if (res.pure) msgs.push([res.pure > 1 ? `¡${res.pure} líneas puras!` : '¡Línea pura!', 'mint', false]);
  if (res.boardClear) msgs.push(['¡Papel impecable!', 'gold', true]);
  if (res.holo && !isLevel()) msgs.push([`Brillo +${res.holo * 50}`, 'gold', false]);
  // Holo in a level (Mau, 11 dic 2026): «+2» pops out of it right as it goes, so the extras can be counted (nothing on
  // the pipo itself).
  if (isLevel()) res.holos.forEach(({ x, y }) => setTimeout(() => { const r = slotRect(x, y); floatPts(r.left + r.width / 2, r.top, '+2'); }, delay(x, y)));
  if (res.gumExtra.length) msgs.push([`¡Chicle! +${res.gumExtra.length}`, 'pink', false]);
  if (res.arrowLines.length) msgs.push([res.arrowLines.length > 1 ? `¡${res.arrowLines.length} flechas!` : '¡Flecha!', 'cool', false]);
  if (res.unstuck.length) msgs.push(['¡Libre!', 'mint', false]);
  if (res.unglued.length) msgs.push(['¡Sin pegamento!', 'gold', false]);
  if (res.wiped.length) msgs.push(['¡Sin tinta!', 'cool', false]);
  if (res.ironed.length) msgs.push(['¡Planchado!', 'mint', false]);
  if (res.woke.length) msgs.push(['¡Despertó!', 'mint', false]);
  if (res.freed.length) msgs.push([res.freed.length > 1 ? '¡Cajas abiertas!' : '¡Caja abierta!', 'gold', false]);
  if (res.cut.length) msgs.push(['¡Clac!', 'pink', false]);
  if (res.repaired.length) msgs.push(['¡Reparado!', 'mint', false]);
  if (res.opened.length) msgs.push(['¡Descosida!', 'gold', false]);
  if (res.cleaned.length) msgs.push([res.cleaned.length > 1 ? `¡Limpio! ×${res.cleaned.length}` : '¡Limpio!', 'cool', false]);
  if (res.solid?.length) msgs.push(['¡Sólido!', 'mint', false]);
  if (res.directors?.length) msgs.push(['¡Batuta!', 'gold', false]);
  if (res.quads?.length) msgs.push([res.quads.length > 1 ? `¡${res.quads.length} cuadros!` : '¡Cuadro!', 'cool', false]);
  if (res.scraped?.length) msgs.push(['¡Raspado!', 'gold', false]);
  msgs.forEach(([t, tone, big, size], k) => setTimeout(() => sticker(mx, br.top + br.height * (0.38 + k * 0.14), t, { tone, big, size }), k * 170));
  // A combo grows in steps, at x2, x4, x6, x8 and x10 (the top): from x4 the board is pressed, from x6 its colors burst
  // out of it, from x8 it is slapped and at x10 all at once, harder, with the record's fanfare (Mau, 12 dic 2026).
  const step = res.combo >= 2 ? comboStep(res.combo) : 0;
  if (step) setTimeout(() => sfx.combo(step), 160);
  if (step >= 2) setTimeout(() => {
    if (step >= 4) stage.boardFx('thump', step >= 5 ? 1.7 : 1.1); else stage.boardFx('press');
    if (step >= 3) stage.burst(mx, br.top + br.height * 0.42, [0, 0, 0, 14, 24, 40][step], step >= 5 ? 1.3 : 1);
    if (step >= 5) { sfx.fanfare(); mochiCheer(); }
  }, 220);
  if (res.pure) sfx.pure();
  if (res.boardClear) {
    sfx.sparkle();
    // Empty board: a slap on the table and a burst of sticker confetti. The tutorial builds up to its last step.
    const n = G.mode === 'tutorial' ? [0, 16, 24, 44][G.step] : 34;
    setTimeout(() => { stage.boardFx('thump', n / 30); stage.burst(mx, br.top + br.height * 0.45, n, n > 30 ? 1.3 : 1); }, 380);
  }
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
  const hud = $('#hud'), wasTalk = hud.classList.contains('talk');
  // A boss's sticker is a strip of tape in its color stuck over the white one, and the title gets a JEFE tape. Coming in
  // from another level, both go on once Mochi has pressed the new title down (they came off as the old level left).
  if (stay && G.boss && !hud.classList.contains('boss') && !calm()) bossTapesOn(hud);
  hud.querySelectorAll('.vtape').forEach(e => e.remove());
  hud.classList.toggle('boss', !!G.boss);
  L.innerHTML = M.innerHTML = R.innerHTML = '';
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
    // What the turn count is for: Grumo spits blobs, Urraca steals a pipo, Cucú brings tape in from below.
    const what = { urraca: 'Turnos para que robe', cucu: 'Turnos para que meta cinta', borron: 'Turnos para que borre', matasellos: 'Turnos para que estampe', pegamento: 'Turnos para que embarre pegamento', fan: 'Turnos para que sople', tinta: 'Turnos para que manche', capitas: 'Turnos para que proteja', brochazo: 'Turnos para que pinte', remache: 'Turnos para que engrape', rollo: 'Turnos para que pegue cinta', contrarreloj: 'Turnos para que apure', pliegue: 'Turnos para que enrolle', cristal: 'Turnos para que empañe', compas: 'Turnos para que encere', maestro: 'Turnos para que ataque', arrugon: 'Turnos para que arrugue' }[G.boss.kind] || 'Turnos para que escupa';
    // Its adhesive grip: three strips of paper stuck side by side (one per mood) that come unstuck from the right.
    L.innerHTML = `<div class="stat boss"><span class="adh" aria-label="Resistencia adhesiva">${'<i class="strip"><i class="lift"></i><i class="paper"></i></i>'.repeat(3)}<b id="adh-n"></b></span><span class="spit" aria-label="${what}"><small>En</small><b id="turn"></b><small id="turn-w"></small></span></div>`;
    // (Hidden until it comes in, when the level starts: bossEnter.)
    M.innerHTML = `<div class="bface" role="img" aria-label="${G.def.name}"${!G.moves?.length && !calm() ? ' style="opacity:0"' : ''}></div>`;
  } else { goalsSetup(); M.innerHTML = '<span class="mdw"><span class="md" role="img"></span><i class="ml hide"></i></span>'; }
  // Levels: the pieces left sit on the right. Its icon: a little piece of three squares, each in another pipo color (so
  // it never reads as a color goal), the same on every screen.
  if (isLevel()) R.insertAdjacentHTML('beforeend', '<div class="stat pieces" id="pieces" role="group" aria-label="Piezas que quedan">'
    + `<span class="gv"><span class="gi pcs"><i></i><i></i><i></i></span><b></b></span>`
    // On their corner the combo's tag and under them the same three bars as Endless for the moves it has left: both
    // only while a combo is on, so the bars never sit there unexplained.
    + '<i class="combo off" id="combo"></i><i class="fuel" id="fuel"><i></i><i></i><i></i></i></div>');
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
      setTimeout(recordFx, 500);
    }
  }
}
// A combo's step: 1 at x2 and x3, 2 at x4 and x5 … 5 from x10 on (the top). Its sticker and the corner tag grow with it.
const comboStep = n => Math.min(5, Math.floor(n / 2));
const COMBO_TONES = ['cool', 'mint', 'gold', 'pink', 'hot'], COMBO_SIZES = [34, 40, 47, 55, 64];
// Combo x10: Mochi (in his notebook's costume) jumps up from the bottom of the screen, cheering, and drops back
// down (Mau, 12 dic 2026: a third moment of his in the game, as part of the combo).
function mochiCheer() {
  if (calm() || document.querySelector('.mochi-cheer')) return;
  const mo = document.createElement('div'); mo.className = 'mochi-cheer';
  // Under one side of the board, always inside the screen (a little room for his tilt; Mau, 12 dic 2026).
  const br = board.getBoundingClientRect(), w = Math.min(120, innerWidth * 0.3), pad = 14;
  const x = Math.random() < 0.5 ? br.left + 8 : br.right - w - 8;
  mo.style.left = Math.max(pad, Math.min(innerWidth - w - pad, x)) + 'px'; mo.style.width = w + 'px';
  mo.innerHTML = mascotSvg('cheer', w, MO, wear());
  document.body.append(mo);
  mo.animate([{ transform: 'translateY(110%) rotate(-8deg)' }, { transform: 'translateY(-6%) rotate(4deg)', offset: 0.16 }, { transform: 'translateY(0) rotate(0)', offset: 0.24 },
    { transform: 'translateY(-4%) rotate(-3deg)', offset: 0.5 }, { transform: 'translateY(0) rotate(0)', offset: 0.78 }, { transform: 'translateY(110%) rotate(6deg)' }],
    { duration: 1500, easing: 'cubic-bezier(0.2, 0.8, 0.3, 1)', fill: 'both' }).onfinish = () => mo.remove();
  setTimeout(() => { if (!mo.isConnected) return; const r = mo.getBoundingClientRect(); 'rybgo'.split('').forEach((c, k) => bits({ left: r.left + (k - 2) * 18, top: r.top, width: r.width, height: r.height * 0.6 }, BASE[c], 5, { size: 11, ms: [700, 1000] })); }, 260);
}
// A new record (Mau, 12 dic 2026): the gift's big white sticker with the gold crown, «¡Nuevo récord!» and the
// points, slaps onto the board over soft rays with its corner peeled and a burst of gold; then it peels off and flies
// to the record's crown up top, which gulps it as its number bumps.
function recordFx() {
  if (!G || document.querySelector('.rec-fx')) return;
  sfx.record(); haptic.record(); stage.boardFx('press');
  const br = board.getBoundingClientRect(), x = br.left + br.width / 2, y = br.top + br.height * 0.44;
  const fx = document.createElement('div'); fx.className = 'rec-fx';
  fx.innerHTML = `<div class="greveal" style="left:${x}px;top:${y}px"><i class="grays"></i><div class="rcard"><div class="gsheet">${crownSvg(64)}<b>¡Nuevo<br>récord!</b><span>${fmt(G.score)}</span></div><i class="gfold"></i></div></div>`;
  document.body.append(fx);
  const card = fx.querySelector('.rcard'), rays = fx.querySelector('.grays'), to = $('#best')?.closest('.stat')?.querySelector('.gi');
  const done = () => { fx.remove(); if (to) restart(to, 'gulp'); const b = $('#best'); if (b) restart(b, 'bump'); };
  if (calm()) { card.animate({ opacity: [0, 1, 1, 0] }, { duration: 1600 }).onfinish = done; return; }
  card.animate([{ transform: 'scale(2.3) rotate(-24deg)', opacity: 0 }, { transform: 'scale(0.9) rotate(-6deg)', opacity: 1, offset: 0.62 }, { transform: 'rotate(-8deg)', opacity: 1 }],
    { duration: 380, easing: 'cubic-bezier(0.55, 0, 0.8, 0.4)', fill: 'both' });
  rays.animate([{ opacity: 0, transform: 'scale(0.6) rotate(0deg)' }, { opacity: 1, transform: 'scale(1) rotate(30deg)', offset: 0.3 }, { opacity: 1, transform: 'scale(1.05) rotate(70deg)', offset: 0.8 }, { opacity: 0, transform: 'scale(1.1) rotate(90deg)' }],
    { duration: 1700, easing: 'ease-out', fill: 'both' });
  setTimeout(() => {
    const r = card.getBoundingClientRect();
    for (const c of ['#f6c445', '#e8ae35', '#fff4da']) bits({ left: r.left, top: r.top, width: r.width, height: r.height }, c, 7, { size: 12, ms: [800, 1150] });
    stage.burst(x, y, 18, 1.1);
  }, 260);
  // Off it comes, to the record's crown.
  setTimeout(() => {
    const r = card.getBoundingClientRect(), t = to?.getBoundingClientRect();
    if (!t) { card.animate({ opacity: [1, 0] }, { duration: 240, fill: 'forwards' }).onfinish = done; return; }
    const dx = t.left + t.width / 2 - (r.left + r.width / 2), dy = t.top + t.height / 2 - (r.top + r.height / 2);
    card.animate([{ transform: 'rotate(-8deg)' }, { transform: 'translateY(-14px) rotate(-14deg) scale(1.06)', offset: 0.2 }, { transform: `translate(${dx}px, ${dy}px) rotate(12deg) scale(0.16)`, opacity: 0.9 }],
      { duration: 620, easing: 'cubic-bezier(0.55, 0, 0.45, 1)', fill: 'forwards' }).onfinish = () => { sfx.pick(); haptic.snap(); done(); };
  }, 1500);
}
// The combo lives inside the points (a level: its pieces): a tag on its corner and three bars for the moves it has left.
function comboUI(cleared) {
  const fuel = $('#fuel'); if (!fuel) return;
  const left = G.combo ? 3 - G.sinceClear : 0;
  // (A level with a combo goal lights them from the first line: the goal counts from there.)
  const from = isLevel() && G.goals?.some(g => g.kind === 'combo') ? 1 : 2;
  [...fuel.children].forEach((d, k) => d.classList.toggle('on', G.combo >= from && k < left));
  const tag = $('#combo'); if (!tag) return;
  tag.classList.toggle('off', G.combo < 2);
  tag.textContent = `x${G.combo}`;
  if (G.combo >= 2) tag.dataset.step = comboStep(G.combo);
  if (cleared && G.combo >= 2) restart(tag, 'pop');
}

// ---------- Eyes on the board follow the finger (a piece being dragged, not the finger under it) ----------
addEventListener('pointermove', e => stage.look({ x: e.clientX, y: drag ? e.clientY - drag.lift + drag.ph / 2 : e.clientY }));

// ---------- Game ----------
// Endless keeps its seeds and generators too: closing and coming back goes on with the same game.
function save() {
  if (!G || over) return;
  if (G.mode === 'endless') store(SAVE, { grid: G.grid, tray: G.tray, score: G.score, combo: G.combo, sinceClear: G.sinceClear, bestAtStart: G.bestAtStart, recorded: G.recorded, theme: G.theme || 0, strips: G.strips, tide: G.tide, open: G.open, stage: G.stage, pest: G.pest, stickers: G.stickers, seed: G.seed, rng: G.rng, engine: G.engine, moves: G.moves });
  // A notebook level too, the same way (not in test mode). The helps it gave go with it: they are only yours once it is won.
  if (isLevel() && G.src === 'book' && !G.dev) {
    const b = bag(), k = kept(b), gained = Object.fromEntries(HELP_KINDS.map(h => [h, (b[h] || 0) - k[h]]));
    store(LEVEL_SAVE, { book: G.book, level: G.level, grid: G.grid, paper: G.paper, tray: G.tray, score: G.score, combo: G.combo, sinceClear: G.sinceClear, movesLeft: G.movesLeft, goals: G.goals, boss: G.boss, roll: G.roll, strips: G.strips, seed: G.seed, rng: G.rng, engine: G.engine, moves: G.moves, stickers: G.stickers, gifts: G.gifts, gave: G.gave, bigOwed: G.bigOwed, tide: G.tide, queue: G.queue, folds: G.folds, perf: G.perf, seams: G.seams, cloud: G.cloud, played: G.played, last: G.last, gained });
  }
}
// A notebook level left halfway comes back as it was (unless the level changed since: then it starts again).
function resumeLevel(s) {
  const def = bookLevels(BOOKS[s.book] || {})?.[s.level];
  if (!def || s.seed?.level !== levelSeed(def)) { localStorage.removeItem(LEVEL_SAVE); return startLevel(s.book, s.level); }
  const { gained, ...game } = s;
  if (G) forfeit();
  G = { ...game, mode: 'level', src: 'book', def, dev: false, log: [], bestAtStart: best, recorded: true };
  if (G.seams) G.grid.seams = G.seams;
  G.helpsAt = { ...bag() };
  for (const h of HELP_KINDS) bag()[h] = (bag()[h] || 0) + (gained?.[h] || 0);
  begin(); freshTray();
}
function applyTheme(k, anim) {
  const t = THEMES[k] || THEMES[0];
  Object.assign(COLORS, t.pal);
  // Mochi's color sets the screen: a level wears its notebook's color (going in from the open notebook keeps it), a boss
  // its own, endless changes with every empty board.
  MO = G.mode === 'tutorial' ? SCREENS.home : G.boss ? BOSS_SCREENS[G.boss.kind] || SCREENS.boss : G.src === 'book' ? book().color : isLevel() ? SCREENS.daily : t.mo;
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
// A boss level's title carries a strip of tape that says JEFE on its bottom right corner (tape: put it on now; when Mochi
// brings the title, it goes on afterwards with the boss's sticker).
function setTitle(text, tape = true) {
  const el = $('#title'); el.style.setProperty('--n', text.length); el.querySelector('.t').textContent = text;
  el.querySelector('.jtape')?.remove();
  if (G?.boss && tape) el.insertAdjacentHTML('beforeend', '<i class="jtape">JEFE</i>');
}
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
  const mo = document.createElement('div'); mo.className = 'mochi-peel'; mo.innerHTML = mascotSvg('cheer', 60, MO, wear());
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
  const mo = peeling; peeling = null;
  setTitle(text, !mo || calm()); el.getAnimations().forEach(a => a.cancel()); el.classList.remove('away');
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
  over = false; busy = false; shown = G.score; tool = null; $('#game').classList.remove('tool');
  stage.unscare();
  closeModal();
  $('#skip').classList.toggle('hide', G.mode !== 'tutorial');
  $('#restart').classList.toggle('hide', !isLevel());
  $('#dev-tag').classList.toggle('hide', !G.dev); $('#game').classList.toggle('dev', !!G.dev);
  // A notebook's level, however it was opened: home first, then its notebook.
  $('#to-book').classList.toggle('hide', G.src !== 'book');
  // The bar's buttons are scraps of its notebook's paper (plain white out of the notebooks).
  scraps($('#game'), G.src === 'book' ? BOOKS[G.book].id : null);
  devBar();
  const help = $('#help'), g = G;
  help.classList.toggle('hide', !isLevel() || !mechanics(G.def).length);
  applyTheme(isLevel() ? 0 : G.theme || 0);
  // The helps bar is there in a level once there is a help (each one comes in with a puff).
  G.helpsOn = withHelps() && held().length > 0; helpsUI();
  board.querySelectorAll('.tab').forEach(e => e.remove());
  const stay = !$('#game').classList.contains('hide');
  show('game'); whereUI(stay); hudSetup(stay); drawBoard(true, stay);
  // The «?» sticker goes on once the tag is down, then wiggles for attention twice early on (not once it has been opened).
  if (!help.classList.contains('hide') && !calm()) {
    help.style.setProperty('--d', stay ? '760ms' : '360ms'); animOnce(help, 'enter', 1400);
    for (const t of [3200, 9000]) setTimeout(() => { if (G === g && !over && !g.asked) animOnce(help, 'nudge', 720); }, t);
  }
  // From another screen, the helps stick on one by one after the board, the «?» of their row last.
  if (!stay && G.helpsOn && !calm()) [...document.querySelectorAll('.hslot'), $('#hask')].filter(e => !e.classList.contains('gone')).forEach((e, k) => {
    e.style.setProperty('--d', 620 + k * 110 + 'ms'); animOnce(e, 'enter', 1400 + k * 110);
  });
  trail(titleText());
  comboUI(false);
  if (isLevel()) { bagUI(true); if (G.boss) { bossUI(); if (!G.moves?.length) bossEnter(stay ? 1300 : 700); } }
}
// Infinito brings in by stages only the mechanics whose notebook level the player has won (test mode: all of them).
function endlessOpen() {
  // The level that brings each one in (its first one).
  const INTRO_AT = Object.fromEntries(DEV_LEVELS.slice(1).map(({ b, i }, k) => [bookLevels(BOOKS[b])[i].intro, k + 1]).filter(([m]) => m).reverse());
  const n = nextLevel(), keys = P.stages.adds.flat();
  return devOn ? keys : keys.filter(k => INTRO_AT[k] && (!n || n.n > INTRO_AT[k]));
}
function newGame() {
  G = { ...endlessGame(newSeed(), { open: endlessOpen() }), bestAtStart: best, recorded: false, theme: 0 };
  begin(); freshTray(); save();
}
function resume(s) {
  // A game saved on the old 8×8 board does not fit the new one: start fresh.
  if (s.grid?.length !== N) { localStorage.removeItem(SAVE); return newGame(); }
  // (A game saved before the seeds gets new ones.)
  // (One saved before the stages: what is open now; its stage comes with the next move.)
  G = { ...endlessGame(newSeed()), ...s, open: s.open || endlessOpen(), mode: 'endless', log: [] }; begin(); renderTray(true);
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
        : `<p>Récord: ${fmt(best)}<br>${best > G.score ? (best - G.score === 1 ? 'Te faltó un punto.' : `Te faltaron ${fmt(best - G.score)} puntos.`) : '¡Igualaste tu récord!'}</p>`),
    buttons: [HOME, { text: 'Volver a jugar', cls: 'yellow', fn: newGame, swap: 'same' }],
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
// Clean on a level with glue and no marks of the paper: the glue spot is its icon.
const glueOnly = () => { const p = (G.paper || []).flat(); return (G.grid.flat().some(c => c?.glue) || p.some(x => x?.glue)) && !p.some(x => x?.mark || x?.carbon); };
const carbonOnly = () => { const p = (G.paper || []).flat(); return p.some(x => x?.carbon || x?.mark === 'print') && !p.some(x => x?.mark === 'stain'); };
function goalIcon(g) {
  const i = document.createElement('span'); i.className = 'gi';
  if (g.kind === 'color') { i.classList.add('sq'); i.style.setProperty('--c', COLORS[g.c]); }
  else if (g.kind === 'tape') i.classList.add('roll');
  // Colección: each color as many little squares as it asks (no numbers: they got mixed up with the goal's count).
  else if (g.kind === 'set') { i.classList.add('set'); i.innerHTML = Object.keys(g.set || { r: 2, b: 2 }).map(c => `<i style="--c:${COLORS[c]}"></i>`).join(''); }
  else if (g.kind === 'star') i.innerHTML = iconSvg('star', 26);
  // Combo: the combo it asks, written as the combo's own cheer tag («x4»), so it reads by itself (it was a little board,
  // too close to pure lines'). Its number is in the tag: the entry shows no count, only the tick once reached.
  else if (g.kind === 'combo') { i.classList.add('xtag'); i.dataset.step = comboStep(g.need || 4); i.textContent = `x${g.need || 4}`; }
  // Lines and pure: a little 3×3 board with big squares, bold enough to read small (the skill's review: the old 5×3
  // dots were too fine). Lines: a full row and a full column; pure: one row, one color.
  else if (g.kind === 'lines' || g.kind === 'pure') {
    i.classList.add('lines'); let k = 0;
    const on = { lines: (x, y) => x === 1 || y === 1, pure: (x, y) => y === 1 }[g.kind];
    const col = () => g.kind === 'pure' ? COLORS.b : COLORS[PAL_ORDER[k++ % 5]];
    i.innerHTML = [...Array(9).keys()].map(n => { const x = n % 3, y = Math.floor(n / 3); return on(x, y) ? `<i style="background:${col(x, y)}"></i>` : '<i></i>'; }).join('');
  }
  // No faces (Mau, 10 dic 2026): taped, layers and the grandote as what marks them; the grandote, 2 by 2.
  else if (g.kind === 'old') { i.classList.add('art'); i.innerHTML = tapedSvg(); }
  else if (g.kind === 'peel') { i.classList.add('art'); i.innerHTML = layersSvg(COLORS.b, COLORS.y); }
  else if (g.kind === 'big') { i.classList.add('art'); i.innerHTML = bigSvg(COLORS.o); }
  // Moms and broches: just what marks them, the bow or the broche (Mau, 10 dic 2026).
  else if (g.kind === 'mom') { i.classList.add('art'); i.innerHTML = bowSvg(COLORS.r); }
  else if (g.kind === 'clip') { i.classList.add('clipg'); i.innerHTML = clipSvg(); }
  // Clean: a square of paper with a stain; on a level with carbon paper and no stains, the carbon sheet.
  else if (g.kind === 'clean') { i.classList.add('clean'); if (carbonOnly()) i.classList.add('carbon'); else if (glueOnly()) i.classList.add('glue'); i.innerHTML = glueOnly() ? glueSvg() : carbonOnly() ? carbonSvg() : stainSvg(); }
  else if (g.kind === 'tidy') { i.classList.add('art'); i.innerHTML = tidySvg(); }
  else if (g.kind === 'mail') { i.classList.add('art'); i.innerHTML = mailboxSvg(); }
  else if (g.kind === 'trace') { i.classList.add('art'); i.innerHTML = traceSvg(); }
  else if (g.kind === 'plate') { i.classList.add('art'); i.innerHTML = plateGoalSvg(G?.def?.picture); }
  else if (g.kind === 'mirror') { i.classList.add('art'); i.innerHTML = mirrorSvg(); }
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
  // every number up here counts pipos. Never more than six entries (tests/engine.mjs).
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
  const n = box.children.length;
  box.classList.toggle('many', n > 2); box.classList.toggle('lots', n > 3); box.style.setProperty('--cols', n > 4 ? 3 : 2);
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
  const tabs = $('#hud [data-tabs]');
  if (tabs) {
    const n = G.goals.reduce((s, g) => s + (g.kind === 'tab' ? Math.max(0, g.need - g.have) : 0), 0), b = tabs.querySelector('b'), was = b.textContent;
    b.textContent = n || ''; tabs.classList.toggle('ok', !n);
    if (was && was !== b.textContent) restart(tabs, 'gulp');
  }
  G.goals.forEach((g, i) => {
    // Limpieza profunda shows how many squares are still too many.
    const left = g.kind === 'tidy' && g.have < g.need ? Math.max(1, g.over) : g.need - g.have;
    for (const el of document.querySelectorAll(`#hud [data-i="${i}"], #board .tab[data-i="${i}"]`)) {
      const b = el.querySelector('b'), was = b.textContent;
      b.textContent = left > 0 && g.kind !== 'combo' ? left : '';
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
    if (g.kind === 'color') src = [...colored.filter(([, , c]) => c === g.c), ...res.holos.filter(h => h.colors.includes(g.c)).map(({ x, y }) => [x, y, g.c])];
    if (g.kind === 'tab') src = colored.filter(([x, y, c]) => c === g.c && (g.col != null ? x === g.col && res.cols.includes(x) : y === g.row && res.rows.includes(y)));
    if (g.kind === 'old') src = res.unstuck.map(([x, y, c]) => [x, y, c.c]);
    if (g.kind === 'rescue') src = res.freed.map(([x, y]) => [x, y, '#e2bb84']);
    if (g.kind === 'peel') src = res.peeled.map(([x, y, c]) => [x, y, c.c]);
    if (g.kind === 'star') src = res.removed.filter(([, , c]) => c.star).map(([x, y]) => [x, y, '#f6c445']);
    if (g.kind === 'tape') src = res.removed.filter(([, , c]) => c.tape).map(([x, y]) => [x, y, '#f4dc8c']);
    if (g.kind === 'big') src = res.removed.filter(([, , c]) => c.big && !c.big[0] && !c.big[1]).map(([x, y, c]) => [x, y, c.c]);
    if (g.kind === 'mom') src = res.removed.filter(([, , c]) => c.mom != null).map(([x, y, c]) => [x, y, c.c]);
    if (g.kind === 'clip') src = res.removed.filter(([, , c]) => c.clip && c.clip[0] + c.clip[1] > 0).map(([x, y, c]) => [x, y, c.c]);
    if (g.kind === 'clean') src = res.cleaned.map(([x, y, p]) => [x, y, p.mark === 'print' ? p.c : '#c7b3e6']);
    if (g.kind === 'plate') src = res.revealed.map(([x, y]) => [x, y, '#d9d3ea']);
    if (g.kind === 'boss' && g.by === 'blot') src = res.wiped.map(([x, y]) => [x, y, '#4a4870']);
    if (g.kind === 'boss' && g.by === 'shadow') src = res.removed.filter(([, , c]) => c.shadow).map(([x, y]) => [x, y, '#9e97ba']);
    // (A line the masking tape filled does not count.)
    const taped = (k, i) => res.removed.some(([x, y, c]) => c.strip && (k === 'row' ? y === i : x === i));
    if (g.kind === 'pure') src = res.pureLines.map(([k, i]) => k === 'row' ? [Math.floor(N / 2), i] : [i, Math.floor(N / 2)]).map(([x, y]) => [x, y, '#f6c445']);
    if (g.kind === 'lines') src = [...res.rows.filter(r => !taped('row', r)).map(r => [Math.floor(N / 2), r]), ...res.cols.filter(c => !taped('col', c)).map(c => [c, Math.floor(N / 2)])].map(([x, y]) => [x, y, '#f6c445']);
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
// «Te quedan N piezas»: a red sticker over the board, like a combo's (also the Lab's Animaciones tab).
function lowFx(n) { const br = board.getBoundingClientRect(); sfx.warn(); sticker(br.left + br.width / 2, br.top + br.height * 0.42, `Te quedan ${n} piezas`, { tone: 'hot', hold: 1540 }); haptic.snap(); }
// The bag of pieces sits next to the pieces. With 5 or fewer it turns red and jumps with every piece.
function bagUI(quiet) {
  const el = $('#pieces'), low = G.movesLeft <= 5;
  if (!el) return;
  const was = +el.querySelector('b').textContent;
  el.querySelector('b').textContent = G.movesLeft;
  // Down to 5 with a piece: a red sticker over the board says so, like a combo's (Mau, 13 dic 2026).
  if (!quiet && was === 6 && G.movesLeft === 5 && !calm()) lowFx(5);
  el.classList.toggle('low', low);
  if (!quiet) { restart(el.querySelector('.gv'), low ? 'tick' : 'gulp'); if (low && G.movesLeft < was) sfx.tick(); }
  medalUI();
}
// The boss's face shows its mood by the life it has left (calm, angry, mad: the three stretches of its bar) and, the
// turn before it acts, its warning pose. A new mood: the old face peels off by its corner over the new one, «¡Grr!».
// A hit: «−N» comes off the face. Grumo also spits more, and sooner, by mood (phases in the engine); the others only look it.
function bossUI(anim) {
  const g = G.goals.find(g => g.kind === 'boss'), life = g.need - g.have;
  bossAdhesion(life, g.need);
  const t = $('#turn'); if (t.textContent !== String(G.boss.left)) { t.textContent = G.boss.left; $('#turn-w').textContent = G.boss.left === 1 ? 'turno' : 'turnos'; restart(t.closest('.spit'), 'gulp'); }
  // Its next turn is the next piece: the count turns into a red pill, a warning.
  t.closest('.spit').classList.toggle('warn', G.boss.left === 1);
  const face = $('#hud .bface'), mood = life <= 0 ? 'beat' : life > g.need * 2 / 3 ? 'calm' : life > g.need / 3 ? 'angry' : 'mad';
  const warn = G.boss.left === 1 && mood !== 'beat', key = mood + warn, was = face.dataset.mood;
  const lost = +(face.dataset.life || life) - life;
  face.dataset.life = life;
  if (face.dataset.key !== key) {
    if (was && was !== mood && mood !== 'beat' && !calm()) { peelAway(face.firstElementChild, face); bossPop(face, '¡Grr!'); }
    // Its warning pose comes on: two alarm beeps.
    if (warn && face.dataset.key && !face.dataset.key.endsWith('true')) sfx.warn();
    face.innerHTML = bossSvg(G.boss.kind || 'grumo', { mood, warn, size: 66 });
    face.dataset.key = key; face.dataset.mood = mood;
  }
  if (lost > 0 && anim === 'hurt') bossPop(face, '−' + lost, true);
  if (anim) restart(face, anim);
}
// The boss's adhesive grip («Resistencia adhesiva»): each strip holds a third. What it loses lifts first (a paler
// strip that lingers a moment) and a strip that comes all the way unstuck peels off by its corner.
function bossAdhesion(left, need) {
  const strips = [...document.querySelectorAll('#hud .adh .strip')], third = need / 3;
  strips.forEach((st, k) => {
    const f = Math.max(0, Math.min(1, (left - k * third) / third)), paper = st.querySelector('.paper');
    if (f === 0 && !st.classList.contains('gone') && paper.style.width && !calm()) peelAway(paper, st.parentElement);
    st.classList.toggle('gone', f === 0);
    paper.style.width = st.querySelector('.lift').style.width = f * 100 + '%';
  });
  $('#adh-n').textContent = left;
}
// Tape going on, unrolled from its left end, or coming off, pulled from its right end. The edge where it meets the paper
// is the back of the tape, curled up (curl: draw that edge; only on the boss's wide strip, in the screen's dark tone).
// host: the screen it is on (the curl is drawn there).
function tapeRun(el, on, { delay = 0, duration = 480, curl, host = $('#game') } = {}) {
  const cut = x => `polygon(-4% -90%, ${x}% -90%, ${x}% 190%, -4% 190%)`, from = on ? -4 : 104, to = on ? 104 : -4;
  const timing = { duration, delay, easing: on ? 'cubic-bezier(0.3, 0.6, 0.4, 1)' : 'cubic-bezier(0.55, 0, 0.6, 0.4)' };
  const a = go(el.animate([{ clipPath: cut(from) }, { clipPath: cut(to) }], { ...timing, fill: on ? 'backwards' : 'forwards' }));
  if (curl) {
    const r = el.getBoundingClientRect(), o = host.getBoundingClientRect(), c = document.createElement('i');
    c.className = 'tcurl'; c.style.opacity = 0; c.style.setProperty('--rib', getComputedStyle(el).getPropertyValue('--rib'));
    Object.assign(c.style, { left: r.left - o.left + 'px', top: r.top - o.top - 2 + 'px', height: r.height + 4 + 'px' });
    host.append(c);
    const x = p => `translateX(${r.width * p / 100 - (on ? 8 : 4)}px)`;
    go(c.animate([{ transform: x(from), opacity: 1 }, { transform: x(to), opacity: 1 }], { ...timing, fill: 'forwards' })).finished.then(() => c.remove(), () => c.remove());
  }
  return a.finished.catch(() => {});
}
// A boss level comes in: the boss's colored tape goes on over the white sticker and JEFE on the title, together.
// (The hud becomes the tape: a blank copy of the white sticker stays under it until it is on.)
function bossTapesOn(hud) {
  const delay = 640, r = hud.getBoundingClientRect(), o = $('#game').getBoundingClientRect(), w = hud.cloneNode(true);
  w.removeAttribute('id'); w.className = 'hud'; w.innerHTML = '';
  Object.assign(w.style, { position: 'absolute', zIndex: 2, left: r.left - o.left + 'px', top: r.top - o.top + 'px', width: r.width + 'px', height: r.height + 'px', margin: 0, pointerEvents: 'none' });
  $('#game').append(w);
  tapeRun(hud, true, { delay, curl: true }).then(() => w.remove());
  const t = $('#title');
  if (!t.querySelector('.jtape')) { t.insertAdjacentHTML('beforeend', '<i class="jtape">JEFE</i>'); tapeRun(t.lastElementChild, true, { delay: delay + 120, duration: 320 }); }
  setTimeout(() => sfx.rip(), delay);
}
// A boss level goes: its colored tape (with all on it) is pulled off the white sticker, which was always under it, and
// the JEFE tape off the title, at the same time.
async function bossTapesOff() {
  const hud = $('#hud'), r = hud.getBoundingClientRect(), o = $('#game').getBoundingClientRect(), c = hud.cloneNode(true);
  c.removeAttribute('id'); c.querySelectorAll('[id]').forEach(e => e.removeAttribute('id'));
  Object.assign(c.style, { position: 'absolute', zIndex: 4, left: r.left - o.left + 'px', top: r.top - o.top + 'px', width: r.width + 'px', height: r.height + 'px', margin: 0, pointerEvents: 'none' });
  $('#game').append(c);
  hud.classList.remove('boss'); hud.querySelectorAll('.vtape').forEach(e => e.remove());
  for (const p of hud.querySelectorAll('#hud-l, #hud-m, #hud-r')) p.style.visibility = 'hidden';
  const j = $('#title .jtape');
  sfx.rip();
  await Promise.all([tapeRun(c, false, { curl: true }), j && tapeRun(j, false, { duration: 320 })]);
  c.remove(); j?.remove();
  for (const p of hud.querySelectorAll('#hud-l, #hud-m, #hud-r')) p.style.visibility = '';
}
// Something peels off by its top left corner and goes, leaving what is underneath (a copy goes, so the real one stays).
// into: where the copy goes (its parent by default).
function peelAway(el, into = el?.parentElement) {
  if (!el || !into) return;
  const r = el.getBoundingClientRect(), o = into.getBoundingClientRect(), c = el.cloneNode(true);
  Object.assign(c.style, { position: 'absolute', zIndex: 20, left: r.left - o.left + 'px', top: r.top - o.top + 'px', width: r.width + 'px', height: r.height + 'px', margin: 0, pointerEvents: 'none', transformOrigin: '100% 100%' });
  into.append(c);
  c.animate([{ transform: 'none', opacity: 1 }, { transform: 'perspective(500px) rotate3d(-1, -1, 0, 32deg) translate(4px, -6px) scale(1.03)', opacity: 1, offset: 0.45 },
    { transform: 'perspective(500px) rotate3d(-1, -1, 0, 70deg) translate(20px, -40px) scale(1.06)', opacity: 0 }], { duration: 620, easing: 'cubic-bezier(0.3, 0.6, 0.4, 1)' }).onfinish = () => c.remove();
}
// A word comes up off the boss's face: «¡Grr!», «−12».
function bossPop(face, text, hit) {
  hit ? sfx.bonk() : sfx.grr();
  const p = document.createElement('i'); p.className = 'bpop' + (hit ? ' hit' : ''); p.textContent = text; face.append(p);
  p.animate([{ transform: 'translate(-50%, 6px) scale(0.5)', opacity: 0 }, { transform: 'translate(-50%, -14px) scale(1.1)', opacity: 1, offset: 0.25 }, { opacity: 1, offset: 0.75 }, { transform: 'translate(-50%, -26px)', opacity: 0 }],
    { duration: 1100, easing: EASE_OUT }).onfinish = () => p.remove();
}
// The boss comes in, once, as its level starts: its face drops big over the board with «¡Jefe Grumo!», then flies into
// its place on the sticker. A tap hurries it along.
async function bossEnter(delay) {
  const face = $('#hud .bface'); if (!face) return;
  const g = G, meet = () => G === g && g.bossCard && setTimeout(() => bossMeet(g), 350);
  if (calm()) { setTimeout(meet, delay); return; }
  const big = document.createElement('div'); big.className = 'boss-in';
  big.innerHTML = bossSvg(G.boss.kind || 'grumo', { mood: 'angry', size: 150 }) + `<b>¡Jefe ${G.def.name}!</b>`;
  face.style.opacity = 0;
  let skip; const skipped = new Promise(r => { skip = r; addEventListener('pointerdown', r, { once: true }); });
  const nap = ms => Promise.race([wait(ms), skipped]);
  await nap(delay);
  const done = () => { big.remove(); face.style.opacity = ''; removeEventListener('pointerdown', skip); meet(); };
  if (G !== g) return done();
  const br = board.getBoundingClientRect();
  $('#game').append(big);
  const a = inGame(br); Object.assign(big.style, { left: a.x + a.w / 2 + 'px', top: a.y + a.h * 0.42 + 'px' });
  sfx.bossIn();
  await Promise.race([big.animate([{ transform: 'translate(-50%, -50%) scale(1.6) rotate(-14deg)', opacity: 0 }, { transform: 'translate(-50%, -50%) scale(0.92) rotate(-3deg)', opacity: 1, offset: 0.55 }, { transform: 'translate(-50%, -50%) rotate(-3deg)', opacity: 1 }],
    { duration: 460, easing: 'ease-out', fill: 'forwards' }).finished, skipped]);
  await nap(650);
  if (G !== g || !big.isConnected) return done();
  const svg = big.querySelector('svg'), from = svg.getBoundingClientRect(), to = face.getBoundingClientRect();
  big.querySelector('b').animate([{ opacity: 1 }, { opacity: 0 }], { duration: 150, fill: 'forwards' });
  await Promise.race([big.animate([{ transform: 'translate(-50%, -50%) rotate(-3deg)' }, { transform: `translate(calc(-50% + ${to.left + to.width / 2 - from.left - from.width / 2}px), calc(-50% + ${to.top + to.height / 2 - from.top - from.height / 2}px)) scale(${to.width / from.width})` }],
    { duration: 480, easing: 'cubic-bezier(0.5, 0, 0.3, 1)', fill: 'forwards' }).finished, skipped]);
  done(); restart(face, 'gulp'); haptic.snap();
}
// The first time a boss comes in, its card comes once its entrance is over (the board, its tape and its face all in
// place: the card does not hide them going up).
function bossMeet(g) {
  if (G !== g) return;
  const key = g.bossCard; g.bossCard = null;
  if (G !== g || over) return;
  bossCard(key, { text: '¡A pelear!', cls: 'go', fn: () => {} });
}
// Beaten: the boss stays, and a strip of yellow tape that says VENCIDO is stuck across it, face, sticker and all.
async function bossBeaten() {
  const hud = $('#hud'); if (!hud.classList.contains('boss')) return;
  sfx.deflate();
  await wait(calm() ? 250 : 950);
  hud.insertAdjacentHTML('beforeend', '<i class="vtape"><b>VENCIDO</b></i>');
  const t = hud.lastElementChild;
  if (!calm()) { sfx.rip(); await t.animate([{ clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0 0 0)' }], { duration: 380, easing: EASE_OUT }).finished; }
  haptic.place();
  await wait(350);
}
// Urraca: each stolen pipo flies off the board into her face.
async function bossSteal(cells) {
  bossUI('acts');
  await wait(300);
  const face = $('#hud .bface');
  cells.forEach(([x, y, c], k) => { const r = slotRect(x, y); stage.put(x, y, null); flyMini(r, face, COLORS[c.c], k * 160); });
  sfx.rip(); haptic.place();
  await wait(cells.length * 160 + 700);
  bossUI();
}
// Cucú: the board slides up one square and a row of masking tape sticks itself on along the bottom.
async function bossPush(tape) {
  bossUI('acts');
  await wait(300);
  const from = new Map();
  // Where each square came from: the next real square down its column.
  for (let x = 0; x < N; x++) { const ys = [...Array(N).keys()].filter(y => !isHole(G.grid[y][x])); for (let k = 0; k < ys.length - 1; k++) from.set(ys[k] * N + x, ys[k + 1] - ys[k]); }
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (!tape.some(([X, Y]) => X === x && Y === y)) drawCell(x, y);
  stage.rise([...from].filter(([i]) => G.grid[Math.floor(i / N)][i % N]).map(([i, dy]) => [i % N, Math.floor(i / N), dy]));
  haptic.place();
  await wait(420);
  await wait(stage.stick(tape, (x, y) => G.grid[y][x]));
  bossUI();
}
// Don Borrón: the turn before, the pipos he will rub out get his mark with a hop; then the ones still marked go in a puff.
async function bossRub(cells) {
  bossUI('acts');
  await wait(300);
  if (cells.marking) cells.forEach(([x, y, c], k) => setTimeout(() => stage.put(x, y, c, { move: 'hop' }), k * 140));
  else { cells.forEach(([x, y], k) => stage.pop(x, y, k * 140, 3)); sfx.scrub(); haptic.place(); }
  await wait(cells.length * 140 + 400);
  bossUI();
}
// Matasellos: he presses down and his seals are on the paper; the ones he found still there healed him first («+N»).
async function bossStamp(cells) {
  bossUI('acts');
  await wait(300);
  if (cells.healed) { const r = $('#hud .bface').getBoundingClientRect(); sticker(r.left + r.width / 2, r.bottom, `+${cells.healed}`, { tone: 'hot' }); }
  stage.boardFx('press'); paperUI(cells); sfx.stamp(); haptic.place();
  await wait(500);
  bossUI();
}
// Pegamento: the turn before, he stretches and his squares show a drop of glue; then he splats them: a pipo there is
// stuck, a free square gets a glue spot.
async function bossGlue(cells) {
  bossUI('acts');
  await wait(300);
  if (!cells.aiming) {
    cells.forEach(([x, y], k) => { setTimeout(() => { if (G.grid[y][x]) drawCell(x, y, { move: 'slap' }); }, k * 120); stage.splat(x, y, k * 120); });
    paperUI(cells.filter(([x, y]) => !G.grid[y][x])); sfx.splash(); haptic.place();
  }
  await wait(cells.length * 120 + 360);
  bossUI();
}
// Jefe Tinta: the turn before, a drop of ink hangs over the pipos he aims at (waitUI); then he splashes them.
async function bossInk(cells) {
  bossUI('acts');
  await wait(300);
  if (!cells.aiming) { cells.forEach(([x, y], k) => stage.blot(x, y, G.grid[y][x], k * 140)); sfx.splash(); haptic.place(); }
  await wait(cells.length * 140 + 400);
  bossUI();
}
// Jefe Capitas: the turn before, the layer or the tape he will stick on shows over each pipo (waitUI, as Infinito's);
// then he slaps it on.
// Don Brochazo: his square slaps together into his grandote; or his brush swoops down and dabs his pipo, which puts on
// his beret and paints its neighbors.
async function bossDaub(cells) {
  bossUI('acts');
  await wait(300);
  if (!cells.aiming) {
    for (const [x, y, k, painted] of cells) {
      if (k === 'beret') await stage.daub(x, y, G.grid[y][x].c);
      drawCell(x, y, { move: 'slap' });
      if (k === 'beret') { sfx.slam(); haptic.place(); await wait(180); await stage.paint(x, y, painted, G.grid[y][x].c, 0, false); }
    }
    // His grandote lands with a cloud of dust and a «¡Puf!» (Mau, 13 dic 2026).
    const big = cells.filter(c => c[2] === 'big');
    if (big.length) {
      const rs = big.map(([x, y]) => slot(x, y).getBoundingClientRect()), l = Math.min(...rs.map(r => r.left)), t = Math.min(...rs.map(r => r.top));
      const w = Math.max(...rs.map(r => r.right)) - l, h = Math.max(...rs.map(r => r.bottom)) - t;
      puff({ getBoundingClientRect: () => ({ left: l, top: t, width: w, height: h }) }, true, { color: '#dcd3dc', big: 1.7 });
      stage.boardFx('thump', 0.8);
    }
    if (!cells.some(c => c[2] === 'beret')) { sfx.slam(); haptic.place(); }
  }
  await wait(500);
  bossUI();
}
// Remache: each pair he joins gets its staple with a snap; Arrugón crumples his pipo and prints his square (Don Cristal
// turns his pipos clear and stains his squares the same way).
async function bossStaple(cells) {
  bossUI('acts');
  await wait(300);
  if (!cells.aiming) { cells.forEach(([x, y, , [dx, dy]], k) => setTimeout(() => { drawCell(x, y, { move: 'slap' }); drawCell(x + dx, y + dy, { move: 'slap' }); sfx.clack(); haptic.place(); }, k * 180)); }
  await wait(cells.length * 180 + 400);
  bossUI();
}
// Don Rollo: his tide's first square slaps down and his Prisas get their count (Tictac's too).
async function bossRollo(cells) {
  bossUI('acts');
  await wait(300);
  if (!cells.aiming) { cells.forEach(([x, y], k) => setTimeout(() => drawCell(x, y, { move: 'slap' }), k * 160)); sfx.tape(); haptic.place(); }
  await wait(cells.length * 160 + 400);
  bossUI();
}
// Doblez: the corner he rolls up takes its pipos with it and the sheet rolls over it; the edge he perforates gets its
// dots and its scissors.
async function bossPleat(cells) {
  bossUI('acts');
  await wait(300);
  if (!cells.aiming && cells.length) {
    // The roll first: it comes in over its corner (stage.rollOver), then the perforation gets its dots.
    const roll = cells.filter(c => c[2] === 'roll'), id = roll.length ? G.grid[roll[0][1]][roll[0][0]].folded : null, p = roll.length ? paperOf(roll[0][0], roll[0][1]) : null;
    if (p) { sfx.rip(); haptic.place(); await stage.rollOver(p.box, p.side, id); haptic.place(); }
    for (const [x, y] of roll) drawCell(x, y);
    paperUI(cells.filter(c => c[2] !== 'roll').map(([x, y]) => [x, y]));
    if (cells.some(c => c[2] === 'perf')) sfx.rip();
  }
  await wait(cells.length * 40 + 500);
  bossUI();
}
// Maestro Pipo goes on to his next act: its name on a big sticker, what the last one left goes, and in the last act his
// figure shows on the paper.
async function maestroActUI(cells) {
  bossUI('acts');
  const br = board.getBoundingClientRect(), roman = ['I', 'II', 'III', 'IV', 'V'][cells.act];
  sticker(br.left + br.width / 2, br.top + br.height * 0.4, `Acto ${roman}: ${MAESTRO[cells.act].name}`, { tone: 'gold', big: true, hold: 1400 });
  sfx.record(); haptic.combo(2);
  for (const [x, y] of cells.cleared) drawCell(x, y, { move: 'hop' });
  paperUI([...cells.cleared, ...cells.traced]);
  await wait(1500);
  bossUI();
}
async function bossRumple(cells) {
  bossUI('acts');
  await wait(300);
  if (!cells.aiming) {
    // (Mau, 13 dic 2026: it looked odd.) His aim goes as he lays what he aimed.
    waitUI(false);
    for (const [x, y, k] of cells) { if (k === 'glass') stage.glaze(x, y, G.grid[y][x]); else if (k === 'rumple') drawCell(x, y, { move: 'slap' }); else paperUI([[x, y]]); await wait(160); }
    sfx.crumple(); haptic.place();
    // Don Compás: what was on his new wax slides on it.
    if (cells.slid?.length) {
      await wait(200);
      for (const [x, y, X, Y] of cells.slid) { drawCell(x, y); drawCell(X, Y); }
      stage.slide(cells.slid, 420); sfx.snap(); haptic.place();
      await wait(360);
    }
  }
  await wait(400);
  bossUI();
}
async function bossGuard(cells) {
  bossUI('acts');
  await wait(300);
  if (!cells.aiming) { cells.forEach(([x, y], k) => setTimeout(() => drawCell(x, y, { move: 'slap' }), k * 140)); sfx.rip(); haptic.place(); }
  await wait(cells.length * 140 + 400);
  bossUI();
}
// Jefe Ventilador: the turn before, his lines show the way the wind will go (waitUI); then the gust rushes down them and
// the pipos slide one square.
async function bossBlow(moves) {
  bossUI('acts');
  await wait(300);
  if (!moves.aiming) {
    for (const line of moves.lines || []) stage.wind(line);
    await wait(160);
    for (const [x, y, X, Y] of moves) { drawCell(x, y); drawCell(X, Y); }
    stage.slide(moves); sfx.whoosh(); haptic.place();
    await wait(700);
  }
  bossUI();
}
// Jefe Sombra: the turn before, he says so («¡Copio tu siguiente pieza!»); then his copy of it sticks on, square by
// square, lilac grey.
async function bossShade(cells) {
  bossUI('acts');
  await wait(300);
  if (cells.aiming) { const r = board.getBoundingClientRect(); sticker(r.left + r.width / 2, r.top + r.height * 0.3, '¡Voy a copiar tu siguiente pieza!', { tone: 'cool', hold: 1300 }); haptic.snap(); await wait(400); }
  else { cells.forEach(([x, y], k) => setTimeout(() => drawCell(x, y, { move: 'in' }), k * 110)); if (cells.length) { sfx.poof(); haptic.place(); } await wait(cells.length * 110 + 380); }
  bossUI();
}
// Prisa runs out: taped down; en cadena, a spark runs to each Prisa beside it and its count drops («¡Cadena!»).
async function rushTaped(taped, chained = []) {
  taped.forEach(([x, y]) => drawCell(x, y, { taped: true })); haptic.place();
  if (chained.length) {
    await wait(300);
    for (const [x, y, X, Y] of chained) { stage.spark(x, y, X, Y); setTimeout(() => { if (G.grid[Y][X]?.rush) drawCell(X, Y, { move: 'jump' }); }, 220); }
    const [x, y] = chained[0], r = slotRect(x, y); sticker(r.left + r.width / 2, r.top, '¡Cadena!', { tone: 'hot' });
  }
  await wait(560);
}
// Pipo Imán: its pull, then the pipos slide one square to it («¡Clac!»).
async function magnetPull(moves) {
  for (const [x, y, X, Y] of moves) { drawCell(x, y); drawCell(X, Y); }
  stage.slide(moves); stage.pullFx(moves); stage.padFx(moves); sfx.magnet(); haptic.place();
  const [, , X, Y] = moves[0], r = slotRect(X, Y); sticker(r.left + r.width / 2, r.top, '¡Clac!', { tone: 'cool' });
  await wait(560);
}
// Pipo Acordeón: its bellows stretch one square, out from its face.
async function accGrow(cells) {
  // (Its mark of where it grows goes first: the bellows stretch into a clear square.)
  waitUI(false);
  for (const [X, Y, x, y] of cells) { drawCell(X, Y); drawCell(x, y); stage.accStretch(x, y, (G.grid[y][x].len || 2) - 1); }
  sfx.snap(); haptic.place();
  await wait(420);
}
// Papel perforado: its squares go at the same time as its pipos, from the line out to the edge («¡Rrrip!»), and the
// board takes its new shape (Mau: no paper falling, pipos and squares together).
async function tearUI(cells) {
  // Step from the perforated line: its own squares 0, then one more per row or column out.
  const p = G.def?.perf, order = new Map(cells.map(([x, y]) => [y * N + x, p ? Math.abs((p.k === 'row' ? y : x) - p.i) : 0]));
  stage.setVoids(voidList(), true, order);
  await wait(320);
  sfx.rip(); haptic.combo(2);
  const [x, y] = cells[Math.floor(cells.length / 2)], r = slotRect(x, y); sticker(r.left + r.width / 2, r.top, '¡Rrrip!', { tone: 'hot' });
  await wait(300);
}
// Papel enrollado: the sheet rolls up to the edge and pops; then what it kept sticks on.
async function unfoldUI(cells) {
  await wait(200);
  paperUI(cells);
  // (The sheet rolls up to the edge and pops, then what it kept sticks on.)
  cells.forEach(([x, y], k) => setTimeout(() => { if (G.grid[y][x]) drawCell(x, y, { move: 'in' }); }, 760 + k * 50));
  setTimeout(() => { const [x, y] = cells[0], r = slotRect(x, y); sticker(r.left + r.width / 2, r.top, '¡Plop!', { tone: 'gold' }); sfx.record(); haptic.combo(2); }, 640);
  await wait(cells.length * 50 + 1100);
}
// Lamparita: every lamp shows its count again; the ones the move turned on hop and say so, and their light comes on.
function lampUI(on) {
  const lamps = [];
  G.grid.forEach((r, y) => r.forEach((c, x) => {
    if (!c?.lamp) return;
    if (c.lit) lamps.push([x, y]);
    drawCell(x, y, on.some(([a, b]) => a === x && b === y) ? { move: 'jump' } : undefined);
  }));
  stage.setLamps(lamps);
  if (on.length) { const [x, y] = on[0], r = slotRect(x, y); sticker(r.left + r.width / 2, r.top, '¡Luz!', { tone: 'gold' }); sfx.ding(); }
}
// Jefe Nube: his old cloud fades on its own; the turn before, the dotted outline of the next one (waitUI); then the
// cloud rolls in over those squares.
async function bossCloud(cells) {
  if (cells.faded?.length) { stage.setCloud(null, true); await wait(300); }
  if (!cells.length || cells.aiming) { bossUI(cells.aiming ? 'acts' : undefined); return; }
  bossUI('acts');
  await wait(300);
  stage.setCloud(cells, true); sfx.poof(); haptic.place();
  await wait(600);
  bossUI();
}
async function bossSpit(cells) {
  bossUI('acts');
  await wait(350);
  cells.forEach(([x, y], k) => setTimeout(() => drawCell(x, y, { move: 'slap' }), k * 140));
  await wait(cells.length * 140 + 300);
}
// What the board puts down on its own may fill a line: it waits, full and gold, for the player's next piece (it goes in
// that move). hop: a line that just filled hops once, in a wave along it.
let waitingNow = new Set();
function waitUI(hop) {
  const { rows, cols } = fullLines(G.grid);
  const lines = [...rows.map(r => lineCells('row', r, G.grid)), ...cols.map(c => lineCells('col', c, G.grid))];
  const fresh = hop ? lines.filter(l => l.some(([x, y]) => !waitingNow.has(y * N + x))) : [];
  const cells = lines.flat();
  waitingNow = new Set(cells.map(([x, y]) => y * N + x));
  stage.waitLines(cells, fresh.flat());
  if (fresh.length) sfx.snap();
  stage.rollMark(G.roll?.left > 0 ? G.roll.next : null);
  stage.setAims({ tide: tideAim(G), glue: G.boss?.kind === 'pegamento' && G.boss.aim || [], wind: G.boss?.kind === 'fan' && G.boss.aim || [], ink: G.boss?.kind === 'tinta' && G.boss.aim || [], grow: accAim(G).map(a => [...a, G.grid[a[3]][a[2]]?.c]), pull: magnetAim(G), cloud: G.boss?.kind === 'nube' && G.boss.aim || [], pest: pestAim(G) });
}
// Infinito reached a new stage: its name on a big sticker, a new sheet of colors, the record's fanfare.
async function stageUI(n) {
  const br = board.getBoundingClientRect(), mx = br.left + br.width / 2;
  sfx.record(); haptic.record();
  sticker(mx, br.top + br.height * 0.36, `¡Etapa ${n + 1}!`, { tone: COMBO_TONES[Math.min(n, 4)], size: 58, hold: 1100 });
  setTimeout(() => sticker(mx, br.top + br.height * 0.52, P.stages.names[n], { tone: 'plain', hold: 950 }), 220);
  G.theme = ((G.theme || 0) + 1) % THEMES.length; await wait(450); applyTheme(G.theme, true);
  await wait(900);
}
// The roll drops a tape pipo: it leaves its goal, comes down, rolls the tape onto its cell and goes back up.
async function rollFall([x, y]) {
  const from = $('#hud .gi.roll');
  if (!from) return drawCell(x, y, { move: 'in' });
  from.classList.add('away');
  await stage.rollIn(from.getBoundingClientRect(), x, y, G.grid[y][x], () => { from.classList.remove('away'); restart(from, 'gulp'); });
}
// Every goal-based game: notebook levels, the daily challenge and the shapes.
const levelSeed = (def, day = '') => hashSeed(day + JSON.stringify(def));
function startPlay(def, src) {
  if (G) forfeit();
  // A new attempt at a notebook level replaces the one left halfway.
  if (src.src === 'book' && !src.dev) localStorage.removeItem(LEVEL_SAVE);
  // Seeds: the board comes from the level's design (the same every time); the rest is new with every attempt, except the
  // daily challenge, the same for everyone that day. src.seed fixes it (tests and the lab).
  const seed = { level: levelSeed(def, src.day), attempt: src.seed ?? (src.day ? hashSeed('daily:' + src.day) : newSeed()) };
  // Gifts are rare: from the level that brings them in on, one at most per level, in a piece, and only until it is won
  // (a level already won gives no more: its wrapped pipos come plain).
  const won = isBeaten(src), gifts = src.src === 'book' && levelNumber(src.book, src.level) > GIFT_FROM && !won ? GIFTS : 0;
  const helps = helpsAt(src.src === 'book' ? levelNumber(src.book, src.level) : 0);
  G = { ...levelGame(def, seed, { gifts, won, helps }), def, ...src, opts: { gifts, won, helps }, bestAtStart: best, recorded: true };
  const stay = !$('#game').classList.contains('hide');
  G.helpsAt = { ...bag() };
  const intro = def.intro || (def.shape ? 'shape' : null), g = G;
  // The new mechanic is explained once the board and the pieces have come in. Test mode shows it every time and
  // remembers nothing. A help is not: its card comes the first time a gift gives it (giftOpen). A boss presents itself
  // on its own card as it comes in (bossEnter).
  const show = intro && !HELP_KINDS.includes(intro) && (src.dev || !seen['intro-' + intro]) && !lab.quiet?.();
  if (show && !src.dev) markSeen('intro-' + intro);
  if (show && def.isBoss) G.bossCard = intro;
  begin(); freshTray();
  // (Sooner than before, and no piece can be picked up until it shows: it used to land with a piece in hand.)
  if (show && !def.isBoss) { cardDue = true; setTimeout(() => { cardDue = false; if (G === g && !over) introCard(intro); }, stay ? 1000 : 500); }
}
// A notebook level won before (test mode plays every level as new, to try its gifts).
const isBeaten = src => src.src === 'book' && !src.dev && (progress[BOOKS[src.book].id]?.[src.level] || 0) > 0;
const startLevel = (b, i, dev = false) => startPlay(bookLevels(BOOKS[b])[i], { src: 'book', book: b, level: i, dev });
const startDaily = () => startPlay(dailyLevel(), { src: 'daily', day: dayKey() });
// A level the lab proposes (Lab › Nuevos) is played again as it is, not the notebook level it sits on.
// Starting over from scratch gives back the helps spent in this attempt too: the level starts with what it started with.
const fromScratch = () => { if (G?.helpsAt && !G.won) { Object.assign(bag(), G.helpsAt); if (!G.dev) store(HELPS, { ...helps }); } again(); };
const again = () => G.proposal ? labApi.play(G.def) : G.src === 'book' ? startLevel(G.book, G.level, G.dev) : startDaily();

async function winLevel() {
  over = true; G.won = true; keepHelps(); if (G.src === 'book' && !G.dev) localStorage.removeItem(LEVEL_SAVE); trail('ganó ' + $('#title').textContent);
  const stars = starsFor(G, G.def), where = $('#title').textContent;
  let title = G.boss ? '¡Jefe vencido!' : '¡Nivel superado!', go = null;
  if (G.dev) {
    // Test mode: nothing is saved; «Siguiente» goes to the next level in the list.
    const n = levelNumber(G.book, G.level), at = DEV_LEVELS[n + 1];
    if (at) { localStorage.setItem(DEV_AT, n + 1); go = () => startLevel(at.b, at.i, true); }
  } else if (G.src === 'book') {
    const list = progress[book().id] ||= [];
    list[G.level] = Math.max(list[G.level] || 0, stars);
    store('pipo-progress', progress);
    const next = nextLevel();
    if (next) go = () => startLevel(next.b, next.i);
  } else {
    if (!dailyDone.includes(G.day)) { dailyDone.push(G.day); store('pipo-daily', dailyDone); }
    title = '¡Reto ganado!';
  }
  if (G.boss) await bossBeaten();
  sfx.fanfare(); haptic.record();
  await wait(450);
  victory(board, title);
  await wait(2100);
  const left = G.movesLeft, box = G.src === 'daily' ? '<p>Mañana hay otra figura.</p>'
    : `<div class="score-box"><small>Te ${left === 1 ? 'sobró' : 'sobraron'}</small><b id="win-left">0</b><span>${left === 1 ? 'pieza' : 'piezas'}</span></div>`;
  modal({
    title: where, cls: 'win flip', medals: stars,
    body: `<div class="headline">${title}</div>${box}`,
    buttons: [HOME, { icon: 'restart', cls: 'yellow', label: 'Volver a jugar', fn: again, swap: 'same' },
      // The daily challenge's last button goes back to its week, where today now shows won (home is the first one).
      go ? { icon: 'play', cls: 'green', label: 'Siguiente', fn: go, swap: true } : G.src === 'daily' ? { icon: 'cal', cls: 'green', label: 'Ver la semana', fn: () => { leaveGame(); showDaily(); } } : { icon: 'home', cls: 'green', label: 'Listo', fn: goHome }],
  });
  countUp($('#win-left'), left, 1500);
}
function countUp(el, to, delay = 0, f = String) {
  if (!el) return;
  setTimeout(() => {
    const t0 = performance.now();
    const step = t => { const k = Math.min(1, (t - t0) / 600); el.textContent = f(Math.round(to * (1 - Math.pow(1 - k, 3)))); if (k < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  }, delay);
}
// What was missing, in numbers: «Te faltaron 2 pipos rojos.» (paragraphs of the lose modal).
const NAMES = { r: ['rojo', 'rojos'], o: ['naranja', 'naranjas'], y: ['amarillo', 'amarillos'], g: ['verde', 'verdes'], b: ['azul', 'azules'] };
// Goals counted in things: [one, many, feminine].
const THINGS = { peel: ['capa', 'capas', 1], old: ['pipo con diurex', 'pipos con diurex'], rescue: ['caja', 'cajas', 1], star: ['estrella', 'estrellas', 1],
  tape: ['pipo de diurex', 'pipos de diurex'], big: ['grandote', 'grandotes'], mom: ['mamá', 'mamás', 1], clip: ['broche', 'broches'],
  clean: ['marca', 'marcas', 1], pure: ['línea pura', 'líneas puras', 1], mail: ['carta', 'cartas', 1], lines: ['línea', 'líneas', 1] };
function missing() {
  const g = G.goals.find(g => g.have < g.need); if (!g) return '<p>Casi lo logras.</p>';
  const n = g.need - g.have, one = n === 1, p = t => `<p>${t}</p>`, lack = (a, b, fem) => p(one ? `Te faltó ${fem ? 'una' : 'un'} ${a}.` : `Te faltaron ${n} ${b}.`);
  if (g.kind === 'boss') return p(one ? `A ${G.def.name} le quedaba un punto de resistencia.` : `A ${G.def.name} le quedaban ${n} puntos de resistencia.`);
  if (g.kind === 'combo') return p(`Te faltó llegar a un combo ×${g.need}.`);
  if (g.kind === 'trace') return p('Te faltó cubrir la figura.');
  if (g.kind === 'set') return lack('colección', 'colecciones', 1);
  if (g.kind === 'plate') return lack('pedacito de la lámina', 'pedacitos de la lámina');
  if (g.kind === 'mirror') return lack('copia del Espejo', 'copias del Espejo', 1);
  if (g.kind === 'tidy') return p(g.max === 1 ? 'Tenías que dejar una sola casilla ocupada.' : `Tenías que dejar ${g.max} casillas ocupadas o menos.`);
  if (g.kind === 'color' || g.kind === 'tab') { const at = g.kind === 'tab' ? ' en la etiqueta' : ''; return lack(`pipo ${NAMES[g.c][0]}${at}`, `pipos ${NAMES[g.c][1]}${at}`); }
  const [a, b, fem] = THINGS[g.kind] || THINGS.lines;
  return p(one ? `Te faltó ${fem ? 'una' : 'un'} ${a}.` : `Te faltaron ${n} ${b}.`);
}
async function loseLevel(why) {
  over = true; trail('perdió ' + $('#title').textContent);
  if (G.src === 'book' && !G.dev) localStorage.removeItem(LEVEL_SAVE);
  sfx.over(); haptic.over();
  scare();
  const lost = forfeit();
  await wait(1000);
  modal({ title: why, icon: mascotSvg('worried', 96, MO, wear()), body: missing() + (lost ? '<p class="small">Las ayudas de este intento no se guardaron.</p>' : ''), buttons: [HOME, { text: 'Reintentar', cls: 'yellow', fn: again, swap: 'same' }] });
}
// Modal: a title bar in this screen's deeper tone (with a close cross only when it can be closed), then an icon or medals, the text and the buttons.
// A button: { text } or { icon, label } (never both), plus { cls, fn, swap? }. An icon makes it a square button. swap: the screen changes with the level-change animation.
const HOME = { icon: 'home', cls: 'blue', label: 'Inicio', fn: () => goHome() };
let closable = false;
function modal({ title, close = false, icon = '', medals = null, body = '', buttons = [], cls = '' }) {
  const card = $('#card');
  sfx.open();
  closing?.cancel(); closing = null;
  closable = close;
  card.getAnimations().forEach(a => a.cancel());
  // Every card is the same sticker with two corners peeled (only its color and content change).
  card.className = 'card peel ' + cls;
  card.setAttribute('role', 'dialog'); card.setAttribute('aria-modal', 'true'); card.setAttribute('aria-label', title); card.tabIndex = -1;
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
  card.focus({ preventScroll: true });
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
  if (!keepTitle && $('#hud').classList.contains('boss') && !calm()) await bossTapesOff();
  const peel = keepTitle ? null : titleOut();
  await Promise.race([wait(560), skip]); await peel;
  outs.forEach(a => a.cancel());
  card.getAnimations().forEach(a => a.cancel());
  // The new level's colors fade in rather than switch at once.
  document.documentElement.classList.add('recolor');
  setTimeout(() => document.documentElement.classList.remove('recolor'), 600);
  start();
  // (What waits hidden for its own entrance, the boss's face, is left out.)
  if (!calm()) parts().filter(el => el.style.opacity !== '0').forEach((el, k) => go(el.animate([{ transform: 'scale(0.4)', opacity: 0 }, { transform: 'none', opacity: 1 }],
    { duration: 380, delay: 40 + k * 60, easing: 'cubic-bezier(0.34, 1.56, 0.64, 1)', fill: 'backwards' })));
  swapping = false;
  // Mochi still brings the new tag after this; the tap keeps working until he is gone.
  rushEnd = setTimeout(() => { removeEventListener('pointerdown', rush, true); rushing = false; }, 1400);
}
// soft: the card drops a little and shrinks while the shade fades; otherwise it goes at once (a new screen is coming).
let closing = null;
function closeModal(soft = false) {
  const ov = $('#overlay'), card = $('#card');
  if (!ov.classList.contains('hide')) sfx.close();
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

// ---------- Helps ----------
// A line that takes a gift pipo gives a help. Helps are kept (in test mode only while the page is open) and wait in a
// bar under the tray, each with its count: Deshacer (the last piece goes back), Arcoíris (a pipo of every color, put it
// anywhere) and Multipipo (2 more pieces). Only in levels.
const HELPS = 'pipo-helps';
const helps = load(HELPS, {}), devHelps = {};
const bag = () => G?.dev ? devHelps : helps;
const held = () => HELP_KINDS.filter(k => bag()[k] > 0);
// Gifts come in the pieces from the level that brings them in on (that level has its own, more).
const GIFTS = P.gift.chance, GIFT_FROM = BOOKS.flatMap(bk => bookLevels(bk)).findIndex(d => d.intro === 'gift') + 1;
// The «?» goes away in a puff when the last help is used (the bar stays until the level changes) and pops back with the
// next one.
// A help that runs out goes in a puff; the «?» goes with it, quietly, after the last one.
// Too many kinds for the row (there are nine): as many coins as fit go loose, and the last one is an envelope with the
// rest («N más»: «+N» read as more pieces, like Multipipo's); tapping it opens them in an arc over the row. Deshacer always shows; the others shown are the ones won or
// used most recently (recent), in their usual order. Each kind keeps its own tilt wherever it sits.
const TILT = { undo: -4, rainbow: 3, more: -2, rotate: 4, scissors: -3, eraser: 2, peeler: -4, repaper: 3, brush: -2, pack: 5 };
let recent = [];
const touch = k => { recent = [k, ...recent.filter(h => h !== k)]; };
const coinEl = (k, extra = '') => `<button class="hslot" data-k="${k}" aria-label="${CATALOG[k].name}" style="--t:${TILT[k]}deg${extra}">${helpEl(k)}<b>${bag()[k]}</b></button>`;
// Where the coins may go, left and right in client coordinates: always the board's width (their row is as wide as the
// board, upright or lying on its side), so the coins and the envelope's arc line up with it.
function coinSpan() { const r = $('#helps').getBoundingClientRect(); return [r.left, r.right]; }
// How many coins fit there, the «?» at the end.
function coinRoom() {
  const cs = getComputedStyle($('#helps')), coin = parseFloat(cs.getPropertyValue('--coin')) || 60, gap = parseFloat(cs.getPropertyValue('--cgap')) || 20;
  const [a, b] = coinSpan();
  return Math.max(2, Math.floor((b - a - 34) / (coin + gap)));
}
function helpsUI() {
  $('#helps').classList.toggle('hide', !G?.helpsOn);
  fanClose(true);
  const puffed = G?.helpsOn && !calm() ? [...document.querySelectorAll('#hslots > .hslot')].filter(e => e.dataset.k !== 'pack' && !(bag()[e.dataset.k] > 0)) : [];
  puffed.forEach(e => puff(e));
  const all = held(), helps = $('#helps');
  // With an envelope the coins get a little smaller and closer (one more fits).
  helps.classList.remove('full');
  let room = coinRoom();
  if (all.length > room) { helps.classList.add('full'); room = coinRoom(); }
  let loose = all, rest = [];
  if (all.length > room) {
    const pick = [...(all.includes('undo') ? ['undo'] : []), ...recent.filter(k => k !== 'undo' && all.includes(k)), ...all.filter(k => k !== 'undo')];
    const keep = new Set([...new Set(pick)].slice(0, room - 1));
    loose = all.filter(k => keep.has(k)); rest = all.filter(k => !keep.has(k));
  }
  $('#hslots').innerHTML = loose.map(k => coinEl(k)).join('')
    + (rest.length ? `<button class="hslot pack" data-k="pack" data-rest="${rest.join(',')}" aria-label="Más ayudas" aria-expanded="false" style="--t:${TILT.pack}deg"><span class="help pack">${iconSvg('pack', 32)}</span><b>${rest.length} más</b></button>` : '');
  const ask = $('#hask'), none = !held().length, shown = G?.helpsOn && !calm();
  if (none && !ask.classList.contains('gone')) { if (shown) puff(ask, !puffed.length); ask.classList.add('gone'); }
  else if (!none && ask.classList.contains('gone')) { ask.classList.remove('gone'); if (shown) animOnce(ask, 'enter', 1400); }
}
// Helps won in a level are only yours once it is won: losing it (or leaving it, or starting it over) takes back what it
// gave, so the player never leaves a level not won with more of a help than they came in with. What is saved is that.
const kept = b => {
  const at = isLevel() && !G.won && G.helpsAt;
  return at ? Object.fromEntries(HELP_KINDS.map(k => [k, Math.min(b[k] || 0, at[k] || 0)])) : { ...b };
};
const keepHelps = () => { if (!G?.dev) store(HELPS, kept(helps)); };
// Takes them back; true when there was something to take.
function forfeit() {
  const b = bag(), k = kept(b), lost = HELP_KINDS.some(h => (b[h] || 0) > k[h]);
  Object.assign(b, k);
  return lost;
}
function spend(k) { bag()[k]--; touch(k); keepHelps(); helpsUI(); }
// The envelope opens: everything above the coins darkens (a veil like the cards'), and a sheet in the tone of the
// coins' shadow comes up out of it (a tip pointing down at the envelope) with its coins in even rows; it stays inside
// the board's width, over the tray, never over the board.
function fanOpen(pack) {
  const kinds = pack.dataset.rest.split(','), row = $('#hslots'), rr = row.getBoundingClientRect(), br = pack.getBoundingClientRect();
  // Lying on its side there is little height: as many in a row as its column holds, a little smaller and closer.
  const flat = sideways.matches, [lo, hi] = coinSpan(), ox = br.left - rr.left + br.width / 2;
  const s = flat ? 46 : br.width, g = flat ? 10 : 14, pad = flat ? 24 : 32;
  // (Even rows: as few rows as fit, the coins shared out evenly among them.)
  const most = flat ? Math.max(3, Math.floor((hi - lo - pad + g) / (s + g))) : 3, cols = Math.ceil(kinds.length / Math.ceil(kinds.length / most));
  const w = cols * s + (cols - 1) * g + pad;
  const left = Math.max(lo - rr.left, Math.min(hi - rr.left - w, ox - w / 2));
  const fan = document.createElement('div'); fan.className = 'hfan';
  fan.style.cssText = `left:${left}px;width:${w}px;--ox:${ox - left}px;--coin:${s}px;--fg:${g}px;--cols:${cols}`;
  fan.classList.toggle('flat', flat);
  fan.innerHTML = kinds.map((k, i) => coinEl(k, `;--i:${i}`)).join('');
  row.append(fan);
  $('#game').insertAdjacentHTML('beforeend', '<div class="hveil"></div>');
  pack.classList.add('on'); pack.setAttribute('aria-expanded', 'true');
  sfx.pick(); haptic.snap();
}
// now: no way back (the row is drawn again).
function fanClose(now) {
  const fan = $('.hfan'); if (!fan) return;
  const pack = $('.hslot.pack'); pack?.classList.remove('on'); pack?.setAttribute('aria-expanded', 'false');
  const veil = $('.hveil');
  if (now || calm()) { fan.remove(); veil?.remove(); return; }
  if (fan.classList.contains('out')) return;
  fan.classList.add('out'); veil?.classList.add('out'); setTimeout(() => { fan.remove(); veil?.remove(); }, 180);
}
// A tap anywhere but the open envelope closes it.
addEventListener('pointerdown', e => { if ($('.hfan') && !e.target.closest('.hfan, .hslot.pack')) fanClose(); }, true);
addEventListener('resize', () => { if (G?.helpsOn) helpsUI(); });
sideways.addEventListener('change', () => { if (G?.helpsOn) setTimeout(helpsUI, 50); });
// An open notebook turns too: its sheet is laid out again, wide or tall (nothing else changes).
sideways.addEventListener('change', () => { if (bookAt != null && !$('#book').classList.contains('hide') && !booking) setTimeout(() => { fillBook(bookAt); scrollToNext(); }, 60); });
// A help that comes back after it had run out comes back with a puff, as when it was won.
function refund(k) {
  const fresh = !(bag()[k] > 0);
  bag()[k] = (bag()[k] || 0) + 1; touch(k); keepHelps(); helpsUI();
  const slot = $(`.hslot[data-k="${k}"]`);
  restart(slot, 'gulp');
  if (fresh && !calm()) puff(slot);
}
const canHelp = () => withHelps() && !over && !busy && !drag && !swapping && $('#overlay').classList.contains('hide');
// The rainbow is dragged out of the bar like a piece; the other two work with a tap.
$('#hslots').addEventListener('pointerdown', e => {
  const b = e.target.closest('.hslot');
  if (b?.dataset.k === 'rainbow' && canHelp() && b.closest('.hfan')) { touch('rainbow'); fanClose(); }
  if (b?.dataset.k === 'rainbow' && canHelp() && tool) toolOff();
  if (b?.dataset.k === 'rainbow' && canHelp()) startDrag(e, -1, { shape: [[0, 0]], c: '#a98be6', cells: [{ rainbow: true }] });
});
$('#hslots').addEventListener('click', e => {
  let b = e.target.closest('.hslot');
  if (!b || !canHelp()) return;
  const k = b.dataset.k;
  if (k === 'pack') { if (tool) toolOff(); tap(); if ($('.hfan')) fanClose(); else fanOpen(b); return; }
  // One from the envelope: it comes out to the row (it is the most recent now) and is used from there.
  if (b.closest('.hfan')) { touch(k); helpsUI(); b = $(`#hslots > .hslot[data-k="${k}"]`); if (!b) return; }
  const toolKind = ['rotate', 'scissors', 'eraser', 'peeler', 'brush'].includes(k);
  const same = tool?.kind === k;
  if (tool) toolOff();
  if (k === 'undo') useUndo(b);
  if (k === 'more') useMore(b);
  if (k === 'repaper') useRepaper(b);
  if (toolKind) { tap(); if (!same) toolOn(b, k); }
});
$('#hask').onclick = () => { if (!canHelp() || !held().length) return; tap(); introCard(held(), 0); };
// A box in client coordinates, as a place inside the game screen.
const inGame = r => { const g = $('#game').getBoundingClientRect(); return { x: r.left - g.left, y: r.top - g.top, w: r.width, h: r.height }; };
// The last move (G.last), so Deshacer can take back just that: { kind: 'piece' | 'rainbow' | 'more', snap: the game
// before it, gained: helps its gifts gave }.
// Deshacer: the tile shows over the board and turns back, and only the last move goes back. A piece: what it did on the
// board shrinks away and what was there comes back, the piece goes back to the tray, the goals, points and pieces left
// are as they were, and a help its gift gave is taken back. A rainbow: the same, and the rainbow goes back to the bar.
// Multipipo: the two pieces go and it goes back to the bar.
async function useUndo(b) {
  const last = G.last;
  if (!last) { sfx.no(); haptic.no(); animOnce(b, 'no', 380); return; }
  busy = true; tap(); stopHint();
  spend('undo'); G.last = null;
  const fx = helpShow('undo', [{ transform: 'scale(0.3)', opacity: 0 }, { transform: 'scale(1.15)', opacity: 1, offset: 0.22 }, { transform: 'rotate(-360deg)', offset: 0.75 }, { transform: 'rotate(-360deg) scale(0.6)', opacity: 0 }], 1000);
  if (last.kind === 'more') {
    await wait(500);
    undo(G, last.snap); bagUI(); refund('more');
  } else {
    const u = last.snap, changed = [];
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (JSON.stringify(G.grid[y][x]) !== JSON.stringify(u.grid[y][x])) changed.push([x, y]);
    changed.forEach(([x, y], k) => stage.move(x, y, 'gone', { delay: 200 + k * 25 }));
    await wait(560 + changed.length * 25);
    undo(G, u); waitUI(false); paperUI();
    changed.forEach(([x, y], k) => drawCell(x, y, G.grid[y][x] ? { born: true, delay: k * 25 } : null));
    if (last.kind === 'piece') { renderTray(true); sfx.tray(); if (last.used) refund(last.used); }
    else { if (last.kind === 'repaper') { renderTray(true); sfx.tray(); } refund(last.kind); }
    for (const k of last.gained) if (bag()[k] > 0) spend(k);
    goalsUI(); bagUI(true); crowdUI();
    if (G.boss) bossUI();
  }
  await fx;
  busy = false; save();
}
// Only the helps that would really make a piece fit: each one's coin jumps; one says what to do, more than one
// just say to use one.
const RESCUERS = ['rotate', 'scissors', 'eraser', 'peeler', 'rainbow', 'repaper'];
const STUCK = { rotate: '¡Gira una pieza!', scissors: '¡Corta una pieza!', eraser: '¡Borra un pipo!', peeler: '¡Quita una protección!', rainbow: '¡Pon el Arcoíris!', repaper: '¡Cambia tus piezas!' };
function stuckHint() {
  if (!isOver(G.grid, G.tray)) return;
  const ks = rescues(G.grid, G.tray, RESCUERS.filter(h => bag()[h] > 0));
  const cs = [...new Set(ks.map(k => $(`#hslots > .hslot[data-k="${k}"]`) || $('.hslot.pack')).filter(Boolean))];
  if (!cs.length) return;
  cs.forEach(c => restart(c, 'gulp'));
  const a = cs[0].getBoundingClientRect(), b = cs.at(-1).getBoundingClientRect();
  const say = ks.length > 1 ? '¡Usa una ayuda!' : STUCK[ks[0]];
  sticker((a.left + b.right) / 2, a.top - 18, say, { tone: 'plain', hold: 1400 });
}
// Borrador: the pipo tapped comes off the board (it pops like a clear, without points) and its square is left empty.
// Anything special or protected says no. It costs no piece and the board takes no turn.
async function useErase(x, y) {
  if (busy || over) return;
  if (!erasable(G.grid[y][x])) {
    sfx.no(); haptic.no(); stage.move(x, y, 'hop');
    if (G.grid[y][x]) { const r = slotRect(x, y); sticker(r.left + r.width / 2, r.top - 8, 'Ese pipo no se puede borrar.', { tone: 'plain', hold: 900 }); }
    return;
  }
  busy = true; lab.before?.();
  G.last = { kind: 'eraser', snap: snapshot(G), gained: [] };
  spend('eraser'); toolOff(false);
  const what = erase(G, x, y);
  // On a stuck pipo it takes only the glue; on a Pipo Arrugado, one crease.
  if (what === 'unglue') { stage.unglue(x, y, G.grid[y][x]); if (G.boss) bossUI('hurt'); }
  else if (what === 'wipe') { stage.wipe(x, y, G.grid[y][x]); if (G.boss) bossUI('hurt'); }
  else if (what === 'iron') stage.iron(x, y, G.grid[y][x]);
  else if (what === 'solid') { stage.solidify(x, y, G.grid[y][x]); if (G.boss) bossUI('hurt'); }
  else { stage.pop(x, y, 0, 9); if (G.paper?.[y][x]?.plate) { paperUI([[x, y]]); goalsUI(); } }
  sfx.rip(); haptic.snap();
  waitUI(false); crowdUI();
  G.tray.forEach((t, k) => { if (t) stage.pieceDead(k, !fitsAnywhere(G.grid, t.shape)); });
  await wait(300);
  busy = false; lab.after?.();
  save();
}
// The board's own tools (Borrador, Despegador, Pincel): what the board did is shown, then the game goes on as after a move.
async function boardHelpDone(ms) {
  waitUI(false); crowdUI();
  G.tray.forEach((t, k) => { if (t) stage.pieceDead(k, !fitsAnywhere(G.grid, t.shape)); });
  await wait(ms);
  busy = false; lab.after?.();
  // The Borrador may show the last square of the picture.
  if (isLevel() && G.goals?.some(g => g.kind === 'plate' && g.have >= g.need)) await plateUI();
  // A help may finish the level (the last ink wiped, the last square of the picture shown).
  if (isLevel() && goalsDone(G)) return winLevel();
  save();
}
const refuse = (x, y, say) => {
  sfx.no(); haptic.no(); stage.move(x, y, 'hop');
  if (G.grid[y][x]) { const r = slotRect(x, y); sticker(r.left + r.width / 2, r.top - 8, say, { tone: 'plain', hold: 900 }); }
};
// Despegador: what is tapped loses one protection, the way a line takes it, and what is left free stays.
async function usePeel(x, y) {
  if (busy || over) return;
  if (!peelable(G.grid[y][x])) return refuse(x, y, G.grid[y][x]?.blob ? 'Eso no se puede despegar.' : 'No tiene protección.');
  busy = true; lab.before?.();
  G.last = { kind: 'peeler', snap: snapshot(G), gained: [] };
  spend('peeler'); toolOff(false);
  const cl = G.grid[y][x].clip, mate = cl && [x + cl[0], y + cl[1]];
  const { kind, now } = peelOne(G, x, y);
  if (kind === 'unglue') { stage.unglue(x, y, now); if (G.boss) bossUI('hurt'); }
  else if (kind === 'wipe') { stage.wipe(x, y, now); if (G.boss) bossUI('hurt'); }
  else if (kind === 'iron') stage.iron(x, y, now);
  else if (kind === 'solid') { stage.solidify(x, y, now); if (G.boss) bossUI('hurt'); }
  else if (kind === 'tear') stage.tear(x, y, 0);
  else if (kind === 'unstick') stage.tear(x, y, 0, now);
  else if (kind === 'layer') stage.peel(x, y, now, 0, 9);
  else if (kind === 'crate') stage.open(x, y, now, 0, 9);
  // A broche comes off: both pipos hop, free.
  else if (kind === 'unclip') for (const [X, Y] of [[x, y], mate]) stage.put(X, Y, G.grid[Y][X], { move: 'hop' });
  else stage.pop(x, y, 0, 9);
  sfx.rip(); haptic.snap();
  await boardHelpDone(kind === 'crate' ? 700 : 400);
}
// Pincel: a tapped pipo gets a row of the other four colors over it; the one picked spreads over it like the painter's paint.
function brushPick(x, y) {
  document.querySelectorAll('.brushpick').forEach(e => e.remove());
  if (busy || over) return;
  const cell = G.grid[y][x];
  if (!paintable(cell)) return refuse(x, y, cell?.baby ? 'Pinta a su mamá y los bebés cambian con ella.' : 'Ese pipo no se puede pintar.');
  tap(); stage.move(x, y, 'hop');
  const r = inGame(slotRect(x, y)), el = document.createElement('div');
  el.className = 'brushpick';
  // (An inked one may take its own color back too.)
  el.innerHTML = PAL.filter(c => cell.blot || c !== cell.c).map(c => `<button data-c="${c}" style="--c:${COLORS[c]}" aria-label="Color"></button>`).join('');
  $('#game').append(el);
  const w = el.offsetWidth, gw = $('#game').offsetWidth;
  el.style.left = Math.max(6, Math.min(gw - w - 6, r.x + r.w / 2 - w / 2)) + 'px';
  el.style.top = r.y - el.offsetHeight - 8 + 'px';
  el.onclick = e => { const c = e.target.closest('button')?.dataset.c; if (c) usePaint(x, y, c); };
  toolCue('Elige un color.');
}
async function usePaint(x, y, c) {
  document.querySelectorAll('.brushpick').forEach(e => e.remove());
  if (busy || over) return;
  busy = true; lab.before?.();
  G.last = { kind: 'brush', snap: snapshot(G), gained: [] };
  spend('brush'); toolOff(false);
  const cells = brush(G, x, y, c);
  sfx.pick(); haptic.snap();
  await stage.paint(x, y, cells, c, 0, false);
  if (cells.wiped && G.boss) bossUI('hurt');
  goalsUI();
  await boardHelpDone(100);
}
// Repapel: the pieces left fade out of the tray and new ones pop in.
async function useRepaper(b) {
  if (!G.tray.some(Boolean)) { sfx.no(); haptic.no(); animOnce(b, 'no', 380); return; }
  busy = true; tap(); lab.before?.();
  G.last = { kind: 'repaper', snap: snapshot(G), gained: [] };
  spend('repaper');
  G.tray.forEach((t, i) => { if (t) stage.pieceUsed(i); });
  await wait(calm() ? 0 : 260);
  repaper(G); freshTray();
  await boardHelpDone(300);
}
// Multipipo: the tile jumps out of the bar and flies into the pieces left, which go up by two.
async function useMore(b) {
  busy = true; tap();
  const from = b.getBoundingClientRect(), to = $('#pieces').getBoundingClientRect();
  G.last = { kind: 'more', snap: snapshot(G) };
  spend('more'); addMore(G);
  const el = document.createElement('div'); el.className = 'gift-fx'; el.innerHTML = helpEl('more');
  const t = el.firstChild, a = inGame(from);
  Object.assign(t.style, { position: 'absolute', left: a.x + 'px', top: a.y + 'px', fontSize: a.w + 'px' });
  $('#game').append(el);
  const dx = to.left + to.width / 2 - (from.left + from.width / 2), dy = to.top + to.height / 2 - (from.top + from.height / 2);
  if (!calm()) await t.animate([{ transform: 'none' }, { transform: 'translateY(-40px) scale(1.6)', offset: 0.35 }, { transform: `translate(${dx}px, ${dy}px) scale(0.5)`, opacity: 0.6 }],
    { duration: 760, easing: 'cubic-bezier(0.45, 0, 0.55, 1)' }).finished;
  el.remove();
  bagUI(); sfx.count(8); haptic.snap();
  floatPts(to.left + to.width / 2, to.top, '+2');
  busy = false; save();
}
// A help tile big over the middle of the board, playing frames; resolves when it is gone.
function helpShow(kind, frames, ms) {
  const r = inGame(board.getBoundingClientRect()), el = document.createElement('div');
  el.className = 'gift-fx'; el.innerHTML = helpEl(kind);
  const t = el.firstChild;
  Object.assign(t.style, { position: 'absolute', left: r.x + r.w / 2 - 48 + 'px', top: r.y + r.h / 2 - 48 + 'px', fontSize: '96px' });
  $('#game').append(el);
  return t.animate(calm() ? { opacity: [0, 1, 0] } : frames, { duration: ms, easing: EASE_OUT }).finished.then(() => el.remove());
}
// Gifts: each one opens in turn.
// kinds: the help each one brings (the engine picked them).
async function giftsOpen(list, kinds) {
  for (const [k, [x, y]] of list.entries()) {
    const kind = kinds[k];
    G.last?.gained?.push(kind);
    await giftOpen(x, y, kind);
  }
}
// The help comes straight out of the gift's square: the screen dims and the help jumps to the middle of the board as a
// big sticker (white edge, its bottom right corner peeled, a +1 on its corner), with a burst of light, rays, sparkles
// and confetti, its name under it. Then the screen clears and the sticker goes down into its coin.
async function giftOpen(x, y, kind) {
  const br = inGame(board.getBoundingClientRect()), c = inGame(slotRect(x, y)), layer = document.createElement('div');
  const mid = { x: br.x + br.w / 2, y: br.y + br.h / 2 };
  layer.className = 'gift-fx';
  layer.innerHTML = '<i class="gift-dim"></i>'
    + `<div class="greveal" style="left:${mid.x}px;top:${mid.y}px"><i class="grays"></i>`
    + `${[...Array(6).keys()].map(k => `<i class="spark" style="--a:${k * 60 - 50}deg;--r:${k % 2 ? 122 : 100}px;--s:${k % 2 ? 28 : 40}px"></i>`).join('')}`
    + `<div class="gcard"><div class="gsheet">${helpEl(kind)}</div><i class="gfold"></i><b class="gplus">+1</b></div>`
    + `<div class="gname">¡${CATALOG[kind].name}!</div></div>`;
  $('#game').append(layer);
  const dim = layer.firstChild, box = layer.querySelector('.greveal'), card = box.querySelector('.gcard');
  const rays = box.querySelector('.grays'), plus = box.querySelector('.gplus'), name = box.querySelector('.gname');
  // The name in a deeper tone of the help's own color (a striped or stacked tile has none of its own).
  const tile = box.querySelector('.help'), bg = getComputedStyle(tile).backgroundColor;
  box.style.setProperty('--hc', { rainbow: '#a98be6', more: '#6fb5a8' }[kind] || bg);
  const at = (el, frames, ms, o = {}) => el.animate(frames, { duration: ms, easing: EASE_OUT, fill: 'both', ...o });
  sfx.sparkle(); haptic.clear(2);
  if (calm()) { await at(box, { opacity: [0, 1] }, 200).finished; await wait(900); }
  else {
    // (Mau: the dim came in like a blow; no white flash over the whole screen now, and a softer fade.)
    at(dim, { opacity: [0, 1] }, 320, { easing: 'ease' });
    // Out of its square, turning, onto the middle with a little overshoot.
    const fx = c.x + c.w / 2 - mid.x, fy = c.y + c.h / 2 - mid.y;
    at(card, [{ transform: `translate(${fx}px, ${fy}px) scale(0.2) rotate(-40deg)` }, { transform: 'translateY(-10px) scale(1.14) rotate(-2deg)', offset: 0.65 },
      { transform: 'rotate(-8deg)' }], 460, { easing: 'cubic-bezier(0.3, 0, 0.3, 1)' });
    await wait(240);
    at(rays, [{ transform: 'scale(0.4) rotate(0deg)', opacity: 0 }, { transform: 'scale(1) rotate(14deg)', opacity: 1, offset: 0.2 }, { transform: 'scale(1.08) rotate(40deg)', opacity: 1 }], 1300, { easing: 'linear' });
    // Two bursts of paper confetti, wide and slow enough to be seen falling past the sticker.
    const o = card.getBoundingClientRect(), from = { left: o.left + o.width / 2 - 90, top: o.top + o.height / 2 - 90, width: 180, height: 180 };
    const confetti = n => ['#ee6b7d', '#f5a04e', '#f2cf4a', '#6cc46a', '#5aaee8', '#a98be6'].forEach(col => bits(from, col, n, { size: 16, ms: [1500, 2100] }));
    confetti(6); setTimeout(() => confetti(3), 260);
    box.querySelectorAll('.spark').forEach((sp, k) => at(sp, [{ transform: 'scale(0) rotate(0deg)', opacity: 1 }, { transform: 'scale(1.1) rotate(45deg)', opacity: 1, offset: 0.4 },
      { transform: 'scale(0.9) rotate(70deg)', opacity: 1, offset: 0.7 }, { transform: 'scale(0) rotate(90deg)', opacity: 0 }], 900, { delay: k * 60, easing: 'ease-out' }));
    at(plus, [{ transform: 'scale(0)' }, { transform: 'scale(1.25)', offset: 0.6 }, { transform: 'none' }], 300, { delay: 120 });
    await at(name, [{ transform: 'translateY(14px) scale(0.6) rotate(2deg)', opacity: 0 }, { transform: 'scale(1.06) rotate(2deg)', opacity: 1, offset: 0.6 }, { transform: 'rotate(2deg)', opacity: 1 }], 320).finished;
    sfx.record(); haptic.snap();
    await wait(650);
  }
  // A help the player did not have yet comes in with a puff where it lands.
  const fresh = !(bag()[kind] > 0);
  G.helpsOn = true;
  bag()[kind] = (bag()[kind] || 0) + 1;
  touch(kind); keepHelps();
  helpsUI();
  const slot = $(`.hslot[data-k="${kind}"]`), n = slot.querySelector('b');
  n.textContent = bag()[kind] - 1 || ''; slot.style.visibility = bag()[kind] > 1 ? '' : 'hidden';
  // The screen clears and the sticker goes down into its place in the bar, on the coin's own tilt.
  if (!calm()) {
    for (const el of [rays, name, plus]) at(el, { opacity: [1, 0] }, 200, { easing: 'ease-in' });
    at(dim, { opacity: [1, 0] }, 420, { easing: 'ease' });
    const h = card.getBoundingClientRect(), to = slot.getBoundingClientRect(), k = to.width * 0.62 / h.width;
    const dx = to.left + to.width / 2 - (h.left + h.width / 2), dy = to.top + to.height / 2 - (h.top + h.height / 2);
    await card.animate([{ transform: 'rotate(-8deg)' }, { transform: 'translateY(-16px) scale(1.04) rotate(-10deg)', offset: 0.2 },
      { transform: `translate(${dx}px, ${dy}px) scale(${k}) rotate(${TILT[kind] || 0}deg)` }],
      { duration: 520, easing: 'cubic-bezier(0.5, 0, 0.6, 1)', fill: 'forwards' }).finished;
  }
  layer.remove();
  slot.style.visibility = ''; n.textContent = bag()[kind]; restart(slot, 'gulp'); sfx.coin(); haptic.snap();
  if (fresh && !calm()) puff(slot);
  // The first time a help comes out of a gift, its card says what it does (test mode: once per game); after that, the
  // reveal alone.
  const first = G.dev ? !(G.cardsSeen ||= new Set()).has(kind) : !seen['intro-' + kind];
  if (first && !lab.quiet?.()) {
    if (G.dev) G.cardsSeen.add(kind); else markSeen('intro-' + kind);
    await wait(calm() ? 0 : 260);
    await new Promise(done => introCard(kind, 0, done));
  }
}
// Girar and Tijeras: the coin stands up, the board fades back and the tray gets a ring (the pieces down there are the
// ones it works on). Each tap on a piece turns it a quarter turn (Girar) or opens it at its next cut (Tijeras; after the
// last cut it is whole again), on the screen only until it is put down. One piece at a time: tapping another one puts
// the first back as it was. It is spent when the turned piece, or the first half, goes on the board; tapping the coin
// again, or using another help, puts it back and spends nothing. Borrador the other way round: the tray fades back and
// the board gets the halo, and a tap on a pipo erases it (useErase).
function toolOn(b, kind) {
  tool = { kind, i: -1, k: 0 };
  b.classList.add('on'); $('#game').classList.add('tool'); $('#game').classList.toggle('on-board', ON_BOARD.includes(kind)); sfx.arm(); haptic.snap();
  // A line of words on the tray's top edge says what to do, with the help's icon in its own color.
  $('#sheet').insertAdjacentHTML('beforeend', `<div class="toolcue" aria-live="polite"><span class="pill"><i class="ic ${kind}">${iconSvg(kind === 'rotate' ? 'turn' : kind, 22)}</i>`
    + '<b></b></span></div>');
  toolCue();
}
// The pill's words follow what is next: pick a piece; once it is turned or cut, take it to the board.
function toolCue(say) {
  const b = $('.toolcue:not(.out) b'); if (!b || !tool) return;
  const t = say || { eraser: 'Toca el pipo que quieras borrar.', peeler: 'Toca algo que tenga protección.', brush: 'Toca el pipo que quieras pintar.' }[tool.kind] || (tool.kind === 'rotate' ? (tool.k ? 'Arrástrala al tablero.' : 'Toca la pieza que quieras girar.')
    : (tool.k ? 'Arrastra una mitad al tablero.' : 'Toca la pieza justo donde quieras cortarla.'));
  if (b.textContent && b.textContent !== t) restart(b.parentNode, 'swap');
  b.textContent = t;
}
// A tap anywhere off the tray and the coins puts the tool down, and everything looks as it was.
// (Borrador, Despegador and Pincel work on the board, so there the board is «in».)
const ON_BOARD = ['eraser', 'peeler', 'brush'];
addEventListener('pointerdown', e => { if (tool && !drag && !e.target.closest(`${ON_BOARD.includes(tool.kind) ? '#board' : '#tray'}, #hslots, .toolcue, .brushpick`)) { toolOff(); tap(); } }, true);
board.addEventListener('click', e => {
  const sl = e.target.closest('.slot'), k = slots.indexOf(sl);
  if (k < 0 || !tool) return;
  const x = k % N, y = Math.floor(k / N);
  ({ eraser: useErase, peeler: usePeel, brush: brushPick })[tool.kind]?.(x, y);
});
function toolOff(show = true) {
  const was = tool; tool = null;
  document.querySelectorAll('.hslot.on').forEach(e => e.classList.remove('on')); $('#game').classList.remove('tool', 'on-board');
  // The words shrink away instead of vanishing.
  document.querySelectorAll('.brushpick').forEach(e => e.remove());
  document.querySelectorAll('.toolcue:not(.out)').forEach(e => { e.classList.add('out'); calm() ? e.remove() : setTimeout(() => e.remove(), 220); });
  if (!show || !was?.k || !G) return;
  renderTray();
  if (was.kind === 'rotate') stage.pieceTurn(was.i, was.k * 90);
}
// x, y: where the tap was. Tijeras cut where it is: along the line between squares nearest to the finger (between two
// columns or two rows, only where both halves stay whole); a tap on a piece already cut puts it back together.
function toolTap(i, x, y) {
  if (!tool) return;
  const p = G.tray[i], rotate = tool.kind === 'rotate', options = rotate ? null : cuts(p || { shape: [] });
  if (!p || (rotate ? !turns(p) : !options.length)) { sfx.no(); haptic.no(); stage.pieceShake(i); return; }
  const other = tool.i >= 0 && tool.i !== i && tool.k ? { ...tool } : null;
  if (rotate) tool = { ...tool, i, k: tool.i === i ? (tool.k + 1) % 4 : 1 };
  else if (tool.i === i && tool.k) tool = { ...tool, k: 0, cut: null };
  else {
    const r = stage.pieceRect(i), [w, h] = dims(p.shape);
    const line = c => { const v = Math.max(...c.part.map(k => p.shape[k][c.axis])) + 1; return c.axis === 0 ? Math.abs(r.left + v * r.width / w - x) : Math.abs(r.top + v * r.height / h - y); };
    tool = { ...tool, i, k: 1, cut: options.reduce((a, b) => line(b) < line(a) ? b : a) };
  }
  renderTray();
  if (other?.kind === 'rotate') stage.pieceTurn(other.i, other.k * 90);
  if (rotate) stage.pieceTurn(i, -90);
  else if (tool.k) { stage.pieceSnip(i); sfx.rip(); }
  toolCue();
  sfx.snap(); haptic.snap();
}
// ---------- Tutorial ----------
// Four guided moves on a sample board; it can be skipped. First a piece of three on an empty board, floating in the
// middle, to show it goes anywhere (free); then the piece only goes into its hole, so nobody gets stuck.
const E = '.........';
const TUTORIAL = [
  { text: 'Pon la pieza donde quieras.', at: [3, 4], free: true, piece: { shape: [[0, 0], [1, 0], [2, 0]], c: 'g' }, board: Array(9).fill(E) },
  { text: 'Pon la pieza en el hueco.', at: [5, 8], piece: { shape: [[0, 0]], c: 'b' },
    board: ['.........', '.........', '.........', '.........', '.........', '.........', '.........', '.........', 'gyrbo.ryg'] },
  { text: 'Ahora completa una columna.', at: [3, 0], piece: { shape: [[0, 0], [0, 1]], c: 'r' },
    board: ['.........', '.........', '...g.....', '...y.....', '...o.....', '...b.....', '...g.....', '...y.....', '...r.....'] },
  { text: 'Completa la fila y la columna de un jalón.', at: [5, 8], piece: { shape: [[0, 0]], c: 'y' },
    board: ['.....r...', '.....b...', '.....g...', '.....o...', '.....y...', '.....r...', '.....b...', '.....g...', 'gobrg.ogb'] },
];
let hint = null;

function startTutorial(step = 0) {
  const t = TUTORIAL[step];
  G = { ...levelGame({ moves: 99, board: t.board, goals: [] }, { level: step, attempt: step }), mode: 'tutorial', step, at: t.at, free: t.free, bestAtStart: best, recorded: true };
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
  say(last ? '¡Doble!' : ['¡Así!', '¡Llenaste la fila!', '¡Eso!'][G.step], true);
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
  modal({ title: '¡Ya puedes jugar!', medals: 3, body: '<p class="intro-txt">Llena filas o columnas para despegar pipos.</p>',
    buttons: [{ text: playOn().text, cls: 'go', fn: endTutorial, swap: true }] });
}
function endTutorial() { stopHint(); markSeen('tutorial'); playOn().go(); }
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
// What a level uses, its own new mechanic first: the «?» button shows these cards again.
function mechanics(def) {
  // (A help's card is not here: the title's «?» explains mechanics only, the helps' own «?» explains helps. Mau, 13 dic 2026.)
  const k = new Set(def.intro && !HELP_KINDS.includes(def.intro) ? [def.intro] : []);
  // (A boss's card is its intro: the boss goal itself is Grumo's card, not Urraca's or Cucú's.)
  for (const g of def.goals || []) if (g.kind !== 'boss' && CATALOG[g.kind]?.text) k.add(g.kind);
  for (const s in def.stickers || {}) if (CATALOG[s]?.text) k.add(s);
  const rows = (def.board || []).join('');
  if (rows.includes('O')) k.add('old');
  if (rows.includes('X')) k.add('rescue');
  if (rows.includes('D')) k.add('layers');
  if (/[HV]/.test(rows)) k.add('arrow');
  if (rows.includes('S')) k.add('star');
  if (def.roll) k.add('roll');
  if (rows.includes('B')) k.add('big');
  if (rows.includes('P')) k.add('rush');
  if (rows.includes('F')) k.add('rushColor');
  if (rows.includes('N')) k.add('rushChain');
  if (rows.includes('$')) k.add('rushPrize');
  if (/[<>^v]/.test(rows)) k.add('accordion');
  if (rows.includes('@')) k.add('magnet');
  if (rows.includes('*')) k.add('lamp');
  if (rows.includes('%') || def.stickers?.sponge) k.add('sponge');
  if (rows.includes('~')) k.add('glass');
  if ((def.sheet || []).join('').includes('q')) k.add('quad');
  if (/[ROYGB]/.test((def.sheet || []).join(''))) k.add('pad');
  if (rows.includes('!')) k.add('director');
  if ((def.sheet || []).join('').includes('t')) k.add('trace');
  if (def.wax) k.add('wax');
  if (def.seams) k.add('seam');
  if (rows.includes('M')) k.add('mom');
  if (rows.includes('Z')) k.add('sleepy');
  if (rows.includes('K')) k.add('black');
  if (rows.includes('L')) k.add('clip');
  if (rows.includes('T')) k.add('snip');
  if (rows.includes('Q')) k.add('die');
  if (rows.includes('R')) k.add('torn');
  if ((def.sheet || []).join('').includes('c')) k.add('carbon');
  if ((def.sheet || []).join('').includes('n')) k.add('clean');
  if ((def.sheet || []).join('').includes('g') || rows.includes('G')) k.add('glue');
  if (rows.includes('U')) k.add('crumple');
  if (def.tide) k.add('tide');
  if (rows.includes('A')) k.add('mail');
  if (rows.includes('E')) k.add('mirror');
  if (rows.includes('J') || def.stickers?.holo) k.add('holo');
  if ((def.sheet || []).join('').includes('l')) k.add('plate');
  if ((def.sheet || []).join('').includes('f')) k.add('fold');
  if (def.perf) k.add('perf');
  if (rows.includes('W')) k.add('gift');
  if (def.strips) k.add('strip');
  if (def.shape || rows.includes('_')) k.add('shape');
  return [...k];
}
const askAgain = () => { if (busy || drag || !isLevel() || $('#help').classList.contains('hide') || !$('#overlay').classList.contains('hide')) return; tap(); G.asked = true; introCard(mechanics(G.def), 0); };
$('#help').onclick = askAgain;
// keys: one card, or a list shown one after another («Siguiente», then «Entendido»).
// done: called when the last one is closed.
function introCard(keys, at = 0, done = () => {}) {
  if (typeof keys === 'string') keys = [keys];
  const { name: title, text, type } = CATALOG[keys[at]], more = at < keys.length - 1;
  const next = more ? { text: 'Siguiente', cls: 'go', fn: () => introCard(keys, at + 1, done) } : { text: 'Entendido', cls: 'go', fn: done };
  if (type === 'bosses') return bossCard(keys[at], next);
  // No close cross: «Entendido» is the way out. A sticker with its bottom right corner peeled over.
  modal({ title, body: `<div class="intro-art"></div><p class="intro-txt">${text}</p>`, buttons: [next] });
  cardArt($('.intro-art'), keys[at]);
}
// A card's drawing (catalog art) into its box.
function cardArt(art, key, cells = CATALOG[key].art) {
  // A goal: its icon, as it shows in the summary sticker.
  if (cells === 'goal') { art.classList.add('goal'); art.append(goalIcon({ kind: key })); return; }
  // Two tabs side by side, one a little over the other, each a little crooked.
  if (cells === 'tab') {
    art.classList.add('tabs');
    art.innerHTML = [['r', 4, -6], ['b', 3, 5]].map(([c, n, r]) => `<div class="tab xl L" style="--c:${tabColor(c)};rotate:${r}deg"><b>${n}</b></div>`).join('');
    return;
  }
  // Masking tape: one strip of three squares, a little crooked.
  if (cells === 'strip') { art.innerHTML = '<div class="intro-strip"><i></i></div>'; return; }
  // Lines: the goal's own little board. A help: its tile.
  if (cells === 'lines' || cells === 'pure' || cells === 'combo') { art.append(goalIcon({ kind: cells })); return; }
  if (cells === 'help') { art.innerHTML = helpEl(key); return; }
  // Costura: two squares sewn together.
  // (At the size of the pipos in the other cards: Mau, 13 dic 2026, it looked too big next to them.)
  if (cells === 'seam') { art.innerHTML = `<i class="seam-art">${seamSvg()}</i>`; return; }
  // Papel cuadriculado: a region of four with two pipos in; Papel encerado: a strip of wax with its arrows.
  // (At the pipos' size too, and sized so they show in the side by side card of a phone lying down: Mau, 13 dic 2026.)
  if (cells === 'quad' || cells === 'wax') { art.innerHTML = `<i class="seam-art">${cells === 'quad' ? quadSvg() : waxSvg()}</i>`; return; }
  if (!cells) { art.innerHTML = shapeMini(SHAPES[G.def.shape] || G.def.board, 12, 'color'); return; }
  // A square of paper (torn, closed, a mark): the square itself, no pipo on it.
  cells.forEach((c, k) => {
    const s = document.createElement('div'); s.className = 'intro-cell';
    if (c.slot) { s.classList.add('paper', c.slot); s.innerHTML = paperSvg(c); art.append(s); return; }
    const pp = pipoEl(c); s.append(pp); art.append(s); pp.style.animationDelay = k * 120 + 'ms'; pp.classList.add('in');
  });
}
// A square of paper as the board draws it (stage.js): torn, closed, a stain, a seal, carbon paper or a print.
const paperSvg = c => ({ torn: () => tornSvg(), shut: stampSvg, stain: () => stainSvg(), glue: glueSvg, mailbox: mailboxSvg, trace: traceSvg, plate: () => plateSvg(c.shown, G?.def?.picture), fold: () => foldSvg(c.n), perf: perfSvg,
  carbon: carbonSvg, print: () => printSvg(COLORS[c.c]), pad: () => padSvg(COLORS[c.c]) }[c.slot] || (() => ''))();
// A boss presents itself as its own poster: no title on the bar, both its top corners peeled; the poster, of the bar's
// color with a ridged edge, goes up to the card's top, its face big and a strip of diurex with its name stuck under it.
// Then, one under the other, what it does and how to beat it.
// btn: the way out (from the «?»: «Entendido»; the first time, after its entrance: «¡A pelear!», bossMeet).
const BOSS_KIND = k => k === 'boss' ? 'grumo' : k;
function bossCard(key, btn) {
  const m = CATALOG[key], kind = BOSS_KIND(key), name = m.name.replace(/^Jefe ?/, '') || 'Grumo';
  modal({ title: '', cls: 'boss-card',
    body: `<div class="bhero"><span class="bport">${bossSvg(kind, { mood: 'angry', size: 132 })}</span><i class="jtape bname">${name}</i></div>`
      + `<div class="brow"><h4>Qué hace</h4><p>${m.text}</p></div>`
      + `<div class="brow"><h4>Cómo vencerlo</h4><p>${m.beat}</p></div>`, buttons: [btn] });
}

// ---------- Settings: two switches (sound and haptics, off until turned on), then two rows; wiping asks right there ----------
function showSettings() {
  const toggle = (id, icon, name, on) => `<button class="set-row set-toggle" id="${id}" role="switch" aria-checked="${on}"><span class="ri">${iconSvg(icon, 28)}</span><b>${name}</b><i class="switch" aria-hidden="true"></i></button>`;
  modal({ title: 'Ajustes', close: true, cls: 'settings', body: `
    <div class="set-group">${toggle('set-sound', 'sound', 'Sonido', soundIsOn())}${canBuzz ? toggle('set-haptics', 'vibrate', 'Vibración', hapticsOn()) : ''}</div>
    <button class="set-row" id="set-tutorial" style="--b:var(--blue);--bd:var(--blue-d)"><span class="ri">${iconSvg('help', 28)}</span><span><b>Cómo se juega</b><small>Repite el tutorial</small></span></button>
    <button class="set-row" id="set-reset" style="--b:var(--red);--bd:var(--red-d)"><span class="ri">${iconSvg('trash', 26)}</span><span><b>Empezar de cero</b><small>Borra tu avance en niveles, ayudas, récord y retos.</small></span></button>
    <div class="set-confirm" id="set-confirm"><p>Esta acción no se puede deshacer.</p><div class="btns"><button class="btn grey" id="set-cancel">Cancelar</button><button class="btn red" id="set-wipe">Borrar todo</button></div></div>` });
  // A switch flips at once, and turning it on answers with what it turns on (a tick of sound, a tap of the phone).
  const flip = (el, set, now) => { const v = !now(); set(v); el.setAttribute('aria-checked', v); return v; };
  $('#set-sound').onclick = e => { if (flip(e.currentTarget, setSound, soundIsOn)) sfx.button(); haptic.button(); };
  $('#set-haptics')?.addEventListener('click', e => { if (flip(e.currentTarget, setHaptics, hapticsOn)) haptic.place(); sfx.button(); });
  // Eight taps in a row on the title turn test mode on or off (as in the solitaire).
  let taps = 0, last = 0;
  $('#card .bar').onclick = () => {
    const now = performance.now(); taps = now - last < 600 ? taps + 1 : 1; last = now;
    if (taps < 8) return;
    // On: the Lab corner comes out with test mode on. Off: all of it goes (test mode and the corner).
    if (labShown) { labShown = false; localStorage.removeItem(LAB_SHOWN); devOn ? devOff() : devBar(); return; }
    labShown = true; localStorage.setItem(LAB_SHOWN, 1); devStart();
    showSettings();
  };
  $('#set-tutorial').onclick = () => {
    tap(); closeModal();
    for (const k of Object.keys(seen)) delete seen[k];
    localStorage.removeItem('pipo-seen');
    startTutorial();
  };
  $('#set-reset').onclick = () => { tap(); $('#set-confirm').classList.add('on'); restart($('#set-confirm'), 'hop-in'); };
  $('#set-cancel').onclick = () => { tap(); $('#set-confirm').classList.remove('on'); };
  $('#set-wipe').onclick = () => {
    // Everything the game keeps (levels, helps, records, cards seen, half-played games); only test mode, PipoLab's own saves and the sound and haptics switches stay.
    for (const k of Object.keys(localStorage)) if (k.startsWith('pipo-') && ![DEV, 'pipo-sound', 'pipo-haptics'].includes(k) && !k.startsWith('pipo-lab-')) localStorage.removeItem(k);
    location.reload();
  };
}

// ---------- Test mode: any mechanic or level, straight away, saving nothing ----------
const DEV = 'pipo-dev', LAB_SHOWN = 'pipo-lab-shown';
let devOn = !!localStorage.getItem(DEV);
// The Lab corner can stay with test mode off (to turn it back on with a tap); its × takes it all away.
let labShown = devOn || !!localStorage.getItem(LAB_SHOWN);
if (labShown) localStorage.setItem(LAB_SHOWN, 1);
// Every notebook level in play order, by number (1-based).
const DEV_LEVELS = [null, ...BOOKS.flatMap((bk, b) => bookLevels(bk).map((_, i) => ({ b, i })))];
// The mechanics list for PipoLab's «Mecánicas» tab (test tools never go in the game's modals): each mechanic with the
// level that brings it in (off when that level is not made yet), the bosses, and the failures.
function devList() {
  const mech = devMechs();
  const groups = Object.entries(TYPES).filter(([t]) => t !== 'bosses').map(([t, title]) => ({ title, items: mech.filter(([k]) => CATALOG[k].type === t).map(([k, n]) => ({ name: CATALOG[k].name, n, there: n < DEV_LEVELS.length })) })).filter(g => g.items.length);
  groups.push({ title: TYPES.bosses, items: BOOKS.map((bk, b) => ({ name: bk.boss.name, n: levelNumber(b, bk.levels.length), there: true, boss: true })) });
  return groups;
}
// Each mechanic with the level that introduces it, in play order: [[key, level number]]. (The bosses go apart.)
// A help goes by the level its gifts start bringing it in (from), or the gifts' own level.
const devMechs = () => Object.keys(CATALOG).filter(k => k !== 'boss').map(k => [k, HELP_KINDS.includes(k) ? CATALOG[k].from || GIFT_FROM : DEV_LEVELS.findIndex(at => at && bookLevels(BOOKS[at.b])[at.i].intro === k)]).filter(([, n]) => n > 0).sort((a, b) => a[1] - b[1]);
// Test mode's own run: the level «Jugar» opens (it moves on as you win, and to any level you open from here).
const DEV_AT = 'pipo-dev-at';
const devAt = () => Math.min(DEV_LEVELS.length - 1, Math.max(1, +localStorage.getItem(DEV_AT) || 1));
const devGo = n => { const at = DEV_LEVELS[n]; if (!at) return; localStorage.setItem(DEV_AT, n); tap(); lab.leave?.(); swapOrStart(() => startLevel(at.b, at.i, true)); };
// Test mode in a level: one small «Lab» button in the bottom left corner. It opens the test sheet: level by level,
// mechanic by mechanic, any level, a bot that asks which level to play, PipoLab's tools, the mechanics list, out.
// Also at home (Mau, 10 dic 2026): there the window has only its level tab, to open a level from the list.
function devBar() {
  let bar = $('#dev-bar');
  if (!labShown) { bar?.remove(); return; }
  if (!bar) {
    bar = document.createElement('div'); bar.id = 'dev-bar'; bar.className = 'dev-bar';
    bar.innerHTML = '<button class="x" data-k="x" aria-label="Quitar Lab">×</button><button class="x" data-k="dev"></button><button data-k="lab" aria-label="Pruebas">Lab</button>';
    document.body.append(bar);
    if (devOn) lab.bar?.(bar);
    // Above Lab: test mode on or off, and × to take the whole corner away. The Lab window has everything else
    // (levels, bots, tools, mechanics and failures); with test mode off, Lab turns it on and opens.
    bar.onclick = e => {
      const k = e.target.closest('button')?.dataset.k;
      if (!k) return;
      tap();
      if (k === 'x') { labShown = false; localStorage.removeItem(LAB_SHOWN); devOn ? devOff() : devBar(); }
      else if (k === 'dev') devOn ? devOff() : devStart();
      else if (devOn) lab.panel?.(); else devStart(true);
    };
  }
  bar.classList.toggle('off', !devOn);
  const dev = bar.querySelector('[data-k="dev"]');
  dev.textContent = devOn ? '−' : '+'; dev.setAttribute('aria-label', devOn ? 'Cerrar pruebas' : 'Iniciar pruebas');
  if (!devOn) return;
  if (G?.dev) localStorage.setItem(DEV_AT, levelNumber(G.book, G.level));
  // The window, if it is open, shows the screen there is now.
  lab.screen?.();
}
// Out of test mode: the test level is left (nothing of it was saved) and home is the real one again.
function devOff() { lab.off?.(); devOn = false; localStorage.removeItem(DEV); alive(); if (G?.dev) goHome(); else if (!G) homeUI(); devBar(); }
// Into test mode (from the Lab corner or the eight taps): the lab loads, home shows its test run; a real game
// in play goes on as it was. With panel, the Lab window opens too.
function devStart(panel = false) {
  devOn = true; localStorage.setItem(DEV, 1); alive();
  loadLab().then(() => { if (panel) lab.panel?.(); });
  if (!G) homeUI();
  devBar();
}
// The level that brings in each level number's mechanic (its intro's name), for the Lab's level tab.
// A level that brings a help in with its gift (giftHelp) and no card of its own goes by that help.
const devIntro = n => { const at = DEV_LEVELS[n], d = at && bookLevels(BOOKS[at.b])[at.i]; return d ? (d.isBoss ? 'Jefe ' + d.name : CATALOG[d.intro || d.giftHelp]?.name || '') : ''; };
// Each mechanic of a level with its type, for the Lab's list: { name, type } (type: a TYPES key).
const devKinds = def => [...new Set([...mechanics(def), ...(def.giftHelp ? [def.giftHelp] : [])])].filter(m => CATALOG[m]).map(m => ({ key: m, name: CATALOG[m].name, type: CATALOG[m].type }));
// PipoLab (lab/, test mode only): bot, report and replay, quick tools, debug panel. It is not in the repo, so the public
// game never finds it. It fills in lab's hooks (before and after each move, the test bar, off) and gets labApi.
const lab = {};
const labApi = {
  get G() { return G; },
  get over() { return over; },
  // Nothing moving, no modal: a move can go in.
  idle: () => !!G && !busy && !drag && !over && !swapping && $('#overlay').classList.contains('hide'),
  place: (i, x, y) => place(i, G.tray[i], x, y),
  redraw() { drawBoard(false); renderTray(); goalsUI(); if (isLevel()) { bagUI(true); if (G.boss) bossUI(); } waitUI(false); },
  win: () => winLevel(),
  lose: why => loseLevel(why),
  // The same level again, with this attempt seed (the same pieces, the same luck).
  again: seed => startPlay(G.def, { src: G.src, book: G.book, level: G.level, dev: G.dev, day: G.day, seed }),
  // A level the generator proposes, played in test mode where this one sits.
  play: def => startPlay(def, { src: G.src, book: G.book, level: G.level, dev: true, day: G.day, proposal: true }),
  // A game the lab rebuilt (a replay): on screen as it is.
  show(state) { G = { ...state, bestAtStart: best, recorded: true }; G.helpsAt = { ...bag() }; begin(); freshTray(); },
  cellAt: (cx, cy) => { const i = slots.findIndex(el => { const r = el.getBoundingClientRect(); return cx >= r.left && cx < r.right && cy >= r.top && cy < r.bottom; }); return i < 0 ? null : [i % N, Math.floor(i / N)]; },
  quick: on => { quick = on; stage.setQuick(on); },
  hint: (cells, c) => stage.target(cells, COLORS[c] || '#fff'),
  modal, closeModal, tap, CATALOG, P, bossCard: key => bossCard(key, { text: 'Entendido', cls: 'go', fn: () => {} }),
  // The Lab's Fichas tab: a mechanic's «?» card, and its drawing alone into a box.
  TYPES, card: key => introCard(key), cardArt: (box, key) => { if (CATALOG[key].art || G) cardArt(box, key); }, pipoEl, paperSvg, goalIcon, helpEl, levelNumber: () => levelNumber(G.book, G.level),
  // Test mode: to a level by its number; where this one sits among the levels and the mechanics; the mechanics list; out.
  go: n => devGo(n),
  nav() {
    const n = levelNumber(G.book, G.level), ms = devMechs().map(([, m]) => m).filter(m => m < DEV_LEVELS.length);
    return { n, last: DEV_LEVELS.length - 1, intro: devIntro, mPrev: ms.filter(m => m < n).pop(), mNext: ms.find(m => m > n),
      boss: m => !!bookLevels(BOOKS[DEV_LEVELS[m].b])[DEV_LEVELS[m].i].isBoss };
  },
  mechs: () => devList(),
  // Every notebook level for the Lab's list: number, notebook, what it brings in, its mechanics and its board as it starts.
  levels: () => DEV_LEVELS.slice(1).map(({ b, i }, k) => { const def = bookLevels(BOOKS[b])[i]; return { n: k + 1, def, book: BOOKS[b].name, color: BOOKS[b].color, boss: !!def.isBoss, intro: devIntro(k + 1), introType: def.isBoss ? 'bosses' : CATALOG[def.intro || def.giftHelp]?.type, kinds: devKinds(def), mechs: devKinds(def).map(m => m.name), grid: levelGame(def, { level: levelSeed(def), attempt: 1 }).grid }; }),
  colors: () => COLORS,
  fails: () => load(LOG, []).map(e => ({ ...e, ago: ago(e.t) })),
  clearFails: () => localStorage.removeItem(LOG),
  devOff: () => devOff(),
  // The helps the player holds (in test mode its own bag, never saved): how many of one, and setting that number.
  helps: k => bag()[k] || 0,
  setHelp(k, n) { bag()[k] = Math.max(0, n); G.helpsOn = withHelps() && held().length > 0; helpsUI(); },
  HELP_KINDS,
  // The Animaciones tab: a move's cheering alone, nothing in the game changes. o: { lines, combo, pure, boardClear,
  // holo } (what a move's res would say), and the line clear's sound and buzz with it.
  cheer(o) {
    const none = ['directors', 'quads', 'scraped', 'solid', 'scrubbed', 'holos', 'gumExtra', 'arrowLines', 'unstuck', 'unglued', 'wiped', 'ironed', 'woke', 'freed', 'cut', 'repaired', 'opened', 'cleaned'];
    const res = { lines: 1, combo: 1, pure: 0, boardClear: false, holo: 0, ...Object.fromEntries(none.map(k => [k, []])), ...o };
    sfx.clear(res.lines, res.combo); res.combo > 1 ? haptic.combo(res.combo) : haptic.clear(res.lines);
    cheer(res);
    // The corner tag of the points (endless) shows the combo for a moment, then the real one again.
    const tag = $('#combo');
    if (tag && res.combo >= 2) { tag.classList.remove('off'); tag.textContent = `x${res.combo}`; tag.dataset.step = comboStep(res.combo); restart(tag, 'pop'); clearTimeout(tag.back); tag.back = setTimeout(() => comboUI(false), 2600); }
  },
  // Record, a level's win word, endless's next colors, Mochi's combo jump: alone too.
  record: () => recordFx(),
  low: () => lowFx(5),
  victory: () => { sfx.fanfare(); haptic.record(); victory(board, G.src === 'daily' ? '¡Reto ganado!' : G.boss ? '¡Jefe vencido!' : '¡Nivel superado!'); },
  nextColors: () => { G.theme = ((G.theme || 0) + 1) % THEMES.length; applyTheme(G.theme, true); },
  mochiCheer: () => mochiCheer(),
  // Infinito's next stage, as it is shown (its sticker and a new sheet of colors; the stage itself stays).
  stage: () => stageUI(Math.min((G.stage || 0) + 1, P.stages.names.length - 1)),
};
const loadLab = () => import('../lab/lab.js').then(m => { m.init(lab, labApi); const bar = $('#dev-bar'); if (bar) lab.bar?.(bar); }).catch(() => {});
if (devOn) loadLab();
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
// ---------- Notebooks: the shelf and each notebook's sheet (js/books.js) ----------
// A notebook opens once the one before it is won whole (its boss too). The one being played: where the next level is.
// In test mode the level being played in the Lab is the last one open: every level before it shows won.
const medalsOf = b => {
  const real = progress[BOOKS[b].id] || [];
  if (!devOn) return real;
  const at = devAt();
  return bookLevels(BOOKS[b]).map((_, i) => levelNumber(b, i) < at ? real[i] || 3 : 0);
};
const shownDone = b => medalsOf(b).filter(v => v > 0).length;
const bookDone = b => shownDone(b) >= bookLevels(BOOKS[b]).length;
const nowBook = () => devOn ? DEV_LEVELS[devAt()].b : nextLevel()?.b ?? BOOKS.length - 1;
function bookInfo(b) {
  const total = bookLevels(BOOKS[b]).length, done = shownDone(b);
  // (Shut: its levels, «21–30», under its name; Mau, 13 dic 2026: neither «Cerrado» nor «Gana [the one before]».)
  const from = levelNumber(b, 0);
  return { state: done >= total ? 'won' : b === 0 || bookDone(b - 1) ? 'now' : 'shut', done, total, span: `${from}–${from + total - 1}` };
}
// How many levels of each notebook its sheet last showed won: one more since then is the moment (its medal slaps on,
// Mochi hops to the next one). The UI's memory only: nothing of the game.
const BOOK_SEEN = 'pipo-book-seen';
// The notebooks' screens do not slide (Mau, 11 dic 2026). One moment carries them: the notebook you tap zooms from where
// it is to the middle and opens on its spiral, while the color changes, the bar's buttons pop, the title sticks on and
// the levels come out along the path. Going back it closes and goes back to its place (home's corner, its slot on the
// shelf) while the bar goes and the color changes back. Home does not build again.
let booking = false, bookAt = 0; // booking: a notebook is coming or going, taps wait
const SPRING = 'cubic-bezier(0.34, 1.56, 0.64, 1)', ZOOM = 'cubic-bezier(0.22, 0.9, 0.24, 1)';
const anim = (el, frames, ms, delay = 0, easing = EASE_OUT, fill = 'both') => el.animate(frames, { duration: ms, delay, easing, fill });
// Once a build is over its animations let go, so presses and the usual transitions work again.
const settle = list => Promise.all(list.map(a => a.finished)).then(() => list.forEach(a => a.cancel())).catch(() => {});
const bossOf = bk => bookLevels(bk).at(-1);
// Only this screen, at once, with nothing left over from what moved on it.
// What is on its way out keeps the colors it had while the screen's color changes under it (a tape must not turn
// home's green as it is pulled off); only() clears them.
function keepColors(...els) { for (const el of els) for (const k in colors) el.style.setProperty(k, colors[k]); }
const unkeep = scr => scr.querySelectorAll('.bk-bar, .bk-name, #shelf-head, #shelf-body').forEach(e => { for (const k in colors) e.style.removeProperty(k); });
function only(id) {
  for (const s of document.querySelectorAll('.screen')) {
    s.getAnimations({ subtree: true }).forEach(a => a.cancel()); s.classList.remove('moving'); s.removeAttribute('style'); unkeep(s); s.classList.toggle('hide', s.id !== id);
  }
}
function homeBack() {
  if (stale) location.reload();
  G = null; closeModal(); paint(SCREENS.home, HOME_BG); only('home'); homeUI();
  document.documentElement.classList.remove('boot');
}
// The top bar of a notebooks' screen: its buttons pop, its title sticks on from the front (as Mochi presses a level's).
function barIn(scr, t, unroll = false) {
  const bar = scr.querySelector('.bk-bar'), tag = unroll ? null : bar.querySelector('.name-tag'), btns = [...bar.querySelectorAll('.ib')];
  if (bar.querySelector('.stamp-title') && !calm()) stampIn(t + 480);
  return [...btns.map((el, i) => anim(el, [{ transform: 'scale(0.2)', opacity: 0 }, { transform: 'none', opacity: 1 }], 420, t + i * 90, SPRING)),
    ...(!tag ? [] : [anim(tag, [{ transform: 'translateY(-26px) scale(1.5) rotate(6deg)', opacity: 0 }, { transform: 'translateY(2px) scale(0.97)', opacity: 1, offset: 0.62 }, { transform: 'none', opacity: 1 }], 480, t + 60)]),
];
}
const barOut = (scr, unroll = false) => [...scr.querySelectorAll(`.bk-bar .ib, .bk-bar .stamp-title${unroll ? '' : ', .bk-bar .name-tag'}`)].map((el, i) => anim(el, { transform: ['none', 'scale(0.4)'], opacity: [1, 0] }, 220, i * 30, EASE_IN, 'forwards'));
// The notebook's name goes on as a boss's tape does: unrolled from its left end with its curled edge, then its count's
// little tape after it; going, both are pulled off from their right ends at once.
const titleRun = (on, delay = 0, t = $('#book-title')) => {
  const host = t.closest('.screen');
  tapeRun(t, on, { delay, curl: true, host });
  tapeRun(t.querySelector('small'), on, { delay: on ? delay + 420 : delay, duration: 300 });
  if (on) setTimeout(() => sfx.rip(), delay);
};
// The sheet fills: the path draws itself from the bottom up as the levels come out, each medal lands on its level,
// Mochi drops beside the next one. moment: a level won since the sheet last showed (its own moment comes after).
function sheetIn(t, moment) {
  const page = $('#bk-sheet .bk-page'), nodes = [...page.querySelectorAll('[data-k]')], step = 55, run = [];
  run.push(anim(page.querySelector('.bk-path'), { clipPath: [page.classList.contains('wide') ? 'inset(0 100% 0 0)' : 'inset(100% 0 0 0)', 'inset(0 0 0 0)'] }, nodes.length * step + 260, t, 'cubic-bezier(0.4, 0, 0.2, 1)'));
  nodes.forEach((el, k) => {
    run.push(anim(el, [{ transform: 'translateY(10px) scale(0.4)', opacity: 0 }, { transform: 'scale(1.08)', opacity: 1, offset: 0.6 }, { transform: 'none', opacity: 1 }], 400, t + 60 + k * step, SPRING));
    const md = el.querySelector('.md');
    if (md && k !== moment) run.push(anim(md, [{ transform: 'translateY(-8px) scale(1.6) rotate(-24deg)', opacity: 0 }, { transform: 'none', opacity: 1 }], 320, t + 220 + k * step));
    const stk = page.querySelector(`.bk-stk[data-s="${k}"]`);
    if (stk) run.push(anim(stk, [{ transform: 'scale(0.3) rotate(-30deg)', opacity: 0 }, { transform: 'none', opacity: 1 }], 360, t + 200 + k * step, SPRING));
    setTimeout(() => sfx.count(k), t + 100 + k * step);
  });
  // Mochi's sticker slaps onto its corner, then its tape.
  document.querySelectorAll('#nb-open .nb-mochi').forEach((mo, j) => run.push(
    anim(mo, [{ transform: 'translateY(-30px) scale(1.6) rotate(-20deg)', opacity: 0 }, { transform: 'scale(0.94)', opacity: 1, offset: 0.65 }, { transform: 'none', opacity: 1 }], 440, t + 120 + j * 160 + nodes.length * step),
    ...[...mo.querySelectorAll('.tape')].map((tp, i) => anim(tp, { transform: ['scaleX(0)', 'none'], opacity: [0, 1] }, 220, t + 480 + j * 160 + i * 140 + nodes.length * step))));
  return run;
}
function sheetOut() {
  const page = $('#bk-sheet .bk-page'), els = [...page.querySelectorAll('[data-k], .bk-stk, .nb-mochi')].reverse();
  return [...els.map((el, i) => anim(el, { transform: ['none', 'scale(0.4)'], opacity: [1, 0] }, 180, i * 14, EASE_IN, 'forwards')),
    anim(page.querySelector('.bk-path'), { opacity: [1, 0] }, 180, 80, 'ease', 'forwards'),
    ...[...document.querySelectorAll('.nb-more')].map(el => anim(el, { opacity: [getComputedStyle(el).opacity, 0] }, 120, 0, 'ease', 'forwards'))];
}
// Settings' gear turns away when a notebook comes up from home, and turns back in when it goes back.
const gearOut = () => anim($('#gear'), { transform: ['none', 'rotate(-120deg) scale(0.5)'], opacity: [1, 0] }, 260, 0, EASE_IN, 'forwards');
const gearIn = t => anim($('#gear'), { transform: ['rotate(120deg) scale(0.5)', 'none'], opacity: [0, 1] }, 420, t, SPRING, 'backwards');
// The notebook b over the screen, as big as rect r, its cover on a leaf that can turn on the spiral.
function leafOver(b, r) {
  const bk = BOOKS[b], el = document.createElement('div');
  el.className = 'bk-flip';
  el.innerHTML = coverHtml(bk, bossOf(bk), bookInfo(b));
  const nb = el.firstElementChild, face = nb.querySelector('.nb-face'), leaf = document.createElement('div');
  leaf.className = 'leaf'; face.replaceWith(leaf); leaf.append(face);
  const star = nb.querySelector('.star'); if (star) leaf.append(star);
  leaf.insertAdjacentHTML('beforeend', '<span class="back"></span>');
  Object.assign(el.style, { left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px', transformOrigin: '50% 50%' });
  // Lying wide (a phone on its side): a wide cover, everything on it at the size of a cover as tall as it (its own width
  // is that cover's, the face stretched over the rest), so the boss and the name are not blown up.
  if (r.width > r.height) {
    el.classList.add('wide');
    el.style.setProperty('--pw', r.height * NB + 'px'); el.style.setProperty('--xw', r.width - r.height * NB + 'px');
  }
  $('#app').append(el);
  return el;
}
// The transform that puts a notebook laid over rect r where element src is (its center, its width, its tilt).
function placeAt(src, r) {
  // (A wide one is matched by its height: its boss and name land on the small cover's.)
  const s = src.getBoundingClientRect(), k = r.width > r.height ? src.offsetHeight / r.height : src.offsetWidth / r.width, rot = parseFloat(getComputedStyle(src.closest('.booklet') || src).rotate) || 0;
  return `translate(${s.left + s.width / 2 - r.left - r.width / 2}px, ${s.top + s.height / 2 - r.top - r.height / 2}px) scale(${k}) rotate(${rot}deg)`;
}
const ARROW = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 15 L12 8 L19 15" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></svg>';

// The open notebook of b, ready for its screen: its title, its sheet and what a tap on a level does.
function fillBook(b) {
  bookAt = b;
  const bk = BOOKS[b], levels = bookLevels(bk), list = medalsOf(b), from = levelNumber(b, 0), info = bookInfo(b);
  const kind = bossOf(bk).boss?.kind || bossOf(bk).kind;
  const nb = $('#nb-open');
  scraps($('#book'), bk.id);
  // Its name and count on the bar's name-tag, as a level's title in the game.
  const title = $('#book-title'); title.querySelector('.t').textContent = bk.name; title.querySelector('small').textContent = `${info.done}/${info.total}`;
  // A phone on its side: a wide notebook, its path from left to right (wide).
  const wide = sideways.matches;
  nb.style.setProperty('--c', bk.color); nb.classList.toggle('wide', wide);
  // Tabs tucked behind the page on its right edge: the next notebook and the one before, each in its color.
  const tabs = [[b + 1, 'next', 'Cuaderno siguiente'], [b - 1, 'prev', 'Cuaderno anterior']].filter(([o]) => BOOKS[o])
    .map(([o, dir, say]) => { const shut = bookInfo(o).state === 'shut';
      return `<button class="nb-tab ${dir}${shut ? ' shut' : ''}" data-b="${o}"${shut ? '' : ` style="--tc:${BOOKS[o].color}"`} aria-label="${say}">${ARROW}</button>`; }).join('');
  nb.innerHTML = ringsHtml() + tabs + `<div class="nb-paper"><div class="bk-sheet" id="bk-sheet">${sheetHtml(bk, levels, { from, list, bossColor: BOSS_SCREENS[kind] || SCREENS.boss, wide })}</div></div>`
    + `<button class="nb-more up" aria-label="${wide ? 'Ver los anteriores' : 'Ver más arriba'}">${ARROW}</button><button class="nb-more down" aria-label="${wide ? 'Ver los siguientes' : 'Ver más abajo'}">${ARROW}</button>`;
  const sheet = $('#bk-sheet'), up = nb.querySelector('.up'), down = nb.querySelector('.down'), page = sheet.querySelector('.bk-page');
  // The notebook's costumed Mochi taped onto the page beside level 2 (its left is free), scrolling with it.
  const second = page.querySelectorAll('.bk-node')[1];
  if (second) {
    const url = cutoutUrl('cheer', bk.color, bk.costume);
    page.insertAdjacentHTML('beforeend', `<div class="nb-mochi" style="${wide ? `left:${second.style.left};top:24%` : `left:24%;top:${second.style.top}`}"><span class="cut"><img class="art" alt="" src="${url}"></span><i class="tape"></i><i class="tape b"></i></div>`);
    page.querySelector('.nb-mochi .cut').style.setProperty('--m', `url("${url}")`);
  }
  // Beside each level, a little sticker of what it brings in (on the side away from Mochi and the path).
  for (const el of page.querySelectorAll('.bk-node')) {
    const k = +el.dataset.k, cells = CATALOG[levels[k].intro]?.art;
    if (!Array.isArray(cells)) continue;
    const x = parseFloat(wide ? el.style.top : el.style.left), side = x < 40 ? 1 : x > 60 ? -1 : el.classList.contains('next') || k % 2 ? 1 : -1;
    const st = document.createElement('div'); st.className = 'bk-stk'; st.dataset.s = k;
    st.style.cssText = wide ? `left:calc(${el.style.left} + 14px);top:calc(${x}% + ${side * 52}px);--r:${side * 9}deg`
      : `left:calc(${x}% + ${side * 58}px);top:calc(${el.style.top} + 14px);--r:${side * 9}deg`;
    cardArt(st, levels[k].intro, [cells[0]]);
    page.append(st);
  }
  // A strip of tape with an arrow at the edge where there are more levels.
  // (Lying wide: up is the levels before, on the left, and down the ones after, on the right.)
  const at = () => wide ? sheet.scrollLeft : sheet.scrollTop, room = () => wide ? sheet.scrollWidth - sheet.clientWidth : sheet.scrollHeight - sheet.clientHeight;
  sheet.onscroll = () => { up.classList.toggle('on', at() > 8); down.classList.toggle('on', at() < room() - 8); };
  const by = d => sheet.scrollBy(wide ? { left: d * sheet.clientWidth * 0.6, behavior: 'smooth' } : { top: d * sheet.clientHeight * 0.6, behavior: 'smooth' });
  up.onclick = () => { tap(); by(-1); };
  down.onclick = () => { tap(); by(1); };
  for (const el of nb.querySelectorAll('.nb-tab')) el.onclick = () => {
    if (booking) return;
    if (el.classList.contains('shut')) { sfx.no(); haptic.no(); animOnce(el, 'no', 380); return; }
    tap(); swapBook(+el.dataset.b);
  };
  for (const el of sheet.querySelectorAll('[data-k]')) el.onclick = () => {
    if (booking) return;
    const k = +el.dataset.k;
    if (el.classList.contains('shut') || info.state === 'shut') { sfx.no(); haptic.no(); animOnce(el, 'no', 380); return; }
    tap();
    if (el.classList.contains('won')) return replayCard(b, k);
    playFromBook(b, k);
  };
  // If a level was won since the sheet last showed, its moment.
  const seenBooks = load(BOOK_SEEN, {}), before = seenBooks[bk.id];
  if (!devOn) { seenBooks[bk.id] = info.done; store(BOOK_SEEN, seenBooks); }
  return before != null && info.done > before && info.done < levels.length ? info.done - 1 : null;
}
// A level opened from its notebook. Test mode plays it in its own run (the Lab's buttons on), and it becomes the run's level.
function playFromBook(b, k) {
  if (devOn) { localStorage.setItem(DEV_AT, levelNumber(b, k)); return startLevel(b, k, true); }
  const halfway = load(LEVEL_SAVE, null);
  halfway && halfway.book === b && halfway.level === k ? resumeLevel(halfway) : startLevel(b, k);
}
// Out of a level opened from its notebook: the game drops away over the notebook's sheet.
function backToBook() {
  const b = G.book;
  leaveGame();
  const moment = fillBook(b);
  paint(BOOKS[b].color); show('book', true); scrollToNext();
  if (moment != null && !calm()) wonMoment($('#bk-sheet .bk-page'), bookLevels(BOOKS[b]).length, moment, 400);
}
// Brings the next level into view (and the tapes up to date).
function scrollToNext() {
  const sheet = $('#bk-sheet'), next = sheet.querySelector('.bk-node.next, .bk-boss.next');
  if (sheet.querySelector('.bk-page.wide')) sheet.scrollLeft = next ? next.offsetLeft - sheet.clientWidth * 0.45 : 0;
  else sheet.scrollTop = next ? next.offsetTop - sheet.clientHeight * 0.55 : 0;
  sheet.onscroll();
}
// A won level: its own sticker big with its medal stuck on the corner, the medal's name, what the level brings in,
// and «Jugar otra vez».
function replayCard(b, k) {
  const bk = BOOKS[b], levels = bookLevels(bk), l = levels[k], m = Math.min(3, Math.max(1, medalsOf(b)[k] || 1)), boss = k === levels.length - 1;
  const intro = !boss && Array.isArray(CATALOG[l.intro]?.art) ? l.intro : null;
  // The medal it was won with leads; under it the three medals, what the next one asks for, and what the level brings in.
  const ladder = [1, 2, 3].map(r => `<i class="${r <= m ? 'got' : ''}">${medalSvg(r, r <= m, 30)}</i>`).join('');
  const need = Math.ceil(l.moves * P.medals[m === 1 ? 'silver' : 'gold']);
  const goal = m < 3 ? `Para ganar ${m === 1 ? 'la plata' : 'el oro'}, termina con <b>${need === 1 ? 'una pieza' : `${need} piezas`}</b> de sobra.` : 'Ya ganaste el oro.';
  modal({ title: boss ? `Jefe ${l.name}` : `Nivel ${levelNumber(b, k)}`, close: true, cls: `replay m${m}`, medals: m,
    body: `<h3 class="rp-name">Medalla de ${['bronce', 'plata', 'oro'][m - 1]}</h3>`
      + `<div class="rp-ladder" aria-hidden="true">${ladder}</div><p class="rp-goal">${goal}</p>`
      + (intro ? `<div class="rp-intro"><span class="rp-stk"></span><span>${CATALOG[intro].name}</span></div>` : ''),
    buttons: [m < 3 ? { text: m === 1 ? 'Ir por la plata' : 'Ir por el oro', cls: 'green', fn: () => playFromBook(b, k) }
      : { text: 'Volver a jugar', cls: 'yellow', fn: () => playFromBook(b, k) }] });
  const st = $('#card .rp-stk');
  if (st) cardArt(st, intro, [CATALOG[intro].art[0]]);
}

// Opens notebook b from the notebook drawn at src (home's, or its cover on the shelf).
async function openBook(b, src) {
  if (booking) return;
  booking = true;
  const bk = BOOKS[b], moment = fillBook(b), was = document.querySelector('.screen:not(.hide)');
  // Where it will lie: the book screen measured unseen.
  const book = $('#book');
  book.classList.remove('hide'); book.style.visibility = 'hidden'; scrollToNext();
  const r = $('#nb-open').getBoundingClientRect();
  book.style.visibility = ''; book.classList.add('hide');
  if (calm()) { paint(bk.color); only('book'); scrollToNext(); anim(book, { opacity: [0, 1] }, 260, 0, 'ease', 'none'); booking = false; return; }
  const fl = leafOver(b, r), leaf = fl.querySelector('.leaf');
  fl.style.transform = placeAt(src, r);
  src.style.visibility = 'hidden';
  // What was around it fades as it comes up; the color changes under it.
  for (const el of was.querySelectorAll(was.id === 'home' ? '#logo, .menu' : '.bk-bar > *, .nb-slot')) anim(el, { opacity: [1, 0], transform: ['none', 'scale(0.97)'] }, 200, 0, 'ease', 'forwards');
  // From the shelf, its sheet parts: the top goes up and the rest goes down.
  if (was.id === 'books') { keepColors($('#shelf-head'), $('#shelf-body')); headMove(false, 40); bodyMove(false, 40); }
  if (was.id === 'home') gearOut();
  paint(bk.color); sfx.pick();
  const zoom = anim(fl, [{ transform: fl.style.transform }, { transform: 'translateY(-6px) scale(1.015)', offset: 0.78 }, { transform: 'none' }], 560, 0, ZOOM);
  await wait(230);
  src.style.visibility = '';
  only('book'); scrollToNext();
  const paper = $('#nb-open'); paper.style.visibility = 'hidden';
  // Everything of the new screen is held hidden from now until its turn (nothing shows and then pops).
  const n = bookLevels(bk).length, run = [...barIn(book, 360), ...sheetIn(560, moment)]; titleRun(true, 640);
  if (moment != null) wonMoment($('#bk-sheet .bk-page'), n, moment, 560 + n * 55 + 300);
  await zoom.finished;
  fl.style.transform = 'none'; zoom.cancel(); paper.style.visibility = '';
  // It opens: the cover turns over on the spiral while the screen builds behind it.
  sfx.page(); haptic.pick();
  await anim(leaf, [{ transform: 'none' }, { transform: 'rotateY(-100deg)', offset: 0.5 }, { transform: 'rotateY(-180deg)', opacity: 1, offset: 0.85 }, { transform: 'rotateY(-180deg)', opacity: 0 }], 720, 0, 'cubic-bezier(0.5, 0, 0.3, 1)').finished;
  fl.remove(); booking = false;
  settle(run);
}
// The notebook closes over its sheet while the levels and the bar go and the color changes back, then it goes back to
// its place: home's corner (to 'home') or its cover on the shelf (to 'shelf').
async function closeBook(to) {
  if (booking) return;
  booking = true;
  const b = bookAt, bk = BOOKS[b];
  if (calm()) { booking = false; return to === 'home' ? homeBack() : showShelf(false); }
  const r = $('#nb-open').getBoundingClientRect(), fl = leafOver(b, r), leaf = fl.querySelector('.leaf');
  leaf.style.transform = 'rotateY(-180deg)'; leaf.style.opacity = '0';
  sheetOut(); barOut($('#book')); titleRun(false); keepColors($('#book .bk-bar'), $('#book-title'));
  if (to === 'home') paint(SCREENS.home, HOME_BG); else paint(SCREENS.books, SHELF_BG);
  sfx.page();
  await anim(leaf, [{ transform: 'rotateY(-180deg)', opacity: 0 }, { transform: 'rotateY(-180deg)', opacity: 1, offset: 0.12 }, { transform: 'rotateY(-80deg)', opacity: 1, offset: 0.55 }, { transform: 'none', opacity: 1 }], 560, 60, 'cubic-bezier(0.5, 0, 0.3, 1)').finished;
  leaf.style.transform = ''; leaf.style.opacity = '';
  haptic.snap();
  // Under it, the screen it goes back to; it goes to its place and lands there.
  if (to === 'home') {
    homeBack();
    for (const el of document.querySelectorAll('#logo, #home .menu')) anim(el, { opacity: [0, 1], transform: ['scale(0.97)', 'none'] }, 260, 120, 'ease', 'backwards');
    gearIn(200);
  } else showShelf(false, b);
  // Home shows the notebook being played: one opened from the shelf that is not it drops off the bottom of the
  // screen, and then home's comes slamming down (it swapped at once under it before).
  const other = to === 'home' && b !== nowBook();
  const target = to === 'home' ? (other ? null : $('#front .nb')) : $(`#shelf [data-b="${b}"] .nb`);
  if (other && !$('#booklet').classList.contains('hide')) settle([bookletSlam(260)]);
  if (target && target.offsetWidth) {
    target.style.visibility = 'hidden';
    // Its cover's place once the shelf's sheet has come up (it is still coming): measured with the sheet at its end.
    const rise = to === 'home' ? [] : $('#shelf-body').getAnimations(), was = rise.map(a => a.currentTime);
    rise.forEach(a => { a.currentTime = a.effect.getComputedTiming().endTime; });
    const place = placeAt(target, r);
    rise.forEach((a, i) => { a.currentTime = was[i]; });
    await anim(fl, [{ transform: 'none' }, { transform: 'translateY(-8px) scale(1.01)', offset: 0.18 }, { transform: place }], 480, 0, 'cubic-bezier(0.55, 0, 0.25, 1)', 'forwards').finished;
    target.style.visibility = '';
    sfx.snap();
  } else await anim(fl, { transform: ['none', 'translateY(110vh)'] }, 380, 0, EASE_IN, 'forwards').finished;
  fl.remove(); booking = false;
}

// Another notebook from the tabs on the open one's edge: its cover closes over the sheet, the closed notebook is swept
// off to one side as the other one slides in from the other, lands with a thump and a puff of dust, and its cover opens.
async function swapBook(to) {
  if (booking) return;
  booking = true;
  const b = bookAt, dir = to > b ? 1 : -1, paper = $('#nb-open');
  if (calm()) { fillBook(to); paint(BOOKS[to].color); scrollToNext(); booking = false; return; }
  const r = paper.getBoundingClientRect(), fl = leafOver(b, r), leaf = fl.querySelector('.leaf');
  leaf.style.transform = 'rotateY(-180deg)'; leaf.style.opacity = '0';
  sheetOut(); titleRun(false);
  for (const el of paper.querySelectorAll('.nb-tab')) anim(el, { opacity: [1, 0] }, 160, 0, 'ease', 'forwards');
  sfx.page();
  await anim(leaf, [{ transform: 'rotateY(-180deg)', opacity: 0 }, { transform: 'rotateY(-180deg)', opacity: 1, offset: 0.12 }, { transform: 'rotateY(-80deg)', opacity: 1, offset: 0.55 }, { transform: 'none', opacity: 1 }], 500, 40, 'cubic-bezier(0.5, 0, 0.3, 1)').finished;
  leaf.style.transform = ''; leaf.style.opacity = '';
  haptic.snap();
  // Under them the other notebook's sheet gets ready, unseen, while the color of the screen changes.
  paper.style.visibility = 'hidden';
  const moment = fillBook(to); scrollToNext(); paint(BOOKS[to].color);
  sfx.pick();
  anim(fl, [{ transform: 'none' }, { transform: `translate(${dir * 4}%, -10px) rotate(${dir * 3}deg)`, offset: 0.2 }, { transform: `translate(${-dir * 120}vw, 4vh) rotate(${-dir * 18}deg)` }], 480, 0, EASE_IN, 'forwards').finished.then(() => fl.remove());
  const fl2 = leafOver(to, r), leaf2 = fl2.querySelector('.leaf');
  const land = anim(fl2, [{ transform: `translate(${dir * 120}vw, -6vh) rotate(${dir * 20}deg)` }, { transform: `translate(${-dir * 3}%, 6px) rotate(${-dir * 2.5}deg) scaleY(0.97)`, offset: 0.72 }, { transform: 'none' }], 560, 200, 'cubic-bezier(0.25, 0.8, 0.3, 1)', 'backwards');
  setTimeout(() => {
    sfx.slam(); haptic.snap();
    for (const x of [0.12, 0.88]) bits({ left: r.left + r.width * x - 24, top: r.bottom - 30, width: 48, height: 30 }, '#ffffff', 7, { size: 14, ms: [420, 650] });
  }, 200 + 560 * 0.72);
  await land.finished;
  fl2.style.transform = 'none'; land.cancel(); paper.style.visibility = '';
  // It opens as one opened from the shelf does.
  // (The old title's tape was pulled off and held off: let go of that first, or it comes back once the new one is on.)
  for (const el of [$('#book-title'), $('#book-title small')]) el.getAnimations().forEach(a => a.cancel());
  const n = bookLevels(BOOKS[to]).length, run = sheetIn(160, moment); titleRun(true, 200);
  for (const el of paper.querySelectorAll('.nb-tab')) run.push(anim(el, [{ transform: 'translateX(-60%)' }, { transform: 'none' }], 320, 520, SPRING));
  if (moment != null) wonMoment($('#bk-sheet .bk-page'), n, moment, 160 + n * 55 + 300);
  sfx.page(); haptic.pick();
  await anim(leaf2, [{ transform: 'none' }, { transform: 'rotateY(-100deg)', offset: 0.5 }, { transform: 'rotateY(-180deg)', opacity: 1, offset: 0.85 }, { transform: 'rotateY(-180deg)', opacity: 0 }], 680, 0, 'cubic-bezier(0.5, 0, 0.3, 1)').finished;
  fl2.remove(); booking = false;
  settle(run);
}

// The shelf: every notebook's cover, two by two. build: its bar pops and the covers come up one by one. at: the
// notebook coming back to it (kept in view).
// slide: from a level, the game goes down over the shelf (as it goes back to its notebook) and every cover comes up.
function showShelf(build = true, at = null, slide = false) {
  G = null; paint(SCREENS.books, SHELF_BG); scraps($('#books'), null);
  $('#shelf').innerHTML = shelfHtml(BOOKS, bookInfo, bossOf);
  for (const el of $('#shelf').querySelectorAll('.nb-slot')) el.onclick = () => {
    if (booking) return;
    if (el.querySelector('.nb.shut')) { sfx.no(); haptic.no(); animOnce(el, 'no', 380); return; }
    tap(); openBook(+el.dataset.b, el.querySelector('.nb'));
  };
  if (slide) show('books', true); else only('books');
  const shelf = $('#shelf'), keep = $(`#shelf [data-b="${at ?? nowBook()}"]`);
  // Its row at the top of the sheet's scrolling part.
  // (A notebook of the first row: no scroll at all; a few pixels hid that row under the head and lit the «more up» tape.)
  const first = shelf.querySelector('.nb-slot');
  if (keep && keep.getBoundingClientRect().top - first.getBoundingClientRect().top > 20) shelf.scrollTop += keep.getBoundingClientRect().top - shelf.getBoundingClientRect().top - parseFloat(getComputedStyle(shelf).paddingTop) + 4;
  else shelf.scrollTop = 0;
  tearHead();
  // A strip of tape with an arrow at the edge where there are more notebooks.
  const up = $('#shelf-body .up'), down = $('#shelf-body .down');
  up.innerHTML = down.innerHTML = ARROW;
  shelf.onscroll = () => { up.classList.toggle('on', shelf.scrollTop > 8); down.classList.toggle('on', shelf.scrollTop + shelf.clientHeight < shelf.scrollHeight - 8); };
  up.onclick = () => { tap(); shelf.scrollBy({ top: -shelf.clientHeight * 0.6, behavior: 'smooth' }); };
  down.onclick = () => { tap(); shelf.scrollBy({ top: shelf.clientHeight * 0.6, behavior: 'smooth' }); };
  shelf.onscroll();
  if (calm()) return;
  const t = slide ? 220 : 0, run = [...barIn($('#books'), t + (build ? 80 : 120)), headMove(true, t)];
  // From home or back from a notebook, the rest of the sheet comes up from the bottom as its top comes down.
  if (!slide) run.push(bodyMove(true, t));
  [...$('#shelf').querySelectorAll('.nb-slot')].forEach((el, i) => { if (slide || +el.dataset.b !== at) run.push(anim(el, [{ transform: 'translateY(22px)', opacity: 0 }, { transform: 'none', opacity: 1 }], 380, t + (build ? 140 : 80) + i * 40)); });
  settle(run);
}
// The shelf's sheet of paper on top: torn its own way each time, it comes down (in) or goes up (out).
function tearHead() {
  const pts = [[0, 0], [100, 0]], n = 30, deep = 18, base = 100 - deep * 0.75;
  for (let k = n; k >= 0; k--) pts.push([k * 100 / n, base + (k % 2 ? 1 : -1) * Math.random() * deep * 0.45 + Math.random() * deep * 0.25]);
  $('#shelf-head').style.setProperty('--tear', `polygon(${pts.map(([x, y]) => `${x.toFixed(1)}% ${y.toFixed(1)}%`).join(', ')})`);
  // The rest of the sheet: its top follows the same tear a little lower (a thin gap of the shelf between them), its
  // bottom is torn its own way.
  const hh = $('#shelf-head').offsetHeight, top = $('#shelf-body').offsetTop - $('#shelf-head').offsetTop, gap = 15;
  const edge = pts.slice(2).reverse().map(([x, y]) => `${x.toFixed(1)}% ${(y * hh / 100 - top + gap).toFixed(1)}px`);
  const foot = [];
  for (let k = n; k >= 0; k--) foot.push(`${(k * 100 / n).toFixed(1)}% calc(100% - ${(4 + (k % 2 ? 1 : 0) * Math.random() * 8 + Math.random() * 5).toFixed(1)}px)`);
  $('#shelf-body').style.setProperty('--btear', `polygon(${[...edge, ...foot].join(', ')})`);
  // The stamps' ink, worn its own way: little specks everywhere, a few bigger bare patches near the edges, and some of
  // the title's letters took less ink.
  for (const el of document.querySelectorAll('#shelf-head .inked')) {
    const w = el.offsetWidth + 12, h = el.offsetHeight + 12, r = (a, b) => a + Math.random() * (b - a);
    const hole = (x, y, d) => `M${(x - d).toFixed(1)} ${y.toFixed(1)}a${d.toFixed(1)} ${d.toFixed(1)} 0 1 0 ${(2 * d).toFixed(1)} 0a${d.toFixed(1)} ${d.toFixed(1)} 0 1 0 ${(-2 * d).toFixed(1)} 0`;
    let d = `M-6 -6H${w}V${h}H-6Z`;
    for (let k = 0; k < w * h / 70; k++) d += hole(r(0, w), r(0, h), r(0.4, 1.3));
    for (let c = 0; c < 3; c++) { const cx = Math.random() < 0.5 ? r(0, w * 0.2) : r(w * 0.8, w), cy = r(0, h); for (let k = 0; k < 14; k++) d += hole(cx + r(-9, 9), cy + r(-6, 6), r(0.8, 2.2)); }
    const svg = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='-6 -6 ${w} ${h}' preserveAspectRatio='none'><path fill-rule='evenodd' d='${d}'/></svg>`;
    el.style.setProperty('--wear', `url("data:image/svg+xml,${encodeURIComponent(svg)}")`);
  }
  const title = $('#shelf-head .stamp-title b');
  title.innerHTML = [...'Cuadernos'].map(ch => `<span style="--o:${Math.random() < 0.3 ? (0.55 + Math.random() * 0.3).toFixed(2) : 1}">${ch}</span>`).join('');
}
// The rubber stamp comes down on the sheet, presses, and lifts off leaving the title printed (with a thump and a
// few drops of ink), at t ms.
function stampIn(t) {
  const title = $('#shelf-head .stamp-title');
  title.style.opacity = '0';
  setTimeout(() => {
    title.style.opacity = '';
    if ($('#books').classList.contains('hide')) return;
    title.animate([{ transform: 'scale(1.6)', opacity: 0 }, { transform: 'scale(0.94)', opacity: 1, offset: 0.6 }, { transform: 'none' }], { duration: 300, easing: EASE_IN });
    setTimeout(() => {
      sfx.slam(); haptic.snap();
      const r = title.getBoundingClientRect(), ink = getComputedStyle($('#books')).getPropertyValue('--ink').trim() || '#5b4630';
      for (const [x, y] of [[0, 0.5], [1, 0.5], [0.3, 0], [0.7, 1], [0.5, 0.5]]) bits({ left: r.left + r.width * x - 20, top: r.top + r.height * y - 20, width: 40, height: 40 }, ink, 6, { size: 13, ms: [500, 750] });
    }, 180);
  }, t);
}
const headMove = (on, t = 0) => anim($('#shelf-head'), on ? [{ transform: 'translateY(-110%)' }, { transform: 'translateY(4px)', offset: 0.75 }, { transform: 'none' }] : { transform: ['none', 'translateY(-110%)'] },
  on ? 520 : 260, t, on ? 'cubic-bezier(0.2, 0.8, 0.3, 1)' : EASE_IN, on ? 'backwards' : 'forwards');
const bodyMove = (on, t = 0) => anim($('#shelf-body'), on ? [{ transform: 'translateY(105vh)' }, { transform: 'translateY(-4px)', offset: 0.75 }, { transform: 'none' }] : { transform: ['none', 'translateY(105vh)'] },
  on ? 520 : 260, t, on ? 'cubic-bezier(0.2, 0.8, 0.3, 1)' : EASE_IN, on ? 'backwards' : 'forwards');
async function leaveShelf() {
  if (booking) return;
  booking = true;
  if (!calm()) {
    barOut($('#books')); headMove(false, 60); bodyMove(false, 60); keepColors($('#shelf-head')); keepColors($('#shelf-body'));
    [...$('#shelf').querySelectorAll('.nb-slot')].forEach((el, i) => anim(el, { transform: ['none', 'translateY(18px)'], opacity: [1, 0] }, 200, i * 16, EASE_IN, 'forwards'));
    paint(SCREENS.home, HOME_BG);
    await wait(320);
  }
  homeBack();
  if (!calm()) { for (const el of document.querySelectorAll('#logo, #home .menu, #booklet')) anim(el, { opacity: [0, 1], transform: ['scale(0.97)', 'none'] }, 260, 0, 'ease', 'backwards'); gearIn(80); }
  booking = false;
}
// The level just won: its medal lands with a thump, then the next one pops.
// The pencil then draws the road from it to the next level, and the next one jumps as it gets there.
function wonMoment(page, n, k, t) {
  const md = page.querySelector(`[data-k="${k}"] .md`), next = page.querySelector(`[data-k="${k + 1}"] .tile`), fresh = page.querySelector('.bk-path .fresh');
  if (fresh) {
    fresh.style.strokeDasharray = '1 1';
    anim(fresh, { strokeDashoffset: [1, 0] }, 420, t + 300, 'cubic-bezier(0.5, 0, 0.3, 1)', 'backwards');
    setTimeout(() => sfx.page(), t + 320);
  }
  if (md) anim(md, [{ transform: 'scale(3) rotate(-40deg)', opacity: 0 }, { transform: 'scale(0.9) rotate(4deg)', opacity: 1, offset: 0.6 }, { transform: 'none', opacity: 1 }], 460, t);
  setTimeout(() => { sfx.slam(); haptic.snap(); if (md) bits(md.getBoundingClientRect(), '#f6c445', 10); }, t + 280);
  if (next) anim(next, [{ transform: 'none' }, { transform: 'scale(1.25)', offset: 0.5 }, { transform: 'none' }], 380, t + 700, SPRING, 'none');
  setTimeout(() => { sfx.snap(); haptic.snap(); }, t + 740);
}

function showDaily(fromHome = false) {
  G = null; paint(SCREENS.daily);
  const now = new Date(), today = dayKey(now), won = dailyDone.includes(today);
  const monday = new Date(now); monday.setDate(now.getDate() - (now.getDay() + 6) % 7);
  $('#week').innerHTML = ['L', 'M', 'M', 'J', 'V', 'S', 'D'].map((d, k) => {
    const day = new Date(monday); day.setDate(monday.getDate() + k);
    const key = dayKey(day), done = dailyDone.includes(key), isToday = key === today;
    // A day gone by and not won keeps its number, in grey (Mau, 13 dic 2026); the days to come are blank.
    const past = !done && !isToday && day < now;
    const inner = done ? shapeMini(SHAPES[dailyLevel(day).shape], 2.4, '#ef8fb0') : isToday || past ? `<b>${day.getDate()}</b>` : '';
    return `<div class="day ${done ? 'done' : ''} ${isToday ? 'now' : ''} ${past ? 'past' : ''}"><i>${inner}</i>${d}</div>`;
  }).join('');
  const lvl = dailyLevel(now);
  $('#today').innerHTML = `<div class="ttl">Hoy: ${lvl.name.toLowerCase()}</div>${shapeMini(SHAPES[lvl.shape], 17, won ? 'color' : '#e2e6ee')}`
    + (won ? '<p class="back-tomorrow"><i class="badge-ok"></i><span>¡Reto ganado!<br>Vuelve mañana</span></p>' : '<button class="btn go" id="daily-go">Jugar</button>');
  $('#daily-go')?.addEventListener('click', () => { tap(); startDaily(); });
  const month = dailyDone.filter(k => k.startsWith(today.slice(0, 7))).length;
  // The month's count only once there is one (Mau, 13 dic 2026: «0 en diciembre» sounded like a scolding).
  $('#month').textContent = month ? `${month} en ${MONTHS[now.getMonth()].toLowerCase()}` : '';
  $('#month').classList.toggle('hide', !month);
  if (fromHome) only('daily'); else show('daily');
  scraps($('#daily'), null);
  if (calm()) return;
  // Everything comes in: the bar and the tape, the week's days one by one, then today's sticker and its button.
  const t = fromHome ? 0 : 220, run = [...barIn($('#daily'), t + 80, true)];
  titleRun(true, t + 160, $('#daily-title'));
  [...document.querySelectorAll('#week .day')].forEach((el, i) => run.push(anim(el, [{ transform: 'translateY(16px) scale(0.6)', opacity: 0 }, { transform: 'none', opacity: 1 }], 380, t + 200 + i * 45, SPRING)));
  run.push(anim($('#today'), [{ transform: 'translateY(40px) rotate(4deg)', opacity: 0 }, { transform: 'none', opacity: 1 }], 460, t + 420, SPRING));
  const go = $('#daily-go') || $('#today .back-tomorrow');
  if (go) run.push(anim(go, [{ transform: 'scale(0.3)', opacity: 0 }, { transform: 'none', opacity: 1 }], 380, t + 720, SPRING));
  settle(run);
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
// The installed app stays open in the background for days, and coming back it is still the page it had. On load and on
// every return it asks the server the date of its index.html (GitHub Pages gives every file the date of the last upload)
// and compares it with the page's own: newer means a new version, and it reloads, right away if home is showing (still
// hidden, it is like opening the app), otherwise the next time it goes home, so a game is never cut. Once per upload:
// if the reload brings the old page again (no internet), it does not insist.
let stale = false;
const TRIED = 'pipo-reloaded';
async function checkVersion() {
  if (stale || document.hidden || !navigator.onLine) return;
  const at = await fetch('index.html', { method: 'HEAD', cache: 'no-store' }).then(r => r.ok ? r.headers.get('last-modified') : null).catch(() => null);
  const server = Date.parse(at), page = Date.parse(document.lastModified);
  if (!(server > page + 1000) || sessionStorage.getItem(TRIED) === at) return;
  sessionStorage.setItem(TRIED, at); stale = true;
  if (!$('#home').classList.contains('hide') && !G) location.reload();
}
setTimeout(checkVersion, 3000);
document.addEventListener('visibilitychange', checkVersion);
