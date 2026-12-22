import { TACTICAL_FEATURE_LABELS, TACTICAL_HIDDEN_FEATURES, TACTICAL_MARKER_LABELS, TACTICAL_TERRAIN_LABELS } from "./tacticalTerrain.js";

/**
 * Armadilhas do mapa: o que fica preso a um lugar e só o mestre vê, até ativar. Cada uma é um bloco de
 * quadrados que anda inteiro. O deslocamento e a ativação ficam no estado das peças, não na cena.
 */
const TRAP_MARKERS = new Set(["trap", "pit", "web", "mechanism"]);

export const isTrapType = (type) => TRAP_MARKERS.has(type) || TACTICAL_HIDDEN_FEATURES.has(type);
export const isTrapMarker = (marker) => TRAP_MARKERS.has(marker.type) && !marker.pieceId;
export const isTrapFeature = (feature) => TACTICAL_HIDDEN_FEATURES.has(feature.type);

/** Nome que os jogadores leem: o do tipo, sem dizer qual é a armadilha. */
export function getTrapTypeLabel(type) {
  return TACTICAL_MARKER_LABELS[type] ?? TACTICAL_FEATURE_LABELS[type] ?? TACTICAL_TERRAIN_LABELS[type];
}

/** Separa os quadrados em blocos que se tocam, inclusive na diagonal. */
export function splitBlocks(indices, width) {
  const left = new Set(indices);
  const blocks = [];
  for (const start of indices) {
    if (!left.delete(start)) continue;
    const block = [start];
    for (const index of block) {
      const x = index % width;
      for (let dy = -1; dy <= 1; dy += 1) {
        for (let dx = -1; dx <= 1; dx += 1) {
          if (x + dx < 0 || x + dx >= width) continue;
          const next = index + dy * width + dx;
          if (left.delete(next)) block.push(next);
        }
      }
    }
    blocks.push(block.sort((a, b) => a - b));
  }
  return blocks;
}

function createTrap(type, label, indices, width, active = false) {
  const columns = indices.map((index) => index % width);
  const rows = indices.map((index) => Math.floor(index / width));
  const x = Math.min(...columns);
  const y = Math.min(...rows);
  return {
    id: `trap:${type}:${label}:${indices.join(",")}`,
    type,
    label,
    x,
    y,
    width: Math.max(...columns) - x + 1,
    height: Math.max(...rows) - y + 1,
    cells: indices.map((_, position) => [columns[position] - x, rows[position] - y]),
    active
  };
}

/** Armadilhas ativadas que o mestre enviou. */
export function readShownTraps(traps, width) {
  return (traps ?? []).filter(({ indices }) => indices.length)
    .map(({ type, indices }) => createTrap(type, getTrapTypeLabel(type), indices, width, true));
}

/** Armadilhas da cena, no lugar em que o mapa as sorteou. */
export function getSceneTraps(scene) {
  const traps = [];
  // Mapas antigos marcam a mesma armadilha quadrado a quadrado.
  const loose = new Map();
  for (const marker of (scene.markers ?? []).filter(isTrapMarker)) {
    const label = marker.label || getTrapTypeLabel(marker.type);
    if (marker.indices.length > 1) traps.push(createTrap(marker.type, label, marker.indices, scene.width));
    else if (marker.indices.length) {
      const key = `${marker.type}:${label}`;
      if (!loose.has(key)) loose.set(key, { type: marker.type, label, indices: [] });
      loose.get(key).indices.push(marker.indices[0]);
    }
  }
  for (const feature of (scene.features ?? []).filter(isTrapFeature)) {
    loose.set(feature, { type: feature.type, label: feature.label || getTrapTypeLabel(feature.type), indices: feature.indices });
  }
  for (const { type, label, indices } of loose.values()) {
    for (const block of splitBlocks([...new Set(indices)], scene.width)) traps.push(createTrap(type, label, block, scene.width));
  }
  return [...traps, ...readShownTraps(scene.traps, scene.width)];
}

export function getTrapIndices(trap, boardWidth) {
  return trap.cells.map(([x, y]) => (trap.y + y) * boardWidth + trap.x + x);
}

/** O que sai para os jogadores: só as ativadas, com o tipo e os quadrados. */
export function toShownTraps(traps, boardWidth) {
  return traps.filter(({ active }) => active).map((trap) => ({ type: trap.type, indices: getTrapIndices(trap, boardWidth) }));
}
