import { formatChallengeRating } from "./challenge.js";
import { getCreatureById } from "./creatureCatalog/index.js";
import { assignCreatureProfile } from "./creatures.js";
import { getEncounterForSave, hasEncounterAdjustments } from "./encounterCreatureHealth.js";
import { resolveNodeEncounter } from "./encounterResolver.js";
import {
  createImmediateSceneEffect,
  createPendingTestEffect,
  createSceneEffect,
  isTestEffectApplicable
} from "./extendedExplorationEffects.js";
import { createBossTacticalMap, createPresetTacticalMap, createTacticalMap } from "./extendedExplorationMaps.js";
import { getApproachNarrative, getFloorArrivalLog, getFloorName } from "./extendedExplorationNarrative.js";
import {
  BOSS_FLOOR,
  DEFAULT_BASE_MINUTES,
  getApproach,
  getCategory,
  getCategoryChallenge,
  getExplorationMinutes,
  getFloorApproaches,
  getFloorRules,
  getTier,
  getUsedApproachLabels
} from "./extendedExplorationRules.js";
import { pick, randomInt } from "./random.js";
import { assignTrapProfile } from "./traps.js";

const INITIAL_LOG_LIMIT = 40;
const COMBAT_CATEGORIES = new Set(["easy", "medium", "hard"]);

function clampRoll(value) {
  if (value === null || value === undefined || value === "") return null;

  const number = Number(value);

  if (!Number.isFinite(number)) return null;

  return Math.min(Math.max(Math.floor(number), 1), 100);
}

function createLogEntry(message, kind = "info") {
  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    kind,
    message
  };
}

function getD100Range(tier, roll) {
  return tier.d100.find((range) => roll >= range.min && roll <= range.max);
}

function createSceneDetail(profile, categoryId, rng) {
  const table = profile.extendedExploration.commonTables[categoryId];

  if (table?.length) {
    const detail = pick(rng, table);

    if (detail.includes("Corredor troca de lugar")) {
      return pick(rng, [
        "Corredor troca de lugar: as paredes apagam a rota mapeada e removem 1 sucesso do progresso do andar.",
        "Corredor troca de lugar: a mudança revela um atalho improvável e adiciona 1 sucesso ao progresso do andar."
      ]);
    }

    if (detail.includes("Cheiro de ácido, sangue ou ferrugem")) {
      return pick(rng, [
        "Cheiro de ácido: o odor corrosivo denuncia perigo químico ou passagem recém-aberta, reduzindo em 2 a dificuldade do próximo teste apropriado.",
        "Cheiro de sangue: o rastro metálico conduz a sinais recentes, reduzindo em 2 a dificuldade do próximo teste apropriado.",
        "Cheiro de ferrugem: o ar denuncia metal velho, mecanismo ou armadilha, reduzindo em 2 a dificuldade do próximo teste apropriado."
      ]);
    }

    return detail;
  }

  if (categoryId === "obstacle") {
    return "Use um obstáculo ou armadilha do tier atual. Gere mapa tático se a posição importar.";
  }

  if (categoryId === "treasure") {
    return "Use a tabela de tesouro ou achado útil do tier atual antes de entregar a recompensa.";
  }

  return "Encontro gerado para uma sala fechada do labirinto.";
}

function getEncounterTerrain(floor, categoryId, rng) {
  if (floor >= 7 || categoryId === "hard") {
    return pick(rng, ["Labirinto", "Covil aracnídeo"]);
  }

  return "Labirinto";
}

function createEncounterNode({ categoryId, categoryLabel, challenge, floor, profile, rng, seedSuffix }) {
  const node = {
    id: `extended-${floor}-${seedSuffix}`,
    encounterSeed: `extended-${floor}-${seedSuffix}`,
    type: categoryId === "obstacle" ? "trap" : "normal",
    label: categoryLabel,
    short: "E",
    level: floor,
    column: 0,
    environment: {
      terrain: {
        name: getEncounterTerrain(floor, categoryId, rng),
        effect: "Sala fechada da masmorra; sem clima externo.",
        features: []
      },
      climate: []
    },
    challenge: {
      climate: 0,
      encounter: challenge,
      terrain: 0,
      total: challenge
    },
    creature: null,
    trap: null,
    resolvedEncounter: null
  };

  assignTrapProfile(node, profile, rng);
  if (node.challenge.creatures > 0) {
    assignCreatureProfile(node, profile, rng);
  }
  resolveNodeEncounter(node, { mapSeed: `extended-floor-${floor}`, profile });

  return node;
}

