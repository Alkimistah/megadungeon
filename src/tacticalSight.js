// Alcance da visão na tela dos jogadores, em quadrados, nos temas em que ninguém vê longe.
// Plano das Trevas: 3 m. O mestre continua vendo o mapa inteiro.
export const PLAYER_SIGHT = { trevas: 2 };
// Neblina: "camuflagem total a criaturas a mais de 1,5 m".
export const MIST_SIGHT = 1;

export const SIGHT_OPTIONS = [
  { value: 0, label: "O mapa inteiro" },
  { value: 2, label: "Só 3 m em volta do grupo" },
  { value: MIST_SIGHT, label: "Só 1,5 m em volta do grupo" }
];

/** A neblina encobre criaturas, mas deixa ver o terreno esmaecido. Nas Trevas, nem ele. */
export function isMistMap({ theme, scene, climate }) {
  const entries = scene?.climate ?? climate ?? [];
  return !PLAYER_SIGHT[theme] && entries.some(({ name, rule }) => (rule ?? name) === "Neblina");
}

/** Visão dos jogadores num mapa: a escolha do mestre ou, sem ela, o padrão do tema e do clima. 0 é o mapa inteiro. */
export function getPlayerSight(tacticalMap, choice = null) {
  if (choice !== null) return choice;
  return PLAYER_SIGHT[tacticalMap.theme] ?? (isMistMap(tacticalMap) ? MIST_SIGHT : 0);
}

// A parede e a porta aparecem, mas escondem o que está atrás.
const OPAQUE = new Set(["wall", "door"]);

/** Quadrados a até `squares` das peças do grupo. A diagonal conta dobrado, como no resto da grade. */
export function getSeenCells(pieces, { width, height, terrain }, squares) {
  const seen = new Set();
  for (const piece of pieces) {
    if (piece.side !== "ally") continue;
    let edge = [];
    for (let y = piece.y; y < piece.y + piece.height; y += 1) {
      for (let x = piece.x; x < piece.x + piece.width; x += 1) edge.push(y * width + x);
    }
    const reached = new Set(edge);
    for (let step = 0; step < squares; step += 1) {
      const next = [];
      for (const index of edge) {
        if (OPAQUE.has(terrain[index])) continue;
        const x = index % width;
        for (const [ok, neighbor] of [
          [x > 0, index - 1], [x < width - 1, index + 1],
          [index >= width, index - width], [index < width * (height - 1), index + width]
        ]) {
          if (!ok || reached.has(neighbor)) continue;
          reached.add(neighbor);
          next.push(neighbor);
        }
      }
      edge = next;
    }
    // Em 1,5 m valem os oito quadrados em volta, os mesmos do corpo a corpo. A quina entre duas paredes não deixa ver.
    if (squares === 1) {
      for (let y = piece.y - 1; y <= piece.y + piece.height; y += piece.height + 1) {
        for (let x = piece.x - 1; x <= piece.x + piece.width; x += piece.width + 1) {
          if (x < 0 || y < 0 || x >= width || y >= height) continue;
          const inX = x < piece.x ? x + 1 : x - 1;
          const inY = y < piece.y ? y + 1 : y - 1;
          if (!OPAQUE.has(terrain[y * width + inX]) || !OPAQUE.has(terrain[inY * width + x])) reached.add(y * width + x);
        }
      }
    }
    for (const index of reached) seen.add(index);
  }
  return seen;
}

/**
 * Aliados e inimigos com algum quadrado à vista. Na tela dos jogadores, o inimigo avulso foi posto por eles e
 * aparece sempre; no ao vivo, quem o põe é o mestre, e `hideExtras` o esconde como os outros.
 */
export function getVisiblePieces(pieces, scene, squares, { hideExtras = false } = {}) {
  const seen = getSeenCells(pieces, scene, squares);
  return pieces.filter((piece) => {
    if (piece.side !== "enemy" || (piece.kind === "extra" && !hideExtras)) return true;
    for (let y = piece.y; y < piece.y + piece.height; y += 1) {
      for (let x = piece.x; x < piece.x + piece.width; x += 1) {
        if (seen.has(y * scene.width + x)) return true;
      }
    }
    return false;
  });
}
