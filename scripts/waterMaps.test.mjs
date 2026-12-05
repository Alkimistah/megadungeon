import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import test from "node:test";
import { getCreatureById } from "../src/creatureCatalog/index.js";
import { withCreatureAdded } from "../src/encounterCreatureHealth.js";
import { pickEncounterGroupComposition } from "../src/encounterGroupComposition.js";
import { WATER_BOSS_FLOORS, WATER_PLACE_NAMES, createWaterTacticalMap, getWaterLayout, getWaterVariation } from "../src/planes/waterMaps.js";
import { createRng } from "../src/random.js";
import { packPlayerScene, toPlayerScene, unpackPlayerScene } from "../src/tacticalShare.js";

// nome → [desenho normal, desenho espelhado, com lados trocados e Correnteza]
const APPROVED = [
  ["Banco de gelo fino", "6d889dca1b57de21", "0603126a94d97ad4"],
  ["O poço azul", "70a2114c81bea6ef", "3925069361d59672"],
  ["Recife na maré baixa", "67336939094a3b42", "33de2fde1b812c7a"],
  ["Cais afundado", "e421ea12d235b20e", "238eab3e157843f1"],
  ["Gruta de gelo", "6d7eeec04a476895", "f35c92b4cb766e8f"],
  ["Cisterna alagada", "09f18efd0f249507", "90c0c6d454fddfe8"],
  [35, "43e6bcb87cff2f83"],
  [40, "e097b2993f581d21"],
  [45, "701f6253afd17110"],
  [50, "5f6c42faa62b0658"]
];

const ROSTERS = {
  31: ["cardume-de-aquinne", "stagh-nd-6", "corgann", "yazzu-nd-9", "elfo-do-gelo-acolito-da-geada", "gigante-do-gelo",
    "keylor-nd-7", "verme-do-gelo-larva-nd-8", "golem-de-nor-grande", "urso-das-neves", "glacioll", "afogado-nd-7",
    "lula-gigante", "mega-selako-nd-9", "elfo-do-mar-druida-nd-8", "fobossuco"],
  41: ["cardume-de-aquinne-nd-8", "stagh-nd-8", "corgann-nd-10", "yazzu", "elfo-do-gelo-acolito-da-geada-nd-8", "gigante-do-gelo-nd-11",
    "keylor", "verme-do-gelo-larva", "golem-de-nor-enorme", "urso-das-neves-nd-8", "glacioll-nd-8", "afogado-nd-9",
    "lula-gigante-nd-9", "mega-selako-nd-11", "elfo-do-mar-druida", "fobossuco-nd-8"]
};
const BOSS_ITEMS = {
  35: [["elfo-do-gelo-campeao-da-neve", 1]],
  40: [["nereida", 1]],
  45: [["kraken-nd-13", 1], ["tentaculo-do-kraken-nd-13", 3]],
  50: [["namasqall-nd-15", 1], ["corgann", 2]]
};
// Uma peça Colossal (6 × 6) não cabe nestes dois, e três não cabem no cais com a Correnteza. O bloco 3D não sorteia esses casos.
const SMALL_PLACES = ["Gruta de gelo", "Cisterna alagada"];
const BLOCKED = new Set(["wall", "cliff", "obstacle"]);

const creatureItem = (creatureId, quantity = 1) => ({ kind: "creature", creatureId, quantity });
const swims = (creatureId) => /natação/.test(getCreatureById(creatureId).stats.speedText);
const partyOf = ({ pieces }) => pieces.filter(({ kind }) => kind === "party");
const foesOf = ({ pieces }) => pieces.filter(({ side }) => side === "enemy");

