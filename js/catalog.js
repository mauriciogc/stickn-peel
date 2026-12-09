// Every mechanic in the game, once (no DOM). The test window, the «?» cards, the helps bar and (later) the sandbox, the
// validator and the Libreta all read it; nothing keeps its own list. The rules live only in engine.js: this names them.
//  key: permanent (saved data, seen cards and tests use it; never rename one).
//  name: what the player sees. type: one of TYPES. modes: where it comes up (levels, endless, daily).
//  can: what it does, to search by behavior (CAN). params: its values, the one place they are set (levels.js changes
//  them per level where it can: stickers chances, roll, strips, boss).
//  text and art: its «?» card (art: cells drawn on the card, or a word for a drawing of its own; null: none). No text:
//  no card (it is explained by another one, or by playing).
// The level that introduces each one is the level with intro: key in levels.js.
export const TYPES = {
  stickers: 'Adhesivos',
  pipos: 'Pipos especiales',
  paper: 'Papel y superficies',
  helps: 'Ayudas y recompensas',
  goals: 'Misiones y objetivos',
  bosses: 'Jefes de papelería',
};
// color: has a color · paint: a painter can paint it · pure: counts for a pure line · tough: takes more than one clear ·
// layers: has stickers underneath · counter: counts down · spawns: puts things on the board on its own · dependents:
// others go with it · chain: takes more cells along · piece: can come in a piece · board: can be on the starting board ·
// arrives: comes up during the game.
export const CAN = ['color', 'paint', 'pure', 'tough', 'layers', 'counter', 'spawns', 'dependents', 'chain', 'piece', 'board', 'arrives'];

