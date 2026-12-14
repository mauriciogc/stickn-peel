// Every mechanic in the game, once (no DOM). The test window, the «?» cards, the helps bar and (later) the sandbox, the
// validator and the Libreta all read it; nothing keeps its own list. The rules live only in engine.js: this names them.
//  key: permanent (saved data, seen cards and tests use it; never rename one).
//  name: what the player sees. type: one of TYPES. modes: where it comes up (levels, endless, daily).
//  can: what it does, to search by behavior (CAN). params: its values, the one place they are set (levels.js changes
//  them per level where it can: stickers chances, roll, strips, boss).
//  text and art: its «?» card (a boss: text says what it does and beat how to win) (art: cells drawn on the card, { slot } for a square of paper: torn, shut, stain, seal,
//  carbon, print with c; or a word for a drawing of its own; null: none). No text:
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
    text: 'Despega pipos del color que ves arriba. En la esquina superior derecha ves cuántas piezas te quedan.', art: [{ c: 'r' }, { c: 'r' }, { c: 'r' }] },
  medals: { name: 'Piezas contadas y medallas', type: 'goals', modes: ['levels'], can: [],
    params: { gold: 0.3, silver: 0.12 } },
  lines: { name: 'Líneas', type: 'goals', modes: ['levels', 'daily'], can: [],
    text: 'Llena una fila o una columna. Si completas varias en la misma jugada, cuentan todas.', art: 'lines' },
  pure: { name: 'Líneas puras', type: 'goals', modes: ['levels', 'endless', 'daily'], can: [],
    text: 'Llena una fila o columna de un solo color. Si mezclas colores, no cuenta para esta meta.', art: 'pure' },
  combo: { name: 'Combo', type: 'goals', modes: ['levels', 'endless'], can: [],
    text: 'Encadena líneas sin poner más de dos piezas entre una y otra. Cada línea sube el combo. Llega al que te pide la meta.', art: 'combo' },
  tab: { name: 'Etiquetas', type: 'goals', modes: ['levels'], can: [],
    text: 'Despega pipos del color de la etiqueta en la fila o columna que marca. Sigue hasta que el número llegue a cero.', art: 'tab' },
  peel: { name: 'Capas', type: 'goals', modes: ['levels'], can: [],
    text: 'Completa líneas que toquen pipos de doble capa. Cada capa que despegues suma uno a la meta.', art: 'goal' },
  clean: { name: 'Limpiar papel', type: 'goals', modes: ['levels'], can: [],
    text: 'Pon un pipo sobre la mancha y despégalo con una línea. La mancha se va con él. También cuentan las huellas de papel carbón que limpies.', art: [{ slot: 'stain' }, { c: 'b', stained: true }] },
  tidy: { name: 'Limpieza profunda', type: 'goals', modes: ['levels'], can: [],
    text: 'Deja el tablero con el número de casillas ocupadas que marca la meta, o menos. Al terminar cada jugada se cuentan los pipos, la cinta, las cajas y los grumos. Las marcas del papel no cuentan.', art: 'goal' },
  trace: { name: 'Calcar', type: 'goals', modes: ['levels'], can: [],
    text: 'Cubre todas las casillas marcadas al mismo tiempo. Si tus pipos se salen de la figura, no pasa nada.', art: [{ slot: 'trace' }, { c: 'g' }, { slot: 'trace' }] },
  plate: { name: 'Descubrir la lámina', type: 'goals', modes: ['levels'], can: [],
    text: 'Hay un dibujo escondido. Despega los pipos de las casillas marcadas para descubrirlo pedacito a pedacito.', art: [{ slot: 'plate' }, { c: 'g' }, { slot: 'plate', shown: true }] },
  // Colección (Mau, 11 dic 2026): goal { set: { color: n, ... }, need }; art: its goal icon.
  set: { name: 'Colección', type: 'goals', modes: ['levels'], can: [],
    text: 'Despega todos los pipos que pide la meta en una sola jugada. Si despegas pipos de más, aunque sean de otros colores, la colección sí cuenta.', art: 'goal' },
  daily: { name: 'Reto del día', type: 'goals', modes: ['daily'], can: [] },

  // ---------- Adhesivos ----------
  old: { name: 'Pipos con diurex', type: 'stickers', modes: ['levels', 'endless'], can: ['tough', 'board', 'arrives'],
    params: { strips: 2 }, // in Infinito the board tapes a plain pipo now and then (stages)
    text: 'Cada línea que toca a uno de estos pipos le quita una de sus dos tiras de diurex. Cuando pierde la última, queda libre, pero sigue en su casilla.', art: [{ old: 2 }, { old: 1 }] },
  layers: { name: 'Doble capa', type: 'stickers', modes: ['levels', 'endless'], can: ['color', 'paint', 'pure', 'layers', 'piece', 'board'],
    params: { double: 0.3, endless: 0.03 }, // in a piece, two stickers underneath instead of one
    text: 'Hay un pipo debajo de otro. Cada línea despega solo el de arriba.', art: [{ c: 'b', layers: ['y'] }, { c: 'r', layers: ['g', 'o'] }] },
  rescue: { name: 'Cajas', type: 'stickers', modes: ['levels'], can: ['tough', 'board'],
    text: 'Completa una línea que toque la caja para quitarle la cinta. Adentro puede haber cualquier pipo… o nada.', art: [{ crate: 1 }, { crate: 1 }] },
  strip: { name: 'Cinta', type: 'stickers', modes: ['levels', 'endless'], can: ['arrives'],
    params: { lengths: [1, 2, 2, 3, 3, 4], endless: [15, 20] },
    text: 'Cada pocas piezas aparece una tira de cinta sin color que ocupa de una a cuatro casillas. Puedes quitarla con una línea, pero la tira no cuenta como línea.', art: 'strip' },
  clip: { name: 'Broche', type: 'stickers', modes: ['levels'], can: ['color', 'paint', 'tough', 'dependents', 'board'],
    text: 'Un broche une a dos pipos. Si la jugada solo despegaría a uno, el broche lo detiene. Despega a los dos juntos o quita el broche con el Pipo Cangrejo o el Despegador.', art: [{ c: 'r', clip: [1, 0] }, { c: 'b', clip: [-1, 0] }] },
  tide: { name: 'Marea de cinta', type: 'stickers', modes: ['levels', 'endless'], can: ['spawns', 'board'],
    params: { every: 3, endless: 0.5 }, // every: pieces between growths (a level may set its own); endless: chance a strip grows, once level 56 is won
    text: 'Cada tres piezas, la cinta crece una casilla. Ocupa la casilla que marca para frenarla. Puedes quitar la cinta con una línea, pero la tira no cuenta como línea.', art: 'strip' },
  roll: { name: 'Rollo de diurex', type: 'stickers', modes: ['levels'], can: ['color', 'paint', 'pure', 'arrives'],
    text: 'Cada pieza que pones hace bajar el rollo, que pega un pipo de diurex en la casilla marcada. Despégalos todos.', art: [{ c: 'g', tape: true }, { c: 'r', tape: true }, { c: 'y', tape: true }] },

  // ---------- Pipos especiales ----------
  gum: { name: 'Chicle', type: 'pipos', modes: ['levels', 'endless'], can: ['color', 'paint', 'pure', 'chain', 'piece', 'board'], params: { endless: 0.03 },
    text: 'Al despegarse, se lleva a sus vecinos del mismo color.', art: [{ c: 'g' }, { c: 'g', gum: true }, { c: 'g' }] },
  sleepy: { name: 'Dormilón', type: 'pipos', modes: ['levels'], can: ['color', 'paint', 'board'],
    text: 'Mientras duerme, su fila y su columna no cuentan como líneas puras. Limpia una línea junto a él para despertarlo.', art: [{ c: 'b' }, { c: 'b', asleep: true }, { c: 'b' }] },
  black: { name: 'Camaleón negro', type: 'pipos', modes: ['levels', 'endless'], can: ['board', 'piece'], params: { endless: 0.02 },
    text: 'Empieza sin color. En cuanto pongas un pipo a su lado, toma su color y se queda con él.', art: [{ c: 'b' }, { black: true }, { c: 'b' }] },
  snip: { name: 'Pipo Cangrejo', type: 'pipos', modes: ['levels', 'endless'], can: ['color', 'paint', 'pure', 'board', 'piece'], params: { endless: 0.02 },
    text: 'Al despegarse, usa las tenazas con sus vecinos de arriba, abajo y los lados: les quita pegamento, un pliegue, un broche, una tira de diurex o una capa.', art: [{ old: 2 }, { c: 'g', snip: true }, { c: 'b', layers: ['y'] }] },
  die: { name: 'Bordado', type: 'pipos', modes: ['levels'], can: ['color', 'paint', 'pure', 'board'],
    text: 'Cada vez que despegas un pipo bordado, se abre la casilla bordada más cercana. Así crece el tablero.', art: [{ c: 'y', die: true }, { slot: 'shut' }, { slot: 'shut' }] },
  mail: { name: 'Entrega postal', type: 'pipos', modes: ['levels'], can: ['board'],
    text: 'Lleva al Pipo Cartero hasta el buzón. Cada fila que completas lo sube una casilla; cada columna lo mueve una a la derecha. Si el paso está ocupado, espera. Nada lo despega.', art: [{ mail: true }, { slot: 'mailbox' }] },
  crumple: { name: 'Pipo Arrugado', type: 'pipos', modes: ['levels'], can: ['color', 'paint', 'pure', 'tough', 'board'],
    text: 'Una fila le plancha un pliegue y una columna le plancha el otro. Con los dos pliegues lisos se despega. Si haces la fila y la columna de un jalón, se despega en esa jugada.', art: [{ c: 'b', crease: 'hv' }, { c: 'b', crease: 'v' }] },
  star: { name: 'Estrellas', type: 'pipos', modes: ['levels'], can: ['color', 'paint', 'pure', 'piece', 'board'],
    text: 'Despega los pipos estrella. También pueden venir en las piezas que recibes.', art: [{ c: 'b', star: true }, { c: 'y', star: true }] },
  arrow: { name: 'Flechas', type: 'pipos', modes: ['levels', 'endless'], can: ['color', 'paint', 'pure', 'chain', 'piece', 'board'],
    params: { endless: 0.04 },
    text: 'Cuando despegas una flecha horizontal, se lleva toda su fila. Si es vertical, se lleva toda su columna.', art: [{ c: 'o', arrow: 'h' }, { c: 'b', arrow: 'v' }] },
  big: { name: 'Grandote', type: 'pipos', modes: ['levels', 'endless'], can: ['color', 'paint', 'pure', 'tough', 'piece', 'board'],
    params: { endless: 0.15 }, // of the 2×2 pieces only (about 1 % of all pieces)
    text: 'Ocupa cuatro casillas (2 × 2). Para despegarlo, limpia sus dos filas o sus dos columnas en la misma jugada. Puede estar en el tablero o venir en tus piezas.', art: [{ c: 'o', big: [0, 0] }] },
  painter: { name: 'Pintor', type: 'pipos', modes: ['levels', 'endless'], can: ['color', 'pure', 'piece'], params: { endless: 0.02 },
    text: 'Cuando lo pones, pinta de su color a los pipos que estén en las ocho casillas de alrededor. Úsalo para armar líneas de un solo color.', art: [{ c: 'g' }, { c: 'b', painter: true }, { c: 'r' }] },
  rush: { name: 'Prisa', type: 'pipos', modes: ['levels', 'endless'], can: ['color', 'paint', 'pure', 'counter', 'board', 'arrives'],
    params: { from: 3, to: 9, prize: 2, points: 100 }, // prize: pieces a Prisa con premio gives (points: in Infinito)
    text: 'Su cuenta baja cada vez que pones una pieza. Despégala antes de que llegue a cero o se quedará pegada con diurex.', art: [{ c: 'g', rush: 3 }, { c: 'r', rush: 1 }] },
  // Prisa avanzada (Mau, 11 dic 2026): the same Prisa with a ring that changes what counts (values in rush's params).
  rushColor: { name: 'Prisa de color', type: 'pipos', modes: ['levels'], can: ['color', 'paint', 'pure', 'counter', 'board'],
    text: 'Su cuenta solo baja cuando pones una pieza de su color. Si llega a cero, se queda pegada con diurex.', art: [{ c: 'b', rush: 3, rushc: true }, { c: 'r', rush: 2, rushc: true }] },
  rushChain: { name: 'Prisa en cadena', type: 'pipos', modes: ['levels'], can: ['color', 'paint', 'pure', 'counter', 'board'],
    text: 'Si su cuenta llega a cero, se pega con diurex y le baja 1 a la cuenta de las Prisas de al lado. Despégala antes y no activa la cadena.', art: [{ c: 'o', rush: 1, rushChain: true }, { c: 'g', rush: 2, rushChain: true }] },
  rushPrize: { name: 'Prisa con premio', type: 'pipos', modes: ['levels', 'endless'], can: ['color', 'paint', 'pure', 'counter', 'board', 'piece'], params: { endless: 0.01 },
    text: 'Despégala antes de que llegue a cero y ganas dos piezas extra. Si llega a cero, se pega con diurex y pierdes el premio.', art: [{ c: 'r', rush: 3, rushPrize: true }] },
  accordion: { name: 'Pipo Acordeón', type: 'pipos', modes: ['levels'], can: ['color', 'paint', 'pure', 'spawns', 'board'],
    params: { every: 3, max: 3 }, // every: pieces between growths; max: its squares at most
    text: 'Cada tres piezas que pones, se estira una casilla, hasta ocupar tres. Si una línea toca cualquier parte, se despega entero. Cada casilla cuenta para la meta de su color.', art: [{ c: 'g', acc: [1, 0], stretch: true }, { c: 'g', fold: [-1, 0] }, { c: 'g', fold: [-2, 0], tip: true }] },
  magnet: { name: 'Pipo Imán', type: 'pipos', modes: ['levels'], can: ['color', 'paint', 'pure', 'counter', 'board'],
    params: { every: 2 },
    text: 'Cada dos piezas que pones, jala al primer pipo de cada lado una casilla hacia él, si hay espacio entre los dos. Lo que está pegado no se mueve.', art: [{ c: 'y' }, { c: 'r', magnet: 2 }] },
  mom: { name: 'Mamá pipo', type: 'pipos', modes: ['levels'], can: ['color', 'paint', 'pure', 'counter', 'spawns', 'dependents', 'board'],
    params: { every: 2, limit: 4 }, // limit: babies each mom puts down at most; a level may set 4 to 8 with momBabies
    text: 'Cada dos piezas que pongas, coloca un bebé a su alrededor, hasta completar su cuenta. Las líneas no despegan a los bebés. Despega a mamá y se van todos con ella.', art: [{ c: 'r', mom: 2 }, { c: 'r', baby: [0, 0] }] },
  mirror: { name: 'Pipo Espejo', type: 'pipos', modes: ['levels'], can: ['board'],
    text: 'Empieza plateado y sin color. Copia el color y la habilidad del primer pipo especial que le quede al lado y se los queda. No se puede despegar hasta que copia. Cada copia suma a la meta.', art: [{ c: 'b', holo: true }, { mirror: true }, { c: 'b', holo: true, mirrored: true }] },
  // Mau, 13 dic 2026 (Cuaderno 17): a favourable pipo; lasts: pieces it stays on.
  lamp: { name: 'Lamparita', type: 'pipos', modes: ['levels'], can: ['color', 'paint', 'board'],
    params: { lasts: 3 },
    text: 'Enciende la Lamparita completando una línea cercana. Mientras brilla, los pipos de alrededor aportan el doble a tus metas de color.', art: [{ c: 'y', lamp: true }, { c: 'y', lamp: true, lit: 3 }] },
  // Mau, 13 dic 2026 (Cuaderno 20).
  director: { name: 'Pipo Director', type: 'pipos', modes: ['levels'], can: ['color', 'paint', 'pure', 'board'],
    text: 'Cuando una línea despega al Director, apunta con su batuta a los dos pipos especiales más cercanos de su fila o columna y también los despega, cada uno con su poder.', art: [{ c: 'g', arrow: 'h' }, { c: 'r', director: true }, { c: 'b', layers: ['y'] }] },
  // Mau, 13 dic 2026 (Cuaderno 18).
  sponge: { name: 'Pipo Limpiador', type: 'pipos', modes: ['levels'], can: ['color', 'paint', 'pure', 'board', 'piece'],
    text: 'Despega al Limpiador para borrar las manchas y huellas del papel que lo rodea, aunque no tengan un pipo encima.', art: [{ slot: 'stain' }, { c: 'b', sponge: true }, { slot: 'print', c: 'r' }] },
  holo: { name: 'Holo', type: 'pipos', modes: ['levels', 'endless'], can: ['color', 'paint', 'pure', 'piece'],
    params: { chance: 0.05, points: 50, goal: 2 }, // goal: what it adds to each color goal whose color is in its line
    text: 'Despégalo con una línea y suma 2 a cada meta que pida su color en esa línea.', art: [{ c: 'b', holo: true }, { c: 'r', holo: true }] },

  // ---------- Papel y superficies ----------
  shape: { name: 'Tablero con figura', type: 'paper', modes: ['levels', 'daily'], can: [],
    text: 'Para completar una línea, llena solo las casillas que existen en el tablero. Los huecos de afuera no cuentan.', art: null },
  themes: { name: 'Colores nuevos', type: 'paper', modes: ['endless'], can: [] },
  // Infinito by stages (Mau, 12 dic 2026): calm at first, then more strategic and tougher as the points go up. Each stage
  // adds its mechanics (only those whose notebook level the player has won; holo and arrows always), the pieces bring
  // the good ones (their params.endless), the board the tough ones: every pest pieces (a range per stage, none before
  // Complicaciones) it marks a plain pipo and, the piece after, tapes it or turns it into a Prisa. In Dominio the good
  // ones come less (good). at: the points each stage starts at.
  stages: { name: 'Etapas de Infinito', type: 'paper', modes: ['endless'], can: [],
    params: { at: [0, 2500, 5000, 10000, 20000], names: ['Calentamiento', 'Estrategia', 'Complicaciones', 'Supervivencia', 'Dominio'],
      adds: [['holo', 'arrow'], ['gum', 'painter', 'black'], ['layers', 'snip', 'old', 'tide'], ['rushPrize', 'big', 'rush'], []],
      pest: [null, null, [12, 16], [9, 13], [6, 9]], good: 0.7 } },
  torn: { name: 'Papel rasgado', type: 'paper', modes: ['levels'], can: [],
    text: 'No puedes poner nada en la casilla rota. Las líneas se completan sin ella. Completa una línea que pase junto a la casilla para repararla.', art: [{ c: 'g' }, { slot: 'torn' }, { c: 'r' }] },
  glue: { name: 'Mancha de pegamento', type: 'paper', modes: ['levels'], can: [],
    text: 'Puedes poner un pipo encima, pero se queda pegado. La primera línea le quita el pegamento; la siguiente despega al pipo. Mientras esté pegado, no cuenta para las metas de color.', art: [{ slot: 'glue' }, { c: 'r', glue: true }, { c: 'r' }] },
  carbon: { name: 'Papel carbón', type: 'paper', modes: ['levels'], can: [],
    text: 'Al despegar un pipo de esta casilla, deja una huella de su color. Para borrarla, despega otro pipo del mismo color en esa misma casilla.', art: [{ slot: 'carbon' }, { slot: 'print', c: 'r' }, { c: 'r' }] },

  // ---------- Ayudas y recompensas ----------
  gift: { name: 'Regalos', type: 'helps', modes: ['levels'], can: ['color', 'paint', 'pure', 'piece', 'board'],
    params: { chance: 0.04 },
    text: 'Despega un pipo regalo con una línea para recibir una ayuda. Las ayudas aparecen abajo. Te quedas con las que ganaste si completas el nivel.', art: [{ c: 'r', gift: true }, { c: 'b', gift: true }] },
  undo: { name: 'Deshacer', type: 'helps', modes: ['levels'], can: [],
    text: 'Revierte tu último movimiento: la última pieza que pusiste o la última ayuda que usaste.', art: 'help' },
  // from: the level number its gifts start bringing it in (Deshacer with the gifts, 8; then one new help at a time).
  rainbow: { name: 'Arcoíris', type: 'helps', modes: ['levels'], can: ['pure'], from: 37,
    text: 'Arrastra este pipo a cualquier casilla. Al completar una línea con él, cuenta como el color que más se repite en esa línea.', art: 'help' },
  more: { name: 'Multipipo', type: 'helps', modes: ['levels'], can: [], from: 57,
    params: { pieces: 2 },
    text: 'Ganas dos piezas extra.', art: 'help' },
  rotate: { name: 'Girar', type: 'helps', modes: ['levels'], can: [], from: 87,
    text: 'Toca «Girar» y luego una pieza. Cada toque la gira un cuarto de vuelta. La ayuda se gasta cuando pones la pieza girada.', art: 'help' },
  scissors: { name: 'Tijeras', type: 'helps', modes: ['levels'], can: [], from: 107,
    text: 'Toca «Tijeras» y luego el punto de la pieza donde quieres hacer el corte. El corte es recto. Las dos mitades cuentan como una sola pieza. La ayuda se gasta cuando pones la primera mitad.', art: 'help' },
  eraser: { name: 'Borrador', type: 'helps', modes: ['levels'], can: [], from: 177,
    text: 'Toca «Borrador» y elige un pipo normal para dejar su casilla vacía. No gastas pieza ni sumas puntos. No borra pipos especiales ni protegidos. Si el pipo tiene pegamento, solo lo limpia. Si está arrugado, le plancha un pliegue. Si es transparente, lo vuelve sólido.', art: 'help' },
  peeler: { name: 'Despegador', type: 'helps', modes: ['levels'], can: [], from: 137,
    text: 'Toca «Despegador» y elige algo protegido. Le quita una protección, como si lo tocara una línea. Sirve con pegamento, diurex, doble capa, cajas, cinta, pipos de diurex y broches. Si eliges un pipo arrugado, le plancha todos los pliegues. Un pipo transparente se vuelve sólido. Lo que quede libre sigue en su casilla.', art: 'help' },
  repaper: { name: 'Repapel', type: 'helps', modes: ['levels'], can: [], from: 187,
    text: 'Cambia todas las piezas que te quedan por otras. No gastas ninguna pieza.', art: 'help' },
  brush: { name: 'Pincel', type: 'helps', modes: ['levels'], can: [], from: 127,
    text: 'Toca «Pincel», elige un pipo del tablero y cambia su color. Si es estrella, Prisa, flecha u otro pipo especial, sigue siéndolo. Un Grandote se pinta entero; Mamá pipo se pinta junto con sus bebés.', art: 'help' },

  fold: { name: 'Papel enrollado', type: 'paper', modes: ['levels'], can: [], // (it was Papel plegado: Mau, 11 dic 2026)
    params: { lines: 3 }, // lines: a roll's count when the level does not say (def.fold)
    text: 'No puedes poner nada en la parte enrollada. Cada línea que completas le baja 1 a su cuenta. Al llegar a cero, quedan al descubierto más casillas y lo que había debajo.', art: [{ slot: 'fold', n: 3 }] },
  // Mau, 13 dic 2026 (Cuaderno 17): the only rule that lives between squares.
  seam: { name: 'Costura', type: 'paper', modes: ['levels'], can: [],
    text: 'La costura une dos partes del papel: ninguna pieza puede cruzarla. Cada línea que la atraviesa le quita una puntada; sin puntadas, ya puedes poner encima.', art: 'seam' },
  // Mau, 13 dic 2026 (Cuaderno 18).
  glass: { name: 'Papel transparente', type: 'paper', modes: ['levels'], can: ['color', 'board'],
    text: 'Los pipos transparentes ocupan su casilla, pero no completan líneas. Haz una línea junto a ellos para volverlos sólidos.', art: [{ c: 'g', glass: true }, { c: 'g' }] },
  // Mau, 13 dic 2026 (Cuaderno 20).
  pad: { name: 'Papel magnético', type: 'paper', modes: ['levels'], can: [],
    text: 'Las casillas magnéticas atraen a los pipos de su color. Aprovecha sus movimientos para completar líneas y cubrir figuras.', art: [{ slot: 'pad', c: 'b' }, { c: 'b' }] },
  // Mau, 13 dic 2026 (Cuaderno 19).
  quad: { name: 'Papel cuadriculado', type: 'paper', modes: ['levels'], can: [],
    text: 'Llena las cuatro casillas del papel cuadriculado para despegar sus pipos sin tener que completar una línea.', art: 'quad' },
  wax: { name: 'Papel encerado', type: 'paper', modes: ['levels'], can: [],
    text: 'Los pipos que pongas sobre papel encerado resbalan en la dirección marcada hasta encontrar un obstáculo.', art: 'wax' },
  perf: { name: 'Papel perforado', type: 'paper', modes: ['levels'], can: [],
    text: 'Completa la línea perforada para desprender todo lo que queda del otro lado. Los pipos que se van cuentan para tus metas, pero esas casillas ya no están.', art: [{ slot: 'perf' }, { c: 'b' }, { c: 'r' }] },

  // ---------- Jefes de papelería ----------
  boss: { name: 'Jefe', type: 'bosses', modes: ['levels'], can: ['counter', 'spawns', 'arrives'],
    text: 'Cada pocos turnos escupe grumos al tablero.', beat: 'Cada pipo que despegas le baja la resistencia.', art: [{ blob: true }, { blob: true }] },
  // Mau, 13 dic 2026: the first boss of the 200-level path (dev/roadmap-200.md), the exam of Diurex and Doble capa.
  brochazo: { name: 'Don Brochazo', type: 'bosses', modes: ['levels'], can: ['counter', 'arrives'],
    text: 'Junta cuatro pipos de un color en un Grandote suyo. Si no hay, vuelve Pintor a un pipo para prepararlo. Te avisa un turno antes.', beat: 'Cada Grandote suyo que despegas le baja 4 de resistencia, y cada Pintor suyo, 1.', art: [{ c: 'r', painter: true }, { c: 'r' }] },
  // Mau, 13 dic 2026: the exam of Prisa en cadena and Prisa con premio (level 140).
  contrarreloj: { name: 'Contrarreloj', type: 'bosses', modes: ['levels'], can: ['counter', 'arrives'],
    // steps: by stretch of life, the counts of his chain Prisas and of his prize one (0: none); max: his at once
    params: { max: 4, steps: [[[4, 5], 0], [[3, 5], 5], [[3, 4, 5], 4]] },
    text: 'Vuelve Prisas en cadena a tus pipos y, cuando se enoja, también una Prisa con premio. Te avisa un turno antes.', beat: 'Cada Prisa suya que despegas antes de que llegue a cero le baja 1 de resistencia. La de premio te sigue dando dos piezas.', art: [{ c: 'o', rush: 4, rushChain: true }, { c: 'o', rush: 5, rushChain: true }, { c: 'r', rush: 5, rushPrize: true }] },
  // Mau, 13 dic 2026: the exam of Papel enrollado and Papel perforado (level 160). The name is a placeholder.
  pliegue: { name: 'Don Pliegue', type: 'bosses', modes: ['levels'], can: ['counter', 'arrives'],
    // size: the corner he rolls up; lines: its count; perfs: perforations in the whole fight; least: rows and columns
    // the board keeps; unroll and tear: what a roll won back and a perforation torn off take off him
    params: { size: 2, lines: 2, perfs: 3, least: 6, unroll: 2, tear: 3 },
    text: 'Enrolla una esquina del tablero y marca orillas perforadas. Te avisa un turno antes.', beat: 'Cada esquina suya que desenrollas le baja 2 de resistencia, y cada orilla perforada que desprendes, 3. Pero el tablero se achica.', art: [{ slot: 'fold', n: 2 }, { slot: 'perf' }, { c: 'y' }] },
  // Mau, 13 dic 2026: the last boss, the exam of the whole game in five acts (level 200).
  maestro: { name: 'Maestro Pipo', type: 'bosses', modes: ['levels'], can: ['counter', 'arrives'],
    params: { attacks: 2 }, // an act ends after so many attacks of his (or once its share of his life is gone)
    text: 'El examen final, en cinco actos: cada uno con el ataque de un jefe que ya venciste. Al cambiar de acto se limpia lo del anterior. Te avisa un turno antes.', beat: 'Cada acto se gana como se venció a su jefe. En el último aparece su figura: cúbrela entera a la vez para el golpe final.', art: [{ c: 'b', layers: ['y'] }, { c: 'g', crease: 'hv' }, { slot: 'trace' }] },
  // Mau, 13 dic 2026: the exam of Papel cuadriculado and Papel encerado (level 190).
  compas: { name: 'Don Compás', type: 'bosses', modes: ['levels'], can: ['counter', 'arrives'],
    params: { max: 3, scrape: 2 }, // max: his strips of wax at once; scrape: what one scraped off takes off him
    text: 'Traza tiras de cera donde armas: lo que pongas encima resbala. Te avisa un turno antes.', beat: 'Cada tira suya que cruzas con una línea se raspa entera y le baja 2 de resistencia. El papel cuadriculado te ayuda a despegar sin líneas.', art: 'wax' },
  // Mau, 13 dic 2026: the exam of Pipo Limpiador and Papel transparente (level 180).
  cristal: { name: 'Don Cristal', type: 'bosses', modes: ['levels'], can: ['counter', 'arrives'],
    params: { max: 4, sponge: 4 }, // max: his clear pipos, and his stains, at once; sponge: every so many trays one piece brings a Pipo Limpiador
    text: 'Vuelve transparentes a tus pipos y empaña el papel con manchas. Te avisa un turno antes.', beat: 'Cada pipo transparente suyo que vuelves sólido le baja 1 de resistencia, y cada mancha suya que limpias, 1. Los Limpiadores borran sus manchas.', art: [{ c: 'b', glass: true }, { slot: 'stain' }] },
  // Mau, 13 dic 2026: the exam of Marea de cinta and Prisa (level 110).
  rollo: { name: 'Don Rollo', type: 'bosses', modes: ['levels'], can: ['counter', 'spawns', 'arrives'],
    params: { tides: 2, len: 4, rushes: 3, count: [5, 7] }, // tides and rushes: his at once; len: a tide's longest; count: his Prisas' count
    text: 'Pega cintas que crecen por el tablero y vuelve Prisa a tus pipos. Te avisa un turno antes.', beat: 'Cada casilla de su cinta que quitas le baja 1 de resistencia, y cada Prisa suya que despegas antes de que llegue a cero, 1.', art: [{ c: 'g', rush: 3 }, { strip: 'h', a: true }, { strip: 'h', b: true }] },
  // Mau, 13 dic 2026: the exam of Broche and Pipo Cangrejo (level 70).
  remache: { name: 'Remache', type: 'bosses', modes: ['levels'], can: ['counter', 'arrives'],
    params: { max: 4, snip: 4 }, // max: his broches at once; snip: every so many trays one piece brings a Pipo Cangrejo
    text: '¡De aquí no se separa nadie! Une dos pipos vecinos con un broche. Te avisa un turno antes.', beat: 'Cada broche suyo que quitas le baja 1 de resistencia: despega los dos pipos juntos o córtalo con un Pipo Cangrejo.', art: [{ c: 'r', clip: [1, 0] }, { c: 'b', clip: [-1, 0] }] },
  // Mau, 13 dic 2026: the exam of Papel carbón and Pipo Arrugado (level 90).
  arrugon: { name: 'Arrugón', type: 'bosses', modes: ['levels'], can: ['counter', 'arrives'],
    params: { max: 4 }, // max: his Pipos Arrugados, and his prints, at once
    text: '¡A ver si puedes alisarme esto! Arruga pipos y deja huellas de carbón en casillas libres. Te avisa un turno antes.', beat: 'Cada Pipo Arrugado suyo que alisas le baja 1 de resistencia, y cada huella suya que limpias con un pipo de su color, 1.', art: [{ c: 'b', crease: 'hv' }, { slot: 'print', c: 'r' }] },
  capitas: { name: 'Jefe Capitas', type: 'bosses', modes: ['levels'], can: ['counter', 'arrives'],
    text: 'Le pega una capa o diurex a un pipo de tus filas más llenas. Te avisa un turno antes.', beat: 'Cada capa o tira de diurex que quitas le baja la resistencia.', art: [{ c: 'b', layers: ['y'] }, { old: 2, shade: 'r' }] },
  urraca: { name: 'Jefe Urraca', type: 'bosses', modes: ['levels'], can: ['counter'],
    text: 'Cada 3 a 5 turnos roba un pipo de tu fila más llena.', beat: 'Cada pipo que despegas le baja la resistencia. Completa tus filas antes de que te robe uno.', art: [{ c: 'y' }, { c: 'b' }] },
  cucu: { name: 'Jefe Cucú', type: 'bosses', modes: ['levels'], can: ['counter', 'spawns'],
    text: 'Cuando su cuenta llega a cero, mete una fila de cinta por abajo y empuja todo hacia arriba. Cada vez canta más seguido.', beat: 'Cada pipo que despegas le baja la resistencia.', art: 'strip' },
  borron: { name: 'Jefe Don Borrón', type: 'bosses', modes: ['levels'], can: ['counter'],
    text: 'Marca tres pipos de tus filas más llenas. Si no los despegas en tu siguiente turno, los borra.', beat: 'Despega sus pipos marcados. Cada uno le baja la resistencia.', art: [{ c: 'r', marked: true }, { c: 'b' }] },
  matasellos: { name: 'Jefe Matasellos', type: 'bosses', modes: ['levels'], can: ['counter', 'arrives'],
    text: 'Estampa sellos cada pocos turnos. Si todavía quedan sellos cuando vuelve a estampar, recupera 1 de resistencia.', beat: 'Cada sello que limpias le baja la resistencia. Si lo limpias en combo, también lo retrasas un turno.', art: [{ slot: 'seal' }, { c: 'g' }, { slot: 'seal' }] },
  fan: { name: 'Jefe Ventilador', type: 'bosses', modes: ['levels'], can: ['counter', 'arrives'],
    text: 'Cada pocos turnos sopla una fila y mueve sus pipos una casilla. Más adelante también sopla columnas. Un turno antes marca la línea y la dirección. Lo que está pegado no se mueve.', beat: 'Completa líneas que despeguen pipos que él movió. Cada una le baja la resistencia.', art: [{ c: 'b', blown: true }, { c: 'r', blown: true }, { c: 'y' }] },
  tinta: { name: 'Jefe Tinta', type: 'bosses', modes: ['levels'], can: ['counter', 'arrives'],
    text: 'Mancha pipos y les quita el color y la habilidad hasta que los limpias. Marca cuáles un turno antes.', beat: 'Cada mancha que limpias le baja la resistencia. Usa una línea, el Pincel, el Borrador o el Despegador.', art: [{ c: 'r', blot: true }, { c: 'b' }, { c: 'g', blot: true }] },
  nube: { name: 'Jefe Nube', type: 'bosses', modes: ['levels'], can: ['counter', 'arrives'],
    params: { lasts: 4 }, // lasts: pieces a cloud stays if nobody blows it away
    text: 'Un turno antes marca dónde va a tapar la parte del tablero que estás armando. Debajo todo sigue igual, pero ahí no puedes poner nada. Si no la quitas, se va sola después de cuatro piezas.', beat: 'Completa una línea que atraviese la nube o usa una flecha. La nube se va entera y cada casilla que liberas le baja la resistencia.', art: [{ c: 'b', cloud: true }, { cloud: true }, { c: 'y', cloud: true }] },
  sombra: { name: 'Jefe Sombra', type: 'bosses', modes: ['levels'], can: ['counter', 'arrives'],
    text: 'Copia la forma de tu siguiente pieza y pone la copia, sin color, lo más lejos que puede. Te avisa un turno antes.', beat: 'Cada pipo sombra que despegas le baja la resistencia. Cuando te avise, pon una pieza chica.', art: [{ shadow: true }, { shadow: true }, { c: 'b' }] },
  pegamento: { name: 'Jefe Pegamento', type: 'bosses', modes: ['levels'], can: ['counter', 'arrives'],
    text: 'Cada pocos turnos embarra pegamento en casillas y pipos. Marca dónde un turno antes.', beat: 'Quita sus manchas de pegamento para bajarle la resistencia. Si usas una ayuda, también cuenta.', art: [{ c: 'g', glue: true }, { slot: 'glue' }, { c: 'r', glue: true }] },
};
// The values, by mechanic.
export const P = Object.fromEntries(Object.entries(CATALOG).map(([k, m]) => [k, m.params || {}]));