function combatEvent(title, items = [creatureItem("stagh-nd-6", 2)], id = "floor-31-combat-1") {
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

function assertPieces(scene, allowed, context) {
  const occupied = new Set();
  for (const piece of scene.pieces) {
    assert.ok(piece.x >= 0 && piece.y >= 0 && piece.x + piece.width <= scene.width && piece.y + piece.height <= scene.height, context);
    for (const at of tilesOf(piece, scene.width)) {
      const tile = scene.terrain[at];
      assert.ok(!BLOCKED.has(tile) && tile !== "current", `${context}: ${piece.name} em ${tile}`);
      assert.ok(tile !== "deep-water" || allowed(piece), `${context}: ${piece.name} na água profunda`);
      assert.ok(!occupied.has(at), `${context}: peças sobrepostas`);
      occupied.add(at);
    }
  }
}

function reachable({ width, height, terrain }, starts, avoid = new Set()) {
  const queue = starts.map(({ x, y }) => y * width + x);
  const visited = new Set(queue);
  for (let i = 0; i < queue.length; i += 1) {
    const x = queue[i] % width;
    const y = Math.floor(queue[i] / width);
    for (let row = Math.max(0, y - 1); row <= Math.min(height - 1, y + 1); row += 1) {
      for (let column = Math.max(0, x - 1); column <= Math.min(width - 1, x + 1); column += 1) {
        const at = row * width + column;
        if (visited.has(at) || BLOCKED.has(terrain[at]) || avoid.has(terrain[at])) continue;
        visited.add(at);
        queue.push(at);
      }
    }
  }
  return visited;
}

function* combats(title, floor, target, count) {
  const catalog = ROSTERS[floor].map((id) => {
    const creature = getCreatureById(id);
    assert.ok(creature, `Ficha ausente: ${id}`);
    return creature;
  }).filter(({ size }) => size !== "Colossal" || !SMALL_PLACES.includes(title));
  for (let i = 0; i < count; i += 1) {
    const seed = `${title}:${floor}:${target}:${i}`;
    const composition = pickEncounterGroupComposition({
      catalog, target, type: null, ecology: null, profileId: "planes-31-50", rng: createRng(seed)
    });
    assert.ok(composition, seed);
    if (composition.some(({ creature, quantity }) => creature.size === "Colossal" && quantity > 2)) continue;
    yield { seed, event: combatEvent(title, composition.map(({ creature, quantity }) => creatureItem(creature.id, quantity)), `floor-${floor}-combat-1`) };
  }
}

test("os desenhos e os textos são os aprovados", () => {
  assert.deepEqual([...WATER_PLACE_NAMES, ...WATER_BOSS_FLOORS], APPROVED.map(([key]) => key));
  for (const [key, normal, varied = normal] of APPROVED) {
    const alternate = getWaterLayout(key, { flipH: true, flipV: true, swap: true, river: createRng("rio") });
    assert.equal(layoutHash(getWaterLayout(key)), normal, String(key));
    assert.equal(layoutHash(alternate), varied, String(key));
  }
});

test("posições válidas em qualquer sorteio", () => {
  for (const title of WATER_PLACE_NAMES) {
    for (const [floor, target] of [[31, 9], [31, 10], [31, 11], [41, 11], [41, 12], [41, 13]]) {
      for (const { event, seed } of combats(title, floor, target, 60)) {
        const { items } = event.node.resolvedEncounter;
        for (const river of [false, true]) {
          const { scene, enemyCount } = createWaterTacticalMap(event, { seed, river });
          const party = partyOf(scene);
          const enemies = foesOf(scene);
          assert.equal(party.length, 8, seed);
          assert.equal(enemies.length, items.reduce((total, { quantity }) => total + quantity, 0), seed);
          assert.equal(enemyCount, enemies.length, seed);
          assertPieces(scene, ({ creatureId }) => Boolean(creatureId) && swims(creatureId), `${seed} (correnteza: ${river})`);
          const walkable = reachable(scene, party);
          for (const { x, y } of enemies) assert.ok(walkable.has(y * scene.width + x), seed);
        }
      }
    }
  }
});

test("só quem nada começa na água profunda", () => {
  const items = [creatureItem("corgann", 4), creatureItem("stagh-nd-6", 4)];
  const inDeep = new Set();
  for (let i = 0; i < 60; i += 1) {
    const { scene } = createWaterTacticalMap(combatEvent("Cais afundado", items), { seed: `fundo:${i}` });
    for (const piece of foesOf(scene)) {
      if (tilesOf(piece, scene.width).some((at) => scene.terrain[at] === "deep-water")) inDeep.add(piece.creatureId);
    }
  }
  assert.ok(swims("corgann") && !swims("stagh-nd-6"));
  assert.deepEqual([...inDeep], ["corgann"]);
});

test("a Correnteza corta o mapa e diz para onde arrasta", () => {
  for (const title of WATER_PLACE_NAMES) {
    for (let i = 0; i < 100; i += 1) {
      const seed = `corrente:${title}:${i}`;
      const event = combatEvent(title);
      const map = createWaterTacticalMap(event, { seed, river: true });
      const { scene } = map;
      const party = partyOf(scene);
      const far = party[0].x < scene.width / 2 ? [scene.width - 2, scene.width - 1] : [0, 1];
      const near = reachable(scene, party, new Set(["current"]));
      assert.ok([...near].every((at) => !far.includes(at % scene.width)), seed);

      const up = getWaterVariation(seed, event.id).flipV;
      assert.equal(map.flow, up ? "up" : undefined, seed);
      const [{ name, effect }] = map.terrain.features;
      assert.equal(name, "Correnteza (fenômeno)");
      assert.match(effect, up ? /para a borda de cima do mapa/ : /para a borda de baixo do mapa/);
      const bubbles = scene.features.flatMap(({ indices }) => indices);
      assert.ok(bubbles.every((at) => scene.terrain[at] !== "current"), seed);
    }
    const calm = createWaterTacticalMap(combatEvent(title), { seed: "calma" });
    assert.ok(!calm.scene.terrain.includes("current") && calm.flow === undefined, title);
  }
});

test("bolhas de ar só no fundo do poço", () => {
  for (const key of [...WATER_PLACE_NAMES, ...WATER_BOSS_FLOORS]) {
    const event = typeof key === "number" ? bossEvent(key) : combatEvent(key);
    const { theme, scene: { features } } = createWaterTacticalMap(event, { seed: "bolhas" });
    assert.equal(theme, "agua");
    if (key !== "O poço azul") assert.deepEqual(features, [], String(key));
    else {
      assert.deepEqual(features.map(({ type, label }) => [type, label]), [["air-bubble", "Bolha de ar"]]);
      assert.equal(features[0].indices.length, 24);
    }
  }
});

test("os chefes e quem luta com eles começam nos lugares aprovados", () => {
  for (const floor of WATER_BOSS_FLOORS) {
    const event = bossEvent(floor);
    const map = createWaterTacticalMap(event);
    const { scene } = map;
    const { boss, guards } = getWaterLayout(floor);
    const [leader, ...others] = foesOf(scene);
    assert.equal(leader.kind, "boss");
    assert.deepEqual([leader, ...others].map(({ x, y }) => [x, y]), [boss, ...guards], String(floor));
    assertPieces(scene, ({ side }) => floor === 45 && side === "enemy", String(floor));
    assert.deepEqual(createWaterTacticalMap(event, { seed: "outra", river: true }), map);

    const adjusted = withCreatureAdded(event.node.resolvedEncounter, creatureItem("glacioll"));
    const extra = createWaterTacticalMap({ ...event, node: { resolvedEncounter: adjusted } });
    assert.deepEqual(foesOf(extra.scene).slice(0, 1 + others.length), [leader, ...others], String(floor));
    assertPieces(extra.scene, ({ creatureId }) => floor === 45 && creatureId !== "glacioll", `${floor} + glacioll`);
  }
  const kraken = createWaterTacticalMap(bossEvent(45)).scene;
  for (const piece of foesOf(kraken)) {
    assert.ok(tilesOf(piece, kraken.width).every((at) => kraken.terrain[at] === "deep-water"), piece.name);
  }
});

test("sem mapa próprio devolve null", () => {
  const event = combatEvent(WATER_PLACE_NAMES[0]);
  for (const input of [{ ...event, kind: "challenge" }, { ...event, title: "Fornalha vazia" }, { ...event, node: {} }]) {
    assert.equal(createWaterTacticalMap(input), null);
  }
});

test("cabe no QR e chega igual aos jogadores", async () => {
  for (const [key] of APPROVED) {
    for (const river of typeof key === "number" ? [false] : [false, true]) {
      const event = typeof key === "number" ? bossEvent(key) : combatEvent(key, [creatureItem("stagh-nd-6", 5), creatureItem("lula-gigante")]);
      const map = createWaterTacticalMap(event, { seed: "qr-2", river });
      const scene = toPlayerScene(map);
      const code = await packPlayerScene(scene);
      assert.ok(code.length <= 1900, `${key} (correnteza: ${river}): ${code.length} caracteres`);
      const received = await unpackPlayerScene(code);
      assert.deepEqual(received, scene);
      assert.deepEqual([received.theme, received.ground, received.flow], ["agua", map.ground, map.flow], String(key));
    }
  }
});
