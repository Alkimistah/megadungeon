import { calculateCombatND, formatChallengeRating, roundToQuarter } from "./challenge.js";
import { getAutomaticCreatureCatalog, getCreatureById } from "./creatureCatalog/index.js";
import { assignCreatureProfile } from "./creatures.js";
import {
  canUseEcologyQuantity, getCreatureEcologyWeight, getEcologyGroupWeight,
  getEncounterEcologyContext, pickEcologyWeighted
} from "./encounterEcology.js";
import { hasEncounterAdjustments } from "./encounterCreatureHealth.js";
import { eliteAuxiliaries, forestPool, pickEncounterGroupComposition } from "./encounterGroupComposition.js";
import { applyWeaponVariation } from "./equipment/weaponVariation.js";
import {
  canComposeAnimalCommunity, composeAnimalCommunityGroup, getAnimalCommunities, getCommunityAnimals
} from "./forestAnimalCommunities.js";
import { isForestPlacementEligible } from "./forestCreaturePlacement.js";
import { getLegacyCandidateWeight, SUPPORT_CREATURE_IDS_BY_TYPE } from "./legacyEncounterPreferences.js";
import { createNodeTacticalMap } from "./nodeTacticalMap.js";
import { createRng, pickWeighted } from "./random.js";
import { createModificationPlan, getThreatParameters, THREAT_CHALLENGE_ORDER } from "./threatCreationRules.js";
import { getEligibleForestTraps, getForestEscortTarget, getTrapById, pickReplacementTrap, pickWeightedTrap, withTrapRole } from "./traps.js";
import { fitsOnlyWithLayout, usesForestRules, usesGroupComposition } from "./floorProfiles/profileRules.js";

const ENCOUNTER_RESOLUTION_VERSION = 9;

const CREATURE_TYPE_LABELS = {
  animal: "Animal",
  construct: "Construto",
  spirit: "Espírito",
  humanoid: "Humanoide",
  monster: "Monstro",
  undead: "Morto-vivo",
  event: "Evento"
};

const ELITE_ADJECTIVES_BY_TYPE = {
  animal:    ["Enfurecido",  "Raivoso",   "Feroz"],
  construct: ["Reforçado",   "Blindado",  "Avançado"],
  spirit:    ["Perturbado",  "Furioso",   "Primordial"],
  humanoid:  ["Elite",       "Veterano",  "Campeão"],
  monster:   ["Mutante",     "Colossal",  "Ancestral"],
  undead:    ["Corrompido",  "Sombrio",   "Amaldiçoado"]
};

function getTerrainName(node) {
  return node.environment?.terrain?.name || null;
}

function getChallengeWeight(creature, targetChallenge) {
  const distance = Math.abs(creature.challengeRating - targetChallenge);

  if (distance === 0) return 18;
  if (distance <= 0.5) return 12;
  if (distance <= 1) return 7;
  if (distance <= 2) return 3;
  return 1;
}

function getAllowedCatalog(allowedIds, profile, preferAllowedVariants) {
  if (preferAllowedVariants && allowedIds?.length) {
    return getAutomaticCreatureCatalog(profile, allowedIds.map(getCreatureById).filter(Boolean));
  }
  const catalog = getAutomaticCreatureCatalog(profile);
  if (!allowedIds?.length) return catalog;

  const allowedSet = new Set(allowedIds);
  return catalog.filter((creature) => allowedSet.has(creature.id));
}

function getCandidates(catalog, type, maximumChallenge, excludedIds, minimumChallenge) {
  const matchesCR = (creature) =>
    typeof creature.challengeRating === "number" &&
    creature.challengeRating >= minimumChallenge &&
    creature.challengeRating <= maximumChallenge &&
    !excludedIds.has(creature.id);

  if (type === null) {
    const res = catalog.filter(matchesCR);
    if (res.length > 0) return res;
    return catalog.filter(c =>
      typeof c.challengeRating === "number" &&
      c.challengeRating <= maximumChallenge &&
      !excludedIds.has(c.id)
    );
  }

  const typed = catalog.filter(c => c.type === type && matchesCR(c));
  if (typed.length > 0) return typed;

  // Fallback 1: same type, ignore minimum CR
  const typedAnyCR = catalog.filter(c =>
    c.type === type &&
    typeof c.challengeRating === "number" &&
    c.challengeRating <= maximumChallenge &&
    !excludedIds.has(c.id)
  );
  if (typedAnyCR.length > 0) return typedAnyCR;

  // Fallback 2: any type, with CR range
  const anyTypeInRange = catalog.filter(matchesCR);
  if (anyTypeInRange.length > 0) return anyTypeInRange;

  // Fallback 3: any type, any CR
  return catalog.filter(c =>
    typeof c.challengeRating === "number" &&
    c.challengeRating <= maximumChallenge &&
    !excludedIds.has(c.id)
  );
}

