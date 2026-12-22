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

// id → [hash da ficha, criatura de que deriva]
const APPROVED = {
  "corcel-das-trevas-nd-8": ["7d8c16974d2b", "corcel-das-trevas"],
  "mastim-das-sombras-nd-9": ["4671b5562a43", "mastim-das-sombras"],
  "necromante-nd-9": ["786a98eab18d", "necromante"],
  "armeiro-de-tenebra-clerigo-nd-10": ["dac2846c1bf0", "armeiro-de-tenebra-clerigo"],
  "armeiro-de-tenebra-devoto-nd-8": ["bd571ac7db1c", "armeiro-de-tenebra-devoto"],
  "lobisomem-barbaro-nd-8": ["4129fcd8ed3c", "lobisomem-barbaro"],
  "ceifeiro-sombrio-nd-9": ["9c5dedaae012", "ceifeiro-sombrio"],
  "mantor-nd-8": ["ca64e65e87bc", "mantor"],
  "aparicao-nd-8": ["3e9da16e0c24", "aparicao"],
  "fantasma-nd-9": ["548d2f2df83a", "fantasma"],
  "aspecto-de-tenebra-nd-8": ["b6325463b86e", "aspecto-de-tenebra"],
  "quimera-zumbi-nd-8": ["ccde33547dde", "quimera-zumbi"],
  "vampiro-neofito-nd-8": ["ffabc69a6e6e", "vampiro-neofito"],
  "legionario-condenado-nd-9": ["cd8b8635d514", "legionario-condenado"],
  "vampiro-fidalgo-nd-10": ["9c2fc78c4e3c", "vampiro-fidalgo"],
  "entessombra-broto-nd-11": ["d44e64d7a6ed", "entessombra-broto"]
};

// Ordem dos ids por tipo no catálogo antes das formas da Água, da Terra, do Ar e das Trevas.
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
const darkIds = new Set(Object.keys(APPROVED));
const airIds = new Set(creatureCatalog.flatMap(getAirVariants).map(({ id }) => id));
const earthIds = new Set(creatureCatalog.flatMap(getEarthVariants).map(({ id }) => id));
const lightIds = new Set(creatureCatalog.flatMap(getLightVariants).map(({ id }) => id));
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

test("as fichas das trevas são as aprovadas", () => {
  for (const [id, [approved]] of Object.entries(APPROVED)) {
    const { name, size, role, challengeRating, stats, actions, abilities, skillsText = null, treasure } = findCreature(id);
    assert.equal(hash({ name, size, role, challengeRating, stats, actions, abilities, skillsText, treasure }), approved, id);
  }
});

test("nenhuma forma das trevas se perde no caminho até o catálogo", () => {
  const forms = creatureCatalog.flatMap(getDarkVariants).map(({ id }) => id);
  assert.equal(forms.length, 16);
  assert.deepEqual(new Set(forms), darkIds);
  assert.equal(creatureCatalog.filter(({ id }) => darkIds.has(id)).length, 16);
  const knownIds = catalogCreatureIds();
  for (const id of darkIds) assert.ok(knownIds.has(id), id);
});

test("toda forma das trevas diz de onde veio", () => {
  for (const [id, [, variantOf]] of Object.entries(APPROVED)) {
    const creature = findCreature(id);
    const book = findCreature(variantOf);
    assert.equal(creature.regionalVariantOf, variantOf, id);
    assert.equal(creature.adaptedFrom, book.name, id);
    assert.equal(creature.roleSource, "explicit", id);
    assert.deepEqual(creature.source, PRAXIS, id);
    assert.deepEqual(creature.sources, [PRAXIS], id);
    assert.equal(creature.description.at(-1), `Adaptação de ${book.name}, ND ${book.challengeRating} (${book.source.book}, p. ${book.source.bookPage}), para o ND ${creature.challengeRating} pela tabela de Ameaças de Arton (p. 387).`, id);
  }
});

test("as fichas do livro não mudam", () => {
  for (const [id, nd] of [["mantor", 5], ["entessombra-broto", 9], ["aranha-ossea", 11], ["couatl-das-trevas", 12], ["tirano-ocular", 13], ["dabbus", 15]]) {
    assert.equal(findCreature(id).challengeRating, nd, id);
  }
});

test("magias das fichas das trevas cabem no limite de PM", () => {
  for (const id of ["armeiro-de-tenebra-clerigo-nd-10", "ceifeiro-sombrio-nd-9", "aspecto-de-tenebra-nd-8", "necromante-nd-9"]) {
    const { abilities, actions, challengeRating } = findCreature(id);
    const costs = [...abilities.map(({ cost }) => cost ?? ""), ...actions.map(({ text }) => text)].flatMap((text) => [...text.matchAll(/(\d+) PM/g)]);
    assert.ok(costs.length > 0, id);
    for (const [, cost] of costs) assert.ok(Number(cost) <= challengeRating, `${id}: ${cost} PM`);
  }
});

test("o dano em grupo entende as defesas das trevas", () => {
  for (const id of darkIds) assert.deepEqual(parseCreatureDefenses(findCreature(id)).review, [], id);
});

test("as formas das trevas ficam fora do sorteio das outras faixas", () => {
  for (const profile of [undefined, ...FLOOR_RANGES]) {
    assert.ok(getAutomaticCreatureCatalog(profile).every(({ id }) => !darkIds.has(id)), profile?.id);
  }
  const planes = [waterIds, earthIds, airIds, darkIds];
  for (const [type, creatures] of Object.entries(creaturesByType)) {
    const ids = creatures.map(({ id }) => id).filter((id) => !lightIds.has(id));
    const old = ids.filter((id) => planes.every((forms) => !forms.has(id)));
    assert.equal(hash(old), BASE_ORDER[type], type);
    assert.deepEqual(ids, [...old, ...planes.flatMap((forms) => ids.filter((id) => forms.has(id)))], type);
  }
});
