import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import test from "node:test";
import { getCreatureById } from "../src/creatureCatalog/index.js";
import { withCreatureAdded } from "../src/encounterCreatureHealth.js";
import { pickEncounterGroupComposition } from "../src/encounterGroupComposition.js";
import { FIRE_BOSS_FLOORS, FIRE_PLACE_NAMES, createFireTacticalMap, getFireLayout, getFireVariation } from "../src/planes/fireMaps.js";
import { firePlane, getFireRoster } from "../src/planes/firePlane.js";
import { createRng } from "../src/random.js";
import { packPlayerScene, toPlayerScene } from "../src/tacticalShare.js";

const APPROVED = [
  ["Margem do lago de lava", "c6fe1ef9c423acf0", "67afca9a78ebf9f2"],
  ["Escadaria de obsidiana", "e37f6ea7c7fcaaa8", "6f275aa509f32afa"],
  ["Pátio das cinzas", "59d424864d32d224", "a0e5d116524d6899"],
  ["Ninho na rocha quente", "aba291bced76d6c2", "7db2710b776a8c1e"],
  ["Corredor de basalto", "b9ebbdff8d66eec4", "1e70dbcc5956e9fc"],
  ["Fornalha vazia", "5009db7b6c41cdf5", "f5cf1430aeb60efa"],
  [35, "4bfa2d12dc7ebd3b"],
  [40, "6ddb5fc9e319e8ef"],
  [45, "e59aa85c37a7bd5f"],
  [50, "20347d0d05440980"]
];
const BLOCKED = new Set(["wall", "pit", "abyss", "cliff", "escarpment", "obstacle", "lava"]);
const catalog = getFireRoster(31).map(getCreatureById);

function creatureItem(creatureId, quantity = 1) {
  return { kind: "creature", creatureId, quantity };
}

function combatEvent(title, items = [creatureItem("uraghian-adulto")], id = "floor-31-combat-1") {
  return { kind: "combat", title, id, node: { resolvedEncounter: { items } } };
}

function bossEvent(floor) {
  const { title, creatureId } = firePlane.bosses[floor];
  const items = [creatureItem(creatureId)];
  if (floor === 50) items.push(creatureItem("salamandra-guerreira", 2));
  return {
    kind: "boss", title, id: `floor-${floor}-boss`,
    node: { resolvedEncounter: { items } }
  };
}

function layoutHash({ width, height, terrain, terrainBase, smoke, party, area, boss }) {
  return createHash("sha256")
    .update(JSON.stringify([width, height, terrain, terrainBase, smoke, party, area, boss]))
    .digest("hex").slice(0, 16);
}

function* combatSamples(title, count) {
  const totals = [0, 0];
  for (let i = 0; i < count * 10 && totals.some(total => total < count); i += 1) {
    const seed = `${title}:${i}`;
    const { swap } = getFireVariation(seed, "floor-31-combat-1");
    const bucket = Number(swap);
    if (totals[bucket] >= count) continue;
    totals[bucket] += 1;
    const composition = pickEncounterGroupComposition({
      catalog, target: totals[bucket] % 3 ? 10 : 9, type: null, ecology: null,
      profileId: "planes-31-50", rng: createRng(seed)
    });
    assert.ok(composition, seed);
    const items = composition.map(({ creature, quantity }) => creatureItem(creature.id, quantity));
    yield { event: combatEvent(title, items), seed };
  }
  assert.deepEqual(totals, [count, count], title);
}

function assertValidStarts(scene, context) {
  const occupied = new Set();
  for (const piece of scene.pieces) {
    for (let y = piece.y; y < piece.y + piece.height; y += 1) {
      for (let x = piece.x; x < piece.x + piece.width; x += 1) {
        const at = y * scene.width + x;
        assert.ok(x >= 0 && x < scene.width && y >= 0 && y < scene.height, context);
        assert.ok(!BLOCKED.has(scene.terrain[at]) && scene.terrain[at] !== "shallow-lava", context);
        assert.ok(!occupied.has(at), context);
        occupied.add(at);
      }
    }
  }
}

function reachable({ width, height, terrain }, starts, { dry = false, occupied = [] } = {}) {
  const blocked = new Set(occupied);
  const queue = starts.map(({ x, y }) => y * width + x);
  const visited = new Set(queue);
  for (let i = 0; i < queue.length; i += 1) {
    const x = queue[i] % width;
    const y = Math.floor(queue[i] / width);
    for (let dy = -1; dy <= 1; dy += 1) {
      for (let dx = -1; dx <= 1; dx += 1) {
        const column = x + dx;
        const row = y + dy;
        if (column < 0 || column >= width || row < 0 || row >= height) continue;
        const at = row * width + column;
        if (visited.has(at) || blocked.has(at) || BLOCKED.has(terrain[at])) continue;
        if (dry && terrain[at] === "shallow-lava") continue;
        visited.add(at);
        queue.push(at);
      }
    }
  }
  return visited;
}

