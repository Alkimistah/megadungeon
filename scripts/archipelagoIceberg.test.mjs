import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { icebergExploration } from "../src/archipelagoIceberg.js";
import { archipelago21to30Profile as profile } from "../src/floorProfiles/archipelago21to30.js";
import { createRng } from "../src/random.js";
import { createArchipelagoState } from "../src/archipelagoState.js";
import { calculateCombatND } from "../src/challenge.js";
import { getCreatureOriginThemeId, getIslandCreatureIds } from "../src/archipelagoCreatureRules.js";
import {
  createIslandGuardian, createIslandPilot, createIslandSector, createIslandSectorCombat, hasIslandSectors
} from "../src/archipelagoPilot.js";

const fixture = JSON.parse(readFileSync(new URL("./fixtures/archipelago-sessao-antes-iceberg.json", import.meta.url), "utf8"));
const island = { floor: 28, themeId: "iceberg" };
const directions = ["NO", "N", "NL", "O", "L", "SO", "S", "SL"];
// Espelho literal da prévia aprovada (tmp/previas/ilha-iceberg, fora do Git).
const previewSectors = [
  ["NO", "Paredão da Chegada", "", [
    ["Firmar a âncora","combate","O bote encosta na base do paredão de gelo. Defenda o grampo da âncora: vença o encontro sem deixar um inimigo adjacente a ele no fim de uma rodada."],
    ["Escalar o paredão","combate","Os inimigos esperam no alto do paredão de 3m. Escale com Atletismo CD 20 ou contorne pela rampa íngreme do canto. Vença o encontro no patamar."],
    ["Abrir a via de escalada","exploração","Obtenha 3 sucessos antes de 2 falhas. Leia as rachaduras do paredão com Sobrevivência, crave os grampos com Atletismo e fixe as cordas com Ofício (marinheiro). Na segunda falha, uma placa se solta e o grupo recua ao barco."]
  ]],
  ["N", "Grande Lago Congelado", "", [
    ["Cruzar o gelo fino","combate","Uma faixa de gelo fino corta o lago. Vença o encontro e alcance o marco na margem oposta."],
    ["Defender o buraco de pesca","combate","Um trenó de pescadores ficou preso junto a um buraco no gelo. Mantenha os inimigos longe do trenó até vencer o encontro."],
    ["Ler o gelo","travessia","Obtenha 3 sucessos antes de 2 falhas. Reconheça o gelo fino pela cor com Percepção, trace a rota com Sobrevivência e puxe o trenó com Atletismo. Na segunda falha, o gelo cede e o grupo volta à margem."]
  ]],
  ["NL", "Floresta de Gelo", "", [
    ["Romper o cerco","combate","Corpos presos nos troncos congelados se soltam. Abra caminho até a clareira e vença o encontro."],
    ["Libertar o explorador","combate","Um explorador está preso no gelo de um tronco. Gaste duas ações padrão adjacente a ele para soltá-lo e vença o encontro."],
    ["Seguir a trilha dos troncos","exploração","Obtenha 3 sucessos antes de 2 falhas. Ache as marcas antigas com Percepção, leia os troncos fossilizados com Conhecimento e mantenha a direção com Sobrevivência."]
  ]],
  ["O", "Torre de Nor", "", [
    ["Apagar a forja","combate","Na base da torre, a forja de gelo eterno anima novos guardiões. Gaste três ações padrão adjacente à forja para apagá-la e vença o encontro."],
    ["Cruzar o desfiladeiro","combate","A torre fica do outro lado de um desfiladeiro. Atravesse pela ponte de gelo estreita ou salte a fenda (Atletismo CD 10 com 6m de corrida). Vença o encontro na cabeceira da torre."],
    ["Decifrar as notas de Nor","engenho","Obtenha 3 sucessos antes de 2 falhas. Ordene as anotações com Investigação, reconheça a fórmula do frio com Misticismo e desmonte o molde com Ofício."]
  ]],
  ["L", "Acampamento da Manada", "buff", [
    ["Derrubar o totem","combate","O totem de chifres da Manada fortalece o guardião. Gaste duas ações padrão adjacente ao totem para derrubá-lo e vença o encontro."],
    ["Romper o círculo de tendas","combate","As tendas de pele formam um anel em volta da fogueira. Vença o encontro no centro do acampamento."],
    ["Atravessar o acampamento","infiltração","Obtenha 3 sucessos antes de 2 falhas. Fique contra o vento com Sobrevivência, passe entre as tendas com Furtividade e engane a sentinela com Enganação."]
  ]],
  ["SO", "Altar do Tributo", "buff", [
    ["Retirar a oferenda","combate","Caçadores guardam a presa que levaram ao altar, como os Escolhidos fazem para Beluhga. Vença o encontro e retire a oferenda."],
    ["Apagar os braseiros","combate","Dois braseiros de chama azul consagram o tributo. Gaste uma ação padrão adjacente a cada braseiro e vença o encontro."],
    ["Desfazer o tributo","ritual","Obtenha 3 sucessos antes de 2 falhas. Reconheça o rito com Religião, corte o vínculo com o esquife com Misticismo e perceba o momento certo com Intuição."]
  ]],
  ["S", "Minas de Gelo Eterno", "buff", [
    ["Selar o veio","combate","Um veio de gelo eterno reforça o guardião. Gaste duas ações padrão adjacente ao veio para selá-lo e vença o encontro."],
    ["Proteger o carrinho","combate","O carrinho de minério está na boca da galeria. Vença o encontro sem deixar os inimigos tomarem o carrinho."],
    ["Extrair sem rachar","recuperação","Obtenha 3 sucessos antes de 2 falhas. Encontre a linha de corte com Percepção, solte o bloco com Ofício (minerador) e carregue-o com Atletismo."]
  ]],
  ["SL", "Catedral de Gelo", "buff", [
    ["Silenciar os sinos","combate","Dois sinos de gelo ressoam pelo guardião. Gaste uma ação padrão adjacente a cada sino e vença o encontro."],
    ["Fechar a passagem","combate","No fundo da nave, uma porta leva a uma dimensão pequena e quente. Vença o encontro diante da soleira para fechá-la. Os diabretes podem estar entre os inimigos sorteados."],
    ["Descer pela nave","exploração","Obtenha 3 sucessos antes de 2 falhas. Encontre as armadilhas com Percepção, cruze as escadas de gelo com Acrobacia e reconheça as esculturas com Religião."]
  ]]
];
const buffByDirection = { L: "defense", SO: "hp", S: "reinforced-rd", SL: "rd-eletricidade" };
const previewTerrain = [
  ["Placas de gelo", "Gelo (Livro Básico p. 269): andar à metade do deslocamento não exige teste. Andar normalmente, correr, fazer investida ou sofrer dano exige Acrobacia (CD 15 ou igual ao dano). Na falha, a criatura cai e desliza 1d4 × 1,5m."],
  ["Gelo fino", "Usa a regra de rio congelado: quem cai e tira 1 no d4 afunda, sofre 1d6 de frio por rodada e precisa nadar."],
  ["Paredão de gelo", "Escalar segue o Livro Básico (p. 116). É uma ação de movimento e um teste de Atletismo CD 20 (muro com reentrâncias). Quem passa avança metade do deslocamento. Quem falha por 5 ou mais cai: o paredão tem 3m, então a queda causa 2d6. Uma rampa íngreme no canto permite subir sem teste, pelo caminho mais longo."],
  ["Desfiladeiro", "O salto longo exige Atletismo CD 10 para 3m, com 6m de corrida; sem corrida, a CD aumenta em +10. Quem cai para numa saliência 3m abaixo, sofre 2d6 e escala de volta com CD 20. A fenda não é um abismo sem fundo: ninguém sai da masmorra por um salto errado."]
];
const verminRule = "Quando o verme emerge de uma escavação, as casas que ele deixa viram gelo fino até o fim da cena.";
const roster = ["carcaju", "golem-de-nor-medio", "elfo-do-gelo-cacador", "cavalo-glacial", "minotauro-da-manada",
  "soterrado-vagante", "lobo-das-cavernas", "stagh", "dragao-filhote-do-gelo", "ogro", "urso-das-neves",
  "elfo-do-gelo-acolito-da-geada", "ogro-furioso", "glacioll", "minotauro-chefe-da-manada", "rinoceronte-lanoso",
  "dragao-jovem-do-gelo", "mamute", "golem-de-nor-grande", "mamute-esqueleto"];

