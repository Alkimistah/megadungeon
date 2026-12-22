import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { livingExploration } from "../src/archipelagoLiving.js";
import { archipelago21to30Profile as profile, archipelagoEcologyContexts } from "../src/floorProfiles/archipelago21to30.js";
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

const fixture = JSON.parse(readFileSync(new URL("./fixtures/archipelago-sessao-antes-viva.json", import.meta.url), "utf8"));
const genericFixture = JSON.parse(readFileSync(new URL("./fixtures/archipelago-sessao-viva-generico.json", import.meta.url), "utf8"));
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
    const { dailyClimate, ...exported } = state.exportSessionState();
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

// Esboços literais da prévia (4ª posição de cada combate) e da arena do Centro (#centro).
const previewMaps = [
  "wwp..ee wwm.o.e ww..d.e wwo...e", "p..m.ee r.....e r..d..e rr.m.ee",
  "p.rcr.e ..rcr.e ..rcr.m ..rcr.e", "p..r..e .rwwr.e .rwm.ee .rrr..e",
  "p.o.oee ..o.m.e .o..oee ..o...e", "x.....x p..dmee ..ddd.e x.....x",
  "po.o.oe ..d.o.e .o.o.dm o..d.oe", "p.o..oe ..ddm.e .odd.oe ..o...e",
  "p..ddee ..dddme ..ddd.e ....dee", "p.d..ee .ddm..e ..dd.ee ...d..e",
  ".eemee. xxxxxxs ..o.... p.....o", "xxxxxxx p.m..ee ..o..ee ...m..e",
  "xxxxxxx p.cccee ..cccme xxxxxxx", "xxxxxxx p..oo.e ..wmo.e xxxxxee",
  "p.m.dee ..ddd.e .ddd..e ...mdee", "p..a..e ..aam.e ..a..ee ..a...e"
];
const centerMap = "xdwwdox p.dmd.e p.w.wee xdowdox";
const blockedTerrain = new Set(["abyss", "cliff", "escarpment", "obstacle", "pit", "wall", "deep-water"]);

function sectorCombat(index) {
  const objective = createIslandSector(island, Math.floor(index / 2), index % 2, 28);
  return { scene: createIslandSectorCombat(island, objective, profile, "plantas-viva"), objective };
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

test("os 16 combates têm planta própria com acesso, área inimiga e marcos alcançáveis", () => {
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
    let enemyReached = false;
    for (let y = minY; y <= maxY && !enemyReached; y++) {
      for (let x = minX; x <= maxX; x++) {
        if (reached.has(y * map.width + x)) {
          enemyReached = true;
          break;
        }
      }
    }
    assert.ok(enemyReached, `${label}: enemyArea inacessível`);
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

    for (const creatureId of ["tatu-montanha", "ameba-gigante"]) {
      const hugeMap = withCreature(tactical, creatureId);
      const [huge] = hugeMap.scene.pieces.filter(piece => piece.side === "enemy");
      assert.deepEqual([huge.width, huge.height], [3, 3], `${title}:${creatureId}`);
      assert.ok(inside(huge), `${title}:${creatureId}`);
    }

    const groupMap = withCreature(tactical, "tatu-montanha", 4);
    const group = groupMap.scene.pieces.filter(piece => piece.side === "enemy");
    assert.equal(group.length, 4, title);
    assert.ok(group.every(inside), title);
  }
});

