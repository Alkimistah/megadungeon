import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import test from "node:test";
import { getCreatureById } from "../src/creatureCatalog/index.js";
import { withCreatureAdded } from "../src/encounterCreatureHealth.js";
import { pickEncounterGroupComposition } from "../src/encounterGroupComposition.js";
import { EARTH_BOSS_FLOORS, EARTH_PLACE_NAMES, createEarthTacticalMap, getEarthLayout } from "../src/planes/earthMaps.js";
import { createRng } from "../src/random.js";
import { packPlayerScene, toPlayerScene, unpackPlayerScene } from "../src/tacticalShare.js";

// nome → [desenho normal, desenho espelhado, com lados trocados, Desabamento e Areia movediça]
const APPROVED = [
  ["Mina abandonada", "90cc14380c064400", "8ce01d3d2094b145"],
  ["Floresta petrificada", "8f1c3adea25b5199", "ce0f6e7654e73cba"],
  ["Campo de cristais", "e964787bde4963eb", "2302b0303b3f13af"],
  ["Fenda aberta", "a3db9206722f947b", "f5d6722160af6ec0"],
  ["Terraços em degraus", "292cb79fb2ed70ca", "e31d732dc634a7e0"],
  ["Caverna de lama", "c36d419120fd62be", "40b125cad9ff3c03"],
  [35, "903aa194daa95d50", "14a47be51c400bb6"],
  [40, "b7aa9edaad3a65cc", "8461ef3a0a738d9e"],
  [45, "41145aa41ef72a58", "7ec101324665f203"],
  [50, "c822d27a211aaf58", "f238b327c325e844"]
];

const ROSTERS = {
  31: ["matilha-de-terriers", "pamgra", "anciao-das-rochas", "ankthyr", "bulette", "kemooz", "gigante-das-rochas", "golem-de-barro-nd-8",
    "golem-de-pedra-nd-9", "gargula-assassina-nd-5", "defensor-rochoso", "basilisco-nd-5", "cocatriz-real", "trog-rei-dos-tuneis",
    "tausideros", "troll-das-cavernas"],
  41: ["matilha-de-terriers-nd-8", "pamgra-nd-9", "anciao-das-rochas-nd-10", "ankthyr-nd-10", "bulette-nd-9", "kemooz-nd-10",
    "gigante-das-rochas-nd-11", "golem-de-barro", "golem-de-pedra-nd-11", "gargula-assassina-nd-8", "defensor-rochoso-nd-10",
    "basilisco-nd-8", "cocatriz-real-nd-9", "trog-rei-dos-tuneis-nd-8", "tausideros-nd-10", "troll-das-cavernas-nd-10"]
};
const BOSS_ITEMS = {
  35: [["euriade", 1]],
  40: [["gigante-bicefalo-nd-12", 1]],
  45: [["tanaloom", 1]],
  50: [["verme-da-rocha-nd-15", 1], ["bulette-nd-9", 2]]
};
const BLOCKED = new Set(["wall", "cliff", "obstacle", "abyss"]);
const NO_START = new Set([...BLOCKED, "steep-slope"]);
const SAND_GROUND = new Set(["floor", "loose-earth", "difficult", "swamp"]);

const creatureItem = (creatureId, quantity = 1) => ({ kind: "creature", creatureId, quantity });
const partyOf = ({ pieces }) => pieces.filter(({ kind }) => kind === "party");
const foesOf = ({ pieces }) => pieces.filter(({ side }) => side === "enemy");

