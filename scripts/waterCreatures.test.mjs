import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import test from "node:test";
import { catalogCreatureIds } from "./ecology/catalogIds.mjs";
import { creatureCatalog, creaturesByType, getAutomaticCreatureCatalog, getCreatureById } from "../src/creatureCatalog/index.js";
import { getWaterVariants } from "../src/creatureCatalog/waterVariants.js";
import { getAirVariants } from "../src/creatureCatalog/airVariants.js";
import { getDarkVariants } from "../src/creatureCatalog/darkVariants.js";
import { getEarthVariants } from "../src/creatureCatalog/earthVariants.js";
import { getLightVariants } from "../src/creatureCatalog/lightVariants.js";
import { parseCreatureDefenses } from "../src/creatureDefenses.js";
import { FLOOR_RANGES } from "../src/floorRanges.js";

// id → [hash da ficha aprovada, criatura de que deriva, ficha do livro que foi adaptada]
const APPROVED = {
  "urso-das-neves-nd-8": ["d9ba8cf02e96", "urso-das-neves", "urso-das-neves"],
  "mega-selako-nd-9": ["0a58130e4d1c", "mega-selako", "mega-selako"],
  "mega-selako-nd-11": ["7c0eb9e7df37", "mega-selako", "mega-selako"],
  "fobossuco-nd-8": ["59fecb39ba46", "fobossuco", "fobossuco"],
  "lula-gigante-nd-9": ["e7dd173dc308", "lula-gigante", "lula-gigante"],
  "yazzu-nd-9": ["5d44c191d1b8", "yazzu", "yazzu"],
  "cardume-de-aquinne": ["c50ad1562dcd", "aquinne", "cardume-de-aquinne"],
  "cardume-de-aquinne-nd-8": ["11d0521fb034", "aquinne", "cardume-de-aquinne"],
  "corgann-nd-10": ["220c13295bb1", "corgann", "corgann"],
  "namasqall-nd-15": ["9a3f0c1a5a6a", "namasqall", "namasqall"],
  "stagh-nd-6": ["a4dffcfcd253", "stagh", "stagh"],
  "stagh-nd-8": ["3fc68bef9bee", "stagh", "stagh"],
  "gigante-do-gelo-nd-11": ["692099e4a028", "gigante-do-gelo", "gigante-do-gelo"],
  "keylor-nd-7": ["5442b416b368", "keylor", "keylor"],
  "elfo-do-mar-druida-nd-8": ["57730ced8f3c", "elfo-do-mar-druida", "elfo-do-mar-druida"],
  "elfo-do-gelo-acolito-da-geada-nd-8": ["c5f6c6ba4170", "elfo-do-gelo-acolito-da-geada", "elfo-do-gelo-acolito-da-geada"],
  "verme-do-gelo-larva-nd-8": ["493197a6e631", "verme-do-gelo-larva", "verme-do-gelo-larva"],
  "kraken-nd-13": ["b0051422e57a", "kraken", "kraken"],
  "tentaculo-do-kraken-nd-13": ["ca8fa696c0bb", "kraken", "kraken"],
  "glacioll-nd-8": ["7ea7f129c08f", "glacioll", "glacioll"],
  "afogado-nd-7": ["818a20095842", "afogado", "afogado"],
  "afogado-nd-9": ["2a67ecfa141a", "afogado", "afogado"]
};

// Ordem dos ids por tipo no catálogo de ed68e0b, com as formas do Fogo.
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
const waterIds = new Set(Object.keys(APPROVED));
// Formas dos planos abertos depois da Água.
const laterIds = new Set([...creatureCatalog.flatMap(getEarthVariants), ...creatureCatalog.flatMap(getAirVariants), ...creatureCatalog.flatMap(getDarkVariants), ...creatureCatalog.flatMap(getLightVariants)].map(({ id }) => id));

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

test("as fichas são as aprovadas", () => {
  for (const [id, [approved]] of Object.entries(APPROVED)) {
    const { name, size, role, challengeRating, stats, actions, abilities, skillsText = null, treasure } = findCreature(id);
    assert.equal(hash({ name, size, role, challengeRating, stats, actions, abilities, skillsText, treasure }), approved, id);
  }
});

test("nenhuma forma se perde no caminho até o catálogo", () => {
  assert.deepEqual(new Set(creatureCatalog.flatMap(getWaterVariants).map(({ id }) => id)), waterIds);
  assert.equal(creatureCatalog.filter(({ id }) => waterIds.has(id)).length, 22);
  const knownIds = catalogCreatureIds();
  for (const id of waterIds) assert.ok(knownIds.has(id), id);
});

test("toda forma diz de onde veio", () => {
  for (const [id, [, variantOf, adapted]] of Object.entries(APPROVED)) {
    const creature = findCreature(id);
    const book = findCreature(adapted);
    assert.equal(creature.regionalVariantOf, variantOf, id);
    assert.equal(creature.adaptedFrom, book.name, id);
    assert.equal(creature.roleSource, "explicit", id);
    if (id === "cardume-de-aquinne") {
      assert.equal(creature.source.book, "Ameaças de Arton");
      assert.equal(creature.source.bookPage, 389);
      assert.equal(creature.source.pdfPage, 391);
      assert.deepEqual(creature.sources, [creature.source]);
      continue;
    }
    assert.deepEqual(creature.source, PRAXIS, id);
    assert.deepEqual(creature.sources, [PRAXIS], id);
    const origin = id === "afogado-nd-7"
      ? "Afogado (Ameaças de Arton, p. 253) com uma regra da masmorra: várias auras de afogamento contam como uma só."
      : `Adaptação de ${book.name}, ND ${book.challengeRating} (${book.source.book}, p. ${book.source.bookPage}), para o ND ${creature.challengeRating} pela tabela de Ameaças de Arton (p. 387).`;
    assert.equal(creature.description.at(-1), origin, id);
  }
});

test("as fichas do livro não mudam", () => {
  assert.doesNotMatch(JSON.stringify(findCreature("afogado").abilities), /contam como uma só/);
  assert.equal(findCreature("mega-selako").size, "Colossal");
  assert.ok(findCreature("elfo-do-mar-druida").abilities.some(({ name }) => name === "Controlar Água"));
});

test("o dano em grupo entende as defesas da Água", () => {
  for (const id of ["cardume-de-aquinne", "cardume-de-aquinne-nd-8", "stagh-nd-8", "corgann-nd-10", "namasqall-nd-15"]) {
    const { immune, vulnerable } = parseCreatureDefenses(findCreature(id));
    assert.ok(immune.has("cold") && vulnerable.has("fire"), id);
  }
  for (const id of waterIds) assert.deepEqual(parseCreatureDefenses(findCreature(id)).review, [], id);
});

test("fora do sorteio das outras faixas", () => {
  for (const profile of [undefined, ...FLOOR_RANGES]) {
    assert.ok(getAutomaticCreatureCatalog(profile).every(({ id }) => !waterIds.has(id)), profile?.id);
  }
  for (const [type, creatures] of Object.entries(creaturesByType)) {
    const ids = creatures.map(({ id }) => id).filter((id) => !laterIds.has(id));
    const old = ids.filter((id) => !waterIds.has(id));
    const forms = ids.filter((id) => waterIds.has(id));
    assert.equal(hash(old), BASE_ORDER[type], type);
    assert.deepEqual(ids, [...old, ...forms], type);
  }
});
