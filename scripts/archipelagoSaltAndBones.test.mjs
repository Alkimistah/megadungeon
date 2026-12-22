import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { saltAndBonesExploration } from "../src/archipelagoSaltAndBones.js";
import { archipelago21to30Profile as profile, archipelagoEcologyContexts } from "../src/floorProfiles/archipelago21to30.js";
import { createRng } from "../src/random.js";
import { createArchipelagoState } from "../src/archipelagoState.js";
import { getArchipelagoMissionTheme } from "../src/missions/archipelagoMissionThemes.js";
import { createMissionGenerationContext, generateMissionOffers } from "../src/missions/missionGenerator.js";
import { createArchipelagoHuntEncounter } from "../src/missions/archipelagoMissionEncounter.js";
import { hasIslandSectors } from "../src/archipelagoPilot.js";
import { calculateCombatND } from "../src/challenge.js";
import { withIslandTacticalLayout } from "../src/archipelagoTacticalMap.js";
import { createNodeTacticalMap } from "../src/nodeTacticalMap.js";
import { getCreatureOriginThemeId, getIslandCreatureIds } from "../src/archipelagoCreatureRules.js";
import {
  createIslandGuardian, createIslandPilot, createIslandSector, createIslandSectorCombat
} from "../src/archipelagoPilot.js";

const fixture = JSON.parse(readFileSync(new URL("./fixtures/archipelago-sessao-antes-sal-e-ossos.json", import.meta.url), "utf8"));
const genericFixture = JSON.parse(readFileSync(new URL("./fixtures/archipelago-sessao-sal-e-ossos-generico.json", import.meta.url), "utf8"));
const island = { floor: 28, themeId: "salt-and-bones" };
const directions = ["NO", "N", "NL", "O", "L", "SO", "S", "SL"];

// As sementes fixas destes testes foram escolhidas antes da Ilha Elemental entrar no sorteio.
const profileWithoutElemental = {
  ...profile,
  archipelago: {
    ...profile.archipelago,
    enabledThemeIds: profile.archipelago.enabledThemeIds.filter(id => id !== "elemental" && id !== "living")
  }
};

