// Drawn art for the interface, flat pastel: Mochi (any color), Mochi holding the sign, the crown, the pointing hand,
// the stars and the white icons. No outlines; depth comes from a flat darker shape, no shine.

// Mix a hex color toward white (k > 0) or black (k < 0).
export function tint(hex, k) {
  const n = parseInt(hex.slice(1), 16), to = k > 0 ? 255 : 0, a = Math.abs(k);
  const ch = s => Math.round(((n >> s) & 255) * (1 - a) + to * a);
  return '#' + ((1 << 24) | (ch(16) << 16) | (ch(8) << 8) | ch(0)).toString(16).slice(1);
}
const INK = '#2b3140';
let uid = 0;

// ---------- Mochi: a soft block, flat, in any color, with an optional costume ----------
// mood: 'idle' | 'happy' | 'cheer' | 'wave' | 'worried' | 'sleepy'
const MOODS = {
  idle: { eyes: 'open', mouth: 'smile', arms: 'down' },
  happy: { eyes: 'happy', mouth: 'open', arms: 'down' },
  cheer: { eyes: 'happy', mouth: 'open', arms: 'up' },
  wave: { eyes: 'open', mouth: 'open', arms: 'wave' },
  worried: { eyes: 'open', mouth: 'worry', arms: 'down', sweat: true },
  sleepy: { eyes: 'sleepy', mouth: 'smile', arms: 'down' },
};
function face(eyes, mouth) {
  const eye = x => eyes === 'happy' ? `<path d="M${x - 6} 60 Q${x} 52 ${x + 6} 60" fill="none" stroke="${INK}" stroke-width="4" stroke-linecap="round"/>`
    : eyes === 'sleepy' ? `<path d="M${x - 6} 58 Q${x} 63 ${x + 6} 58" fill="none" stroke="${INK}" stroke-width="4" stroke-linecap="round"/>`
    : `<g class="eye"><ellipse cx="${x}" cy="57" rx="6" ry="7" fill="${INK}"/><circle cx="${x - 2}" cy="54.5" r="2.2" fill="#fff"/></g>`;
  const m = mouth === 'open' ? `<path d="M52 69 Q60 82 68 69 Z" fill="${INK}"/><path d="M55.5 75.5 Q60 79 64.5 75.5 Q60 73 55.5 75.5 Z" fill="#f28fa6"/>`
    : mouth === 'smile' ? `<path d="M53 69 Q60 75 67 69" fill="none" stroke="${INK}" stroke-width="3.6" stroke-linecap="round"/>`
    : `<path d="M54 74 Q60 68 66 74" fill="none" stroke="${INK}" stroke-width="3.6" stroke-linecap="round"/>`;
  return eye(48) + eye(72) + `<ellipse cx="35" cy="67" rx="5.5" ry="3.2" fill="#f28fa6" opacity=".7"/><ellipse cx="85" cy="67" rx="5.5" ry="3.2" fill="#f28fa6" opacity=".7"/>` + m;
}
const BLOCK = 'M44 28 H76 Q100 28 100 52 V82 Q100 106 76 106 H44 Q20 106 20 82 V52 Q20 28 44 28 Z';
// Costumes: what goes behind him, what goes over him, and whether a hat hides the horns. Each notebook and the boss bring one (levels.js).
const COSTUMES = {
  wizard: { noHorns: true, front: `<path d="M22 34 Q60 22 98 34 Q98 41 60 41 Q22 41 22 34 Z" fill="#5b5fb0"/><path d="M36 34 L58 -4 Q61 -8 64 -3 L84 34 Z" fill="#6c70c8"/><path d="M61 -6 L84 34 H61 Z" fill="#5b5fb0"/><path d="M53 14 A7 7 0 1 0 61 22 A5 5 0 1 1 53 14 Z" fill="#f6c445"/>` },
  cowboy: { noHorns: true, front: `<ellipse cx="60" cy="33" rx="50" ry="8" fill="#a8693d"/><path d="M36 33 Q36 11 60 11 Q84 11 84 33 Z" fill="#b97a48"/><path d="M60 11 Q84 11 84 33 H60 Z" fill="#a8693d"/><rect x="36" y="25" width="48" height="5" fill="#7a4a28"/>` },
  artist: { noHorns: true, front: `<g transform="rotate(-8 58 30)"><ellipse cx="56" cy="30" rx="38" ry="12" fill="#3a4150"/><circle cx="60" cy="16" r="4.5" fill="#3a4150"/><ellipse cx="44" cy="26" rx="12" ry="3" fill="#ffffff" opacity=".14"/></g>` },
  // Mi pequeño escritorio: a yellow pencil lying across his head, pink eraser on one end, sharpened tip on the other.
  pencil: { noHorns: true, front: `<g transform="rotate(-10 60 28)"><rect x="30" y="21" width="52" height="13" rx="2" fill="#f6c445"/><rect x="30" y="21" width="52" height="5" fill="#f9d66b"/><rect x="30" y="21" width="6" height="13" fill="#c7ccd6"/><rect x="20" y="21" width="12" height="13" rx="4" fill="#f29bb0"/><path d="M82 21 L99 27.5 L82 34Z" fill="#e8c39a"/><path d="M93 25.2 L99 27.5 L93 29.8Z" fill="#3a4150"/></g>` },
  // Papel por todas partes: a hat folded out of a sheet of paper, with a few lines printed on it.
  // Todo se pega: a glue stick lying across his head, white tube with its orange cap and a bit of glue showing.
  gluestick: { noHorns: true, front: `<g transform="rotate(8 60 26)"><rect x="34" y="18" width="46" height="15" rx="4" fill="#f5f3ee"/><rect x="34" y="18" width="46" height="5" rx="2" fill="#ffffff"/><rect x="52" y="22" width="16" height="7" rx="2" fill="#5aaee8"/><rect x="80" y="17" width="16" height="17" rx="4" fill="#f5a04e"/><rect x="80" y="28" width="16" height="6" rx="3" fill="#e08a3a"/><rect x="24" y="20" width="11" height="11" rx="4" fill="#f3d377"/></g>` },
  // Cartas y recortes: a postman's cap, navy with a short peak and a gold badge.
  postman: { noHorns: true, front: `<path d="M30 30 Q30 10 60 10 Q90 10 90 30 Z" fill="#3f4d7e"/><path d="M60 10 Q90 10 90 30 H60 Z" fill="#33406b"/><path d="M24 30 H96 Q96 38 60 38 Q24 38 24 30Z" fill="#2b365c"/><circle cx="60" cy="22" r="5" fill="#f6c445"/>` },
  // Un mundo de color: a little rainbow over his head, a cloud at each end.
  rainbow: { noHorns: true, front: ['#ee6b7d', '#f5a04e', '#f2cf4a', '#6cc46a', '#5aaee8'].map((c, k) => `<path d="M${30 + k * 5} 32 A${30 - k * 5} ${28 - k * 5} 0 0 1 ${90 - k * 5} 32" fill="none" stroke="${c}" stroke-width="5.4"/>`).join('')
    + '<g fill="#ffffff"><circle cx="26" cy="34" r="7"/><circle cx="35" cy="36" r="6"/><circle cx="94" cy="34" r="7"/><circle cx="85" cy="36" r="6"/></g><g fill="#dfe6f0"><rect x="20" y="37" width="21" height="5" rx="2.5"/><rect x="79" y="37" width="21" height="5" rx="2.5"/></g>' },
  // Todo se mueve: a red horseshoe magnet lying across his head, its grey tips to the right.
  magnet: { noHorns: true, front: `<g transform="rotate(-8 60 26)"><path d="M86 15 H52 Q34 15 34 27 Q34 39 52 39 H86 V30 H52 Q45 30 45 27 Q45 24 52 24 H86Z" fill="#ee6b7d"/><path d="M86 30 H52 Q45 30 45 27 Q45 32 52 34 H86Z" fill="#d9566a"/><rect x="80" y="15" width="11" height="9" rx="2" fill="#c7ccd6"/><rect x="80" y="30" width="11" height="9" rx="2" fill="#c7ccd6"/></g>` },
  // Borrón y cuenta nueva: a yellow kitchen sponge with its green scrubber lying across his head, and two soap bubbles.
  sponge: { noHorns: true, front: `<g transform="rotate(-8 60 26)"><rect x="34" y="19" width="52" height="15" rx="4" fill="#f6d55c"/><rect x="34" y="12" width="52" height="9" rx="3" fill="#6cc46a"/><rect x="34" y="12" width="52" height="3" rx="1.5" fill="#86d384"/>${[[42, 26, 2.2], [51, 30, 1.6], [60, 25, 2.4], [70, 29, 1.8], [79, 25, 2]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#e0b73d"/>`).join('')}</g><circle cx="94" cy="10" r="7" fill="#ffffff" stroke="#bfe3f2" stroke-width="2"/><circle cx="104" cy="0" r="4" fill="#ffffff" stroke="#bfe3f2" stroke-width="1.6"/><circle cx="92" cy="7" r="1.8" fill="#bfe3f2"/>` },
  // La obra maestra: a little gold crown.
  crown: { noHorns: true, front: `<path d="M38 34 L34 12 L47 22 L60 6 L73 22 L86 12 L82 34Z" fill="#f6c445"/><path d="M60 6 L73 22 L86 12 L82 34 H60Z" fill="#e3a52f"/><rect x="38" y="30" width="44" height="6" rx="2" fill="#e3a52f"/><circle cx="60" cy="24" r="3.4" fill="#ee6b7d"/>` },
  // Papel de precisión: a wooden ruler lying across his head, its marks along it.
  ruler: { noHorns: true, front: `<g transform="rotate(-9 60 26)"><rect x="24" y="17" width="72" height="15" rx="2" fill="#e8c47c"/><rect x="24" y="17" width="72" height="4" fill="#f2d79b"/><rect x="24" y="29" width="72" height="3" fill="#c9a24f"/>${Array.from({ length: 13 }, (_, k) => `<rect x="${29 + k * 5.4}" y="21" width="1.4" height="${k % 2 ? 4 : 7}" fill="#8a6a2e"/>`).join('')}</g>` },
  // Recortar y doblar: a pair of scissors lying across his head, open, blue handles.
  scissors: { noHorns: true, front: `<g transform="rotate(-12 60 26)"><path d="M52 24 L96 14 L97 18 L55 28Z" fill="#c7ccd6"/><path d="M52 28 L96 34 L95 38 L54 32Z" fill="#aab3c0"/><circle cx="56" cy="26" r="3" fill="#7d8597"/><ellipse cx="38" cy="18" rx="12" ry="8" fill="none" stroke="#5aaee8" stroke-width="6"/><ellipse cx="38" cy="35" rx="12" ry="8" fill="none" stroke="#4592cc" stroke-width="6"/></g>` },
  paperhat: { noHorns: true, front: `<g transform="rotate(-6 60 26)"><path d="M30 33 L60 -4 L90 33Z" fill="#f5f1e6"/><path d="M60 -4 L90 33 H60Z" fill="#e6dfcc"/><path d="M47 16 H62 M43 21 H66 M52 11 H62" stroke="#c9c2ae" stroke-width="2.4" stroke-linecap="round"/><rect x="24" y="27" width="72" height="10" rx="2" fill="#ebe5d4"/><rect x="60" y="27" width="36" height="10" rx="2" fill="#ddd5c0"/></g>` },
  hero: { back: `<path d="M24 46 Q6 90 18 112 L60 100 L102 112 Q114 90 96 46 Z" fill="#ee6b7d"/>`,
    mask: `<rect x="26" y="48" width="68" height="17" rx="8.5" fill="#5aaee8"/><rect x="60" y="48" width="34" height="17" rx="8.5" fill="#4592cc"/>`,
    front: `<path d="M55 86 L67 86 L59 95 L67 95 L53 106 L57 97 L51 97 Z" fill="#f6c445"/>` },
};
const ARMS = {
  down: ['<rect x="9" y="64" width="16" height="24" rx="8"/>', '<rect x="95" y="64" width="16" height="24" rx="8"/>'],
  up: ['<rect x="12" y="36" width="16" height="30" rx="8" transform="rotate(-20 20 64)"/>', '<rect x="92" y="36" width="16" height="30" rx="8" transform="rotate(20 100 64)"/>'],
  wave: ['<rect x="9" y="64" width="16" height="24" rx="8"/>', '<rect x="92" y="36" width="16" height="30" rx="8" transform="rotate(20 100 64)"/>'],
};
// The drawing itself (no <svg>): used by mascotSvg and, with a waving arm, by logoSvg.
function mochi(mood, color, costume, id, waveCls = '') {
  const { eyes, mouth, arms, sweat } = MOODS[mood] || MOODS.idle, k = COSTUMES[costume] || {}, d = tint(color, -0.14), arm = tint(color, -0.08);
  const [al, ar] = ARMS[arms];
  return (k.back || '') + (k.noHorns ? '' : `<path d="M38 34 L32 14 L50 30 Z" fill="#f4c95d"/><path d="M82 34 L88 14 L70 30 Z" fill="#e3a52f"/>`)
    + `<circle cx="43" cy="106" r="8" fill="${d}"/><circle cx="77" cy="106" r="8" fill="${d}"/>`
    + `<g class="arm" fill="${arm}">${al}</g><g class="arm${waveCls ? ' ' + waveCls : ''}" fill="${d}">${ar}</g>`
    + `<clipPath id="${id}"><path d="${BLOCK}"/></clipPath><path d="${BLOCK}" fill="${color}"/>`
    + `<g clip-path="url(#${id})"><rect x="60" y="20" width="50" height="96" fill="${d}"/><rect x="36" y="84" width="48" height="30" rx="14" fill="${tint(color, 0.5)}"/></g>`
    + (k.mask || '') + face(eyes, mouth) + (k.front || '')
    + (sweat ? `<path d="M95 30 Q102 41 95 47 Q88 41 95 30 Z" fill="#8fd3f5"/>` : '');
}
export function mascotSvg(mood = 'idle', size = 120, color = '#3fb5a5', costume = '') {
  return `<svg class="art mochi" width="${size}" height="${size}" viewBox="2 -8 116 124" aria-hidden="true">${mochi(mood, color, costume, 'mo' + uid++)}</svg>`;
}
// Mochi cut out of paper with scissors, for taping onto a notebook's page: a white edge all round, a little uneven like a
// hand cut, on a faint hard shadow. An image (data URL), so the browser draws the edge once and never filters it live.
export function cutoutUrl(mood, color, costume) {
  const pad = 16;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${116 + 2 * pad}" height="${124 + 2 * pad}" viewBox="${2 - pad} ${-8 - pad} ${116 + 2 * pad} ${124 + 2 * pad}">`
    + `<filter id="cut" x="-20%" y="-20%" width="140%" height="140%" color-interpolation-filters="sRGB">`
    + `<feMorphology in="SourceAlpha" operator="dilate" radius="9.5" result="fat"/>`
    + `<feTurbulence type="fractalNoise" baseFrequency="0.045" numOctaves="3" seed="5" result="wob"/>`
    + `<feDisplacementMap in="fat" in2="wob" scale="12" xChannelSelector="R" yChannelSelector="G" result="edge"/>`
    + `<feOffset in="edge" dy="2.5" result="low"/><feFlood flood-color="#1d2333" flood-opacity="0.16"/><feComposite in2="low" operator="in" result="shade"/>`
    + `<feFlood flood-color="#ffffff"/><feComposite in2="edge" operator="in" result="white"/>`
    + `<feMerge><feMergeNode in="shade"/><feMergeNode in="white"/><feMergeNode in="SourceGraphic"/></feMerge></filter>`
    + `<g filter="url(#cut)">${mochi(mood, color, costume, 'cut' + uid++)}</g></svg>`;
  return 'data:image/svg+xml,' + encodeURIComponent(svg);
}

