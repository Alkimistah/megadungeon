import { formatChallengeRating } from "./challenge.js";
import { formatCreatureCatalogName } from "./creatureCatalog/index.js";
import { CREATURE_TYPES } from "./creatures.js";

export const BOOK_ABBREVIATIONS = {
  "Livro Básico": "LB",
  "Ameaças de Arton": "AA",
  "Bestiário de Arton": "BA",
  "Deuses de Arton": "DA",
  "Masmorra de Práxis": "MP"
};

export const OPTION_LIMIT = 60;

function foldText(value) {
  return String(value ?? "").normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
}

function compareSortKey(a, b) {
  if (a === b) return 0;
  return a < b ? -1 : 1;
}

function getTypeLabel(type) {
  if (type === "event") return "Evento";
  return CREATURE_TYPES[type]?.label ?? type ?? "Criatura";
}

/**
 * Converte uma ficha do catálogo em opção de exibição e ordenação do combobox.
 */
export function toOption(creature) {
  const bookName = (creature.sources?.[0] ?? creature.source)?.book ?? "";
  return {
    id: creature.id,
    label: formatCreatureCatalogName(creature),
    challengeLabel: formatChallengeRating(creature.challengeRating),
    typeLabel: getTypeLabel(creature.type),
    bookAbbreviation: BOOK_ABBREVIATIONS[bookName] ?? bookName,
    bookName,
    sortKey: typeof creature.challengeRating === "number" ? creature.challengeRating : Number.POSITIVE_INFINITY
  };
}

/**
 * Ordena opções por ND numérico crescente, NDs não numéricos no fim e rótulo em pt-BR.
 */
export function sortOptions(options) {
  return [...options].sort(
    (a, b) => compareSortKey(a.sortKey, b.sortKey) || a.label.localeCompare(b.label, "pt-BR")
  );
}

/**
 * Limita a lista visível ao máximo de OPTION_LIMIT itens e informa quantos ficaram ocultos.
 */
export function limitOptions(options) {
  const visible = options.slice(0, OPTION_LIMIT);
  return {
    visible,
    hiddenCount: Math.max(0, options.length - visible.length)
  };
}

/**
 * Divide o rótulo em trechos destacando a primeira ocorrência da busca sem acentos nem caixa.
 */
export function highlightParts(label, query) {
  const text = String(label ?? "");
  const foldedQuery = foldText(String(query ?? "").trim());
  if (!foldedQuery) return [{ text, match: false }];

  const index = foldText(text).indexOf(foldedQuery);
  if (index < 0) return [{ text, match: false }];

  const end = index + foldedQuery.length;
  const parts = [];
  if (index > 0) parts.push({ text: text.slice(0, index), match: false });
  parts.push({ text: text.slice(index, end), match: true });
  if (end < text.length) parts.push({ text: text.slice(end), match: false });
  return parts;
}

/**
 * Gera o texto e o tipo visual do aviso exibido abaixo do campo de criatura.
 */
export function describeCatalogHint({ chosen, query, count, total, filtersActive }) {
  if (chosen) {
    return {
      text: `Ficha escolhida: ${chosen.label} (ND ${chosen.challengeLabel}). O orçamento passa a vir da ficha e da composição.`,
      kind: "info"
    };
  }

  const trimmedQuery = String(query ?? "").trim();
  if (count === 0) {
    return {
      text: trimmedQuery
        ? `Nenhuma ficha com "${trimmedQuery}": não há o que sortear.`
        : "Nenhuma ficha com esses filtros: não há o que sortear.",
      kind: "warn"
    };
  }

  if (trimmedQuery) {
    return {
      text: `Sorteio entre ${count} ficha${count > 1 ? "s" : ""} com "${trimmedQuery}" — ou escolha uma acima.`,
      kind: "info"
    };
  }

  const displayedCount = count === total ? total : count;
  const filterSuffix = filtersActive ? " (com os filtros do catálogo)" : "";
  return {
    text: `Sorteio pelo orçamento entre ${displayedCount} ficha${displayedCount === 1 ? "" : "s"}${filterSuffix}.`,
    kind: "info"
  };
}
