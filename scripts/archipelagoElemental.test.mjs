import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { elementalExploration } from "../src/archipelagoElemental.js";
import { archipelago21to30Profile as profile } from "../src/floorProfiles/archipelago21to30.js";
import { createRng } from "../src/random.js";
import { createArchipelagoState } from "../src/archipelagoState.js";
import { calculateCombatND } from "../src/challenge.js";
import { getArchipelagoMissionTheme } from "../src/missions/archipelagoMissionThemes.js";
import { createMissionGenerationContext, generateMissionOffers } from "../src/missions/missionGenerator.js";
import { createArchipelagoHuntEncounter } from "../src/missions/archipelagoMissionEncounter.js";
import { getCreatureOriginThemeId, getIslandCreatureIds } from "../src/archipelagoCreatureRules.js";
import {
  createIslandGuardian, createIslandPilot, createIslandSector, createIslandSectorCombat, hasIslandSectors
} from "../src/archipelagoPilot.js";
import { withIslandTacticalLayout } from "../src/archipelagoTacticalMap.js";
import { createNodeTacticalMap } from "../src/nodeTacticalMap.js";

const fixture = JSON.parse(readFileSync(new URL("./fixtures/archipelago-sessao-antes-elemental.json", import.meta.url), "utf8"));
const genericFixture = JSON.parse(readFileSync(new URL("./fixtures/archipelago-sessao-elemental-generico.json", import.meta.url), "utf8"));
const island = { floor: 28, themeId: "elemental" };
const directions = ["NO", "N", "NL", "O", "L", "SO", "S", "SL"];