// ---------- Home: the «Stick’n Peel» logo, Mochi peeking from behind it and waving ----------
// Chunky letters: a soft navy outline around both words (holes and gaps filled into one blob) with a darker edge under it, like the buttons; each word
// in one flat color with a quiet shade inside along the bottom of every letter.
const LOGO_INK = '#4a5794', LOGO_EDGE = '#37427a';
// Two strips of clear tape as wide as the sign and hidden behind it: they only show while the sign is being stuck on.
const tape = h => `M${-h} -11 H${h} L${h - 3} -6 L${h} -1 L${h - 3} 4 L${h} 11 H${-h} L${3 - h} 6 L${-h} 1 L${3 - h} -4 Z`;
const TAPES = [[150, 140, -3, 100], [150, 208, 2, 58]];
const WORDS = [['STICK’N', 162, 66, '#ffd23f', '#f4a92a', '-5 3 -3 4 -3 2 4'], ['PEEL', 228, 72, '#ffffff', '#d9dff2', '3 -3 4 -2']];
// The sign itself, drawn once into img/logo-sign.png by npm run icons: its outline filter is so heavy that Safari, redoing
// it on every frame while Mochi moves behind it, stalls every animation on the page. The game shows the picture.
export function signSvg(size = 900) {
  const text = ([w, y, fs, , , tilt], extra = '') => `<text x="150" y="${y}" font-size="${fs}" text-anchor="middle" rotate="${tilt}" ${extra}>${w}</text>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size * 262 / 300}" viewBox="0 -14 300 262" font-family="Lilita One" letter-spacing="-1">`
    + `<filter id="rim" x="-30%" y="-50%" width="160%" height="200%"><feMorphology in="SourceAlpha" operator="dilate" radius="10" result="a"/>`
    + `<feMorphology in="a" operator="erode" radius="10" result="closed"/><feOffset in="closed" dy="5" result="low"/>`
    + `<feFlood flood-color="${LOGO_EDGE}"/><feComposite operator="in" in2="low" result="rim"/><feFlood flood-color="${LOGO_INK}"/><feComposite operator="in" in2="closed" result="ink"/>`
    + `<feMerge><feMergeNode in="rim"/><feMergeNode in="ink"/></feMerge></filter>`
    + `<g fill="${LOGO_INK}" stroke="${LOGO_INK}" stroke-linejoin="round" filter="url(#rim)">${WORDS.map(w => text(w, `stroke-width="${w[2] * 0.3}"`)).join('')}</g>`
    + WORDS.map((w, i) => `<filter id="shade${i}"><feOffset in="SourceAlpha" dx="-2.5" dy="-4.5" result="up"/><feComposite in="SourceAlpha" in2="up" operator="out" result="band"/>`
      + `<feFlood flood-color="${w[4]}"/><feComposite operator="in" in2="band" result="sh"/><feMerge><feMergeNode in="SourceGraphic"/><feMergeNode in="sh"/></feMerge></filter>`
      + `<g fill="${w[3]}" filter="url(#shade${i})">${text(w)}</g>`).join('') + `</svg>`;
}
export function logoSvg(color = '#3fb5a5') {
  const n = uid++;
  return `<svg class="hero-art" viewBox="0 -14 300 262" aria-hidden="true">`
    + TAPES.map(([x, y, r, h]) => `<g transform="translate(${x} ${y}) rotate(${r})"><path class="tape" d="${tape(h)}" fill="#c9dcef" fill-opacity=".9"/></g>`).join('')
    + `<g class="rise"><g class="who"><g transform="translate(84 2) scale(1.1)">${mochi('wave', color, '', 'hb' + n, 'wave-arm')}</g></g></g></svg>`
    + `<img class="hero-art sign" src="img/logo-sign.png" alt="">`;
}

// ---------- Colored drawings: crown, star, the boss mark ----------
export const crownSvg = (size = 56) => `<svg class="art" width="${size}" height="${size * 0.8}" viewBox="0 0 60 48" aria-hidden="true">`
  + `<path d="M6 40 L4 12 L18 24 L30 6 L42 24 L56 12 L54 40 Z" fill="#f6c445"/><path d="M30 6 L42 24 L56 12 L54 40 L30 40 Z" fill="#e3a52f"/>`
  + `<rect x="6" y="38" width="48" height="8" rx="3" fill="#e3a52f"/><rect x="30" y="38" width="24" height="8" rx="3" fill="#c98d22"/>`
  + `<circle cx="30" cy="28" r="5" fill="#ee6b7d"/><circle cx="17" cy="31" r="3.4" fill="#5aaee8"/><circle cx="43" cy="31" r="3.4" fill="#58b56a"/><circle cx="28.5" cy="26.5" r="1.6" fill="#fff" opacity=".7"/></svg>`;
const STAR = 'M24 3 L30 17 L45 18 L34 28 L37.5 43 L24 35 L10.5 43 L14 28 L3 18 L18 17 Z';
export const starSvg = (size = 40, on = true) => `<svg class="art" width="${size}" height="${size}" viewBox="0 0 48 48" aria-hidden="true">`
  + (on ? `<path d="${STAR}" fill="#f6c445"/><path d="M24 3 L30 17 L45 18 L34 28 L37.5 43 L24 35 Z" fill="#e8ae35"/>` : `<path d="${STAR}" fill="#0000001f"/>`) + '</svg>';

// ---------- White icons: one flat shape each, in currentColor ----------
const P = {
  play: '<path d="M15 9 Q15 5 19 7 L39 20 Q43 24 39 28 L19 41 Q15 43 15 39 Z"/>',
  loop: '<path d="M24 24 C19 14 7 14 7 24 C7 34 19 34 24 24 C29 14 41 14 41 24 C41 34 29 34 24 24 Z" fill="none" stroke="currentColor" stroke-width="6" stroke-linejoin="round"/>',
  gear: '<path fill-rule="evenodd" d="M21 4 H27 L28 9 L32.5 11 L37 8 L41 12 L38 16.5 L40 21 L45 22 V28 L40 29 L38 33.5 L41 38 L37 42 L32.5 39 L28 41 L27 46 H21 L20 41 L15.5 39 L11 42 L7 38 L10 33.5 L8 29 L3 28 V22 L8 21 L10 16.5 L7 12 L11 8 L15.5 11 L20 9 Z M24 18 A7 7 0 1 0 24.01 18 Z"/>',
  back: '<path d="M20 9 L7 22 Q5 24 7 26 L20 39 Q23 42 25 39 Q27 36 24 33 L17 27 H39 Q43 27 43 24 Q43 21 39 21 H17 L24 15 Q27 12 25 9 Q23 6 20 9 Z"/>',
  restart: '<path d="M24 6 Q33 6 38 13 L41 10 Q43 8 43.5 11 L44 21 Q44 23 42 23 L32 22.5 Q29 22 31 20 L34 17 Q30.5 12 24 12 Q15 12 13 21 Q12 30 19 34.5 Q26 38 32 33 Q34.5 31 36.5 33 Q38.5 35 36 37.5 Q27 45 16 40 Q5 34 7 21 Q10 6 24 6 Z"/>',
  // Cuadernos: three notebooks standing side by side, one leaning.
  books: '<rect x="5" y="9" width="10" height="33" rx="2.5"/><rect x="18" y="13" width="10" height="29" rx="2.5"/><rect x="31" y="8" width="10" height="34" rx="2.5" transform="rotate(12 36 42)"/>',
  // Cuaderno: one notebook, its spiral rings down the left edge and a label on the cover.
  book: '<path fill-rule="evenodd" d="M14 5 H37 Q42 5 42 10 V38 Q42 43 37 43 H14 Q11 43 11 40 V8 Q11 5 14 5 Z M22 14 Q20 14 20 16 V21 Q20 23 22 23 H33 Q35 23 35 21 V16 Q35 14 33 14 Z"/><rect x="5" y="10" width="10" height="4.5" rx="2.25"/><rect x="5" y="19" width="10" height="4.5" rx="2.25"/><rect x="5" y="28" width="10" height="4.5" rx="2.25"/><rect x="5" y="37" width="10" height="4.5" rx="2.25"/>',
  home: '<path d="M22 6 Q24 4.5 26 6 L42 19 Q44 21 42 23 Q40.5 24 39 23 V39 Q39 42 36 42 H29 V31 H19 V42 H12 Q9 42 9 39 V23 Q7.5 24 6 23 Q4 21 6 19 Z"/>',
  x: '<path d="M12 8 L24 20 L36 8 Q38.5 5.5 41 8 Q43.5 10.5 41 13 L29 25 L41 37 Q43.5 39.5 41 42 Q38.5 44.5 36 42 L24 30 L12 42 Q9.5 44.5 7 42 Q4.5 39.5 7 37 L19 25 L7 13 Q4.5 10.5 7 8 Q9.5 5.5 12 8 Z"/>',
  help: '<path fill-rule="evenodd" d="M24 4 A20 20 0 1 1 23.99 4 Z M24 10 Q16 10 15 17 Q15 20 18 20 Q20.5 20 21 17.5 Q21.5 15.5 24 15.5 Q27 15.5 27 18 Q27 20 24.5 21.5 Q21 23.5 21 28 Q21 31 24 31 Q27 31 27 28 Q27 26 29.5 24.5 Q33 22 33 18 Q33 10 24 10 Z M24 33 A3.5 3.5 0 1 0 24.01 33 Z"/>',
  undo: '<path d="M17 11 L7 20 L17 29" fill="none" stroke="currentColor" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/><path d="M8 20 H29 Q40 20 40 30.5 Q40 41 29 41 H22" fill="none" stroke="currentColor" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>',
  // Girar: a little piece and an arrow going round it, clockwise.
  turn: '<rect x="7" y="21" width="10" height="10" rx="2.5"/><rect x="7" y="33" width="10" height="10" rx="2.5"/><rect x="19" y="33" width="10" height="10" rx="2.5"/><path d="M19 9 A17 17 0 0 1 36 24" fill="none" stroke="currentColor" stroke-width="5.5" stroke-linecap="round"/><path d="M29.5 22.5 L42.5 22.5 L36 31 Z" fill="currentColor" stroke="currentColor" stroke-width="3" stroke-linejoin="round"/>',
  // Tijeras: two blades crossed over two round handles.
  scissors: '<path d="M20 28 L33 6 M28 28 L15 6" fill="none" stroke="currentColor" stroke-width="5.5" stroke-linecap="round"/><circle cx="15" cy="35" r="7" fill="none" stroke="currentColor" stroke-width="5"/><circle cx="33" cy="35" r="7" fill="none" stroke="currentColor" stroke-width="5"/><circle cx="24" cy="20" r="2.8"/>',
  // Borrador: an eraser lying on a slant, its sleeve solid and its rubber end open, over the line it rubbed out.
  eraser: '<g transform="rotate(-32 24 22)"><rect x="5" y="14" width="19" height="17" rx="4"/><rect x="23.5" y="15.75" width="17.5" height="13.5" rx="3.5" fill="none" stroke="currentColor" stroke-width="3.5"/></g><path d="M9 42 H39" fill="none" stroke="currentColor" stroke-width="4.5" stroke-linecap="round"/>',
  // Despegador: a square sticker with its corner coming up.
  peeler: '<path d="M7 12 Q7 7 12 7 H26 L41 22 V36 Q41 41 36 41 H12 Q7 41 7 36 Z"/><path d="M30 5 L43 18 Q35 22 30 17 Q27 13 30 5 Z"/>',
  // Repapel: a new sheet sliding in over the old one.
  repaper: '<rect x="5" y="15" width="22" height="27" rx="4" fill="none" stroke="currentColor" stroke-width="4"/><rect x="20" y="6" width="23" height="28" rx="4"/>',
  // Pincel: a brush on a slant, its tip down to the left.
  brush: '<path d="M37 5 Q43 3 43 10 L29 27 L22 20 Z"/><path d="M20 22 L27 29 Q25 38 14 41 Q7 43 7 38 Q9 28 20 22 Z"/>',
  // The envelope the helps that do not fit go in (sticker packs come in one): a star sticker peeking out of the pocket.
  pack: '<path fill-rule="evenodd" transform="rotate(-8 24 15)" d="M14 4 H34 Q37 4 37 7 V26 H11 V7 Q11 4 14 4 Z M24 8 L26.2 12.6 L31 13.2 L27.4 16.4 L28.4 21.2 L24 18.8 L19.6 21.2 L20.6 16.4 L17 13.2 L21.8 12.6 Z"/><path d="M5 22 Q5 19 8 20 L24 29 L40 20 Q43 19 43 22 V39 Q43 43 39 43 H9 Q5 43 5 39 Z"/>',
  ask: '<path d="M15.5 17 Q15.5 8 24 8 Q32.5 8 32.5 16 Q32.5 21 27.5 23.5 Q24 25.5 24 30" fill="none" stroke="currentColor" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/><circle cx="24" cy="40" r="4.5"/>',
  skip: '<path d="M7 11 Q7 7 10.5 9 L24 20 Q27 24 24 28 L10.5 39 Q7 41 7 37 Z M24 11 Q24 7 27.5 9 L39 18.5 V11 Q39 8 41.5 8 Q44 8 44 11 V37 Q44 40 41.5 40 Q39 40 39 37 V29.5 L27.5 39 Q24 41 24 37 Z"/>',
  sound: '<path d="M6 18 Q6 16 8 16 H14 L24 7 Q27 5 27 9 V39 Q27 43 24 41 L14 32 H8 Q6 32 6 30 Z"/><path d="M32.5 17.5 Q36 21 36 24 Q36 27 32.5 30.5 M37.5 12 Q43 17.5 43 24 Q43 30.5 37.5 36" fill="none" stroke="currentColor" stroke-width="4.2" stroke-linecap="round"/>',
  vibrate: '<path fill-rule="evenodd" d="M17 5 H31 Q35 5 35 9 V39 Q35 43 31 43 H17 Q13 43 13 39 V9 Q13 5 17 5 Z M20 36 Q18.5 36 18.5 37.5 Q18.5 39 20 39 H28 Q29.5 39 29.5 37.5 Q29.5 36 28 36 Z"/><path d="M7 15 L4 19.5 L7 24 L4 28.5 L7 33 M41 15 L44 19.5 L41 24 L44 28.5 L41 33" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/>',
  trash: '<path fill-rule="evenodd" d="M18 5 H30 Q32 5 32 7 V9 H40 Q42 9 42 11.5 Q42 14 40 14 H8 Q6 14 6 11.5 Q6 9 8 9 H16 V7 Q16 5 18 5 Z M10 17 H38 L36 41 Q35.7 44 33 44 H15 Q12.3 44 12 41 Z M18 21 Q16.5 21 16.6 22.5 L17.4 38.5 Q17.5 40 19 40 Q20.5 40 20.4 38.5 L19.6 22.5 Q19.5 21 18 21 Z M30 21 Q28.5 21 28.4 22.5 L27.6 38.5 Q27.5 40 29 40 Q30.5 40 30.6 38.5 L31.4 22.5 Q31.5 21 30 21 Z"/>',
};
// Calendar: the day is cut out of the page.
function calInner(id) {
  return `<g mask="url(#${id})"><path d="M6 13 Q6 8 11 8 H37 Q42 8 42 13 V39 Q42 44 37 44 H11 Q6 44 6 39 Z" fill="currentColor"/></g>`
    + `<rect x="13" y="4" width="5" height="9" rx="2.5" fill="currentColor"/><rect x="30" y="4" width="5" height="9" rx="2.5" fill="currentColor"/>`;
}
// White icons with depth: a darker copy a little lower (the side), the white shape on top, its lower-right half a touch bluer.
export function iconSvg(name, size = 40, arg) {
  if (name === 'crown') return crownSvg(size);
  if (name === 'star') return starSvg(size);
  let defs = '', inner = P[name] || '';
  if (name === 'cal') {
    const id = 'ic' + uid++;
    defs = `<defs><mask id="${id}m"><rect width="48" height="48" fill="#fff"/><text x="24" y="39" text-anchor="middle" font-family="Lilita One, sans-serif" font-size="19" fill="#000">${arg ?? new Date().getDate()}</text><rect x="6" y="15" width="36" height="3" fill="#000"/></mask></defs>`;
    inner = calInner(id + 'm');
  }
  // Flat, one color (currentColor), like the rest of the game.
  return `<svg class="icon" width="${size}" height="${size}" viewBox="0 0 48 48" fill="currentColor" aria-hidden="true">${defs}${inner}</svg>`;
}

// ---------- Tutorial guide: a white hand pointing diagonally, thumb out, like a tap ----------
export const handSvg = (size = 64) => `<svg class="hand" width="${size}" height="${size}" viewBox="0 0 64 64" aria-hidden="true">`
  + `<g transform="rotate(-28 32 32)"><path d="M26 6 Q30 4 32 8 L33 26 L36 25 Q40 24 41 28 L44 27 Q48 27 48.5 31 L51 31 Q55 31.5 55 36 L54 46 Q53 56 43 59 L33 60 Q25 60 21 53 L13 40 Q11 36 14 34.5 Q17 33 19.5 36 L23 40 L22 9 Q22.5 6 26 6 Z"`
  + ` fill="#fff" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/><path d="M33 26 L33.5 37 M41 28 L41 37 M48.5 31 L48 38" fill="none" stroke="${INK}" stroke-width="2.4" stroke-linecap="round"/>`
  + `<path d="M24 52 Q32 57 44 55" fill="none" stroke="#0000001a" stroke-width="4" stroke-linecap="round"/></g></svg>`;

