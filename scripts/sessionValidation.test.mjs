import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import { createArchipelagoState } from "../src/archipelagoState.js";
import { createExplorationState } from "../src/appState.js";
import { escapeHtml } from "../src/escapeHtml.js";
import { createExtendedExplorationState } from "../src/extendedExplorationState.js";
import { archipelago21to30Profile } from "../src/floorProfiles/archipelago21to30.js";
import { dungeon1to10Profile } from "../src/floorProfiles/dungeon1to10.js";
import { forest11to20Profile } from "../src/floorProfiles/forest11to20.js";
import { planes31to50Profile } from "../src/floorProfiles/planes31to50.js";
import { prepareForestExpedition, serializeForestExpedition } from "../src/forestExpedition.js";
import { createPlanesState } from "../src/planes/planesState.js";
import { createRng } from "../src/random.js";
import { decodeSessionCode, encodeSessionCode } from "../src/sessionCode.js";
import { validateSession } from "../src/sessionValidation.js";

const PROFILES = [dungeon1to10Profile, forest11to20Profile, archipelago21to30Profile, planes31to50Profile];
const validate = (session) => validateSession(session, PROFILES);
const roundTrip = (session) => decodeSessionCode(encodeSessionCode(session));

function extendedSession() {
  const state = createExtendedExplorationState(dungeon1to10Profile, createRng("sessao"));
  state.initialize(dungeon1to10Profile, 3, createRng("sessao"));
  for (let index = 0; index < 3; index += 1) state.applyOutcome("failure");
  return { v: 1, mode: dungeon1to10Profile.mode, profile: dungeon1to10Profile.id, floor: 3, mapSeed: "sessao", extendedState: state.exportSessionState() };
}

function archipelagoSession() {
  const state = createArchipelagoState(archipelago21to30Profile, createRng("sessao"));
  state.exploreIsland(21, { mapSeed: "sessao" });
  return { v: 1, mode: "archipelago", profile: archipelago21to30Profile.id, floor: 21, mapSeed: "sessao", archipelagoState: state.exportSessionState() };
}

function forestSession() {
  const expedition = prepareForestExpedition({ seed: "sessao", profile: forest11to20Profile, startFloor: 19, missions: [] });
  const entry = expedition.floors[0];
  const state = createExplorationState();
  state.setLevels(entry.levels);
  state.chooseRoute(entry.levels[0][0]);
  return {
    v: 1, mode: "node-map", profile: forest11to20Profile.id, floor: 19, depth: entry.depth, baseDc: entry.baseDc,
    mapSeed: "sessao", state: state.exportSessionState(), forestExpedition: serializeForestExpedition(expedition)
  };
}

function planesSession(floor) {
  const state = createPlanesState();
  state.initialize({ seed: "sessao", party: 4 });
  return { v: 1, mode: "planes", profile: planes31to50Profile.id, floor, mapSeed: "sessao", planesState: state.exportSessionState() };
}

test("sessões geradas pelo app são aceitas depois de exportar e importar", () => {
  for (const session of [extendedSession(), archipelagoSession(), forestSession(), planesSession(31)]) {
    assert.equal(validate(roundTrip(session)).id, session.profile);
  }
});

test("o salão depois do andar 50 continua válido", () => {
  assert.equal(validate(planesSession(51)).id, planes31to50Profile.id);
  assert.throws(() => validate(planesSession(52)), /floor/);
});

test("sessões antigas do Arquipélago continuam aceitas", () => {
  const names = ["algas", "cemiterio", "elemental", "iceberg", "naufragos", "nevoa", "ruinas", "sagrada", "sal-e-ossos", "viva"];
  for (const name of names) {
    const saves = JSON.parse(readFileSync(new URL(`./fixtures/archipelago-sessao-antes-${name}.json`, import.meta.url), "utf8"));
    for (const archipelagoState of Object.values(saves)) {
      assert.doesNotThrow(() => validate({ ...archipelagoSession(), archipelagoState }), name);
    }
  }
  for (const name of ["elemental", "iceberg", "sal-e-ossos", "viva"]) {
    const { save } = JSON.parse(readFileSync(new URL(`./fixtures/archipelago-sessao-${name}-generico.json`, import.meta.url), "utf8"));
    assert.doesNotThrow(() => validate({ ...archipelagoSession(), archipelagoState: save }), name);
  }
});

test("sessão sem os campos opcionais é aceita", () => {
  assert.doesNotThrow(() => validate({ v: 1, profile: dungeon1to10Profile.id, floor: 1, mapSeed: "a" }));
  assert.doesNotThrow(() => validate({ v: 1, profile: forest11to20Profile.id, floor: 11, depth: 6, baseDc: 15, mapSeed: "a" }));
});

