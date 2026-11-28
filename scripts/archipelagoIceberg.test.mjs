import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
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
const names = ["Paredão da Chegada", "Grande Lago Congelado", "Floresta de Gelo", "Torre de Nor",
  "Acampamento da Manada", "Altar do Tributo", "Minas de Gelo Eterno", "Catedral de Gelo"];
const titles = [
  ["Firmar a âncora", "Escalar o paredão", "Abrir a via de escalada"],
  ["Cruzar o gelo fino", "Defender o buraco de pesca", "Ler o gelo"],
  ["Romper o cerco", "Libertar o explorador", "Seguir a trilha dos troncos"],
  ["Apagar a forja", "Cruzar o desfiladeiro", "Decifrar as notas de Nor"],
  ["Derrubar o totem", "Romper o círculo de tendas", "Atravessar o acampamento"],
  ["Retirar a oferenda", "Apagar os braseiros", "Desfazer o tributo"],
  ["Selar o veio", "Proteger o carrinho", "Extrair sem rachar"],
  ["Silenciar os sinos", "Fechar a passagem", "Descer pela nave"]
];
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

test("a Ilha Iceberg tem 8 setores com 2 combates ND 8 e 1 teste, com os textos da prévia", () => {
  for (const [sector, direction] of directions.entries()) {
    const types = [];
    for (let variant = 0; variant < 3; variant += 1) {
      const objective = createIslandSector(island, sector, variant, 28);
      assert.equal(objective.direction, direction);
      assert.equal(objective.name, names[sector]);
      assert.equal(objective.title, titles[sector][variant]);
      types.push(objective.type);
      if (objective.type === "combate") assert.equal(objective.challenge, 8);
    }
    assert.deepEqual(types.map(type => type === "combate"), [true, true, false], direction);
  }
  assert.match(createIslandSector(island, 3, 1, 28).description, /Atletismo CD 10 com 6m de corrida/);
  assert.match(createIslandSector(island, 0, 1, 28).description, /Atletismo CD 20/);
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