// Espelho literal da prévia aprovada (tmp/previas/ilha-elemental/index.html, fora do Git).
// Quarto item: tipo preferido (spirit ou nenhum).
const previewSectors = [
  ["NO", "Nevasca Perpétua", "", [
    ["Achar o abrigo de gelo", "combate", "Neve e vento não param nunca. A neve acumulada é terreno difícil, e o vento forte atrapalha os ataques à distância. Vença o encontro e alcance o abrigo de gelo, onde está o marco."],
    ["Quebrar o pilar de geada", "combate", "Um pilar de gelo azul alimenta a nevasca. Gaste duas ações padrão adjacente ao pilar para quebrá-lo e vença o encontro."],
    ["Cruzar a nevasca", "travessia", "Obtenha 3 sucessos antes de 2 falhas. Ache o caminho com Sobrevivência, aguente o frio com Fortitude e mantenha o grupo junto com Percepção. Na segunda falha, o grupo anda em círculos e volta ao ponto de partida."]
  ]],
  ["N", "Planalto dos Ventos", "", [
    ["Firmar as estacas", "combate", "O vento forte varre o planalto. Gaste uma ação padrão adjacente a cada uma das duas estacas para firmar a corda de travessia e vença o encontro."],
    ["Calar a harpa de vento", "combate", "Pedras furadas cantam com o vento e chamam o que vive no ar. Gaste duas ações padrão adjacente à harpa para entupir os furos e vença o encontro."],
    ["Ler os ventos", "exploração", "Obtenha 3 sucessos antes de 2 falhas. Preveja as rajadas com Sobrevivência, ache as pedras-guia com Percepção e atravesse a crista com Acrobacia."]
  ]],
  ["NL", "Campo de Brasas", "", [
    ["Atravessar a chuva de brasas", "combate", "O vento arrasta as brasas de um incêndio que nunca apaga. A fumaça dá camuflagem leve. Vença o encontro e alcance o marco do outro lado."],
    ["Abrir o aceiro", "combate", "O fogo avança com o vento na direção do caminho. Gaste duas ações padrão adjacente ao marco para abrir o aceiro e vença o encontro."],
    ["Fazer a brasa rir", "ritual", "Obtenha 3 sucessos antes de 2 falhas. Na Savana, conta-se que uma salamandra de fogo riu até apagar a própria chama. Lembre a história com Conhecimento, conte a piada com Atuação e acalme as brasas com Misticismo."]
  ]],
  ["O", "Onda Congelada", "", [
    ["Subir a onda congelada", "combate", "Uma onda gigante congelou no meio da queda. Suba pela inclinação de gelo e vença o encontro no alto, onde está o marco."],
    ["Libertar o barco preso", "combate", "Um barco de pesca ficou preso no gelo com a tripulação dentro. Gaste duas ações padrão adjacente ao casco para soltá-lo e vença o encontro."],
    ["Medir o gelo", "exploração", "Obtenha 3 sucessos antes de 2 falhas. Teste a espessura com Sobrevivência, ache as fendas com Percepção e passe pelas placas finas com Acrobacia."]
  ]],
  ["L", "Caldeira", "buff", [
    ["Atravessar a ponte de basalto", "combate", "Um rio de lava corta a caldeira. Vença o encontro sobre a ponte de basalto e alcance o marco do outro lado.", "spirit"],
    ["Abafar o braseiro", "combate", "Um braseiro aceso com o calor do fragmento fortalece o guardião. Gaste duas ações padrão adjacente ao braseiro para abafá-lo e vença o encontro.", "spirit"],
    ["Respirar na caldeira", "travessia", "Obtenha 3 sucessos antes de 2 falhas. Aguente o calor com Fortitude, ache as pedras frias com Percepção e salte as fendas de lava com Atletismo."]
  ]],
  ["SO", "Geleira de Pedra", "buff", [
    ["Escalar a morena", "combate", "A geleira empurra rochas soltas e forma uma encosta. Suba pela inclinação e vença o encontro no alto, onde está o marco."],
    ["Derrubar o dólmen gelado", "combate", "Um dólmen coberto de geada leva o frio até o guardião. Gaste duas ações padrão adjacente ao dólmen para derrubá-lo e vença o encontro."],
    ["Soltar a lança presa", "recuperação", "Obtenha 3 sucessos antes de 2 falhas. Uma lança de caçador ubaneri ficou presa no gelo. Ache-a com Percepção, quebre o gelo com Atletismo e solte a lança sem parti-la com Ofício (artesão)."]
  ]],
  ["S", "Desfiladeiro de Basalto", "buff", [
    ["Atravessar o desfiladeiro", "combate", "Paredões de basalto formam um corredor estreito, e a pedra solta é terreno difícil. Vença o encontro e alcance o marco na saída."],
    ["Escorar a passagem", "combate", "Um desabamento ameaça fechar a passagem. Gaste uma ação padrão adjacente a cada um dos dois esteios para escorá-los e vença o encontro."],
    ["Passar pelo ninho do bulette", "infiltração", "Obtenha 3 sucessos antes de 2 falhas. Perceba o chão vibrando com Percepção, pise leve com Furtividade e escolha o caminho de rocha firme com Sobrevivência."]
  ]],
  ["SL", "Campo de Magma", "buff", [
    ["Saltar as ilhas de pedra", "combate", "Ilhas de pedra boiam num lago de magma. Vença o encontro sobre as ilhas e alcance o marco.", "spirit"],
    ["Tampar a fumarola", "combate", "Uma fumarola solta fumaça quente que dá camuflagem leve. Gaste duas ações padrão adjacente à fumarola para tampá-la e vença o encontro."],
    ["Desviar o magma", "engenho", "Obtenha 3 sucessos antes de 2 falhas. Ache o canal antigo com Investigação, mova as pedras com Atletismo e feche a comporta de basalto com Ofício (artesão)."]
  ]]
];

const buffByDirection = { L: "rd-fogo", SO: "rd-frio", S: "rd-ácido", SL: "hp" };
const roster = [
  "pakk", "t-peel", "terrier", "lagarto-eletrico",
  "aquinne",
  "stagh", "baleote", "dragao-filhote", "dragao-filhote-dos-rios", "dragao-filhote-do-gelo",
  "salamandra-plebeia",
  "glacioll", "tempestade-de-lagartos",
  "salamandra-guerreira", "kallyanach-barbaro",
  "bulette", "dragao-jovem",
  "salamandra-nobre", "golem-de-nor-grande", "uraghian-adulto"
];

