import { CHARACTER_IDS } from "./party.js";
import { isEnemyArt } from "./tacticalEnemyArt.js";
import { isPackedCells, packCells } from "./tacticalExplored.js";
import { isMark } from "./tacticalMarks.js";
import { readLegacyTacticalScene } from "./tacticalScene.js";
import { isMistMap, SIGHT_OPTIONS } from "./tacticalSight.js";
import { TACTICAL_FEATURE_LABELS, TACTICAL_HIDDEN_FEATURES, TACTICAL_TERRAIN_LABELS } from "./tacticalTerrain.js";
import { isTrapType } from "./tacticalTraps.js";
import { isValidTacticalTheme, readTacticalTheme } from "./tacticalThemes.js";

const ERR_OLD_BROWSER = "Este navegador é antigo demais para abrir o mapa. Use um navegador atualizado.";
const ERR_FUTURE_VERSION = "Este mapa foi criado por uma versão mais nova do app. Atualize a página.";
const ERR_INVALID_CODE = "Não foi possível ler este mapa. Confira se o código foi copiado inteiro.";
const MAX_GRID_SIDE = 64;
// Teto do JSON descomprimido: uma cena real tem poucos KB; acima disso é código corrompido ou hostil.
const MAX_DECOMPRESSED_BYTES = 1024 * 1024;
const PIECE_KINDS = new Set(["party", "enemy", "boss", "extra"]);
// O código importado é dado não confiável: só tipos que o app conhece viram classes CSS.
const isTerrainType = (value) => typeof value === "string" && Object.hasOwn(TACTICAL_TERRAIN_LABELS, value);
const isFeatureType = (value) => typeof value === "string"
  && (Object.hasOwn(TACTICAL_FEATURE_LABELS, value) || Object.hasOwn(TACTICAL_TERRAIN_LABELS, value));

export function columnName(index) {
  let result = "";
  let n = index + 1;
  while (n > 0) {
    const remainder = (n - 1) % 26;
    result = String.fromCharCode(65 + remainder) + result;
    n = Math.floor((n - 1) / 26);
  }
  return result;
}

export function cellName(x, y) {
  return `${columnName(x)}${y + 1}`;
}

/** Peças marcadas como criatura escondida no mapa do mestre. */
export function getHiddenPieceIds(scene) {
  return new Set(
    (scene.markers ?? [])
      .filter((marker) => marker.type === "hidden" && marker.pieceId)
      .map((marker) => marker.pieceId)
  );
}

/** O mestre esconde ou revela cada inimigo (`hidden` na peça); sem escolha dele, vale o que o mapa marcou. */
export const isPieceHidden = (piece, hiddenIds) => piece.hidden ?? hiddenIds.has(piece.id);

/** `sight` é a visão dos jogadores em quadrados (`tacticalSight.js`). Sem ela, quem abre usa o padrão do tema.
 * `traps` são as armadilhas ativadas pelo mestre (`toShownTraps`); as outras nunca vão. `explored` são os
 * quadrados que o grupo já viu, que continuam apagados no escuro. */
