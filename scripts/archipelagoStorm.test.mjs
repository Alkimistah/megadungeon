import assert from "node:assert/strict";
import test from "node:test";
import { stormExploration } from "../src/archipelagoStorm.js";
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

const island = { floor: 27, themeId: "storm" };
const directions = ["NO", "N", "NL", "O", "L", "SO", "S", "SL"];
const buffByDirection = { L: "defense", SO: "hp", S: "reinforced-rd", SL: "rd-eletricidade" };
const keptCombatTitles = [
  "Garantir o desembarque",
  "Abrir a garganta",
  "Segurar a passagem rasa",
  "Tomar o mirante",
  "Tomar a plataforma de cobre",
  "Conquistar a comporta",
  "Tomar o altar do trovão",
  "Conquistar o farol da tormenta"
];

// Espelho literal da prévia aprovada (tmp/previas/ilha-tempestades/index.html, fora do Git).
// Ordem: índice 0 = combate de teste ("novo"), índice 1 = teste (""), índice 2 = combate mantido ("mant").
const previewSectors = [
  ["NO", "Praia dos destroços", [
    ["Recuperar a boia de sinal", "combate", "A boia de sinal da expedição ficou presa entre os mastros quebrados. Gaste duas ações padrão adjacente a ela para soltá-la e vença o encontro."],
    ["Marcar o trecho seco", "exploração", "Obtenha 3 sucessos antes de 2 falhas. Reconheça o alcance das ondas com Sobrevivência, firme um cabo nos destroços com Atletismo e ache o caminho entre os mastros com Percepção. Na segunda falha, a ressaca derruba o cabo e o grupo volta ao barco."],
    ["Garantir o desembarque", "combate", "Criaturas saem dos destroços trazidos pela ressaca. Defenda o cabo que liga o barco à praia: vença o encontro sem deixar um inimigo adjacente ao cabo no fim de uma rodada."]
  ]],
  ["N", "Garganta das rajadas", [
    ["Cruzar pela parede", "combate", "Os apoios na parede são o único caminho fora do vento. Vença o encontro e alcance o marco do outro lado da garganta."],
    ["Medir o intervalo do vento", "investigação", "Obtenha 3 sucessos antes de 2 falhas. Note a pausa entre as rajadas com Percepção, escolha o abrigo seguinte com Sobrevivência e corra entre eles com Atletismo."],
    ["Abrir a garganta", "combate", "A patrulha guarda o trecho que afunila o vento. O vento forte varre o corredor entre as paredes. Vença o encontro e tome a passagem, onde está o marco."]
  ]],
  ["NL", "Várzea da enxurrada", [
    ["Localizar os marcos submersos", "combate", "Dois marcos de pedra apontam a rota pela várzea, meio cobertos pela água. Gaste uma ação padrão adjacente a cada um para limpá-los e vença o encontro."],
    ["Encontrar o leito firme", "exploração", "Obtenha 3 sucessos antes de 2 falhas. Leia a direção da enxurrada com Sobrevivência, leve a corda ao outro lado com Atletismo e sinta o fundo firme com Percepção."],
    ["Segurar a passagem rasa", "combate", "A enxurrada cerca os bancos de terra, e a correnteza arrasta quem entra nela. Vença o encontro e alcance a saída da várzea."]
  ]],
  ["O", "Mirante da chuva", [
    ["Recuperar o sinalizador", "combate", "O sinalizador ficou preso numa cornija batida pelo vento. Gaste duas ações padrão adjacente a ele para içá-lo e vença o encontro."],
    ["Traçar uma rota por abrigo", "investigação", "Obtenha 3 sucessos antes de 2 falhas. Veja as silhuetas dos abrigos com Percepção, ligue as posições numa rota com Sobrevivência e mantenha o grupo junto na chuva com Atletismo."],
    ["Tomar o mirante", "combate", "A chuva grossa esconde criaturas entre as pedras e dá camuflagem leve. Suba a encosta e vença o encontro na plataforma de observação."]
  ]],
  ["L", "Agulhas de cobre", [
    ["Abrir a caixa de ligação", "combate", "A caixa de ligação leva a carga das agulhas até o guardião. Gaste duas ações padrão adjacente a ela para remover o conector e vença o encontro."],
    ["Desligar a agulha", "ritual", "Obtenha 3 sucessos antes de 2 falhas. Siga a carga até a agulha principal com Misticismo, separe o encaixe do círculo com Ofício e resista ao choque com Fortitude."],
    ["Tomar a plataforma de cobre", "combate", "As criaturas defendem a base das agulhas, no vento forte. Vença o encontro sobre a plataforma para cortar uma proteção do guardião."]
  ]],
  ["SO", "Comporta do dilúvio", [
    ["Aliviar a pressão na comporta", "combate", "A comporta está a ponto de estourar. Gaste duas ações padrão adjacente à alavanca de desvio para abri-la e vença o encontro."],
    ["Romper o selo de pressão", "ritual", "Obtenha 3 sucessos antes de 2 falhas. Siga as inscrições entre os canais com Misticismo, desfaça a ligação com o Centro com Religião e segure a corrente com Atletismo."],
    ["Conquistar a comporta", "combate", "A guarda mantém a alavanca fora de alcance, na plataforma entre dois canais. Vença o encontro na plataforma para soltar a proteção que ela alimenta."]
  ]],
  ["S", "Santuário do trovão", [
    ["Retirar o badalo", "combate", "O badalo do sino maior ressoa a cada rajada e sustenta o guardião. Gaste duas ações padrão adjacente ao sino para soltar o badalo e vença o encontro."],
    ["Calar o altar sonoro", "ritual", "Obtenha 3 sucessos antes de 2 falhas. Reconheça a ordem dos sinos com Religião, encerre a ressonância com Misticismo e abafe o último sino com Atletismo."],
    ["Tomar o altar do trovão", "combate", "Criaturas se abrigam entre os sinos. Suba ao altar e vença o encontro para interromper a ressonância ligada ao Centro."]
  ]],
  ["SL", "Farol da tormenta", [
    ["Reorientar a lente", "combate", "A lente do farol aponta o feixe para o Centro. Gaste duas ações padrão adjacente a ela para travá-la fora do alinhamento e vença o encontro."],
    ["Subir pela escada interna", "exploração", "Obtenha 3 sucessos antes de 2 falhas. Ache os degraus soltos com Percepção, suba com Atletismo e alcance a caixa do mecanismo com Acrobacia."],
    ["Conquistar o farol da tormenta", "combate", "A guarda resiste na plataforma do farol, exposta ao vento. Suba pela escada e vença o encontro na plataforma, onde está a lente."]
  ]]
];