// ---------- Medals: bronze, silver, gold. Two-tone like the rest: a light half and a darker half, a ribbon below ----------
const MEDALS = [
  { c: '#e59a62', d: '#c97a45', r: '#ee6b7d', rd: '#d4566a' },
  { c: '#cfd6e2', d: '#aab4c4', r: '#5aaee8', rd: '#4592cc' },
  { c: '#f6c445', d: '#e3a52f', r: '#6cc46a', rd: '#55a854' },
];
const SYMBOL = [
  'M21 31 L27 37 L39 24', // bronze: a tick
  'M30 19 L33.5 27 L42 27.5 L35.5 33 L37.5 41 L30 36.5 L22.5 41 L24.5 33 L18 27.5 L26.5 27 Z', // silver: a star
  'M19 39 L18 23 L25 29 L30 20 L35 29 L42 23 L41 39 Z', // gold: a crown
];
// A small sticky tab for the goal box: an arrow flag striped in the given colors (the game always gives it the rainbow).
export function tabSvg(colors, size = 26) {
  const id = 'tb' + uid++, w = 28 / colors.length;
  return `<svg class="art" width="${size}" height="${size}" viewBox="0 0 28 28" aria-hidden="true"><defs><clipPath id="${id}"><path d="M4 6 Q1 6 1 9 V19 Q1 22 4 22 H18 L27 14 L18 6 Z"/></clipPath></defs>`
    + `<g clip-path="url(#${id})">${colors.map((c, k) => `<rect x="${k * w}" width="${w + 0.5}" height="28" fill="${c}"/>`).join('')}<rect y="19" width="28" height="3" fill="#0000001f"/></g></svg>`;
}
export function medalSvg(rank = 3, on = true, size = 64) {
  const m = on ? MEDALS[rank - 1] : { c: '#e3e7ee', d: '#cfd5df', r: '#d5dae3', rd: '#c3c9d3' }, sym = on ? '#ffffffe6' : '#ffffff';
  const s = SYMBOL[rank - 1], line = rank === 1 ? `fill="none" stroke="${sym}" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round"` : `fill="${sym}"`;
  return `<svg class="art medal" width="${size}" height="${size * 1.25}" viewBox="0 0 60 75" aria-hidden="true">`
    + `<path d="M17 44 L11 70 L19 66 L24 73 L29 48 Z" fill="${m.r}"/><path d="M43 44 L49 70 L41 66 L36 73 L31 48 Z" fill="${m.rd}"/>`
    + `<circle cx="30" cy="30" r="25" fill="${m.c}"/><path d="M30 5 A25 25 0 0 1 30 55 Z" fill="${m.d}"/>`
    + `<circle cx="30" cy="30" r="18" fill="${m.d}"/><path d="M30 12 A18 18 0 0 0 30 48 Z" fill="${m.c}"/>`
    + `<path d="${s}" ${line}/></svg>`;
}

// ---------- Bosses ----------
// Each boss's own face, flat (no outlines, no shine), in a 100×100 box. o.mood: calm, angry, mad (its three moods, by
// the life it has left), beat (beaten). Its warning pose, the turn before it acts (o.warn): Grumo's bubble swells,
// Urraca looks down at the board, Cucú's little door opens and his bird shouts.
const BINK = '#2b3140';
// Each boss's own face (Mau, 13 dic 2026, dev/caras-jefes.html): his own eyes, where he looks, a crooked shape and a
// personality. Shared pieces: an eye with its lid, shut eyes, and the marks of a mood.
const B_BLUSH = '#e9a0ab';
// An eye: white, its pupil looking (lx, ly from -1 to 1), a shine; lid: how much of it the skin covers from the top
// (0 open, 1 shut), tilted (tilt > 0: lower on the inner side, as an angry eye; side: which side is inner, -1 or 1).
function fEye(cx, cy, r, { lx = 0, ly = 0, lid = 0, tilt = 0, side = 1, skin = '#000', pr = 0.52, shine = true, white = '#fff', pupil = BINK } = {}) {
  const px = cx + lx * r * 0.42, py = cy + ly * r * 0.42, id = 'ce' + uid++;
  let out = `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${white}"/><circle cx="${px}" cy="${py}" r="${r * pr}" fill="${pupil}"/>`;
  if (shine) out += `<circle cx="${px - r * pr * 0.35}" cy="${py - r * pr * 0.4}" r="${r * pr * 0.32}" fill="#fff"/>`;
  if (lid > 0) {
    const y = cy - r + 2 * r * lid, d = tilt * r * side;
    out = `<clipPath id="${id}"><circle cx="${cx}" cy="${cy}" r="${r + 0.3}"/></clipPath>${out}`
      + `<path clip-path="url(#${id})" d="M${cx - r - 2} ${cy - r - 2} H${cx + r + 2} V${y - d} L${cx - r - 2} ${y + d}Z" fill="${skin}"/>`
      + `<path clip-path="url(#${id})" d="M${cx - r - 2} ${y + d} L${cx + r + 2} ${y - d}" stroke="${BINK}" stroke-width="2.6" stroke-linecap="round"/>`;
  }
  return out;
}
// Shut eyes: a happy arc (up), a sleepy one (down), squeezed (> <) or crossed out (beaten).
const fArcEye = (cx, cy, r, up = true, w = 4) => `<path d="M${cx - r} ${cy} Q${cx} ${cy + (up ? -r : r) * 1.1} ${cx + r} ${cy}" fill="none" stroke="${BINK}" stroke-width="${w}" stroke-linecap="round"/>`;
const fSqueeze = (cx, cy, r, dir) => `<path d="M${cx - dir * r} ${cy - r * 0.8} L${cx + dir * r * 0.6} ${cy} L${cx - dir * r} ${cy + r * 0.8}" fill="none" stroke="${BINK}" stroke-width="4.4" stroke-linecap="round" stroke-linejoin="round"/>`;
const fXEye = (cx, cy, r, c = BINK) => `<path d="M${cx - r} ${cy - r} l${2 * r} ${2 * r} M${cx + r} ${cy - r} l${-2 * r} ${2 * r}" stroke="${c}" stroke-width="4.4" stroke-linecap="round"/>`;
const fSpiral = (cx, cy, r) => `<path d="M${cx} ${cy} m-1 0 a1.5 1.5 0 1 1 3 0 a3.5 3.5 0 1 1 -6.5 0 a5.5 5.5 0 1 1 10.5 0 a${r * 0.75} ${r * 0.75} 0 1 1 ${-r * 1.4} 0" fill="none" stroke="${BINK}" stroke-width="2.8" stroke-linecap="round"/>`;
const fLine = (d, w = 4.4, c = BINK) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const fSweat = (x = 88, y = 30) => `<path d="M${x} ${y} q6 10 0 14 q-6 -4 0 -14z" fill="#9fd0f0"/>`;
const fVein = (x, y) => fLine(`M${x - 5} ${y - 2} q3 3 0 6 M${x + 5} ${y - 2} q-3 3 0 6 M${x - 2} ${y - 5} q3 -3 6 0 M${x - 2} ${y + 5} q3 3 6 0`, 2.6, '#e0566a');

