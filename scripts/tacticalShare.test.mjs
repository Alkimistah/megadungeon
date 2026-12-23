import assert from "node:assert/strict";
import test from "node:test";
import { createNodeTacticalMap } from "../src/nodeTacticalMap.js";
import { createTacticalEncounterSession } from "../src/tacticalEncounterSession.js";
import {
  buildPlayerLink,
  cellName,
  columnName,
  packPlayerScene,
  readPlayerCode,
  toPlayerScene,
  unpackPlayerScene
} from "../src/tacticalShare.js";

test("columnName e cellName seguem coordenadas de planilha", () => {
  assert.equal(columnName(0), "A");
  assert.equal(columnName(19), "T");
  assert.equal(columnName(25), "Z");
  assert.equal(columnName(26), "AA");
  assert.equal(cellName(0, 0), "A1");
  assert.equal(cellName(19, 13), "T14");
});

test("toPlayerScene filtra segredos em cena real da Floresta (previa-7)", () => {
  const node = {
    id: "previa-7",
    encounterSeed: "previa-7",
    environment: {
      terrain: {
        name: "Aquático",
        effect: "Rios e lagos.",
        features: [{ name: "Água corrente", effect: "Correnteza arrasta 1d6 x 3 m por rodada." }]
      },
      climate: [{ name: "Chuva", effect: "Camuflagem leve além de alcance curto e -5 em Percepção para ouvir." }]
    },
    resolvedEncounter: {
      seed: "previa-7",
      items: [
        { kind: "creature", creatureId: "lobo-das-cavernas", name: "Lobo-das-Cavernas", quantity: 1, size: "grande" },
        { kind: "creature", creatureId: "lobo", name: "Lobo", quantity: 2, size: "médio" },
        { kind: "trap", trapId: "virote", name: "Dardo da margem", count: 1 }
      ]
    }
  };

  const map = createNodeTacticalMap(node, [], { profileId: "forest-11-20" });
  const { pieces } = createTacticalEncounterSession().openMap("t", map);
  const largeBefore = pieces.find((piece) => piece.width === 2 && piece.height === 2);
  assert.ok(largeBefore, "esperava peça 2x2 do Lobo-das-Cavernas na cena real");

  const result = toPlayerScene(map, pieces);

  assert.equal(result.v, 1);
  assert.equal(result.markers.some((marker) => marker.type === "trap"), false);

  const enemies = result.pieces.filter((piece) => piece.side === "enemy");
  assert.equal(enemies.length, 3);
  assert.deepEqual(enemies.map((piece) => piece.name), ["Inimigo 1", "Inimigo 2", "Inimigo 3"]);
  assert.deepEqual(enemies.map((piece) => piece.glyph), ["I1", "I2", "I3"]);

  const largeAfter = result.pieces.find((piece) => piece.width === 2 && piece.height === 2);
  assert.ok(largeAfter);
  assert.equal(largeAfter.x, largeBefore.x);
  assert.equal(largeAfter.y, largeBefore.y);

  const allies = result.pieces.filter((piece) => piece.side === "ally");
  assert.equal(allies.length, 4);
  assert.deepEqual(allies.map((piece) => piece.name), ["Azul", "Cinza", "Amarelo", "Preto"]);

  const serialized = JSON.stringify(result);
  assert.equal(/Lobo/i.test(serialized), false);
  assert.equal(/Dardo/i.test(serialized), false);
});

