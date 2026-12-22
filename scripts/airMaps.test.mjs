import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import test from "node:test";
import { getCreatureById } from "../src/creatureCatalog/index.js";
import { withCreatureAdded } from "../src/encounterCreatureHealth.js";
import { pickEncounterGroupComposition } from "../src/encounterGroupComposition.js";
import { AIR_BOSS_FLOORS, AIR_PLACE_NAMES, createAirTacticalMap, getAirLayout } from "../src/planes/airMaps.js";
import { airPlane } from "../src/planes/airPlane.js";
import { createRng } from "../src/random.js";
import { packPlayerScene, toPlayerScene, unpackPlayerScene } from "../src/tacticalShare.js";

// nome → [desenho normal, desenho espelhado, com lados trocados e Vendaval]
const APPROVED = [
  ["Ilhas à deriva", "c3c4cf6d34ae18b8", "b014171a99f4ce30"],
  ["Ponte dos ventos", "f546412aca22a4eb", "02450677343464f4"],
  ["Ilha dos ninhos", "9f92f4e33a9cc146", "349d81f3a8e20513"],
  ["Templo sem teto", "eaca223bae058d3e", "f1196d3290ba4d9e"],
  ["Escadaria das nuvens", "564c55a309c4d027", "39451ab81cd8e00f"],
  ["Jardim suspenso", "b2ad0fb6cb47a5a5", "806ff60f7e8def3a"],
  [35, "7789fdfc1c0b8877", "7789fdfc1c0b8877"],
  [40, "f082244917015985", "f082244917015985"],
  [45, "263c4403a7dcc1a2", "263c4403a7dcc1a2"],
  [50, "aa3ed5e7ef6e6cdd", "aa3ed5e7ef6e6cdd"]
];

const BOSS_ITEMS = {
  35: [["roca", 1]],
  40: [["grifo-rei", 1]],
  45: [["eiradaan-nobre", 1]],
  50: [["hallus-tir", 1], ["rarvnaak-nd-9", 2]]
};
// Aqui todos voam: o vazio não barra a passagem, mas ninguém começa nele, fora o Hallus’tir.
const BLOCKED = new Set(["wall", "obstacle"]);
const NO_START = new Set([...BLOCKED, "abyss", "steep-slope"]);

const creatureItem = (creatureId, quantity = 1) => ({ kind: "creature", creatureId, quantity });
const partyOf = ({ pieces }) => pieces.filter(({ kind }) => kind === "party");
const foesOf = ({ pieces }) => pieces.filter(({ side }) => side === "enemy");

function combatEvent(title, items = [creatureItem("rarvnaak", 2)], id = "floor-31-combat-1") {
  return { kind: "combat", title, id, node: { resolvedEncounter: { items } } };
}

function bossEvent(floor) {
  return {
    kind: "boss", title: "Chefe", id: `floor-${floor}-boss`,
    node: { resolvedEncounter: { items: BOSS_ITEMS[floor].map(([id, quantity]) => creatureItem(id, quantity)) } }
  };
}

function layoutHash({ width, height, terrain, terrainBase, smoke, party, area, boss, guards, ground = null, flow = null, name, effect, features }) {
  return createHash("sha256")
    .update(JSON.stringify([width, height, terrain, terrainBase, smoke, party, area, boss, guards, ground, flow, name, effect, features]))
    .digest("hex").slice(0, 16);
}

function tilesOf({ x, y, width, height }, boardWidth) {
  return Array.from({ length: width * height }, (_, i) => (y + Math.floor(i / width)) * boardWidth + x + i % width);
}

function assertPieces(scene, context) {
  const occupied = new Set();
  for (const piece of scene.pieces) {
    assert.ok(piece.x >= 0 && piece.y >= 0 && piece.x + piece.width <= scene.width && piece.y + piece.height <= scene.height, context);
    for (const at of tilesOf(piece, scene.width)) {
      const overVoid = piece.name === "Hallus’tir" && scene.terrain[at] === "abyss";
      assert.ok(overVoid || !NO_START.has(scene.terrain[at]), `${context}: ${piece.name} em ${scene.terrain[at]}`);
      assert.ok(!occupied.has(at), `${context}: peças sobrepostas`);
      occupied.add(at);
    }
  }
}

