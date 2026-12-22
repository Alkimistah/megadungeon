import assert from "node:assert/strict";
import test from "node:test";
import {
  AREA_SHAPES,
  DIRECTIONS,
  aimArea,
  changeOwner,
  changeShape,
  createArea,
  getAreaBase,
  getAreaCells,
  getAreaLabel,
  getAreaOrigin,
  getPiecesInArea,
  nextAreaColor,
  octant,
  rotateArea,
  slideAreaOrigin
} from "../src/tacticalAreas.js";
import { createStandaloneTacticalState, createTacticalEncounterSession } from "../src/tacticalEncounterSession.js";
import { toPlayerScene } from "../src/tacticalShare.js";

function draw(cells, board) {
  if (!cells.length) return "";
  const set = new Set(cells);
  const xs = cells.map((index) => index % board.width);
  const ys = cells.map((index) => Math.floor(index / board.width));
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);
  const rows = [];
  for (let y = minY; y <= maxY; y++) {
    let row = "";
    for (let x = minX; x <= maxX; x++) {
      row += set.has(y * board.width + x) ? "#" : ".";
    }
    rows.push(row);
  }
  return rows.join("/");
}

function makeScene(pieces, width = 20, height = 14) {
  return {
    width,
    height,
    terrain: Array(width * height).fill("floor"),
    features: [],
    markers: [],
    climate: [],
    pieces
  };
}

test("AREA_SHAPES segue a ordem e os tamanhos da spec", () => {
  assert.deepEqual(Object.keys(AREA_SHAPES), ["cone", "circle", "line", "square", "emanation"]);
  assert.deepEqual(AREA_SHAPES.cone, {
    label: "Cone",
    sizes: [4.5, 6, 9, 12, 15, 18, 30],
    initialSize: 9,
    usesOwner: true
  });
  assert.deepEqual(AREA_SHAPES.circle, {
    label: "Círculo",
    sizes: [1.5, 3, 6, 9, 12, 15, 30],
    initialSize: 6,
    usesOwner: false
  });
  assert.deepEqual(AREA_SHAPES.line, {
    label: "Linha",
    sizes: [6, 9, 12, 15, 18, 30],
    initialSize: 15,
    usesOwner: true
  });
  assert.deepEqual(AREA_SHAPES.square, {
    label: "Quadrado",
    sizes: [1.5, 3, 4.5, 6, 9, 12],
    initialSize: 6,
    usesOwner: false
  });
  assert.deepEqual(AREA_SHAPES.emanation, {
    label: "Emanação",
    sizes: [1.5, 3, 6, 9, 12, 30],
    initialSize: 3,
    usesOwner: true
  });
});

test("modelos da p. 225 em grade 64x64", () => {
  const board = { width: 64, height: 64 };
  const owner = { id: "p1", name: "Mago", side: "ally", kind: "party", x: 32, y: 32, width: 1, height: 1 };
  const pieces = [owner];

  const coneAt = (size, dx, dy) => {
    const area = {
      ...createArea("cone", { pieces, selectedId: owner.id, board }),
      size,
      offset: [dx, dy],
      vector: [dx, dy]
    };
    return draw(getAreaCells(area, pieces, board), board);
  };

  assert.equal(coneAt(4.5, 1, 0), ".##/###/.##");
  assert.equal(coneAt(4.5, 1, 1), "###/##./#..");
  assert.equal(coneAt(6, 1, 0), "...#/.###/####/.###/...#");
  assert.equal(coneAt(6, 1, 1), "####/###./##../#...");
  assert.equal(coneAt(9, 1, 0), ".....#/...###/.#####/######/.#####/...###/.....#");
  assert.equal(coneAt(9, 1, 1), "######/#####./####../###.../##..../#.....");

  const circleAt = (size) => {
    const area = { ...createArea("circle", { pieces, board }), size, x: 32, y: 32 };
    return draw(getAreaCells(area, pieces, board), board);
  };
  assert.equal(circleAt(1.5), "##/##");
  assert.equal(circleAt(3), ".##./####/####/.##.");
  assert.equal(
    circleAt(6),
    "...##.../..####../.######./########/########/.######./..####../...##..."
  );

  const lineStraight = {
    ...createArea("line", { pieces, selectedId: owner.id, board }),
    size: 15,
    offset: [1, 0],
    vector: [1, 0]
  };
  assert.equal(getAreaCells(lineStraight, pieces, board).length, 10);

  const lineDiag = {
    ...createArea("line", { pieces, selectedId: owner.id, board }),
    size: 15,
    offset: [1, 1],
    vector: [1, 1]
  };
  assert.equal(getAreaCells(lineDiag, pieces, board).length, 5);

  const sq = { ...createArea("square", { pieces, board }), size: 3, x: 32, y: 32 };
  assert.equal(draw(getAreaCells(sq, pieces, board), board), "##/##");

  const em = { ...createArea("emanation", { pieces, selectedId: owner.id, board }), size: 1.5 };
  assert.equal(draw(getAreaCells(em, pieces, board), board), ".#./###/.#.");
});

