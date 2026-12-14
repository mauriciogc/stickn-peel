// Level data. A book is a world: its levels, then its boss.
// board: up to 9 rows of 9 (see levelState tokens; '_' is a hole outside the shape, missing rows are holes).
// moves: pieces available. stickers: chances for special pieces.
// intro: mechanic explained with a card the first time it shows up (its card is in catalog.js).
// roll: tape pipos on the roll (one drops after every piece). strips: masking tape
// sticks itself on every that many pieces. paper: the notebook's paper (board and cover).
// From the level that brings in the gifts on, a few pieces come with one (gift.params.chance in catalog.js) unless the level says otherwise.
const E = '.........';

// Where the pipos start, for variety (Mau, 13 dic 2026: not always at the bottom; there is no gravity, so a board turned
// plays the same and looks new): top turns it upside down, mid lifts what is at the bottom to the middle, side lays it
// on its side (the bottom rows become the left columns; arrows turn with it).
const top = b => [...b].reverse();
const mid = b => {
  const k = b.findIndex(r => r !== E), n = b.length - k, pad = Math.floor((b.length - n) / 2);
  return [...Array(pad).fill(E), ...b.slice(k), ...Array(b.length - pad - n).fill(E)];
};
const side = b => Array.from({ length: 9 }, (_, x) => b.map(r => r[x]).reverse().join('').replace(/[HV]/g, a => (a === 'H' ? 'V' : 'H')));

// Shaped boards: daily challenge, bosses and a few levels.
export const SHAPES = {
  heart: ['_..___.._', '.........', '.........', '.........', '_......._', '__.....__', '___...___', '____.____'],
  star: ['____.____', '___...___', '.........', '_......._', '__.....__', '_..._..._', '_..___.._'],
  mushroom: ['__.....__', '_......._', '.........', '.........', '___...___', '___...___', '___...___'],
  house: ['____.____', '___...___', '__.....__', '_......._', '.........', '_......._', '_..._..._', '_..._..._'],
  tree: ['____.____', '___...___', '__.....__', '___...___', '__.....__', '_......._', '____.____', '____.____'],
  fish: ['____...__', '.__......', '..__..._.', '.........', '..__.....', '.__......', '____...__'],
  cat: ['.._____..', '...___...', '.........', '.._..._..', '.........', '.........', '_......._', '__.....__'],
  gem: ['__.....__', '_......._', '.........', '_......._', '__.....__', '___...___', '____.____'],
  mochi: ['_._____._', '__.....__', '_......._', '.._..._..', '.........', '.........', '_......._', '__.._..__'],
  blob: ['__.....__', '_......._', E, E, E, E, E, '_......._', '__.....__'],
};

// Descubrir la lámina: the pictures a level can hide (def.picture), by the shape of the block of squares they fit best
// (drawn from art.js PICTURE_ART over the squares marked 'l').
export const PICTURES = { wide: ['fish', 'car', 'whale', 'rainbow'], tall: ['rocket', 'lighthouse', 'icecream', 'cactus'], square: ['flower', 'house', 'mushroom', 'cat'] };

// The daily challenge's shapes, in turn.
const DAILY = [['heart', 'Corazón'], ['star', 'Estrella'], ['mushroom', 'Hongo'], ['house', 'Casa'], ['tree', 'Árbol'], ['fish', 'Pez'], ['cat', 'Gato'], ['gem', 'Diamante'], ['mochi', 'Mochi']];

// Daily challenge: one shape per day, the same for everybody that day (the date picks it).
export const dayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export function dailyLevel(d = new Date()) {
  const n = Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5);
  const [id, name] = DAILY[n % DAILY.length];
  return { moves: 22, goals: [{ kind: 'lines', need: 8 }], board: SHAPES[id], shape: id, name };
}

