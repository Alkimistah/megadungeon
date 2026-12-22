import assert from "node:assert/strict";
import test from "node:test";

import { archipelago21to30Profile } from "../src/floorProfiles/archipelago21to30.js";
import { planes31to50Profile } from "../src/floorProfiles/planes31to50.js";
import { PLANE_DOORS, PLANES_TIERS } from "../src/planes/planesContent.js";
import { createPlanesState } from "../src/planes/planesState.js";

const ENTRY_FLOORS = [31, 36, 41, 46];

function startAt(floor) {
  const state = createPlanesState();
  state.initialize({ seed: `entrada-${floor}`, partySize: 6, floor });
  return state;
}

// Vai direto ao chefe do plano: os andares do meio têm os próprios testes.
function beatPlane(state, planeId) {
  const { floor } = state.getSnapshot();
  assert.equal(state.enterPlane(planeId), true);
  const saved = state.exportSessionState();
  state.initialize({}, { ...saved, location: "hall", planeId: null, step: null, events: [], phenomena: [], riverEventId: null, floor: floor + 4 });
  assert.equal(state.enterPlane(planeId), true);
  const bossId = `floor-${floor + 4}-boss`;
  assert.equal(state.send(["azul"], bossId), true);
  assert.equal(state.startEvent(bossId), true);
  assert.equal(state.resolveCombat(bossId, true), true);
}

test("perfil: uma entrada por patamar, um nível a mais em cada", () => {
  const { entries, partyLevels } = planes31to50Profile;
  assert.deepEqual(entries.map(({ floor }) => floor), PLANES_TIERS.map(({ floors }) => floors[0]));
  assert.deepEqual(entries.map(({ floor }) => floor), ENTRY_FLOORS);
  assert.deepEqual(entries.map(({ level }) => level), [10, 11, 12, 13]);
  assert.equal(entries[0].level, partyLevels.entry);
  assert.deepEqual(entries.map(({ detail }) => Number.parseInt(detail, 10)), [4, 3, 2, 1]);
});

test("custos: dobram a cada dez andares, a partir do retorno ao 21, e o membro extra paga um quarto", () => {
  const cost = Object.fromEntries(planes31to50Profile.entries.map((entry) => [entry.floor, entry.cost]));
  const returnTo21 = archipelago21to30Profile.card.entryCost.group;
  assert.deepEqual(planes31to50Profile.card.entryCost, cost[31]);
  assert.equal(cost[31].group, returnTo21 * 2);
  assert.equal(cost[41].group, cost[31].group * 2);
  assert.equal(cost[36].group, (cost[31].group + cost[41].group) / 2);
  assert.equal(cost[46].group, (cost[41].group + cost[41].group * 2) / 2);
  for (const { group, extra } of Object.values(cost)) assert.equal(extra, group / 4);
});

test("avisos: só as entradas mais fundas pedem a faixa inteira", () => {
  const [first, ...later] = planes31to50Profile.entries;
  assert.doesNotMatch(first.notice, /faixa/);
  for (const { floor, notice } of later) {
    assert.match(notice, /feita inteira, do 31 ao 50/);
    assert.ok(notice.includes(`já chegou ao ${floor}`));
  }
});

test("a expedição só começa no primeiro andar de um plano, e sem escolha é no 31", () => {
  const state = createPlanesState();
  state.initialize({ seed: "sem-escolha", partySize: 6 });
  assert.equal(state.getSnapshot().floor, 31);
  for (const floor of [0, 30, 32, 35, 50, 51, "36", null, NaN]) {
    assert.throws(() => createPlanesState().initialize({ seed: "errada", partySize: 6, floor }), String(floor));
  }
});

test("cada entrada abre no salão, com as seis portas, o limite de missões e a dificuldade do andar", () => {
  for (const [index, floor] of ENTRY_FLOORS.entries()) {
    for (const { id: planeId } of PLANE_DOORS) {
      const state = startAt(floor);
      const hall = state.getSnapshot();
      assert.deepEqual([hall.location, hall.floor, hall.pressure, hall.expeditionDays, hall.donePlanes], ["hall", floor, 0, 1, []]);
      const { offers, limit } = state.getMissionBoard();
      assert.equal(offers.length, 6);
      assert.equal(limit, [3, 3, 2, 1][index]);

      const restored = createPlanesState();
      restored.initialize({}, state.exportSessionState());
      assert.deepEqual(restored.getSnapshot(), hall);

      assert.equal(restored.acceptMissions([]), true);
      assert.equal(restored.enterPlane(planeId), true);
      const inside = restored.getSnapshot();
      assert.deepEqual([inside.floor, inside.step, inside.pressure], [floor, 1, 0]);
      const combat = inside.events.find(({ kind }) => kind === "combat");
      assert.equal(combat.node.challenge.total, PLANES_TIERS[index].challenge);
    }
  }
});

test("de cada entrada ao 50: um plano para cada cinco andares, sem repetir", () => {
  for (const [index, floor] of ENTRY_FLOORS.entries()) {
    const state = startAt(floor);
    const planes = PLANE_DOORS.slice(0, 4 - index).map(({ id }) => id);
    for (const planeId of planes) beatPlane(state, planeId);
    const end = state.getSnapshot();
    assert.deepEqual([end.location, end.floor, end.donePlanes], ["hall", 51, planes]);
    // O salão usa esta conta para dizer de onde o grupo partiu.
    assert.equal(end.floor - 5 * end.donePlanes.length, floor);
  }
});
