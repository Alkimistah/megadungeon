// Encontros próprios da Floresta (11 a 20): armadilha com escolta, elite e emboscada do falso descanso.
import { calculateCombatND } from "./challenge.js";
import { createEliteVariant } from "./creatureEliteVariant.js";
import { assignCreatureProfile } from "./creatures.js";
import {
  canUseEcologyQuantity,
  getCreatureEcologyWeight,
  getEcologyGroupWeight,
  pickEcologyWeighted
} from "./encounterEcology.js";
import { eliteAuxiliaries, forestPool } from "./encounterGroupComposition.js";
import {
  canComposeNodeAnimals,
  encounterFitsMap,
  filterEncounterCatalog,
  filterNodeCreatureCatalog,
  filterNodePlacement,
  getAllowedCatalog,
  getCreatureComposition,
  getCreatureGroupTarget,
  getCreatureSummary,
  getEncounterCreatureSummary,
  getMixedChallengePairs,
  getNodeAnimalCommunityContext,
  getNodeCreatureCatalog,
  getNodeEcology,
  getTerrainName,
  getTrapSummary,
  pickExactCreatureForChallenge,
  reassignUncomposableCreatureType,
  resolveCreatureGroup
} from "./encounterGroups.js";
import { createResolvedEncounter, getEncounterSeed } from "./encounterResolver.js";
import { usesForestRules } from "./floorProfiles/profileRules.js";
import { getCommunityAnimals } from "./forestAnimalCommunities.js";
import { createRng } from "./random.js";
import { getEligibleForestTraps, getForestEscortTarget, pickWeightedTrap, withTrapRole } from "./traps.js";

export function getEscortGroups(catalog, target, ecology) {
  const groups = catalog.flatMap(creature => {
    const options = [];
    for (let quantity = 1; quantity <= 12; quantity++) {
      const item = getCreatureSummary(creature, quantity);
      const rating = calculateCombatND([item]);
      if (rating > target) break;
      if (rating !== target || !canUseEcologyQuantity(creature, quantity)) continue;
      const weight = ecology ? getCreatureEcologyWeight(creature, ecology.context, ecology.rules, "humanoid")
        * getEcologyGroupWeight(creature, quantity) : 1;
      options.push({ items: [item], count: quantity, weight });
    }
    return options;
  });
  for (const { pair, weight } of getMixedChallengePairs(catalog, target, "humanoid", ecology)) {
    groups.push({ items: pair.map(creature => getCreatureSummary(creature, 1)), count: 2, weight });
  }
  return groups;
}

export function getForestEscortCatalog(node, profile) {
  const ecology = getNodeEcology(node, profile);
  const rules = profile.creatureRules;
  const catalog = filterNodePlacement(node, profile, filterEncounterCatalog(node, getAllowedCatalog(
    rules.allowedCreatureIdsByFloor?.[node.level] ?? rules.allowedCreatureIds, profile
  ), ecology).filter(creature => creature.type === "humanoid"));
  return { catalog, ecology };
}

export function resolveForestTrapNode(node, profile, { seed, tacticalLayout = node.tacticalLayout }) {
  const rng = createRng(seed);
  const maximumChallenge = node.challenge.encounter;
  const candidates = getEligibleForestTraps(profile, { maximumChallenge });
  const { catalog, ecology } = getForestEscortCatalog(node, profile);
  let escortFailed = false;
  while (candidates.length) {
    if (escortFailed && candidates.some(candidate => candidate.mode === "standalone")) {
      // Escolta obrigatória falhou: a saída garantida é uma armadilha avulsa.
      candidates.splice(0, candidates.length, ...candidates.filter(candidate => candidate.mode === "standalone"));
    }
    const selected = pickWeightedTrap(candidates, maximumChallenge, rng);
    candidates.splice(candidates.indexOf(selected), 1);
    const trap = withTrapRole(selected, "primary", maximumChallenge);
    const required = trap.mode === "requiresEscort";
    const target = getForestEscortTarget(trap.challengeRating);
    if (target && (required || rng() < 0.25)) {
      const groups = getEscortGroups(catalog, target, ecology);
      while (groups.length) {
        const group = pickEcologyWeighted(rng, groups);
        groups.splice(groups.indexOf(group), 1);
        const items = [...group.items, getTrapSummary(trap)];
        if (encounterFitsMap({ ...node, trap }, tacticalLayout, profile.id, seed, items, group.count)) {
          return { trap, items: group.items, creatureTarget: target };
        }
      }
    }
    if (!required && encounterFitsMap({ ...node, trap }, tacticalLayout, profile.id, seed, [getTrapSummary(trap)], 0)) {
      return { trap, items: [], creatureTarget: 0 };
    }
    if (required) escortFailed = true;
  }
  return { trap: null, items: [], creatureTarget: 0 };
}