// Espelho literal da prévia aprovada (tmp/previas/ilha-sal-e-ossos, fora do Git).
// Quarto item: tipo preferido (undead, animal ou nenhum).
const previewSectors = [
  ["NO", "Recife das Costelas", "", [
    ["Varar o bote no recife", "combate", "Costelas gigantes saem do mar e o coral cresceu entre elas. Encoste o bote no único canal livre e vença o encontro sem deixar um inimigo adjacente ao bote no fim de uma rodada.", "animal"],
    ["Cortar entre as costelas", "combate", "Os inimigos se escondem atrás das costelas que formam um corredor até a praia. Vença o encontro e alcance o marco no fim do corredor.", "undead"],
    ["Ler o recife", "travessia", "Obtenha 3 sucessos antes de 2 falhas. Ache o canal com Percepção, guie o bote com Pilotagem e afaste o casco do coral com Atletismo. Na segunda falha, o coral rasga o casco e o grupo volta remando."]
  ]],
  ["N", "Salina Branca", "", [
    ["Atravessar a salina", "combate", "Um mar raso evaporou e deixou uma crosta branca que ofusca. A crosta rompida é terreno difícil. Vença o encontro e alcance o marco do outro lado.", "undead"],
    ["Soltar o salineiro", "combate", "Um salineiro afundou até a cintura na crosta rompida. Gaste duas ações padrão adjacente a ele para soltá-lo e vença o encontro."],
    ["Seguir as pegadas no sal", "exploração", "Obtenha 3 sucessos antes de 2 falhas. O sal conserva pegadas por anos. Separe as novas das velhas com Investigação, siga a trilha com Sobrevivência e aguente o brilho da salina com Fortitude."]
  ]],
  ["NL", "Praia das Carcaças", "", [
    ["Espantar os carniceiros", "combate", "Uma carcaça do tamanho de um navio apodrece na areia, e os necrófagos disputam a carne. Os inimigos começam sobre a carcaça. Vença o encontro.", "undead"],
    ["Abrir caminho pelo ventre", "combate", "O caminho mais curto passa por dentro da carcaça. Vença o encontro entre as costelas abertas e saia pelo outro lado, onde está o marco."],
    ["Identificar a carcaça", "exploração", "Obtenha 3 sucessos antes de 2 falhas. Meça a ossada com Conhecimento, reconheça a criatura com Sobrevivência e encontre a ferida que a matou com Medicina. A mordida é de algo que vive no mar (veja o guardião do Centro)."]
  ]],
  ["O", "Crânio do Colosso", "", [
    ["Subir pela mandíbula", "combate", "Os dentes formam uma escadaria até a órbita. Suba pela inclinação e vença o encontro no alto do crânio.", "undead"],
    ["Derrubar o farol de ossos", "combate", "Os necrófagos acendem uma chama na órbita do crânio para atrair barcos ao recife. Gaste duas ações padrão adjacente ao farol para derrubá-lo e vença o encontro."],
    ["Abrir a mandíbula", "engenho", "Obtenha 3 sucessos antes de 2 falhas. Encontre a articulação com Investigação, solte a trava de coral com Ladinagem e empurre o maxilar com Atletismo."]
  ]],
  ["L", "Ossuário dos Necrófagos", "buff", [
    ["Derrubar o totem de crânios", "combate", "Os carniçais empilham crânios num totem que fortalece o guardião. Gaste duas ações padrão adjacente ao totem para derrubá-lo e vença o encontro.", "undead"],
    ["Romper o banquete", "combate", "Vença o encontro no meio do ossuário, entre pilhas de ossos roídos.", "undead"],
    ["Atravessar o ossuário", "infiltração", "Obtenha 3 sucessos antes de 2 falhas. Cubra o cheiro com Sobrevivência, pise sem quebrar ossos com Furtividade e perceba quando os carniçais acordam com Percepção."]
  ]],
  ["SO", "Poços de Salmoura", "buff", [
    ["Selar o poço de conserva", "combate", "Corpos descem ao poço de salmoura e voltam conservados no sal. Gaste duas ações padrão adjacente ao poço para tampá-lo e vença o encontro.", "undead"],
    ["Romper o dique de sal", "combate", "O dique segura a salmoura que alimenta o guardião. Gaste uma ação padrão adjacente a cada um dos dois pontos de ruptura e vença o encontro."],
    ["Desfazer a conserva", "ritual", "Obtenha 3 sucessos antes de 2 falhas. Reconheça o rito de embalsamamento com Religião, quebre o vínculo com o fragmento com Misticismo e retire o sal dos corpos com Medicina."]
  ]],
  ["S", "Lagoa Vermelha", "buff", [
    ["Cruzar a lagoa", "combate", "Sangue e salmoura tingem a lagoa, e predadores rondam a água funda. Atravesse pelos bancos de ossos e vença o encontro na margem oposta, onde está o marco.", "animal"],
    ["Resgatar o náufrago", "combate", "Um náufrago se agarra ao mastro de um barco afundado no meio da lagoa. Alcance o mastro e vença o encontro.", "animal"],
    ["Recolher os dentes", "recuperação", "Obtenha 3 sucessos antes de 2 falhas. Leia o movimento da água com Sobrevivência, puxe a rede com Atletismo e solte os dentes do predador da carcaça com Ofício (artesão)."]
  ]],
  ["SL", "Espinha do Colosso", "buff", [
    ["Atravessar a espinha", "combate", "As vértebras formam uma ponte de 3m de largura sobre água funda. Vença o encontro na ponte e alcance o marco na ponta da cauda.", "undead"],
    ["Calar a trompa de osso", "combate", "Os necrófagos sopram uma trompa feita do chifre do colosso. Enquanto ela soa, eles continuam voltando. Gaste duas ações padrão adjacente à trompa para quebrá-la e vença o encontro."],
    ["Descer pela espinha", "exploração", "Obtenha 3 sucessos antes de 2 falhas. Equilibre-se nas vértebras com Acrobacia, salte os vãos com Atletismo e ache as vértebras podres com Percepção."]
  ]]
];
const buffByDirection = { L: "defense", SO: "hp", S: "reinforced-rd", SL: "rd-ácido" };
const roster = ["carnical", "esqueleto", "crocodilo-esqueleto", "canceronte", "ogro-esqueleto", "garra-zumbi-enxame",
  "sarcodio", "manticora-zumbi", "gigante-esqueleto", "garra-zumbi-gigante", "serpe-esqueleto", "mumia",
  "quimera-zumbi", "fobossuco", "selako-tigre", "afogado", "amalgama-esqueleto", "golem-de-carne",
  "mamute-esqueleto", "falange"];
