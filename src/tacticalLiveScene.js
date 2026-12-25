import { AREA_SHAPES, getAreaCells, getAreaLabel } from "./tacticalAreas.js";
import { getHiddenPieceIds, isPieceHidden, isValidPlayerScene, toPlayerScene } from "./tacticalShare.js";
import { readLegacyTacticalScene } from "./tacticalScene.js";
import { toShownTraps } from "./tacticalTraps.js";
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
  const known = pieces.filter((piece) => !isPieceHidden(piece, hidden));
  return sight ? getVisiblePieces(known, scene, sight, { hideExtras: true }) : known;
}

// A API recusa a cena que passa deste número, em cada lista de áreas.
export const MAX_AREAS = 40;

/**
 * Áreas fixadas, já em quadrados e só onde os jogadores veem. O nome digitado pelo mestre não vai, e a
 * emanação de uma criatura que eles não veem também não: a aura mostraria onde ela está.
 */
function toLiveAreas(areas, pieces, scene, visible, seen) {
  const visibleIds = new Set(visible.map(({ id }) => id));
  return areas
    .filter((area) => !area.fromPlayers && (area.shape !== "emanation" || visibleIds.has(area.ownerId)))
    .map((area) => ({
      label: getAreaLabel({ ...area, name: "" }),
      color: area.color,
      indices: getAreaCells(area, pieces, scene).filter((index) => !seen || seen.has(index))
    }))
    .filter(({ indices }) => indices.length)
    .slice(-MAX_AREAS);
}

/** Forma da área de um jogador, como trafega entre os aparelhos. */
export function toPlayerArea(area, { name, ownerId }) {
  const { id, shape, size, color, anchor, offset, pinned, x, y } = area;
  // Só a direção importa, e o tamanho do vetor cresce a cada troca de origem.
  const length = Math.max(...area.vector.map(Math.abs)) || 1;
  return {
    id, shape, size, color, name, pinned, x, y,
    ownerId: AREA_SHAPES[shape].usesOwner ? ownerId : null,
    anchor: anchor && { ...anchor },
    offset: [...offset],
    vector: area.vector.map((value) => value / length)
  };
}

/**
 * Áreas fixadas pelos jogadores, inteiras: foram eles que as criaram. A emanação presa a uma criatura que eles
 * deixaram de ver não vai, porque andaria com ela.
 */
function toLivePlayerAreas(areas, visible, publicIds) {
  return areas.filter((area) => area.fromPlayers).flatMap((area) => {
    const owner = visible.find(({ id }) => id === area.ownerId);
    if (area.shape === "emanation" && !owner) return [];
    return [toPlayerArea(area, { name: area.playerName ?? "", ownerId: owner ? publicIds.of(owner).id : null })];
  }).slice(-MAX_AREAS);
}

/**
 * Cena que sai da tela do mestre: a do QR, sem nada fora da visão dos jogadores. O corte é feito aqui, antes
 * do envio, porque a API e o aparelho dos jogadores não podem receber o que o escuro esconde. De `explored`, os
 * quadrados que o grupo já viu, vão só o terreno e os elementos dele.
 */
export function toLiveScene(tacticalMap, pieces, { sight, publicIds, areas = [], traps = [], explored = new Set() }) {
  const scene = readLegacyTacticalScene(tacticalMap);
  const visible = getLivePieces(scene, pieces, sight);
  const { mist, ...playerScene } = toPlayerScene(tacticalMap, visible, { sight, traps: toShownTraps(traps, scene.width) });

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
  const seen = sight ? getSeenCells(pieces, scene, sight) : null;
  const liveAreas = {
    areas: toLiveAreas(areas, pieces, scene, visible, seen),
    playerAreas: toLivePlayerAreas(areas, visible, publicIds)
  };
  if (!seen) return { ...playerScene, markers, ...liveAreas, pieces: livePieces };

  const known = new Set([...seen, ...explored]);
  const onlyKnown = (cells) => cells.map((cell, index) => (known.has(index) ? cell : null));
  const cutIndices = (entries, cells) => entries
    .map((entry) => (entry.indices ? { ...entry, indices: entry.indices.filter((index) => cells.has(index)) } : entry))
    .filter((entry) => !entry.indices || entry.indices.length);
  // Na neblina, o terreno vai inteiro: os jogadores o veem esmaecido.
  if (mist) return { ...playerScene, mist: true, markers: cutIndices(markers, seen), ...liveAreas, pieces: livePieces };
  return {
    ...playerScene,
    mist: false,
    terrain: onlyKnown(playerScene.terrain),
    ...(playerScene.terrainBase ? { terrainBase: onlyKnown(playerScene.terrainBase) } : {}),
    features: cutIndices(playerScene.features, known),
    markers: cutIndices(markers, seen),
    ...liveAreas,
    pieces: livePieces
  };
}

function isValidArea(area, cellCount) {
  return typeof area?.label === "string" && Number.isInteger(area.color) && area.color >= 0
    && Array.isArray(area.indices)
    && area.indices.every((index) => Number.isInteger(index) && index >= 0 && index < cellCount);
}

/** Confere a área de um jogador, recebida pelo mestre ou por outro jogador. */
export function isValidPlayerArea(area, { width, height }) {
  const isPair = (value) => Array.isArray(value) && value.length === 2 && value.every(Number.isFinite);
  return Object.hasOwn(AREA_SHAPES, area?.shape) && AREA_SHAPES[area.shape].sizes.includes(area.size)
    && typeof area.id === "string" && typeof area.name === "string"
    && Number.isInteger(area.color) && area.color >= 0
    && isPair(area.offset) && isPair(area.vector)
    && Number.isInteger(area.x) && area.x >= 0 && area.x <= width
    && Number.isInteger(area.y) && area.y >= 0 && area.y <= height
    && (area.anchor === null || ["x", "y", "width", "height"].every((key) => Number.isInteger(area.anchor?.[key])));
}

/**
 * Lê a cena recebida, que é dado não confiável. Null se inválida. Na escuridão, o que está fora da visão chega
 * sem terreno e vira chão coberto, e o terreno já visto chega e fica apagado (`exploredCells`). Na neblina o
 * terreno chega inteiro, e os quadrados encobertos saem da visão.
 */
export function readLiveScene(data) {
  if (data?.v !== 1 || !Array.isArray(data.terrain)) return null;
  const unseenCells = new Set(data.terrain.flatMap((cell, index) => (cell === null ? [index] : [])));
  const scene = { ...data, terrain: data.terrain.map((cell) => cell ?? "floor") };
  // Sem o campo, a API publicada ainda é a anterior às áreas.
  const areas = data.areas ?? [];
  if (!isValidPlayerScene(scene) || !Array.isArray(areas)) return null;
  if (!areas.every((area) => isValidArea(area, scene.terrain.length))) return null;
  const playerAreas = data.playerAreas ?? [];
  if (!Array.isArray(playerAreas) || !playerAreas.every((area) => isValidPlayerArea(area, scene))) return null;
  // Sem o campo, a API publicada ainda é a anterior ao terreno já visto.
  const mist = Boolean(scene.sight) && (typeof data.mist === "boolean" ? data.mist : !unseenCells.size);
  const exploredCells = new Set();
  if (scene.sight) {
    const seen = getSeenCells(scene.pieces, scene, scene.sight);
    scene.terrain.forEach((_, index) => {
      if (!seen.has(index) && !unseenCells.has(index)) (mist ? unseenCells : exploredCells).add(index);
    });
  }
  return { scene, unseenCells, exploredCells, areas, playerAreas, mist };
}