function combatEvent(title, items = [creatureItem("pamgra", 2)], id = "floor-31-combat-1") {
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
      assert.ok(!NO_START.has(scene.terrain[at]), `${context}: ${piece.name} em ${scene.terrain[at]}`);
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
  const catalog = ROSTERS[floor].map((id) => {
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

test("os desenhos e os textos da terra são os aprovados", () => {
  assert.deepEqual([...EARTH_PLACE_NAMES, ...EARTH_BOSS_FLOORS], APPROVED.map(([key]) => key));
  for (const [key, normal, varied] of APPROVED) {
    const alternate = getEarthLayout(key, { flipH: true, flipV: true, swap: true, river: createRng("rio"), hazard: createRng("areia") });
    assert.equal(layoutHash(getEarthLayout(key)), normal, String(key));
    assert.equal(layoutHash(alternate), varied, String(key));
  }
});

test("posições válidas em qualquer sorteio da terra", () => {
  for (const title of EARTH_PLACE_NAMES) {
    for (const [floor, target] of [[31, 9], [31, 10], [31, 11], [41, 11], [41, 12], [41, 13]]) {
      for (const { event, seed } of combats(title, floor, target, 40)) {
        const { items } = event.node.resolvedEncounter;
        for (const [river, hazard] of [[false, false], [true, false], [false, true], [true, true]]) {
          const { scene, enemyCount } = createEarthTacticalMap(event, { seed, river, hazard });
          const party = partyOf(scene);
          const enemies = foesOf(scene);
          const context = `${seed} (desabamento: ${river}, areia: ${hazard})`;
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

test("o Desabamento põe escombros e fecha uma passagem", () => {
  for (const title of EARTH_PLACE_NAMES) {
    for (let i = 0; i < 20; i += 1) {
      const map = createEarthTacticalMap(combatEvent(title), { seed: `desabamento:${i}`, river: true });
      assert.ok(map.scene.terrain.includes("rubble"), title);
      const [{ name, effect }] = map.terrain.features;
      assert.equal(name, "Desabamento (fenômeno)");
      assert.match(effect, /^Escombros espalhados: terreno difícil que dá cobertura leve\. Desabou .+\.$/);
    }
    const calm = createEarthTacticalMap(combatEvent(title), { seed: "calma" });
    assert.ok(!calm.scene.terrain.includes("rubble"), title);
    assert.ok(calm.terrain.features.every(({ name }) => name !== "Desabamento (fenômeno)"), title);
  }
  assert.match(createEarthTacticalMap(combatEvent("Fenda aberta"), { seed: "ponte", river: true }).terrain.features[0].effect, /uma das duas pontes/);
});

test("a Areia movediça fica escondida e só aparece para o mestre", async () => {
  for (const key of [...EARTH_PLACE_NAMES, ...EARTH_BOSS_FLOORS]) {
    const event = typeof key === "number" ? bossEvent(key) : combatEvent(key);
    for (let i = 0; i < 10; i += 1) {
      const map = createEarthTacticalMap(event, { seed: `areia:${i}`, hazard: true });
      const { scene } = map;
      assert.deepEqual(scene.features.map(({ type, label }) => [type, label]), [["quicksand", "Areia movediça"]], String(key));
      const sand = scene.features[0].indices;
      assert.equal(sand.length, 32, String(key));
      assert.ok(sand.every((at) => SAND_GROUND.has(scene.terrain[at])), String(key));
      for (const { x, y } of partyOf(scene)) {
        assert.ok(sand.every((at) => Math.max(Math.abs(at % scene.width - x), Math.abs(Math.floor(at / scene.width) - y)) > 2), String(key));
      }
      const hint = map.terrain.features.find(({ name }) => name === "Areia movediça (fenômeno)");
      assert.equal(hint.hidden, true, String(key));

      const players = toPlayerScene(map);
      assert.deepEqual(players.features, [], String(key));
      assert.ok(players.info.features.every(({ name }) => !/Areia movediça/.test(name)), String(key));
      assert.doesNotMatch(JSON.stringify(players), /quicksand|Areia movediça|hidden/);
    }
    const calm = createEarthTacticalMap(event, { seed: "sem-areia" });
    assert.deepEqual(calm.scene.features, [], String(key));
  }
});

test("os chefes da terra e quem luta com eles começam nos lugares aprovados", () => {
  for (const floor of EARTH_BOSS_FLOORS) {
    const event = bossEvent(floor);
    const map = createEarthTacticalMap(event);
    const { scene } = map;
    const { boss, guards } = getEarthLayout(floor);
    const [leader, ...others] = foesOf(scene);
    assert.equal(leader.kind, "boss");
    assert.deepEqual([leader, ...others].map(({ x, y }) => [x, y]), [boss, ...guards.slice(0, others.length)], String(floor));
    assertPieces(scene, String(floor));
    assert.deepEqual(createEarthTacticalMap(event, { seed: "outra", river: true }), map);

    const adjusted = withCreatureAdded(event.node.resolvedEncounter, creatureItem("pamgra"));
    const extra = createEarthTacticalMap({ ...event, node: { resolvedEncounter: adjusted } });
    assert.deepEqual(foesOf(extra.scene).slice(0, 1 + others.length), [leader, ...others], String(floor));
    assertPieces(extra.scene, `${floor} + pamgra`);
  }
  const worm = foesOf(createEarthTacticalMap(bossEvent(50)).scene)[0];
  assert.deepEqual([worm.x, worm.y, worm.width, worm.height], [12, 6, 6, 6]);
});

test("a terra solta e o tema chegam ao mapa", () => {
  const ground = Object.fromEntries([...EARTH_PLACE_NAMES, ...EARTH_BOSS_FLOORS].map((key) => [key, getEarthLayout(key).ground ?? null]));
  assert.deepEqual(ground, {
    "Mina abandonada": "mina", "Floresta petrificada": "floresta", "Campo de cristais": "cristais", "Fenda aberta": null,
    "Terraços em degraus": null, "Caverna de lama": "lama", 35: null, 40: null, 45: null, 50: "ninho"
  });
  const forest = getEarthLayout("Floresta petrificada").terrain;
  assert.ok(forest.filter((tile) => tile === "loose-earth").length > forest.length / 2);
  assert.equal(createEarthTacticalMap(combatEvent("Mina abandonada"), { seed: "tema" }).theme, "terra");
});

test("sem mapa da terra próprio devolve null", () => {
  const event = combatEvent(EARTH_PLACE_NAMES[0]);
  for (const input of [{ ...event, kind: "challenge" }, { ...event, title: "Fornalha vazia" }, { ...event, node: {} }]) {
    assert.equal(createEarthTacticalMap(input), null);
  }
});

test("o mapa da terra cabe no QR e chega igual aos jogadores", async () => {
  for (const [key] of APPROVED) {
    for (const river of typeof key === "number" ? [false] : [false, true]) {
      const event = typeof key === "number" ? bossEvent(key) : combatEvent(key, [creatureItem("matilha-de-terriers", 5), creatureItem("ankthyr")]);
      const map = createEarthTacticalMap(event, { seed: "qr-2", river, hazard: true });
      const scene = toPlayerScene(map);
      const code = await packPlayerScene(scene);
      assert.ok(code.length <= 1900, `${key} (desabamento: ${river}): ${code.length} caracteres`);
      const received = await unpackPlayerScene(code);
      assert.deepEqual(received, scene);
      assert.deepEqual([received.theme, received.ground], ["terra", map.ground], String(key));
    }
  }
});
