import assert from "node:assert/strict";
import test from "node:test";
import { calculateCombatND } from "../src/challenge.js";
import { getAutomaticCreatureCatalog, getCreatureById } from "../src/creatureCatalog/index.js";
import { calculateCreatureDamage } from "../src/creatureDefenses.js";
import { withCreatureHealthChange } from "../src/encounterCreatureHealth.js";
import { getPlanesTier } from "../src/planes/planesContent.js";
import { createPlanesState } from "../src/planes/planesState.js";
import { WATER_BOSS_POWERS, getFedWaterBoss } from "../src/planes/waterBoss.js";
import { WATER_BOSS_FLOORS, WATER_PLACE_NAMES, createWaterTacticalMap } from "../src/planes/waterMaps.js";
import { getWaterRoster, waterPlane } from "../src/planes/waterPlane.js";
import { createRng, randomInt } from "../src/random.js";

const WELL = "O poço azul";
const SMALL_PLACES = ["Gruta de gelo", "Cisterna alagada"];
const BLOCKED = new Set(["wall", "cliff", "obstacle"]);
const swims = (id) => /natação/.test(getCreatureById(id).stats.speedText);
const isColossal = (id) => getCreatureById(id).size === "Colossal";
const eventOf = (state, id) => state.getSnapshot().events.find((ev) => ev.id === id);

function enterWater(seed, floor, pressure = 0) {
  const state = createPlanesState();
  state.initialize({ seed, partySize: 6 });
  state.initialize({}, { ...state.exportSessionState(), floor });
  assert.equal(state.enterPlane("agua"), true);
  state.initialize({}, { ...state.exportSessionState(), pressure });
  return state;
}

function startWith(state, eventId, characterId) {
  assert.equal(state.send([characterId], eventId), true);
  assert.equal(state.startEvent(eventId), true);
  return eventOf(state, eventId);
}

