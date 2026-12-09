// Level data. A book is a world: its levels, then its boss.
// board: up to 9 rows of 9 (see levelState tokens; '_' is a hole outside the shape, missing rows are holes).
// moves: pieces available. stickers: chances for special pieces.
// intro: mechanic explained with a card the first time it shows up (its card is in catalog.js).
// roll: tape pipos on the roll (one drops after every piece). strips: masking tape
// sticks itself on every that many pieces. paper: the notebook's paper (board and cover).
// From the level that brings in the gifts on, a few pieces come with one (gift.params.chance in catalog.js) unless the level says otherwise.
const E = '.........';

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
  {
    id: 'lined', name: 'Rayas', color: '#3a86ff', paper: 'lined', costume: 'wizard',
    levels: [
      { intro: 'color', moves: 22, goals: [{ kind: 'color', c: 'r', need: 10 }],
        board: [E, E, E, E, E, E, 'gb.yo..b.', 'yob..gy.r', 'b.gyo.bgy'] },
      // Lines: every full row or column counts.
      { intro: 'lines', moves: 20, goals: [{ kind: 'lines', need: 6 }],
        board: [E, E, E, E, E, E, 'ry.gb.oy.', '.bo.yr.gb', 'go.br.y.o'] },
      { intro: 'tab', moves: 24, goals: [{ kind: 'tab', row: 2, side: 'L', c: 'r', need: 4 }, { kind: 'tab', col: 7, side: 'B', c: 'b', need: 4 }],
        board: [E, E, 'r.r..o...', E, E, '..b..g.b.', E, E, E] },
      { intro: 'old', moves: 30, goals: [{ kind: 'old', need: 3 }],
        board: [E, E, E, E, E, '.yO.b.O..', '..g...r..', 'bO.yoOg..', 'go.y..b.r'] },
      { intro: 'layers', moves: 24, stickers: { layers: 0.3 }, goals: [{ kind: 'color', c: 'b', need: 16 }],
        board: [E, E, E, E, E, '...DD....', '..D..D...', 'yg.b..or.', 'b.or.gy.y'] },
      // Crates: one is empty.
      { intro: 'rescue', moves: 28, crates: ['y', '.', 'g'], goals: [{ kind: 'rescue', need: 2 }],
        board: [E, E, E, E, E, '.gX.y.X..', '..b...o..', 'rX.gy.b..', 'gy.o.b.ry'] },
      { intro: 'gum', moves: 24, stickers: { gum: 0.3 }, goals: [{ kind: 'color', c: 'g', need: 20 }],
        board: [E, E, E, E, E, E, '..g..g...', '.ggy.og.g', 'g.b..gygb'] },
      // Gifts: a line that takes one gives a help.
      { intro: 'gift', moves: 24, goals: [{ kind: 'color', c: 'o', need: 14 }],
        board: [E, E, E, E, E, E, 'o.W..o.y.', '.yo.b..o.', 'ob.o..goW'] },
      // A heart: its top row has two halves.
      { intro: 'shape', moves: 28, stickers: { layers: 0.15 }, goals: [{ kind: 'old', need: 2 }, { kind: 'tab', row: 3, side: 'L', c: 'y', need: 4 }],
        board: ['_..___.._', E, '..O...O..', 'y..y..y..', '_b.g..o._', '__bg.yo__', '___r.y___', '____.____'] },
      { moves: 28, crates: ['O', 'r'], stickers: { layers: 0.15, gum: 0.15 }, goals: [{ kind: 'rescue', need: 2 }, { kind: 'color', c: 'y', need: 12 }],
        board: [E, '..X......', E, E, '.....X...', '..D..D...', 'y.oy.b.g.', '.gy.ry.oy', 'b..y..r..'] },
    ],
    boss: { intro: 'boss', costume: 'hero', name: 'Grumo', color: '#b7aab5', moves: 34, every: 3, spit: 2, stickers: { layers: 0.15, gum: 0.15 },
      goals: [{ kind: 'boss', need: 80 }], board: ['__.....__', '_......._', E, E, E, '....O....', 'g..y.b...', '_r..o..y_', '__.....__'] },
  },
  {
    id: 'grid', name: 'Cuadros', color: '#2ec4b6', paper: 'grid', costume: 'cowboy',
    levels: [
      // Stars: on the board and inside the pieces.
      { intro: 'star', moves: 22, stickers: { star: 0.35 }, goals: [{ kind: 'star', need: 6 }],
        board: [E, E, E, E, E, E, '.S...S...', 'yo.b.g.r.', 'b.S.oy.gS'] },
      // Arrows take their row or column.
      { intro: 'arrow', moves: 22, stickers: { arrow: 0.3 }, goals: [{ kind: 'color', c: 'b', need: 16 }],
        board: [E, E, E, E, E, '...H.....', 'g.o..r.y.', '.r.yV.b..', 'yb.o.g.rb'] },
      // The roll drops a tape pipo after every piece.
      { intro: 'roll', moves: 24, roll: 4, goals: [{ kind: 'tape', need: 4 }],
        board: [E, E, E, E, E, E, 'r..g..y..', '.b..o..g.', 'y.r..b..o'] },
      // Pure lines: rows of one color, almost full.
      { intro: 'pure', moves: 22, goals: [{ kind: 'pure', need: 2 }],
        board: [E, E, E, E, E, 'yyyy.yyyy', 'bbbb.bbbb', 'rrrrrr.rr', 'gg.gggggg'] },
      // A house with a door.
      { moves: 28, crates: ['g', 'D', '.'], stickers: { arrow: 0.3 }, goals: [{ kind: 'rescue', need: 3 }],
        board: ['____.____', '___...___', '__.X...__', '_......._', '..X......', '_o.y..g._', '_X.b_H.._', '_gy_.ob._'] },
      // Combo: lines one after another, with no more than 2 pieces between them.
      { intro: 'combo', moves: 26, goals: [{ kind: 'combo', need: 4 }],
        board: [E, E, E, E, 'yb.oyrg.b', 'r.gbyo.gr', 'go.rb.yoy', 'b.yg.rgb.', 'oryb.go.r'] },
      // A star with short tips.
      { moves: 28, stickers: { star: 0.3, layers: 0.15 }, goals: [{ kind: 'star', need: 8 }],
        board: ['____.____', '___...___', '..DD.S...', '_.S..S.D_', '__yg.b.__', '_or._.gy_', '_b.___.y_'] },
      { moves: 28, roll: 6, stickers: { arrow: 0.2 }, goals: [{ kind: 'tape', need: 6 }, { kind: 'color', c: 'r', need: 12 }],
        board: [E, E, E, E, E, E, '..r..r...', '.yV.o.g.r', 'r.b..H.y.'] },
    ],
    // Urraca (Mau, 8 dic 2026): steals a pipo from the fullest row every 2 turns.
    boss: { intro: 'urraca', kind: 'urraca', costume: 'hero', name: 'Urraca', color: '#4a4a68', moves: 40, every: [3, 5], spit: 1, stickers: { arrow: 0.2, star: 0.1 },
      goals: [{ kind: 'boss', need: 100 }], board: ['__.....__', '_......._', E, E, E, '...H.....', 'g..y.b.r.', '_r..o..y_', '__.....__'] },
  },
  {
    id: 'dots', name: 'Puntos', color: '#ff8fab', paper: 'dots', costume: 'artist',
    levels: [
      // Grandotes: two on the board, two to clear; more come as 2×2 pieces (Mau: waiting for the 2×2 piece lost the level).
      { intro: 'big', moves: 26, stickers: { big: 0.5 }, goals: [{ kind: 'big', need: 2 }],
        board: [E, E, E, E, E, '.BB...BB.', '.BB...BB.', 'y..g.r..o', 'b.o..y.g.'] },
      // The painter paints its eight neighbors when it is put down.
      { intro: 'painter', moves: 24, stickers: { painter: 0.35 }, goals: [{ kind: 'color', c: 'b', need: 18 }],
        board: [E, E, E, E, E, E, 'r.y..g.o.', '.g.ro.y.r', 'y.o.g..r.'] },
      // Rush: their counts (3 to 9) run down; at 0 they are taped.
      { intro: 'rush', moves: 24, goals: [{ kind: 'color', c: 'y', need: 14 }],
        board: [E, E, E, E, '....P....', E, '.P.y...P.', 'y.g..o.y.', '.b.y.r..y'] },
      // Masking tape sticks itself on every 6 pieces.
      { intro: 'strip', moves: 26, strips: 6, goals: [{ kind: 'lines', need: 7 }],
        board: [E, E, E, E, E, E, 'g..b..o..', '.r..y..g.', 'o.b..g..r'] },
      // Mom: a baby every 2 pieces; peel her and they all go.
      { intro: 'mom', moves: 26, goals: [{ kind: 'mom', need: 2 }],
        board: [E, E, '..M......', E, E, E, '......M..', 'g.y..b.o.', '.r..g..y.'] },
      // A painter next to a mom paints her babies too.
      { moves: 28, stickers: { painter: 0.3 }, goals: [{ kind: 'mom', need: 2 }, { kind: 'color', c: 'g', need: 14 }],
        board: [E, '.M.......', E, E, '.....P...', E, '...M.....', 'y.o..r.b.', '.b..y..o.'] },
      // Grandotes, gum and rush. Both grandotes on the board, down by the pipos (Mau: waiting for the 2×2 piece lost it).
      { moves: 30, stickers: { big: 0.4, gum: 0.2 }, goals: [{ kind: 'big', need: 2 }, { kind: 'color', c: 'r', need: 12 }],
        board: [E, E, E, '.....P...', '.BB...BB.', '.BB...BB.', 'r..g.y..r', '.o.r..b.g', 'g.y..r.o.'] },
      // Mom, arrows and masking tape.
      { moves: 30, strips: 7, stickers: { arrow: 0.25 }, goals: [{ kind: 'mom', need: 2 }, { kind: 'lines', need: 6 }],
        board: [E, '......M..', E, E, '.M.......', '....H....', 'b..y.g..o', '.g..o..r.', 'y.r..b.g.'] },
    ],
    // Cucú (Mau, 8 dic 2026): a row of masking tape from below every 6 turns, then 5, 4, down to 3.
    boss: { intro: 'cucu', kind: 'cucu', costume: 'hero', name: 'Cucú', color: '#ff9f1c', moves: 36, every: 6, min: 3, spit: 0, stickers: { painter: 0.15, big: 0.2 },
      goals: [{ kind: 'boss', need: 110 }], board: ['__.....__', '_......._', E, E, E, '....M....', 'g..y.b.r.', '_r..o..y_', '__.....__'] },
  },
];

// Level list of a book in play order: its levels, then the boss.
export const bookLevels = book => [...book.levels, { ...book.boss, isBoss: true, boss: { kind: book.boss.kind, every: book.boss.every, spit: book.boss.spit, min: book.boss.min } }];
