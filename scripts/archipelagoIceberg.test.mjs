import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { icebergExploration } from "../src/archipelagoIceberg.js";
import { archipelago21to30Profile as profile, archipelagoEcologyContexts } from "../src/floorProfiles/archipelago21to30.js";
import { createRng } from "../src/random.js";
import { createArchipelagoState } from "../src/archipelagoState.js";
import { getArchipelagoMissionTheme } from "../src/missions/archipelagoMissionThemes.js";
import { createMissionGenerationContext, generateMissionOffers } from "../src/missions/missionGenerator.js";
import { createArchipelagoHuntEncounter } from "../src/missions/archipelagoMissionEncounter.js";
import { createMissionTacticalMap } from "../src/missions/missionTacticalMap.js";
import { calculateCombatND } from "../src/challenge.js";
import { getCreatureOriginThemeId, getIslandCreatureIds } from "../src/archipelagoCreatureRules.js";
import { withIslandTacticalLayout } from "../src/archipelagoTacticalMap.js";
import { createNodeTacticalMap } from "../src/nodeTacticalMap.js";
import { getTacticalEncounterUnits, placeTacticalEncounterUnits } from "../src/tacticalScenePieces.js";
import {
  createIslandGuardian, createIslandPilot, createIslandSector, createIslandSectorCombat, hasIslandSectors
} from "../src/archipelagoPilot.js";

const fixture = JSON.parse(readFileSync(new URL("./fixtures/archipelago-sessao-antes-iceberg.json", import.meta.url), "utf8"));
const genericFixture = JSON.parse(readFileSync(new URL("./fixtures/archipelago-sessao-iceberg-generico.json", import.meta.url), "utf8"));
const island = { floor: 28, themeId: "iceberg" };
const directions = ["NO", "N", "NL", "O", "L", "SO", "S", "SL"];

// As sementes fixas destes testes foram escolhidas antes de Sal e Ossos e Elemental entrarem no sorteio.
const profileWithoutSaltAndBones = {
  ...profile,
  archipelago: {
    ...profile.archipelago,
    enabledThemeIds: profile.archipelago.enabledThemeIds.filter(id => id !== "salt-and-bones" && id !== "elemental" && id !== "living")
  }
};

// A semente fixa do teste de vitória foi escolhida antes da Ilha Viva entrar no sorteio.
const profileWithoutLiving = {
  ...profile,
  archipelago: {
    ...profile.archipelago,
    enabledThemeIds: profile.archipelago.enabledThemeIds.filter(id => id !== "living")
  }
};

