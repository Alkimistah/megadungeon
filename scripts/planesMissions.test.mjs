import assert from "node:assert/strict";
import test from "node:test";

import { MISSION_CATEGORIES } from "../src/missions/missionTables.js";
import { PLANE_DOORS } from "../src/planes/planesContent.js";
import { describePlaneMission, getMissionOffers, getPlaneMissions } from "../src/planes/planesMissions.js";
import { createPlanesState } from "../src/planes/planesState.js";

// Perícias do Tormenta20 (Livro Básico, cap. 2).
const SKILLS = new Set(["Acrobacia", "Adestramento", "Atletismo", "Atuação", "Cavalgar", "Conhecimento", "Cura",
  "Diplomacia", "Enganação", "Fortitude", "Furtividade", "Guerra", "Iniciativa", "Intimidação", "Intuição",
  "Investigação", "Jogatina", "Ladinagem", "Luta", "Misticismo", "Nobreza", "Ofício", "Percepção", "Pilotagem",
  "Pontaria", "Reflexos", "Religião", "Sobrevivência", "Vontade"]);

// Semente cujo quadro tem, para o plano, um pedido do tipo e do andar pedidos.
function findSeed(planeId, { risky = false, step = 1 } = {}) {
  for (let i = 0; ; i += 1) {
    const offer = getMissionOffers({ seed: `missoes-${i}`, floor: 31 }).find((entry) => entry.planeId === planeId);
    if (offer.risky === risky && offer.step === step) return `missoes-${i}`;
  }
}

function crossDoor({ planeId = "fogo", floor = 31, others = [], ...wanted } = {}) {
  const seed = findSeed(planeId, wanted);
  const state = createPlanesState();
  state.initialize({ seed, partySize: 6 });
  state.initialize({}, { ...state.exportSessionState(), floor });
  assert.equal(state.acceptMissions([planeId, ...others]), true);
  assert.equal(state.enterPlane(planeId), true);
  return { state, seed };
}

const getMissionEvent = (state) => state.getSnapshot().events.find(({ kind }) => kind === "mission");

function finishFloor(state) {
  for (const { id, optional } of state.getSnapshot().events) {
    if (optional) continue;
    state.send([state.getSnapshot().characters.find(({ status }) => status === "free").id], id);
    state.startEvent(id);
    let event = state.getSnapshot().events.find((entry) => entry.id === id);
    if (event.kind === "suspicious") {
      state.resolveSuspicious(id, true);
      event = state.getSnapshot().events.find((entry) => entry.id === id);
    }
    if (event.status === "done") continue;
    if (event.kind === "challenge") {
      event.challenge.progress.rows.forEach((_, row) => state.setChallengeMark(id, row, "success"));
      state.finishChallenge(id);
    } else {
      state.resolveCombat(id, true);
    }
  }
}

function descend(state) {
  finishFloor(state);
  state.endDay();
  assert.equal(state.descend(), true);
}

test("conteúdo: seis pedidos por plano, três comuns e três arriscados", () => {
  for (const { id: planeId } of PLANE_DOORS) {
    const missions = getPlaneMissions(planeId);
    assert.equal(missions.length, 6, planeId);
    assert.equal(missions.filter(({ risky }) => risky).length, 3, planeId);
    assert.equal(new Set(missions.map(({ id }) => id)).size, 6, planeId);
    for (const mission of missions) {
      assert.ok(MISSION_CATEGORIES[mission.category], mission.title);
      // Só um personagem vai: nada de combate.
      assert.ok(!["extermination", "specialHunt"].includes(mission.category), mission.title);
      assert.equal(new Set(mission.skills).size, 2, mission.title);
      assert.ok(mission.skills.every((skill) => SKILLS.has(skill)), mission.title);
      assert.ok(mission.text.length <= 190 && mission.proof.endsWith("."), mission.title);
    }
  }
  // "Nada se esconde": no Plano da Luz, nenhum pedido depende de se esconder.
  assert.ok(getPlaneMissions("luz").every(({ skills }) => !skills.includes("Furtividade")));
});

