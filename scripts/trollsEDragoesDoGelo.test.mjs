import test from "node:test";
import assert from "node:assert/strict";
import { creatureCatalog, getAutomaticCreatureCatalog } from "../src/creatureCatalog/index.js";
import { forest11to20Profile as forest } from "../src/floorProfiles/forest11to20.js";
import { explainForestPlacement } from "../src/forestCreaturePlacement.js";
import { climateMarks } from "../src/forestCreaturePlacementData.js";
import { dungeon1to10Profile } from "../src/floorProfiles/dungeon1to10.js";

const IDS = { ghillanin: "troll", glacioll: "troll", vrakoll: "troll", "dragao-filhote-do-gelo": "dragao-filhote", "dragao-jovem-do-gelo": "dragao-jovem" };
const byId = new Map(creatureCatalog.map((c) => [c.id, c]));
const get = (id) => byId.get(id);
const allText = (c) => JSON.stringify([c.actions, c.abilities, c.stats]);
const place = (id, terrainName, climateNames = []) => explainForestPlacement(get(id), { terrainName, climateNames }).eligible;

test("as cinco fichas existem com tipo monster e o ND da base", () => {
  for (const [id, base] of Object.entries(IDS)) {
    assert.equal(get(id)?.type, "monster", id);
    assert.equal(get(id).challengeRating, get(base).challengeRating, id);
    assert.equal(get(id).source.book, "Livro Básico", id);
  }
});

test("entram no catálogo automático da floresta e da masmorra", () => {
  const f = new Set(getAutomaticCreatureCatalog(forest).map((c) => c.id));
  const m = new Set(getAutomaticCreatureCatalog(dungeon1to10Profile).map((c) => c.id));
  for (const id of Object.keys(IDS)) { assert.ok(f.has(id), `floresta ${id}`); assert.ok(m.has(id), `masmorra ${id}`); }
});

test("Ghillanin: Defesa 25 e sensibilidade à luz", () => {
  const c = get("ghillanin");
  assert.equal(c.stats.defense, 25);
  assert.match(allText(c), /Sensibilidade a Luz/);
  assert.match(allText(c), /ofuscado/);
});

test("Glacioll: Absorver Frio e vulnerabilidade a fogo", () => {
  const t = allText(get("glacioll"));
  assert.match(t, /Absorver Frio/);
  assert.match(t, /PV temporários/);
  assert.match(t, /Vulnerabilidade a Fogo/);
  assert.match(t, /\+50%/);
});

test("Vrakoll: natação 9 m e penalidade em terra firme", () => {
  const c = get("vrakoll");
  assert.match(c.stats.speedText, /natação 9m/);
  assert.match(allText(c), /−2 em testes de ataque em terra firme/);
});

for (const [id, dice, cone, cd] of [["dragao-filhote-do-gelo", "2d12", "6m", "18"], ["dragao-jovem-do-gelo", "6d12", "9m", "25"]]) {
  test(`${id}: sopro de frio, lento, imunidade a frio e vulnerabilidade a fogo`, () => {
    const c = get(id);
    const breath = c.abilities.find((a) => a.name === "Sopro");
    assert.ok(breath.text.includes(`cone de ${cone}`));
    assert.ok(breath.text.includes(`${dice} pontos de dano de frio`));
    assert.ok(breath.text.includes(`CD ${cd}`));
    assert.match(breath.text, /lento por 1d4 rodadas/);
    assert.doesNotMatch(breath.text, /fogo|chamas/);
    assert.match(c.stats.defensesText, /imunidade a frio/);
    assert.match(c.stats.defensesText, /vulnerabilidade a fogo/);
    assert.doesNotMatch(c.stats.defensesText, /imunidade a fogo|vulnerabilidade a frio/);
    assert.match(c.abilities.find((a) => a.name === "Imunidades Dracônicas").text, /tipo de seu sopro/);
    assert.match(c.description.join(" "), /Adaptação/);
  });
}

test("ecologia e marcas de clima", () => {
  const t = (id) => get(id).ecology.terrains;
  assert.deepEqual(t("glacioll"), ["artico", "montanha"]);
  assert.deepEqual(t("dragao-filhote-do-gelo"), ["artico", "montanha"]);
  assert.deepEqual(t("dragao-jovem-do-gelo"), ["artico", "montanha"]);
  assert.deepEqual(t("vrakoll"), ["pantano", "aquatico"].sort((a, b) => ["aquatico", "pantano"].indexOf(a) - ["aquatico", "pantano"].indexOf(b)));
  assert.deepEqual(t("ghillanin"), ["subterraneo"]);
  assert.ok(get("ghillanin").ecology.places.includes("masmorra"));
  for (const id of ["glacioll", "dragao-filhote-do-gelo", "dragao-jovem-do-gelo"]) assert.equal(climateMarks[id], "frio", id);
  for (const id of ["ghillanin", "vrakoll"]) assert.equal(climateMarks[id], undefined, id);
});

test("floresta v8: onde cada ficha pode aparecer", () => {
  assert.ok(place("vrakoll", "Aquático"));
  assert.ok(place("vrakoll", "Pântano"));
  assert.ok(place("glacioll", "Colinas"));
  assert.ok(!place("glacioll", "Floresta"));
  assert.ok(!place("dragao-filhote-do-gelo", "Colinas", ["Calor"]));
  assert.ok(place("dragao-filhote-do-gelo", "Colinas"));
  assert.ok(place("ghillanin", "Pântano"));
  assert.ok(!place("ghillanin", "Colinas"));
});
