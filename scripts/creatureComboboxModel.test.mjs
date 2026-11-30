import assert from "node:assert/strict";
import { test } from "node:test";
import { creatureCatalog } from "../src/creatureCatalog/index.js";
import { filterManualEncounterCreatures } from "../src/manualEncounterCatalog.js";
import {
  BOOK_ABBREVIATIONS,
  OPTION_LIMIT,
  describeCatalogHint,
  highlightParts,
  limitOptions,
  sortOptions,
  toOption
} from "../src/creatureComboboxModel.js";

test("toOption e sortOptions ordenam aranhas por ND numérico e sigla de livro", () => {
  const options = sortOptions(
    filterManualEncounterCreatures({ query: "aranha" }).map(toOption)
  );

  assert.deepEqual(
    options.map(option => option.label),
    ["Aranha Engenhoca", "Aranhas Filhotes", "Aranha Gigante", "Aranha Matriarca", "Aranha-Óssea"]
  );
  assert.deepEqual(
    options.map(option => option.challengeLabel),
    ["1/4", "1", "2", "4", "11"]
  );
  assert.deepEqual(
    options.map(option => option.bookAbbreviation),
    ["BA", "MP", "LB", "MP", "BA"]
  );
});

test("NDs não numéricos (S, S+, –) aparecem depois de todas as opções numéricas", () => {
  const options = sortOptions(creatureCatalog.map(toOption));
  const firstNonNumericIndex = options.findIndex(option => !Number.isFinite(option.sortKey));

  assert.ok(firstNonNumericIndex > 0);
  const nonNumericAfter = options.slice(firstNonNumericIndex);
  assert.ok(nonNumericAfter.every(option => !Number.isFinite(option.sortKey)));
  assert.ok(nonNumericAfter.some(option => ["S", "S+", "–"].includes(option.challengeLabel)));
});

test("limitOptions respeita o limite de 60 opções e calcula hiddenCount", () => {
  assert.equal(OPTION_LIMIT, 60);
  const fakeOptions = Array.from({ length: 787 }, (_, index) => ({ id: `c-${index}` }));
  const { visible, hiddenCount } = limitOptions(fakeOptions);

  assert.equal(visible.length, 60);
  assert.equal(hiddenCount, 727);
});

test("highlightParts compara sem acentos nem maiúsculas e preserva rótulo original", () => {
  assert.deepEqual(highlightParts("Aranha-Óssea", "OSSEA"), [
    { text: "Aranha-", match: false },
    { text: "Óssea", match: true }
  ]);
  assert.deepEqual(highlightParts("Aranha Gigante", ""), [
    { text: "Aranha Gigante", match: false }
  ]);
  assert.deepEqual(highlightParts("Aranha Gigante", "xyz"), [
    { text: "Aranha Gigante", match: false }
  ]);
});

test("describeCatalogHint gera os textos e kinds exatos da spec", () => {
  assert.deepEqual(
    describeCatalogHint({
      chosen: { label: "Aranha Gigante", challengeLabel: "2" },
      query: "",
      count: 5,
      total: 787,
      filtersActive: false
    }),
    {
      text: "Ficha escolhida: Aranha Gigante (ND 2). O orçamento passa a vir da ficha e da composição.",
      kind: "info"
    }
  );

  assert.deepEqual(
    describeCatalogHint({ chosen: null, query: "xyz", count: 0, total: 787, filtersActive: false }),
    { text: 'Nenhuma ficha com "xyz": não há o que sortear.', kind: "warn" }
  );

  assert.deepEqual(
    describeCatalogHint({ chosen: null, query: "", count: 0, total: 787, filtersActive: true }),
    { text: "Nenhuma ficha com esses filtros: não há o que sortear.", kind: "warn" }
  );

  assert.deepEqual(
    describeCatalogHint({ chosen: null, query: "aranha", count: 5, total: 787, filtersActive: false }),
    { text: 'Sorteio entre 5 fichas com "aranha" — ou escolha uma acima.', kind: "info" }
  );

  assert.deepEqual(
    describeCatalogHint({ chosen: null, query: "aranha gigante", count: 1, total: 787, filtersActive: false }),
    { text: 'Sorteio entre 1 ficha com "aranha gigante" — ou escolha uma acima.', kind: "info" }
  );

  assert.deepEqual(
    describeCatalogHint({ chosen: null, query: "", count: 787, total: 787, filtersActive: false }),
    { text: "Sorteio pelo orçamento entre 787 fichas.", kind: "info" }
  );

  assert.deepEqual(
    describeCatalogHint({ chosen: null, query: "", count: 12, total: 787, filtersActive: true }),
    { text: "Sorteio pelo orçamento entre 12 fichas (com os filtros do catálogo).", kind: "info" }
  );

  assert.deepEqual(
    describeCatalogHint({ chosen: null, query: "", count: 1, total: 787, filtersActive: true }),
    { text: "Sorteio pelo orçamento entre 1 ficha (com os filtros do catálogo).", kind: "info" }
  );
});

test("variantes preservam o rótulo com nome do livro e livros sem sigla usam o próprio nome", () => {
  const variant = creatureCatalog.find(c => c.name === "Gnoll Filibusteiro" && c.source?.book === "Livro Básico");
  assert.ok(variant);
  assert.equal(toOption(variant).label, "Gnoll Filibusteiro · Livro Básico");

  assert.equal(BOOK_ABBREVIATIONS["Livro Básico"], "LB");
  const customOption = toOption({
    id: "evento-teste",
    name: "Evento Teste",
    type: "event",
    challengeRating: 3,
    source: { book: "Suplemento Novo" }
  });
  assert.equal(customOption.typeLabel, "Evento");
  assert.equal(customOption.bookName, "Suplemento Novo");
  assert.equal(customOption.bookAbbreviation, "Suplemento Novo");
});
