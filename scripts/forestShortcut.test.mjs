import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import test from "node:test";
import { createExplorationState } from "../src/appState.js";
import { calculateCombatND } from "../src/challenge.js";
import { getAutomaticCreatureCatalog, getCreatureById } from "../src/creatureCatalog/index.js";
import { resolveNodeEncounter } from "../src/encounterResolver.js";
import { resolveForestElite } from "../src/forestEncounters.js";
import { forest11to20Profile as profile } from "../src/floorProfiles/forest11to20.js";
import { FOREST_SHORTCUT_ENCOUNTERS, forestShortcutLayouts, getForestShortcutLayout } from "../src/forestShortcutLayouts.js";
import { prepareForestExpedition, restoreForestExpedition, serializeForestExpedition } from "../src/forestExpedition.js";
import { generateMapData, isShortcutNode } from "../src/generator.js";
import { materializeForestFloorMissions } from "../src/missions/forestMissionIntegration.js";
import { createNodeTacticalMap } from "../src/nodeTacticalMap.js";
import * as nodeProgress from "../src/nodeProgressPresentation.js";
import { createRng } from "../src/random.js";
import { getEligibleForestTraps } from "../src/traps.js";

const floors = [11, 12, 13, 14, 15, 16, 17, 18, 19];
const walkableTiles = new Set([
  "floor", "foliage", "difficult", "advantage", "gentle-slope",
  "bridge", "water", "current", "swamp", "clearing"
]);

function tileAt(zones, x, y) {
  return zones.find(zone => x >= zone.x && x < zone.x + zone.width &&
    y >= zone.y && y < zone.y + zone.height)?.tile ?? "floor";
}

test("the forest shortcut has exactly one fixed map for each floor from 11 to 19", () => {
  assert.deepEqual(Object.keys(forestShortcutLayouts).map(Number), floors);
  assert.deepEqual(FOREST_SHORTCUT_ENCOUNTERS, { 11: 1, 12: 1, 13: 1, 14: 1, 15: 2, 16: 2, 17: 2, 18: 3, 19: 3 });
  assert.deepEqual(floors.filter(floor => Object.hasOwn(forestShortcutLayouts[floor].tacticalLayout, "preferRanged")), [14, 17]);
  for (const floor of floors) {
    assert.equal(getForestShortcutLayout(floor), forestShortcutLayouts[floor]);
    assert.equal(forestShortcutLayouts[floor].floor, floor);
  }
  assert.equal(forestShortcutLayouts[14].tacticalLayout.preferRanged, true);
  assert.equal(forestShortcutLayouts[17].tacticalLayout.preferRanged, true);
  assert.equal(getForestShortcutLayout(10), null);
  assert.equal(getForestShortcutLayout(20), null);
});

