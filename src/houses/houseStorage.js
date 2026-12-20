import {
  DISTRICTS,
  FURNITURE,
  HOUSE_TYPES,
  PORTES,
  ROOMS,
  STARTS,
} from "./houseData.js";
import { furnitureFitsRoom, maxGargoyles, nameKey, normalizeName } from "./houseRules.js";

const DATABASE_NAME = "mega-dungeon-houses";
const STORE_NAME = "collections";
const COLLECTION_KEY = "current";
const FILE_FORMAT = "mega-dungeon-casas";
const CURRENT_VERSION = 1;
const MAX_NAME_LENGTH = 40;

const PORTE_MAP = new Map(PORTES.map((p) => [p.id, p]));
const DISTRICT_MAP = new Map(DISTRICTS.map((d) => [d.id, d]));
const TYPE_MAP = new Map(HOUSE_TYPES.map((t) => [t.id, t]));
const START_MAP = new Map(STARTS.map((s) => [s.id, s]));
const ROOM_MAP = new Map(ROOMS.map((r) => [r.id, r]));
const FURNITURE_MAP = new Map(FURNITURE.map((f) => [f.id, f]));

const ERR_NOT_HOUSES_FILE = "Este arquivo não é de Casas em Práxis.";
const ERR_NEWER_VERSION =
  "Este arquivo foi feito por uma versão mais nova do app.";
const ERR_DAMAGED = "O arquivo de casas está danificado.";

export const EMPTY_COLLECTION = Object.freeze({
  version: CURRENT_VERSION,
  houses: Object.freeze([]),
});

let databaseConnection;
let writeQueue = Promise.resolve();

function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function damaged() {
  return new Error(ERR_DAMAGED);
}

function requireId(value, seenIds) {
  if (typeof value !== "string" || !value.trim() || seenIds.has(value)) {
    throw damaged();
  }
  seenIds.add(value);
  return value;
}

function parseFurnitureItem(raw, seenIds, roomDef) {
  if (!isRecord(raw)) throw damaged();
  const id = requireId(raw.id, seenIds);
  const furnDef = FURNITURE_MAP.get(raw.item);
  if (!furnDef || furnDef.exterior) throw damaged();

  let skill = null;
  if (roomDef) {
    if (!furnitureFitsRoom(furnDef, roomDef)) throw damaged();
    if (furnDef.choosesSkill) {
      const skillEffects = roomDef.effects.filter((e) => Boolean(e.skill));
      if (typeof raw.skill !== "string") throw damaged();
      const match = skillEffects.find((e) => e.key === raw.skill);
      if (!match) throw damaged();
      skill = match.key;
    } else if (raw.skill != null) {
      throw damaged();
    }
  } else if (raw.skill != null && typeof raw.skill !== "string") {
    throw damaged();
  } else if (typeof raw.skill === "string") {
    skill = raw.skill;
  }

  return { id, item: furnDef.id, skill };
}

function parseResidents(rawResidents) {
  if (!Array.isArray(rawResidents)) throw damaged();
  const seen = new Set();
  const residents = [];
  for (const raw of rawResidents) {
    if (typeof raw !== "string") throw damaged();
    const clean = normalizeName(raw);
    if (!clean || clean.length > MAX_NAME_LENGTH) throw damaged();
    const key = nameKey(clean);
    if (seen.has(key)) throw damaged();
    seen.add(key);
    residents.push(clean);
  }
  return residents;
}

function parseRoom(raw, seenIds, residentByKey) {
  if (!isRecord(raw)) throw damaged();
  const id = requireId(raw.id, seenIds);
  const roomDef = ROOM_MAP.get(raw.room);
  if (!roomDef) throw damaged();

  if (!Array.isArray(raw.owners)) throw damaged();
  const maxOwners = roomDef.ownerSlots ?? 1;
  if (raw.owners.length > maxOwners) throw damaged();
  const seenOwners = new Set();
  const owners = [];
  for (const rawOwner of raw.owners) {
    if (typeof rawOwner !== "string") throw damaged();
    const key = nameKey(rawOwner);
    const resident = residentByKey.get(key);
    if (!resident || seenOwners.has(key)) throw damaged();
    seenOwners.add(key);
    owners.push(resident);
  }

  if (typeof raw.damaged !== "boolean") throw damaged();

  if (!Array.isArray(raw.furniture)) throw damaged();
  const maxFurniture = roomDef.furnitureSlots ?? 1;
  if (raw.furniture.length > maxFurniture) throw damaged();
  const seenItems = new Set();
  const furniture = raw.furniture.map((item) => {
    const parsed = parseFurnitureItem(item, seenIds, roomDef);
    if (seenItems.has(parsed.item)) throw damaged();
    seenItems.add(parsed.item);
    return parsed;
  });

  return {
    id,
    room: roomDef.id,
    owners,
    damaged: raw.damaged,
    furniture,
  };
}