const previewTerrain = [
  ["Recife de coral", "Cresce entre as costelas que saem do mar. Na grade, é obstáculo: bloqueia passagem e dá cobertura. Nenhum livro tem regra de dano por atravessar coral ou pedra afiada, então o recife fica sem dano."],
  ["Crosta de sal e ossada miúda", "Terreno difícil (Livro Básico): custa o dobro do deslocamento. É a crosta rompida da salina e os campos de ossos pequenos em volta das carcaças."],
  ["Costelas, vértebras e crânio", "Ossos grandes são obstáculos que dão cobertura. A espinha vira ponte sobre água funda, e o alto do crânio e das costelas é posição elevada. Os dentes da mandíbula formam uma inclinação."],
  ["Salmoura e lagoa", "Água rasa nos poços e nas margens, água funda e correnteza na lagoa e nos canais do recife, com as regras de água que o app já usa. A correnteza segue o Livro Básico (p. 269): arrasta 1d6 × 3m por rodada, e nadar contra ela exige Atletismo CD 15."]
];

test("sessão salva antes da Ilha de Sal e Ossos restaura igual", () => {
  for (const [seed, saved] of Object.entries(fixture)) {
    const state = createArchipelagoState(profile, () => 0.5);
    state.initialize(profile, () => 0.5, JSON.parse(JSON.stringify(saved)));
    const { dailyClimate, ...exported } = state.exportSessionState();
    assert.deepEqual(exported, saved, seed);
    assert.ok(!Object.values(exported.islands).some(entry => entry.themeId === "salt-and-bones"), seed);
  }
});

test("a Sal e Ossos genérica de d653882 restaura a arena gravada ou sua ausência", () => {
  const { seed, save } = genericFixture;
  const { islands, ...historicalProgress } = save;
  const { floor, resolvedObjectiveIds } = historicalProgress.activeExploration;
  assert.ok(!Object.hasOwn(islands[floor], "arenaName"));

  for (const arenaName of [undefined, "Caverna de ossos"]) {
    const original = structuredClone(save);
    const savedIsland = original.islands[floor];
    if (arenaName) savedIsland.arenaName = arenaName;
    const state = createArchipelagoState(profile, createRng(seed));
    state.initialize(profile, createRng(seed), original);

    const { islands: restoredIslands, boatAmbush, nightsAtBoat, dailyClimate, ...progress } = state.exportSessionState();
    assert.deepEqual(progress, historicalProgress);
    assert.equal(boatAmbush, null);
    assert.equal(nightsAtBoat, 0);
    assert.equal(restoredIslands[floor].themeId, "salt-and-bones");
    assert.equal(hasIslandSectors(restoredIslands[floor]), false);
    assert.deepEqual(restoredIslands[floor], { ...savedIsland, icon: "/assets/icons/islands/ilha-de-sal-e-ossos.webp" });
    const activeIsland = state.getSnapshot().islands.find(entry => entry.floor === floor);
    assert.deepEqual(activeIsland.objectives.filter(objective => objective.resolved).map(objective => objective.id), resolvedObjectiveIds);
  }
});

test("uma Sal e Ossos com setores restaura a arena Gaiola das Costelas", () => {
  const seed = "salt-and-bones-3";
  const state = createArchipelagoState(profileWithoutElemental, createRng(seed));
  const save = structuredClone(state.exportSessionState());
  const salt = Object.values(save.islands).find(entry => entry.themeId === "salt-and-bones");
  assert.ok(salt && hasIslandSectors(salt));
  assert.equal(salt.arenaName, "Gaiola das Costelas");
  delete salt.arenaName;
  state.initialize(profileWithoutElemental, createRng(seed), save);
  const restored = state.exportSessionState().islands[salt.floor];
  assert.equal(restored.arenaName, "Gaiola das Costelas");
  assert.deepEqual(restored.objectives, salt.objectives);
});

test("o mapa de missão da Sal e Ossos usa só terrenos da ilha, sem fosso", () => {
  const { markers } = getArchipelagoMissionTheme("salt-and-bones").map;
  assert.ok(!markers.includes("pit"));
  for (const marker of markers) assert.ok(["water", "obstacle", "difficult", "wall", "slope", "advantage", "floor", "current"].includes(marker), marker);
});

test("a Sal e Ossos combina costa, catacumbas e miasma na ecologia", () => {
  const context = archipelagoEcologyContexts.byTheme["salt-and-bones"];
  assert.ok(context.places.includes("catacumbas"));
  assert.deepEqual(context.conditions, ["miasma"]);
});

