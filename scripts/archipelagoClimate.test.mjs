import assert from "node:assert/strict";
import test from "node:test";
import { createDailyClimate, getClimateRule, getIslandClimate, withMapClimate } from "../src/archipelagoClimate.js";
import { createArchipelagoState } from "../src/archipelagoState.js";
import { withIslandTacticalLayout } from "../src/archipelagoTacticalMap.js";
import { archipelago21to30Profile as profile } from "../src/floorProfiles/archipelago21to30.js";
import { archipelagoMode } from "../src/modes/archipelagoMode.js";
import { createNodeTacticalMap } from "../src/nodeTacticalMap.js";
import { createRng } from "../src/random.js";

const rules = profile.archipelago.dailyClimate;
const newState = (seed = "clima") => createArchipelagoState(profile, createRng(seed));
const save = state => JSON.parse(JSON.stringify(state.exportSessionState()));
const climates = state => state.getSnapshot().islands.map(({ climate }) => climate.name);
const noAmbush = { rng: () => 0.99, mapSeed: "clima" };

const themes = Object.values(profile.archipelago.themePools).flat().map(({ id }) => id);

function climatesOf(themeId, days = 1500) {
  const count = {};
  for (let day = 1; day <= days; day++) {
    const { byFloor } = createDailyClimate(rules, { 21: { floor: 21, themeId } }, { seed: "pesos", day });
    count[byFloor[21]] = (count[byFloor[21]] ?? 0) + 1;
  }
  return count;
}

test("cada ilha tem um clima com regra e narração, igual para a mesma seed", () => {
  const { islands } = newState().getSnapshot();
  assert.equal(islands.length, 10);
  for (const { climate } of islands) for (const key of ["name", "effect", "narrative"]) assert.ok(climate[key], key);
  assert.deepEqual(climates(newState()), climates(newState()));
  assert.ok(new Set(["a", "b", "c", "d"].map(seed => climates(newState(seed)).join())).size > 1);
});

test("toda ilha tem 45% de clima normal e uma lista própria, com regra e narração", () => {
  assert.equal(rules.normalChance, 45);
  assert.deepEqual(Object.keys(rules.byTheme).sort(), [...themes].sort());
  for (const [themeId, { normal, climates }] of Object.entries(rules.byTheme)) {
    assert.ok(normal, themeId);
    assert.equal(climates.reduce((sum, { chance }) => sum + chance, rules.normalChance), 100, themeId);
    assert.equal(new Set(climates.map(({ name }) => name)).size, climates.length, themeId);
    for (const { name, rule, narrative } of climates) {
      assert.ok(getClimateRule(rule)?.effect && narrative, `${themeId}: ${name}`);
      const shown = getIslandClimate(rules, { byFloor: { 21: name }, knownFloors: [] }, { floor: 21, themeId });
      assert.equal(shown.effect.startsWith(`Regra de ${rule}: `), name !== rule, `${themeId}: ${name}`);
    }
  }
  const drawn = climatesOf("sacred");
  assert.ok(drawn["Clima normal"] > 580 && drawn["Clima normal"] < 770, `normal em ${drawn["Clima normal"]} de 1500 dias`);
  assert.deepEqual(Object.keys(drawn).sort(), ["Clima normal", ...rules.byTheme.sacred.climates.map(({ name }) => name)].sort());
});

test("nenhum clima contraria o conceito da ilha", () => {
  const climatesWith = (...wanted) => Object.entries(rules.byTheme)
    .filter(([, { climates }]) => climates.some(({ rule }) => wanted.includes(rule))).map(([id]) => id).sort();
  // Frio de verdade só onde há gelo ou bruma fria; a "Neve" do vulcão é de cinzas.
  assert.deepEqual(climatesWith("Frio"), ["elemental", "iceberg", "mist"]);
  assert.deepEqual(climatesWith("Neve"), ["elemental", "iceberg", "volcanic"]);
  assert.equal(rules.byTheme.volcanic.climates.find(({ rule }) => rule === "Neve").name, "Chuva de cinzas");
  for (const cold of ["iceberg", "mist"]) assert.ok(!climatesWith("Calor").includes(cold), cold);
  assert.deepEqual(climatesWith("Calor extremo", "Frio extremo", "Tornado"), []);
});

test("o clima vale o dia inteiro, muda no descanso e volta igual do salvamento", () => {
  const state = newState();
  const first = climates(state);
  assert.ok(state.exploreIsland(21, { mapSeed: "clima" }));
  assert.deepEqual(climates(state), first);

  const restored = newState("outra");
  restored.initialize(profile, createRng("outra"), save(state));
  assert.deepEqual(climates(restored), first);

  assert.ok(state.restAtBoat(noAmbush));
  assert.ok(restored.restAtBoat(noAmbush));
  assert.notDeepEqual(climates(state), first);
  assert.deepEqual(climates(restored), climates(state));
  assert.deepEqual(state.getSnapshot().islands.filter(({ climate }) => climate.known), []);
});

test("a emboscada segura o clima até o descanso acabar", () => {
  const state = newState();
  const first = climates(state);
  assert.ok(state.exploreIsland(21, { mapSeed: "clima" }));
  assert.ok(state.restAtBoat({ rng: () => 0, mapSeed: "clima" }));
  assert.ok(state.getSnapshot().boatAmbush);
  assert.deepEqual(climates(state), first);
  assert.ok(state.finishBoatAmbush());
  assert.notDeepEqual(climates(state), first);
});

