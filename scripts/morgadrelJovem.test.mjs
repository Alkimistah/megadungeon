import assert from "node:assert/strict";
import test from "node:test";
import { archipelago21to30Profile } from "../src/floorProfiles/archipelago21to30.js";
import { getAutomaticCreatureCatalog, getCreatureById } from "../src/creatureCatalog/index.js";
import { getThreatParameters } from "../src/threatCreationRules.js";

test("a ficha existe como versão ND 10 do Morgadrel", () => {
  const creature = getCreatureById("lefeu-morgadrel-jovem");
  assert.ok(creature);
  assert.equal(creature.id, "lefeu-morgadrel-jovem");
  assert.equal(creature.name, "Lefeu, Morgadrel Jovem");
  assert.equal(creature.challengeRating, 10);
  assert.equal(creature.size, "Grande");
  assert.equal(creature.type, "monster");
  assert.equal(creature.subtype, "lefeu");
  assert.equal(creature.role, "solo");
  assert.equal(creature.roleSource, "adaptacao-nd");
  assert.equal(creature.regionalVariantOf, "lefeu-morgadrel");
  assert.equal(creature.source?.book, "Masmorra de Práxis");
  assert.ok(creature.description.join(" ").includes("Adaptação de Lefeu, Morgadrel, Ameaças de Arton p. 26"));
});

test("as estatísticas seguem a linha solo de ND 10", () => {
  const creature = getCreatureById("lefeu-morgadrel-jovem");
  const base = getCreatureById("lefeu-morgadrel");
  const table = getThreatParameters("solo", 10);
  assert.ok(creature);
  assert.ok(base);

  const { hitPoints, defense, fortitude, reflex, will, initiative, perception, speedText, defensesText, attributes } =
    creature.stats;
  assert.deepEqual([hitPoints, defense, fortitude, reflex, will, initiative, perception], [420, 39, 14, 10, 22, 9, 17]);
  assert.ok(hitPoints >= table.hitPoints && defense >= table.defense);
  assert.equal(speedText, base.stats.speedText);
  assert.equal(defensesText, base.stats.defensesText);
  assert.deepEqual(attributes, base.stats.attributes);
  assert.deepEqual(creature.actions, [{ name: "Corpo a Corpo", text: "Duas pinças x2 +32 (2d10+10, 19)." }]);
  assert.equal(creature.skillsText, "Furtividade +9 (+19 submerso)");
});

test("as habilidades descem para ND 10 e perdem a Investida Surpresa", () => {
  const creature = getCreatureById("lefeu-morgadrel-jovem");
  const base = getCreatureById("lefeu-morgadrel");
  assert.ok(creature);
  assert.ok(base);

  const expectedOrder = base.abilities
    .filter(ability => ability.name !== "Investida Surpresa")
    .map(ability => ability.name);
  assert.deepEqual(
    creature.abilities.map(ability => ability.name),
    expectedOrder
  );

  const byName = Object.fromEntries(creature.abilities.map(ability => [ability.name, ability]));
  const baseByName = Object.fromEntries(base.abilities.map(ability => [ability.name, ability]));

  assert.ok(byName["Disparar Espinhos"].text.includes("6d8+12"));
  assert.ok(byName["Disparar Espinhos"].text.includes("Ref CD 30"));
  assert.ok(byName["Insanidade da Tormenta"].text.includes("2d8 PM (Von CD 30 evita)"));
  assert.ok(byName["Jato de Ácido"].text.includes("4d12"));
  assert.ok(byName["Jato de Ácido"].text.includes("2d12"));
  assert.ok(byName["Jato de Ácido"].text.includes("Ref CD 30"));

  for (const ability of creature.abilities) {
    assert.ok(!ability.text.includes("CD 35"), `${ability.name} não deve manter CD 35`);
  }

  for (const unchanged of ["Imunidades Lefeu", "Percepção Temporal", "Visão Ampla"]) {
    assert.deepEqual(byName[unchanged], baseByName[unchanged]);
  }
});

test("fica fora do sorteio", () => {
  const globalIds = new Set(getAutomaticCreatureCatalog().map(creature => creature.id));
  const archipelagoIds = new Set(getAutomaticCreatureCatalog(archipelago21to30Profile).map(creature => creature.id));
  assert.ok(!globalIds.has("lefeu-morgadrel-jovem"));
  assert.ok(!archipelagoIds.has("lefeu-morgadrel-jovem"));
});

test("a ficha original continua igual", () => {
  const base = getCreatureById("lefeu-morgadrel");
  assert.ok(base);
  assert.equal(base.challengeRating, 13);
  assert.equal(base.size, "Enorme");
  assert.equal(base.stats.hitPoints, 670);
  assert.equal(base.stats.defense, 47);
  assert.equal(base.abilities.length, 7);
  assert.ok(base.abilities.some(ability => ability.name === "Investida Surpresa"));
});
