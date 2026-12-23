import { canAct } from "./tacticalMarks.js";

// Flanqueamento na grade (Livro Básico, p. 239): dois aliados em corpo a corpo com o mesmo alvo, em lados opostos dele.
// O app mostra a posição sempre que ela existe, menos com quem não pode agir ou caiu com 0 PV. Arma e o +2 são decididos na mesa.
const BLOCKERS = new Set(["wall"]);
const NO_FOOTING = new Set(["wall", "lava", "abyss"]);
const EPSILON = 1e-9;

/** Criatura cuja ficha diz, sem condição, que ela não pode ser flanqueada. */
export function isUnflankable(creature) {
  if (!creature) return false;
  const texts = [creature.stats?.senses, creature.stats?.defensesText, ...(creature.abilities ?? []).map(({ text }) => text)];
  return texts.some((text) => typeof text === "string" && text.split(/[.;]/).some((sentence) =>
    /(?:não pode ser|nunca fica)\b.*\bflanquead[oa]/i.test(sentence) && !/^\s*(?:se|quando|enquanto)\s/i.test(sentence)));
}

function cellCenters({ x, y, width, height }) {
  const centers = [];
  for (let row = 0; row < height; row += 1) {
    for (let column = 0; column < width; column += 1) centers.push([x + column + 0.5, y + row + 0.5]);
  }
  return centers;
}

// Quadrados de distância num eixo; 0 quando os dois se sobrepõem nele.
const gap = (a, aSize, b, bSize) => Math.max(b - (a + aSize - 1), a - (b + bSize - 1), 0);

/** O alcance natural é igual ao espaço da criatura (tabela 1-21). A diagonal conta dobrado, menos no quadrado vizinho. */
export function isInMelee(piece, target) {
  const dx = gap(piece.x, piece.width, target.x, target.width);
  const dy = gap(piece.y, piece.height, target.y, target.height);
  if (!dx && !dy) return false;
  return Math.max(dx, dy) === 1 || dx + dy <= piece.width;
}

/** Onde a linha entra e sai do alvo, se for por dois lados ou dois vértices opostos. Null se não for. */
function crossOpposite(from, to, target) {
  const start = [target.x, target.y];
  const end = [target.x + target.width, target.y + target.height];
  for (const axis of [0, 1]) {
    const other = 1 - axis;
    const isForward = from[axis] < start[axis] && to[axis] > end[axis];
    if (!isForward && !(from[axis] > end[axis] && to[axis] < start[axis])) continue;
    const points = [start[axis], end[axis]].map((side) => {
      const point = [];
      point[axis] = side;
      point[other] = from[other] + (side - from[axis]) * (to[other] - from[other]) / (to[axis] - from[axis]);
      return point;
    });
    if (points.some((point) => point[other] < start[other] - EPSILON || point[other] > end[other] + EPSILON)) continue;
    return isForward ? points : points.reverse();
  }
  return null;
}

/** Há parede no caminho? Encostar na quina dela não conta. */
function isWalled([fromX, fromY], [toX, toY], { width, terrain }) {
  const steps = Math.ceil(Math.max(Math.abs(toX - fromX), Math.abs(toY - fromY)) * 20);
  const isEdge = (value) => Math.abs(value - Math.round(value)) < 0.01;
  for (let step = 1; step < steps; step += 1) {
    const x = fromX + (toX - fromX) * step / steps;
    const y = fromY + (toY - fromY) * step / steps;
    if (!isEdge(x) && !isEdge(y) && BLOCKERS.has(terrain[Math.floor(y) * width + Math.floor(x)])) return true;
  }
  return false;
}

/** Linha mais curta entre os dois que atravessa o alvo. De criatura grande, ela pode sair de qualquer quadrado dela. */
function findFlankLine(a, b, target, scene) {
  let best = null;
  for (const from of cellCenters(a)) {
    for (const to of cellCenters(b)) {
      const length = Math.hypot(to[0] - from[0], to[1] - from[1]);
      if (best && length >= best.length - EPSILON) continue;
      const crossing = crossOpposite(from, to, target);
      if (crossing && !isWalled(from, to, scene)) best = { from, to, crossing, length };
    }
  }
  return best;
}

/**
 * Flanqueamentos entre as peças recebidas, dos dois lados. Quem chama passa só o que a tela mostra: um inimigo
 * que os jogadores não veem não pode aparecer aqui.
 */
export function getFlanks(pieces, scene) {
  const flanks = [];
  for (const target of pieces) {
    if (target.unflankable || target.down) continue;
    const attackers = pieces.filter((piece) => piece.side !== target.side && canAct(piece) && isInMelee(piece, target));
    attackers.forEach((a, index) => {
      for (const b of attackers.slice(index + 1)) {
        const line = findFlankLine(a, b, target, scene);
        if (line) flanks.push({ targetId: target.id, attackerIds: [a.id, b.id], side: a.side, from: line.from, to: line.to, crossing: line.crossing });
      }
    });
  }
  return flanks;
}

/** Lugares livres de onde a peça flanquearia alguém com um aliado, como `[x, y]`. */
export function getFlankingSpots(pieceId, pieces, scene) {
  const piece = pieces.find(({ id }) => id === pieceId);
  if (!piece || !canAct(piece)) return [];
  const others = pieces.filter(({ id, down }) => id !== pieceId && !down);
  const occupied = new Set(others.flatMap(cellCenters).map(String));
  const targets = others.filter(({ side, unflankable }) => side !== piece.side && !unflankable).map((target) => ({
    target,
    partners: others.filter((other) => other.side === piece.side && canAct(other) && isInMelee(other, target))
  })).filter(({ partners }) => partners.length);
  if (!targets.length) return [];

  const spots = [];
  for (let y = 0; y <= scene.height - piece.height; y += 1) {
    for (let x = 0; x <= scene.width - piece.width; x += 1) {
      if (x === piece.x && y === piece.y) continue;
      const place = { ...piece, x, y };
      const near = targets.filter(({ target }) => isInMelee(place, target));
      if (!near.length) continue;
      const isFree = cellCenters(place).every((center) => !occupied.has(String(center))
        && !NO_FOOTING.has(scene.terrain[Math.floor(center[1]) * scene.width + Math.floor(center[0])]));
      if (isFree && near.some(({ target, partners }) => partners.some((partner) => findFlankLine(place, partner, target, scene)))) {
        spots.push([x, y]);
      }
    }
  }
  return spots;
}
