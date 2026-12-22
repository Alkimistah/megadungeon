import assert from "node:assert/strict";
import test from "node:test";
import { calculateCombatND } from "../src/challenge.js";
import { getCreatureById } from "../src/creatureCatalog/index.js";
import { DARK_BOSS_POWERS, getFedDarkBoss } from "../src/planes/darkBoss.js";
import { DARK_BOSS_FLOORS, DARK_PLACE_NAMES, createDarkTacticalMap } from "../src/planes/darkMaps.js";
import { darkPlane, getDarkRoster } from "../src/planes/darkPlane.js";
import { firePlane } from "../src/planes/firePlane.js";
import { getPlanesTier } from "../src/planes/planesContent.js";
import { getPlane, getPlayablePlane } from "../src/planes/planesRegistry.js";
import { createPlanesState, drawDayPhenomena } from "../src/planes/planesState.js";
import { createRng, randomInt } from "../src/random.js";

const BLOCKED = new Set(["wall", "obstacle", "tree", "pit", "bridge"]);
const eventOf = (state, id) => state.getSnapshot().events.find((ev) => ev.id === id);
const events = [
  { id: "c1", kind: "combat", status: "open" },
  { id: "d1", kind: "challenge", status: "open" },
  { id: "suspeito", kind: "suspicious", status: "open" }
];
const draw = (options) => drawDayPhenomena({ seed: "trevas", floor: 32, dayOnFloor: 1, pressure: 4, events, ...options }, darkPlane);

function enterDark(seed, floor, pressure = 0) {
  const state = createPlanesState();
  state.initialize({ seed, partySize: 6 });
  state.initialize({}, { ...state.exportSessionState(), floor });
  assert.equal(state.enterPlane("trevas"), true);
  state.initialize({}, { ...state.exportSessionState(), pressure });
  return state;
}

function startWith(state, eventId, characterId) {
  assert.equal(state.send([characterId], eventId), true);
  assert.equal(state.startEvent(eventId), true);
  return eventOf(state, eventId);
}

function checkMap(ev, seed) {
  const { scene, terrain } = createDarkTacticalMap(ev, { seed, river: ev.river });
  const label = `${seed} ${ev.id} ${ev.title}`;
  const foes = scene.pieces.filter(({ side }) => side === "enemy");
  assert.equal(foes.length, ev.node.resolvedEncounter.items.reduce((sum, { quantity }) => sum + quantity, 0), label);
  assert.equal(terrain.features.some(({ name }) => name === "Escuridão faminta (fenômeno)"), Boolean(ev.river), label);
  const taken = new Set();
  for (const piece of scene.pieces) {
    for (let y = piece.y; y < piece.y + piece.height; y += 1) {
      for (let x = piece.x; x < piece.x + piece.width; x += 1) {
        const index = y * scene.width + x;
        assert.ok(x < scene.width && y < scene.height && !taken.has(index) && !BLOCKED.has(scene.terrain[index]), `${label}: ${piece.name}`);
        taken.add(index);
      }
    }
  }
}

function playExpedition(seed, onCombat) {
  const state = createPlanesState();
  const rng = createRng(`${seed}:mesa`);
  state.initialize({ seed, partySize: 6 });
  for (let step = 0; step < 600; step += 1) {
    const snapshot = state.getSnapshot();
    if (snapshot.floor > 50) return snapshot.floor;
    if (snapshot.location === "hall") {
      // Cada plano só se joga uma vez por expedição. Aqui as Trevas vão do 31 ao 50 para cobrir os quatro patamares.
      state.initialize({}, { ...state.exportSessionState(), donePlanes: [] });
      assert.equal(state.enterPlane("trevas"), true);
      continue;
    }
    const saved = JSON.parse(JSON.stringify(state.exportSessionState()));
    createPlanesState().initialize({}, saved);
    if (snapshot.canDescend) {
      state.descend();
      continue;
    }
    const free = snapshot.characters.find(({ status }) => status === "free");
    const open = snapshot.events.find((ev) => ev.status === "open");
    if (!free || !open) {
      state.endDay();
      continue;
    }
    state.send([free.id], open.id);
    state.startEvent(open.id);
    if (open.kind === "suspicious") state.resolveSuspicious(open.id, rng() < 0.5);
    const ev = eventOf(state, open.id);
    if (ev.status !== "started") continue;
    if (ev.kind === "challenge") {
      for (let row = 0; row < 5; row += 1) state.setChallengeMark(ev.id, row, rng() < 0.8 ? "success" : "failure");
      state.finishChallenge(ev.id);
    } else {
      onCombat(ev, snapshot.floor, seed);
      state.resolveCombat(ev.id, randomInt(rng, 1, 4) > 1);
    }
  }
  return state.getSnapshot().floor;
}

