import assert from "node:assert/strict";
import test from "node:test";
import { describeAim, getAim } from "../src/tacticalAim.js";

const TERRAIN = { ".": "floor", "#": "wall", O: "obstacle", T: "tree", D: "door", A: "advantage", f: "foliage" };
const sceneFrom = (rows, features = []) => ({
  width: rows[0].length, height: rows.length, features,
  terrain: rows.flatMap((row) => Array.from(row, (character) => TERRAIN[character]))
});
const open = (width, height) => sceneFrom(Array(height).fill(".".repeat(width)));
const ally = (id, x, y, size = 1) => ({ id, name: id, side: "ally", x, y, width: size, height: size });
const enemy = (id, x, y, size = 1) => ({ ...ally(id, x, y, size), side: "enemy" });
const aimAt = (scene, attacker, target, others = [], options) => getAim(attacker, target, [attacker, target, ...others], scene, options);
const describe = (aim) => describeAim(aim, (id) => id).map(({ label, value }) => `${label}: ${value}`);

test("a linha vai de centro a centro, também em peça grande", () => {
  const aim = aimAt(open(10, 10), ally("a", 0, 0), enemy("e", 5, 4, 2));
  assert.deepEqual([aim.from, aim.to], [[0.5, 0.5], [6, 5]]);
});

test("distância conta a diagonal em dobro e diz a faixa", () => {
  const scene = open(70, 4);
  const range = (x, y = 0) => { const { squares, range } = aimAt(scene, ally("a", 0, 0), enemy("e", x, y)); return [squares, range]; };
  assert.deepEqual(range(6), [6, "curto"]);
  assert.deepEqual(range(3, 3), [6, "curto"]);
  assert.deepEqual(range(7), [7, "médio"]);
  assert.deepEqual(range(20), [20, "médio"]);
  assert.deepEqual(range(21), [21, "longo"]);
  assert.deepEqual(range(61), [61, null]);
  const detail = (x) => describeAim(aimAt(scene, ally("a", 0, 0), enemy("e", x, 0)), String)[0].detail;
  assert.match(detail(12), /alcance curto ataca com –5/);
  assert.doesNotMatch(detail(13), /–5/);
  assert.match(detail(40), /alcance médio ataca com –5/);
  assert.match(detail(61), /além do alcance longo\. Arma de alcance longo ataca com –5/);
});

test("caso do PO: alvo ao lado do caixote, com a linha aberta, não tem cobertura", () => {
  const scene = sceneFrom([".......", ".......", ".......", "......O", "......."]);
  assert.equal(aimAt(scene, ally("a", 3, 1), enemy("e", 6, 4)).cover, null);
});

test("caso do PO: a parede que corta a linha é cobertura total, mesmo no fim dela", () => {
  const scene = sceneFrom([".........#..", ".........#..", ".........#..", ".........#..", "............"]);
  const aim = aimAt(scene, ally("a", 3, 2), enemy("e", 11, 4));
  assert.equal(aim.cover.kind, "total");
  assert.deepEqual(describe(aim), ["Cobertura total: sem ataque"]);
  assert.equal(aimAt(scene, ally("a", 3, 4), enemy("e", 11, 4)).cover, null);
});

test("obstáculo e árvore dão cobertura leve, no terreno ou por cima dele", () => {
  assert.deepEqual(aimAt(sceneFrom(["..O.."]), ally("a", 0, 0), enemy("e", 4, 0)).cover.things, ["Obstáculo"]);
  assert.deepEqual(aimAt(sceneFrom(["....."], [{ type: "tree", indices: [2] }]), ally("a", 0, 0), enemy("e", 4, 0)).cover.things, ["Árvore"]);
});

test("obstáculo no lugar de quem ataca não atrapalha; no do alvo, protege", () => {
  assert.equal(aimAt(sceneFrom(["O...."]), ally("a", 0, 0), enemy("e", 4, 0)).cover, null);
  assert.equal(aimAt(sceneFrom(["....O"]), ally("a", 0, 0), enemy("e", 4, 0)).cover.kind, "light");
});

test("encostar na quina não conta; passar entre duas paredes que se tocam conta", () => {
  assert.equal(aimAt(sceneFrom(["..", ".#"].map((row) => row + ".")), ally("a", 0, 0), enemy("e", 2, 0)).cover, null);
  assert.equal(aimAt(sceneFrom([".#.", "...", "..."]), ally("a", 0, 0), enemy("e", 2, 2)).cover, null);
  assert.equal(aimAt(sceneFrom([".#.", "#..", "..."]), ally("a", 0, 0), enemy("e", 2, 2)).cover.kind, "total");
  assert.equal(aimAt(sceneFrom(["...", "#..", ".#."]), ally("a", 0, 2), enemy("e", 2, 0)).cover.kind, "total");
  const large = [ally("a", 0, 0, 2), enemy("e", 4, 0, 2)];
  assert.equal(aimAt(sceneFrom(["...#..", "......"]), ...large).cover, null);
  assert.equal(aimAt(sceneFrom(["...#..", "...#.."]), ...large).cover.kind, "total");
});

