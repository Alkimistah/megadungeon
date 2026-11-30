import { readLegacyTacticalScene } from "./tacticalScene.js";

const ERR_OLD_BROWSER = "Este navegador é antigo demais para abrir o mapa. Use um navegador atualizado.";
const ERR_FUTURE_VERSION = "Este mapa foi criado por uma versão mais nova do app. Atualize a página.";
const ERR_INVALID_CODE = "Não foi possível ler este mapa. Confira se o código foi copiado inteiro.";
const MAX_GRID_SIDE = 64;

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

export function toPlayerScene(tacticalMap, pieces) {
  const scene = readLegacyTacticalScene(tacticalMap);
  if (!scene) throw new Error("Mapa tático inválido.");

  const sourcePieces = pieces ?? scene.pieces ?? [];
  const hiddenIds = new Set(
    (scene.markers ?? [])
      .filter((marker) => marker.type === "hidden" && marker.pieceId)
      .map((marker) => marker.pieceId)
  );

  let allyCount = 0;
  let enemyCount = 0;
  let bossCount = 0;
  let enemyIdSeq = 0;
  const idMap = new Map();

  const outPieces = sourcePieces
    .filter((piece) => !hiddenIds.has(piece.id))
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
        side: "enemy",
        kind: piece.kind,
        x: piece.x,
        y: piece.y,
        width: piece.width,
        height: piece.height
      };
    });

  const features = (scene.features ?? []).map((feature) => ({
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
          .filter((feature) => feature && (!isMission || feature.name !== "Riscos"))
          .map((feature) => ({ name: feature.name, effect: feature.effect ?? "" }))
      }
    : null;

  return {
    v: 1,
    width: scene.width,
    height: scene.height,
    terrain: [...scene.terrain],
    ...(scene.terrainBase?.some(Boolean) ? { terrainBase: [...scene.terrainBase] } : {}),
    features,
    markers,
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
    && typeof feature.type === "string" && feature.type.length > 0
    && isValidIndices(feature.indices, cellCount);
}

function isValidMarker(marker, cellCount) {
  return isPlainObject(marker)
    && typeof marker.type === "string" && marker.type.length > 0
    && (marker.label === undefined || typeof marker.label === "string")
    && (marker.pieceId !== undefined
      ? typeof marker.pieceId === "string" && marker.pieceId.length > 0
      : isValidIndices(marker.indices, cellCount));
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
    && (piece.side === "ally" || piece.side === "enemy")
    && typeof piece.kind === "string"
    && Number.isInteger(piece.width) && piece.width >= 1
    && Number.isInteger(piece.height) && piece.height >= 1
    && Number.isInteger(piece.x) && piece.x >= 0 && piece.x + piece.width <= width
    && Number.isInteger(piece.y) && piece.y >= 0 && piece.y + piece.height <= height;
}

function isValidPlayerScene(data) {
  if (!isGridSide(data.width) || !isGridSide(data.height)) return false;
  const cellCount = data.width * data.height;
  return Array.isArray(data.terrain)
    && data.terrain.length === cellCount
    && data.terrain.every((cell) => typeof cell === "string" && cell.length > 0)
    && (data.terrainBase === undefined || (
      Array.isArray(data.terrainBase)
      && data.terrainBase.length === cellCount
      && data.terrainBase.every((cell) => cell === null || typeof cell === "string")
    ))
    && Array.isArray(data.features) && data.features.every((feature) => isValidFeature(feature, cellCount))
    && Array.isArray(data.markers) && data.markers.every((marker) => isValidMarker(marker, cellCount))
    && Array.isArray(data.climate) && data.climate.every(isValidNamedEffect)
    && isValidInfo(data.info)
    && Array.isArray(data.pieces)
    && data.pieces.every((piece) => isValidPiece(piece, data.width, data.height));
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
    data = JSON.parse(await new Response(stream).text());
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
