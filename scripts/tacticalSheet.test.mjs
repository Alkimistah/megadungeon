import assert from "node:assert/strict";
import test from "node:test";
import { sanitizeScene } from "../api/src/protocol.js";
import { calculateCreatureDamage } from "../src/creatureDefenses.js";
import { getCreatureById } from "../src/creatureCatalog/index.js";
import { createMapHealth, notifyCreatureHealth } from "../src/encounterCreatureHealthMap.js";
import { withCreaturesHealthChange } from "../src/encounterCreatureHealth.js";
import { describeAim, getAim } from "../src/tacticalAim.js";
import { createTacticalEncounterSession } from "../src/tacticalEncounterSession.js";
import { getFlankingSpots, getFlanks } from "../src/tacticalFlanking.js";
import { createPublicIds, readLiveScene, toLiveScene } from "../src/tacticalLiveScene.js";
import { canAct, getMarkedSpeed } from "../src/tacticalMarks.js";
import { getReachableSquares } from "../src/tacticalMovement.js";
import { packPlayerScene, toPlayerScene, unpackPlayerScene } from "../src/tacticalShare.js";

const size = { width: 12, height: 8 };
const LOBO = "creature:1:lobo:0";
const OGRO = "creature:0:ogro:0";
const foe = (id, name, x, y, side = 1) => ({ id, creatureId: name, name, side: "enemy", kind: "enemy", x, y, width: side, height: side });
const hero = (index, x, y) => ({ id: `party:${index}`, name: `Personagem ${index + 1}`, side: "ally", kind: "party", x, y, width: 1, height: 1 });
const launch = (amount, typeId = "", extra = {}) => ({ amount, typeId, magical: false, target: "body", ...extra });

function open({ canEdit = true } = {}) {
  const node = { resolvedEncounter: { items: [
    { kind: "creature", creatureId: "ogro", name: "Ogro", quantity: 1, challengeLabel: "4" },
    { kind: "creature", creatureId: "lobo", name: "Lobo", quantity: 2, challengeLabel: "1/2" }
  ] } };
  const scene = {
    ...size, terrain: Array(96).fill("floor"), features: [], markers: [], climate: [],
    pieces: [hero(0, 3, 3), hero(1, 5, 3), hero(2, 0, 0), hero(3, 0, 1), foe(OGRO, "ogro", 8, 1, 2), foe(LOBO, "lobo", 4, 3), foe("creature:1:lobo:1", "lobo", 4, 6)]
  };
  const calls = [];
  const health = createMapHealth(node, canEdit ? () => calls.push(node.resolvedEncounter) : null);
  const session = createTacticalEncounterSession();
  const map = { ...size, scene };
  return { node, map, scene, calls, health, session, state: session.openMap("x", map, health) };
}
const find = (state, id) => state.pieces.find((piece) => piece.id === id);

test("a ficha lê a criatura e lança os PV do encontro", () => {
  const { node, health, calls } = open();
  const sheet = health.getSheet(OGRO);
  assert.equal(sheet.challenge, "4");
  assert.deepEqual(sheet.health, { current: 130, max: 130 });
  assert.deepEqual(sheet.stats, [["Defesa", 23], ["Fort", "+16"], ["Ref", "+10"], ["Von", "0"]]);
  assert.deepEqual(sheet.lines[0], ["Corpo a Corpo", "Tacape +16 (1d12+18)."]);
  assert.equal(health.apply(OGRO, "damage", launch(30, "fire")), -30);
  assert.equal(health.apply(OGRO, "half", launch(15)), -7);
  assert.equal(node.resolvedEncounter.items[0].unitDamage[0], 37);
  assert.equal(health.apply(OGRO, "heal", launch(500)), 37, "a cura para no máximo");
  assert.equal(calls.length, 3, "cada lançamento salva e redesenha");
  assert.deepEqual(health.undo(), [OGRO]);
  assert.equal(health.getHealth(OGRO).current, 93);
  assert.equal(health.canUndo, false);
  assert.deepEqual(health.undo(), []);
  for (const id of ["party:0", "extra:1", "mirage:0", "creature:7:x:0"]) {
    assert.equal(health.getSheet(id), null, id);
    assert.equal(health.getHealth(id), null, id);
  }
  assert.equal(health.apply(OGRO, "damage", launch(0)), null);
});

