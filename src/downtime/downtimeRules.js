import { IMPROVEMENT_PRICES } from "../treasure/tables/prices.js";
import { randomInt } from "../random.js";

export const ATTRIBUTES = Object.freeze([
  "Força",
  "Destreza",
  "Constituição",
  "Inteligência",
  "Sabedoria",
  "Carisma",
]);

export const T20_SKILLS = Object.freeze([
  "Acrobacia",
  "Adestramento",
  "Atletismo",
  "Atuação",
  "Cavalgar",
  "Conhecimento",
  "Cura",
  "Diplomacia",
  "Enganação",
  "Fortitude",
  "Furtividade",
  "Guerra",
  "Iniciativa",
  "Intimidação",
  "Intuição",
  "Investigação",
  "Jogatina",
  "Ladinagem",
  "Luta",
  "Misticismo",
  "Nobreza",
  "Ofício",
  "Percepção",
  "Pilotagem",
  "Pontaria",
  "Reflexos",
  "Religião",
  "Sobrevivência",
  "Vontade",
]);

export const TABLE_6_6 = Object.freeze({
  2: "Misticismo",
  3: "Adestramento",
  4: "Conhecimento",
  5: "Enganação",
  6: "Cura",
  7: "Iniciativa",
  8: "Intimidação",
  9: "Investigação",
  10: "Reflexos",
  11: "Atletismo",
  12: "Percepção",
  13: "Sobrevivência",
  14: "Fortitude",
  15: "Diplomacia",
  16: "Furtividade",
  17: "Acrobacia",
  18: "Intuição",
  19: "Vontade",
  20: "Luta",
  21: "Jogatina",
  22: "Nobreza",
  23: "Religião",
  24: "Guerra",
});

export const STARTING_MONEY = Object.freeze({
  1: "4d6",
  2: 300,
  3: 600,
  4: 1000,
  5: 2000,
  6: 3000,
  7: 5000,
  8: 7000,
  9: 10000,
  10: 13000,
  11: 19000,
  12: 27000,
  13: 36000,
  14: 49000,
  15: 66000,
  16: 88000,
  17: 110000,
  18: 150000,
  19: 200000,
  20: 260000,
});

export const CURSE_EFFECTS = Object.freeze([
  Object.freeze({
    name: "Debilidade",
    text: "fica esmorecido e não pode se comunicar nem lançar magias.",
  }),
  Object.freeze({
    name: "Doença",
    text: "contrai uma doença à escolha do mestre, sem incubação.",
  }),
  Object.freeze({
    name: "Fraqueza",
    text: "fica debilitado e lento.",
  }),
  Object.freeze({
    name: "Isolamento",
    text: "perde um dos cinco sentidos (visão: cego; audição: surdo; tato: caído).",
  }),
]);

/** CD do treinamento: 10 + metade do nível (LB p. 277). */
export function trainingDc(level) {
  return 10 + Math.floor(level / 2);
}

/** Custo do treinamento pago: T$ 100 × nível (LB p. 278). */
export function trainingCost(level) {
  return 100 * level;
}

/** Benefícios disponíveis do próximo nível no treinamento (LB p. 277–278). */
export function trainingBenefits(level) {
  if (level >= 20) {
    return { applicable: false, benefits: [], alternative: "" };
  }
  const next = level + 1;
  const benefits = [
    `PV do ${next}º nível`,
    `PM do ${next}º nível`,
    `Uma habilidade de classe do ${next}º nível`,
  ];
  if (next % 2 === 0) {
    benefits.push("+1 em todas as perícias");
  }
  return {
    applicable: true,
    benefits,
    alternative: "Trocar uma habilidade escolhida antes por outra que poderia ter escolhido",
  };
}

/** CD da busca: 20 + metade do nível, com +5 se ousada (LB p. 278). */
export function questDc(level, bold) {
  return 20 + Math.floor(level / 2) + (bold ? 5 : 0);
}

/** Sorteia a 3ª perícia da busca com 2d12 na Tabela 6-6. */
export function rollThirdSkill(rng) {
  const roll = randomInt(rng, 1, 12) + randomInt(rng, 1, 12);
  return { roll, skill: TABLE_6_6[roll] };
}