function reachable({ width, height, terrain }, starts) {
  const queue = starts.map(({ x, y }) => y * width + x);
  const visited = new Set(queue);
  for (let i = 0; i < queue.length; i += 1) {
    const x = queue[i] % width;
    const y = Math.floor(queue[i] / width);
    for (let row = Math.max(0, y - 1); row <= Math.min(height - 1, y + 1); row += 1) {
      for (let column = Math.max(0, x - 1); column <= Math.min(width - 1, x + 1); column += 1) {
        const at = row * width + column;
        if (visited.has(at) || BLOCKED.has(terrain[at])) continue;
        visited.add(at);
        queue.push(at);
      }
    }
  }
  return visited;
}

function* combats(title, floor, target, count) {
  const catalog = airPlane.rosters[floor].map((id) => {
    const creature = getCreatureById(id);
    assert.ok(creature, `Ficha ausente: ${id}`);
    return creature;
  });
  for (let i = 0; i < count; i += 1) {
    const seed = `${title}:${floor}:${target}:${i}`;
    const composition = pickEncounterGroupComposition({
      catalog, target, type: null, ecology: null, profileId: "planes-31-50", rng: createRng(seed)
    });
    assert.ok(composition, seed);
    yield { seed, event: combatEvent(title, composition.map(({ creature, quantity }) => creatureItem(creature.id, quantity)), `floor-${floor}-combat-1`) };
  }
}

test("os desenhos e os textos do ar são os aprovados", () => {
  assert.deepEqual([...AIR_PLACE_NAMES, ...AIR_BOSS_FLOORS], APPROVED.map(([key]) => key));
  for (const [key, normal, varied] of APPROVED) {
    const alternate = getAirLayout(key, { flipH: true, flipV: true, swap: true, river: createRng("rio") });
    assert.equal(layoutHash(getAirLayout(key)), normal, String(key));
    assert.equal(layoutHash(alternate), varied, String(key));
  }
});

test("posições válidas em qualquer sorteio do ar", () => {
  for (const title of AIR_PLACE_NAMES) {
    for (const [floor, target] of [[31, 9], [31, 10], [31, 11], [41, 11], [41, 12], [41, 13]]) {
      for (const { event, seed } of combats(title, floor, target, 40)) {
        const { items } = event.node.resolvedEncounter;
        for (const river of [false, true]) {
          const { scene, enemyCount } = createAirTacticalMap(event, { seed, river });
          const party = partyOf(scene);
          const enemies = foesOf(scene);
          const context = `${seed} (vendaval: ${river})`;
          assert.equal(party.length, 8, context);
          assert.equal(enemies.length, items.reduce((total, { quantity }) => total + quantity, 0), context);
          assert.equal(enemyCount, enemies.length, context);
          assertPieces(scene, context);
          const walkable = reachable(scene, party);
          for (const { x, y } of enemies) assert.ok(walkable.has(y * scene.width + x), context);
        }
      }
    }
  }
});

test("o Vendaval sorteia uma direção, e o texto e as setas dizem a mesma", () => {
  const winds = { left: "da direita para a esquerda", right: "da esquerda para a direita", up: "de baixo para cima", down: "de cima para baixo" };
  const seen = new Set();
  for (const title of AIR_PLACE_NAMES) {
    for (let i = 0; i < 20; i += 1) {
      const map = createAirTacticalMap(combatEvent(title), { seed: `vendaval:${i}`, river: true });
      const [{ name, effect }] = map.terrain.features;
      assert.equal(name, "Vendaval (fenômeno)");
      assert.ok(effect.includes(`sopra ${winds[map.flow]} no mapa`), `${title}: ${map.flow}, ${effect}`);
      seen.add(map.flow);
    }
    const calm = createAirTacticalMap(combatEvent(title), { seed: "calma" });
    assert.equal(calm.flow, undefined, title);
    assert.ok(calm.terrain.features.every(({ name }) => name !== "Vendaval (fenômeno)"), title);
  }
  assert.deepEqual([...seen].sort(), ["down", "left", "right", "up"]);
  // Espelhar o mapa espelha o vento junto.
  const mirrored = (options) => getAirLayout("Templo sem teto", { river: createRng("vento"), ...options }).flow;
  const opposite = { left: "right", right: "left", up: "down", down: "up" };
  assert.equal(mirrored({ flipH: true, flipV: true }), opposite[mirrored({})]);
});

test("todo mapa do ar explica o vazio, e a nuvem só cobre a escadaria", () => {
  for (const [key] of APPROVED) {
    const { terrain, features, smoke } = getAirLayout(key);
    assert.ok(terrain.includes("abyss"), String(key));
    assert.match(features.find(({ name }) => name === "Vazio").effect, /perde o voo ou a capacidade de agir.*começo do próximo turno.*borda mais próxima, caído e com 4d6/);
    assert.equal(smoke.length > 0, key === "Escadaria das nuvens", String(key));
  }
});