test("os desenhos são os aprovados", () => {
  for (const [key, normal, varied = normal] of APPROVED) {
    const layout = getFireLayout(key);
    const alternate = getFireLayout(key, {
      flipH: true, flipV: true, swap: true, river: createRng("rio")
    });
    if (typeof key === "number") {
      assert.equal(layout.area, null);
      assert.deepEqual(alternate, layout);
      // Os hashes aprovados dos chefes foram calculados com a área vazia da prévia.
      assert.equal(layoutHash({ ...layout, area: [0, 0, 0, 0] }), normal, String(key));
    } else {
      assert.equal(layout.boss, null);
      assert.equal(layoutHash(layout), normal, String(key));
      assert.equal(layoutHash(alternate), varied, String(key));
    }
    for (const { name, effect } of layout.features) assert.ok(name && effect);
  }
});

test("todo lugar do plano tem mapa", () => {
  assert.deepEqual([...FIRE_PLACE_NAMES].sort(), [...firePlane.places].sort());
  assert.deepEqual(FIRE_BOSS_FLOORS, Object.keys(firePlane.bosses).map(Number));
});

test("posições válidas em qualquer sorteio", () => {
  for (const title of firePlane.places) {
    for (const { event, seed } of combatSamples(title, 100)) {
      for (const river of [false, true]) {
        const context = `${seed} (rio: ${river})`;
        const { scene, enemyCount } = createFireTacticalMap(event, { seed, river });
        const party = scene.pieces.filter(piece => piece.kind === "party");
        const enemies = scene.pieces.filter(piece => piece.kind === "enemy");
        assert.equal(party.length, 8, context);
        assert.equal(enemies.length, event.node.resolvedEncounter.items.reduce((n, item) => n + item.quantity, 0), context);
        assert.equal(enemyCount, enemies.length, context);
        assertValidStarts(scene, context);
        const walkable = reachable(scene, party.slice(0, 1));
        for (const enemy of enemies) assert.ok(walkable.has(enemy.y * scene.width + enemy.x), context);
      }
    }
  }
});

test("posições válidas em qualquer sorteio (41–50, ND 11, 12 e 13, com e sem rio)", () => {
  for (const [floor, target] of [[41, 11], [44, 12], [47, 12], [49, 13]]) {
    const floorCatalog = getFireRoster(floor).map(getCreatureById);
    for (const title of firePlane.places) {
      for (let i = 0; i < 30; i += 1) {
        const seed = `41-50:${floor}:${target}:${title}:${i}`;
        const composition = pickEncounterGroupComposition({
          catalog: floorCatalog,
          target,
          type: null,
          ecology: null,
          profileId: "planes-31-50",
          rng: createRng(seed)
        });
        assert.ok(composition, seed);
        const items = composition.map(({ creature, quantity }) => creatureItem(creature.id, quantity));
        const event = combatEvent(title, items, `floor-${floor}-combat-1`);
        for (const river of [false, true]) {
          const context = `${seed} (rio: ${river})`;
          const { scene, enemyCount } = createFireTacticalMap(event, { seed, river });
          const party = scene.pieces.filter(piece => piece.kind === "party");
          const enemies = scene.pieces.filter(piece => piece.kind === "enemy");
          assert.equal(party.length, 8, context);
          assert.equal(enemies.length, items.reduce((n, item) => n + item.quantity, 0), context);
          assert.equal(enemyCount, enemies.length, context);
          assertValidStarts(scene, context);
          const walkable = reachable(scene, party.slice(0, 1));
          for (const enemy of enemies) assert.ok(walkable.has(enemy.y * scene.width + enemy.x), context);
        }
      }
    }
  }
});

test("o rio corta o mapa", () => {
  for (const title of firePlane.places) {
    for (const { event, seed } of combatSamples(title, 100)) {
      const { scene } = createFireTacticalMap(event, { seed, river: true });
      assert.ok(scene.terrain.includes("shallow-lava"), seed);
      const party = scene.pieces.filter(piece => piece.kind === "party");
      const far = party[0].x < scene.width / 2 ? [scene.width - 2, scene.width - 1] : [0, 1];
      const dry = reachable(scene, party, { dry: true });
      assert.ok([...dry].every(at => !far.includes(at % scene.width)), seed);
    }
  }
});

