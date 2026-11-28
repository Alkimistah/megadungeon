import assert from "node:assert/strict";
import test from "node:test";
import { createRng } from "../src/random.js";
import { climateFamilyOf, describeTreasureScene, pickClimateName, pickTreasureScene } from "../src/forestTreasureScene.js";

const steps = [
  { skills: ["Atletismo"], text: "Atravesse o tronco." },
  { skills: ["Reflexos"], text: "Desvie dos galhos." },
];
const scenes = [
  { id: "f-test", terrain: "Floresta", features: [], format: "test", description: "Clareira com baú.", successes: 2, steps, failure: "O baú afunda." },
  { id: "f-trap", terrain: "Floresta", features: [], format: "trap", description: "Baú entre raízes.", trapPlacement: "Sob o baú.", excludedTrapTags: ["fosso"] },
  { id: "f-free", terrain: "Floresta", features: [], format: "free", description: "Baú à vista." },
  { id: "p-test", terrain: "Pântano", features: [], format: "test", description: "Lama.", successes: 3, steps, failure: "Perdido." },
  { id: "c-test", terrain: null, features: ["Penhasco"], format: "test", description: "Beira do penhasco.", successes: 2, steps, failure: "Cai." },
];
const climateNotes = [
  { id: "chuva-1", family: "chuva", text: "A chuva escorrega tudo.", dcAdjustment: 2, affectsSkills: ["Atletismo"] },
];
const trap = { id: "t1", tags: ["lamina"] };
const pitTrap = { id: "t2", tags: ["fosso"] };
const base = { environment: { terrain: "Floresta", features: [], climate: "Clima normal" }, scenes, climateNotes, traps: [trap], baseDC: 22, treasureChallenge: 1 };
const pick = (over, seed) => pickTreasureScene({ ...base, ...over, rng: createRng(seed) });

test("famílias de clima", () => {
  assert.equal(climateFamilyOf("Tempestade"), "chuva");
  assert.equal(climateFamilyOf("Tornado"), "vento");
  assert.equal(climateFamilyOf("Clima normal"), null);
  assert.equal(climateFamilyOf("Inexistente"), null);
});

test("distribuição dos formatos 60/30/10", () => {
  const n = 2000;
  const c = { test: 0, trap: 0, free: 0 };
  for (let i = 0; i < n; i += 1) c[pick({}, `d${i}`).format] += 1;
  assert.ok(Math.abs(c.test / n - 0.6) <= 0.04, JSON.stringify(c));
  assert.ok(Math.abs(c.trap / n - 0.3) <= 0.04, JSON.stringify(c));
  assert.ok(Math.abs(c.free / n - 0.1) <= 0.04, JSON.stringify(c));
});

test("filtro por ambiente", () => {
  for (let i = 0; i < 200; i += 1) {
    const r = pick({}, `a${i}`);
    assert.notEqual(r.sceneId, "p-test");
    assert.notEqual(r.sceneId, "c-test");
    assert.ok(["f-test", "f-trap", "f-free"].includes(r.sceneId));
  }
  const seen = new Set();
  for (let i = 0; i < 200; i += 1) {
    seen.add(pick({ environment: { terrain: "Floresta", features: ["Penhasco"], climate: "Clima normal" } }, `b${i}`).sceneId);
  }
  assert.ok(seen.has("c-test"));
});

test("formato sem cena elegível re-sorteia; sem cena nenhuma lança", () => {
  const only = scenes.filter((s) => s.id === "f-free");
  for (let i = 0; i < 50; i += 1) assert.equal(pick({ scenes: only }, `e${i}`).format, "free");
  assert.throws(() => pick({ environment: { terrain: "Deserto", features: [], climate: "" } }, "x"), /Deserto/);
});

test("queda da armadilha", () => {
  for (let i = 0; i < 200; i += 1) {
    const r = pick({ traps: [] }, `q${i}`);
    assert.notEqual(r.format, "trap");
    assert.equal(r.trap, null);
  }
  for (let i = 0; i < 200; i += 1) {
    const r = pick({ traps: [pitTrap, trap] }, `p${i}`);
    if (r.trap) assert.ok(!r.trap.tags.includes("fosso"));
  }
  for (let i = 0; i < 100; i += 1) {
    const r = pick({ traps: [pitTrap] }, `z${i}`);
    assert.notEqual(r.format === "trap" && r.trap, pitTrap);
  }
});

