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
      // Gifts: a line that takes one gives a help. One gift, Deshacer; the other helps come one at a time (Mau, 9 dic
      // 2026: 10 Arcoíris, 16 Multipipo), each with its card the first time it comes out of a gift.
      { intro: 'gift', giftHelp: 'undo', moves: 24, goals: [{ kind: 'color', c: 'o', need: 14 }],
        board: [E, E, E, E, E, E, 'o.W..o.y.', '.yo.b..o.', 'ob.o..gob'] },
      // A heart: its top row has two halves.
      { intro: 'shape', moves: 28, stickers: { layers: 0.15 }, goals: [{ kind: 'old', need: 2 }, { kind: 'tab', row: 3, side: 'L', c: 'y', need: 4 }],
        board: ['_..___.._', E, '..O...O..', 'y..y..y..', '_b.g..o._', '__bg.yo__', '___r.y___', '____.____'] },
      // Arcoíris comes in: the gift on the board brings it.
      { giftHelp: 'rainbow', moves: 28, crates: ['O', 'r'], stickers: { layers: 0.15, gum: 0.15 }, goals: [{ kind: 'rescue', need: 2 }, { kind: 'color', c: 'y', need: 12 }],
        board: [E, '..X......', E, E, '.....X...', '..D..D...', 'y.oy.W.g.', '.gy.ry.oy', 'b..y..r..'] },
    ],
    boss: { intro: 'boss', costume: 'hero', name: 'Grumo', color: '#b7aab5', moves: 34, every: 3, spit: 2, phases: [[3, 2], [3, 3], [2, 3]], stickers: { layers: 0.15, gum: 0.15 },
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
      // A house with a door. Multipipo comes in: the gift on the board brings it.
      { giftHelp: 'more', moves: 28, crates: ['g', 'D', '.'], stickers: { arrow: 0.3 }, goals: [{ kind: 'rescue', need: 3 }],
        board: ['____.____', '___...___', '__.X...__', '_......._', '..X......', '_o.y..W._', '_X.b_H.._', '_gy_.ob._'] },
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
    boss: { intro: 'urraca', kind: 'urraca', costume: 'hero', name: 'Urraca', color: '#4a4a68', moves: 42, every: [3, 5], spit: 1, phases: [[[3, 5], 1], [[3, 4], 1], [[2, 4], 1]], stickers: { arrow: 0.2, star: 0.1 },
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
    boss: { intro: 'cucu', kind: 'cucu', costume: 'hero', name: 'Cucú', color: '#ff9f1c', moves: 34, every: 6, spit: 0, phases: [[5, 0], [3, 0], [2, 0]], stickers: { painter: 0.15, big: 0.2 },
      goals: [{ kind: 'boss', need: 130 }], board: ['__.....__', '_......._', E, E, E, '....M....', 'g..y.b.r.', '_r..o..y_', '__.....__'] },
  },
  {
    // Mi pequeño escritorio (Mau, 9 dic 2026). Levels proposed by the generator (lab/gen.js, Lab › Nuevos) and picked
    // by the bots' numbers; 35 brings in Broche and 37 Pipo Cangrejo.
    id: 'desk', name: 'Mi pequeño escritorio', color: '#9b5de5', paper: 'plain', costume: 'pencil',
    levels: [
      // 30 · Dormilón: asleep, its line is not one color; a line beside it wakes it.
      { intro: 'sleepy', moves: 30,
        goals: [{ kind: 'pure', need: 1 }, { kind: 'color', c: 'g', need: 10 }],
        board: [E, E, E, E, E, '........Z', E, 'gZor.yZ.r', '.oorrgyyb'] },
      // 31 · Girar comes in: the gift on the board brings it.
      { intro: 'rotate', giftHelp: 'rotate', moves: 20, stickers: { layers: 0.25, arrow: 0.3 },
        goals: [{ kind: 'color', c: 'y', need: 26 }],
        board: [E, E, E, '...D.....', 'D.....H..', 'H........', 'oDro.....', '.yryroby.', 'WD..oyg..'] },
      // 32 · Layers: each top sticker that comes off counts.
      { intro: 'peel', moves: 22, stickers: { layers: 0.25 },
        goals: [{ kind: 'peel', need: 9 }],
        board: [E, E, E, '.......D.', E, '..D......', 'Dgg.gorD.', 'Dg.gy.rrb', '.or.g....'] },
      // 33 · Camaleón negro: the first piece beside it gives it its color.
      { intro: 'black', moves: 34,
        goals: [{ kind: 'pure', need: 1 }, { kind: 'color', c: 'g', need: 8 }],
        board: [E, E, E, E, '...K.....', E, '....Kr..r', '.r.K.bror', '..g..Ko..'] },
      // 34 · Moms and stars.
      { moves: 34, stickers: { star: 0.15 },
        goals: [{ kind: 'mom', need: 2 }, { kind: 'star', need: 7 }],
        board: [E, '..M......', '..M......', 'S........', 'S...S....', E, '.gb...b.o', '.y.r.g.bo', '.bor.gyr.'] },
      // 35 · Broche: its two pipos go only in the same move (generator, n35b: Normal 72%, Casual 23%).
      { intro: 'clip', moves: 20,
        goals: [{ kind: 'clip', need: 3 }, { kind: 'color', c: 'y', need: 16 }],
        board: [E, E, E, E, E, E, '........L', '.bb.o..gL', '.LLbLL..o'] },
      // 36 · Rush, masking tape and gum.
      { moves: 20, strips: 7, stickers: { gum: 0.25 },
        goals: [{ kind: 'lines', need: 6 }],
        board: [E, E, E, E, E, E, E, '.y.y.y.Pb', 'Pr..y.r.g'] },
      // 37 · Pipo Cangrejo: when it goes it cuts its neighbors' tape (generator n37c: Normal 74%, Casual 15%).
      { intro: 'snip', moves: 32, goals: [{ kind: 'old', need: 3 }, { kind: 'color', c: 'r', need: 12 }],
        board: [E, E, E, E, E, '........T', E, '.Obo.bgOg', '.o.TOT.g.'] },
      // 38 · Tijeras comes in: the gift on the board brings it.
      { intro: 'scissors', giftHelp: 'scissors', moves: 26, stickers: { big: 0.5, painter: 0.15 },
        goals: [{ kind: 'big', need: 2 }, { kind: 'color', c: 'y', need: 12 }],
        board: [E, E, E, '...BB....', '.BBBB....', '.BB......', '.ybrryobo', '..gyryr.g', 'W.o.r.o..'] },
    ],
    // Don Borrón (Mau, 9 dic 2026): marks 3 plain pipos the turn before; rubs out the ones still marked. Each marked one
    // the player peels first takes 1 off him (by: 'marks'). Resistance 5: Normal bot 73%, Casual 3% (like Urraca).
    boss: { intro: 'borron', kind: 'borron', costume: 'hero', name: 'Don Borrón', color: '#f29bb0', moves: 38, every: 3, spit: 3, phases: [[3, 3], [3, 4], [3, 4]], stickers: { layers: 0.15 },
      goals: [{ kind: 'boss', need: 5, by: 'marks' }], board: ['__.....__', '_......._', E, E, E, '..y.Z..b.', 'g..r.K.o.', '_b.y..g._', '__.o.r.__'] },
  },
  {
    // Papel por todas partes (the plan's name, 9 dic 2026). Levels proposed by the generator and picked by the bots'
    // numbers: 40 torn paper, 42 Borrador comes in, 43 Bordado, 44 clean the paper, 47 carbon paper.
    id: 'paper', name: 'Papel por todas partes', color: '#f4a261', paper: 'plain', costume: 'paperhat',
    levels: [
      // 40 · Papel rasgado: a line beside it mends it (generator n40b: Normal 79%, Casual 26%).
      { intro: 'torn', moves: 22, goals: [{ kind: 'color', c: 'g', need: 16 }, { kind: 'lines', need: 6 }],
        board: [E, '.....R...', E, '...R....R', '........R', 'R....R...', 'r..o...o.', '.g.y..rg.', 'boo......'] },
      // 41 · Torn paper, broches and gum (n41b: Normal 72%).
      { moves: 34, stickers: { gum: 0.25 }, goals: [{ kind: 'clip', need: 4 }, { kind: 'lines', need: 7 }],
        board: [E, '........R', 'R........', E, 'R.R......', 'L..LLR.LL', 'L..R.....', 'r.b.ry.r.', '.byybgLL.'] },
      // 42 · Borrador comes in: the gift on the board brings it (n42b: Normal 77%).
      { intro: 'eraser', giftHelp: 'eraser', moves: 34, goals: [{ kind: 'old', need: 3 }, { kind: 'color', c: 'b', need: 12 }],
        board: [E, 'R........', 'RR.R.....', E, '.......RR', '.R.......', '..g.yOOoy', 'bby.bOb..', 'W..TT.o.y'] },
      // 43 · Bordado (it was the Troquel): each one opens the closed square nearest to it (n43b: Normal 72%).
      { intro: 'die', moves: 22, goals: [{ kind: 'lines', need: 7 }, { kind: 'color', c: 'b', need: 18 }],
        board: ['C....C.CC', 'CCCC.CC.C', E, E, E, '..Q......', 'rQ.rybb.y', 'QQ.g.g.o.', 'bg..gg...'] },
      // 44 · Clean the paper: a pipo that goes off a stain cleans it (n44b: Normal 67%).
      { intro: 'clean', moves: 24, goals: [{ kind: 'clean', need: 7 }],
        board: [E, E, E, E, E, E, E, 'orb.b.rbr', '.o.g....g'],
        sheet: [E, E, E, E, '..n...n..', '....n...n', 'n...n....', E, 'n........'] },
      // 45 · Practice: stains (the Pipo Sello was here; Mau dropped it on 10 dic 2026: the seal is the boss's). Normal 77%, Casual 14%.
      { moves: 26, goals: [{ kind: 'clean', need: 7 }, { kind: 'color', c: 'y', need: 14 }],
        board: [E, E, E, E, '.y.......', '..g...b..', '..br.boob', 'yr...ryg.', '...r.o.o.'],
        sheet: [E, E, E, 'n........', '.n.......', '.......nn', '..n......', 'n........', '...n.....'] },
      // 46 · Bordado, torn paper and stains. Normal 76%, Casual 13%.
      { moves: 27, goals: [{ kind: 'clean', need: 3 }, { kind: 'lines', need: 9 }],
        board: ['C..CCCCCC', E, 'R........', '..R......', E, '....o....', '.RQ.....R', '..ryb.bQg', '..y.g....'],
        sheet: [E, E, E, E, E, '....n....', E, '....n...n', E] },
      // 47 · Papel carbón: what goes off it leaves a print of its color; only that color cleans it (n47b: Normal 67%).
      { intro: 'carbon', moves: 34, goals: [{ kind: 'clean', need: 3 }, { kind: 'color', c: 'o', need: 16 }],
        board: [E, E, E, E, E, E, '.g.yrrgb.', 'yy...o...', 'g..oo.o..'],
        sheet: [E, E, E, E, E, 'c........', '......c.c', '....cc.cc', E] },
      // 48 · Everything: carbon, stains, broches and Pipo Cangrejo (n48b: Normal 77%).
      { moves: 34, goals: [{ kind: 'clean', need: 8 }, { kind: 'clip', need: 4 }],
        board: [E, E, E, E, '...TLL...', 'L......LL', 'L...Lo...', 'gTgrL..by', 'T...o.rry'],
        sheet: [E, E, E, 'n.n...nnn', E, '.....cc..', '.c.c..c..', '.cc......', '..cc....n'] },
    ],
    // Matasellos (Mau, 9 dic 2026): stamps seals on the paper, 3 every 3 turns, then 4 every 3, then 5 every 2; each
    // mark cleaned takes 1 off him, each of his seals still there when he stamps again gives him 1 back. Resistance 9:
    // Normal bot 77%, Casual 0% (with 8, 88%; with 10, 50%).
    boss: { intro: 'matasellos', kind: 'matasellos', costume: 'hero', name: 'Matasellos', color: '#e98a9c', moves: 34, every: 3, spit: 3, phases: [[3, 3], [3, 4], [2, 5]],
      goals: [{ kind: 'boss', need: 9, by: 'clean' }], board: ['__.....__', '_......._', E, E, E, '..y...b..', 'g..r...o.', '_b.y..g._', '__.o.r.__'],
      sheet: [E, E, E, E, E, '...m.....', '.....m...', '..m......', E] }, // he starts with 3 of his seals down (Mau: so it is clear what he does)
  },
  {
    // Todo se pega (the plan's name, 10 dic 2026; Mau may change it). Mochi with a glue stick on his head. Levels proposed
    // by the generator and picked by the bots' numbers: 50 glue spots, 53 Pipo Arrugado, 54 Despegador comes in, 56
    // Marea de cinta, 58 Tablero vacío.
    id: 'glue', name: 'Todo se pega', color: '#46b39d', paper: 'plain', costume: 'gluestick',
    levels: [
      // 50 · Mancha de pegamento: a pipo on it is stuck, the first hit only takes the glue (n50 #4: Normal 78%, Casual 17%).
      { intro: 'glue', moves: 20, goals: [{ kind: 'clean', need: 6 }, { kind: 'color', c: 'o', need: 14 }],
        board: [E, E, E, E, E, E, '..g..gg.g', 'byo..g..b', '.y.b..ryo'],
        sheet: [E, E, E, '...gg....', '..g...g..', E, E, 'g.......g', E] },
      // 51 · glue and lines (n51 #1 with 29 pieces: Normal 75%, Casual 13%).
      { moves: 29, goals: [{ kind: 'clean', need: 5 }, { kind: 'lines', need: 8 }],
        board: [E, E, E, E, E, E, E, '.grr...g.', '.o..gb.yy'], sheet: [E, E, E, E, '..g..g...', '......g..', '....g....', E, 'g........'] },
      // 52 · glue and taped pipos (n52 #2 with 29 pieces and 2 taped: Normal 68% on review seeds, Casual 23%).
      { moves: 29, goals: [{ kind: 'clean', need: 2 }, { kind: 'old', need: 2 }],
        board: [E, E, E, E, E, E, E, 'oOgby.Og.', 'r.g.o.rOg'], sheet: [E, E, E, E, E, '........g', '.......g.', 'g........', 'g..ggg...'] },
      // 53 · Pipo Arrugado: a row and a column (n53 #3: Normal 71%, Casual 12%).
      { intro: 'crumple', moves: 28, goals: [{ kind: 'color', c: 'o', need: 14 }, { kind: 'lines', need: 8 }],
        board: [E, E, E, E, E, E, E, 'yUUo.bU.o', '..r..g.oy'] },
      // 54 · the gift brings the Despegador (n54 #3 plus the gift: Normal 75%, Casual 34%).
      { giftHelp: 'peeler', moves: 22, goals: [{ kind: 'clean', need: 7 }, { kind: 'color', c: 'y', need: 12 }],
        board: [E, E, E, E, E, E, E, 'yUOrW.Ob.', '.OgUgOUby'], sheet: [E, E, E, E, 'g...g....', E, '.g.......', '..g..g...', 'g.......g'] },
      // 55 · crumpled and broches (n55 #2: Normal 74%, Casual 12%).
      { moves: 24, goals: [{ kind: 'color', c: 'b', need: 16 }, { kind: 'clip', need: 3 }],
        board: [E, E, E, E, E, '...L...L.', '...L...L.', 'UUy.bo..L', 'b...g.U.L'] },
      // 56 · Marea de cinta: a strip grows one square every 3 turns (n56 #3: Normal 75%, Casual 18%).
      { intro: 'tide', moves: 22, tide: { every: 3, strips: [[8, 3, 2, 'd'], [6, 1, 1, 'r']] }, goals: [{ kind: 'lines', need: 6 }, { kind: 'color', c: 'g', need: 16 }],
        board: [E, E, E, E, E, E, '.bgob.yr.', 'byorg...r', 'yry.....r'] },
      // 57 · tide and glue (n57 #2 with 27 pieces: Normal 66%, Casual 16%).
      { moves: 27, tide: { every: 3, strips: [[1, 1, 1, 'r'], [8, 2, 2, 'd']] }, goals: [{ kind: 'clean', need: 7 }, { kind: 'lines', need: 7 }],
        board: [E, E, E, E, E, E, '.yg.o.y.o', 'gyrgy.bgg', 'yg.y.r...'], sheet: [E, E, E, E, E, '.......g.', 'g..g.g...', '...g...g.', '.......g.'] },
      // 58 · Limpieza profunda: at most 8 squares taken (Normal bot 63%, gold 89%; 5: 25%, 3: 5%, 1 and 0: 2%).
      { intro: 'tidy', moves: 20, goals: [{ kind: 'tidy', max: 8 }], board: [E, E, E, E, E, E, 'rrgybo.yb', 'gy.rbogyr', 'obyg.rybg'] },
    ],
    // Pegamento (Mau, 10 dic 2026): glues 2 squares every 3 turns, then 3 every 3, then 4 every 2, marked the turn
    // before; each glue taken off takes 1 off him. Resistance 13: Normal bot 76%, Casual 11% (12: 87%; 14: 60%).
    boss: { intro: 'pegamento', kind: 'pegamento', costume: 'hero', name: 'Pegamento', color: '#e8bf5c', moves: 34, every: 3, spit: 2, phases: [[3, 2], [3, 3], [2, 4]],
      goals: [{ kind: 'boss', need: 13, by: 'glue' }], board: ['__.....__', '_......._', E, E, E, '..y...b..', 'g..r...o.', '_b.y..g._', '__.o.r.__'],
      sheet: [E, E, E, '....g....', E, E, '..g......', '.......g.', E] }, // three spots down from the start, so it is clear what he does
  },
  {
    // Cuaderno 7 (Mau, 10 dic 2026): 60 Entrega postal, 63 Pedidos que llegan, 64 Repapel, 67 Calcar, 69 Jefe Ventilador.
    id: 'mail', name: 'Cartas y recortes', color: '#de7b6e', paper: 'plain', costume: 'postman',
    levels: [
      // 60 · Entrega postal: 4 up and 1 right to the mailbox (generator n60 #1 with 30 pieces: Normal 70%, Casual 17%).
      { intro: 'mail', moves: 30, goals: [{ kind: 'mail', need: 1 }, { kind: 'color', c: 'o', need: 12 }],
        board: [E, E, E, E, E, E, 'Ao...y.y.', '...r.orgr', '..gobrrb.'], sheet: [E, E, '.x.......', E, E, E, E, E, E] },
      // 61 · cartero and lines (Normal 72%, Casual 27%).
      { moves: 26, goals: [{ kind: 'mail', need: 1 }, { kind: 'lines', need: 6 }],
        board: [E, E, E, E, E, E, '.A.r.b..y', 'go.by.rg.', 'r.ryg.bo.'], sheet: [E, E, '...x.....', E, E, E, E, E, E] },
      // 62 · cartero and glue (Normal 78%, Casual 22%).
      { moves: 30, goals: [{ kind: 'mail', need: 1 }, { kind: 'clean', need: 4 }],
        board: [E, E, E, E, E, E, 'A.y.Gb..o', '..b.r.gy.', 'ry.gb.o.b'], sheet: [E, E, '.x.......', E, '....g....', '......g..', E, '.....g...', '...g.....'] },
      // 63 · Pedidos que llegan: a red row is almost there, then a double and a cross (Normal 68%, gold 44%).
      { intro: 'orders', moves: 36, goals: [{ kind: 'orders', list: [{ o: 'row', c: 'r' }, { o: 'double' }, { o: 'cross' }] }],
        board: [E, E, E, E, E, E, '..g.b.y..', 'rrrr.rrrr', 'by.go.yb.'] },
      // 64 · the gift brings Repapel; a blue column to finish (Normal 72%, gold 33%, Casual 13%).
      { giftHelp: 'repaper', moves: 28, goals: [{ kind: 'orders', list: [{ o: 'col', c: 'b' }, { o: 'double' }, { o: 'cross' }] }],
        board: [E, E, E, '....b....', '....b....', '..y.b.g..', 'r.o.b.y.g', 'gr..b.oyr', 'yoW.b.gbo'] },
      // 65 · cartero and orders (Normal 67%, Casual 12%).
      { moves: 38, goals: [{ kind: 'mail', need: 1 }, { kind: 'orders', list: [{ o: 'double' }, { o: 'cross' }] }],
        board: [E, E, E, E, E, E, 'Ay..r.b.g', 'g.ob.yr..', '.rbyg.or.'], sheet: [E, E, '.x.......', E, E, E, E, E, E] },
      // 66 · tide and orders (Normal 72%, gold 60%, Casual 5%).
      { moves: 36, tide: { every: 3, strips: [[7, 2, 1, 'l']] }, goals: [{ kind: 'orders', list: [{ o: 'pure' }, { o: 'double' }, { o: 'cross' }] }],
        board: [E, E, E, E, E, E, 'g..b.o.y.', 'yyyy.yyyy', '.r.gb.r.o'] },
      // 67 · Calcar: a heart, covered by two pairs, four corners and a four (with three pieces that do not fit it; gold
      // leaves those three over).
      { intro: 'trace', moves: 10, pieces: ['xx/.x', 'xxx', 'xx', 'xx/x.', 'x/x/x/x', 'xx/xx', 'xx/.x', 'xx', 'x/x/x', 'xx/x.'], goals: [{ kind: 'trace' }],
        board: [E, E, E, E, E, E, 'b.y.yyo..', '..g..y.bo', '..g.rgggr'], sheet: [E, '..tt.tt..', '.ttttttt.', '..ttttt..', '...ttt...', '....t....', E, E, E] },
      // 68 · two carteros and broches (Normal 67%, gold 65%, Casual 7%).
      { moves: 34, goals: [{ kind: 'mail', need: 2 }, { kind: 'clip', need: 2 }],
        board: [E, E, E, E, E, '....A....', 'A.LL..b.y', 'g.ob.yLL.', 'r.byg.or.'], sheet: [E, '......x..', '.x.......', E, E, E, E, E, E] },
    ],
    // Jefe Ventilador (Mau, 10 dic 2026): blows a row every 3 pieces, then a row or a column, then two every 2, marked the
    // turn before; each line that peels a pipo he moved takes 1 off him. Resistance 7: Normal bot 60% (6: 80%, 8: 30%).
    boss: { intro: 'fan', kind: 'fan', costume: 'hero', name: 'Ventilador', color: '#7fb3d5', moves: 36, every: 3, spit: 1, phases: [[3, 1], [3, 1], [2, 2]],
      goals: [{ kind: 'boss', need: 7, by: 'blown' }], board: [E, E, E, E, E, '..r...b..', '.y..g...o', 'b.o.y.r.g', 'gr..b.yo.'] },
  },
];

// Level list of a book in play order: its levels, then the boss.
export const bookLevels = book => [...book.levels, { ...book.boss, isBoss: true, boss: { kind: book.boss.kind, every: book.boss.every, spit: book.boss.spit, phases: book.boss.phases } }];
