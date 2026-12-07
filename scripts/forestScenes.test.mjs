import test from "node:test";
import assert from "node:assert/strict";
import { forest11to20Profile as profile } from "../src/floorProfiles/forest11to20.js";
import { generateMapData } from "../src/generator.js";
import { createRng } from "../src/random.js";
import {
  FOREST_UNKNOWN_REVEALS,
  FOREST_UNKNOWN_REVEALS_V10,
  FOREST_CROSSING_SCENES,
  chooseForestCrossingScene,
  getForestCrossingValues,
  isForestSceneReveal
} from "../src/forestUnknownScenes.js";

test("FOREST_CROSSING_SCENES tem 14 cenas válidas, 4 duras (uma por terreno) e 2 genéricas", () => {
  assert.equal(FOREST_CROSSING_SCENES.length, 14);
  const ids = new Set(FOREST_CROSSING_SCENES.map(s => s.id));
  assert.equal(ids.size, 14);

  const hardScenes = FOREST_CROSSING_SCENES.filter(s => s.hard);
  assert.equal(hardScenes.length, 4);
  const hardTerrains = new Set(hardScenes.flatMap(s => s.terrains ?? []));
  assert.deepEqual(hardTerrains, new Set(["Floresta", "Pântano", "Aquático", "Colinas"]));

  const genericScenes = FOREST_CROSSING_SCENES.filter(s => !s.terrains);
  assert.equal(genericScenes.length, 2);

  const requiredStrings = [
    "id", "title", "description", "skill", "roller",
    "rollerLabel", "failure", "condition", "criticalFailure", "lossResource"
  ];
  for (const scene of FOREST_CROSSING_SCENES) {
    assert.equal(typeof scene.hard, "boolean", scene.id);
    assert.ok(["one", "each"].includes(scene.roller), scene.id);
    assert.ok(["PV", "PM"].includes(scene.lossResource), scene.id);
    for (const field of requiredStrings) {
      assert.equal(typeof scene[field], "string", `${scene.id}.${field}`);
      assert.ok(scene[field].length > 0, `${scene.id}.${field} vazio`);
    }
  }
});

test("FOREST_UNKNOWN_REVEALS_V10 substitui Obstáculo/Exploração/Descoberta por Travessia (35) e isForestSceneReveal reconhece Travessia", () => {
  assert.deepEqual(
    FOREST_UNKNOWN_REVEALS_V10.map(entry => [entry.label, entry.weight]),
    [
      ["Encontro normal", 25],
      ["Encontro elite", 10],
      ["Armadilha", 10],
      ["Travessia", 35],
      ["Tesouro", 6],
      ["Acampamento", 8],
      ["Descanso falso", 6]
    ]
  );
  assert.equal(FOREST_UNKNOWN_REVEALS.reduce((sum, e) => sum + e.weight, 0), 100);
  assert.equal(FOREST_UNKNOWN_REVEALS_V10.reduce((sum, e) => sum + e.weight, 0), 100);
  assert.equal(isForestSceneReveal("Travessia"), true);
});

test("getForestCrossingValues calcula dc, nd, extraMinutes e loss por andar e dificuldade", () => {
  const trilha = FOREST_CROSSING_SCENES.find(s => s.id === "trilha-engolida");
  const polen = FOREST_CROSSING_SCENES.find(s => s.id === "clareira-do-polen-dourado");

  assert.deepEqual(getForestCrossingValues(trilha, 15, profile), {
    dc: 21,
    nd: 3,
    extraMinutes: 30,
    loss: "3d6 PV"
  });
  assert.deepEqual(getForestCrossingValues(polen, 15, profile), {
    dc: 23,
    nd: 4,
    extraMinutes: 60,
    loss: "4d6 PM"
  });
  assert.deepEqual(getForestCrossingValues(trilha, 11, profile), {
    dc: 20,
    nd: 1,
    extraMinutes: 30,
    loss: "1d6 PV"
  });
  assert.deepEqual(getForestCrossingValues(trilha, 19, profile), {
    dc: 23,
    nd: 5,
    extraMinutes: 30,
    loss: "5d6 PV"
  });
});

test("chooseForestCrossingScene respeita terreno (terreno + genéricas) e remove terrains do objeto", () => {
  const swampAllowed = new Set(
    FOREST_CROSSING_SCENES.filter(s => !s.terrains || s.terrains.includes("Pântano")).map(s => s.id)
  );
  const genericIds = new Set(
    FOREST_CROSSING_SCENES.filter(s => !s.terrains).map(s => s.id)
  );

  const seenSwamp = new Set();
  for (let i = 0; i < 60; i++) {
    const picked = chooseForestCrossingScene({ terrain: { name: "Pântano" } }, createRng(`pantano-${i}`));
    assert.equal(Object.hasOwn(picked, "terrains"), false);
    assert.ok(swampAllowed.has(picked.id), `inesperada para Pântano: ${picked.id}`);
    seenSwamp.add(picked.id);
  }
  assert.ok(seenSwamp.size >= 4);

  const seenPlain = new Set();
  for (let i = 0; i < 30; i++) {
    const picked = chooseForestCrossingScene({ terrain: { name: "Planície aberta" } }, createRng(`planicie-${i}`));
    assert.equal(Object.hasOwn(picked, "terrains"), false);
    assert.ok(genericIds.has(picked.id), `inesperada para Planície aberta: ${picked.id}`);
    seenPlain.add(picked.id);
  }
  assert.deepEqual(seenPlain, genericIds);
});

