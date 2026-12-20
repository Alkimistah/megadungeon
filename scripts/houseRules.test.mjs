import assert from "node:assert/strict";
import test from "node:test";
import { FURNITURE, PORTES, ROOMS } from "../src/houses/houseData.js";
import * as rules from "../src/houses/houseRules.js";

let n = 0;
const makeId = () => `id-${++n}`;
const base = (over = {}) => rules.createHouse({ start: "social", name: "Casa", type: "residencia", residents: ["Lyra", "Tov"], ...over }, makeId);
const received = (porte, rooms, over = {}) => base({ start: "recebida", district: "guilda", porte, rooms, ...over });
const find = (house, room) => house.rooms.find((r) => r.room === room).id;
const option = (house, id) => rules.roomOptions(house).find((o) => o.room.id === id);

test("dados do livro completos", () => {
  assert.equal(ROOMS.length, 41);
  assert.equal(FURNITURE.length, 25);
  assert.deepEqual(PORTES.map((p) => p.slots), [0, 3, 6, 9, 12, 15]);
});

test("custo e CD de cada início", () => {
  assert.deepEqual(rules.startCost("comum", "residencia"), { price: 1000, dc: 20, failPrice: 1000 });
  assert.deepEqual(rules.startCost("social", "residencia"), { price: 3250, dc: 20, failPrice: 1000 });
  assert.equal(rules.startCost("social", "esconderijo").dc, 22);
  assert.equal(rules.startCost("arcano", "centro-de-poder").dc, 22);
  assert.equal(rules.startCost("casarao", "esconderijo").dc, 16);
  assert.equal(rules.startCost("recebida", "residencia"), null);
});

test("tipos por bairro", () => {
  assert.ok(!rules.allowedTypes("comum", "guilda").includes("centro-de-poder"));
  assert.ok(rules.allowedTypes("comum", "arcano").includes("centro-de-poder"));
  assert.ok(rules.allowedTypes("comum", "guilda").includes("movel"));
  assert.ok(!rules.allowedTypes("casarao", "borda-viva").includes("movel"));
  assert.throws(() => base({ type: "centro-de-poder" }), RangeError);
});

test("casa do bairro começa com o cômodo pronto", () => {
  const house = base();
  assert.equal(house.porte, "modesta");
  assert.equal(house.district, "social");
  assert.deepEqual(house.rooms.map((r) => r.room), ["cozinha"]);
  assert.equal(rules.freeSlots(house), 2);
});

test("custos por porte", () => {
  const costs = ["minima", "modesta", "basica", "formidavel", "grandiosa"].map((p) => rules.upgradeCost(received(p, [])));
  assert.deepEqual(costs.map((c) => [c.price, c.dc]), [[2000, 23], [3000, 26], [4000, 29], [5000, 32], [6000, 35]]);
  assert.equal(rules.upgradeCost(received("suprema", [])), null);
  assert.deepEqual(rules.buildCost(received("basica", [])), { price: 1000, dc: 26 });
  assert.deepEqual(rules.reformCost(received("basica", ["guarita", "adega"])), { price: 3000, dc: 22 });
});

test("pré-requisitos com e sem o casarão", () => {
  const house = base();
  assert.equal(option(house, "suite").reason, "Pede porte Básica");
  assert.equal(option(house, "forjaria").reason, "Pede Oficina de trabalho");
  assert.equal(option(house, "cozinha").reason, "Já construído");
  const manor = base({ start: "casarao", type: "esconderijo" });
  assert.deepEqual([option(manor, "suite").available, option(manor, "suite").early], [true, true]);
  assert.equal(option(manor, "adega").early, false);
  assert.equal(option(manor, "sauna").available, false);
  const bigger = rules.upgradeHouse(manor);
  assert.equal(option(bigger, "sauna").early, true);
  assert.equal(option(bigger, "suite").early, false);
  assert.equal(option(bigger, "casa-da-guarda").reason, "Pede Guarita");
  assert.equal(option(received("modesta", ["adega", "vergel", "guarita"]), "biblioteca").reason, "Sem vaga livre");
});

test("só a Suíte repete", () => {
  assert.equal(received("basica", ["suite", "suite"]).rooms.length, 2);
  assert.throws(() => received("basica", ["adega", "adega"]), RangeError);
  assert.throws(() => received("minima", ["adega"]), RangeError);
});

test("segurança com guarita, danos, gárgulas e teto", () => {
  let house = received("suprema", ["guarita", "casa-da-guarda", "quarto-do-capitao"]);
  assert.equal(rules.security(house), 10);
  assert.equal(rules.security(rules.skipUpkeep(house, find(house, "guarita"))), 0);
  house = received("suprema", ["guarita", "casa-da-guarda", "quarto-do-capitao", "sistema-de-seguranca", "domo-protetor"], { type: "fortificacao" });
  assert.equal(rules.security(rules.setGargoyles(house, 3)), 20);
  assert.throws(() => rules.setGargoyles(received("basica", []), 1), RangeError);
});