test("origens em bases 1, 2, 3 e 6 cobrem todo o anel e nunca caem dentro da base", () => {
  const board = { width: 64, height: 64 };
  const expectedCounts = new Map([
    [1, 8],
    [2, 12],
    [3, 16],
    [6, 28]
  ]);

  for (const [side, expectedCount] of expectedCounts) {
    const base = { id: "boss", name: "Colossal", side: "enemy", kind: "boss", x: 20, y: 20, width: side, height: side };
    const pieces = [base];
    const inside = new Set();
    for (let y = base.y; y < base.y + base.height; y++) {
      for (let x = base.x; x < base.x + base.width; x++) {
        inside.add(y * board.width + x);
      }
    }

    const origins = new Set();
    const cone = createArea("cone", { pieces, selectedId: base.id, board });
    const line = createArea("line", { pieces, selectedId: base.id, board });

    for (let gy = base.y - 2; gy <= base.y + base.height + 2; gy += 0.25) {
      for (let gx = base.x - 2; gx <= base.x + base.width + 2; gx += 0.25) {
        if (gx >= base.x && gx < base.x + base.width && gy >= base.y && gy < base.y + base.height) continue;
        const aimedCone = aimArea(cone, base, gx, gy);
        const origin = getAreaOrigin(aimedCone, pieces);
        origins.add(`${origin[0]},${origin[1]}`);

        const coneCells = getAreaCells(aimedCone, pieces, board);
        assert.equal(coneCells.some((cell) => inside.has(cell)), false);

        const aimedLine = aimArea(line, base, gx, gy);
        const lineCells = getAreaCells(aimedLine, pieces, board);
        assert.equal(lineCells.some((cell) => inside.has(cell)), false);
      }
    }

    assert.equal(origins.size, expectedCount);
  }
});

test("origem escolhida com slideAreaOrigin e rotateArea mantém cone e linha fora da base", () => {
  const board = { width: 64, height: 64 };
  const base = { id: "b1", name: "Grande", side: "enemy", kind: "boss", x: 20, y: 20, width: 3, height: 3 };
  const pieces = [base];
  const inside = new Set();
  for (let y = base.y; y < base.y + base.height; y++) {
    for (let x = base.x; x < base.x + base.width; x++) {
      inside.add(y * board.width + x);
    }
  }

  for (let y = base.y - 1; y <= base.y + base.height; y++) {
    for (let x = base.x - 1; x <= base.x + base.width; x++) {
      if (x >= base.x && x < base.x + base.width && y >= base.y && y < base.y + base.height) continue;

      let cone = slideAreaOrigin(createArea("cone", { pieces, selectedId: base.id, board }), base, x + 0.5, y + 0.5);
      let line = slideAreaOrigin(createArea("line", { pieces, selectedId: base.id, board }), base, x + 0.5, y + 0.5);
      assert.deepEqual(getAreaOrigin(cone, pieces), [x, y]);
      assert.deepEqual(getAreaOrigin(line, pieces), [x, y]);
      assert.equal(cone.pinned, true);

      for (let step = 0; step < 8; step++) {
        cone = rotateArea(cone, base);
        line = rotateArea(line, base);
        assert.equal(getAreaCells(cone, pieces, board).some((cell) => inside.has(cell)), false);
        assert.equal(getAreaCells(line, pieces, board).some((cell) => inside.has(cell)), false);
      }
    }
  }
});

