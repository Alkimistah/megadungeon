import { createTacticalMapPanel } from "../tacticalMapRenderer.js";
import { tacticalEncounterSession } from "../tacticalEncounterSession.js";
import { formatChallengeRating } from "../challenge.js";
import { getCreatureById } from "../creatureCatalog/index.js";
import { CREATURE_TYPES } from "../creatures.js";
import { createCreatureDetail } from "../creatureSheet.js";
import { createEncounterMissionPanel } from "../encounterMissionPanel.js";
import { getEncounterMissionMatches } from "./missionEncounterIntegration.js";
import { withMapClimate } from "../archipelagoClimate.js";
import { createMissionTacticalMap } from "./missionTacticalMap.js";
import { createArchipelagoHuntEncounter } from "./archipelagoMissionEncounter.js";
import { getMissionDestinationLabel } from "./missionDestinationLabel.js";
import { createElement } from "../dom.js";

function createMissionMeta(mission, unknownPaths = false) {
  return [
    mission.categoryLabel,
    getMissionDestinationLabel(mission, { unknownPaths }),
    mission.objective?.targetName
  ].filter(Boolean).join(" | ");
}

function formatMoney(value) {
  return `T$ ${Math.max(0, Number(value) || 0)}`;
}

function formatMultiplier(value) {
  const multiplier = Math.max(1, Number(value) || 1);

  return String(Number(multiplier.toFixed(2)));
}

function renderReward(mission, { expanded = false, onToggle = null } = {}) {
  const reward = createElement("div", "mission-reward");
  const rewardData = mission.reward || {};
  const total = formatMoney(rewardData.totalPayout);
  const turnInValue = Number(rewardData.turnInValue || 0);
  const completionBonus = Number(rewardData.completionBonus || 0);
  const unitValue = Number(rewardData.unitValue || 0);
  const summary = onToggle
    ? createElement("button", "mission-reward-summary")
    : createElement("div", "mission-reward-summary");
  const details = createElement("div", "mission-reward-details");

  if (onToggle) summary.type = "button";
  summary.setAttribute("aria-expanded", String(expanded));
  summary.appendChild(createElement("strong", null, `Recompensa: ${total}`));
  if (onToggle) {
    summary.appendChild(createElement("span", null, expanded ? "Ocultar detalhes" : "Ver detalhes"));
    summary.addEventListener("click", (event) => {
      event.stopPropagation();
      onToggle(mission.id);
    });
  }
  reward.appendChild(summary);

  if (!mission.reward) {
    reward.appendChild(createElement("span", null, "A definir."));
    return reward;
  }

  details.appendChild(createElement("span", null, `Entrega/cristais: ${formatMoney(turnInValue)}`));
  details.appendChild(createElement("span", null, `Bônus: ${formatMoney(completionBonus)}`));
  details.appendChild(createElement(
    "span",
    null,
    `Base: ND ${rewardData.challengeLabel || "?"}${unitValue ? ` = ${formatMoney(unitValue)}` : ""}`
  ));
  details.appendChild(createElement(
    "span",
    null,
    `Cálculo: qtd. ${rewardData.quantity ?? mission.objective?.quantity ?? 1}, fator ${rewardData.quantityFactor ?? 1}, mult. ${formatMultiplier(rewardData.effectiveMultiplier ?? rewardData.multiplier ?? 1)}`
  ));
  if (expanded) reward.appendChild(details);

  return reward;
}

function getMissionProgress(mission) {
  if (mission.category !== "extermination" && mission.integration?.capability !== "progress-counter") {
    return null;
  }

  const required = Math.max(1, Number(mission.progress?.required || mission.objective?.quantity || 1));
  const current = Math.min(required, Math.max(0, Number(mission.progress?.current || 0)));

  return {
    current,
    ready: current >= required,
    required
  };
}

