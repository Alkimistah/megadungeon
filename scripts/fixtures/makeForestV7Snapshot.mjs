// Fixture congelada: não regravar. Este script só roda com a geração 7; regravar depois
// de mudanças no gerador ou no resolvedor invalida a comparação com a v7.
// Grava o instantâneo v7 da floresta (rodar só antes de mudar o gerador/resolvedor).
import { createHash } from "node:crypto";
import { writeFileSync } from "node:fs";
import { forest11to20Profile as profile } from "../../src/floorProfiles/forest11to20.js";
import { generateMapData } from "../../src/generator.js";
import { resolveNodeEncounter } from "../../src/encounterResolver.js";
import { createRng } from "../../src/random.js";

export function forestV7Fingerprint(floor, seed) {
  const nodes = generateMapData(8, 20, profile, floor, createRng(seed), { version: 7, mapSeed: seed }).flat();
  const result = {};
  for (const node of nodes) {
    const hash = createHash("sha1").update(JSON.stringify(node)).digest("hex");
    const encounter = resolveNodeEncounter(structuredClone(node), { mapSeed: seed, profile });
    result[node.id] = {
      hash,
      creature: node.creature ? { type: node.creature.type, target: node.creature.targetChallenge } : null,
      encounter: encounter ? encounter.items.map((item) => [item.creatureData?.baseCreatureId ?? item.creatureId ?? item.trapId, item.quantity]) : null,
    };
  }
  return result;
}

if (process.argv[2] === "--write") {
  const snapshot = { "14:snap-v7-a": forestV7Fingerprint(14, "snap-v7-a"), "19:snap-v7-b": forestV7Fingerprint(19, "snap-v7-b") };
  writeFileSync(new URL("./forestV7Snapshot.json", import.meta.url), JSON.stringify(snapshot));
}
