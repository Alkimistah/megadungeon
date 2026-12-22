import assert from "node:assert/strict";
import test from "node:test";
import { sanitizeScene } from "../api/src/protocol.js";
import { DARK_PLACE_NAMES, createDarkTacticalMap } from "../src/planes/darkMaps.js";
import { createStandaloneTacticalState } from "../src/tacticalEncounterSession.js";
import { buildLiveLink, readLiveCode } from "../src/tacticalLiveClient.js";
import { createLivePlayerState } from "../src/tacticalLivePlayer.js";
import { createPublicIds, readLiveScene, toLiveScene } from "../src/tacticalLiveScene.js";
import { getPlayerSight, getSeenCells } from "../src/tacticalSight.js";

const piece = (id, side, x, y, kind = side === "ally" ? "party" : "enemy") => ({ id, name: id, side, kind, x, y, width: 1, height: 1 });
const mapOf = (pieces, changes = {}) => ({
  terrain: { name: "Sala", effect: "", features: [] },
  scene: { width: 10, height: 4, terrain: Array(40).fill("floor"), features: [], markers: [], climate: [], pieces, ...changes }
});
const live = (map, pieces, options) => toLiveScene(map, pieces, { sight: 0, publicIds: createPublicIds(), ...options });
// O caminho inteiro: tela do mestre, JSON, API e tela do jogador.
const travel = (scene) => readLiveScene(sanitizeScene(JSON.parse(JSON.stringify(scene))));

test("no escuro, nada fora da visão sai da tela do mestre", () => {
  const map = mapOf([], {
    terrain: Array(40).fill("floor").with(9, "lava"),
    features: [{ type: "web", indices: [0, 8] }, { type: "wind", indices: [18] }],
    markers: [{ type: "objective", indices: [9], label: "Cofre" }, { type: "hidden", pieceId: "tocaia" }]
  });
  const pieces = [
    piece("azul", "ally", 1, 1), { ...piece("Vampiro perto", "enemy", 2, 1), creatureId: "vampiro" }, piece("Vampiro longe", "enemy", 8, 1),
    piece("Lobo posto pelo mestre", "enemy", 7, 1, "extra"), piece("tocaia", "enemy", 1, 2)
  ];
  const scene = live(map, pieces, { sight: 2 });
  assert.deepEqual(scene.pieces.map(({ name }) => name), ["azul", "Inimigo 1"]);
  assert.deepEqual(scene.features, [{ type: "web", indices: [0] }]);
  assert.deepEqual(scene.markers, []);
  assert.ok(!/vampiro|lobo|tocaia|lava|Cofre/i.test(JSON.stringify(scene)));
  const seen = getSeenCells(pieces, map.scene, 2);
  scene.terrain.forEach((cell, index) => assert.equal(cell !== null, seen.has(index)));
  assert.equal(live(map, pieces).pieces.length, 4, "com o mapa inteiro à vista, só a tocaia fica de fora");
});

test("o número do inimigo segue a ordem em que aparece e não muda", () => {
  const publicIds = createPublicIds();
  const map = mapOf([]);
  const foes = [piece("a", "enemy", 9, 0), piece("b", "enemy", 2, 0), piece("c", "enemy", 9, 3, "boss")];
  const names = (x) => live(map, [piece("azul", "ally", x, 0), ...foes], { sight: 2, publicIds }).pieces.slice(1).map(({ name }) => name);
  assert.deepEqual(names(1), ["Inimigo 1"]);
  assert.deepEqual(names(8), ["Inimigo 2"]);
  assert.deepEqual(names(1), ["Inimigo 1"]);
  assert.equal(publicIds.findPieceId("enemy-2"), "a");
  assert.equal(publicIds.findPieceId("boss-1"), null);
});

test("o objetivo preso a uma peça acompanha o nome público dela", () => {
  const map = mapOf([], { markers: [{ type: "objective", pieceId: "alvo" }] });
  const scene = live(map, [piece("outro", "enemy", 5, 0), piece("alvo", "enemy", 6, 0)]);
  assert.deepEqual(scene.markers.map(({ pieceId }) => pieceId), ["enemy-2"]);
});