for (const floor of floors) {
  test(`shortcut map ${floor} has a 20×14 grid and four walkable party positions`, () => {
    const { rows, tacticalLayout: { partyPositions, zones } } = getForestShortcutLayout(floor);
    assert.equal(rows.length, 14);
    rows.forEach(row => assert.equal(row.length, 20));
    assert.equal(partyPositions.length, 4);
    for (const [x, y] of partyPositions) {
      assert.ok(x >= 0 && x < 20 && y >= 0 && y < 14, `Party position ${x},${y} is off the map`);
      const tile = tileAt(zones, x, y);
      assert.ok(walkableTiles.has(tile), `Party position ${x},${y} is on ${tile}`);
    }
  });

  test(`shortcut map ${floor} has at least 12 enemy tiles eight squares from the entrance`, () => {
    const { partyPositions: [[partyX, partyY]], enemyArea, enemyTiles, zones } = getForestShortcutLayout(floor).tacticalLayout;
    let count = 0;
    for (let y = enemyArea.minY; y <= enemyArea.maxY; y++) {
      for (let x = enemyArea.minX; x <= enemyArea.maxX; x++) {
        const distance = Math.abs(x - partyX) + Math.abs(y - partyY);
        if (distance >= 8 && enemyTiles.includes(tileAt(zones, x, y))) count++;
      }
    }
    assert.ok(count >= 12, `Only ${count} eligible enemy tiles are at least eight squares away`);
  });

  test(`shortcut map ${floor} fits every enemy from six floor 19 elite encounters`, () => {
    const { tacticalLayout } = getForestShortcutLayout(floor);
    const { minX, minY, maxX, maxY } = tacticalLayout.enemyArea;
    assert.equal(tacticalLayout.keepFootprintsInEnemyArea, true);
    for (let sample = 0; sample < 6; sample++) {
      const mapSeed = `cap${sample}:19:0`;
      const levels = generateMapData(profile.recommendations.encountersByFloor[19], 20,
        profile, 19, createRng(mapSeed), { version: 8, mapSeed });
      const node = levels.flat().find(candidate => candidate.type === "elite");
      assert.ok(node, `${mapSeed} has an elite node`);
      assert.equal(node.creature.targetChallenge, 7, mapSeed);

      const { terrain } = node.environment;
      node.environment = {
        ...node.environment,
        terrain: { ...terrain, features: (terrain.features || []).filter(feature => feature.id !== "submersion") }
      };
      node.tacticalLayout = tacticalLayout;
      node.resolvedEncounter = null;
      node.resolvedEncounter = resolveNodeEncounter(node, { profile, mapSeed, tacticalLayout });
      const map = createNodeTacticalMap(node, [], { profileId: "forest-11-20" });
      assert.ok(map?.enemyCount > 0, `${mapSeed} has an enemy encounter`);
      const enemies = map.scene.pieces.filter(piece => piece.side === "enemy");
      assert.equal(enemies.length, map.enemyCount, `${mapSeed} placed every enemy`);
      for (const { id, x, y, width, height } of enemies) {
        assert.ok(x >= minX && x + width - 1 <= maxX && y >= minY && y + height - 1 <= maxY,
          `${mapSeed}: ${id} at ${x},${y} (${width}×${height}) is outside enemyArea`);
      }
    }
  });
}

function generateForestFloor(floor, mapSeed, version = 9) {
  return generateMapData(profile.recommendations.encountersByFloor[floor],
    profile.recommendations.baseDcByFloor[floor], profile, floor, createRng(mapSeed), { version, mapSeed });
}

function eliteChallenge(floor) {
  return profile.challengeRules.floorBands.find(band => band.floors.includes(floor)).byType.elite;
}

test("generation 9+ adds only the expected chain of elite nodes on each shortcut floor", () => {
  assert.equal(isShortcutNode(null), false);
  const expedition = prepareForestExpedition({ seed: "shortcut-shape", profile, missions: [] });
  assert.equal(expedition.generationVersion, 10);
  for (const { floor, levels } of expedition.floors) {
    const nodes = levels.flat().filter(isShortcutNode);
    const count = FOREST_SHORTCUT_ENCOUNTERS[floor] ?? 0;
    assert.equal(nodes.length, count, `floor ${floor}`);
    assert.equal(new Set(levels.flat().map(node => node.id)).size, levels.flat().length);
    for (const [offset, node] of nodes.entries()) {
      const index = offset + 1;
      const isExit = index === count;
      assert.ok(levels[offset].includes(node));
      assert.equal(node.shortcut.index, index);
      assert.equal(node.shortcut.count, count);
      assert.equal(Boolean(node.shortcut.exit), isExit);
      assert.deepEqual(node.links, isExit ? [] : [nodes[offset + 1]]);
      assert.deepEqual(
        [node.type, node.contentType, node.label, node.short, node.column, node.level, node.requiresCompletion,
          node.investigationMinutes, node.skill, node.dc, node.generationVersion, node.encounterSeed],
        ["elite", "elite", "Atalho", "A", 7, index, true, 60, null, null, 10, `${floor}:S${index}`]
      );
      assert.ok(!node.safeRest && !node.treasureScene && !node.scene);
    }
    for (const node of levels.flat().filter(node => !isShortcutNode(node))) {
      assert.ok(node.links.every(next => !isShortcutNode(next)));
    }
  }
});