test("encontro resolvido é só leitura, e encontro sem criaturas não tem ficha", () => {
  const { health, node } = open({ canEdit: false });
  assert.equal(health.canEdit, false);
  assert.equal(health.apply(OGRO, "damage", launch(30)), null);
  assert.equal(node.resolvedEncounter.items[0].unitDamage, undefined);
  assert.equal(createMapHealth({ resolvedEncounter: { items: [] } }), null);
  assert.equal(createMapHealth(undefined), null);
});

test("Quimera: corpo, fraqueza da cabeça, metade, cura e desfazer", () => {
  const node = {
    chimeraHeads: [{ name: "Leão", weakness: "slashing" }, { name: "Dragão", weakness: "cold" }],
    resolvedEncounter: { items: [{ kind: "creature", creatureId: "quimera", name: "Quimera", quantity: 1, challengeLabel: "8" }] }
  };
  const health = createMapHealth(node, () => {});
  const id = "creature:0:quimera:0";
  const sheet = health.getSheet(id);
  assert.deepEqual(sheet.targets, [["0", "Leão"], ["1", "Dragão"]]);
  assert.match(sheet.abilities.find(([name]) => name === "Leão")[1], /^Fraqueza: Corte\./);
  assert.deepEqual(health.preview(id, launch(20, "slashing")), { full: 15, half: 5, reasons: ["RD 5"], review: false });
  assert.equal(health.apply(id, "damage", launch(20, "slashing")), -15);
  assert.equal(health.apply(id, "damage", launch(20, "slashing", { target: "0" })), -20);
  assert.equal(node.resolvedEncounter.chimera.stuns["Leão"], "stunned");
  assert.deepEqual(health.undo(), [id]);
  assert.equal(node.resolvedEncounter.chimera.stuns["Leão"], undefined, "desfazer tira o atordoamento");
  assert.equal(health.apply(id, "heal", launch(5)), 5);
  assert.equal(health.apply(id, "damage", launch(20)), 0, "sem tipo, a Quimera não perde PV");
});

test("com 0 PV a peça cai, e curar a traz de volta, por qualquer caminho", () => {
  const { node, map, health, session, state } = open();
  let notices = 0;
  state.subscribe(() => { notices += 1; });
  health.apply(LOBO, "damage", launch(14));
  assert.equal(find(state, LOBO).down, true);
  assert.equal(notices, 1);
  assert.equal(state.pieces.length, 7, "não some");
  health.undo();
  assert.equal(find(state, LOBO).down, undefined);
  // Lançado na página do encontro, com o mapa fechado.
  node.resolvedEncounter = withCreaturesHealthChange(node.resolvedEncounter, [{ itemIndex: 1, unitIndex: 1, damage: 99 }]);
  notifyCreatureHealth(node);
  assert.equal(find(state, "creature:1:lobo:1").down, true);
  // Reabrir o mapa do mesmo encontro não solta a ligação nem repete avisos.
  assert.equal(session.openMap("x", map, createMapHealth(node, () => {})), state);
  notices = 0;
  health.apply("creature:1:lobo:1", "heal", launch(1));
  assert.equal(notices, 1);
  assert.equal(find(state, "creature:1:lobo:1").down, undefined);
});