const BOSS_FACES = {
  // Grumo: a chewed lump of gum, bored. Lopsided (fatter at the bottom left), the same two eyes half shut and looking
  // off to the side, unimpressed, a small mouth chewing to one side and a pink bubble from its corner. The turn before he
  // spits the bubble swells; angry his lids drop flat; mad, the bubble pops on his face.
  grumo: ({ mood, warn }) => {
    const skin = '#b7aab5', lid = mood === 'mad' ? 0.3 : mood === 'angry' ? 0.48 : 0.42, tilt = mood === 'calm' ? 0 : 0.28;
    const eyes = mood === 'beat' ? fXEye(36, 46, 5.5) + fXEye(62, 46, 5.5)
      : fEye(36, 46, 10, { lx: -0.8, ly: 0.2, lid, tilt, side: 1, skin }) + fEye(62, 46, 10, { lx: -0.8, ly: 0.2, lid, tilt, side: -1, skin });
    const mouth = mood === 'beat' ? fLine('M42 70 Q50 66 58 70', 3.6) : mood === 'mad' ? fLine('M40 70 Q46 66 52 70 T64 70', 3.6) : fLine('M44 68 Q52 72 58 67', 3.6);
    const bub = mood === 'beat' ? '<path d="M30 60 Q42 52 58 58 Q66 64 60 74 Q46 82 34 74 Q24 66 30 60Z" fill="#f4c3d3" opacity="0.85"/>'
      : mood === 'mad' ? '<path d="M60 66 l10 -7 M62 71 l12 0 M60 76 l9 7" stroke="#f0a3bd" stroke-width="3.6" stroke-linecap="round"/><circle cx="60" cy="69" r="4" fill="#f4c3d3"/>'
      : `<circle cx="${warn ? 70 : 64}" cy="${warn ? 70 : 69}" r="${warn ? 15 : 6.5}" fill="#f4c3d3"/><circle cx="${warn ? 65 : 62.5}" cy="${warn ? 64 : 67}" r="${warn ? 3.6 : 1.8}" fill="#fff" opacity="0.8"/>`;
    return `<path d="M46 12 C70 8 88 24 88 48 C89 72 74 90 48 90 C22 92 6 78 9 56 C11 30 26 15 46 12Z" fill="${skin}"/>
      <path d="M9 60 C13 80 28 92 48 90 C72 90 86 76 88 58 C80 78 62 84 44 83 C28 82 15 74 9 60Z" fill="#a597a3"/>
      <path d="M26 86 C24 96 33 98 33 90Z" fill="#a597a3"/><path d="M68 20 Q77 22 80 30" fill="none" stroke="#cbc0c9" stroke-width="3" stroke-linecap="round"/>
      ${mood === 'mad' ? fLine('M26 31 L44 37', 4.4) + fLine('M72 31 L54 37', 4.4) : ''}${eyes}${mouth}${bub}${mood === 'mad' ? fSweat(84, 30) : ''}`;
  },
  // Urraca: a magpie's head in profile, black and white, with a grey beak; her crest bristles when she is angry.
  urraca: ({ mood, warn }) => {
    const N1 = '#3d3f5e', down = warn ? 5 : 0;
    const lid = { calm: 'M48 33 L77 37 L77 28 L48 28Z', angry: 'M48 31 L77 41 L77 28 L48 28Z', mad: 'M48 30 L77 43 L77 28 L48 28Z' }[mood] || 'M48 32 L77 39 L77 28 L48 28Z';
    const crest = mood === 'mad' || mood === 'angry' ? 'M30 30 L32 2 L44 22 L52 0 L58 22 L70 6 L66 30Z' : 'M34 28 L38 8 L48 22 L54 6 L62 26Z';
    return `<path d="${crest}" fill="${N1}"/><circle cx="50" cy="54" r="34" fill="${N1}"/>
    <path d="M18 64 A34 34 0 0 0 83 62 C66 72 38 74 18 64Z" fill="#fff"/>
    <path d="M18 50 C12 64 20 78 30 84 C26 70 24 60 18 50Z" fill="#5a7fc0"/>
    <path d="M80 44 L103 54 L80 62Z" fill="#aab3c0"/><path d="M80 54 L103 54 L80 62Z" fill="#8d96a8"/>
    ${mood === 'beat' ? '<path d="M56 40 l12 12 M68 40 l-12 12" stroke="#fff" stroke-width="5" stroke-linecap="round"/>'
      : `<circle cx="62" cy="46" r="11" fill="#fff"/><circle cx="65" cy="${47 + down}" r="6" fill="${BINK}"/><path d="${lid}" fill="${N1}"/>`}
    ${mood === 'mad' ? '<ellipse cx="44" cy="64" rx="6" ry="4" fill="#e9a0ab"/>' : ''}`;
  },
  // Cucú: a cuckoo-clock house. His face is the house: two shuttered windows for eyes (one shutter half closed, the
  // other open) looking up at his little door, and a round «o» of a mouth, always about to sing, with the pendulum
  // hanging under it. The turn before he acts the door opens and the bird shouts; mad, both shutters bang open.
  cucu: ({ mood, warn }) => {
    const wood = '#d9a066', win = (x, lid, lx) => `<rect x="${x - 14}" y="43" width="28" height="27" rx="7" fill="#7d5236"/>`
        + (mood === 'beat' ? fXEye(x, 56.5, 6, '#f6e7c8') : fEye(x, 56.5, 11, { lx, ly: mood === 'mad' ? 0.2 : -0.75, pr: mood === 'mad' ? 0.4 : 0.55, lid, tilt: mood === 'angry' ? 0.35 : 0, side: lx > 0 ? -1 : 1, skin: '#b98250' }));
      const lids = mood === 'mad' ? [0, 0] : mood === 'angry' ? [0.42, 0.42] : [0.45, 0];
    const shout = warn || mood === 'mad';
    return `<path d="M50 86 L${mood === 'mad' ? 58 : 50} 98" stroke="#7d5236" stroke-width="3"/><circle cx="${mood === 'mad' ? 59 : 50}" cy="100" r="5" fill="#f2cf4a"/>
      <rect x="16" y="38" width="68" height="52" rx="6" fill="${wood}"/><rect x="16" y="82" width="68" height="8" rx="4" fill="#c38a55"/>
      <path d="M2 44 L50 4 L98 44 L90 47 L50 14 L10 47Z" fill="#7d5236"/><path d="M10 44 L50 12 L90 44Z" fill="#9a6a45"/>
      <rect x="40" y="20" width="20" height="18" rx="3" fill="#4e3222"/>
      ${shout ? `<path d="M52 30 L68 24 L52 26Z" fill="#f29a3a"/><circle cx="48" cy="28" r="7" fill="#f2cf4a"/><circle cx="50" cy="26" r="1.8" fill="${BINK}"/>${fLine('M70 18 l6 -4 M72 26 h8 M70 33 l6 3', 2.4, '#7d5236')}` : ''}
      <rect x="40" y="20" width="${shout ? 6 : 20}" height="18" rx="3" fill="#b98250"/>
      ${win(33, lids[0], 0.6)}${win(67, lids[1], -0.6)}
      ${mood === 'mad' ? '<rect x="12" y="44" width="6" height="24" rx="2" fill="#b98250" transform="rotate(-14 18 44)"/><rect x="82" y="44" width="6" height="24" rx="2" fill="#b98250" transform="rotate(14 82 44)"/>' : ''}
      ${mood === 'beat' ? fLine('M44 79 Q50 75 56 79', 3.6) : `<ellipse cx="50" cy="78" rx="${shout ? 6 : 4.4}" ry="${shout ? 6 : 4.8}" fill="#4e3222"/>`}`;
  },
  // Don Borrón: a pink eraser in his blue sleeve, worn out from rubbing. Heavy lids, eyes down to the side (at his own
  // crumbs), bags under them, and his top corner rubbed round and pale from use; a flat tired mouth. The turn before he
  // rubs he leans in; angry his lids go hard; mad, he scrubs, eyes wide.
  borron: ({ mood, warn }) => {
    const skin = '#f29bb0', lid = mood === 'calm' ? 0.5 : mood === 'angry' ? 0.45 : 0.15, tilt = mood === 'calm' ? -0.12 : 0.32;
    const eyes = mood === 'beat' ? fXEye(28, 48, 5.5) + fXEye(50, 48, 5.5)
      : fEye(28, 48, 9.5, { lx: 0.5, ly: 0.8, lid, tilt, side: 1, skin }) + fEye(50, 48, 9.5, { lx: 0.5, ly: 0.8, lid, tilt, side: -1, skin });
    const bags = mood === 'beat' ? '' : fLine('M21 59 Q28 62 35 59 M43 59 Q50 62 57 59', 2.2, '#d97a92');
    const mouth = mood === 'beat' ? fLine('M32 70 Q39 66 46 70', 3.4) : mood === 'mad' ? fLine('M30 70 q3 -3.5 6 0 t6 0 t6 0', 3.4) : fLine(mood === 'angry' ? 'M31 70 L47 69' : 'M32 69 Q39 71 46 69', 3.4);
    return `<g transform="rotate(${warn ? -16 : -6} 50 56)">
      <path d="M12 40 Q12 24 30 22 L60 22 V84 H26 Q12 84 12 70Z" fill="${skin}"/><path d="M12 68 H60 V84 H26 Q12 84 12 70Z" fill="#e5849b"/>
      <path d="M14 36 Q16 25 30 24 L40 24 Q24 28 18 40Z" fill="#f8c6d2"/>
      <path d="M60 22 H74 Q88 22 88 36 V70 Q88 84 74 84 H60Z" fill="#7aa6e0"/><path d="M60 72 H88 V70 Q88 84 74 84 H60Z" fill="#6690cc"/>
      ${fLine('M66 32 V74', 2, '#9cc0ec')}${bags}${eyes}${mouth}${mood === 'angry' || mood === 'mad' ? fLine('M18 36 L36 41', 4.2) + fLine('M58 36 L42 41', 4.2) : ''}</g>
      <circle cx="18" cy="94" r="3" fill="${skin}"/><circle cx="27" cy="97" r="2" fill="${skin}"/><circle cx="84" cy="95" r="2.5" fill="${skin}"/>${mood === 'mad' ? fSweat(90, 22) : ''}`;
  },
  // Matasellos: a rubber stamp, a strict clerk. His wooden knob is his bowler hat; a monocle on one eye, the other
  // narrowed and doubting under a raised brow, and a bushy moustache for a mouth. The turn before he stamps he rises;
  // mad, his monocle pops out on its chain.
  matasellos: ({ mood, warn }) => {
    const skin = '#e98a9c';
    const left = mood === 'beat' ? fXEye(34, 46, 5.5) : fEye(34, 46, 8, { lx: 0.6, lid: mood === 'calm' ? 0.55 : 0.45, tilt: mood === 'calm' ? -0.1 : 0.35, side: 1, skin });
    const right = mood === 'beat' ? fXEye(64, 46, 6) : fEye(64, 45, 10, { lx: 0.3, ly: warn ? 0.8 : 0, lid: mood === 'angry' ? 0.3 : 0, tilt: 0.3, side: -1, skin });
    const mono = mood === 'mad' ? '<circle cx="74" cy="78" r="9" fill="none" stroke="#e2b23a" stroke-width="3"/>' + fLine('M66 58 Q76 64 74 69', 1.6, '#c99a2a')
      : '<circle cx="64" cy="45" r="13" fill="none" stroke="#e2b23a" stroke-width="3"/>' + fLine('M76 50 Q84 62 80 72', 1.6, '#c99a2a');
    const stache = mood === 'beat' ? '<path d="M38 66 Q44 60 50 64 Q56 60 62 66 Q56 64 50 68 Q44 64 38 66Z" fill="#7a4a3a"/>'
      : `<path d="M34 ${mood === 'mad' ? 62 : 66} Q42 56 50 62 Q58 56 66 ${mood === 'mad' ? 62 : 66} Q58 66 50 66 Q42 66 34 ${mood === 'mad' ? 62 : 66}Z" fill="#7a4a3a"/>`;
    const brows = mood === 'calm' ? fLine('M24 34 L42 36', 4) + fLine('M54 28 Q64 22 74 28', 4) : fLine('M24 32 L42 38', 4.4) + fLine('M54 36 L74 30', 4.4);
    return `<g transform="translate(0 ${warn ? -8 : 0})">
      <ellipse cx="50" cy="26" rx="22" ry="4" fill="#9a6a45"/><path d="M36 25 Q36 6 50 6 Q64 6 64 25Z" fill="#b98250"/><rect x="36" y="20" width="28" height="4" fill="#7d5236"/>
      <rect x="14" y="28" width="72" height="54" rx="12" fill="${skin}"/><rect x="14" y="68" width="72" height="14" rx="7" fill="#d9798b"/>
      ${left}${right}${mono}${brows}${stache}${mood === 'mad' ? fVein(24, 58) : ''}</g>
      <rect x="18" y="${warn ? 78 : 84}" width="64" height="9" rx="3" fill="#8e3d52"/>`;
  },
  // Ventilador: a desk fan, always blowing. His face on the hub, his lips pursed to one side, his cheek puffed, one eye
  // shut and the other looking where he blows. The turn before he blows both cheeks puff and his eyes squeeze shut.
  fan: ({ mood, warn }) => {
    const hard = warn || mood === 'mad';
    const eyes = mood === 'beat' ? fSpiral(40, 46, 6) + fSpiral(60, 46, 6)
      : hard ? fSqueeze(40, 46, 5, 1) + fSqueeze(60, 46, 5, -1)
      : fArcEye(39, 47, 5, mood === 'calm') + fEye(61, 46, 7, { lx: 0.9, lid: mood === 'angry' ? 0.35 : 0, tilt: 0.35, side: -1, skin: '#7fb3d5' });
    const puff = `<circle cx="${hard ? 34 : 38}" cy="58" r="${hard ? 9 : 5}" fill="#f2a9b7"/>${hard ? '<circle cx="66" cy="58" r="9" fill="#f2a9b7"/>' : ''}`;
    const lips = mood === 'beat' ? fLine('M44 62 Q50 66 56 62', 3.4) : `<ellipse cx="${hard ? 50 : 56}" cy="62" rx="${hard ? 5 : 4}" ry="${hard ? 6 : 4}" fill="#3d5e7e"/>`;
    return `<circle cx="50" cy="52" r="42" fill="#9cc3e6"/><circle cx="50" cy="52" r="42" fill="none" stroke="#7fa8d2" stroke-width="5"/>
      <g transform="rotate(${warn ? 40 : mood === 'mad' ? 70 : 0} 50 52)">${[0, 120, 240].map(a => `<ellipse cx="50" cy="24" rx="13" ry="20" transform="rotate(${a} 50 52)" fill="#cfe2f4"/>`).join('')}</g>
      <path d="M50 10 V94 M8 52 H92 M20 22 L80 82 M80 22 L20 82" stroke="#7fa8d2" stroke-width="2.4"/>
      <circle cx="50" cy="52" r="25" fill="#7fb3d5"/>${puff}${eyes}${lips}
      ${mood === 'angry' || mood === 'mad' ? fLine('M32 37 L45 40', 4) + fLine('M68 37 L55 40', 4) : fLine('M54 36 Q61 32 68 36', 3.6)}
      ${mood === 'beat' ? '' : fLine(`M${hard ? 58 : 63} 62 h${hard ? 34 : 26} M${hard ? 60 : 64} 68 h${hard ? 26 : 18}`, 2.6, '#ffffff')}`;
  },
  // Tinta: an inkwell, a little rascal. His face on the label: one eye winking, the other looking sideways, a grin with
  // an ink tongue. The turn before he inks he tips over and drips; mad, his eyes go to ink blots.
  tinta: ({ mood, warn }) => {
    const skin = '#f1e9d6';
    const eyes = mood === 'beat' ? fXEye(38, 54, 5) + fXEye(62, 54, 5)
      : mood === 'mad' ? '<ellipse cx="38" cy="54" rx="9" ry="10" fill="#36345a"/><ellipse cx="62" cy="54" rx="9" ry="10" fill="#36345a"/><circle cx="35" cy="50" r="2.4" fill="#fff"/><circle cx="59" cy="50" r="2.4" fill="#fff"/>'
      : mood === 'angry' ? fEye(38, 54, 8, { lx: 0.8, lid: 0.45, tilt: 0.3, side: 1, skin }) + fEye(62, 54, 8, { lx: 0.8, lid: 0.45, tilt: 0.3, side: -1, skin })
      : fArcEye(37, 55, 6) + fEye(62, 53, 9, { lx: -0.8, ly: warn ? 0.6 : -0.2, skin });
    const mouth = mood === 'beat' ? fLine('M42 72 Q50 68 58 72', 3.6)
      : `<path d="M${mood === 'mad' ? 34 : 40} 66 Q52 ${mood === 'mad' ? 80 : 76} ${mood === 'mad' ? 66 : 62} 66Z" fill="#4a3040"/><path d="M48 70 Q52 ${warn ? 84 : 76} 56 70Z" fill="#5d5b88"/>`;
    return `<g transform="rotate(${warn ? -18 : -4} 50 60)">
      <rect x="35" y="4" width="30" height="14" rx="4" fill="#b98250"/><rect x="35" y="13" width="30" height="5" rx="2" fill="#9a6a45"/>
      <rect x="39" y="17" width="22" height="14" fill="#5d5b88"/>
      <rect x="10" y="26" width="80" height="68" rx="18" fill="#5d5b88"/><rect x="10" y="74" width="80" height="20" rx="10" fill="#4a4870"/>
      <path d="M76 26 Q84 46 78 58 Q72 46 76 26Z" fill="#36345a"/>
      <path d="M20 40 Q20 36 26 36 L76 38 Q80 38 80 44 L79 76 Q79 80 74 80 L26 80 Q21 80 21 76Z" fill="${skin}"/>
      ${eyes}${mood === 'angry' || mood === 'mad' ? fLine('M28 42 L46 46', 4) : fLine('M54 40 Q62 36 70 40', 3.6)}${mouth}</g>
      ${warn ? '<path d="M24 22 Q19 32 24 36 Q29 32 24 22Z" fill="#36345a"/>' : ''}`;
  },
  // Don Brochazo: a paintbrush, a vain artist. Nose up, his eyes half shut looking down at you from one side, one brow
  // arched, and a curled moustache of pink paint. The turn before he acts he tilts, ready to stroke; mad, paint drips
  // and his eyes go wild, one big and one small.
  brochazo: ({ mood, warn }) => {
    const skin = '#d4bd92';
    const eyes = mood === 'beat' ? fXEye(38, 46, 5) + fXEye(62, 46, 5)
      : mood === 'mad' ? fEye(38, 46, 11, { lx: 0.2, ly: 0.2, pr: 0.35, skin }) + fEye(63, 47, 6, { lx: -0.2, pr: 0.45, skin })
      : fEye(37, 46, 10.5, { lx: -0.6, ly: 0.5, lid: mood === 'angry' ? 0.42 : 0.5, tilt: mood === 'angry' ? 0.35 : -0.2, side: 1, skin }) + fEye(63, 46, 10.5, { lx: -0.6, ly: 0.5, lid: mood === 'angry' ? 0.42 : 0.5, tilt: mood === 'angry' ? 0.35 : -0.2, side: -1, skin });
    const brows = mood === 'calm' ? fLine('M26 34 L44 34', 3.8) + fLine('M54 32 Q63 24 74 31', 3.8) : fLine('M26 31 L45 38', 4.4) + fLine('M74 31 L55 38', 4.4);
    const stache = `<path d="M50 60 Q42 56 38 60 Q35 63 36 58" fill="none" stroke="#c4607f" stroke-width="3.6" stroke-linecap="round"/><path d="M50 60 Q58 56 62 60 Q65 63 64 ${mood === 'angry' || mood === 'mad' ? 64 : 56}" fill="none" stroke="#c4607f" stroke-width="3.6" stroke-linecap="round"/>`;
    const mouth = mood === 'beat' ? fLine('M44 67 Q50 63 56 67', 3.2) : mood === 'mad' ? fLine('M43 66 L57 66', 3.4) : fLine('M46 66 Q52 68 56 65', 3);
    const drip = mood === 'mad' ? '<path d="M14 80 C9 87 8 92 13 93 C18 93 18 87 14 80Z" fill="#8ab4d8"/><path d="M90 74 C86 80 86 85 90 85 C94 85 94 80 90 74Z" fill="#9cc580"/><path d="M40 82 C37 88 37 92 40 92 C43 92 43 88 40 82Z" fill="#d987a6"/>' : '';
    return `<g transform="rotate(${warn ? 12 : 6} 50 56)">
      <path d="M43 2 C43 -2 57 -2 57 2 L56 26 L44 26Z" fill="#b0855f"/><path d="M45 4 L47 4 L46 26 L44 26Z" fill="#cfa982"/><circle cx="51" cy="8" r="2.6" fill="#7d5a3d"/>
      <path d="M18 34 Q18 24 28 24 L72 24 Q82 24 82 34 L82 66 Q82 76 72 76 L28 76 Q18 76 18 66Z" fill="${skin}"/>
      ${[28, 38, 48, 58, 68].map(x => `<path d="M${x} 66 L${x} 72" stroke="#c2a879" stroke-width="1.4"/>`).join('')}
      <path d="M18 24 L82 24 L82 34 L18 34Z" fill="#a3aab7"/><path d="M18 31 L82 31 L82 34 L18 34Z" fill="#878f9e"/>
      <path d="M18 68 Q26 62 36 70 Q46 78 58 70 Q68 62 82 70 L82 70 Q82 82 70 82 L30 82 Q18 82 18 70Z" fill="#d987a6"/>
      <path d="M18 68 Q26 62 36 70 L36 82 L30 82 Q18 82 18 70Z" fill="#8ab4d8"/><path d="M58 70 Q68 62 82 70 L82 72 Q82 82 70 82 L58 82Z" fill="#9cc580"/>
      ${eyes}${brows}${stache}${mouth}</g>${drip}`;
  },
  // Tictac: a stopwatch, always in a hurry. One eye big and one small, tiny pupils fixed on his own hand, teeth
  // gritted. The turn before he acts his button is pressed and he jumps, eyes wide; mad, the hand races and he sweats.
  contrarreloj: ({ mood, warn }) => {
    const skin = '#fff6f2', hand = mood === 'mad' ? [72, 50] : [64, 36];
    const eyes = mood === 'beat' ? fSpiral(38, 56, 8) + fSpiral(64, 58, 6)
      : fEye(38, 56, warn ? 13 : 11, { lx: 0.7, ly: -0.6, pr: 0.3, lid: mood === 'angry' ? 0.3 : 0, tilt: 0.3, side: 1, skin }) + fEye(64, 58, warn ? 9 : 7, { lx: 0.4, ly: -0.8, pr: 0.38, lid: mood === 'angry' ? 0.3 : 0, tilt: 0.3, side: -1, skin });
    const teeth = mood === 'beat' ? fLine('M42 76 Q50 72 58 76', 3.4)
      : `<rect x="38" y="70" width="24" height="10" rx="3" fill="#fff" stroke="${BINK}" stroke-width="2.6"/>${fLine('M46 70 v10 M54 70 v10', 2)}`;
    return `<g transform="translate(0 ${warn ? -5 : 0})">
      <rect x="44" y="${warn ? 6 : 2}" width="12" height="10" rx="3" fill="#c95d57"/><rect x="40" y="${warn ? 2 : -2}" width="20" height="7" rx="3.5" fill="#e0736b"/>
      <path d="M22 26 L14 18" stroke="#c95d57" stroke-width="7" stroke-linecap="round"/>
      <circle cx="50" cy="56" r="40" fill="#c95d57"/><circle cx="50" cy="54" r="40" fill="#e0736b"/><circle cx="50" cy="56" r="31" fill="${skin}"/>
      ${[0, 90, 180, 270].map(a => `<rect x="48.5" y="27" width="3" height="6" rx="1.5" fill="#e8b9b3" transform="rotate(${a} 50 56)"/>`).join('')}
      <path d="M50 52 L${hand[0]} ${hand[1]}" stroke="#e0736b" stroke-width="3.4" stroke-linecap="round"/><circle cx="50" cy="52" r="3" fill="#e0736b"/>
      ${eyes}${mood === 'angry' || mood === 'mad' ? fLine('M28 42 L44 46', 4) + fLine('M72 46 L58 48', 4) : fLine('M28 40 Q36 36 44 40', 3.6)}${teeth}
      ${mood === 'mad' || warn ? fSweat(86, 30) + fSweat(12, 42) : ''}</g>`;
  },
  // Doblez: a sheet rolling itself up, a grumpy old professor. Little round glasses over small eyes, one bushy brow
  // up and one down, a mouth pulled to one side. The turn before he acts the roll climbs; mad, his glasses crack and a
  // perforation runs along his top.
  pliegue: ({ mood, warn }) => {
    const r = warn ? 62 : 68, dy = warn ? -6 : 0;
    const eyes = mood === 'beat' ? fXEye(36, 38 + dy, 4) + fXEye(62, 38 + dy, 4)
      : `<circle cx="${36 + (mood === 'calm' ? -1 : 1)}" cy="${39 + dy}" r="4.6" fill="${BINK}"/><circle cx="${62 + (mood === 'calm' ? -1 : 1)}" cy="${39 + dy}" r="4.6" fill="${BINK}"/>`;
    const glasses = `<circle cx="36" cy="${39 + dy}" r="11" fill="#ffffff66" stroke="#8a6d4a" stroke-width="3"/><circle cx="62" cy="${39 + dy}" r="11" fill="#ffffff66" stroke="#8a6d4a" stroke-width="3"/>${fLine(`M46 ${39 + dy} H52 M26 ${37 + dy} L20 ${35 + dy} M72 ${37 + dy} L78 ${35 + dy}`, 2.4, '#8a6d4a')}`
      + (mood === 'mad' ? fLine(`M56 ${31 + dy} l5 6 l-3 4 l6 5`, 1.6, '#8a6d4a') : '');
    const brows = `<path d="M${mood === 'calm' ? '24 26 Q34 20 44 25' : '24 24 L44 30'}" transform="translate(0 ${dy})" fill="none" stroke="#9a8f86" stroke-width="6" stroke-linecap="round"/><path d="M${mood === 'calm' ? '54 29 L72 29' : '54 30 L74 24'}" transform="translate(0 ${dy})" fill="none" stroke="#9a8f86" stroke-width="6" stroke-linecap="round"/>`;
    const mouth = mood === 'beat' ? fLine(`M40 ${56 + dy} Q48 ${52 + dy} 56 ${56 + dy}`, 3.4) : fLine(mood === 'mad' ? `M36 ${56 + dy} q3 -4 6 0 t6 0 t6 0 t6 0` : `M42 ${55 + dy} Q52 ${53 + dy} 60 ${57 + dy}`, 3.6);
    return `<path d="M20 12 Q20 6 26 6 L70 6 L82 18 L82 ${r} L20 ${r}Z" fill="#e2cfa3"/>
      <path d="M18 10 Q18 4 24 4 L68 4 L80 16 L80 ${r} L18 ${r}Z" fill="#f6ecd2"/><path d="M68 4 L68 16 L80 16Z" fill="#e2cfa3"/>
      ${mood === 'mad' ? [26, 34, 42, 50, 58].map(x => `<circle cx="${x}" cy="10" r="1.8" fill="#c9a86a"/>`).join('') : ''}
      ${brows}${eyes}${glasses}${mouth}
      <rect x="12" y="${r - 6}" width="76" height="24" rx="12" fill="#c9963e"/><rect x="12" y="${r - 8}" width="76" height="22" rx="11" fill="#d9a84e"/>
      <path d="M24 ${r - 2} H80" stroke="#e8c47c" stroke-width="3" stroke-linecap="round"/>
      <circle cx="20" cy="${r + 3}" r="11" fill="#e8c47c"/><path d="M20 ${r + 3} m-2 0 a2 2 0 1 1 4 0 a5 5 0 1 1 -9 0 a8 8 0 1 1 15 0" fill="none" stroke="#b98a3a" stroke-width="1.8" stroke-linecap="round"/>`;
  },
  // Maestro Pipo: an old pipo, the master of the whole notebook, proud and strict. A crooked square with his
  // mortarboard tipped over one side, half-moon glasses low on his nose and his eyes over them glancing down at your
  // board, one brow raised; a bushy white moustache, lopsided; his pointer stick behind him. The turn before he acts he
  // raises the pointer with a puff of chalk; angry his brows come down; mad the cap is knocked askew and he shouts.
  maestro: ({ mood, warn }) => {
    const skin = '#b08cd9', mad = mood === 'mad', beat = mood === 'beat', calm = mood === 'calm';
    const cap = beat ? 38 : mad ? -24 : calm ? -10 : -14;
    const lid = calm ? 0.42 : 0.3, tilt = calm ? 0 : 0.4;
    const eyes = beat ? fXEye(38, 55, 5.5) + fXEye(64, 53, 6)
      : fEye(38, 55, mad ? 10 : 9, { lx: 0.55, ly: 0.45, lid: mad ? 0.12 : lid, tilt, side: -1, skin }) + fEye(64, 53, mad ? 11.5 : 10.5, { lx: 0.55, ly: 0.45, lid: mad ? 0.1 : lid - 0.12, tilt, side: 1, skin });
    const glasses = `<path d="M${beat ? '27 62 A11 11 0 0 0 49 60' : '27 58 A11 11 0 0 0 49 58'}" fill="none" stroke="#3a4150" stroke-width="3"/><path d="M52 57 A12 12 0 0 0 76 57" fill="none" stroke="#3a4150" stroke-width="3"/>${fLine('M49 58 Q50.5 55 52 57', 2.4, '#3a4150')}`;
    const brows = calm ? fLine('M29 41 L46 42', 4.6, '#ffffff') + fLine('M55 33 Q64 26 74 34', 4.6, '#ffffff')
      : mad ? fLine('M27 36 L47 45', 6, '#ffffff') + fLine('M77 33 L56 43', 6, '#ffffff')
      : beat ? fLine('M29 44 Q37 40 45 44', 4.4, '#ffffff') + fLine('M56 42 Q64 38 72 42', 4.4, '#ffffff')
      : fLine('M28 39 L46 44', 5, '#ffffff') + fLine('M75 36 L56 42', 5, '#ffffff');
    const stache = mad ? 'M50 72 Q40 64 26 70 Q30 78 40 76 Q46 76 50 74 Q56 77 64 77 Q76 78 80 68 Q64 63 50 72Z'
      : 'M50 72 Q41 67 29 73 Q36 79 44 77 Q48 76 50 75 Q55 78 63 78 Q72 78 76 71 Q62 66 50 72Z';
    const mouth = beat ? fLine('M44 84 Q50 80 56 84', 3) : mad ? `<path d="M41 78 Q50 77 59 78 Q57 90 50 90 Q43 90 41 78Z" fill="${BINK}"/>`
      : calm ? fLine('M46 82 Q51 85 57 81', 2.8) : fLine('M45 83 L57 82', 3.2);
    const stick = warn ? `<path d="M10 96 L4 18" stroke="#a8693d" stroke-width="5" stroke-linecap="round"/><path d="M4 18 l-0.6 -6" stroke="#ffffff" stroke-width="5" stroke-linecap="round"/><g fill="#ffffff" opacity=".85"><circle cx="2" cy="6" r="4"/><circle cx="9" cy="3" r="3"/><circle cx="-2" cy="12" r="2.4"/></g>`
      : `<path d="M8 96 L14 42" stroke="#a8693d" stroke-width="5" stroke-linecap="round"/><path d="M14 42 l0.7 -6" stroke="#ffffff" stroke-width="5" stroke-linecap="round"/>`;
    return `${stick}<g transform="rotate(-5 50 60)"><rect x="15" y="28" width="72" height="68" rx="17" fill="#9474c4"/><rect x="15" y="26" width="72" height="66" rx="17" fill="${skin}"/>
      <path d="M15 70 Q15 92 34 92 H40 Q22 86 20 66Z" fill="#9f7bcf"/></g>
      <g transform="${beat ? 'translate(16 -14) ' : ''}rotate(${cap} 58 24) translate(6 0)"><path d="M22 20 L58 6 L94 20 L58 32Z" fill="#3a4150"/><rect x="42" y="20" width="32" height="10" fill="#2e3442"/>
        <path d="M58 19 L86 22 V${mad ? 30 : 38}" fill="none" stroke="#f6c445" stroke-width="2.6"/><circle cx="86" cy="${mad ? 32 : 40}" r="3.6" fill="#f6c445"/></g>
      ${eyes}${glasses}${brows}<path d="${stache}" fill="#ffffff"/>${mouth}
      ${mad ? fVein(78, 50) : ''}${!calm && !beat ? fSweat(90, 58) : ''}`;
  },
  // Don Compás: a drawing compass, a strict geometry teacher. A big round hinge for a head, a monocle magnifying one
  // eye and the other squinting, looking down at his pencil leg; a thin curled moustache; his two legs below. The turn
  // before he acts he opens his legs wide; angry his brows come down; mad, he spins and shouts.
  compas: ({ mood, warn }) => {
    const skin = '#eef6f9', open = warn ? 26 : mood === 'mad' ? 20 : 12, mad = mood === 'mad', calm = mood === 'calm', beat = mood === 'beat';
    const eyes = beat ? fXEye(38, 40, 5) + fXEye(62, 39, 6.5)
      : fEye(38, 41, 7.5, { lx: 0.5, ly: 0.5, lid: mad ? 0.15 : calm ? 0.5 : 0.4, tilt: calm ? 0.1 : 0.4, side: -1, skin })
        + fEye(62, 39, 10.5, { lx: 0.5, ly: 0.5, lid: mad ? 0 : calm ? 0.2 : 0.3, tilt: calm ? 0 : 0.4, side: 1, skin, pr: 0.5 });
    const brows = calm ? fLine('M29 32 L46 33', 3.6) + fLine('M52 24 Q62 18 72 25', 3.6)
      : mad ? fLine('M28 27 L47 36', 4.4) + fLine('M75 22 L54 31', 4.4)
      : beat ? fLine('M30 32 Q38 29 46 32', 3.4) + fLine('M53 28 Q62 25 71 28', 3.4)
      : fLine('M29 29 L46 35', 4) + fLine('M74 24 L54 31', 4);
    const mouth = beat ? fLine('M43 60 Q50 55 57 60', 3) : mad ? `<rect x="42" y="55" width="16" height="9" rx="4" fill="${BINK}"/>`
      : calm ? fLine('M46 58 Q51 60 56 57', 2.8) : fLine('M44 59 L56 58', 3.2);
    return `<g transform="rotate(${mad ? 10 : beat ? -6 : 0} 50 42)">
      <path d="M44 66 L${44 - open} 97" stroke="#5c8796" stroke-width="7" stroke-linecap="round"/><path d="M56 66 L${56 + open} 93" stroke="#7ab8c9" stroke-width="7" stroke-linecap="round"/>
      <path d="M${44 - open} 97 l-1 3" stroke="${BINK}" stroke-width="3" stroke-linecap="round"/>
      <rect x="${52 + open}" y="87" width="10" height="10" rx="2" fill="#f6c445" transform="rotate(${-open} ${57 + open} 92)"/>
      <rect x="45" y="-2" width="10" height="12" rx="3" fill="#5c8796"/>
      <circle cx="50" cy="42" r="33" fill="#5c8796"/><circle cx="50" cy="40" r="33" fill="#7ab8c9"/><circle cx="50" cy="41" r="27" fill="${skin}"/>
      ${eyes}${brows}<circle cx="62" cy="39" r="13.5" fill="none" stroke="#c9a227" stroke-width="2.8"/>${fLine('M74 45 Q80 56 74 66', 1.8, '#c9a227')}
      ${fLine(mad ? 'M38 51 Q44 46 50 50 Q56 46 62 51' : 'M38 50 Q41 53 44 50 Q47 48 50 50 Q53 48 56 50 Q59 53 62 50', 2.6, '#5c8796')}${mouth}
      ${mad ? fVein(28, 22) : ''}${!calm && !beat ? fSweat(82, 14) : ''}</g>`;
  },
  // Don Cristal: a pane of glass, a fussy clean freak. Prim half-shut eyes, a thin smile and two streaks of shine across
  // him. The turn before he acts he breathes on himself and fogs up; mad, a crack runs down him.
  cristal: ({ mood, warn }) => {
    const skin = '#e6f4fa', lid = mood === 'calm' ? 0.5 : 0.35, tilt = mood === 'calm' ? -0.2 : 0.35;
    const eyes = mood === 'beat' ? fXEye(37, 50, 5) + fXEye(63, 50, 5)
      : fEye(37, 50, 9, { lx: 0.3, ly: -0.3, lid, tilt, side: 1, skin }) + fEye(63, 50, 9, { lx: 0.3, ly: -0.3, lid, tilt, side: -1, skin });
    const brows = mood === 'calm' ? fLine('M28 36 Q36 32 44 36', 3.6) + fLine('M56 36 Q64 32 72 36', 3.6) : fLine('M28 34 L45 40', 4) + fLine('M72 34 L55 40', 4);
    const mouth = mood === 'beat' ? fLine('M42 70 Q50 64 58 70', 3.4) : mood === 'mad' ? `<rect x="40" y="63" width="20" height="9" rx="4" fill="${BINK}"/>` : fLine('M43 67 Q50 71 57 67', 3.2);
    return `<rect x="12" y="10" width="76" height="84" rx="10" fill="#6fa4bd"/><rect x="12" y="8" width="76" height="82" rx="10" fill="#8fc9e0"/>
      <rect x="20" y="16" width="60" height="66" rx="5" fill="${skin}"/>
      <path d="M24 44 L46 20 H55 L27 52Z M61 78 L76 61 V69 L69 78Z" fill="#ffffff"/>
      ${mood === 'mad' ? fLine('M68 17 L59 33 L67 39 L57 58', 1.8, '#6fa4bd') : ''}
      ${eyes}${brows}${mouth}
      ${warn ? '<g fill="#ffffff" opacity=".9"><ellipse cx="40" cy="70" rx="17" ry="9"/><circle cx="27" cy="64" r="6"/><circle cx="53" cy="65" r="5"/></g>' : ''}`;
  },
  // Don Rollo: a roll of masking tape, a glutton. His cardboard hole is his big mouth, its tail of tape his tongue
  // hanging out, and two little eyes close together on top, looking sideways for something to stick. The turn before he
  // acts his tongue flicks up; mad, his mouth opens wide.
  rollo: ({ mood, warn }) => {
    const skin = '#f0dc98', open = mood === 'mad' ? 15 : mood === 'angry' ? 11 : 9;
    const eyes = mood === 'beat' ? fXEye(38, 30, 5.5) + fXEye(60, 30, 5.5)
      : fEye(38, 30, 9.5, { lx: 0.8, lid: mood === 'calm' ? 0 : 0.35, tilt: 0.35, side: 1, skin }) + fEye(60, 29, 11, { lx: 0.8, lid: mood === 'calm' ? 0 : 0.35, tilt: 0.35, side: -1, skin });
    const tongue = mood === 'beat' ? '<path d="M46 62 Q44 84 52 96 L60 94 Q52 82 56 62Z" fill="#e6cf86"/>'
      : `<path d="M48 ${60 + open / 2} Q${warn ? 70 : 50} ${warn ? 70 : 84} ${warn ? 92 : 64} ${warn ? 60 : 96} L${warn ? 96 : 72} ${warn ? 68 : 92} Q${warn ? 74 : 58} ${warn ? 78 : 80} 58 ${60 + open / 2}Z" fill="#e6cf86"/>`;
    return `<circle cx="50" cy="52" r="40" fill="#d9bd68"/><circle cx="50" cy="50" r="39" fill="${skin}"/>
      <path d="M17 40 A35 35 0 0 1 64 16" fill="none" stroke="#f8ecc4" stroke-width="4" stroke-linecap="round"/>
      <ellipse cx="52" cy="58" rx="${open + 9}" ry="${open + 4}" fill="#b98f5e"/><ellipse cx="52" cy="58" rx="${open + 4}" ry="${open}" fill="#5a3f2c"/>
      ${tongue}${eyes}${mood === 'angry' || mood === 'mad' ? fLine('M28 17 L46 22', 4.4) : ''}${mood === 'mad' ? fSweat(84, 26) : ''}`;
  },
  // Remache: a stapler in profile, a snapping crocodile. One eye on top of his arm looking ahead, and his front is his
  // jaw with staples for teeth. The turn before he staples he opens wide; mad, bent staples fly.
  remache: ({ mood, warn }) => {
    const skin = '#a6bfd4', open = warn ? -22 : mood === 'mad' ? -14 : -4;
    const e = mood === 'beat' ? fXEye(66, 42, 7) : fEye(66, 42, 14, { lx: -0.8, ly: warn ? 0.6 : 0.1, lid: mood === 'calm' ? 0.3 : 0.45, tilt: mood === 'calm' ? -0.1 : 0.4, side: -1, skin });
    return `<rect x="10" y="74" width="84" height="14" rx="7" fill="#7d8ea6"/><rect x="12" y="74" width="80" height="5" rx="2.5" fill="#93a4bb"/>
      ${[16, 24, 32].map(x => `<rect x="${x}" y="70" width="4" height="6" rx="1" fill="#e6ebf2"/>`).join('')}
      <circle cx="84" cy="70" r="8" fill="#5f6f86"/><circle cx="84" cy="70" r="3.5" fill="#c9d4e1"/>
      <g transform="rotate(${open} 84 70)">
      <path d="M8 56 Q8 32 30 30 L82 24 Q94 24 94 36 L94 62 Q94 70 84 70 L16 70 Q8 70 8 62Z" fill="${skin}"/>
      <path d="M8 62 L94 58 L94 62 Q94 70 84 70 L16 70 Q8 70 8 62Z" fill="#8ea8c0"/><path d="M32 35 L80 29" stroke="#d6e2ee" stroke-width="4" stroke-linecap="round"/>
      ${[14, 22, 30].map(x => `<rect x="${x}" y="66" width="4" height="7" rx="1" fill="#e6ebf2"/>`).join('')}
      <circle cx="16" cy="48" r="2.4" fill="#5f6f86"/>
      ${e}${mood === 'angry' || mood === 'mad' ? fLine('M50 26 L80 34', 5) : ''}</g>
      ${mood === 'mad' ? fLine('M4 22 h8 v-6 M92 8 h7 v6 M20 8 l6 -4 v6', 3, '#7d8ea6') : ''}`;
  },
  // Arrugón: a ball of crumpled kraft paper, a grouch. A deep creased unibrow pressed down over both eyes, one of them
  // squinting more than the other, glaring straight at you, and a crumpled frown pulled to one side. The turn before he
  // acts he scrunches tighter; mad, his brow knots and a vein pops.
  arrugon: ({ mood, warn }) => {
    const skin = '#e5c9a1', press = mood === 'calm' ? 0 : mood === 'angry' ? 3 : 5;
    const eyes = mood === 'beat' ? fXEye(36, 50, 5.5) + fXEye(62, 50, 5.5)
      : fEye(36, 50, 11, { lx: 0.25, ly: -0.1, pr: 0.42, lid: 0.22 + press * 0.015, tilt: 0.55, side: -1, skin }) + fEye(63, 50, 11.5, { lx: 0.25, ly: -0.1, pr: 0.42, lid: 0.16 + press * 0.015, tilt: 0.55, side: 1, skin });
    const brow = mood === 'beat' ? fLine('M24 36 L76 36', 4) : fLine(`M22 ${30 + press} L34 ${34 + press} L42 ${30 + press} L50 ${40 + press} L58 ${30 + press} L66 ${34 + press} L78 ${30 + press}`, 5);
    const mouth = mood === 'beat' ? fLine('M40 72 Q48 68 58 72', 3.4) : fLine(mood === 'mad' ? 'M38 72 L43 68 L48 72 L53 68 L58 72 L63 68' : 'M40 71 Q46 67 52 70 T62 67', 3.6);
    return `<g transform="translate(50 52) scale(${warn ? 0.92 : 1}) rotate(${warn ? -8 : 0}) translate(-50 -52)">
      <path d="M22 18 L44 10 L62 16 L82 12 L90 34 L86 56 L94 74 L76 90 L54 86 L34 92 L14 78 L12 56 L6 36Z" fill="#d1ae7e"/>
      <path d="M24 14 L44 6 L62 12 L80 8 L88 30 L84 52 L90 70 L74 84 L54 80 L34 86 L16 74 L14 52 L8 32Z" fill="${skin}"/>
      <path d="M24 14 L32 26 M80 8 L72 24 M84 52 L76 58 M74 84 L66 76 M16 74 L26 68 M54 80 L52 88 M8 32 L18 40" fill="none" stroke="#c9a674" stroke-width="2.4" stroke-linejoin="round"/>
      <path d="M66 18 Q76 14 80 24 Q74 30 66 26Z" fill="#8f87a3" opacity="${mood === 'calm' ? 0.5 : 0.75}"/>
      ${eyes}${brow}${mouth}${mood === 'mad' ? fVein(80, 34) : ''}</g>`;
  },
  // Capitas: a blue sticker over a yellow one, cocky. The strip of diurex across his face covers one eye like a patch;
  // the other, big, looks up to the side and he smirks with half his mouth. The turn before he acts his layer lifts and
  // he peeks down; mad, the strip lifts and the hidden eye glares out.
  capitas: ({ mood, warn }) => {
    const skin = '#7fa6d9';
    const big = mood === 'beat' ? fXEye(60, 52, 7)
      : fEye(60, 52, 13, { lx: warn ? -0.2 : -0.6, ly: warn ? 0.9 : -0.6, lid: mood === 'angry' ? 0.32 : mood === 'mad' ? 0.25 : 0, tilt: 0.3, side: -1, skin });
    const hidden = mood === 'mad' ? fEye(30, 46, 8, { lx: 0.4, ly: 0.2, lid: 0.3, tilt: 0.4, side: 1, skin }) : '';
    const tape = mood === 'mad' ? '<path d="M2 26 L60 14 L62 24 L8 40Z" fill="#f4dc8c" opacity="0.92"/><path d="M60 14 Q74 4 86 10 L78 18 Q70 14 62 24Z" fill="#e9cf7a"/>'
      : '<path d="M2 34 L94 14 L97 30 L5 50Z" fill="#f4dc8c" opacity="0.95"/><path d="M2 34 L94 14" stroke="#e6c76e" stroke-width="1.6"/>';
    const mouth = mood === 'beat' ? fLine('M40 76 Q50 70 62 76', 4) : mood === 'mad' ? fLine('M38 74 L66 72', 4.4) + fLine('M44 72 v4 M52 72 v4 M60 72 v4', 2) : fLine(mood === 'angry' ? 'M40 74 L54 76 Q62 74 66 70' : 'M40 74 Q54 78 66 68', 4.4);
    return `<rect x="18" y="20" width="76" height="74" rx="18" fill="#f2cf4a"/>
      <g transform="rotate(${warn ? -10 : -3} 12 92)">
      <rect x="8" y="12" width="78" height="76" rx="18" fill="${skin}"/><rect x="8" y="70" width="78" height="18" rx="9" fill="#6c93c7"/>
      ${hidden}${tape}${big}${mood === 'angry' || mood === 'mad' ? fLine('M48 34 L70 40', 5) : fLine('M48 36 Q60 30 72 36', 4.4)}${mouth}
      ${mood !== 'calm' && mood !== 'beat' ? `<ellipse cx="72" cy="68" rx="6" ry="4" fill="${B_BLUSH}"/>` : ''}</g>${mood === 'mad' ? fSweat(90, 26) : ''}`;
  },
  // Nube: a soft cloud, a dreamer. Calm, his eyes shut in a happy daze and a little smile in one corner; angry, one eye
  // opens lazily and peeks down; mad, he goes grey with a bolt. The turn before he covers the board he puffs up.
  nube: ({ mood, warn }) => {
    const mad = mood === 'mad', c = mad ? ['#aab6cc', '#c9d2e2'] : ['#c6d4ec', '#e6eefa'], skin = c[1];
    const eyes = mood === 'beat' ? fSpiral(38, 56, 7) + fSpiral(62, 56, 7)
      : mood === 'calm' ? fArcEye(38, 58, 6, false) + fArcEye(62, 58, 6, false)
      : mood === 'angry' ? fArcEye(38, 58, 6, false) + fEye(62, 56, 8, { lx: -0.3, ly: 0.8, lid: 0.5, tilt: -0.1, side: -1, skin })
      : fEye(38, 56, 8, { ly: 0.5, lid: 0.45, tilt: 0.4, side: 1, skin }) + fEye(62, 56, 8, { ly: 0.5, lid: 0.45, tilt: 0.4, side: -1, skin });
    const mouth = mood === 'beat' ? fLine('M44 72 Q50 68 56 72', 3.2) : mad ? fLine('M42 72 Q50 66 58 72', 3.6) : fLine('M46 70 Q54 74 60 68', 3.2);
    return `<g transform="translate(50 56) scale(${warn ? 1.1 : 1}) translate(-50 -56)">
      <g fill="${c[0]}"><circle cx="28" cy="56" r="20"/><circle cx="50" cy="40" r="28"/><circle cx="76" cy="52" r="20"/><rect x="12" y="56" width="76" height="28" rx="14"/></g>
      <g fill="${c[1]}"><circle cx="28" cy="52" r="18"/><circle cx="50" cy="36" r="26"/><circle cx="76" cy="48" r="18"/><rect x="12" y="52" width="76" height="26" rx="13"/></g>
      ${eyes}${mood === 'calm' || warn ? `<ellipse cx="${warn ? 28 : 70}" cy="66" rx="${warn ? 7 : 5}" ry="${warn ? 5 : 3.5}" fill="${B_BLUSH}"/>${warn ? `<ellipse cx="72" cy="66" rx="7" ry="5" fill="${B_BLUSH}"/>` : ''}` : ''}${mouth}
      ${mad ? '<path d="M66 78 L58 92 L66 90 L60 102 L74 86 L66 88 L72 78Z" fill="#f2cf4a"/>' : ''}
      ${mood === 'calm' ? '<text x="78" y="26" font-family="Baloo 2" font-weight="800" font-size="13" fill="#9fb2d4">z</text>' : ''}</g>`;
  },
  // Sombra: a wavy shade with no mouth, just two pale glowing eyes, one higher than the other, sliding to one side. He
  // leans and curls at the top. The turn before he copies he stretches up and looks down at your pieces; angry his eyes
  // go to slits; mad, a pale grin shows.
  sombra: ({ mood, warn }) => {
    const top = warn ? 4 : 10, g = '#e6e2f2', ly = warn ? 4 : 0;
    const eyes = mood === 'beat' ? fXEye(40, 46, 5, g) + fXEye(62, 42, 5, g)
      : mood === 'calm' ? `<ellipse cx="40" cy="${46 + ly}" rx="7" ry="10" fill="${g}"/><ellipse cx="62" cy="${41 + ly}" rx="8" ry="11" fill="${g}"/><circle cx="${43}" cy="${49 + ly * 1.5}" r="3.6" fill="#4a4366"/><circle cx="${66}" cy="${44 + ly * 1.5}" r="4" fill="#4a4366"/>`
      : `<path d="M32 44 L48 49 L46 53 L32 50Z" fill="${g}"/><path d="M54 45 L72 38 L72 44 L56 50Z" fill="${g}"/>`;
    return `<g transform="translate(0 ${warn ? -4 : 0})">
      <path d="M44 ${top} C70 ${top - 2} 86 24 86 50 V84 Q80 92 74 84 Q68 92 62 84 Q56 92 50 84 Q44 92 38 84 Q32 92 26 84 Q20 92 14 84 V52 C14 30 24 ${top + 4} 40 ${top + 2} C34 ${top - 6} 26 ${top - 4} 24 ${top + 2} C28 ${top - 10} 40 ${top - 8} 44 ${top}Z" fill="#7a7299"/>
      <path d="M86 56 V84 Q80 92 74 84 Q68 92 62 84 Q56 92 50 84 Q44 92 38 84 Q32 92 26 84 Q20 92 14 84 V56 C24 70 76 70 86 56Z" fill="#665e86"/>
      ${eyes}${mood === 'mad' ? `<path d="M36 64 Q52 76 68 62 Q52 70 36 64Z" fill="${g}"/>` : ''}</g>`;
  },
  // Pegamento: a fat drop of glue, clingy and sweet. Big wet eyes with two shines, one sliding lower than the other as
  // he oozes, a sticky smile with a thread of goo. The turn before he glues he stretches up; mad, he melts more.
  pegamento: ({ mood, warn }) => {
    const skin = '#f3d377', slide = mood === 'mad' ? 12 : mood === 'angry' ? 7 : 4;
    const wet = (cx, cy, r, lid, side) => fEye(cx, cy, r, { lx: 0.2, ly: 0.4, pr: 0.6, lid, tilt: mood === 'calm' ? -0.25 : 0.35, side, skin }) + `<circle cx="${cx + r * 0.35}" cy="${cy + r * 0.3}" r="${r * 0.12}" fill="#fff"/>`;
    const eyes = mood === 'beat' ? fSpiral(38, 52, 7) + fSpiral(62, 52 + slide, 7)
      : wet(38, 52, 12, mood === 'calm' ? 0 : 0.3, 1) + wet(63, 52 + slide, 10, mood === 'calm' ? 0.15 : 0.35, -1);
    const mouth = mood === 'beat' ? fLine('M42 76 Q50 72 58 76', 3.4) : fLine(mood === 'calm' ? 'M40 72 Q48 80 58 72' : 'M40 76 Q49 70 58 76', 3.6) + fLine('M56 74 Q58 82 55 88', 2.4, '#e8bf5c');
    return `<g transform="translate(0 ${warn ? -6 : 0}) scale(1 ${warn ? 1.06 : 1})" transform-origin="50 86">
      <path d="M46 8 C58 24 86 38 86 60 C86 78 70 88 50 88 C30 88 14 78 14 60 C14 40 36 26 46 8Z" fill="${skin}"/>
      <path d="M14 62 C16 78 32 88 50 88 C68 88 84 78 86 62 C80 76 66 82 50 82 C34 82 20 76 14 62Z" fill="#e8bf5c"/>
      <path d="M30 86 C29 95 37 98 37 90Z" fill="#e8bf5c"/><path d="M${64 + slide / 2} 86 C${64 + slide / 2} ${94 + slide / 2} ${70 + slide / 2} ${96 + slide / 2} ${69 + slide / 2} 88Z" fill="#e8bf5c"/>
      <path d="M30 30 Q36 22 42 22" fill="none" stroke="#fbe7ad" stroke-width="4" stroke-linecap="round"/>
      ${eyes}${mood === 'angry' || mood === 'mad' ? fLine('M24 36 L42 40', 4) : ''}${mouth}</g>`;
  },
};
// A broche (a binder clip, «broche mariposa»), in units of a cell, centered on the seam between its two pipos: a dark
// body, wider at its jaws, a light line along its top, and its two wire handles opening up behind it, like wings. stage.js draws
// the board's from the same points; clipSvg is the page's (cards, goals).
export const CLIP = {
  body: [-0.18, 0.14, -0.12, -0.08, 0.12, -0.08, 0.18, 0.14], shade: '#232833', fill: '#353b49', line: [-0.09, -0.03, 0.09, -0.03], lineC: '#69728a',
  back: [-0.07, -0.07, -0.14, -0.22, 0.14, -0.22, 0.07, -0.07], backC: '#8d96a8', front: [-0.1, -0.07, -0.21, -0.3, 0.21, -0.3, 0.1, -0.07], frontC: '#d3d9e2', wire: 0.04,
  // Where it sits: side by side, on their seam a little under the middle (clear of the eyes); one over the other, on
  // their seam, lying down with its handles to the right.
  at: 0.64,
};
export function clipSvg() {
  const pts = a => a.map(v => +(v * 100).toFixed(1)).join(' '), w = CLIP.wire * 100, [x1, y1, x2, y2] = CLIP.line.map(v => v * 100);
  const wire = (a, c) => `<polyline points="${pts(a)}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"/>`;
  return `<svg viewBox="-25 -40 50 66" aria-hidden="true">${wire(CLIP.back, CLIP.backC)}${wire(CLIP.front, CLIP.frontC)}`
    + `<polygon points="${pts(CLIP.body)}" fill="${CLIP.shade}" transform="translate(0 4)" stroke="${CLIP.shade}" stroke-width="3" stroke-linejoin="round"/>`
    + `<polygon points="${pts(CLIP.body)}" fill="${CLIP.fill}" stroke="${CLIP.fill}" stroke-width="3" stroke-linejoin="round"/>`
    + `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${CLIP.lineC}" stroke-width="3" stroke-linecap="round"/></svg>`;
}
// whole: the box takes in every boss with his border and shade (some stick out of 0–100: Cucú's pendulum, Urraca's
// tail), for where nothing may stick out, like a notebook's cover; the size then comes from the page.
export function bossSvg(kind, { mood = 'calm', warn = false, size = 64, whole = false } = {}) {
  const draw = BOSS_FACES[kind] || BOSS_FACES.grumo;
  const art = draw({ mood, warn });
  // A die-cut sticker: the same shapes drawn fat in white underneath make the border, and once more below in shade.
  return `<svg class="bsvg" ${whole ? 'viewBox="-12 -10 124 130"' : `width="${size}" height="${size}" viewBox="0 0 100 100" overflow="visible"`} aria-hidden="true"><g class="bshade">${art}</g><g class="brim">${art}</g>${art}</svg>`;
}

