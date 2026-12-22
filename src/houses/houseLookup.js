import { DISTRICTS, FURNITURE, HOUSE_TYPES, PORTES, ROOMS, STARTS } from "./houseData.js";

// Consultas por id e pequenas funções usadas por mais de uma tela das casas.
const byId = (entries) => new Map(entries.map((entry) => [entry.id, entry]));

export const PORTE_MAP = byId(PORTES);
export const DISTRICT_MAP = byId(DISTRICTS);
export const TYPE_MAP = byId(HOUSE_TYPES);
export const START_MAP = byId(STARTS);
export const ROOM_MAP = byId(ROOMS);
export const FURNITURE_MAP = byId(FURNITURE);

export function createId() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `h-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export function summarizeRoomEffect(roomDef) {
  if (roomDef.note) return roomDef.note;
  if (roomDef.effects.length > 0) {
    return roomDef.effects.map((e) => e.text.replace("{v}", String(e.value ?? ""))).join("; ");
  }
  if (roomDef.security) return `+${roomDef.security} em segurança`;
  return "";
}

export function parseResidentsInput(raw) {
  return raw
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean);
}
