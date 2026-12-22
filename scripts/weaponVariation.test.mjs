import assert from "node:assert/strict";
import test from "node:test";
import { creatureCatalog, getCreatureById } from "../src/creatureCatalog/index.js";
import { applyWeaponVariation } from "../src/equipment/weaponVariation.js";
import { createRng } from "../src/random.js";

const varied = (creature, seed) => applyWeaponVariation(creature, createRng(seed));
// Dano do primeiro ataque, o único que troca de arma.
const damageOf = (text) => text.match(/\(([^)]*)\)/)[1];
const extraDice = (text) => damageOf(text).match(/mais \d+d\d+(?:[+-]\d+)?/gi) ?? [];

test("a arma sorteada mantém o dano extra que vem depois do crítico", () => {
  for (const [id, index, extra] of [
    ["vampiro-fidalgo", 0, "mais 2d10 trevas"],
    ["ceifeiro-sombrio", 0, "mais 4d8 frio"],
    ["armeiro-de-tenebra-devoto", 1, "mais 6d6 trevas"],
    ["salamandra-guerreira", 0, "mais 2d6 fogo"]
  ]) {
    for (let i = 0; i < 20; i += 1) {
      const { text, originalText } = varied(getCreatureById(id), `${id}:${i}`).actions[index];
      assert.ok(originalText && text !== originalText, id);
      assert.ok(damageOf(text).endsWith(`, ${extra}`), `${id}: ${text}`);
    }
  }
});

test("nenhuma ficha do catálogo muda os dados, perde nem repete dano extra na troca", () => {
  let swapped = 0;
  for (const creature of creatureCatalog) {
    for (const { text, originalText } of varied(creature, creature.id).actions ?? []) {
      if (!originalText) continue;
      swapped += 1;
      const label = `${creature.id}: ${originalText} => ${text}`;
      assert.deepEqual(extraDice(text), extraDice(originalText), label);
      const dice = (value) => damageOf(value).match(/^\d+d\d+(?:[+-]\d+)?/)?.[0];
      assert.ok(dice(originalText), label);
      assert.equal(dice(text), dice(originalText), label);
    }
  }
  assert.ok(swapped > 100);
});

test("a troca mantém a quantidade de armas", () => {
  for (const [id, before, attacks] of [
    ["nagah-retalhador", "Quatro cimitarras +36 (1d8+12", "x4 +36 (1d8+12"],
    ["muhir", "Duas pistolas +39 (2d6+20", "x2 +39 (2d6+20"],
    ["daitengu", "Duas katanas +26 (2d10+24", "x2 +26 (2d10+24"],
    ["coruja-druida", "Dois ataques de bordão +25 (1d8+16", "x2 +25 (1d8+16"],
    ["orc-rei", "Lança +18 x2 (2d8+12", " +18 x2 (2d8+12"]
  ]) {
    const actions = varied(getCreatureById(id), id).actions;
    const action = actions.find(({ originalText }) => originalText?.startsWith(before));
    assert.ok(action?.text.includes(attacks), `${id}: ${action?.text}`);
  }
  const twice = { type: "humanoid", size: "Médio", equipment: "Adagas.", actions: [{ name: "Corpo a Corpo", text: "Duas adagas x2 +9 (1d4+2, 19)." }] };
  assert.match(varied(twice, "dobro").actions[0].text, / x4 \+9 \(1d4\+2/);
});

test("o tipo de dano é o da arma nova e vem antes do dano extra", () => {
  for (const creature of creatureCatalog) {
    for (const { text, originalText } of varied(creature, creature.id).actions ?? []) {
      if (originalText) assert.doesNotMatch(damageOf(text), /mais [^,]*\b(?:corte|impacto|perfuração)|(?:corte|impacto|perfuração) (?:corte|impacto|perfuração)/, `${creature.id}: ${text}`);
    }
  }
});

test("ataque sem dados de dano ou com várias formas não troca de arma", () => {
  const net = { type: "humanoid", size: "Médio", equipment: "Rede.", actions: [{ name: "À Distância", text: "Azagaia +9 (enredar)." }] };
  assert.equal(varied(net, "rede"), net);
  for (const id of ["lobisomem-barbaro", "lobisomem-fidalgo", "lobisomem-barbaro-nd-8"]) assert.equal(varied(getCreatureById(id), id), getCreatureById(id), id);
});

test("sem dano extra, a troca fica como era", () => {
  const creature = { type: "humanoid", size: "Médio", equipment: "Espada longa.", actions: [{ name: "Corpo a Corpo", text: "Espada longa +10 (1d8+4, 19)." }] };
  for (let i = 0; i < 20; i += 1) {
    assert.match(varied(creature, `simples:${i}`).actions[0].text, /^.+ \+10 \(\d+d\d+\+4[^)]*\)\.$/);
    assert.doesNotMatch(varied(creature, `simples:${i}`).actions[0].text, /mais/);
  }
});