test("em metade dos lugares, e no 35 e no 50, só se chega ao inimigo voando", () => {
  const needsFlight = new Set(["Ilhas à deriva", "Ponte dos ventos", "Jardim suspenso", 35]);
  for (const [key] of APPROVED) {
    for (const swap of typeof key === "number" ? [false] : [false, true]) {
      const layout = getAirLayout(key, { swap });
      const onFoot = { ...layout, terrain: layout.terrain.map((tile) => tile === "abyss" ? "wall" : tile) };
      const walkable = reachable(onFoot, layout.party.map(([x, y]) => ({ x, y })));
      const [ax, ay, aw, ah] = layout.area ?? [...layout.boss, 6, 6];
      const met = [...walkable].some((at) => at % layout.width >= ax && at % layout.width < ax + aw
        && Math.floor(at / layout.width) >= ay && Math.floor(at / layout.width) < ay + ah);
      assert.equal(met, !needsFlight.has(key) && key !== 50, String(key));
    }
  }
});

test("os chefes do ar e quem luta com eles começam nos lugares aprovados", () => {
  for (const floor of AIR_BOSS_FLOORS) {
    const event = bossEvent(floor);
    const map = createAirTacticalMap(event);
    const { scene } = map;
    const { boss, guards } = getAirLayout(floor);
    const [leader, ...others] = foesOf(scene);
    assert.equal(leader.kind, "boss");
    assert.deepEqual([leader, ...others].map(({ x, y }) => [x, y]), [boss, ...guards.slice(0, others.length)], String(floor));
    assertPieces(scene, String(floor));
    assert.deepEqual(createAirTacticalMap(event, { seed: "outra", river: true }), map);

    const adjusted = withCreatureAdded(event.node.resolvedEncounter, creatureItem("rarvnaak"));
    const extra = createAirTacticalMap({ ...event, node: { resolvedEncounter: adjusted } });
    assert.deepEqual(foesOf(extra.scene).slice(0, 1 + others.length), [leader, ...others], String(floor));
    assertPieces(extra.scene, `${floor} + rarvnaak`);
  }
  const storm = createAirTacticalMap(bossEvent(50)).scene;
  const [hallus] = foesOf(storm);
  assert.deepEqual([hallus.x, hallus.y, hallus.width, hallus.height], [14, 7, 6, 6]);
  assert.ok(tilesOf(hallus, storm.width).every((at) => storm.terrain[at] === "abyss"));
});

test("o piso e o tema chegam ao mapa", () => {
  const ground = Object.fromEntries(APPROVED.map(([key]) => [key, getAirLayout(key).ground ?? null]));
  assert.deepEqual(ground, {
    "Ilhas à deriva": null, "Ponte dos ventos": "ponte", "Ilha dos ninhos": "ninhos", "Templo sem teto": "templo",
    "Escadaria das nuvens": "nuvens", "Jardim suspenso": "jardim", 35: "ninhos", 40: "ninhos", 45: "duelo", 50: "tempestade"
  });
  assert.equal(createAirTacticalMap(combatEvent("Templo sem teto"), { seed: "tema" }).theme, "ar");
});

test("sem mapa do ar próprio devolve null", () => {
  const event = combatEvent(AIR_PLACE_NAMES[0]);
  for (const input of [{ ...event, kind: "challenge" }, { ...event, title: "Fornalha vazia" }, { ...event, node: {} }]) {
    assert.equal(createAirTacticalMap(input), null);
  }
});

test("o mapa do ar cabe no QR e chega igual aos jogadores", async () => {
  for (const [key] of APPROVED) {
    for (const river of typeof key === "number" ? [false] : [false, true]) {
      const event = typeof key === "number" ? bossEvent(key) : combatEvent(key, [creatureItem("revoada-de-t-peel", 5), creatureItem("grifo-celestial")]);
      const map = createAirTacticalMap(event, { seed: "qr-2", river });
      const scene = toPlayerScene(map);
      const code = await packPlayerScene(scene);
      assert.ok(code.length <= 1900, `${key} (vendaval: ${river}): ${code.length} caracteres`);
      const received = await unpackPlayerScene(code);
      assert.deepEqual(received, scene);
      assert.deepEqual([received.theme, received.ground, received.flow], ["ar", map.ground, map.flow], String(key));
    }
  }
});