function getMissionStatusLabel(mission, context = null) {
  if (mission.status === "completed") return "Concluída";
  const progress = getMissionProgress(mission);

  if (progress?.ready) return "Pronta";
  if (progress && progress.current > 0) return "Em progresso";
  if (context?.kind === "node") return "Disponível";
  if (context?.kind === "pending-node") return "Aguardando nodo";
  if (context?.kind === "past-node") return "Objetivo deixado para trás";
  if (mission.integration?.bindings?.length) return "Vinculada";

  return "Aceita";
}

function getPrimaryBinding(mission) {
  // Missões de ilha não se prendem a setores (sessões antigas podem trazer vínculos).
  if (mission.destination?.kind === "island") return null;

  return mission.integration?.bindings?.[0] || null;
}

function getMissionAvailability(mission, context = null, unknownPaths = false) {
  if (mission.status === "completed") {
    return {
      label: "Concluída",
      text: "O mestre marcou esta missão como resolvida.",
      canOpen: false
    };
  }

  if (context?.kind === "node") {
    return {
      label: "Disponível",
      text: `Integrada ao nodo escolhido: ${context.node?.missionObjectives?.find(o => o.missionId === mission.id)?.description || context.node?.label || "nodo vinculado"}.`,
      canOpen: true
    };
  }

  if (context?.kind === "pending-node") {
    return {
      label: "Aguardando nodo",
      text: context.message || "Nos andares 11 a 20, a missão só pode ser realizada quando o nodo vinculado for marcado como rota escolhida.",
      canOpen: false
    };
  }

  if (context?.kind === "past-node") {
    return { label: "Objetivo deixado para trás", text: context.message, canOpen: false };
  }

  const binding = getPrimaryBinding(mission);
  if (binding?.context || binding?.label) {
    return {
      label: "Vinculada",
      text: binding.context || binding.label,
      canOpen: false
    };
  }

  if (mission.destination?.kind === "progress") {
    const progress = getMissionProgress(mission);
    const hasCreatureTarget = mission.objective?.targetType === "creature" && mission.objective?.targetId;

    return {
      label: progress?.ready ? "Pronta para entregar" : "Progresso",
      text: progress
        ? `${getMissionDestinationLabel(mission, { unknownPaths })}. Progresso: ${progress.current}/${progress.required}.`
        : `${getMissionDestinationLabel(mission, { unknownPaths })}. Conte qualquer alvo compatível encontrado durante a exploração.`,
      canOpen: Boolean(hasCreatureTarget)
    };
  }

  return {
    label: "Pendente",
    text: getMissionDestinationLabel(mission, { unknownPaths }) ? `Destino: ${getMissionDestinationLabel(mission, { unknownPaths })}.` : "Aguardando contexto da exploração.",
    canOpen: false
  };
}

function renderMissionProgress(mission, onAdjustProgress = null) {
  const progress = getMissionProgress(mission);

  if (!progress) return null;

  const wrapper = createElement("div", `mission-progress ${progress.ready ? "is-ready" : ""}`);
  const text = createElement(
    "span",
    null,
    `${progress.current} de ${formatCountLabel(progress.required, "alvo", "alvos")}`
  );
  const controls = createElement("div", "mission-progress-controls");
  const decrement = createElement("button", "extended-action is-compact mission-progress-button", "-");
  const increment = createElement("button", "extended-action is-compact mission-progress-button", "+");

  decrement.type = "button";
  increment.type = "button";
  decrement.disabled = progress.current <= 0 || mission.status === "completed";
  increment.disabled = progress.current >= progress.required || mission.status === "completed";
  decrement.setAttribute("aria-label", `Diminuir progresso de ${mission.title}`);
  increment.setAttribute("aria-label", `Aumentar progresso de ${mission.title}`);
  decrement.addEventListener("click", () => onAdjustProgress?.(mission.id, -1));
  increment.addEventListener("click", () => onAdjustProgress?.(mission.id, 1));

  wrapper.appendChild(createElement("strong", null, progress.ready ? "Objetivo pronto" : "Progresso"));
  controls.append(decrement, increment);
  wrapper.append(text, controls);

  return wrapper;
}