function checkMap(ev, seed) {
  const { scene } = createWaterTacticalMap(ev, { seed, river: ev.river });
  const label = `${seed} ${ev.id} ${ev.title}`;
  const foes = scene.pieces.filter(({ side }) => side === "enemy");
  assert.equal(foes.length, ev.node.resolvedEncounter.items.reduce((sum, { quantity }) => sum + quantity, 0), label);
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
      // Cada plano só se joga uma vez por expedição. Aqui a Água vai do 31 ao 50 para cobrir os quatro patamares.
      state.initialize({}, { ...state.exportSessionState(), donePlanes: [] });
      assert.equal(state.enterPlane("agua"), true);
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

test("água: lugares e chefes têm mapa", () => {
  assert.deepEqual([...waterPlane.places].sort(), [...WATER_PLACE_NAMES].sort());
  assert.deepEqual(Object.keys(waterPlane.bosses).map(Number), [...WATER_BOSS_FLOORS]);
});

test("água: elenco por andar e por lugar", () => {
  for (let floor = 31; floor <= 50; floor += 1) {
    const roster = getWaterRoster(floor);
    assert.deepEqual(roster, waterPlane.rosters[floor <= 40 ? 31 : 41]);
    assert.equal(new Set(roster).size, 16);
    assert.ok(roster.every((id) => getCreatureById(id)?.challengeRating <= (floor <= 40 ? 9 : 11)));
    assert.deepEqual(getWaterRoster(floor, WELL), roster.filter(swims));
    assert.equal(getWaterRoster(floor, WELL).length, 9);
    for (const place of SMALL_PLACES) assert.deepEqual(getWaterRoster(floor, place), roster.filter((id) => !isColossal(id)));
    assert.deepEqual(getWaterRoster(floor, "Cais afundado"), roster);
  }
  for (const floor of [30, 51, 33.5, null]) assert.deepEqual(getWaterRoster(floor), []);
});

test("água: 60 expedições de 31 a 50, com todo combate no mapa", () => {
  const seen = { 31: new Set(), 41: new Set() };
  const places = new Set();
  const check = (ev, floor, seed) => {
    checkMap(ev, seed);
    const { items } = ev.node.resolvedEncounter;
    if (ev.kind === "boss") return;
    const label = `${seed} ${ev.id} ${ev.title}`;
    const ids = items.map(({ creatureId }) => creatureId);
    assert.equal(calculateCombatND(items), getPlanesTier(floor).challenge + (ev.optional ? 1 : 0), label);
    assert.ok(items.reduce((sum, { quantity }) => sum + quantity, 0) <= 6, label);
    if (ev.title === WELL) assert.ok(ids.every(swims), label);
    if (SMALL_PLACES.includes(ev.title)) assert.ok(!ids.some(isColossal), label);
    assert.ok(items.every(({ creatureId, quantity }) => !isColossal(creatureId) || quantity <= 2), label);
    places.add(ev.title);
    for (const id of ids) seen[floor <= 40 ? 31 : 41].add(id);
  };
  for (let i = 0; i < 60; i += 1) assert.equal(playExpedition(`agua-${i}`, check), 51);
  assert.equal(places.size, 6);
  for (const half of [31, 41]) assert.deepEqual([...seen[half]].sort(), [...waterPlane.rosters[half]].sort());
});

test("água: no máximo dois Colossais por combate", () => {
  for (let i = 0; i < 160; i += 1) {
    for (const floor of [47, 49]) {
      const { events } = enterWater(`colossal-${i}`, floor).exportSessionState();
      const nodes = events.flatMap((ev) => [ev.node, ev.reserved?.combat.node]).filter(Boolean);
      for (const { id, quantity } of nodes.flatMap((node) => node.fixedComposition.creatures)) {
        assert.ok(!isColossal(id) || quantity <= 2, `colossal-${i}, andar ${floor}`);
      }
    }
  }
});

test("chefes da água: 35 e 40 sozinhos, 45 com três tentáculos", () => {
  for (const [floor, id, nd] of [[35, "elfo-do-gelo-campeao-da-neve", 11], [40, "nereida", 12]]) {
    const ev = startWith(enterWater(`chefe-${floor}`, floor), `floor-${floor}-boss`, "azul");
    assert.deepEqual(ev.node.resolvedEncounter.items.map(({ creatureId, quantity }) => [creatureId, quantity]), [[id, 1]]);
    assert.equal(ev.node.challenge.total, nd);
    assert.equal(getCreatureById(id).challengeRating, nd);
  }
  const state = enterWater("chefe-45", 45);
  const ev = startWith(state, "floor-45-boss", "azul");
  const { items } = ev.node.resolvedEncounter;
  assert.deepEqual(items.map(({ creatureId, quantity }) => [creatureId, quantity]),
    [["kraken-nd-13", 1], ["tentaculo-do-kraken-nd-13", 3]]);
  assert.equal(ev.node.challenge.total, 13);
  assert.deepEqual([ev.node.resolvedEncounter.budget.creatures, ev.node.resolvedEncounter.budget.creaturesLabel], [13, "13"]);
  assert.equal("bossPressure" in ev, false);
  checkMap(ev, "chefe-45");

  // Perder e voltar no mesmo dia: os tentáculos destruídos continuam destruídos.
  ev.node.resolvedEncounter = withCreatureHealthChange(ev.node.resolvedEncounter, items[1], 2, 65);
  assert.equal(state.resolveCombat("floor-45-boss", false), true);
  assert.deepEqual(startWith(state, "floor-45-boss", "cinza").node.resolvedEncounter.items[1].unitDamage, { 2: 65 });
  // O encontro não altera a lista do plano.
  assert.deepEqual(waterPlane.bosses[45].companions, [{ id: "tentaculo-do-kraken-nd-13", quantity: 3 }]);
});

test("Namasqall: um poder por degrau", () => {
  const base = getCreatureById("namasqall-nd-15");
  const original = JSON.stringify(base);
  assert.equal(getFedWaterBoss(base, 0), base);
  for (let pressure = 1; pressure <= 4; pressure += 1) {
    const fed = getFedWaterBoss(base, pressure);
    const [first] = fed.abilities;
    assert.equal(first.name, "Alimentado pela pressão");
    assert.ok(first.text.endsWith(`Já contado nesta ficha: ${WATER_BOSS_POWERS.slice(0, pressure).join("; ")}`));
    assert.deepEqual([fed.stats.fortitude, fed.stats.reflex, fed.stats.will], [33, 27, 19]);
    const { text } = fed.abilities.find(({ name }) => name === "Maremoto");
    assert.equal(text.includes("cone de 18m"), pressure >= 2);
    assert.equal(text.includes("cone de 12m"), pressure < 2);
    assert.equal(/vulnerabilidade/.test(fed.stats.defensesText), pressure < 3);
    assert.match(fed.stats.defensesText, /imunidade a .*frio e paralisia/);
    // O dano em grupo usa a ficha alimentada.
    const fire = calculateCreatureDamage(fed, { amount: 100, typeId: "fire" });
    assert.equal(fire.amount, pressure < 3 ? 150 : 100);
  }
  assert.equal(JSON.stringify(base), original);
});

test("chefe do 50: Corganns só em Extrema, e a pressão do começo vale", () => {
  const state = enterWater("chefe-50", 50, 4);
  const ev = startWith(state, "floor-50-boss", "azul");
  const { items } = ev.node.resolvedEncounter;
  assert.deepEqual(items.map(({ creatureId, quantity }) => [creatureId, quantity]), [["namasqall-nd-15", 1], ["corgann-nd-10", 2]]);
  assert.equal(calculateCombatND(items), 15);
  assert.equal(ev.node.challenge.total, 15);
  assert.deepEqual(ev.bossPowers, WATER_BOSS_POWERS);
  checkMap(ev, "chefe-50");
  assert.equal(state.resolveCombat("floor-50-boss", false), true);
  assert.equal(state.send(["cinza"], "contain"), true);
  assert.equal(state.resolveContain("success"), true);
  const retry = startWith(state, "floor-50-boss", "amarelo");
  assert.deepEqual(retry.node.resolvedEncounter.items.map(({ creatureId }) => creatureId), ["namasqall-nd-15"]);
  assert.deepEqual(retry.bossPowers, WATER_BOSS_POWERS.slice(0, 3));
});

test("Correnteza num desafio que já sorteou Atletismo", () => {
  let checked = 0;
  for (let i = 0; i < 400 && checked < 5; i += 1) {
    const state = enterWater(`correnteza-${i}`, 33, 4);
    state.endDay();
    const target = state.getSnapshot().events.find((ev) => ev.river && ev.kind === "challenge");
    if (!target) continue;
    let { rows } = startWith(state, target.id, "azul").challenge.progress;
    assert.equal(rows.length, 4);
    assert.deepEqual([rows[3].skill, rows[3].river], ["Atletismo", true]);
    const repeated = rows.findIndex((row) => row.skill === "Atletismo");
    if (repeated === 3) continue;
    checked += 1;
    // Falhar no teste comum repete o comum; falhar na Correnteza repete o da Correnteza.
    for (const failed of [repeated, 3]) {
      for (let row = 0; row < 4; row += 1) state.setChallengeMark(target.id, row, row === failed ? "failure" : "success");
      ({ rows } = eventOf(state, target.id).challenge.progress);
      assert.equal(rows.length, 5);
      assert.deepEqual([rows[4].skill, rows[4].river === true, rows[4].mark], ["Atletismo", failed === 3, null]);
    }
    createPlanesState().initialize({}, JSON.parse(JSON.stringify(state.exportSessionState())));
  }
  assert.equal(checked, 5);
});

test("tentáculo sozinho: só por escolha do mestre", () => {
  const tentacle = getCreatureById("tentaculo-do-kraken-nd-13");
  const kraken = getCreatureById("kraken-nd-13");
  assert.equal(tentacle.ecology.manualOnly, true);
  assert.deepEqual(getAutomaticCreatureCatalog({ creatureRules: { ecology: true } }, [kraken, tentacle]), [kraken]);
});