test("generation 9 keeps regular maps and encounters identical to generation 8", () => {
  for (const floor of [...floors, 20]) {
    for (const seed of ["shortcut-map-parity-a", "shortcut-map-parity-b"]) {
      const mapSeed = `${seed}:${floor}`;
      const normalMap = version => generateForestFloor(floor, mapSeed, version).map(row =>
        row.filter(node => !node.shortcut).map(({ generationVersion, links, ...node }) => ({
          ...node, links: links.map(next => next.id), encounter: resolveNodeEncounter(node, { profile, mapSeed })
        })));
      assert.deepEqual(normalMap(9), normalMap(8), mapSeed);
    }
  }
});

test("a shortcut borrows distinct earlier maps, while creature ND follows the current floor", () => {
  for (const floor of floors) {
    const mapSeed = `shortcut-terrain:${floor}`;
    const nodes = generateForestFloor(floor, mapSeed).flat().filter(node => node.shortcut);
    assert.equal(nodes.length, FOREST_SHORTCUT_ENCOUNTERS[floor]);
    assert.equal(nodes[0].shortcut.mapFloor, floor);
    const borrowed = nodes.slice(1).map(node => node.shortcut.mapFloor);
    assert.equal(new Set(borrowed).size, borrowed.length);
    assert.ok(borrowed.every(mapFloor => mapFloor >= 11 && mapFloor < floor));
    for (const node of nodes) {
      const layout = getForestShortcutLayout(node.shortcut.mapFloor);
      assert.deepEqual(node.tacticalLayout, layout.tacticalLayout);
      assert.notEqual(node.tacticalLayout, layout.tacticalLayout);
      assert.notEqual(node.tacticalLayout.zones, layout.tacticalLayout.zones);
      assert.equal(node.environment.terrain.name, layout.terrainName);
      assert.ok(node.environment.terrain.features.every(feature => feature.id !== "submersion"));
      assert.ok(node.environment.climate.length > 0);
      assert.equal(node.creature.targetChallenge, eliteChallenge(floor));
      const encounter = resolveNodeEncounter(node, { profile, mapSeed });
      assert.equal(calculateCombatND(encounter.items.filter(item => item.kind === "creature")), eliteChallenge(floor));
    }
  }
});

test("shortcut traps occur about once in four nodes and preserve the full elite combat budget", () => {
  let trapCount = 0;
  for (const [floor, samples] of [[15, 400], [19, 40]]) {
    const target = eliteChallenge(floor);
    const trapTarget = Math.max(...getEligibleForestTraps(profile, { maximumChallenge: target }).map(trap => trap.challengeRating));
    if (floor === 19) assert.equal(trapTarget, 6);
    let trapsOnFloor = 0;
    for (let index = 0; index < samples; index++) {
      const mapSeed = `shortcut-traps:${floor}:${index}`;
      const nodes = generateForestFloor(floor, mapSeed).flat().filter(node => node.shortcut);
      assert.equal(nodes.length, FOREST_SHORTCUT_ENCOUNTERS[floor]);
      for (const node of nodes) {
        const context = `${mapSeed}/${node.encounterSeed}`;
        const { items } = resolveNodeEncounter(node, { profile, mapSeed });
        const creatures = items.filter(item => item.kind === "creature");
        assert.equal(calculateCombatND(creatures), target, context);
        const trap = items.find(item => item.kind === "trap");
        assert.equal(Boolean(trap), Boolean(node.trap), context);
        if (!trap) continue;
        trapsOnFloor++;
        assert.equal(trap.challengeRating, trapTarget, context);
        assert.equal(node.challenge.trap, trapTarget, context);
        assert.match(node.challenge.encounterBudgetLabel, /armadilha.*criaturas|criaturas.*armadilha/, context);
      }
    }
    assert.ok(trapsOnFloor > 0);
    if (floor === 15) trapCount = trapsOnFloor;
  }
  const rate = trapCount / (400 * FOREST_SHORTCUT_ENCOUNTERS[15]);
  assert.ok(rate >= 0.18 && rate <= 0.32, `Trap frequency: ${rate}`);
});