function chooseCandidate(candidates, {
  type, targetChallenge, terrainName, rng, preferredIds = [], preferredSubtype = null, ecology, quantity = 1
}) {
  if (candidates.length === 0) return null;

  const options = candidates.map((creature) => {
    const challengeWeight = getChallengeWeight(creature, targetChallenge);
    const weight = ecology
      ? challengeWeight * getCreatureEcologyWeight(creature, ecology.context, ecology.rules, type, preferredSubtype)
        * getEcologyGroupWeight(creature, quantity)
      : getLegacyCandidateWeight(creature, challengeWeight, targetChallenge, terrainName, preferredIds, preferredSubtype);

    return { creature, weight };
  });
  return (ecology ? pickEcologyWeighted(rng, options) : pickWeighted(rng, options)).creature;
}

function pickCreatureForChallenge(options) {
  const { catalog, type, targetChallenge, excludedIds, ecology } = options;
  const minimumChallenge = Math.max(0.25, targetChallenge - 2);
  const candidates = getCandidates(catalog, ecology ? null : type, targetChallenge, excludedIds, minimumChallenge);
  const exact = ecology ? candidates.filter(creature => creature.challengeRating === targetChallenge) : [];
  return chooseCandidate(exact.length ? exact : candidates, options);
}

function getExactChallengeCandidates(catalog, type, targetChallenge, excludedIds = new Set()) {
  const candidates = catalog.filter((creature) =>
    creature.challengeRating === targetChallenge && !excludedIds.has(creature.id)
  );
  const typed = type === null ? candidates : candidates.filter((creature) => creature.type === type);

  return typed.length > 0 ? typed : candidates;
}

function pickExactCreatureForChallenge(options) {
  const { catalog, type, targetChallenge, excludedIds, ecology, quantity = 1 } = options;
  const pool = ecology ? catalog.filter(creature => canUseEcologyQuantity(creature, quantity)) : catalog;
  const candidates = getExactChallengeCandidates(pool, ecology ? null : type, targetChallenge, excludedIds);
  return chooseCandidate(candidates, options);
}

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

function getEliteCreatureSummary(generatedCreature, quantity, rng = null) {
  const encounterCreature = rng ? applyWeaponVariation(generatedCreature, rng) : generatedCreature;
  const roleLabel = encounterCreature.roleMetadata?.label || encounterCreature.role || "Papel não definido";
  const typeLabel = CREATURE_TYPE_LABELS[encounterCreature.type] || encounterCreature.type;

  return {
    challengeLabel: formatChallengeRating(encounterCreature.challengeRating),
    challengeRating: encounterCreature.challengeRating,
    creatureId: encounterCreature.id,
    creatureData: encounterCreature,
    generated: true,
    kind: "creature",
    name: encounterCreature.name,
    quantity,
    role: encounterCreature.role || null,
    roleLabel,
    type: encounterCreature.type,
    typeLabel
  };
}

function getCreatureSummary(creature, quantity, rng = null) {
  const encounterCreature = rng ? applyWeaponVariation(creature, rng) : creature;
  const roleLabel = encounterCreature.roleMetadata?.label || encounterCreature.role || "Papel não definido";
  const typeLabel = CREATURE_TYPE_LABELS[encounterCreature.type] || encounterCreature.type;

  return {
    challengeLabel: formatChallengeRating(encounterCreature.challengeRating),
    challengeRating: encounterCreature.challengeRating,
    creatureData: encounterCreature.weaponVariation ? encounterCreature : undefined,
    creatureId: creature.id,
    kind: "creature",
    name: encounterCreature.name,
    quantity,
    role: encounterCreature.role || null,
    roleLabel,
    type: encounterCreature.type,
    typeLabel
  };
}

