import test from "node:test";
import assert from "node:assert/strict";
import { createPlanesState, drawDayPhenomena } from "../src/planes/planesState.js";
import { getPlane, getPlayablePlane } from "../src/planes/planesRegistry.js";
import { firePlane } from "../src/planes/firePlane.js";
import { waterPlane } from "../src/planes/waterPlane.js";

const events = [
  { id: "combate", kind: "combat", status: "open" },
  { id: "desafio", kind: "challenge", status: "open" },
  { id: "suspeito", kind: "suspicious", status: "open" }
];
const draw = (options) =>
  drawDayPhenomena({ seed: "agua", floor: 32, dayOnFloor: 1, pressure: 4, events, ...options }, waterPlane);

test("água: registrada, com a porta fechada", () => {
  assert.equal(getPlane("agua"), waterPlane);
  assert.equal(getPlayablePlane("agua"), null);
  const state = createPlanesState();
  state.initialize({ seed: "porta", partySize: 6 });
  assert.equal(state.enterPlane("agua"), false);
});

test("água: fenômenos com o valor do patamar e sem marcação sobrando", () => {
  for (const [floor, cd, damage] of [[32, 28, "6d6"], [37, 30, "7d6"], [42, 31, "8d6"], [47, 33, "9d6"]]) {
    const found = new Map();
    for (let i = 0; i < 200; i += 1) {
      const { phenomena, riverEventId } = draw({ seed: `agua-${i}`, floor });
      assert.equal(new Set(phenomena.map(({ id }) => id)).size, 3);
      assert.equal(riverEventId !== null, phenomena.some(({ id }) => id === "correnteza"));
      assert.notEqual(riverEventId, "suspeito");
      for (const phenomenon of phenomena) found.set(phenomenon.id, phenomenon);
    }
    assert.deepEqual([...found.keys()].sort(), ["correnteza", "frio", "gelo", "granizo", "mansa", "vagalhao"]);
    for (const { text, combatText = "" } of found.values()) assert.doesNotMatch(text + combatText, /[{}]|undefined/);
    for (const text of [found.get("vagalhao").text, found.get("vagalhao").combatText]) {
      assert.ok(text.includes(`${damage} de impacto`) && text.includes(`CD ${cd}`), text);
    }
    assert.ok(found.get("granizo").text.includes(`CD ${cd}`));
  }
});

test("água: sem correnteza no andar do chefe", () => {
  for (let i = 0; i < 200; i += 1) {
    const { phenomena, riverEventId } = draw({ seed: `chefe-${i}`, floor: 35 });
    assert.equal(riverEventId, null);
    assert.ok(phenomena.every(({ id }) => id !== "correnteza"));
  }
});

test("água: mesmos campos do fogo, menos os que chegam depois", () => {
  const later = ["places", "rosters", "getRoster", "bosses", "finalBoss", "terrainName"];
  assert.deepEqual(Object.keys(waterPlane).sort(), Object.keys(firePlane).filter((key) => !later.includes(key)).sort());
  for (const field of ["theme", "crossing", "revelation"]) {
    assert.deepEqual(Object.keys(waterPlane[field]).sort(), Object.keys(firePlane[field]).sort());
  }
  assert.ok([...waterPlane.challenges, ...waterPlane.suspicious].every(({ title, skills }) => title && skills.length >= 2));
});