const roster = [
  "lagarto-eletrico", "tempestade-de-lagartos", "hipogrifo-abissal", "lacedon",
  "serpe-ancia", "anciao-das-rochas", "grifo-celestial", "agua-viva-gigante",
  "harpia-saqueadora", "coruja-gigante", "rarvnaak", "agelfeld",
  "tengu-bandoleiro", "afogado", "imediato"
];

const expectedTerrainFeatures = [
  ["Pedra encharcada", "Os trechos escorregadios e de vento forte estão indicados no mapa."],
  ["Enxurrada", "A correnteza corre pelas partes baixas e arrasta quem entra nela. A água rasa é terreno difícil."],
  ["Chuva grossa", "Nos trechos marcados no mapa, a chuva dá camuflagem leve a quem está dentro."],
  ["O raio que repete", "Em todo combate de setor, no início da 3ª rodada, um raio cai no ponto mais alto do mapa (o marco ou a casa de elevação mais alta, à escolha do mestre). Quem está a até 3m dele sofre 4d6 de dano de eletricidade (Reflexos CD 20 reduz à metade)."]
];

test("a Ilha de Tempestades Eternas mantém os 8 setores e buffs padrão e tem 2 combates ND 8 e 1 teste literais da prévia", () => {
  assert.equal(stormExploration.combatChallenge, 8);
  assert.equal(previewSectors.length, 8);
  assert.deepEqual(stormExploration.sectors.map(sector => sector.direction), directions);
  for (const [sector, [direction, name, tasks]] of previewSectors.entries()) {
    assert.equal(directions[sector], direction);
    assert.equal(tasks.length, 3);
    assert.equal(tasks[2][0], keptCombatTitles[sector], `${direction}: título do índice 2`);
    assert.equal(stormExploration.sectors[sector].defaultGuardianBuff, buffByDirection[direction], direction);
    for (const [variant, [title, type, text]] of tasks.entries()) {
      const objective = createIslandSector(island, sector, variant, 27);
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

test("o terreno da Ilha de Tempestades Eternas mantém nome/efeito e acrescenta os três cartões novos na ordem", () => {
  assert.equal(stormExploration.terrain.name, "Costa sob tempestade");
  assert.equal(
    stormExploration.terrain.effect,
    "A chuva cobre a ilha, o vento varre as áreas expostas e a enxurrada corre pelas partes baixas."
  );
  assert.deepEqual(
    stormExploration.terrain.features.map(({ name, effect }) => [name, effect]),
    expectedTerrainFeatures
  );
});

test("o elenco da Ilha de Tempestades Eternas tem as 15 fichas na ordem do plano e os 16 combates fecham ND 8", () => {
  assert.deepEqual(getIslandCreatureIds("storm"), roster);
  assert.equal(roster.length, 15);
  const seen = new Set();
  for (const [sector, direction] of directions.entries()) {
    for (const variant of [0, 2]) {
      const objective = createIslandSector(island, sector, variant, 27);
      for (let seed = 0; seed < 200; seed++) {
        const scene = createIslandSectorCombat(island, objective, profile, `storm-${seed}`);
        assert.ok(scene.resolvedEncounter?.items.length, `${direction}:${variant}:${seed} vazio`);
        const { items } = scene.resolvedEncounter;
        assert.equal(calculateCombatND(items), 8, `${direction}:${variant}:${seed}`);
        for (const item of items) seen.add(item.creatureId);
      }
    }
  }
  assert.equal(seen.size, 15, `esperadas todas as 15 criaturas sorteáveis, veio ${seen.size}: ${[...seen].join(", ")}`);
});

test("origens anteriores são preservadas e rarvnaak e agelfeld passam a ter origem storm", () => {
  const expectedOrigins = {
    "lagarto-eletrico": "storm",
    "tempestade-de-lagartos": "storm",
    "hipogrifo-abissal": "storm",
    lacedon: "storm",
    "serpe-ancia": "storm",
    "anciao-das-rochas": "storm",
    "grifo-celestial": "storm",
    "agua-viva-gigante": "storm",
    "harpia-saqueadora": "storm",
    "coruja-gigante": "storm",
    rarvnaak: "storm",
    agelfeld: "storm",
    "tengu-bandoleiro": "pirate-held",
    afogado: "abandoned-ship",
    imediato: "pirate-held"
  };
  for (const [id, origin] of Object.entries(expectedOrigins)) {
    assert.equal(getCreatureOriginThemeId(id), origin, id);
  }
});

test("os três guardiões mantêm a composição ND 10 e nenhum entra no elenco dos setores", () => {
  const expected = {
    "capitao-da-ressaca": ["capitao-afogado"],
    "vigia-da-escarpa": ["coruja-druida"],
    "sentinela-dos-para-raios": ["golem-de-ferro"]
  };
  assert.deepEqual(stormExploration.guardians.map(guardian => guardian.id), Object.keys(expected));
  const pilot = createIslandPilot(27, "storm", 27, createRng("guardioes-storm"));
  const base = { ...island, ...pilot, baseChallenge: 10, outcomes: {} };
  const rosterSet = new Set(getIslandCreatureIds("storm"));
  for (const [id, creatureIds] of Object.entries(expected)) {
    for (const creatureId of creatureIds) {
      assert.ok(!rosterSet.has(creatureId), `${creatureId} não deve estar no elenco`);
    }
    const scene = createIslandGuardian(base, id, profile, "guardiao-storm");
    assert.equal(calculateCombatND(scene.resolvedEncounter.items), 10, id);
    assert.deepEqual(scene.resolvedEncounter.items.map(item => item.creatureId), creatureIds, id);
  }
});

test("uma expedição nova gera a Ilha de Tempestades Eternas com os textos novos", () => {
  const rng = createRng("storm-exp-1");
  const state = createArchipelagoState(profile, rng);
  state.initialize(profile, rng);
  const exported = state.exportSessionState();
  const stormEntry = Object.values(exported.islands).find(entry => entry.themeId === "storm");
  assert.ok(stormEntry, "Ilha de Tempestades Eternas deve existir na expedição");
  assert.equal(stormEntry.objectives.length, 8);
  stormEntry.objectives.forEach((objective, sector) => {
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

// Esboços literais da prévia (tmp/previas/ilha-tempestades/index.html): índice 0 ("novo") e índice 2 ("mant") de cada setor.
const previewMaps = [
  "rrrrrrr p.cc..e .o.mo.e ..o..ee", "rrrrrrr ccpc.ee .wm.o.e ....o.e",
  "xxxxxxx p.vv..m ..vv.ee xxxx.ee", "xxxxxxx p.vvv.e ..vvvme xxxxxxx",
  "p.rcr.e .mrcr.e ..rcrme ..rcr.e", "p.cc..e ..cc.ee ..ccw.m ..cc..e",
  "p..vv.e ..kvm.e ..k..ee .o...ee", "p.kk..e ..kksme ...shhe .o...ee",
  "p.o..ee ..wmw.e .o.v.ee ..vv..e", "p..vo.e ..vvwme ..v.w.e ...o..e",
  "p..cc.e .m.cc.e ..bbbee ...cc.e", "p.cc..e ..bbbme ..cc.xe ..cc..e",
  "x...o.e p..m..e ..vv.ee x...o.e", "x.o...e p.vvhme ..vvhhe x.o...e",
  "p..v.ee ..vm..e ..w.hhe .....ee", "p...vve ..s.vme ..shhhe ...w..e"
];
const blockedTerrain = new Set(["wall", "obstacle"]);

function sectorCombat(index) {
  const variant = index % 2 === 0 ? 0 : 2;
  const objective = createIslandSector(island, Math.floor(index / 2), variant, 27);
  return { scene: createIslandSectorCombat(island, objective, profile, "plantas-tempestades"), objective };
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

test("os 16 combates têm planta própria (20×14) com posições da prévia e marcos alcançáveis", () => {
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

    const { minX, minY, maxX, maxY } = tactical.tacticalLayout.enemyArea;
    let enemySquares = 0;
    for (let y = minY; y <= maxY; y++) {
      for (let x = minX; x <= maxX; x++) {
        assert.ok(!blockedTerrain.has(map.scene.terrain[y * map.width + x]), `${label}: bloqueado em (${x},${y})`);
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

    const featureLetters = {
      w: "wet", r: "water", c: "current", v: "wind", k: "concealment",
      x: "wall", h: "advantage", s: "slope", b: "deck", o: "obstacle"
    };
    const featureByIndex = new Map();
    for (const feature of map.scene.features) {
      for (const idx of feature.indices) featureByIndex.set(idx, feature.type);
    }
    for (const [letter, expectedTile] of Object.entries(featureLetters)) {
      const expectedSquares = Array.from(sketch.matchAll(new RegExp(letter, "g")), match => match.index);
      const actualSquares = new Set();
      for (let idx = 0; idx < map.scene.terrain.length; idx++) {
        const tile = map.scene.terrain[idx];
        const feat = featureByIndex.get(idx);
        if (tile === expectedTile || feat === expectedTile) {
          actualSquares.add(previewSquare(idx % map.width, Math.floor(idx / map.width)));
        }
      }
      assert.deepEqual([...actualSquares].sort((a, b) => a - b), expectedSquares, `${label}: terreno ${expectedTile} (${letter})`);
    }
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

    for (const hugeId of ["grifo-celestial", "serpe-ancia"]) {
      const hugeMap = withCreature(tactical, hugeId);
      const [huge] = hugeMap.scene.pieces.filter(piece => piece.side === "enemy");
      assert.deepEqual([huge.width, huge.height], [3, 3], `${title} (${hugeId})`);
      assert.ok(inside(huge), `${title} (${hugeId})`);
    }

    const largeMap = withCreature(tactical, "hipogrifo-abissal");
    const [large] = largeMap.scene.pieces.filter(piece => piece.side === "enemy");
    assert.deepEqual([large.width, large.height], [2, 2], title);
    assert.ok(inside(large), title);

    const groupMap = withCreature(tactical, "lagarto-eletrico", 4);
    const group = groupMap.scene.pieces.filter(piece => piece.side === "enemy");
    assert.equal(group.length, 4, title);
    assert.ok(group.every(inside), title);
  }
});

test("em Abrir a garganta e Cruzar pela parede as paredes ocupam a borda de cima e o vento ocupa o corredor", () => {
  for (const index of [2, 3]) {
    const map = createNodeTacticalMap(sectorTacticalScene(index));
    const topWallCols = [];
    for (let x = 0; x < map.width; x++) {
      if (map.scene.terrain[x] === "wall") topWallCols.push(x);
    }
    assert.equal(topWallCols.length, map.width, `índice ${index} deve ter parede na borda de cima`);
    const windFeature = map.scene.features.find(feature => feature.type === "wind");
    assert.ok(windFeature && windFeature.indices.length > 0, `índice ${index} deve ter vento no corredor`);
    assert.ok(
      windFeature.indices.every(pos => {
        const y = Math.floor(pos / map.width);
        return y >= 3 && y <= 10;
      }),
      `índice ${index}: vento deve ficar dentro do corredor (y 3..10)`
    );
  }
});

test("em Conquistar a comporta e Aliviar a pressão na comporta a plataforma cruza a correnteza", () => {
  for (const index of [10, 11]) {
    const map = createNodeTacticalMap(sectorTacticalScene(index));
    assert.ok(map.scene.terrain.includes("deck"), `índice ${index} deve ter plataforma (deck)`);
    const currentFeature = map.scene.features.find(feature => feature.type === "current");
    assert.ok(currentFeature && currentFeature.indices.length > 0, `índice ${index} deve ter correnteza (current)`);
    const currentSet = new Set(currentFeature.indices);
    const deckIndices = [];
    map.scene.terrain.forEach((tile, pos) => {
      if (tile === "deck") deckIndices.push(pos);
    });
    const deckAdjacentToCurrent = deckIndices.some(pos => {
      const x = pos % map.width;
      const y = Math.floor(pos / map.width);
      return [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]].some(([cx, cy]) =>
        cx >= 0 && cy >= 0 && cx < map.width && cy < map.height &&
        currentSet.has(cy * map.width + cx)
      );
    });
    assert.ok(deckAdjacentToCurrent, `índice ${index}: plataforma deve cruzar a correnteza`);
  }
});

test("plantas antigas por setor (NO a SL) e Centro continuam iguais", () => {
  const legacySnapshot = {
    NO: {
      landmark: { name: "Cabo do desembarque", effect: "O cabo passa entre as tábuas que a ressaca trouxe.", x: 8, y: 9 },
      zones: [
        { tile: "water", x: 0, y: 0, width: 20, height: 4 },
        { tile: "current", x: 7, y: 3, width: 10, height: 3 },
        { tile: "obstacle", x: 11, y: 8, width: 3, height: 2 },
        { tile: "wet", x: 4, y: 7, width: 5, height: 2 }
      ]
    },
    N: {
      landmark: { name: "Abrigo da garganta", effect: "A reentrância oferece abrigo entre dois corredores de vento.", x: 15, y: 5 },
      zones: [
        { tile: "wall", x: 6, y: 1, width: 2, height: 7 },
        { tile: "wind", x: 8, y: 3, width: 6, height: 7 },
        { tile: "obstacle", x: 16, y: 7, width: 2, height: 3 }
      ]
    },
    NL: {
      landmark: { name: "Marco da passagem rasa", effect: "O marco indica a parte da várzea em que a corrente perde força.", x: 12, y: 7 },
      zones: [
        { tile: "current", x: 7, y: 0, width: 5, height: 14 },
        { tile: "difficult", x: 7, y: 6, width: 5, height: 2 },
        { tile: "wet", x: 14, y: 3, width: 4, height: 6 }
      ]
    },
    O: {
      landmark: { name: "Estrado do sinalizador", effect: "A plataforma fica acima das pedras, com o vento pela lateral.", x: 14, y: 5 },
      zones: [
        { tile: "concealment", x: 5, y: 3, width: 6, height: 4 },
        { tile: "wind", x: 12, y: 1, width: 7, height: 3 },
        { tile: "advantage", x: 12, y: 4, width: 5, height: 4 },
        { tile: "wet", x: 9, y: 8, width: 4, height: 3 }
      ]
    },
    L: {
      landmark: { name: "Base das agulhas", effect: "A caixa de ligação fica entre as agulhas de cobre.", x: 14, y: 6 },
      zones: [
        { tile: "wind", x: 7, y: 2, width: 5, height: 7 },
        { tile: "obstacle", x: 13, y: 2, width: 1, height: 2 },
        { tile: "obstacle", x: 16, y: 8, width: 1, height: 2 },
        { tile: "wet", x: 13, y: 4, width: 5, height: 4 }
      ]
    },
    SO: {
      landmark: { name: "Alavanca de desvio", effect: "A alavanca fica na plataforma que separa os dois canais.", x: 13, y: 7 },
      zones: [
        { tile: "current", x: 7, y: 0, width: 4, height: 6 },
        { tile: "current", x: 7, y: 8, width: 4, height: 6 },
        { tile: "deck", x: 7, y: 6, width: 6, height: 2 },
        { tile: "wall", x: 15, y: 1, width: 1, height: 5 }
      ]
    },
    S: {
      landmark: { name: "Sino do altar", effect: "O sino preso ao altar ressoa em cada rajada.", x: 14, y: 6 },
      zones: [
        { tile: "wind", x: 6, y: 4, width: 6, height: 4 },
        { tile: "wall", x: 7, y: 0, width: 1, height: 3 },
        { tile: "obstacle", x: 12, y: 3, width: 2, height: 1 },
        { tile: "advantage", x: 13, y: 5, width: 4, height: 4 }
      ]
    },
    SL: {
      landmark: { name: "Lente do farol", effect: "A lente domina a plataforma exposta no topo da escada.", x: 15, y: 4 },
      zones: [
        { tile: "wind", x: 11, y: 1, width: 8, height: 4 },
        { tile: "slope", x: 8, y: 7, width: 5, height: 3 },
        { tile: "advantage", x: 13, y: 4, width: 6, height: 4 },
        { tile: "wet", x: 12, y: 8, width: 5, height: 3 }
      ]
    },
    center: {
      landmark: { name: "Marco do olho da tormenta", effect: "O fragmento está no centro da área abrigada, cercada por chuva e vento.", x: 15, y: 6 },
      zones: [
        { tile: "wind", x: 7, y: 0, width: 4, height: 9 },
        { tile: "current", x: 10, y: 9, width: 10, height: 3 },
        { tile: "wet", x: 11, y: 2, width: 8, height: 2 },
        { tile: "advantage", x: 13, y: 4, width: 5, height: 5 }
      ]
    }
  };

  const baseScene = { environment: { terrain: { features: [] } } };
  for (const direction of directions) {
    const tactical = withIslandTacticalLayout(baseScene, "storm", { direction, title: "__legado__" });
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
  const centerTactical = withIslandTacticalLayout(baseScene, "storm");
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

test("vencer o guardião da Ilha de Tempestades Eternas exibe a narrativa de vitória da prévia", () => {
  const rng = createRng("storm-victory-0");
  const state = createArchipelagoState(profile, rng);
  let entry = state.getSnapshot().islands.find(item => item.themeId === "storm");
  let seedUsed = "storm-victory-0";
  for (let i = 0; i < 100 && !entry; i++) {
    seedUsed = `storm-victory-${i}`;
    const r = createRng(seedUsed);
    state.initialize(profile, r, { completedFloors: [21, 22, 23, 24, 25, 26, 27] });
    entry = state.getSnapshot().islands.find(item => item.themeId === "storm");
  }
  assert.ok(entry, "alguma seed deve sortear a Ilha de Tempestades Eternas");
  state.initialize(profile, createRng(seedUsed), { completedFloors: [21, 22, 23, 24, 25, 26, 27] });
  entry = state.getSnapshot().islands.find(item => item.themeId === "storm");
  assert.ok(state.exploreIsland(entry.floor, { mapSeed: seedUsed }));
  for (const objective of entry.objectives) {
    assert.ok(state.resolveObjective(entry.floor, objective.id, "success"), objective.id);
  }
  assert.ok(state.startGuardian(entry.floor));
  assert.ok(state.completeIsland(entry.floor));
  const ending = "Ao retirar o fragmento, as nuvens negras se abrem pela primeira vez. A chuva para, o vento cai e o sol bate no farol enquanto o grupo volta ao barco.";
  const { islands, log } = state.getSnapshot();
  assert.equal(islands.find(item => item.floor === entry.floor).victoryNarrative, ending);
  assert.equal(log[0], `Ilha ${entry.floor} concluída. ${ending}`);
});
