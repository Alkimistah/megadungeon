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
import {
  createExplorationState,
  getRecordedExplorationMinutes
} from "../src/appState.js";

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

function makeCrossingNode({ id, level = 1, hard = false, lossResource = "PV", extraMinutes = hard ? 60 : 30, loss = `3d6 ${lossResource}`, title = "Trilha Engolida", condition = "-2 em testes de Percepção", links = [] }) {
  return {
    id,
    level,
    type: "unknown",
    contentType: "scene",
    revealedLabel: title,
    investigationMinutes: 0,
    requiresCompletion: true,
    links,
    scene: {
      kind: "crossing",
      id: hard ? "cena-dura" : "cena-comum",
      title,
      description: "Descrição da travessia.",
      skill: "Sobrevivência",
      roller: "one",
      rollerLabel: "1 jogador",
      hard,
      failure: "Atraso na trilha.",
      condition,
      criticalFailure: "Perda severa.",
      lossResource,
      nd: 3,
      test: {
        dc: hard ? 23 : 21,
        nd: 3,
        extraMinutes,
        loss
      }
    }
  };
}

function makeNode({ id, level = 1, type = "normal", contentType = type, shortcut = false, resolvedEncounter = null, links = [] }) {
  return {
    id,
    level,
    type,
    contentType,
    revealedLabel: contentType === "camp" ? "Acampamento" : type,
    investigationMinutes: 0,
    requiresCompletion: true,
    shortcut,
    resolvedEncounter,
    links
  };
}

test("recordSceneOutcome sucesso não soma tempo, não cria marca e conclui o nodo", () => {
  const n2 = makeNode({ id: "L2-N1", level: 2, type: "normal" });
  const n1 = makeCrossingNode({ id: "L1-N1", level: 1, links: [n2] });
  const state = createExplorationState();
  state.setLevels([[n1], [n2]]);
  assert.equal(state.chooseRoute(n1), true);

  assert.equal(state.recordSceneOutcome(n1, "success"), true);
  assert.equal(state.getSceneOutcome(n1), "success");
  assert.equal(state.getElapsedMinutes(), 0);
  assert.equal(state.getExplorationTime().totalElapsedMinutes, 0);
  assert.deepEqual(state.getPendingMarks(), []);
  assert.equal(state.isNodeCompleted(n1), true);
  assert.equal(state.getNodeViewState(n2).active, true);
});

test("recordSceneOutcome falha em cena comum soma +30 min e cria marca nextEncounter; falha por 5+ inclui loss", () => {
  const n2 = makeCrossingNode({ id: "L2-N1", level: 2, title: "Ponte Podre", condition: "Caído no início do combate", loss: "3d6 PV" });
  const n1 = makeCrossingNode({ id: "L1-N1", level: 1, title: "Trilha Engolida", condition: "Desprevenido na 1ª rodada", links: [n2] });
  const state = createExplorationState();
  state.setLevels([[n1], [n2]]);

  assert.equal(state.chooseRoute(n1), true);
  assert.equal(state.recordSceneOutcome(n1, "failure"), true);
  assert.equal(state.getElapsedMinutes(), 30);
  assert.equal(state.getExplorationTime().totalElapsedMinutes, 30);
  assert.equal(state.getPendingMarks().length, 1);
  assert.deepEqual(
    {
      sceneTitle: state.getPendingMarks()[0].sceneTitle,
      condition: state.getPendingMarks()[0].condition,
      duration: state.getPendingMarks()[0].duration,
      loss: state.getPendingMarks()[0].loss
    },
    {
      sceneTitle: "Trilha Engolida",
      condition: "Desprevenido na 1ª rodada",
      duration: "nextEncounter",
      loss: null
    }
  );

  assert.equal(state.chooseRoute(n2), true);
  assert.equal(state.recordSceneOutcome(n2, "failure5"), true);
  assert.equal(state.getElapsedMinutes(), 60);
  assert.equal(state.getExplorationTime().totalElapsedMinutes, 60);
  assert.equal(state.getPendingMarks().length, 2);
  assert.deepEqual(
    {
      sceneTitle: state.getPendingMarks()[1].sceneTitle,
      condition: state.getPendingMarks()[1].condition,
      duration: state.getPendingMarks()[1].duration,
      loss: state.getPendingMarks()[1].loss
    },
    {
      sceneTitle: "Ponte Podre",
      condition: "Caído no início do combate",
      duration: "nextEncounter",
      loss: "3d6 PV"
    }
  );
});

