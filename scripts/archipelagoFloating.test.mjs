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
