// Versão melhorada de uma criatura, recalculada pelas tabelas de criação de ameaças.
import { createModificationPlan, getThreatParameters, THREAT_CHALLENGE_ORDER } from "./threatCreationRules.js";

const ELITE_ADJECTIVES_BY_TYPE = {
  animal:    ["Enfurecido",  "Raivoso",   "Feroz"],
  construct: ["Reforçado",   "Blindado",  "Avançado"],
  spirit:    ["Perturbado",  "Furioso",   "Primordial"],
  humanoid:  ["Elite",       "Veterano",  "Campeão"],
  monster:   ["Mutante",     "Colossal",  "Ancestral"],
  undead:    ["Corrompido",  "Sombrio",   "Amaldiçoado"]
};

// Returns the smallest CR in THREAT_CHALLENGE_ORDER that is >= cr.
function snapToValidCRAtOrAbove(cr) {
  return THREAT_CHALLENGE_ORDER.find(v => v >= cr) ?? THREAT_CHALLENGE_ORDER[THREAT_CHALLENGE_ORDER.length - 1];
}

function getEliteAdjective(type, crDelta) {
  const adjectives = ELITE_ADJECTIVES_BY_TYPE[type] || ["Elite", "Avançado", "Ancestral"];
  if (crDelta <= 1) return adjectives[0];
  if (crDelta <= 3) return adjectives[1];
  return adjectives[2];
}

// Maps each creature save (fortitude/reflex/will) to its table slot (strong/medium/weak)
// and returns the corresponding target CR table value for each save.
function assignScaledSaves(baseStats, baseParams, targetParams) {
  const paramKeys = ["strong", "medium", "weak"];
  const result = {};
  for (const saveKey of ["fortitude", "reflex", "will"]) {
    const base = baseStats[saveKey];
    if (typeof base !== "number") { result[saveKey] = null; continue; }
    let bestParam = "medium";
    let bestDist = Infinity;
    for (const param of paramKeys) {
      const dist = Math.abs(base - baseParams.saves[param]);
      if (dist < bestDist) { bestDist = dist; bestParam = param; }
    }
    result[saveKey] = targetParams.saves[bestParam];
  }
  return result;
}

function extractAttackName(actionText) {
  if (!actionText) return null;
  const match = actionText.match(/^([A-Za-zÀ-ÿ\s]+?)(?=\s*[+-]\d)/);
  return match ? match[1].trim() : null;
}

// Generates a scaled "elite" variant of baseCreature at targetCR using T20 table parameters.
// Returns null if the required table entries are unavailable.
export function createEliteVariant(baseCreature, targetCR) {
  const snappedTargetCR = snapToValidCRAtOrAbove(targetCR);
  const role = baseCreature.role || "solo";
  let plan, baseParams, targetParams;
  try {
    plan = createModificationPlan(baseCreature, {
      baseRole: role,
      targetChallengeRating: snappedTargetCR,
      targetRole: role
    });
    baseParams = getThreatParameters(role, snapToValidCRAtOrAbove(baseCreature.challengeRating));
    targetParams = getThreatParameters(role, snappedTargetCR);
  } catch {
    return null;
  }

  const baseStats = baseCreature.stats || {};
  const crDelta = snappedTargetCR - baseCreature.challengeRating;
  const adjective = getEliteAdjective(baseCreature.type, crDelta);
  const scaledSaves = assignScaledSaves(baseStats, baseParams, targetParams);

  const scaledActions = (baseCreature.actions ?? []).map(action => {
    const attackName = extractAttackName(action.text ?? "") ?? action.name ?? "Ataque";
    return {
      name: action.name ?? "Corpo a Corpo",
      text: `${attackName} +${targetParams.attack} (dano médio ${targetParams.averageDamage})`,
      originalText: action.text ?? null
    };
  });

  return {
    id: `${baseCreature.id}-elite-cr${snappedTargetCR}`,
    name: `${baseCreature.name} ${adjective}`,
    challengeRating: snappedTargetCR,
    type: baseCreature.type,
    subtype: baseCreature.subtype ?? null,
    role,
    roleMetadata: baseCreature.roleMetadata ?? null,
    roleSource: "generated",
    size: baseCreature.size ?? null,
    generated: true,
    baseCreatureId: baseCreature.id,
    baseCreatureName: baseCreature.name,
    stats: {
      defense: plan.target.stats.defense,
      hitPoints: plan.target.stats.hitPoints,
      ...scaledSaves,
      initiative: baseStats.initiative ?? null,
      perception: baseStats.perception ?? null,
      senses: baseStats.senses ?? null,
      speedText: baseStats.speedText ?? null,
      attributes: baseStats.attributes ?? null,
      defensesText: null,
    },
    actions: scaledActions,
    abilities: baseCreature.abilities ?? [],
    skillsText: baseCreature.skillsText ?? null,
    equipment: baseCreature.equipment ?? null,
    treasure: baseCreature.treasure ?? null,
    sourceRules: null,
  };
}