test("quadro: um pedido por plano, metade arriscada, metade no 1º andar, e tudo aparece", () => {
  const seen = new Set();
  for (let i = 0; i < 400; i += 1) {
    const offers = getMissionOffers({ seed: `quadro-${i}`, floor: 31 });
    assert.deepEqual(offers.map(({ planeId }) => planeId), PLANE_DOORS.map(({ id }) => id));
    assert.equal(offers.filter(({ risky }) => risky).length, 3);
    assert.equal(offers.filter(({ step }) => step === 1).length, 3);
    assert.ok(offers.every(({ step }) => step === 1 || step === 3));
    assert.deepEqual(offers, getMissionOffers({ seed: `quadro-${i}`, floor: 31 }));
    offers.forEach(({ planeId, id, step }) => seen.add(`${planeId}:${id}:${step}`));
  }
  assert.equal(seen.size, 36 * 2);
});

test("CD e prêmio: faixa no quadro, valor do andar depois da porta", () => {
  const read = (missionId, place) => {
    const { dc, payout } = describePlaneMission({ planeId: "fogo", missionId, step: 1, ...place });
    return [dc, payout];
  };
  assert.deepEqual([31, 36, 41, 46].map((floor) => read("obsidiana", { floor })),
    [[[24], [1035]], [[25], [1380]], [[26], [1840]], [[27], [2300]]]);
  assert.deepEqual([31, 36, 41, 46].map((floor) => read("ovos", { floor })),
    [[[24], [1552]], [[25], [2070]], [[26], [2760]], [[27], [3450]]]);
  assert.deepEqual(read("obsidiana", { fromFloor: 31 }), [[24, 27], [1035, 2300]]);
  assert.deepEqual(read("obsidiana", { fromFloor: 46 }), [[27], [2300]]);
});

test("aceitar: uma vez só, até três, e nunca mais do que os planos que restam", () => {
  const state = createPlanesState();
  state.initialize({ seed: "aceitar", partySize: 6 });
  const before = state.exportSessionState();
  for (const wrong of [["gelo"], ["fogo", "fogo"], ["fogo", "agua", "terra", "ar"], "fogo"]) {
    assert.equal(state.acceptMissions(wrong), false);
  }
  assert.deepEqual(state.exportSessionState(), before);
  assert.equal(state.acceptMissions(["fogo", "agua", "luz"]), true);
  assert.deepEqual(state.getMissions().map(({ planeId, status }) => [planeId, status]),
    [["fogo", "open"], ["agua", "open"], ["luz", "open"]]);
  assert.equal(state.getMissionBoard().offers.length, 0);
  assert.equal(state.acceptMissions(["terra"]), false);

  for (const [floor, limit] of [[31, 3], [36, 3], [41, 2], [46, 1]]) {
    state.initialize({}, { ...before, floor });
    assert.equal(state.getMissionBoard().limit, limit);
  }
});

test("a missão não mexe nos eventos nem nos fenômenos do andar", () => {
  const { state, seed } = crossDoor();
  const plain = createPlanesState();
  plain.initialize({ seed, partySize: 6 });
  assert.equal(plain.enterPlane("fogo"), true);
  assert.equal(getMissionEvent(plain), undefined);
  assert.equal(plain.getMissionBoard().offers.length, 0);
  assert.deepEqual(state.getSnapshot().events.filter(({ kind }) => kind !== "mission"), plain.getSnapshot().events);
  assert.deepEqual(state.getSnapshot().phenomena, plain.getSnapshot().phenomena);
  assert.equal(state.getSnapshot().remaining, plain.getSnapshot().remaining);
});

test("cumprir: um personagem, que fica exausto; o andar não depende dela", () => {
  const { state } = crossDoor({ others: ["agua"] });
  const { id } = getMissionEvent(state);
  assert.equal(state.send(["azul", "cinza"], id), false);
  assert.equal(state.send(["azul"], id), true);
  assert.equal(state.send(["cinza"], id), true);
  assert.deepEqual(getMissionEvent(state).sent, ["cinza"]);
  assert.equal(state.getSnapshot().characters.find((c) => c.id === "azul").status, "free");
  assert.equal(state.resolveMission(id, true), false);
  assert.equal(state.startEvent(id), true);
  assert.equal(state.resolveMission(id, true), true);
  assert.equal(getMissionEvent(state).status, "done");
  assert.equal(state.getSnapshot().characters.find((c) => c.id === "cinza").status, "exhausted");
  assert.equal(state.resolveMission(id, true), false);
  assert.deepEqual(state.getMissions().map(({ planeId, floor, status }) => [planeId, floor, status]),
    [["fogo", 31, "done"], ["agua", null, "open"]]);
});