test("recordSceneOutcome falha em cena dura soma +60 min e cria marca untilRest", () => {
  const n1 = makeCrossingNode({
    id: "L1-N1",
    level: 1,
    hard: true,
    lossResource: "PM",
    extraMinutes: 60,
    loss: "4d6 PM",
    title: "Clareira do Pólen Dourado",
    condition: "Enjoado até descansar"
  });
  const state = createExplorationState();
  state.setLevels([[n1]]);
  assert.equal(state.chooseRoute(n1), true);

  assert.equal(state.recordSceneOutcome(n1, "failure"), true);
  assert.equal(state.getElapsedMinutes(), 60);
  assert.equal(state.getExplorationTime().totalElapsedMinutes, 60);
  assert.equal(state.getPendingMarks().length, 1);
  assert.equal(state.getPendingMarks()[0].duration, "untilRest");
  assert.equal(state.getPendingMarks()[0].loss, null);
});

test("recordSceneOutcome no mesmo nodo devolve false e não soma tempo de novo", () => {
  const n1 = makeCrossingNode({ id: "L1-N1", level: 1 });
  const state = createExplorationState();
  state.setLevels([[n1]]);
  assert.equal(state.chooseRoute(n1), true);

  assert.equal(state.recordSceneOutcome(n1, "failure"), true);
  assert.equal(state.recordSceneOutcome(n1, "failure5"), false);
  assert.equal(state.getSceneOutcome(n1), "failure");
  assert.equal(state.getElapsedMinutes(), 30);
  assert.equal(state.getExplorationTime().totalElapsedMinutes, 30);
  assert.equal(state.getPendingMarks().length, 1);
});

test("marca nextEncounter não some ao concluir cena, tesouro ou acampamento, mas some ao concluir elite ou atalho", () => {
  const camp = makeNode({ id: "L5-N1", level: 5, type: "unknown", contentType: "camp" });
  const treasure = makeNode({ id: "L4-N1", level: 4, type: "unknown", contentType: "treasure", links: [camp] });
  const otherScene = makeCrossingNode({ id: "L3-N1", level: 3, title: "Outra Cena", links: [treasure] });
  const elite = makeNode({ id: "L6-N1", level: 6, type: "unknown", contentType: "elite" });
  camp.links = [elite];
  const n1 = makeCrossingNode({ id: "L1-N1", level: 1, links: [otherScene] });

  const state = createExplorationState();
  state.setLevels([[n1], [otherScene], [treasure], [camp], [elite]]);
  // Ajuste de levels para bater com level 1..5 sequencial
  otherScene.level = 2;
  treasure.level = 3;
  camp.level = 4;
  elite.level = 5;

  state.chooseRoute(n1);
  state.recordSceneOutcome(n1, "failure");
  assert.equal(state.getPendingMarks().length, 1);

  state.chooseRoute(otherScene);
  state.recordSceneOutcome(otherScene, "success");
  assert.equal(state.getPendingMarks().length, 1);

  state.chooseRoute(treasure);
  state.completeNode(treasure);
  assert.equal(state.getPendingMarks().length, 1);

  state.chooseRoute(camp);
  state.completeNode(camp);
  assert.equal(state.getPendingMarks().length, 1);

  state.chooseRoute(elite);
  state.completeNode(elite);
  assert.equal(state.getPendingMarks().length, 0);

  // Atalho também remove nextEncounter
  const shortcutNode = makeNode({ id: "L2-S1", level: 2, type: "unknown", contentType: "scene", shortcut: true });
  const start = makeCrossingNode({ id: "L1-S1", level: 1, links: [shortcutNode] });
  state.setLevels([[start], [shortcutNode]], { resetTime: true });
  state.chooseRoute(start);
  state.recordSceneOutcome(start, "failure");
  assert.equal(state.getPendingMarks().length, 1);
  state.chooseRoute(shortcutNode);
  state.completeNode(shortcutNode);
  assert.equal(state.getPendingMarks().length, 0);
});

test("restAtNode num acampamento remove untilRest e mantém nextEncounter", () => {
  const camp = makeNode({ id: "L3-N1", level: 3, type: "unknown", contentType: "camp" });
  const common = makeCrossingNode({ id: "L2-N1", level: 2, hard: false, links: [camp] });
  const hard = makeCrossingNode({ id: "L1-N1", level: 1, hard: true, links: [common] });

  const state = createExplorationState();
  state.setLevels([[hard], [common], [camp]]);

  state.chooseRoute(hard);
  state.recordSceneOutcome(hard, "failure");
  state.chooseRoute(common);
  state.recordSceneOutcome(common, "failure");
  assert.equal(state.getPendingMarks().length, 2);

  state.chooseRoute(camp);
  assert.equal(state.restAtNode(camp), true);
  assert.equal(state.getPendingMarks().length, 1);
  assert.equal(state.getPendingMarks()[0].duration, "nextEncounter");
});

test("setLevels mantém marcas entre andares e resetTime apaga as marcas", () => {
  const n1 = makeCrossingNode({ id: "L1-N1", level: 1 });
  const nextFloorNode = makeNode({ id: "L1-N1", level: 1, type: "normal" });

  const state = createExplorationState();
  state.setLevels([[n1]]);
  state.chooseRoute(n1);
  state.recordSceneOutcome(n1, "failure");
  assert.equal(state.getPendingMarks().length, 1);

  state.setLevels([[nextFloorNode]]);
  assert.equal(state.getPendingMarks().length, 1);
  assert.equal(state.getSceneOutcome(nextFloorNode), null);

  state.setLevels([[nextFloorNode]], { resetTime: true });
  assert.deepEqual(state.getPendingMarks(), []);
});

