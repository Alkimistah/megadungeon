import assert from "node:assert/strict";
import test from "node:test";
import { createTacticalMap } from "../src/extendedExplorationState.js";
import { createExtendedTacticalMap } from "../src/extendedTacticalMap.js";
import { createRng } from "../src/random.js";

test("a versão em camadas conserva ameaças ocultas e liga as criaturas às fichas", () => {
  const width = 12;
  const height = 10;
  const cells = Array(width * height).fill("floor");
  cells[13] = "party";
  cells[41] = "enemy";
  cells[42] = "hidden";
  cells[43] = "reinforcement";
  cells[44] = "web";
  const encounterNode = { resolvedEncounter: { items: [
    { kind: "creature", creatureId: "deinonico", quantity: 1 },
    { kind: "creature", creatureId: "lobo", quantity: 1 }
  ] } };
  const map = createExtendedTacticalMap({ tacticalMap: { width, height, cells }, encounterNode });
  assert.equal(map.scene.pieces.filter(piece => piece.kind === "enemy").length, 2);
  assert.equal(map.scene.pieces.find(piece => piece.kind === "enemy").name, "Deinonico");
  assert.ok(map.scene.markers.some(marker => marker.type === "hidden" && marker.pieceId === "creature:1:lobo:0"));
  assert.ok(map.scene.markers.some(marker => marker.type === "reinforcement" && marker.indices.includes(43)));
  assert.ok(map.scene.features.some(feature => feature.type === "web" && feature.indices.includes(44)));
  assert.equal(map.scene.terrain[44], "floor");
});

test("as teias no mapa da Matriarca também existem sob a peça do chefe e nos ovos", () => {
  const width = 20;
  const height = 14;
  const cells = Array(width * height).fill("floor");
  for (const index of [133, 134, 153, 154]) cells[index] = "boss";
  cells[42] = "reinforcement";
  const encounterNode = { type: "boss", resolvedEncounter: { items: [
    { kind: "creature", creatureId: "aranha-matriarca", quantity: 1 }
  ] } };
  const map = createExtendedTacticalMap({ tacticalMap: { template: "boss-arachnid-arena", width, height, cells, enemyCount: 1 }, encounterNode });
  const boss = map.scene.pieces.find(piece => piece.kind === "boss");
  assert.deepEqual([boss.x, boss.y, boss.width, boss.height], [13, 6, 2, 2]);
  assert.ok(map.scene.features.some(feature => feature.type === "web" && feature.indices.includes(133) && feature.indices.includes(42)));
});

function edgeChebyshevDistance(a, b) {
  const dx = Math.max(0, a.x - (b.x + b.width - 1), b.x - (a.x + a.width - 1));
  const dy = Math.max(0, a.y - (b.y + b.height - 1), b.y - (a.y + a.height - 1));
  return Math.max(dx, dy);
}

test("Cristais falsos deixa criatura 2x2 colada ao grupo sempre que alguma âncora que cobre a casa marcada está livre", () => {
  const blocked = new Set(["wall", "pit", "obstacle", "party", "reinforcement"]);
  const encounterNode = {
    resolvedEncounter: {
      items: [{ kind: "creature", creatureId: "lobo-das-cavernas", quantity: 1 }]
    }
  };
  let checked = 0;
  let adjacent = 0;
  const misses = [];

  for (let seed = 0; seed < 200; seed += 1) {
    const tacticalMap = createTacticalMap({
      encounterNode,
      floor: 1,
      rng: createRng(`cristais-falsos-${seed}`),
      sceneEffects: [{ type: "partyAdjacentToThreat" }]
    });
    const { scene } = createExtendedTacticalMap({ tacticalMap, encounterNode });
    const wolf = scene.pieces.find(piece => piece.creatureId === "lobo-das-cavernas");
    const party = scene.pieces.filter(piece => piece.kind === "party");
    const enemyIndex = tacticalMap.cells.indexOf("enemy");
    assert.ok(wolf && enemyIndex >= 0);

    const mx = enemyIndex % tacticalMap.width;
    const my = Math.floor(enemyIndex / tacticalMap.width);
    const hasFreeAnchor = [0, 1].some(dy => [0, 1].some(dx => {
      const ax = mx - dx;
      const ay = my - dy;
      if (ax < 0 || ay < 0 || ax + 2 > tacticalMap.width || ay + 2 > tacticalMap.height) return false;
      for (let r = ay; r < ay + 2; r += 1) {
        for (let c = ax; c < ax + 2; c += 1) {
          if (blocked.has(tacticalMap.cells[r * tacticalMap.width + c])) return false;
        }
      }
      return true;
    }));

    if (!hasFreeAnchor) continue;
    checked += 1;
    const minDist = Math.min(...party.map(piece => edgeChebyshevDistance(wolf, piece)));
    if (minDist === 1) adjacent += 1;
    else misses.push(`seed=${seed} wolf=(${wolf.x},${wolf.y}) mark=(${mx},${my}) dist=${minDist}`);
  }

  assert.ok(checked > 0);
  assert.equal(adjacent, checked, `falhou em ${misses.length}/${checked}: ${misses.slice(0, 5).join(" | ")}`);
});
