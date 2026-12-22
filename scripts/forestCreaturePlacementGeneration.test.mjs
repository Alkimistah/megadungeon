import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { getCreatureById } from "../src/creatureCatalog/index.js";
import { resolveNodeEncounter } from "../src/encounterResolver.js";
import { canComposeNodeCreatures, reassignUncomposableCreatureType } from "../src/encounterGroups.js";
import { canRerollNodeCreatures, canRerollNodeEscort, rerollNodeCreatures, rerollNodeEscort } from "../src/encounterRerolls.js";
import { resolveForestAmbush } from "../src/forestEncounters.js";
import { forest11to20Profile } from "../src/floorProfiles/forest11to20.js";
import { isForestPlacementEligible, PLACEMENT_TYPES } from "../src/forestCreaturePlacement.js";
import { generateMapData } from "../src/generator.js";
import { createRng } from "../src/random.js";
import { forestV7Fingerprint } from "./fixtures/makeForestV7Snapshot.mjs";

const snapshot = JSON.parse(readFileSync(new URL("./fixtures/forestV7Snapshot.json", import.meta.url), "utf8"));

// Exclui uma ficha sem marca por exceção e marca outra como de frio.
const placementData = {
  placementExceptions: { "gnoll-filibusteiro": { rule: "exclude", note: "teste" } },
  climateMarks: { "chefe-de-gangue": "frio" }
};
const profile = { ...forest11to20Profile, placementData };

const kindOf = (node) => node.contentType ?? node.type;
const contextOf = (node) => ({
  terrainName: node.environment.terrain.name,
  climateNames: node.environment.climate.map((climate) => climate.name)
});

function creatureOf(item) {
  if (item.kind !== "creature") return null;
  return item.creatureData ?? getCreatureById(item.creatureId);
}

function assertEligible(items, node, label) {
  for (const item of items) {
    const creature = creatureOf(item);
    if (!creature || !PLACEMENT_TYPES.includes(creature.type)) continue;
    assert.ok(isForestPlacementEligible(creature, contextOf(node), placementData),
      `${label}: ${creature.id} inelegível em ${contextOf(node).terrainName} / ${contextOf(node).climateNames}`);
  }
}

function generate(floor, seed, version = 8) {
  return generateMapData(8, 20, forest11to20Profile, floor, createRng(seed), { version, mapSeed: seed, placementData }).flat();
}

test("v8: combates, elites, emboscadas e escoltas só trazem fichas elegíveis", () => {
  let combats = 0;
  let escorts = 0;
  let ambushes = 0;
  for (let floor = 11; floor <= 20; floor += 1) {
    for (let index = 0; index < 10; index += 1) {
      const seed = `lugar-${floor}-${index}`;
      for (const node of generate(floor, seed)) {
        const kind = kindOf(node);
        const label = `andar ${floor} ${seed} nó ${node.id} (${kind})`;
        if (node.scene?.kind === "falseRest") {
          const encounter = resolveForestAmbush(structuredClone(node), profile, { mapSeed: seed });
          assert.ok(encounter, `${label} emboscada nula`);
          ambushes += 1;
          assert.ok(encounter.items.some((item) => item.kind === "creature"), `${label} emboscada vazia`);
          assertEligible(encounter.items, node, label);
          continue;
        }
        if (!["normal", "elite", "trap"].includes(kind)) continue;
        const encounter = resolveNodeEncounter(structuredClone(node), { mapSeed: seed, profile });
        if (kind === "trap") {
          const creatures = encounter?.items.filter((item) => item.kind === "creature") ?? [];
          if (creatures.length) escorts += 1;
          for (const item of creatures) assert.equal(creatureOf(item).type, "humanoid");
          assertEligible(creatures, node, label);
          continue;
        }
        combats += 1;
        assert.ok(encounter?.items.some((item) => item.kind === "creature"), `${label} sem criaturas`);
        assertEligible(encounter.items, node, label);
      }
    }
  }
  assert.ok(combats > 0 && escorts > 0 && ambushes > 0, `${combats}/${escorts}/${ambushes}`);
});

function findNode(predicate) {
  for (let floor = 11; floor <= 20; floor += 1) {
    for (let index = 0; index < 10; index += 1) {
      const seed = `reroll-${floor}-${index}`;
      for (const node of generate(floor, seed)) {
        const copy = structuredClone(node);
        if (!["normal", "elite", "trap"].includes(kindOf(copy))) continue;
        copy.resolvedEncounter = resolveNodeEncounter(copy, { mapSeed: seed, profile });
        if (predicate(copy)) return copy;
      }
    }
  }
  return null;
}

test("v8: 20 rerrolagens de criaturas sem ficha inelegível", () => {
  const node = findNode((candidate) => kindOf(candidate) === "normal" && canRerollNodeCreatures(candidate));
  assert.ok(node);
  let done = 0;
  for (let index = 0; index < 20; index += 1) {
    const encounter = rerollNodeCreatures(node, profile);
    if (!encounter) break;
    node.resolvedEncounter = encounter;
    assertEligible(encounter.items, node, `rerrolagem ${index}`);
    done += 1;
  }
  assert.ok(done > 0);
});

test("v8: 20 rerrolagens de escolta sem humanoide inelegível", () => {
  const node = findNode((candidate) => canRerollNodeEscort(candidate));
  assert.ok(node);
  let done = 0;
  for (let index = 0; index < 20; index += 1) {
    const encounter = rerollNodeEscort(node, profile);
    if (!encounter) break;
    node.resolvedEncounter = encounter;
    assertEligible(encounter.items, node, `escolta ${index}`);
    done += 1;
  }
  assert.ok(done > 0);
});