// ---------- The paper's squares and the special pipos, for the page (cards, goals); stage.js draws the board's ----------
// The same shapes as the board's, in a 100 × 100 square.
const svg = (body, cls = '') => `<svg class="${cls}" viewBox="0 0 100 100" aria-hidden="true">${body}</svg>`;
// Bordado (it was the Troquel): stripes in a deeper tone and a thick stitched edge in its strong tone; a closed square
// is the same in grey (embroidered and shut in stage.js).
const STRIPES = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map(k => { const w = 72, m = 14, a = k * w / 6;
  return `M${m + Math.min(a, w)} ${m + Math.max(0, a - w)}L${m + Math.max(0, a - w)} ${m + Math.min(a, w)}`; }).join('');
const STITCH = [0, 1, 2, 3].map(k => { const t = 11 + k * 19.5 + 4.1; return `<rect x="${t}" y="7.75" width="11.3" height="6.5" rx="3.25"/><rect x="${t}" y="85.75" width="11.3" height="6.5" rx="3.25"/><rect x="7.75" y="${t}" width="6.5" height="11.3" rx="3.25"/><rect x="85.75" y="${t}" width="6.5" height="11.3" rx="3.25"/>`; }).join('');
const stitched = (stripe, thread, alpha = 1) => `<path d="${STRIPES}" stroke="${stripe}" stroke-opacity="${alpha}" stroke-width="3.5" stroke-linecap="round"/><g fill="${thread}">${STITCH}</g>`;
export const stampSvg = () => svg(`<rect width="100" height="100" rx="20" fill="#dfe3ea"/>${stitched('#f6f7f9', '#a3aab6')}`);
// Over a pipo: white satin lines and stitches in its strong tone (--c).
export const dieSvg = () => svg(stitched('#ffffff', 'color-mix(in srgb, var(--c) 62%, #000)', 0.28).replace(/fill="(color-mix[^"]+)"/, 'style="fill:$1"'), 'die');
// Pipo Cangrejo: its two claws, each on a short arm (claws in stage.js).
function claw(cx, cy, r, a, half) {
  const p = [[cx + Math.cos(a) * 0.12 * r, cy + Math.sin(a) * 0.12 * r]];
  for (let t = 0; t <= 18; t++) { const b = a + half + (2 * Math.PI - 2 * half) * t / 18; p.push([cx + Math.cos(b) * r, cy + Math.sin(b) * r]); }
  return `<polygon points="${p.map(([x, y]) => x.toFixed(1) + ',' + y.toFixed(1)).join(' ')}"/>`;
}
export const crabSvg = () => svg(`<path d="M38 86L23 80M62 86L77 80" fill="none" stroke="#c9566b" stroke-width="8" stroke-linecap="round"/>`
  + `<g fill="#00000033">${claw(19, 76, 16, -2.25, 0.6)}${claw(81, 76, 16, -0.89, 0.6)}</g><g fill="#e8707f">${claw(19, 73, 16, -2.25, 0.6)}${claw(81, 73, 16, -0.89, 0.6)}</g>`, 'crab');
