// O que os inimigos derrotados deixam: tesouros, cristais e materiais, somados. Nada aqui é rolado.
import { formatChallengeRating, isSpecialChallengeRating } from "./challenge.js";
import { getCreatureById } from "./creatureCatalog/index.js";
import { getCreatureUnits } from "./encounterCreatureHealth.js";

const TREASURE_KINDS = ["Triplo", "Dobro", "Padrão", "Metade"];
const BASE = new RegExp(`^(Nenhum|${TREASURE_KINDS.join("|")})(?![\\p{L}])\\s*(\\([^)]*\\))?`, "u");
const TRAILING_BASE = new RegExp(`\\.\\s+(${TREASURE_KINDS.join("|")})\\.?$`, "u");
const SEPARATOR = /^(?:,\s*(?:mais\s+|e\s+)?|\s+e\s+|\s+mais\s+)/u;
// "Éter elemental (frio)": o parêntese é parte do nome, e não regra de extração.
const NAME_NOTE = /^(ácido|eletricidade|fogo|frio)$/u;
// Chefes menores dos Planos. Os do 40 e do 50 são os principais.
const LESSER_PLANES_BOSS = /^planes-(35|45)-boss$/;

const capitalize = (text) => text.charAt(0).toLocaleUpperCase("pt-BR") + text.slice(1);
const asSentence = (text) => (text ? capitalize(text).replace(/[.\s]*$/u, ".") : "");

/** Parte `text` onde `match` acha um separador fora de parênteses. */
function splitOutside(text, match) {
  const parts = [];
  let depth = 0;
  let start = 0;
  for (let index = 0; index < text.length; index++) {
    if (text[index] === "(") depth++;
    else if (text[index] === ")") depth--;
    const size = depth === 0 ? match(text.slice(index))?.[0].length : 0;
    if (!size) continue;
    parts.push(text.slice(start, index));
    start = index + size;
    index = start - 1;
  }
  return [...parts, text.slice(start)].map((part) => part.trim()).filter(Boolean);
}

function parseMaterial(text) {
  const rules = [];
  const name = text.replace(/\s*\(([^()]*(?:\([^()]*\)[^()]*)*)\)/gu, (whole, note) => {
    if (NAME_NOTE.test(note)) return whole;
    rules.push(note);
    return "";
  });
  return { name: capitalize(name.replace(/[.\s]+$/u, "")), rule: asSentence(rules.join("; ")) };
}

/** Lê o campo `treasure` da ficha: `{ kind, note, materials: [{ name, rule }] }`. `kind` é null sem tesouro rolado. */
export function parseTreasure(treasure) {
  let text = (treasure ?? "").trim();
  let kind = null;
  let note = "";
  const trailing = TRAILING_BASE.exec(text);
  if (trailing) {
    kind = trailing[1];
    text = text.slice(0, trailing.index + 1);
  }
  const base = BASE.exec(text);
  if (base) {
    // Depois de "Nenhum" só há texto que não é espólio, como o parceiro do urso engenhoca.
    if (base[1] === "Nenhum") return { kind: null, note: "", materials: [] };
    kind = base[1];
    note = base[2]?.slice(1, -1) ?? "";
    text = text.slice(base[0].length);
    if (text.startsWith(".")) {
      const extra = text.slice(1).trim().replace(/^Além disso, /u, "");
      return { kind, note, materials: extra ? [{ name: capitalize(extra), rule: "" }] : [] };
    }
    text = text.replace(/^[,\s]*(?:mais\s+|e\s+)?/u, "");
  }

  const [list, ...rest] = splitOutside(text, (tail) => /^\.\s+(?=\p{Lu})/u.exec(tail));
  const materials = splitOutside(list ?? "", (tail) => SEPARATOR.exec(tail)).map(parseMaterial);
  // "Caixa de voz e gema de força (CD 20 para extrair)": a regra escrita no fim vale para os dois.
  materials.forEach((material, index) => { material.rule ||= materials[index + 1]?.rule ?? ""; });
  if (rest.length && materials.length) {
    const last = materials.at(-1);
    last.rule = [last.rule, rest.map(asSentence).join(" ")].filter(Boolean).join(" ");
  }
  return { kind, note, materials };
}

/** Cristal verde da cena: 5 para o chefe principal, 2 para o chefe menor, 0 quando não há chefe. */
export function getBossCrystalMultiplier(node) {
  if (LESSER_PLANES_BOSS.test(node?.id)) return 2;
  if (node?.type === "boss" || node?.contentType === "boss") return 5;
  return node?.bossCreatureId ? 2 : 0;
}

const getCreature = (item) => item.creatureData ?? getCreatureById(item.creatureId);
const getCreatureItems = (node) => (node?.resolvedEncounter?.items ?? [])
  .map((item, itemIndex) => ({ item, itemIndex }))
  .filter(({ item }) => item.kind === "creature");

