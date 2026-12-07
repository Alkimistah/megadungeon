import assert from "node:assert/strict";
import test from "node:test";
import { calculateCombatND } from "../src/challenge.js";
import { getAutomaticCreatureCatalog, getCreatureById } from "../src/creatureCatalog/index.js";
import { resolveForestElite, resolveNodeEncounter } from "../src/encounterResolver.js";
import { forest11to20Profile as profile } from "../src/floorProfiles/forest11to20.js";
import { FOREST_SHORTCUT_ENCOUNTERS, forestShortcutLayouts, getForestShortcutLayout } from "../src/forestShortcutLayouts.js";
import { prepareForestExpedition, restoreForestExpedition, serializeForestExpedition } from "../src/forestExpedition.js";
import { generateMapData, isShortcutNode } from "../src/generator.js";
import { materializeForestFloorMissions } from "../src/missions/forestMissionIntegration.js";
import { createNodeTacticalMap } from "../src/nodeTacticalMap.js";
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

test("generation 9 adds only the expected chain of elite nodes on each shortcut floor", () => {
  assert.equal(isShortcutNode(null), false);
  const expedition = prepareForestExpedition({ seed: "shortcut-shape", profile, missions: [] });
  assert.equal(expedition.generationVersion, 9);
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
        ["elite", "elite", "Atalho", "A", 7, index, true, 60, null, null, 9, `${floor}:S${index}`]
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
      assert.equal(node.tacticalLayout, layout.tacticalLayout);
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