test("o sorteio das avançadas inclui o Iceberg com oito setores e três composições", () => {
  const floors = new Set();
  const guardians = new Set();
  const advancedThemes = new Set();

  for (let index = 0; index < 200; index++) {
    const seed = `iceberg-${index}`;
    const { islands } = createArchipelagoState(profile, createRng(seed)).getSnapshot();
    for (const entry of islands) {
      if (entry.floor === 28 || entry.floor === 29) advancedThemes.add(entry.themeId);
      if (entry.themeId !== "iceberg") continue;
      assert.ok([28, 29].includes(entry.floor), seed);
      assert.equal(hasIslandSectors(entry), true, seed);
      assert.equal(entry.arenaName, "Esquife da Dragoa-Rainha", seed);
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
  assert.deepEqual(guardians, new Set(["verme-do-gelo", "obra-prima-de-nor", "escolhidos-de-beluhga"]));
});

test("o Iceberg oferece a missão em destaque, a caçada e a recuperação da prévia", () => {
  const theme = getArchipelagoMissionTheme("iceberg");
  assert.ok(theme, "pacote de missões ausente");
  for (const pool of ["locations", "materials", "objects", "mementos", "clues", "challenges", "phenomena"]) {
    assert.ok(theme.pools[pool].length >= 4 && theme.pools[pool].length <= 5, pool);
  }
  assert.equal(theme.map.landmark.name, "Esquife de gelo");

  const offered = new Set();
  for (let index = 0; index < 200; index++) {
    const currentSeed = `iceberg-${index}`;
    const worldDraft = createArchipelagoState(profile, createRng(currentSeed)).getSnapshot();
    const context = createMissionGenerationContext({ currentSeed, profile, worldDraft });
    for (const mission of generateMissionOffers(context).filter(offer => offer.themeId === "iceberg")) {
      if (mission.featured) {
        assert.equal(mission.title, "O Sono da Dragoa-Rainha");
        assert.ok(mission.description.startsWith(`Uma réplica das Uivantes atravessa o arquipélago, mais fria a cada noite. Percorra os oito setores, vença o guardião e recolha o fragmento que mantém o frio na Ilha ${mission.destination.floor}.`), mission.description);
        assert.equal(mission.proofType, "Entregar o fragmento que mantém o frio.");
        offered.add("featured");
      } else if (mission.category === "specialHunt") {
        assert.equal(mission.title, "Presa para o Tributo");
        assert.ok(mission.description.startsWith("Rastreie e derrote uma ameaça regional sorteada, com a escolta compatível com o ND da missão."));
        assert.equal(mission.objective.outOfPlace, false, currentSeed);
        assert.ok(getIslandCreatureIds("iceberg").includes(mission.objective.targetId), currentSeed);
        offered.add("specialHunt");
      } else if (mission.category === "recovery") {
        assert.equal(mission.title, "Arpão dos Guardiões Glaciais");
        assert.ok(mission.description.startsWith("Recupere o arpão preso no gelo fino do lago antes de voltar ao barco."));
        assert.equal(mission.objective.targetName, "o arpão dos Guardiões Glaciais");
        offered.add("recovery");
      }
    }
  }
  assert.deepEqual(offered, new Set(["featured", "specialHunt", "recovery"]));
});

test("Presa para o Tributo sorteia alvo e escolta do Iceberg dentro do ND da missão", () => {
  const currentSeed = "iceberg-129";
  const worldDraft = createArchipelagoState(profileWithoutSaltAndBones, createRng(currentSeed)).getSnapshot();
  const context = createMissionGenerationContext({ currentSeed, profile: profileWithoutSaltAndBones, worldDraft });
  const mission = generateMissionOffers(context).find(offer => offer.title === "Presa para o Tributo");
  assert.ok(mission);
  const roster = getIslandCreatureIds("iceberg");
  assert.equal(mission.objective.outOfPlace, false, mission.objective.targetId);
  const encounter = createArchipelagoHuntEncounter(mission, profile);
  const [target, ...escorts] = encounter.items;
  assert.equal(target.isTarget, true);
  assert.equal(target.creatureId, mission.objective.targetId);
  assert.ok(roster.includes(target.creatureId));
  assert.ok(escorts.length > 0);
  assert.ok(escorts.every(escort => !escort.isTarget && roster.includes(escort.creatureId)));
  assert.ok(encounter.challenge <= profile.missionRules.rewardChallengeByFloor[mission.destination.floor] + 1);
});

test("o mapa de O Sono da Dragoa-Rainha descreve o alvo em uma frase", () => {
  const currentSeed = "iceberg-67";
  const worldDraft = createArchipelagoState(profileWithoutSaltAndBones, createRng(currentSeed)).getSnapshot();
  const context = createMissionGenerationContext({ currentSeed, profile: profileWithoutSaltAndBones, worldDraft });
  const mission = generateMissionOffers(context).find(offer => offer.title === "O Sono da Dragoa-Rainha");
  assert.ok(mission);
  const map = createMissionTacticalMap(mission, { profile: profileWithoutSaltAndBones });
  const objective = map.terrain.features.find(feature => feature.name === mission.categoryLabel);
  assert.equal(objective?.effect, "Percorrer os oito setores, vencer o guardião e recolher o fragmento que mantém o frio.");
});

test("Tempestades Eternas ainda sorteia alvos de fora da ilha e a escolta da origem", () => {
  const currentSeed = "iceberg-5413";
  const worldDraft = createArchipelagoState(profileWithoutSaltAndBones, createRng(currentSeed)).getSnapshot();
  const context = createMissionGenerationContext({ currentSeed, profile: profileWithoutSaltAndBones, worldDraft });
  const mission = generateMissionOffers(context).find(offer => offer.themeId === "storm" && offer.category === "specialHunt");
  assert.ok(mission);
  assert.equal(mission.objective.outOfPlace, true);
  const encounter = createArchipelagoHuntEncounter(mission, profile);
  const [target, ...escorts] = encounter.items;
  assert.equal(target.creatureId, "armento-de-burafontes");
  assert.ok(escorts.some(escort => escort.creatureId === "bando-de-deinonicos"));
});

test("Presa para o Tributo não é oferecida sem criaturas regionais habilitadas", () => {
  const currentSeed = "iceberg-129";
  const filteredProfile = {
    ...profile,
    disabledCreatureBooks: ["Ameaças de Arton", "Bestiário de Arton", "Livro Básico"]
  };
  const worldDraft = createArchipelagoState(filteredProfile, createRng(currentSeed)).getSnapshot();
  const context = createMissionGenerationContext({ currentSeed, profile: filteredProfile, worldDraft });
  const offers = generateMissionOffers(context);
  assert.ok(offers.length > 0);
  assert.ok(!offers.some(offer => offer.title === "Presa para o Tributo"));
});

test("vencer o guardião do Iceberg exibe a narrativa de vitória da prévia", () => {
  const rng = createRng("iceberg-vitoria");
  const state = createArchipelagoState(profileWithoutLiving, rng);
  state.initialize(profileWithoutLiving, rng, { completedFloors: [21, 22, 23, 24, 25, 26, 27] });
  const entry = state.getSnapshot().islands.find(item => item.themeId === "iceberg");
  assert.ok(entry, "a seed deve sortear o Iceberg");
  assert.ok(state.exploreIsland(entry.floor, { mapSeed: "iceberg-vitoria" }));
  for (const objective of entry.objectives) {
    assert.ok(state.resolveObjective(entry.floor, objective.id, "success"), objective.id);
  }
  assert.ok(state.startGuardian(entry.floor));
  assert.ok(state.completeIsland(entry.floor));
  const ending = "Ao retirar o fragmento, o esquife perde o brilho. O iceberg estala de ponta a ponta e começa a se partir. O grupo volta ao barco enquanto a réplica das Uivantes afunda no mar.";
  const { islands, log } = state.getSnapshot();
  assert.equal(islands.find(item => item.floor === entry.floor).victoryNarrative, ending);
  assert.equal(log[0], `Ilha ${entry.floor} concluída. ${ending}`);
});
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
    const { dailyClimate, ...exported } = state.exportSessionState();
    assert.deepEqual(exported, saved, seed);
    assert.ok(!Object.values(exported.islands).some(entry => entry.themeId === "iceberg"), seed);
  }
});

