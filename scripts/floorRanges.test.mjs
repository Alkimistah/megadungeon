import assert from "node:assert/strict";
import test from "node:test";

import { getNextFloorRange } from "../src/floorProfiles/index.js";
import { getFloorRange } from "../src/floorRanges.js";
import { getRangeCardMeta } from "../src/floorProfiles/rangeCardMeta.js";

test("getNextFloorRange follows the profile order and ends at the last range", () => {
  assert.equal(getNextFloorRange("dungeon-1-10").id, "forest-11-20");
  assert.equal(getNextFloorRange("forest-11-20").id, "archipelago-21-30");
  assert.equal(getNextFloorRange("archipelago-21-30"), null);
});

test("os cartões das faixas mostram custo de entrada e nível esperado", () => {
  assert.equal(getRangeCardMeta(getFloorRange("dungeon-1-10")), "Entrada T$ 100 (+T$ 25 por membro extra) · Nível esperado 1 → 4");
  assert.equal(getRangeCardMeta(getFloorRange("forest-11-20")), "Entrada T$ 200 (+T$ 50 por membro extra) · Nível esperado 4 → 7");
  assert.equal(getRangeCardMeta(getFloorRange("archipelago-21-30")), "Entrada T$ 400 (+T$ 100 por membro extra) · Nível esperado 7 → 10");
  assert.equal(getRangeCardMeta({ card: {} }), "");
  for (const id of ["dungeon-1-10", "forest-11-20", "archipelago-21-30"])
    assert.doesNotMatch(getRangeCardMeta(getFloorRange(id)), /grátis|teto|por exploração/i);
});