// Stains, as the board draws them (stainMark and skinInk in stage.js): a seeded random blot, a pale halo round it and
// drops; on a pipo, part of its skin (clipped to it, under its face).
function seeded(n) {
  let a = (n * 2654435761) >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), a | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
function inkBlob(cx, cy, r, rnd, fill) {
  const p1 = rnd() * 6.28, p2 = rnd() * 6.28, k1 = 0.1 + 0.1 * rnd(), k2 = 0.06 + 0.08 * rnd(), pts = [];
  for (let j = 0; j < 30; j++) { const a = j / 30 * 2 * Math.PI, q = r * (1 + k1 * Math.sin(3 * a + p1) + k2 * Math.sin(5 * a + p2)); pts.push((cx + Math.cos(a) * q).toFixed(1) + ',' + (cy + Math.sin(a) * q * 0.9).toFixed(1)); }
  return `<polygon points="${pts.join(' ')}" fill="${fill}"/>`;
}
const drops = (cx, cy, n, d0, rnd, r0, r1, fill) => Array.from({ length: n }, (_, j) => { const a = rnd() * 6.28, d = d0 * (1 + 0.33 * rnd()); return `<circle cx="${(cx + Math.cos(a) * d).toFixed(1)}" cy="${(cy + Math.sin(a) * d).toFixed(1)}" r="${(r0 + r1 * rnd()).toFixed(1)}" fill="${typeof fill === 'function' ? fill(j) : fill}"/>`; }).join('');
export function stainSvg(seed = 4) {
  const rnd = seeded(seed + 7), cx = 44 + 12 * rnd(), cy = 44 + 12 * rnd();
  return svg(inkBlob(cx, cy, 30, rnd, '#dcd0ef') + inkBlob(cx + 3, cy, 19, rnd, '#b9a3e2') + drops(cx, cy, 4 + Math.floor(rnd() * 3), 30, rnd, 2, 3, j => j % 2 ? '#dcd0ef' : '#b9a3e2'));
}
export function inkSvg(seed = 2) {
  const rnd = seeded(seed + 3), [fx, fy] = [[84, 84], [16, 86], [90, 50], [55, 95], [10, 55]][Math.floor(rnd() * 5)], c = 'color-mix(in srgb, #a58bd6 78%, var(--c))';
  const id = 'sk' + uid++;
  return svg(`<clipPath id="${id}"><rect width="100" height="93" rx="20"/></clipPath><g clip-path="url(#${id})" style="fill:${c}">`
    + inkBlob(fx, fy, 26 + 8 * rnd(), rnd, '').replace(' fill=""', '') + drops(fx, fy, 2 + Math.floor(rnd() * 3), 30, rnd, 2.5, 2.5, '').replace(/ fill=""/g, '') + '</g>', 'ink');
}
// A glue spot on the paper: a puddle of pale yellow goo and a few drops (the board's, stage.js glueSpot).
// Glue (Mau's picture), in a pipo's 100 × 100 box. Stuck: behind the pipo a lumpy blob wider than it, and over its
// bottom a wavy band with two light streaks. On the paper (a glue spot): a flatter puddle on a hard shade of its own.
// Ellipses as [cx, cy, rx, ry]; streaks as quadratic curves [x0, y0, cx, cy, x1, y1].
export const GOO = { color: '#ecd287', light: '#f8ebc0', shade: '#d6b45c' };
export const GOO_BACK = [[50, 52, 54, 48], [10, 16, 16, 15], [90, 22, 14, 14], [16, 92, 18, 14], [84, 94, 18, 13], [50, 98, 22, 10]];
export const GOO_FRONT = [[50, 96, 54, 10], [10, 84, 14, 14], [52, 93, 14, 9], [90, 83, 14, 14]];
export const GOO_STREAKS = [[8, 88, 18, 98, 32, 94], [72, 98, 88, 98, 94, 86]];
// Each stuck pipo's goo a little different (v from its square): mirrored, and its lumps a little bigger or smaller.
export function gooLike(list, v, curve) {
  const k = j => v & 2 ? (j % 2 ? 0.86 : 1.1) : 1;
  return list.map((e, j) => curve ? (v & 1 ? e.map((n, i) => i % 2 ? n : 100 - n) : e)
    : [v & 1 ? 100 - e[0] : e[0], e[1], j ? e[2] * k(j) : e[2], j ? e[3] * k(j) : e[3]]);
}
export const GOO_SPOT = [[50, 56, 30, 27], [31, 40, 18, 16], [69, 39, 17, 16], [30, 70, 18, 16], [71, 71, 16, 15]];
export const GOO_SPOT_STREAK = [26, 46, 28, 32, 42, 30];
const ovals = (list, fill, dy = 0) => list.map(([x, y, rx, ry]) => `<ellipse cx="${x}" cy="${y + dy}" rx="${rx}" ry="${ry}" fill="${fill}"/>`).join('');
const curves = (list, w) => list.map(([a, b, c, d, e, f]) => `<path d="M${a} ${b}Q${c} ${d} ${e} ${f}" fill="none" stroke="${GOO.light}" stroke-width="${w}" stroke-linecap="round"/>`).join('');
export const glueSvg = () => svg(ovals(GOO_SPOT, GOO.shade, 6) + ovals(GOO_SPOT, GOO.color) + curves([GOO_SPOT_STREAK], 6) + `<circle cx="88" cy="18" r="5" fill="${GOO.shade}"/>`);
// A stuck pipo's goo: behind it (gooSvg) and over its bottom (gooFrontSvg), both in the pipo's box widened like .goo.
const gooBox = (body, cls) => `<svg class="goo${cls}" viewBox="-20 -20 140 150" aria-hidden="true">${body}</svg>`;
export const gooSvg = () => gooBox(ovals(GOO_BACK, GOO.color), '');
export const gooFrontSvg = () => gooBox(ovals(GOO_FRONT, GOO.shade, -4) + ovals(GOO_FRONT, GOO.color) + curves(GOO_STREAKS, 5), ' f');
// Pipo Arrugado (Mau's picture): a folded sticker. A fold down ('v') is a shaded valley and one across ('h') a lit ridge,
// meeting in its middle, each with a notch where it meets the edge. crumpled(): the body's outline, w wide and h tall
// (the shade under it is taller), as flat points; folds(): the facets as [points, tone] (tone: -2 and -1 shade, 1 lit).
const NOTCH = 0.09, DIP = 0.07, MID = 0.47;
export function crumpled(w, h, which, r = 0.2 * w) {
  const v = which.includes('v'), hz = which.includes('h'), n = NOTCH * w, d = DIP * w, my = MID * w, out = [];
  const arc = (cx, cy, a0) => { for (let k = 0; k <= 5; k++) { const a = (a0 + k * 18) * Math.PI / 180; out.push(cx + r * Math.cos(a), cy + r * Math.sin(a)); } };
  arc(r, r, 180);
  if (v) out.push(w / 2 - n, 0, w / 2, d, w / 2 + n, 0);
  arc(w - r, r, 270);
  if (hz) out.push(w, my - n, w - d, my, w, my + n);
  arc(w - r, h - r, 0);
  if (v) out.push(w / 2 + n, h, w / 2, h - d, w / 2 - n, h);
  arc(r, h - r, 90);
  if (hz) out.push(0, my + n, d, my, 0, my - n);
  return out;
}
export function folds(w, h, which) {
  const n = NOTCH * w, d = DIP * w, my = MID * w, c = w / 2, b = 0.14 * w, out = [];
  if (which.includes('v')) out.push(
    [[c - b, 0, c - n, 0, c, d, c, my], -1], [[c, d, c + n, 0, c + b, 0, c, my], -2],
    [[c, my, c, h - d, c - n, h, c - b, h], -1], [[c, my, c + b, h, c + n, h, c, h - d], -2]);
  if (which.includes('h')) out.push(
    [[0, my - b, 0, my - n, d, my, c, my], 1], [[d, my, 0, my + n, 0, my + b, c, my], 1],
    [[w, my - b, c, my, w - d, my, w, my - n], 1], [[w - d, my, c, my, w, my + b, w, my + n], 1]);
  return out;
}
export function creaseSvg(which) {
  const tone = t => t > 0 ? 'color-mix(in srgb, var(--c) 60%, #fff)' : `color-mix(in srgb, var(--c) ${t < -1 ? 74 : 84}%, #000)`;
  const poly = (p, fill) => `<polygon points="${p.map(x => x.toFixed(1)).join(' ')}" style="fill:${fill}"/>`;
  return `<svg class="crease" viewBox="0 0 100 100" aria-hidden="true">${poly(crumpled(100, 100, which), 'color-mix(in srgb, var(--c) 89%, #000)')}`
    + poly(crumpled(100, 93, which), 'var(--c)') + folds(100, 93, which).map(([p, t]) => poly(p, tone(t))).join('') + '</svg>';
}
// Limpieza profunda: a little white board, its squares all empty, with a sparkle in its corner.
// Entrega postal: the mailbox (its goal, cards) and the letter.
export const mailboxSvg = () => svg('<rect x="22" y="14" width="56" height="76" rx="24" fill="#c95357"/><rect x="22" y="8" width="56" height="74" rx="24" fill="#e8676b"/><rect x="34" y="30" width="32" height="8" rx="4" fill="#a8474a"/><rect x="74" y="18" width="5" height="30" fill="#3a4150"/><rect x="74" y="18" width="18" height="11" rx="2" fill="#f6c445"/><rect x="38" y="82" width="24" height="16" fill="#3a4150"/>');
// Wind (Jefe Ventilador's turns, a blown pipo): three gusts, the middle one curling up at its end.
export const windSvg = () => svg('<path d="M14 34 H58 M14 52 H72 Q86 52 86 40 Q86 30 76 30 M14 70 H52" stroke="#7f9bc4" stroke-width="10" stroke-linecap="round" fill="none"/>');
// Calcar: one of the figure's squares, a soft tint of the screen's color with a lighter ring inside.
export const traceSvg = () => svg('<rect x="6" y="6" width="88" height="88" rx="18" style="fill:color-mix(in srgb, var(--bg) 50%, #e7eaef)"/>'
  + '<rect x="16" y="16" width="68" height="68" rx="12" fill="none" stroke-width="6" style="stroke:color-mix(in srgb, var(--bg) 25%, #fff)"/>');
