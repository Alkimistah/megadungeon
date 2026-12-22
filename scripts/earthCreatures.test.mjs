import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import test from "node:test";
import { catalogCreatureIds } from "./ecology/catalogIds.mjs";
import { creatureCatalog, creaturesByType, getAutomaticCreatureCatalog, getCreatureById } from "../src/creatureCatalog/index.js";
import { getAirVariants } from "../src/creatureCatalog/airVariants.js";
import { getDarkVariants } from "../src/creatureCatalog/darkVariants.js";
import { getEarthVariants } from "../src/creatureCatalog/earthVariants.js";
import { getLightVariants } from "../src/creatureCatalog/lightVariants.js";
import { getWaterVariants } from "../src/creatureCatalog/waterVariants.js";
import { parseCreatureDefenses } from "../src/creatureDefenses.js";
import { FLOOR_RANGES } from "../src/floorRanges.js";

// id → [hash da ficha aprovada em 07/12/2026, criatura de que deriva]
const APPROVED = {
  "matilha-de-terriers": ["2e301fa34cd8", "terrier"],
  "matilha-de-terriers-nd-8": ["404ce503be7f", "terrier"],
  "pamgra-nd-9": ["7e54e96e22a8", "pamgra"],
  "anciao-das-rochas-nd-10": ["c1e17f2153cf", "anciao-das-rochas"],
  "ankthyr-nd-10": ["6dde851460d8", "ankthyr"],
  "bulette-nd-9": ["0c4743bc8b2a", "bulette"],
  "kemooz-nd-10": ["c0d771a4d377", "kemooz"],
  "gigante-das-rochas-nd-11": ["a69f942387d9", "gigante-das-rochas"],
  "golem-de-barro-nd-8": ["df60868e0402", "golem-de-barro"],
  "golem-de-pedra-nd-9": ["9342096a5c43", "golem-de-pedra"],
  "golem-de-pedra-nd-11": ["1abd04c7f4c3", "golem-de-pedra"],
  "gargula-assassina-nd-5": ["eb74c84c568f", "gargula-assassina"],
  "gargula-assassina-nd-8": ["82f1bc052803", "gargula-assassina"],
  "defensor-rochoso-nd-10": ["f814793deec2", "defensor-rochoso"],
  "basilisco-nd-5": ["43a512bd197a", "basilisco"],
  "basilisco-nd-8": ["a4a4353e00e3", "basilisco"],
  "cocatriz-real-nd-9": ["70a6a19736dc", "cocatriz-real"],
  "trog-rei-dos-tuneis-nd-8": ["526349ffedcd", "trog-rei-dos-tuneis"],
  "tausideros-nd-10": ["c0064f04a6b5", "tausideros"],
  "troll-das-cavernas-nd-10": ["8fb259c15a8c", "troll-das-cavernas"],
  "gigante-bicefalo-nd-12": ["ae17b96e8caf", "gigante-bicefalo"],
  "verme-da-rocha-nd-15": ["fdd606566565", "verme-do-gelo-adulto"]
};

// Ordem dos ids por tipo no catálogo antes das formas da Água e da Terra.
const BASE_ORDER = {
  animal: "d50a12c6692e",
  construct: "66ef61387a3c",
  spirit: "ed32af71fceb",
  humanoid: "8208bfdf4011",
  monster: "3f7e836d4f29",
  undead: "ed574b97ed49",
  event: "e1133167216b"
};

const PRAXIS = { book: "Masmorra de Práxis" };
const earthIds = new Set(Object.keys(APPROVED));
// Formas dos planos abertos depois da Terra.
const laterIds = new Set([...creatureCatalog.flatMap(getAirVariants), ...creatureCatalog.flatMap(getDarkVariants), ...creatureCatalog.flatMap(getLightVariants)].map(({ id }) => id));
const waterIds = new Set(creatureCatalog.flatMap(getWaterVariants).map(({ id }) => id));

function canonical(value) {
  if (Array.isArray(value)) return value.map(canonical);
  if (value === null || typeof value !== "object") return value;
  return Object.fromEntries(Object.keys(value).sort()
    .filter((key) => value[key] !== undefined)
    .map((key) => [key, canonical(value[key])]));
}

function hash(value) {
  return createHash("sha256").update(JSON.stringify(canonical(value))).digest("hex").slice(0, 12);
}

