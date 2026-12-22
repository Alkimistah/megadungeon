import assert from "node:assert/strict";
import test from "node:test";
import { createExtendedExplorationState } from "../src/extendedExplorationState.js";
import { dungeon1to10Profile as profile } from "../src/floorProfiles/dungeon1to10.js";
import { createRng } from "../src/random.js";

// Andar com um fosso aberto pela última falha, do jeito que a sessão o guarda.
function floorWithPit(progress) {
  const rng = createRng("fosso");
  const state = createExtendedExplorationState(profile, rng);
  state.initialize(profile, 1, rng);
  const saved = state.exportSessionState();
  state.initialize(profile, 1, rng, { ...saved, ...progress, descentPending: true });
  assert.equal(state.getSnapshot().descentPending, true);
  return state;
}

const { successesRequired, failureLimit } = (() => {
  const state = createExtendedExplorationState(profile, createRng("regras"));
  state.initialize(profile, 1, createRng("regras"));
  return state.getSnapshot().rules;
})();

test("falha crítica com fosso e atalho: contornar o fosso abre o encontro final", () => {
  let found = 0;
  for (let i = 0; i < 4000 && found < 3; i += 1) {
    const rng = createRng(`q${i}`);
    const state = createExtendedExplorationState(profile, rng);
    state.initialize(profile, 1, rng);
    const [first, second, third] = state.getSnapshot().approaches;
    state.applyOutcome("success", first.id);
    state.applyOutcome("success", second.id);
    state.applyOutcome("criticalFailure", third.id, [55, 5]);
    const before = state.getSnapshot();
    if (!before.descentPending || before.successes < successesRequired) continue;
    found += 1;
    state.dismissPitDescent();
    const after = state.getSnapshot();
    assert.equal(after.phase, "floorEncounter");
    assert.ok(after.finalEncounter);
    assert.equal(after.descentPending, false);
  }
  assert.ok(found > 0, "nenhuma amostra com fosso e atalho");
});

test("registrar outro teste com os sucessos completos abre o encontro final sem gastar a ação", () => {
  const state = floorWithPit({ successes: successesRequired, failures: 1 });
  const { approaches, elapsedMinutes } = state.getSnapshot();
  state.applyOutcome("failure", approaches[0].id);
  const after = state.getSnapshot();
  assert.equal(after.phase, "floorEncounter");
  assert.ok(after.finalEncounter);
  assert.equal(after.failures, 1);
  assert.equal(after.elapsedMinutes, elapsedMinutes);
  assert.deepEqual(state.exportSessionState().usedApproachIds, []);
});

test("sem os sucessos completos, contornar o fosso segue a exploração", () => {
  const state = floorWithPit({ successes: successesRequired - 1, failures: 1 });
  state.dismissPitDescent();
  const after = state.getSnapshot();
  assert.equal(after.phase, "exploring");
  assert.equal(after.resetPending, false);
  assert.equal(Boolean(after.finalEncounter), false);
});

test("com o limite de falhas atingido, contornar o fosso leva ao reset mesmo com os sucessos completos", () => {
  const state = floorWithPit({ successes: successesRequired, failures: failureLimit });
  state.dismissPitDescent();
  const after = state.getSnapshot();
  assert.equal(after.phase, "exploring");
  assert.equal(after.resetPending, true);
  assert.equal(Boolean(after.finalEncounter), false);
});