test("toPlayerScene remove peça ligada a marcador hidden e o próprio marcador", () => {
  const tacticalMap = {
    width: 4,
    height: 4,
    terrain: { name: "Masmorra", effect: "Pedra úmida.", features: [] },
    climate: [],
    scene: {
      width: 4,
      height: 4,
      terrain: Array(16).fill("floor"),
      features: [],
      markers: [
        { type: "hidden", pieceId: "enemy-hidden", label: "Assassino oculto" },
        { type: "trap", indices: [5], label: "Armadilha de lâmina" }
      ],
      pieces: [
        { id: "party:0", name: "Jogador 1", glyph: "1", side: "ally", kind: "party", x: 0, y: 0, width: 1, height: 1 },
        { id: "enemy-hidden", name: "Assassino", glyph: "A", side: "enemy", kind: "enemy", x: 2, y: 2, width: 1, height: 1 },
        { id: "enemy-visible", name: "Goblin", glyph: "G", side: "enemy", kind: "enemy", x: 3, y: 3, width: 1, height: 1 }
      ],
      climate: []
    }
  };

  const result = toPlayerScene(tacticalMap, tacticalMap.scene.pieces);
  assert.equal(result.markers.length, 0);
  assert.equal(result.pieces.length, 2);
  assert.deepEqual(result.pieces.map((piece) => piece.name), ["Jogador 1", "Inimigo 1"]);
});

test("toPlayerScene transforma marcador de objetivo com pieceId em 'Alvo da missão'", () => {
  const tacticalMap = {
    width: 4,
    height: 4,
    terrain: { name: "Floresta", effect: "Mata fechada.", features: [] },
    climate: [],
    scene: {
      width: 4,
      height: 4,
      terrain: Array(16).fill("floor"),
      features: [{ type: "tree", label: "Árvore armadilhada", indices: [1] }],
      markers: [
        { type: "objective", pieceId: "boss-1", label: "Dragão Jovem" },
        { type: "objective", indices: [6], label: "cinzas frias em uma clareira" }
      ],
      pieces: [
        { id: "party:0", name: "Jogador 1", glyph: "1", side: "ally", kind: "party", x: 0, y: 0, width: 1, height: 1 },
        { id: "boss-1", name: "Dragão Jovem", glyph: "DJ", side: "enemy", kind: "boss", x: 2, y: 2, width: 2, height: 2 }
      ],
      climate: []
    }
  };

  const result = toPlayerScene(tacticalMap, tacticalMap.scene.pieces);
  const boss = result.pieces.find((piece) => piece.kind === "boss");
  assert.equal(boss.name, "Chefe 1");
  assert.equal(boss.glyph, "C1");
  assert.deepEqual(result.markers, [
    { type: "objective", pieceId: boss.id, label: "Alvo da missão" },
    { type: "objective", indices: [6], label: "cinzas frias em uma clareira" }
  ]);
  assert.equal(JSON.stringify(result).includes("Árvore armadilhada"), false);
  assert.equal(JSON.stringify(result).includes("Dragão"), false);
});

test("toPlayerScene omite effect e 'Riscos' em mapas de missão", () => {
  const tacticalMap = {
    width: 4,
    height: 4,
    missionDc: 28,
    terrain: {
      name: "Ruínas submersas",
      effect: "Objetivo: Dragão. Teste central: Percepção CD 28.",
      features: [
        { name: "Caçada", effect: "Abater o alvo." },
        { name: "Riscos", effect: "Fosso oculto; Dardo venenoso" },
        { name: "Objetivo", effect: "Troféu." }
      ]
    },
    climate: [],
    scene: {
      width: 4,
      height: 4,
      terrain: Array(16).fill("floor"),
      features: [],
      markers: [],
      pieces: [],
      climate: []
    }
  };

  const result = toPlayerScene(tacticalMap, []);
  assert.equal(Object.hasOwn(result.info, "effect"), false);
  assert.equal(result.info.features.some((feature) => feature.name === "Riscos"), false);
  assert.deepEqual(result.info.features.map((feature) => feature.name), ["Caçada", "Objetivo"]);
});

