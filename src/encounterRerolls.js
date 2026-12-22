// Rerrolagens de criaturas, escolta e armadilha de um encontro já resolvido.
import { calculateCombatND } from "./challenge.js";
import { createEliteVariant } from "./creatureEliteVariant.js";
import { hasEncounterAdjustments } from "./encounterCreatureHealth.js";
import { pickEcologyWeighted } from "./encounterEcology.js";
import {
  encounterFitsMap,
  getCreatureComposition,
  getCreatureGroupTarget,
  getEncounterCreatureSummary,
  getNodeAnimalCommunityContext,
  getNodeCreatureCatalog,
  getTrapSummary,
  groupFitsTacticalMap,
  resolveCreatureGroup
} from "./encounterGroups.js";
import { usesForestRules } from "./floorProfiles/profileRules.js";
import { composeAnimalCommunityGroup } from "./forestAnimalCommunities.js";
import { getEscortGroups, getForestEscortCatalog, resolveForestElite } from "./forestEncounters.js";
import { createRng } from "./random.js";
import {
  getEligibleForestTraps,
  getForestEscortTarget,
  pickReplacementTrap,
  pickWeightedTrap,
  withTrapRole
} from "./traps.js";

export function canRerollNodeCreatures(node) {
  return Boolean(node?.creature
    && ["normal", "elite"].includes(node.contentType || node.type)
    && !node.missionBindings?.length
    && !node.missionObjectives?.length
    && !node.fixedComposition
    && !node.fixedTacticalMap
    && !node.creature.creatureId
    && !hasEncounterAdjustments(node.resolvedEncounter)
    && node.resolvedEncounter?.items.some(item => item.kind === "creature"));
}

export function rerollNodeCreatures(node, profile, { tacticalLayout } = {}) {
  if (!canRerollNodeCreatures(node)) return null;

  const encounter = node.resolvedEncounter;
  const original = encounter.items.filter(item => item.kind === "creature");
  const originalComposition = getCreatureComposition(original);
  const variant = node.forestComposition?.variant;
  if (node.generationVersion >= 5 && variant?.startsWith("elite")) {
    const reroll = (encounter.creatureRerolls || 0) + 1;
    const result = resolveForestElite(node, profile, {
      seed: encounter.seed, tacticalLayout, variant, originalComposition,
      animalCommunityId: node.generationVersion >= 6
        ? encounter.animalCommunityId ?? node.forestComposition.animalCommunityId
        : undefined,
      ...(node.shortcut ? {
        rangedWeight: (tacticalLayout ?? node.tacticalLayout)?.preferRanged ? 4 : 1, extraTrap: node.trap
      } : {}),
      rng: createRng(`${encounter.seed}:creature-reroll:${reroll}`)
    });
    if (result.variant !== variant) return null;
    return { ...encounter, creatureRerolls: reroll,
      items: [...result.items, ...encounter.items.filter(item => item.kind !== "creature")],
      ...(result.animalCommunityId ? { animalCommunityId: result.animalCommunityId } : {}) };
  }
  const animalCommunities = getNodeAnimalCommunityContext(node, profile);
  if (animalCommunities && encounter.animalCommunityId) {
    // Geração 6: a mesma comunidade, sem repetir a composição; sem alternativa, null.
    const community = animalCommunities.communities.find(candidate => candidate.id === encounter.animalCommunityId);
    if (!community) return null;
    const reroll = (encounter.creatureRerolls || 0) + 1;
    const layout = tacticalLayout ?? node.tacticalLayout;
    const group = composeAnimalCommunityGroup({
      catalog: getNodeCreatureCatalog(node, profile).catalog,
      target: getCreatureGroupTarget(node.creature.targetChallenge ?? node.challenge.creatures),
      terrainTag: animalCommunities.terrainTag, communities: [community],
      rng: createRng(`${encounter.seed}:creature-reroll:${reroll}`),
      accepts: (entries, count) => groupFitsTacticalMap(node, layout, profile.id, encounter.seed, entries, count),
      upgrade: createEliteVariant, excludeComposition: originalComposition
    });
    if (!group) return null;
    const weaponRng = createRng(`${encounter.seed}:creature-reroll:${reroll}:weapons`);
    return {
      ...encounter,
      creatureRerolls: reroll,
      items: [
        ...group.entries.map(({ creature, quantity }) => getEncounterCreatureSummary(creature, quantity, weaponRng)),
        ...encounter.items.filter(item => item.kind !== "creature")
      ]
    };
  }
  // Com orçamento de criaturas, mira o mesmo alvo de resolveCreatureGroup: um grupo
  // gravado antes do ND de grupo do livro pode valer outro ND. Sem orçamento, mira
  // o ND do grupo efetivamente encontrado.
  const challenge = node.challenge?.creatures > 0
    ? getCreatureGroupTarget(node.creature.targetChallenge ?? node.challenge.creatures)
    : calculateCombatND(original);
  const { type } = node.creature;
  const { catalog: candidates, ecology } = getNodeCreatureCatalog(node, profile);
  // Combate de animais v6 que já saiu para outro tipo: continua sem animais.
  const catalog = candidates
    .filter(creature => ecology || !type || creature.type === type)
    .filter(creature => !animalCommunities || type !== "animal" || creature.type !== "animal");
  if (!catalog.length || challenge <= 0) return null;

  // O orçamento e a identidade da cena continuam sendo os do encontro original.
  const searchNode = {
    ...node,
    creature: { ...node.creature, type: type || null, targetChallenge: challenge }
  };
  const reroll = (encounter.creatureRerolls || 0) + 1;
  const rng = createRng(`${encounter.seed}:creature-reroll:${reroll}`);
  for (let attempt = 0; attempt < 32; attempt++) {
    const candidate = resolveCreatureGroup(searchNode, rng, catalog, ecology, {
      profileId: profile?.id, seed: encounter.seed, tacticalLayout,
      compositionSeed: `${encounter.seed}:${reroll}:${attempt}`
    });
    if (calculateCombatND(candidate) === challenge && getCreatureComposition(candidate) !== originalComposition) {
      return {
        ...encounter,
        creatureRerolls: reroll,
        items: [...candidate, ...encounter.items.filter(item => item.kind !== "creature")]
      };
    }
  }
  return null;
}

