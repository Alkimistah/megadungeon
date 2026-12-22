import { getHiddenPieceIds, isValidPlayerScene, toPlayerScene } from "./tacticalShare.js";
import { readLegacyTacticalScene } from "./tacticalScene.js";
import { getSeenCells, getVisiblePieces } from "./tacticalSight.js";

/**
 * Nomes públicos das peças de um mapa. Cada peça ganha o seu na primeira vez em que os jogadores a veem e o
 * mantém: o número não muda se ela some e volta, nem conta quantas ainda estão escondidas.
 */
export function createPublicIds() {
  const byPiece = new Map();
  const counts = { ally: 0, enemy: 0, boss: 0 };
  return {
    of(piece) {
      if (!byPiece.has(piece.id)) {
        const group = piece.side === "ally" ? "ally" : piece.kind === "boss" ? "boss" : "enemy";
        const number = ++counts[group];
        byPiece.set(piece.id, { id: `${group}-${number}`, number });
      }
      return byPiece.get(piece.id);
    },
    findPieceId: (publicId) => [...byPiece].find(([, { id }]) => id === publicId)?.[0] ?? null
  };
}

/** Peças que os jogadores veem agora: sem criatura escondida e sem inimigo fora da visão. */
export function getLivePieces(scene, pieces, sight) {
  const hidden = getHiddenPieceIds(scene);
  const known = pieces.filter((piece) => !hidden.has(piece.id));
  return sight ? getVisiblePieces(known, scene, sight, { hideExtras: true }) : known;
}

/**
 * Cena que sai da tela do mestre: a do QR, sem nada fora da visão dos jogadores. O corte é feito aqui, antes
 * do envio, porque a API e o aparelho dos jogadores não podem receber o que o escuro esconde.
 */
export function toLiveScene(tacticalMap, pieces, { sight, publicIds }) {
  const scene = readLegacyTacticalScene(tacticalMap);
  const visible = getLivePieces(scene, pieces, sight);
  const playerScene = toPlayerScene(tacticalMap, visible, { sight });

  // `toPlayerScene` devolve as peças na mesma ordem, com ids e números de cada exportação.
  const idByExport = new Map(playerScene.pieces.map(({ id }, index) => [id, publicIds.of(visible[index])]));
  const livePieces = playerScene.pieces.map((piece) => {
    const { id, number } = idByExport.get(piece.id);
    if (piece.side === "ally") return { ...piece, id };
    const isBoss = piece.kind === "boss";
    return { ...piece, id, name: `${isBoss ? "Chefe" : "Inimigo"} ${number}`, glyph: `${isBoss ? "C" : "I"}${number}` };
  });
  const markers = playerScene.markers.map((marker) => (
    marker.pieceId ? { ...marker, pieceId: idByExport.get(marker.pieceId).id } : marker
  ));
  if (!sight) return { ...playerScene, markers, pieces: livePieces };

  const seen = getSeenCells(pieces, scene, sight);
  const onlySeen = (cells) => cells.map((cell, index) => (seen.has(index) ? cell : null));
  const cutIndices = (entries) => entries
    .map((entry) => (entry.indices ? { ...entry, indices: entry.indices.filter((index) => seen.has(index)) } : entry))
    .filter((entry) => !entry.indices || entry.indices.length);
  return {
    ...playerScene,
    terrain: onlySeen(playerScene.terrain),
    ...(playerScene.terrainBase ? { terrainBase: onlySeen(playerScene.terrainBase) } : {}),
    features: cutIndices(playerScene.features),
    markers: cutIndices(markers),
    pieces: livePieces
  };
}

/** Lê a cena recebida, que é dado não confiável. Quadrado fora da visão vira chão coberto. Null se inválida. */
export function readLiveScene(data) {
  if (data?.v !== 1 || !Array.isArray(data.terrain)) return null;
  const unseenCells = new Set(data.terrain.flatMap((cell, index) => (cell === null ? [index] : [])));
  const scene = { ...data, terrain: data.terrain.map((cell) => cell ?? "floor") };
  return isValidPlayerScene(scene) ? { scene, unseenCells } : null;
}
