import { isCrossable } from "./tacticalMarks.js";

export const MOVE_TYPES = [
  { id: "normal", label: "Normal" },
  { id: "fly", label: "Voo" },
  { id: "swim", label: "Natação" },
  { id: "climb", label: "Escalada" }
];

export const MOVE_SPEEDS = [3, 6, 9, 12, 15];
export const DEFAULT_MOVE = { type: "normal", meters: 9 };

const METERS_PER_SQUARE = 1.5;
const GROUND_BLOCKERS = new Set(["wall", "lava", "abyss"]);
const FLIGHT_BLOCKERS = new Set(["wall"]);
const WATER_TERRAIN = ["deep-water", "current", "water"];
const CLIMBABLE_TERRAIN = ["escarpment", "tree"];
const STOPPING_TERRAIN = new Set(["pit", "cliff"]);
const DIFFICULT_TERRAIN = new Set(["difficult", "foliage", "swamp", "wet", "shallow-lava"]);

export function isDoubleTap(previous, current, delayMs = 400) {
  if (!previous) return false;
  const elapsed = current.time - previous.time;
  return previous.pieceId === current.pieceId && previous.x === current.x && previous.y === current.y &&
    elapsed >= 0 && elapsed <= delayMs;
}

export function formatSpeed(meters) {
  return `${String(meters).replace(".", ",")} m (${meters / METERS_PER_SQUARE} q)`;
}

function footprintIndices(x, y, piece, boardWidth) {
  const indices = [];
  for (let row = y; row < y + piece.height; row++) {
    for (let column = x; column < x + piece.width; column++) {
      indices.push(row * boardWidth + column);
    }
  }
  return indices;
}

// Quem está três categorias de tamanho acima ou abaixo pode ser atravessado (Livro Básico p. 238). O lado da peça só garante
// essa diferença entre 1 quadrado (Médio ou menor) e 6 (Colossal); nos outros casos a mesa arrasta a peça.
const canCrossBySize = (piece, other) => Math.max(piece.width, other.width) >= 6 && Math.min(piece.width, other.width) === 1;

/**
 * Onde a peça pode terminar o movimento, com o custo de cada posição. Ninguém termina em cima de um inimigo de pé, e só o voo,
 * a diferença de tamanho ou a marca de caído ou indefeso deixa passar. Acrobacia e atropelar são da mesa, no arraste.
 */
export function getReachableSquares(scene, pieces, pieceId, { type, meters }) {
  const reachable = new Map();
  const piece = pieces.find(candidate => candidate.id === pieceId);
  if (!piece || !MOVE_TYPES.some(moveType => moveType.id === type)) return reachable;

  const { width, height, terrain } = scene;
  const flying = type === "fly";
  const mustStop = type === "normal" || type === "swim";
  const blockers = flying ? FLIGHT_BLOCKERS : GROUND_BLOCKERS;
  const difficultTerrain = new Set();
  if (!flying) {
    for (const id of DIFFICULT_TERRAIN) difficultTerrain.add(id);
    if (type !== "swim") {
      for (const id of WATER_TERRAIN) difficultTerrain.add(id);
    }
    if (mustStop) {
      for (const id of CLIMBABLE_TERRAIN) difficultTerrain.add(id);
      for (const id of STOPPING_TERRAIN) difficultTerrain.add(id);
    }
  }

  const difficultSquares = new Set();
  for (const feature of scene.features ?? []) {
    if ((feature.type === "tree" || DIFFICULT_TERRAIN.has(feature.type)) &&
        difficultTerrain.has(feature.type)) {
      for (const index of feature.indices) difficultSquares.add(index);
    }
  }
  const enemySquares = new Set();
  const uncrossableSquares = new Set();
  const startSquares = new Set(footprintIndices(piece.x, piece.y, piece, width));
  for (const other of pieces) {
    if (other.side === piece.side || other.down) continue;
    const squares = footprintIndices(other.x, other.y, other, width);
    // Quem já está em cima do inimigo, posto pelo arraste, precisa poder sair.
    const canCross = flying || canCrossBySize(piece, other) || isCrossable(other) || squares.some(index => startSquares.has(index));
    for (const index of squares) {
      difficultSquares.add(index);
      enemySquares.add(index);
      if (!canCross) uncrossableSquares.add(index);
    }
  }

  function passableFootprint(x, y) {
    if (x < 0 || y < 0 || x + piece.width > width || y + piece.height > height) return null;
    const footprint = footprintIndices(x, y, piece, width);
    return footprint.some(index => blockers.has(terrain[index])) ? null : footprint;
  }

  const start = piece.y * width + piece.x;
  reachable.set(start, 0);
  const budget = meters / METERS_PER_SQUARE;
  // A terminal arrival can be cheaper than an arrival that permits further movement.
  const continuingCosts = new Map([[start, 0]]);
  // Dijkstra visits the queues in increasing order of their integer costs.
  const pendingByCost = [[start]];

  for (let cost = 0; cost < pendingByCost.length; cost++) {
    for (const position of pendingByCost[cost] ?? []) {
      if (continuingCosts.get(position) !== cost) continue;
      const x = position % width;
      const y = Math.floor(position / width);
      const occupied = new Set(footprintIndices(x, y, piece, width));
      const inTrench = !flying && [...occupied].some(index => terrain[index] === "trench");

      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          if (dx === 0 && dy === 0) continue;
          const nextX = x + dx;
          const nextY = y + dy;
          const next = passableFootprint(nextX, nextY);
          if (!next || next.some(index => uncrossableSquares.has(index))) continue;

          const diagonal = dx !== 0 && dy !== 0;
          if (diagonal && !passableFootprint(nextX, y) && !passableFootprint(x, nextY)) continue;

          const entered = next.filter(index => !occupied.has(index));
          const leavesTrench = inTrench && !next.some(index => terrain[index] === "trench");
          const difficult = leavesTrench || entered.some(index =>
            difficultTerrain.has(terrain[index]) || difficultSquares.has(index));
          const nextCost = cost + (diagonal ? 2 : 1) * (difficult ? 2 : 1);
          if (nextCost > budget) continue;

          const destination = nextY * width + nextX;
          const canEnd = !next.some(index => enemySquares.has(index));
          if (canEnd && nextCost < (reachable.get(destination) ?? Infinity)) {
            reachable.set(destination, nextCost);
          }

          const stops = mustStop && entered.some(index => STOPPING_TERRAIN.has(terrain[index]));
          if (!stops && nextCost < (continuingCosts.get(destination) ?? Infinity)) {
            continuingCosts.set(destination, nextCost);
            (pendingByCost[nextCost] ??= []).push(destination);
          }
        }
      }
    }
  }

  return reachable;
}
