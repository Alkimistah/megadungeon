import assert from "node:assert/strict";
import test from "node:test";
import { floatingExploration } from "../src/archipelagoFloating.js";
import { archipelago21to30Profile as profile } from "../src/floorProfiles/archipelago21to30.js";
import { createRng } from "../src/random.js";
import { createArchipelagoState } from "../src/archipelagoState.js";
import { calculateCombatND } from "../src/challenge.js";
import { getCreatureOriginThemeId, getIslandCreatureIds } from "../src/archipelagoCreatureRules.js";
import {
  createIslandGuardian, createIslandPilot, createIslandSector, createIslandSectorCombat
} from "../src/archipelagoPilot.js";
import { withIslandTacticalLayout } from "../src/archipelagoTacticalMap.js";
import { createNodeTacticalMap } from "../src/nodeTacticalMap.js";

const island = { floor: 28, themeId: "floating" };
const directions = ["NO", "N", "NL", "O", "L", "SO", "S", "SL"];
const buffByDirection = { L: "defense", SO: "hp", S: "reinforced-rd", SL: "rd-eletricidade" };
const keptCombatTitles = [
  "Defender a chegada",
  "Tomar a cabeceira",
  "Liberar o mirante",
  "Tomar a plataforma molhada",
  "Conquistar o moinho",
  "Tomar a pedra maior",
  "Disputar o pedestal",
  "Tomar o farol"
];

