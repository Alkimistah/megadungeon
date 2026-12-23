import assert from "node:assert/strict";
import test from "node:test";
import { findMatch, foldText, stepNumber, usesButtons } from "../src/controls.js";

test("a busca ignora acento e caixa e destaca o trecho escrito", () => {
  assert.equal(foldText("Poções ÁÉÎ"), "pocoes aei");
  assert.deepEqual(findMatch("Tabela 8-12: Poções", "pocoes"), ["Tabela 8-12: ", "Poções", ""]);
  assert.deepEqual(findMatch("Água", "  "), ["Água", "", ""]);
  assert.deepEqual(findMatch("Ação e reação", "acao"), ["", "Ação", " e reação"]);
  assert.deepEqual(findMatch("Ação e reação", "O E R"), ["Açã", "o e r", "eação"]);
  assert.equal(findMatch("Fogo", "água"), null);
});

test("até quatro opções curtas viram botões; o resto, lista", () => {
  assert.equal(usesButtons(["Padrão", "Metade"]), true);
  assert.equal(usesButtons(["1", "2", "3", "4"]), true);
  assert.equal(usesButtons(["1", "2", "3", "4", "5"]), false);
  assert.equal(usesButtons(["Só uma"]), false);
  assert.equal(usesButtons(["Curta", "Uma opção com texto comprido demais"]), false);
  assert.equal(usesButtons(["Azul", "Cinza"], "list"), false);
  assert.equal(usesButtons(["a", "b", "c", "d", "e"], "buttons"), true);
});

test("menos e mais respeitam os limites e partem do mínimo quando o campo está vazio", () => {
  const limits = { min: 1, max: 3 };
  assert.equal(stepNumber(1, 1, limits), 2);
  assert.equal(stepNumber(3, 1, limits), 3);
  assert.equal(stepNumber(1, -1, limits), 1);
  assert.equal(stepNumber(NaN, 1, limits), 1);
  assert.equal(stepNumber(NaN, -1, limits), 1);
  assert.equal(stepNumber(5, -1, {}), 4);
});
