import assert from "node:assert/strict";
import test from "node:test";
import { CHARACTER_IDS } from "../src/party.js";
import { createPointStore, describePoints, getEdgeArrow, getPointerStyle, POINT_TIME, TRAIL_TIME } from "../src/tacticalPointer.js";

const board = { width: 12, height: 9 };

test("o ponto some sozinho 4 segundos depois do último sinal, solto ou não", () => {
  const store = createPointStore(board);
  store.put({ from: "a", who: "azul", x: 1, y: 1, phase: "start" }, 0);
  store.put({ from: "a", who: "azul", x: 2, y: 1, phase: "move" }, 1000);
  assert.equal(store.list(1000 + POINT_TIME - 1).length, 1);
  assert.equal(store.list(1000 + POINT_TIME).length, 0);
});

test("o rastro é curto, recomeça a cada toque e não cresce ao soltar", () => {
  const store = createPointStore(board);
  const put = (x, phase, now) => store.put({ from: "a", x, y: 1, phase }, now);
  put(1, "start", 0);
  put(2, "move", 100);
  put(2, "end", 120);
  assert.equal(store.list(200)[0].trail.length, 2);
  assert.equal(store.list(TRAIL_TIME + 50)[0].trail.length, 1);
  put(8, "start", 760);
  assert.deepEqual(store.list(760)[0].trail.map(({ x }) => x), [8]);
});

test("vários aparelhos apontam juntos, e o toque anulado apaga só o seu", () => {
  const store = createPointStore(board);
  store.put({ from: "gm", who: "gm", x: 9.5, y: 1.5, phase: "start" }, 0);
  store.put({ from: "a", who: "azul", x: 3.2, y: 5.9, phase: "start" }, 0);
  assert.equal(describePoints(store.list(1), board), "Mestre aponta J2, Azul aponta D6");
  store.put({ from: "a", x: 3, y: 5, phase: "off" }, 2);
  assert.deepEqual(store.list(3).map(({ from }) => from), ["gm"]);
});

test("ponto estragado ou fora do mapa não quebra a tela", () => {
  const store = createPointStore(board);
  store.put({ from: "a", x: NaN, y: 1, phase: "start" }, 0);
  store.put({ from: "b", x: 1, y: 1, phase: "outra" }, 0);
  assert.equal(store.list(1).length, 0);
  store.put({ from: "c", x: 99, y: 9, phase: "start" }, 0);
  assert.equal(describePoints(store.list(1), board), "Jogador aponta L9");
});

test("cada personagem tem nome e cor próprios", () => {
  const styles = ["gm", ...CHARACTER_IDS].map(getPointerStyle);
  assert.equal(new Set(styles.map(({ color }) => color)).size, styles.length);
  assert.ok(styles.every(({ name }) => name !== "Jogador"));
  assert.equal(getPointerStyle("constructor").name, "Jogador");
});

test("a seta fica dentro da janela e aponta para o ponto", () => {
  const view = { left: 2, top: 2, right: 6, bottom: 8 };
  assert.equal(getEdgeArrow({ x: 3, y: 3 }, view, 0.5), null);
  assert.deepEqual(getEdgeArrow({ x: 10, y: 5 }, view, 0.5), { x: 0.875, y: 0.5, angle: 0 });
  const { x, y, angle } = getEdgeArrow({ x: 4, y: 0 }, view, 0.6);
  assert.deepEqual([x, Math.round(y * 100), angle], [0.5, 10, -Math.PI / 2]);
});