test("o Iceberg genérico de d653882 restaura a arena gravada ou sua ausência", () => {
  const { seed, save } = genericFixture;
  const { islands, ...historicalProgress } = save;
  const { floor, resolvedObjectiveIds } = historicalProgress.activeExploration;
  assert.ok(!Object.hasOwn(islands[floor], "arenaName"));

  for (const arenaName of [undefined, "Caverna glacial"]) {
    const original = structuredClone(save);
    const savedIsland = original.islands[floor];
    if (arenaName) savedIsland.arenaName = arenaName;
    const state = createArchipelagoState(profile, createRng(seed));
    state.initialize(profile, createRng(seed), original);

    const { islands: restoredIslands, boatAmbush, nightsAtBoat, dailyClimate, ...progress } = state.exportSessionState();
    assert.deepEqual(progress, historicalProgress);
    assert.equal(boatAmbush, null);
    assert.equal(nightsAtBoat, 0);
    assert.equal(restoredIslands[floor].themeId, "iceberg");
    assert.equal(hasIslandSectors(restoredIslands[floor]), false);
    assert.deepEqual(restoredIslands[floor], { ...savedIsland, icon: "/assets/icons/islands/iceberg.webp" });
    const snapshot = state.getSnapshot();
    assert.equal(snapshot.fragments, 7);
    const activeIsland = snapshot.islands.find(entry => entry.floor === floor);
    assert.deepEqual(activeIsland.objectives.filter(objective => objective.resolved).map(objective => objective.id), resolvedObjectiveIds);
  }
});