test("mobília: limites, encaixe e soma", () => {
  let house = received("basica", ["oficina-de-trabalho", "sala-de-estar", "suite"]);
  const shop = find(house, "oficina-de-trabalho");
  house = rules.installFurniture(house, shop, { item: "bigorna" }, makeId);
  assert.ok(rules.roomBenefits(house, shop).some((t) => t.startsWith("+3 em um Ofício")));
  assert.throws(() => rules.installFurniture(house, shop, { item: "obra-de-arte" }, makeId), RangeError);
  assert.throws(() => rules.installFurniture(house, find(house, "suite"), { item: "retratos" }, makeId), RangeError);
  const living = find(house, "sala-de-estar");
  for (const item of ["bar", "lareira", "retratos"]) house = rules.installFurniture(house, living, { item }, makeId);
  assert.throws(() => rules.installFurniture(house, living, { item: "obra-de-arte" }, makeId), RangeError);
  const gone = rules.removeRoom(house, living);
  assert.deepEqual(gone.stored.map((i) => i.item), ["bar", "lareira", "retratos"]);
  assert.equal(house.stored.length, 0);
});

test("ídolo dourado pede a perícia quando há mais de uma", () => {
  let house = received("modesta", ["sala-de-guerra"]);
  const id = find(house, "sala-de-guerra");
  assert.throws(() => rules.installFurniture(house, id, { item: "idolo-dourado" }, makeId), RangeError);
  house = rules.installFurniture(house, id, { item: "idolo-dourado", skill: "guerra" }, makeId);
  assert.deepEqual(rules.roomBenefits(house, id).sort(), ["+1 em Iniciativa", "+2 em Guerra"]);
});

test("cômodo danificado perde bônus até o reparo", () => {
  let house = base();
  const id = find(house, "cozinha");
  house = rules.skipUpkeep(house, id);
  assert.equal(house.lastUpkeep, "unpaid");
  assert.deepEqual(rules.roomBenefits(house, id), []);
  assert.equal(rules.roomBenefits(rules.repairRoom(house, id), id).length, 1);
  assert.throws(() => rules.skipUpkeep(base(), null), RangeError);
  assert.equal(rules.skipUpkeep(received("minima", []), null).lastUpkeep, "unpaid");
});

test("benefícios por morador, Suíte dos donos e casas diferentes", () => {
  let home = received("basica", ["suite", "biblioteca"]);
  home = rules.setOwners(home, find(home, "suite"), ["Lyra"]);
  home = rules.installFurniture(home, find(home, "suite"), { item: "colchao-de-penas-exoticas" }, makeId);
  const shop = received("modesta", ["biblioteca"], { residents: [" tov ", "Bram"] });
  const pv = (houses, name) => rules.residentBenefits(houses, name).find((b) => b.key === "pv")?.value;
  assert.equal(pv([home], "Lyra"), 9);
  assert.equal(pv([home], "Tov"), 3);
  const tov = rules.residentBenefits([home, shop], "TOV");
  assert.deepEqual(tov.filter((b) => b.key === "conhecimento").map((b) => b.value), [1]);
  assert.equal(tov.find((b) => b.key === "pv").value, 3);
});

test("cópias: só a Obra de arte soma", () => {
  let house = received("modesta", ["adega", "guarita", "vergel"]);
  for (const room of ["adega", "guarita"]) house = rules.installFurniture(house, find(house, room), { item: "obra-de-arte" }, makeId);
  assert.equal(rules.residentBenefits([house], "Tov").find((b) => b.key === "cura-pm").value, 2);
  house = received("modesta", ["adega", "guarita", "vergel"]);
  for (const room of ["adega", "guarita"]) house = rules.installFurniture(house, find(house, room), { item: "armadura-decorativa" }, makeId);
  assert.equal(rules.residentBenefits([house], "Tov").find((b) => b.key === "defesa").value, 1);
});

test("moradores e donos", () => {
  let house = rules.setResidents(received("basica", ["suite", "suite", "adega"]), [" Lyra ", "lyra", "", "Tov", "Sena"]);
  assert.deepEqual(house.residents, ["Lyra", "Tov", "Sena"]);
  const [first, second] = house.rooms.map((r) => r.id);
  house = rules.setOwners(house, first, ["Lyra", "Tov"]);
  assert.throws(() => rules.setOwners(house, second, ["Tov"]), RangeError);
  assert.throws(() => rules.setOwners(house, find(house, "adega"), ["Lyra", "Sena"]), RangeError);
  assert.throws(() => rules.setOwners(house, second, ["Estranho"]), RangeError);
  assert.deepEqual(rules.setResidents(house, ["Lyra"]).rooms[0].owners, ["Lyra"]);
});

test("reforma", () => {
  const house = received("modesta", []);
  assert.equal(rules.reformHouse(house, "esconderijo").type, "esconderijo");
  assert.throws(() => rules.reformHouse(house, "centro-de-poder"), RangeError);
  assert.throws(() => rules.reformHouse(house, "movel"), RangeError);
  const wagon = received("modesta", [], { type: "movel", district: null });
  assert.equal(wagon.district, null);
  assert.equal(rules.reformHouse(wagon, "residencia", "social").district, "social");
  assert.throws(() => rules.reformHouse(wagon, "residencia"), RangeError);
});

test("gárgula aparece nos benefícios dos moradores", () => {
  const house = received("formidavel", []);
  const has = (h) => rules.residentBenefits([h], "Tov").some((b) => b.key === "gargula");
  assert.equal(has(house), false);
  assert.equal(has(rules.setGargoyles(house, 1)), true);
});