const ELITE_FIT_ATTEMPTS = 8;

// Comunidade do elite v6: a gravada (rerrolagem) ou uma sorteada pelo peso entre as que
// têm animal no catálogo do nó.
function pickEliteCommunity(context, catalog, rng, animalCommunityId) {
  if (!context) return null;
  if (animalCommunityId) return context.communities.find(community => community.id === animalCommunityId) ?? null;
  const options = context.communities
    .filter(community => (Number.isFinite(community.weight) ? community.weight : 1) > 0)
    .filter(community => getCommunityAnimals(catalog, community, context.terrainTag).length)
    .map(community => ({ community, weight: Number.isFinite(community.weight) ? community.weight : 1 }));
  return options.length ? pickEcologyWeighted(rng, options).community : null;
}

function* withinSheets(groups, maxHelperSheets) {
  if (maxHelperSheets < 1) return;
  for (const group of groups) if (group.length <= maxHelperSheets) yield group;
}

export function getForestCompositionCreatures(items) {
  return items.map(item => item.generated
    ? { id: item.creatureData.baseCreatureId, quantity: item.quantity, eliteChallenge: item.challengeRating }
    : { id: item.creatureId, quantity: item.quantity });
}

export function resolveForestElite(node, profile, {
  seed, tacticalLayout = node.tacticalLayout, rng = createRng(seed), variant, originalComposition, animalCommunityId,
  rangedWeight = 1, extraTrap, allowLowerTarget = false
}) {
  const communityContext = getNodeAnimalCommunityContext(node, profile);
  const ecology = getNodeEcology(node, profile);
  const rules = profile.creatureRules;
  const candidates = getAllowedCatalog(
    rules.allowedCreatureIdsByFloor?.[node.level] ?? rules.allowedCreatureIds, profile
  );
  const catalog = filterNodeCreatureCatalog(node, profile, candidates, ecology).map(creature => ({
    creature,
    order: -Math.log(1 - rng()) / (ecology ? getCreatureEcologyWeight(creature, ecology.context, ecology.rules) : 1)
      / (rangedWeight !== 1 && creature.actions?.some(action => /distância/i.test(action.name)) ? rangedWeight : 1)
  })).sort((a, b) => a.order - b.order).map(entry => entry.creature);
  // Geração 6: a principal animal e os auxiliares dela saem de uma só comunidade; a
  // principal pode ser a versão melhorada de um animal da comunidade.
  const community = pickEliteCommunity(communityContext, catalog, rng, animalCommunityId);
  const communityAnimals = community ? getCommunityAnimals(catalog, community, communityContext.terrainTag) : [];
  const inCommunity = new Set(communityAnimals.map(creature => creature.id));
  const upgrades = new Map();
  const upgradeOf = (creature, rating) => {
    const key = `${creature.id}:${rating}`;
    if (!upgrades.has(key)) {
      const upgraded = createEliteVariant(creature, rating);
      upgrades.set(key, upgraded?.challengeRating === rating ? upgraded : null);
    }
    return upgrades.get(key);
  };
  // Cada animal da comunidade concorre na posição sorteada da própria ficha: com o ND
  // da principal entra como está; abaixo dele, pela versão melhorada.
  const principalsFor = principalND => {
    if (!communityContext) return catalog.filter(c => c.challengeRating === principalND);
    return catalog.flatMap(c => {
      if (c.type !== "animal") return !animalCommunityId && c.challengeRating === principalND ? [c] : [];
      if (!inCommunity.has(c.id) || !(c.challengeRating > 0)) return [];
      if (c.challengeRating === principalND) return [c];
      return c.challengeRating < principalND ? [upgradeOf(c, principalND)].filter(Boolean) : [];
    });
  };
  const variants = variant ? [variant] : extraTrap !== undefined ? ["eliteGroup", "eliteSingle"] : rng() < 0.1
    ? ["eliteTrap", "eliteGroup", "eliteSingle"] : ["eliteGroup", "eliteTrap", "eliteSingle"];
  const traps = variant ? [node.trap].filter(Boolean) : getEligibleForestTraps(profile, { maximumChallenge: 1, mode: "standalone" })
    .filter(trap => trap.challengeRating === 1).map(trap => withTrapRole(trap, "incidental", 1));
  const target = variant ? node.challenge.creatures + (variant === "eliteTrap" ? 1 : 0) : node.challenge.encounter;
  const minimum = variant || (extraTrap !== undefined && !allowLowerTarget) ? target : target - 1;
  // Com preferência, a ordem ponderada do catálogo vale também entre NDs de auxiliares.
  const orderAuxiliaries = pool => rangedWeight === 1
    ? pool.sort((a, b) => b.challengeRating - a.challengeRating)
    : pool;
  for (let rating = target; rating >= minimum; rating--) {
    for (const recipe of variants) {
      const principalND = recipe === "eliteSingle" ? rating : rating - 1;
      const auxiliaries = orderAuxiliaries(catalog.filter(c => c.challengeRating > 0 && c.challengeRating < principalND));
      // Cada recorte por tipo tem sua própria memória de estados sem saída.
      const deadByPool = new Map();
      for (const principal of principalsFor(principalND)) {
        const leader = { creature: principal, quantity: 1 };
        const fromCommunity = communityContext && principal.type === "animal";
        let helpers = [[]];
        if (recipe === "eliteGroup" && fromCommunity) {
          const baseId = principal.baseCreatureId ?? principal.id;
          const pool = orderAuxiliaries(communityAnimals.filter(c =>
            c.id !== baseId && c.challengeRating > 0 && c.challengeRating < principalND));
          helpers = withinSheets(eliteAuxiliaries(pool, leader, rating), community.maxSheets - 1);
        } else if (recipe === "eliteGroup") {
          const pool = forestPool(auxiliaries, principal.type, rng, { strict: true });
          const key = [...new Set(pool.map(creature => creature.type))].sort().join(",");
          if (!deadByPool.has(key)) deadByPool.set(key, new Map());
          helpers = eliteAuxiliaries(pool, leader, rating, deadByPool.get(key));
        }
        // Limita as conferências de grade por principal; a próxima principal recomeça.
        let attempts = 0;
        for (const group of helpers) {
          if (attempts >= ELITE_FIT_ATTEMPTS) break;
          const items = [leader, ...group].map(({ creature, quantity }) => getEncounterCreatureSummary(creature, quantity));
          if (originalComposition && getCreatureComposition(items) === originalComposition) continue;
          attempts++;
          for (const trap of recipe === "eliteTrap" ? traps : [extraTrap ?? null]) {
            const all = trap ? [...items, getTrapSummary(trap)] : items;
            const count = items.reduce((sum, item) => sum + item.quantity, 0);
            if (encounterFitsMap({ ...node, trap }, tacticalLayout, profile.id, seed, all, count)) {
              // A variação de armas vale para a rerrolagem; a geração grava só as fichas.
              const varied = [leader, ...group].map(({ creature, quantity }) => getEncounterCreatureSummary(creature, quantity, rng));
              return {
                items: varied, trap, creatureTarget: calculateCombatND(items), effectiveType: "elite", variant: recipe,
                composition: getForestCompositionCreatures(varied),
                ...(fromCommunity ? { animalCommunityId: community.id } : {})
              };
            }
          }
        }
      }
    }
  }
  // Sem elite viável: o gerador converte o nó e usa a busca normal com o alvo do andar.
  return { items: [], trap: null, creatureTarget: 0, effectiveType: "normal", variant: "normal" };
}

