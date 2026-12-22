import assert from "node:assert/strict";
import test from "node:test";
import { createDailyClimate, getIslandClimate, withMapClimate } from "../src/archipelagoClimate.js";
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

test("todo clima dos pesos tem regra e narração, e cada tema respeita os seus", () => {
  const names = new Set([rules.base, ...Object.values(rules.byTheme)].flatMap(Object.keys));
  for (const name of names) {
    const climate = getIslandClimate({ byFloor: { 21: name }, knownFloors: [] }, 21);
    assert.ok(climate.effect && climate.narrative, name);
  }
  const themes = new Set(Object.values(profile.archipelago.themePools).flat().map(({ id }) => id));
  for (const id of Object.keys(rules.byTheme)) assert.ok(themes.has(id), id);

  const common = climatesOf("sacred");
  assert.ok(common["Clima normal"] > 550 && common["Clima normal"] < 800, `normal em ${common["Clima normal"]} de 1500 dias`);
  assert.ok(!common.Calor && !common.Neve && !common.Frio);
  assert.ok(!climatesOf("iceberg").Chuva && climatesOf("iceberg").Neve);
  assert.ok(climatesOf("volcanic").Calor && !climatesOf("volcanic").Neve);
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
  const scenes = ["Clima normal", "Tempestade"].map(name => {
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