const previewTerrain = [
  ["Gelo e neve", "Gelo (Livro Básico p. 269): andar à metade do deslocamento não exige teste. Andar normalmente, correr, fazer investida ou sofrer dano exige Acrobacia (CD 15 ou igual ao dano). Na falha, a criatura cai e desliza 1d4 × 1,5m. A neve acumulada é terreno difícil (Livro Básico p. 267)."],
  ["Vento forte", "No planalto e na nevasca (Livro Básico p. 267): –2 em ataques à distância e 50% de chance por rodada de apagar chamas ou dissipar névoa e fumaça. Os trechos de vento ficam marcados no mapa."],
  ["Lava", "Na grade, a lava é intransitável. Pelo Livro Básico (p. 319), exposição direta causa 2d6 de fogo por rodada. Pontes e ilhas de basalto cruzam os rios de lava. Se uma habilidade empurrar uma personagem para a lava, ela para na borda e sofre os 2d6 de exposição direta. A imersão total (20d6) não acontece na ilha, para respeitar a regra de 0 PV."],
  ["Fumaça e vapor", "Onde o fogo encontra o vento ou a água: camuflagem leve para quem está dentro (fumaça, Livro Básico p. 319). Fica marcada no mapa como visibilidade reduzida."],
  ["Pedra", "Rochas e dólmens são obstáculos que dão cobertura. Pedra solta e cinza grossa são terreno difícil. Os paredões do desfiladeiro são paredes. A onda congelada e a morena da geleira são inclinação, com posição elevada no alto."]
];

test("sessão salva antes da Ilha Elemental restaura igual e não contém elemental", () => {
  for (const [seed, saved] of Object.entries(fixture)) {
    const state = createArchipelagoState(profile, () => 0.5);
    state.initialize(profile, () => 0.5, JSON.parse(JSON.stringify(saved)));
    const { dailyClimate, ...exported } = state.exportSessionState();
    assert.deepEqual(exported, saved, seed);
    assert.ok(!Object.values(exported.islands).some(entry => entry.themeId === "elemental"), seed);
  }
});

test("a Ilha Elemental tem 8 setores com 2 combates ND 8 e 1 teste, com os textos literais da prévia", () => {
  assert.equal(elementalExploration.combatChallenge, 8);
  assert.equal(previewSectors.length, 8);
  assert.deepEqual(elementalExploration.sectors.map(sector => sector.direction), directions);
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
    assert.equal(elementalExploration.sectors[sector].defaultGuardianBuff, buffByDirection[direction], direction);
  }
});

test("o terreno segue os cinco cartões da prévia", () => {
  assert.equal(elementalExploration.terrain.name, "Ilha Elemental");
  assert.equal(
    elementalExploration.terrain.effect,
    "Gelo, neve, vento forte, lava, fumaça, rocha, paredão, elevação, inclinação, ponte de basalto, água rasa e água funda. Nenhum terreno novo."
  );
  assert.deepEqual(elementalExploration.terrain.features.map(({ name, effect }) => [name, effect]), previewTerrain);
});

test("os quatro primeiros setores aplicam penalidade e os quatro últimos têm os bônus padrão", () => {
  for (let seed = 0; seed < 30; seed++) {
    const pilot = createIslandPilot(28, "elemental", 28, createRng(`elem-${seed}`));
    assert.equal(pilot.pilot, "elemental-sectors");
    assert.equal(pilot.objectives.length, 8);
    pilot.objectives.forEach((objective, index) => {
      if (index < 4) {
        assert.ok(objective.penaltyId, `${seed}:${index}`);
        assert.equal(objective.guardianBuffId, undefined);
      } else {
        assert.ok(objective.guardianBuffId, `${seed}:${index}`);
        assert.equal(elementalExploration.sectors[index].defaultGuardianBuff, buffByDirection[directions[index]]);
        assert.equal(objective.penaltyId, undefined);
      }
    });
  }
});