// Costura: two squares of the board sewn together, the coral thread down the gap and its cross stitches.
export const seamSvg = () => svg('<rect x="2" y="2" width="44" height="44" rx="9" fill="#e6e8ee"/><rect x="54" y="2" width="44" height="44" rx="9" fill="#e6e8ee"/>'
  + '<rect x="2" y="54" width="44" height="44" rx="9" fill="#f2cf4a"/><rect x="54" y="54" width="44" height="44" rx="9" fill="#e6e8ee"/>'
  + '<path d="M50 4 V96" stroke="#a8443e" stroke-width="1.8" stroke-linecap="round" opacity=".6"/>'
  + [15, 33, 67, 85].map(y => `<path d="M44.5 ${y - 4.5} L55.5 ${y + 4.5} M55.5 ${y - 4.5} L44.5 ${y + 4.5}" stroke="#a8443e" stroke-width="3.4" stroke-linecap="round" transform="translate(0 1.1)"/><path d="M44.5 ${y - 4.5} L55.5 ${y + 4.5} M55.5 ${y - 4.5} L44.5 ${y + 4.5}" stroke="#d9645c" stroke-width="3.4" stroke-linecap="round"/>`).join(''));
// Papel magnético: a square of its color, pale, with a horseshoe magnet on it.
export const padSvg = (c = '#5aaee8') => svg(`<rect x="2" y="2" width="96" height="96" rx="20" fill="${c}" opacity=".28"/><rect x="8" y="8" width="84" height="84" rx="16" fill="none" stroke="${c}" stroke-width="5" stroke-dasharray="10 8"/>`
  + `<path d="M30 34 V52 A20 20 0 0 0 70 52 V34 H58 V52 A8 8 0 0 1 42 52 V34Z" fill="${c}"/><rect x="30" y="30" width="12" height="10" fill="#e6eaf0"/><rect x="58" y="30" width="12" height="10" fill="#e6eaf0"/>`);