/** Todos os inimigos da cena estão com 0 PV. Quem não tem PV em número nunca conta como caído. */
export function isEncounterCleared(node) {
  const creatures = getCreatureItems(node);
  return creatures.length > 0 && creatures.every(({ item }) => {
    const units = getCreatureUnits(item);
    return units.length > 0 && units.every(({ current }) => current === 0);
  });
}

/** Chaves "item:unidade" de quem está com 0 PV. */
export const getFallenUnits = (node) => new Set(getCreatureItems(node).flatMap(({ item, itemIndex }) =>
  getCreatureUnits(item).filter(({ current }) => current === 0).map(({ index }) => `${itemIndex}:${index}`)));

// Os ND sem número vêm antes ("S+" acima de "S") ou depois ("–" e "?") dos numéricos.
function rankChallenge(rating) {
  if (rating === "S+") return Infinity;
  if (rating === "S") return Number.MAX_VALUE;
  return isSpecialChallengeRating(rating) || !Number.isFinite(rating) ? -1 : rating;
}

/**
 * Quem deixa cristal verde. O guardião de uma ilha pode ser um grupo: contam todos os principais, que são os de ND
 * igual ou 1 abaixo do mais forte; os lacaios deixam azul. Nos outros chefes, só o próprio chefe.
 */
function getBossUnits(node, creatures) {
  if (!getBossCrystalMultiplier(node) || !creatures.length) return new Set();
  const isGuardian = node.type !== "boss" && node.contentType !== "boss";
  if (!isGuardian) {
    const { itemIndex } = creatures.find(({ item }) => item.creatureId === node.bossCreatureId) ?? creatures[0];
    return new Set([`${itemIndex}:0`]);
  }
  const rank = ({ item }) => rankChallenge(getCreature(item)?.challengeRating);
  const highest = Math.max(...creatures.map(rank));
  return new Set(creatures.filter((entry) => rank(entry) >= highest - 1).flatMap(({ item, itemIndex }) =>
    Array.from({ length: item.quantity }, (_, unit) => `${itemIndex}:${unit}`)));
}

function sumLine(lines, key, quantity, line) {
  const known = lines.get(key);
  if (known) {
    known.quantity += quantity;
    known.rank = Math.max(known.rank, line.rank);
  } else lines.set(key, { quantity, ...line });
}

const sortLines = (lines) => [...lines.values()]
  .sort((a, b) => (a.rank === b.rank ? a.order - b.order : b.rank - a.rank))
  .map(({ quantity, name, rule = "" }) => ({ quantity, name, rule }));

/**
 * Soma o que os derrotados deixam. `defeated` tem as chaves "item:unidade".
 * `unknown` são as criaturas cuja ficha não diz qual é o tesouro.
 */
export function getCombatLoot(node, defeated) {
  const treasures = new Map();
  const crystals = new Map();
  const materials = new Map();
  const unknown = new Set();
  const creatures = getCreatureItems(node);
  const multiplier = getBossCrystalMultiplier(node);
  const bossUnits = getBossUnits(node, creatures);

  for (const { item, itemIndex } of creatures) {
    const fallen = Array.from({ length: item.quantity }, (_, unit) => `${itemIndex}:${unit}`).filter((key) => defeated.has(key));
    const quantity = fallen.length;
    if (!quantity) continue;
    const creature = getCreature(item);
    const rating = creature?.challengeRating;
    const challenge = item.challengeLabel || formatChallengeRating(rating);
    const rank = rankChallenge(rating);

    const green = fallen.filter((key) => bossUnits.has(key)).length;
    if (green) {
      sumLine(crystals, `verde:${challenge}`, green, { rank, order: 0, name: `Cristal verde (×${multiplier}) ND ${challenge}` });
    }
    if (quantity > green) sumLine(crystals, `azul:${challenge}`, quantity - green, { rank, order: 1, name: `Cristal azul ND ${challenge}` });

    if (!creature?.treasure) unknown.add(item.name || creature?.name);
    const loot = parseTreasure(creature?.treasure);
    if (loot.kind) {
      sumLine(treasures, `${challenge}:${loot.kind}:${loot.note}`, quantity, {
        rank, order: TREASURE_KINDS.indexOf(loot.kind), rule: asSentence(loot.note),
        name: `Tesouro ND ${challenge}, ${loot.kind.toLocaleLowerCase("pt-BR")}`
      });
    }
    loot.materials.forEach(({ name, rule }, order) => sumLine(materials, `${name}|${rule}`, quantity, { rank, order, name, rule }));
  }
  return { treasures: sortLines(treasures), crystals: sortLines(crystals), materials: sortLines(materials), unknown: [...unknown] };
}
