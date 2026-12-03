import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import test from "node:test";

import { FLOOR_PROFILES, getNextFloorRange } from "../src/floorProfiles/index.js";
import { getFloorRange } from "../src/floorRanges.js";
import { getRangeCardMeta } from "../src/floorProfiles/rangeCardMeta.js";
import { isPlanesPreview } from "../src/previewAccess.js";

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

test("sem endereço de teste, FLOOR_PROFILES tem 3 faixas e isPlanesPreview só aceita ?planos=1", () => {
  assert.equal(FLOOR_PROFILES.length, 3);
  assert.equal(getNextFloorRange("archipelago-21-30"), null);
  assert.equal(isPlanesPreview("?planos=1"), true);
  assert.equal(isPlanesPreview("?foo=bar&planos=1"), true);
  assert.equal(isPlanesPreview(""), false);
  assert.equal(isPlanesPreview("?planos=0"), false);
  assert.equal(isPlanesPreview("?x=1"), false);
});

test("com ?planos=1, FLOOR_PROFILES inclui a faixa de teste e getNextFloorRange do Arquipélago continua null", () => {
  const out = execFileSync(
    process.execPath,
    [
      "--input-type=module",
      "-e",
      `globalThis.location = { search: "?planos=1" };
       const { FLOOR_PROFILES, getNextFloorRange } = await import("./src/floorProfiles/index.js");
       console.log(JSON.stringify({
         ids: FLOOR_PROFILES.map((p) => p.id),
         nextFromArchipelago: getNextFloorRange("archipelago-21-30")
       }));`
    ],
    { encoding: "utf8" }
  );
  const parsed = JSON.parse(out.trim());
  assert.deepEqual(parsed.ids, ["dungeon-1-10", "forest-11-20", "archipelago-21-30", "planes-31-50"]);
  assert.equal(parsed.nextFromArchipelago, null);
});
