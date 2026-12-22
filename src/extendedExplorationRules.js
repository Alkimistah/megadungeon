// Leitura do perfil da Masmorra: regras, faixa, ações e tempo de cada andar.
export const BOSS_FLOOR = 10;
export const DEFAULT_BASE_MINUTES = 10;

export function getFloorRules(profile, floor) {
  return profile.extendedExploration.progressByFloor[floor] || null;
}

export function getTier(profile, floor) {
  return profile.extendedExploration.tiers.find((tier) => tier.floors.includes(floor)) || null;
}

export function getCategory(profile, categoryId) {
  return profile.extendedExploration.categories[categoryId] || {
    label: categoryId,
    challengeByTier: { default: 0 }
  };
}

export function getCategoryChallenge(category, tier) {
  return category.challengeByTier[tier?.id] ?? category.challengeByTier.default ?? 0;
}

export function getApproach(profile, approachId) {
  return profile.extendedExploration.approaches.find((approach) => approach.id === approachId)
    || profile.extendedExploration.approaches[0];
}

export function getFloorApproaches(profile, floor) {
  const approachIds = profile.extendedExploration.approachIdsByFloor?.[floor];

  if (!approachIds?.length) return profile.extendedExploration.approaches;

  const approachesById = new Map(profile.extendedExploration.approaches.map((approach) => [approach.id, approach]));

  return approachIds
    .map((approachId) => approachesById.get(approachId))
    .filter(Boolean);
}

export function getExplorationMinutes(profile, floor, approach) {
  const baseMinutes = profile.extendedExploration.baseMinutesByFloor?.[floor] || DEFAULT_BASE_MINUTES;
  const multiplier = approach.timeMultiplier || 1;

  return Math.max(Math.round(baseMinutes * multiplier), 1);
}

export function getUsedApproachLabels(profile, floor, usedApproachIds) {
  const approachesById = new Map(getFloorApproaches(profile, floor).map((approach) => [approach.id, approach]));

  return [...usedApproachIds]
    .map((approachId) => approachesById.get(approachId)?.label)
    .filter(Boolean);
}