export function toPlayerScene(tacticalMap, pieces, { sight, traps = [], explored } = {}) {
  const scene = readLegacyTacticalScene(tacticalMap);
  if (!scene) throw new Error("Mapa tático inválido.");

  const sourcePieces = pieces ?? scene.pieces ?? [];
  const hiddenIds = getHiddenPieceIds(scene);

  let allyCount = 0;
  let enemyCount = 0;
  let bossCount = 0;
  let enemyIdSeq = 0;
  const idMap = new Map();

  const outPieces = sourcePieces
    .filter((piece) => !isPieceHidden(piece, hiddenIds))
    .map((piece) => {
      if (piece.side === "ally") {
        const id = `ally-${++allyCount}`;
        idMap.set(piece.id, id);
        const glyph = piece.kind === "party"
          ? (piece.name?.match(/\d+/)?.[0] ?? piece.glyph ?? String(allyCount))
          : (piece.glyph || String(allyCount));
        return {
          id,
          name: piece.name,
          glyph,
          ...(piece.character ? { character: piece.character } : {}),
          ...(piece.marks?.length ? { marks: [...piece.marks] } : {}),
          side: "ally",
          kind: piece.kind,
          x: piece.x,
          y: piece.y,
          width: piece.width,
          height: piece.height
        };
      }

      const isBoss = piece.kind === "boss";
      const ordinal = isBoss ? ++bossCount : ++enemyCount;
      const id = `enemy-${++enemyIdSeq}`;
      idMap.set(piece.id, id);
      return {
        id,
        name: isBoss ? `Chefe ${ordinal}` : `Inimigo ${ordinal}`,
        glyph: `${isBoss ? "C" : "I"}${ordinal}`,
        ...(isEnemyArt(piece.art) ? { art: piece.art } : {}),
        ...(piece.unflankable ? { unflankable: true } : {}),
        ...(piece.down ? { down: true } : {}),
        ...(piece.marks?.length ? { marks: [...piece.marks] } : {}),
        side: "enemy",
        kind: piece.kind,
        x: piece.x,
        y: piece.y,
        width: piece.width,
        height: piece.height
      };
    });

  const features = (scene.features ?? []).filter((feature) => !TACTICAL_HIDDEN_FEATURES.has(feature.type)).map((feature) => ({
    type: feature.type,
    indices: [...(feature.indices ?? [])]
  }));

  const markers = (scene.markers ?? [])
    .filter((marker) => marker.type === "objective" && (!marker.pieceId || idMap.has(marker.pieceId)))
    .map((marker) => (marker.pieceId
      ? { type: "objective", pieceId: idMap.get(marker.pieceId), label: "Alvo da missão" }
      : { type: "objective", indices: [...(marker.indices ?? [])], ...(marker.label ? { label: marker.label } : {}) }));

  const climate = (scene.climate ?? tacticalMap.climate ?? []).map((entry) => ({
    name: entry.name,
    effect: entry.effect ?? ""
  }));

  const isMission = tacticalMap.missionDc !== undefined;
  const info = tacticalMap.terrain
    ? {
        name: tacticalMap.terrain.name,
        ...(isMission ? {} : { effect: tacticalMap.terrain.effect ?? "" }),
        features: (tacticalMap.terrain.features ?? [])
          .filter((feature) => feature && !feature.hidden && (!isMission || feature.name !== "Riscos"))
          .map((feature) => ({ name: feature.name, effect: feature.effect ?? "" }))
      }
    : null;

  const mist = Boolean(sight) && isMistMap(tacticalMap);

  return {
    v: 1,
    ...readTacticalTheme(tacticalMap),
    width: scene.width,
    height: scene.height,
    ...(sight === undefined ? {} : { sight }),
    ...(mist ? { mist: true } : {}),
    ...(sight && !mist && explored?.size ? { explored: packCells(explored, scene.terrain.length) } : {}),
    terrain: [...scene.terrain],
    ...(scene.terrainBase?.some(Boolean) ? { terrainBase: [...scene.terrainBase] } : {}),
    features,
    markers,
    ...(traps.length ? { traps } : {}),
    climate,
    info,
    pieces: outPieces
  };
}