// Ficha gerada (versão melhorada) leva os dados junto; ficha do catálogo segue normal.
function getEncounterCreatureSummary(creature, quantity, rng = null) {
  return creature.generated ? getEliteCreatureSummary(creature, quantity, rng) : getCreatureSummary(creature, quantity, rng);
}

function getTrapSummary(trap) {
  return {
    challengeLabel: trap.challengeLabel || formatChallengeRating(trap.challengeRating),
    challengeRating: trap.challengeRating,
    kind: "trap",
    name: trap.name,
    quantity: 1,
    role: trap.role,
    roleLabel: trap.roleLabel,
    trapId: trap.id
  };
}

function resolveSpecificCreature(node, rng) {
  const creature = node.creature?.creatureId ? getCreatureById(node.creature.creatureId) : null;

  return creature ? [getCreatureSummary(creature, 1, rng)] : [];
}

// Per T20 rules: to hit a target ND with `totalCount` creatures of equal CR,
// the required CR = target - 2×floor(log2(count)) for CR≥1,
// or target/count for sub-1 targets (linear rule).
function getRequiredCreatureCR(targetChallenge, totalCount) {
  if (totalCount <= 1) return targetChallenge;
  if (targetChallenge < 1) return roundToQuarter(targetChallenge / totalCount);

  const doublings = Math.floor(Math.log2(totalCount));
  const doublingCR = roundToQuarter(targetChallenge - 2 * doublings);
  if (doublingCR >= 1) return doublingCR;

  // Doubling formula would require CR < 1; fall back to linear rule
  return Math.max(0.25, roundToQuarter(targetChallenge / totalCount));
}

function homogeneousGroupMatchesTarget(targetChallenge, totalCount, creatureChallenge) {
  const actualChallenge = calculateCombatND([{
    challengeRating: creatureChallenge,
    quantity: totalCount
  }]);

  return roundToQuarter(actualChallenge) === roundToQuarter(targetChallenge);
}

// ND de grupo pela regra do livro (Ameaças de Arton p. 9): em vez de inverter uma
// fórmula, testa cada ND candidato acrescentado ao grupo com calculateCombatND.
// Note: all-sub-1 groups with targetChallenge >= 1 use bulk-add in refineEncounterGroup instead.
function getClosingAdditionCRs(items, targetChallenge, candidateCRs) {
  return [...new Set(candidateCRs)]
    .filter(cr => typeof cr === "number" && cr < targetChallenge)
    .sort((left, right) => left - right)
    .filter(cr => calculateCombatND([...items, { challengeRating: cr, quantity: 1 }]) === targetChallenge);
}

// Com base de ND 1 ou mais o ND de grupo do livro é inteiro (Ameaças de Arton p. 9):
// orçamento de criaturas fracionário a partir de 1 mira o inteiro abaixo. O ND da
// cena (clima e terreno) não muda.
function getCreatureGroupTarget(value) {
  return typeof value === "number" && value >= 1 ? Math.floor(value) : value;
}

function removeLeastCR(current) {
  const lowest = current.reduce((min, i) =>
    i.challengeRating < min.challengeRating ? i : min
  );
  if (lowest.quantity > 1) {
    lowest.quantity--;
  } else {
    current.splice(current.indexOf(lowest), 1);
  }
}

