import assert from "node:assert/strict";
import test from "node:test";

import { getCreatureUnits, withCreatureAdded, withCreaturesHealthChange } from "../src/encounterCreatureHealth.js";
import { resolveNodeEncounter } from "../src/encounterResolver.js";
import { createExplorationState } from "../src/appState.js";
import { createArchipelagoState } from "../src/archipelagoState.js";
import { createExtendedExplorationState } from "../src/extendedExplorationState.js";
import { archipelago21to30Profile } from "../src/floorProfiles/archipelago21to30.js";
import { dungeon1to10Profile } from "../src/floorProfiles/dungeon1to10.js";
import { forest11to20Profile } from "../src/floorProfiles/forest11to20.js";
import { planes31to50Profile } from "../src/floorProfiles/planes31to50.js";
import { prepareForestExpedition } from "../src/forestExpedition.js";
import { generateMapData } from "../src/generator.js";
import { createMissionState } from "../src/missions/missionState.js";
import { TABLE_IDS } from "../src/party.js";
import { createPlanesState } from "../src/planes/planesState.js";
import { createRng, shuffle } from "../src/random.js";
import { decodeSessionCode, encodeSessionCode } from "../src/sessionCode.js";
import { buildSession, restoreModeState, toSessionFile } from "../src/sessionSnapshot.js";
import { validateSession } from "../src/sessionValidation.js";

const PROFILES = [dungeon1to10Profile, forest11to20Profile, archipelago21to30Profile, planes31to50Profile];
const SEED = "IDA-E-VOLTA";
const tacticalParty = TABLE_IDS.slice(0, 5);
const profileOf = mode => PROFILES.find(profile => profile.mode === mode);

function createStates() {
  return {
    missions: createMissionState(),
    nodeMap: createExplorationState(),
    extended: createExtendedExplorationState(profileOf("extended-exploration"), createRng(SEED)),
    archipelago: createArchipelagoState(profileOf("archipelago"), createRng(SEED)),
    planes: createPlanesState()
  };
}

// Grava, passa pelo código do arquivo, restaura em estados novos e grava de novo: as duas sessões precisam ser iguais.
function roundTrip(context) {
  const session = decodeSessionCode(encodeSessionCode(buildSession(context)));
  validateSession(session, PROFILES);
  const states = createStates();
  const restored = restoreModeState(session, { profile: context.profile, tacticalParty, states });
  const again = buildSession({ ...context, states, forestExpedition: restored.forestExpedition ?? null });
  assert.deepEqual(decodeSessionCode(encodeSessionCode(again)), session);
  return { session, restored };
}

const contextOf = (mode, extra = {}) => ({
  profile: profileOf(mode),
  tacticalParty,
  mapSeed: SEED,
  disabledCreatureBooks: [],
  unknownPaths: true,
  nodeMapSettings: null,
  forestExpedition: null,
  states: createStates(),
  ...extra
});

test("Masmorra, Arquipélago e Planos voltam iguais do salvamento", () => {
  const dungeon = contextOf("extended-exploration");
  dungeon.states.extended.initialize(dungeon.profile, 4, createRng(SEED));
  assert.equal(roundTrip(dungeon).session.floor, 4);

  const islands = contextOf("archipelago");
  islands.states.archipelago.initialize(islands.profile, createRng(SEED));
  const { session } = roundTrip(islands);
  assert.equal(session.floor, 21);
  // A chave vem do app, não do estado de outra faixa.
  assert.equal(session.unknownPaths, true);

  const planes = contextOf("planes");
  planes.states.planes.initialize({ seed: SEED, party: tacticalParty });
  assert.equal(roundTrip(planes).session.mode, "planes");
});

test("Floresta volta com os mapas gravados, a rota e o tempo", () => {
  const forest = contextOf(undefined, { nodeMapSettings: { floor: 11, depth: 5, baseDc: 20 } });
  const forestExpedition = prepareForestExpedition({ seed: SEED, profile: forest.profile, missions: [], depth: 5, baseDc: 20 });
  const { levels } = forestExpedition.floors[0];
  forest.forestExpedition = forestExpedition;
  forest.states.nodeMap.setLevels(levels);
  forest.states.nodeMap.chooseRoute(levels[0][0]);
  const { session, restored } = roundTrip(forest);
  assert.equal(session.mode, "node-map");
  assert.deepEqual(session.state.chosenByLevel[0][1], levels[0][0].id);
  assert.equal(restored.levels.flat().length, levels.flat().length);
});

