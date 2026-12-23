import assert from "node:assert/strict";
import test from "node:test";
import { createSavedCombat, getCombatSignature } from "../src/tacticalSavedCombat.js";
import { createTacticalEncounterSession } from "../src/tacticalEncounterSession.js";

const createStorage = () => {
  const items = new Map();
  return {
    items,
    getItem: (key) => items.get(key) ?? null,
    setItem: (key, value) => items.set(key, value),
    removeItem: (key) => items.delete(key)
  };
};
const createMap = (change = {}) => ({
  scene: {
    width: 10, height: 8, terrain: Array(80).fill("floor"), features: [], climate: [],
    markers: [{ type: "trap", label: "Fosso", indices: [22] }],
    pieces: [
      ...[0, 1, 2, 3].map((slot) => ({ id: `party-${slot}`, name: "Jogador", kind: "party", side: "ally", x: slot, y: 7, width: 1, height: 1 })),
      { id: "ogro", name: "Ogro", kind: "enemy", side: "enemy", x: 5, y: 2, width: 2, height: 2 },
      { id: "goblin", name: "Goblin", kind: "enemy", side: "enemy", x: 8, y: 2, width: 1, height: 1 }
    ],
    ...change
  }
});
const placesOf = (state) => Object.fromEntries(state.pieces.map(({ id, x, y }) => [id, [x, y]]));
const open = (storage, map = createMap(), key = "node:a") => {
  const session = createTacticalEncounterSession(createSavedCombat(() => storage));
  return { session, state: session.openMap(key, map) };
};

test("recarregar mantém peças, áreas, armadilhas, visão e o que os jogadores já viram", () => {
  const storage = createStorage();
  const { state } = open(storage);
  const [trap] = state.traps;
  state.movePiece("party-0", 4, 4);
  state.movePiece("ogro", 6, 5);
  state.removePiece("goblin");
  const extra = state.addPiece({ name: "Lobo", size: "Médio", side: "ally" });
  state.movePiece(extra.id, 1, 1);
  state.saveArea({ shape: "circle", meters: 3, cx: 2, cy: 2, color: "#ff5a4f" });
  state.moveTrap(trap.id, 7, 7);
  state.setTrapActive(trap.id, true);
  state.setExplored("0f");
  state.setPlayerSight(2);

  const { state: back } = open(storage);
  assert.deepEqual(placesOf(back), placesOf(state));
  assert.deepEqual(back.pieces.map(({ name, glyph }) => [name, glyph]), state.pieces.map(({ name, glyph }) => [name, glyph]));
  assert.deepEqual(back.areas, state.areas);
  assert.deepEqual(back.traps, state.traps);
  assert.equal(back.playerSight, 2);
  assert.equal(back.explored, "0f");

  // O que vier depois não repete os nomes internos já usados.
  assert.notEqual(back.addPiece({ name: "Urso", size: "Médio", side: "ally" }).id, extra.id);
  back.reconcile(createMap().scene);
  assert.deepEqual(placesOf(back).ogro, [6, 5]);
});

test("outro mapa, outro lugar ou expedição nova não herdam o combate", () => {
  const storage = createStorage();
  const { session, state } = open(storage);
  state.movePiece("ogro", 0, 0);
  assert.deepEqual(placesOf(open(storage, createMap(), "node:b").state).ogro, [5, 2]);
  assert.deepEqual(placesOf(open(storage, createMap({ features: [{ type: "water", indices: [1] }] })).state).ogro, [5, 2]);
  assert.deepEqual(placesOf(open(storage).state).ogro, [0, 0]);

  session.reset({ keepSaved: true });
  assert.deepEqual(placesOf(session.openMap("node:a", createMap())).ogro, [0, 0]);
  session.reset();
  assert.equal(storage.items.size, 0);
  assert.deepEqual(placesOf(session.openMap("node:a", createMap())).ogro, [5, 2]);
});

test("criatura acrescentada no meio da luta não desfaz o combate guardado; outro tipo de inimigo desfaz", () => {
  const enemies = (...units) => units.map(([id, x, y]) => ({ id, name: "Inimigo", kind: "enemy", side: "enemy", x, y, width: 1, height: 1 }));
  const mapWith = (...units) => createMap({ pieces: enemies(...units) });
  const storage = createStorage();
  const { state } = open(storage, mapWith(["creature:0:zumbi:0", 5, 2], ["creature:0:zumbi:1", 6, 2]));
  state.movePiece("creature:0:zumbi:0", 1, 1);

  const more = mapWith(["creature:0:zumbi:0", 4, 2], ["creature:0:zumbi:1", 5, 2], ["creature:0:zumbi:2", 6, 2]);
  const places = placesOf(open(storage, more).state);
  assert.deepEqual(places["creature:0:zumbi:0"], [1, 1]);
  assert.deepEqual(places["creature:0:zumbi:2"], [6, 2]);
  const other = mapWith(["creature:0:esqueleto:0", 5, 2]);
  assert.deepEqual(placesOf(open(storage, other).state)["creature:0:esqueleto:0"], [5, 2]);
});

test("consultar outro mapa sem mexer nele não apaga o combate guardado", () => {
  const storage = createStorage();
  const { session, state } = open(storage);
  state.movePiece("ogro", 0, 0);
  session.openMap("node:b", createMap()).selectPiece("goblin");
  assert.deepEqual(placesOf(session.openMap("node:a", createMap())).ogro, [0, 0]);
});

test("combate ilegível ou aparelho sem armazenamento não impedem o mapa de abrir", (t) => {
  t.mock.method(console, "error", () => {});
  const storage = createStorage();
  const signature = getCombatSignature(createMap().scene);
  storage.setItem("mega-dungeon-combat", JSON.stringify({ key: "node:a", signature, data: { moved: 3 } }));
  assert.deepEqual(placesOf(open(storage).state).ogro, [5, 2]);
  storage.setItem("mega-dungeon-combat", "{");
  assert.deepEqual(placesOf(open(storage).state).ogro, [5, 2]);

  const blocked = createTacticalEncounterSession(createSavedCombat(() => { throw new Error("bloqueado"); }));
  const state = blocked.openMap("node:a", createMap());
  state.movePiece("ogro", 0, 0);
  assert.deepEqual(placesOf(state).ogro, [0, 0]);
});