export function hasRecordedEncounterProgress(node, missions = []) {
  const encounterKey = `${node.resolvedEncounter?.seed}:`;
  return missions.some(mission =>
    mission.progress?.recordedEncounters?.some(key => key.startsWith(encounterKey)));
}

export function canRerollNodeEscort(node) {
  return Boolean(node?.trap
    && (node.contentType || node.type) === "trap"
    && node.generationVersion >= 5
    && getForestEscortTarget(node.trap.challengeRating) > 0
    && !node.missionBindings?.length
    && !node.missionObjectives?.length
    && !node.fixedComposition
    && !node.fixedTacticalMap
    && !hasEncounterAdjustments(node.resolvedEncounter)
    && node.resolvedEncounter?.items.some(item => item.kind === "creature"));
}

export function rerollNodeEscort(node, profile, { tacticalLayout = node?.tacticalLayout, objectives } = {}) {
  if (!canRerollNodeEscort(node)) return null;

  const encounter = node.resolvedEncounter;
  const target = getForestEscortTarget(node.trap.challengeRating);
  const originalComposition = getCreatureComposition(encounter.items.filter(item => item.kind === "creature"));
  const escortRerolls = (encounter.escortRerolls || 0) + 1;
  const rng = createRng(`${encounter.seed}:escort-reroll:${escortRerolls}`);
  const { catalog, ecology } = getForestEscortCatalog(node, profile);
  const groups = getEscortGroups(catalog, target, ecology)
    .filter(group => getCreatureComposition(group.items) !== originalComposition);
  while (groups.length) {
    const group = pickEcologyWeighted(rng, groups);
    groups.splice(groups.indexOf(group), 1);
    if (encounterFitsMap(node, tacticalLayout, profile.id, encounter.seed,
      [...group.items, getTrapSummary(node.trap)], group.count, objectives)) {
      return { ...encounter, escortRerolls,
        items: [...group.items, ...encounter.items.filter(item => item.kind !== "creature")] };
    }
  }
  return null;
}

function isNodeTrap(item, trap) {
  return item.kind === "trap" && item.trapId === trap.id && item.role === trap.role;
}

export function canRerollNodeTrap(node) {
  return Boolean(node?.trap
    && ["primary", "incidental"].includes(node.trap.role)
    && node.resolvedEncounter?.items.some(item => isNodeTrap(item, node.trap))
    && !node.fixedComposition
    && !node.fixedTacticalMap);
}

export function rerollNodeTrap(node, profile, { tacticalLayout = node?.tacticalLayout, objectives } = {}) {
  if (!canRerollNodeTrap(node)) return null;

  const current = node.resolvedEncounter;
  const trapRerolls = (current.trapRerolls || 0) + 1;
  const rng = createRng(`${current.seed}:trap-reroll:${trapRerolls}`);
  if (node.generationVersion >= 5 && usesForestRules(profile.id)) {
    const count = current.items.filter(item => item.kind === "creature").reduce((sum, item) => sum + item.quantity, 0);
    const mode = count && node.forestComposition?.variant !== "eliteTrap" ? undefined : "standalone";
    const candidates = getEligibleForestTraps(profile, { maximumChallenge: node.trap.challengeRating, mode })
      .filter(candidate => candidate.challengeRating === node.trap.challengeRating && candidate.id !== node.trap.id);
    while (candidates.length) {
      const candidate = pickWeightedTrap(candidates, node.trap.challengeRating, rng);
      candidates.splice(candidates.indexOf(candidate), 1);
      const trap = withTrapRole(candidate, node.trap.role, node.trap.targetChallenge ?? node.trap.challengeRating);
      trap.roleDescription = node.trap.roleDescription ?? trap.roleDescription;
      const items = current.items.map(item => isNodeTrap(item, node.trap) ? getTrapSummary(trap) : item);
      if (encounterFitsMap({ ...node, trap }, tacticalLayout, profile.id, current.seed, items, count, objectives)) {
        return { trap, encounter: { ...current, trapRerolls, items } };
      }
    }
    return null;
  }
  const trap = pickReplacementTrap(node.trap, profile, rng);
  if (!trap) return null;

  const items = current.items.map(item => isNodeTrap(item, node.trap) ? getTrapSummary(trap) : item);
  return { trap, encounter: { ...current, trapRerolls, items } };
}
