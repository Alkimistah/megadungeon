import assert from "node:assert/strict";
import test from "node:test";
import { createTacticalMap } from "../src/extendedExplorationMaps.js";
import { createExtendedTacticalMap } from "../src/extendedTacticalMap.js";
import { createRng } from "../src/random.js";
import { createStandaloneTacticalState } from "../src/tacticalEncounterSession.js";
import { toPlayerScene } from "../src/tacticalShare.js";
import { getSceneTraps, getTrapIndices, toShownTraps } from "../src/tacticalTraps.js";
import { trapCatalog } from "../src/traps.js";

const sceneOf = (changes) => ({ width: 10, height: 6, terrain: Array(60).fill("floor"), features: [], markers: [], pieces: [], climate: [], ...changes });

test("armadilha é o que só o mestre vê; quadrados soltos que se tocam formam um bloco", () => {
  const loose = (index) => ({ type: "trap", label: "Armadilha", indices: [index] });
  const traps = getSceneTraps(sceneOf({
    markers: [
      loose(11), loose(12), loose(23), loose(47),
      { type: "mechanism", label: "Runa", indices: [30, 31] }, { type: "objective", indices: [5], label: "Cofre" }, { type: "hidden", pieceId: "x" }
    ],
    features: [{ type: "quicksand", label: "Areia movediça", indices: [8, 9, 58] }, { type: "web", indices: [1] }]
  }));
  assert.deepEqual(traps.map(({ type, x, y, width, height, cells }) => [type, x, y, width, height, cells.length]), [
    ["mechanism", 0, 3, 2, 1, 2], ["trap", 1, 1, 3, 2, 3], ["trap", 7, 4, 1, 1, 1], ["quicksand", 8, 0, 2, 1, 2], ["quicksand", 8, 5, 1, 1, 1]
  ]);
  assert.equal(new Set(traps.map(({ id }) => id)).size, traps.length);
});

test("o bloco anda inteiro, fica dentro do mapa e guarda a ativação", () => {
  const scene = sceneOf({ markers: [{ type: "trap", label: "Virote", indices: [11, 12, 21] }] });
  const state = createStandaloneTacticalState(scene, []);
  const [{ id }] = state.traps;
  assert.deepEqual(toShownTraps(state.traps, 10), [], "oculta até o mestre ativar");
  state.selectTrap(id);
  state.moveTrap(id, 99, -3);
  state.setTrapActive(id, true);
  assert.deepEqual([state.selectedTrap.x, state.selectedTrap.y], [8, 0]);
  assert.deepEqual(toShownTraps(state.traps, 10), [{ type: "trap", indices: [8, 9, 18] }]);
  state.reconcile(scene, []);
  assert.deepEqual([state.traps[0].x, state.traps[0].active], [8, true], "reabrir o mapa mantém");
  state.selectPiece(null);
  assert.equal(state.selectedTrap, null);
  state.setTrapActive(id, false);
  assert.deepEqual(toShownTraps(state.traps, 10), []);
  state.reconcile(sceneOf({}), []);
  assert.deepEqual(state.traps, []);
});

test("andares 1 a 9: toda armadilha do catálogo vira um bloco, e os jogadores não a veem antes", () => {
  for (const trap of trapCatalog) {
    const encounterNode = { type: "trap", trap, resolvedEncounter: { items: [{ kind: "trap", trapId: trap.id, name: trap.name, quantity: 1 }] } };
    for (const seed of ["a", "b", "c"]) {
      const map = createExtendedTacticalMap({ encounterNode, tacticalMap: createTacticalMap({ encounterNode, floor: 5, rng: createRng(seed) }) });
      const traps = getSceneTraps(map.scene).filter(({ label }) => label === trap.name);
      assert.ok(traps.length === 1 || (traps.length > 1 && traps.every(({ type }) => type === "web")), `${trap.name}, ${seed}: ${traps.length}`);
      const indices = traps.flatMap((item) => getTrapIndices(item, map.width));
      const shown = toPlayerScene(map, map.scene.pieces);
      assert.ok(!JSON.stringify(shown).includes(trap.name) && !("traps" in shown), trap.name);
      for (const index of indices) assert.ok(["floor", "advantage"].includes(shown.terrain[index]), `${trap.name}: ${shown.terrain[index]}`);
    }
  }
});
