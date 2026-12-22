// Monta o grupo de criaturas de um nó: catálogo permitido, ecologia, composição e conferência na grade.
import { calculateCombatND, formatChallengeRating, roundToQuarter } from "./challenge.js";
import { getAutomaticCreatureCatalog, getCreatureById } from "./creatureCatalog/index.js";
import { createEliteVariant } from "./creatureEliteVariant.js";
import { assignCreatureProfile } from "./creatures.js";
import {
  canUseEcologyQuantity,
  getCreatureEcologyWeight,
  getEcologyGroupWeight,
  getEncounterEcologyContext,
  pickEcologyWeighted
} from "./encounterEcology.js";
import { pickEncounterGroupComposition } from "./encounterGroupComposition.js";
import { applyWeaponVariation } from "./equipment/weaponVariation.js";
import { fitsOnlyWithLayout, usesForestRules, usesGroupComposition } from "./floorProfiles/profileRules.js";
import {
  canComposeAnimalCommunity,
  composeAnimalCommunityGroup,
  getAnimalCommunities,
  getCommunityAnimals
} from "./forestAnimalCommunities.js";
import { isForestPlacementEligible } from "./forestCreaturePlacement.js";
import { getLegacyCandidateWeight, SUPPORT_CREATURE_IDS_BY_TYPE } from "./legacyEncounterPreferences.js";
import { createNodeTacticalMap } from "./nodeTacticalMap.js";
import { createRng, pickWeighted } from "./random.js";
import { THREAT_CHALLENGE_ORDER } from "./threatCreationRules.js";

const CREATURE_TYPE_LABELS = {
  animal: "Animal",
  construct: "Construto",
  spirit: "Espírito",
  humanoid: "Humanoide",
  monster: "Monstro",
  undead: "Morto-vivo",
  event: "Evento"
};

export function getTerrainName(node) {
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

export function getAllowedCatalog(allowedIds, profile, preferAllowedVariants) {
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

export function pickExactCreatureForChallenge(options) {
  const { catalog, type, targetChallenge, excludedIds, ecology, quantity = 1 } = options;
  const pool = ecology ? catalog.filter(creature => canUseEcologyQuantity(creature, quantity)) : catalog;
  const candidates = getExactChallengeCandidates(pool, ecology ? null : type, targetChallenge, excludedIds);
  return chooseCandidate(candidates, options);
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

export function getCreatureSummary(creature, quantity, rng = null) {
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
export function getEncounterCreatureSummary(creature, quantity, rng = null) {
  return creature.generated ? getEliteCreatureSummary(creature, quantity, rng) : getCreatureSummary(creature, quantity, rng);
}

export function getTrapSummary(trap) {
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
export function getCreatureGroupTarget(value) {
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

export function getNodeEcology(node, profile) {
  const rules = profile?.creatureRules?.ecology;
  return rules && node.creature?.challengeSource !== "manual"
    ? { rules, context: getEncounterEcologyContext(node, rules) }
    : null;
}

export function filterEncounterCatalog(node, catalog, ecology) {
  const requiredTag = ecology?.rules.requiredTerrainTagByName?.[getTerrainName(node)];
  return requiredTag ? catalog.filter(creature => creature.ecology?.terrains?.includes(requiredTag)) : catalog;
}

// Geração 6 da floresta: comunidades de animais do terreno do nó e a etiqueta desse
// terreno. Fora da regra (outra versão, outro perfil ou encontro manual) devolve null.
export function getNodeAnimalCommunityContext(node, profile) {
  if (!(node.generationVersion >= 6) || !usesForestRules(profile?.id) || node.creature?.challengeSource === "manual") return null;
  const terrainName = getTerrainName(node);
  return {
    communities: getAnimalCommunities(profile, terrainName),
    terrainTag: profile.creatureRules?.ecology?.terrainTagsByName?.[terrainName]?.[0] ?? null
  };
}

// Geração 8 da floresta: o lugar das criaturas (terreno, lugar e clima do nó). Os dados
// de exceção e de clima podem vir em `profile.placementData` (testes); sem eles, os padrões.
export function filterNodePlacement(node, profile, catalog) {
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
export function filterNodeCreatureCatalog(node, profile, catalog, ecology) {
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

export function getNodeCreatureCatalog(node, profile, candidates) {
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

export function getMixedChallengePairs(catalog, targetChallenge, type, ecology) {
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

export function groupFitsTacticalMap(node, layout, profileId, seed, entries, count) {
  const items = entries.map(({ creature, quantity }) => getEncounterCreatureSummary(creature, quantity));
  if (node.trap) items.push(getTrapSummary(node.trap));
  return encounterFitsMap(node, layout, profileId, seed, items, count);
}

export function encounterFitsMap(node, layout, profileId, seed, items, count, objectives) {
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

// `animalCommunities` (geração 6) monta o combate de animais por comunidade e grava a
// comunidade em `result.animalCommunityId`; sem grupo, segue sem animais no catálogo.
export function resolveCreatureGroup(node, rng, catalog, ecology, {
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

export function getCreatureComposition(items) {
  const counts = new Map();
  for (const item of items) {
    const id = item.creatureData?.baseCreatureId || item.creatureId;
    counts.set(id, (counts.get(id) || 0) + item.quantity);
  }
  return JSON.stringify([...counts.entries()].sort());
}
