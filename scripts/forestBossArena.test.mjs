import assert from "node:assert/strict";
import test from "node:test";
import { createForestBossEncounter } from "../src/forestBossEncounter.js";
import { resolveNodeEncounter } from "../src/encounterResolver.js";
import { createNodeTacticalMap } from "../src/nodeTacticalMap.js";

function arena() {
  const node = createForestBossEncounter({ id: "boss-20", type: "boss" });
  node.resolvedEncounter = resolveNodeEncounter(node, { mapSeed: "teste-arena" });
  return { node, map: createNodeTacticalMap(node, []) };
}

test("a Quimera fica em cima do rochedo, sem chão embaixo", () => {
  const { map } = arena();
  const { scene } = map;
  const boss = scene.pieces.find(piece => piece.kind === "boss");
  assert.deepEqual([boss.x, boss.y, boss.width, boss.height], [15, 6, 2, 2]);
  for (let y = boss.y; y < boss.y + boss.height; y++) {
    for (let x = boss.x; x < boss.x + boss.width; x++) assert.equal(scene.terrain[y * scene.width + x], "advantage");
  }
});

test("a toca tem árvores, mato, troncos, lagoa e rochedo, com os textos", () => {
  const { node, map } = arena();
  const kinds = new Set(map.scene.terrain);
  for (const kind of ["tree", "foliage", "obstacle", "water", "advantage", "floor"]) assert.ok(kinds.has(kind), kind);
  assert.equal(map.width, 20);
  assert.equal(map.height, 14);
  assert.deepEqual(node.environment.terrain.features.map(feature => feature.name),
    ["Árvores", "Mato fechado", "Troncos caídos", "Lagoa rasa", "Rochedo das ossadas"]);
  assert.match(node.environment.terrain.features[4].effect, /\+2 nos ataques/);
});

test("quatro peças do grupo a 12 casas da Quimera", () => {
  const { scene } = arena().map;
  const party = scene.pieces.filter(piece => piece.kind === "party");
  assert.deepEqual(party.map(piece => [piece.x, piece.y]), [[2, 6], [3, 6], [2, 7], [3, 7]]);
  for (const piece of party) assert.equal(scene.terrain[piece.y * scene.width + piece.x], "floor");
  const boss = scene.pieces.find(piece => piece.kind === "boss");
  assert.equal(boss.x - Math.max(...party.map(piece => piece.x)), 12);
});

test("o grupo chega ao rochedo sem atravessar árvore nem tronco", () => {
  const { scene } = arena().map;
  const blocked = new Set(["tree", "obstacle"]);
  const seen = new Set([6 * scene.width + 3]);
  const queue = [[3, 6]];
  let reached = false;
  while (queue.length) {
    const [x, y] = queue.shift();
    if (scene.terrain[y * scene.width + x] === "advantage") { reached = true; break; }
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy, index = ny * scene.width + nx;
      if (nx < 0 || ny < 0 || nx >= scene.width || ny >= scene.height || seen.has(index)) continue;
      if (blocked.has(scene.terrain[index])) continue;
      seen.add(index);
      queue.push([nx, ny]);
    }
  }
  assert.ok(reached);
});
