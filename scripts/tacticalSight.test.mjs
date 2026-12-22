import assert from "node:assert/strict";
import test from "node:test";
import { getPlayerSight, getSeenCells, getVisiblePieces, isMistMap, PLAYER_SIGHT } from "../src/tacticalSight.js";

const piece = (id, side, x, y, size = 1, kind = side === "ally" ? "party" : "enemy") => ({ id, side, kind, x, y, width: size, height: size });
const scene = (width, height, walls = [], type = "wall") => {
  const terrain = Array(width * height).fill("floor");
  for (const [x, y] of walls) terrain[y * width + x] = type;
  return { width, height, terrain };
};
const cells = (seen, width) => [...seen].map((at) => `${at % width},${Math.floor(at / width)}`).sort();

test("só o Plano das Trevas encurta a visão", () => {
  assert.deepEqual(PLAYER_SIGHT, { trevas: 2 });
});

test("vê 2 quadrados em volta, com a diagonal contando dobrado", () => {
  assert.deepEqual(cells(getSeenCells([piece("a", "ally", 3, 3)], scene(7, 7), 2), 7),
    ["1,3", "2,2", "2,3", "2,4", "3,1", "3,2", "3,3", "3,4", "3,5", "4,2", "4,3", "4,4", "5,3"]);
});

test("na borda do mapa, não passa para a linha de baixo", () => {
  assert.deepEqual(cells(getSeenCells([piece("a", "ally", 4, 0)], scene(5, 4), 2), 5), ["2,0", "3,0", "3,1", "4,0", "4,1", "4,2"]);
});

test("a parede e a porta aparecem, mas escondem o outro lado", () => {
  for (const type of ["wall", "door"]) {
    const map = scene(5, 5, [[2, 0], [2, 1], [2, 2], [2, 3], [2, 4]], type);
    const seen = cells(getSeenCells([piece("a", "ally", 1, 2)], map, 2), 5);
    assert.ok(seen.includes("2,2"), type);
    assert.ok(!seen.includes("3,2"), type);
  }
});

test("quem vê é o grupo, não o inimigo", () => {
  assert.equal(getSeenCells([piece("i", "enemy", 2, 2)], scene(5, 5), 2).size, 0);
});

test("o inimigo aparece quando um quadrado dele está à vista", () => {
  const map = scene(12, 5);
  const party = piece("a", "ally", 1, 2);
  const shown = (foe) => getVisiblePieces([party, foe], map, 2).some(({ id }) => id === foe.id);
  assert.equal(shown(piece("i", "enemy", 3, 2)), true);
  assert.equal(shown(piece("i", "enemy", 4, 2)), false);
  assert.equal(shown(piece("i", "enemy", 3, 1, 2)), true, "criatura grande");
  assert.equal(shown(piece("i", "enemy", 3, 2, 1, "boss")), true);
  assert.equal(shown(piece("i", "enemy", 9, 2, 1, "boss")), false);
  assert.equal(shown(piece("i", "enemy", 9, 2, 1, "extra")), true, "peça posta pelos jogadores");
});

test("a visão padrão vem do tema e da neblina, e o mestre pode trocar", () => {
  const climate = (entry) => ({ scene: { climate: [entry] } });
  assert.equal(getPlayerSight({ theme: "trevas" }), 2);
  assert.equal(getPlayerSight(climate({ name: "Neblina" })), 1);
  assert.equal(getPlayerSight(climate({ name: "Bruma cerrada", rule: "Neblina" })), 1);
  assert.equal(getPlayerSight(climate({ name: "Chuva" })), 0);
  assert.equal(getPlayerSight({ theme: "trevas" }, 0), 0);
  assert.equal(getPlayerSight({}, 2), 2);
});

test("em 1,5 m, vê os oito quadrados em volta, mas não por trás da quina de duas paredes", () => {
  assert.equal(getSeenCells([piece("a", "ally", 3, 3)], scene(7, 7), 1).size, 9);
  assert.equal(getSeenCells([piece("a", "ally", 0, 0)], scene(7, 7), 1).size, 4);
  assert.equal(getSeenCells([piece("a", "ally", 2, 2, 2)], scene(7, 7), 1).size, 16);
  const corner = cells(getSeenCells([piece("a", "ally", 1, 1)], scene(5, 5, [[2, 1], [1, 2]]), 1), 5);
  assert.ok(corner.includes("2,1") && corner.includes("1,2") && !corner.includes("2,2"));
});

test("no ao vivo, a peça inimiga posta pelo mestre também some", () => {
  const extra = piece("i", "enemy", 9, 2, 1, "extra");
  assert.deepEqual(getVisiblePieces([piece("a", "ally", 1, 2), extra], scene(12, 5), 2, { hideExtras: true }).map(({ id }) => id), ["a"]);
});

test("a neblina vem da regra do clima, e nunca nas Trevas", () => {
  const climate = [{ name: "Bruma cerrada", rule: "Neblina" }];
  assert.equal(isMistMap({ climate }), true);
  assert.equal(isMistMap({ scene: { climate } }), true);
  assert.equal(isMistMap({ theme: "trevas", climate }), false);
  assert.equal(isMistMap({ climate: [{ name: "Chuva" }] }), false);
});