test("sessão salva antes da Ilha Iceberg restaura igual", () => {
  for (const [seed, saved] of Object.entries(fixture)) {
    const state = createArchipelagoState(profile, () => 0.5);
    state.initialize(profile, () => 0.5, JSON.parse(JSON.stringify(saved)));
    const exported = state.exportSessionState();
    assert.deepEqual(exported.islands, saved.islands, seed);
    assert.deepEqual(exported.visitedFloors, saved.visitedFloors, seed);
    assert.ok(!Object.values(exported.islands).some(entry => entry.themeId === "iceberg"), seed);
  }
});

test("a Ilha Iceberg tem 8 setores com 2 combates ND 8 e 1 teste, com os textos literais da prévia", () => {
  assert.equal(previewSectors.length, 8);
  assert.deepEqual(icebergExploration.sectors.map(sector => sector.direction), directions);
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
      if (type === "combate") {
        assert.equal(objective.challenge, 8, label);
        assert.equal(objective.description, text, label);
      } else {
        assert.ok(objective.description.startsWith(`${text} Em caso de falha num teste, repita a etapa. CD `), label);
      }
    }
    assert.equal(icebergExploration.sectors[sector].defaultGuardianBuff, buffByDirection[direction], direction);
  }
});

test("terreno e regra de cena do verme seguem a prévia", () => {
  assert.deepEqual(icebergExploration.terrain.features.map(({ name, effect }) => [name, effect]), previewTerrain);
  assert.equal(icebergExploration.guardians.find(guardian => guardian.id === "verme-do-gelo").rule, verminRule);
});

