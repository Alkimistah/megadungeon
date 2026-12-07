import assert from "node:assert/strict";
import test from "node:test";
import { DEFAULT_MOVE, MOVE_SPEEDS, formatSpeed, getReachableSquares, isDoubleTap } from "../src/tacticalMovement.js";

const terrainByCharacter = {
  ".": "floor",
  "#": "wall",
  L: "lava",
  A: "abyss",
  D: "deep-water",
  w: "water",
  P: "pit",
  C: "cliff",
  E: "escarpment",
  T: "tree",
  d: "difficult",
  t: "trench"
};

function sceneFrom(rows) {
  return {
    width: rows[0].length,
    height: rows.length,
    terrain: rows.flatMap(row => Array.from(row, character => terrainByCharacter[character]))
  };
}

function at(map, x, y, width) {
  return map.get(y * width + x);
}

const piece = { id: "p1", side: "ally", x: 0, y: 0, width: 1, height: 1 };

test("duplo toque exige a mesma peça e casa em até 400 ms", () => {
  const firstTap = { pieceId: "p1", time: 100, x: 2, y: 7 };
  assert.equal(isDoubleTap(null, firstTap), false);
  assert.equal(isDoubleTap(firstTap, { ...firstTap, time: 350 }), true);
  assert.equal(isDoubleTap(firstTap, { ...firstTap, time: 501 }), false);
  assert.equal(isDoubleTap(firstTap, { ...firstTap, time: 200, pieceId: "p2" }), false);
  assert.equal(isDoubleTap(firstTap, { ...firstTap, time: 200, x: 3 }), false);
});

test("formatSpeed e deslocamentos", () => {
  assert.deepEqual(MOVE_SPEEDS, [3, 6, 9, 12, 15]);
  assert.equal(formatSpeed(9), "9 m (6 q)");
  assert.equal(formatSpeed(3), "3 m (2 q)");
  assert.equal(formatSpeed(15), "15 m (10 q)");
});

test("chão aberto: 3 m alcança 13 posições, diagonal custa 2", () => {
  const scene = sceneFrom(Array(7).fill("......."));
  const map = getReachableSquares(scene, [{ ...piece, x: 3, y: 3 }], "p1", { type: "normal", meters: 3 });
  assert.equal(map.size, 13);
  assert.equal(at(map, 3, 3, scene.width), 0);
  assert.equal(at(map, 5, 3, scene.width), 2);
  assert.equal(at(map, 4, 4, scene.width), 2);
  assert.equal(at(map, 5, 4, scene.width), undefined);
  assert.equal(at(map, 5, 5, scene.width), undefined);
});

test("contorna parede", () => {
  const scene = sceneFrom(["..#..", "..#..", "....."]);
  const map = getReachableSquares(scene, [piece], "p1", { type: "normal", meters: 9 });
  assert.equal(at(map, 2, 0, scene.width), undefined);
  assert.equal(at(map, 2, 1, scene.width), undefined);
  assert.equal(at(map, 3, 1, scene.width), 6);
  assert.equal(at(map, 3, 0, scene.width), undefined);
});

test("não corta quina entre duas paredes", () => {
  const scene = sceneFrom([".#", "#."]);
  const map = getReachableSquares(scene, [piece], "p1", { type: "normal", meters: 15 });
  assert.equal(map.size, 1);
});

test("lava e abismo: só o voo passa", () => {
  const scene = sceneFrom([".L.A."]);
  for (const type of ["normal", "swim", "climb"]) {
    const map = getReachableSquares(scene, [piece], "p1", { type, meters: 9 });
    assert.equal(at(map, 1, 0, scene.width), undefined, type);
  }
  const fly = getReachableSquares(scene, [piece], "p1", { type: "fly", meters: 9 });
  assert.equal(at(fly, 4, 0, scene.width), 4);
});

test("água funda: difícil no normal e comum na natação", () => {
  const scene = sceneFrom(["DDDD"]);
  const normal = getReachableSquares(scene, [piece], "p1", { type: "normal", meters: 6 });
  const swim = getReachableSquares(scene, [piece], "p1", { type: "swim", meters: 6 });
  assert.equal(at(normal, 2, 0, scene.width), 4);
  assert.equal(at(normal, 3, 0, scene.width), undefined);
  assert.equal(at(swim, 3, 0, scene.width), 3);
});

