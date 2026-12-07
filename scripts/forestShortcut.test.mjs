import assert from "node:assert/strict";
import test from "node:test";
import { resolveNodeEncounter } from "../src/encounterResolver.js";
import { forest11to20Profile as profile } from "../src/floorProfiles/forest11to20.js";
import { FOREST_SHORTCUT_ENCOUNTERS, forestShortcutLayouts, getForestShortcutLayout } from "../src/forestShortcutLayouts.js";
import { generateMapData } from "../src/generator.js";
import { createNodeTacticalMap } from "../src/nodeTacticalMap.js";
import { createRng } from "../src/random.js";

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