function encodeBase64Url(bytes) {
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function decodeBase64Url(text) {
  const base64 = text.trim().replace(/-/g, "+").replace(/_/g, "/");
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export async function packPlayerScene(playerScene) {
  const stream = new Blob([JSON.stringify(playerScene)])
    .stream()
    .pipeThrough(new CompressionStream("deflate-raw"));
  const bytes = new Uint8Array(await new Response(stream).arrayBuffer());
  return encodeBase64Url(bytes);
}

function isPlainObject(value) {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function isGridSide(value) {
  return Number.isInteger(value) && value >= 1 && value <= MAX_GRID_SIDE;
}

function isValidIndices(indices, cellCount) {
  return Array.isArray(indices)
    && indices.every((index) => Number.isInteger(index) && index >= 0 && index < cellCount);
}

function isValidFeature(feature, cellCount) {
  return isPlainObject(feature)
    && isFeatureType(feature.type)
    && isValidIndices(feature.indices, cellCount);
}

function isValidMarker(marker, cellCount) {
  return isPlainObject(marker)
    && marker.type === "objective"
    && (marker.label === undefined || typeof marker.label === "string")
    && (marker.pieceId !== undefined
      ? typeof marker.pieceId === "string" && marker.pieceId.length > 0
      : isValidIndices(marker.indices, cellCount));
}

function isValidTrap(trap, cellCount) {
  return isPlainObject(trap) && isTrapType(trap.type) && isValidIndices(trap.indices, cellCount);
}

function isValidNamedEffect(entry) {
  return isPlainObject(entry)
    && typeof entry.name === "string"
    && (entry.effect === undefined || typeof entry.effect === "string");
}

function isValidInfo(info) {
  if (info === null || info === undefined) return true;
  return isValidNamedEffect(info)
    && (info.features === undefined
      || (Array.isArray(info.features) && info.features.every(isValidNamedEffect)));
}

function isValidPiece(piece, width, height) {
  return isPlainObject(piece)
    && typeof piece.id === "string"
    && typeof piece.name === "string"
    && typeof piece.glyph === "string"
    && (piece.character === undefined || (typeof piece.character === "string" && CHARACTER_IDS.includes(piece.character)))
    && (piece.art === undefined || isEnemyArt(piece.art))
    && (piece.unflankable === undefined || piece.unflankable === true)
    && (piece.down === undefined || piece.down === true)
    && (piece.marks === undefined || (Array.isArray(piece.marks) && piece.marks.every(isMark) && new Set(piece.marks).size === piece.marks.length))
    && (piece.side === "ally" || piece.side === "enemy")
    && PIECE_KINDS.has(piece.kind)
    && Number.isInteger(piece.width) && piece.width >= 1
    && Number.isInteger(piece.height) && piece.height >= 1
    && Number.isInteger(piece.x) && piece.x >= 0 && piece.x + piece.width <= width
    && Number.isInteger(piece.y) && piece.y >= 0 && piece.y + piece.height <= height;
}

export function isValidPlayerScene(data) {
  if (!isGridSide(data.width) || !isGridSide(data.height)) return false;
  if (data.sight !== undefined && !SIGHT_OPTIONS.some(({ value }) => value === data.sight)) return false;
  const cellCount = data.width * data.height;
  return isValidTacticalTheme(data)
    && (data.explored === undefined || isPackedCells(data.explored, cellCount))
    && Array.isArray(data.terrain)
    && data.terrain.length === cellCount
    && data.terrain.every(isTerrainType)
    && (data.terrainBase === undefined || (
      Array.isArray(data.terrainBase)
      && data.terrainBase.length === cellCount
      && data.terrainBase.every((cell) => cell === null || isTerrainType(cell))
    ))
    && Array.isArray(data.features) && data.features.every((feature) => isValidFeature(feature, cellCount))
    && Array.isArray(data.markers) && data.markers.every((marker) => isValidMarker(marker, cellCount))
    && (data.traps === undefined || (Array.isArray(data.traps) && data.traps.every((trap) => isValidTrap(trap, cellCount))))
    && Array.isArray(data.climate) && data.climate.every(isValidNamedEffect)
    && isValidInfo(data.info)
    && Array.isArray(data.pieces)
    && data.pieces.every((piece) => isValidPiece(piece, data.width, data.height))
    && new Set(data.pieces.map((piece) => piece.id)).size === data.pieces.length;
}

async function readLimitedText(stream) {
  const reader = stream.getReader();
  const chunks = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > MAX_DECOMPRESSED_BYTES) {
      await reader.cancel();
      throw new Error(ERR_INVALID_CODE);
    }
    chunks.push(value);
  }
  return new TextDecoder().decode(await new Blob(chunks).arrayBuffer());
}

export const PLAYER_MAP_ERRORS = Object.freeze([ERR_OLD_BROWSER, ERR_FUTURE_VERSION, ERR_INVALID_CODE]);

// Só as mensagens da spec chegam ao usuário; qualquer outra falha vira "Não foi possível ler este mapa…".
export function playerMapErrorMessage(error) {
  return PLAYER_MAP_ERRORS.includes(error?.message) ? error.message : ERR_INVALID_CODE;
}

export async function unpackPlayerScene(code) {
  if (typeof DecompressionStream === "undefined") {
    throw new Error(ERR_OLD_BROWSER);
  }
  if (typeof code !== "string" || !code.trim()) {
    throw new Error(ERR_INVALID_CODE);
  }

  let data;
  try {
    const bytes = decodeBase64Url(code);
    const stream = new Blob([bytes])
      .stream()
      .pipeThrough(new DecompressionStream("deflate-raw"));
    data = JSON.parse(await readLimitedText(stream));
  } catch {
    throw new Error(ERR_INVALID_CODE);
  }

  if (!data || typeof data !== "object" || Array.isArray(data)) {
    throw new Error(ERR_INVALID_CODE);
  }
  if (data.v !== 1) {
    throw new Error(ERR_FUTURE_VERSION);
  }
  if (!isValidPlayerScene(data)) {
    throw new Error(ERR_INVALID_CODE);
  }

  return data;
}

export function buildPlayerLink(code, location) {
  return `${location.origin}${location.pathname}#mapa=${code}`;
}

export function readPlayerCode(text) {
  if (typeof text !== "string") return null;
  const trimmed = text.trim();
  if (!trimmed) return null;
  if (trimmed.includes("#mapa=")) {
    const code = trimmed.split("#mapa=")[1].trim();
    return code || null;
  }
  if (trimmed.startsWith("http://") || trimmed.startsWith("https://") || trimmed.includes("#")) {
    return null;
  }
  return trimmed;
}