test("geração 10 em 300 seeds não gera Obstáculo/Exploração/Descoberta e preenche Travessia com test e nd", () => {
  const floors = profile.floors;
  let crossingCount = 0;
  let falseRestCount = 0;

  for (let i = 0; i < 300; i++) {
    const floor = floors[i % floors.length];
    const mapSeed = `crossing-v10-${i}`;
    const levels = generateMapData(
      profile.recommendations.encountersByFloor[floor],
      profile.recommendations.baseDcByFloor[floor],
      profile,
      floor,
      createRng(mapSeed),
      { version: 10, mapSeed }
    );

    for (const node of levels.flat()) {
      assert.ok(!["Exploração", "Descoberta", "Obstáculo"].includes(node.revealedLabel), `${mapSeed} revelou ${node.revealedLabel}`);
      if (node.scene) {
        assert.ok(!["obstacle", "exploration", "discovery"].includes(node.scene.kind), `${mapSeed} kind ${node.scene.kind}`);
        if (node.scene.kind === "crossing") {
          crossingCount++;
          assert.equal(node.contentType, "scene");
          assert.equal(node.revealedLabel, node.scene.title);
          const source = FOREST_CROSSING_SCENES.find(s => s.id === node.scene.id);
          assert.ok(source, `id desconhecido: ${node.scene.id}`);
          const expected = getForestCrossingValues(source, floor, profile);
          assert.deepEqual(node.scene.test, expected);
          assert.equal(node.scene.nd, expected.nd);
        } else if (node.scene.kind === "falseRest") {
          falseRestCount++;
        }
      }
    }
  }

  assert.ok(crossingCount > 50, `poucas travessias: ${crossingCount}`);
  assert.ok(falseRestCount > 0, "descanso falso deve continuar aparecendo");
});

test("na mesma seed, geração 10 mantém os rótulos de v9 exceto Obstáculo/Exploração/Descoberta que viram Travessia", () => {
  let converted = 0;
  let preserved = 0;
  const legacyKinds = new Set(["obstacle", "exploration", "discovery"]);

  for (let i = 0; i < 40; i++) {
    const floor = profile.floors[i % profile.floors.length];
    const depth = profile.recommendations.encountersByFloor[floor];
    const dc = profile.recommendations.baseDcByFloor[floor];
    const mapSeed = `v9-vs-v10-${i}`;

    const levels9 = generateMapData(depth, dc, profile, floor, createRng(mapSeed), { version: 9, mapSeed });
    const levels10 = generateMapData(depth, dc, profile, floor, createRng(mapSeed), { version: 10, mapSeed });

    const nodes9 = levels9.flat();
    const nodes10 = levels10.flat();
    assert.equal(nodes10.length, nodes9.length);

    for (let idx = 0; idx < nodes9.length; idx++) {
      const n9 = nodes9[idx];
      const n10 = nodes10[idx];
      assert.equal(n10.type, n9.type);
      assert.equal(n10.contentType, n9.contentType);
      if (legacyKinds.has(n9.scene?.kind)) {
        converted++;
        assert.equal(n10.scene?.kind, "crossing");
      } else {
        preserved++;
        assert.equal(n10.revealedLabel, n9.revealedLabel);
        assert.equal(n10.scene?.kind, n9.scene?.kind);
      }
    }
  }

  assert.ok(converted > 10);
  assert.ok(preserved > 100);
});

test("geração 9 continua sorteando as cenas antigas", () => {
  const seenKinds = new Set();
  for (let i = 0; i < 50; i++) {
    const floor = 14;
    const mapSeed = `legacy-v9-${i}`;
    const levels = generateMapData(
      profile.recommendations.encountersByFloor[floor],
      profile.recommendations.baseDcByFloor[floor],
      profile,
      floor,
      createRng(mapSeed),
      { version: 9, mapSeed }
    );
    for (const node of levels.flat()) {
      if (node.scene) seenKinds.add(node.scene.kind);
    }
  }
  assert.equal(seenKinds.has("crossing"), false);
  assert.ok(seenKinds.has("obstacle") || seenKinds.has("exploration") || seenKinds.has("discovery"));
});