test("packPlayerScene e unpackPlayerScene fazem ida e volta com deepEqual", async () => {
  const playerScene = {
    v: 1,
    width: 4,
    height: 4,
    terrain: Array(16).fill("floor"),
    features: [{ type: "tree", indices: [2, 3] }],
    markers: [{ type: "objective", indices: [10], label: "cinzas frias em uma clareira" }],
    climate: [{ name: "Chuva", effect: "Camuflagem leve." }],
    info: { name: "Floresta", effect: "Mata densa.", features: [] },
    pieces: [
      { id: "ally-1", name: "Jogador 1", glyph: "1", side: "ally", kind: "party", x: 0, y: 0, width: 1, height: 1 },
      { id: "enemy-1", name: "Inimigo 1", glyph: "I1", side: "enemy", kind: "enemy", x: 2, y: 2, width: 1, height: 1 }
    ]
  };

  const code = await packPlayerScene(playerScene);
  assert.equal(code.includes("="), false);
  assert.equal(/[+/]/.test(code), false);

  const unpacked = await unpackPlayerScene(code);
  assert.deepEqual(unpacked, playerScene);
});

test("unpackPlayerScene rejeita código inválido, versão desconhecida e terrain curto", async () => {
  await assert.rejects(
    () => unpackPlayerScene("abc"),
    { message: "Não foi possível ler este mapa. Confira se o código foi copiado inteiro." }
  );

  const futureCode = await packPlayerScene({
    v: 2,
    width: 2,
    height: 2,
    terrain: ["floor", "floor", "floor", "floor"],
    features: [],
    markers: [],
    climate: [],
    info: null,
    pieces: []
  });
  await assert.rejects(
    () => unpackPlayerScene(futureCode),
    { message: "Este mapa foi criado por uma versão mais nova do app. Atualize a página." }
  );

  const shortTerrainCode = await packPlayerScene({
    v: 1,
    width: 4,
    height: 4,
    terrain: ["floor", "floor"],
    features: [],
    markers: [],
    climate: [],
    info: null,
    pieces: []
  });
  await assert.rejects(
    () => unpackPlayerScene(shortTerrainCode),
    { message: "Não foi possível ler este mapa. Confira se o código foi copiado inteiro." }
  );
});

test("unpackPlayerScene rejeita payloads adulterados em subestruturas e bordas da grade", async () => {
  const base = {
    v: 1,
    width: 4,
    height: 4,
    terrain: Array(16).fill("floor"),
    features: [],
    markers: [],
    climate: [],
    info: { name: "Floresta", effect: "Mata.", features: [] },
    pieces: []
  };

  const invalidPayloads = [
    { ...base, width: 65, terrain: Array(65 * 4).fill("floor") },
    { ...base, terrainBase: ["advantage"] },
    { ...base, terrainBase: Array(16).fill(123) },
    { ...base, features: [null] },
    { ...base, features: [{ type: "tree", indices: [99] }] },
    { ...base, markers: [null] },
    { ...base, markers: [{ type: "objective" }] },
    { ...base, climate: [123] },
    { ...base, info: "x" },
    { ...base, info: { name: "Floresta", features: [null] } },
    { ...base, pieces: [{ id: "enemy-1", name: "Inimigo 1", glyph: "I1", side: "enemy", kind: "enemy", x: 3, y: 0, width: 2, height: 1 }] },
    { ...base, pieces: [{ id: "enemy-1", name: "Inimigo 1", glyph: "I1", side: "enemy", kind: "enemy", x: 1.5, y: 0, width: 1, height: 1 }] }
  ];

  for (const payload of invalidPayloads) {
    const code = await packPlayerScene(payload);
    await assert.rejects(
      () => unpackPlayerScene(code),
      { message: "Não foi possível ler este mapa. Confira se o código foi copiado inteiro." }
    );
  }
});

test("buildPlayerLink e readPlayerCode tratam código e link com #mapa=", () => {
  const link = buildPlayerLink("ABC_123", { origin: "https://x", pathname: "/megadungeon/" });
  assert.equal(link, "https://x/megadungeon/#mapa=ABC_123");
  assert.equal(readPlayerCode("https://x/megadungeon/#mapa=ABC"), "ABC");
  assert.equal(readPlayerCode("ABC"), "ABC");
  assert.equal(readPlayerCode(""), null);
});

// --- Ressalvas da revisão final (30/11/2026) ---
const INVALID_MESSAGE = "Não foi possível ler este mapa. Confira se o código foi copiado inteiro.";

