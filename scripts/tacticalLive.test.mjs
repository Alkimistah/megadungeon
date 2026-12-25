import assert from "node:assert/strict";
import test from "node:test";
import { sanitizeAreaRequest, sanitizeScene } from "../api/src/protocol.js";
import { DARK_PLACE_NAMES, createDarkTacticalMap } from "../src/planes/darkMaps.js";
import { createArea, getAreaCells } from "../src/tacticalAreas.js";
import { createStandaloneTacticalState } from "../src/tacticalEncounterSession.js";
import { getFlanks } from "../src/tacticalFlanking.js";
import { buildLiveLink, readLiveCode } from "../src/tacticalLiveClient.js";
import { createLivePlayerState } from "../src/tacticalLivePlayer.js";
import { createPublicIds, readLiveScene, toLiveScene } from "../src/tacticalLiveScene.js";
import { toPlayerScene } from "../src/tacticalShare.js";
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

const areaOf = (shape, pieces, changes) => ({ ...createArea(shape, { pieces }), id: "area:1", ...changes });

test("a área fixada sai com a cor e o nome automático, cortada no que o grupo vê", () => {
  const map = mapOf([]);
  const pieces = [piece("azul", "ally", 1, 1), piece("Vampiro longe", "enemy", 8, 1)];
  const areas = [
    areaOf("square", pieces, { x: 4, y: 1, color: 4, name: "Armadilha do vampiro" }),
    areaOf("square", pieces, { x: 8, y: 1, size: 1.5 })
  ];
  const whole = live(map, pieces, { areas }).areas;
  assert.deepEqual(whole.map(({ label, color, indices }) => [label, color, indices.length]), [["Quadrado de 6 m", 4, 12], ["Quadrado de 1,5 m", 0, 1]]);

  const dark = live(map, pieces, { areas, sight: 2 });
  const seen = getSeenCells(pieces, map.scene, 2);
  assert.equal(dark.areas.length, 1, "a área toda no escuro não sai");
  assert.ok(dark.areas[0].indices.length > 0 && dark.areas[0].indices.length < 12);
  assert.ok(dark.areas[0].indices.every((index) => seen.has(index)));
  assert.ok(!/vampiro|ownerId|anchor/i.test(JSON.stringify([whole, dark])));
  assert.deepEqual(travel(dark).areas, dark.areas);
});