export function resolveForestAmbush(node, profile, { mapSeed } = {}) {
  if (!usesForestRules(profile.id) || node.scene?.kind !== "falseRest" || node.resolvedEncounter) return null;

  const target = node.challenge.encounter;
  const seed = `${getEncounterSeed(node, mapSeed)}:false-rest`;
  const rng = createRng(seed);
  const ambushNode = {
    ...node,
    type: "normal",
    challenge: { ...node.challenge, creatures: target }
  };
  assignCreatureProfile(ambushNode, profile, rng);
  if (ambushNode.creature?.type === "animal" && !canComposeNodeAnimals(ambushNode, profile)) {
    assignCreatureProfile(ambushNode, profile, rng, { excludeTypes: ["animal"] });
  }
  reassignUncomposableCreatureType(ambushNode, profile, rng);
  const { catalog, ecology } = getNodeCreatureCatalog(ambushNode, profile);
  const animalCommunities = getNodeAnimalCommunityContext(ambushNode, profile);
  const result = {};
  const items = resolveCreatureGroup(ambushNode, rng, catalog, ecology, { profileId: profile.id, seed, animalCommunities, result });
  const groupTarget = getCreatureGroupTarget(target);
  if (items.length && calculateCombatND(items) === groupTarget) {
    const encounter = createResolvedEncounter(ambushNode, items, seed);
    if (result.animalCommunityId) encounter.animalCommunityId = result.animalCommunityId;
    return encounter;
  }

  // Na geração 6, a última saída do combate de animais não traz animal fora de comunidade.
  const fallbackCatalog = animalCommunities && ambushNode.creature.type === "animal"
    ? catalog.filter(creature => creature.type !== "animal") : catalog;
  const creature = pickExactCreatureForChallenge({
    type: ambushNode.creature.type,
    targetChallenge: groupTarget,
    terrainName: getTerrainName(node),
    rng,
    catalog: fallbackCatalog,
    ecology
  });
  return creature ? createResolvedEncounter(ambushNode, [getCreatureSummary(creature, 1, rng)], seed) : null;
}