test("os chefes começam com vantagem", () => {
  for (const floor of [35, 40]) {
    const event = bossEvent(floor);
    const map = createFireTacticalMap(event);
    const { scene } = map;
    const { boss: [x, y] } = getFireLayout(floor);
    const party = scene.pieces.filter(piece => piece.kind === "party");
    const bosses = scene.pieces.filter(piece => piece.kind === "boss");
    assert.equal(party.length, 8);
    assert.equal(bosses.length, 1);
    assert.equal(map.enemyCount, 1);
    assert.deepEqual([bosses[0].x, bosses[0].y, bosses[0].width, bosses[0].height], [x, y, 2, 2]);
    assertValidStarts(scene, String(floor));

    const anchor = y * scene.width + x;
    const occupied = [anchor, anchor + 1, anchor + scene.width, anchor + scene.width + 1];
    const walkable = reachable(scene, party.slice(0, 1), { occupied });
    assert.ok([...walkable].some(at => {
      const column = at % scene.width;
      const row = Math.floor(at / scene.width);
      return column >= x - 1 && column <= x + 2 && row >= y - 1 && row <= y + 2;
    }), String(floor));
    for (let i = 0; i < 20; i += 1) {
      assert.deepEqual(createFireTacticalMap(event, { seed: `chefe:${i}`, river: i % 2 === 0 }), map);
    }

    const encounter = event.node.resolvedEncounter;
    const adjusted = withCreatureAdded(encounter, encounter.items[0]);
    const extra = createFireTacticalMap({ ...event, node: { resolvedEncounter: adjusted } });
    assert.equal(extra.enemyCount, 2);
    assert.deepEqual(extra.scene.pieces[8], bosses[0]);
    assertValidStarts(extra.scene, String(floor));
  }
});

test("o mesmo evento dá sempre o mesmo mapa", () => {
  const title = "Pátio das cinzas";
  const counts = new Map();
  const seed = "variações";
  for (let i = 0; i < 400; i += 1) {
    const event = combatEvent(title, undefined, `floor-31-combat-${i}`);
    const actual = getFireVariation(seed, event.id);
    const rng = createRng(`${seed}:${event.id}:mapa`);
    assert.deepEqual(actual, { flipH: rng() < 0.5, flipV: rng() < 0.5, swap: rng() < 0.5 });
    const key = JSON.stringify(actual);
    counts.set(key, (counts.get(key) ?? 0) + 1);

    const map = createFireTacticalMap(event, { seed });
    assert.deepEqual(createFireTacticalMap(event, { seed }), map);
    const withRiver = createFireTacticalMap(event, { seed, river: true });
    const layout = getFireLayout(title, { ...actual, river: createRng(`${seed}:${event.id}:rio`) });
    assert.deepEqual(withRiver.scene.terrain, layout.terrain);
    assert.deepEqual(withRiver.scene.features, [{ type: "concealment", label: "Cinza no ar", indices: layout.smoke }]);
    assert.deepEqual(
      withRiver.scene.pieces.filter(piece => piece.kind === "party"),
      map.scene.pieces.filter(piece => piece.kind === "party")
    );
    assert.deepEqual(map.scene.pieces.slice(0, 8).map(({ x, y }) => [x, y]), layout.party);
  }
  assert.equal(counts.size, 8);
  for (const [key, count] of counts) assert.ok(count >= 25 && count <= 80, `${key}: ${count}`);
});

test("sem mapa próprio devolve null", () => {
  const event = combatEvent(firePlane.places[0]);
  for (const input of [
    { ...event, kind: "challenge" },
    { ...event, title: "Lugar desconhecido" },
    { ...bossEvent(40), id: "floor-55-boss" },
    { ...event, node: {} }
  ]) {
    assert.equal(createFireTacticalMap(input), null);
  }
});

test("cabe no QR", async () => {
  for (const [key] of APPROVED) {
    const event = typeof key === "number"
      ? bossEvent(key)
      : combatEvent(key, [creatureItem("uraghian-adulto"), creatureItem("salamandra-guerreira", 5)]);
    const map = createFireTacticalMap(event, { seed: "qr" });
    const length = (await packPlayerScene(toPlayerScene(map))).length;
    assert.ok(length <= 1800, `${key}: ${length} caracteres`);
  }
});

