import assert from "node:assert/strict";
import test from "node:test";
import { sanitizeScene } from "../api/src/protocol.js";
import { DARK_PLACE_NAMES, createDarkTacticalMap } from "../src/planes/darkMaps.js";
import { createStandaloneTacticalState, createTacticalEncounterSession } from "../src/tacticalEncounterSession.js";
import { getExploredCells, packCells, unpackCells } from "../src/tacticalExplored.js";
import { createPublicIds, readLiveScene, toLiveScene } from "../src/tacticalLiveScene.js";
import { packPlayerScene, toPlayerScene, unpackPlayerScene } from "../src/tacticalShare.js";
import { getSeenCells } from "../src/tacticalSight.js";

const WIDTH = 20;
const ally = { id: "azul", name: "Azul", side: "ally", kind: "extra", x: 1, y: 1, width: 1, height: 1 };
const mapOf = (changes = {}) => ({
  theme: "trevas", terrain: { name: "Sala", effect: "", features: [] },
  scene: { width: WIDTH, height: 4, terrain: Array(WIDTH * 4).fill("floor"), features: [], markers: [], climate: [], pieces: [ally], ...changes }
});
const stateOf = (map) => {
  const state = createStandaloneTacticalState(map.scene, []);
  for (const { id, kind } of state.pieces) if (kind === "party") state.removePiece(id);
  return state;
};
const travel = (scene) => readLiveScene(sanitizeScene(JSON.parse(JSON.stringify(scene))));

test("lembra o caminho inteiro, só depois de o mapa ser mostrado", () => {
  const state = stateOf(mapOf());
  state.movePiece("azul", 18, 1);
  state.movePiece("azul", 5, 1);
  const explored = getExploredCells(state, () => 2);
  assert.ok(!explored.has(WIDTH + 18), "arrumar as peças antes não revela nada");
  state.movePiece("azul", 15, 1);
  for (let x = 3; x <= 17; x += 1) assert.ok(explored.has(WIDTH + x), `quadrado ${x}`);
  assert.equal(getExploredCells(state, () => 2), explored);
});

test("a peça que atravessa uma parede não revela o que ficou no meio", () => {
  const terrain = Array(WIDTH * 4).fill("floor");
  for (let y = 0; y < 4; y += 1) terrain[y * WIDTH + 6] = "wall";
  const state = stateOf(mapOf({ terrain }));
  const explored = getExploredCells(state, () => 2);
  state.movePiece("azul", 15, 1);
  assert.ok(explored.has(WIDTH + 15) && !explored.has(WIDTH + 9));
});

test("com o mapa inteiro à vista, nada entra na memória, e trocar o mapa a apaga", () => {
  let sight = 0;
  const session = createTacticalEncounterSession();
  const state = session.openMap("a", mapOf());
  const explored = getExploredCells(state, () => sight);
  assert.equal(explored.size, 0);
  sight = 2;
  state.setPlayerSight(2);
  assert.ok(explored.size > 0);
  session.openMap("a", mapOf());
  assert.equal(getExploredCells(state, () => sight), explored, "a mesma sala reaberta continua lembrada");
  session.openMap("a", mapOf({ terrain: Array(WIDTH * 4).fill("floor").with(0, "wall") }));
  const next = getExploredCells(state, () => sight);
  assert.notEqual(next, explored);
  assert.deepEqual(next, getSeenCells(state.pieces, state.scene, 2));
});

test("ao vivo, do que já foi visto sai só o terreno", () => {
  const map = mapOf({
    terrain: Array(WIDTH * 4).fill("floor").with(1, "wall").with(39, "lava"),
    features: [{ type: "web", indices: [2, 19] }],
    markers: [{ type: "objective", indices: [3], label: "Cofre" }]
  });
  const state = stateOf(map);
  const explored = getExploredCells(state, () => 2);
  state.movePiece("azul", 12, 1);
  state.addPiece({ name: "Vampiro", size: "Médio", side: "enemy" });
  state.movePiece("extra:1", 2, 1);
  const areas = [{ id: "a", shape: "square", size: 1.5, x: 2, y: 1, color: 0, name: "Segredo", ownerId: null, anchor: null, offset: [0, 0], vector: [1, 0], pinned: true }];
  const scene = toLiveScene(map, state.pieces, { sight: 2, publicIds: createPublicIds(), explored, areas });
  assert.deepEqual([scene.terrain[1], scene.terrain[39], scene.features], ["wall", null, [{ type: "web", indices: [2] }]]);
  assert.deepEqual([scene.pieces.length, scene.markers, scene.areas], [1, [], []]);
  assert.ok(!/vampiro|inimigo|cofre|segredo|lava/i.test(JSON.stringify(scene)));
  const received = travel(scene);
  const seen = getSeenCells(state.pieces, map.scene, 2);
  assert.deepEqual([...received.exploredCells].sort(), [...explored].filter((index) => !seen.has(index)).sort());
  assert.ok(received.unseenCells.has(39));
});

test("a escuridão já toda percorrida não vira neblina", () => {
  const map = mapOf();
  const all = new Set(Array(WIDTH * 4).keys());
  const received = travel(toLiveScene(map, [ally], { sight: 2, publicIds: createPublicIds(), explored: all }));
  assert.deepEqual([received.mist, received.unseenCells.size], [false, 0]);
  assert.ok(received.exploredCells.size > 0);
});

test("o QR leva o que já foi visto, e o código adulterado é recusado", async () => {
  for (const title of DARK_PLACE_NAMES) {
    const map = createDarkTacticalMap({ kind: "combat", title, id: "x", node: { resolvedEncounter: { items: [] } } }, { floor: 31, pressure: 0, seed: "qr" });
    const count = map.scene.terrain.length;
    const cells = new Set([0, 5, 6, 7, 8, count - 1]);
    const options = { sight: 2, explored: cells };
    const { explored } = await unpackPlayerScene(await packPlayerScene(toPlayerScene(map, [], options)));
    assert.deepEqual(new Set(unpackCells(explored, count)), cells, title);
    for (const wrong of ["", "zz", explored.slice(1), [0]]) {
      await assert.rejects(packPlayerScene({ ...toPlayerScene(map, [], options), explored: wrong }).then(unpackPlayerScene));
    }
  }
  assert.ok(!("explored" in toPlayerScene(mapOf(), [], { sight: 0, explored: new Set([1]) })));
  assert.deepEqual(unpackCells(packCells(new Set([9]), 10), 10), [9]);
});