test("falhar: a comum só gasta o dia; a arriscada sobe a pressão até Extrema; as duas continuam no andar", () => {
  for (const risky of [false, true]) {
    const { state } = crossDoor({ risky });
    for (let day = 0; day < 6; day += 1) {
      const { id } = getMissionEvent(state);
      const { pressure } = state.getSnapshot();
      state.send(["azul"], id);
      state.startEvent(id);
      assert.equal(state.resolveMission(id, false), true);
      assert.equal(state.getSnapshot().pressure, risky ? Math.min(4, pressure + 1) : pressure);
      assert.equal(getMissionEvent(state).status, "open");
      assert.deepEqual(getMissionEvent(state).sent, []);
      state.endDay();
    }
  }
});

test("andares: só no andar do pedido; sem cumprir, ou sem ir ao plano, fica para trás", () => {
  for (const step of [1, 3]) {
    const { state } = crossDoor({ planeId: "luz", floor: 46, step });
    const seen = [];
    while (state.getSnapshot().step < 5) {
      seen.push(Boolean(getMissionEvent(state)));
      descend(state);
    }
    assert.deepEqual(seen, [step === 1, false, step === 3, false]);
    assert.equal(state.getMissions()[0].status, "missed");
  }

  const { state } = crossDoor({ planeId: "luz", floor: 46, others: [] });
  const saved = state.exportSessionState();
  saved.missions.push({ planeId: "fogo", missionId: "ovos", step: 1, floor: null, done: false });
  state.initialize({}, saved);
  while (state.getSnapshot().step < 5) descend(state);
  finishFloor(state);
  assert.deepEqual([state.getSnapshot().floor, ...state.getMissions().map(({ status }) => status)], [51, "missed", "missed"]);
});

test("salvamento: ida e volta em cada ponto, sessão antiga sem missões e conteúdo estragado", () => {
  const { state } = crossDoor({ others: ["agua", "ar"] });
  const { id } = getMissionEvent(state);
  const roundTrip = () => {
    const saved = JSON.parse(JSON.stringify(state.exportSessionState()));
    const restored = createPlanesState();
    restored.initialize({}, saved);
    assert.deepEqual(restored.getSnapshot(), state.getSnapshot());
    assert.deepEqual(restored.getMissions(), state.getMissions());
    return saved;
  };
  roundTrip();
  state.send(["azul"], id);
  state.startEvent(id);
  const started = roundTrip();
  const refuses = (change) => {
    const broken = structuredClone(started);
    change(broken, broken.events.find(({ kind }) => kind === "mission"));
    assert.throws(() => createPlanesState().initialize({}, broken));
  };
  refuses((saved) => { delete saved.missions; });
  refuses((saved) => { saved.missions[0].missionId = "constructor"; });
  refuses((saved) => { saved.missions[0].planeId = "constructor"; });
  refuses((saved) => { saved.missions[0].floor = 32; });
  refuses((saved) => { saved.missions[1].planeId = "fogo"; });
  refuses((saved) => { saved.missions[0].done = true; });
  refuses((saved) => { saved.missions[1].done = true; });
  refuses((saved) => { saved.missions[0].floor = null; });
  refuses((saved) => { saved.missions[0].floor = 36; });
  refuses((saved) => { saved.missions = null; });
  refuses((saved, event) => { event.sent = ["azul", "cinza"]; });
  refuses((saved, event) => { delete event.optional; });
  state.resolveMission(id, true);
  roundTrip();

  const old = createPlanesState();
  old.initialize({ seed: "antiga", partySize: 6 });
  old.enterPlane("agua");
  const saved = old.exportSessionState();
  delete saved.missions;
  const restored = createPlanesState();
  restored.initialize({}, saved);
  assert.deepEqual(restored.getMissions(), []);
  assert.equal(restored.getMissionBoard().offers.length, 0);
  assert.deepEqual(restored.getSnapshot(), old.getSnapshot());
});