// Post-generation validation: adjust the group iteratively until its actual T20 ND
// matches targetChallenge. Adds creatures to fill a deficit; removes the lowest-CR
// creature to fix an excess or when addition is mathematically impossible.
export function refineEncounterGroup(items, targetChallenge, type, terrainName, rng, catalog, ecology) {
  if (items.length === 0) return items;
  const MAX_ITER = 10;
  const current = items.map(i => ({ ...i }));

  for (let iter = 0; iter < MAX_ITER; iter++) {
    const actualND = calculateCombatND(current);
    const diff = roundToQuarter(targetChallenge) - roundToQuarter(actualND);
    if (diff === 0) break;

    if (diff > 0) {
      const allCRs = current.flatMap(i => Array(i.quantity).fill(i.challengeRating));
      const allSubOne = allCRs.every(cr => cr < 1);
      const S = allCRs.reduce((a, b) => a + b, 0);

      const leadCreature = getCreatureById(current[0].creatureId) ?? current[0].creatureData ?? null;
      if (allSubOne && targetChallenge >= 1 && (!ecology || canUseEcologyQuantity(leadCreature, 2))) {
        // T20 two-phase rule: ND = 1+2k requires total ∈ [2^k, 2^(k+1)).
        // Add enough of the lead creature to reach the floor of the required tier.
        const k = Math.floor((targetChallenge - 1) / 2);
        const minTotal = Math.pow(2, k);
        const deficit = minTotal - S;
        if (deficit > 0) {
          const leadItem = current[0];
          leadItem.quantity += Math.ceil(deficit / leadItem.challengeRating);
          continue;
        }
        // Already at this tier (even target): copies cannot close it, try the catalog.
      }

      // Allow picking creatures already in the group so quantity++ is possible —
      // sometimes the right fix is more of the lead creature, not a new species.
      // Only CRs below targetChallenge: one creature must not be the whole encounter.
      const addable = ecology
        ? catalog.filter(creature => canUseEcologyQuantity(creature, 2) || !current.some(item => item.creatureId === creature.id))
        : catalog;
      const closingCRs = getClosingAdditionCRs(current, targetChallenge, addable.map(creature => creature.challengeRating));
      if (closingCRs.length) {
        const fitting = addable.filter(creature => closingCRs.includes(creature.challengeRating));
        const typed = !ecology && type ? fitting.filter(creature => creature.type === type) : [];
        const added = chooseCandidate(typed.length ? typed : fitting, {
          type,
          targetChallenge: closingCRs.at(-1),
          terrainName,
          rng,
          preferredSubtype: leadCreature?.subtype ?? null,
          ecology,
        });
        const existing = current.find(i => i.creatureId === added.id);
        if (existing) {
          existing.quantity++;
        } else {
          current.push(getCreatureSummary(added, 1, rng));
        }
        continue;
      }

      // Catalog gap: generate a scaled elite variant of the lead creature at a CR
      // that closes the target. Only CR ≥ 1 above the lead (elites scale up).
      if (leadCreature && (!ecology || canUseEcologyQuantity(leadCreature, 2))) {
        const eliteCRs = getClosingAdditionCRs(current, targetChallenge, THREAT_CHALLENGE_ORDER
          .filter(cr => cr >= 1 && cr > leadCreature.challengeRating + 0.5));
        const elite = eliteCRs.length ? createEliteVariant(leadCreature, eliteCRs[0]) : null;
        if (elite) {
          current.push(getEliteCreatureSummary(elite, 1, rng));
          continue;
        }
      }

      // Single-creature group that needs to reach a higher ND: upgrade the creature
      // itself to targetChallenge rather than trying (and failing) to add a companion.
      if (current.length === 1) {
        const solo = getCreatureById(current[0].creatureId) ?? current[0].creatureData ?? null;
        if (solo && targetChallenge > solo.challengeRating + 0.5) {
          const elite = createEliteVariant(solo, targetChallenge);
          // The elite snaps up to a valid CR; never let the upgrade exceed the target.
          if (elite && elite.challengeRating <= targetChallenge) {
            current[0] = getEliteCreatureSummary(elite, 1, rng);
            continue;
          }
        }
        break;
      }

      // Addition impossible, would require a solo-worthy creature, or yielded no
      // candidate: remove the weakest creature and retry with the stronger remainder.
      removeLeastCR(current);
    } else {
      removeLeastCR(current);
      if (current.length === 0) break;
    }
  }

  return current;
}

