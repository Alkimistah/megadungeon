// Entrada: transforma o sorteio de um nó no encontro pronto, uma única vez.
import { calculateCombatND, formatChallengeRating, roundToQuarter } from "./challenge.js";
import { getCreatureById } from "./creatureCatalog/index.js";
import { createEliteVariant } from "./creatureEliteVariant.js";
import {
  getEncounterCreatureSummary,
  getNodeAnimalCommunityContext,
  getNodeCreatureCatalog,
  getTrapSummary,
  resolveCreatureGroup
} from "./encounterGroups.js";
import { createRng } from "./random.js";
import { getTrapById } from "./traps.js";

const ENCOUNTER_RESOLUTION_VERSION = 9;

export function getEncounterSeed(node, mapSeed) {
  if (node.generationVersion >= 5 && node.forestComposition?.seed) return node.forestComposition.seed;
  return `${mapSeed || "map"}:${node.encounterSeed || node.id}:encounter-v${ENCOUNTER_RESOLUTION_VERSION}`;
}

// Builds items from a fixed composition ({ creatures: [{ id, quantity }], traps: [trapId] })
// declared by cenas curadas (encontros finais). Creatures keep weapon variation via rng;
// traps are looked up in the catalog by id.
function resolveFixedComposition(fixedComposition, rng) {
  const weaponRng = fixedComposition.useWeaponVariation === false ? null : rng;
  const creatureItems = (fixedComposition.creatures || [])
    .map(({ id, quantity, eliteChallenge }) => {
      const base = getCreatureById(id);
      // Versão melhorada (elite v6 da floresta): refeita a partir da ficha original.
      const creature = base && eliteChallenge ? createEliteVariant(base, eliteChallenge) : base;
      return creature ? getEncounterCreatureSummary(creature, quantity || 1, weaponRng) : null;
    })
    .filter(Boolean);
  const trapQuantities = (fixedComposition.traps || []).reduce((quantities, trapId) => {
    quantities.set(trapId, (quantities.get(trapId) || 0) + 1);
    return quantities;
  }, new Map());
  const trapItems = [...trapQuantities.entries()]
    .map(([trapId, quantity]) => {
      const trap = getTrapById(trapId);
      return trap ? { ...getTrapSummary(trap), quantity } : null;
    })
    .filter(Boolean);

  return [...creatureItems, ...trapItems];
}

export function createResolvedEncounter(node, items, seed) {
  // Composições fixas não passam pela divisão de orçamento dos perfis, então o
  // budget é derivado dos próprios itens (ND de combate real + soma das armadilhas).
  const creaturesBudget = node.fixedComposition
    ? calculateCombatND(items.filter((item) => item.kind === "creature"))
    : node.challenge?.creatures || 0;
  const trapBudget = node.fixedComposition
    ? roundToQuarter(items
      .filter((item) => item.kind === "trap")
      .reduce((total, item) => total + (item.challengeRating || 0) * (item.quantity || 1), 0))
    : node.challenge?.trap || 0;

  return {
    budget: {
      creatures: creaturesBudget,
      creaturesLabel: formatChallengeRating(creaturesBudget),
      total: node.challenge?.total || 0,
      totalLabel: formatChallengeRating(node.challenge?.total || 0),
      trap: trapBudget,
      trapLabel: formatChallengeRating(trapBudget)
    },
    items,
    seed,
    version: ENCOUNTER_RESOLUTION_VERSION
  };
}

export function resolveNodeEncounter(node, { mapSeed, profile, creatureCandidates, tacticalLayout } = {}) {
  if (!node) return null;
  if (node.resolvedEncounter?.version === ENCOUNTER_RESOLUTION_VERSION) return node.resolvedEncounter;
  if (node.resolvedEncounter) node.resolvedEncounter = null;
  if (!node.creature && !node.trap && !node.fixedComposition) return null;

  const seed = getEncounterSeed(node, mapSeed);
  const rng = createRng(seed);
  const result = {};
  let items;
  if (node.fixedComposition) {
    items = resolveFixedComposition(node.fixedComposition, rng);
  } else if (node.generationVersion >= 5 && node.forestComposition && node.creature?.challengeSource !== "manual") {
    items = resolveFixedComposition(node.forestComposition, rng);
    if (node.trap) items.push(getTrapSummary(node.trap));
    if (node.generationVersion >= 6) result.animalCommunityId = node.forestComposition.animalCommunityId;
  } else {
    const { catalog, ecology } = getNodeCreatureCatalog(node, profile, creatureCandidates);
    items = resolveCreatureGroup(node, rng, catalog, ecology, {
      profileId: profile?.id, seed, tacticalLayout, animalCommunities: getNodeAnimalCommunityContext(node, profile), result
    });
    if (node.trap) items.push(getTrapSummary(node.trap));
  }
  if (items.length === 0) return null;

  node.resolvedEncounter = createResolvedEncounter(node, items, seed);
  if (result.animalCommunityId) node.resolvedEncounter.animalCommunityId = result.animalCommunityId;
  return node.resolvedEncounter;
}