test("todo mapa das Trevas atravessa a API e abre na tela do jogador", () => {
  for (const title of DARK_PLACE_NAMES) {
    const event = { kind: "combat", title, id: "floor-31-combat-1", node: { resolvedEncounter: { items: [{ kind: "creature", creatureId: "mastim-das-sombras", quantity: 2 }] } } };
    const map = createDarkTacticalMap(event, { floor: 31, pressure: 0, seed: "vivo" });
    const state = createStandaloneTacticalState(map.scene, 4);
    for (const sight of [getPlayerSight(map), 1, 0]) {
      const scene = live(map, state.pieces, { sight });
      const received = travel(scene);
      assert.ok(received, `${title}, visão ${sight}`);
      assert.deepEqual(received.scene.pieces, scene.pieces, title);
      assert.equal(received.unseenCells.size > 0, sight > 0, title);
    }
  }
});

test("a tela do jogador recusa cena que o app não conhece", () => {
  const scene = live(mapOf([]), [piece("azul", "ally", 1, 1)]);
  assert.ok(readLiveScene(scene));
  assert.equal(readLiveScene({ ...scene, v: 2 }), null);
  assert.equal(readLiveScene({ ...scene, terrain: scene.terrain.with(0, "novidade") }), null);
  assert.equal(readLiveScene(null), null);
});

function createPlayer({ online = true, confirmLimit = 20 } = {}) {
  const map = mapOf([]);
  const pieces = [piece("azul", "ally", 1, 1), piece("verde", "ally", 1, 2), piece("orc", "enemy", 8, 1)];
  const publicIds = createPublicIds();
  const sceneAt = (changes = {}) => travel(live(map, pieces.map((item) => ({ ...item, ...changes[item.id] })), { publicIds }));
  const sent = [];
  const returned = [];
  const { state } = createLivePlayerState(sceneAt(), {
    send: (message) => online && Boolean(sent.push(message)), onReturn: (reason) => returned.push(reason), confirmLimit
  });
  const at = (id) => state.pieces.filter((item) => item.id === id).map(({ x, y }) => [x, y])[0];
  return { state, sceneAt, sent, returned, at };
}

test("o jogador move a peça na hora, e a cena do mestre confirma", () => {
  const { state, sceneAt, sent, at } = createPlayer();
  state.selectPiece("ally-1");
  state.movePiece("ally-1", 3, 1);
  assert.deepEqual(sent.map(({ type, pieceId, x, y }) => [type, pieceId, x, y]), [["move", "ally-1", 3, 1]]);
  state.receive(sceneAt({ verde: { x: 0 } }), []);
  assert.deepEqual([at("ally-1"), at("ally-2")], [[3, 1], [0, 2]], "outra cena não desfaz o que espera resposta");
  state.receive(sceneAt({ azul: { x: 3 }, verde: { x: 0 } }), [sent[0].requestId]);
  assert.deepEqual(at("ally-1"), [3, 1]);
  assert.equal(state.movementSquares, 2, "o trecho conta uma vez só");
  state.movePiece("enemy-1", 5, 1);
  assert.deepEqual([at("enemy-1"), sent.length], [[8, 1], 1], "inimigo não se move");
});

test("em conflito, vale a posição do mestre", () => {
  const { state, sceneAt, sent, at } = createPlayer();
  state.movePiece("ally-1", 3, 1);
  state.receive(sceneAt({ azul: { x: 6 } }), [sent[0].requestId]);
  assert.deepEqual(at("ally-1"), [6, 1]);
});

test("sem conexão, recusada ou sem resposta, a peça volta", async () => {
  const offline = createPlayer({ online: false });
  offline.state.movePiece("ally-1", 3, 1);
  assert.deepEqual([offline.at("ally-1"), offline.returned.length], [[1, 1], 1]);

  const refused = createPlayer();
  refused.state.movePiece("ally-1", 3, 1);
  refused.state.reject(refused.sent[0].requestId, "motivo");
  assert.deepEqual([refused.at("ally-1"), refused.returned], [[1, 1], ["motivo"]]);

  const silent = createPlayer();
  silent.state.movePiece("ally-1", 3, 1);
  await new Promise((resolve) => setTimeout(resolve, 60));
  assert.deepEqual([silent.at("ally-1"), silent.returned.length], [[1, 1], 1]);
});

test("o link e o código digitado levam à mesma sala", () => {
  const link = buildLiveLink("ABCDEFGHJK", { origin: "https://x", pathname: "/megadungeon/" });
  assert.equal(link, "https://x/megadungeon/#aovivo=ABCDEFGHJK");
  for (const text of [link, "#aovivo=ABCDEFGHJK", " abcdefghjk "]) assert.equal(readLiveCode(text), "ABCDEFGHJK");
  for (const text of ["", null, "ABC", "https://x/#mapa=ABCDEFGHJK", "ABCDEFGHJK0"]) assert.equal(readLiveCode(text), null);
});