function getLegacySizeOptions(targetChallenge, catalog, type) {
  // Each size option produces a group whose actual combat ND equals targetChallenge
  // (per T20 doubling rule) when all creatures have CR = requiredCR.
  return [
    { totalCount: 1, weight: 10 },
    { totalCount: 2, weight: 8 },
    { totalCount: 3, weight: 6 },
    { totalCount: 4, weight: 5 },
    { totalCount: 6, weight: 3 },
  ].map((option) => ({
    ...option,
    requiredChallenge: getRequiredCreatureCR(targetChallenge, option.totalCount)
  })).filter((option) =>
    option.requiredChallenge >= 0.25 &&
    homogeneousGroupMatchesTarget(targetChallenge, option.totalCount, option.requiredChallenge) &&
    getExactChallengeCandidates(catalog, type, option.requiredChallenge).length > 0
  );
}

function getEcologicalSizeOptions(targetChallenge, catalog, type, ecology) {
  return [1, 2, 3, 4, 5, 6].flatMap(totalCount => {
    const leads = catalog
      .filter(creature => creature.challengeRating <= targetChallenge
        && canUseEcologyQuantity(creature, totalCount)
        && homogeneousGroupMatchesTarget(targetChallenge, totalCount, creature.challengeRating))
      .map(creature => ({
        creature,
        weight: getCreatureEcologyWeight(creature, ecology.context, ecology.rules, type)
          * getEcologyGroupWeight(creature, totalCount)
      }));
    if (!leads.length) return [];

    // Use the mean so the number of available sheets alone does not favor a size.
    const weight = leads.reduce((sum, lead) => sum + lead.weight, 0) / leads.length;
    return [{ totalCount, leads, weight }];
  });
}

function getNodeEcology(node, profile) {
  const rules = profile?.creatureRules?.ecology;
  return rules && node.creature?.challengeSource !== "manual"
    ? { rules, context: getEncounterEcologyContext(node, rules) }
    : null;
}

function filterEncounterCatalog(node, catalog, ecology) {
  const requiredTag = ecology?.rules.requiredTerrainTagByName?.[getTerrainName(node)];
  return requiredTag ? catalog.filter(creature => creature.ecology?.terrains?.includes(requiredTag)) : catalog;
}

// Geração 6 da floresta: comunidades de animais do terreno do nó e a etiqueta desse
// terreno. Fora da regra (outra versão, outro perfil ou encontro manual) devolve null.
function getNodeAnimalCommunityContext(node, profile) {
  if (!(node.generationVersion >= 6) || !usesForestRules(profile?.id) || node.creature?.challengeSource === "manual") return null;
  const terrainName = getTerrainName(node);
  return {
    communities: getAnimalCommunities(profile, terrainName),
    terrainTag: profile.creatureRules?.ecology?.terrainTagsByName?.[terrainName]?.[0] ?? null
  };
}

// Geração 8 da floresta: o lugar das criaturas (terreno, lugar e clima do nó). Os dados
// de exceção e de clima podem vir em `profile.placementData` (testes); sem eles, os padrões.
function filterNodePlacement(node, profile, catalog) {
  if (!(node.generationVersion >= 8) || !usesForestRules(profile?.id) || node.creature?.challengeSource === "manual") {
    return catalog;
  }
  const context = {
    terrainName: getTerrainName(node),
    climateNames: (node.environment?.climate ?? []).map(climate => climate.name)
  };
  return catalog.filter(creature => isForestPlacementEligible(creature, context, profile.placementData));
}

// O terreno revisto alimenta o filtro obrigatório, o peso e as comunidades somente na v6.
function filterNodeCreatureCatalog(node, profile, catalog, ecology) {
  return filterNodePlacement(node, profile, filterAnimalCommunityCatalog(node, profile, catalog, ecology));
}

function filterAnimalCommunityCatalog(node, profile, catalog, ecology) {
  const context = getNodeAnimalCommunityContext(node, profile);
  if (!context) return filterEncounterCatalog(node, catalog, ecology);
  const localCatalog = catalog.map(creature => creature.type === "animal" && creature.ecology?.forestTerrains
    ? { ...creature, ecology: { ...creature.ecology, terrains: creature.ecology.forestTerrains } }
    : creature);
  const eligible = filterEncounterCatalog(node, localCatalog, ecology);
  const allowed = new Set(context.communities
    .filter(community => (Number.isFinite(community.weight) ? community.weight : 1) > 0)
    .flatMap(community => getCommunityAnimals(eligible, community, context.terrainTag))
    .map(creature => creature.id));
  return eligible.filter(creature => creature.type !== "animal" || allowed.has(creature.id));
}

