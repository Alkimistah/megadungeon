// Alcance da visão na tela dos jogadores, em quadrados, nos temas em que ninguém vê longe.
// Plano das Trevas: 3 m. O mestre continua vendo o mapa inteiro.
export const PLAYER_SIGHT = { trevas: 2 };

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
    for (const index of reached) seen.add(index);
  }
  return seen;
}

/** Aliados, peças postas pelos jogadores e inimigos com algum quadrado à vista. */
export function getVisiblePieces(pieces, scene, squares) {
  const seen = getSeenCells(pieces, scene, squares);
  return pieces.filter((piece) => {
    if (piece.side !== "enemy" || piece.kind === "extra") return true;
    for (let y = piece.y; y < piece.y + piece.height; y += 1) {
      for (let x = piece.x; x < piece.x + piece.width; x += 1) {
        if (seen.has(y * scene.width + x)) return true;
      }
    }
    return false;
  });
}