test("fosso e penhasco encerram o movimento normal, a escalada segue", () => {
  for (const row of [".P..", ".C.."]) {
    const scene = sceneFrom([row]);
    const normal = getReachableSquares(scene, [piece], "p1", { type: "normal", meters: 9 });
    const climb = getReachableSquares(scene, [piece], "p1", { type: "climb", meters: 9 });
    assert.equal(at(normal, 1, 0, scene.width), 2, row);
    assert.equal(at(normal, 2, 0, scene.width), undefined, row);
    assert.equal(at(climb, 3, 0, scene.width), 3, row);
  }
});

test("paredão e árvore: difíceis no normal, comuns na escalada e no voo", () => {
  const scene = sceneFrom([".ET."]);
  const normal = getReachableSquares(scene, [piece], "p1", { type: "normal", meters: 9 });
  const climb = getReachableSquares(scene, [piece], "p1", { type: "climb", meters: 9 });
  const fly = getReachableSquares(scene, [piece], "p1", { type: "fly", meters: 9 });
  assert.equal(at(normal, 3, 0, scene.width), 5);
  assert.equal(at(climb, 3, 0, scene.width), 3);
  assert.equal(at(fly, 3, 0, scene.width), 3);
});

test("árvore em feature conta como árvore", () => {
  const scene = { ...sceneFrom(["...."]), features: [{ type: "tree", indices: [1] }] };
  const normal = getReachableSquares(scene, [piece], "p1", { type: "normal", meters: 9 });
  const climb = getReachableSquares(scene, [piece], "p1", { type: "climb", meters: 9 });
  assert.equal(at(normal, 1, 0, scene.width), 2);
  assert.equal(at(climb, 1, 0, scene.width), 1);
});

test("inimigo é difícil para todos os tipos, aliado não; destino ocupado vale", () => {
  const scene = sceneFrom(["...."]);
  const pieces = [piece, { ...piece, id: "p2", side: "enemy", x: 1 }, { ...piece, id: "p3", x: 2 }];
  const normal = getReachableSquares(scene, pieces, "p1", { type: "normal", meters: 9 });
  const fly = getReachableSquares(scene, pieces, "p1", { type: "fly", meters: 9 });
  assert.equal(at(normal, 1, 0, scene.width), 2);
  assert.equal(at(normal, 2, 0, scene.width), 3);
  assert.equal(at(fly, 1, 0, scene.width), 2);
});

test("criatura 2x2 não pisa em parede nem sai do mapa", () => {
  const scene = sceneFrom([".....", ".....", "..#..", ".....", "....."]);
  const map = getReachableSquares(scene, [{ ...piece, width: 2, height: 2 }], "p1", { type: "normal", meters: 6 });
  assert.equal(at(map, 1, 1, scene.width), undefined);
  assert.equal(at(map, 0, 1, scene.width), 1);
  assert.equal(at(map, 3, 0, scene.width), 3);
  assert.equal(at(map, 4, 0, scene.width), undefined);
});

test("posição inicial sempre presente, mesmo em quadrado proibido", () => {
  const scene = sceneFrom(["L.."]);
  const map = getReachableSquares(scene, [piece], "p1", { type: "normal", meters: 3 });
  assert.equal(at(map, 0, 0, scene.width), 0);
  assert.equal(at(map, 1, 0, scene.width), 1);
});

test("sair da trincheira é difícil, exceto no voo", () => {
  const scene = sceneFrom(["t.."]);
  const normal = getReachableSquares(scene, [piece], "p1", { type: "normal", meters: 3 });
  const fly = getReachableSquares(scene, [piece], "p1", { type: "fly", meters: 3 });
  assert.equal(at(normal, 1, 0, scene.width), 2);
  assert.equal(at(fly, 1, 0, scene.width), 1);
});

test("peça desconhecida ou tipo inválido devolvem mapa vazio", () => {
  const scene = sceneFrom(["."]);
  assert.equal(getReachableSquares(scene, [piece], "x", DEFAULT_MOVE).size, 0);
  assert.equal(getReachableSquares(scene, [piece], "p1", { type: "jump", meters: 9 }).size, 0);
});