test("o elenco tem as 20 fichas, na ordem do plano, e os 16 combates fecham ND 8 com todas elas", () => {
  assert.deepEqual(getIslandCreatureIds("elemental"), roster);
  assert.equal(roster.length, 20);
  const seen = new Set();
  for (const [sector, direction] of directions.entries()) {
    for (const variant of [0, 1]) {
      const objective = createIslandSector(island, sector, variant, 28);
      for (let seed = 0; seed < 200; seed++) {
        const scene = createIslandSectorCombat(island, objective, profile, `elem-${seed}`);
        assert.ok(scene.resolvedEncounter?.items.length, `${direction}:${variant}:${seed} vazio`);
        const { items } = scene.resolvedEncounter;
        assert.equal(calculateCombatND(items), 8, `${direction}:${variant}:${seed}`);
        for (const item of items) seen.add(item.creatureId);
      }
    }
  }
  for (const id of roster) assert.ok(seen.has(id), id);
});

test("fichas compartilhadas mantêm a origem anterior e as outras 10 têm origem elemental", () => {
  const previousOrigin = {
    "lagarto-eletrico": "storm",
    "tempestade-de-lagartos": "storm",
    aquinne: "sea-caves",
    stagh: "iceberg",
    "dragao-filhote-do-gelo": "iceberg",
    glacioll: "iceberg",
    "golem-de-nor-grande": "iceberg",
    "salamandra-plebeia": "volcanic",
    "salamandra-guerreira": "volcanic",
    bulette: "volcanic"
  };
  for (const [id, origin] of Object.entries(previousOrigin)) {
    assert.equal(getCreatureOriginThemeId(id), origin, id);
  }
  for (const id of roster.filter(id => !(id in previousOrigin))) {
    assert.equal(getCreatureOriginThemeId(id), "elemental", id);
  }
});

test("os três guardiões fecham ND 10, têm briefing, só fogo-contra-mare tem rule e nenhum entra no elenco", () => {
  const expected = {
    "fogo-contra-mare": ["ber-baram", "corgann"],
    "brasa-que-renasce": ["fenix"],
    "pedra-contra-vento": ["anciao-das-rochas", "daitengu"]
  };
  assert.deepEqual(elementalExploration.guardians.map(guardian => guardian.id), Object.keys(expected));
  const pilot = createIslandPilot(28, "elemental", 28, createRng("guardioes-elem"));
  const base = { ...island, ...pilot, baseChallenge: 10, outcomes: {} };
  const rosterSet = new Set(getIslandCreatureIds("elemental"));
  for (const [id, creatureIds] of Object.entries(expected)) {
    for (const creatureId of creatureIds) {
      assert.ok(!rosterSet.has(creatureId), `${creatureId} não deve estar no elenco`);
    }
    const scene = createIslandGuardian(base, id, profile, "guardiao-elem");
    assert.equal(calculateCombatND(scene.resolvedEncounter.items), 10, id);
    assert.deepEqual(scene.resolvedEncounter.items.map(item => item.creatureId), creatureIds, id);
    assert.ok(scene.briefing, id);
    if (id === "fogo-contra-mare") {
      assert.equal(
        scene.rule,
        "No início de cada rodada, se o ber-baram e o corgann estiverem a até 3m um do outro, as casas entre eles ficam com camuflagem leve (fumaça, Livro Básico p. 319) até o início da rodada seguinte."
      );
    } else {
      assert.equal("rule" in scene, false, id);
    }
  }
});

// Esboços literais da prévia (4ª posição de cada combate) e da arena do Centro (#centro).
const previewMaps = [
  "p.ddvde .ddvvme dd.vdde ..dd.ee", "p.ii.de ..imi.e .dii.ee dd..dde",
  "pvvvvve ..m.m.e .vvvvee r....re", "p.r.rve ..vmv.e .r.r.ee ..vvv.e",
  "p.kkk.e ..kkkme .dkkdde ..ddd.e", "p...dee ..m.kke .kkkkee llll.ee",
  "p.ssaae ..ssame iissaae iiii.ee", "p.iiiee iiimiie fiiiiee ffiiiee",
  "p.lll.e ..bbbme ..lll.e r.lllee", "p.r..ee l..m.le l.r..ee ll..lee",
  "p.ssrae ..ssame iissrae ii..aee", "p.i.ree ..imi.e r.i.iee ..r..ee",
  "xxxxxxx p.d.dme .d.d.ee xxxxxxx", "xxxxxxx p.m.m.e ..d.dee xx.xxee",
  "p.ll.le l..l..e ll...me llll.ee", "p.kkk.e ..kmk.e r.kkkee ..l.lee"
];
const centerMap = "pvvvvve iiamlle iiaalle wwddree";
const blockedTerrain = new Set(["abyss", "cliff", "escarpment", "obstacle", "pit", "wall", "deep-water", "lava"]);