test("conteúdo inválido é recusado antes de tocar no estado", () => {
  const extended = extendedSession();
  const archipelago = archipelagoSession();
  const forest = forestSession();
  const { 25: removed, ...missingIsland } = archipelago.archipelagoState.islands;
  const invalid = {
    "não é objeto": null,
    "lista": [],
    "versão desconhecida": { ...extended, v: 2 },
    "faixa desconhecida": { ...extended, profile: "outra" },
    "andar inexistente": { ...extended, floor: 999 },
    "andar como texto": { ...extended, floor: "3" },
    "sem seed": { ...extended, mapSeed: "" },
    "missões inválidas": { ...extended, missions: { selected: ["x"] } },
    "andar interno inexistente": { ...extended, extendedState: { floor: 999 } },
    "fase desconhecida": { ...extended, extendedState: { phase: "lixo" } },
    "sucessos como texto": { ...extended, extendedState: { successes: "abc" } },
    "ilhas vazias": { ...archipelago, archipelagoState: { islands: {} } },
    "ilha faltando": { ...archipelago, archipelagoState: { islands: missingIsland } },
    "registro como texto": { ...archipelago, archipelagoState: { log: "x" } },
    "profundidade enorme": { ...forest, depth: 9999 },
    "rotas malformadas": { ...forest, state: { chosenByLevel: [1] } }
  };
  for (const [name, session] of Object.entries(invalid)) {
    assert.throws(() => validate(session), /Sessão incompatível/, name);
  }
});

// O que a conferência de campos não vê só aparecia ao restaurar, com parte do app já mudada.
test("conteúdo que não dá para restaurar também é recusado, nas quatro faixas", () => {
  const change = (session, edit) => {
    const copy = structuredClone(session);
    edit(copy);
    return copy;
  };
  const broken = {
    "Masmorra: resultado sem encontro": change(extendedSession(), ({ extendedState }) => { extendedState.currentResults = [{ encounterNode: "x" }]; }),
    "Masmorra: encontro sem lista de criaturas": change(extendedSession(), ({ extendedState }) => { extendedState.currentResults = [{ encounterNode: { resolvedEncounter: { items: "x" } } }]; }),
    "Floresta: encontro sem lista de criaturas": change(forestSession(), (session) => { session.state = { ...session.state, resolvedEncounters: [["a", { items: "x" }]] }; }),
    "Masmorra: efeitos sem lista": change(extendedSession(), ({ extendedState }) => { extendedState.currentResults = [{ sceneEffects: 7 }]; }),
    "Floresta: expedição vazia": change(forestSession(), (session) => { session.forestExpedition = {}; }),
    "Floresta: andar salvo fora da expedição": change(forestSession(), ({ forestExpedition }) => { forestExpedition.floors.shift(); }),
    "Floresta: ligação para nodo inexistente": change(forestSession(), ({ forestExpedition }) => { forestExpedition.floors[0].levels[0][0].links = ["nada"]; }),
    "Arquipélago: setor sem formato": change(archipelagoSession(), ({ archipelagoState }) => { archipelagoState.islands[21].objectives[0].variant = "x"; }),
    "Arquipélago: resultados sem lista": change(archipelagoSession(), ({ archipelagoState }) => { archipelagoState.activeExploration.resolvedObjectiveIds = 7; }),
    "Planos: estado vazio": change(planesSession(31), (session) => { session.planesState = {}; }),
    "Planos: grupo ausente": change(planesSession(31), ({ planesState }) => { delete planesState.characters; })
  };
  for (const [name, session] of Object.entries(broken)) {
    assert.throws(() => validate(session), /Sessão incompatível/, name);
  }
});

// O mapa só é desenhado depois da restauração: um nível malformado precisa ser recusado antes, em qualquer andar.
test("níveis malformados da Floresta são recusados, mesmo em um andar futuro", () => {
  const damage = {
    "sem níveis": (entry) => { entry.levels = []; },
    "nível vazio": (entry) => { entry.levels.push([]); },
    "nodos soltos no lugar dos níveis": (entry) => { entry.levels = [entry.levels[0], ...entry.levels.slice(1).flat()]; },
    "níveis fora de ordem": (entry) => { entry.levels.reverse(); },
    "nodo sem id": (entry) => { delete entry.levels[0][0].id; },
    "coluna ausente": (entry) => { delete entry.levels[1][0].column; },
    "coluna como texto": (entry) => { entry.levels[1][0].column = "x"; },
    "tipo ausente": (entry) => { delete entry.levels[1][0].type; },
    "encontro sem lista de criaturas": (entry) => { entry.levels[0][0].resolvedEncounter = { items: "x" }; },
    "ligações sem lista": (entry) => { entry.levels[0][0].links = null; }
  };
  for (const index of [0, 1]) {
    for (const [name, edit] of Object.entries(damage)) {
      const session = forestSession();
      edit(session.forestExpedition.floors[index]);
      assert.throws(() => validate(session), /Sessão incompatível/, `${name}, andar ${19 + index}`);
    }
  }
});

test("a sessão de versão antiga dos Planos mantém o aviso próprio", () => {
  const session = { ...planesSession(31), planesState: { version: 1 } };
  assert.throws(() => validate(session), { code: "PLANES_OLD_SESSION" });
});

test("a conferência não altera a sessão recebida", () => {
  for (const session of [extendedSession(), archipelagoSession(), forestSession(), planesSession(31)]) {
    const before = structuredClone(session);
    validate(session);
    assert.deepEqual(session, before);
  }
});

test("escapeHtml neutraliza marcação vinda da sessão", () => {
  assert.equal(escapeHtml(`<img src=x onerror="a('b')">&`), "&lt;img src=x onerror=&quot;a(&#39;b&#39;)&quot;&gt;&amp;");
  assert.equal(escapeHtml(undefined), "");
  assert.equal(escapeHtml(21), "21");
});
