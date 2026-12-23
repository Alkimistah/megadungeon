// Conferências usadas ao validar uma sessão salva. Campo ausente é aceito, porque sessões antigas não têm todos;
// campo presente precisa ter o tipo certo.
export function fail(field) {
  throw new Error(`Sessão incompatível: ${field}.`);
}

export function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

export function requireRecord(value, field) {
  if (!isRecord(value)) fail(field);
}

export function optional(source, keys, isValid, prefix) {
  for (const key of keys) {
    if (source[key] !== undefined && source[key] !== null && !isValid(source[key])) fail(`${prefix}.${key}`);
  }
}

export const isBoolean = (value) => typeof value === "boolean";
export const isCount = (value) => Number.isFinite(value) && value >= 0;
export const isRecordList = (value) => Array.isArray(value) && value.every(isRecord);
export const isTextList = (value) => Array.isArray(value) && value.every((entry) => typeof entry === "string");
export const isNodeIdList = (value) => Array.isArray(value) && value.every((id) => typeof id === "string" || Number.isInteger(id));
export const isPairList = (value) => Array.isArray(value) && value.every((entry) => Array.isArray(entry) && entry.length === 2);

/** Encontro sorteado de uma cena; a ficha e o mapa contam com a lista de criaturas e armadilhas. */
export const isSavedEncounter = (value) => isRecord(value) && isRecordList(value.items);
