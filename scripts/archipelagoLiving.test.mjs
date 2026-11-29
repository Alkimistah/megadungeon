import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { livingExploration } from "../src/archipelagoLiving.js";
import { archipelago21to30Profile as profile } from "../src/floorProfiles/archipelago21to30.js";
import { createRng } from "../src/random.js";
import { createArchipelagoState } from "../src/archipelagoState.js";
import { calculateCombatND } from "../src/challenge.js";
import { getCreatureOriginThemeId, getIslandCreatureIds } from "../src/archipelagoCreatureRules.js";
import {
  createIslandGuardian, createIslandPilot, createIslandSector, createIslandSectorCombat
} from "../src/archipelagoPilot.js";

const fixture = JSON.parse(readFileSync(new URL("./fixtures/archipelago-sessao-antes-viva.json", import.meta.url), "utf8"));
const island = { floor: 28, themeId: "living" };
const directions = ["NO", "N", "NL", "O", "L", "SO", "S", "SL"];

// Espelho literal da prévia aprovada (tmp/previas/ilha-viva/index.html, fora do Git).
const previewSectors = [
  ["NO", "Praia das Escamas", "", [
    ["Varar o bote nas escamas", "combate", "O bote encosta numa praia de escamas do tamanho de escudos, cobertas de areia. Os parasitas saem da arrebentação. Vença o encontro sem deixar um inimigo adjacente ao bote no fim de uma rodada."],
    ["Limpar a linha da maré", "combate", "Mortos inchados de vermes apodrecem na linha da maré e espalham a infestação. Gaste uma ação padrão adjacente a cada um dos dois montes e vença o encontro."],
    ["Pisar leve nas escamas", "exploração", "Obtenha 3 sucessos antes de 2 falhas. Ache as escamas firmes com Percepção, suba a crista de escamas com Atletismo e não acorde a febre do peixe com Furtividade. Na segunda falha, o peixe estremece e o grupo volta ao bote."]
  ]],
  ["N", "Lagoa do Respiradouro", "", [
    ["Atravessar entre os jatos", "combate", "No meio da lagoa, o respiradouro do peixe sopra um jato a cada respiração. No início de cada rodada par, quem está numa casa de jato é empurrado 3 m para fora (Fortitude CD 20 evita), sem dano. Vença o encontro e alcance o marco na margem oposta."],
    ["Desentupir o respiradouro", "combate", "Uma crosta rubra entope metade do respiradouro, e o peixe respira mal. Gaste duas ações padrão adjacente à crosta para arrancá-la e vença o encontro."],
    ["Ler a respiração", "travessia", "Obtenha 3 sucessos antes de 2 falhas. Conte o ritmo do peixe com Percepção, preveja o próximo jato com Sobrevivência e passe entre as bocas com Acrobacia. Na segunda falha, um jato arremessa o grupo de volta à margem."]
  ]],
  ["NL", "Aldeia do Casco", "", [
    ["Libertar os pescadores", "combate", "Os devotos do Oceano viviam aqui havia gerações, levados pelo peixe de mar em mar. Alguns ainda resistem à corrupção, trancados numa casa de concha. Gaste duas ações padrão adjacente à porta para abri-la e vença o encontro."],
    ["Derrubar o altar rubro", "combate", "No templo do Oceano, os convertidos ergueram um altar de matéria vermelha voltado para o fragmento. Gaste duas ações padrão adjacente ao altar para derrubá-lo e vença o encontro."],
    ["Lembrar a velha prece", "ritual", "Obtenha 3 sucessos antes de 2 falhas. Reconheça a prece do Oceano com Religião, convença os últimos pescadores a rezar junto com Diplomacia e perceba quem ainda está são com Intuição. Na segunda falha, os convertidos tocam o sino e a aldeia se fecha."]
  ]],
  ["O", "Floresta de Coral", "", [
    ["Atravessar a floresta de coral", "combate", "Coral mais alto que uma casa cresce sobre a couraça. O coral é obstáculo, e as galhadas quebradas são terreno difícil. Vença o encontro e alcance a clareira."],
    ["Arrancar o coral podre", "combate", "Uma mancha de coral morto, cheia de vermes, se espalha pela floresta. Gaste duas ações padrão adjacente à mancha para arrancá-la e vença o encontro."],
    ["Seguir as trilhas dos tatus", "exploração", "Obtenha 3 sucessos antes de 2 falhas. Ache as trilhas da manada com Sobrevivência, acalme os tatus-montanha com Adestramento e veja a clareira entre os corais com Percepção."]
  ]],
  ["L", "Ferida Rubra", "buff", [
    ["Cauterizar a ferida", "combate", "Aqui a Tormenta furou a couraça. A carne viva é terreno difícil, e a crosta rubra cresce em volta. Gaste duas ações padrão adjacente à borda da ferida para cauterizá-la e vença o encontro."],
    ["Romper o casulo", "combate", "Um casulo de matéria vermelha pulsa na beira da ferida e protege o guardião. Gaste duas ações padrão adjacente ao casulo para rompê-lo e vença o encontro."],
    ["Limpar a ferida", "engenho", "Obtenha 3 sucessos antes de 2 falhas. Limpe a carne com Cura, prepare um unguento com Ofício (alquimista) e contenha a matéria vermelha com Misticismo."]
  ]],
  ["SO", "Barbatana Dorsal", "buff", [
    ["Escalar a barbatana", "combate", "A barbatana dorsal se ergue como um paredão de 3 m coberto de cracas. Escale com Atletismo CD 20 ou suba pela rampa de cracas do canto. Vença o encontro no alto, onde está o marco."],
    ["Cortar os vermes da barbatana", "combate", "Vermes grandes como cobras se agarram à base da barbatana e sugam a força do peixe. Gaste uma ação padrão adjacente a cada um dos dois ninhos e vença o encontro."],
    ["Atravessar a crista", "travessia", "Obtenha 3 sucessos antes de 2 falhas. Equilibre-se no fio da barbatana com Acrobacia, puxe o grupo pelas cracas com Atletismo e preveja as rajadas com Sobrevivência."]
  ]],
  ["S", "Grutas das Guelras", "buff", [
    ["Cruzar a guelra", "combate", "As guelras são grutas fundas que puxam e soltam água. A correnteza arrasta pela gruta. Vença o encontro e alcance o marco do outro lado."],
    ["Desobstruir a guelra", "combate", "Cascos e redes engolidos entopem uma guelra, e o peixe sufoca. Gaste três ações padrão adjacente ao entulho para soltá-lo e vença o encontro."],
    ["Respirar com a guelra", "travessia", "Obtenha 3 sucessos antes de 2 falhas. Prenda o fôlego com Fortitude, nade contra a puxada com Atletismo e ache a fresta de ar com Percepção."]
  ]],
  ["SL", "Ninho dos Parasitas", "buff", [
    ["Queimar os ovos", "combate", "Cachos de ovos rubros cobrem a couraça. Gaste uma ação padrão adjacente a cada um dos dois cachos e vença o encontro."],
    ["Fechar a fenda", "combate", "Uma fenda na couraça desce até o ventre, e por ela sobem os parasitas. Vença o encontro diante da fenda para selá-la."],
    ["Atravessar o ninho", "infiltração", "Obtenha 3 sucessos antes de 2 falhas. Pise entre os ovos com Furtividade, perceba as sentinelas com Percepção e escolha o caminho de couraça firme com Sobrevivência."]
  ]]
];