test("ranged preference in Colinas raises ranged representation within the same bestiary", () => {
  const eligible = new Set(getAutomaticCreatureCatalog(profile).map(creature => creature.id));
  const { tacticalLayout } = getForestShortcutLayout(14);
  const node = {
    generationVersion: 9, level: 1, type: "elite", contentType: "elite",
    challenge: { encounter: eliteChallenge(14), creatures: eliteChallenge(14) },
    environment: { terrain: { name: "Colinas", features: [] }, climate: [{ name: "Clima normal" }] }
  };
  const counts = [0, 0];
  for (let index = 0; index < 300; index++) {
    for (const [slot, rangedWeight] of [1, 4].entries()) {
      const seed = `shortcut-ranged:${index}`;
      const { items } = resolveForestElite(node, profile, { seed, tacticalLayout, rangedWeight, extraTrap: null });
      assert.ok(items.length, seed);
      const creatures = items.map(item => getCreatureById(item.creatureData?.baseCreatureId ?? item.creatureId));
      assert.ok(creatures.every(creature => eligible.has(creature?.id)), seed);
      if (creatures.some(creature => creature.actions?.some(action => /distância/i.test(action.name)))) counts[slot]++;
    }
  }
  assert.ok(counts[1] > counts[0], `Ranged encounters with and without preference: ${counts[1]} vs ${counts[0]}`);
});

test("hunt missions never bind to the shorter shortcut route", () => {
  const mission = {
    id: "m-specialHunt", profileId: profile.id, category: "specialHunt", categoryLabel: "Caçada",
    title: "Sucuri", status: "selected", description: "Sucuri", destination: { kind: "floor", floor: 15 },
    objective: { targetId: "sucuri", targetName: "Sucuri", targetType: "creature", quantity: 1, condition: "cumprir objetivo" },
    integration: { bindings: [], state: "pending" }
  };
  const levels = generateForestFloor(15, "shortcut-mission");
  const shortcutNodes = levels.flat().filter(node => node.shortcut);
  assert.equal(shortcutNodes.length, 2);
  for (const row of levels) row.sort((left, right) => Number(Boolean(right.shortcut)) - Number(Boolean(left.shortcut)));
  const [materialized] = materializeForestFloorMissions({ floor: 15, levels, missions: [mission], profile });
  assert.equal(materialized.integration.bindings.length, 1);
  const [{ nodeId }] = materialized.integration.bindings;
  assert.ok(levels.flat().some(node => node.id === nodeId && !node.shortcut));
  assert.ok(shortcutNodes.every(node => !node.missionBindings && !node.missionObjectives));
});

test("a saved generation 8 expedition restores its maps without shortcuts", () => {
  const floor = 19;
  const mapSeed = "shortcut-legacy-v8";
  const levels = generateForestFloor(floor, mapSeed, 8);
  const original = {
    version: 1, generationVersion: 8, profileId: profile.id, seed: mapSeed, startFloor: floor,
    floors: [{ floor, mapSeed, levels }]
  };
  const snapshot = JSON.parse(JSON.stringify(serializeForestExpedition(original)));
  const restored = restoreForestExpedition(snapshot);
  assert.equal(restored.generationVersion, 8);
  assert.ok(restored.floors[0].levels.flat().every(node => node.generationVersion === 8 && !node.shortcut));
  assert.deepEqual(serializeForestExpedition(restored), snapshot);
});

let shortcutEliteStub;

export function resolveEliteForReserveTest(node, profile, options) {
  return node.shortcut ? shortcutEliteStub(node, profile, options) : resolveForestElite(node, profile, options);
}

