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
