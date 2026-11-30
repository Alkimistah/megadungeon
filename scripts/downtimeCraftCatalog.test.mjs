import test from "node:test";
import assert from "node:assert/strict";
import { BASE_PRICES, normalizeName } from "../src/treasure/tables/prices.js";
import { CRAFT_ITEMS } from "../src/downtime/craftCatalog.js";

function findItem(name) {
  return CRAFT_ITEMS.find((item) => item.name === name);
}

test("armas e munições possuem tipo e complexidade corretos", () => {
  const espada = findItem("Espada longa");
  assert.ok(espada);
  assert.equal(espada.price, 15);
  assert.equal(espada.kind, "common");
  assert.equal(espada.complex, true);

  const adaga = findItem("Adaga");
  assert.ok(adaga);
  assert.equal(adaga.kind, "common");
  assert.equal(adaga.complex, false);

  const pistola = findItem("Pistola");
  assert.ok(pistola);
  assert.equal(pistola.kind, "common");
  assert.equal(pistola.complex, true);

  for (const ammo of ["Virotes (20)", "Pedras (20)", "Flechas (20)", "Balas (20)"]) {
    const item = findItem(ammo);
    assert.ok(item, `${ammo} deve estar no catálogo`);
    assert.equal(item.kind, "consumable");
    assert.equal(item.complex, false);
  }
});

test("armaduras, escudos, gerais, ferramentas, vestuário, esotéricos, preparados, catalisadores e venenos", () => {
  const couraca = findItem("Couraça");
  assert.ok(couraca);
  assert.equal(couraca.kind, "common");
  assert.equal(couraca.complex, false);

  const completa = findItem("Armadura completa");
  assert.ok(completa);
  assert.equal(completa.kind, "common");
  assert.equal(completa.complex, true);

  for (const shield of ["Escudo leve", "Escudo pesado"]) {
    const item = findItem(shield);
    assert.ok(item);
    assert.equal(item.kind, "common");
    assert.equal(item.complex, false);
  }

  for (const generalConsumable of ["Água benta", "Óleo", "Tocha"]) {
    const item = findItem(generalConsumable);
    assert.ok(item);
    assert.equal(item.kind, "consumable");
    assert.equal(item.complex, false);
  }

  const mochila = findItem("Mochila");
  assert.ok(mochila);
  assert.equal(mochila.kind, "common");
  assert.equal(mochila.complex, false);

  for (const complexCommon of ["Alaúde élfico", "Andrajos de aldeão", "Bolsa de pó"]) {
    const item = findItem(complexCommon);
    assert.ok(item);
    assert.equal(item.kind, "common");
    assert.equal(item.complex, true);
  }

  const acido = findItem("Ácido");
  assert.ok(acido);
  assert.equal(acido.kind, "consumable");
  assert.equal(acido.complex, false);

  const baga = findItem("Baga-de-fogo");
  assert.ok(baga);
  assert.equal(baga.kind, "consumable");
  assert.equal(baga.complex, false);

  const beladona = findItem("Beladona");
  assert.ok(beladona);
  assert.equal(beladona.kind, "consumable");
  assert.equal(beladona.complex, true);
});

test("itens sem preço ficam de fora e Instrumentos de <ofício> é renomeado", () => {
  for (const freeWeapon of ["Clava", "Bordão", "Tacape", "Funda"]) {
    assert.equal(findItem(freeWeapon), undefined, `${freeWeapon} não deve aparecer`);
  }

  assert.equal(findItem("Instrumentos de <ofício>"), undefined);
  const inst = findItem("Instrumentos de ofício");
  assert.ok(inst);
  assert.equal(inst.price, 30);
  assert.equal(inst.kind, "common");
  assert.equal(inst.complex, true);
});

test("invariantes: preço positivo, página numérica, nomes únicos e ordem de BASE_PRICES", () => {
  assert.ok(CRAFT_ITEMS.length > 0);
  const seen = new Set();
  for (const item of CRAFT_ITEMS) {
    assert.equal(typeof item.name, "string");
    assert.ok(item.name.length > 0);
    assert.equal(seen.has(item.name), false, `Nome duplicado: ${item.name}`);
    seen.add(item.name);

    assert.equal(typeof item.price, "number");
    assert.ok(item.price > 0, `${item.name} deve ter preço > 0`);
    assert.ok(item.kind === "common" || item.kind === "consumable");
    assert.equal(typeof item.complex, "boolean");
    assert.equal(typeof item.page, "number");
    assert.ok(Number.isInteger(item.page) && item.page > 0);
  }

  const expectedKeys = [...BASE_PRICES.entries()]
    .filter(([, price]) => typeof price === "number")
    .map(([key]) => (key === normalizeName("Instrumentos de <ofício>") ? normalizeName("Instrumentos de ofício") : key));

  assert.deepEqual(
    CRAFT_ITEMS.map((item) => normalizeName(item.name)),
    expectedKeys,
  );
});