test("trevas: registrada, com a porta aberta", () => {
  assert.equal(getPlane("trevas"), darkPlane);
  assert.equal(getPlayablePlane("trevas"), darkPlane);
  const state = createPlanesState();
  state.initialize({ seed: "porta-trevas", partySize: 6 });
  assert.equal(state.enterPlane("trevas"), true);
  assert.equal(state.getSnapshot().planeId, "trevas");
});

test("trevas: mesmos campos do fogo", () => {
  assert.deepEqual(Object.keys(darkPlane).sort(), Object.keys(firePlane).sort());
  for (const field of ["theme", "crossing", "revelation", "finalBoss"]) {
    assert.deepEqual(Object.keys(darkPlane[field]).sort(), Object.keys(firePlane[field]).sort());
  }
  assert.ok([...darkPlane.challenges, ...darkPlane.suspicious].every(({ title, skills }) => title && skills.length >= 2));
});

test("trevas: lugares e chefes têm mapa", () => {
  assert.deepEqual([...darkPlane.places].sort(), [...DARK_PLACE_NAMES].sort());
  assert.deepEqual(Object.keys(darkPlane.bosses).map(Number), [...DARK_BOSS_FLOORS]);
});

test("trevas: fenômenos com a CD e o dano do patamar", () => {
  for (const [floor, cd, damage] of [[32, 28, "6d6"], [37, 30, "7d6"], [42, 31, "8d6"], [47, 33, "9d6"]]) {
    const found = new Map();
    for (let i = 0; i < 200; i += 1) {
      const { phenomena, riverEventId } = draw({ seed: `trevas-${i}`, floor });
      assert.equal(new Set(phenomena.map(({ id }) => id)).size, 3);
      assert.equal(riverEventId !== null, phenomena.some(({ id }) => id === "faminta"));
      assert.notEqual(riverEventId, "suspeito");
      for (const phenomenon of phenomena) found.set(phenomenon.id, phenomenon);
    }
    assert.deepEqual([...found.keys()].sort(), ["esqueci", "faminta", "maos", "medo", "quieto", "sombras"]);
    for (const { text, combatText = "" } of found.values()) assert.doesNotMatch(text + combatText, /[{}]|undefined/);
    for (const text of [found.get("maos").text, found.get("maos").combatText]) {
      assert.ok(text.includes(`${damage} de trevas`) && text.includes(`CD ${cd}`), text);
    }
    for (const id of ["medo", "esqueci"]) assert.ok(found.get(id).text.includes(`CD ${cd}`), id);
    assert.ok(found.get("sombras").text.includes(`Defesa ${cd}`));
    assert.deepEqual([...found.values()].filter(({ combatText }) => combatText).map(({ id }) => id).sort(), ["maos", "sombras"]);
  }
});

test("trevas: sem Escuridão faminta no andar do chefe", () => {
  for (let i = 0; i < 200; i += 1) {
    const { phenomena, riverEventId } = draw({ seed: `chefe-${i}`, floor: 35 });
    assert.equal(riverEventId, null);
    assert.ok(phenomena.every(({ id }) => id !== "faminta"));
  }
});

test("trevas: elenco por andar", () => {
  for (let floor = 31; floor <= 50; floor += 1) {
    const roster = getDarkRoster(floor);
    assert.deepEqual(roster, darkPlane.rosters[floor <= 40 ? 31 : 41]);
    assert.equal(new Set(roster).size, 16);
    assert.ok(roster.every((id) => getCreatureById(id)?.challengeRating <= (floor <= 40 ? 9 : 11)), String(floor));
    assert.ok(roster.every((id) => getCreatureById(id).size !== "Colossal"), String(floor));
    assert.deepEqual(getDarkRoster(floor, "Teatro vazio"), roster);
  }
  for (const floor of [30, 51, 33.5, null]) assert.deepEqual(getDarkRoster(floor), []);
});