export const CATALOG = {
  // ---------- Misiones y objetivos ----------
  color: { name: 'Junta pipos', type: 'goals', modes: ['levels'], can: [],
    params: { favor: 0.3 }, // the pieces lean to the color still wanted
    text: 'Despega los pipos del color que pide arriba. Tus piezas se acaban: cuéntalas arriba a la derecha.', art: [{ c: 'r' }, { c: 'r' }, { c: 'r' }] },
  medals: { name: 'Piezas contadas y medallas', type: 'goals', modes: ['levels'], can: [],
    params: { gold: 0.3, silver: 0.12 } },
  lines: { name: 'Líneas', type: 'goals', modes: ['levels', 'daily'], can: [],
    text: 'Cada fila o columna que llenas cuenta. Si haces varias de un jalón, cuentan todas.', art: 'lines' },
  pure: { name: 'Líneas puras', type: 'goals', modes: ['levels', 'endless', 'daily'], can: [],
    text: 'Cuentan las filas o columnas de un solo color. Las de colores no cuentan para esta meta.', art: 'pure' },
  combo: { name: 'Combo', type: 'goals', modes: ['levels', 'endless'], can: [],
    text: 'Haz líneas seguidas, sin dejar pasar más de 2 piezas entre una y otra: cada una sube el combo. Llega al combo que pide el nivel.', art: 'combo' },
  tab: { name: 'Etiquetas', type: 'goals', modes: ['levels'], can: [],
    text: 'Señalan una fila o una columna. Despega ahí pipos de su color hasta que su número llegue a cero.', art: 'tab' },
  daily: { name: 'Reto del día', type: 'goals', modes: ['daily'], can: [] },

  // ---------- Adhesivos ----------
  old: { name: 'Pipos con diurex', type: 'stickers', modes: ['levels'], can: ['tough', 'board', 'arrives'],
    params: { strips: 2 },
    text: 'Están pegados con 2 tiras de diurex. Cada línea que los toca les quita una; sin tiras quedan libres y se quedan en el tablero.', art: [{ old: 2 }, { old: 1 }] },
  layers: { name: 'Doble capa', type: 'stickers', modes: ['levels'], can: ['color', 'paint', 'pure', 'layers', 'piece', 'board'],
    params: { double: 0.3 }, // in a piece, two stickers underneath instead of one
    text: 'Debajo hay otro pipo. Cada línea despega solo el de arriba.', art: [{ c: 'b', layers: ['y'] }, { c: 'r', layers: ['g', 'o'] }] },
  rescue: { name: 'Cajas', type: 'stickers', modes: ['levels'], can: ['tough', 'board'],
    text: 'Una línea les quita la cinta y se abren. Adentro puede haber cualquier pipo, o nada.', art: [{ crate: 1 }, { crate: 1 }] },
  strip: { name: 'Cinta', type: 'stickers', modes: ['levels', 'endless'], can: ['arrives'],
    params: { lengths: [1, 2, 2, 3, 3, 4], endless: [15, 20] },
    text: 'Cada pocas piezas se pega sola una tira de cinta de 1 a 4 casillas. No tiene color. Una línea la quita, pero no cuenta como línea.', art: 'strip' },
  roll: { name: 'Rollo de diurex', type: 'stickers', modes: ['levels'], can: ['color', 'paint', 'pure', 'arrives'],
    text: 'Cada pieza que pones baja el rollo y pega un pipo de diurex donde está marcado. Despégalos todos.', art: [{ c: 'g', tape: true }, { c: 'r', tape: true }, { c: 'y', tape: true }] },

  // ---------- Pipos especiales ----------
  gum: { name: 'Chicle', type: 'pipos', modes: ['levels'], can: ['color', 'paint', 'pure', 'chain', 'piece', 'board'],
    text: 'Al despegarse se lleva a sus vecinos de su mismo color.', art: [{ c: 'g' }, { c: 'g', gum: true }, { c: 'g' }] },
  star: { name: 'Estrellas', type: 'pipos', modes: ['levels'], can: ['color', 'paint', 'pure', 'piece', 'board'],
    text: 'Despega los pipos estrella. También llegan dentro de tus piezas.', art: [{ c: 'b', star: true }, { c: 'y', star: true }] },
  arrow: { name: 'Flechas', type: 'pipos', modes: ['levels', 'endless'], can: ['color', 'paint', 'pure', 'chain', 'piece', 'board'],
    params: { endless: 0.04 },
    text: 'Al despegarse, la de lados se lleva toda su fila y la de arriba y abajo, toda su columna.', art: [{ c: 'o', arrow: 'h' }, { c: 'b', arrow: 'v' }] },
  big: { name: 'Grandote', type: 'pipos', modes: ['levels'], can: ['color', 'paint', 'pure', 'tough', 'piece', 'board'],
    text: 'Ocupa 2×2. Solo se despega si limpias sus dos filas o sus dos columnas de un jalón. Puede estar en el tablero o llegar en tus piezas.', art: [{ c: 'o', big: [0, 0] }] },
  painter: { name: 'Pintor', type: 'pipos', modes: ['levels'], can: ['color', 'pure', 'piece'],
    text: 'Al ponerlo pinta de su color a los ocho pipos de alrededor. Úsalo para armar filas de un color.', art: [{ c: 'g' }, { c: 'b', painter: true }, { c: 'r' }] },
  rush: { name: 'Prisa', type: 'pipos', modes: ['levels'], can: ['color', 'paint', 'pure', 'counter', 'board'],
    params: { from: 3, to: 9 },
    text: 'Su número baja con cada pieza que pones. Si llega a cero, queda pegado con diurex.', art: [{ c: 'g', rush: 3 }, { c: 'r', rush: 1 }] },
  mom: { name: 'Mamá pipo', type: 'pipos', modes: ['levels'], can: ['color', 'paint', 'pure', 'counter', 'spawns', 'dependents', 'board'],
    params: { every: 2, limit: 4 }, // limit: babies each mom puts down at most; a level may set 4 to 8 with momBabies
    text: 'Cada 2 piezas pone un bebé a su alrededor, hasta llenar su cuenta. Los bebés no se despegan con líneas: se van todos cuando despegas a su mamá.', art: [{ c: 'r', mom: 2 }, { c: 'r', baby: [0, 0] }] },
  holo: { name: 'Holo', type: 'pipos', modes: ['levels', 'endless'], can: ['color', 'paint', 'pure', 'piece'],
    params: { chance: 0.05, points: 50, goal: 2 }, // goal: what it adds to each color goal whose color is in its line
    text: 'Brilla. Al despegarlo suma 2 a cada meta de color que tenga su color en esa línea.', art: [{ c: 'b', holo: true }, { c: 'r', holo: true }] },

  // ---------- Papel y superficies ----------
  shape: { name: 'Tablero con figura', type: 'paper', modes: ['levels', 'daily'], can: [],
    text: 'Los huecos de afuera no cuentan: una fila se despega cuando sus casillas están llenas.', art: null },
  themes: { name: 'Colores nuevos', type: 'paper', modes: ['endless'], can: [] },

  // ---------- Ayudas y recompensas ----------
  gift: { name: 'Regalos', type: 'helps', modes: ['levels'], can: ['color', 'paint', 'pure', 'piece', 'board'],
    params: { chance: 0.04 },
    text: 'Despega un pipo regalo con una línea y te da una ayuda. Se guardan abajo, y las que ganes en un nivel son tuyas cuando lo ganas.', art: [{ c: 'r', gift: true }, { c: 'b', gift: true }] },
  undo: { name: 'Deshacer', type: 'helps', modes: ['levels'], can: [],
    text: 'Regresa tu último movimiento: la última pieza que pusiste o la última ayuda que usaste.', art: 'help' },
  rainbow: { name: 'Arcoíris', type: 'helps', modes: ['levels'], can: ['pure'],
    text: 'Un pipo de todos los colores. Arrástralo a cualquier casilla: en una línea cuenta como el color que más tenga.', art: 'help' },
  more: { name: 'Multipipo', type: 'helps', modes: ['levels'], can: [],
    params: { pieces: 2 },
    text: 'Te da 2 piezas más.', art: 'help' },
  // from: the level number its gifts start bringing it in (Girar: the book after the third boss).
  rotate: { name: 'Girar', type: 'helps', modes: ['levels'], can: [], from: 31,
    text: 'Toca Girar y luego una pieza: cada toque la gira un cuarto de vuelta. Se gasta al poner la pieza girada.', art: 'help' },
  scissors: { name: 'Tijeras', type: 'helps', modes: ['levels'], can: [], from: 38,
    text: 'Toca Tijeras y luego la pieza justo donde quieras cortarla: se corta en línea recta por ahí. Las dos mitades cuentan como una sola pieza. Se gasta al poner la primera mitad.', art: 'help' },
  eraser: { name: 'Borrador', type: 'helps', modes: ['levels'], can: [], from: 42,
    text: 'Toca Borrador y luego un pipo normal del tablero: se borra y su casilla queda vacía. No gasta pieza ni da puntos. Los pipos especiales y lo que tiene protección no se borran.', art: 'help' },
  peeler: { name: 'Despegador', type: 'helps', modes: ['levels'], can: [], from: 54,
    text: 'Toca Despegador y luego algo protegido del tablero: pierde una protección, como si una línea lo tocara. Diurex, doble capa, cajas, cinta y pipos de diurex. Lo que queda libre se queda en su casilla.', art: 'help' },
  repaper: { name: 'Repapel', type: 'helps', modes: ['levels'], can: [], from: 64,
    text: 'Cambia las piezas que te quedan por otras nuevas. No gasta pieza.', art: 'help' },
  brush: { name: 'Pincel', type: 'helps', modes: ['levels'], can: [], from: 72,
    text: 'Toca Pincel, luego un pipo del tablero y elige su nuevo color. Conserva lo que es: estrella, Prisa, flecha... Un grandote se pinta entero y una mamá con sus bebés.', art: 'help' },

  // ---------- Jefes de papelería ----------
  boss: { name: 'Jefe', type: 'bosses', modes: ['levels'], can: ['counter', 'spawns', 'arrives'],
    text: 'Cada pocos turnos escupe grumos al tablero. Despega pipos para quitarle su resistencia.', art: [{ blob: true }, { blob: true }] },
  urraca: { name: 'Jefe Urraca', type: 'bosses', modes: ['levels'], can: ['counter'],
    text: 'Cada 3 a 5 turnos se roba un pipo de tu fila más llena. No dejes filas a medias mucho tiempo. Despega pipos para quitarle su resistencia.', art: [{ c: 'y' }, { c: 'b' }] },
  cucu: { name: 'Jefe Cucú', type: 'bosses', modes: ['levels'], can: ['counter', 'spawns'],
    text: 'Cuando su cuenta llega a 0 mete una fila de cinta por abajo y empuja todo hacia arriba. Cada vez canta más seguido. Despega pipos para quitarle su resistencia.', art: 'strip' },
};
// The values, by mechanic.
export const P = Object.fromEntries(Object.entries(CATALOG).map(([k, m]) => [k, m.params || {}]));