// Espelho literal da prévia aprovada (tmp/previas/ilha-flutuante/index.html, fora do Git).
// Ordem: índice 0 = combate de teste ("novo"), índice 1 = teste (""), índice 2 = combate mantido ("mant").
const previewSectors = [
  ["NO", "Ilhota de chegada", [
    ["Recuperar a âncora", "combate", "A âncora da expedição anterior ficou presa entre as raízes, na borda da ilhota. Gaste duas ações padrão adjacente a ela para soltá-la e vença o encontro."],
    ["Preparar o desembarque", "exploração", "Obtenha 3 sucessos antes de 2 falhas. Preveja a aproximação da ilhota com Sobrevivência, lance a linha de desembarque com Atletismo e ache o ponto de amarra com Percepção. Na segunda falha, a ilhota se afasta e o grupo volta ao barco."],
    ["Defender a chegada", "combate", "Criaturas circulam a primeira ilhota. Defenda a amarra do bote: vença o encontro sem deixar um inimigo adjacente à amarra no fim de uma rodada."]
  ]],
  ["N", "Ponte quebrada", [
    ["Restaurar a passagem", "combate", "Um trecho da ponte caiu. Gaste uma ação padrão adjacente a cada uma das duas vigas para prender o cabo de travessia e vença o encontro."],
    ["Mapear as pedras soltas", "investigação", "Obtenha 3 sucessos antes de 2 falhas. Identifique os apoios que se movem com Percepção, trace a sequência de travessia com Sobrevivência e salte de pedra em pedra com Acrobacia."],
    ["Tomar a cabeceira", "combate", "Os inimigos defendem a extremidade da ponte. Atravesse o trecho estreito e vença o encontro na pedra maior, onde está o marco."]
  ]],
  ["NL", "Mirante dos ninhos", [
    ["Cruzar pela saliência", "combate", "Uma saliência estreita contorna o mirante sobre o vazio, no vento forte. Vença o encontro e alcance o marco do outro lado da saliência."],
    ["Ler as rotas de voo", "investigação", "Obtenha 3 sucessos antes de 2 falhas. Siga as sombras com Percepção, conte as voltas dos voadores com Sobrevivência e passe entre os ninhos com Furtividade."],
    ["Liberar o mirante", "combate", "Criaturas saem dos ninhos quando o grupo alcança o mirante. Suba pela encosta e vença o encontro no alto da rocha, onde está o marco."]
  ]],
  ["O", "Queda-d’água", [
    ["Recolher o marco", "combate", "O marco de rota caiu numa plataforma a jusante, junto à beira da cascata. Gaste duas ações padrão adjacente a ele para içá-lo e vença o encontro."],
    ["Cruzar atrás da cascata", "travessia", "Obtenha 3 sucessos antes de 2 falhas. Ache a trilha atrás da água com Percepção, atravesse a pedra molhada com Acrobacia e resista ao peso da água com Atletismo."],
    ["Tomar a plataforma molhada", "combate", "Uma patrulha guarda a passagem por trás da queda-d’água. A pedra molhada é terreno difícil. Vença o encontro e firme a rota no marco."]
  ]],
  ["L", "Moinho dos ventos", [
    ["Travar as pás", "combate", "As pás do moinho alimentam a proteção do guardião. Gaste duas ações padrão adjacente ao freio do rotor para travá-las e vença o encontro."],
    ["Apagar a runa de impulso", "ritual", "Obtenha 3 sucessos antes de 2 falhas. Ache a runa sob o eixo com Misticismo, corte o vínculo com o Centro com Religião e mantenha o eixo parado com Atletismo."],
    ["Conquistar o moinho", "combate", "Os protetores do moinho ocupam a plataforma do rotor, no vento forte. Vença o encontro no alto da plataforma para desligar a proteção."]
  ]],
  ["SO", "Pedras em órbita", [
    ["Soltar o contrapeso", "combate", "Uma trava prende o contrapeso à pedra maior e sustenta o guardião. Gaste duas ações padrão adjacente à trava para soltá-la e vença o encontro."],
    ["Sincronizar a travessia", "exploração", "Obtenha 3 sucessos antes de 2 falhas. Preveja o alinhamento das pedras com Sobrevivência, salte para a maior com Acrobacia e marque o ritmo da órbita com Misticismo."],
    ["Tomar a pedra maior", "combate", "Criaturas defendem o contrapeso na pedra maior. Salte entre as pedras e vença o encontro sobre a maior delas, onde está o marco."]
  ]],
  ["S", "Jardim das raízes", [
    ["Separar a raiz encantada", "combate", "Uma raiz brilhante liga o pedestal ao Centro. Gaste duas ações padrão adjacente a ela para cortá-la e vença o encontro."],
    ["Abrir a trilha suspensa", "exploração", "Obtenha 3 sucessos antes de 2 falhas. Escolha as raízes firmes com Sobrevivência, cruze-as com Atletismo e ache o caminho até o pedestal com Percepção."],
    ["Disputar o pedestal", "combate", "As criaturas se protegem entre as raízes expostas, que são terreno difícil. Vença o encontro e libere o pedestal."]
  ]],
  ["SL", "Farol suspenso", [
    ["Desviar o feixe", "combate", "O feixe do farol aponta para o Centro. Gaste duas ações padrão adjacente à base do farol para girá-la e vença o encontro."],
    ["Recolher a lente", "recuperação", "Obtenha 3 sucessos antes de 2 falhas. Ache a lente de foco com Percepção, desmonte a moldura com Ofício e desça com ela pela escada com Acrobacia."],
    ["Tomar o farol", "combate", "Os guardas ocupam as escadas do farol. Suba pela inclinação e vença o encontro na plataforma da lente, onde está o marco."]
  ]]
];

const roster = [
  "grifo", "pteros-ceifador", "pteros-do-ceu-infinito", "serpe",
  "hipogrifo", "grifilho", "quimera", "gargula",
  "gargula-livro-basico", "gargula-assassina", "harpia-saqueadora", "abelha-grifo",
  "manticora", "manticora-ameacas-de-arton", "anciao-das-rochas", "defensor-rochoso"
];

const expectedTerrainFeatures = [
  ["Vento de altitude", "As áreas de vento forte estão indicadas no mapa."],
  ["Vazio", "O vazio separa as plataformas e é abismo no mapa. Quem cai no vazio é apanhado pelas correntes de ar que sustentam a ilha: volta à borda mais próxima, caído, e sofre 2d6 de dano de impacto. Criaturas que voam não caem."],
  ["Pedra molhada", "Atrás da cascata, a pedra molhada é terreno difícil."],
  ["Raízes", "As raízes expostas são terreno difícil, e as raízes grossas são obstáculo."]
];