function sectorCombat(index) {
  const objective = createIslandSector(island, Math.floor(index / 2), index % 2, 28);
  return { scene: createIslandSectorCombat(island, objective, profile, "plantas-elemental"), objective };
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

function assertFeatureMatchesSketch(map, featureType, sketchChar, sketch, label) {
  const indices = new Set(
    (map.scene.features || [])
      .filter(feature => feature.type === featureType)
      .flatMap(feature => feature.indices)
  );
  const expectedSquares = new Set(Array.from(sketch.matchAll(new RegExp(sketchChar, "g")), match => match.index));
  const actualSquares = new Set(Array.from(indices, pos => previewSquare(pos % map.width, Math.floor(pos / map.width))));
  assert.deepEqual([...actualSquares].sort((a, b) => a - b), [...expectedSquares].sort((a, b) => a - b), `${label}:${featureType}`);
  for (const pos of indices) {
    assert.equal(sketch[previewSquare(pos % map.width, Math.floor(pos / map.width))], sketchChar, `${label}:${featureType}:${pos}`);
  }
}

test("os 16 combates têm planta própria com acesso, área inimiga sem lava e marcos alcançáveis", () => {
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
    let enemySquares = 0;
    for (let y = minY; y <= maxY; y++) {
      for (let x = minX; x <= maxX; x++) {
        assert.notEqual(map.scene.terrain[y * map.width + x], "lava", `${label}:lava em (${x},${y})`);
        if (sketch[previewSquare(x, y)] === "e") enemySquares++;
      }
    }
    assert.ok(enemySquares >= (maxX - minX + 1) * (maxY - minY + 1) / 4, label);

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

test("peças de até 3×3 e grupos inimigos cabem inteiros na área inimiga de cada combate", () => {
  for (const index of previewMaps.keys()) {
    const tactical = sectorTacticalScene(index);
    const { minX, minY, maxX, maxY } = tactical.tacticalLayout.enemyArea;
    const inside = piece => piece.x >= minX && piece.x + piece.width - 1 <= maxX && piece.y >= minY && piece.y + piece.height - 1 <= maxY;
    const title = tactical.tacticalLayout.landmark.name;

    const hugeMap = withCreature(tactical, "uraghian-adulto");
    const [huge] = hugeMap.scene.pieces.filter(piece => piece.side === "enemy");
    assert.deepEqual([huge.width, huge.height], [3, 3], title);
    assert.ok(inside(huge), title);

    const groupMap = withCreature(tactical, "salamandra-plebeia", 4);
    const group = groupMap.scene.pieces.filter(piece => piece.side === "enemy");
    assert.equal(group.length, 4, title);
    assert.ok(group.every(inside), title);
  }
});

test("ponte de basalto liga margens sobre lava e ilhas de pedra têm caminho de chão até o marco", () => {
  const bridgeMap = createNodeTacticalMap(sectorTacticalScene(8));
  const bridgeParty = bridgeMap.scene.pieces.find(piece => piece.kind === "party");
  const bridgeStart = bridgeParty.y * bridgeMap.width + bridgeParty.x;
  assert.ok(bridgeMap.scene.terrain.includes("lava"));
  assert.ok(bridgeMap.scene.terrain.includes("bridge"));
  assert.ok(reachableSquares(bridgeMap, bridgeStart).has(bridgeMap.landmark.index));
  assert.ok(!reachableSquares(bridgeMap, bridgeStart, ["bridge"]).has(bridgeMap.landmark.index));

  const islandsMap = createNodeTacticalMap(sectorTacticalScene(14));
  const islandsParty = islandsMap.scene.pieces.find(piece => piece.kind === "party");
  const islandsStart = islandsParty.y * islandsMap.width + islandsParty.x;
  assert.ok(islandsMap.scene.terrain.includes("lava"));
  const floorOnlyBlocked = new Set(islandsMap.scene.terrain.filter(tile => tile !== "floor" && tile !== "mechanism"));
  assert.ok(reachableSquares(islandsMap, islandsStart, [], floorOnlyBlocked).has(islandsMap.landmark.index));
});

test("as zonas wind e concealment aparecem exatamente onde o esboço marca v e k", () => {
  for (const [index, preview] of previewMaps.entries()) {
    const label = previewSectors[Math.floor(index / 2)][3][index % 2][0];
    const sketch = preview.replaceAll(" ", "");
    const map = createNodeTacticalMap(sectorTacticalScene(index));
    assertFeatureMatchesSketch(map, "wind", "v", sketch, label);
    assertFeatureMatchesSketch(map, "concealment", "k", sketch, label);
  }
  const pilot = createIslandPilot(28, "elemental", 28, createRng("rosa-zonas"));
  const scene = createIslandGuardian({ ...island, ...pilot, baseChallenge: 10, outcomes: {} }, "brasa-que-renasce", profile, "rosa-zonas");
  const center = createNodeTacticalMap(withIslandTacticalLayout(scene, island.themeId));
  assertFeatureMatchesSketch(center, "wind", "v", centerMap.replaceAll(" ", ""), "Rosa dos Elementos");
});

test("a arena Rosa dos Elementos segue o esboço #centro e posiciona cada guardião inteiro na área inimiga", () => {
  const arenaTerrains = [];
  const pilot = createIslandPilot(28, "elemental", 28, createRng("rosa-dos-elementos"));
  const sketch = centerMap.replaceAll(" ", "");
  for (const guardian of elementalExploration.guardians) {
    const scene = createIslandGuardian({ ...island, ...pilot, baseChallenge: 10, outcomes: {} }, guardian.id, profile, "rosa-dos-elementos");
    const tactical = withIslandTacticalLayout(scene, island.themeId);
    const map = createNodeTacticalMap(tactical);
    assert.ok(map.landmark?.label, guardian.id);
    const { terrain, pieces } = map.scene;
    const lx = map.landmark.index % map.width;
    const ly = Math.floor(map.landmark.index / map.width);
    assert.equal(sketch[previewSquare(lx, ly)], "m", guardian.id);
    assert.equal(terrain[map.landmark.index - 1], "advantage", guardian.id);
    assert.equal(terrain[map.landmark.index + map.width], "advantage", guardian.id);

    assert.ok(terrain.filter(tile => tile === "ice").length >= 18, guardian.id);
    assert.ok(terrain.filter(tile => tile === "lava").length >= 18, guardian.id);
    assert.ok(terrain.filter(tile => tile === "water").length >= 12, guardian.id);
    assert.ok(terrain.filter(tile => tile === "difficult").length >= 12, guardian.id);
    assert.ok(terrain.filter(tile => tile === "obstacle").length >= 6, guardian.id);
    assert.ok(terrain.filter(tile => tile === "advantage").length >= 18, guardian.id);
    assertFeatureMatchesSketch(map, "wind", "v", sketch, guardian.id);

    const party = pieces.find(piece => piece.kind === "party");
    assert.equal(sketch[previewSquare(party.x, party.y)], "p", guardian.id);
    assert.ok(reachableSquares(map, party.y * map.width + party.x).has(map.landmark.index), guardian.id);

    const { minX, minY, maxX, maxY } = tactical.tacticalLayout.enemyArea;
    for (const piece of pieces.filter(item => item.side === "enemy")) {
      assert.ok(piece.x >= minX && piece.x + piece.width - 1 <= maxX && piece.y >= minY && piece.y + piece.height - 1 <= maxY, guardian.id);
      for (let row = piece.y; row < piece.y + piece.height; row++) {
        for (let col = piece.x; col < piece.x + piece.width; col++) {
          assert.ok(!blockedTerrain.has(terrain[row * map.width + col]), `${guardian.id}:(${col},${row})`);
        }
      }
    }
    arenaTerrains.push(terrain.join(","));
  }
  assert.equal(new Set(arenaTerrains).size, 1);
});

test("a Elemental genérica de d653882 restaura a arena gravada ou sua ausência", () => {
  const { seed, save } = genericFixture;
  const { islands, ...historicalProgress } = save;
  const { floor, resolvedObjectiveIds } = historicalProgress.activeExploration;
  assert.ok(!Object.hasOwn(islands[floor], "arenaName"));

  for (const arenaName of [undefined, "Praça elemental"]) {
    const original = structuredClone(save);
    const savedIsland = original.islands[floor];
    if (arenaName) savedIsland.arenaName = arenaName;
    const state = createArchipelagoState(profile, createRng(seed));
    state.initialize(profile, createRng(seed), original);

    const { islands: restoredIslands, boatAmbush, nightsAtBoat, dailyClimate, ...progress } = state.exportSessionState();
    assert.deepEqual(progress, historicalProgress);
    assert.equal(boatAmbush, null);
    assert.equal(nightsAtBoat, 0);
    assert.equal(restoredIslands[floor].themeId, "elemental");
    assert.equal(hasIslandSectors(restoredIslands[floor]), false);
    assert.deepEqual(restoredIslands[floor], { ...savedIsland, icon: "/assets/icons/islands/ilha-elemental.webp" });
    const activeIsland = state.getSnapshot().islands.find(entry => entry.floor === floor);
    assert.deepEqual(activeIsland.objectives.filter(objective => objective.resolved).map(objective => objective.id), resolvedObjectiveIds);
  }
});

test("uma Elemental com setores restaura a arena Rosa dos Elementos", () => {
  let seed = null;
  let state = null;
  let save = null;
  let elem = null;
  for (let index = 0; index < 100; index++) {
    const candidate = `elemental-${index}`;
    const s = createArchipelagoState(profile, createRng(candidate));
    const exp = structuredClone(s.exportSessionState());
    const found = Object.values(exp.islands).find(entry => entry.themeId === "elemental");
    if (found) {
      seed = candidate;
      state = s;
      save = exp;
      elem = found;
      break;
    }
  }
  assert.ok(elem && hasIslandSectors(elem));
  assert.equal(elem.arenaName, "Rosa dos Elementos");
  delete elem.arenaName;
  state.initialize(profile, createRng(seed), save);
  const restored = state.exportSessionState().islands[elem.floor];
  assert.equal(restored.arenaName, "Rosa dos Elementos");
  assert.deepEqual(restored.objectives, elem.objectives);
});

test("o sorteio das avançadas inclui a Ilha Elemental com oito setores e três composições", () => {
  const floors = new Set();
  const guardians = new Set();
  const advancedThemes = new Set();
  for (let index = 0; index < 200; index++) {
    const seed = `elemental-${index}`;
    const { islands } = createArchipelagoState(profile, createRng(seed)).getSnapshot();
    for (const entry of islands) {
      if (entry.floor === 28 || entry.floor === 29) advancedThemes.add(entry.themeId);
      if (entry.themeId !== "elemental") continue;
      assert.ok([28, 29].includes(entry.floor), seed);
      assert.equal(hasIslandSectors(entry), true, seed);
      assert.equal(entry.arenaName, "Rosa dos Elementos", seed);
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
  assert.deepEqual(guardians, new Set(["fogo-contra-mare", "brasa-que-renasce", "pedra-contra-vento"]));
});

test("a Ilha Elemental oferece a missão em destaque, a caçada e a recuperação da prévia", () => {
  const theme = getArchipelagoMissionTheme("elemental");
  assert.ok(theme, "pacote de missões ausente");
  for (const pool of ["locations", "materials", "objects", "mementos", "clues", "challenges", "phenomena"]) {
    assert.ok(theme.pools[pool].length >= 4 && theme.pools[pool].length <= 5, pool);
  }
  assert.equal(theme.map.landmark.name, "Pedestal dos quatro mundos");

  const offered = new Set();
  for (let index = 0; index < 200; index++) {
    const currentSeed = `elemental-${index}`;
    const worldDraft = createArchipelagoState(profile, createRng(currentSeed)).getSnapshot();
    const context = createMissionGenerationContext({ currentSeed, profile, worldDraft });
    for (const mission of generateMissionOffers(context).filter(offer => offer.themeId === "elemental")) {
      if (mission.featured) {
        assert.equal(mission.title, "Os Quatro Mundos");
        assert.ok(mission.description.startsWith(`Um pedaço da Grande Savana de Ubani, do tempo em que ninguém fazia as pazes com os elementais, encalhou no arquipélago, e fogo, gelo, pedra e vento brigam pela mesma praia. Percorra os oito setores, vença o guardião e recolha o fragmento que prende os quatro mundos na Ilha ${mission.destination.floor}.`), mission.description);
        offered.add("featured");
      } else if (mission.category === "specialHunt") {
        assert.equal(mission.title, "Fera da Savana Partida");
        assert.ok(mission.description.startsWith("Rastreie e derrote uma ameaça regional sorteada, com a escolta compatível com o ND da missão."));
        assert.equal(mission.objective.outOfPlace, false, mission.objective.targetId);
        assert.ok(getIslandCreatureIds("elemental").includes(mission.objective.targetId), mission.objective.targetId);
        assert.ok(createArchipelagoHuntEncounter(mission, profile).items.length > 0, currentSeed);
        offered.add("specialHunt");
      } else if (mission.category === "recovery") {
        assert.equal(mission.title, "Brasa que Não Apaga");
        assert.ok(mission.description.startsWith("Recupere uma brasa que não apaga do Campo de Brasas antes de voltar ao barco."));
        assert.equal(mission.objective.targetName, "uma brasa que não apaga");
        offered.add("recovery");
      }
    }
  }
  assert.deepEqual(offered, new Set(["featured", "specialHunt", "recovery"]));
});

test("vencer o guardião da Ilha Elemental exibe a narrativa de vitória da prévia", () => {
  const rng = createRng("elemental-0");
  const state = createArchipelagoState(profile, rng);
  let entry = state.getSnapshot().islands.find(item => item.themeId === "elemental");
  let seedUsed = "elemental-0";
  for (let i = 0; i < 100 && !entry; i++) {
    seedUsed = `elemental-${i}`;
    const r = createRng(seedUsed);
    state.initialize(profile, r, { completedFloors: [21, 22, 23, 24, 25, 26, 27] });
    entry = state.getSnapshot().islands.find(item => item.themeId === "elemental");
  }
  assert.ok(entry, "alguma seed deve sortear a Ilha Elemental");
  state.initialize(profile, createRng(seedUsed), { completedFloors: [21, 22, 23, 24, 25, 26, 27] });
  entry = state.getSnapshot().islands.find(item => item.themeId === "elemental");
  assert.ok(state.exploreIsland(entry.floor, { mapSeed: seedUsed }));
  for (const objective of entry.objectives) {
    assert.ok(state.resolveObjective(entry.floor, objective.id, "success"), objective.id);
  }
  assert.ok(state.startGuardian(entry.floor));
  assert.ok(state.completeIsland(entry.floor));
  const ending = "Ao retirar o fragmento, os quatro mundos se soltam. A lava esfria, o gelo derrete, a pedra racha e o vento leva a cinza para o mar. O grupo volta ao barco enquanto a ilha se desfaz em vapor.";
  const { islands, log } = state.getSnapshot();
  assert.equal(islands.find(item => item.floor === entry.floor).victoryNarrative, ending);
  assert.equal(log[0], `Ilha ${entry.floor} concluída. ${ending}`);
});

test("as escoltas das caçadas da Ilha Elemental saem do elenco da ilha em 200 sementes", () => {
  const roster = new Set(getIslandCreatureIds("elemental"));
  let checked = 0;
  for (let index = 0; index < 200; index++) {
    const currentSeed = `elemental-${index}`;
    const worldDraft = createArchipelagoState(profile, createRng(currentSeed)).getSnapshot();
    const context = createMissionGenerationContext({ currentSeed, profile, worldDraft });
    for (const mission of generateMissionOffers(context).filter(offer => offer.themeId === "elemental" && offer.category === "specialHunt")) {
      for (const item of createArchipelagoHuntEncounter(mission, profile).items) {
        assert.ok(roster.has(item.creatureId), `${currentSeed}: ${item.creatureId}`);
        checked++;
      }
    }
  }
  assert.ok(checked > 0);
});