function renderMissionAvailability(mission, context, unknownPaths = false) {
  const availability = getMissionAvailability(mission, context, unknownPaths);
  const panel = createElement("div", `mission-availability ${availability.canOpen ? "is-available" : ""}`);

  panel.appendChild(createElement("strong", null, availability.label));
  panel.appendChild(createElement("span", null, availability.text));

  return panel;
}

function formatCountLabel(count, singular, plural) {
  return `${count} ${count === 1 ? singular : plural}`;
}

function renderMissionMapDetails(mission, tacticalMap, unknownPaths = false) {
  const list = createElement("ul", "mission-map-details");
  const objective = mission.objective || {};
  const resolution = tacticalMap.resolutionCheck;
  const resolutionText = resolution
    ? `${resolution.skill} CD ${resolution.dc} (${resolution.action})`
    : `CD ${tacticalMap.missionDc} para resolver a parte central da missão`;
  const riskNames = tacticalMap.riskDetails?.length
    ? tacticalMap.riskDetails.map((risk) => risk.name).join("; ")
    : "Sem risco adicional detalhado";
  const entries = [
    ["Alvo", `${objective.condition || "resolver"} ${objective.targetName || "o objetivo"}`],
    ["Teste central", resolutionText],
    ["Riscos", riskNames],
    ["Mapa", `${formatCountLabel(tacticalMap.objectiveCount, "ponto de interesse", "pontos de interesse")}, ${formatCountLabel(tacticalMap.enemyCount, "inimigo", "inimigos")} e ${formatCountLabel(tacticalMap.trapCount, "zona de risco", "zonas de risco")}`]
  ];

  if (getMissionDestinationLabel(mission, { unknownPaths })) {
    entries.unshift(["Local", getMissionDestinationLabel(mission, { unknownPaths })]);
  }

  entries.forEach(([label, value]) => {
    const item = createElement("li");

    item.appendChild(createElement("strong", null, `${label}: `));
    item.appendChild(document.createTextNode(value));
    list.appendChild(item);
  });

  return list;
}

function renderMissionRiskDetails(tacticalMap) {
  const riskDetails = tacticalMap.riskDetails || [];
  const list = createElement("div", "mission-risk-list");

  riskDetails.forEach((risk) => {
    const card = createElement("article", "mission-risk-card");
    const title = createElement("h4", null, risk.challengeLabel ? `${risk.name} (ND ${risk.challengeLabel})` : risk.name);
    const kind = createElement("p", "node-dialog-type", risk.kind);
    const effect = createElement("p", null, risk.effect);
    const checks = createElement("ul");

    risk.checks.forEach((check) => {
      checks.appendChild(createElement("li", null, check));
    });

    card.append(kind, title, effect);
    if (risk.area) {
      const area = createElement("p", null, `Área: ${risk.area}.`);
      card.appendChild(area);
    }
    if (risk.checks.length) card.appendChild(checks);
    list.appendChild(card);
  });

  return list;
}

function createMissionCreatureItem(mission, tacticalMap = null) {
  const objective = mission.objective || {};
  if (objective.targetType !== "creature" || !objective.targetId) return null;

  const creature = getCreatureById(objective.targetId);
  const challenge = objective.challenge || creature?.challengeRating || mission.reward?.challenge;
  const challengeLabel = formatChallengeRating(challenge);

  return {
    kind: "creature",
    creatureId: objective.targetId,
    creatureData: creature || null,
    name: objective.targetName || creature?.name || "Criatura da missão",
    quantity: Math.max(1, Math.min(Number(objective.quantity || tacticalMap?.enemyCount || 1), Number(tacticalMap?.enemyCount || objective.quantity || 1))),
    challengeLabel,
    typeLabel: CREATURE_TYPES[creature?.type]?.label || creature?.type || "Criatura",
    roleLabel: creature?.roleMetadata?.label || creature?.role || "alvo de missão"
  };
}