test("criaturas: a maior cobre, a do mesmo tamanho só a partir de duas, a menor nunca", () => {
  const scene = open(12, 4);
  const cover = (target, ...others) => aimAt(scene, ally("a", 0, 1), target, others).cover;
  assert.equal(cover(enemy("e", 9, 1), ally("b", 3, 1)), null);
  assert.deepEqual(cover(enemy("e", 9, 1), ally("b", 3, 1), enemy("f", 5, 1)).creatureIds, ["b", "f"]);
  assert.deepEqual(cover(enemy("e", 9, 1), enemy("ogro", 3, 0, 2)).creatureIds, ["ogro"]);
  assert.equal(cover(enemy("e", 9, 1, 2), ally("b", 3, 1), ally("c", 5, 1), ally("d", 7, 1)), null);
  assert.equal(cover(enemy("e", 9, 1, 2), ally("b", 3, 1), enemy("ogro", 5, 1, 2)), null);
});

test("a cobertura começa no primeiro que a linha encontra", () => {
  const aim = aimAt(sceneFrom([".....O...."]), ally("a", 0, 0), enemy("e", 9, 0), [ally("b", 2, 0), ally("c", 3, 0)]);
  assert.ok(Math.abs(aim.cover.at - 1.5 / 9) < 1e-9);
  assert.match(describeAim(aim, String)[1].detail, /^Obstáculo no caminho\. b e c no caminho\.$/);
});

test("alvo em corpo a corpo pelo alcance natural de qualquer inimigo dele, inclusive quem ataca", () => {
  const scene = open(10, 5);
  assert.deepEqual(aimAt(scene, ally("a", 0, 0), enemy("e", 6, 1), [ally("b", 7, 2), enemy("f", 5, 1)]).engagedByIds, ["b"]);
  assert.deepEqual(aimAt(scene, ally("a", 5, 1), enemy("e", 6, 1)).engagedByIds, ["a"]);
  // O ogro alcança 3 m.
  assert.deepEqual(aimAt(scene, enemy("arq", 0, 0), ally("b", 6, 1), [enemy("ogro", 3, 1, 2)]).engagedByIds, ["ogro"]);
});

test("elevação vale só contra quem está embaixo", () => {
  const scene = sceneFrom(["AA.."]);
  assert.equal(aimAt(scene, ally("a", 0, 0), enemy("e", 3, 0)).isHigher, true);
  assert.equal(aimAt(scene, ally("a", 0, 0), enemy("e", 1, 0)).isHigher, false);
  assert.equal(aimAt(scene, ally("a", 3, 0), enemy("e", 0, 0)).isHigher, false);
  const based = { ...sceneFrom(["O..."]), terrainBase: ["advantage", null, null, null] };
  assert.equal(aimAt(based, ally("a", 0, 0), enemy("e", 3, 0)).isHigher, true);
});

test("camuflagem: folhagem, visibilidade reduzida, neblina, Trevas e nuvem do Ar", () => {
  const chance = (scene, x, options) => aimAt(scene, ally("a", 0, 0), enemy("e", x, 0), [], options).camouflage?.chance ?? 0;
  const plain = open(6, 1);
  const cloudy = sceneFrom(["......"], [{ type: "concealment", indices: [1, 2, 3] }]);
  assert.equal(chance(plain, 5), 0);
  assert.equal(chance(sceneFrom(["..f..."]), 5), 20);
  assert.equal(chance(cloudy, 5), 20);
  assert.deepEqual([chance(plain, 1, { mist: true }), chance(cloudy, 2, { mist: true })], [20, 50]);
  assert.deepEqual([chance(plain, 2, { theme: "trevas" }), chance(plain, 3, { theme: "trevas" })], [0, 50]);
  assert.deepEqual([chance(cloudy, 1, { theme: "ar" }), chance(cloudy, 2, { theme: "ar" })], [20, 50]);
  assert.equal(chance(cloudy, 1, { theme: "trevas" }), 50);
});

test("porta no caminho fica para a mesa", () => {
  const aim = aimAt(sceneFrom(["..D.."]), ally("a", 0, 0), enemy("e", 4, 0));
  assert.equal(aim.cover, null);
  assert.ok(describe(aim).includes("Porta no caminho: a mesa decide"));
});

test("terreno que os jogadores não veem não entra na conta, só o aviso", () => {
  const scene = sceneFrom(["..#.."]);
  const aim = aimAt(scene, ally("a", 0, 0), enemy("e", 4, 0), [], { isUnseen: (index) => index === 2 });
  assert.equal(aim.cover, null);
  assert.deepEqual(describe(aim), ["Distância: 6 m", "Trecho no escuro: o mestre diz"]);
  const unknown = { ...scene, terrain: scene.terrain.map((type, index) => (index === 2 ? null : type)) };
  assert.equal(aimAt(unknown, ally("a", 0, 0), enemy("e", 4, 0), [], { isUnseen: (index) => index === 2 }).hasUnseen, true);
});

test("peças no mesmo espaço não quebram a conta", () => {
  const aim = aimAt(open(4, 4), ally("a", 1, 1), enemy("e", 1, 1));
  assert.deepEqual([aim.squares, aim.cover, aim.hasUnseen], [0, null, false]);
});