test("origem mantida em base 6x6 permanece até a mira entrar na base", () => {
  const board = { width: 40, height: 30 };
  const base = { id: "c1", name: "Colossal", side: "enemy", kind: "boss", x: 12, y: 6, width: 6, height: 6 };
  const pieces = [base];

  let area = createArea("cone", { pieces, selectedId: base.id, board });
  area = slideAreaOrigin(area, base, 11.5, 7.5);
  assert.deepEqual(getAreaOrigin(area, pieces), [11, 7]);
  assert.equal(area.pinned, true);

  area = aimArea(area, base, 5.5, 13.5);
  assert.deepEqual(getAreaOrigin(area, pieces), [11, 7]);
  assert.equal(area.pinned, true);

  area = aimArea(area, base, 25, 9);
  assert.equal(area.pinned, false);
  const origin = getAreaOrigin(area, pieces);
  assert.equal(origin[0], base.x + base.width);
});

test("borda do mapa recorta células fora da grade e não repete índices", () => {
  const board = { width: 20, height: 14 };
  const base = { id: "c1", name: "Colossal", side: "enemy", kind: "boss", x: 0, y: 0, width: 6, height: 6 };
  const pieces = [base];

  const leftCone = aimArea(createArea("cone", { pieces, selectedId: base.id, board }), base, -3, 3);
  assert.deepEqual(getAreaCells(leftCone, pieces, board), []);

  for (const shape of Object.keys(AREA_SHAPES)) {
    const area = {
      ...createArea(shape, { pieces, selectedId: base.id, board }),
      x: 0,
      y: 0,
      offset: [-1, 0],
      vector: [-1, 0]
    };
    const cells = getAreaCells(area, pieces, board);
    assert.equal(new Set(cells).size, cells.length);
    for (const index of cells) {
      assert.ok(index >= 0 && index < board.width * board.height);
    }
  }
});

test("quem está na área inclui peça 2x2 com um só quadrado e exclui o dono da emanação", () => {
  const board = { width: 20, height: 14 };
  const owner = { id: "p1", name: "Clérigo", side: "ally", kind: "party", x: 5, y: 5, width: 1, height: 1 };
  const touchingLarge = { id: "e1", name: "Ogro", side: "enemy", kind: "enemy", x: 6, y: 6, width: 2, height: 2 };
  const outsideLarge = { id: "e2", name: "Troll", side: "enemy", kind: "enemy", x: 7, y: 6, width: 2, height: 2 };
  const pieces = [owner, touchingLarge, outsideLarge];

  const emanation = { ...createArea("emanation", { pieces, selectedId: owner.id, board }), size: 1.5 };
  // Emanação de 1,5 m em (5,5) cobre (5,5), (6,5), (4,5), (5,4), (5,6).
  // touchingLarge ocupa (6,6),(7,6),(6,7),(7,7): nenhum desses está na emanação 1,5 m.
  // Vamos usar uma peça ao lado em (6,5) e uma 2x2 com um quadrado em (5,6):
  const adjacent = { id: "e3", name: "Lobo", side: "enemy", kind: "enemy", x: 6, y: 5, width: 1, height: 1 };
  const oneCellIn = { id: "e4", name: "Urso", side: "enemy", kind: "enemy", x: 5, y: 6, width: 2, height: 2 };
  const allPieces = [owner, adjacent, oneCellIn, outsideLarge];

  const hits = getPiecesInArea(emanation, allPieces, board).map((p) => p.id);
  assert.deepEqual(hits, ["e3", "e4"]);
});