function createHuntEncounterItem(entry) {
  const creature = getCreatureById(entry.creatureId);

  return {
    kind: "creature",
    creatureId: entry.creatureId,
    creatureData: creature || null,
    name: entry.name || creature?.name || "Criatura da missão",
    quantity: entry.quantity,
    challengeLabel: formatChallengeRating(entry.challenge),
    typeLabel: CREATURE_TYPES[creature?.type]?.label || creature?.type || "Criatura",
    roleLabel: creature?.roleMetadata?.label || creature?.role || (entry.isTarget ? "alvo de missão" : "acompanhante")
  };
}

function renderHuntEncounterDetails(mission, encounter, onAdjustProgress = null) {
  const wrapper = createElement("section", "mission-creature-details");
  const target = encounter.items.find(entry => entry.isTarget);
  const companions = encounter.items.filter(entry => !entry.isTarget);

  wrapper.append(
    createElement("h3", null, "Alvo marcado"),
    createCreatureDetail(createHuntEncounterItem(target), [mission], onAdjustProgress)
  );
  if (companions.length) wrapper.appendChild(createElement("h3", null, "Acompanhantes"));
  companions.forEach((entry) => {
    wrapper.appendChild(createCreatureDetail(createHuntEncounterItem(entry), [], onAdjustProgress));
  });

  return wrapper;
}

function renderMissionCreatureDetails(mission, tacticalMap, onAdjustProgress = null, profile = null) {
  const huntEncounter = createArchipelagoHuntEncounter(mission, profile);
  if (huntEncounter) return renderHuntEncounterDetails(mission, huntEncounter, onAdjustProgress);

  const item = createMissionCreatureItem(mission, tacticalMap);
  if (!item) return null;

  const wrapper = createElement("section", "mission-creature-details");
  const title = createElement("h3", null, "Ficha do alvo");
  const detail = createCreatureDetail(item, [mission], onAdjustProgress);

  wrapper.append(title, detail);
  return wrapper;
}

function renderIntegratedMission(mission, node, onComplete, onAdjustProgress) {
  const card = createElement("article", "mission-card");
  const objective = node.missionObjectives?.find(item => item.missionId === mission.id);
  const header = createElement("div", "mission-card-header");
  header.append(
    createElement("h3", null, mission.title),
    createElement("span", "mission-status", getMissionStatusLabel(mission))
  );
  const target = mission.objective?.targetName;
  const condition = mission.objective?.condition;
  const objectiveText = objective?.description || [condition, target].filter(Boolean).join(" — ");
  card.append(header, createElement("p", "mission-proof", objectiveText));

  const progress = renderMissionProgress(mission, onAdjustProgress);
  if (progress) card.appendChild(progress);

  const encounter = node.resolvedEncounter;
  const matches = encounter?.items.flatMap(item =>
    getEncounterMissionMatches({ ...item, encounterKey: encounter.seed }, [mission])
  ) || [];
  const encounterProgress = createEncounterMissionPanel(matches, onAdjustProgress);
  if (encounterProgress) card.appendChild(encounterProgress);

  if (mission.status !== "completed") {
    const actions = createElement("div", "mission-card-actions");
    const complete = createElement("button", "extended-action is-compact is-primary", "Marcar como concluída");
    complete.type = "button";
    complete.addEventListener("click", () => onComplete(mission.id));
    actions.appendChild(complete);
    card.appendChild(actions);
  }

  const details = createElement("details", "mission-run-guidance");
  details.appendChild(createElement("summary", null, "Detalhes da missão"));
  const entries = [
    ["Abordagem", objective?.approach],
    ["Pergunta", objective?.question],
    ["Evidências", objective?.evidence?.join(" ")],
    ["Conclusão para o mestre", objective?.answer],
    ["Prova", mission.proofType],
    ["Sucesso", objective?.onSuccess],
    ["Falha", objective?.onFailure],
    ["Recompensa", mission.reward?.text]
  ];
  entries.forEach(([label, value]) => {
    if (!value) return;
    const line = createElement("p");
    line.append(createElement("strong", null, label), document.createTextNode(` · ${value}`));
    details.appendChild(line);
  });
  if (details.children.length > 1) card.appendChild(details);
  return card;
}