function findCreature(id) {
  const creature = getCreatureById(id);
  assert.ok(creature, `Ficha ausente: ${id}`);
  return creature;
}

test("as fichas da terra são as aprovadas", () => {
  for (const [id, [approved]] of Object.entries(APPROVED)) {
    const { name, size, role, challengeRating, stats, actions, abilities, skillsText = null, treasure } = findCreature(id);
    assert.equal(hash({ name, size, role, challengeRating, stats, actions, abilities, skillsText, treasure }), approved, id);
  }
});

test("nenhuma forma da terra se perde no caminho até o catálogo", () => {
  const forms = creatureCatalog.flatMap(getEarthVariants).map(({ id }) => id);
  assert.equal(forms.length, 22);
  assert.deepEqual(new Set(forms), earthIds);
  assert.equal(creatureCatalog.filter(({ id }) => earthIds.has(id)).length, 22);
  const knownIds = catalogCreatureIds();
  for (const id of earthIds) assert.ok(knownIds.has(id), id);
});

test("toda forma da terra diz de onde veio", () => {
  const special = {
    "matilha-de-terriers": "Adaptação de Terrier, ND 1 (Ameaças de Arton, p. 97), para o ND 5 pela tabela de Ameaças de Arton (p. 387) e pela regra de bandos (p. 388).",
    "matilha-de-terriers-nd-8": "Adaptação da Matilha de Terriers, ND 5 (bando de terriers, Ameaças de Arton, p. 97 e 388), para o ND 8 pela tabela de Ameaças de Arton (p. 387)."
  };
  for (const [id, [, variantOf]] of Object.entries(APPROVED)) {
    const creature = findCreature(id);
    const book = findCreature(variantOf);
    assert.equal(creature.regionalVariantOf, variantOf, id);
    assert.equal(creature.adaptedFrom, book.name, id);
    assert.equal(creature.roleSource, "explicit", id);
    assert.deepEqual(creature.source, PRAXIS, id);
    assert.deepEqual(creature.sources, [PRAXIS], id);
    const origin = special[id] ?? `Adaptação de ${book.name}, ND ${book.challengeRating} (${book.source.book}, p. ${book.source.bookPage}), para o ND ${creature.challengeRating} pela tabela de Ameaças de Arton (p. 387).`;
    assert.equal(creature.description.at(-1), origin, id);
  }
  const verme = findCreature("verme-da-rocha-nd-15");
  assert.equal(verme.description.length, 2);
  assert.doesNotMatch(verme.description[0], /gelo/i);
});

test("as fichas do livro não mudam", () => {
  assert.equal(findCreature("terrier").challengeRating, 1);
  assert.equal(findCreature("terrier").size, "Pequeno");
  assert.equal(findCreature("gigante-bicefalo").challengeRating, 13);
  assert.ok(parseCreatureDefenses(findCreature("verme-do-gelo-adulto")).immune.has("cold"));
  assert.equal(findCreature("golem-de-pedra").challengeRating, 12);
});

test("o dano em grupo entende as defesas da terra", () => {
  for (const id of ["matilha-de-terriers", "matilha-de-terriers-nd-8", "pamgra-nd-9", "verme-da-rocha-nd-15"]) {
    const { immune, vulnerable } = parseCreatureDefenses(findCreature(id));
    assert.ok(immune.has("acid") && vulnerable.has("electricity"), id);
  }
  for (const id of earthIds) assert.deepEqual(parseCreatureDefenses(findCreature(id)).review, [], id);
});

test("as formas da terra ficam fora do sorteio das outras faixas", () => {
  for (const profile of [undefined, ...FLOOR_RANGES]) {
    assert.ok(getAutomaticCreatureCatalog(profile).every(({ id }) => !earthIds.has(id)), profile?.id);
  }
  for (const [type, creatures] of Object.entries(creaturesByType)) {
    const ids = creatures.map(({ id }) => id).filter((id) => !laterIds.has(id));
    const old = ids.filter((id) => !waterIds.has(id) && !earthIds.has(id));
    const water = ids.filter((id) => waterIds.has(id));
    const earth = ids.filter((id) => earthIds.has(id));
    assert.equal(hash(old), BASE_ORDER[type], type);
    assert.deepEqual(ids, [...old, ...water, ...earth], type);
  }
});
