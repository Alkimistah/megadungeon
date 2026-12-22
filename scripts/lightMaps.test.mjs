import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import test from "node:test";
import { getCreatureById } from "../src/creatureCatalog/index.js";
import { withCreatureAdded } from "../src/encounterCreatureHealth.js";
import { pickEncounterGroupComposition } from "../src/encounterGroupComposition.js";
import { LIGHT_BOSS_FLOORS, LIGHT_PLACE_NAMES, createLightTacticalMap, getLightLayout } from "../src/planes/lightMaps.js";
import { lightPlane } from "../src/planes/lightPlane.js";
import { createRng } from "../src/random.js";
import { createStandaloneTacticalState } from "../src/tacticalEncounterSession.js";
import { packPlayerScene, toPlayerScene, unpackPlayerScene } from "../src/tacticalShare.js";

// nome → [desenho normal, desenho espelhado, com lados trocados e Miragem]
const APPROVED = [
  ["Corredor dos vitrais", "2d7af05d12a52c4f", "cbeb0583deaaa297"],
  ["Pátio do meio-dia", "66655e486b61bf92", "8a825459469e5b6f"],
  ["Jardim de cristal", "aa3033b3eef4d032", "2f0fc5fda0a05add"],
  ["Galeria dos espelhos", "bb93a7d17221b433", "9c38d18758d7f640"],
  ["Biblioteca em branco", "f85969b907d699f8", "b80d0d5309046f85"],
  ["Escadaria branca", "82dce584677708f1", "dd68cc35411768ec"],
  [35, "013756921185c437", "013756921185c437"],
  [40, "57c80caf169f9030", "57c80caf169f9030"],
  [45, "07d80c03b7945f31", "07d80c03b7945f31"],
  [50, "794fa86d2c67be18", "794fa86d2c67be18"]
];

const BOSS_ITEMS = {
  35: [["probo", 1]],
  40: [["totem-do-pai-de-tudo-aspecto-de-azgher", 1]],
  45: [["allaraz-nd-13", 1]],
  50: [["muhir", 1], ["protetor-nd-9", 2]]
};
const BLOCKED = new Set(["wall", "obstacle"]);

const creatureItem = (creatureId, quantity = 1) => ({ kind: "creature", creatureId, quantity });
const partyOf = ({ pieces }) => pieces.filter(({ kind }) => kind === "party");
const foesOf = ({ pieces }) => pieces.filter(({ side }) => side === "enemy");

function combatEvent(title, items = [creatureItem("protetor", 2)], id = "floor-31-combat-1") {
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

const cellsOf = (scene, type) => new Set(scene.features.find((feature) => feature.type === type)?.indices);

function assertPieces(scene, context) {
  const occupied = new Set();
  const beams = cellsOf(scene, "light-beam");
  for (const piece of scene.pieces) {
    assert.ok(piece.x >= 0 && piece.y >= 0 && piece.x + piece.width <= scene.width && piece.y + piece.height <= scene.height, context);
    for (const at of tilesOf(piece, scene.width)) {
      assert.ok(!BLOCKED.has(scene.terrain[at]), `${context}: ${piece.name} em ${scene.terrain[at]}`);
      assert.ok(!beams.has(at), `${context}: ${piece.name} começa num feixe`);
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
        if (visited.has(at) || BLOCKED.has(terrain[at]) || avoid.has(at)) continue;
        visited.add(at);
        queue.push(at);
      }
    }
  }
  return visited;
}