function getConfirmSelectionLabel(selectedCount) {
  if (selectedCount === 0) return "Continuar sem missões";
  if (selectedCount === 1) return "Confirmar 1 missão";
  return `Confirmar ${selectedCount} missões`;
}

function renderMissionCard(mission, {
  checked = false,
  disabled = false,
  missionContext = null,
  onOpenMission = null,
  onAdjustProgress = null,
  onToggleReward = null,
  onToggle = null,
  rewardExpanded = false,
  unknownPaths = false,
  selectable = false,
  onComplete = null
} = {}) {
  const card = createElement("article", `mission-card ${mission.status === "completed" ? "is-completed" : ""} ${selectable ? "is-selectable" : ""} ${checked ? "is-selected" : ""}`);
  const header = createElement("div", "mission-card-header");
  const titleBlock = createElement("div");
  const category = createElement("p", "node-dialog-type", createMissionMeta(mission, unknownPaths));
  const title = createElement("h3", null, mission.title);
  const status = createElement("span", "mission-status", getMissionStatusLabel(mission, missionContext));

  titleBlock.append(category, title);
  header.appendChild(titleBlock);

  if (selectable) {
    const input = document.createElement("input");
    input.type = "checkbox";
    input.checked = checked;
    input.disabled = disabled && !checked;
    input.setAttribute("aria-label", `Selecionar missão: ${mission.title}`);
    input.addEventListener("click", (event) => event.stopPropagation());
    input.addEventListener("change", () => onToggle?.(mission.id, input.checked));
    header.prepend(input);
    card.setAttribute("role", "checkbox");
    card.setAttribute("aria-checked", String(checked));
    card.tabIndex = 0;
    card.addEventListener("click", () => {
      if (disabled && !checked) return;
      onToggle?.(mission.id, !checked);
    });
    card.addEventListener("keydown", (event) => {
      if (event.key !== "Enter" && event.key !== " ") return;
      event.preventDefault();
      if (disabled && !checked) return;
      onToggle?.(mission.id, !checked);
    });
  } else {
    header.appendChild(status);
  }

  card.appendChild(header);
  card.appendChild(createElement("p", "result-detail", mission.description));
  const proof = createElement("p", "mission-proof");
  proof.appendChild(createElement("strong", null, "Objetivo: "));
  proof.appendChild(document.createTextNode(mission.proofType || "Confirmação do mestre."));
  card.appendChild(proof);
  const progress = selectable ? null : renderMissionProgress(mission, onAdjustProgress);
  if (progress) card.appendChild(progress);
  card.appendChild(renderReward(mission, {
    expanded: rewardExpanded,
    onToggle: selectable ? null : onToggleReward
  }));

  if (!selectable) {
    card.appendChild(renderMissionAvailability(mission, missionContext, unknownPaths));
  }

  if (!selectable && mission.status !== "completed") {
    const actions = createElement("div", "mission-card-actions");
    const availability = getMissionAvailability(mission, missionContext, unknownPaths);

    if (availability.canOpen) {
      const openButton = createElement("button", "extended-action is-compact", "Abrir encontro");
      openButton.type = "button";
      openButton.addEventListener("click", () => onOpenMission?.(mission.id));
      actions.appendChild(openButton);
    }

    const completeButton = createElement("button", "extended-action is-compact is-primary", "Marcar como concluída");
    completeButton.type = "button";
    completeButton.addEventListener("click", () => onComplete?.(mission.id));
    actions.appendChild(completeButton);
    card.appendChild(actions);
  }

  return card;
}

