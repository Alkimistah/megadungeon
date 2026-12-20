import { createTacticalScene } from "./tacticalScene.js";

// Toca da Quimera (andar 20), aprovada pelo PO em 20/12/2026.
// T árvore, f mato fechado, O tronco caído, w lagoa rasa, a rochedo das ossadas.
const ARENA_ROWS = [
  "TTTTTTffffTTTTTTTTTT",
  "TTfff.......ff..TTTT",
  "Tff....OOO.......TTT",
  "Tf..............aaTT",
  "f..............aaaaT",
  "f..........O..aaaaaT",
  "...........O..aaaaaT",
  "..............aaaaaT",
  "f.............aaaaaT",
  "f.....OO.......aaaTT",
  "Tf.........www...TTT",
  "Tff.......wwwww.ffTT",
  "TTfff....wwwwww.fTTT",
  "TTTTTffffwwwwwTTTTTT"
];
const ARENA_TILES = { T: "tree", f: "foliage", O: "obstacle", w: "water", a: "advantage", ".": "floor" };
const WIDTH = 20;
const HEIGHT = 14;
const PARTY = [[2, 6], [3, 6], [2, 7], [3, 7]];
const BOSS = { x: 15, y: 6, size: 2 };

const ARENA_TERRAIN = {
  name: "Floresta",
  effect: "A toca da Quimera: uma clareira fechada por árvores, com um rochedo de ossadas no fundo e uma lagoa rasa ao sul.",
  features: [
    { name: "Árvores", effect: "Bloqueiam a passagem e a linha de visão. A Quimera não voa através delas." },
    { name: "Mato fechado", effect: "Terreno difícil. Voando, a Quimera passa por cima." },
    { name: "Troncos caídos", effect: "Cobertura. Resolva a destruição em mesa." },
    { name: "Lagoa rasa", effect: "Água rasa: terreno difícil para quem anda. Com a cabeça de Tubarão, a Quimera nada nela com natação 9 m." },
    { name: "Rochedo das ossadas", effect: "Elevação. Subir custa o dobro do deslocamento. Quem está em cima recebe +2 nos ataques contra quem está embaixo. A Quimera começa aqui." }
  ]
};

function arenaTerrain() {
  return ARENA_ROWS.flatMap(row => [...row].map(tile => ARENA_TILES[tile]));
}

export function createForestBossEncounter(node) {
  node.contentType = "boss";
  node.encounterSeed = "forest-quimera-fixed-v1";
  node.fixedComposition = { creatures: [{ id: "quimera", quantity: 1 }], traps: [] };
  node.trap = null;
  node.resolvedEncounter = null;
  node.environment = {
    climate: [{ name: "Clima normal", effect: "Sem modificadores climáticos neste encontro." }],
    terrain: structuredClone(ARENA_TERRAIN)
  };
  node.challenge = { encounter: 8, creatures: 8, trap: 0, climate: 0, terrain: 0, total: 8 };
  const terrain = arenaTerrain();
  // As casas das peças também guardam o terreno: a Quimera fica em cima do rochedo, e não sobre chão.
  const cells = [...terrain];
  for (const [x, y] of PARTY) cells[y * WIDTH + x] = "party";
  for (let y = BOSS.y; y < BOSS.y + BOSS.size; y++) {
    for (let x = BOSS.x; x < BOSS.x + BOSS.size; x++) cells[y * WIDTH + x] = "boss";
  }
  const pieces = [
    ...PARTY.map(([x, y], index) => ({
      id: `party-${index + 1}`, name: `Jogador ${index + 1}`, side: "ally", kind: "party", x, y, width: 1, height: 1
    })),
    { id: "boss-1", name: "Chefe 1", side: "enemy", kind: "boss", x: BOSS.x, y: BOSS.y, width: BOSS.size, height: BOSS.size }
  ];
  node.fixedTacticalMap = {
    cells, width: WIDTH, height: HEIGHT, enemyCount: 1, trapCount: 0, objectiveCount: 0,
    template: "forest-quimera-lair-v2", climate: node.environment.climate, terrain: node.environment.terrain,
    scene: createTacticalScene({ width: WIDTH, height: HEIGHT, terrain, pieces, climate: node.environment.climate })
  };
  return node;
}