const hitPoints = ({ items }) => items.map((item) => getCreatureUnits(item).map(({ current }) => current));
const fight = (encounter) => {
  const item = encounter.items.find(({ kind }) => kind === "creature");
  const itemIndex = encounter.items.indexOf(item);
  return withCreatureAdded(withCreaturesHealthChange(encounter, [{ itemIndex, unitIndex: 0, damage: 2 }]), item);
};

test("o salvamento guarda o combate em curso, e o arquivo exportado leva o encontro como foi sorteado", () => {
  const dungeon = contextOf("extended-exploration");
  dungeon.states.extended.initialize(dungeon.profile, 10, createRng(SEED));
  const { encounterNode } = dungeon.states.extended.getSnapshot().bossEncounter;
  const dungeonStart = JSON.parse(JSON.stringify(encounterNode.resolvedEncounter));
  encounterNode.resolvedEncounter = fight(dungeonStart);
  const dungeonBack = createStates();
  restoreModeState(roundTrip(dungeon).session, { profile: dungeon.profile, tacticalParty, states: dungeonBack });
  const { resolvedEncounter } = dungeonBack.extended.getSnapshot().bossEncounter.encounterNode;
  assert.deepEqual(resolvedEncounter, encounterNode.resolvedEncounter);
  assert.notDeepEqual(hitPoints(resolvedEncounter), hitPoints(dungeonStart));
  const dungeonFile = toSessionFile(buildSession(dungeon), dungeon.profile);
  assert.deepEqual(dungeonFile.extendedState.bossEncounter.encounterNode.resolvedEncounter, dungeonStart);
  assert.ok(encounterNode.resolvedEncounter.lastHealthEdit);

  const forest = contextOf(undefined, { nodeMapSettings: { floor: 11, depth: 5, baseDc: 20 } });
  forest.forestExpedition = prepareForestExpedition({ seed: SEED, profile: forest.profile, missions: [], depth: 5, baseDc: 20 });
  const { levels, mapSeed } = forest.forestExpedition.floors[0];
  forest.states.nodeMap.setLevels(levels);
  const node = levels.flat().find(({ type }) => type === "normal");
  const forestStart = JSON.parse(JSON.stringify(resolveNodeEncounter(node, { mapSeed, profile: forest.profile })));
  node.resolvedEncounter = fight(forestStart);
  const { restored } = roundTrip(forest);
  assert.deepEqual(restored.levels.flat().find(({ id }) => id === node.id).resolvedEncounter, node.resolvedEncounter);
  const file = toSessionFile(buildSession(forest), forest.profile);
  assert.deepEqual(new Map(file.state.resolvedEncounters).get(node.id), forestStart);
  assert.doesNotMatch(JSON.stringify(file), /unitDamage|lastHealthEdit|addedQuantity/);
});

test("Floresta antiga, sem mapas gravados, refaz o mapa pela seed", () => {
  const profile = profileOf(undefined);
  const states = createStates();
  const session = { v: 1, mode: "node-map", profile: profile.id, floor: 12, depth: 6, baseDc: 20, mapSeed: SEED, state: {} };
  const { levels, forestExpedition } = restoreModeState(session, { profile, tacticalParty, states });
  assert.equal(forestExpedition, undefined);
  const shape = map => map.map(level => level.map(({ id, type }) => [id, type]));
  assert.deepEqual(shape(levels), shape(generateMapData(6, 20, profile, 12, createRng(SEED))));
});

test("a mesa padrão não entra na sessão", () => {
  const context = contextOf("planes", { tacticalParty: TABLE_IDS.slice(0, 4) });
  context.states.planes.initialize({ seed: SEED, party: context.tacticalParty });
  assert.equal("tacticalParty" in buildSession(context), false);
});

test("shuffle mantém a ordem de sorteio das seeds já anotadas e não altera a lista", () => {
  const items = [1, 2, 3, 4, 5, 6];
  const legacy = [...items];
  const rng = createRng(SEED);
  for (let index = legacy.length - 1; index > 0; index -= 1) {
    const target = Math.floor(rng() * (index + 1));
    [legacy[index], legacy[target]] = [legacy[target], legacy[index]];
  }
  assert.deepEqual(shuffle(createRng(SEED), items), legacy);
  assert.deepEqual(items, [1, 2, 3, 4, 5, 6]);
});