function* combats(title, floor, target, count) {
  const catalog = lightPlane.rosters[floor].map((id) => {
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

test("os desenhos e os textos da luz são os aprovados", () => {
  assert.deepEqual([...LIGHT_PLACE_NAMES, ...LIGHT_BOSS_FLOORS], APPROVED.map(([key]) => key));
  for (const [key, normal, varied] of APPROVED) {
    const alternate = getLightLayout(key, { flipH: true, flipV: true, swap: true, river: createRng("rio") });
    assert.equal(layoutHash(getLightLayout(key)), normal, String(key));
    assert.equal(layoutHash(alternate), varied, String(key));
  }
});

test("posições válidas em qualquer sorteio da luz", () => {
  for (const title of LIGHT_PLACE_NAMES) {
    for (const [floor, target] of [[31, 9], [31, 10], [31, 11], [41, 11], [41, 12], [41, 13]]) {
      for (const { event, seed } of combats(title, floor, target, 40)) {
        const { items } = event.node.resolvedEncounter;
        for (const river of [false, true]) {
          const { scene, enemyCount } = createLightTacticalMap(event, { seed, river });
          const party = partyOf(scene);
          const enemies = foesOf(scene);
          const context = `${seed} (miragem: ${river})`;
          assert.equal(party.length, 8, context);
          const total = items.reduce((sum, { quantity }) => sum + quantity, 0);
          assert.equal(enemies.length, total + (river ? 2 : 0), context);
          assert.equal(enemyCount, total, context);
          assertPieces(scene, context);
          const walkable = reachable(scene, party);
          for (const { x, y } of enemies) assert.ok(walkable.has(y * scene.width + x), context);
        }
      }
    }
  }
});

test("dá para ir a pé até a área dos inimigos em todo lugar da luz", () => {
  for (const title of LIGHT_PLACE_NAMES) {
    for (const swap of [false, true]) {
      const { width, height, terrain, party, area: [ax, ay, aw, ah] } = getLightLayout(title, { swap });
      const walkable = reachable({ width, height, terrain }, party.map(([x, y]) => ({ x, y })));
      assert.ok([...walkable].some((at) => at % width >= ax && at % width < ax + aw && Math.floor(at / width) >= ay && Math.floor(at / width) < ay + ah), title);
    }
  }
});

test("todo mapa da luz explica a regra do plano, os feixes e os cristais", () => {
  for (const [key] of APPROVED) {
    const { features } = getLightLayout(key);
    const textOf = (name) => features.find((feature) => feature.name === name);
    assert.match(textOf("Nada se esconde").effect, /Ninguém fica invisível/, String(key));
    assert.ok(features.some(({ effect }) => /ofuscado por 1 rodada \(–2 em ataques e em Percepção\).*Vale para os dois lados/.test(effect)), String(key));
    assert.match(textOf("Cristais").effect, /ação de movimento/, String(key));
    assert.equal(textOf("Para o mestre").hidden, true, String(key));
  }
});

test("todo feixe sai de um cristal e para na primeira parede ou obstáculo", () => {
  for (const [key] of APPROVED) {
    const { marks, terrain, width, height } = getLightLayout(key);
    const beams = new Set(marks["light-beam"]);
    const crystals = marks["light-crystal"];
    assert.ok(crystals.length >= 2, `${key}: o fenômeno Feixes de luz precisa de dois cristais`);
    for (const at of crystals) assert.equal(terrain[at], "obstacle", String(key));
    const covered = new Set();
    for (const crystal of crystals) {
      for (const [dx, dy] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) {
        let [x, y] = [crystal % width + dx, Math.floor(crystal / width) + dy];
        if (!beams.has(y * width + x) || x < 0 || x >= width) continue;
        while (x >= 0 && y >= 0 && x < width && y < height && !BLOCKED.has(terrain[y * width + x])) {
          assert.ok(beams.has(y * width + x), `${key}: feixe interrompido em ${x},${y}`);
          covered.add(y * width + x);
          x += dx;
          y += dy;
        }
      }
    }
    assert.equal(covered.size, beams.size, String(key));
  }
});

test("os mapas obrigam a lidar com a luz, como os textos dizem", () => {
  // Sem pisar num feixe, até onde o grupo chega?
  const crossesUnlit = (key, blocked = []) => {
    const { width, height, terrain, party, area, boss, marks } = getLightLayout(key);
    const avoid = new Set([...marks["light-beam"], ...blocked]);
    const [tx, ty] = boss ?? [area[0] + area[2] - 1, area[1] + Math.floor(area[3] / 2)];
    return reachable({ width, height, terrain }, party.map(([x, y]) => ({ x, y })), avoid).has(ty * width + tx);
  };
  for (const key of ["Corredor dos vitrais", "Galeria dos espelhos", "Escadaria branca", 35, 50]) assert.equal(crossesUnlit(key), false, String(key));
  for (const [key, detour] of [["Pátio do meio-dia", "advantage"], ["Jardim de cristal", "difficult"]]) {
    const cells = getLightLayout(key).terrain.flatMap((tile, at) => tile === detour ? [at] : []);
    assert.equal(crossesUnlit(key), true, key);
    assert.equal(crossesUnlit(key, cells), false, `${key}: o único caminho sem feixe passa por ${detour}`);
  }
});

test("os espelhos ficam em paredes e só na galeria", () => {
  for (const [key] of APPROVED) {
    const { marks, terrain } = getLightLayout(key);
    assert.equal("mirror" in marks, key === "Galeria dos espelhos", String(key));
    for (const at of marks.mirror ?? []) assert.equal(terrain[at], "wall");
  }
});

test("Miragem: dois inimigos falsos, que só o mestre reconhece", () => {
  const items = [creatureItem("protetor", 2), creatureItem("fado")];
  const orders = new Set();
  for (let i = 0; i < 60; i += 1) {
    const map = createLightTacticalMap(combatEvent("Pátio do meio-dia", items), { seed: `miragem-${i}`, river: true });
    const foes = foesOf(map.scene);
    const fakes = foes.filter(({ id }) => id.startsWith("mirage:"));
    assert.equal(fakes.length, 2);
    assert.equal(map.enemyCount, 3);
    for (const { name, creatureId } of fakes) {
      assert.match(name, /^Miragem de (Protetor|Fado)$/);
      assert.equal(creatureId, undefined);
    }
    orders.add(foes.map(({ id }) => id.startsWith("mirage:") ? "f" : "v").join(""));

    const { pieces } = createStandaloneTacticalState(map.scene, ["cinza"]);
    const player = toPlayerScene(map, pieces);
    assert.doesNotMatch(JSON.stringify(player), /mirage|Miragem de|Reflexos|Para o mestre/);
    const keys = player.pieces.filter(({ side }) => side === "enemy").map((piece) => Object.keys(piece).join());
    assert.equal(new Set(keys).size, 1, "as peças falsas têm os mesmos campos das outras");
    assert.deepEqual(new Set(player.pieces.filter(({ side }) => side === "enemy").map(({ art }) => art)), new Set(["construct", "spirit"]));
  }
  // Com 3 verdadeiros e 2 falsos há 10 ordens possíveis: todas aparecem, e o número da peça não diz nada.
  assert.equal(orders.size, 10);

  const calm = createLightTacticalMap(combatEvent("Pátio do meio-dia", items), { seed: "miragem-0" });
  assert.equal(foesOf(calm.scene).length, 3);
  assert.ok(calm.terrain.features.every(({ name }) => !/Miragem|Reflexos/.test(name)));
});

test("os chefes da luz e quem luta com eles começam nos lugares aprovados", () => {
  for (const floor of LIGHT_BOSS_FLOORS) {
    const event = bossEvent(floor);
    const map = createLightTacticalMap(event);
    const { scene } = map;
    const { boss, guards } = getLightLayout(floor);
    const [leader, ...others] = foesOf(scene);
    assert.equal(leader.kind, "boss");
    assert.deepEqual([leader, ...others].map(({ x, y }) => [x, y]), [boss, ...guards.slice(0, others.length)], String(floor));
    assertPieces(scene, String(floor));
    assert.deepEqual(createLightTacticalMap(event, { seed: "outra", river: true }), map);

    const adjusted = withCreatureAdded(event.node.resolvedEncounter, creatureItem("protetor"));
    const extra = createLightTacticalMap({ ...event, node: { resolvedEncounter: adjusted } });
    assert.deepEqual(foesOf(extra.scene).slice(0, 1 + others.length), [leader, ...others], String(floor));
    assertPieces(extra.scene, `${floor} + protetor`);
  }
});

test("o piso e o tema chegam ao mapa", () => {
  const ground = Object.fromEntries(APPROVED.map(([key]) => [key, getLightLayout(key).ground ?? null]));
  assert.deepEqual(ground, {
    "Corredor dos vitrais": "vitrais", "Pátio do meio-dia": "patio", "Jardim de cristal": "cristal", "Galeria dos espelhos": "espelhos",
    "Biblioteca em branco": "biblioteca", "Escadaria branca": "escada", 35: "tribunal", 40: "pasto", 45: "oficina", 50: "honra"
  });
  assert.equal(createLightTacticalMap(combatEvent("Jardim de cristal"), { seed: "tema" }).theme, "luz");
});

test("sem mapa da luz próprio devolve null", () => {
  const event = combatEvent(LIGHT_PLACE_NAMES[0]);
  for (const input of [{ ...event, kind: "challenge" }, { ...event, title: "Fornalha vazia" }, { ...event, node: {} }]) {
    assert.equal(createLightTacticalMap(input), null);
  }
});

test("o mapa da luz cabe no QR e chega igual aos jogadores", async () => {
  for (const [key] of APPROVED) {
    for (const river of typeof key === "number" ? [false] : [false, true]) {
      const event = typeof key === "number" ? bossEvent(key) : combatEvent(key, [creatureItem("protetor", 5), creatureItem("golem-de-espelhos")]);
      const map = createLightTacticalMap(event, { seed: "qr-2", river });
      const scene = toPlayerScene(map);
      const code = await packPlayerScene(scene);
      assert.ok(code.length <= 1900, `${key} (miragem: ${river}): ${code.length} caracteres`);
      const received = await unpackPlayerScene(code);
      assert.deepEqual(received, scene);
      assert.deepEqual([received.theme, received.ground, received.flow], ["luz", map.ground, map.flow], String(key));
    }
  }
});