test("clima e CD", () => {
  const rainy = { environment: { terrain: "Floresta", features: [], climate: "Chuva" }, scenes: [scenes[0]] };
  const r = pick(rainy, "c1");
  assert.equal(r.dc, 22);
  assert.equal(r.climateNoteId, "chuva-1");
  assert.equal(r.steps.find((s) => s.skills.includes("Atletismo")).dc, 24);
  assert.equal(r.steps.find((s) => s.skills.includes("Reflexos")).dc, 22);
  const mixed = pick({ environment: { terrain: "Floresta", features: [], climate: "Chuva" }, scenes: [{ ...scenes[0], steps: [{ skills: ["Atletismo", "Acrobacia"], text: "x" }] }] }, "c3");
  assert.deepEqual(mixed.steps[0].skillDcs, [{ skill: "Atletismo", dc: 24 }, { skill: "Acrobacia", dc: 22 }]);
  assert.equal(mixed.steps[0].dc, 24);
  const n = pick({ scenes: [scenes[0]] }, "c2");
  assert.equal(n.climateNoteId, null);
  assert.ok(n.steps.every((s) => s.dc === 22));
});

test("texto montado", () => {
  const ctx = { scenes, climateNotes };
  const t = describeTreasureScene(pick({ environment: { terrain: "Floresta", features: [], climate: "Chuva" }, scenes: [scenes[0]], treasureChallenge: 0.5 }, "t"), ctx);
  assert.equal(t.outcome, "");
  assert.equal(t.treasureLine, "Tesouro ND 1/2");
  assert.equal(t.test.failureLine, "Na segunda falha: o baú afunda. → Tesouro Metade (ND 1/2).");
  assert.equal(t.test.steps[0].dc, 24);
  assert.equal(t.climate, "A chuva escorrega tudo.");
  const tr = describeTreasureScene({ sceneId: "f-trap", format: "trap", climateNoteId: null, trap: trap, treasureChallenge: 2, dc: 22, steps: [] }, ctx);
  assert.equal(tr.outcome, "O grupo pega o tesouro mesmo se falhar contra a armadilha.");
  assert.equal(tr.treasureLine, "Tesouro ND 2");
  assert.equal(tr.trapPlacement, "Sob o baú.");
  assert.equal(tr.test, null);
  const fr = describeTreasureScene({ sceneId: "f-free", format: "free", climateNoteId: null, trap: null, treasureChallenge: 1, dc: 22, steps: [] }, ctx);
  assert.equal(fr.outcome, "O grupo pega o tesouro.");
  for (const d of [t, tr, fr]) assert.ok(!JSON.stringify(d).includes("undefined"));
});

test("determinismo", () => {
  assert.deepEqual(pick({}, "same"), pick({}, "same"));
});

test("pickClimateName escolhe por prioridade chuva, granizo, neblina, vento, frio, calor", () => {
  assert.equal(pickClimateName(["Vento forte", "Chuva"]), "Chuva");
  assert.equal(pickClimateName(["Calor", "Frio", "Neblina"]), "Neblina");
  assert.equal(pickClimateName(["Calor", "Frio"]), "Frio");
  assert.equal(pickClimateName(["Granizo", "Vento forte"]), "Granizo");
  assert.equal(pickClimateName(["Clima normal"]), null);
  assert.equal(pickClimateName([]), null);
});

test("describeTreasureScene tolera sceneId inexistente nos três formatos", () => {
  for (const format of ["test", "trap", "free"]) {
    const view = describeTreasureScene(
      { sceneId: "sumiu", format, climateNoteId: null, trap: null, treasureChallenge: 1, dc: 22, steps: [] },
      { scenes, climateNotes },
    );
    assert.ok(!JSON.stringify(view).includes("undefined"), format);
    assert.equal(view.description, "");
    if (format === "test") assert.equal(view.test.failure, "");
  }
});