function getNodeCreatureCatalog(node, profile, candidates) {
  const ecology = getNodeEcology(node, profile);
  const catalog = node.creature
    ? candidates ?? getAllowedCatalog(node.creature.allowedCreatureIds, profile, node.creature.preferAllowedVariants)
    : [];
  return { ecology, catalog: filterNodeCreatureCatalog(node, profile, catalog, ecology) };
}

/** Na geração 6, diz se o terreno do nó tem comunidade de animais que feche o alvo. */
export function canComposeNodeAnimals(node, profile) {
  const context = getNodeAnimalCommunityContext(node, profile);
  if (!context || !node.creature) return true;
  return canComposeAnimalCommunity({
    catalog: getNodeCreatureCatalog(node, profile).catalog,
    target: getCreatureGroupTarget(node.creature.targetChallenge ?? node.challenge.creatures),
    terrainTag: context.terrainTag,
    communities: context.communities,
    upgrade: createEliteVariant
  });
}

const homogeneousMatchCache = new Map();

// Mesmo critério das opções de tamanho ecológicas (getEcologicalSizeOptions), sem os pesos.
function hasHomogeneousGroup(catalog, target) {
  return catalog.some(creature => creature.challengeRating <= target && [1, 2, 3, 4, 5, 6].some(count => {
    const key = `${target}:${count}:${creature.challengeRating}`;
    if (!homogeneousMatchCache.has(key)) {
      homogeneousMatchCache.set(key, homogeneousGroupMatchesTarget(target, count, creature.challengeRating));
    }
    return homogeneousMatchCache.get(key) && canUseEcologyQuantity(creature, count);
  }));
}

/**
 * Na geração 8, diz se o catálogo do nó, já filtrado pelo lugar das criaturas, fecha o
 * alvo pela mesma montagem de resolveNodeEncounter (sem o mapa tático, que ainda não
 * existe). Nó de animais delega a canComposeNodeAnimals; fora da v8 devolve true.
 * Com ecologia o catálogo é misto, então para tipos não animais o resultado quase não
 * depende do tipo: serve de rede de segurança para catálogos que não fecham o alvo.
 */
export function canComposeNodeCreatures(node, profile) {
  if (!(node.generationVersion >= 8) || !usesForestRules(profile?.id) || !node.creature
    || node.creature.challengeSource === "manual" || node.creature.creatureId) return true;
  if (node.creature.type === "animal") return canComposeNodeAnimals(node, profile);
  const target = getCreatureGroupTarget(node.creature.targetChallenge ?? node.challenge?.creatures);
  if (!(target > 0)) return true;
  const { catalog, ecology } = getNodeCreatureCatalog(node, profile);
  if (!catalog.length) return false;
  // Atalho barato: com grupo homogêneo exato, a montagem fecha o alvo pelo caminho principal.
  if (ecology && hasHomogeneousGroup(catalog, target)) return true;
  const searchNode = { ...node, challenge: { ...node.challenge, creatures: target } };
  const items = resolveCreatureGroup(searchNode, createRng(`${node.encounterSeed ?? node.id}:placement-compose`), catalog, ecology);
  return items.length > 0 && calculateCombatND(items) === target;
}

/**
 * Geração 8: enquanto o tipo sorteado não fecha o alvo com o catálogo filtrado pelo
 * lugar, exclui esse tipo e sorteia outro. A regra de lugar nunca é afrouxada.
 * Com ecologia o catálogo do nó é misto (o tipo só pesa no sorteio): a troca só tem
 * efeito real para animais (comunidades); nos demais tipos é rede de segurança.
 */
export function reassignUncomposableCreatureType(node, profile, rng) {
  if (!(node.generationVersion >= 8) || !node.creature) return;
  const excludeTypes = [];
  while (!canComposeNodeCreatures(node, profile) && !excludeTypes.includes(node.creature.type)) {
    excludeTypes.push(node.creature.type);
    assignCreatureProfile(node, profile, rng, { excludeTypes });
  }
}