test("a Ilha de Sal e Ossos tem 8 setores com 2 combates ND 8 e 1 teste, com os textos literais da prévia", () => {
  assert.equal(saltAndBonesExploration.combatChallenge, 8);
  assert.equal(previewSectors.length, 8);
  assert.deepEqual(saltAndBonesExploration.sectors.map(sector => sector.direction), directions);
  for (const [sector, [direction, name, , tasks]] of previewSectors.entries()) {
    assert.equal(directions[sector], direction);
    assert.equal(tasks.length, 3);
    for (const [variant, [title, type, text, preferredType]] of tasks.entries()) {
      const objective = createIslandSector(island, sector, variant, 28);
      const label = `${direction}:${title}`;
      assert.equal(objective.direction, direction, label);
      assert.equal(objective.name, name, label);
      assert.equal(objective.title, title, label);
      assert.equal(objective.type, type, label);
      assert.equal(objective.type === "combate", variant < 2, label);
      assert.equal(objective.preferredType, preferredType, label);
      if (type === "combate") {
        assert.equal(objective.challenge, 8, label);
        assert.equal(objective.description, text, label);
      } else {
        assert.ok(objective.description.startsWith(`${text} Em caso de falha num teste, repita a etapa. CD `), label);
      }
    }
    assert.equal(saltAndBonesExploration.sectors[sector].defaultGuardianBuff, buffByDirection[direction], direction);
  }
});

test("o terreno segue os quatro cartões da prévia e nenhum guardião tem regra", () => {
  assert.equal(saltAndBonesExploration.terrain.name, "Ilha de Sal e Ossos");
  assert.deepEqual(saltAndBonesExploration.terrain.features.map(({ name, effect }) => [name, effect]), previewTerrain);
  assert.ok(saltAndBonesExploration.guardians.every(guardian => !("rule" in guardian)));
});

test("os quatro primeiros setores aplicam penalidade e os quatro últimos removem bônus", () => {
  for (let seed = 0; seed < 30; seed++) {
    const pilot = createIslandPilot(28, "salt-and-bones", 28, createRng(`sal-${seed}`));
    assert.equal(pilot.pilot, "salt-and-bones-sectors");
    assert.equal(pilot.objectives.length, 8);
    pilot.objectives.forEach((objective, index) => {
      if (index < 4) {
        assert.ok(objective.penaltyId, `${seed}:${index}`);
        assert.equal(objective.guardianBuffId, undefined);
      } else {
        assert.ok(objective.guardianBuffId, `${seed}:${index}`);
        assert.equal(saltAndBonesExploration.sectors[index].defaultGuardianBuff, buffByDirection[directions[index]]);
        assert.equal(objective.penaltyId, undefined);
      }
    });
  }
});

test("o elenco tem as 20 fichas, no fim da lista, e os 16 combates fecham ND 8 com todas elas", () => {
  assert.deepEqual(getIslandCreatureIds("salt-and-bones"), roster);
  assert.equal(roster.length, 20);
  const seen = new Set();
  for (const [sector, direction] of directions.entries()) {
    for (const variant of [0, 1]) {
      const objective = createIslandSector(island, sector, variant, 28);
      for (let seed = 0; seed < 200; seed++) {
        const scene = createIslandSectorCombat(island, objective, profile, `sal-${seed}`);
        assert.ok(scene.resolvedEncounter?.items.length, `${direction}:${variant}:${seed} vazio`);
        const { items } = scene.resolvedEncounter;
        assert.equal(calculateCombatND(items), 8, `${direction}:${variant}:${seed}`);
        for (const item of items) seen.add(item.creatureId);
      }
    }
  }
  for (const id of roster) assert.ok(seen.has(id), id);
});

test("fichas que outra ilha já usa mantêm a origem anterior", () => {
  const previousOrigin = {
    carnical: "shipwrecked", esqueleto: "mangrove", canceronte: "sea-caves", "ogro-esqueleto": "cyclopean-ruins",
    "gigante-esqueleto": "cyclopean-ruins", "garra-zumbi-gigante": "abandoned-ship", fobossuco: "mangrove",
    "selako-tigre": "sea-caves", afogado: "abandoned-ship", "mamute-esqueleto": "iceberg",
    "amalgama-esqueleto": "ship-graveyard"
  };
  for (const [id, origin] of Object.entries(previousOrigin)) assert.equal(getCreatureOriginThemeId(id), origin, id);
  for (const id of roster.filter(id => !(id in previousOrigin))) {
    assert.equal(getCreatureOriginThemeId(id), "salt-and-bones", id);
  }
});