function parseHouse(raw, seenIds) {
  if (!isRecord(raw)) throw damaged();
  const id = requireId(raw.id, seenIds);

  if (typeof raw.name !== "string") throw damaged();
  const name = normalizeName(raw.name);
  if (!name || name.length > MAX_NAME_LENGTH) throw damaged();

  const startDef = START_MAP.get(raw.start);
  const typeDef = TYPE_MAP.get(raw.type);
  const porteDef = PORTE_MAP.get(raw.porte);
  if (!startDef || !typeDef || !porteDef) throw damaged();

  let district = null;
  if (typeDef.id === "movel") {
    if (raw.district !== null) throw damaged();
  } else {
    if (typeof raw.district !== "string" || !DISTRICT_MAP.has(raw.district)) {
      throw damaged();
    }
    if (typeDef.id === "centro-de-poder" && raw.district !== "arcano") {
      throw damaged();
    }
    district = raw.district;
  }

  const residents = parseResidents(raw.residents);
  const residentByKey = new Map(residents.map((r) => [nameKey(r), r]));

  if (!Array.isArray(raw.rooms)) throw damaged();
  if (raw.rooms.length > porteDef.slots) throw damaged();

  const seenNonRepeatable = new Set();
  const rooms = raw.rooms.map((rawRoom) => {
    const room = parseRoom(rawRoom, seenIds, residentByKey);
    const roomDef = ROOM_MAP.get(room.room);
    if (!roomDef.repeatable) {
      if (seenNonRepeatable.has(room.room)) throw damaged();
      seenNonRepeatable.add(room.room);
    }
    return room;
  });

  if (!Array.isArray(raw.stored)) throw damaged();
  const stored = raw.stored.map((item) => parseFurnitureItem(item, seenIds, null));

  if (
    !Number.isInteger(raw.gargoyles) ||
    raw.gargoyles < 0 ||
    raw.gargoyles > maxGargoyles({ porte: porteDef.id })
  ) {
    throw damaged();
  }

  if (
    raw.lastUpkeep !== null &&
    raw.lastUpkeep !== "paid" &&
    raw.lastUpkeep !== "unpaid"
  ) {
    throw damaged();
  }

  return {
    id,
    name,
    start: startDef.id,
    district,
    type: typeDef.id,
    porte: porteDef.id,
    residents,
    rooms,
    stored,
    gargoyles: raw.gargoyles,
    lastUpkeep: raw.lastUpkeep,
  };
}

export function parseCollection(value) {
  if (!isRecord(value)) {
    throw new Error(ERR_NOT_HOUSES_FILE);
  }
  if (typeof value.version === "number" && value.version > CURRENT_VERSION) {
    throw new Error(ERR_NEWER_VERSION);
  }
  if (value.version !== CURRENT_VERSION) {
    throw new Error(ERR_NOT_HOUSES_FILE);
  }
  if (!Array.isArray(value.houses)) {
    throw damaged();
  }

  const seenIds = new Set();
  const houses = value.houses.map((house) => parseHouse(house, seenIds));
  return { version: CURRENT_VERSION, houses };
}

export function serializeHouses(collection) {
  const parsed = parseCollection(collection);
  return JSON.stringify({
    format: FILE_FORMAT,
    version: CURRENT_VERSION,
    houses: parsed.houses,
  });
}

export function parseHousesFile(text) {
  if (typeof text !== "string") {
    throw new Error(ERR_NOT_HOUSES_FILE);
  }
  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error(ERR_NOT_HOUSES_FILE);
  }
  if (!isRecord(parsed) || parsed.format !== FILE_FORMAT) {
    throw new Error(ERR_NOT_HOUSES_FILE);
  }
  return parseCollection(parsed);
}

function openDatabase() {
  databaseConnection ??= new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE_NAME, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE_NAME);
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const database = request.result;
      database.onversionchange = () => {
        database.close();
        databaseConnection = undefined;
      };
      resolve(database);
    };
  }).catch((error) => {
    databaseConnection = undefined;
    throw error;
  });
  return databaseConnection;
}

export async function loadHouses() {
  await writeQueue;
  const database = await openDatabase();
  const raw = await new Promise((resolve, reject) => {
    const transaction = database.transaction(STORE_NAME, "readonly");
    const request = transaction.objectStore(STORE_NAME).get(COLLECTION_KEY);
    transaction.oncomplete = () => resolve(request.result);
    transaction.onabort = () => reject(transaction.error);
  });
  if (raw === undefined) {
    return { version: CURRENT_VERSION, houses: [] };
  }
  return parseCollection(raw);
}

export async function saveHouses(collection) {
  const parsed = parseCollection(collection);
  const nextWrite = writeQueue.then(async () => {
    const database = await openDatabase();
    return new Promise((resolve, reject) => {
      const transaction = database.transaction(STORE_NAME, "readwrite");
      transaction.oncomplete = () => resolve();
      transaction.onabort = () => reject(transaction.error);
      transaction.objectStore(STORE_NAME).put(parsed, COLLECTION_KEY);
    });
  });
  writeQueue = nextWrite.catch(() => {});
  return nextWrite;
}
