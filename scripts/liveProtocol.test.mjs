import assert from "node:assert/strict";
import test from "node:test";
import { sanitizeAreaRequest, sanitizeMove, sanitizePoint, sanitizeRequestIds, sanitizeScene } from "../api/src/protocol.js";

const piece = (id, kind, side, x, y) => ({ id, name: id, glyph: "1", side, kind, x, y, width: 1, height: 1 });
const scene = (changes = {}) => ({
  v: 1, width: 4, height: 2, sight: 2, terrain: ["floor", "wall", null, null, "floor", "floor", null, null],
  features: [{ type: "web", indices: [0] }], markers: [], climate: [{ name: "Neblina", effect: "Camuflagem." }], info: null,
  pieces: [{ ...piece("ally-1", "party", "ally", 0, 0), character: "azul" }, piece("enemy-1", "enemy", "enemy", 1, 1)],
  ...changes
});

test("a cena passa inteira, sem os campos que a API não conhece", () => {
  assert.deepEqual(sanitizeScene(scene()), scene());
  const leaked = scene({ segredo: "x", pieces: [{ ...piece("enemy-1", "enemy", "enemy", 1, 1), creatureId: "segredo", hp: 9 }] });
  leaked.features[0].label = "segredo";
  leaked.climate[0].rule = "segredo";
  assert.ok(!/segredo|hp/.test(JSON.stringify(sanitizeScene(leaked))));
});

test("cena malformada é recusada", () => {
  const twice = piece("ally-1", "party", "ally", 0, 0);
  for (const changes of [
    { v: 2 }, { width: 5 }, { width: 100 }, { sight: "2" }, { terrain: Array(8).fill("<img>") }, { features: null }, { theme: "A B" },
    { features: [{ type: "web", indices: [8] }] }, { markers: [{ type: "hidden", indices: [0] }] }, { info: "x" }, { climate: [null] },
    { pieces: [twice, twice] }, { pieces: [piece("ally-1", "party", "ally", 4, 0)] }
  ]) assert.equal(sanitizeScene(scene(changes)), null, JSON.stringify(changes));
  assert.equal(sanitizeScene(null), null);
});

test("as áreas fixadas passam só com rótulo, cor e quadrados", () => {
  const area = { label: "Círculo de 6 m", color: 4, indices: [0, 1] };
  assert.deepEqual(sanitizeScene(scene({ areas: [{ ...area, name: "segredo", ownerId: "segredo" }] })), scene({ areas: [area] }));
  for (const changes of [{ label: 3 }, { label: "x".repeat(81) }, { color: "red" }, { color: 32 }, { indices: [8] }, { indices: null }]) {
    assert.equal(sanitizeScene(scene({ areas: [{ ...area, ...changes }] })), null, JSON.stringify(changes));
  }
  assert.equal(sanitizeScene(scene({ areas: Array(41).fill(area) })), null);
});

test("a área de um jogador passa inteira no pedido e na cena, sem campos a mais", () => {
  const area = {
    id: "p-1", shape: "cone", size: 9, color: 4, name: "Leque", ownerId: "ally-1", anchor: { x: 0, y: 0, width: 1, height: 1 },
    offset: [1, 0], vector: [1, 0.5], pinned: false, x: 2, y: 1
  };
  const request = (changes, message) => sanitizeAreaRequest({ areaId: "p-1", requestId: "m-1", area: { ...area, ...changes }, ...message }, scene());
  assert.deepEqual(request({ fromPlayers: false, segredo: "x" }), { areaId: "p-1", requestId: "m-1", area });
  assert.deepEqual(request({}, { area: null }), { areaId: "p-1", requestId: "m-1", area: null });
  assert.deepEqual(sanitizeScene(scene({ playerAreas: [area] })), scene({ playerAreas: [area] }));
  for (const changes of [
    { id: "p-2" }, { size: 1e9 }, { color: -1 }, { name: "x".repeat(41) }, { ownerId: 3 }, { offset: [99, 0] }, { vector: [9, 0] },
    { vector: [1] }, { x: 9 }, { anchor: {} }, { anchor: { x: 4, y: 0, width: 1, height: 1 } }, { pinned: "x" }
  ]) assert.equal(request(changes), null, JSON.stringify(changes));
  assert.equal(request({}, { requestId: "" }), null);
  assert.equal(request({}, { area: undefined }), null);
});

test("o jogador só move peça do grupo, dentro do mapa", () => {
  const move = (changes) => sanitizeMove({ pieceId: "ally-1", x: 2, y: 1, requestId: "m-1", ...changes }, scene());
  assert.deepEqual(move(), { pieceId: "ally-1", x: 2, y: 1, requestId: "m-1" });
  for (const changes of [{ pieceId: "enemy-1" }, { pieceId: "outra" }, { x: 4 }, { y: -1 }, { x: 1.5 }, { requestId: "" }]) {
    assert.equal(move(changes), null, JSON.stringify(changes));
  }
  assert.equal(sanitizeMove({ pieceId: "ally-1", x: 0, y: 0, requestId: "m-1" }, undefined), null);
  assert.deepEqual(sanitizeRequestIds(["m-1", 3, "<b>"]), ["m-1"]);
});

test("o jogador move o aliado que o mestre adicionou, mas não o inimigo", () => {
  const added = scene({ pieces: [piece("ally-2", "extra", "ally", 0, 0), piece("enemy-2", "extra", "enemy", 1, 1)] });
  const move = (pieceId) => sanitizeMove({ pieceId, x: 2, y: 0, requestId: "m-1" }, added);
  assert.equal(move("ally-2").pieceId, "ally-2");
  assert.equal(move("enemy-2"), null);
});

test("o ponto passa só dentro do mapa, sem campos a mais", () => {
  const point = (changes) => sanitizePoint({ x: 1.5, y: 0.25, phase: "move", who: "azul", from: "gm", segredo: "x", ...changes }, scene());
  assert.deepEqual(point(), { x: 1.5, y: 0.25, phase: "move", who: "azul" });
  assert.deepEqual(point({ who: undefined }), { x: 1.5, y: 0.25, phase: "move" });
  for (const changes of [{ x: 4.1 }, { y: -0.1 }, { x: "1" }, { y: null }, { phase: "x" }, { phase: undefined }, { who: "<b>" }]) {
    assert.equal(point(changes), null, JSON.stringify(changes));
  }
  assert.equal(sanitizePoint({ x: 0, y: 0, phase: "start" }, undefined), null);
});

test("a armadilha ativada passa só com o tipo e os quadrados", () => {
  const trap = { type: "pit", indices: [2, 3] };
  assert.deepEqual(sanitizeScene(scene({ traps: [{ ...trap, label: "segredo" }] })), scene({ traps: [trap] }));
  for (const changes of [{ type: "<b>" }, { indices: [8] }, { indices: null }]) assert.equal(sanitizeScene(scene({ traps: [{ ...trap, ...changes }] })), null);
});

test("a criatura que não pode ser flanqueada chega marcada aos jogadores", () => {
  const marked = (unflankable) => scene({ pieces: [{ ...piece("enemy-1", "enemy", "enemy", 1, 1), unflankable }] });
  assert.deepEqual(sanitizeScene(marked(true)), marked(true));
  for (const value of [false, "sim", 1]) assert.equal(sanitizeScene(marked(value)), null);
});