test("Barbatana tem paredão com rampa, Guelra tem correnteza entre paredes e Fenda tem fenda ao lado do marco", () => {
  const finMap = createNodeTacticalMap(sectorTacticalScene(10));
  const finParty = finMap.scene.pieces.find(piece => piece.kind === "party");
  const finStart = finParty.y * finMap.width + finParty.x;
  assert.ok(finMap.scene.terrain.includes("wall"));
  assert.ok(finMap.scene.terrain.includes("slope"));
  assert.ok(reachableSquares(finMap, finStart).has(finMap.landmark.index));
  assert.ok(!reachableSquares(finMap, finStart, ["slope"]).has(finMap.landmark.index));

  const gillMap = createNodeTacticalMap(sectorTacticalScene(12));
  const gillParty = gillMap.scene.pieces.find(piece => piece.kind === "party");
  const gillStart = gillParty.y * gillMap.width + gillParty.x;
  const currentFeature = gillMap.scene.features.find(feature => feature.type === "current");
  assert.ok(currentFeature);
  assert.equal(typeof currentFeature.label, "string");
  assert.ok(currentFeature.label.trim().length > 0 && currentFeature.label !== "current");
  assert.ok(reachableSquares(gillMap, gillStart).has(gillMap.landmark.index));
  const currentBlocked = new Set(currentFeature.indices);
  const reachedWithoutCurrent = new Set([gillStart]);
  for (const index of reachedWithoutCurrent) {
    const x = index % gillMap.width;
    const y = Math.floor(index / gillMap.width);
    for (const [column, row] of [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]]) {
      if (column < 0 || row < 0 || column >= gillMap.width || row >= gillMap.height) continue;
      const neighbor = row * gillMap.width + column;
      if (!blockedTerrain.has(gillMap.scene.terrain[neighbor]) && !currentBlocked.has(neighbor)) {
        reachedWithoutCurrent.add(neighbor);
      }
    }
  }
  assert.ok(!reachedWithoutCurrent.has(gillMap.landmark.index));
  for (let x = 0; x < gillMap.width; x++) {
    assert.equal(gillMap.scene.terrain[x], "wall");
    assert.equal(gillMap.scene.terrain[(gillMap.height - 1) * gillMap.width + x], "wall");
  }

  const fissureMap = createNodeTacticalMap(sectorTacticalScene(15));
  const lx = fissureMap.landmark.index % fissureMap.width;
  const ly = Math.floor(fissureMap.landmark.index / fissureMap.width);
  const adjacent = [[lx - 1, ly], [lx + 1, ly], [lx, ly - 1], [lx, ly + 1]]
    .filter(([x, y]) => x >= 0 && y >= 0 && x < fissureMap.width && y < fissureMap.height)
    .map(([x, y]) => fissureMap.scene.terrain[y * fissureMap.width + x]);
  assert.ok(adjacent.includes("pit"));
});