test("the shortcut attempts all reserve layers before reducing the elite target", async () => {
  const generatorUrl = new URL("../src/generator.js?reserve-test", import.meta.url).href;
  const resolverUrl = new URL("../src/forestEncounters.js", import.meta.url).href;
  const stubSource = `export * from ${JSON.stringify(resolverUrl)};
    export { resolveEliteForReserveTest as resolveForestElite } from ${JSON.stringify(import.meta.url)};`;
  const stubUrl = `data:text/javascript,${encodeURIComponent(stubSource)}`;
  const hook = registerHooks({
    resolve(specifier, context, nextResolve) {
      if (context.parentURL === generatorUrl && specifier === "./forestEncounters.js") {
        return nextResolve(stubUrl, context);
      }
      return nextResolve(specifier, context);
    }
  });
  let generate;
  try {
    ({ generateMapData: generate } = await import(generatorUrl));
  } finally {
    hook.deregister();
  }

  const mapSeed = "shortcut-reserve:1";
  const generateFloor = () => generate(5, 21, profile, 14, createRng(mapSeed), { version: 9, mapSeed });
  const lowerOnly = {
    ...profile,
    creatureRules: { ...profile.creatureRules, allowedCreatureIds: ["centauro-xama"] }
  };
  const attempts = [];
  shortcutEliteStub = (node, rules, options) => {
    const { seed, extraTrap, rangedWeight, allowLowerTarget = false } = options;
    attempts.push({ seed, trap: extraTrap?.id ?? null, rangedWeight, allowLowerTarget });
    if (!allowLowerTarget) return { effectiveType: "normal" };
    return resolveForestElite(node, lowerOnly, options);
  };

  const [node] = generateFloor().flat().filter(isShortcutNode);
  const trap = "parede-instavel";
  assert.deepEqual(attempts, [
    { seed: `${mapSeed}:14:S1:encounter-v9`, trap, rangedWeight: 4, allowLowerTarget: false },
    ...Array.from({ length: 10 }, (_, index) => ({
      seed: `${mapSeed}:shortcut:1:${index + 1}`, trap, rangedWeight: 4, allowLowerTarget: false
    })),
    { seed: `${mapSeed}:shortcut:1:11`, trap: null, rangedWeight: 4, allowLowerTarget: false },
    { seed: `${mapSeed}:shortcut:1:12`, trap: null, rangedWeight: 1, allowLowerTarget: false },
    { seed: `${mapSeed}:shortcut:1:13`, trap: null, rangedWeight: 1, allowLowerTarget: true }
  ]);
  assert.equal(node.contentType, "elite");
  assert.equal(node.trap, null);
  assert.equal(node.challenge.encounter, 4);
  assert.equal(node.challenge.creatures, 3);
  assert.equal(node.creature.targetChallenge, 3);
  assert.equal(node.forestComposition.seed, attempts.at(-1).seed);
  const encounter = resolveNodeEncounter(node, { profile, mapSeed });
  const map = createNodeTacticalMap(node, [], { profileId: profile.id });
  assert.equal(encounter.items[0].creatureId, "centauro-xama");
  assert.equal(map.enemyCount, 1);

  let failures = 0;
  shortcutEliteStub = () => {
    failures++;
    return { effectiveType: "normal" };
  };
  assert.throws(generateFloor, /elite do atalho no andar 14/);
  assert.equal(failures, attempts.length);
});

test("ranged weight increases ranged auxiliaries across different challenge ratings", () => {
  const { tacticalLayout } = getForestShortcutLayout(14);
  const localProfile = {
    ...profile,
    creatureRules: { ...profile.creatureRules, allowedCreatureIds: ["ogro", "centauro-xama", "gnoll-saqueador"] }
  };
  const node = {
    generationVersion: 9, level: 1, type: "elite", contentType: "elite",
    challenge: { encounter: 5, creatures: 5 },
    environment: { terrain: { name: "Colinas", features: [] }, climate: [{ name: "Clima normal" }] }
  };
  const counts = [{ ranged: 0, total: 0 }, { ranged: 0, total: 0 }];
  for (let index = 0; index < 300; index++) {
    for (const [slot, rangedWeight] of [1, 4].entries()) {
      const seed = `shortcut-auxiliaries:${index}`;
      const { items } = resolveForestElite(node, localProfile, { seed, tacticalLayout, rangedWeight, extraTrap: null });
      const [principal, ...auxiliaries] = items;
      assert.equal(principal?.creatureId, "ogro", seed);
      assert.ok(auxiliaries.length, seed);
      for (const { creatureId, quantity } of auxiliaries) {
        counts[slot].total += quantity;
        if (creatureId === "gnoll-saqueador") counts[slot].ranged += quantity;
      }
    }
  }
  const [standard, preferred] = counts.map(({ ranged, total }) => ranged / total);
  assert.ok(preferred > standard, `Share of ranged auxiliaries with and without preference: ${preferred} vs ${standard}`);
});