test("quem caiu sai do flanqueamento, da cobertura, do corpo a corpo e da passagem", () => {
  const { map, health, state, scene } = open();
  assert.equal(getFlanks(state.pieces, scene).length, 1);
  const reach = () => getReachableSquares(scene, state.pieces, "party:0", { type: "normal", meters: 9 });
  const onLobo = 3 * size.width + 4;
  assert.equal(reach().has(onLobo), false);
  health.apply(LOBO, "damage", launch(14));
  assert.deepEqual(getFlanks(state.pieces, scene), []);
  assert.deepEqual(getFlankingSpots("party:2", state.pieces, scene).filter(([x, y]) => Math.abs(x - 4) < 2 && Math.abs(y - 3) < 2), []);
  assert.equal(reach().get(onLobo), 1, "nem é terreno difícil");
  assert.equal(canAct(find(state, LOBO)), false);
  assert.equal(getMarkedSpeed(find(state, LOBO), 9).meters, 0);

  const piece = (id, side, x, extra = {}) => ({ id, name: id, side, kind: "enemy", x, y: 0, width: 1, height: 1, ...extra });
  const board = { ...size, terrain: scene.terrain, features: [] };
  const rows = (down) => {
    const [a, b, big] = [piece("a", "ally", 0), piece("b", "enemy", 9), piece("c", "enemy", 4, { width: 2, height: 2, down })];
    return describeAim(getAim(a, b, [a, b, big], board), (id) => id).map(({ label }) => label);
  };
  assert.ok(rows(undefined).includes("Cobertura leve"));
  assert.ok(!rows(true).includes("Cobertura leve"));
  const engaged = (down) => {
    const [a, b, c] = [piece("a", "ally", 0), piece("b", "enemy", 9), piece("c", "ally", 10, { down })];
    return getAim(a, b, [a, b, c], board).engagedByIds;
  };
  assert.deepEqual(engaged(undefined), ["c"]);
  assert.deepEqual(engaged(true), []);
  assert.ok(map);
});

test("os jogadores recebem só que o inimigo caiu, no QR, no ao vivo e pela API", async () => {
  const { map, health, state } = open();
  health.apply(LOBO, "damage", launch(14));
  health.apply(OGRO, "damage", launch(50));
  const shared = toPlayerScene(map, state.pieces);
  assert.deepEqual(shared.pieces.filter(({ down }) => down).map(({ glyph }) => glyph), ["I2"]);
  assert.doesNotMatch(JSON.stringify(shared.pieces), /80|130|hitPoints|health|unitDamage/);
  const received = await unpackPlayerScene(await packPlayerScene(shared));
  assert.equal(received.pieces.filter(({ down }) => down).length, 1);
  const live = sanitizeScene(toLiveScene(map, state.pieces, { sight: 0, publicIds: createPublicIds() }));
  assert.equal(readLiveScene(live).scene.pieces.filter(({ down }) => down).length, 1);
  live.pieces[0].down = "x";
  assert.equal(sanitizeScene(live), null);
  assert.equal(readLiveScene({ ...live }), null);
  // O mapa recebido pelos jogadores não tem os PV, e quem caiu continua caído.
  const player = createTacticalEncounterSession().openMap("p", { ...size, scene: received });
  assert.equal(player.health, null);
  assert.equal(player.pieces.filter(({ down }) => down).length, 1);
});

test("desfazer movimento volta um passo por vez, até o começo", () => {
  const { state, map, session } = open();
  assert.equal(state.canUndoMove, false);
  state.selectPiece("party:0");
  state.movePiece("party:0", 3, 5);
  state.movePiece("party:0", 1, 5);
  assert.equal(state.movementSquares, 4);
  state.undoMove();
  assert.deepEqual([find(state, "party:0").x, find(state, "party:0").y, state.movementSquares], [3, 5, 2]);
  state.selectPiece(LOBO);
  state.undoMove();
  assert.deepEqual([find(state, "party:0").x, find(state, "party:0").y, state.selectedId, state.movementSquares], [3, 3, "party:0", 0]);
  assert.equal(state.canUndoMove, false);
  assert.equal(state.exportCombat(), null, "voltou a ser um mapa sem mudança");
  // Peça retirada não volta; o mapa gerado de novo esquece os movimentos.
  state.movePiece(OGRO, 9, 4);
  state.movePiece(LOBO, 4, 4);
  state.removePiece(LOBO);
  state.undoMove();
  assert.deepEqual([find(state, OGRO).x, find(state, LOBO)], [8, undefined]);
  state.movePiece(OGRO, 9, 4);
  const other = { ...map, scene: { ...map.scene, terrain: map.scene.terrain.with(0, "wall") } };
  session.openMap("x", other, null);
  assert.equal(state.canUndoMove, false);
});

test("habilidade que corta o dano à metade pede para conferir a ficha", () => {
  const review = (id, typeId) => calculateCreatureDamage(getCreatureById(id), { amount: 10, typeId }).review;
  assert.equal(review("ogro", "slashing"), true);
  assert.equal(review("ogro", "fire"), false);
  assert.equal(review("kobold-bruto", "fire"), true);
  assert.equal(review("lobo", "slashing"), false);
});