test("exportSessionState e importSessionState restauram desfechos e marcas via JSON", () => {
  const n2 = makeCrossingNode({ id: "L2-N1", level: 2, hard: true, title: "Pântano Tóxico", condition: "Enjoado" });
  const n1 = makeCrossingNode({ id: "L1-N1", level: 1, links: [n2] });

  const state = createExplorationState();
  state.setLevels([[n1], [n2]]);
  state.chooseRoute(n1);
  state.recordSceneOutcome(n1, "success");
  state.chooseRoute(n2);
  state.recordSceneOutcome(n2, "failure5");

  const serialized = JSON.parse(JSON.stringify(state.exportSessionState()));

  const restored = createExplorationState();
  restored.setLevels([[n1], [n2]]);
  restored.importSessionState(serialized);

  assert.equal(restored.getSceneOutcome(n1), "success");
  assert.equal(restored.getSceneOutcome(n2), "failure5");
  assert.equal(restored.getPendingMarks().length, 1);
  assert.equal(restored.getPendingMarks()[0].sceneTitle, "Pântano Tóxico");
  assert.equal(restored.getPendingMarks()[0].duration, "untilRest");
  assert.equal(restored.getPendingMarks()[0].loss, "3d6 PV");
});

test("getRecordedExplorationMinutes soma 90 min para uma falha comum e uma falha dura em sceneOutcomes", () => {
  const n1 = makeCrossingNode({ id: "L1-N1", level: 1, hard: false, extraMinutes: 30 });
  const n2 = makeCrossingNode({ id: "L2-N1", level: 2, hard: true, extraMinutes: 60 });
  const n3 = makeCrossingNode({ id: "L3-N1", level: 3, hard: false, extraMinutes: 30 });

  const minutes = getRecordedExplorationMinutes([[n1], [n2], [n3]], {
    chosenByLevel: [[1, "L1-N1"], [2, "L2-N1"], [3, "L3-N1"]],
    sceneOutcomes: [
      ["L1-N1", "failure"],
      ["L2-N1", "failure5"],
      ["L3-N1", "success"]
    ]
  });

  assert.equal(minutes, 90);
});

test("marca nextEncounter some ao concluir armadilha, chefe ou emboscada de descanso falso", () => {
  const cases = [
    makeNode({ id: "L2-T", level: 2, type: "trap" }),
    makeNode({ id: "L2-B", level: 2, type: "boss" }),
    makeNode({ id: "L2-F", level: 2, type: "unknown", contentType: "scene", resolvedEncounter: { items: [{ id: "x" }] } })
  ];
  for (const combat of cases) {
    const start = makeCrossingNode({ id: "L1-N1", level: 1, links: [combat] });
    const state = createExplorationState();
    state.setLevels([[start], [combat]], { resetTime: true });
    state.chooseRoute(start);
    state.recordSceneOutcome(start, "failure");
    assert.equal(state.getPendingMarks().length, 1, combat.id);
    state.chooseRoute(combat);
    state.completeNode(combat);
    assert.equal(state.getPendingMarks().length, 0, combat.id);
  }
});

test("export, troca de andar e import mantêm a marca pendente", () => {
  const n1 = makeCrossingNode({ id: "L1-N1", level: 1 });
  const state = createExplorationState();
  state.setLevels([[n1]], { resetTime: true });
  state.chooseRoute(n1);
  state.recordSceneOutcome(n1, "failure");

  const nextFloor = makeNode({ id: "L1-N1", level: 1, type: "normal" });
  state.setLevels([[nextFloor]]);
  const saved = JSON.parse(JSON.stringify(state.exportSessionState()));

  const restored = createExplorationState();
  restored.setLevels([[nextFloor]], { resetTime: true });
  restored.importSessionState(saved);
  assert.equal(restored.getPendingMarks().length, 1);
  assert.equal(restored.getPendingMarks()[0].duration, "nextEncounter");
});

test("setLevels com clearMarks apaga só as marcas e mantém os relógios", () => {
  const n1 = makeCrossingNode({ id: "L1-N1", level: 1 });
  const state = createExplorationState();
  state.setLevels([[n1]], { resetTime: true });
  state.chooseRoute(n1);
  state.recordSceneOutcome(n1, "failure");
  const total = state.getExplorationTime().totalElapsedMinutes;

  state.setLevels([[makeNode({ id: "L1-N1", level: 1 })]], { clearMarks: true });
  assert.deepEqual(state.getPendingMarks(), []);
  assert.equal(state.getExplorationTime().totalElapsedMinutes, total);
});
