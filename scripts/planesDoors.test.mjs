import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { getNightPhenomena, PLANE_DOORS } from "../src/planes/planesContent.js";
import { getPlayablePlane } from "../src/planes/planesRegistry.js";
import { createPlanesState } from "../src/planes/planesState.js";
import { PLANE_MAP_BUILDERS } from "../src/planes/planesTacticalMaps.js";
import { isValidTacticalTheme } from "../src/tacticalThemes.js";

function hallAt(floor, donePlanes = []) {
  const state = createPlanesState();
  state.initialize({ seed: `portas-${floor}`, partySize: 6 });
  state.initialize({}, { ...state.exportSessionState(), floor, donePlanes });
  return state;
}

// Entra direto no andar do chefe e luta com ele.
function fightBoss(state, planeId, won) {
  const { floor } = state.getSnapshot();
  assert.equal(state.enterPlane(planeId), true);
  assert.equal(state.send(["azul"], `floor-${floor}-boss`), true);
  assert.equal(state.startEvent(`floor-${floor}-boss`), true);
  assert.equal(state.resolveCombat(`floor-${floor}-boss`, won), true);
}

test("vencer o chefe fecha a porta do plano até o fim da expedição", () => {
  const state = hallAt(35);
  assert.deepEqual(state.getSnapshot().donePlanes, []);
  fightBoss(state, "agua", true);
  assert.deepEqual(state.getSnapshot().donePlanes, ["agua"]);
  const before = JSON.stringify(state.exportSessionState());
  assert.equal(state.enterPlane("agua"), false);
  assert.equal(JSON.stringify(state.exportSessionState()), before);

  // A regra sobrevive ao salvamento, e a outra porta continua aberta.
  const restored = createPlanesState();
  restored.initialize({}, JSON.parse(before));
  assert.equal(restored.enterPlane("agua"), false);
  assert.equal(restored.enterPlane("fogo"), true);
});

test("a porta continua fechada depois de outro plano", () => {
  const state = hallAt(40, ["agua"]);
  fightBoss(state, "fogo", true);
  assert.deepEqual(state.getSnapshot().donePlanes, ["agua", "fogo"]);
  assert.equal(state.getSnapshot().floor, 41);
  for (const id of ["agua", "fogo"]) assert.equal(state.enterPlane(id), false);
});

test("perder para o chefe não fecha nada", () => {
  const state = hallAt(35);
  fightBoss(state, "agua", false);
  assert.deepEqual(state.getSnapshot().donePlanes, []);
  assert.equal(state.getSnapshot().location, "floor");
});

test("expedição nova abre todas as portas", () => {
  const state = hallAt(41, ["agua", "fogo"]);
  state.initialize({ seed: "nova", partySize: 6 });
  assert.deepEqual(state.getSnapshot().donePlanes, []);
  assert.equal(state.enterPlane("agua"), true);
});

test("sessão salva antes da regra continua, e lista inválida é recusada", () => {
  const { donePlanes, ...old } = hallAt(36).exportSessionState();
  const state = createPlanesState();
  state.initialize({}, old);
  assert.deepEqual(state.getSnapshot().donePlanes, []);
  assert.deepEqual(state.exportSessionState().donePlanes, []);

  for (const invalid of [null, "fogo", ["fogo", "fogo"], ["gelo"], [1], ["toString"]]) {
    assert.throws(() => createPlanesState().initialize({}, { ...old, donePlanes: invalid }), JSON.stringify(invalid));
  }
  const inFire = hallAt(36);
  inFire.enterPlane("fogo");
  assert.throws(() => createPlanesState().initialize({}, { ...inFire.exportSessionState(), donePlanes: ["fogo"] }));
});

// Contrato descrito em docs/arquitetura/planos.md, "Contrato de um plano".
test("todo plano jogável cumpre o contrato e tem mapas e tema próprios", () => {
  const playable = PLANE_DOORS.filter(door => door.playable);
  assert.ok(playable.length >= 3);
  for (const { id } of playable) {
    const plane = getPlayablePlane(id);
    assert.ok(plane, `${id} sem registro em planesRegistry.js`);
    for (const field of ["name", "landscape", "theme", "containSkills", "initiativeDamage", "crossing", "revelation", "phenomena",
      "challenges", "suspicious", "terrainName", "places", "rosters", "bosses", "finalBoss"]) {
      assert.ok(plane[field], `${id}.${field}`);
    }
    assert.equal(typeof plane.getRoster, "function", `${id}.getRoster`);
    assert.equal(typeof PLANE_MAP_BUILDERS[id], "function", `${id} sem mapas em planesTacticalMaps.js`);
    assert.ok(isValidTacticalTheme({ theme: id }), `${id} sem tema em tacticalThemes.js`);
  }
});

// Sem o bloco de cores, os cartões do andar ficam transparentes sobre a paisagem.
test("todo plano jogável tem as mesmas cores definidas na tela do andar", () => {
  const css = readFileSync(new URL("../src/planes/planes.css", import.meta.url), "utf8");
  const colorsOf = (id) => {
    const block = css.match(new RegExp(`\\[data-plane="${id}"\\] \\{([^}]+)\\}`));
    assert.ok(block, `${id} sem cores em planes.css`);
    return [...block[1].matchAll(/(--[\w-]+):/g)].map(([, name]) => name).sort();
  };
  const expected = colorsOf("fogo");
  for (const { id } of PLANE_DOORS.filter(door => door.playable)) assert.deepEqual(colorsOf(id), expected, id);
});

// A janela "Encerrar o dia" lembra estes fenômenos; quem escreve o momento de outro jeito fica sem aviso.
test("todo plano jogável tem um fenômeno noturno que a janela de encerrar o dia reconhece", () => {
  const nights = PLANE_DOORS.filter(door => door.playable)
    .map(({ id }) => [id, getNightPhenomena(getPlayablePlane(id).phenomena).map(({ name }) => name)]);
  for (const [id, names] of nights) assert.equal(names.length, 1, id);
  const byPlane = Object.fromEntries(nights);
  assert.deepEqual([byPlane.fogo, byPlane.agua, byPlane.terra, byPlane.ar],
    [["Calor extremo"], ["Frio nos ossos"], ["Pó que corrói"], ["O vento levou"]]);
});
