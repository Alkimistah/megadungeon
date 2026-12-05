import assert from "node:assert/strict";
import test from "node:test";
import { readParty, TABLE_IDS } from "../src/party.js";
import { createPlanesState } from "../src/planes/planesState.js";
import { createStandaloneTacticalState, createTacticalEncounterSession } from "../src/tacticalEncounterSession.js";

const place = (index) => ({ id: `party:${index}`, name: "x", side: "ally", kind: "party", x: index, y: 0, width: 1, height: 1 });
const createScene = (places = 4) => ({
  width: 10, height: 6, terrain: Array(60).fill("floor"), features: [], markers: [],
  pieces: Array.from({ length: places }, (_, index) => place(index))
});
const positions = (state) => Object.fromEntries(state.pieces.map(({ character, x, y }) => [character, `${x},${y}`]));

test("mesa: lê a lista nova e a quantidade das sessões antigas", () => {
  assert.deepEqual(TABLE_IDS, ["azul", "cinza", "amarelo", "preto", "verde", "vermelho"]);
  assert.deepEqual(readParty(["verde", "azul"]), ["azul", "verde"]);
  assert.deepEqual(readParty(["verde", "rosa"]), ["verde"]);
  assert.deepEqual(readParty(2), ["azul", "cinza"]);
  assert.deepEqual(readParty(8, TABLE_IDS), TABLE_IDS);
  for (const invalid of [undefined, null, [], ["rosa"], 0, -1, 2.5, "3"]) {
    assert.deepEqual(readParty(invalid), ["azul", "cinza", "amarelo", "preto"], JSON.stringify(invalid));
  }
});

test("mapa: mostra quem está na mesa, com nome e boneco", () => {
  const state = createStandaloneTacticalState(createScene(), ["cinza", "verde"]);
  assert.deepEqual(state.pieces.map(({ name, character }) => [name, character]), [["Cinza", "cinza"], ["Verde", "verde"]]);
  assert.deepEqual(positions(state), { cinza: "0,0", verde: "1,0" });
});

test("mapa: tirar um jogador não mexe na posição dos outros", () => {
  const state = createStandaloneTacticalState(createScene(), ["azul", "cinza", "amarelo"]);
  state.movePiece("party:1", 5, 5);
  state.movePiece("party:2", 7, 3);
  state.setParty(["azul", "amarelo"]);
  assert.deepEqual(positions(state), { azul: "0,0", amarelo: "7,3" });
  state.setParty(["azul", "amarelo", "vermelho"]);
  assert.deepEqual(positions(state), { azul: "0,0", amarelo: "7,3", vermelho: "1,0" }, "quem entra começa no lugar vago");
});

test("mapa: trocar um jogador por outro não herda posição nem remoção", () => {
  const state = createStandaloneTacticalState(createScene(), ["azul", "cinza"]);
  state.movePiece("party:1", 5, 5);
  state.setParty(["azul", "preto"]);
  assert.deepEqual(positions(state), { azul: "0,0", preto: "1,0" });
  state.setParty(["azul", "preto"]);
  assert.deepEqual(positions(state), { azul: "0,0", preto: "1,0" });
  state.removePiece("party:1");
  state.setParty(["azul", "preto"]);
  assert.deepEqual(positions(state), { azul: "0,0" }, "peça removida do mapa continua fora");
  state.setParty(["azul", "verde"]);
  assert.deepEqual(positions(state), { azul: "0,0", verde: "1,0" });
});

test("sessão: o mesmo combate reaberto guarda os lugares", () => {
  const session = createTacticalEncounterSession();
  session.activate("a");
  session.setParty(["cinza", "verde"]);
  session.openMap("a", { scene: createScene() }).movePiece("party:1", 6, 4);
  session.setParty(TABLE_IDS);
  session.setParty(["cinza", "verde"]);
  assert.deepEqual(positions(session.openMap("a", { scene: createScene() })), { cinza: "0,0", verde: "6,4" });
});

test("mapa: seis jogadores cabem mesmo com quatro lugares marcados", () => {
  const { pieces } = createStandaloneTacticalState(createScene(), TABLE_IDS);
  assert.deepEqual(pieces.map(({ character }) => character), TABLE_IDS);
  assert.equal(new Set(pieces.map(({ x, y }) => `${x},${y}`)).size, 6);
});

test("planos: tirar e pôr bonecos na mesa", () => {
  const state = createPlanesState();
  state.initialize({ seed: "GRUPO-1", partySize: 6 });
  state.enterPlane("fogo");
  const ev = state.getSnapshot().events[0];
  const ids = () => state.getSnapshot().characters.map(({ id }) => id);
  const all = ["azul", "cinza", "amarelo", "preto", "verde", "vermelho"];
  const withoutGray = all.filter((id) => id !== "cinza");

  for (const invalid of [[], ["rosa"], ["azul", "azul"], ["azul", "toString"], 4, null, undefined]) {
    assert.equal(state.setParty(invalid), false);
  }
  assert.deepEqual(ids(), all);

  assert.equal(state.send(["cinza", "verde"], ev.id), true);
  assert.equal(state.setParty(withoutGray), true);
  assert.deepEqual(ids(), withoutGray);
  assert.deepEqual(state.getSnapshot().events[0].sent, ["verde"]);

  assert.equal(state.setParty([...withoutGray, "cinza"]), true);
  assert.deepEqual(ids(), all, "volta para o lugar de sempre na fila");
  assert.equal(state.getSnapshot().characters[1].status, "free");
  assert.equal(state.getSnapshot().characters[4].status, "sent", "quem ficou não muda");

  assert.equal(state.startEvent(ev.id), true);
  assert.equal(state.setParty(all.filter((id) => id !== "verde")), false);
  assert.deepEqual(ids(), all);
  assert.equal(state.setParty(withoutGray), true, "quem não está no evento pode sair");
});
