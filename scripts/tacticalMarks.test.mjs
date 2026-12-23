import assert from "node:assert/strict";
import test from "node:test";
import { sanitizeScene } from "../api/src/protocol.js";
import { describeAim, getAim } from "../src/tacticalAim.js";
import { createStandaloneTacticalState, createTacticalEncounterSession } from "../src/tacticalEncounterSession.js";
import { getFlankingSpots, getFlanks } from "../src/tacticalFlanking.js";
import { createPublicIds, readLiveScene, toLiveScene } from "../src/tacticalLiveScene.js";
import { MARKS, canAct, describeSources, getAllMarks, getMarkedSpeed, readMarks } from "../src/tacticalMarks.js";
import { getReachableSquares } from "../src/tacticalMovement.js";
import { isValidPlayerScene, packPlayerScene, toPlayerScene, unpackPlayerScene } from "../src/tacticalShare.js";

const size = { width: 10, height: 6 };
const board = { ...size, terrain: Array(60).fill("floor"), features: [], markers: [], climate: [] };
const ally = (id, x, y, marks) => ({ id, name: id, glyph: "A", side: "ally", kind: "extra", x, y, width: 1, height: 1, ...(marks ? { marks } : {}) });
const enemy = (id, x, y, marks) => ({ ...ally(id, x, y, marks), side: "enemy", kind: "enemy" });
const aim = (attacker, target, others = [], options) => describeAim(getAim(attacker, target, [attacker, target, ...others], board, options), (id) => id);
const values = (rows) => Object.fromEntries(rows.map(({ label, value }) => [label, value]));

test("uma condição traz as outras, com quem as trouxe", () => {
  assert.deepEqual([...getAllMarks({ marks: ["enredado"] })], ["enredado", "lento", "vulneravel"]);
  assert.deepEqual(new Set(getAllMarks({ marks: ["petrificado"] })), new Set(["petrificado", "inconsciente", "indefeso", "desprevenido"]));
  assert.equal(describeSources({ marks: ["enredado", "cego"] }, "lento"), "por enredado e cego");
  assert.equal(describeSources({ marks: ["enredado", "lento"] }, "lento"), "", "marcada à parte, fica quando a outra sai");
  for (const { causes = [] } of Object.values(MARKS)) for (const cause of causes) assert.ok(MARKS[cause], cause);
  assert.deepEqual(readMarks(["caido", "caido", "x", "constructor", 3]), ["caido"]);
  assert.deepEqual(readMarks(null), []);
});

test("quem não pode agir", () => {
  for (const id of ["atordoado", "paralisado", "inconsciente", "petrificado", "pasmo", "surpreendido", "fascinado"]) assert.equal(canAct({ marks: [id] }), false, id);
  for (const id of ["cego", "agarrado", "enredado", "caido", "indefeso"]) assert.equal(canAct({ marks: [id] }), true, id);
  assert.equal(canAct({}), true);
});

test("Defesa: vale o pior, e caído soma", () => {
  const hero = ally("a", 0, 0);
  const defense = (...marks) => values(aim(hero, enemy("e", 4, 0, marks)))["Defesa do alvo"];
  assert.equal(defense("vulneravel"), "–2");
  assert.equal(defense("vulneravel", "desprevenido"), "–5");
  assert.equal(defense("paralisado", "enredado"), "–10");
  assert.equal(defense("caido"), undefined);
  const fallen = values(aim(hero, enemy("e", 4, 0, ["caido", "desprevenido"])));
  assert.equal(fallen["Alvo caído"], "–5 ou +5");
  assert.equal(fallen["Defesa do alvo"], "–5");
  assert.equal(values(aim(hero, enemy("e", 4, 0, ["agarrado"])))["Tiro em alvo agarrado"], "50% no errado");
});

test("ataque: vale o pior; cego erra metade; sem ações não ataca", () => {
  const foe = enemy("e", 4, 0);
  const attack = (...marks) => values(aim(ally("a", 0, 0, marks), foe));
  assert.equal(attack("ofuscado")["Ataque de quem mira"], "–2");
  assert.equal(attack("ofuscado", "abalado", "cego")["Ataque de quem mira"], "–5");
  assert.equal(attack("cego")["Camuflagem total"], "50% de falha");
  assert.equal(attack("caido")["Quem ataca está caído"], "–5 no ataque");
  assert.deepEqual(attack("atordoado"), { "Quem ataca não age": "sem ataque" });
  assert.deepEqual(attack(), { Distância: "6 m" });
});

test("quem não pode agir não prende o alvo nem flanqueia", () => {
  const foe = enemy("e", 4, 2);
  const near = (marks) => values(aim(ally("a", 0, 2), foe, [ally("b", 5, 2, marks)]))["Alvo em corpo a corpo"];
  assert.equal(near(), "–5 no ataque");
  assert.equal(near(["caido"]), "–5 no ataque");
  assert.equal(near(["inconsciente"]), undefined);
  const flanks = (marks) => getFlanks([ally("a", 3, 2), ally("b", 5, 2, marks), foe], board).length;
  assert.deepEqual([flanks(), flanks(["caido"]), flanks(["paralisado"])], [1, 1, 0]);
  assert.ok(getFlankingSpots("a", [ally("a", 0, 0), ally("b", 5, 2), foe], board).length);
  assert.equal(getFlankingSpots("a", [ally("a", 0, 0), ally("b", 5, 2, ["pasmo"]), foe], board).length, 0);
  assert.equal(getFlankingSpots("a", [ally("a", 0, 0, ["pasmo"]), ally("b", 5, 2), foe], board).length, 0);
});

