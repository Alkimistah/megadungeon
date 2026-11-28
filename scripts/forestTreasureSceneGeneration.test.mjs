import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import test from "node:test";
import { updateForestChallengeTotal } from "../src/challenge.js";
import { forest11to20Profile as profile } from "../src/floorProfiles/forest11to20.js";
import { generateMapData } from "../src/generator.js";
import { createRng } from "../src/random.js";
import { trapCatalog } from "../src/traps.js";
import { pickClimateName } from "../src/forestTreasureScene.js";

const snapshot = JSON.parse(readFileSync(new URL("./fixtures/forestV6Snapshot.json", import.meta.url), "utf8"));

const allTags = [...new Set(trapCatalog.flatMap((trap) => trap.tags ?? []))];
const generic = [
  { id: "t-teste", format: "test", terrain: null, features: [], description: "d", successes: 2, failure: "f",
    steps: [{ skills: ["Atletismo"], text: "a" }, { skills: ["Percepção"], text: "b" }] },
  { id: "t-armadilha", format: "trap", terrain: null, features: [], description: "d", trapPlacement: "p", excludedTrapTags: [] },
  { id: "t-livre", format: "free", terrain: null, features: [], description: "d" },
];
const treasureSceneData = { scenes: generic, climateNotes: [] };
const noTrapData = {
  scenes: [generic[0], { ...generic[1], id: "t-sem-armadilha", excludedTrapTags: allTags }],
  climateNotes: [],
};

function band(floor) {
  return profile.challengeRules.floorBands.find((entry) => entry.floors.includes(floor)).byType;
}

function generate(floor, seed, options = {}) {
  return generateMapData(8, 20, profile, floor, createRng(seed), { mapSeed: seed, ...options }).flat();
}

const kindOf = (node) => node.contentType ?? node.type;

test("todo nó de tesouro v7 recebe cena e nenhum outro tipo recebe", () => {
  for (let floor = 11; floor <= 20; floor += 1) {
    for (let index = 0; index < 10; index += 1) {
      const nodes = generate(floor, `ts-${floor}-${index}`, { version: 7, treasureSceneData });
      for (const node of nodes) {
        if (kindOf(node) === "treasure") {
          assert.ok(node.treasureScene, `andar ${floor} nó ${node.id} sem cena`);
          assert.equal(node.treasureScene.dc, 20);
          assert.equal(node.treasureScene.treasureChallenge, band(floor).treasure);
        } else {
          assert.equal(node.treasureScene, undefined);
        }
      }
    }
  }
});

test("cena com armadilha grava a parcela, o rótulo e o total", () => {
  let withTrap = 0;
  for (let floor = 11; floor <= 20; floor += 1) {
    for (let index = 0; index < 10; index += 1) {
      const nodes = generate(floor, `ts-${floor}-${index}`, { version: 7, treasureSceneData });
      for (const node of nodes.filter((item) => kindOf(item) === "treasure")) {
        const scene = node.treasureScene;
        if (scene.trap) {
          withTrap += 1;
          assert.equal(node.challenge.trap, scene.trap.challengeRating);
          assert.ok(scene.trap.challengeRating <= profile.trapRules.normalV5.maximumChallenge(band(floor).normal));
          assert.equal(scene.trap.mode, "standalone");
          assert.ok(!node.trap);
          assert.match(node.challenge.encounterBudgetLabel, /^ND .+ em armadilha$/);
          assert.equal(node.challenge.creatures, 0);
          const copy = structuredClone(node);
          updateForestChallengeTotal(copy, profile.challengeRules);
          assert.equal(node.challenge.total, copy.challenge.total);
          assert.ok(node.challenge.total >= node.challenge.environment);
        } else {
          assert.equal(node.challenge.trap, 0);
          assert.equal(node.challenge.creatures, 0);
        }
      }
    }
  }
  assert.ok(withTrap > 0);
});

test("quando nenhuma armadilha serve, a cena cai para outro formato", () => {
  let treasures = 0;
  for (let floor = 11; floor <= 20; floor += 1) {
    for (let index = 0; index < 6; index += 1) {
      const nodes = generate(floor, `ns-${floor}-${index}`, { version: 7, treasureSceneData: noTrapData });
      for (const node of nodes.filter((item) => kindOf(item) === "treasure")) {
        treasures += 1;
        assert.notEqual(node.treasureScene.format, "trap");
        assert.equal(node.treasureScene.trap, null);
        assert.equal(node.challenge.trap, 0);
      }
    }
  }
  assert.ok(treasures > 0);
});