async function realForestScene() {
  const node = {
    id: "ressalva", encounterSeed: "ressalva-1",
    environment: { climate: [], terrain: { name: "Floresta", effect: "", features: [{ name: "Árvores" }] } },
    resolvedEncounter: { items: [{ kind: "creature", creatureId: "lobo", quantity: 2 }] }
  };
  const map = createNodeTacticalMap(node, [], { profileId: "forest-11-20" });
  return toPlayerScene(map, createTacticalEncounterSession().openMap("r", map).pieces);
}

async function rejects(mutate) {
  const scene = structuredClone(await realForestScene());
  mutate(scene);
  await assert.rejects(unpackPlayerScene(await packPlayerScene(scene)), { message: INVALID_MESSAGE });
}

test("importador recusa tipos de terreno desconhecidos", async () => {
  for (const bad of ["floor x", "constructor", "toString", "__proto__"]) {
    await rejects(scene => { scene.terrain[0] = bad; });
  }
  await rejects(scene => { scene.terrainBase = scene.terrain.map(() => null); scene.terrainBase[0] = "constructor"; });
  await rejects(scene => { scene.features.push({ type: "lava fake", indices: [0] }); });
});

test("importador recusa marcadores, tipos de peça e ids fora do formato", async () => {
  await rejects(scene => { scene.markers.push({ type: "trap", indices: [0], label: "x" }); });
  await rejects(scene => { scene.pieces[0].kind = "dragao"; });
  await rejects(scene => { scene.pieces[1].id = scene.pieces[0].id; });
});

test("importador recusa código que descomprime para mais de 1 MB", async () => {
  const scene = await realForestScene();
  scene.info = { name: "x".repeat(1_200_000), effect: "", features: [] };
  const code = await packPlayerScene(scene);
  assert.ok(code.length < 20_000, "o código comprimido é pequeno");
  await assert.rejects(unpackPlayerScene(code), { message: INVALID_MESSAGE });
});

test("cena real continua passando depois das validações novas", async () => {
  const scene = await realForestScene();
  assert.deepEqual(await unpackPlayerScene(await packPlayerScene(scene)), scene);
});

test("mapa do fogo preserva tema e lava rasa no compartilhamento v1", async () => {
  const map = {
    theme: "fogo",
    scene: { width: 2, height: 1, terrain: ["floor", "shallow-lava"], pieces: [] }
  };
  const scene = toPlayerScene(map, []);
  assert.equal(scene.v, 1);
  assert.equal(scene.theme, "fogo");
  assert.deepEqual(scene.terrain, ["floor", "shallow-lava"]);
  assert.deepEqual(await unpackPlayerScene(await packPlayerScene(scene)), scene);
});

test("mapa sem tema mantém o formato antigo e tema desconhecido é recusado", async () => {
  const scene = await realForestScene();
  assert.equal(Object.hasOwn(scene, "theme"), false);
  assert.equal(Object.hasOwn(await unpackPlayerScene(await packPlayerScene(scene)), "theme"), false);
  await rejects(scene => { scene.theme = "x"; });
});

test("só as mensagens da spec chegam ao usuário", async () => {
  const { playerMapErrorMessage, PLAYER_MAP_ERRORS } = await import("../src/tacticalShare.js");
  for (const message of PLAYER_MAP_ERRORS) assert.equal(playerMapErrorMessage(new Error(message)), message);
  assert.equal(playerMapErrorMessage(new TypeError("joins.includes is not a function")), INVALID_MESSAGE);
  assert.equal(playerMapErrorMessage(undefined), INVALID_MESSAGE);
});