test("generation 9+ builds the expected shortcut count over sixty seeds per floor", () => {
  for (const floor of floors) {
    for (let index = 0; index < 60; index++) {
      const mapSeed = `shortcut-review-sweep:${floor}:${index}`;
      const nodes = generateForestFloor(floor, mapSeed).flat().filter(isShortcutNode);
      assert.equal(nodes.length, FOREST_SHORTCUT_ENCOUNTERS[floor], mapSeed);
    }
  }
});

test("exploring a regular node leaves the shortcut available until the route is chosen", () => {
  const levels = generateForestFloor(15, "shortcut-choose-regular");
  const state = createExplorationState();
  state.setLevels(levels);
  const regular = levels[0].find(node => !isShortcutNode(node));
  const [entrance, next] = levels.flat().filter(isShortcutNode);

  assert.ok(levels[0].every(node => state.getNodeViewState(node).active));
  assert.equal(state.getNodeViewState(next).active, false);
  assert.equal(state.markExplored(regular), true);
  assert.equal(state.getNodeViewState(entrance).active, true);
  assert.equal(state.chooseRoute(regular), true);
  assert.equal(state.getNodeViewState(entrance).active, false);
  assert.equal(state.chooseRoute(entrance), false);
});

test("completing the shortcut's last encounter finishes the floor after two hours", () => {
  const levels = generateForestFloor(15, "shortcut-finish");
  const state = createExplorationState();
  state.setLevels(levels);
  const [entrance, exit] = levels.flat().filter(isShortcutNode);

  assert.equal(state.chooseRoute(entrance), true);
  assert.ok(levels[0].filter(node => !isShortcutNode(node)).every(node => !state.canOpenNode(node)));
  assert.equal(state.getNodeViewState(exit).active, false);
  assert.equal(state.completeNode(entrance), true);
  assert.deepEqual(levels.flat().filter(node => state.getNodeViewState(node).active), [exit]);

  const finishedAfterEntrance = nodeProgress.isFloorFinished(levels, state);
  assert.equal(state.chooseRoute(exit), true);
  const finishedBeforeCompletion = nodeProgress.isFloorFinished(levels, state);
  assert.match(nodeProgress.getNodeMapGuidance(levels, state, true), /Conclua o encontro/);
  assert.equal(state.completeNode(exit), true);
  assert.equal(state.getElapsedMinutes(), 120);
  assert.equal(state.getExplorationTime().totalElapsedMinutes, 120);

  assert.equal(finishedAfterEntrance, false);
  assert.equal(finishedBeforeCompletion, false);
  assert.equal(nodeProgress.isFloorFinished(levels, state), true);
  assert.equal(nodeProgress.getNodeMapGuidance(levels, state, true), "Andar concluído. Você já pode avançar.");
  assert.match(nodeProgress.getNodeMapGuidance(levels, state, true, false), /Gere o mapa/);
});

test("a regular last-stage node still follows its completion rule", () => {
  const state = createExplorationState();
  const last = { id: 0, level: 1, investigationMinutes: 30, requiresCompletion: true, links: [] };
  const levels = [[last]];
  state.setLevels(levels);
  assert.equal(nodeProgress.isFloorFinished([], state), false);
  assert.equal(nodeProgress.isFloorFinished(levels, state), false);
  assert.equal(state.chooseRoute(last), true);
  assert.equal(nodeProgress.isFloorFinished(levels, state), false);
  assert.equal(state.completeNode(last), true);
  assert.equal(nodeProgress.isFloorFinished(levels, state), true);

  const legacy = { ...last, requiresCompletion: false };
  state.setLevels([[legacy]]);
  assert.equal(state.chooseRoute(legacy), true);
  assert.equal(nodeProgress.isFloorFinished([[legacy]], state), true);
});

