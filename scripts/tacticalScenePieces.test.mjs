import assert from "node:assert/strict";
import test from "node:test";
import { getTacticalPartyPieces, placeTacticalEncounterUnits } from "../src/tacticalScenePieces.js";

test("peça 2x2 cobre a casa marcada com outra âncora quando o canto superior esquerdo invade o grupo", () => {
  const size = { width: 20, height: 14 };
  const party = getTacticalPartyPieces([[2, 7], [3, 7], [2, 8], [3, 8]]);
  const fallback = [];
  for (let y = 0; y < size.height; y += 1) {
    for (let x = 0; x < size.width; x += 1) {
      if (!party.some(piece => piece.x === x && piece.y === y)) fallback.push([x, y]);
    }
  }
  const largeUnit = { id: "enemy:0", side: "enemy", kind: "enemy", width: 2, height: 2 };
  const [placedLarge] = placeTacticalEncounterUnits([largeUnit], [[1, 7]], fallback, size, party);

  const coversMarked = placedLarge.x <= 1 && 1 < placedLarge.x + placedLarge.width
    && placedLarge.y <= 7 && 7 < placedLarge.y + placedLarge.height;
  assert.ok(coversMarked, `esperava que a peça 2x2 cobrisse (1,7), mas ficou em (${placedLarge.x},${placedLarge.y})`);
  assert.deepEqual([placedLarge.x, placedLarge.y], [0, 7]);

  const smallUnit = { id: "enemy:1", side: "enemy", kind: "enemy", width: 1, height: 1 };
  const [placedSmall] = placeTacticalEncounterUnits([smallUnit], [[4, 8]], fallback, size, party);
  assert.deepEqual([placedSmall.x, placedSmall.y], [4, 8]);
});

test("peça 2x2 com posição preferida (4,8) e obstáculo em (5,9) ancora de forma a cobrir (4,8)", () => {
  const size = { width: 20, height: 14 };
  const party = getTacticalPartyPieces([[2, 7], [3, 7], [2, 8], [3, 8]]);
  const obstacleIndex = 9 * size.width + 5;
  const fallback = [];
  for (let y = 0; y < size.height; y += 1) {
    for (let x = 0; x < size.width; x += 1) {
      if (!party.some(piece => piece.x === x && piece.y === y) && y * size.width + x !== obstacleIndex) {
        fallback.push([x, y]);
      }
    }
  }
  const largeUnit = { id: "enemy:0", side: "enemy", kind: "enemy", width: 2, height: 2 };
  const [placed] = placeTacticalEncounterUnits([largeUnit], [[4, 8]], fallback, size, party, {
    canOccupy: index => index !== obstacleIndex
  });

  const coversMarked = placed.x <= 4 && 4 < placed.x + placed.width
    && placed.y <= 8 && 8 < placed.y + placed.height;
  assert.ok(coversMarked, `esperava que a peça 2x2 cobrisse (4,8), mas ficou em (${placed.x},${placed.y})`);
  assert.deepEqual([placed.x, placed.y], [4, 7]);
});

test("modo strict mantém a semântica atual quando nenhuma âncora que cobre a casa marcada cabe", () => {
  const size = { width: 6, height: 6 };
  const party = getTacticalPartyPieces([[2, 2], [3, 2], [2, 3], [3, 3]]);
  const largeUnit = { id: "enemy:0", side: "enemy", kind: "enemy", width: 2, height: 2 };
  const placed = placeTacticalEncounterUnits([largeUnit], [[2, 2]], [], size, party, {
    strict: true
  });
  assert.equal(placed.length, 0);
});