/** Quantidade de castigos e recompensas da busca (Tabela 6-7, LB p. 279). */
export function questOutcome(successes, bold) {
  const b = bold ? 1 : 0;
  if (successes === 0) return { punishments: 1, rewards: 0 };
  if (successes === 1) return { punishments: 0, rewards: 0 };
  if (successes === 2) return { punishments: 0, rewards: 1 + b };
  if (successes === 3) return { punishments: 0, rewards: 2 + b };
  throw new RangeError(`Número de sucessos inválido: ${successes}`);
}

/** Ganho em T$ de uma semana de sustento (CD 15, LB p. 122). */
export function sustenanceWeek(result) {
  return result >= 15 ? 1 + (result - 15) : 0;
}

/** Soma de 1 a 4 semanas de sustento, validando todos os resultados. */
export function sustenanceTotal(results) {
  if (!Array.isArray(results) || results.length < 1 || results.length > 4) {
    throw new RangeError("Sustento exige de 1 a 4 resultados semanais.");
  }
  for (const r of results) {
    if (typeof r !== "number" || !Number.isFinite(r)) {
      throw new RangeError(`Resultado semanal inválido: ${r}`);
    }
  }
  const weeks = results.map(sustenanceWeek);
  const total = weeks.reduce((sum, value) => sum + value, 0);
  return { weeks, total };
}

/** Converte valor em T$ para TC inteiros, arredondando para cima só no fim. */
function toTc(valueInTs) {
  return Math.ceil(valueInTs * 10 - 1e-9);
}

/** Formata uma quantidade em TC inteiros para "T$ X e Y TC", "T$ X" ou "Y TC". */
export function formatMoney(tc) {
  const ts = Math.floor(tc / 10);
  const remTc = tc % 10;
  if (ts > 0 && remTc > 0) return `T$ ${ts.toLocaleString("pt-BR")} e ${remTc} TC`;
  if (ts > 0) return `T$ ${ts.toLocaleString("pt-BR")}`;
  if (remTc > 0) return `${remTc} TC`;
  return "T$ 0";
}

/** Planejamento de fabricação: CD, testes e matéria-prima em TC (LB p. 122 e 167). */
export function craftPlan({
  price,
  kind,
  complex = false,
  weeks = 1,
  double = false,
  improvements,
  existingImprovements,
}) {
  if (typeof price !== "number" || !Number.isFinite(price) || price <= 0) {
    throw new RangeError(`Preço inválido: ${price}`);
  }
  if (kind !== "consumable" && kind !== "common" && kind !== "superior") {
    throw new RangeError(`Tipo de fabricação inválido: ${kind}`);
  }

  const baseDc = complex ? 20 : 15;

  if (kind === "superior") {
    const n = improvements;
    if (!Number.isInteger(n) || n < 1 || n > 4) {
      throw new RangeError(`Número de melhorias inválido: ${n}`);
    }
    const hasExisting = existingImprovements !== undefined && existingImprovements !== null;
    const k = hasExisting ? existingImprovements : 0;
    if (hasExisting && (!Number.isInteger(k) || k < 0 || k >= n)) {
      throw new RangeError(`Melhorias existentes inválidas: ${k} para destino ${n}`);
    }

    const itemPrice = price + IMPROVEMENT_PRICES[n];
    const diffPrice = hasExisting
      ? IMPROVEMENT_PRICES[n] - (k > 0 ? IMPROVEMENT_PRICES[k] : 0)
      : itemPrice;
    const unitMaterialTc = toTc(diffPrice / 3);
    return {
      dc: baseDc + 5 * n,
      tests: 1,
      perTest: 1,
      unitMaterialTc,
      blockMaterialTc: unitMaterialTc,
      itemPrice,
    };
  }

  if (!Number.isInteger(weeks) || weeks < 1 || weeks > 4) {
    throw new RangeError(`Semanas inválidas: ${weeks}`);
  }
  const perTest = kind === "consumable" ? (double ? 14 : 7) : 1;
  const unitMaterialTc = toTc(price / 3);
  const blockMaterialTc = toTc((price / 3) * perTest * weeks);
  return {
    dc: baseDc,
    tests: weeks,
    perTest,
    unitMaterialTc,
    blockMaterialTc,
    itemPrice: price,
  };
}

