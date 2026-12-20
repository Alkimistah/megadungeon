import assert from "node:assert/strict";
import test from "node:test";
import * as rules from "../src/houses/houseRules.js";
import {
  EMPTY_COLLECTION,
  parseCollection,
  parseHousesFile,
  saveHouses,
  serializeHouses,
} from "../src/houses/houseStorage.js";

let n = 0;
const makeId = () => `id-${++n}`;

function makeSampleHouse() {
  let house = rules.createHouse(
    {
      start: "recebida",
      name: "Solar da Ponte",
      district: "guilda",
      type: "fortificacao",
      porte: "formidavel",
      residents: ["Lyra", "Tov"],
      rooms: ["suite", "oficina-de-trabalho", "cozinha"],
    },
    makeId,
  );
  const suiteId = house.rooms.find((r) => r.room === "suite").id;
  const shopId = house.rooms.find((r) => r.room === "oficina-de-trabalho").id;
  const kitchenId = house.rooms.find((r) => r.room === "cozinha").id;

  house = rules.setOwners(house, suiteId, ["Lyra"]);
  house = rules.installFurniture(house, shopId, { item: "bigorna" }, makeId);
  house = rules.skipUpkeep(house, kitchenId);
  house = rules.setGargoyles(house, 1);
  return house;
}

test("ida e volta preserva casa com mobília, dono, dano e gárgula", () => {
  const collection = { version: 1, houses: [makeSampleHouse()] };
  const text = serializeHouses(collection);
  const parsed = parseHousesFile(text);
  assert.deepEqual(parsed, collection);
});

test("coleção vazia é aceita", () => {
  const text = serializeHouses(EMPTY_COLLECTION);
  assert.deepEqual(parseHousesFile(text), { version: 1, houses: [] });
  assert.deepEqual(parseCollection({ version: 1, houses: [] }), {
    version: 1,
    houses: [],
  });
});

test("arquivo inválido que não é de Casas em Práxis", () => {
  const expected = { message: "Este arquivo não é de Casas em Práxis." };
  assert.throws(() => parseHousesFile("isto não é json"), expected);
  assert.throws(() => parseHousesFile("null"), expected);
  assert.throws(() => parseCollection(null), expected);
  assert.throws(
    () => parseHousesFile(JSON.stringify({ floor: 3, party: ["Lyra"] })),
    expected,
  );
});

test("versão mais nova do app", () => {
  const expected = {
    message: "Este arquivo foi feito por uma versão mais nova do app.",
  };
  assert.throws(
    () =>
      parseHousesFile(
        JSON.stringify({ format: "mega-dungeon-casas", version: 2, houses: [] }),
      ),
    expected,
  );
  assert.throws(() => parseCollection({ version: 2, houses: [] }), expected);
});

test("cômodo desconhecido é rejeitado como arquivo danificado", () => {
  const house = makeSampleHouse();
  house.rooms[0].room = "comodo-inventado";
  assert.throws(
    () => parseHousesFile(serializeHouses({ version: 1, houses: [house] })),
    { message: "O arquivo de casas está danificado." },
  );
});

test("id repetido é rejeitado como arquivo danificado", () => {
  const house = makeSampleHouse();
  house.rooms[1].id = house.rooms[0].id;
  assert.throws(
    () => parseHousesFile(serializeHouses({ version: 1, houses: [house] })),
    { message: "O arquivo de casas está danificado." },
  );
});

test("dono que não mora na casa é rejeitado como arquivo danificado", () => {
  const house = makeSampleHouse();
  house.rooms[0].owners = ["Estranho"];
  assert.throws(
    () => parseHousesFile(serializeHouses({ version: 1, houses: [house] })),
    { message: "O arquivo de casas está danificado." },
  );
});

test("quatro cômodos numa Modesta é rejeitado como arquivo danificado", () => {
  const house = rules.createHouse(
    {
      start: "recebida",
      name: "Casa Apertada",
      district: "social",
      type: "residencia",
      porte: "modesta",
      residents: ["Lyra"],
      rooms: ["adega", "biblioteca", "cozinha"],
    },
    makeId,
  );
  house.rooms.push({
    id: makeId(),
    room: "despensa",
    owners: [],
    damaged: false,
    furniture: [],
  });
  assert.throws(
    () => parseHousesFile(serializeHouses({ version: 1, houses: [house] })),
    { message: "O arquivo de casas está danificado." },
  );
});

test("campo extra na casa some do resultado", () => {
  const house = { ...makeSampleHouse(), campoExtra: "descartar", outro: 123 };
  const parsed = parseHousesFile(
    serializeHouses({ version: 1, houses: [house] }),
  );
  assert.equal("campoExtra" in parsed.houses[0], false);
  assert.equal("outro" in parsed.houses[0], false);
});

test("saveHouses rejeita a promessa com dado inválido", async () => {
  let result;
  assert.doesNotThrow(() => { result = saveHouses({ version: 1, houses: "x" }); });
  await assert.rejects(result, { message: "O arquivo de casas está danificado." });
});