function renderMissionRunContent(mission, { onComplete, context = null, profile = null, onAdjustProgress = null, rewardExpanded = false, onToggleReward = null, unknownPaths = false } = {}) {
  if (context?.kind === "node") {
    tacticalEncounterSession.activate(`node:${context.node.id}`);
    return renderIntegratedMission(mission, context.node, onComplete, onAdjustProgress);
  }

  const container = createElement("div", "mission-run");
  const card = renderMissionCard(mission, { onAdjustProgress, onComplete, onToggleReward, rewardExpanded, unknownPaths });
  const guidance = createElement("section", "mission-run-guidance");
  const pendingNode = context?.kind === "pending-node";
  const tacticalMap = pendingNode ? null : withMapClimate(createMissionTacticalMap(mission, { profile }), context?.climate);
  const tacticalPanel = createTacticalMapPanel(tacticalMap, {
    mapKind: "Mapa tático da missão",
    state: tacticalEncounterSession.openMap(`mission:${mission.id}`, tacticalMap)
  });
  const title = createElement("h3", null, "Encontro de missão");
  const text = createElement(
    "p",
    null,
    pendingNode
      ? "Esta missão será integrada a um nodo quando o andar vinculado for gerado. Ela não cria um encontro separado nos andares 11 a 20."
      : "Use esta entrada como conteúdo adicional do andar. Abra a cena quando fizer sentido na exploração; resolver a cena não marca a missão automaticamente."
  );
  const objective = createElement("p", "mission-proof");
  objective.appendChild(createElement("strong", null, "Objetivo: "));
  objective.appendChild(document.createTextNode(`${mission.objective?.condition || "resolver"} ${mission.objective?.targetName || "o alvo da missão"}.`));

  guidance.append(title, text, objective);
  container.append(guidance, card);
  if (tacticalPanel) {
    tacticalPanel.classList.add("mission-tactical-map");
    const mapNote = createElement(
      "p",
      "mission-map-note",
      "Mapa opcional para conduzir a missão sem substituir o encontro normal do andar."
    );

    container.append(mapNote, renderMissionMapDetails(mission, tacticalMap, unknownPaths));
    if (tacticalMap.riskDetails?.length) {
      container.appendChild(renderMissionRiskDetails(tacticalMap));
    }
    const creatureDetails = renderMissionCreatureDetails(mission, tacticalMap, onAdjustProgress, profile);
    if (creatureDetails) container.appendChild(creatureDetails);
    container.appendChild(tacticalPanel);
  }

  return container;
}