for (const key of Object.keys(snapshot)) {
  test(`instantâneo v7 ${key} permanece idêntico`, () => {
    const [floor, seed] = key.split(":");
    assert.deepEqual(forestV7Fingerprint(Number(floor), seed), snapshot[key]);
  });
}

test("canComposeNodeCreatures: catálogo filtrado que não fecha o alvo só bloqueia na v8", () => {
  const base = generate(14, "compor").find((node) => kindOf(node) === "normal" && node.creature);
  assert.ok(base);
  const node = structuredClone(base);
  node.creature = { ...node.creature, type: "humanoid", allowedCreatureIds: ["gnoll-filibusteiro"], preferAllowedVariants: false };
  assert.equal(canComposeNodeCreatures(node, profile), false);
  assert.equal(canComposeNodeCreatures({ ...node, generationVersion: 7 }, profile), true);
  // Sem a exceção, a mesma ficha fecha o alvo do nó (ND 2) em v8.
  node.creature.targetChallenge = 2;
  assert.equal(canComposeNodeCreatures(node, { ...forest11to20Profile, placementData: { placementExceptions: {}, climateMarks: {} } }), true);
});

test("v8: emboscada nunca sai nula, mesmo com muitas fichas sem marca excluídas", () => {
  const harsh = { ...forest11to20Profile, placementData: {
    placementExceptions: Object.fromEntries(["gnoll-filibusteiro", "gnoll-saqueador", "chefe-bandido", "legionario",
      "mercador-desonesto", "gnoll-capanga", "recruta-purista", "estirge", "nogg", "grifilho"].map((id) => [id, { rule: "exclude" }])),
    climateMarks: { "chefe-de-gangue": "frio", "ogro": "calor" }
  } };
  let ambushes = 0;
  for (let floor = 11; floor <= 20; floor += 1) {
    for (let index = 0; index < 10; index += 1) {
      const seed = `emboscada-${floor}-${index}`;
      const nodes = generateMapData(8, 20, forest11to20Profile, floor, createRng(seed),
        { version: 8, mapSeed: seed, placementData: harsh.placementData }).flat();
      for (const node of nodes.filter((candidate) => candidate.scene?.kind === "falseRest")) {
        ambushes += 1;
        assert.ok(resolveForestAmbush(structuredClone(node), harsh, { mapSeed: seed }), `andar ${floor} ${seed} nó ${node.id}`);
      }
    }
  }
  assert.ok(ambushes > 0);
});

// Com a ecologia, o catálogo do nó é misto (o tipo só pesa), então nenhum tipo não animal
// fecha onde outro não fecha: aqui a troca é tentada, termina e não afrouxa a regra.
test("v8: tipo que não fecha o alvo é sorteado de novo, sem afrouxar o lugar", () => {
  const base = generate(14, "troca").find((node) => kindOf(node) === "normal" && node.creature);
  // Só gnoll-filibusteiro (excluído) e uma ficha forte demais: nenhum tipo fecha o ND 2.
  const rules = { ...forest11to20Profile.creatureRules, allowedCreatureIds: ["gnoll-filibusteiro", "lagarto-de-megalon"],
    defaultTypeWeights: [{ type: "humanoid", weight: 1 }, { type: "monster", weight: 1 }], typeWeightsByTerrain: {} };
  const fixture = { ...profile, creatureRules: rules };
  const node = structuredClone(base);
  node.challenge = { ...node.challenge, creatures: 2 };
  node.creature = { ...node.creature, type: "humanoid", allowedCreatureIds: rules.allowedCreatureIds, targetChallenge: 2 };
  assert.equal(canComposeNodeCreatures(node, fixture), false);
  const seen = new Set();
  const rng = createRng("troca");
  const spy = () => { seen.add(node.creature.type); return rng(); };
  reassignUncomposableCreatureType(node, fixture, spy);
  seen.add(node.creature.type);
  assert.deepEqual([...seen].sort(), ["humanoid", "monster"]);
  assert.equal(canComposeNodeCreatures(node, fixture), false);
  // Sem a exceção, o gnoll fecha o ND 2 e o tipo fica.
  const open = structuredClone(node);
  open.creature.type = "humanoid";
  reassignUncomposableCreatureType(open, { ...fixture, placementData: { placementExceptions: {}, climateMarks: {} } }, createRng("troca"));
  assert.equal(open.creature.type, "humanoid");
  assert.equal(canComposeNodeCreatures(open, { ...fixture, placementData: { placementExceptions: {}, climateMarks: {} } }), true);
});

test("v8: quando canComposeNodeCreatures diz true, resolveNodeEncounter traz grupo não vazio", () => {
  let checked = 0;
  for (const floor of [11, 14, 17, 20]) {
    for (let index = 0; index < 3; index += 1) {
      const seed = `equivale-${floor}-${index}`;
      for (const node of generate(floor, seed)) {
        if (kindOf(node) !== "normal" || !node.creature || node.forestComposition) continue;
        if (!canComposeNodeCreatures(node, profile)) continue;
        checked += 1;
        const encounter = resolveNodeEncounter(structuredClone(node), { mapSeed: seed, profile });
        assert.ok(encounter?.items.some((item) => item.kind === "creature"), `andar ${floor} ${seed} nó ${node.id}`);
      }
    }
  }
  assert.ok(checked > 0);
});