function getMixedChallengePairs(catalog, targetChallenge, type, ecology) {
  const candidates = catalog.filter(creature => typeof creature.challengeRating === "number"
    && creature.challengeRating < targetChallenge
    && (ecology || !type || creature.type === type));
  const weight = creature => ecology
    ? getCreatureEcologyWeight(creature, ecology.context, ecology.rules, type)
      * getEcologyGroupWeight(creature, 1)
    : 1;

  return candidates.flatMap((first, index) => candidates.slice(index + 1).flatMap(second => {
    if (first.challengeRating === second.challengeRating) return [];
    const pair = [first, second];
    const encounter = pair.map(({ challengeRating }) => ({ challengeRating, quantity: 1 }));
    return calculateCombatND(encounter) === targetChallenge
      ? [{ pair, weight: weight(first) * weight(second) }]
      : [];
  }));
}

function groupFitsTacticalMap(node, layout, profileId, seed, entries, count) {
  const items = entries.map(({ creature, quantity }) => getEncounterCreatureSummary(creature, quantity));
  if (node.trap) items.push(getTrapSummary(node.trap));
  return encounterFitsMap(node, layout, profileId, seed, items, count);
}

function encounterFitsMap(node, layout, profileId, seed, items, count, objectives) {
  const map = createNodeTacticalMap({
    ...node, tacticalLayout: layout, resolvedEncounter: { seed, items }
  }, objectives, { profileId });
  const enemies = map.scene.pieces.filter(piece => piece.side === "enemy");
  const trapItem = items.find(item => item.kind === "trap");
  if (node.generationVersion >= 5 && trapItem) {
    const trapTiles = new Set(map.scene.markers.filter(marker => marker.id === trapItem.trapId)
      .flatMap(marker => marker.indices ?? []));
    if (!trapTiles.size) return false;
    for (const enemy of enemies) {
      for (let y = enemy.y; y < enemy.y + enemy.height; y++) {
        for (let x = enemy.x; x < enemy.x + enemy.width; x++) {
          if (trapTiles.has(y * map.scene.width + x)) return false;
        }
      }
    }
  }
  const area = layout?.enemyArea;
  return enemies.length === count && (!area || enemies.every(piece =>
    piece.x >= area.minX && piece.y >= area.minY &&
    piece.x + piece.width - 1 <= area.maxX && piece.y + piece.height - 1 <= area.maxY));
}

