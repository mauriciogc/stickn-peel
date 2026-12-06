// Level data. A book is a world; each page of its album holds 8 levels plus the boss.
// board: up to 9 rows of 9 (see levelState tokens; '_' is a hole outside the shape, missing rows are holes).
// moves: pieces available. stickers: chances for special pieces.
// intro: mechanic explained with a card the first time it shows up (see INTROS in main.js).
// roll: star stickers on the roll (one drops after every piece). paper: the notebook's paper (board and cover).
const E = '.........';

// Shaped boards: daily challenge, the Shapes collection, bosses and a few levels.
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

// Shapes collection, in unlock order. Each one is won by peeling lines inside the shape.
export const FIGURES = [
  { id: 'heart', name: 'Corazón', moves: 20, lines: 6 },
  { id: 'star', name: 'Estrella', moves: 20, lines: 6 },
  { id: 'mushroom', name: 'Hongo', moves: 22, lines: 7 },
  { id: 'house', name: 'Casa', moves: 22, lines: 7 },
  { id: 'tree', name: 'Árbol', moves: 22, lines: 7 },
  { id: 'fish', name: 'Pez', moves: 24, lines: 8 },
  { id: 'cat', name: 'Gato', moves: 24, lines: 8 },
  { id: 'gem', name: 'Diamante', moves: 24, lines: 8 },
  { id: 'mochi', name: 'Mochi', moves: 26, lines: 9 },
];
export const figureLevel = f => ({ moves: f.moves, goals: [{ kind: 'lines', need: f.lines }], board: SHAPES[f.id], shape: f.id });

// Daily challenge: one shape per day, the same for everybody that day (the date picks it).
export const dayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export function dailyLevel(d = new Date()) {
  const n = Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5);
  const f = FIGURES[n % FIGURES.length];
  return { moves: 22, goals: [{ kind: 'lines', need: 8 }], board: SHAPES[f.id], shape: f.id, name: f.name };
}

export const BOOKS = [
  {
    id: 'lined', name: 'Rayas', color: '#3a86ff', paper: 'lined', costume: 'wizard',
    levels: [
      { intro: 'color', moves: 22, goals: [{ kind: 'color', c: 'r', need: 10 }],
        board: [E, E, E, E, E, E, 'gb.yo..b.', 'yob..gy.r', 'b.gyo.bgy'] },
      { intro: 'potion', moves: 24, goals: [{ kind: 'potion', row: 2, side: 'L', c: 'r', need: 4 }, { kind: 'potion', row: 5, side: 'R', c: 'b', need: 4 }],
        board: [E, E, 'r.r..o...', E, E, '..b..g.b.', E, E, E] },
      { intro: 'old', moves: 30, goals: [{ kind: 'old', need: 3 }],
        board: [E, E, E, E, E, '.yO.b.O..', '..g...r..', 'bO.yoOg..', 'go.y..b.r'] },
      { intro: 'layers', moves: 24, stickers: { layers: 0.3 }, goals: [{ kind: 'color', c: 'b', need: 16 }],
        board: [E, E, E, E, E, '...DD....', '..D..D...', 'yg.b..or.', 'b.or.gy.y'] },
      { intro: 'rescue', moves: 28, goals: [{ kind: 'rescue', need: 2 }],
        board: [E, E, E, E, E, '.gX.y.X..', '..b...o..', 'rX.gy.b..', 'gy.o.b.ry'] },
      { intro: 'gum', moves: 24, stickers: { gum: 0.3 }, goals: [{ kind: 'color', c: 'g', need: 20 }],
        board: [E, E, E, E, E, E, '..g..g...', '.ggy.og.g', 'g.b..gygb'] },
      // A heart: its top row has two halves.
      { intro: 'shape', moves: 28, stickers: { layers: 0.15 }, goals: [{ kind: 'old', need: 2 }, { kind: 'potion', row: 3, side: 'L', c: 'y', need: 4 }],
        board: ['_..___.._', E, '..O...O..', 'y..y..y..', '_b.g..o._', '__bg.yo__', '___r.y___', '____.____'] },
      { moves: 28, stickers: { layers: 0.15, gum: 0.15 }, goals: [{ kind: 'rescue', need: 2 }, { kind: 'color', c: 'y', need: 12 }],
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
      // The roll drops a star after every piece.
      { intro: 'roll', moves: 24, roll: 4, goals: [{ kind: 'star', need: 4 }],
        board: [E, E, E, E, E, E, 'r..g..y..', '.b..o..g.', 'y.r..b..o'] },
      { moves: 28, stickers: { star: 0.3 }, goals: [{ kind: 'star', need: 6 }, { kind: 'old', need: 2 }],
        board: [E, '..O......', E, '.....O...', '..S......', '.O.....S.', 'b...S....', 'go.y..b..', '..r..y..g'] },
      // A house with a door.
      { moves: 28, stickers: { arrow: 0.3 }, goals: [{ kind: 'rescue', need: 3 }],
        board: ['____.____', '___...___', '__.X...__', '_......._', '..X......', '_o.y..g._', '_X.b_H.._', '_gy_.ob._'] },
      { moves: 28, roll: 5, goals: [{ kind: 'star', need: 5 }, { kind: 'potion', row: 7, side: 'R', c: 'g', need: 4 }],
        board: [E, E, E, E, E, E, 'b..r..o..', '.g..g..y.', 'r.y..b..g'] },
      // A star with short tips.
      { moves: 28, stickers: { star: 0.3, layers: 0.15 }, goals: [{ kind: 'star', need: 8 }],
        board: ['____.____', '___...___', '..DD.S...', '_.S..S.D_', '__yg.b.__', '_or._.gy_', '_b.___.y_'] },
      { moves: 28, roll: 6, stickers: { arrow: 0.2 }, goals: [{ kind: 'star', need: 6 }, { kind: 'color', c: 'r', need: 12 }],
        board: [E, E, E, E, E, E, '..r..r...', '.yV.o.g.r', 'r.b..H.y.'] },
    ],
    boss: { costume: 'hero', name: 'Grumo', color: '#b7aab5', moves: 36, every: 3, spit: 2, stickers: { arrow: 0.2, star: 0.1 },
      goals: [{ kind: 'boss', need: 100 }], board: ['__.....__', '_......._', E, E, E, '...H.....', 'g..y.b.r.', '_r..o..y_', '__.....__'] },
  },
];

// Level list of a book in play order: 8 levels, then the boss.
export const bookLevels = book => [...book.levels, { ...book.boss, isBoss: true, boss: { every: book.boss.every, spit: book.boss.spit } }];