test("a Ilha Flutuante mantém os 8 setores e buffs padrão e tem 2 combates ND 8 e 1 teste literais da prévia", () => {
  assert.equal(floatingExploration.combatChallenge, 8);
  assert.equal(previewSectors.length, 8);
  assert.deepEqual(floatingExploration.sectors.map(sector => sector.direction), directions);
  for (const [sector, [direction, name, tasks]] of previewSectors.entries()) {
    assert.equal(directions[sector], direction);
    assert.equal(tasks.length, 3);
    assert.equal(tasks[2][0], keptCombatTitles[sector], `${direction}: título do índice 2`);
    assert.equal(floatingExploration.sectors[sector].defaultGuardianBuff, buffByDirection[direction], direction);
    for (const [variant, [title, type, text]] of tasks.entries()) {
      const objective = createIslandSector(island, sector, variant, 28);
      const label = `${direction}:${variant}:${title}`;
      assert.equal(objective.direction, direction, label);
      assert.equal(objective.name, name, label);
      assert.equal(objective.title, title, label);
      assert.equal(objective.type, type, label);
      assert.equal(objective.type === "combate", variant === 0 || variant === 2, label);
      if (type === "combate") {
        assert.equal(objective.challenge, 8, label);
        assert.equal(objective.description, text, label);
      } else {
        assert.ok(objective.description.startsWith(`${text} Em caso de falha num teste, repita a etapa. CD `), label);
      }
    }
  }
});

test("o terreno da Ilha Flutuante mantém nome/efeito e acrescenta os três cartões novos na ordem", () => {
  assert.equal(floatingExploration.terrain.name, "Plataformas suspensas");
  assert.equal(
    floatingExploration.terrain.effect,
    "O vazio separa as plataformas. As pontes e passarelas marcadas no mapa ligam as ilhotas."
  );
  assert.deepEqual(
    floatingExploration.terrain.features.map(({ name, effect }) => [name, effect]),
    expectedTerrainFeatures
  );
});

test("o elenco da Ilha Flutuante tem as 16 fichas na ordem do plano e os 16 combates fecham ND 8", () => {
  assert.deepEqual(getIslandCreatureIds("floating"), roster);
  assert.equal(roster.length, 16);
  const seen = new Set();
  for (const [sector, direction] of directions.entries()) {
    for (const variant of [0, 2]) {
      const objective = createIslandSector(island, sector, variant, 28);
      for (let seed = 0; seed < 200; seed++) {
        const scene = createIslandSectorCombat(island, objective, profile, `float-${seed}`);
        assert.ok(scene.resolvedEncounter?.items.length, `${direction}:${variant}:${seed} vazio`);
        const { items } = scene.resolvedEncounter;
        assert.equal(calculateCombatND(items), 8, `${direction}:${variant}:${seed}`);
        for (const item of items) seen.add(item.creatureId);
      }
    }
  }
  assert.ok(seen.size >= 14, `esperado >= 14 criaturas sorteáveis, veio ${seen.size}: ${[...seen].join(", ")}`);
});

test("origens anteriores são preservadas e as 4 fichas novas passam a ter origem floating", () => {
  const expectedOrigins = {
    grifo: "floating",
    "pteros-ceifador": "floating",
    "pteros-do-ceu-infinito": "floating",
    serpe: "cyclopean-ruins",
    hipogrifo: "sacred",
    grifilho: "floating",
    quimera: "floating",
    gargula: "floating",
    "gargula-livro-basico": "floating",
    "gargula-assassina": "floating",
    "harpia-saqueadora": "storm",
    "abelha-grifo": "floating",
    manticora: "floating",
    "manticora-ameacas-de-arton": "floating",
    "anciao-das-rochas": "storm",
    "defensor-rochoso": "floating",
    "serpe-ancia": "storm",
    "grifo-celestial": "storm"
  };
  for (const [id, origin] of Object.entries(expectedOrigins)) {
    assert.equal(getCreatureOriginThemeId(id), origin, id);
  }
});