test("a emanação de quem os jogadores não veem não sai", () => {
  const map = mapOf([], { markers: [{ type: "hidden", pieceId: "tocaia" }] });
  const pieces = [piece("azul", "ally", 1, 1), piece("orc", "enemy", 5, 1), piece("tocaia", "enemy", 3, 3)];
  const count = (ownerId, sight) => live(map, pieces, { sight, areas: [areaOf("emanation", pieces, { ownerId, size: 6 })] }).areas.length;
  assert.deepEqual([count("azul", 2), count("orc", 2), count("orc", 0), count("tocaia", 0)], [1, 0, 1, 0]);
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

test("na neblina, o terreno atravessa a API, mas não o que ela encobre", () => {
  const map = mapOf([], {
    terrain: Array(40).fill("floor").with(9, "wall"), climate: [{ name: "Bruma cerrada", rule: "Neblina", effect: "" }],
    markers: [{ type: "objective", indices: [9], label: "Cofre" }]
  });
  const pieces = [piece("azul", "ally", 1, 1), piece("Vampiro longe", "enemy", 8, 1)];
  const areas = [areaOf("square", pieces, { x: 8, y: 1, size: 1.5 })];
  for (const sight of [1, 2]) {
    const scene = live(map, pieces, { sight, areas });
    assert.equal(scene.terrain[9], "wall");
    assert.deepEqual([scene.pieces.length, scene.markers, scene.areas], [1, [], []]);
    const received = travel(scene);
    const seen = getSeenCells(pieces, map.scene, sight);
    assert.equal(received.mist, true);
    assert.deepEqual([...received.unseenCells], [...Array(40).keys()].filter((index) => !seen.has(index)));
  }
  const dark = travel(live({ ...map, theme: "trevas" }, pieces, { sight: 2 }));
  assert.deepEqual([dark.mist, dark.scene.terrain[9]], [false, "floor"]);
  assert.equal(travel(live(map, pieces)).mist, false, "com o mapa inteiro à vista não há véu");
});

test("a tela do jogador recusa cena que o app não conhece", () => {
  const scene = live(mapOf([]), [piece("azul", "ally", 1, 1)]);
  assert.ok(readLiveScene(scene));
  assert.equal(readLiveScene({ ...scene, v: 2 }), null);
  assert.equal(readLiveScene({ ...scene, terrain: scene.terrain.with(0, "novidade") }), null);
  assert.equal(readLiveScene(null), null);
  assert.deepEqual(readLiveScene({ ...scene, areas: undefined }).areas, [], "a API anterior às áreas as descarta");
  for (const areas of ["x", [null], [{ label: "x", color: 0, indices: [40] }], [{ label: "x", color: -1, indices: [0] }]]) {
    assert.equal(readLiveScene({ ...scene, areas }), null, JSON.stringify(areas));
  }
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

test("a área fixada por um jogador aparece na hora, vai ao mestre e volta para todos", async () => {
  const { state, sceneAt, sent, returned } = createPlayer();
  state.saveArea(createArea("cone", { pieces: state.pieces, selectedId: "ally-1", color: 4 }));
  const [request] = sent;
  assert.deepEqual([request.type, request.areaId, request.area.ownerId, request.area.anchor.x], ["area", state.areas[0].id, "ally-1", 1]);
  assert.deepEqual(sanitizeAreaRequest(request, sceneAt().scene), { areaId: request.areaId, area: request.area, requestId: request.requestId });
  state.receive(sceneAt(), []);
  assert.equal(state.areas.length, 1, "outra cena não desfaz o que espera resposta");

  const map = mapOf([]);
  const mestre = createStandaloneTacticalState({ ...map.scene, pieces: [piece("azul", "ally", 1, 1, "extra")] }, []);
  mestre.putArea({ ...request.area, ownerId: "azul", name: "Nome do mestre", playerName: "Leque", fromPlayers: true });
  const shared = [{ label: "Cone de 9 m", color: 1, indices: [3, 4] }];
  const next = travel(live(map, [piece("azul", "ally", 1, 1)], { sight: 2, areas: mestre.areas }));
  state.receive({ ...next, areas: shared }, [request.requestId]);
  assert.deepEqual([state.sharedAreas, state.areas], [shared, [{ ...request.area, name: "Leque" }]]);
  assert.ok(getAreaCells(state.areas[0], state.pieces, map.scene).some((index) => next.unseenCells.has(index)), "inteira, mesmo no escuro");

  state.recolorArea(request.areaId, 2);
  assert.deepEqual([state.areas[0].color, sent[1].area.anchor], [2, request.area.anchor]);
  state.removeArea(request.areaId);
  assert.deepEqual([state.areas, sent[2].area], [[], null]);
  await new Promise((resolve) => setTimeout(resolve, 60));
  assert.deepEqual([state.areas.length, returned.length], [1, 1], "sem resposta, volta ao que era");
  state.dispose();
});

test("a área de jogador não mostra onde está um inimigo escondido", () => {
  const map = mapOf([]);
  const pieces = [piece("azul", "ally", 1, 1, "extra"), piece("orc", "enemy", 6, 1, "extra")];
  const mestre = createStandaloneTacticalState({ ...map.scene, pieces }, []);
  const made = (shape, ownerId) => ({ ...areaOf(shape, pieces, { ownerId }), fromPlayers: true, playerName: "" });
  const published = (sight) => live(map, pieces, { sight, areas: mestre.areas });
  mestre.putArea(made("emanation", "orc"));
  assert.deepEqual([published(2).playerAreas.length, published(0).playerAreas.length], [0, 1]);
  mestre.saveArea({ ...made("cone", "orc"), size: 4.5 });
  assert.equal(mestre.areas[0].fromPlayers, false, "movida pelo mestre para sair do inimigo");
  assert.deepEqual([published(2).playerAreas, published(2).areas], [[], []]);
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

test("o aliado que o mestre adiciona abre visão, e o inimigo avulso não", () => {
  const map = mapOf([]);
  const seen = (side) => {
    const { terrain } = live(map, [piece("azul", "ally", 0, 0), piece("avulso", side, 8, 3, "extra")], { sight: 2 });
    return terrain[38] !== null && terrain[18] !== null;
  };
  assert.deepEqual([seen("ally"), seen("enemy")], [true, false]);
});

test("a armadilha só sai depois de ativada, inteira mesmo no escuro e sem o nome", () => {
  const map = mapOf([], { markers: [{ type: "trap", label: "Virote envenenado", indices: [8, 9, 18] }] });
  const pieces = [piece("azul", "ally", 1, 1)];
  const { traps } = createStandaloneTacticalState(map.scene, []);
  assert.ok(!("traps" in live(map, pieces, { sight: 2, traps })));
  const scene = live(map, pieces, { sight: 2, traps: traps.map((trap) => ({ ...trap, active: true })) });
  assert.ok(!/virote/i.test(JSON.stringify(scene)));
  const { state } = createLivePlayerState(travel(scene), { send: () => true, onReturn: () => {} });
  assert.deepEqual(state.traps.map(({ label, x, y, cells }) => [label, x, y, cells.length]), [["Armadilha", 8, 0, 3]]);
  state.receive(travel(live(map, pieces, { sight: 2, traps })), []);
  assert.deepEqual(state.traps, [], "ocultar tira da tela");
});

test("inimigo que o escuro esconde não flanqueia na tela do jogador", () => {
  // O Enorme alcança 4,5 m, além dos 3 m que o grupo vê.
  const huge = { ...piece("huge", "enemy", 7, 0), width: 3, height: 3 };
  const pieces = [piece("wolf", "enemy", 3, 1), piece("hero", "ally", 4, 1), huge];
  const map = mapOf(pieces);
  assert.equal(getFlanks(pieces, map.scene).length, 1, "o mestre vê");
  const { scene } = travel(live(map, pieces, { sight: 1 }));
  assert.deepEqual(getFlanks(scene.pieces, scene), []);
});

test("o inimigo escondido pelo mestre não sai no ao vivo nem no QR, e volta com o mesmo número", () => {
  const map = mapOf([piece("azul", "ally", 1, 1), piece("ogro", "enemy", 4, 1), piece("vampiro", "enemy", 6, 1), piece("tocaia", "enemy", 8, 1)], {
    markers: [{ type: "objective", pieceId: "vampiro" }, { type: "hidden", pieceId: "tocaia" }]
  });
  const state = createStandaloneTacticalState(map.scene, ["azul"]);
  const publicIds = createPublicIds();
  const scene = () => live(map, state.pieces, { publicIds, areas: state.areas });
  const names = () => scene().pieces.filter(({ side }) => side === "enemy").map(({ name }) => name);
  assert.deepEqual(names(), ["Inimigo 1", "Inimigo 2"]);

  state.setPieceMarks("vampiro", ["caido"]);
  state.putArea(areaOf("emanation", state.pieces, { ownerId: "vampiro", anchor: null }));
  assert.equal(scene().areas.length, 1);
  state.setPieceHidden("vampiro", true);
  const cut = scene();
  assert.deepEqual(names(), ["Inimigo 1"]);
  assert.deepEqual([cut.markers, cut.areas, cut.playerAreas], [[], [], []]);
  assert.ok(!/hidden|caido|vampiro/.test(JSON.stringify(cut)));
  const text = JSON.stringify(cut);
  state.movePiece("vampiro", 7, 3);
  assert.equal(JSON.stringify(scene()), text, "mover o escondido mudou a cena dos jogadores");
  assert.ok(travel(cut));

  const exported = toPlayerScene(map, state.pieces);
  assert.deepEqual(exported.pieces.filter(({ side }) => side === "enemy").map(({ x }) => x), [4]);
  assert.ok(!/hidden|caido/.test(JSON.stringify(exported)));

  state.setPieceHidden("vampiro", false);
  state.setPieceHidden("tocaia", false);
  assert.deepEqual(names(), ["Inimigo 1", "Inimigo 2", "Inimigo 3"]);
});