test("os três guardiões fecham ND 10 pela regra do livro", () => {
  const expected = {
    "devorador-da-carcaca": ["morgue-raz", "falange"],
    "colosso-de-salmoura": ["golem-de-barro"],
    "o-que-matou-o-colosso": ["pliorex-abissal"]
  };
  assert.deepEqual(saltAndBonesExploration.guardians.map(guardian => guardian.id), Object.keys(expected));
  const pilot = createIslandPilot(28, "salt-and-bones", 28, createRng("guardioes-sal"));
  const base = { ...island, ...pilot, baseChallenge: 10, outcomes: {} };
  for (const [id, creatureIds] of Object.entries(expected)) {
    const scene = createIslandGuardian(base, id, profile, "guardiao-sal");
    assert.equal(calculateCombatND(scene.resolvedEncounter.items), 10, id);
    assert.deepEqual(scene.resolvedEncounter.items.map(item => item.creatureId), creatureIds, id);
    assert.ok(scene.briefing, id);
  }
});

// Esboços literais da prévia (4ª posição de cada combate) e da arena do Centro.
const previewMaps = [
  "ffp.roe fcm.r.e ffrr.oe ff..r.e", "o.o.o.o p.....m o.o.oee wwwwwee",
  "p.dd..e ..dd.me .dd.dde ..dd..e", "p...dee ..dmd.e ...d..e ww...ee",
  "p..oooe ..dooae ..doooe wwwddme", "xxxxxxx p.o.o.m .o.o.ee xxxxxxx",
  "p.ssaae ..ssame ..ssaae .....oe", "xxxxxxx p.o..me ..o.oee xxxxxxx",
  "p.d.dee .d.dmde ..d.dee p.....e", "p.o.o.e ..d.dme .o.o.ee ..d.d.e",
  "p..ww.e ..wmw.e ...ww.e .....ee", "wwwwwww p.m.m.e .....ee ..d.dee",
  "p.ffffe ..d.dfe ffffd.m fffffee", "p.wffee ..wfmfe ..wffee p.wwwee",
  "fffffff pbbbbme fffffee fffffff", "p..o..e ..o.m.e ..o.oee ww...ee"
];
const centerMap = "p.oxo.e .ddffoe .dfmffe x.fffoe";
const blockedTerrain = new Set(["abyss", "cliff", "escarpment", "obstacle", "pit", "wall", "deep-water"]);

function sectorCombat(index) {
  const objective = createIslandSector(island, Math.floor(index / 2), index % 2, 28);
  return { scene: createIslandSectorCombat(island, objective, profile, "plantas-sal-e-ossos"), objective };
}

function sectorTacticalScene(index) {
  const { scene, objective } = sectorCombat(index);
  const tactical = withIslandTacticalLayout(scene, island.themeId, objective);
  assert.ok(tactical.tacticalLayout, objective.title);
  return tactical;
}

function previewSquare(x, y) {
  const column = Math.min(6, Math.floor(x / 3));
  const row = y < 3 ? 0 : y < 7 ? 1 : y < 11 ? 2 : 3;
  return row * 7 + column;
}

function reachableSquares(map, start, excluded = [], blocked = blockedTerrain) {
  const closed = new Set([...blocked, ...excluded]);
  const reached = new Set([start]);
  for (const index of reached) {
    const x = index % map.width;
    const y = Math.floor(index / map.width);
    for (const [column, row] of [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]]) {
      if (column < 0 || row < 0 || column >= map.width || row >= map.height) continue;
      const neighbor = row * map.width + column;
      if (!closed.has(map.scene.terrain[neighbor])) reached.add(neighbor);
    }
  }
  return reached;
}

function withCreature(tactical, creatureId, quantity = 1) {
  return createNodeTacticalMap({
    ...tactical,
    resolvedEncounter: { ...tactical.resolvedEncounter, items: [{ kind: "creature", creatureId, quantity }] }
  });
}

test("os 16 combates têm planta própria com acesso, lado inimigo e marcos dos esboços", () => {
  const terrains = new Set();
  for (const [index, preview] of previewMaps.entries()) {
    const label = previewSectors[Math.floor(index / 2)][3][index % 2][0];
    const sketch = preview.replaceAll(" ", "");
    const tactical = sectorTacticalScene(index);
    const map = createNodeTacticalMap(tactical);
    const party = map.scene.pieces.filter(piece => piece.kind === "party");
    assert.deepEqual([map.width, map.height], [20, 14], label);
    assert.equal(sketch[previewSquare(party[0].x, party[0].y)], "p", label);
    assert.ok(party.every(piece => !blockedTerrain.has(map.scene.terrain[piece.y * map.width + piece.x])), label);
    const { minX, minY, maxX, maxY } = tactical.tacticalLayout.enemyArea;
    const markedEnemySquares = map.scene.terrain.filter((_, position) => {
      const x = position % map.width;
      const y = Math.floor(position / map.width);
      return x >= minX && x <= maxX && y >= minY && y <= maxY && sketch[previewSquare(x, y)] === "e";
    });
    assert.ok(markedEnemySquares.length >= (maxX - minX + 1) * (maxY - minY + 1) / 4, label);
    const markers = map.scene.markers.filter(({ type }) => type === "mechanism").flatMap(({ indices }) => indices);
    assert.ok(markers.includes(map.landmark.index), label);
    const positions = markers.map(position => previewSquare(position % map.width, Math.floor(position / map.width)));
    assert.deepEqual(positions.sort((a, b) => a - b), Array.from(sketch.matchAll(/m/g), match => match.index), label);
    const reached = reachableSquares(map, party[0].y * map.width + party[0].x);
    assert.ok(markers.every(position => reached.has(position)), label);
    terrains.add(map.scene.terrain.join(","));
  }
  assert.equal(terrains.size, 16);
});

