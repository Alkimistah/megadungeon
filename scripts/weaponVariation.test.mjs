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

test("nenhuma ficha do catálogo perde nem repete dano extra na troca", () => {
  let swapped = 0;
  for (const creature of creatureCatalog) {
    for (const { text, originalText } of varied(creature, creature.id).actions ?? []) {
      if (!originalText) continue;
      swapped += 1;
      assert.deepEqual(extraDice(text), extraDice(originalText), `${creature.id}: ${originalText} => ${text}`);
    }
  }
  assert.ok(swapped > 100);
});

test("sem dano extra, a troca fica como era", () => {
  const creature = { type: "humanoid", size: "Médio", equipment: "Espada longa.", actions: [{ name: "Corpo a Corpo", text: "Espada longa +10 (1d8+4, 19)." }] };
  for (let i = 0; i < 20; i += 1) {
    assert.match(varied(creature, `simples:${i}`).actions[0].text, /^.+ \+10 \(\d+d\d+\+4[^)]*\)\.$/);
    assert.doesNotMatch(varied(creature, `simples:${i}`).actions[0].text, /mais/);
  }
});