function createBossEncounterNode(profile, floor, boss) {
  const encounterNode = {
    id: `extended-${floor}-boss`,
    encounterSeed: `extended-${floor}-boss`,
    type: "boss",
    label: "Sala da Matriarca Aracnídea",
    short: "B",
    level: floor,
    column: 0,
    environment: {
      terrain: {
        name: "Covil aracnídeo",
        effect: "Sala ampla fechada da masmorra, tomada por teias espessas, ovos e pilares.",
        features: []
      },
      climate: []
    },
    challenge: {
      climate: 0,
      encounter: boss.challengeOptions?.[0] || 4,
      terrain: 0,
      total: boss.challengeOptions?.[0] || 4
    },
    creature: null,
    trap: null,
    fixedComposition: {
      creatures: [
        { id: boss.creatureId, quantity: 1 },
        { id: boss.supportCreatureId, quantity: 1 }
      ],
      traps: []
    },
    resolvedEncounter: null
  };

  resolveNodeEncounter(encounterNode, { mapSeed: `extended-floor-${floor}` });

  return encounterNode;
}

export function createExtendedExplorationState(profile, rng = Math.random) {
  let activeProfile = profile;
  let activeRng = rng;
  let floor = activeProfile.floors[0];
  let phase = "exploring";
  let successes = 0;
  let failures = 0;
  let usedApproachIds = new Set();
  let currentResult = null;
  let currentResults = [];
  let finalEncounter = null;
  let bossEncounter = null;
  let log = [];
  let elapsedMinutes = 0;
  let pendingSceneEffects = [];
  let pendingTestEffects = [];
  let nextFloorTestEffects = [];
  let resetPending = false;
  let descentPending = false;

  function addLog(message, kind) {
    log = [createLogEntry(message, kind), ...log].slice(0, INITIAL_LOG_LIMIT);
  }

  function resetFloorProgress(message = "A masmorra dobra os caminhos sobre si mesmos; o grupo volta ao início do andar.") {
    successes = 0;
    failures = 0;
    usedApproachIds = new Set();
    currentResult = null;
    currentResults = [];
    finalEncounter = null;
    bossEncounter = null;
    pendingSceneEffects = [];
    pendingTestEffects = [];
    nextFloorTestEffects = [];
    resetPending = false;
    descentPending = false;
    phase = floor === BOSS_FLOOR ? "boss" : "exploring";
    addLog(message, "reset");
  }

  function getFinalEncounterScenesForFloor() {
    const tier = getTier(activeProfile, floor);
    const scenes = activeProfile.extendedExploration.finalEncounters?.scenesByTier?.[tier?.id] || [];

    return scenes.filter((scene) => getSceneVariantsForFloor(scene).length > 0);
  }

  function getSceneVariantsForFloor(scene) {
    return scene.variants.filter((variant) => !variant.floors || variant.floors.includes(floor));
  }

  function countCompositionCreatures(variant, creatureTypes = null) {
    const allowedTypes = creatureTypes?.length ? new Set(creatureTypes) : null;

    return (variant.creatures || []).reduce((total, entry) => {
      const creature = getCreatureById(entry.id);

      if (allowedTypes && !allowedTypes.has(creature?.type)) return total;
      return total + (entry.quantity || 1);
    }, 0);
  }

  function finalGimmickApplies(gimmick, scene, variant) {
    const applicability = gimmick?.applicability;

    if (!applicability?.length) return true;

    return applicability.some((rule) => {
      if (
        rule.creatureCountAtLeast !== undefined &&
        countCompositionCreatures(variant) < rule.creatureCountAtLeast
      ) {
        return false;
      }
      if (
        rule.matchingCreatureCountAtLeast !== undefined &&
        countCompositionCreatures(variant, rule.creatureTypes) < rule.matchingCreatureCountAtLeast
      ) {
        return false;
      }
      if (rule.sceneTypeIncludes?.length) {
        const sceneType = String(scene.typeLabel || "").toLowerCase();
        const matchesType = rule.sceneTypeIncludes.some((term) =>
          sceneType.includes(String(term).toLowerCase())
        );

        if (!matchesType) return false;
      }

      return true;
    });
  }

  function createCuratedFinalEncounter(excludeSceneId = null) {
    const scenes = getFinalEncounterScenesForFloor();
    if (!scenes.length) return null;

    const pool = scenes.filter((scene) => scene.id !== excludeSceneId);
    const scene = pick(activeRng, pool.length ? pool : scenes);
    const variant = pick(activeRng, getSceneVariantsForFloor(scene));
    const configuredGimmick = activeProfile.extendedExploration.finalEncounters?.gimmicksByFloor?.[floor] || null;
    const gimmick = finalGimmickApplies(configuredGimmick, scene, variant) ? configuredGimmick : null;
    const seedSuffix = `final-${Date.now()}-${randomInt(activeRng, 1, 9999)}`;

    const encounterNode = {
      id: `extended-${floor}-${seedSuffix}`,
      encounterSeed: `extended-${floor}-${seedSuffix}`,
      type: "normal",
      label: `${scene.title} (encontro final)`,
      short: "E",
      level: floor,
      column: 0,
      environment: {
        terrain: {
          name: floor >= 7 ? "Covil aracnídeo" : "Labirinto",
          effect: "Sala fechada da masmorra; sem clima externo.",
          features: []
        },
        climate: []
      },
      challenge: {
        climate: 0,
        encounter: variant.challenge,
        terrain: 0,
        total: variant.challenge
      },
      creature: null,
      trap: null,
      fixedComposition: {
        creatures: variant.creatures,
        traps: variant.traps
      },
      resolvedEncounter: null
    };

    resolveNodeEncounter(encounterNode, { mapSeed: `extended-floor-${floor}` });

    return {
      categoryId: "finalScene",
      categoryLabel: scene.typeLabel,
      challenge: variant.challenge,
      detail: scene.detail,
      encounterNode,
      gimmick,
      sceneEffects: [],
      sceneId: scene.id,
      sceneOptions: scenes.length,
      tacticalMap: createPresetTacticalMap(variant.map || scene.map, {
        enemyCount: countCompositionCreatures(variant),
        trapCount: (variant.traps || []).length
      }),
      title: scene.title,
      treasureNote: scene.treasureNote
    };
  }

  function createFinalEncounter(excludeSceneId = null) {
    const curated = createCuratedFinalEncounter(excludeSceneId);
    if (curated) return curated;

    const tier = getTier(activeProfile, floor);
    const categoryId = tier?.finalEncounterCategory || "medium";
    const category = getCategory(activeProfile, categoryId);
    const challenge = getCategoryChallenge(category, tier);

    const seedSuffix = `final-${Date.now()}-${randomInt(activeRng, 1, 9999)}`;
    const encounterNode = createEncounterNode({
      categoryId,
      categoryLabel: `${category.label} final`,
      challenge,
      floor,
      profile: activeProfile,
      rng: activeRng,
      seedSuffix
    });

    return {
      categoryId,
      categoryLabel: category.label,
      challenge,
      detail: `Encontro obrigatório de fechamento do ${tier?.label || `andar ${floor}`}.`,
      encounterNode,
      sceneEffects: [],
      title: `${category.label} final`,
      tacticalMap: createTacticalMap({ encounterNode, floor, rng: activeRng })
    };
  }

  function enterFloor(nextFloor) {
    floor = nextFloor;
    successes = 0;
    failures = 0;
    usedApproachIds = new Set();
    currentResult = null;
    currentResults = [];
    finalEncounter = null;
    bossEncounter = null;
    pendingSceneEffects = [];
    pendingTestEffects = nextFloorTestEffects
      .filter((effect) => effect.targetFloor === floor)
      .map((effect) => {
        const { targetFloor, ...activeEffect } = effect;
        return activeEffect;
      });
    nextFloorTestEffects = nextFloorTestEffects.filter((effect) => effect.targetFloor !== floor);
    resetPending = false;
    descentPending = false;
    phase = floor === BOSS_FLOOR ? "boss" : "exploring";
    addLog(
      getFloorArrivalLog(floor, false, activeRng),
      "floor"
    );
  }

  function sceneHasPitTrap(scene) {
    return Boolean(scene?.encounterNode?.trap?.tags?.includes("fosso"));
  }

  function hasPitTrapResult(results) {
    return results.some(sceneHasPitTrap);
  }

  function refreshSceneEncounter(scene) {
    if (!scene?.encounterNode) return scene;

    scene.encounterNode.resolvedEncounter = getEncounterForSave(scene.encounterNode.resolvedEncounter);
    resolveNodeEncounter(scene.encounterNode, { mapSeed: `extended-floor-${floor}`, profile: activeProfile });
    return scene;
  }

  function restoreFinalEncounter(sessionState) {
    if (sessionState.finalEncounter) {
      return refreshSceneEncounter(sessionState.finalEncounter);
    }

    if (phase === "floorEncounter" || phase === "readyToAdvance") {
      return createFinalEncounter();
    }

    return null;
  }

  function initialize(nextProfile, nextFloor, nextRng, sessionState = null) {
    activeProfile = nextProfile;
    activeRng = nextRng || Math.random;

    if (sessionState) {
      floor = sessionState.floor || nextFloor || activeProfile.floors[0];
      phase = sessionState.phase || (floor === BOSS_FLOOR ? "boss" : "exploring");
      successes = sessionState.successes || 0;
      failures = sessionState.failures || 0;
      usedApproachIds = new Set(sessionState.usedApproachIds || sessionState.usedSuccessfulSkills || []);
      currentResults = (sessionState.currentResults || (sessionState.currentResult ? [sessionState.currentResult] : []))
        .map(refreshSceneEncounter);
      currentResult = currentResults.at(-1) || null;
      finalEncounter = restoreFinalEncounter(sessionState);
      bossEncounter = refreshSceneEncounter(sessionState.bossEncounter || null);
      log = sessionState.log || [];
      elapsedMinutes = sessionState.elapsedMinutes || 0;
      pendingSceneEffects = sessionState.pendingSceneEffects || [];
      pendingTestEffects = sessionState.pendingTestEffects || [];
      nextFloorTestEffects = sessionState.nextFloorTestEffects || [];
      resetPending = Boolean(sessionState.resetPending);
      descentPending = Boolean(sessionState.descentPending ?? hasPitTrapResult(currentResults));
      return;
    }

    floor = nextFloor || activeProfile.floors[0];
    phase = floor === BOSS_FLOOR ? "boss" : "exploring";
    successes = 0;
    failures = 0;
    usedApproachIds = new Set();
    currentResult = null;
    currentResults = [];
    finalEncounter = null;
    bossEncounter = null;
    log = [];
    elapsedMinutes = 0;
    pendingSceneEffects = [];
    pendingTestEffects = [];
    nextFloorTestEffects = [];
    resetPending = false;
    descentPending = false;
    addLog(
      phase === "boss"
        ? getFloorArrivalLog(BOSS_FLOOR, true, activeRng)
        : getFloorArrivalLog(floor, true, activeRng),
      "floor"
    );
  }

  function resolveD100(manualRoll = undefined) {
    const tier = getTier(activeProfile, floor);
    const clampedManualRoll = clampRoll(manualRoll);
    const roll = clampedManualRoll ?? randomInt(activeRng, 1, 100);
    const rollSource = clampedManualRoll === null ? "automatic" : "manual";
    const range = getD100Range(tier, roll);
    const categoryId = range?.category || "explorationEvent";
    const category = getCategory(activeProfile, categoryId);
    const challenge = getCategoryChallenge(category, tier);
    const detail = createSceneDetail(activeProfile, categoryId, activeRng);
    const seedSuffix = `d100-${roll}-${Date.now()}-${randomInt(activeRng, 1, 9999)}`;
    const sceneEffect = createSceneEffect(detail);
    const immediateEffect = createImmediateSceneEffect(detail, activeProfile, floor);
    const pendingTestEffect = createPendingTestEffect(detail, floor);
    const immediateEffects = [];
    let sceneEffects = [];
    let encounterNode = null;

    if (immediateEffect?.type === "loseSuccess" || immediateEffect?.type === "gainSuccess") {
      const previousSuccesses = successes;
      const rules = getFloorRules(activeProfile, floor);
      successes = immediateEffect.type === "loseSuccess"
        ? Math.max(0, successes - immediateEffect.value)
        : Math.min(rules?.successesRequired || successes + immediateEffect.value, successes + immediateEffect.value);
      const changedSuccesses = Math.abs(previousSuccesses - successes);
      const appliedEffect = {
        ...immediateEffect,
        appliedValue: changedSuccesses,
        note: changedSuccesses > 0
          ? `O progresso do andar caiu de ${previousSuccesses} para ${successes} sucesso${successes === 1 ? "" : "s"}.`
          : immediateEffect.type === "loseSuccess"
            ? "O grupo já estava sem sucessos acumulados; nenhum progresso foi perdido."
            : "O grupo já estava no máximo de sucessos deste andar; nenhum progresso foi adicionado."
      };

      if (immediateEffect.type === "gainSuccess" && changedSuccesses > 0) {
        appliedEffect.note = `O progresso do andar subiu de ${previousSuccesses} para ${successes} sucesso${successes === 1 ? "" : "s"}.`;
      }

      immediateEffects.push(appliedEffect);
      addLog(
        changedSuccesses > 0
          ? `${appliedEffect.label}. Progresso do andar: ${previousSuccesses} -> ${successes}.`
          : `${appliedEffect.label}, mas o progresso não muda.`,
        "state"
      );
    }

    if (immediateEffect?.type === "removeFailure") {
      const previousFailures = failures;
      failures = Math.max(0, failures - immediateEffect.value);
      const removedFailures = previousFailures - failures;
      const appliedEffect = {
        ...immediateEffect,
        appliedValue: removedFailures,
        note: removedFailures > 0
          ? `As falhas do andar caíram de ${previousFailures} para ${failures}.`
          : "O grupo já estava sem falhas acumuladas; nenhuma falha foi removida."
      };
      immediateEffects.push(appliedEffect);
      addLog(
        removedFailures > 0
          ? `${appliedEffect.label}. Falhas acumuladas: ${previousFailures} -> ${failures}.`
          : `${appliedEffect.label}, mas não havia falhas para remover.`,
        "state"
      );
    }

    if (immediateEffect?.type === "sceneInstruction") {
      immediateEffects.push(immediateEffect);
      addLog(`${immediateEffect.label}. ${immediateEffect.note}`, "state");
    }

    if (pendingTestEffect?.targetFloor) {
      nextFloorTestEffects.push(pendingTestEffect);
      immediateEffects.push({
        ...pendingTestEffect,
        note: `${pendingTestEffect.note} Estado guardado para o andar ${pendingTestEffect.targetFloor}.`
      });
      addLog(`${pendingTestEffect.label}. O presságio fica guardado para o andar ${pendingTestEffect.targetFloor}.`, "state");
    } else if (pendingTestEffect) {
      pendingTestEffects.push(pendingTestEffect);
      immediateEffects.push(pendingTestEffect);
      addLog(`${pendingTestEffect.label}.`, "state");
    }

    if (sceneEffect) {
      pendingSceneEffects.push(sceneEffect);
      addLog(`${sceneEffect.label}.`, "state");
    }

    if (COMBAT_CATEGORIES.has(categoryId) || categoryId === "obstacle") {
      sceneEffects = pendingSceneEffects.filter((effect) =>
        effect.type === "enemyWounded"
          || effect.type === "partyAdvantage"
          || effect.type === "isolatedParty"
          || effect.type === "partyAdjacentToThreat"
      );
      pendingSceneEffects = pendingSceneEffects.filter((effect) =>
        !sceneEffects.includes(effect)
      );
      encounterNode = createEncounterNode({
        categoryId,
        categoryLabel: category.label,
        challenge,
        floor,
        profile: activeProfile,
        rng: activeRng,
        seedSuffix
      });
    }

    currentResult = {
      categoryId,
      categoryLabel: category.label,
      challenge,
      detail,
      encounterNode,
      id: seedSuffix,
      immediateEffects,
      roll,
      rollSource,
      sceneEffects,
      tacticalMap: createTacticalMap({ encounterNode, floor, rng: activeRng, sceneEffects }),
      tierId: tier?.id,
      tierLabel: tier?.label
    };

    const challengeText = challenge > 0 ? `, ND ${formatChallengeRating(challenge)}` : "";
    addLog(`A masmorra responde ao erro. d100 ${roll} (${rollSource === "manual" ? "manual" : "automático"}): ${category.label}${challengeText}. ${detail}`, "roll");
    sceneEffects.forEach((effect) => addLog(`O presságio se cumpre nesta cena: ${effect.label}.`, "state"));

    return currentResult;
  }

  function openFinalEncounter(describe) {
    successes = getFloorRules(activeProfile, floor).successesRequired;
    phase = "floorEncounter";
    finalEncounter = createFinalEncounter();
    addLog(describe(finalEncounter.title), "final");
  }

  // O fosso suspende o encontro final. Se a mesma falha completou os sucessos, ele abre quando o grupo deixa o fosso.
  function openFinalEncounterAfterPit() {
    if (successes < getFloorRules(activeProfile, floor).successesRequired) return false;

    openFinalEncounter((title) => `O grupo deixa o fosso para trás e a saída do andar aparece, mas ainda há uma última ameaça: ${title}. Resolva a cena antes de descer.`);
    return true;
  }

  function completeSuccess(approach) {
    if (usedApproachIds.has(approach.id)) {
      addLog(`${approach.label} já abriu caminho neste andar; a masmorra exige uma abordagem diferente.`, "warning");
      return false;
    }

    successes += 1;
    usedApproachIds.add(approach.id);
    addLog(getApproachNarrative(approach, "success"), "info");
    addLog(`${approach.label}: o grupo avança pelo labirinto (${successes}/${getFloorRules(activeProfile, floor).successesRequired} sucessos).`, "success");

    const rules = getFloorRules(activeProfile, floor);
    if (successes >= rules.successesRequired) {
      openFinalEncounter((title) => `A saída do andar finalmente aparece, mas algo ainda bloqueia a passagem: ${title}. Resolva a cena antes de descer.`);
    }

    return true;
  }

  function applyOutcome(outcome, approachId, manualRolls = []) {
    if (phase !== "exploring") return;
    if (resetPending) {
      addLog("A cena atual ainda precisa ser resolvida antes que a masmorra arraste o grupo de volta ao início.", "warning");
      return;
    }

    const rules = getFloorRules(activeProfile, floor);
    const approach = getFloorApproaches(activeProfile, floor).find((candidate) => candidate.id === approachId)
      || getApproach(activeProfile, approachId);

    if (descentPending) {
      if (failures >= rules.failureLimit) {
        descentPending = false;
        resetPending = true;
        addLog("O grupo deixa o fosso para trás, mas o labirinto já cobrou erros demais. Resolva a cena; depois retorne ao início do andar.", "warning");
        return;
      }

      descentPending = false;
      if (openFinalEncounterAfterPit()) return;
      addLog("O grupo deixa o fosso para trás e insiste em explorar este andar.", "state");
    }

    if (usedApproachIds.has(approach.id)) {
      addLog(`${approach.label} já marcou este trecho do labirinto; escolha outra ação para seguir adiante.`, "warning");
      return;
    }

    const consumedTestEffects = pendingTestEffects.filter((effect) =>
      isTestEffectApplicable(effect, approach)
    );
    pendingTestEffects = pendingTestEffects.filter((effect) =>
      !consumedTestEffects.includes(effect)
    );
    consumedTestEffects.forEach((effect) => {
      addLog(`O presságio interfere no teste: ${effect.label} em ${approach.label}.`, "state");
    });

    if (outcome === "success" || outcome === "criticalSuccess") {
      const changed = completeSuccess(approach);
      if (!changed) return;

      const explorationMinutes = getExplorationMinutes(activeProfile, floor, approach);
      elapsedMinutes += explorationMinutes;
      addLog(`${approach.label}: mais ${explorationMinutes}min se perdem nos corredores.`, "time");

      if (outcome === "criticalSuccess" && failures > 0) {
        failures -= 1;
        addLog("O avanço foi limpo e preciso; uma falha acumulada deixa de pesar sobre o grupo.", "success");
      }

      return;
    }

    const explorationMinutes = getExplorationMinutes(activeProfile, floor, approach);
    elapsedMinutes += explorationMinutes;
    addLog(`${approach.label}: ${explorationMinutes}min desaparecem em voltas, portas falsas e corredores repetidos.`, "time");

    usedApproachIds.add(approach.id);
    addLog(getApproachNarrative(approach, outcome), "info");
    failures += 1;
    addLog(`${approach.label}: a masmorra resiste ao avanço (${failures}/${rules.failureLimit} falhas).`, "failure");

    const rollCount = outcome === "criticalFailure" ? 2 : 1;
    currentResults = [];
    for (let index = 0; index < rollCount; index += 1) {
      const result = resolveD100(manualRolls[index]);
      currentResults.push(result);
    }
    currentResult = currentResults[currentResults.length - 1] || null;

    if (hasPitTrapResult(currentResults) && floor < BOSS_FLOOR) {
      descentPending = true;
      addLog("Um fosso se abre como uma descida incerta. Resolva a cena; depois o grupo pode usá-lo para alcançar o andar inferior.", "warning");
    }

    if (failures >= rules.failureLimit && !descentPending) {
      failures = rules.failureLimit;
      resetPending = true;
      addLog("Erros demais acumulados: o labirinto se fecha ao redor do grupo. Resolva a cena; depois retorne ao início do andar.", "warning");
    }

    if (!resetPending && !descentPending && successes >= rules.successesRequired && phase === "exploring") {
      openFinalEncounter((title) => `A saída do andar finalmente aparece, mas ainda há uma última ameaça: ${title}. Resolva a cena antes de descer.`);
    }
  }

  function confirmFloorReset() {
    if (!resetPending) return;

    resetFloorProgress("Falhas demais: depois da cena, a masmorra reorganiza os caminhos e devolve o grupo ao início do andar.");
  }

  function confirmPitDescent() {
    if (!descentPending) return;

    const nextFloor = Math.min(floor + 1, BOSS_FLOOR);
    enterFloor(nextFloor);
    addLog(`O grupo aceita a queda controlada pelo fosso e alcança o ${getFloorName(nextFloor)}.`, "floor");
  }

  function dismissPitDescent() {
    if (!descentPending) return;

    descentPending = false;
    const rules = getFloorRules(activeProfile, floor);

    if (rules && failures >= rules.failureLimit) {
      failures = rules.failureLimit;
      resetPending = true;
      addLog("O grupo contorna o fosso, mas o labirinto já cobrou erros demais. Resolva a cena; depois retorne ao início do andar.", "warning");
      return;
    }

    if (openFinalEncounterAfterPit()) return;
    addLog("O grupo contorna o fosso e continua procurando a saída por conta própria.", "state");
  }

  function resolveFinalEncounter() {
    if (phase !== "floorEncounter") return;

    phase = "readyToAdvance";
    addLog("A ameaça final do andar cai. A passagem para descer está livre.", "final");
  }

  function advanceFloor() {
    if (phase !== "readyToAdvance") return;

    enterFloor(Math.min(floor + 1, BOSS_FLOOR));
  }

  function resolveBossEncounter() {
    if (phase !== "boss") return;

    phase = "completed";
    addLog("A Matriarca cai entre fios rompidos e casulos vazios. Os dez primeiros andares foram conquistados.", "final");
  }

  function rerollTacticalMap(target = "current") {
    const scene = target === "final"
      ? finalEncounter
      : currentResults.find((result) => result.id === target) || currentResult;

    if (scene?.tacticalMap?.preset || hasEncounterAdjustments(scene?.encounterNode?.resolvedEncounter)) return;
    if (!scene?.encounterNode?.resolvedEncounter?.items?.length) return;

    scene.tacticalMap = createTacticalMap({
      encounterNode: scene.encounterNode,
      floor,
      rng: activeRng,
      sceneEffects: scene.sceneEffects || []
    });
    addLog("A cena tática foi redesenhada para representar outra leitura da sala.", "state");
  }

  function rerollFinalEncounter() {
    if (phase !== "floorEncounter" || !finalEncounter ||
      hasEncounterAdjustments(finalEncounter.encounterNode?.resolvedEncounter)) return;

    finalEncounter = createFinalEncounter(finalEncounter.sceneId || null);
    addLog(`A sala final muda de forma. Novo encontro revelado: ${finalEncounter.title}.`, "final");
  }

  function getBossEncounter() {
    const boss = activeProfile.extendedExploration.boss;
    const mainCreature = getCreatureById(boss.creatureId);
    const supportCreature = getCreatureById(boss.supportCreatureId);

    if (!bossEncounter) {
      bossEncounter = {
        categoryId: "boss",
        categoryLabel: "Chefe",
        challenge: boss.challengeOptions?.[0] || 4,
        detail: "A arena tem 20x14 quadrados, com portas laterais de entrada e saída. O grupo começa alinhado ao centro da entrada. A Matriarca ocupa 2x2 quadrados perto da saída; ao redor dela, uma área 4x4 está tomada por teias. Nos quatro cantos internos, zonas 3x3 de teia guardam ovos e casulos que podem eclodir como reforços. Teias menores pressionam o centro, a frente da saída e as rotas laterais, enquanto oito pilares oferecem cobertura e controle de movimento.",
        encounterNode: createBossEncounterNode(activeProfile, floor, boss),
        sceneEffects: [],
        tacticalMap: createBossTacticalMap(),
        title: "Sala da Matriarca Aracnídea",
        treasureNote: `${boss.reward}. ${boss.rewardDetail || ""}`.trim()
      };
    }

    return {
      ...bossEncounter,
      creatureId: boss.creatureId,
      mainCreatureName: mainCreature?.name || boss.creatureId,
      supportCreatureId: boss.supportCreatureId,
      supportCreatureName: supportCreature?.name || boss.supportCreatureId,
      reward: boss.reward,
      challengeLabel: boss.challengeOptions.map(formatChallengeRating).join(" ou ")
    };
  }

  function exportSessionState() {
    const sceneForSave = scene => {
      if (!scene.encounterNode?.resolvedEncounter) return scene;
      const { encounterNode } = scene;
      return { ...scene, encounterNode: { ...encounterNode, resolvedEncounter: getEncounterForSave(encounterNode.resolvedEncounter) } };
    };
    const results = currentResults.length ? currentResults : currentResult ? [currentResult] : [];
    return {
      descentPending,
      elapsedMinutes,
      failures,
      floor,
      log,
      nextFloorTestEffects,
      pendingSceneEffects,
      pendingTestEffects,
      phase,
      resetPending,
      successes,
      usedApproachIds: [...usedApproachIds],
      usedSuccessfulSkills: [...usedApproachIds],
      ...(results.length ? { currentResults: results.map(sceneForSave) } : {}),
      ...(finalEncounter ? { finalEncounter: sceneForSave(finalEncounter) } : {}),
      ...(bossEncounter ? { bossEncounter: sceneForSave(bossEncounter) } : {})
    };
  }

  function getSnapshot() {
    const rules = getFloorRules(activeProfile, floor);
    const tier = getTier(activeProfile, floor);
    const rulesWithTime = rules
      ? {
        ...rules,
        baseMinutes: activeProfile.extendedExploration.baseMinutesByFloor?.[floor] || DEFAULT_BASE_MINUTES
      }
      : null;

    return {
      approaches: getFloorApproaches(activeProfile, floor),
      bossEncounter: phase === "boss" ? getBossEncounter() : null,
      completedSummary: phase === "completed"
        ? {
          reward: activeProfile.extendedExploration.boss.reward,
          title: "Andares 1-10 conquistados!",
          text: "A Matriarca Aracnídea foi eliminada, e o primeiro grande trecho da masmorra fica para trás. Entregue XP integral do encontro ND 4, o cristal verde e registre os tesouros dessa conquista."
        }
        : null,
      currentResult,
      currentResults,
      descentPending,
      elapsedMinutes,
      failures,
      finalEncounter,
      floor,
      log,
      pendingSceneEffects,
      pendingTestEffects,
      phase,
      resetPending,
      rules: rulesWithTime,
      successes,
      tier,
      usedApproachIds: [...usedApproachIds],
      usedApproachLabels: getUsedApproachLabels(activeProfile, floor, usedApproachIds),
      usedSuccessfulSkills: getUsedApproachLabels(activeProfile, floor, usedApproachIds)
    };
  }

  return {
    advanceFloor,
    applyOutcome,
    confirmFloorReset,
    confirmPitDescent,
    dismissPitDescent,
    exportSessionState,
    getElapsedMinutes: () => elapsedMinutes,
    getSnapshot,
    initialize,
    resolveD100,
    resolveBossEncounter,
    resolveFinalEncounter,
    rerollFinalEncounter,
    rerollTacticalMap
  };
}
