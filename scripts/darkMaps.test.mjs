import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import test from "node:test";
import { getCreatureById } from "../src/creatureCatalog/index.js";
import { withCreatureAdded } from "../src/encounterCreatureHealth.js";
import { pickEncounterGroupComposition } from "../src/encounterGroupComposition.js";
import { DARK_BOSS_FLOORS, DARK_PLACE_NAMES, createDarkTacticalMap, getDarkLayout } from "../src/planes/darkMaps.js";
import { darkPlane } from "../src/planes/darkPlane.js";
import { createRng } from "../src/random.js";
import { packPlayerScene, toPlayerScene, unpackPlayerScene } from "../src/tacticalShare.js";

// nome → [desenho normal, desenho espelhado, com lados trocados e Escuridão faminta]
const APPROVED = [
  ["Cripta sem nomes", "df280912d5df08ff", "8035cc277c729b37"],
  ["Procissão de velas", "34248dd9a941a4c9", "7379ce60a905da47"],
  ["Teatro vazio", "55107d5aefc1247c", "afb5fc15a6776b28"],
  ["Bosque sem folhas", "6fada80c37e75be0", "cf8cbc31b0b77107"],
  ["Rua das janelas apagadas", "f7416dd3b26040bd", "1a41686288df8b90"],
  ["Passarelas cegas", "de6b928288977241", "40d2b0f165c45ce9"],
  [35, "c40f25a523671c84", "c40f25a523671c84"],
  [40, "0b8f2d5dbd629c2a", "0b8f2d5dbd629c2a"],
  [45, "4f89ca29135940c1", "4f89ca29135940c1"],
  [50, "c07c4bc689ea1cc5", "c07c4bc689ea1cc5"]
];

const BOSS_ITEMS = {
  35: [["aranha-ossea", 1]],
  40: [["couatl-das-trevas", 1]],
  45: [["tirano-ocular", 1]],
  50: [["dabbus", 1], ["mastim-das-sombras-nd-9", 2]]
};
// O fosso barra a passagem a pé, e ninguém começa nele nem numa passarela.
const BLOCKED = new Set(["wall", "obstacle", "tree", "pit"]);
const NO_START = new Set([...BLOCKED, "bridge"]);

const creatureItem = (creatureId, quantity = 1) => ({ kind: "creature", creatureId, quantity });
const partyOf = ({ pieces }) => pieces.filter(({ kind }) => kind === "party");
const foesOf = ({ pieces }) => pieces.filter(({ side }) => side === "enemy");

function combatEvent(title, items = [creatureItem("mastim-das-sombras", 2)], id = "floor-31-combat-1") {
  return { kind: "combat", title, id, node: { resolvedEncounter: { items } } };
}

function bossEvent(floor) {
  return {
    kind: "boss", title: "Chefe", id: `floor-${floor}-boss`,
    node: { resolvedEncounter: { items: BOSS_ITEMS[floor].map(([id, quantity]) => creatureItem(id, quantity)) } }
  };
}