export function createMissionDialogController({
  closeButton,
  contentElement,
  dialogElement,
  getMissionContext = () => null,
  getOffers,
  getProfile,
  getUnknownPaths = () => false,
  getSelected,
  onConfirmSelection,
  onAdjustProgress,
  onMarkCompleted,
  openButton,
  openOwnList = () => false
}) {
  let runContext = null;
  const selectedOfferIds = new Set();
  const expandedRewardIds = new Set();
  let mode = "view";
  let allowSelectionClose = false;

  function toggleReward(missionId, renderCallback) {
    if (expandedRewardIds.has(missionId)) {
      expandedRewardIds.delete(missionId);
    } else {
      expandedRewardIds.add(missionId);
    }
    renderCallback();
  }

  function renderSelection() {
    const offers = getOffers();
    const selectedCount = selectedOfferIds.size;

    closeButton.hidden = true;
    contentElement.innerHTML = "";

    const summary = createElement("div", "mission-dialog-summary");
    summary.innerHTML = `
      <p class="node-dialog-meta">${getProfile().label}</p>
      <strong>${selectedCount}/3</strong>
    `;
    contentElement.appendChild(summary);

    const list = createElement("div", "mission-list");
    offers.forEach((mission) => {
      list.appendChild(renderMissionCard(mission, {
        unknownPaths: Boolean(getUnknownPaths()),
        checked: selectedOfferIds.has(mission.id),
        disabled: selectedCount >= 3,
        selectable: true,
        onToggle: (missionId, isSelected) => {
          if (isSelected) {
            if (selectedOfferIds.size >= 3) return;
            selectedOfferIds.add(missionId);
          } else {
            selectedOfferIds.delete(missionId);
          }
          renderSelection();
        }
      }));
    });

    const actions = createElement("div", "mission-dialog-actions");
    const confirm = createElement(
      "button",
      "generate-button",
      getConfirmSelectionLabel(selectedCount)
    );
    confirm.type = "button";
    confirm.addEventListener("click", () => {
      try {
        onConfirmSelection([...selectedOfferIds]);
        allowSelectionClose = true;
        selectedOfferIds.clear();
        dialogElement.close();
      } catch (error) {
        contentElement.querySelector(".mission-selection-error")?.remove();
        const message = createElement("p", "mission-selection-error", error.message);
        message.setAttribute("role", "alert");
        actions.prepend(message);
      }
    });

    actions.appendChild(confirm);
    contentElement.append(list, actions);
  }

  function renderView() {
    const missions = getSelected();

    closeButton.hidden = false;
    contentElement.innerHTML = "";

    if (!missions.length) {
      contentElement.appendChild(createElement("p", "hidden-environment-notice", "Nenhuma missão selecionada."));
      return;
    }

    const list = createElement("div", "mission-list");
    missions.forEach((mission) => {
      const missionContext = getMissionContext(mission);

      list.appendChild(renderMissionCard(mission, {
        unknownPaths: Boolean(getUnknownPaths()),
        missionContext,
        onAdjustProgress: (missionId, delta) => {
          onAdjustProgress?.(missionId, delta);
          renderView();
        },
        onComplete: (missionId) => {
          onMarkCompleted(missionId);
          renderView();
        },
        onOpenMission: renderMissionRun,
        onToggleReward: (missionId) => toggleReward(missionId, renderView),
        rewardExpanded: expandedRewardIds.has(mission.id)
      }));
    });
    contentElement.appendChild(list);
  }

  function renderMissionRun(missionId) {
    const mission = getSelected().find((candidate) => candidate.id === missionId);

    closeButton.hidden = false;
    contentElement.innerHTML = "";

    if (!mission) {
      contentElement.appendChild(createElement("p", "hidden-environment-notice", "Missão não encontrada."));
      return;
    }

    contentElement.appendChild(renderMissionRunContent(mission, {
      onComplete: (completedMissionId) => {
        onMarkCompleted(completedMissionId);
        renderMissionRun(completedMissionId);
      },
      context: runContext || getMissionContext(mission),
      profile: getProfile(),
      onAdjustProgress: (missionId, delta, eventKey) => {
        onAdjustProgress?.(missionId, delta, eventKey);
        renderMissionRun(missionId);
      },
      rewardExpanded: expandedRewardIds.has(mission.id),
      onToggleReward: (missionId) => toggleReward(missionId, () => renderMissionRun(missionId)),
      unknownPaths: Boolean(getUnknownPaths())
    }));
  }

  function openSelection() {
    runContext = null;
    mode = "selection";
    allowSelectionClose = false;
    dialogElement.classList.add("is-selection-mode");
    selectedOfferIds.clear();
    renderSelection();
    dialogElement.showModal();
  }

  function openView() {
    runContext = null;
    mode = "view";
    allowSelectionClose = true;
    dialogElement.classList.remove("is-selection-mode");
    renderView();
    dialogElement.showModal();
  }

  function openMission(missionId, context = null) {
    runContext = context;
    mode = "mission";
    allowSelectionClose = true;
    dialogElement.classList.remove("is-selection-mode");
    renderMissionRun(missionId);
    dialogElement.showModal();
  }

  closeButton.addEventListener("click", () => {
    if (mode !== "selection") dialogElement.close();
  });
  openButton.addEventListener("click", () => {
    if (!openOwnList()) openView();
  });
  dialogElement.addEventListener("click", (event) => {
    if (event.target === dialogElement && mode !== "selection") {
      dialogElement.close();
    }
  });
  dialogElement.addEventListener("cancel", (event) => {
    if (mode === "selection") event.preventDefault();
  });
  dialogElement.addEventListener("close", () => {
    if (mode === "selection" && !allowSelectionClose) {
      dialogElement.classList.add("is-selection-mode");
      queueMicrotask(() => {
        if (!dialogElement.open) dialogElement.showModal();
      });
      return;
    }

    dialogElement.classList.remove("is-selection-mode");
    if (mode === "selection") selectedOfferIds.clear();
  });

  return {
    openMission,
    openSelection,
    openView,
    rerender: () => {
      if (!dialogElement.open) return;
      if (mode === "selection") renderSelection();
      else renderView();
    }
  };
}