test("acampamento v7 não recebe cena e mantém as parcelas zeradas", () => {
  let camps = 0;
  for (let index = 0; index < 30; index += 1) {
    for (const node of generate(14, `camp-${index}`, { version: 7, treasureSceneData })) {
      if (kindOf(node) !== "camp") continue;
      camps += 1;
      assert.equal(node.treasureScene, undefined);
      assert.equal(node.challenge.creatures, 0);
      assert.equal(node.challenge.trap, 0);
    }
  }
  assert.ok(camps > 0);
});

test("sem dados de cena, nó v7 não recebe cena", () => {
  const empty = { scenes: [], climateNotes: [] };
  for (const node of generate(14, "vazio", { version: 7, treasureSceneData: empty })) assert.equal(node.treasureScene, undefined);
});

const sha = (node) => createHash("sha1").update(JSON.stringify(node)).digest("hex");

for (const [key, saved] of Object.entries(snapshot)) {
  const [floor, seed] = [Number(key.split(":")[0]), key.split(":")[1]];

  test(`instantâneo v6 ${key} permanece idêntico`, () => {
    const nodes = generate(floor, seed, { version: 6 });
    assert.deepEqual(Object.fromEntries(nodes.map((node) => [node.id, sha(node)])), saved.hashes);
  });

  test(`v7 ${key} difere do v6 só em cena e parcelas do tesouro com armadilha`, () => {
    const nodes = generate(floor, seed, { version: 7, treasureSceneData });
    // links guardam cópias dos nós vizinhos: normaliza em todos os níveis.
    const normalize = (value) => {
      if (Array.isArray(value)) return value.forEach(normalize);
      if (value === null || typeof value !== "object") return;
      if (value.treasureScene) {
        const old = saved.treasure[value.id];
        if (value.treasureScene.trap) {
          for (const field of Object.keys(value.challenge)) {
            if (!["trap", "encounterBudgetLabel", "total"].includes(field)) {
              assert.deepEqual(value.challenge[field], old.challenge[field], `challenge.${field}`);
            }
          }
          value.challenge = old.challenge;
        }
        delete value.treasureScene;
      }
      if (value.generationVersion !== undefined) value.generationVersion = 6;
      Object.values(value).forEach(normalize);
    };
    const hashes = {};
    for (const node of nodes) {
      const copy = JSON.parse(JSON.stringify(node));
      assert.equal(Boolean(copy.treasureScene), kindOf(node) === "treasure");
      normalize(copy);
      hashes[node.id] = sha(copy);
    }
    assert.deepEqual(hashes, saved.hashes);
  });
}

test("nó com clima não normal recebe frase de clima na v7", () => {
  const families = ["chuva", "vento", "frio", "calor", "neblina", "granizo"];
  const climateNotes = families.map((family) => ({ id: `n-${family}`, family, text: family }));
  let withClimate = 0;
  let withNote = 0;
  for (let floor = 11; floor <= 20; floor += 1) {
    for (let index = 0; index < 10; index += 1) {
      const nodes = generate(floor, `ts-${floor}-${index}`, { version: 7, treasureSceneData: { scenes: generic, climateNotes } });
      for (const node of nodes.filter((item) => kindOf(item) === "treasure")) {
        const names = node.environment.climate.map((climate) => climate.name);
        const expected = pickClimateName(names);
        if (expected) withClimate += 1;
        assert.equal(Boolean(node.treasureScene.climateNoteId), Boolean(expected), names.join(","));
        if (node.treasureScene.climateNoteId) withNote += 1;
      }
    }
  }
  assert.ok(withClimate > 0 && withNote === withClimate);
});

test("com os dados reais, ao menos um nó com clima não normal recebe climateNoteId", () => {
  let found = 0;
  for (let floor = 11; floor <= 20; floor += 1) {
    for (let index = 0; index < 20; index += 1) {
      const nodes = generate(floor, `real-${floor}-${index}`, { version: 7 });
      for (const node of nodes.filter((item) => kindOf(item) === "treasure")) {
        if (pickClimateName(node.environment.climate.map((climate) => climate.name)) && node.treasureScene.climateNoteId) found += 1;
      }
    }
  }
  assert.ok(found > 0);
});