test("a arena Ventre do Peixe-Recife segue o esboço #centro e posiciona cada guardião inteiro na área inimiga", () => {
  const arenaTerrains = [];
  const pilot = createIslandPilot(28, "living", 28, createRng("ventre-do-peixe"));
  const sketch = centerMap.replaceAll(" ", "");
  for (const guardian of livingExploration.guardians) {
    const scene = createIslandGuardian({ ...island, ...pilot, baseChallenge: 10, outcomes: {} }, guardian.id, profile, "ventre-do-peixe");
    const tactical = withIslandTacticalLayout(scene, island.themeId);
    const map = createNodeTacticalMap(tactical);
    assert.ok(map.landmark?.label, guardian.id);
    const { terrain, pieces, markers } = map.scene;
    const lx = map.landmark.index % map.width;
    const ly = Math.floor(map.landmark.index / map.width);
    assert.equal(sketch[previewSquare(lx, ly)], "m", guardian.id);

    assert.equal(terrain[0], "wall", guardian.id);
    assert.equal(terrain[map.width - 1], "wall", guardian.id);
    assert.equal(terrain[(map.height - 1) * map.width], "wall", guardian.id);
    assert.equal(terrain[map.height * map.width - 1], "wall", guardian.id);
    assert.ok(terrain.filter(tile => tile === "deep-water").length >= 18, guardian.id);
    assert.ok(terrain.filter(tile => tile === "difficult").length >= 18, guardian.id);
    assert.ok(terrain.filter(tile => tile === "obstacle").length >= 9, guardian.id);

    const acidPools = tactical.tacticalLayout.zones.filter(zone => zone.tile === "deep-water" && zone.label === "Poça de suco gástrico");
    assert.equal(acidPools.length, 4, guardian.id);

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

test("a Viva genérica de d653882 restaura a arena gravada ou sua ausência", () => {
  const { seed, save } = genericFixture;
  const { islands, ...historicalProgress } = save;
  const { floor, resolvedObjectiveIds } = historicalProgress.activeExploration;
  assert.ok(!Object.hasOwn(islands[floor], "arenaName"));

  for (const arenaName of [undefined, "Ventre do Peixe-Recife"]) {
    const original = structuredClone(save);
    const savedIsland = original.islands[floor];
    if (arenaName) savedIsland.arenaName = arenaName;
    const state = createArchipelagoState(profile, createRng(seed));
    state.initialize(profile, createRng(seed), original);

    const { islands: restoredIslands, boatAmbush, nightsAtBoat, dailyClimate, ...progress } = state.exportSessionState();
    assert.deepEqual(progress, historicalProgress);
    assert.equal(boatAmbush, null);
    assert.equal(nightsAtBoat, 0);
    assert.equal(restoredIslands[floor].themeId, "living");
    assert.equal(hasIslandSectors(restoredIslands[floor]), false);
    assert.deepEqual(restoredIslands[floor], { ...savedIsland, icon: "/assets/icons/islands/ilha-viva.webp" });
    const activeIsland = state.getSnapshot().islands.find(entry => entry.floor === floor);
    assert.deepEqual(activeIsland.objectives.filter(objective => objective.resolved).map(objective => objective.id), resolvedObjectiveIds);
  }
});

test("uma Viva com setores restaura a arena Ventre do Peixe-Recife", () => {
  let seed = null;
  let state = null;
  let save = null;
  let living = null;
  for (let index = 0; index < 100; index++) {
    const candidate = `living-${index}`;
    const s = createArchipelagoState(profile, createRng(candidate));
    const exp = structuredClone(s.exportSessionState());
    const found = Object.values(exp.islands).find(entry => entry.themeId === "living");
    if (found) {
      seed = candidate;
      state = s;
      save = exp;
      living = found;
      break;
    }
  }
  assert.ok(living && hasIslandSectors(living));
  assert.equal(living.arenaName, "Ventre do Peixe-Recife");
  delete living.arenaName;
  state.initialize(profile, createRng(seed), save);
  const restored = state.exportSessionState().islands[living.floor];
  assert.equal(restored.arenaName, "Ventre do Peixe-Recife");
  assert.deepEqual(restored.objectives, living.objectives);
});

test("o sorteio das avançadas inclui a Ilha Viva com oito setores e três composições", () => {
  const floors = new Set();
  const guardians = new Set();
  const advancedThemes = new Set();
  for (let index = 0; index < 200; index++) {
    const seed = `living-${index}`;
    const { islands } = createArchipelagoState(profile, createRng(seed)).getSnapshot();
    for (const entry of islands) {
      if (entry.floor === 28 || entry.floor === 29) advancedThemes.add(entry.themeId);
      if (entry.themeId !== "living") continue;
      assert.ok([28, 29].includes(entry.floor), seed);
      assert.equal(hasIslandSectors(entry), true, seed);
      assert.equal(entry.arenaName, "Ventre do Peixe-Recife", seed);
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
  assert.deepEqual(guardians, new Set(["muda-no-escuro", "aspecto-que-devora", "cavalaria-do-ventre"]));
});

test("a ecologia da Ilha Viva usa terreno aquático e lugares de costa e tormenta", () => {
  assert.deepEqual(archipelagoEcologyContexts.byTheme.living, {
    terrains: ["aquatico"],
    places: ["costa-ilhas", "tormenta"],
    conditions: []
  });
});

test("a Ilha Viva oferece a missão em destaque, a caçada e a recuperação da prévia", () => {
  const theme = getArchipelagoMissionTheme("living");
  assert.ok(theme, "pacote de missões ausente");
  for (const pool of ["locations", "materials", "objects", "mementos", "clues", "challenges", "phenomena"]) {
    assert.ok(theme.pools[pool].length >= 4 && theme.pools[pool].length <= (pool === "objects" ? 6 : 5), pool);
  }
  assert.equal(theme.map.landmark.name, "Fragmento engolido");

  const offered = new Set();
  for (let index = 0; index < 200; index++) {
    const currentSeed = `living-${index}`;
    const worldDraft = createArchipelagoState(profile, createRng(currentSeed)).getSnapshot();
    const context = createMissionGenerationContext({ currentSeed, profile, worldDraft });
    for (const mission of generateMissionOffers(context).filter(offer => offer.themeId === "living")) {
      if (mission.featured) {
        assert.equal(mission.title, "O Peixe que Engoliu a Tormenta");
        assert.ok(mission.description.startsWith(`Um recife que respira atravessa o arquipélago, mais doente a cada maré. Percorra os oito setores, desça até onde o fragmento foi engolido e arranque-o antes que a Tormenta tome o resto do peixe na Ilha ${mission.destination.floor}.`), mission.description);
        offered.add("featured");
      } else if (mission.category === "specialHunt") {
        assert.equal(mission.title, "Parasita Solto");
        assert.ok(mission.description.startsWith("Rastreie e derrote uma ameaça regional sorteada, com a escolta compatível com o ND da missão."));
        assert.equal(mission.objective.outOfPlace, false, mission.objective.targetId);
        assert.ok(getIslandCreatureIds("living").includes(mission.objective.targetId), mission.objective.targetId);
        assert.ok(createArchipelagoHuntEncounter(mission, profile).items.length > 0, currentSeed);
        offered.add("specialHunt");
      } else if (mission.category === "recovery") {
        assert.equal(mission.title, "A Rede dos Devotos");
        assert.ok(mission.description.startsWith("Recupere a rede sagrada que os pescadores do Oceano lançavam do dorso do peixe e devolva-a aos que ainda resistem."));
        assert.equal(mission.objective.targetName, "a rede sagrada dos devotos do Oceano");
        offered.add("recovery");
      }
    }
  }
  assert.deepEqual(offered, new Set(["featured", "specialHunt", "recovery"]));
});

test("as escoltas das caçadas da Ilha Viva saem do elenco da ilha em 200 sementes", () => {
  const roster = new Set(getIslandCreatureIds("living"));
  let checked = 0;
  for (let index = 0; index < 200; index++) {
    const currentSeed = `living-${index}`;
    const worldDraft = createArchipelagoState(profile, createRng(currentSeed)).getSnapshot();
    const context = createMissionGenerationContext({ currentSeed, profile, worldDraft });
    for (const mission of generateMissionOffers(context).filter(offer => offer.themeId === "living" && offer.category === "specialHunt")) {
      for (const item of createArchipelagoHuntEncounter(mission, profile).items) {
        assert.ok(roster.has(item.creatureId), `${currentSeed}: ${item.creatureId}`);
        checked++;
      }
    }
  }
  assert.ok(checked > 0);
});

test("vencer o guardião da Ilha Viva exibe a narrativa de vitória da prévia", () => {
  const rng = createRng("living-0");
  const state = createArchipelagoState(profile, rng);
  let entry = state.getSnapshot().islands.find(item => item.themeId === "living");
  let seedUsed = "living-0";
  for (let i = 0; i < 100 && !entry; i++) {
    seedUsed = `living-${i}`;
    const r = createRng(seedUsed);
    state.initialize(profile, r, { completedFloors: [21, 22, 23, 24, 25, 26, 27] });
    entry = state.getSnapshot().islands.find(item => item.themeId === "living");
  }
  assert.ok(entry, "alguma seed deve sortear a Ilha Viva");
  state.initialize(profile, createRng(seedUsed), { completedFloors: [21, 22, 23, 24, 25, 26, 27] });
  entry = state.getSnapshot().islands.find(item => item.themeId === "living");
  assert.ok(state.exploreIsland(entry.floor, { mapSeed: seedUsed }));
  for (const objective of entry.objectives) {
    assert.ok(state.resolveObjective(entry.floor, objective.id, "success"), objective.id);
  }
  assert.ok(state.startGuardian(entry.floor));
  assert.ok(state.completeIsland(entry.floor));
  const ending = "Com o fragmento arrancado, o estômago se contrai uma última vez e o peixe cospe o grupo na praia de escamas, junto com cascos, redes e o fragmento. Pelo respiradouro sobe um jato altíssimo. Os devotos que resistiram sobem para o barco, e o peixe afunda devagar, curado, levando o recife de volta ao fundo.";
  const { islands, log } = state.getSnapshot();
  assert.equal(islands.find(item => item.floor === entry.floor).victoryNarrative, ending);
  assert.equal(log[0], `Ilha ${entry.floor} concluída. ${ending}`);
});
