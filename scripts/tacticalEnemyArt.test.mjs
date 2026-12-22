import assert from "node:assert/strict";
import test from "node:test";
import { creatureCatalog, getCreatureById } from "../src/creatureCatalog/index.js";
import { EMBLEM_PATHS, getEnemyArt, isEnemyArt, TYPE_PATHS } from "../src/tacticalEnemyArt.js";
import { createStandaloneTacticalState } from "../src/tacticalEncounterSession.js";
import { packPlayerScene, toPlayerScene, unpackPlayerScene } from "../src/tacticalShare.js";
import { firePlane } from "../src/planes/firePlane.js";
import { waterPlane } from "../src/planes/waterPlane.js";
import { airPlane } from "../src/planes/airPlane.js";
import { darkPlane } from "../src/planes/darkPlane.js";
import { earthPlane } from "../src/planes/earthPlane.js";
import { lightPlane } from "../src/planes/lightPlane.js";

const enemy = (creatureId, kind = "enemy", x = 0) => ({
  id: `creature:${x}`, creatureId, name: getCreatureById(creatureId)?.name ?? "?", side: "enemy", kind, x, y: 0, width: 1, height: 1
});
const createMap = (pieces) => ({
  width: 10, height: 6,
  scene: { width: 10, height: 6, terrain: Array(60).fill("floor"), features: [], markers: [], pieces }
});
const artOf = (creatureId, kind) => createStandaloneTacticalState(createMap([enemy(creatureId, kind)]).scene, 1).pieces.at(-1).art;

test("inimigos: toda criatura dos seis tipos tem boneco", () => {
  assert.deepEqual(Object.keys(TYPE_PATHS).sort(), ["animal", "construct", "humanoid", "monster", "spirit", "undead"]);
  const without = creatureCatalog.filter(({ type }) => !getEnemyArt(type)).map(({ type }) => type);
  assert.deepEqual([...new Set(without)].sort(), ["???", "event"]);
});

test("chefes: os vinte e cinco têm emblema próprio, só quando são o chefe", () => {
  const ids = ["quimera", ...[firePlane, waterPlane, earthPlane, airPlane, darkPlane, lightPlane].flatMap(({ bosses }) => Object.values(bosses).map(({ creatureId }) => creatureId))];
  const emblems = ids.map((id) => artOf(id, "boss"));
  assert.equal(new Set(emblems).size, 25);
  assert.deepEqual([...emblems].sort(), Object.keys(EMBLEM_PATHS).sort());
  for (const id of ids) assert.equal(artOf(id, "enemy"), getCreatureById(id).type, id);
  assert.equal(artOf("lobo", "boss"), "animal", "chefe sem emblema usa o boneco do tipo");
});

test("link dos jogadores: leva os desenhos e esconde os nomes", async () => {
  const map = createMap([enemy("nereida", "boss", 0), enemy("lobo", "enemy", 1), enemy("lobo", "enemy", 2)]);
  const { pieces } = createStandaloneTacticalState(map.scene, ["cinza", "verde"]);
  const player = await unpackPlayerScene(await packPlayerScene(toPlayerScene(map, pieces)));
  assert.deepEqual(player.pieces.map(({ name, glyph, character, art }) => [name, glyph, character ?? art]), [
    ["Cinza", "1", "cinza"], ["Verde", "2", "verde"],
    ["Chefe 1", "C1", "mascaras"], ["Inimigo 1", "I1", "animal"], ["Inimigo 2", "I2", "animal"]
  ]);
  assert.doesNotMatch(JSON.stringify(player), /nereida|lobo/i);
  const opened = createStandaloneTacticalState(player, ["cinza", "verde"]).pieces;
  assert.deepEqual(opened.map(({ art }) => art), [undefined, undefined, "mascaras", "animal", "animal"]);
});

test("link dos jogadores: recusa desenho desconhecido e aceita links antigos", async () => {
  const map = createMap([enemy("lobo")]);
  const scene = toPlayerScene(map, createStandaloneTacticalState(map.scene, ["cinza"]).pieces);
  const open = (change) => packPlayerScene({ ...scene, pieces: scene.pieces.map(change) }).then(unpackPlayerScene);
  await assert.rejects(open((piece) => ({ ...piece, art: "toString" })));
  await assert.rejects(open((piece) => ({ ...piece, character: "rosa" })));
  const old = await open(({ art, character, ...piece }) => piece);
  assert.equal(old.pieces.length, 2);
  for (const value of ["toString", "", null, undefined, 3]) assert.equal(isEnemyArt(value), false);
});
