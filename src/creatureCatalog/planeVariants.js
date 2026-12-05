import { getThreatRole, inferThreatRole } from "../threatCreationRules.js";
import { sourceByCreatureId } from "./sources.js";

// Ameaças de Arton, tabelas 2-3 A, B e C. Colunas usadas: ataque, Defesa,
// resistência forte, média e fraca, e PV.
const THREAT_STATS = {
  solo: {
    3: [14, 21, 15, 9, 3, 105],
    5: [17, 24, 17, 11, 5, 200],
    6: [20, 27, 18, 12, 6, 240],
    7: [24, 31, 20, 14, 7, 280],
    8: [26, 33, 21, 15, 8, 320],
    9: [27, 34, 21, 15, 9, 360],
    10: [29, 36, 22, 16, 10, 400],
    14: [39, 46, 28, 22, 14, 700],
    15: [43, 50, 28, 22, 15, 750],
  },
  minion: {
    1: [11, 15, 10, 5, 1, 9],
    3: [16, 20, 14, 9, 4, 21],
    4: [17, 22, 15, 10, 5, 28],
    5: [20, 23, 16, 11, 6, 40],
    7: [26, 30, 19, 14, 8, 56],
    8: [27, 32, 20, 15, 9, 64],
    9: [29, 33, 20, 15, 10, 72],
  },
  special: {
    5: [15, 22, 17, 11, 5, 140],
    8: [24, 31, 21, 15, 8, 224],
    9: [25, 32, 21, 15, 9, 252],
    11: [32, 39, 24, 18, 11, 385],
    13: [35, 42, 26, 20, 13, 455],
  },
};

export function withPlaneOrigin(base, nd, role, patch, suffix = "") {
  const origin = base.source ?? sourceByCreatureId[base.id];
  const description = `Adaptação de ${base.name}, ND ${base.challengeRating} (${origin.book}, p. ${origin.bookPage}), para o ND ${nd} pela tabela de Ameaças de Arton (p. 387)${suffix}.`;
  const source = { book: "Masmorra de Práxis" };
  const { confidence, reason } = inferThreatRole({ role });
  return {
    ...base,
    ...patch,
    id: `${base.id}-nd-${nd}`,
    challengeRating: nd,
    regionalVariantOf: base.id,
    adaptedFrom: base.name,
    source,
    sources: [source],
    description: [...(base.description ?? []), description],
    role,
    roleMetadata: getThreatRole(role),
    roleConfidence: confidence,
    roleInferenceReason: reason,
    roleSource: "explicit"
  };
}

function replaceChecked(text, replacements, context) {
  for (const [from, to] of replacements) {
    if (!text.includes(from)) throw new Error(`${context}: não achei "${from}"`);
    text = text.replaceAll(from, to);
  }
  return text;
}

function trainingBonus(nd) {
  return nd >= 15 ? 6 : nd >= 7 ? 4 : 2;
}

export function buildPlaneVariant(base, sheet, form) {
  const nd = form.nd;
  const role = sheet.role ?? inferThreatRole(base).role;
  const table = THREAT_STATS[role];
  const [attack, defense, ...resistancesAndHp] = table[nd].map((value, index) =>
    value - table[base.challengeRating][index]
  );
  const [strong, medium, weak, hitPoints] = resistancesAndHp;
  const halfLevel = Math.floor(nd / 2) - Math.floor(base.challengeRating / 2);
  const trained = halfLevel + trainingBonus(nd) - trainingBonus(base.challengeRating);
  const stats = {
    ...base.stats,
    initiative: base.stats.initiative + (sheet.trained[0] ? trained : halfLevel),
    perception: base.stats.perception + (sheet.trained[1] ? trained : halfLevel),
    defense: base.stats.defense + defense,
    hitPoints: base.stats.hitPoints + hitPoints
  };
  const saves = ["fortitude", "reflex", "will"].sort((left, right) => base.stats[right] - base.stats[left]);
  for (const [index, delta] of [strong, medium, weak].entries()) stats[saves[index]] += delta;
  if (sheet.manaPoints) stats.manaPoints = sheet.manaPoints;

  const context = `${base.id} ND ${nd}`;
  for (const name of Object.keys(form.swaps)) {
    if (!base.abilities.some((ability) => ability.name === name)) {
      throw new Error(`${context}: habilidade "${name}" ausente na ficha base`);
    }
  }
  const abilities = base.abilities.map((ability) => ({
    ...ability,
    text: replaceChecked(ability.text, form.swaps[ability.name] ?? [], `${context} ${ability.name}`)
  }));
  for (const extra of form.extraAbilities ?? []) abilities.push({ ...extra, timing: null });

  const attackBonus = sheet.attack === null ? null : sheet.attack + attack;
  const actions = base.actions.map((action, index) => ({
    ...action,
    text: form.actions[index].replaceAll("{A}", String(attackBonus))
  }));
  return withPlaneOrigin(base, nd, role, {
    name: form.name ?? sheet.name ?? base.name,
    size: sheet.size ?? base.size,
    stats,
    actions,
    abilities,
    skillsText: base.skillsText?.replace(/\+(\d+)/g, (_, value) => `+${Number(value) + trained}`) ?? null,
    treasure: form.treasure ? replaceChecked(base.treasure, [form.treasure], `${context} tesouro`) : base.treasure
  }, sheet.originSuffix);
}
