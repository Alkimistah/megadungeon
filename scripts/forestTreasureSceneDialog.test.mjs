import assert from "node:assert/strict";
import test from "node:test";
import { buildTreasureSceneView } from "../src/forestTreasureSceneView.js";

const data = {
  scenes: [
    { id: "t", format: "test", description: "Clareira.", successes: 2, steps: [], failure: "O baú afunda." },
    { id: "p", format: "trap", description: "Baú.", trapPlacement: "Sob o baú." },
    { id: "f", format: "free", description: "Baú à vista." },
  ],
  climateNotes: [{ id: "c", text: "Chuva." }],
};
const trap = { id: "x", name: "Lâmina", challengeLabel: "1" };

test("teste estendido", () => {
  const node = { treasureScene: { sceneId: "t", format: "test", climateNoteId: "c", trap: null, treasureChallenge: 1, dc: 22,
    steps: [{ skills: ["Atletismo", "Acrobacia"], text: "Atravesse.", dc: 24, skillDcs: [{ skill: "Atletismo", dc: 24 }, { skill: "Acrobacia", dc: 24 }] }, { skills: ["Reflexos"], text: "Desvie.", dc: 22 }] } };
  const rows = buildTreasureSceneView(node, data);
  assert.deepEqual(rows.map((r) => r.text ?? r.trap), [
    "Clareira.", "Chuva.",
    "Teste estendido: obtenha 2 sucessos antes de 2 falhas (CD 22).",
    "Atletismo ou Acrobacia (CD 24): Atravesse.",
    "Reflexos (CD 22): Desvie.",
    "Na segunda falha: o baú afunda. → Tesouro Metade (ND 1).",
    "Tesouro ND 1",
  ]);
  const mixed = { treasureScene: { ...node.treasureScene, steps: [{ skills: ["Atletismo", "Acrobacia"], text: "Atravesse.", dc: 24,
    skillDcs: [{ skill: "Atletismo", dc: 24 }, { skill: "Acrobacia", dc: 22 }] }] } };
  assert.equal(buildTreasureSceneView(mixed, data)[3].text, "Atletismo (CD 24) ou Acrobacia (CD 22): Atravesse.");
});

test("armadilha, sem clima", () => {
  const node = { treasureScene: { sceneId: "p", format: "trap", climateNoteId: null, trap, treasureChallenge: 1, dc: 22 } };
  const rows = buildTreasureSceneView(node, data);
  assert.deepEqual(rows.map((r) => r.kind), ["text", "text", "trap", "text", "text"]);
  assert.equal(rows[1].text, "Sob o baú.");
  assert.equal(rows[2].trap, trap);
});

test("livre", () => {
  const node = { treasureScene: { sceneId: "f", format: "free", climateNoteId: null, trap: null, treasureChallenge: 0.5, dc: 22 } };
  assert.deepEqual(buildTreasureSceneView(node, data).map((r) => r.text), [
    "Baú à vista.", "O grupo pega o tesouro.", "Tesouro ND 1/2",
  ]);
});

test("sceneId inexistente não gera linhas vazias nem undefined", () => {
  for (const format of ["test", "trap", "free"]) {
    const node = { treasureScene: { sceneId: "sumiu", format, climateNoteId: null, trap: null, treasureChallenge: 1, dc: 22, steps: [] } };
    const rows = buildTreasureSceneView(node, data);
    for (const row of rows) {
      assert.ok(row.kind !== "text" || (row.text && !row.text.includes("undefined")), `${format}: ${JSON.stringify(row)}`);
    }
    assert.ok(rows.length >= 2, format);
  }
});