test("rótulos, cores, changeShape, changeOwner e octant", () => {
  assert.equal(DIRECTIONS.length, 8);
  assert.equal(octant(1, 0), 0);
  assert.equal(octant(1, 1), 1);
  assert.equal(octant(0, 1), 2);
  assert.equal(octant(-1, 0), 4);

  const p1 = { id: "p1", name: "Jogador 1", side: "ally", kind: "party", x: 2, y: 2, width: 1, height: 1 };
  const p2 = { id: "p2", name: "Ogro", side: "enemy", kind: "enemy", x: 8, y: 2, width: 2, height: 2 };
  const cone45 = { ...createArea("cone", { pieces: [p1, p2], board: { width: 20, height: 14 } }), size: 4.5 };
  assert.equal(getAreaLabel(cone45), "Cone de 4,5 m");
  assert.equal(getAreaLabel({ ...cone45, name: "Sopro Ácido" }), "Sopro Ácido");

  const changedShape = changeShape(cone45, "circle");
  assert.equal(changedShape.shape, "circle");
  assert.equal(changedShape.size, AREA_SHAPES.circle.initialSize);

  const changedOwner = changeOwner({ ...cone45, pinned: true, anchor: { x: 0, y: 0, width: 1, height: 1 } }, p2);
  assert.equal(changedOwner.ownerId, "p2");
  assert.equal(changedOwner.pinned, false);
  assert.equal(changedOwner.anchor, null);
  assert.ok(getAreaBase(changedOwner, [p1, p2]) === p2);

  assert.equal(nextAreaColor([]), 0);
  assert.equal(nextAreaColor([{ color: 0 }]), 1);
  assert.equal(nextAreaColor([{ color: 0 }, { color: 1 }, { color: 2 }, { color: 3 }]), 0);
  assert.equal(nextAreaColor([{ color: 0 }, { color: 1 }, { color: 2 }, { color: 3 }, { color: 0 }]), 1);
});