test("tema da água leva chão e sentido da corrente, e só combinações conhecidas passam", async () => {
  const scene = { width: 2, height: 1, terrain: ["floor", "current"], pieces: [] };
  const water = toPlayerScene({ theme: "agua", ground: "neve", flow: "up", scene }, []);
  assert.deepEqual([water.theme, water.ground, water.flow], ["agua", "neve", "up"]);
  assert.deepEqual(await unpackPlayerScene(await packPlayerScene(water)), water);
  const plain = toPlayerScene({ theme: "agua", scene }, []);
  assert.ok(!Object.hasOwn(plain, "ground") && !Object.hasOwn(plain, "flow"));
  await rejects(data => { data.theme = "agua"; data.ground = "x"; });
  await rejects(data => { data.theme = "agua"; data.flow = "down"; });
  await rejects(data => { data.theme = "fogo"; data.ground = "neve"; });
  await rejects(data => { data.ground = "neve"; });
  await rejects(data => { data.theme = "toString"; });
});

test("tema da terra leva o chão, e o que é só do mestre não vai para os jogadores", async () => {
  const scene = {
    width: 2, height: 1, terrain: ["loose-earth", "rubble"], pieces: [],
    features: [{ type: "quicksand", indices: [0] }, { type: "concealment", indices: [1] }]
  };
  const terrain = { name: "Caverna", effect: "", features: [{ name: "Areia movediça (fenômeno)", effect: "x", hidden: true }, { name: "Terra solta", effect: "y" }] };
  const earth = toPlayerScene({ theme: "terra", ground: "lama", scene, terrain }, []);
  assert.deepEqual([earth.theme, earth.ground], ["terra", "lama"]);
  assert.deepEqual(earth.features, [{ type: "concealment", indices: [1] }]);
  assert.deepEqual(earth.info.features, [{ name: "Terra solta", effect: "y" }]);
  assert.deepEqual(await unpackPlayerScene(await packPlayerScene(earth)), earth);
  await rejects(data => { data.theme = "terra"; data.ground = "neve"; });
  await rejects(data => { data.theme = "terra"; data.flow = "up"; });
});

test("a visão dos jogadores vai no código e só aceita os valores do app", async () => {
  const map = { scene: { width: 2, height: 1, terrain: ["floor", "floor"], features: [], markers: [], pieces: [], climate: [] } };
  const read = async (options) => (await unpackPlayerScene(await packPlayerScene(toPlayerScene(map, [], options)))).sight;
  assert.equal(await read({ sight: 1 }), 1);
  assert.equal(await read({}), undefined, "código antigo segue o padrão do tema");
  await assert.rejects(read({ sight: 7 }));
});

test("o mapa dos jogadores diz se é neblina o que limita a visão", () => {
  const map = { width: 2, height: 1, scene: { width: 2, height: 1, terrain: ["floor", "floor"], pieces: [], climate: [{ name: "Neblina", effect: "" }] } };
  assert.equal(toPlayerScene(map, [], { sight: 1 }).mist, true);
  for (const sight of [0, undefined]) assert.ok(!("mist" in toPlayerScene(map, [], { sight })));
  assert.ok(!("mist" in toPlayerScene({ ...map, theme: "trevas" }, [], { sight: 2 })));
});

test("a armadilha ativada vai no QR, e tipo desconhecido é recusado", async () => {
  const map = { width: 2, height: 1, scene: { width: 2, height: 1, terrain: ["floor", "floor"], pieces: [], markers: [] } };
  const traps = [{ type: "pit", indices: [1] }];
  const scene = toPlayerScene(map, [], { traps });
  assert.deepEqual((await unpackPlayerScene(await packPlayerScene(scene))).traps, traps);
  await assert.rejects(unpackPlayerScene(await packPlayerScene({ ...scene, traps: [{ type: "novidade", indices: [1] }] })));
});

test("a marca de quem não pode ser flanqueado vai no QR", async () => {
  const map = { width: 2, height: 1, scene: { width: 2, height: 1, terrain: ["floor", "floor"], pieces: [], markers: [] } };
  const enemy = { id: "u", name: "Uktril", side: "enemy", kind: "enemy", x: 0, y: 0, width: 1, height: 1, unflankable: true };
  const read = async (piece) => (await unpackPlayerScene(await packPlayerScene(toPlayerScene(map, [piece])))).pieces[0];
  assert.equal((await read(enemy)).unflankable, true);
  assert.ok(!("unflankable" in await read({ ...enemy, unflankable: undefined })));
});
