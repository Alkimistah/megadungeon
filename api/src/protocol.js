// Validação do que chega à sala. Só passam os campos listados aqui: um campo a mais, enviado por engano
// pela tela do mestre, é descartado antes de ser guardado ou repassado. As listas de terrenos, elementos e
// artes ficam no app (`src/tacticalShare.js`), para um tipo novo não exigir publicar a API de novo.
export const MAX_MESSAGE_CHARS = 256 * 1024;
const MAX_SIDE = 64;
const MAX_PIECES = 120;
const MAX_ENTRIES = 200;
const MAX_AREAS = 40;
const MAX_COLORS = 32;
const MAX_MARKS = 40;
const KINDS = new Set(["party", "enemy", "boss", "extra"]);
const POINT_PHASES = new Set(["start", "move", "end", "off"]);
const THEME_KEYS = ["theme", "ground", "flow"];

const isId = (value) => typeof value === "string" && /^[\w:-]{1,40}$/.test(value);
const isSlug = (value) => typeof value === "string" && /^[a-z0-9-]{1,40}$/.test(value);
const isText = (value, max) => typeof value === "string" && value.length <= max;
const isIntegerIn = (value, min, max) => Number.isInteger(value) && value >= min && value <= max;
const isObject = (value) => Boolean(value) && typeof value === "object" && !Array.isArray(value);
const INVALID = Symbol("inválido");

function check(valid) {
  if (!valid) throw INVALID;
}

function list(value, clean, max = MAX_ENTRIES) {
  check(Array.isArray(value) && value.length <= max);
  return value.map((entry) => {
    check(isObject(entry));
    return clean(entry);
  });
}

function cells(value, count) {
  check(Array.isArray(value) && value.length === count && value.every((cell) => cell === null || isSlug(cell)));
  return [...value];
}

function indices(value, count) {
  check(Array.isArray(value) && value.length <= count && value.every((index) => isIntegerIn(index, 0, count - 1)));
  return [...value];
}

function namedEffect({ name, effect }) {
  check(isText(name, 120) && (effect === undefined || isText(effect, 2000)));
  return { name, ...(effect === undefined ? {} : { effect }) };
}

function marker(entry, count) {
  check(entry.type === "objective" && (entry.label === undefined || isText(entry.label, 160)));
  check(entry.pieceId === undefined || isId(entry.pieceId));
  return {
    type: entry.type,
    ...(entry.pieceId === undefined ? { indices: indices(entry.indices, count) } : { pieceId: entry.pieceId }),
    ...(entry.label === undefined ? {} : { label: entry.label })
  };
}

function area({ label, color, indices: covered }, count) {
  check(isText(label, 80) && isIntegerIn(color, 0, MAX_COLORS - 1));
  return { label, color, indices: indices(covered, count) };
}

/** Área fixada por um jogador: vai com a forma, para o mestre e os outros jogadores poderem mexer nela. */
function playerArea(entry, boardWidth, boardHeight) {
  const { id, shape, size, color, name, ownerId, anchor, offset, vector, pinned, x, y } = entry;
  const isPair = (value, valid) => Array.isArray(value) && value.length === 2 && value.every(valid);
  check(isId(id) && isSlug(shape) && Number.isFinite(size) && size > 0 && size <= 100);
  check(isIntegerIn(color, 0, MAX_COLORS - 1) && isText(name, 40) && (ownerId === null || isId(ownerId)));
  check(isPair(offset, (value) => isIntegerIn(value, -1, 12)) && typeof pinned === "boolean");
  check(isPair(vector, (value) => Number.isFinite(value) && Math.abs(value) <= 1));
  check(isIntegerIn(x, 0, boardWidth) && isIntegerIn(y, 0, boardHeight));
  check(anchor === null || (isObject(anchor)
    && isIntegerIn(anchor.width, 1, 12) && isIntegerIn(anchor.height, 1, 12)
    && isIntegerIn(anchor.x, 0, boardWidth - anchor.width) && isIntegerIn(anchor.y, 0, boardHeight - anchor.height)));
  return {
    id, shape, size, color, name, ownerId, pinned, x, y,
    anchor: anchor && { x: anchor.x, y: anchor.y, width: anchor.width, height: anchor.height },
    offset: [...offset],
    vector: [...vector]
  };
}