test("estado: saveArea, renameArea, removeArea, âncora do cone, emanação e abertura por chave", () => {
  const p1 = { id: "p1", name: "Jogador 1", side: "ally", kind: "party", x: 2, y: 5, width: 1, height: 1 };
  const p2 = { id: "p2", name: "Jogador 2", side: "ally", kind: "party", x: 3, y: 5, width: 1, height: 1 };
  const e1 = { id: "e1", name: "Lobo", side: "enemy", kind: "enemy", x: 8, y: 5, width: 1, height: 1 };
  const scene = makeScene([p1, p2, e1]);
  const map = { scene };

  const session = createTacticalEncounterSession();
  session.setParty(2);
  const state = session.openMap("a", map);
  assert.deepEqual(state.areas, []);

  const cone = state.saveArea(createArea("cone", { pieces: state.pieces, selectedId: "p1", board: scene, color: 0 }));
  assert.equal(cone.id, "area:1");
  assert.deepEqual(cone.anchor, { x: 2, y: 5, width: 1, height: 1 });

  const emanation = state.saveArea(createArea("emanation", { pieces: state.pieces, selectedId: "p2", board: scene, color: 1 }));
  assert.equal(emanation.id, "area:2");
  assert.equal(emanation.anchor, null);

  const coneCellsBefore = getAreaCells(state.areas[0], state.pieces, scene);
  const emCellsBefore = getAreaCells(state.areas[1], state.pieces, scene);

  state.movePiece("p1", 10, 10);
  state.movePiece("p2", 6, 7);

  // Cone fixado não muda quando o dono anda; emanação muda
  assert.deepEqual(getAreaCells(state.areas[0], state.pieces, scene), coneCellsBefore);
  assert.notDeepEqual(getAreaCells(state.areas[1], state.pieces, scene), emCellsBefore);

  // renameArea não move o cone nem altera o anchor
  state.renameArea(cone.id, "   " + "Sopro".repeat(12) + "   ");
  assert.equal(state.areas[0].name.length, 40);
  assert.deepEqual(state.areas[0].anchor, { x: 2, y: 5, width: 1, height: 1 });
  assert.deepEqual(getAreaCells(state.areas[0], state.pieces, scene), coneCellsBefore);

  // saveArea com id existente substitui na mesma posição
  const updatedCone = state.saveArea({ ...state.areas[0], size: 12 });
  assert.equal(state.areas.length, 2);
  assert.equal(updatedCone.id, cone.id);
  assert.equal(state.areas[0].size, 12);

  // Remover p1 mantém o cone, e saveArea do cone sem dono mantém o anchor
  state.removePiece("p1");
  assert.equal(state.areas.length, 2);
  const anchorBefore = { ...state.areas[0].anchor };
  const resaved = state.saveArea({ ...state.areas[0], name: "Ainda aqui" });
  assert.deepEqual(resaved.anchor, anchorBefore);

  // Remover p2 tira a emanação dele
  state.removePiece("p2");
  assert.equal(state.areas.length, 1);
  assert.equal(state.areas[0].id, cone.id);

  // Nova emanação no Jogador 2 (reaberto com setPartySize) some quando setPartySize reduz para 1
  session.activate("reset");
  session.setParty(2);
  const state2 = session.openMap("a", map);
  const party2 = state2.pieces.filter((p) => p.kind === "party")[1];
  state2.saveArea(createArea("emanation", { pieces: state2.pieces, selectedId: party2.id, board: scene }));
  state2.saveArea(createArea("circle", { pieces: state2.pieces, board: scene, color: 1 }));
  assert.equal(state2.areas.length, 2);

  session.setParty(1);
  assert.equal(state2.areas.length, 1);
  assert.equal(state2.areas[0].shape, "circle");

  // Reabrir mesma chave mantém áreas; outra chave começa vazia
  assert.equal(session.openMap("a", map).areas.length, 1);
  assert.equal(session.openMap("b", map).areas.length, 0);

  state2.removeArea(state2.areas[0].id);
  assert.equal(state2.areas.length, 0);
});

test("toPlayerScene é idêntico com ou sem áreas fixadas", () => {
  const p1 = { id: "p1", name: "Jogador 1", side: "ally", kind: "party", x: 2, y: 5, width: 1, height: 1 };
  const e1 = { id: "e1", name: "Lobo", side: "enemy", kind: "enemy", x: 8, y: 5, width: 1, height: 1 };
  const scene = makeScene([p1, e1]);
  const map = { scene };

  const session = createTacticalEncounterSession();
  const state = session.openMap("share-check", map);
  const before = toPlayerScene(map, state.pieces);

  for (const [index, shape] of Object.keys(AREA_SHAPES).entries()) {
    state.saveArea(createArea(shape, { pieces: state.pieces, selectedId: "p1", board: scene, color: index % 4 }));
  }

  const after = toPlayerScene(map, state.pieces);
  assert.deepEqual(after, before);
});

test("trocar a cor não mexe no lugar da área", () => {
  const scene = { width: 20, height: 14, terrain: Array(280).fill("floor"), pieces: [{ id: "e1", name: "Lobo", side: "enemy", kind: "enemy", x: 4, y: 4, width: 1, height: 1 }] };
  const state = createStandaloneTacticalState(scene, []);
  const saved = state.saveArea(createArea("cone", { pieces: state.pieces, board: scene }));
  state.movePiece("e1", 9, 9);
  state.recolorArea(saved.id, 4);
  assert.deepEqual(state.areas, [{ ...saved, color: 4 }]);
});
