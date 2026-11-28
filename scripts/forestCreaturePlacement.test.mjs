import assert from "node:assert/strict";
import test from "node:test";
import { explainForestPlacement, isForestPlacementEligible, PLACEMENT_TYPES } from "../src/forestCreaturePlacement.js";

const NONE = { placementExceptions: {}, climateMarks: {} };
const ALL = ["Floresta", "Pântano", "Aquático", "Colinas", "Planície aberta"];
const mk = (terrains = [], places = [], extra = {}) => ({ id: "x", type: "monster", ecology: { terrains, places }, ...extra });
const ok = (c, terrain, data = NONE, climateNames = []) => isForestPlacementEligible(c, { terrainName: terrain, climateNames }, data);

test("tipos", () => {
  assert.deepEqual(PLACEMENT_TYPES, ["humanoid", "monster", "spirit", "undead", "construct"]);
  assert.equal(ok(mk([], ["urbano"], { type: "animal" }), "Floresta"), true);
});

test("terreno", () => {
  assert.equal(ok(mk(["artico"]), "Floresta"), false);
  assert.equal(ok(mk(["montanha"]), "Colinas"), true);
  assert.equal(ok(mk(["montanha"]), "Floresta"), false);
  assert.equal(ok(mk(["subterraneo"], ["masmorra"]), "Pântano"), true);
  assert.equal(ok(mk(["subterraneo"], ["masmorra"]), "Floresta"), false);
  for (const t of ALL) assert.equal(ok(mk(["subterraneo"], []), t), false);
  assert.equal(ok(mk(["pantano", "artico"]), "Floresta"), true);
  for (const tag of ["floresta", "pantano", "aquatico", "colina", "planicie"])
    for (const t of ALL) assert.equal(ok(mk([tag]), t), true);
});

test("lugar", () => {
  assert.equal(ok(mk([], ["urbano"]), "Floresta"), false);
  for (const p of ["masmorra", "ruinas", "catacumbas"]) for (const t of ALL) assert.equal(ok(mk([], [p]), t), true);
  for (const t of ALL) {
    assert.equal(ok(mk([], ["alturas"]), t), t === "Colinas");
    assert.equal(ok(mk([], ["costa-ilhas"]), t), t === "Aquático");
    for (const p of ["mar-aberto", "tormenta", "infernal", "planos-elementais", "cavernas-profundas"])
      assert.equal(ok(mk([], [p]), t), false);
  }
  assert.equal(ok(mk([], ["urbano", "masmorra"]), "Floresta"), true);
});

test("sem marca", () => {
  for (const t of ALL) assert.equal(ok(mk(), t), true);
});

test("exceções", () => {
  const allow = { placementExceptions: { x: { rule: "allow", reason: "r" } }, climateMarks: {} };
  const excl = { placementExceptions: { x: { rule: "exclude", reason: "r" } }, climateMarks: {} };
  assert.equal(ok(mk([], ["urbano"]), "Floresta", allow), true);
  assert.equal(ok(mk(), "Floresta", excl), false);
  const allowFrio = { ...allow, climateMarks: { x: "frio" } };
  assert.equal(ok(mk([], ["urbano"]), "Floresta", allowFrio, ["Calor"]), false);
});

test("clima", () => {
  const frio = { placementExceptions: {}, climateMarks: { x: "frio" } };
  const calor = { placementExceptions: {}, climateMarks: { x: "calor" } };
  assert.equal(ok(mk(), "Floresta", frio, ["Neblina", "Calor"]), false);
  assert.equal(ok(mk(), "Floresta", frio, ["Calor extremo"]), false);
  assert.equal(ok(mk(), "Floresta", frio, ["Frio"]), true);
  assert.equal(ok(mk(), "Floresta", calor, ["Frio extremo"]), false);
  assert.equal(ok(mk(), "Floresta", NONE, ["Frio extremo", "Calor"]), true);
});

test("variante herda da base", () => {
  const data = { placementExceptions: { base: { rule: "allow", reason: "r" } }, climateMarks: { base: "frio" } };
  const v = mk([], ["urbano"], { id: "v", baseCreatureId: "base" });
  assert.equal(ok(v, "Floresta", data), true);
  assert.equal(ok(v, "Floresta", data, ["Calor"]), false);
});

test("explicação", () => {
  const e = (c, t = "Floresta", cl = [], d = NONE) => explainForestPlacement(c, { terrainName: t, climateNames: cl }, d);
  assert.deepEqual(e(mk([], ["urbano"])), { eligible: false, rule: "place", tag: "urbano" });
  assert.deepEqual(e(mk(["artico"])), { eligible: false, rule: "terrain", tag: "artico" });
  assert.deepEqual(e(mk()), { eligible: true, rule: "unmarked", tag: null });
  assert.equal(e(mk(["floresta"])).rule, "allowed");
  assert.equal(e(mk([], ["ruinas"])).rule, "allowed");
  assert.deepEqual(e(mk(), "Floresta", ["Calor"], { placementExceptions: {}, climateMarks: { x: "frio" } }), { eligible: false, rule: "climate", tag: "frio" });
  assert.equal(e(mk(), "Floresta", [], { placementExceptions: { x: { rule: "allow", reason: "r" } }, climateMarks: {} }).rule, "exception");
});

test("climateNames nulo ou ausente vale como sem clima", () => {
  const data = { placementExceptions: {}, climateMarks: { x: "frio" } };
  assert.equal(isForestPlacementEligible(mk(), { terrainName: "Floresta", climateNames: null }, data), true);
  assert.equal(isForestPlacementEligible(mk(), { terrainName: "Floresta", climateNames: undefined }, data), true);
  assert.equal(isForestPlacementEligible(mk(), { terrainName: "Floresta" }, data), true);
});