test("os quatro primeiros setores aplicam penalidade e os quatro últimos removem bônus", () => {
  for (let seed = 0; seed < 30; seed++) {
    const pilot = createIslandPilot(28, "iceberg", 28, createRng(`iceberg-${seed}`));
    assert.equal(pilot.pilot, "iceberg-sectors");
    assert.equal(pilot.objectives.length, 8);
    pilot.objectives.forEach((objective, index) => {
      if (index < 4) {
        assert.ok(objective.penaltyId, `${seed}:${index}`);
        assert.equal(objective.guardianBuffId, undefined);
      } else {
        assert.ok(objective.guardianBuffId, `${seed}:${index}`);
        assert.equal(icebergExploration.sectors[index].defaultGuardianBuff, buffByDirection[directions[index]]);
        assert.equal(objective.penaltyId, undefined);
      }
    });
    assert.ok(hasIslandSectors({ ...island, pilot: pilot.pilot }));
  }
});

test("o elenco tem as 20 fichas e o diabrete só sai na Catedral de Gelo", () => {
  assert.deepEqual(getIslandCreatureIds("iceberg"), roster);
  assert.ok(!roster.includes("diabrete-negociante"));
  const seen = new Set();
  const seenByDirection = {};
  for (const [sector, direction] of directions.entries()) {
    seenByDirection[direction] = new Set();
    for (const variant of [0, 1]) {
      const objective = createIslandSector(island, sector, variant, 28);
      for (let seed = 0; seed < 200; seed++) {
        const scene = createIslandSectorCombat(island, objective, profile, `iceberg-${seed}`);
        const { items } = scene.resolvedEncounter;
        assert.equal(calculateCombatND(items), 8, `${direction}:${variant}:${seed}`);
        for (const item of items) {
          seen.add(item.creatureId);
          seenByDirection[direction].add(item.creatureId);
        }
      }
    }
  }
  for (const id of roster) assert.ok(seen.has(id), id);
  for (const direction of directions) {
    assert.equal(seenByDirection[direction].has("diabrete-negociante"), direction === "SL", direction);
  }
  assert.ok(seenByDirection.SL.has("diabrete-negociante"), "o diabrete precisa sair em algum combate do SL nas 200 sementes");
  assert.equal(getCreatureOriginThemeId("glacioll"), "iceberg");
});

test("os três guardiões fecham ND 10 pela regra do livro", () => {
  const expected = {
    "verme-do-gelo": ["verme-do-gelo-larva"],
    "obra-prima-de-nor": ["golem-de-nor-enorme"],
    "escolhidos-de-beluhga": ["kallyanach-morte-glacial", "elfo-do-gelo-cacador"]
  };
  const pilot = createIslandPilot(28, "iceberg", 28, createRng("guardioes-iceberg"));
  const base = { ...island, ...pilot, baseChallenge: 10, outcomes: {} };
  for (const [id, creatureIds] of Object.entries(expected)) {
    const scene = createIslandGuardian(base, id, profile, "guardiao-iceberg");
    assert.equal(calculateCombatND(scene.resolvedEncounter.items), 10, id);
    assert.deepEqual(scene.resolvedEncounter.items.map(item => item.creatureId), creatureIds, id);
    assert.ok(scene.briefing, id);
  }
  const escolhidos = createIslandGuardian(base, "escolhidos-de-beluhga", profile, "guardiao-iceberg");
  assert.equal(escolhidos.resolvedEncounter.items[1].quantity, 8);
  assert.match(createIslandGuardian(base, "verme-do-gelo", profile, "x").rule, /gelo fino/);
});