test("os três guardiões mantêm a composição ND 10 e nenhum entra no elenco dos setores", () => {
  const expected = {
    "custodio-do-ceu": ["dragao-celestial-jovem"],
    "predador-do-vazio": ["dragao-feral"],
    "vigia-dos-arcos": ["serpe-ancia", "grifo-celestial"]
  };
  assert.deepEqual(floatingExploration.guardians.map(guardian => guardian.id), Object.keys(expected));
  const pilot = createIslandPilot(28, "floating", 28, createRng("guardioes-float"));
  const base = { ...island, ...pilot, baseChallenge: 10, outcomes: {} };
  const rosterSet = new Set(getIslandCreatureIds("floating"));
  for (const [id, creatureIds] of Object.entries(expected)) {
    for (const creatureId of creatureIds) {
      assert.ok(!rosterSet.has(creatureId), `${creatureId} não deve estar no elenco`);
    }
    const scene = createIslandGuardian(base, id, profile, "guardiao-float");
    assert.equal(calculateCombatND(scene.resolvedEncounter.items), 10, id);
    assert.deepEqual(scene.resolvedEncounter.items.map(item => item.creatureId), creatureIds, id);
  }
});

test("uma expedição nova gera a Ilha Flutuante com os textos novos", () => {
  const rng = createRng("float-exp-7");
  const state = createArchipelagoState(profile, rng);
  state.initialize(profile, rng);
  const exported = state.exportSessionState();
  const floatingEntry = Object.values(exported.islands).find(entry => entry.themeId === "floating");
  assert.ok(floatingEntry, "Ilha Flutuante deve existir na expedição");
  assert.equal(floatingEntry.objectives.length, 8);
  floatingEntry.objectives.forEach((objective, sector) => {
    const [direction, name, tasks] = previewSectors[sector];
    const [title, type, text] = tasks[objective.variant];
    assert.equal(objective.direction, direction);
    assert.equal(objective.name, name);
    assert.equal(objective.title, title);
    assert.equal(objective.type, type);
    if (type === "combate") {
      assert.equal(objective.description, text);
    } else {
      assert.ok(objective.description.startsWith(`${text} Em caso de falha num teste, repita a etapa. CD `));
    }
  });
});

// Esboços literais da prévia (tmp/previas/ilha-flutuante/index.html): índice 0 ("novo") e índice 2 ("mant") de cada setor.
const previewMaps = [
  "p....ee ...v.ee a.m.v.e aaa...e", "aap..ee aam.v.e aa..v.e aaaa..e",
  "p.aaa.e .mbbbme .aaaa.e ..aa.ee", "p.aa..e ..bbbme ..aa..e ..aa.ee",
  "aaaaaaa p.vvv.m ....vee aaa..ee", "aaaa.ee p..shme ...shhe aa...ee",
  "p..cc.e ..rcc.e .mrr.ee aaaa.ee", "aa.cc.e p.rrrme ..rrr.e aa.cc.e",
  "p..v.ee ..vmv.e ...v..e aaaa.ee", "p..vvee ...vhme ...vhhe aaaa.ee",
  "p.a.aee ..vm..e ..a..ee aaa.aae", "p.a..ee ..a.mee ..v..ee ..a.aae",
  "p.at..e ..dmd.e .td.dee ..a..ee", "p.a.t.e ..ddmee ..ddt.e ..a...e",
  "aa...ee p..vm.e ...v.ee aaa..ee", "aa..hhe p..shme ...shhe aa...ee"
];
const blockedTerrain = new Set(["wall", "obstacle", "tree", "deep-water", "pit", "abyss"]);