function piece(entry, boardWidth, boardHeight) {
  const { id, name, glyph, side, kind, x, y, width, height, character, art, unflankable, down, marks } = entry;
  check(isId(id) && isText(name, 80) && isText(glyph, 8) && (side === "ally" || side === "enemy") && KINDS.has(kind));
  check(isIntegerIn(width, 1, 12) && isIntegerIn(height, 1, 12));
  check(isIntegerIn(x, 0, boardWidth - width) && isIntegerIn(y, 0, boardHeight - height));
  check((character === undefined || isSlug(character)) && (art === undefined || isSlug(art)));
  check((unflankable === undefined || unflankable === true) && (down === undefined || down === true));
  check(marks === undefined || (Array.isArray(marks) && marks.length <= MAX_MARKS && marks.every(isSlug)));
  return {
    id, name, glyph, side, kind, x, y, width, height,
    ...(character === undefined ? {} : { character }),
    ...(art === undefined ? {} : { art }),
    ...(unflankable === undefined ? {} : { unflankable }),
    ...(down === undefined ? {} : { down }),
    ...(marks === undefined ? {} : { marks: [...marks] })
  };
}

/** Cena limpa, ou null se algo não for válido. Quadrado `null` é o que os jogadores não veem. */
export function sanitizeScene(scene) {
  try {
    check(isObject(scene) && scene.v === 1);
    const { width, height, sight, info } = scene;
    check(isIntegerIn(width, 1, MAX_SIDE) && isIntegerIn(height, 1, MAX_SIDE) && isIntegerIn(sight, 0, MAX_SIDE));
    const count = width * height;
    const pieces = list(scene.pieces, (entry) => piece(entry, width, height), MAX_PIECES);
    check(new Set(pieces.map(({ id }) => id)).size === pieces.length);
    const theme = THEME_KEYS.filter((key) => scene[key] !== undefined).map((key) => {
      check(isSlug(scene[key]));
      return [key, scene[key]];
    });
    check(info === null || isObject(info));
    check(scene.mist === undefined || typeof scene.mist === "boolean");
    return {
      v: 1,
      ...Object.fromEntries(theme),
      width,
      height,
      sight,
      ...(scene.mist === undefined ? {} : { mist: scene.mist }),
      terrain: cells(scene.terrain, count),
      ...(scene.terrainBase === undefined ? {} : { terrainBase: cells(scene.terrainBase, count) }),
      features: list(scene.features, (entry) => {
        check(isSlug(entry.type));
        return { type: entry.type, indices: indices(entry.indices, count) };
      }),
      markers: list(scene.markers, (entry) => marker(entry, count)),
      ...(scene.areas === undefined ? {} : { areas: list(scene.areas, (entry) => area(entry, count), MAX_AREAS) }),
      ...(scene.playerAreas === undefined ? {} : {
        playerAreas: list(scene.playerAreas, (entry) => playerArea(entry, width, height), MAX_AREAS)
      }),
      ...(scene.traps === undefined ? {} : {
        traps: list(scene.traps, (entry) => {
          check(isSlug(entry.type));
          return { type: entry.type, indices: indices(entry.indices, count) };
        })
      }),
      climate: list(scene.climate, namedEffect),
      info: info === null ? null : {
        ...namedEffect(info),
        ...(info.features === undefined ? {} : { features: list(info.features, namedEffect) })
      },
      pieces
    };
  } catch (error) {
    if (error === INVALID) return null;
    throw error;
  }
}

/** Pedido de movimento de um jogador: só peça do grupo ou aliada, dentro do mapa. */
export function sanitizeMove(message, scene) {
  const target = scene?.pieces.find(({ id }) => id === message.pieceId);
  if (!target || target.side !== "ally" || !isId(message.requestId)) return null;
  if (!isIntegerIn(message.x, 0, scene.width - target.width)) return null;
  if (!isIntegerIn(message.y, 0, scene.height - target.height)) return null;
  return { pieceId: target.id, x: message.x, y: message.y, requestId: message.requestId };
}

/** Pedido de um jogador para fixar ou mudar uma área dos jogadores; `area: null` remove. */
export function sanitizeAreaRequest(message, scene) {
  if (!scene || !isId(message.requestId) || !isId(message.areaId)) return null;
  const base = { areaId: message.areaId, requestId: message.requestId };
  if (message.area === null) return { ...base, area: null };
  if (!isObject(message.area) || message.area.id !== message.areaId) return null;
  try {
    return { ...base, area: playerArea(message.area, scene.width, scene.height) };
  } catch (error) {
    if (error === INVALID) return null;
    throw error;
  }
}

/** Ponto aceso por alguém da sala. `who` é o personagem, para o nome e a cor; quem envia é identificado pela sala. */
export function sanitizePoint({ x, y, phase, who }, scene) {
  const isBetween = (value, max) => Number.isFinite(value) && value >= 0 && value <= max;
  if (!scene || !isBetween(x, scene.width) || !isBetween(y, scene.height) || !POINT_PHASES.has(phase)) return null;
  if (who !== undefined && !isSlug(who)) return null;
  return { x, y, phase, ...(who === undefined ? {} : { who }) };
}

export function sanitizeRequestIds(value) {
  return Array.isArray(value) ? value.filter(isId).slice(0, 50) : [];
}
