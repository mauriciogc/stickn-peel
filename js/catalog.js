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
  peel: { name: 'Capas', type: 'goals', modes: ['levels'], can: [],
    text: 'Es una meta: cuenta cada capa que despegas. Cada vez que una línea le quita la de arriba a un pipo de doble capa, suma una.', art: 'goal' },
  clean: { name: 'Limpiar papel', type: 'goals', modes: ['levels'], can: [],
    text: 'Pon un pipo sobre una mancha y se mancha. Despégalo con una línea y la mancha se va. Las huellas del papel carbón también cuentan.', art: [{ slot: 'stain' }, { c: 'b', stained: true }] },
  tidy: { name: 'Limpieza profunda', type: 'goals', modes: ['levels'], can: [],
    text: 'Es una meta: deja pocas casillas ocupadas. El número dice cuántas te sobran. Cuentan pipos, cinta, cajas y grumos; las marcas del papel no. Se revisa al terminar cada jugada.', art: 'goal' },
  orders: { name: 'Pedidos que llegan', type: 'goals', modes: ['levels'], can: [],
    text: 'Arriba sale un pedido a la vez: una fila roja, dos líneas de golpe... Cúmplelo y llega el siguiente; el que sigue se ve chiquito. Cada jugada solo cumple el pedido de ahora.', art: 'goal' },
  trace: { name: 'Calcar', type: 'goals', modes: ['levels'], can: [],
    text: 'Cubre toda la figura con tus pipos. ¡No importa si sobresalen! Lo importante es cubrir todas las casillas marcadas al mismo tiempo.', art: [{ slot: 'trace' }, { c: 'g' }, { slot: 'trace' }] },
  plate: { name: 'Descubrir la lámina', type: 'goals', modes: ['levels'], can: [],
    text: '¡Hay un dibujo escondido! Despega los pipos de las casillas marcadas para descubrir todos sus pedacitos.', art: [{ slot: 'plate' }, { c: 'g' }, { slot: 'plate', shown: true }] },
  // Colección (Mau, 11 dic 2026): goal { set: { color: n, ... }, need }; art: its goal icon.
  set: { name: 'Colección', type: 'goals', modes: ['levels'], can: [],
    text: '¡Júntalos todos! Despega en una misma jugada los colores que muestra la meta y completas una colección. Otros colores no cuentan; si sobran, no pasa nada.', art: 'goal' },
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
  clip: { name: 'Broche', type: 'stickers', modes: ['levels'], can: ['color', 'paint', 'tough', 'dependents', 'board'],
    text: 'Une a dos pipos: solo se despegan si se van en la misma jugada. Si una línea se lleva a uno solo, el broche lo detiene. El Pipo Cangrejo y el Despegador lo quitan.', art: [{ c: 'r', clip: [1, 0] }, { c: 'b', clip: [-1, 0] }] },
  tide: { name: 'Marea de cinta', type: 'stickers', modes: ['levels', 'endless'], can: ['spawns', 'board'],
    params: { every: 3, endless: 0.5 }, // every: pieces between growths (a level may set its own); endless: chance a strip grows, once level 56 is won
    text: 'Esta cinta crece sola: cada 3 piezas se estira una casilla. Antes marca a dónde. Pon algo ahí y no crece. Una línea la quita, pero no cuenta como línea.', art: 'strip' },
  roll: { name: 'Rollo de diurex', type: 'stickers', modes: ['levels'], can: ['color', 'paint', 'pure', 'arrives'],
    text: 'Cada pieza que pones baja el rollo y pega un pipo de diurex donde está marcado. Despégalos todos.', art: [{ c: 'g', tape: true }, { c: 'r', tape: true }, { c: 'y', tape: true }] },

  // ---------- Pipos especiales ----------
  gum: { name: 'Chicle', type: 'pipos', modes: ['levels'], can: ['color', 'paint', 'pure', 'chain', 'piece', 'board'],
    text: 'Al despegarse se lleva a sus vecinos de su mismo color.', art: [{ c: 'g' }, { c: 'g', gum: true }, { c: 'g' }] },
  sleepy: { name: 'Dormilón', type: 'pipos', modes: ['levels'], can: ['color', 'paint', 'board'],
    text: 'Está dormido: su fila o columna no cuenta como de un solo color. Limpia una línea junto a él y despierta.', art: [{ c: 'b' }, { c: 'b', asleep: true }, { c: 'b' }] },
  black: { name: 'Camaleón negro', type: 'pipos', modes: ['levels'], can: ['board'],
    text: 'No tiene color. Lo primero que pongas a su lado le da su color, y se queda con él.', art: [{ c: 'b' }, { black: true }, { c: 'b' }] },
  snip: { name: 'Pipo Cangrejo', type: 'pipos', modes: ['levels'], can: ['color', 'paint', 'pure', 'board'],
    text: 'Al despegarse, sus tenazas cortan a sus vecinos de arriba, abajo y los lados: el pegamento, un pliegue, un broche, una tira de diurex o una capa.', art: [{ old: 2 }, { c: 'g', snip: true }, { c: 'b', layers: ['y'] }] },
  die: { name: 'Bordado', type: 'pipos', modes: ['levels'], can: ['color', 'paint', 'pure', 'board'],
    text: 'Por cada pipo bordado que despegas se abre una casilla bordada: la más cercana. El tablero crece.', art: [{ c: 'y', die: true }, { slot: 'shut' }, { slot: 'shut' }] },
  mail: { name: 'Entrega postal', type: 'pipos', modes: ['levels'], can: ['board'],
    text: 'Lleva al Pipo Cartero al buzón. Nada lo despega: cada fila que haces lo sube una casilla y cada columna lo lleva una a la derecha. Si algo le tapa el paso, espera.', art: [{ mail: true }, { slot: 'mailbox' }] },
  crumple: { name: 'Pipo Arrugado', type: 'pipos', modes: ['levels'], can: ['color', 'paint', 'pure', 'tough', 'board'],
    text: 'Está arrugado: necesita una fila y una columna. Cada una le plancha un pliegue; con los dos, se despega. Una fila y una columna de un jalón lo despegan de una.', art: [{ c: 'b', crease: 'hv' }, { c: 'b', crease: 'v' }] },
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
    params: { from: 3, to: 9, prize: 2, points: 100 }, // prize: pieces a Prisa con premio gives (points: in Infinito)
    text: 'Su número baja con cada pieza que pones. Si llega a cero, queda pegado con diurex.', art: [{ c: 'g', rush: 3 }, { c: 'r', rush: 1 }] },
  // Prisa avanzada (Mau, 11 dic 2026): the same Prisa with a ring that changes what counts (values in rush's params).
  rushColor: { name: 'Prisa de color', type: 'pipos', modes: ['levels'], can: ['color', 'paint', 'pure', 'counter', 'board'],
    text: 'Su número solo baja cuando pones una pieza de su color. Si llega a cero, queda pegado con diurex.', art: [{ c: 'b', rush: 3, rushc: true }, { c: 'r', rush: 2, rushc: true }] },
  rushChain: { name: 'Prisa en cadena', type: 'pipos', modes: ['levels'], can: ['color', 'paint', 'pure', 'counter', 'board'],
    text: 'Si llega a cero, se pega con diurex y a las Prisas que tiene al lado les baja 1. Despégala antes y no pasa nada.', art: [{ c: 'o', rush: 1, rushChain: true }, { c: 'g', rush: 2, rushChain: true }] },
  rushPrize: { name: 'Prisa con premio', type: 'pipos', modes: ['levels'], can: ['color', 'paint', 'pure', 'counter', 'board'],
    text: 'Si la despegas antes de que llegue a cero, te da 2 piezas más. Si llega a cero, se pega con diurex y no da nada.', art: [{ c: 'r', rush: 3, rushPrize: true }] },
  accordion: { name: 'Pipo Acordeón', type: 'pipos', modes: ['levels'], can: ['color', 'paint', 'pure', 'spawns', 'board'],
    params: { every: 3, max: 3 }, // every: pieces between growths; max: its squares at most
    text: 'Cada 3 piezas estira su fuelle una casilla, hasta medir 3. Es un solo pipo: una línea que toque cualquier parte se lo lleva entero, y cada casilla cuenta para su color.', art: [{ c: 'g', acc: [1, 0], stretch: true }, { c: 'g', fold: [-1, 0] }, { c: 'g', fold: [-2, 0], tip: true }] },
  magnet: { name: 'Pipo Imán', type: 'pipos', modes: ['levels'], can: ['color', 'paint', 'pure', 'counter', 'board'],
    params: { every: 2 },
    text: 'Cada 2 piezas jala hacia él al primer pipo de cada lado, una casilla, si hay un hueco entre los dos. Lo que está pegado no se mueve.', art: [{ c: 'y' }, { c: 'r', magnet: 2 }] },
  mom: { name: 'Mamá pipo', type: 'pipos', modes: ['levels'], can: ['color', 'paint', 'pure', 'counter', 'spawns', 'dependents', 'board'],
    params: { every: 2, limit: 4 }, // limit: babies each mom puts down at most; a level may set 4 to 8 with momBabies
    text: 'Cada 2 piezas pone un bebé a su alrededor, hasta llenar su cuenta. Los bebés no se despegan con líneas: se van todos cuando despegas a su mamá.', art: [{ c: 'r', mom: 2 }, { c: 'r', baby: [0, 0] }] },
  mirror: { name: 'Pipo Espejo', type: 'pipos', modes: ['levels'], can: ['board'],
    text: 'Es plateado y no tiene color. Copia al primer pipo especial que le quede al lado: su color y lo que hace, para siempre. Hasta que copia, nada lo despega. Cada copia cuenta.', art: [{ c: 'b', holo: true }, { mirror: true }, { c: 'b', holo: true, mirrored: true }] },
  holo: { name: 'Holo', type: 'pipos', modes: ['levels', 'endless'], can: ['color', 'paint', 'pure', 'piece'],
    params: { chance: 0.05, points: 50, goal: 2 }, // goal: what it adds to each color goal whose color is in its line
    text: 'Brilla. Al despegarlo suma 2 a cada meta de color que tenga su color en esa línea.', art: [{ c: 'b', holo: true }, { c: 'r', holo: true }] },

  // ---------- Papel y superficies ----------
  shape: { name: 'Tablero con figura', type: 'paper', modes: ['levels', 'daily'], can: [],
    text: 'Los huecos de afuera no cuentan: una fila se despega cuando sus casillas están llenas.', art: null },
  themes: { name: 'Colores nuevos', type: 'paper', modes: ['endless'], can: [] },
  torn: { name: 'Papel rasgado', type: 'paper', modes: ['levels'], can: [],
    text: 'Ahí el papel está roto: no se pone nada y las líneas se llenan sin esa casilla. Una línea que pase junto a ella la repara.', art: [{ c: 'g' }, { slot: 'torn' }, { c: 'r' }] },
  glue: { name: 'Mancha de pegamento', type: 'paper', modes: ['levels'], can: [],
    text: 'Puedes poner encima, pero el pipo queda pegado: la primera línea solo le quita el pegamento y la siguiente lo despega. Pegado no cuenta para tus metas de color.', art: [{ slot: 'glue' }, { c: 'r', glue: true }, { c: 'r' }] },
  carbon: { name: 'Papel carbón', type: 'paper', modes: ['levels'], can: [],
    text: 'Lo que despegas ahí deja una huella de su color. Solo la limpia otro pipo del mismo color despegado encima.', art: [{ slot: 'carbon' }, { slot: 'print', c: 'r' }, { c: 'r' }] },

  // ---------- Ayudas y recompensas ----------
  gift: { name: 'Regalos', type: 'helps', modes: ['levels'], can: ['color', 'paint', 'pure', 'piece', 'board'],
    params: { chance: 0.04 },
    text: 'Despega un pipo regalo con una línea y te da una ayuda. Se guardan abajo, y las que ganes en un nivel son tuyas cuando lo ganas.', art: [{ c: 'r', gift: true }, { c: 'b', gift: true }] },
  undo: { name: 'Deshacer', type: 'helps', modes: ['levels'], can: [],
    text: 'Regresa tu último movimiento: la última pieza que pusiste o la última ayuda que usaste.', art: 'help' },
  // from: the level number its gifts start bringing it in (Deshacer with the gifts, 8; then one new help at a time).
  rainbow: { name: 'Arcoíris', type: 'helps', modes: ['levels'], can: ['pure'], from: 10,
    text: 'Un pipo de todos los colores. Arrástralo a cualquier casilla: en una línea cuenta como el color que más tenga.', art: 'help' },
  more: { name: 'Multipipo', type: 'helps', modes: ['levels'], can: [], from: 16,
    params: { pieces: 2 },
    text: 'Te da 2 piezas más.', art: 'help' },
  rotate: { name: 'Girar', type: 'helps', modes: ['levels'], can: [], from: 31,
    text: 'Toca Girar y luego una pieza: cada toque la gira un cuarto de vuelta. Se gasta al poner la pieza girada.', art: 'help' },
  scissors: { name: 'Tijeras', type: 'helps', modes: ['levels'], can: [], from: 38,
    text: 'Toca Tijeras y luego la pieza justo donde quieras cortarla: se corta en línea recta por ahí. Las dos mitades cuentan como una sola pieza. Se gasta al poner la primera mitad.', art: 'help' },
  eraser: { name: 'Borrador', type: 'helps', modes: ['levels'], can: [], from: 42,
    text: 'Toca Borrador y luego un pipo normal del tablero: se borra y su casilla queda vacía. No gasta pieza ni da puntos. Los pipos especiales y lo que tiene protección no se borran; a uno pegado solo le quita el pegamento y a uno arrugado, un pliegue.', art: 'help' },
  peeler: { name: 'Despegador', type: 'helps', modes: ['levels'], can: [], from: 54,
    text: 'Toca Despegador y luego algo protegido del tablero: pierde una protección, como si una línea lo tocara. Pegamento, diurex, doble capa, cajas, cinta, pipos de diurex y broches. A un pipo arrugado le plancha todos los pliegues. Lo que queda libre se queda en su casilla.', art: 'help' },
  repaper: { name: 'Repapel', type: 'helps', modes: ['levels'], can: [], from: 64,
    text: 'Cambia las piezas que te quedan por otras nuevas. No gasta pieza.', art: 'help' },
  brush: { name: 'Pincel', type: 'helps', modes: ['levels'], can: [], from: 72,
    text: 'Toca Pincel, luego un pipo del tablero y elige su nuevo color. Conserva lo que es: estrella, Prisa, flecha... Un grandote se pinta entero y una mamá con sus bebés.', art: 'help' },

  fold: { name: 'Papel enrollado', type: 'paper', modes: ['levels'], can: [], // (it was Papel plegado: Mau, 11 dic 2026)
    params: { lines: 3 }, // lines: a roll's count when the level does not say (def.fold)
    text: 'Una parte del papel viene enrollada: ahí no cabe nada. Cada línea que hagas le baja 1; a cero se enrolla del todo y aparecen casillas nuevas, con lo que tenía guardado.', art: [{ slot: 'fold', n: 3 }] },
  perf: { name: 'Papel perforado', type: 'paper', modes: ['levels'], can: [],
    text: 'Llena la línea perforada y todo lo que hay más allá se va, pipos y casillas: los pipos cuentan para tus metas. ¡Limpias más, pero te queda menos espacio!', art: [{ slot: 'perf' }, { c: 'b' }, { c: 'r' }] },

  // ---------- Jefes de papelería ----------
  boss: { name: 'Jefe', type: 'bosses', modes: ['levels'], can: ['counter', 'spawns', 'arrives'],
    text: 'Cada pocos turnos escupe grumos al tablero.', beat: 'Cada pipo que despegas le quita resistencia.', art: [{ blob: true }, { blob: true }] },
  urraca: { name: 'Jefe Urraca', type: 'bosses', modes: ['levels'], can: ['counter'],
    text: 'Cada 3 a 5 turnos se roba un pipo de tu fila más llena. No dejes filas a medias.', beat: 'Cada pipo que despegas le quita resistencia.', art: [{ c: 'y' }, { c: 'b' }] },
  cucu: { name: 'Jefe Cucú', type: 'bosses', modes: ['levels'], can: ['counter', 'spawns'],
    text: 'Cuando su cuenta llega a 0, mete una fila de cinta por abajo y sube todo. Cada vez canta más seguido.', beat: 'Cada pipo que despegas le quita resistencia.', art: 'strip' },
  borron: { name: 'Jefe Don Borrón', type: 'bosses', modes: ['levels'], can: ['counter'],
    text: 'Marca 3 pipos de tus filas más llenas. Si no los despegas en tu siguiente turno, los borra.', beat: 'Cada pipo marcado que despegas le quita resistencia.', art: [{ c: 'r', marked: true }, { c: 'b' }] },
  matasellos: { name: 'Jefe Matasellos', type: 'bosses', modes: ['levels'], can: ['counter', 'arrives'],
    text: 'Estampa sellos en el papel cada pocos turnos.', beat: 'Cada sello que limpias le quita resistencia y, en combo, lo retrasa un turno. Si dejas sellos cuando vuelve a sellar, recupera&nbsp;1.', art: [{ slot: 'seal' }, { c: 'g' }, { slot: 'seal' }] },
  fan: { name: 'Jefe Ventilador', type: 'bosses', modes: ['levels'], can: ['counter', 'arrives'],
    text: 'Cada pocos turnos sopla una fila (y después también columnas): sus pipos se recorren una casilla. Un turno antes marca la línea y hacia dónde. Lo pegado no se mueve.', beat: 'Cada línea que despega un pipo que él movió le quita resistencia.', art: [{ c: 'b', blown: true }, { c: 'r', blown: true }, { c: 'y' }] },
  tinta: { name: 'Jefe Tinta', type: 'bosses', modes: ['levels'], can: ['counter', 'arrives'],
    text: 'Mancha tus pipos con tinta: pierden su color y lo que hacen hasta que los limpias. Un turno antes marca cuáles.', beat: 'Cada mancha que limpias le quita resistencia: con una línea o con el Pincel, el Borrador o el Despegador.', art: [{ c: 'r', blot: true }, { c: 'b' }, { c: 'g', blot: true }] },
  nube: { name: 'Jefe Nube', type: 'bosses', modes: ['levels'], can: ['counter', 'arrives'],
    params: { lasts: 4 }, // lasts: pieces a cloud stays if nobody blows it away
    text: 'Tapa con una nube la parte donde estás armando: ahí no se pone nada, pero lo de abajo sigue igual. Un turno antes marca dónde. Si nadie la quita, se va sola en 4 piezas.', beat: 'Haz una línea que pase por la nube (o una flecha): se disipa toda y cada casilla le quita resistencia.', art: [{ c: 'b', cloud: true }, { cloud: true }, { c: 'y', cloud: true }] },
  sombra: { name: 'Jefe Sombra', type: 'bosses', modes: ['levels'], can: ['counter', 'arrives'],
    text: 'Copia la forma de tu pieza y la pone, sin color, lo más lejos que puede. Un turno antes avisa: copia la siguiente que pongas.', beat: 'Cada pipo sombra que despegas le quita resistencia. Cuando avise, dale una pieza chica.', art: [{ shadow: true }, { shadow: true }, { c: 'b' }] },
  pegamento: { name: 'Jefe Pegamento', type: 'bosses', modes: ['levels'], can: ['counter', 'arrives'],
    text: 'Cada pocos turnos embarra pegamento en casillas y pipos. Un turno antes marca dónde.', beat: 'Cada mancha de pegamento que quitas le quita resistencia, también con ayudas.', art: [{ c: 'g', glue: true }, { slot: 'glue' }, { c: 'r', glue: true }] },
};
// The values, by mechanic.
export const P = Object.fromEntries(Object.entries(CATALOG).map(([k, m]) => [k, m.params || {}]));