test("uma peça de 3×3 e o grupo de ogros cabem inteiros na área inimiga de cada combate", () => {
  for (const index of previewMaps.keys()) {
    const tactical = sectorTacticalScene(index);
    const { minX, minY, maxX, maxY } = tactical.tacticalLayout.enemyArea;
    const inside = piece => piece.x >= minX && piece.x + piece.width - 1 <= maxX && piece.y >= minY && piece.y + piece.height - 1 <= maxY;
    const title = tactical.tacticalLayout.landmark.name;
    const [giant] = withCreature(tactical, "mamute-esqueleto").scene.pieces.filter(piece => piece.side === "enemy");
    assert.deepEqual([giant.width, giant.height], [3, 3], title);
    assert.ok(inside(giant), title);
    const ogres = withCreature(tactical, "ogro-esqueleto", 4).scene.pieces.filter(piece => piece.side === "enemy");
    assert.equal(ogres.length, 4, title);
    assert.ok(ogres.every(inside), title);
  }
});

test("os combates de animais começam na água, inclusive duas peças 3×3 de selako-tigre", () => {
  for (const index of [0, 12, 13]) {
    const tactical = sectorTacticalScene(index);
    const { minX, minY, maxX, maxY } = tactical.tacticalLayout.enemyArea;
    const map = withCreature(tactical, "selako-tigre", 2);
    const enemies = map.scene.pieces.filter(piece => piece.side === "enemy");
    assert.equal(enemies.length, 2, tactical.tacticalLayout.landmark.name);
    for (const { x, y, width, height } of enemies) {
      assert.ok(x >= minX && x + width - 1 <= maxX && y >= minY && y + height - 1 <= maxY, `selako em (${x}, ${y})`);
      for (let row = y; row < y + height; row++) {
        for (let column = x; column < x + width; column++) {
          assert.ok(["water", "deep-water"].includes(map.scene.terrain[row * map.width + column]), `selako em (${column}, ${row})`);
        }
      }
    }
  }
});

test("a ponte de vértebras atravessa a espinha e os bancos levam à margem oposta da lagoa", () => {
  const spine = createNodeTacticalMap(sectorTacticalScene(14));
  const spineParty = spine.scene.pieces.find(piece => piece.kind === "party");
  const spineStart = spineParty.y * spine.width + spineParty.x;
  assert.ok(spine.scene.terrain.includes("deep-water"));
  assert.ok(reachableSquares(spine, spineStart).has(spine.landmark.index));
  assert.ok(!reachableSquares(spine, spineStart, ["bridge"]).has(spine.landmark.index));

  const lagoon = createNodeTacticalMap(sectorTacticalScene(12));
  const lagoonParty = lagoon.scene.pieces.find(piece => piece.kind === "party");
  const lagoonStart = lagoonParty.y * lagoon.width + lagoonParty.x;
  assert.ok(reachableSquares(lagoon, lagoonStart).has(lagoon.landmark.index));
  assert.ok(!reachableSquares(lagoon, lagoonStart, ["difficult"]).has(lagoon.landmark.index));
});

