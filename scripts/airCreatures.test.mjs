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
  "revoada-de-t-peel": ["7f9fe9d35de8", "t-peel"],
  "revoada-de-t-peel-nd-8": ["5d2a7580a1d3", "t-peel"],
  "rarvnaak-nd-9": ["46bd1fbf1d4c", "rarvnaak"],
  "agelfeld-nd-8": ["febbe62699d9", "agelfeld"],
  "jairuan-nd-8": ["5344d4306eac", "jairuan"],
  "tempestade-de-lagartos-nd-8": ["246ec00dad15", "tempestade-de-lagartos"],
  "pteros-do-ceu-infinito-nd-8": ["3f2984641eb4", "pteros-do-ceu-infinito"],
  "daitengu-nd-10": ["9205a420066f", "daitengu"],
  "tengu-bandoleiro-nd-8": ["6d1f35beff8f", "tengu-bandoleiro"],
  "grifo-celestial-nd-10": ["9bef700e9038", "grifo-celestial"],
  "silfide-encantadora-nd-10": ["38a8974d4a9d", "silfide-encantadora"],
  "serpe-ancia-nd-10": ["169845bac393", "serpe-ancia"],
  "manticora-ameacas-de-arton-nd-8": ["90444e5079a6", "manticora-ameacas-de-arton"],
  "quimera-nd-10": ["7ef2a908ee3f", "quimera"],
  "hipogrifo-abissal-nd-9": ["ca33f70638c8", "hipogrifo-abissal"],
  "dragao-celestial-jovem-nd-9": ["ec6f0e6234e8", "dragao-celestial-jovem"],
  "dragao-celestial-jovem-nd-11": ["8aa9922e0d89", "dragao-celestial-jovem"],
  "enxame-estirge-nd-8": ["aa7888fe1f42", "enxame-estirge"]
};

// Ordem dos ids por tipo no catálogo antes das formas da Água, da Terra e do Ar.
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
const airIds = new Set(Object.keys(APPROVED));
// Formas dos planos abertos depois do Ar.
const laterIds = new Set([...creatureCatalog.flatMap(getDarkVariants), ...creatureCatalog.flatMap(getLightVariants)].map(({ id }) => id));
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

test("as fichas do ar são as aprovadas", () => {
  for (const [id, [approved]] of Object.entries(APPROVED)) {
    const { name, size, role, challengeRating, stats, actions, abilities, skillsText = null, treasure } = findCreature(id);
    assert.equal(hash({ name, size, role, challengeRating, stats, actions, abilities, skillsText, treasure }), approved, id);
  }
});

test("nenhuma forma do ar se perde no caminho até o catálogo", () => {
  const forms = creatureCatalog.flatMap(getAirVariants).map(({ id }) => id);
  assert.equal(forms.length, 18);
  assert.deepEqual(new Set(forms), airIds);
  assert.equal(creatureCatalog.filter(({ id }) => airIds.has(id)).length, 18);
  const knownIds = catalogCreatureIds();
  for (const id of airIds) assert.ok(knownIds.has(id), id);
});

test("toda forma do ar diz de onde veio", () => {
  const special = {
    "revoada-de-t-peel": "Adaptação de T’Peel, ND 1 (Ameaças de Arton, p. 92), para o ND 5 pela tabela de Ameaças de Arton (p. 387) e pela regra de bandos (p. 388).",
    "revoada-de-t-peel-nd-8": "Adaptação da Revoada de T’Peel, ND 5 (bando de t’peels, Ameaças de Arton, p. 92 e 388), para o ND 8 pela tabela de Ameaças de Arton (p. 387)."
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
});

test("as fichas do livro não mudam", () => {
  assert.equal(findCreature("t-peel").challengeRating, 1);
  assert.equal(findCreature("rarvnaak").challengeRating, 7);
  assert.equal(findCreature("dragao-celestial-jovem").challengeRating, 10);
  for (const [id, nd] of [["roca", 11], ["grifo-rei", 12], ["eiradaan-nobre", 13], ["hallus-tir", 15]]) {
    assert.equal(findCreature(id).challengeRating, nd, id);
  }
});

test("magias das fichas do ar cabem no limite de PM", () => {
  const limits = { "jairuan-nd-8": 8, "pteros-do-ceu-infinito-nd-8": 8, "dragao-celestial-jovem-nd-9": 9, "dragao-celestial-jovem-nd-11": 11 };
  for (const [id, limit] of Object.entries(limits)) {
    for (const { name, cost } of findCreature(id).abilities) {
      if (cost) assert.ok(parseInt(cost, 10) <= limit, `${id}: ${name} (${cost})`);
    }
  }
});

test("o dano em grupo entende as defesas do ar", () => {
  for (const id of ["revoada-de-t-peel", "revoada-de-t-peel-nd-8", "rarvnaak-nd-9", "dragao-celestial-jovem-nd-9"]) {
    const { immune, vulnerable } = parseCreatureDefenses(findCreature(id));
    assert.ok(immune.has("electricity") && vulnerable.has("acid"), id);
  }
  for (const id of airIds) assert.deepEqual(parseCreatureDefenses(findCreature(id)).review, [], id);
});

test("as formas do ar ficam fora do sorteio das outras faixas", () => {
  for (const profile of [undefined, ...FLOOR_RANGES]) {
    assert.ok(getAutomaticCreatureCatalog(profile).every(({ id }) => !airIds.has(id)), profile?.id);
  }
  for (const [type, creatures] of Object.entries(creaturesByType)) {
    const ids = creatures.map(({ id }) => id).filter((id) => !laterIds.has(id));
    const water = ids.filter((id) => waterIds.has(id));
    const earth = ids.filter((id) => earthIds.has(id));
    const air = ids.filter((id) => airIds.has(id));
    const old = ids.filter((id) => !waterIds.has(id) && !earthIds.has(id) && !airIds.has(id));
    assert.equal(hash(old), BASE_ORDER[type], type);
    assert.deepEqual(ids, [...old, ...water, ...earth, ...air], type);
  }
});
