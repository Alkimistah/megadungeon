import assert from "node:assert/strict";
import test from "node:test";
import { getCreatureById } from "../src/creatureCatalog/index.js";
import { getFlankingSpots, getFlanks, isUnflankable } from "../src/tacticalFlanking.js";

const makeScene = (walls = []) => ({
  width: 12, height: 12,
  terrain: Array.from({ length: 144 }, (_, index) => (walls.some(([x, y]) => y * 12 + x === index) ? "wall" : "floor"))
});
const piece = (id, side, x, y, size = 1, extra = {}) => ({ id, side, x, y, width: size, height: size, ...extra });
const flanked = (pieces, scene = makeScene()) => getFlanks(pieces, scene).map(({ targetId }) => targetId);

test("alvo de um quadrado: só os lados e os vértices opostos flanqueiam", () => {
  const around = [[4, 4], [5, 4], [6, 4], [4, 5], [6, 5], [4, 6], [5, 6], [6, 6]];
  for (const a of around) {
    for (const b of around) {
      if (a === b) continue;
      const isOpposite = a[0] + b[0] === 10 && a[1] + b[1] === 10;
      const pieces = [piece("a", "ally", ...a), piece("b", "ally", ...b), piece("t", "enemy", 5, 5)];
      assert.deepEqual(flanked(pieces), isOpposite ? ["t"] : [], `${a} e ${b}`);
    }
  }
});

test("alvo grande: a linha entra por um lado e sai pelo oposto", () => {
  const ogre = piece("t", "enemy", 5, 5, 2);
  const withPartner = (x, y) => flanked([piece("a", "ally", 4, 5), piece("b", "ally", x, y), ogre]);
  assert.deepEqual(withPartner(7, 5), ["t"]);
  assert.deepEqual(withPartner(7, 6), ["t"]);
  assert.deepEqual(withPartner(7, 7), []);
  assert.deepEqual(withPartner(5, 7), []);
  assert.deepEqual(flanked([piece("a", "ally", 4, 4), piece("b", "ally", 7, 7), ogre]), ["t"]);
});

test("os inimigos também flanqueiam, com o alcance do tamanho deles", () => {
  const hero = piece("t", "ally", 5, 5);
  const wolf = piece("a", "enemy", 4, 5);
  assert.deepEqual(flanked([hero, wolf, piece("b", "enemy", 7, 5, 2)]), ["t"], "o Grande alcança 3 m");
  assert.deepEqual(flanked([hero, wolf, piece("b", "enemy", 7, 5)]), [], "o Médio não");
  assert.deepEqual(flanked([hero, wolf, piece("b", "enemy", 6, 0, 6)]), ["t"], "o Colossal vizinho");
});

test("aliado e inimigo não flanqueiam juntos, e quem não pode ser flanqueado fica de fora", () => {
  assert.deepEqual(flanked([piece("a", "ally", 4, 5), piece("b", "enemy", 6, 5), piece("t", "enemy", 5, 5)]), []);
  assert.deepEqual(flanked([piece("a", "ally", 4, 5), piece("b", "ally", 6, 5), piece("t", "enemy", 5, 5, 1, { unflankable: true })]), []);
});

test("a parede no caminho impede, e encostar na quina dela não", () => {
  const hero = piece("t", "ally", 5, 5);
  const pieces = [hero, piece("a", "enemy", 4, 5), piece("b", "enemy", 7, 5, 2)];
  assert.deepEqual(flanked(pieces, makeScene([[6, 5], [6, 6]])), []);
  const diagonal = [hero, piece("a", "enemy", 4, 4), piece("b", "enemy", 6, 6)];
  assert.deepEqual(flanked(diagonal, makeScene([[5, 4], [6, 5]])), ["t"]);
});

test("os pontos são exatamente os lugares livres de onde a peça flanqueia", () => {
  const scene = makeScene([[6, 5]]);
  const pieces = [piece("a", "ally", 1, 1), piece("b", "ally", 4, 6), piece("c", "ally", 4, 5), piece("t", "enemy", 5, 5), piece("u", "enemy", 8, 8, 2)];
  assert.deepEqual(getFlankingSpots("a", pieces, scene), [[6, 4]]);
  for (const size of [1, 2]) {
    const open = makeScene();
    const others = [piece("b", "ally", 4, 6), piece("t", "enemy", 5, 5), piece("u", "enemy", 2, 7, 2)];
    const spots = new Set(getFlankingSpots("a", [piece("a", "ally", 11 - size, 0, size), ...others], open).map(String));
    for (let y = 0; y <= 12 - size; y += 1) for (let x = 0; x <= 12 - size; x += 1) {
      const place = piece("a", "ally", x, y, size);
      const overlaps = others.some((other) => x < other.x + other.width && other.x < x + size && y < other.y + other.height && other.y < y + size);
      if (overlaps) continue;
      assert.equal(spots.has(`${x},${y}`), getFlanks([place, ...others], open).some(({ attackerIds }) => attackerIds.includes("a")), `${size}: ${x},${y}`);
    }
  }
});

test("a ficha diz quem não pode ser flanqueado, sem as condições", () => {
  for (const id of ["tirano-ocular", "uktril", "varghar", "sombra-de-thwor"]) {
    assert.ok(getCreatureById(id), id);
    assert.equal(isUnflankable(getCreatureById(id)), true, id);
  }
  for (const id of ["lobo", "protetor", "bando-de-deinonicos"]) {
    assert.ok(getCreatureById(id), id);
    assert.equal(isUnflankable(getCreatureById(id)), false, id);
  }
  assert.equal(isUnflankable(null), false);
});
