import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { elementalExploration } from "../src/archipelagoElemental.js";
import { archipelago21to30Profile as profile } from "../src/floorProfiles/archipelago21to30.js";
import { createRng } from "../src/random.js";
import { createArchipelagoState } from "../src/archipelagoState.js";
import { calculateCombatND } from "../src/challenge.js";
import { getCreatureOriginThemeId, getIslandCreatureIds } from "../src/archipelagoCreatureRules.js";
import {
  createIslandGuardian, createIslandPilot, createIslandSector, createIslandSectorCombat
} from "../src/archipelagoPilot.js";

const fixture = JSON.parse(readFileSync(new URL("./fixtures/archipelago-sessao-antes-elemental.json", import.meta.url), "utf8"));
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
    const exported = state.exportSessionState();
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