test("deslocamento com as marcas", () => {
  const speed = (...marks) => getMarkedSpeed({ marks }, 9).meters;
  assert.deepEqual([speed(), speed("lento"), speed("imovel"), speed("caido"), speed("sobrecarregado"), speed("agarrado"), speed("atordoado")], [9, 4.5, 0, 1.5, 6, 0, 0]);
  assert.equal(getMarkedSpeed({ marks: ["lento"] }, 15).meters, 7.5);
  assert.equal(getMarkedSpeed({ marks: ["lento"] }, 3).meters, 1.5);
  assert.equal(getMarkedSpeed({ marks: ["enredado"] }, 9).reason, "Lento por enredado: metade.");
  assert.equal(getMarkedSpeed({}, 9).reason, "");
});

test("o Mover passa por inimigo caído ou indefeso, como terreno difícil, sem parar nele", () => {
  const corridor = { ...size, height: 1, terrain: Array(10).fill("floor") };
  const reach = (marks) => getReachableSquares(corridor, [ally("a", 0, 0), enemy("e", 2, 0, marks)], "a", { type: "normal", meters: 9 });
  assert.equal(reach().has(3), false);
  for (const marks of [["caido"], ["indefeso"], ["inconsciente"]]) {
    assert.equal(reach(marks).get(3), 4);
    assert.equal(reach(marks).has(2), false);
  }
  assert.equal(reach(["agarrado"]).has(3), false);
});

test("as marcas ficam com a peça, saem com ela e voltam ao recarregar", () => {
  const pieces = [{ id: "party:0", name: "P", side: "ally", kind: "party", x: 0, y: 0, width: 1, height: 1 }, enemy("e", 4, 2)];
  const map = { ...size, scene: { ...board, pieces } };
  let stored = null;
  const storage = { load: () => stored && JSON.parse(stored), save: (key, signature, data) => { stored = JSON.stringify(data); }, clear: () => { stored = null; } };
  const open = () => { const session = createTacticalEncounterSession(storage); session.setParty(["azul"]); return session.openMap("k", map); };
  const marksOf = (state) => state.pieces.map(({ marks }) => marks ?? null);

  const state = open();
  const extra = state.addPiece({ name: "Lobo", size: "Médio", side: "ally" });
  assert.equal(state.exportCombat().marks.length, 0);
  state.setPieceMarks("party:0", ["enredado", "x"]);
  state.setPieceMarks("e", ["caido"]);
  state.setPieceMarks(extra.id, ["cego"]);
  state.movePiece("e", 5, 2);
  assert.deepEqual(marksOf(state), [["enredado"], ["caido"], ["cego"]]);
  assert.deepEqual(marksOf(open()), [["enredado"], ["caido"], ["cego"]]);

  state.setPieceMarks("e", []);
  assert.equal("marks" in state.pieces[1], false);
  state.removePiece(extra.id);
  state.setParty(["vermelho"]);
  assert.deepEqual(marksOf(state), [null, null], "a marca é do personagem, não do lugar");
  state.setParty(["azul"]);
  assert.deepEqual(marksOf(state), [null, null]);
});

test("só marcar já conta como mexer no mapa", () => {
  const state = createStandaloneTacticalState({ ...board, pieces: [enemy("e", 4, 2)] });
  assert.equal(state.exportCombat(), null);
  state.setPieceMarks("e", ["caido"]);
  assert.deepEqual(state.exportCombat().marks, [["e", ["caido"]]]);
});

test("QR: as marcas vão com as peças, e a do inimigo escondido não", async () => {
  const pieces = [ally("a", 0, 0, ["cego"]), enemy("e", 4, 2, ["caido"]), enemy("h", 7, 2, ["agarrado"])];
  const map = { ...size, scene: { ...board, markers: [{ type: "hidden", pieceId: "h" }], pieces } };
  const scene = toPlayerScene(map, pieces);
  assert.deepEqual(scene.pieces.map(({ marks }) => marks), [["cego"], ["caido"]]);
  assert.ok(!JSON.stringify(scene).includes("agarrado"));
  const received = await unpackPlayerScene(await packPlayerScene(scene));
  assert.deepEqual(createStandaloneTacticalState(received).pieces.slice(-2).map(({ marks }) => marks), [["cego"], ["caido"]]);
  for (const marks of [["x"], ["caido", "caido"], "caido", ["constructor"]]) {
    assert.equal(isValidPlayerScene({ ...scene, pieces: [{ ...scene.pieces[0], marks }] }), false, JSON.stringify(marks));
  }
});

test("ao vivo: a API deixa passar, e a marca de quem está no escuro não sai", () => {
  const pieces = [ally("a", 0, 0, ["cego"]), enemy("e", 1, 0, ["caido"]), enemy("f", 9, 5, ["agarrado"])];
  const map = { ...size, theme: "trevas", scene: { ...board, pieces } };
  const scene = toLiveScene(map, pieces, { sight: 2, publicIds: createPublicIds() });
  assert.ok(!JSON.stringify(scene).includes("agarrado"));
  const sent = sanitizeScene(JSON.parse(JSON.stringify(scene)));
  assert.deepEqual(sent.pieces.map(({ marks }) => marks), [["cego"], ["caido"]]);
  assert.deepEqual(readLiveScene(sent).scene.pieces.map(({ marks }) => marks), [["cego"], ["caido"]]);
  for (const marks of ["caido", [3], ["<b>"], Array(41).fill("caido")]) {
    assert.equal(sanitizeScene({ ...sent, pieces: [{ ...sent.pieces[0], marks }] }), null, JSON.stringify(marks));
  }
});