function getEscortGroups(catalog, target, ecology) {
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

function getForestEscortCatalog(node, profile) {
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

// `animalCommunities` (geração 6) monta o combate de animais por comunidade e grava a
// comunidade em `result.animalCommunityId`; sem grupo, segue sem animais no catálogo.
function resolveCreatureGroup(node, rng, catalog, ecology, {
  profileId, seed, compositionSeed = seed, tacticalLayout, animalCommunities = null, excludeComposition = null, result = null
} = {}) {
  if (!node.creature || !node.challenge || node.challenge.creatures <= 0) return [];

  const specificCreatureItems = resolveSpecificCreature(node, rng);
  if (specificCreatureItems.length > 0) return specificCreatureItems;

  const targetChallenge = getCreatureGroupTarget(node.creature.targetChallenge ?? node.challenge.creatures);
  const terrainName = getTerrainName(node);
  const type = node.creature.type ?? null;
  if (animalCommunities && type === "animal") {
    const layout = tacticalLayout ?? node.tacticalLayout;
    const group = composeAnimalCommunityGroup({
      catalog, target: targetChallenge, terrainTag: animalCommunities.terrainTag,
      communities: animalCommunities.communities, rng: createRng(`${compositionSeed}:animal-community`),
      accepts: (entries, count) => groupFitsTacticalMap(node, layout, profileId, seed, entries, count),
      upgrade: createEliteVariant, excludeComposition
    });
    if (group) {
      if (result) result.animalCommunityId = group.communityId;
      return group.entries.map(({ creature, quantity }) => getEncounterCreatureSummary(creature, quantity, rng));
    }
    catalog = catalog.filter(creature => creature.type !== "animal");
  }
  if (usesGroupComposition(profileId) &&
      node.creature.challengeSource !== "manual") {
    const compositionRng = createRng(`${compositionSeed}:group-composition`);
    if (compositionRng() < 0.45) {
      const layout = tacticalLayout ?? node.tacticalLayout;
      const canCheckMap = layout || !fitsOnlyWithLayout(profileId);
      const accepts = canCheckMap ? (entries, count) => groupFitsTacticalMap(node, layout, profileId, seed, entries, count) : null;
      const group = pickEncounterGroupComposition({
        catalog, target: targetChallenge, type, ecology, profileId, rng: compositionRng, accepts
      });
      if (group) return group.map(({ creature, quantity }) => getCreatureSummary(creature, quantity, rng));
    }
  }
  if (node.creature.allowMixedChallengePairs) {
    const pairs = getMixedChallengePairs(catalog, targetChallenge, type, ecology);
    if (pairs.length && rng() < 0.25) {
      const { pair } = pickWeighted(rng, pairs);
      return pair.map(creature => getCreatureSummary(creature, 1, rng));
    }
  }
  const sizeOptions = ecology
    ? getEcologicalSizeOptions(targetChallenge, catalog, type, ecology)
    : getLegacySizeOptions(targetChallenge, catalog, type);

  if (sizeOptions.length === 0) {
    const fallback = pickCreatureForChallenge({
      type,
      targetChallenge,
      terrainName,
      rng,
      excludedIds: new Set(),
      catalog,
      ecology
    });

    return fallback
      ? refineEncounterGroup([getCreatureSummary(fallback, 1, rng)], targetChallenge, type, terrainName, rng, catalog, ecology)
      : [];
  }

  const { totalCount, requiredChallenge, leads } = ecology
    ? pickEcologyWeighted(rng, sizeOptions)
    : pickWeighted(rng, sizeOptions);

  const lead = ecology
    ? pickEcologyWeighted(rng, leads).creature
    : pickExactCreatureForChallenge({
      type,
      targetChallenge: requiredChallenge,
      terrainName,
      rng,
      excludedIds: new Set(),
      catalog
    });
  if (!lead) return [];

  let rawItems;

  if (totalCount === 1) {
    rawItems = [getCreatureSummary(lead, 1, rng)];
  } else {
    // 75% homogeneous (all same creature), 25% mixed (lead + one support type)
    const { mixed } = pickWeighted(rng, [
      { mixed: false, weight: 15 },
      { mixed: true,  weight: 5  },
    ]);

    if (!mixed) {
      rawItems = [getCreatureSummary(lead, totalCount, rng)];
    } else {
      // Mixed: support gets ~1/3 of slots, lead gets the rest
      const supportCount = Math.max(1, Math.floor(totalCount / 3));
      const leadCount = totalCount - supportCount;
      const { crossType } = pickWeighted(rng, [
        { crossType: false, weight: 8 },
        { crossType: true,  weight: 2 },
      ]);

      const support = pickExactCreatureForChallenge({
        excludedIds: new Set([lead.id]),
        preferredIds: ecology ? [] : SUPPORT_CREATURE_IDS_BY_TYPE[type] || [],
        preferredSubtype: crossType ? null : lead.subtype,
        rng,
        targetChallenge: lead.challengeRating,
        terrainName,
        type: crossType ? null : ecology ? lead.type : type,
        catalog,
        ecology,
        quantity: supportCount,
      });

      rawItems = support
        ? [getCreatureSummary(lead, leadCount, rng), getCreatureSummary(support, supportCount, rng)]
        : [getCreatureSummary(lead, totalCount, rng)];
    }
  }

  return refineEncounterGroup(rawItems, targetChallenge, type, terrainName, rng, catalog, ecology);
}

export function getEncounterSeed(node, mapSeed) {
  if (node.generationVersion >= 5 && node.forestComposition?.seed) return node.forestComposition.seed;
  return `${mapSeed || "map"}:${node.encounterSeed || node.id}:encounter-v${ENCOUNTER_RESOLUTION_VERSION}`;
}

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

function getCreatureComposition(items) {
  const counts = new Map();
  for (const item of items) {
    const id = item.creatureData?.baseCreatureId || item.creatureId;
    counts.set(id, (counts.get(id) || 0) + item.quantity);
  }
  return JSON.stringify([...counts.entries()].sort());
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

function createResolvedEncounter(node, items, seed) {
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
