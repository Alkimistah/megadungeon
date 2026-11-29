import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { saltAndBonesExploration } from "../src/archipelagoSaltAndBones.js";
import { archipelago21to30Profile as profile } from "../src/floorProfiles/archipelago21to30.js";
import { createRng } from "../src/random.js";
import { createArchipelagoState } from "../src/archipelagoState.js";
import { calculateCombatND } from "../src/challenge.js";
import { getCreatureOriginThemeId, getIslandCreatureIds } from "../src/archipelagoCreatureRules.js";
import {
  createIslandGuardian, createIslandPilot, createIslandSector, createIslandSectorCombat
} from "../src/archipelagoPilot.js";

const fixture = JSON.parse(readFileSync(new URL("./fixtures/archipelago-sessao-antes-sal-e-ossos.json", import.meta.url), "utf8"));
const island = { floor: 28, themeId: "salt-and-bones" };
const directions = ["NO", "N", "NL", "O", "L", "SO", "S", "SL"];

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
    const exported = state.exportSessionState();
    assert.deepEqual(exported, saved, seed);
    assert.ok(!Object.values(exported.islands).some(entry => entry.themeId === "salt-and-bones"), seed);
  }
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