for (const [floor, completedCount] of [[15, 1], [18, 2]]) {
  test(`saving mid-shortcut on floor ${floor} restores its chosen route, maps and clocks`, () => {
    const mapSeed = `shortcut-restore:${floor}`;
    const levels = generateForestFloor(floor, mapSeed);
    const shortcut = levels.flat().filter(isShortcutNode);
    const state = createExplorationState();
    state.setLevels(levels);
    for (const node of shortcut.slice(0, completedCount)) {
      assert.equal(state.chooseRoute(node), true);
      assert.equal(state.completeNode(node), true);
    }
    const expedition = {
      version: 1, generationVersion: 9, profileId: profile.id, seed: mapSeed, startFloor: floor,
      floors: [{ floor, mapSeed, levels, state: state.exportSessionState() }]
    };
    const saved = JSON.parse(JSON.stringify(serializeForestExpedition(expedition)));
    const [restored] = restoreForestExpedition(saved).floors;
    const restoredState = createExplorationState();
    restoredState.setLevels(restored.levels);
    restoredState.importSessionState(restored.state);
    const restoredShortcut = restored.levels.flat().filter(isShortcutNode);

    assert.deepEqual(restoredState.exportSessionState().chosenByLevel, state.exportSessionState().chosenByLevel);
    assert.equal(restoredState.getElapsedMinutes(), completedCount * 60);
    assert.equal(restoredState.getExplorationTime().totalElapsedMinutes, completedCount * 60);
    assert.deepEqual(restored.levels.flat().filter(node => restoredState.getNodeViewState(node).active), [restoredShortcut[completedCount]]);
    for (const [index, node] of restoredShortcut.entries()) {
      assert.deepEqual(node.shortcut, shortcut[index].shortcut);
      assert.deepEqual(node.tacticalLayout, shortcut[index].tacticalLayout);
      assert.deepEqual(node.links.map(next => next.id), shortcut[index].links.map(next => next.id));
      assert.equal(node.links[0], restoredShortcut[index + 1]);
      assert.equal(restoredState.isNodeCompleted(node), index < completedCount);
    }
  });
}

test("unknown paths keep the entire shortcut revealed without opening locked nodes", () => {
  const levels = generateForestFloor(15, "shortcut-unknown-paths");
  const state = createExplorationState();
  state.setLevels(levels);
  state.setUnknownPathsEnabled(true);
  const [entrance, next] = levels.flat().filter(isShortcutNode);
  const regular = levels[0].find(node => !isShortcutNode(node));
  const laterRegular = levels[1].find(node => !isShortcutNode(node));

  assert.equal(state.getNodeViewState(regular).revealed, false);
  assert.equal(state.getNodeViewState(regular).visible, true);
  assert.equal(state.getNodeViewState(laterRegular).visible, false);
  for (const node of [entrance, next]) {
    const view = state.getNodeViewState(node);
    assert.equal(view.revealed, true);
    assert.equal(view.visible, true);
  }
  assert.equal(state.canOpenNode(entrance), true);
  assert.equal(state.canOpenNode(next), false);
  assert.ok(state.chooseRoute(regular));
  const lockedEntrance = state.getNodeViewState(entrance);
  assert.equal(lockedEntrance.revealed, true);
  assert.equal(lockedEntrance.visible, true);
  assert.equal(lockedEntrance.canOpen, false);
});

test("every shortcut node records the current floor independently of the fixed map floor", () => {
  for (const floor of floors) {
    const nodes = generateForestFloor(floor, `shortcut-floor-metadata:${floor}`).flat().filter(isShortcutNode);
    assert.equal(nodes.length, FOREST_SHORTCUT_ENCOUNTERS[floor]);
    for (const node of nodes) {
      assert.equal(node.shortcut.floor, floor);
    }
  }
});