function layoutHash({ width, height, terrain, terrainBase, smoke, marks = null, party, area, boss, guards, ground = null, flow = null, name, effect, features }) {
  return createHash("sha256")
    .update(JSON.stringify([width, height, terrain, terrainBase, smoke, marks, party, area, boss, guards, ground, flow, name, effect, features]))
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
  const catalog = darkPlane.rosters[floor].map((id) => {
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

test("os desenhos e os textos das trevas são os aprovados", () => {
  assert.deepEqual([...DARK_PLACE_NAMES, ...DARK_BOSS_FLOORS], APPROVED.map(([key]) => key));
  for (const [key, normal, varied] of APPROVED) {
    const alternate = getDarkLayout(key, { flipH: true, flipV: true, swap: true, river: createRng("rio") });
    assert.equal(layoutHash(getDarkLayout(key)), normal, String(key));
    assert.equal(layoutHash(alternate), varied, String(key));
  }
});

test("posições válidas em qualquer sorteio das trevas", () => {
  for (const title of DARK_PLACE_NAMES) {
    for (const [floor, target] of [[31, 9], [31, 10], [31, 11], [41, 11], [41, 12], [41, 13]]) {
      for (const { event, seed } of combats(title, floor, target, 40)) {
        const { items } = event.node.resolvedEncounter;
        for (const river of [false, true]) {
          const { scene, enemyCount } = createDarkTacticalMap(event, { seed, river });
          const party = partyOf(scene);
          const enemies = foesOf(scene);
          const context = `${seed} (faminta: ${river})`;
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

test("dá para ir a pé até a área dos inimigos em todo lugar das trevas", () => {
  for (const title of DARK_PLACE_NAMES) {
    for (const swap of [false, true]) {
      const { width, height, terrain, party, area: [ax, ay, aw, ah] } = getDarkLayout(title, { swap });
      const walkable = reachable({ width, height, terrain }, party.map(([x, y]) => ({ x, y })));
      assert.ok([...walkable].some((at) => at % width >= ax && at % width < ax + aw && Math.floor(at / width) >= ay && Math.floor(at / width) < ay + ah), title);
    }
  }
});

test("todo mapa das trevas explica a escuridão, e só o mestre vê como perceber", () => {
  for (const [key] of APPROVED) {
    const { features } = getDarkLayout(key);
    const dark = features.find(({ name }) => name === "Escuridão total");
    assert.match(dark.effect, /só se vê até 3m.*camuflagem total \(50% de falha\).*pode se esconder.*conta como cega.*Quem ataca ou lança magia fica visível/, String(key));
    assert.ok(!dark.hidden, String(key));
    assert.equal(features.find(({ name }) => name === "Para o mestre").hidden, true, String(key));
    assert.equal(terrainHas(key, "pit"), features.some(({ name }) => ["Fosso", "Covas abertas", "Poço"].includes(name)), String(key));
  }
});

function terrainHas(key, type) {
  return getDarkLayout(key).terrain.includes(type);
}

test("cada luz acesa cobre 3 m em volta e tem explicação", () => {
  const lit = new Set();
  for (const [key] of APPROVED) {
    for (const flipH of [false, true]) {
      const { marks = {}, terrain, width, features } = getDarkLayout(key, { flipH });
      const cells = marks["dim-light"] ?? [];
      if (!cells.length) continue;
      lit.add(key);
      assert.ok(features.some(({ effect }) => effect.includes("não conta como cego")), String(key));
      for (const at of cells) {
        assert.notEqual(terrain[at], "wall", String(key));
        const [x, y] = [at % width, Math.floor(at / width)];
        assert.ok(cells.some((lamp) => terrain[lamp] === "obstacle" && Math.abs(lamp % width - x) + Math.abs(Math.floor(lamp / width) - y) <= 2), String(key));
      }
    }
  }
  assert.deepEqual([...lit], ["Procissão de velas", "Bosque sem folhas", "Rua das janelas apagadas", 40, 50]);
});

test("Escuridão faminta: todos cegos, e as luzes se apagam", () => {
  for (const title of DARK_PLACE_NAMES) {
    const hungry = createDarkTacticalMap(combatEvent(title), { seed: "fome", river: true });
    const [{ name, effect }] = hungry.terrain.features;
    assert.equal(name, "Escuridão faminta (fenômeno)");
    assert.match(effect, /cegos até o fim do combate, inclusive os inimigos/);
    assert.ok(hungry.scene.features.every(({ type }) => type !== "dim-light"), title);
    const calm = createDarkTacticalMap(combatEvent(title), { seed: "fome" });
    assert.ok(calm.terrain.features.every((feature) => feature.name !== name), title);
  }
});

test("as teias da aranha só aparecem para o mestre", () => {
  const map = createDarkTacticalMap(bossEvent(35));
  const webs = map.scene.features.find(({ type }) => type === "shadow-web");
  assert.equal(webs.indices.length, 9 * 4);
  assert.ok(webs.indices.every((at) => map.scene.terrain[at] === "floor"));
  const party = new Set(partyOf(map.scene).map(({ x, y }) => y * map.scene.width + x));
  assert.ok(webs.indices.every((at) => !party.has(at)));
  const player = toPlayerScene(map);
  assert.ok(player.features.every(({ type }) => type !== "shadow-web"));
  assert.doesNotMatch(JSON.stringify(player.info), /[Tt]eias de trevas|Para o mestre/);
});

test("os chefes das trevas e quem luta com eles começam nos lugares aprovados", () => {
  for (const floor of DARK_BOSS_FLOORS) {
    const event = bossEvent(floor);
    const map = createDarkTacticalMap(event);
    const { scene } = map;
    const { boss, guards } = getDarkLayout(floor);
    const [leader, ...others] = foesOf(scene);
    assert.equal(leader.kind, "boss");
    assert.deepEqual([leader, ...others].map(({ x, y }) => [x, y]), [boss, ...guards.slice(0, others.length)], String(floor));
    assertPieces(scene, String(floor));
    assert.deepEqual(createDarkTacticalMap(event, { seed: "outra", river: true }), map);

    const adjusted = withCreatureAdded(event.node.resolvedEncounter, creatureItem("mastim-das-sombras"));
    const extra = createDarkTacticalMap({ ...event, node: { resolvedEncounter: adjusted } });
    assert.deepEqual(foesOf(extra.scene).slice(0, 1 + others.length), [leader, ...others], String(floor));
    assertPieces(extra.scene, `${floor} + mastim-das-sombras`);
  }
});

test("o piso e o tema chegam ao mapa", () => {
  const ground = Object.fromEntries(APPROVED.map(([key]) => [key, getDarkLayout(key).ground ?? null]));
  assert.deepEqual(ground, {
    "Cripta sem nomes": "cripta", "Procissão de velas": "velas", "Teatro vazio": "teatro", "Bosque sem folhas": "bosque",
    "Rua das janelas apagadas": "rua", "Passarelas cegas": "passarela", 35: "covil", 40: "lua", 45: "olho", 50: "contrato"
  });
  assert.equal(createDarkTacticalMap(combatEvent("Teatro vazio"), { seed: "tema" }).theme, "trevas");
});

test("sem mapa das trevas próprio devolve null", () => {
  const event = combatEvent(DARK_PLACE_NAMES[0]);
  for (const input of [{ ...event, kind: "challenge" }, { ...event, title: "Fornalha vazia" }, { ...event, node: {} }]) {
    assert.equal(createDarkTacticalMap(input), null);
  }
});

test("o mapa das trevas cabe no QR e chega igual aos jogadores", async () => {
  for (const [key] of APPROVED) {
    for (const river of typeof key === "number" ? [false] : [false, true]) {
      const event = typeof key === "number" ? bossEvent(key) : combatEvent(key, [creatureItem("mastim-das-sombras", 5), creatureItem("quimera-zumbi")]);
      const map = createDarkTacticalMap(event, { seed: "qr-2", river });
      const scene = toPlayerScene(map);
      const code = await packPlayerScene(scene);
      assert.ok(code.length <= 1900, `${key} (faminta: ${river}): ${code.length} caracteres`);
      const received = await unpackPlayerScene(code);
      assert.deepEqual(received, scene);
      assert.deepEqual([received.theme, received.ground, received.flow], ["trevas", map.ground, map.flow], String(key));
    }
  }
});
