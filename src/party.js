/** Personagens da mesa. Os nomes e desenhos estão em meeples.js. */
export const CHARACTER_IDS = [
  "azul",
  "cinza",
  "amarelo",
  "preto",
  "verde",
  "vermelho",
  "roxo",
  "branco"
];

export const TABLE_IDS = CHARACTER_IDS.slice(0, 6);

export function readParty(value, roster = CHARACTER_IDS) {
  if (Array.isArray(value)) {
    const allowed = new Set(roster);
    const selected = new Set(value.filter((id) => typeof id === "string" && allowed.has(id)));
    if (selected.size > 0) {
      return roster.filter((id) => selected.has(id));
    }
    return roster.slice(0, 4);
  }
  if (Number.isInteger(value) && value >= 1) {
    return roster.slice(0, value);
  }
  return roster.slice(0, 4);
}