test("a Gaiola das Costelas tem lagoa funda com o esterno no meio, bancos de sal e costelas", () => {
  const arenaTerrains = [];
  const pilot = createIslandPilot(28, "salt-and-bones", 28, createRng("gaiola-sal-e-ossos"));
  for (const guardian of saltAndBonesExploration.guardians) {
    const scene = createIslandGuardian({ ...island, ...pilot, baseChallenge: 10, outcomes: {} }, guardian.id, profile, "gaiola-sal-e-ossos");
    const tactical = withIslandTacticalLayout(scene, island.themeId);
    const map = createNodeTacticalMap(tactical);
    assert.equal(map.landmark?.label, "Esterno do colosso", guardian.id);
    const { terrain, pieces } = map.scene;
    assert.equal(centerMap.replaceAll(" ", "")[previewSquare(map.landmark.index % map.width, Math.floor(map.landmark.index / map.width))], "m");
    assert.ok(terrain.filter(tile => tile === "deep-water").length >= 40, guardian.id);
    assert.ok(terrain.filter(tile => tile === "obstacle").length >= 10, guardian.id);
    const party = pieces.find(piece => piece.kind === "party");
    assert.equal(centerMap.replaceAll(" ", "")[previewSquare(party.x, party.y)], "p", guardian.id);
    assert.ok(reachableSquares(map, party.y * map.width + party.x).has(map.landmark.index), guardian.id);
    assert.ok(!reachableSquares(map, party.y * map.width + party.x, ["difficult"]).has(map.landmark.index), guardian.id);
    // Esterno cercado de água funda: sem os bancos de sal ninguém chega a pé.
    const around = [-1, 1].flatMap(delta => [map.landmark.index + delta, map.landmark.index + delta * map.width]);
    assert.ok(around.some(position => terrain[position] === "deep-water"), guardian.id);
    const { minX, minY, maxX, maxY } = tactical.tacticalLayout.enemyArea;
    for (const piece of pieces.filter(item => item.side === "enemy")) {
      assert.ok(piece.x >= minX && piece.x + piece.width - 1 <= maxX && piece.y >= minY && piece.y + piece.height - 1 <= maxY, guardian.id);
    }
    arenaTerrains.push(terrain.join(","));
  }
  assert.equal(new Set(arenaTerrains).size, 1);
});

test("uma peça Colossal cabe na água funda da lagoa e o pliorex começa nela", () => {
  const pilot = createIslandPilot(28, "salt-and-bones", 28, createRng("pliorex-sal-e-ossos"));
  const scene = createIslandGuardian({ ...island, ...pilot, baseChallenge: 10, outcomes: {} }, "o-que-matou-o-colosso", profile, "pliorex-sal-e-ossos");
  const map = createNodeTacticalMap(withIslandTacticalLayout(scene, island.themeId));
  const [kraken] = map.scene.pieces.filter(piece => piece.side === "enemy");
  assert.deepEqual([kraken.width, kraken.height], [6, 6]);
  for (let row = kraken.y; row < kraken.y + kraken.height; row++) {
    for (let column = kraken.x; column < kraken.x + kraken.width; column++) {
      assert.equal(map.scene.terrain[row * map.width + column], "deep-water", `pliorex em (${column}, ${row})`);
    }
  }
});

test("o sorteio das avançadas inclui Sal e Ossos com oito setores e três composições", () => {
  const floors = new Set();
  const guardians = new Set();
  const advancedThemes = new Set();
  for (let index = 0; index < 200; index++) {
    const seed = `salt-and-bones-${index}`;
    const { islands } = createArchipelagoState(profile, createRng(seed)).getSnapshot();
    for (const entry of islands) {
      if (entry.floor === 28 || entry.floor === 29) advancedThemes.add(entry.themeId);
      if (entry.themeId !== "salt-and-bones") continue;
      assert.ok([28, 29].includes(entry.floor), seed);
      assert.equal(hasIslandSectors(entry), true, seed);
      assert.equal(entry.arenaName, "Gaiola das Costelas", seed);
      assert.deepEqual(entry.objectives.map(objective => objective.direction), directions, seed);
      const penalties = entry.objectives.slice(0, 4);
      assert.ok(penalties.every(objective => objective.penaltyId && !objective.guardianBuffId), seed);
      assert.equal(new Set(penalties.map(objective => objective.penaltyId)).size, 4, seed);
      const buffs = entry.objectives.slice(4);
      assert.ok(buffs.every(objective => objective.guardianBuffId && !objective.penaltyId), seed);
      assert.equal(new Set(buffs.map(objective => objective.guardianBuffId)).size, 4, seed);
      floors.add(entry.floor);
      guardians.add(entry.guardianComposition);
    }
  }
  assert.deepEqual(advancedThemes, new Set(["floating", "storm", "iceberg", "salt-and-bones", "elemental", "living"]));
  assert.deepEqual(floors, new Set([28, 29]));
  assert.deepEqual(guardians, new Set(["devorador-da-carcaca", "colosso-de-salmoura", "o-que-matou-o-colosso"]));
});

