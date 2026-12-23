import { getSeenCells } from "./tacticalSight.js";

const trackers = new WeakMap();

const boardKeyOf = ({ width, terrain }) => `${width}:${terrain}`;

/** Posições de `from` a `to` em linha reta, como na conta do deslocamento. Com parede no caminho, só a chegada. */
function getPath(from, to, { width, terrain }) {
  const steps = Math.max(Math.abs(to.x - from.x), Math.abs(to.y - from.y));
  const path = [];
  for (let step = 1; step <= steps; step += 1) {
    const at = {
      ...to,
      x: Math.round(from.x + (to.x - from.x) * step / steps),
      y: Math.round(from.y + (to.y - from.y) * step / steps)
    };
    for (let y = at.y; y < at.y + at.height; y += 1) {
      for (let x = at.x; x < at.x + at.width; x += 1) if (terrain[y * width + x] === "wall") return [to];
    }
    path.push(at);
  }
  return path;
}

function createTracker(state, getSight, initial) {
  const cells = new Set(initial);
  const boardKey = boardKeyOf(state.scene);
  let scene = state.scene;
  let sight = 0;
  let places = new Map();

  function sync() {
    if (state.scene !== scene) {
      if (boardKeyOf(state.scene) !== boardKey) return false;
      scene = state.scene;
    }
    const allies = state.pieces.filter(({ side }) => side === "ally");
    const nextSight = getSight();
    const stops = allies.flatMap((piece) => {
      const before = places.get(piece.id);
      if (!before) return [piece];
      if (before.x === piece.x && before.y === piece.y) return nextSight === sight ? [] : [piece];
      return getPath(before, piece, scene);
    });
    places = new Map(allies.map((piece) => [piece.id, piece]));
    sight = nextSight;
    // Com o mapa inteiro à vista não há o que lembrar.
    if (sight) for (const index of getSeenCells(stops, scene, sight)) cells.add(index);
    return true;
  }

  const unsubscribe = state.subscribe(() => {
    if (sync()) return;
    // O mapa do encontro foi trocado, e os jogadores ainda não viram o novo.
    unsubscribe();
    if (trackers.get(state)?.cells === cells) trackers.delete(state);
  });
  return { cells, sync, unsubscribe };
}

/**
 * Quadrados que o grupo já viu neste mapa, contados a partir da primeira chamada, que é quando ele é mostrado aos
 * jogadores: arrumar as peças antes disso não revela nada. Fica em memória, com as peças. `getSight` diz a visão
 * dos jogadores agora, e `initial` traz o que já veio lembrado no QR.
 */
export function getExploredCells(state, getSight, initial = []) {
  let tracker = trackers.get(state);
  if (tracker && !tracker.sync()) {
    tracker.unsubscribe();
    tracker = null;
  }
  if (!tracker) {
    tracker = createTracker(state, getSight, initial);
    tracker.sync();
    trackers.set(state, tracker);
  }
  return tracker.cells;
}

/** Uma letra hexadecimal para cada quatro quadrados: o QR tem pouco espaço. */
export function packCells(cells, cellCount) {
  let text = "";
  for (let start = 0; start < cellCount; start += 4) {
    text += [0, 1, 2, 3].reduce((sum, bit) => sum + (cells.has(start + bit) ? 1 << bit : 0), 0).toString(16);
  }
  return text;
}

export const isPackedCells = (value, cellCount) => typeof value === "string"
  && value.length === Math.ceil(cellCount / 4) && /^[0-9a-f]*$/.test(value);

export function unpackCells(text, cellCount) {
  return Array.from({ length: cellCount }, (_, index) => index)
    .filter((index) => Number.parseInt(text[index >> 2], 16) & (1 << (index % 4)));
}
