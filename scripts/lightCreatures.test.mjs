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
  "fado-nd-10": ["6711269b2b4d", "fado"],
  "golem-de-espelhos-nd-11": ["deb2eb28850c", "golem-de-espelhos"],
  "instrumento-divino-nd-9": ["e32344bff1e0", "instrumento-divino"],
  "allaraz-nd-13": ["d76d8f09ba04", "allaraz"],
  "eiradaan-guardiao-nd-9": ["fed3d2ee00e3", "eiradaan-guardiao"],
  "revoada-de-pillys": ["0ca47878bafb", "pilly"],
  "revoada-de-pillys-nd-8": ["0eb75d172161", "pilly"],
  "protetor-nd-9": ["66b85969dee7", "protetor"],
  "shiradi-nd-9": ["b7c2651f06c3", "shiradi"],
  "couatl-da-luz-nd-9": ["661d0c77aed0", "couatl-da-luz"],
  "couatl-da-luz-nd-11": ["41f1ad6187ee", "couatl-da-luz"],
  "aspecto-de-khalmyr-nd-8": ["da4b0e67915a", "aspecto-de-khalmyr"],
  "aspecto-de-valkaria-nd-8": ["e77515488b86", "aspecto-de-valkaria"],
  "bufalo-paladino-de-bullton-nd-8": ["3c1f21eff009", "bufalo-paladino-de-bullton"],
  "forjador-liturgico-nd-10": ["a02966349d24", "forjador-liturgico"],
  "aspecto-de-azgher-nd-8": ["fb8591f72d58", "aspecto-de-azgher"],
  "escorpiao-de-cristal-nd-5": ["20727e7c2c2e", "escorpiao-de-cristal"],
  "escorpiao-de-cristal-nd-8": ["084d3063aa96", "escorpiao-de-cristal"],
  "centopeia-solar-nd-10": ["19c1c1cda649", "centopeia-solar"],
  "bulette-de-geodo-nd-9": ["9a88685cf704", "bulette-de-geodo"]
};

// Ordem dos ids por tipo no catálogo antes das formas da Água, da Terra, do Ar, das Trevas e da Luz.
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
const lightIds = new Set(Object.keys(APPROVED));
const darkIds = new Set(creatureCatalog.flatMap(getDarkVariants).map(({ id }) => id));
const airIds = new Set(creatureCatalog.flatMap(getAirVariants).map(({ id }) => id));
const earthIds = new Set(creatureCatalog.flatMap(getEarthVariants).map(({ id }) => id));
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

test("as fichas da luz são as aprovadas", () => {
  for (const [id, [approved]] of Object.entries(APPROVED)) {
    const { name, size, role, challengeRating, stats, actions, abilities, skillsText = null, treasure } = findCreature(id);
    assert.equal(hash({ name, size, role, challengeRating, stats, actions, abilities, skillsText, treasure }), approved, id);
  }
});

test("nenhuma forma da luz se perde no caminho até o catálogo", () => {
  const forms = creatureCatalog.flatMap(getLightVariants).map(({ id }) => id);
  assert.equal(forms.length, 20);
  assert.deepEqual(new Set(forms), lightIds);
  assert.equal(creatureCatalog.filter(({ id }) => lightIds.has(id)).length, 20);
  const knownIds = catalogCreatureIds();
  for (const id of lightIds) assert.ok(knownIds.has(id), id);
});

// As criaturas da própria masmorra não têm página de livro.
const originOf = ({ source }) => source.book === PRAXIS.book ? PRAXIS.book : `${source.book}, p. ${source.bookPage}`;

test("toda forma da luz diz de onde veio", () => {
  for (const [id, [, variantOf]] of Object.entries(APPROVED)) {
    const creature = findCreature(id);
    const original = findCreature(variantOf);
    assert.equal(creature.regionalVariantOf, variantOf, id);
    assert.equal(creature.adaptedFrom, original.name, id);
    assert.equal(creature.roleSource, "explicit", id);
    assert.deepEqual(creature.source, PRAXIS, id);
    assert.deepEqual(creature.sources, [PRAXIS], id);
    const expected = {
      "revoada-de-pillys": `Adaptação de Pilly, ND 3 (${originOf(original)}), para o ND 5 pela tabela de Ameaças de Arton (p. 387) e pela regra de bandos (p. 388).`,
      "revoada-de-pillys-nd-8": "Adaptação da Revoada de Pillys, ND 5 (bando de pillys, Deuses de Arton, p. 274, e Ameaças de Arton, p. 388), para o ND 8 pela tabela de Ameaças de Arton (p. 387)."
    }[id] ?? `Adaptação de ${original.name}, ND ${original.challengeRating} (${originOf(original)}), para o ND ${creature.challengeRating} pela tabela de Ameaças de Arton (p. 387).`;
    assert.equal(creature.description.at(-1), expected, id);
  }
});

test("Allaraz ND 13 tem os números aprovados", () => {
  const { stats, actions } = findCreature("allaraz-nd-13");
  const { initiative, perception, defense, fortitude, reflex, will, hitPoints, manaPoints } = stats;
  assert.deepEqual([initiative, perception, defense, fortitude, reflex, will, hitPoints, manaPoints], [16, 10, 42, 13, 20, 26, 455, 105]);
  assert.equal(actions[0].text, "Pancada x2 +35 (4d8+21, mais 2d6 luz).");
});

test("as fichas do livro não mudam", () => {
  for (const [id, nd] of [["pilly", 3], ["escorpiao-de-cristal", 4], ["bulette-de-geodo", 7], ["couatl-da-luz", 12], ["probo", 11], ["totem-do-pai-de-tudo-aspecto-de-azgher", 12], ["allaraz", 14], ["muhir", 15]]) {
    assert.equal(findCreature(id).challengeRating, nd, id);
  }
});

test("magias das fichas da luz cabem no limite de PM", () => {
  for (const id of ["couatl-da-luz-nd-9", "couatl-da-luz-nd-11", "eiradaan-guardiao-nd-9"]) {
    const { abilities, actions, challengeRating } = findCreature(id);
    const costs = [...abilities.map(({ cost }) => cost ?? ""), ...actions.map(({ text }) => text)].flatMap((text) => [...text.matchAll(/(\d+) PM/g)]);
    assert.ok(costs.length > 0, id);
    for (const [, cost] of costs) assert.ok(Number(cost) <= challengeRating, `${id}: ${cost} PM`);
  }
});

test("o dano em grupo entende as defesas da luz", () => {
  for (const id of lightIds) assert.deepEqual(parseCreatureDefenses(findCreature(id)).review, [], id);
});

test("as formas da luz ficam fora do sorteio das outras faixas", () => {
  for (const profile of [undefined, ...FLOOR_RANGES]) {
    assert.ok(getAutomaticCreatureCatalog(profile).every(({ id }) => !lightIds.has(id)), profile?.id);
  }
  const planes = [waterIds, earthIds, airIds, darkIds, lightIds];
  for (const [type, creatures] of Object.entries(creaturesByType)) {
    const ids = creatures.map(({ id }) => id);
    const old = ids.filter((id) => planes.every((forms) => !forms.has(id)));
    assert.equal(hash(old), BASE_ORDER[type], type);
    assert.deepEqual(ids, [...old, ...planes.flatMap((forms) => ids.filter((id) => forms.has(id)))], type);
  }
});