test("o clima fica conhecido por teste ou no desembarque, só naquele dia", () => {
  const state = newState();
  const known = () => state.getSnapshot().islands.filter(({ climate }) => climate.known).map(({ floor }) => floor);
  assert.deepEqual(known(), []);
  assert.equal(state.getSnapshot().islands[0].climate.assessDc, profile.recommendations.baseDcByFloor[21]);
  assert.ok(state.revealClimate(22));
  assert.equal(state.revealClimate(22), false);
  assert.ok(state.exploreIsland(21, { mapSeed: "clima" }));
  assert.deepEqual(known(), [21, 22]);
  state.restAtBoat(noAmbush);
  assert.deepEqual(known(), []);
});

test("o clima não muda o encontro, o ND nem as peças do mapa", () => {
  const state = newState();
  const island = state.getSnapshot().islands.find(({ floor, objectives }) =>
    floor < 25 && objectives.some(({ type }) => type === "combate"));
  const { id } = island.objectives.find(({ type }) => type === "combate");
  const scenes = ["Clima normal", rules.byTheme[island.themeId].climates[0].name].map(name => {
    const session = save(state);
    session.dailyClimate.byFloor[island.floor] = name;
    const other = newState();
    other.initialize(profile, createRng("clima"), session);
    assert.ok(other.exploreIsland(island.floor, { mapSeed: "clima" }));
    assert.ok(other.openSector(island.floor, id));
    const current = other.getSnapshot().islands.find(({ floor }) => floor === island.floor);
    assert.equal(current.climate.name, name);
    const objective = current.objectives.find(item => item.id === id);
    const map = createNodeTacticalMap(withIslandTacticalLayout(objective.scene, island.themeId, objective));
    const shown = withMapClimate(map, current.climate);
    assert.deepEqual(shown.scene.climate.map(entry => entry.name), [name]);
    assert.deepEqual(shown.scene.pieces, map.scene.pieces);
    return { scene: objective.scene, pieces: shown.scene.pieces, terrain: shown.scene.terrain };
  });
  assert.deepEqual(scenes[0], scenes[1]);
});

test("expedição antiga ganha clima, e a exploração em andamento segue normal até o descanso", () => {
  const state = newState();
  assert.ok(state.exploreIsland(21, { mapSeed: "clima" }));
  const { dailyClimate, ...old } = save(state);
  const restored = newState();
  restored.initialize(profile, createRng("clima"), old);
  assert.equal(restored.getSnapshot().islands[0].climate.name, "Clima normal");
  assert.equal(restored.getSnapshot().islands[0].climate.known, true);
  assert.deepEqual(save(restored).dailyClimate.byFloor, { ...dailyClimate.byFloor, 21: "Clima normal" });
  assert.ok(restored.restAtBoat(noAmbush));
  assert.equal(restored.exportSessionState().dailyClimate.day, 2);
});

test("a sessão recusa clima estragado e troca só o clima que não conhece", () => {
  const session = save(newState());
  const validate = dailyClimate => archipelagoMode.validateSession({ archipelagoState: { ...session, dailyClimate } }, profile);
  validate(session.dailyClimate);
  validate(undefined);
  for (const broken of ["Chuva", { ...session.dailyClimate, day: "x" }, { ...session.dailyClimate, byFloor: null },
    { ...session.dailyClimate, knownFloors: [99] }]) assert.throws(() => validate(broken));

  session.dailyClimate.byFloor[21] = "constructor";
  const state = newState();
  state.initialize(profile, createRng("clima"), session);
  assert.deepEqual(climates(state), climates(newState()));
});

test("falhar ou desistir dos setores antes do guardião não encerra nada", () => {
  const state = newState();
  const floor = 21;
  const island = () => state.getSnapshot().islands[0];
  assert.ok(state.exploreIsland(floor, { mapSeed: "clima" }));
  for (const { id } of island().objectives) {
    assert.ok(state.resolveObjective(floor, id, "failure"));
    assert.equal(state.getSnapshot().partyDead, false);
  }
  assert.ok(state.restAtBoat(noAmbush));

  const restored = newState();
  restored.initialize(profile, createRng("clima"), save(state));
  assert.equal(restored.getSnapshot().partyDead, false);
  assert.ok(restored.exploreIsland(22, { mapSeed: "clima" }));
  assert.ok(restored.restAtBoat(noAmbush));

  assert.ok(state.exploreIsland(floor, { mapSeed: "clima", rng: () => 0.99 }));
  assert.equal(island().guardian.effects.length, 0);
  assert.ok(state.startGuardian(floor));
  assert.ok(state.completeIsland(floor));
  assert.equal(state.getSnapshot().fragments, 1);
});

test("perder para o guardião mata o grupo e encerra a expedição na faixa", () => {
  const state = newState();
  const floor = 21;
  assert.ok(state.exploreIsland(floor, { mapSeed: "clima" }));
  for (const { id } of state.getSnapshot().islands[0].objectives) assert.ok(state.resolveObjective(floor, id, "success"));
  assert.ok(state.startGuardian(floor));
  assert.equal(state.getSnapshot().partyDead, false);
  assert.ok(state.loseGuardian(floor));

  const old = { ...save(state), daySpent: false, activeExploration: { floor: 22, resolvedObjectiveIds: [] } };
  const restored = newState();
  restored.initialize(profile, createRng("clima"), old);
  for (const ended of [state, restored]) {
    const snapshot = ended.getSnapshot();
    assert.equal(snapshot.partyDead, true);
    assert.equal(snapshot.activeExploration, null);
    assert.equal(snapshot.boatAmbush, null);
    assert.equal(ended.restAtBoat(noAmbush), false);
    for (const other of profile.floors) assert.equal(ended.exploreIsland(other, { mapSeed: "clima" }), false);
  }
});
