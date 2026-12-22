// Regras de encontro que dependem da faixa. Único lugar que liga essas regras ao id do perfil:
// os sorteios recebem só o id, e uma faixa nova começa sem nenhuma delas.
const RULES_BY_PROFILE = {
  "dungeon-1-10": { groupComposition: true },
  "forest-11-20": { groupComposition: true, forest: true },
  // Sem a planta do lugar não há grade para conferir se o grupo cabe.
  "archipelago-21-30": { groupComposition: true, fitsOnlyWithLayout: true }
};

/** Expedição, cenas, comunidades de animais, armadilhas e mapas da Floresta. */
export function usesForestRules(profileId) {
  return RULES_BY_PROFILE[profileId]?.forest === true;
}

/** Sorteia líderes e auxiliares pela composição de grupo dos livros. */
export function usesGroupComposition(profileId) {
  return RULES_BY_PROFILE[profileId]?.groupComposition === true;
}

/** Diz se a composição só é conferida na grade quando a cena já tem planta. */
export function fitsOnlyWithLayout(profileId) {
  return RULES_BY_PROFILE[profileId]?.fitsOnlyWithLayout === true;
}