const buffByDirection = { L: "defense", SO: "hp", S: "reinforced-rd", SL: "immunity-atordoado" };
const roster = [
  "infecto", "uktril", "maniaco-lefou", "tatu-montanha", "vrakoll", "otyugh", "zyrrinaz",
  "iniciado-rubro", "fanatico-lefou", "enlouquecido-rubro", "bruxo-da-tormenta",
  "ameba-gigante", "turba-de-infectos", "homem-piranha-capitao",
  "lefeu-veridak", "enxame-infernal", "lider-fanatico-lefou"
];

const previewTerrain = [
  ["Escamas e coral", "Escamas e areia são o chão comum. Coral é obstáculo que dá cobertura, e o coral quebrado é terreno difícil."],
  ["Carne viva e crosta rubra", "Onde a doença abriu a couraça, o chão é terreno difícil."],
  ["Poças e guelras", "Poças de maré são água rasa ou funda. Nas guelras, a água corre como correnteza."],
  ["Barbatana dorsal", "Paredão de 3m. Escalar exige Atletismo CD 20 (Livro Básico p. 116). Quem falha por 5 ou mais cai e sofre 2d6. Uma rampa de cracas sobe sem teste."],
  ["Espasmo do peixe", "Em todo combate de setor, no início da 3ª rodada, o peixe estremece. Toda criatura no chão faz Reflexos CD 20 ou fica caída. Quem voa ou nada não é afetado. Não causa dano."]
];

