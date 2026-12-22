import { getThreatRole, inferThreatRole } from "../threatCreationRules.js";
import { sourceByCreatureId } from "./sources.js";

// Ameaças de Arton, tabelas 2-3 A, B e C. Colunas usadas: ataque, Defesa,
// resistência forte, média e fraca, e PV.
const THREAT_STATS = {
  solo: {
    3: [14, 21, 15, 9, 3, 105],
    4: [16, 23, 16, 10, 4, 140],
    5: [17, 24, 17, 11, 5, 200],
    6: [20, 27, 18, 12, 6, 240],
    7: [24, 31, 20, 14, 7, 280],
    8: [26, 33, 21, 15, 8, 320],
    9: [27, 34, 21, 15, 9, 360],
    10: [29, 36, 22, 16, 10, 400],
    11: [34, 41, 24, 18, 11, 550],
    12: [36, 43, 26, 20, 12, 600],
    13: [37, 44, 26, 20, 13, 650],
    14: [39, 46, 28, 22, 14, 700],
    15: [43, 50, 28, 22, 15, 750],
  },
  minion: {
    1: [11, 15, 10, 5, 1, 9],
    3: [16, 20, 14, 9, 4, 21],
    4: [17, 22, 15, 10, 5, 28],
    5: [20, 23, 16, 11, 6, 40],
    6: [24, 26, 17, 12, 7, 48],
    7: [26, 30, 19, 14, 8, 56],
    8: [27, 32, 20, 15, 9, 64],
    9: [29, 33, 20, 15, 10, 72],
    10: [34, 35, 21, 16, 11, 80],
  },
  special: {
    5: [15, 22, 17, 11, 5, 140],
    6: [18, 25, 18, 12, 6, 168],
    7: [22, 29, 20, 14, 7, 196],
    8: [24, 31, 21, 15, 8, 224],
    9: [25, 32, 21, 15, 9, 252],
    10: [27, 34, 22, 16, 10, 280],
    11: [32, 39, 24, 18, 11, 385],
    12: [34, 41, 26, 20, 12, 420],
    13: [35, 42, 26, 20, 13, 455],
    14: [37, 44, 28, 22, 14, 490],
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
  const context = `${base.id} ND ${nd}`;
  const stats = {
    ...base.stats,
    initiative: base.stats.initiative + (sheet.trained[0] ? trained : halfLevel),
    perception: base.stats.perception + (sheet.trained[1] ? trained : halfLevel),
    defense: base.stats.defense + defense,
    hitPoints: base.stats.hitPoints + hitPoints,
    ...(form.defenses ? { defensesText: replaceChecked(base.stats.defensesText, [form.defenses], `${context} defesas`) } : {})
  };
  const saves = ["fortitude", "reflex", "will"].sort((left, right) => base.stats[right] - base.stats[left]);
  for (const [index, delta] of [strong, medium, weak].entries()) stats[saves[index]] += delta;
  const manaPoints = form.manaPoints ?? sheet.manaPoints;
  if (manaPoints) stats.manaPoints = manaPoints;

  for (const name of [...Object.keys(form.swaps ?? {}), ...Object.keys(form.replace ?? {}), ...Object.keys(form.costs ?? {})]) {
    if (!base.abilities.some((ability) => ability.name === name)) {
      throw new Error(`${context}: habilidade "${name}" ausente na ficha base`);
    }
  }
  const abilities = base.abilities.map((ability) => form.replace?.[ability.name] ?? {
    ...ability,
    text: replaceChecked(ability.text, form.swaps?.[ability.name] ?? [], `${context} ${ability.name}`),
    ...(form.costs?.[ability.name] ? { cost: form.costs[ability.name] } : {})
  });
  for (const extra of form.extraAbilities ?? []) abilities.push({ ...extra, timing: null });

  const attackBonus = sheet.attack === null ? null : sheet.attack + attack;
  const actions = base.actions.map((action, index) => ({
    ...action,
    text: Array.isArray(form.actions[index])
      ? replaceChecked(action.text, form.actions[index], `${context} ${action.name}`)
      : form.actions[index].replace(/\{A([+-]\d+)?\}/g, (_, delta) => String(attackBonus + Number(delta ?? 0)))
  }));
  return withPlaneOrigin(base, nd, role, {
    name: form.name ?? sheet.name ?? base.name,
    size: form.size ?? sheet.size ?? base.size,
    stats,
    actions,
    abilities,
    skillsText: base.skillsText?.replace(/\+(\d+)/g, (_, value) => `+${Number(value) + trained}`) ?? null,
    treasure: form.treasure ? replaceChecked(base.treasure, [form.treasure], `${context} tesouro`) : base.treasure
  }, sheet.originSuffix);
}