test("Sal e Ossos oferece a missão em destaque, a caçada e a recuperação da prévia", () => {
  const theme = getArchipelagoMissionTheme("salt-and-bones");
  assert.ok(theme, "pacote de missões ausente");
  for (const pool of ["locations", "materials", "objects", "mementos", "clues", "challenges", "phenomena"]) {
    assert.ok(theme.pools[pool].length >= 4 && theme.pools[pool].length <= 5, pool);
  }
  assert.equal(theme.map.landmark.name, "Esterno do colosso");

  const offered = new Set();
  for (let index = 0; index < 200; index++) {
    const currentSeed = `salt-and-bones-${index}`;
    const worldDraft = createArchipelagoState(profile, createRng(currentSeed)).getSnapshot();
    const context = createMissionGenerationContext({ currentSeed, profile, worldDraft });
    for (const mission of generateMissionOffers(context).filter(offer => offer.themeId === "salt-and-bones")) {
      if (mission.featured) {
        assert.equal(mission.title, "O Esterno do Colosso");
        assert.ok(mission.description.startsWith(`Um pedaço do Cemitério dos Beemotes, feito de sal e da ossada de um colosso marinho, encalhou no arquipélago, e o fedor das carcaças chega até o barco. Percorra os oito setores, vença o guardião e recolha o fragmento cravado no esterno do colosso na Ilha ${mission.destination.floor}.`), mission.description);
        offered.add("featured");
      } else if (mission.category === "specialHunt") {
        assert.equal(mission.title, "Carniceiro da Praia");
        assert.ok(mission.description.startsWith("Rastreie e derrote uma ameaça regional sorteada, com a escolta compatível com o ND da missão."));
        assert.equal(mission.objective.outOfPlace, false, mission.objective.targetId);
        assert.ok(getIslandCreatureIds("salt-and-bones").includes(mission.objective.targetId), mission.objective.targetId);
        assert.ok(createArchipelagoHuntEncounter(mission, profile).items.length > 0, currentSeed);
        offered.add("specialHunt");
      } else if (mission.category === "recovery") {
        assert.equal(mission.title, "Dente do Colosso");
        assert.ok(mission.description.startsWith("Recupere um dente do colosso caído na Praia das Carcaças antes de voltar ao barco."));
        assert.equal(mission.objective.targetName, "um dente do colosso");
        offered.add("recovery");
      }
    }
  }
  assert.deepEqual(offered, new Set(["featured", "specialHunt", "recovery"]));
});

test("vencer o guardião de Sal e Ossos exibe a narrativa de vitória da prévia", () => {
  const rng = createRng("salt-and-bones-vitoria");
  const state = createArchipelagoState(profileWithoutElemental, rng);
  state.initialize(profileWithoutElemental, rng, { completedFloors: [21, 22, 23, 24, 25, 26, 27] });
  const entry = state.getSnapshot().islands.find(item => item.themeId === "salt-and-bones");
  assert.ok(entry, "a seed deve sortear Sal e Ossos");
  assert.ok(state.exploreIsland(entry.floor, { mapSeed: "salt-and-bones-vitoria" }));
  for (const objective of entry.objectives) {
    assert.ok(state.resolveObjective(entry.floor, objective.id, "success"), objective.id);
  }
  assert.ok(state.startGuardian(entry.floor));
  assert.ok(state.completeIsland(entry.floor));
  const ending = "Ao retirar o fragmento, a ossada range de ponta a ponta. As costelas cedem uma a uma, a lagoa invade a salina e o grupo volta ao barco enquanto a ilha afunda devagar, deixando só o recife.";
  const { islands, log } = state.getSnapshot();
  assert.equal(islands.find(item => item.floor === entry.floor).victoryNarrative, ending);
  assert.equal(log[0], `Ilha ${entry.floor} concluída. ${ending}`);
});

test("as escoltas das caçadas da Sal e Ossos saem do elenco da ilha em 200 sementes", () => {
  const roster = new Set(getIslandCreatureIds("salt-and-bones"));
  let checked = 0;
  for (let index = 0; index < 200; index++) {
    const currentSeed = `salt-and-bones-${index}`;
    const worldDraft = createArchipelagoState(profile, createRng(currentSeed)).getSnapshot();
    const context = createMissionGenerationContext({ currentSeed, profile, worldDraft });
    for (const mission of generateMissionOffers(context).filter(offer => offer.themeId === "salt-and-bones" && offer.category === "specialHunt")) {
      for (const item of createArchipelagoHuntEncounter(mission, profile).items) {
        assert.ok(roster.has(item.creatureId), `${currentSeed}: ${item.creatureId}`);
        checked++;
      }
    }
  }
  assert.ok(checked > 0);
});