const digestionRule = "Rodadas 1, 4, 7…: calmaria, nada acontece. Rodadas 2, 5, 8…: contração, quem está na faixa junto às paredes é empurrado 1,5m para o centro, sem teste e sem dano, e a faixa vira terreno difícil até a rodada seguinte. Rodadas 3, 6, 9…: suco gástrico, quem começa o turno numa poça sofre 2d6 de ácido (Reflexos CD 20 reduz à metade); os lefeu são imunes a ácido.";

test("sessão salva antes da Ilha Viva restaura igual e não contém living", () => {
  for (const [seed, saved] of Object.entries(fixture)) {
    const state = createArchipelagoState(profile, () => 0.5);
    state.initialize(profile, () => 0.5, JSON.parse(JSON.stringify(saved)));
    const exported = state.exportSessionState();
    assert.deepEqual(exported, saved, seed);
    assert.ok(!Object.values(exported.islands).some(entry => entry.themeId === "living"), seed);
  }
});

test("a Ilha Viva tem 8 setores com 2 combates ND 8 e 1 teste, sem tipo preferido e com textos literais da prévia", () => {
  assert.equal(livingExploration.combatChallenge, 8);
  assert.equal(previewSectors.length, 8);
  assert.deepEqual(livingExploration.sectors.map(sector => sector.direction), directions);
  for (const [sector, [direction, name, , tasks]] of previewSectors.entries()) {
    assert.equal(directions[sector], direction);
    assert.equal(tasks.length, 3);
    for (const [variant, [title, type, text]] of tasks.entries()) {
      const objective = createIslandSector(island, sector, variant, 28);
      const label = `${direction}:${title}`;
      assert.equal(objective.direction, direction, label);
      assert.equal(objective.name, name, label);
      assert.equal(objective.title, title, label);
      assert.equal(objective.type, type, label);
      assert.equal(objective.type === "combate", variant < 2, label);
      assert.equal(objective.preferredType, undefined, label);
      if (type === "combate") {
        assert.equal(objective.challenge, 8, label);
        assert.equal(objective.description, text, label);
      } else {
        assert.ok(objective.description.startsWith(`${text} Em caso de falha num teste, repita a etapa. CD `), label);
      }
    }
    assert.equal(livingExploration.sectors[sector].defaultGuardianBuff, buffByDirection[direction], direction);
  }
});

test("o terreno segue os cinco cartões da prévia", () => {
  assert.equal(livingExploration.terrain.name, "Ilha Viva");
  assert.equal(
    livingExploration.terrain.effect,
    "Escamas, coral, carne viva, crosta rubra, poças de maré, correnteza das guelras, paredão da barbatana e fendas na couraça. Nenhum terreno novo."
  );
  assert.deepEqual(livingExploration.terrain.features.map(({ name, effect }) => [name, effect]), previewTerrain);
});