test("trevas: 60 expedições de 31 a 50, com todo combate no mapa", () => {
  const seen = { 31: new Set(), 41: new Set() };
  const places = new Set();
  let hungry = 0;
  const check = (ev, floor, seed) => {
    checkMap(ev, seed);
    if (ev.river) hungry += 1;
    const { items } = ev.node.resolvedEncounter;
    if (ev.kind === "boss") return;
    const label = `${seed} ${ev.id} ${ev.title}`;
    assert.equal(calculateCombatND(items), getPlanesTier(floor).challenge + (ev.optional ? 1 : 0), label);
    assert.ok(items.reduce((sum, { quantity }) => sum + quantity, 0) <= 6, label);
    places.add(ev.title);
    for (const { creatureId } of items) seen[floor <= 40 ? 31 : 41].add(creatureId);
  };
  for (let i = 0; i < 60; i += 1) assert.equal(playExpedition(`trevas-${i}`, check), 51);
  assert.equal(places.size, 6);
  assert.ok(hungry > 0);
  for (const half of [31, 41]) assert.deepEqual([...seen[half]].sort(), [...darkPlane.rosters[half]].sort());
});

test("chefes das trevas: 35, 40 e 45 sozinhos", () => {
  for (const [floor, id, nd] of [[35, "aranha-ossea", 11], [40, "couatl-das-trevas", 12], [45, "tirano-ocular", 13]]) {
    const ev = startWith(enterDark(`chefe-${floor}`, floor), `floor-${floor}-boss`, "azul");
    assert.deepEqual(ev.node.resolvedEncounter.items.map(({ creatureId, quantity }) => [creatureId, quantity]), [[id, 1]]);
    assert.equal(ev.node.challenge.total, nd);
    assert.equal(getCreatureById(id).challengeRating, nd);
    assert.equal("bossPressure" in ev, false);
    checkMap(ev, `chefe-${floor}`);
  }
});

test("Dabbus: um poder por degrau", () => {
  const base = getCreatureById("dabbus");
  const original = JSON.stringify(base);
  assert.equal(getFedDarkBoss(base, 0), base);
  for (let pressure = 1; pressure <= 4; pressure += 1) {
    const fed = getFedDarkBoss(base, pressure);
    const [first] = fed.abilities;
    assert.equal(first.name, "Alimentado pela pressão");
    assert.ok(first.text.endsWith(`Já contado nesta ficha: ${DARK_BOSS_POWERS.slice(0, pressure).join("; ")}`));
    assert.deepEqual([fed.stats.fortitude, fed.stats.reflex, fed.stats.will], [20, 27, 33]);
    assert.equal(fed.actions[0].text, `Pancada x2 +41 (3d10+25 mais ${pressure >= 2 ? 6 : 2}d8 trevas).`);
    const { text } = fed.abilities.find(({ name }) => name === "Velocidade");
    assert.equal(text.includes("Já está ativa no começo da luta"), pressure >= 3);
  }
  assert.equal(JSON.stringify(base), original);
});

test("chefe do 50: Mastins só em Extrema, e a pressão do começo vale", () => {
  const state = enterDark("chefe-50", 50, 4);
  const ev = startWith(state, "floor-50-boss", "azul");
  const { items } = ev.node.resolvedEncounter;
  assert.deepEqual(items.map(({ creatureId, quantity }) => [creatureId, quantity]), [["dabbus", 1], ["mastim-das-sombras-nd-9", 2]]);
  assert.equal(calculateCombatND(items), 15);
  assert.equal(ev.node.challenge.total, 15);
  assert.deepEqual(ev.bossPowers, DARK_BOSS_POWERS);
  checkMap(ev, "chefe-50");
  assert.equal(state.resolveCombat("floor-50-boss", false), true);
  assert.equal(state.send(["cinza"], "contain"), true);
  assert.equal(state.resolveContain("success"), true);
  const retry = startWith(state, "floor-50-boss", "amarelo");
  assert.deepEqual(retry.node.resolvedEncounter.items.map(({ creatureId }) => creatureId), ["dabbus"]);
  assert.deepEqual(retry.bossPowers, DARK_BOSS_POWERS.slice(0, 3));
});

test("Escuridão faminta num desafio: um teste a mais, de Misticismo ou Furtividade", () => {
  let checked = 0;
  for (let i = 0; i < 400 && checked < 5; i += 1) {
    const state = enterDark(`faminta-${i}`, 33, 4);
    state.endDay();
    const target = state.getSnapshot().events.find((ev) => ev.river && ev.kind === "challenge");
    if (!target) continue;
    checked += 1;
    const { rows } = startWith(state, target.id, "azul").challenge.progress;
    assert.equal(rows.length, 4);
    assert.ok(darkPlane.crossing.skills.includes(rows[3].skill));
    assert.equal(rows[3].river, true);
    createPlanesState().initialize({}, JSON.parse(JSON.stringify(state.exportSessionState())));
  }
  assert.equal(checked, 5);
});