export const BOOKS = [
  // Recorrido de 200 (Mau, 13 dic 2026, dev/roadmap-200.md): ten levels a notebook, the boss on the tenth, two big
  // mechanics and one small one each; the practice levels bring back the ones before. The boss is the notebook's exam.
  {
    // Diurex and Doble capa; the basics (junta pipos, lines) first. The shaped board comes in with no card (level 8).
    id: 'lined', name: 'Rayas', color: '#5b8def', paper: 'lined', costume: 'wizard',
    levels: [
      { intro: 'color', moves: 22, goals: [{ kind: 'color', c: 'r', need: 10 }],
        board: [E, E, E, E, E, E, 'gb.yo..b.', 'yob..gy.r', 'b.gyo.bgy'] },
      // Lines: every full row or column counts.
      { intro: 'lines', moves: 20, goals: [{ kind: 'lines', need: 6 }],
        board: [E, E, E, E, E, E, 'ry.gb.oy.', '.bo.yr.gb', 'go.br.y.o'] },
      { intro: 'old', moves: 30, goals: [{ kind: 'old', need: 2 }],
        board: [E, E, E, E, E, '.yO.b.O..', '..g...r..', 'bO.yoOg..', 'go.y..b.r'] },
      { moves: 33, goals: [{ kind: 'old', need: 2 }, { kind: 'lines', need: 3 }],
        board: top([E, E, E, E, E, E, '.O..O.O.b', 'r.g.O..y.', '.b.r..g.o']) },
      { moves: 30, goals: [{ kind: 'old', need: 2 }, { kind: 'color', c: 'b', need: 10 }],
        board: mid([E, E, E, E, E, '..O...O..', 'b.y.b..g.', '.Ob..r.Ob', 'y.b.g.b.r']) },
      { intro: 'layers', moves: 24, stickers: { layers: 0.3 }, goals: [{ kind: 'color', c: 'b', need: 16 }],
        board: [E, E, E, E, E, '...DD....', '..D..D...', 'yg.b..or.', 'b.or.gy.y'] },
      { moves: 26, stickers: { layers: 0.3 }, goals: [{ kind: 'color', c: 'r', need: 16 }, { kind: 'lines', need: 5 }],
        board: side([E, E, E, E, E, E, '.D..r.D..', 'r.y.D..b.', '.gr..o.ry']) },
      // A heart: its top row has two halves (the first shaped board, no card: Grumo's comes next notebook).
      { moves: 30, stickers: { layers: 0.15 }, goals: [{ kind: 'old', need: 2 }, { kind: 'color', c: 'y', need: 12 }],
        board: ['_..___.._', E, '..O...O..', 'y..y..y..', '_b.g..O._', '__bg.yo__', '___r.y___', '____.____'] },
      { moves: 42, stickers: { layers: 0.2 }, goals: [{ kind: 'old', need: 2 }, { kind: 'color', c: 'g', need: 10 }],
        board: top([E, E, E, E, E, '.O...D.O.', 'g.y.O.b.g', '.gD.O..g.', 'O.g..yg.b']) },
    ],
    // Capitas (Mau, 13 dic 2026): the first boss, the exam of Diurex and Doble capa: the turn before, he shows which pipo
    // gets a layer (calm) or tape (angry; mad: either); each layer or strip taken off hurts him. Low life on purpose.
    boss: { intro: 'capitas', kind: 'capitas', costume: 'hero', name: 'Capitas', color: '#7fa6d9', moves: 30, every: 4, spit: 1, phases: [[4, 1], [4, 1], [3, 1]], stickers: { layers: 0.15 },
      goals: [{ kind: 'boss', need: 12, by: 'guard' }], board: ['__.....__', '_......._', E, E, E, '...D.O...', 'g..y.b.D.', '_r.O.o.y_', '__.....__'] },
  },
  {
    // Chicle and Caja, and the gifts with Deshacer; Grumo, unchanged, is their exam.
    id: 'grid', name: 'Cuadros', color: '#3fb5a5', paper: 'grid', costume: 'cowboy',
    levels: [
      { intro: 'gum', moves: 24, stickers: { gum: 0.3 }, goals: [{ kind: 'color', c: 'g', need: 20 }],
        board: [E, E, E, E, E, E, '..g..g...', '.ggy.og.g', 'g.b..gygb'] },
      { moves: 24, stickers: { gum: 0.25 }, goals: [{ kind: 'color', c: 'b', need: 18 }],
        board: top([E, E, E, E, E, E, '.b..b..y.', 'bb.r.b.b.', '.y.bb..gb']) },
      { moves: 26, stickers: { gum: 0.2 }, goals: [{ kind: 'color', c: 'r', need: 12 }, { kind: 'old', need: 1 }],
        board: side([E, E, E, E, E, E, '..O..r...', 'r.r.y.O.r', '.rr..O.y.']) },
      // Crates: one is empty.
      { intro: 'rescue', moves: 28, crates: ['y', '.', 'g'], goals: [{ kind: 'rescue', need: 2 }],
        board: [E, E, E, E, E, '.gX.y.X..', '..b...o..', 'rX.gy.b..', 'gy.o.b.ry'] },
      { moves: 28, crates: ['b', 'D', '.'], goals: [{ kind: 'rescue', need: 3 }],
        board: mid([E, E, E, E, '..X......', E, '.y...X.g.', 'X.b.o..r.', '.g.y..b.y']) },
      { moves: 28, crates: ['g', 'O'], stickers: { gum: 0.2 }, goals: [{ kind: 'rescue', need: 2 }, { kind: 'color', c: 'g', need: 14 }],
        board: top([E, E, E, E, E, '...X.....', 'g.g..X.y.', '.gy.g..g.', 'b..g.r.g.']) },
      // Gifts: a line that takes one gives a help. This one brings Deshacer; the other helps come one at a time, each
      // with its card the first time it comes out of a gift.
      { intro: 'gift', giftHelp: 'undo', moves: 24, goals: [{ kind: 'color', c: 'o', need: 14 }],
        board: side([E, E, E, E, E, E, 'o.W..o.y.', '.yo.b..o.', 'ob.o..gob']) },
      { moves: 28, crates: ['O', 'r'], stickers: { layers: 0.15, gum: 0.15 }, goals: [{ kind: 'rescue', need: 2 }, { kind: 'color', c: 'y', need: 12 }],
        board: [E, '..X......', E, E, '.....X...', '..D..D...', 'y.oy.y.g.', '.gy.ry.oy', 'b..y..r..'] },
      // A mushroom.
      { moves: 30, crates: ['D', '.'], stickers: { gum: 0.2, layers: 0.15 }, goals: [{ kind: 'rescue', need: 2 }, { kind: 'old', need: 2 }, { kind: 'color', c: 'o', need: 14 }],
        board: ['__.....__', '_..X...._', E, '..O...O..', 'o.o..X.o.', '___o.o___', '___...___'] },
    ],
    boss: { intro: 'boss', costume: 'hero', name: 'Grumo', color: '#b7aab5', moves: 34, every: 3, spit: 2, phases: [[3, 2], [3, 3], [2, 3]], stickers: { layers: 0.15, gum: 0.15 },
      goals: [{ kind: 'boss', need: 80 }], board: ['__.....__', '_......._', E, E, E, '....O....', 'g..y.b...', '_r..o..y_', '__.....__'] },
  },
  {
    // Estrellas and Flechas, and the tabs; Urraca, unchanged, is their exam. (Name, color and paper: Claude's, for Mau to
    // change.)
    id: 'stars', name: 'Estrellas fugaces', color: '#e0a23a', paper: 'stars', costume: 'wizard',
    levels: [
      // Stars: on the board and inside the pieces.
      { intro: 'star', moves: 22, stickers: { star: 0.35 }, goals: [{ kind: 'star', need: 6 }],
        board: [E, E, E, E, E, E, '.S...S...', 'yo.b.g.r.', 'b.S.oy.gS'] },
      { moves: 24, stickers: { star: 0.3 }, goals: [{ kind: 'star', need: 7 }],
        board: top([E, E, E, E, E, E, '..S..y.S.', 'b.o.S..g.', '.S.r.b..o']) },
      { moves: 30, stickers: { star: 0.25, gum: 0.15 }, goals: [{ kind: 'star', need: 6 }, { kind: 'old', need: 2 }],
        board: mid([E, E, E, E, E, E, '.S.O...S.', 'g..y.O.b.', '.b.S.r.Og']) },
      // Arrows take their row or column.
      { intro: 'arrow', moves: 22, stickers: { arrow: 0.3 }, goals: [{ kind: 'color', c: 'b', need: 16 }],
        board: [E, E, E, E, E, '...H.....', 'g.o..r.y.', '.r.yV.b..', 'yb.o.g.rb'] },
      { moves: 26, stickers: { arrow: 0.3 }, goals: [{ kind: 'lines', need: 6 }],
        board: side([E, E, E, E, E, '....V....', '.r.H..y..', 'y..b.g.o.', '.g.o..rb.']) },
      // A star with short tips.
      { moves: 28, stickers: { star: 0.3, arrow: 0.2 }, goals: [{ kind: 'star', need: 8 }],
        board: ['____.____', '___...___', '..DD.S...', '_.S..S.D_', '__yg.b.__', '_or._.gy_', '_b.___.y_'] },
      { intro: 'tab', moves: 24, goals: [{ kind: 'tab', row: 2, side: 'L', c: 'r', need: 4 }, { kind: 'tab', col: 7, side: 'B', c: 'b', need: 4 }],
        board: [E, E, 'r.r..o...', E, E, '..b..g.b.', E, E, E] },
      { moves: 32, crates: ['S', '.'], stickers: { star: 0.25, arrow: 0.2, gum: 0.15 }, goals: [{ kind: 'tab', row: 6, side: 'L', c: 'b', need: 3 }, { kind: 'star', need: 4 }],
        board: [E, E, E, E, '......X..', '..X...H..', 'b.b......', '.S.g.r.y.', 'y.o.S..b.'] },
      { moves: 30, stickers: { star: 0.25, arrow: 0.25, layers: 0.15 }, goals: [{ kind: 'star', need: 8 }, { kind: 'tab', col: 2, side: 'B', c: 'r', need: 4 }, { kind: 'color', c: 'y', need: 12 }],
        board: [E, E, E, E, '..D...S..', '.S..H....', 'r.y.D.y.r', '.r.S..O.y', 'y.r..b.ry'] },
    ],
    // Urraca (Mau, 8 dic 2026): steals a pipo from the fullest row every 3 to 5 turns.
    boss: { intro: 'urraca', kind: 'urraca', costume: 'hero', name: 'Urraca', color: '#4a4a68', moves: 42, every: [3, 5], spit: 1, phases: [[[3, 5], 1], [[3, 4], 1], [[2, 4], 1]], stickers: { arrow: 0.2, star: 0.1 },
      goals: [{ kind: 'boss', need: 100 }], board: ['__.....__', '_......._', E, E, E, '...H.....', 'g..y.b.r.', '_r..o..y_', '__.....__'] },
  },
  {
    // Grandote and Pintor, and the gift with Arcoíris (37); Don Brochazo is their exam.
    id: 'dots', name: 'Puntos', color: '#e86f9a', paper: 'dots', costume: 'artist',
    levels: [
      // Grandotes: two on the board, two to clear; more come as 2×2 pieces (Mau: waiting for the 2×2 piece lost the level).
      { intro: 'big', moves: 26, stickers: { big: 0.5 }, goals: [{ kind: 'big', need: 2 }],
        board: [E, E, E, E, E, '.BB...BB.', '.BB...BB.', 'y..g.r..o', 'b.o..y.g.'] },
      { moves: 30, stickers: { big: 0.5 }, goals: [{ kind: 'big', need: 1 }, { kind: 'color', c: 'y', need: 12 }],
        board: top([E, E, E, E, '..BB.....', '..BB..BB.', 'y.....BB.', '.yg.y.r.y', 'b.y..o.yg']) },
      { moves: 36, stickers: { big: 0.55 }, goals: [{ kind: 'big', need: 1 }, { kind: 'old', need: 1 }],
        board: side([E, E, E, E, E, '.BB..O.BB', '.BB.O..BB', 'g.y.r.o..', '.r..b.g.y']) },
      // The painter paints its eight neighbors when it is put down.
      { intro: 'painter', moves: 24, stickers: { painter: 0.35 }, goals: [{ kind: 'color', c: 'b', need: 18 }],
        board: [E, E, E, E, E, E, 'r.y..g.o.', '.g.ro.y.r', 'y.o.g..r.'] },
      { moves: 26, stickers: { painter: 0.3 }, goals: [{ kind: 'color', c: 'r', need: 16 }, { kind: 'lines', need: 4 }],
        board: mid([E, E, E, E, E, E, '.r.g..b.y', 'g..y.r..b', '.b.o.g.r.']) },
      { moves: 30, stickers: { big: 0.35, painter: 0.25 }, goals: [{ kind: 'big', need: 2 }, { kind: 'color', c: 'r', need: 12 }],
        board: top([E, E, E, E, '.BB...BB.', '.BB...BB.', 'r..g.y..r', '.o.r..b.g', 'g.y..r.o.']) },
      // Arcoíris comes in: the gift on the board brings it.
      { giftHelp: 'rainbow', moves: 26, stickers: { painter: 0.2 }, goals: [{ kind: 'color', c: 'b', need: 16 }],
        board: side([E, E, E, E, E, E, 'b.W..y.b.', '.bo.r..g.', 'b..g.b.yo']) },
      { moves: 32, stickers: { big: 0.3, gum: 0.15, star: 0.25 }, goals: [{ kind: 'big', need: 1 }, { kind: 'star', need: 4 }],
        board: mid([E, E, E, E, '..S...BB.', '......BB.', '.BB.S...g', '.BBy.r.S.', 'g..o.y.b.']) },
      { moves: 38, stickers: { big: 0.5, painter: 0.2, layers: 0.1 }, goals: [{ kind: 'big', need: 1 }, { kind: 'tab', row: 7, side: 'L', c: 'g', need: 3 }],
        board: [E, E, E, E, '.BB......', '.BB..D.BB', 'o..g..oBB', '.g.o.g..o', 'o.D..g.o.'] },
    ],
    // Don Brochazo (Mau, 13 dic 2026): his own grandotes from squares of one color, or a painter of his to set one up;
    // calm he only paints. Resistance 14, 34 pieces: to calibrate. Three red and a blue in a square to start with, so
    // his first move shows how he works.
    boss: { intro: 'brochazo', kind: 'brochazo', costume: 'hero', name: 'Don Brochazo', color: '#f2a0c4', moves: 40, every: 3, spit: 1, phases: [[3, 1], [4, 1], [3, 1]], stickers: { big: 0.2, painter: 0.15 },
      goals: [{ kind: 'boss', need: 8, by: 'brush' }], board: ['__.....__', '_......._', E, E, E, '...rr....', 'g..rb.y..', '_b..o..y_', '__.....__'] },
  },
  {
    // Mamá pipo and Cinta, and the combo; Cucú, unchanged, is their exam. (Name, color and paper: Claude's, for Mau to
    // change.)
    id: 'nursery', name: 'La guardería', color: '#ef8a80', paper: 'plain', costume: 'cowboy',
    levels: [
      // Mom: a baby every 2 pieces; peel her and they all go.
      { intro: 'mom', moves: 26, goals: [{ kind: 'mom', need: 2 }],
        board: [E, E, '..M......', E, E, E, '......M..', 'g.y..b.o.', '.r..g..y.'] },
      // A painter next to a mom paints her babies too.
      { moves: 28, stickers: { painter: 0.3 }, goals: [{ kind: 'mom', need: 2 }, { kind: 'color', c: 'g', need: 14 }],
        board: top([E, '.M.......', E, E, '.........', E, '...M.....', 'y.o..r.b.', '.b..y..o.']) },
      { moves: 28, stickers: { big: 0.3 }, goals: [{ kind: 'mom', need: 2 }, { kind: 'big', need: 1 }],
        board: side([E, '.M.......', E, E, '......BB.', '......BB.', '..M......', 'y.o..r.b.', '.b..y..o.']) },
      // Masking tape sticks itself on every 6 pieces.
      { intro: 'strip', moves: 26, strips: 6, goals: [{ kind: 'lines', need: 7 }],
        board: [E, E, E, E, E, E, 'g..b..o..', '.r..y..g.', 'o.b..g..r'] },
      { moves: 28, strips: 6, goals: [{ kind: 'lines', need: 6 }, { kind: 'color', c: 'g', need: 10 }],
        board: top([E, E, E, E, E, E, '.g..r..g.', 'g.b..g.y.', '.o.g..b.g']) },
      // Mom, arrows and masking tape.
      { moves: 30, strips: 7, stickers: { arrow: 0.25 }, goals: [{ kind: 'mom', need: 2 }, { kind: 'lines', need: 6 }],
        board: side([E, '......M..', E, E, '.M.......', '....H....', 'b..y.g..o', '.g..o..r.', 'y.r..b.g.']) },
      // Combo: lines one after another, with no more than 2 pieces between them.
      { intro: 'combo', moves: 26, goals: [{ kind: 'combo', need: 4 }],
        board: [E, E, E, E, 'yb.oyrg.b', 'r.gbyo.gr', 'go.rb.yoy', 'b.yg.rgb.', 'oryb.go.r'] },
      { moves: 30, strips: 7, stickers: { star: 0.2, gum: 0.15 }, goals: [{ kind: 'mom', need: 2 }, { kind: 'star', need: 5 }],
        board: top([E, '..M......', E, E, '.S....M..', E, 'y.S.g..b.', '.r..o.S.y', 'g.b..y..r']) },
      { moves: 27, strips: 6, stickers: { painter: 0.2 }, goals: [{ kind: 'mom', need: 2 }, { kind: 'combo', need: 4 }, { kind: 'color', c: 'b', need: 14 }],
        board: side([E, '......M..', E, '.M.......', E, E, 'b..y.g..b', '.g.b..r.o', 'b.r..b.g.']) },
    ],
    // Cucú (Mau, 8 dic 2026): a row of masking tape from below every 6 turns, then 5, 4, down to 3.
    boss: { intro: 'cucu', kind: 'cucu', costume: 'hero', name: 'Cucú', color: '#ff9f1c', moves: 34, every: 6, spit: 0, phases: [[5, 0], [3, 0], [2, 0]], stickers: { painter: 0.15, big: 0.2 },
      goals: [{ kind: 'boss', need: 130 }], board: ['__.....__', '_......._', E, E, E, '....M....', 'g..y.b.r.', '_r..o..y_', '__.....__'] },
  },
  {
    // Cuaderno 6, Mi pequeño escritorio (dev/roadmap-200.md, 13 dic 2026): Dormilón, Camaleón negro and Multipipo.
    id: 'desk', name: 'Mi pequeño escritorio', color: '#9b7fe0', paper: 'plain', costume: 'pencil',
    levels: [
      // 51 · Dormilón: asleep, its line is not one color; a line beside it wakes it.
      { intro: 'sleepy', moves: 30,
        goals: [{ kind: 'pure', need: 1 }, { kind: 'color', c: 'g', need: 10 }],
        board: [E, E, E, E, E, '........Z', E, 'gZor.yZ.r', '.oorrgyyb'] },
      // 52 · Dormilón practice.
      { moves: 32, goals: [{ kind: 'pure', need: 1 }, { kind: 'color', c: 'b', need: 10 }],
        board: top([E, E, E, E, E, '..Z....Z.', 'b.y.Zr..b', '.bg..b.o.', 'Z.b.o..by']) },
      // 53 · Dormilón and layers.
      { moves: 32, stickers: { layers: 0.2 }, goals: [{ kind: 'pure', need: 1 }, { kind: 'color', c: 'r', need: 10 }],
        board: mid([E, E, E, E, E, '.D..Z..D.', 'r..Z..r.y', '.rD.g.Z.r', 'o.r..b.r.']) },
      // 54 · Camaleón negro: the first piece beside it gives it its color.
      { intro: 'black', moves: 34,
        goals: [{ kind: 'pure', need: 1 }, { kind: 'color', c: 'g', need: 8 }],
        board: [E, E, E, E, '...K.....', E, '....Kr..r', '.r.K.bror', '..g..Ko..'] },
      // 55 · Camaleón practice.
      { moves: 30, goals: [{ kind: 'color', c: 'y', need: 14 }, { kind: 'lines', need: 6 }],
        board: side([E, E, E, E, E, '..K...K..', 'y.y.K..b.', '.K.r.y..y', 'g.y..K.o.']) },
      // 56 · Dormilón and Camaleón.
      { moves: 32, goals: [{ kind: 'pure', need: 1 }, { kind: 'color', c: 'g', need: 10 }],
        board: top([E, E, E, E, '....Z....', '.K.....K.', 'g.Z.gK.g.', '.g..r.Z.g', 'Kb.g..y.g']) },
      // 57 · Multipipo comes in: the gift on the board brings it.
      { giftHelp: 'more', moves: 28, stickers: { gum: 0.2 }, goals: [{ kind: 'color', c: 'o', need: 16 }],
        board: mid([E, E, E, E, E, E, 'o.W..Z.o.', '.oK.r..o.', 'o..y.o.Ko']) },
      // 58 · Mix: moms and stars.
      { moves: 34, stickers: { star: 0.15 },
        goals: [{ kind: 'mom', need: 2 }, { kind: 'star', need: 7 }],
        board: [E, '..M......', '..M......', 'S........', 'S...S....', E, '.gb...b.o', '.y.r.g.bo', '.bor.gyr.'] },
      // 59 · Hard: sleepers, chameleons, layers and masking tape.
      { moves: 32, strips: 7, stickers: { gum: 0.2, layers: 0.15 }, goals: [{ kind: 'pure', need: 1 }, { kind: 'lines', need: 5 }],
        board: side([E, E, E, E, E, '.Z....K..', 'D..Z.r..D', '.rK.y.Z.b', 'y.D..g..r']) },
    ],
    // Don Borrón (Mau, 9 dic 2026): marks 3 plain pipos the turn before; rubs out the ones still marked. Each marked one
    // the player peels first takes 1 off him (by: 'marks'). Resistance 5: Normal bot 73%, Casual 3% (like Urraca).
    boss: { intro: 'borron', kind: 'borron', costume: 'hero', name: 'Don Borrón', color: '#f29bb0', moves: 38, every: 3, spit: 3, phases: [[3, 3], [3, 4], [3, 4]], stickers: { layers: 0.15 },
      goals: [{ kind: 'boss', need: 5, by: 'marks' }], board: ['__.....__', '_......._', E, E, E, '..y.Z..b.', 'g..r.K.o.', '_b.y..g._', '__.o.r.__'] },
  },
  {
    // Cuaderno 7 (dev/roadmap-200.md, 13 dic 2026): Broche, Pipo Cangrejo and Líneas puras; its boss, Remache. Name by Mau.
    id: 'clip', name: 'Entre grapas', color: '#6f8fb8', paper: 'plain', costume: 'cowboy',
    levels: [
      // 61 · Broche: its two pipos go only in the same move.
      { intro: 'clip', moves: 20,
        goals: [{ kind: 'clip', need: 3 }, { kind: 'color', c: 'y', need: 16 }],
        board: [E, E, E, E, E, E, '........L', '.bb.o..gL', '.LLbLL..o'] },
      // 62 · Broche practice.
      { moves: 30, stickers: { gum: 0.2 }, goals: [{ kind: 'clip', need: 3 }, { kind: 'lines', need: 6 }],
        board: top([E, E, E, E, E, '.LL...L..', 'r..b..L.y', '.y.LL.g..', 'b.g..r.LL']) },
      // 63 · Broches and diurex.
      { moves: 34, goals: [{ kind: 'clip', need: 2 }, { kind: 'old', need: 2 }],
        board: mid([E, E, E, E, E, '..L..O...', 'O.L.b..LL', '.g.r.O.y.', 'LL.y..b.g']) },
      // 64 · Pipo Cangrejo: when it goes it cuts its neighbors’ tape.
      { intro: 'snip', moves: 32, goals: [{ kind: 'old', need: 3 }, { kind: 'color', c: 'r', need: 12 }],
        board: [E, E, E, E, E, '........T', E, '.Obo.bgOg', '.o.TOT.g.'] },
      // 65 · Pipo Cangrejo practice.
      { moves: 30, stickers: { layers: 0.2 }, goals: [{ kind: 'color', c: 'g', need: 14 }, { kind: 'old', need: 1 }],
        board: side([E, E, E, E, E, '..T..O...', 'gO.g.T.D.', '.g.D..g.O', 'T.y.g..b.']) },
      // 66 · Broches and Pipos Cangrejo.
      { moves: 32, goals: [{ kind: 'clip', need: 4 }],
        board: top([E, E, E, E, '...LL....', '.T....LL.', 'L..T.r..y', 'L.b..LL.T', '.y.g...b.']) },
      // 67 · Líneas puras: a line all of one color.
      { intro: 'pure', moves: 28, goals: [{ kind: 'pure', need: 1 }],
        board: [E, E, E, E, E, E, 'rr.r..r.r', 'b..bb.b..', '.y.y..yy.'] },
      // 68 · Mix: broches, stars and arrows.
      { moves: 32, stickers: { star: 0.2, arrow: 0.2 }, goals: [{ kind: 'clip', need: 2 }, { kind: 'star', need: 4 }],
        board: side([E, E, E, E, E, '.S..LL...', 'L...S..T.', 'L.b..H.g.', '.r.S..y.b']) },
      // 69 · Hard.
      { moves: 34, stickers: { gum: 0.15 }, goals: [{ kind: 'clip', need: 3 }, { kind: 'pure', need: 1 }, { kind: 'color', c: 'b', need: 12 }],
        board: mid([E, E, E, E, '.LL..T...', '...L...LL', 'b..L.b.O.', '.bT..O.b.', 'LL.b..y.b']) },
    ],
    // Remache (Mau, 13 dic 2026): staples two free plain pipos side by side with a broche of his, four at most; each of
    // his broches taken off takes 1 off him (by: 'staple'). Starts with two of his on the board; every few trays a piece
    // brings a Pipo Cangrejo.
    boss: { intro: 'remache', kind: 'remache', costume: 'hero', name: 'Remache', color: '#a6bfd4', moves: 42, every: 4, spit: 1, phases: [[4, 1], [4, 2], [3, 2]],
      goals: [{ kind: 'boss', need: 8, by: 'staple' }], board: ['__.....__', '_......._', E, E, E, '..LL..y..', 'g..r.L.o.', '_b.y.Lg._', '__.o.r.__'] },
  },
  {
    // Cuaderno 8, Papel por todas partes (dev/roadmap-200.md, 13 dic 2026): Papel rasgado, Bordado and Limpiar el papel.
    id: 'paper', name: 'Papel por todas partes', color: '#f08a5d', paper: 'plain', costume: 'paperhat',
    levels: [
      // 71 · Papel rasgado: a line beside it mends it.
      { intro: 'torn', moves: 22, goals: [{ kind: 'color', c: 'g', need: 16 }, { kind: 'lines', need: 6 }],
        board: [E, '.....R...', E, '...R....R', '........R', 'R....R...', 'r..o...o.', '.g.y..rg.', 'boo......'] },
      // 72 · Torn paper, broches and gum.
      { moves: 34, stickers: { gum: 0.25 }, goals: [{ kind: 'clip', need: 4 }, { kind: 'lines', need: 7 }],
        board: [E, '........R', 'R........', E, 'R.R......', 'L..LLR.LL', 'L..R.....', 'r.b.ry.r.', '.byybgLL.'] },
      // 73 · Torn paper and diurex.
      { moves: 30, goals: [{ kind: 'lines', need: 7 }, { kind: 'color', c: 'y', need: 12 }],
        board: [E, '...R.....', E, 'R......R.', E, '.y.R.y..O', 'y.O..y.R.', '.b.y..g.y', 'R..o.y...'] },
      // 74 · Bordado (it was the Troquel): each one opens the closed square nearest to it.
      { intro: 'die', moves: 22, goals: [{ kind: 'lines', need: 7 }, { kind: 'color', c: 'b', need: 18 }],
        board: ['C....C.CC', 'CCCC.CC.C', E, E, E, '..Q......', 'rQ.rybb.y', 'QQ.g.g.o.', 'bg..gg...'] },
      // 75 · Bordado practice.
      { moves: 26, goals: [{ kind: 'lines', need: 7 }, { kind: 'color', c: 'r', need: 14 }],
        board: ['CC.....CC', 'C.......C', E, E, E, '.Q..r..Q.', 'r.r.Q.b.r', '.Q.y..r..', 'r..g.r..o'] },
      // 76 · Torn paper and Bordado.
      { moves: 28, goals: [{ kind: 'lines', need: 8 }],
        board: ['C..C.C..C', E, '..R......', E, '......R..', '.Q.......', 'R..b.Q.y.', '.y.Qr..R.', 'g..y..b..'] },
      // 77 · Clean the paper: a pipo that goes off a stain cleans it.
      { intro: 'clean', moves: 24, goals: [{ kind: 'clean', need: 7 }],
        board: [E, E, E, E, E, E, E, 'orb.b.rbr', '.o.g....g'],
        sheet: [E, E, E, E, '..n...n..', '....n...n', 'n...n....', E, 'n........'] },
      // 78 · Mix: Bordado, torn paper and stains.
      { moves: 27, goals: [{ kind: 'clean', need: 3 }, { kind: 'lines', need: 9 }],
        board: ['C..CCCCCC', E, 'R........', '..R......', E, '....o....', '.RQ.....R', '..ryb.bQg', '..y.g....'],
        sheet: [E, E, E, E, E, '....n....', E, '....n...n', E] },
      // 79 · Hard: stains, torn paper, Bordado and broches.
      { moves: 30, stickers: { gum: 0.15 }, goals: [{ kind: 'clean', need: 4 }, { kind: 'lines', need: 6 }],
        board: ['C......CC', E, 'R.......R', E, '....R....', '..Q....L.', '.r.y.Q.L.', 'b..LL.r.y', '.g.o...b.'],
        sheet: [E, E, E, '.n.....n.', E, '...n.....', 'n.....n..', '....n....', E] },
    ],
    // Matasellos (Mau, 9 dic 2026): stamps seals on the paper, 3 every 3 turns, then 4 every 3, then 5 every 2; each
    // mark cleaned takes 1 off him, each of his seals still there when he stamps again gives him 1 back. Resistance 9:
    // Normal bot 77%, Casual 0% (with 8, 88%; with 10, 50%).
    boss: { intro: 'matasellos', kind: 'matasellos', costume: 'hero', name: 'Matasellos', color: '#e98a9c', moves: 34, every: 3, spit: 3, phases: [[3, 3], [3, 4], [2, 5]],
      goals: [{ kind: 'boss', need: 9, by: 'clean' }], board: ['__.....__', '_......._', E, E, E, '..y...b..', 'g..r...o.', '_b.y..g._', '__.o.r.__'],
      sheet: [E, E, E, E, E, '...m.....', '.....m...', '..m......', E] }, // he starts with 3 of his seals down (Mau: so it is clear what he does)
  },
  {
    // Cuaderno 9 (dev/roadmap-200.md, 13 dic 2026): Papel carbón, Pipo Arrugado and Girar; its boss, Arrugón. Name by Mau.
    id: 'crumple', name: 'Arrugas y carbón', color: '#b08968', paper: 'plain', costume: 'paperhat',
    levels: [
      // 81 · Papel carbón: what goes off it leaves a print of its color; only that color cleans it.
      { intro: 'carbon', moves: 34, goals: [{ kind: 'clean', need: 3 }, { kind: 'color', c: 'o', need: 16 }],
        board: [E, E, E, E, E, E, '.g.yrrgb.', 'yy...o...', 'g..oo.o..'],
        sheet: [E, E, E, E, E, 'c........', '......c.c', '....cc.cc', E] },
      // 82 · Carbon practice.
      { moves: 30, goals: [{ kind: 'clean', need: 3 }, { kind: 'color', c: 'b', need: 14 }],
        board: [E, E, E, E, E, E, 'b.y.b.rb.', '.bb.o..g.', 'g..b.y.b.'],
        sheet: [E, E, E, E, E, '..c..c...', 'c...c..c.', '.c.....c.', E] },
      // 83 · Carbon and torn paper.
      { moves: 30, goals: [{ kind: 'clean', need: 2 }, { kind: 'lines', need: 6 }],
        board: ['...R.....', E, E, 'R.......R', E, '..y...o..', 'y.R.g..y.', '.o.y..r.g', 'g..o.y...'],
        sheet: [E, E, E, E, '.c....c..', '...c.....', '.c....c..', '....c...c', E] },
      // 84 · Pipo Arrugado: a row and a column.
      { intro: 'crumple', moves: 28, goals: [{ kind: 'color', c: 'o', need: 14 }, { kind: 'lines', need: 8 }],
        board: [E, E, E, E, E, E, E, 'yUUo.bU.o', '..r..g.oy'] },
      // 85 · Pipo Arrugado practice.
      { moves: 30, goals: [{ kind: 'color', c: 'g', need: 14 }, { kind: 'lines', need: 7 }],
        board: mid([E, E, E, E, E, E, '.U..g.U..', 'g..U..g.r', '.gU.y..g.']) },
      // 86 · Carbon and Pipos Arrugados.
      { moves: 32, goals: [{ kind: 'clean', need: 2 }, { kind: 'color', c: 'r', need: 12 }],
        board: [E, E, E, E, E, '..U......', 'r..r.U.o.', '.U.y..r..', 'r..b.r.U.'],
        sheet: [E, E, E, E, '...c..c..', '.c.......', '....c...c', '..c..c...', E] },
      // 87 · Girar comes in: the gift on the board brings it.
      { intro: 'rotate', giftHelp: 'rotate', moves: 20, stickers: { layers: 0.25, arrow: 0.3 },
        goals: [{ kind: 'color', c: 'y', need: 26 }],
        board: [E, E, E, '...D.....', 'D.....H..', 'H........', 'oDro.....', '.yryroby.', 'WD..oyg..'] },
      // 88 · Mix: Pipos Arrugados and broches.
      { moves: 24, goals: [{ kind: 'color', c: 'b', need: 16 }, { kind: 'clip', need: 3 }],
        board: [E, E, E, E, E, '...L...L.', '...L...L.', 'UUy.bo..L', 'b...g.U.L'] },
      // 89 · Hard.
      { moves: 30, stickers: { layers: 0.15 }, goals: [{ kind: 'clean', need: 2 }, { kind: 'color', c: 'o', need: 14 }, { kind: 'lines', need: 5 }],
        board: [E, E, E, E, '.U....R..', '...o.U...', 'o.R..o.U.', '.oU.g..o.', 'b..o.r..o'],
        sheet: [E, E, E, 'c.....c..', '...c.....', '.c.....c.', '..c..c...', '....c...c', E] },
    ],
    // Arrugón (Mau, 13 dic 2026): calm, he crumples a pipo every 4; angry, prints an empty square every 3; mad, both
    // every 3. Four of each at most. Each of his crumpled pipos ironed out and each of his prints cleaned takes 1 off
    // him (by: 'rumple'). He starts with two crumpled pipos and two prints of his (prints: [x, y, color]).
    boss: { intro: 'arrugon', kind: 'arrugon', costume: 'hero', name: 'Arrugón', color: '#e5c9a1', moves: 46, every: 3, spit: 1, phases: [[3, 1], [3, 1], [3, 1]],
      goals: [{ kind: 'boss', need: 5, by: 'rumple' }], board: ['__.....__', '_......._', E, E, E, '..U...b..', 'g..r.U.o.', '_b.y..g._', '__.o.r.__'], prints: [[3, 4, 'g'], [6, 3, 'b']] },
  },
  {
    // Cuaderno 10, Todo se pega (dev/roadmap-200.md, 13 dic 2026): Mancha de pegamento, Rollo de diurex and the layers goal.
    id: 'glue', name: 'Todo se pega', color: '#42b883', paper: 'plain', costume: 'gluestick',
    levels: [
      // 91 · Mancha de pegamento: a pipo on it is stuck, the first hit only takes the glue.
      { intro: 'glue', moves: 20, goals: [{ kind: 'clean', need: 6 }, { kind: 'color', c: 'o', need: 14 }],
        board: [E, E, E, E, E, E, '..g..gg.g', 'byo..g..b', '.y.b..ryo'],
        sheet: [E, E, E, '...gg....', '..g...g..', E, E, 'g.......g', E] },
      // 92 · Glue and lines.
      { moves: 29, goals: [{ kind: 'clean', need: 5 }, { kind: 'lines', need: 8 }],
        board: [E, E, E, E, E, E, E, '.grr...g.', '.o..gb.yy'], sheet: [E, E, E, E, '..g..g...', '......g..', '....g....', E, 'g........'] },
      // 93 · Glue and taped pipos.
      { moves: 29, goals: [{ kind: 'clean', need: 2 }, { kind: 'old', need: 2 }],
        board: [E, E, E, E, E, E, E, 'oOgby.Og.', 'r.g.o.rOg'], sheet: [E, E, E, E, E, '........g', '.......g.', 'g........', 'g..ggg...'] },
      // 94 · Rollo de diurex: it drops a tape pipo after every piece.
      { intro: 'roll', moves: 26, roll: 4, goals: [{ kind: 'tape', need: 4 }, { kind: 'color', c: 'y', need: 12 }],
        board: [E, E, E, E, E, E, 'y..g.y.b.', '.y.r..y.o', 'b.y..g..y'] },
      // 95 · Roll practice.
      { moves: 28, roll: 5, goals: [{ kind: 'tape', need: 5 }, { kind: 'lines', need: 7 }],
        board: side([E, E, E, E, E, E, '.r.b..o.g', 'g..y.r..b', '.o..g.y.r']) },
      // 96 · Glue and the roll.
      { moves: 30, roll: 4, goals: [{ kind: 'tape', need: 4 }, { kind: 'clean', need: 4 }],
        board: [E, E, E, E, E, E, '.b.o..g.r', 'r..g.b..y', '.y..r.o..'],
        sheet: [E, E, E, '..g......', '.....g...', E, 'g......g.', E, '....g....'] },
      // 97 · Capas: each top sticker that comes off counts.
      { intro: 'peel', moves: 22, stickers: { layers: 0.25 },
        goals: [{ kind: 'peel', need: 9 }],
        board: [E, E, E, '.......D.', E, '..D......', 'Dgg.gorD.', 'Dg.gy.rrb', '.or.g....'] },
      // 98 · Mix: layers and glue.
      { moves: 30, stickers: { layers: 0.2, gum: 0.15 }, goals: [{ kind: 'peel', need: 6 }, { kind: 'clean', need: 3 }],
        board: [E, E, E, E, E, '.D...D...', 'D..y.r.D.', '.g.D..b..', 'r..o.D..y'],
        sheet: [E, E, E, '.g.....g.', E, '....g....', E, E, 'g........'] },
      // 99 · Hard.
      { moves: 30, roll: 4, stickers: { layers: 0.2 }, goals: [{ kind: 'tape', need: 4 }, { kind: 'peel', need: 5 }, { kind: 'lines', need: 6 }],
        board: mid([E, E, E, E, E, E, '.D.y..D..', 'y..D.g..b', '.o..y.D.y']) },
    ],
    // Pegamento (Mau, 10 dic 2026): glues 2 squares every 3 turns, then 3 every 3, then 4 every 2, marked the turn
    // before; each glue taken off takes 1 off him. Resistance 13: Normal bot 76%, Casual 11% (12: 87%; 14: 60%).
    boss: { intro: 'pegamento', kind: 'pegamento', costume: 'hero', name: 'Pegamento', color: '#e8bf5c', moves: 34, every: 3, spit: 2, phases: [[3, 2], [3, 3], [2, 4]],
      goals: [{ kind: 'boss', need: 13, by: 'glue' }], board: ['__.....__', '_......._', E, E, E, '..y...b..', 'g..r...o.', '_b.y..g._', '__.o.r.__'],
      sheet: [E, E, E, '....g....', E, E, '..g......', '.......g.', E] }, // three spots down from the start, so it is clear what he does
  },
  {
    // Cuaderno 11 (dev/roadmap-200.md, 13 dic 2026): Marea de cinta, Prisa and Tijeras; its boss, Don Rollo. The name is
    // a placeholder (Mau may change it).
    id: 'tape', name: 'Cinta y prisas', color: '#d97a5b', paper: 'lined', costume: 'scissors',
    levels: [
      // 101 · Marea de cinta: a strip grows one square every 3 pieces; a piece on the square it marks stops it.
      { intro: 'tide', moves: 22, tide: { every: 3, strips: [[8, 3, 2, 'd'], [6, 1, 1, 'r']] }, goals: [{ kind: 'lines', need: 6 }, { kind: 'color', c: 'g', need: 16 }],
        board: [E, E, E, E, E, E, '.bgob.yr.', 'byorg...r', 'yry.....r'] },
      // 102 · Tide and glue.
      { moves: 27, tide: { every: 3, strips: [[1, 1, 1, 'r'], [8, 2, 2, 'd']] }, goals: [{ kind: 'clean', need: 7 }, { kind: 'lines', need: 7 }],
        board: [E, E, E, E, E, E, '.yg.o.y.o', 'gyrgy.bgg', 'yg.y.r...'], sheet: [E, E, E, E, E, '.......g.', 'g..g.g...', '...g...g.', '.......g.'] },
      // 103 · Tide and broches.
      { moves: 28, tide: { every: 3, strips: [[0, 0, 1, 'd'], [8, 8, 1, 'l']] }, goals: [{ kind: 'clip', need: 2 }, { kind: 'lines', need: 6 }],
        board: [E, E, E, '..LL.....', '.....r..L', 'b.y.o...L', '.r..b.y..', 'y..LL..g.', E] },
      // 104 · Prisa: its count drops with every piece; at 0 it is taped.
      { intro: 'rush', moves: 26, goals: [{ kind: 'color', c: 'b', need: 14 }, { kind: 'lines', need: 5 }],
        board: [E, E, E, E, E, E, '..P...P..', 'b.y.b..b.', '.b..o.b.y'] },
      // 105 · Prisa practice.
      { moves: 30, goals: [{ kind: 'lines', need: 6 }, { kind: 'old', need: 1 }],
        board: top([E, E, E, E, E, '.P....P..', 'r..y.P..o', '.g.O..r..', 'y..r.g..b']) },
      // 106 · Tide and Prisa.
      { moves: 30, tide: { every: 3, strips: [[0, 2, 1, 'r'], [8, 6, 1, 'u']] }, goals: [{ kind: 'lines', need: 7 }, { kind: 'color', c: 'r', need: 12 }],
        board: [E, E, E, E, '...P.....', '.r....P..', 'r..r.y..r', '.o.r..b..', 'r.b..r.P.'] },
      // 107 · Tijeras comes in: the gift on the board brings it.
      { intro: 'scissors', giftHelp: 'scissors', moves: 30, stickers: { big: 0.5, painter: 0.15 },
        goals: [{ kind: 'big', need: 2 }, { kind: 'color', c: 'y', need: 12 }],
        board: [E, E, E, '...BB....', '.BBBB....', '.BB......', '.ybrryobo', '..gyryr.g', 'W.o.r.o..'] },
      // 108 · Mix: Prisas, arrows and stars.
      { moves: 30, stickers: { arrow: 0.2, star: 0.2 }, goals: [{ kind: 'star', need: 4 }, { kind: 'lines', need: 7 }],
        board: side([E, E, E, E, E, '.P..S....', 'S...V.P..', '.g.b..S.y', 'P.r..y.b.']) },
      // 109 · Hard.
      { moves: 32, tide: { every: 3, strips: [[0, 1, 1, 'r'], [8, 3, 1, 'l']] }, stickers: { gum: 0.15 }, goals: [{ kind: 'lines', need: 7 }, { kind: 'color', c: 'o', need: 12 }],
        board: [E, E, E, E, E, '..P...P..', 'o..O.o...', '.oP..y.o.', 'b..o..r.o'] },
    ],
    // Don Rollo (Mau, 13 dic 2026): calm, a tide every 5; angry, 2 Prisas every 4; mad, a tide and a Prisa every 4. Two
    // tides of his (4 squares at most) and three of his Prisas at most. Each square of his tide taken off and each of
    // his Prisas taken off before 0 takes 1 off him (by: 'rollo').
    boss: { intro: 'rollo', kind: 'rollo', costume: 'hero', name: 'Don Rollo', color: '#e9cf7f', moves: 42, every: 5, spit: 1, phases: [[5, 1], [4, 2], [4, 1]],
      goals: [{ kind: 'boss', need: 7, by: 'rollo' }], board: ['__.....__', '_......._', E, E, E, '..y...b..', 'g..r.P.o.', '_b.y..g._', '__.o.r.__'] },
  },
  {
    // Cuaderno 12, Cartas y recortes (dev/roadmap-200.md, 13 dic 2026): Entrega postal and Prisa de color (Pedidos was dropped: Mau, 13 dic 2026).
    id: 'mail', name: 'Cartas y recortes', color: '#4fb0c6', paper: 'plain', costume: 'postman',
    levels: [
      // 111 · Entrega postal: each full row moves the cartero up, each full column to the right, to the mailbox.
      { intro: 'mail', moves: 30, goals: [{ kind: 'mail', need: 1 }, { kind: 'color', c: 'o', need: 12 }],
        board: [E, E, E, E, E, E, 'Ao...y.y.', '...r.orgr', '..gobrrb.'], sheet: [E, E, '.x.......', E, E, E, E, E, E] },
      // 112 · Cartero and lines.
      { moves: 26, goals: [{ kind: 'mail', need: 1 }, { kind: 'lines', need: 6 }],
        board: [E, E, E, E, E, E, '.A.r.b..y', 'go.by.rg.', 'r.ryg.bo.'], sheet: [E, E, '...x.....', E, E, E, E, E, E] },
      // 113 · Cartero and glue.
      { moves: 30, goals: [{ kind: 'mail', need: 1 }, { kind: 'clean', need: 4 }],
        board: [E, E, E, E, E, E, 'A.y.Gb..o', '..b.r.gy.', 'ry.gb.o.b'], sheet: [E, E, '.x.......', E, '....g....', '......g..', E, '.....g...', '...g.....'] },
      // 114 · Prisa de color: each counts only with pieces of its color.
      { intro: 'rushColor', moves: 26, goals: [{ kind: 'lines', need: 7 }],
        board: [E, E, E, E, E, E, '.F..r..F.', 'g.b.Fy.o.', '.r.o..b.g'] },
      // 115 · Prisa de color practice.
      { moves: 28, goals: [{ kind: 'color', c: 'b', need: 12 }, { kind: 'lines', need: 6 }],
        board: top([E, E, E, E, E, '..F....F.', 'b.b.F..y.', '.r..b.F..', 'b.g..b.o.']) },
      // 116 · Cartero and Prisas de color.
      { moves: 34, goals: [{ kind: 'mail', need: 1 }, { kind: 'lines', need: 6 }],
        board: [E, E, E, E, E, '.F.....F.', 'A..r.F.y.', '.g.b..r.o', 'r..y.b..g'], sheet: [E, E, '.x.......', E, E, E, E, E, E] },
      // 117 · Pure lines again: a red row is almost there.
      { moves: 32, goals: [{ kind: 'pure', need: 1 }, { kind: 'lines', need: 6 }],
        board: [E, E, E, E, E, E, '..g.b.y..', 'rrrr.rrrr', 'by.go.yb.'] },
      // 118 · Mix: tide and yellow.
      { moves: 26, tide: { every: 3, strips: [[7, 2, 1, 'l']] }, goals: [{ kind: 'lines', need: 7 }, { kind: 'color', c: 'y', need: 14 }],
        board: [E, E, E, E, E, E, 'g..b.o.y.', 'yyyy.yyyy', '.r.gb.r.o'] },
      // 119 · Hard: two carteros and broches.
      { moves: 34, goals: [{ kind: 'mail', need: 2 }, { kind: 'clip', need: 2 }],
        board: [E, E, E, E, E, '....A....', 'A.LL..b.y', 'g.ob.yLL.', 'r.byg.or.'], sheet: [E, '......x..', '.x.......', E, E, E, E, E, E] },
    ],
    // Jefe Ventilador (Mau, 10 dic 2026): blows a row every 3 pieces, then a row or a column, then two every 2, marked the
    // turn before; each line that peels a pipo he moved takes 1 off him. Resistance 7: Normal bot 60% (6: 80%, 8: 30%).
    boss: { intro: 'fan', kind: 'fan', costume: 'hero', name: 'Ventilador', color: '#7fb3d5', moves: 36, every: 3, spit: 1, phases: [[3, 1], [3, 1], [2, 2]],
      goals: [{ kind: 'boss', need: 7, by: 'blown' }], board: [E, E, E, E, E, '..r...b..', '.y..g...o', 'b.o.y.r.g', 'gr..b.yo.'] },
  },
  {
    // Cuaderno 13, Un mundo de color (dev/roadmap-200.md, 13 dic 2026): Holo, Pipo Espejo and Pincel. Mochi with a little
    // rainbow on his head.
    id: 'color', name: 'Un mundo de color', color: '#9b7fe0', paper: 'plain', costume: 'rainbow',
    levels: [
      // 121 · Holo: three on the board and more in the pieces; each adds 2 to every color goal its line holds.
      { intro: 'holo', moves: 24, stickers: { holo: 0.15 }, goals: [{ kind: 'color', c: 'o', need: 16 }, { kind: 'color', c: 'b', need: 16 }],
        board: [E, E, E, E, E, E, '.o.Jb..o.', 'bo.y.ob.J', 'o.b.Jg.yb'] },
      // 122 · Holo and the Camaleón negro.
      { moves: 28, stickers: { holo: 0.15 }, goals: [{ kind: 'color', c: 'y', need: 16 }, { kind: 'lines', need: 7 }],
        board: [E, E, E, E, E, E, '.y.K..y..', 'yK.y.J.K.', 'y.y..yy.b'] },
      // 123 · Holo and painters: one color everywhere.
      { moves: 30, stickers: { holo: 0.12, painter: 0.2 }, goals: [{ kind: 'color', c: 'g', need: 16 }, { kind: 'pure', need: 1 }],
        board: [E, E, E, E, E, E, 'g..r.J.g.', '.gy.g.o.b', 'r.g.b.gJ.'] },
      // 124 · Pipo Espejo: two, with stars and arrows coming in the pieces.
      { intro: 'mirror', moves: 21, stickers: { star: 0.25, arrow: 0.15 }, goals: [{ kind: 'mirror', need: 2 }, { kind: 'color', c: 'b', need: 14 }],
        board: [E, E, E, E, E, E, '..E....b.', 'b.y.g..E.', '.o.b.yb.r'] },
      // 125 · Mirrors and arrows.
      { moves: 26, stickers: { arrow: 0.3, gum: 0.15 }, goals: [{ kind: 'mirror', need: 2 }, { kind: 'lines', need: 7 }],
        board: [E, E, E, E, E, '....E....', '.E.....g.', 'g.yH.o..E', '.r.y.bV.o'] },
      // 126 · Holo and mirrors: a mirror beside a holo copies it.
      { moves: 28, stickers: { holo: 0.15 }, goals: [{ kind: 'mirror', need: 2 }, { kind: 'color', c: 'g', need: 14 }],
        board: top([E, E, E, E, E, '..E...J..', 'g..g.E..g', '.J.g..y.g', 'g.b..g.E.']) },
      // 127 · The gift brings the Pincel: a line of one color.
      { giftHelp: 'brush', moves: 30, goals: [{ kind: 'pure', need: 1 }, { kind: 'color', c: 'r', need: 12 }],
        board: [E, E, E, E, E, E, 'r.rr.W.r.', 'rr.r.rr.b', '.y.rr.r.r'] },
      // 128 · Mix: mirrors, stars and painters.
      { moves: 28, stickers: { star: 0.2, painter: 0.15 }, goals: [{ kind: 'mirror', need: 2 }, { kind: 'star', need: 5 }],
        board: side([E, E, E, E, E, '.S..E....', 'E..S..r.S', '.b.r.E..y', 'r.S..y.b.']) },
      // 129 · Hard.
      { moves: 30, stickers: { holo: 0.12, arrow: 0.15 }, goals: [{ kind: 'mirror', need: 2 }, { kind: 'color', c: 'b', need: 14 }, { kind: 'pure', need: 1 }],
        board: mid([E, E, E, E, '..E....J.', '.J...E...', 'b..b.H..b', '.bE..b.y.', 'y..b..r.b']) },
    ],
    // Jefe Tinta (Mau, 11 dic 2026): inks 2 pipos every 3 turns, then 3 every 3, then 3 every 2, marked the turn before;
    // each ink wiped off takes 1 off him. He starts with two inked, so it is clear what he does. Resistance 12: Normal
    // 76%, Casual 17%.
    boss: { intro: 'tinta', kind: 'tinta', costume: 'hero', name: 'Tinta', color: '#5d5b88', moves: 34, every: 3, spit: 2, phases: [[3, 2], [3, 3], [2, 3]], stickers: { holo: 0.1 },
      goals: [{ kind: 'boss', need: 12, by: 'blot' }], board: ['__.....__', '_......._', E, E, E, '..y...b..', 'g..I...o.', '_b.y..I._', '__.o.r.__'] },
  },
  {
    // Cuaderno 14 (dev/roadmap-200.md, 13 dic 2026): Prisa en cadena, Prisa con premio and Despegador; its boss,
    // Contrarreloj. The name is a placeholder (Mau may change it).
    id: 'clock', name: 'Contra el reloj', color: '#e0736b', paper: 'grid', costume: 'postman',
    levels: [
      // 131 · Prisa en cadena: three together; take the first one off before it starts the chain.
      { intro: 'rushChain', moves: 15, goals: [{ kind: 'color', c: 'b', need: 18 }],
        board: [E, E, E, E, E, E, '..NNN....', 'b.y..g.Nb', 'o.b.r.bN.'] },
      // 132 · Prisa en cadena practice.
      { moves: 26, goals: [{ kind: 'lines', need: 6 }, { kind: 'color', c: 'g', need: 12 }],
        board: top([E, E, E, E, E, '..NN.....', 'g...g.NN.', '.g.y..g..', 'g.b.g..r.']) },
      // 133 · Chains and diurex.
      { moves: 28, goals: [{ kind: 'lines', need: 6 }, { kind: 'old', need: 2 }],
        board: mid([E, E, E, E, E, '.NN...O..', 'O..b.NN..', '.r..y..O.', 'b.g..r..y']) },
      // 134 · Prisa con premio: peel them in time for two more pieces each.
      { intro: 'rushPrize', moves: 15, goals: [{ kind: 'color', c: 'r', need: 16 }],
        board: [E, E, E, E, E, E, '.$...r.$.', 'r.o.$.b.r', '.y.r..g.o'] },
      // 135 · Prisa con premio practice.
      { moves: 20, goals: [{ kind: 'color', c: 'y', need: 16 }, { kind: 'lines', need: 5 }],
        board: side([E, E, E, E, E, E, '.$..y..$.', 'y.y.$.r..', '.b..y.y.y']) },
      // 136 · Chains and prizes.
      { moves: 22, goals: [{ kind: 'lines', need: 7 }],
        board: [E, E, E, E, E, '...$.....', '.NN...$..', 'b..o.NN.y', '.g.r..b..'] },
      // 137 · The gift brings the Despegador: diurex and layers to peel (Normal 84%, Casual 45%).
      { intro: 'peeler', giftHelp: 'peeler', moves: 28, stickers: { layers: 0.2 }, goals: [{ kind: 'old', need: 2 }, { kind: 'color', c: 'o', need: 12 }],
        board: [E, E, E, E, E, '..O...D..', 'o.D.O..o.', '.o..o.O..', 'W..oOD.o.'] },
      // 138 · Mix: Prisas, arrows and stars.
      { moves: 26, stickers: { arrow: 0.2, star: 0.2 }, goals: [{ kind: 'star', need: 4 }, { kind: 'lines', need: 6 }],
        board: top([E, E, E, E, E, '.N..S..$.', 'S.N...V..', '.b..S.r.y', '$.g..y..b']) },
      // 139 · Hard.
      { moves: 28, stickers: { gum: 0.15 }, goals: [{ kind: 'lines', need: 8 }, { kind: 'color', c: 'b', need: 12 }],
        board: mid([E, E, E, E, '..NNN....', '.....$..b', 'b..O..b..', '.b.$..NN.', 'y..b.r..b']) },
    ],
    // Contrarreloj (Mau, 13 dic 2026): puts Prisas en cadena (side by side) and con premio on plain pipos, with counts
    // in steps so they do not all tape at once. Each of his Prisas taken off before 0 takes 1 off him (by: 'clock').
    boss: { intro: 'contrarreloj', kind: 'contrarreloj', costume: 'hero', name: 'Contrarreloj', color: '#f0a5a0', moves: 40, every: 4, spit: 1, phases: [[4, 1], [4, 1], [3, 1]],
      goals: [{ kind: 'boss', need: 8, by: 'clock' }], board: ['__.....__', '_......._', E, E, E, '..y...b..', 'g..NN..o.', '_b.y..g._', '__.o.r.__'] },
  },
  {
    // Cuaderno 15, Todo se mueve (dev/roadmap-200.md): Pipo Acordeón, Pipo Imán and Limpieza profunda; its boss, Sombra.
    // Lime, Mochi with a magnet on his head.
    id: 'move', name: 'Todo se mueve', color: '#42b883', paper: 'plain', costume: 'magnet',
    levels: [
      // 141 · Pipo Acordeón: two, one stretching up and one along its row.
      { intro: 'accordion', moves: 22, goals: [{ kind: 'lines', need: 7 }],
        board: [E, E, E, E, E, E, '..^....b.', 'g.y.o>...', '.b..r.y.g'] },
      // 142 · Accordions and a color: let them grow, each square counts.
      { moves: 15, stickers: { painter: 0.15 }, goals: [{ kind: 'color', c: 'g', need: 21 }],
        board: [E, E, E, E, E, E, '.^.....^.', 'g..y<...o', '.g.b..g.y'] },
      // 143 · A blue column to finish (Repapel went to Cuaderno 19).
      { moves: 17, goals: [{ kind: 'color', c: 'b', need: 16 }, { kind: 'lines', need: 6 }],
        board: [E, E, E, '....b....', '....b....', '..y.b.g..', 'r.o.b.y.g', 'gr..b.oyr', 'yoy.b.gbo'] },
      // 144 · Pipo Imán: it pulls the pipos to it every 2 pieces.
      { intro: 'magnet', moves: 24, goals: [{ kind: 'lines', need: 7 }],
        board: [E, E, E, E, E, '.y.......', '....@....', 'b......g.', '.r..o..y.'] },
      // 145 · Magnets, gum and arrows.
      { moves: 15, stickers: { gum: 0.15, arrow: 0.15 }, goals: [{ kind: 'color', c: 'y', need: 16 }],
        board: [E, E, E, E, E, '..y...b..', '.@.....@.', 'y...o...y', '.b.y.r.o.'] },
      // 146 · Accordions and magnets.
      { moves: 26, goals: [{ kind: 'lines', need: 7 }],
        board: top([E, E, E, E, E, '..^......', '.....@...', 'g.y..r.>.', '.b..@..o.']) },
      // 147 · Limpieza profunda: at most 9 squares taken (Normal 70%).
      { intro: 'tidy', moves: 22, goals: [{ kind: 'tidy', max: 9 }], board: [E, E, E, E, E, E, 'rrgybo.yb', 'gy.rbogyr', 'obyg.rybg'] },
      // 148 · Accordions and Prisas de color (Borrador went to Cuaderno 18).
      { moves: 31, goals: [{ kind: 'lines', need: 8 }],
        board: [E, E, E, E, E, E, '..^..F...', 'F.y..b.>.', '.o.g.r..b'] },
      // 149 · Hard: magnets, an accordion and Prisas en cadena.
      { moves: 29, goals: [{ kind: 'lines', need: 8 }],
        board: [E, E, E, E, E, '.....y...', '..@...^..', 'NN..o..b.', '.r.y..g.o'] },
    ],
    // Jefe Sombra (Mau, 11 dic 2026): the turn before he warns; then he copies the shape of the piece just played, no
    // color, as far from it as he can: every 4 pieces, then 3, then 2 and turned. Each of his pipos that goes takes 1 off him.
    // Resistance 12 (16 at level 89 was too much here): Normal 75%, Casual 37%.
    boss: { intro: 'sombra', kind: 'sombra', costume: 'hero', name: 'Sombra', color: '#7a7299', moves: 32, every: 4, spit: 1, phases: [[4, 1], [3, 1], [2, 1]],
      goals: [{ kind: 'boss', need: 12, by: 'shadow' }], board: [E, E, E, E, E, '...hh....', '.y...b.g.', 'b..o..r..', '.g.y.b..o'] },
  },
  {
    // Cuaderno 16, Recortar y doblar (dev/roadmap-200.md): Papel enrollado, Papel perforado and Descubrir la lámina; its
    // boss, Don Pliegue. Mustard, Mochi with scissors on his head. (Colección and Jefe Nube wait for Cuaderno 17.)
    id: 'cut', name: 'Recortar y doblar', color: '#d99a2b', paper: 'plain', costume: 'scissors',
    levels: [
      // 151 · Papel enrollado: the right three columns are rolled up; three lines open them, with a gift inside.
      { intro: 'fold', fold: 3, moves: 21, goals: [{ kind: 'lines', need: 7 }],
        board: [E, E, E, E, '.......W.', E, '.y..b.r..', 'b.o..g.y.', '.r.g..b.o'],
        sheet: ['......fff', '......fff', '......fff', '......fff', '......fff', '......fff', '......fff', '......fff', '......fff'] },
      // 152 · a roll over the top rows, with pipos inside.
      { fold: 4, moves: 14, goals: [{ kind: 'color', c: 'o', need: 16 }],
        board: ['o..o..o..', '.o..o..o.', E, E, E, E, 'o.y..b.o.', '.g.o.r..b', 'b.o.g..o.'],
        sheet: ['fffffffff', 'fffffffff', 'fffffffff'] },
      // 153 · two rolls, and taped pipos in the way.
      { fold: [2, 4], moves: 22, goals: [{ kind: 'lines', need: 7 }, { kind: 'color', c: 'g', need: 12 }],
        board: [E, E, E, E, E, E, '..y..g...', 'gOy.g..O.', '.y..gOy.g'],
        sheet: ['fff......', 'fff......', 'fff......', '......fff', '......fff', '......fff'] },
      // 154 · Papel perforado: fill row 6 and the bottom three rows go, taped pipos and all.
      { intro: 'perf', perf: { k: 'row', i: 6, side: 1 }, moves: 14, goals: [{ kind: 'color', c: 'r', need: 22 }],
        board: [E, E, E, E, E, '..r...b..', 'r.b..r...', 'OrD.rOy.r', 'rOy.Dr.Or'] },
      // 155 · a perforated column on the left, crates and layers on it.
      { perf: { k: 'col', i: 2, side: -1 }, moves: 20, goals: [{ kind: 'lines', need: 7 }, { kind: 'color', c: 'b', need: 12 }],
        board: [E, E, E, 'bX.......', 'D.b......', '.bX..b...', 'Xb...r.b.', 'bD..g.o..', 'X.b.y..b.'] },
      // 156 · a roll on top, a perforation below.
      { fold: 3, perf: { k: 'row', i: 7, side: 1 }, moves: 16, goals: [{ kind: 'color', c: 'g', need: 24 }],
        board: ['g.g.g.g.g', E, E, E, E, '..g...o..', '.y..g..b.', 'gO.Dg.Og.', 'Og.gOD.gO'],
        sheet: ['fffffffff', 'fffffffff'] },
      // 157 · Descubrir la lámina: a fish under the bottom rows.
      { intro: 'plate', picture: 'fish', moves: 27, goals: [{ kind: 'plate' }],
        board: [E, E, E, E, E, E, '.r..b..g.', 'bo.yrb.g.', 'g.borby.y'], sheet: [E, E, E, E, E, E, E, 'llll.....', 'llll.....'] },
      // 158 · Mix: the picture, a mirror and stars: a whale, under a dome.
      { picture: 'whale', moves: 25, stickers: { star: 0.3, holo: 0.12 }, goals: [{ kind: 'plate' }, { kind: 'mirror', need: 1 }],
        board: [E, E, E, E, E, '.....bg..', '.E...yr.o', 'b..o.go.E', '.gy.r.yb.'], sheet: [E, E, E, E, E, E, E, '....lll..', '...lllll.'] },
      // 159 · Hard: a little house under a roll, and a perforated column.
      { picture: 'house', fold: 3, perf: { k: 'col', i: 7, side: 1 }, moves: 28, goals: [{ kind: 'plate' }, { kind: 'color', c: 'g', need: 14 }],
        board: [E, E, E, E, E, E, '.b.y..o.g', 'g.r.og.bg', '.yo.bg.rO'], sheet: ['ffff.....', 'ffff.....', E, E, E, '..l......', '.lll.....', '.lll.....', '.lll.....'] },
    ],
    // Don Pliegue (Mau, 13 dic 2026): rolls up a corner of the board (two lines unroll it) and perforates an edge, one of
    // each at once and three perforations in the whole fight. A roll won back takes 2 off him, a perforation torn off 3
    // (by: 'pliegue'). Resistance 10, 42 pieces: Normal 81%, Casual 22% (with 12, 69%).
    boss: { intro: 'pliegue', kind: 'pliegue', costume: 'hero', name: 'Don Pliegue', color: '#d9a84e', moves: 42, every: 4, spit: 1, phases: [[4, 1], [4, 1], [3, 1]],
      goals: [{ kind: 'boss', need: 10, by: 'pliegue' }], board: [E, E, E, E, E, '..b...y..', 'y.o.b..g.', '.g.r..o.b', 'b..y.g..r'] },
  },
  {
    // Cuaderno 17, Entre luces e hilos (dev/roadmap-200.md, Mau 13 dic 2026): Costura, Lamparita and Colección; its boss,
    // Jefe Nube. Lilac pink, Mochi as an artist.
    id: 'sew', name: 'Entre luces e hilos', color: '#c77dba', paper: 'plain', costume: 'artist',
    levels: [
      // 161 · Costura: a seam down the middle; each row cuts its stitch.
      { intro: 'seam', seams: [[3, 0, 'v', 9]], moves: 22, goals: [{ kind: 'lines', need: 6 }],
        board: [E, E, E, E, E, '..r..b...', 'g..y.....', '.b.....o.', 'r..g..y.b'] },
      // 162 · two seams in a cross.
      { seams: [[4, 0, 'v', 9], [0, 4, 'h', 9]], moves: 19, goals: [{ kind: 'color', c: 'g', need: 18 }],
        board: [E, E, E, E, E, '.g...g...', 'g.y..b.g.', '.b..g..r.', 'y.g.r..g.'] },
      // 163 · seams and arrows.
      { seams: [[2, 2, 'v', 5], [6, 2, 'v', 5]], moves: 26, stickers: { arrow: 0.15 }, goals: [{ kind: 'lines', need: 7 }],
        board: [E, E, E, E, E, '..H......', '.o..b..y.', 'r..g..V..', '.b..y.o.r'] },
      // 164 · Lamparita: two lamps; light them with a line near them and their neighbors count twice.
      { intro: 'lamp', moves: 18, goals: [{ kind: 'color', c: 'y', need: 26 }],
        board: [E, E, E, E, E, '.y.....y.', 'y*y...y*.', '.y..b..y.', 'r.yy.oy.g'] },
      // 165 · three lamps and two colors.
      { moves: 22, goals: [{ kind: 'color', c: 'b', need: 16 }, { kind: 'color', c: 'r', need: 12 }],
        board: [E, E, E, E, '..b......', '.b*b..r..', '..b..r*r.', 'b.*.r.r..', '.b.b..rb.'] },
      // 166 · lamps on both sides of a seam.
      { seams: [[4, 2, 'v', 7]], moves: 20, goals: [{ kind: 'color', c: 'o', need: 24 }],
        board: [E, E, E, E, E, '.o.....o.', 'o*o...o*o', '.o..g..o.', 'b.o.y.o.r'] },
      // 167 · Colección: two reds and two blues in one move, three times.
      { intro: 'set', moves: 24, goals: [{ kind: 'set', set: { r: 2, b: 2 }, need: 3 }],
        board: [E, E, E, E, E, E, '.r..b..r.', 'b.r.y.b..', '.o.b.r.g.'] },
      // 168 · Mix: sets, a lamp and gum.
      { moves: 27, stickers: { gum: 0.15 }, goals: [{ kind: 'set', set: { o: 2, g: 2, y: 1 }, need: 3 }],
        board: [E, E, E, E, E, E, 'o..g*.y..', '.g.o.y.go', 'g.o..o.y.'] },
      // 169 · Hard: seams, lamps and a set.
      { seams: [[3, 3, 'v', 6], [5, 3, 'v', 6]], moves: 29, goals: [{ kind: 'set', set: { r: 2, b: 2 }, need: 2 }, { kind: 'color', c: 'y', need: 16 }],
        board: [E, E, E, E, E, E, 'y.r*.b.y.', '.b.yr..r.', 'r.y.b.y*b'] },
    ],
    // Jefe Nube (Mau, 11 dic 2026): the turn before he marks where; then a cloud (2×2, then 3×2 or 2×3, then 3×3) over
    // where the player builds: nothing goes on its empty squares. A line or an arrow through it blows it away (each
    // square hurts him); alone it goes in 4 pieces. One at a time.
    // Resistance 14, 22 pieces: Normal 76%, Casual 37% (at level 99).
    boss: { intro: 'nube', kind: 'nube', costume: 'hero', name: 'Nube', color: '#9fb4d8', moves: 22, every: 4, spit: 1, phases: [[4, 1], [3, 1], [3, 1]], stickers: { arrow: 0.3 },
      goals: [{ kind: 'boss', need: 14, by: 'cloud' }], board: [E, E, E, E, E, '..b...y..', 'y.o.b..g.', '.g.r..o.b', 'b..y.g..r'] },
  },
  {
    // Cuaderno 18, Borrón y cuenta nueva (dev/roadmap-200.md, Mau 13 dic 2026): Pipo Limpiador, Papel transparente and
    // Borrador; its boss, Don Cristal. Leaf green, Mochi with a sponge on his head.
    id: 'scrub', name: 'Borrón y cuenta nueva', color: '#7fbf4d', paper: 'plain', costume: 'sponge',
    levels: [
      // 171 · Pipo Limpiador: stains round two of them; each one cleans its square and its eight neighbors.
      { intro: 'sponge', moves: 20, stickers: { sponge: 0.12 }, goals: [{ kind: 'clean', need: 10 }],
        board: [E, E, E, E, E, E, '.%.....%.', 'b..y.r..g', '.o..g..y.'],
        sheet: [E, E, E, E, '..n......', 'nn...n.nn', 'n.n...n.n', 'nnn.n.nnn', E] },
      // 172 · Limpiadores and carbon paper: prints of every color.
      { moves: 24, stickers: { sponge: 0.15 }, goals: [{ kind: 'clean', need: 8 }, { kind: 'color', c: 'r', need: 10 }],
        board: [E, E, E, E, E, '....%....', '.r..b..r.', 'y.%...%.o', '.g.r.y.b.'],
        sheet: [E, E, E, '...ccc...', '..cnnnc..', '.n.....n.', '.c..n..c.', '..n...n..', E] },
      // 173 · Limpiadores and glue spots.
      { moves: 26, stickers: { sponge: 0.15 }, goals: [{ kind: 'clean', need: 7 }, { kind: 'lines', need: 5 }],
        board: [E, E, E, E, E, E, '.%..G..%.', 'G.y...b.G', '.b.G.G.y.'],
        sheet: [E, E, E, E, '.g.....g.', 'g.g...g.g', E, E, E] },
      // 174 · Papel transparente: clear pipos; a line beside them makes them solid.
      { intro: 'glass', moves: 22, goals: [{ kind: 'lines', need: 6 }],
        board: [E, E, E, E, E, '.~.....~.', '..b.~.y..', 'g..r..o.b', '.y..b..r.'] },
      // 175 · clear pipos and a color.
      { moves: 19, goals: [{ kind: 'color', c: 'b', need: 21 }],
        board: [E, E, E, E, '..~...~..', '.b..b..b.', '~..b.b..~', 'b.y...o.b', '.b..b..b.'] },
      // 176 · clear pipos on stains, and Limpiadores.
      { moves: 24, stickers: { sponge: 0.12 }, goals: [{ kind: 'clean', need: 8 }, { kind: 'lines', need: 5 }],
        board: [E, E, E, E, E, '.~..%..~.', '..~...~..', 'r..y.g..b', '.o.~.~.y.'],
        sheet: [E, E, E, E, '.n.....n.', 'nn..n..nn', '..n...n..', '...n.n...', E] },
      // 177 · Borrador: the gift on the board brings it; clear pipos to finish.
      { intro: 'eraser', giftHelp: 'eraser', moves: 24, goals: [{ kind: 'lines', need: 6 }],
        board: [E, E, E, E, E, E, '..~...~..', 'y.b.~.r.g', '.o.gWr..b'] },
      // 178 · Mix: clear pipos, stains and gum.
      { moves: 24, stickers: { sponge: 0.12, gum: 0.12 }, goals: [{ kind: 'clean', need: 8 }, { kind: 'color', c: 'y', need: 16 }],
        board: [E, E, E, E, E, '.~.....~.', '..y.%.y..', 'y.~...~.y', '.b.y.y.o.'],
        sheet: [E, E, E, E, 'n.n...n.n', '.n.....n.', '...ncn...', '..c...c..', E] },
      // 179 · Hard: clear pipos, glue and prints.
      { moves: 28, stickers: { sponge: 0.15 }, goals: [{ kind: 'lines', need: 7 }, { kind: 'clean', need: 6 }],
        board: [E, E, E, E, '...~.~...', '.~.....~.', 'G..y%r..G', '.b~...~o.', 'r..G.G..y'],
        sheet: [E, E, E, '..n...n..', 'n.......n', '.c.....c.', '..c...c..', E, E] },
    ],
    // Don Cristal (Mau, 13 dic 2026): the exam of Pipo Limpiador and Papel transparente. Calm he turns pipos clear,
    // angry he stains the paper where the player builds, mad both; four of each of his at most. Each clear pipo of his
    // made solid and each stain of his cleaned takes 1 off him (by: 'cristal'). Every 4 trays a piece brings a Limpiador.
    boss: { intro: 'cristal', kind: 'cristal', costume: 'hero', name: 'Don Cristal', color: '#8fc9e0', moves: 40, every: 4, spit: 2, phases: [[4, 2], [4, 2], [3, 2]],
      goals: [{ kind: 'boss', need: 12, by: 'cristal' }], board: [E, E, E, E, E, '..b...y..', 'y.~.b..g.', '.g.r..~.b', 'b..y.g..r'],
      sheet: [E, E, E, E, E, '.......n.', 'n........', E, E] },
  },
  {
    // Cuaderno 19, Papel de precisión (dev/roadmap-200.md, Mau 13 dic 2026): Papel cuadriculado, Papel encerado and
    // Repapel; its boss, Don Compás. Sky blue on grid paper, Mochi with a ruler on his head.
    id: 'precise', name: 'Papel de precisión', color: '#5fb3e3', paper: 'grid', costume: 'ruler',
    levels: [
      // 181 · Papel cuadriculado: fill its four squares and they go, no line needed.
      { intro: 'quad', moves: 18, goals: [{ kind: 'color', c: 'g', need: 20 }],
        board: [E, E, E, E, E, '.g.....g.', 'g..y.b..g', '.b..g..y.', 'g.r...o.g'],
        sheet: [E, 'qq....qq.', 'qq....qq.', '...qq....', '...qq....', E, E, E, E] },
      // 182 · regions next to lines: both at once.
      { moves: 24, goals: [{ kind: 'lines', need: 6 }, { kind: 'color', c: 'r', need: 12 }],
        board: [E, E, E, E, E, '..r...r..', '.r..y..b.', 'r..b.r..o', '.y.r..g.r'],
        sheet: [E, E, '.qq..qq..', '.qq..qq..', E, E, E, E, E] },
      // 183 · regions and gum.
      { moves: 18, stickers: { gum: 0.2 }, goals: [{ kind: 'color', c: 'y', need: 22 }],
        board: [E, E, E, E, '.y.....y.', 'y..b.o..y', '.y..g..y.', 'r.y...y.b', '.o.y.y.g.'],
        sheet: ['qq.....qq', 'qq.....qq', '...qq....', '...qq....', E, E, E, E, E] },
      // 184 · Papel encerado: what lands on the wax slides the way it shows.
      { intro: 'wax', wax: [[0, 2, 9, 2, 'd']], moves: 19, goals: [{ kind: 'lines', need: 6 }],
        board: [E, E, E, E, E, '..b...y..', 'g..r..o.b', '.y..g..r.', 'r.o...g.y'] },
      // 185 · wax that slides sideways into a colored column.
      { wax: [[0, 4, 4, 1, 'r'], [5, 6, 4, 1, 'l']], moves: 18, goals: [{ kind: 'color', c: 'o', need: 22 }],
        board: [E, E, E, E, '....o....', '....o....', '..y.o.b..', 'b...o...g', '.r..o..y.'] },
      // 186 · wax and grid paper.
      { wax: [[0, 1, 4, 2, 'd'], [5, 1, 4, 2, 'd']], moves: 26, goals: [{ kind: 'lines', need: 7 }],
        board: [E, E, E, E, E, '.b.....g.', 'y..o.r..b', '.g.....y.', 'b.y.o.g.r'],
        sheet: [E, E, E, E, 'qq.....qq', 'qq.....qq', E, E, E] },
      // 187 · Repapel: the gift on the board brings it.
      { intro: 'repaper', giftHelp: 'repaper', moves: 17, goals: [{ kind: 'color', c: 'b', need: 16 }, { kind: 'lines', need: 6 }],
        board: [E, E, E, '....b....', '....b....', '..y.b.g..', 'r.o.b.y.g', 'gr..b.oyr', 'yoW.b.gbo'],
        sheet: [E, '.qq...qq.', '.qq...qq.', E, E, E, E, E, E] },
      // 188 · Mix: wax, grid paper and arrows.
      { wax: [[2, 0, 5, 2, 'u']], moves: 24, stickers: { arrow: 0.15 }, goals: [{ kind: 'color', c: 'g', need: 16 }, { kind: 'lines', need: 5 }],
        board: [E, E, E, E, E, '.g..H..g.', 'b..g.g..y', '.g.....g.', 'g.r.V.o.g'],
        sheet: [E, E, E, 'qq.....qq', 'qq.....qq', E, E, E, E] },
      // 189 · Hard: wax both ways and grid paper.
      { wax: [[0, 0, 4, 3, 'l'], [5, 0, 4, 3, 'r']], moves: 30, goals: [{ kind: 'lines', need: 8 }],
        board: [E, E, E, E, E, '..o...b..', 'y..r.g..o', '.b.y...r.', 'g..o.b..y'],
        sheet: [E, E, E, '...qq....', '...qq....', E, E, E, E] },
    ],
    // Don Compás (Mau, 13 dic 2026): the exam of Papel cuadriculado and Papel encerado. Strips of wax where the player
    // builds (3 squares, then 4), three of his at most; a line across one scrapes it off (2). Grid paper on his board.
    boss: { intro: 'compas', kind: 'compas', costume: 'hero', name: 'Don Compás', color: '#7ab8c9', moves: 38, every: 4, spit: 1, phases: [[4, 1], [4, 1], [3, 2]],
      goals: [{ kind: 'boss', need: 14, by: 'compas' }], board: [E, E, E, E, E, '..b...y..', 'y.o.b..g.', '.g.r..o.b', 'b..y.g..r'],
      sheet: [E, 'qq.....qq', 'qq.....qq', E, '...qq....', '...qq....', E, E, E] },
  },
  {
    // Cuaderno 20, La obra maestra (dev/roadmap-200.md, Mau 13 dic 2026): Papel magnético, Pipo Director and Calcar; the
    // last boss, Maestro Pipo, in five acts. Crimson on starry paper, Mochi with a crown.
    id: 'master', name: 'La obra maestra', color: '#c9566e', paper: 'stars', costume: 'crown',
    levels: [
      // 191 · Papel magnético: blue squares pull the blue pipos of their row and column, one square per piece.
      { intro: 'pad', moves: 18, goals: [{ kind: 'color', c: 'b', need: 22 }],
        board: [E, E, E, E, '.b.....b.', '...y.r...', 'b.......b', '..g...o..', '.b..b..b.'],
        sheet: [E, E, E, E, E, E, '...B.B...', E, E] },
      // 192 · two colors pulling two ways.
      { moves: 26, goals: [{ kind: 'color', c: 'r', need: 14 }, { kind: 'color', c: 'g', need: 14 }],
        board: [E, E, E, E, 'r.......g', '.r..b..g.', '..y...o..', 'r.......g', '.g.r.g.r.'],
        sheet: [E, E, E, E, E, '....R....', E, '....G....', E] },
      // 193 · pads and lines: let them fill your rows.
      { moves: 26, goals: [{ kind: 'lines', need: 7 }],
        board: [E, E, E, E, E, '.y.....y.', 'y..b.o..y', '.o..g..b.', 'r.y...y.g'],
        sheet: [E, E, E, E, '..Y...Y..', E, E, E, E] },
      // 194 · Pipo Director: it reaches the two nearest special pipos of its row or column.
      { intro: 'director', moves: 21, goals: [{ kind: 'lines', need: 6 }],
        board: [E, E, E, E, E, '...O.....', '.D.....O.', 'O..!..y..', '.b..r..g.'] },
      // 195 · Directors, arrows and gum.
      { moves: 19, stickers: { gum: 0.12, arrow: 0.12 }, goals: [{ kind: 'color', c: 'y', need: 24 }],
        board: [E, E, E, E, E, '..y..H...', 'y..!...y.', '.V..y..!.', 'y.b.y.o.y'] },
      // 196 · Directors and pads.
      { moves: 24, goals: [{ kind: 'lines', need: 6 }, { kind: 'color', c: 'b', need: 12 }],
        board: [E, E, E, E, E, '.D..!..D.', 'b..o...b.', '.b..g..b.', 'r.b...b.y'],
        sheet: [E, E, E, E, '....B....', E, E, E, E] },
      // 197 · Calcar: cover the whole figure at once.
      { intro: 'trace', moves: 12, goals: [{ kind: 'trace' }],
        board: [E, E, E, E, E, E, E, '.r.....b.', 'y..g.o..r'],
        sheet: [E, '..ttttt..', '..t...t..', '..ttttt..', E, E, E, E, E] },
      // 198 · Calcar and pads: let them fill the figure.
      { moves: 22, goals: [{ kind: 'trace' }, { kind: 'color', c: 'o', need: 10 }],
        board: [E, E, E, E, E, E, 'o.......o', '.y..o..b.', 'o.g...r.o'],
        sheet: [E, '...ttt...', '..tt.tt..', '...ttt...', E, 'O.......O', E, E, E] },
      // 199 · Hard: a Director, pads and a figure.
      { moves: 30, goals: [{ kind: 'trace' }, { kind: 'lines', need: 6 }],
        board: [E, E, E, E, E, '..O...O..', '.b..!..y.', 'g..r...b.', '.y.b.g..r'],
        sheet: ['.tttt....', '.t..t....', '.tttt....', E, '.......G.', E, E, E, E] },
    ],
    // Maestro Pipo (Mau, 13 dic 2026): the exam of the whole game in five acts (MAESTRO in engine.js): Capitas's layers
    // and tape, Pegamento's glue, Contrarreloj's Prisas, Tinta's ink and Don Cristal's clear pipos and stains;
    // in the last act his figure appears on the paper, and covering it whole at once is the final blow.
    boss: { intro: 'maestro', kind: 'maestro', costume: 'hero', name: 'Maestro Pipo', color: '#b08cd9', moves: 44, every: 4, spit: 1, phases: [[4, 1], [4, 1], [3, 2]],
      goals: [{ kind: 'boss', need: 10, by: 'maestro' }], board: [E, E, E, E, E, '..b...y..', 'y.o.b..g.', '.g.r..o.b', 'b..y.g..r'] },
  },
];

// Level list of a book in play order: its levels, then the boss.
export const bookLevels = book => [...book.levels, { ...book.boss, isBoss: true, boss: { kind: book.boss.kind, every: book.boss.every, spit: book.boss.spit, phases: book.boss.phases } }];