test("os quatro primeiros setores aplicam penalidade e os quatro últimos têm os bônus padrão", () => {
  for (let seed = 0; seed < 30; seed++) {
    const pilot = createIslandPilot(28, "living", 28, createRng(`viva-${seed}`));
    assert.equal(pilot.pilot, "living-sectors");
    assert.equal(pilot.objectives.length, 8);
    pilot.objectives.forEach((objective, index) => {
      if (index < 4) {
        assert.ok(objective.penaltyId, `${seed}:${index}`);
        assert.equal(objective.guardianBuffId, undefined);
      } else {
        assert.ok(objective.guardianBuffId, `${seed}:${index}`);
        assert.equal(livingExploration.sectors[index].defaultGuardianBuff, buffByDirection[directions[index]]);
        assert.equal(objective.penaltyId, undefined);
      }
    });
  }
});

test("o elenco tem as 17 fichas, na ordem do plano, e os 16 combates fecham ND 8 com todas elas", () => {
  assert.deepEqual(getIslandCreatureIds("living"), roster);
  assert.equal(roster.length, 17);
  const seen = new Set();
  for (const [sector, direction] of directions.entries()) {
    for (const variant of [0, 1]) {
      const objective = createIslandSector(island, sector, variant, 28);
      for (let seed = 0; seed < 200; seed++) {
        const scene = createIslandSectorCombat(island, objective, profile, `viva-${seed}`);
        assert.ok(scene.resolvedEncounter?.items.length, `${direction}:${variant}:${seed} vazio`);
        const { items } = scene.resolvedEncounter;
        assert.equal(calculateCombatND(items), 8, `${direction}:${variant}:${seed}`);
        for (const item of items) seen.add(item.creatureId);
      }
    }
  }
  for (const id of roster) assert.ok(seen.has(id), id);
});

test("fichas compartilhadas mantêm a origem anterior e as outras 14 têm origem living", () => {
  const previousOrigin = {
    otyugh: "mangrove",
    "ameba-gigante": "crystal",
    "homem-piranha-capitao": "sea-caves"
  };
  for (const [id, origin] of Object.entries(previousOrigin)) {
    assert.equal(getCreatureOriginThemeId(id), origin, id);
  }
  for (const id of roster.filter(id => !(id in previousOrigin))) {
    assert.equal(getCreatureOriginThemeId(id), "living", id);
  }
});

test("os três guardiões fecham ND 10, têm briefing, têm a regra Digestão e nenhum entra no elenco", () => {
  const expected = {
    "muda-no-escuro": [{ id: "lefeu-morgadrel-jovem", quantity: 1 }],
    "aspecto-que-devora": [{ id: "aspecto-de-aharadak", quantity: 1 }],
    "cavalaria-do-ventre": [{ id: "lefeu-hurobakk", quantity: 1 }, { id: "geraktril", quantity: 2 }]
  };
  assert.deepEqual(livingExploration.guardians.map(guardian => guardian.id), Object.keys(expected));
  const pilot = createIslandPilot(28, "living", 28, createRng("guardioes-viva"));
  const base = { ...island, ...pilot, baseChallenge: 10, outcomes: {} };
  const rosterSet = new Set(getIslandCreatureIds("living"));
  for (const [id, entries] of Object.entries(expected)) {
    for (const { id: creatureId } of entries) {
      assert.ok(!rosterSet.has(creatureId), `${creatureId} não deve estar no elenco`);
    }
    const scene = createIslandGuardian(base, id, profile, "guardiao-viva");
    assert.equal(calculateCombatND(scene.resolvedEncounter.items), 10, id);
    assert.deepEqual(
      scene.resolvedEncounter.items.map(item => ({ id: item.creatureId, quantity: item.quantity })),
      entries,
      id
    );
    assert.ok(scene.briefing, id);
    if (id === "muda-no-escuro") {
      assert.ok(scene.briefing.includes("Começa submerso numa poça, onde tem Furtividade +19."), id);
    }
    assert.equal(scene.rule, digestionRule, id);
  }
});