test("inimigos enormes cabem com o rio", () => {
  const items = [creatureItem("centopeia-dragao", 4), creatureItem("uraghian-adulto", 2)];
  for (const title of ["Corredor de basalto", "Fornalha vazia"]) {
    const event = combatEvent(title, items, "floor-36-combat-1");
    for (let i = 0; i < 300; i += 1) {
      const seed = `aperto:${i}`;
      const context = `${title} (${seed})`;
      const { scene } = createFireTacticalMap(event, { seed, river: true });
      const party = scene.pieces.filter(piece => piece.kind === "party");
      const enemies = scene.pieces.filter(piece => piece.kind === "enemy");
      assert.equal(enemies.length, 6, context);
      assertValidStarts(scene, context);
      const walkable = reachable(scene, party);
      for (const enemy of enemies) {
        assert.ok(walkable.has(enemy.y * scene.width + enemy.x), context);
      }
    }
  }
});

function assertSolidExceptFirstBoss(scene, firstBoss, context) {
  const occupied = new Set();
  for (const piece of scene.pieces) {
    const isFirstBoss = piece === firstBoss;
    for (let y = piece.y; y < piece.y + piece.height; y += 1) {
      for (let x = piece.x; x < piece.x + piece.width; x += 1) {
        const at = y * scene.width + x;
        assert.ok(x >= 0 && x < scene.width && y >= 0 && y < scene.height, context);
        assert.ok(!BLOCKED.has(scene.terrain[at]), context);
        if (!isFirstBoss) assert.notEqual(scene.terrain[at], "shallow-lava", context);
        assert.ok(!occupied.has(at), context);
        occupied.add(at);
      }
    }
  }
}

test("o Mestre da Forja começa no estrado", () => {
  const event = bossEvent(45);
  const map = createFireTacticalMap(event);
  const { scene } = map;
  const party = scene.pieces.filter(piece => piece.kind === "party").slice(0, 6);
  const bosses = scene.pieces.filter(piece => piece.kind === "boss");
  assert.equal(bosses.length, 1);
  assert.equal(map.enemyCount, 1);
  assert.deepEqual([bosses[0].x, bosses[0].y, bosses[0].width, bosses[0].height], [22, 7, 3, 3]);
  assertValidStarts(scene, "45");

  const occupied = [];
  for (let y = 7; y < 10; y += 1) {
    for (let x = 22; x < 25; x += 1) occupied.push(y * scene.width + x);
  }
  const walkable = reachable(scene, party, { occupied });
  assert.ok([...walkable].some(at => {
    const column = at % scene.width;
    const row = Math.floor(at / scene.width);
    return column >= 21 && column <= 25 && row >= 6 && row <= 10;
  }), "45");
});

test("o Coração da Fornalha começa no piche", () => {
  const event = bossEvent(50);
  const map = createFireTacticalMap(event);
  const { scene } = map;
  const bosses = scene.pieces.filter(piece => piece.kind === "boss");
  const enemies = scene.pieces.filter(piece => piece.kind === "enemy");
  assert.equal(bosses.length, 1);
  assert.equal(enemies.length, 2);
  assert.equal(map.enemyCount, 3);
  assert.deepEqual([bosses[0].x, bosses[0].y, bosses[0].width, bosses[0].height], [16, 8, 3, 3]);
  for (let y = 8; y < 11; y += 1) {
    for (let x = 16; x < 19; x += 1) {
      assert.equal(scene.terrain[y * scene.width + x], "shallow-lava", `${x},${y}`);
    }
  }
  assert.deepEqual(
    enemies.map(enemy => [enemy.x, enemy.y, enemy.width, enemy.height]),
    [[12, 6, 1, 1], [13, 13, 1, 1]]
  );
  assertSolidExceptFirstBoss(scene, bosses[0], "50");
});

test("criatura acrescentada não desloca o chefe", () => {
  for (const floor of [45, 50]) {
    const event = bossEvent(floor);
    const base = createFireTacticalMap(event);
    const baseBoss = base.scene.pieces.find(piece => piece.kind === "boss");
    const encounter = event.node.resolvedEncounter;

    for (const [label, added] of [
      ["chefe", encounter.items[0]],
      ["salamandra", creatureItem("salamandra-guerreira")]
    ]) {
      const adjusted = withCreatureAdded(encounter, added);
      const extra = createFireTacticalMap({ ...event, node: { resolvedEncounter: adjusted } });
      const firstBoss = extra.scene.pieces.find(piece => piece.kind === "boss");
      assert.deepEqual(firstBoss, baseBoss, `${floor} + ${label}`);
      assertSolidExceptFirstBoss(extra.scene, firstBoss, `${floor} + ${label}`);
    }
  }
});
