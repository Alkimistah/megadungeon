import assert from "node:assert/strict";
import test from "node:test";
import { archipelago21to30Profile } from "../src/floorProfiles/archipelago21to30.js";
import { getAutomaticCreatureCatalog, getCreatureById } from "../src/creatureCatalog/index.js";
import { getThreatParameters } from "../src/threatCreationRules.js";

test("a Maré Urticante é o enxame elevado a ND 8", () => {
  const mare = getCreatureById("mare-urticante");
  const enxame = getCreatureById("enxame-de-aguas-vivas");
  assert.equal(mare.name, "Maré Urticante");
  assert.equal(mare.challengeRating, 8);
  assert.equal(mare.role, "solo");
  assert.equal(mare.roleSource, "adaptacao-nd");
  assert.equal(mare.regionalVariantOf, "enxame-de-aguas-vivas");
  assert.equal(mare.size, enxame.size);
  assert.deepEqual(
    [mare.stats.hitPoints, mare.stats.defense, mare.stats.fortitude, mare.stats.reflex, mare.stats.will],
    [320, 33, 15, 21, 8]
  );
  assert.deepEqual(
    { ...mare.stats, hitPoints: 0, defense: 0, fortitude: 0, reflex: 0, will: 0 },
    { ...enxame.stats, hitPoints: 0, defense: 0, fortitude: 0, reflex: 0, will: 0 }
  );
  assert.deepEqual(mare.actions, [{ name: "Enxame", text: "4d6+19 perfuração mais 4d6+21 ácido." }]);
  assert.deepEqual(mare.abilities, enxame.abilities);
  assert.ok(mare.description.join(" ").includes("Adaptação de Enxame de Águas-vivas, Ameaças de Arton p. 319"));
});

test("o Pastor das Frondes é o druida reduzido a ND 8", () => {
  const pastor = getCreatureById("elfo-do-mar-pastor-das-frondes");
  const druida = getCreatureById("elfo-do-mar-druida");
  const solo8 = getThreatParameters("solo", 8);
  assert.equal(pastor.name, "Pastor das Frondes");
  assert.equal(pastor.challengeRating, 8);
  assert.equal(pastor.role, "solo");
  assert.equal(pastor.regionalVariantOf, "elfo-do-mar-druida");
  assert.equal(pastor.size, "Médio");
  const s = pastor.stats;
  assert.deepEqual(
    [s.hitPoints, s.defense, s.fortitude, s.reflex, s.will, s.initiative, s.perception, s.manaPoints],
    [320, 33, 12, 19, 23, 13, 14, 43]
  );
  assert.ok(s.hitPoints >= solo8.hitPoints && s.defense >= solo8.defense);
  assert.deepEqual(s.attributes, druida.stats.attributes);
  assert.equal(s.speedText, druida.stats.speedText);
  assert.deepEqual(pastor.actions, [
    { name: "Corpo a Corpo", text: "Arpão +19 (1d10+1d12+16, x3)." },
    { name: "À Distância", text: "Arpão +21 (1d10+23, x3)." }
  ]);
  assert.equal(
    pastor.skillsText,
    "Adestramento +14, Cura +14, Religião +14, Sobrevivência +14 (+16 embaixo d’água)."
  );
  assert.deepEqual(pastor.abilities.map((a) => a.name), druida.abilities.map((a) => a.name));
  const ab = (name) => pastor.abilities.find((a) => a.name === name);
  assert.equal(ab("Magias").text, "Como um druida do Oceano de 8º nível (CD 28).");
  assert.equal((ab("Forma Animal").text.match(/\+23 \(2d6\+24\)/g) || []).length, 2);
  assert.match(ab("Curar Ferimentos").text, /9d8\+9/);
  assert.equal(ab("Curar Ferimentos").cost, "8 PM");
  assert.match(ab("Despedaçar").text, /4d8\+8/);
  assert.equal(ab("Despedaçar").cost, "7 PM");
  assert.ok(pastor.abilities.every((a) => !a.cost || Number.parseInt(a.cost) <= 8));
  assert.ok(pastor.abilities.every((a) => !/CD 32/.test(a.text)));
  for (const name of ["Companheiro Animal", "Controlar Água", "Escudo da Fé", "Suporte Ambiental", "Dependência de Água"]) {
    assert.deepEqual(ab(name), druida.abilities.find((a) => a.name === name));
  }
  assert.ok(pastor.description.join(" ").includes("Adaptação de Elfo-do-Mar Druida, Ameaças de Arton p. 317"));
});

test("as duas ficam fora do sorteio", () => {
  for (const catalog of [getAutomaticCreatureCatalog(), getAutomaticCreatureCatalog(archipelago21to30Profile)]) {
    for (const id of ["mare-urticante", "elfo-do-mar-pastor-das-frondes"]) {
      assert.ok(!catalog.some((c) => c.id === id), id);
    }
  }
});

test("as bases continuam iguais", () => {
  const enxame = getCreatureById("enxame-de-aguas-vivas");
  const druida = getCreatureById("elfo-do-mar-druida");
  assert.equal(enxame.challengeRating, 6);
  assert.equal(enxame.stats.hitPoints, 255);
  assert.equal(enxame.actions[0].text, "4d6+10 perfuração mais 4d6+12 ácido.");
  assert.equal(druida.challengeRating, 10);
  assert.equal(druida.stats.hitPoints, 250);
  assert.equal(druida.stats.manaPoints, 54);
  assert.equal(druida.abilities.find((a) => a.name === "Magias").text, "Como um druida do Oceano de 10º nível (CD 32).");
});