test("um Iceberg com setores restaura a arena Esquife da Dragoa-Rainha", () => {
  const seed = "iceberg-67";
  const state = createArchipelagoState(profileWithoutSaltAndBones, createRng(seed));
  const save = structuredClone(state.exportSessionState());
  const iceberg = Object.values(save.islands).find(entry => entry.themeId === "iceberg");
  assert.ok(hasIslandSectors(iceberg));
  assert.equal(iceberg.arenaName, "Esquife da Dragoa-Rainha");
  delete iceberg.arenaName;
  state.initialize(profileWithoutSaltAndBones, createRng(seed), save);
  const restored = state.exportSessionState().islands[iceberg.floor];
  assert.equal(restored.arenaName, "Esquife da Dragoa-Rainha");
  assert.deepEqual(restored.objectives, iceberg.objectives);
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

test("o Iceberg combina ecologia ártica, montanhosa e aquática na condição de frio", () => {
  assert.deepEqual(archipelagoEcologyContexts.byTheme.iceberg, {
    terrains: ["artico", "montanha", "aquatico"],
    places: ["mar-aberto"],
    conditions: ["frio"]
  });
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
  assert.ok(getIslandCreatureIds("tropical").includes("golem-de-nor-medio"));
  assert.equal(getCreatureOriginThemeId("golem-de-nor-medio"), "tropical");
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

const previewMaps = [
  "wwp.iee wwm..xe ww.ii.e wwx...e", ".eemee. rrrrrrs ..ii... p.ii...",
  "p.fff.e ..fwf.e ..fff.m x.fff.e", "p..i..e .iiwm.e .ii...e x...xee",
  "p.x.x.e .x..x.e ..x..xm .x.x..e", "pxx.xee ..xm.xe .x..x.e ..x..ee",
  "p...xee ..x.m.e ..xx..e ....xee", "p.aa.ee ..bb.me ..aa..e ..aa.ee",
  "p..n.ee ..n.me. .n..ee. ..n....", "p..x.x. ..x.e.x ..xem.x ...x.x.",
  "p..i.ee .i..xme .ii.x.e ...i.ee", "p..m.ee .ii...e .ii...e ...m.ee",
  "xxxxxxx p...me. ..xx.ee xxxxxxx", "xxxxxxx pm....e ...xx.e xxxxxee",
  "x..m..x p.ii.ee ..ii.ee x..m..x", "x.....x p.ii..e ..ii.em x.....x"
];
const blockedTerrain = new Set(["abyss", "cliff", "escarpment", "obstacle", "pit", "wall", "deep-water"]);

function sectorCombat(index) {
  const objective = createIslandSector(island, Math.floor(index / 2), index % 2, 28);
  const scene = createIslandSectorCombat(island, objective, profile, "plantas-iceberg");
  return { scene, objective };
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

function reachableSquares(map, start, excluded = []) {
  const blocked = new Set([...blockedTerrain, ...excluded]);
  const reached = new Set([start]);
  for (const index of reached) {
    const x = index % map.width;
    const y = Math.floor(index / map.width);
    for (const [column, row] of [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]]) {
      if (column < 0 || row < 0 || column >= map.width || row >= map.height) continue;
      const neighbor = row * map.width + column;
      if (!blocked.has(map.scene.terrain[neighbor])) reached.add(neighbor);
    }
  }
  return reached;
}

test("os 16 combates preservam acesso, lado inimigo e marcos dos esboços em plantas próprias", () => {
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
    // O esboço marca pontos inimigos dentro da área, que se estende pelas casas livres do mesmo lado.
    assert.ok(markedEnemySquares.length >= (maxX - minX + 1) * (maxY - minY + 1) / 4, label);
    const markers = map.scene.markers.filter(({ type }) => type === "mechanism").flatMap(({ indices }) => indices);
    assert.ok(markers.includes(map.landmark.index), label);
    const positions = markers.map(position => previewSquare(position % map.width, Math.floor(position / map.width)));
    const reached = reachableSquares(map, party[0].y * map.width + party[0].x);
    assert.deepEqual(positions.sort((a, b) => a - b), Array.from(sketch.matchAll(/m/g), match => match.index), label);
    assert.ok(markers.every(position => reached.has(position)), label);
    terrains.add(map.scene.terrain.join(","));
  }
  assert.equal(terrains.size, 16);
});

test("uma peça de 3×3 é colocada inteira na área inimiga de cada combate", () => {
  for (const index of previewMaps.keys()) {
    const { scene, objective } = sectorCombat(index);
    const tactical = withIslandTacticalLayout(scene, island.themeId, objective);
    assert.ok(tactical.tacticalLayout?.enemyArea, objective.title);
    const { minX, minY, maxX, maxY } = tactical.tacticalLayout.enemyArea;
    const map = createNodeTacticalMap({
      ...tactical,
      resolvedEncounter: { ...tactical.resolvedEncounter, items: [{ kind: "creature", creatureId: "mamute", quantity: 1 }] }
    });
    const enemy = map.scene.pieces.find(piece => piece.side === "enemy");
    assert.deepEqual([enemy.width, enemy.height], [3, 3], objective.title);
    assert.ok(enemy.x >= minX && enemy.x + 2 <= maxX && enemy.y >= minY && enemy.y + 2 <= maxY, objective.title);
  }
});

test("o grupo de cinco ogros cabe na área inimiga da passagem da Catedral", () => {
  const objective = createIslandSector(island, 7, 1, 28);
  const scene = createIslandSectorCombat(island, objective, profile, "iceberg-137");
  const tactical = withIslandTacticalLayout(scene, island.themeId, objective);
  const { minX, minY, maxX, maxY } = tactical.tacticalLayout.enemyArea;
  const enemies = createNodeTacticalMap(tactical).scene.pieces.filter(piece => piece.side === "enemy");
  assert.deepEqual(enemies.map(piece => piece.creatureId), Array(5).fill("ogro"));
  for (const enemy of enemies) {
    assert.ok(enemy.x >= minX && enemy.x + enemy.width - 1 <= maxX && enemy.y >= minY && enemy.y + enemy.height - 1 <= maxY);
  }
});

const narrowInitialArea = [[17, 0], [17, 2], [17, 5], [17, 8], [17, 11]];
const placementsThatFragmentTheArea = [
  [1, [[3, 1], [6, 1], [9, 1], [12, 1], [15, 1]]],
  [2, narrowInitialArea], [3, narrowInitialArea], [4, narrowInitialArea],
  [5, narrowInitialArea], [6, narrowInitialArea], [10, narrowInitialArea],
  [15, [[17, 3], [17, 6], [17, 9]]]
];

for (const [index, preferred] of placementsThatFragmentTheArea) {
  const title = previewSectors[Math.floor(index / 2)][3][index % 2][0];
  test(`seis ogros cabem na área inicial após colocações que fragmentam ${title}`, () => {
    const tactical = sectorTacticalScene(index);
    const { enemyArea: { minX, minY, maxX, maxY } } = tactical.tacticalLayout;
    const { scene: map } = createNodeTacticalMap(tactical);
    const party = map.pieces.filter(piece => piece.kind === "party");
    const ogres = getTacticalEncounterUnits([{ kind: "creature", creatureId: "ogro", quantity: 6 }]);
    const coordinates = position => [position % map.width, Math.floor(position / map.width)];
    const canOccupy = position => !blockedTerrain.has(map.terrain[position]);
    const insideArea = (x, y) => x >= minX && x <= maxX && y >= minY && y <= maxY;
    const fallback = map.terrain.flatMap((_, position) => canOccupy(position) ? [coordinates(position)] : []);
    const enemies = placeTacticalEncounterUnits(ogres, preferred, fallback, map, party, {
      canOccupy,
      canPrefer: position => canOccupy(position) && insideArea(...coordinates(position))
    });
    assert.deepEqual(enemies.slice(0, preferred.length).map(({ x, y }) => [x, y]), preferred);
    assert.equal(enemies.length, 6);
    for (const { x, y, width, height } of enemies) {
      assert.ok(insideArea(x, y) && insideArea(x + width - 1, y + height - 1), `ogro em (${x}, ${y})`);
    }
  });
}

test("a rampa e a ponte oferecem travessias completas do paredão e do desfiladeiro", () => {
  for (const [index, crossing, barrier] of [[1, "steep-slope", "escarpment"], [7, "bridge", "pit"]]) {
    const map = createNodeTacticalMap(sectorTacticalScene(index));
    const party = map.scene.pieces.find(piece => piece.kind === "party");
    const start = party.y * map.width + party.x;
    assert.ok(map.scene.terrain.includes(barrier));
    assert.ok(reachableSquares(map, start).has(map.landmark.index), crossing);
    assert.ok(!reachableSquares(map, start, [crossing]).has(map.landmark.index), crossing);
  }
});

test("o lago tem uma faixa de gelo fino entre o acesso e a margem oposta", () => {
  const map = createNodeTacticalMap(sectorTacticalScene(2));
  const party = map.scene.pieces.find(piece => piece.kind === "party");
  const start = party.y * map.width + party.x;
  assert.ok(map.scene.terrain.includes("frozen-river"));
  assert.ok(!reachableSquares(map, start, ["frozen-river"]).has(map.landmark.index));
});

test("o Esquife da Dragoa-Rainha tem piso de gelo, duas fendas e blocos de cobertura", () => {
  const pilot = createIslandPilot(28, "iceberg", 28, createRng("esquife-iceberg"));
  const theme = profile.archipelago.themePools.advanced.find(({ id }) => id === island.themeId);
  assert.equal(theme.arenaName, "Esquife da Dragoa-Rainha");
  const arenaTerrains = [];
  for (const guardian of icebergExploration.guardians) {
    const scene = createIslandGuardian({ ...island, ...pilot, baseChallenge: 10, outcomes: {} }, guardian.id, profile, "esquife-iceberg");
    const map = createNodeTacticalMap(withIslandTacticalLayout(scene, island.themeId));
    assert.equal(map.landmark?.label, "Esquife de gelo");
    const { terrain, pieces } = map.scene;
    assert.ok(terrain.filter(tile => tile === "ice").length >= terrain.length * 0.85);
    assert.ok(terrain.filter(tile => tile === "obstacle").length >= 4);
    assert.ok(terrain.some((tile, index) => tile === "pit" && index < 3 * map.width && index % map.width >= map.width - 6));
    assert.ok(terrain.some((tile, index) => tile === "pit" && index >= 11 * map.width && index % map.width < 10));
    assert.ok(terrain.every((tile, index) => tile !== "pit" || index < 3 * map.width || index >= 11 * map.width));
    const party = pieces.find(piece => piece.kind === "party");
    assert.ok(reachableSquares(map, party.y * map.width + party.x).has(map.landmark.index));
    arenaTerrains.push(terrain.join(","));
  }
  assert.equal(new Set(arenaTerrains).size, 1);
});