function sectorCombat(index) {
  const variant = index % 2 === 0 ? 0 : 2;
  const objective = createIslandSector(island, Math.floor(index / 2), variant, 28);
  return { scene: createIslandSectorCombat(island, objective, profile, "plantas-flutuante"), objective };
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

test("os 16 combates têm planta própria (20×14) com posições da prévia, vazio e marcos alcançáveis", () => {
  const terrains = new Set();
  for (const [index, preview] of previewMaps.entries()) {
    const variant = index % 2 === 0 ? 0 : 2;
    const label = previewSectors[Math.floor(index / 2)][2][variant][0];
    const sketch = preview.replaceAll(" ", "");
    const tactical = sectorTacticalScene(index);
    assert.ok(tactical.tacticalLayout.partyPositions, `${label}: deve ter planta própria`);
    assert.ok(tactical.tacticalLayout.enemyArea, `${label}: deve ter enemyArea`);
    const map = createNodeTacticalMap(tactical);
    const party = map.scene.pieces.filter(piece => piece.kind === "party");
    assert.deepEqual([map.width, map.height], [20, 14], label);
    assert.equal(sketch[previewSquare(party[0].x, party[0].y)], "p", label);
    assert.ok(party.every(piece => !blockedTerrain.has(map.scene.terrain[piece.y * map.width + piece.x])), label);

    assert.ok(map.scene.terrain.some(tile => tile === "abyss" || tile === "pit"), `${label}: precisa de vazio`);

    const { minX, minY, maxX, maxY } = tactical.tacticalLayout.enemyArea;
    let enemySquares = 0;
    for (let y = minY; y <= maxY; y++) {
      for (let x = minX; x <= maxX; x++) {
        assert.ok(!blockedTerrain.has(map.scene.terrain[y * map.width + x]), `${label}:bloqueado em (${x},${y})`);
        if (sketch[previewSquare(x, y)] === "e") enemySquares++;
      }
    }
    assert.ok(enemySquares >= (maxX - minX + 1) * (maxY - minY + 1) / 4, label);

    const markers = map.scene.markers.filter(({ type }) => type === "mechanism").flatMap(({ indices }) => indices);
    assert.ok(markers.includes(map.landmark.index), label);
    const positions = markers.map(position => previewSquare(position % map.width, Math.floor(position / map.width)));
    assert.deepEqual(positions.sort((a, b) => a - b), Array.from(sketch.matchAll(/m/g), match => match.index), label);

    const reached = reachableSquares(map, party[0].y * map.width + party[0].x);
    assert.ok(markers.every(position => reached.has(position)), `${label}: marco inalcançável`);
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

    const largeMap = withCreature(tactical, "quimera");
    const [large] = largeMap.scene.pieces.filter(piece => piece.side === "enemy");
    assert.deepEqual([large.width, large.height], [2, 2], title);
    assert.ok(inside(large), title);

    const groupMap = withCreature(tactical, "grifilho", 4);
    const group = groupMap.scene.pieces.filter(piece => piece.side === "enemy");
    assert.equal(group.length, 4, title);
    assert.ok(group.every(inside), title);
  }
});

test("em Tomar a cabeceira e Restaurar a passagem a ponte liga as duas margens do vazio", () => {
  for (const index of [2, 3]) {
    const map = createNodeTacticalMap(sectorTacticalScene(index));
    const party = map.scene.pieces.find(piece => piece.kind === "party");
    const start = party.y * map.width + party.x;
    assert.ok(map.scene.terrain.includes("deck"), `índice ${index} deve ter ponte (deck)`);
    assert.ok(map.scene.terrain.some(tile => tile === "abyss" || tile === "pit"), `índice ${index} deve ter vazio`);
    const markers = map.scene.markers.filter(({ type }) => type === "mechanism").flatMap(({ indices }) => indices);
    const reachedWithBridge = reachableSquares(map, start);
    assert.ok(markers.every(pos => reachedWithBridge.has(pos)), `índice ${index} alcançável com ponte`);
    const reachedWithoutBridge = reachableSquares(map, start, ["deck"]);
    assert.ok(markers.some(pos => !reachedWithoutBridge.has(pos)), `índice ${index} exige a ponte para atravessar o vazio`);
  }
});

test("plantas antigas por setor (NO a SL) e Centro continuam iguais", () => {
  const legacySnapshot = {
    NO: {
      landmark: { name: "Amarra de desembarque", effect: "O gancho fixa a linha que leva à primeira ilhota.", x: 8, y: 9 },
      zones: [
        { tile: "pit", x: 0, y: 0, width: 6, height: 6, terrainType: "abyss" },
        { tile: "pit", x: 11, y: 9, width: 9, height: 5, terrainType: "abyss" },
        { tile: "wind", x: 9, y: 3, width: 6, height: 4 }
      ]
    },
    N: {
      landmark: { name: "Cabeceira da ponte", effect: "Um trecho estreito de ponte liga as duas pontas da rocha.", x: 13, y: 7 },
      zones: [
        { tile: "pit", x: 7, y: 0, width: 5, height: 6, terrainType: "abyss" },
        { tile: "pit", x: 7, y: 8, width: 5, height: 6, terrainType: "abyss" },
        { tile: "deck", x: 7, y: 6, width: 5, height: 2 }
      ]
    },
    NL: {
      landmark: { name: "Marco dos ninhos", effect: "A rocha mais alta oferece visão sobre os ninhos.", x: 15, y: 5 },
      zones: [
        { tile: "pit", x: 12, y: 0, width: 8, height: 2, terrainType: "abyss" },
        { tile: "pit", x: 9, y: 10, width: 11, height: 4, terrainType: "abyss" },
        { tile: "advantage", x: 13, y: 3, width: 5, height: 5 },
        { tile: "obstacle", x: 9, y: 3, width: 2, height: 2 }
      ]
    },
    O: {
      landmark: { name: "Marco da cascata", effect: "O marco está preso no trecho de rocha por trás da água.", x: 12, y: 8 },
      zones: [
        { tile: "pit", x: 0, y: 0, width: 7, height: 6, terrainType: "abyss" },
        { tile: "pit", x: 16, y: 8, width: 4, height: 6, terrainType: "abyss" },
        { tile: "current", x: 8, y: 3, width: 4, height: 4 },
        { tile: "wet", x: 8, y: 7, width: 7, height: 3 }
      ]
    },
    L: {
      landmark: { name: "Freio do rotor", effect: "A alavanca trava o eixo do moinho.", x: 14, y: 6 },
      zones: [
        { tile: "pit", x: 11, y: 9, width: 9, height: 5, terrainType: "abyss" },
        { tile: "wind", x: 7, y: 2, width: 6, height: 5 },
        { tile: "advantage", x: 13, y: 3, width: 6, height: 5 }
      ]
    },
    SO: {
      landmark: { name: "Contrapeso de órbita", effect: "A trava prende o contrapeso à pedra maior.", x: 14, y: 7 },
      zones: [
        { tile: "pit", x: 7, y: 0, width: 4, height: 5, terrainType: "abyss" },
        { tile: "pit", x: 7, y: 8, width: 4, height: 6, terrainType: "abyss" },
        { tile: "pit", x: 15, y: 9, width: 5, height: 5, terrainType: "abyss" },
        { tile: "wind", x: 7, y: 5, width: 4, height: 3 }
      ]
    },
    S: {
      landmark: { name: "Pedestal das raízes", effect: "Raízes grossas ligam as faixas de terra aos pés do pedestal.", x: 14, y: 8 },
      zones: [
        { tile: "pit", x: 8, y: 0, width: 3, height: 5, terrainType: "abyss" },
        { tile: "pit", x: 8, y: 9, width: 3, height: 5, terrainType: "abyss" },
        { tile: "tree", x: 13, y: 4, width: 2, height: 2 },
        { tile: "difficult", x: 8, y: 5, width: 5, height: 3 }
      ]
    },
    SL: {
      landmark: { name: "Lente do farol", effect: "A lente está em uma plataforma acima da escada.", x: 15, y: 4 },
      zones: [
        { tile: "pit", x: 0, y: 0, width: 7, height: 5, terrainType: "abyss" },
        { tile: "pit", x: 13, y: 10, width: 7, height: 4, terrainType: "abyss" },
        { tile: "slope", x: 9, y: 7, width: 4, height: 3 },
        { tile: "advantage", x: 13, y: 2, width: 6, height: 6 }
      ]
    },
    center: {
      landmark: { name: "Pedestal do cume", effect: "O fragmento repousa no ponto mais alto da ilha, entre dois vãos cobertos de nuvens.", x: 15, y: 6 },
      zones: [
        { tile: "pit", x: 8, y: 0, width: 4, height: 5, terrainType: "abyss" },
        { tile: "pit", x: 8, y: 9, width: 4, height: 5, terrainType: "abyss" },
        { tile: "advantage", x: 13, y: 3, width: 6, height: 6 },
        { tile: "obstacle", x: 13, y: 3, width: 1, height: 2 },
        { tile: "obstacle", x: 17, y: 7, width: 1, height: 2 }
      ]
    }
  };

  const baseScene = { environment: { terrain: { features: [] } } };
  for (const direction of directions) {
    const tactical = withIslandTacticalLayout(baseScene, "floating", { direction, title: "__legado__" });
    assert.deepEqual(tactical.tacticalLayout.zones, legacySnapshot[direction].zones, direction);
    assert.deepEqual(
      {
        name: tactical.tacticalLayout.landmark.name,
        effect: tactical.tacticalLayout.landmark.effect,
        x: tactical.tacticalLayout.landmark.x,
        y: tactical.tacticalLayout.landmark.y
      },
      legacySnapshot[direction].landmark,
      direction
    );
  }
  const centerTactical = withIslandTacticalLayout(baseScene, "floating");
  assert.deepEqual(centerTactical.tacticalLayout.zones, legacySnapshot.center.zones, "center");
  assert.deepEqual(
    {
      name: centerTactical.tacticalLayout.landmark.name,
      effect: centerTactical.tacticalLayout.landmark.effect,
      x: centerTactical.tacticalLayout.landmark.x,
      y: centerTactical.tacticalLayout.landmark.y
    },
    legacySnapshot.center.landmark,
    "center"
  );
});

test("vencer o guardião da Ilha Flutuante exibe a narrativa de vitória da prévia", () => {
  const rng = createRng("floating-victory-0");
  const state = createArchipelagoState(profile, rng);
  let entry = state.getSnapshot().islands.find(item => item.themeId === "floating");
  let seedUsed = "floating-victory-0";
  for (let i = 0; i < 100 && !entry; i++) {
    seedUsed = `floating-victory-${i}`;
    const r = createRng(seedUsed);
    state.initialize(profile, r, { completedFloors: [21, 22, 23, 24, 25, 26, 27] });
    entry = state.getSnapshot().islands.find(item => item.themeId === "floating");
  }
  assert.ok(entry, "alguma seed deve sortear a Ilha Flutuante");
  state.initialize(profile, createRng(seedUsed), { completedFloors: [21, 22, 23, 24, 25, 26, 27] });
  entry = state.getSnapshot().islands.find(item => item.themeId === "floating");
  assert.ok(state.exploreIsland(entry.floor, { mapSeed: seedUsed }));
  for (const objective of entry.objectives) {
    assert.ok(state.resolveObjective(entry.floor, objective.id, "success"), objective.id);
  }
  assert.ok(state.startGuardian(entry.floor));
  assert.ok(state.completeIsland(entry.floor));
  const ending = "Ao retirar o fragmento, as pedras em órbita param de girar. A ilha desce devagar até tocar o mar, as cachoeiras voltam a cair na água e o grupo volta ao barco pela última ponte.";
  const { islands, log } = state.getSnapshot();
  assert.equal(islands.find(item => item.floor === entry.floor).victoryNarrative, ending);
  assert.equal(log[0], `Ilha ${entry.floor} concluída. ${ending}`);
});