// Papel cuadriculado: a region of four squares on grid paper, two pipos in it.
export const quadSvg = () => {
  const L = [15.5, 27, 38.5, 50, 61.5, 73, 84.5], line = (v, c, w, o = 1) => `<path d="M${v} 6 V94 M6 ${v} H94" stroke="${c}" stroke-width="${w}" opacity="${o}"/>`;
  const pipo = (x, y, c) => `<rect x="${x}" y="${y}" width="40" height="40" rx="9" fill="${tint(c, -0.18)}"/><rect x="${x}" y="${y}" width="40" height="37" rx="9" fill="${c}"/>`;
  // Its lines on the pipo, lighter than it, kept inside its rounded corners.
  const on = (x, y, c) => L.map(v => [v > x && v < x + 40 ? `<path d="M${v} ${y + (Math.abs(v - x - 20) > 13 ? 4 : 1)} V${y + 36 - (Math.abs(v - x - 20) > 13 ? 4 : 1)}"` : '',
    v > y && v < y + 37 ? `<path d="M${x + (Math.abs(v - y - 18) > 12 ? 4 : 1)} ${v} H${x + 39 - (Math.abs(v - y - 18) > 12 ? 4 : 1)}"` : '']
    .filter(Boolean).map(d => `${d} stroke="${tint(c, 0.45)}" stroke-width="1.6" opacity="${v === 50 ? 0.9 : 0.65}"/>`).join('')).join('');
  return svg('<rect x="4" y="8" width="92" height="92" rx="14" fill="#a9cce4"/><rect x="4" y="4" width="92" height="92" rx="14" fill="#eef6fc"/>'
    + L.map(v => line(v, v === 50 ? '#5fb3e3' : '#c3dff1', v === 50 ? 2.6 : 1.4, v === 50 ? 0.55 : 1)).join('')
    + pipo(7, 7, '#6cc46a') + on(7, 7, '#6cc46a') + pipo(53, 53, '#5aaee8') + on(53, 53, '#5aaee8'));
};
// Papel encerado: a strip of waxed paper, glossy, with its arrows the way things slide.
export const waxSvg = () => svg('<rect x="2" y="30" width="96" height="48" rx="12" fill="#dcc584"/><rect x="2" y="26" width="96" height="48" rx="12" fill="#f6e9bf"/>'
  + [[14, 36, 7, 5, '#fbf4dc'], [38, 64, 9, 5, '#ead69a'], [60, 34, 8, 4, '#fbf4dc'], [86, 62, 7, 5, '#fbf4dc'], [70, 52, 5, 4, '#ead69a'], [28, 48, 5, 4, '#fbf4dc']]
    .map(([x, y, rx, ry, c]) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${c}" opacity=".5"/>`).join('')
  + '<path d="M8 58 L30 32 M60 70 L84 42" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".5"/><path d="M40 70 L52 56" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity=".85"/>'
  + [22, 50, 78].map(x => `<path d="M${x - 7} 41 L${x + 5} 51 L${x - 7} 61" fill="none" stroke="#fffaf0" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/><path d="M${x - 7} 40 L${x + 5} 50 L${x - 7} 60" fill="none" stroke="#c9ad5a" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>`).join(''));
export const tidySvg = () => svg('<rect x="6" y="10" width="84" height="84" rx="16" fill="#fff"/>'
  + [0, 1, 2].flatMap(y => [0, 1, 2].map(x => `<rect x="${15 + x * 23}" y="${19 + y * 23}" width="19" height="19" rx="5" fill="#e7eaef"/>`)).join('')
  + '<path d="M84 2 L88 12 L98 16 L88 20 L84 30 L80 20 L70 16 L80 12Z" fill="#f6c445"/>');
// Carbon paper: a sheet on another, the one under it deeper, a light streak along its top.
export const carbonSvg = () => svg('<rect x="12" y="12" width="86" height="86" rx="18" fill="#928da6"/><rect x="2" y="2" width="86" height="84" rx="18" fill="#b4afc4"/><rect x="14" y="12" width="60" height="7" rx="3.5" fill="#d6d3e2"/>');
// A print: the face a pipo of color c left on the carbon, pale.
export const printSvg = c => svg(`<rect x="8" y="8" width="84" height="84" rx="17" fill="${tint(c, 0.5)}"/>`
  + [31, 69].map(x => `<ellipse cx="${x}" cy="43" rx="12" ry="13.5" fill="${tint(c, -0.25)}"/><circle cx="${x}" cy="45" r="6" fill="${tint(c, -0.45)}"/>`).join('')
  + `<path d="M43 65a7 5 0 0 0 14 0" fill="none" stroke="${tint(c, -0.25)}" stroke-width="4" stroke-linecap="round"/>`);
// Torn paper: the screen's color (back) shows through, a ragged white flap over the hole.
export const tornSvg = (back = 'var(--bg)') => {
  const top = [0, 1, 2, 3, 4, 5, 6].map(j => [j * 100 / 6, 36 + (j % 2 ? 6 : -4)]), low = [6, 5, 4, 3, 2, 1, 0].map(j => [j * 100 / 6, 74 + (j % 2 ? 7 : -2)]);
  const P = a => a.map(([x, y]) => x.toFixed(1) + ',' + y.toFixed(1)).join(' ');
  return svg(`<polygon points="${P([...top, ...low])}" style="fill:${back}"/><polygon points="${P([...top, ...top.slice().reverse().map(([x, y]) => [x, y + 6])])}" fill="#aab2c0"/>`
    + `<polygon points="${P([...top.map(([x, y], j) => [x, y - (j % 2 ? 8 : 15)]), ...top.slice().reverse()])}" fill="#fff"/>`);
};

// ---------- Goal icons with no faces (Mau, 10 dic 2026): each one is just what marks it ----------
const sq = (x, y, w, c, r = 6) => `<rect x="${x}" y="${y}" width="${w}" height="${w}" rx="${r}" fill="${tint(c, -0.12)}"/><rect x="${x}" y="${y}" width="${w}" height="${w - 3}" rx="${r}" fill="${c}"/>`;
// Mom: a bow, two loops from a knot and two tails.
export const bowSvg = c => svg(`<g transform="rotate(-8 50 50)"><path d="M46 56L30 86L40 84L44 94ZM54 56L70 86L60 84L56 94Z" fill="${tint(c, -0.35)}"/>`
  + `<path d="M50 50C36 26 10 20 8 36C6 52 30 66 50 50ZM50 50C64 26 90 20 92 36C94 52 70 66 50 50Z" fill="${tint(c, -0.2)}"/>`
  + `<path d="M50 50C40 38 22 34 20 40C24 46 38 52 50 50ZM50 50C60 38 78 34 80 40C76 46 62 52 50 50Z" fill="${tint(c, -0.4)}" opacity="0.5"/>`
  + `<rect x="40" y="38" width="20" height="24" rx="8" fill="${tint(c, -0.05)}"/></g>`);
// Grandote: four squares of its color, 2 by 2, as one.
export const bigSvg = c => svg(sq(6, 6, 42, c, 9) + sq(52, 6, 42, c, 9) + sq(6, 52, 42, c, 9) + sq(52, 52, 42, c, 9));
// Diurex: a grey square with its two strips crossed.
// Pipo Espejo (stage.js reflection): silver, with two bands of light across it. Copied: its silver edge.
// Papel enrollado on its card: the sheet, its roll along the left and its count on a round tag (n).
export const foldSvg = n => svg('<rect width="100" height="100" rx="14" fill="#e8dfcb"/><rect x="0" y="-2" width="30" height="104" rx="15" fill="#c9bea4"/><rect x="0" y="-4" width="28" height="104" rx="14" fill="#f5eedf"/><rect x="6" y="10" width="5" height="80" fill="#fffaf0"/><rect x="18" y="6" width="2.4" height="88" fill="#c9bea4"/>'
  + (n != null ? `<circle cx="64" cy="46" r="22" fill="#b8a98c"/><text x="64" y="57" text-anchor="middle" font-family="Baloo 2" font-weight="800" font-size="30" fill="#fff">${n}</text>` : ''));
// Papel perforado on its card: a square with its row of holes across; the part beyond them is already going.
export const perfSvg = () => svg('<rect width="100" height="44" rx="16" fill="#e6e9ee"/><rect x="2" y="58" width="96" height="40" rx="15" fill="none" stroke="#c3c9d3" stroke-width="3" stroke-dasharray="8 7"/>' + [12, 31, 50, 69, 88].map(x => `<circle cx="${x}" cy="51" r="4.5" fill="#9aa3b2"/>`).join(''));
export function mirrorSvg() {
  const id = 'mir' + uid++;
  return svg(`<clipPath id="${id}"><rect width="100" height="93" rx="20"/></clipPath><rect width="100" height="100" rx="20" fill="#c3ccd8"/><rect width="100" height="93" rx="20" fill="#dde3eb"/>`
    + `<g clip-path="url(#${id})" fill="#ffffff" opacity=".75"><path d="M12 -10 H42 L-10 42 V12Z"/><path d="M52 -10 H60 L-10 60 V52Z"/></g>`, 'mirror');
}
// Descubrir la lámina's pictures (def.picture), one list for the board (stage.js) and the goal and card (below). Each is
// drawn in a box of its own (W × H) over its background (bg), with flat shapes (name: what the player is told it was): ['e', cx, cy, rx, ry, color],
// ['c', cx, cy, r, color], ['r', x, y, w, h, corner, color] and ['p', [x, y, ...], color]. Four of each shape, for the
// block of squares it covers: wide, tall and square (PICTURES in levels.js).
// The top half of a circle, as a polygon.
const dome = (cx, cy, r, n = 18) => Array.from({ length: n + 1 }, (_, j) => { const a = Math.PI * (1 + j / n); return [cx + Math.cos(a) * r, cy + Math.sin(a) * r]; }).flat();
// The lighthouse: x across its tower at a height y (it narrows toward the top).
const tower = y => 10 + (y - 40) / 78 * 16;
const band = (y0, y1) => [50 - tower(y0), y0, 50 + tower(y0), y0, 50 + tower(y1), y1, 50 - tower(y1), y1];
export const PICTURE_ART = {
  fish: { name: 'un pez', W: 160, H: 100, bg: '#bfe3f2', shapes: [
    ['e', 18, 92, 12, 22, '#8fd18c'], ['e', 34, 96, 8, 14, '#6cc46a'], ['e', 140, 94, 10, 18, '#8fd18c'],
    ['p', [112, 50, 148, 22, 140, 50, 148, 78], '#e88a3c'], ['e', 72, 50, 46, 30, '#f5a04e'],
    ['p', [62, 24, 84, 8, 92, 26], '#e88a3c'], ['p', [70, 66, 86, 82, 92, 64], '#e88a3c'],
    ['p', [90, 22, 100, 30, 100, 70, 90, 78, 84, 50], '#fbd5a8'],
    ['c', 44, 42, 10, '#fff'], ['c', 46, 43, 5.5, INK], ['c', 22, 22, 5, '#fff'], ['c', 14, 8, 3.5, '#fff'], ['c', 30, 10, 2.5, '#fff']] },
  car: { name: 'un carro', W: 160, H: 100, bg: '#cfe6f5', shapes: [
    ['c', 146, 16, 9, '#f6c445'], ['r', 0, 80, 160, 20, 0, '#b9bfcc'], ['r', 8, 89, 22, 4, 2, '#fff'], ['r', 68, 89, 22, 4, 2, '#fff'], ['r', 128, 89, 22, 4, 2, '#fff'],
    ['r', 44, 22, 66, 34, 12, '#ee6b7d'], ['r', 18, 44, 124, 32, 12, '#ee6b7d'],
    ['r', 52, 29, 23, 17, 5, '#bfe3f2'], ['r', 81, 29, 22, 17, 5, '#bfe3f2'], ['r', 132, 52, 8, 9, 3, '#f6c445'],
    ['c', 50, 78, 13, INK], ['c', 50, 78, 5.5, '#e3e0d6'], ['c', 112, 78, 13, INK], ['c', 112, 78, 5.5, '#e3e0d6']] },
  whale: { name: 'una ballena', W: 160, H: 100, bg: '#bfe3f2', shapes: [
    ['c', 58, 14, 6, '#fff'], ['c', 70, 9, 6, '#fff'], ['c', 66, 22, 4.5, '#fff'], ['r', 62, 22, 4, 12, 2, '#fff'],
    ['p', [118, 62, 150, 30, 140, 62], '#5a7cc4'], ['p', [118, 62, 156, 56, 140, 62], '#5a7cc4'],
    ['e', 74, 60, 52, 28, '#6c8fd6'], ['e', 80, 72, 40, 12, '#c9d8f5'],
    ['c', 44, 54, 5.5, '#fff'], ['c', 45, 55, 3, INK], ['c', 56, 64, 5, '#f29bb0'], ['r', 0, 84, 160, 16, 0, '#8ccbe8']] },
  rainbow: { name: 'un arcoíris', W: 160, H: 100, bg: '#cfe6f5', shapes: [
    ...[['#ee6b7d', 70], ['#f5a04e', 60], ['#f6c445', 50], ['#8fd18c', 40], ['#7fc4ec', 30], ['#cfe6f5', 20]].map(([c, r]) => ['p', dome(80, 88, r), c]),
    ['e', 24, 88, 22, 11, '#fff'], ['e', 40, 82, 14, 10, '#fff'], ['e', 136, 88, 22, 11, '#fff'], ['e', 120, 82, 14, 10, '#fff']] },
  rocket: { name: 'un cohete', W: 100, H: 140, bg: '#5a68a8', shapes: [
    ...[[14, 18, 3], [84, 12, 2.5], [78, 60, 3], [12, 84, 2.5], [90, 104, 2], [20, 120, 3]].map(([x, y, r]) => ['c', x, y, r, '#ffe28a']),
    ['p', [38, 112, 50, 138, 62, 112], '#f5a04e'], ['p', [43, 112, 50, 128, 57, 112], '#f6c445'],
    ['p', [32, 74, 16, 106, 34, 104], '#ee6b7d'], ['p', [68, 74, 84, 106, 66, 104], '#ee6b7d'],
    ['r', 32, 36, 36, 78, 14, '#f5f3ee'], ['r', 50, 36, 18, 78, 9, '#e3e0d6'], ['p', [32, 46, 50, 6, 68, 46], '#ee6b7d'],
    ['c', 50, 64, 11, '#fff'], ['c', 50, 64, 7.5, '#7fc4ec'], ['r', 36, 104, 28, 6, 0, '#ee6b7d']] },
  lighthouse: { name: 'un faro', W: 100, H: 140, bg: '#bfe3f2', shapes: [
    ['p', [62, 30, 100, 16, 100, 44], '#fff3c4'], ['e', 50, 120, 36, 10, '#b9bfcc'],
    ['p', band(40, 118), '#f5f3ee'], ['p', band(56, 70), '#ee6b7d'], ['p', band(86, 100), '#ee6b7d'],
    ['r', 34, 36, 32, 5, 2, '#5a68a8'], ['r', 39, 24, 22, 13, 3, '#f6c445'], ['p', [34, 25, 50, 8, 66, 25], '#ee6b7d'],
    ['r', 45, 104, 10, 14, 4, '#5a68a8'], ['r', 0, 124, 100, 16, 0, '#7fc4ec']] },
  icecream: { name: 'un helado', W: 100, H: 140, bg: '#f9d9e2', shapes: [
    ['p', [30, 66, 70, 66, 50, 134], '#f5c27a'], ['p', [36, 76, 64, 76, 61, 82, 39, 82], '#e8a85e'], ['p', [41, 92, 59, 92, 57, 98, 43, 98], '#e8a85e'],
    ['c', 50, 58, 22, '#f29bb0'], ['e', 36, 76, 5, 8, '#f29bb0'], ['c', 50, 34, 18, '#a9d98f'],
    ['r', 40, 26, 6, 2.5, 1, '#fff'], ['r', 56, 38, 6, 2.5, 1, '#f6c445'], ['r', 38, 54, 6, 2.5, 1, '#fff'], ['r', 58, 62, 6, 2.5, 1, '#7fc4ec'],
    ['r', 52, 6, 2.5, 10, 1, '#6cc46a'], ['c', 50, 16, 6.5, '#ee6b7d']] },
  cactus: { name: 'un cactus', W: 100, H: 140, bg: '#fbe3b8', shapes: [
    ['c', 82, 18, 10, '#f6c445'], ['e', 50, 134, 58, 14, '#f5c27a'],
    ['r', 14, 58, 13, 36, 6.5, '#6cc46a'], ['r', 14, 82, 30, 12, 6, '#6cc46a'], ['r', 73, 44, 13, 32, 6.5, '#6cc46a'], ['r', 56, 64, 30, 12, 6, '#6cc46a'],
    ['r', 37, 30, 26, 100, 13, '#6cc46a'], ['r', 48, 38, 4, 84, 2, '#8fd18c'],
    ['c', 50, 30, 7, '#f29bb0'], ['c', 50, 30, 3, '#f6c445']] },
  flower: { name: 'una flor', W: 100, H: 100, bg: '#d6efcf', shapes: [
    ['c', 86, 14, 9, '#f6c445'], ['r', 47, 50, 6, 50, 0, '#6cc46a'], ['e', 34, 78, 14, 7, '#6cc46a'], ['e', 66, 70, 14, 7, '#8fd18c'],
    ...Array.from({ length: 6 }, (_, k) => ['c', 50 + Math.cos(k * Math.PI / 3) * 18, 40 + Math.sin(k * Math.PI / 3) * 18, 13, k % 2 ? '#f29bb0' : '#ee8ba3']),
    ['c', 50, 40, 12, '#f6c445'], ['c', 46, 37, 3, '#fbe29a']] },
  house: { name: 'una casita', W: 100, H: 100, bg: '#cfe6f5', shapes: [
    ['c', 14, 14, 8, '#f6c445'], ['r', 0, 84, 100, 16, 0, '#8fd18c'], ['r', 64, 18, 9, 22, 0, '#e3576c'],
    ['r', 22, 44, 56, 42, 0, '#f5f3ee'], ['p', [12, 50, 50, 14, 88, 50], '#ee6b7d'],
    ['r', 43, 60, 14, 26, 4, '#f5a04e'], ['c', 54, 74, 1.6, INK], ['r', 28, 56, 11, 11, 2, '#7fc4ec'], ['r', 61, 56, 11, 11, 2, '#7fc4ec']] },
  mushroom: { name: 'un hongo', W: 100, H: 100, bg: '#d6efcf', shapes: [
    ['e', 20, 92, 16, 6, '#6cc46a'], ['e', 80, 92, 16, 6, '#6cc46a'], ['r', 37, 46, 26, 44, 11, '#f5f3ee'],
    ['p', dome(50, 54, 40), '#ee6b7d'], ['c', 32, 40, 6, '#fff'], ['c', 56, 28, 7.5, '#fff'], ['c', 74, 44, 5, '#fff'],
    ['c', 44, 66, 3.5, INK], ['c', 56, 66, 3.5, INK]] },
  cat: { name: 'un gato', W: 100, H: 100, bg: '#fbe3b8', shapes: [
    ['p', [18, 44, 24, 8, 48, 30], '#f5a04e'], ['p', [82, 44, 76, 8, 52, 30], '#f5a04e'],
    ['p', [25, 36, 28, 18, 40, 30], '#f29bb0'], ['p', [75, 36, 72, 18, 60, 30], '#f29bb0'],
    ['e', 50, 58, 36, 30, '#f5a04e'], ['e', 50, 70, 16, 11, '#fbd5a8'],
    ['c', 37, 52, 5.5, INK], ['c', 63, 52, 5.5, INK], ['p', [45, 63, 55, 63, 50, 69], '#ee6b7d'],
    ['r', 6, 64, 20, 2.5, 1, INK], ['r', 74, 64, 20, 2.5, 1, INK]] },
};
// A picture as SVG, fit in a box w × h at x, y, its background over all of the box.
const pictureSvg = (name, x = 0, y = 0, w = 100, h = 100, rx = 20) => {
  const P = PICTURE_ART[name] || PICTURE_ART.fish, k = Math.min(w / P.W, h / P.H) * 0.94;
  const body = P.shapes.map(([t, ...a]) => {
    const c = a.pop();
    if (t === 'e') return `<ellipse cx="${a[0]}" cy="${a[1]}" rx="${a[2]}" ry="${a[3]}" fill="${c}"/>`;
    if (t === 'c') return `<circle cx="${a[0]}" cy="${a[1]}" r="${a[2]}" fill="${c}"/>`;
    if (t === 'r') return `<rect x="${a[0]}" y="${a[1]}" width="${a[2]}" height="${a[3]}" rx="${a[4]}" fill="${c}"/>`;
    return `<polygon points="${a[0].map(v => +v.toFixed(1)).join(' ')}" fill="${c}"/>`;
  }).join('');
  return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${P.bg}"/><g transform="translate(${x + (w - P.W * k) / 2} ${y + (h - P.H * k) / 2}) scale(${k})">${body}</g>`;
};
// Descubrir la lámina: a square still hidden is lilac foil with light stripes and a sparkle (stage.js plateCover); shown,
// a piece of the picture. The goal: the level's picture, with a corner of foil still on it, peeling.
export const plateSvg = (shown, name) => svg(shown ? pictureSvg(name)
  : `<rect width="100" height="100" rx="20" fill="#c4bcdc"/><rect width="100" height="93" rx="20" fill="#d9d3ea"/><path d="${STRIPES}" stroke="#ebe7f4" stroke-width="3.5" stroke-linecap="round"/><path d="M75 8 L78 20 L90 23 L78 26 L75 38 L72 26 L60 23 L72 20Z" fill="#fff"/>`);
// The whole picture, as a sticker shows it when it is all shown (in its own proportions).
export const pictureFullSvg = name => { const P = PICTURE_ART[name] || PICTURE_ART.fish, w = 100 * Math.max(1, P.W / P.H), h = 100 * Math.max(1, P.H / P.W);
  return `<svg viewBox="0 0 ${w} ${h}" aria-hidden="true">${pictureSvg(name, 0, 0, w, h, 0)}</svg>`; };
export const plateGoalSvg = name => svg(pictureSvg(name, 4, 10, 92, 84, 16) + `<path d="M52 94 H80 Q96 94 96 78 V50Z" fill="#d9d3ea"/><path d="M52 94 L96 50 L70 66Z" fill="#c4bcdc"/>`);
export const tapedSvg = () => svg(sq(10, 10, 80, '#c3cad6', 18) + '<g fill="#f4dc8c" opacity="0.9"><rect x="-6" y="40" width="112" height="20" transform="rotate(32 50 50)"/><rect x="-6" y="40" width="112" height="20" transform="rotate(-32 50 50)"/></g>');
// Layers: one square over another that peeks out below.
export const layersSvg = (c, under) => svg(`<g transform="rotate(10 62 62)">${sq(26, 26, 66, under, 14)}</g>` + sq(6, 6, 66, c, 14));