/** Resultado da fabricação após os testes. */
export function craftOutcome(plan, { passed, existing = false, failedBy5 = false }) {
  const passedCount = typeof passed === "boolean" ? (passed ? plan.tests : 0) : Number(passed);
  if (!Number.isInteger(passedCount) || passedCount < 0 || passedCount > plan.tests) {
    throw new RangeError(`Número de testes aprovados inválido: ${passed}`);
  }
  const made = passedCount * plan.perTest;
  const failedWeeks = plan.tests - passedCount;
  let materialUsedTc = 0;
  if (passedCount === plan.tests) {
    materialUsedTc = plan.blockMaterialTc;
  } else if (passedCount > 0) {
    materialUsedTc = toTc((plan.itemPrice / 3) * plan.perTest * passedCount);
  }
  const itemRuined = Boolean(existing && passedCount === 0 && failedBy5);
  return { made, failedWeeks, materialUsedTc, itemRuined };
}

/** Perda da Ruína (menor = ¼, maior = ½) na Tabela 3-1 (LB p. 140). */
export function ruinLoss(level, severity) {
  if (severity !== "minor" && severity !== "major") {
    throw new RangeError(`Gravidade de ruína inválida: ${severity}`);
  }
  const isMinor = severity === "minor";
  if (level === 1) {
    const frac = isMinor ? "¼" : "½";
    return {
      amount: null,
      text: `Perde ${frac} do dinheiro inicial do 1º nível (4d6) em dinheiro ou itens, à escolha do jogador. Se não puder pagar, sofre Abalo.`,
    };
  }
  const base = STARTING_MONEY[level];
  if (typeof base !== "number") {
    throw new RangeError(`Nível inválido: ${level}`);
  }
  const amount = Math.round(base * (isMinor ? 0.25 : 0.5));
  return {
    amount,
    text: `Perde T$ ${amount.toLocaleString("pt-BR")} em dinheiro ou itens, à escolha do jogador. Se não puder pagar, sofre Abalo.`,
  };
}

/** Linha de resumo do treinamento para narrar. */
export function summarizeTraining({ level, attr, desc = "", paid = false, successes }) {
  const dc = trainingDc(level);
  const paidPart = paid ? `, pago T$ ${trainingCost(level).toLocaleString("pt-BR")}` : "";
  const descPart = desc ? ` (${desc})` : "";
  const plural = successes === 1 ? "" : "s";
  const resultPart = successes >= 2 ? "Escolhe 1 benefício do próximo nível." : "Nada acontece.";
  return `Treinamento${descPart} com ${attr}, CD ${dc}${paidPart}: ${successes} sucesso${plural}. ${resultPart}`;
}

/** Linha de resumo do trabalho (sustento ou fabricação) para narrar. */
export function summarizeWork(params) {
  if (params.mode === "craft") {
    const {
      itemName,
      kind,
      weeks = 1,
      plan,
      outcome,
      existing = false,
      improvements = 1,
      existingImprovements = 0,
    } = params;
    if (kind === "superior") {
      const label = existing
        ? `${itemName}: ${existingImprovements} → ${improvements} melhoria${improvements > 1 ? "s" : ""}`
        : `${itemName} superior (${improvements} melhoria${improvements > 1 ? "s" : ""})`;
      let resultText;
      if (outcome.made > 0) {
        resultText = `Pronto: ${label}. Material gasto: ${formatMoney(outcome.materialUsedTc)}.`;
      } else if (outcome.itemRuined) {
        resultText = "Falhou por 5 ou mais: o item se estraga (LB p. 167).";
      } else {
        resultText = existing
          ? "Falhou: a melhoria não foi aplicada, e o item continua como estava."
          : "Falhou: o item não fica pronto. O personagem fica só com o material.";
      }
      return `Fabricou (${label}), CD ${plan.dc}: ${resultText}`;
    }

    const kindLabel = kind === "consumable" ? "consumível" : "item comum";
    const weekLabel = `${weeks} semana${weeks > 1 ? "s" : ""}`;
    const label = `${itemName} · ${kindLabel} · ${weekLabel}`;
    const madeText = `${outcome.made} × ${itemName} pront${outcome.made === 1 ? "o" : "os"}. Material usado: ${formatMoney(outcome.materialUsedTc)}.`;
    const lostText = outcome.failedWeeks
      ? ` ${outcome.failedWeeks} semana${outcome.failedWeeks > 1 ? "s" : ""} com falha: sem item, o personagem fica só com o material.`
      : "";
    return `Fabricou (${label}), CD ${plan.dc}: ${madeText}${lostText}`;
  }

  const { weeks, skill = "Ofício", total } = params;
  const weekLabel = `${weeks} semana${weeks > 1 ? "s" : ""}`;
  return `Trabalhou ${weekLabel} com ${skill || "Ofício"}: T$ ${total.toLocaleString("pt-BR")}.`;
}
