// Janela do nó da Floresta (11 a 20): cena, rota, descanso e combate.
import { DISCOVERY_MINUTES } from "./appState.js";
import { assetUrl } from "./assetUrl.js";
import { formatChallengeRating, getForestChallengeParts } from "./challenge.js";
import { createDetailLine } from "./creatureSheet.js";
import {
  createEncounterCombatPage,
  createTreasureSceneSection,
  getDefaultEncounterItemKey,
  getEncounterItemKey
} from "./encounterCombatPage.js";
import { createMapHealth } from "./encounterCreatureHealthMap.js";
import { escapeHtml } from "./escapeHtml.js";
import { getForestShortcutLayout } from "./forestShortcutLayouts.js";
import { getNodeContentPresentation, getNodeProgressPresentation } from "./nodeProgressPresentation.js";
import { createNodeTacticalMap } from "./nodeTacticalMap.js";
import { tacticalEncounterSession } from "./tacticalEncounterSession.js";
import { openTacticalMapFullscreen } from "./tacticalMapRenderer.js";

const COMBAT_ICON = assetUrl("/assets/icons/winged-sword.svg");
const ENVIRONMENT_ICON = assetUrl("/assets/icons/earth-arrow-left.svg");
const TACTICAL_MAP_ICON = assetUrl("/assets/icons/game-icons--treasure-map.svg");
const xpNumberFormat = new Intl.NumberFormat("pt-BR");

function createShortcutNotice(node, chosen, floor) {
  const { index, count, mapFloor } = node.shortcut;
  const notice = document.createElement("div");
  notice.className = "node-shortcut-notice";
  const title = document.createElement("p");
  title.className = "node-shortcut-title";
  title.textContent = `Atalho — encontro ${index} de ${count}.`;
  notice.appendChild(title);

  const details = ["Elite com os inimigos em posição de vantagem. Cada encontro custa 1 hora e não há descanso no caminho."];
  if (index === 1 && !chosen) {
    details.push("Ao escolher o atalho, os outros nodos deste andar ficam para trás: tesouros, cristais, acampamentos e missões.");
  }
  if (mapFloor !== floor) {
    const { name } = getForestShortcutLayout(mapFloor);
    details.push(`Mapa: ${name} (do andar ${mapFloor}). O encontro conta como do andar ${floor}.`);
  }
  for (const detail of details) {
    const paragraph = document.createElement("p");
    paragraph.textContent = detail;
    notice.appendChild(paragraph);
  }
  return notice;
}

function createNodeMissionNotice(node, onOpenMission, state) {
  if (!node.missionBindings?.length) return null;
  if (!state.isNodeChosen(node)) return null;

  const notice = document.createElement("div");
  const title = document.createElement("strong");
  const text = document.createElement("span");
  const actions = document.createElement("div");

  notice.className = "mission-inline-indicator";
  actions.className = "mission-context-actions";
  title.textContent = "Missão";
  text.textContent = node.missionBindings
    .map((mission) => mission.context ? `${mission.title} (${mission.context})` : mission.title)
    .join(", ");
  node.missionBindings.forEach((mission) => {
    const button = document.createElement("button");
    button.className = "extended-action is-compact mission-context-action";
    button.type = "button";
    button.textContent = "Realizar missão";
    button.addEventListener("click", () => onOpenMission(mission.id, node));
    actions.appendChild(button);
  });
  notice.append(title, text, actions);
  for (const objective of node.missionObjectives || []) {
    const detail = document.createElement("p");
    detail.textContent = `${objective.description} ${objective.approach}`;
    notice.appendChild(detail);
  }

  return notice;
}

function createEnvironmentGroup(title, items) {
  const section = document.createElement("section");
  const heading = document.createElement("h3");
  const list = document.createElement("ul");

  heading.textContent = title;
  section.className = "environment-group";
  list.className = "environment-list";

  items.forEach((item) => {
    const entry = document.createElement("li");
    const name = document.createElement("strong");
    const effect = document.createElement("span");

    name.textContent = item.name;
    effect.textContent = item.effect;

    entry.appendChild(name);
    entry.appendChild(effect);
    list.appendChild(entry);
  });

  section.appendChild(heading);
  section.appendChild(list);

  return section;
}

function createModalCheckbox(className, checked, disabled, labelText, onChange) {
  const label = document.createElement("label");
  const checkbox = document.createElement("input");
  const text = document.createElement("span");

  label.className = className;
  checkbox.type = "checkbox";
  checkbox.checked = checked;
  checkbox.disabled = disabled;
  text.textContent = labelText;

  checkbox.addEventListener("change", () => {
    if (checkbox.checked) {
      onChange();
    }
  });

  label.appendChild(checkbox);
  label.appendChild(text);

  return label;
}

function createIconButton(className, icon, label, onClick, text = "") {
  const button = document.createElement("button");
  const image = document.createElement("img");

  button.type = "button";
  button.className = className;
  button.setAttribute("aria-label", label);
  button.title = label;
  image.src = icon;
  image.alt = "";
  button.appendChild(image);
  if (text) {
    const span = document.createElement("span");
    span.textContent = text;
    button.appendChild(span);
  }
  button.addEventListener("click", onClick);

  return button;
}

function formatForestChallengePart(label, challengeRating) {
  const nd = formatChallengeRating(challengeRating)
    .replace("1/4", "¼").replace("1/2", "½").replace("3/4", "¾");
  const xp = Number.isFinite(challengeRating) ? ` · ${xpNumberFormat.format(challengeRating * 1000)}&nbsp;XP` : "";
  return `<strong>${label}</strong> · ND ${escapeHtml(nd)}${xp}`;
}

function setNodeDialogMeta(element, checkText, explorationText, challenge, parts) {
  const check = checkText ? `<strong>Teste de descoberta:</strong> ${escapeHtml(checkText)} | ` : "";
  const exploration = `${check}<strong>Exploração:</strong> ${escapeHtml(explorationText)}`;
  if (parts) {
    const challengeParts = [formatForestChallengePart("Ambiente", parts.environment)];
    if (parts.creatures) challengeParts.push(formatForestChallengePart("Criaturas", parts.creatures));
    if (parts.trap) challengeParts.push(formatForestChallengePart("Armadilha", parts.trap));
    element.innerHTML = [exploration, ...challengeParts].join(" | ");
    return;
  }

  const challengeText = challenge ? `ND ${escapeHtml(formatChallengeRating(challenge.total))}` : "Desconhecido";
  const xpText = challenge && Number.isFinite(challenge.encounter) && Number.isFinite(challenge.total)
    ? ` | Com clima e terreno: ${xpNumberFormat.format(challenge.total * 1000)} XP · Sem clima e terreno: ${xpNumberFormat.format(challenge.encounter * 1000)} XP`
    : "";
  element.innerHTML = `${exploration} | <strong>Desafio:</strong> ${challengeText}${xpText}`;
}

function canShowEnvironmentDetails(node, state) {
  return state.isNodeRevealed(node);
}

function createHiddenEnvironmentNotice() {
  const notice = document.createElement("p");

  notice.className = "hidden-environment-notice";
  notice.textContent = "Clima e terreno desconhecidos. Explore ou escolha a rota para conhecer mais detalhes.";

  return notice;
}

const SCENE_OUTCOME_LABELS = {
  success: "Sucesso",
  failure: "Falha",
  failure5: "Falha por 5 ou mais"
};

function createPendingMarksNotice(marks) {
  const section = document.createElement("section");
  section.className = "pending-marks-notice";
  section.setAttribute("aria-label", "Marcas pendentes");

  const heading = document.createElement("h3");
  heading.textContent = "Marcas pendentes";

  const list = document.createElement("ul");
  list.className = "pending-marks-list";

  for (const mark of marks) {
    const item = document.createElement("li");
    item.dataset.markDuration = mark.duration;
    const durationLabel = mark.duration === "untilRest" ? "até descansar" : "no próximo encontro";
    const title = document.createElement("strong");
    title.textContent = `${mark.sceneTitle}: `;
    const details = document.createElement("span");
    const lossSuffix = mark.loss ? ` Perda já aplicada: ${mark.loss}.` : "";
    // Só repete a duração quando a condição ainda não a diz.
    const saysDuration = /próximo encontro|descans/i.test(mark.condition);
    details.textContent = saysDuration
      ? `${mark.condition}.${lossSuffix}`
      : `${mark.condition} (${durationLabel}).${lossSuffix}`;
    item.append(title, details);
    list.appendChild(item);
  }

  section.append(heading, list);
  return section;
}

function createCrossingScene(node, outcome, onRecordOutcome, completed = false) {
  const { scene } = node;
  const section = document.createElement("section");
  section.className = "outdoor-scene crossing-scene mission-run-guidance";

  const heading = document.createElement("h3");
  heading.textContent = scene.title;

  const description = document.createElement("p");
  description.textContent = scene.description;

  const testBlock = document.createElement("div");
  testBlock.className = "crossing-test-block";
  const testHeading = document.createElement("h4");
  testHeading.textContent = "Teste";
  testBlock.append(
    testHeading,
    createDetailLine("Teste", scene.skill),
    createDetailLine("Quem rola", scene.rollerLabel),
    createDetailLine("CD", String(scene.test.dc)),
    createDetailLine("ND", String(scene.test.nd))
  );

  const outcomesBlock = document.createElement("div");
  outcomesBlock.className = "crossing-outcomes";
  const eachNote = scene.roller === "each" ? " Vale para quem falhou." : "";
  const criticalText = scene.criticalFailure.replace("{perda}", scene.test.loss);
  outcomesBlock.append(
    createDetailLine("Sucesso", "segue viagem."),
    createDetailLine(
      "Falha",
      `+${scene.test.extraMinutes} min. ${scene.failure} Condição: ${scene.condition}.${eachNote}`
    ),
    createDetailLine("Falha por 5 ou mais", `tudo da falha. ${criticalText}`)
  );

  section.append(heading, description, testBlock, outcomesBlock);

  if (outcome && SCENE_OUTCOME_LABELS[outcome]) {
    const result = createDetailLine("Resultado", SCENE_OUTCOME_LABELS[outcome]);
    result.classList.add("crossing-outcome-result");
    section.appendChild(result);
  } else if (!completed) {
    const actions = document.createElement("div");
    actions.className = "crossing-scene-actions";
    for (const [key, label] of Object.entries(SCENE_OUTCOME_LABELS)) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = key === "failure5" ? "extended-action is-danger" : "extended-action";
      button.dataset.sceneOutcome = key;
      button.textContent = label;
      button.addEventListener("click", () => onRecordOutcome(node, key));
      actions.appendChild(button);
    }
    section.appendChild(actions);
  }

  return section;
}

function createOutdoorScene(node) {
  const section = document.createElement("section");
  section.className = "outdoor-scene mission-run-guidance";
  const heading = document.createElement("h3");
  const ambushed = node.scene.kind === "falseRest" && node.resolvedEncounter?.items.length;
  heading.textContent = ambushed ? "Descanso interrompido" : "Cena de exploração";
  const description = document.createElement("p");
  description.textContent = ambushed ? "Criaturas surpreenderam o grupo antes que pudesse se recuperar." : node.scene.description;
  section.append(heading, description);
  if (ambushed) return section;

  section.append(
    createDetailLine("Abordagem", node.scene.approach),
    createDetailLine("Sucesso", node.scene.success),
    createDetailLine("Falha", node.scene.failure)
  );
  return section;
}

function createHiddenCamp(onBeginRest) {
  const section = document.createElement("section");
  section.className = "hidden-camp mission-run-guidance";
  const description = document.createElement("p");
  description.textContent = onBeginRest
    ? "O grupo encontrou um lugar onde pode parar. Decida se vai descansar ou seguir viagem."
    : "O grupo seguiu viagem sem descansar.";
  section.appendChild(description);
  if (onBeginRest) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "extended-action is-compact is-primary";
    button.textContent = "Iniciar descanso";
    const status = document.createElement("p");
    status.setAttribute("role", "status");
    button.addEventListener("click", () => {
      if (!onBeginRest()) status.textContent = "Não foi possível iniciar o descanso.";
    });
    section.append(button, status);
  }
  return section;
}

function createEnvironmentColumns(node) {
  const columns = document.createElement("div");
  const terrainTitle = `Terreno (ND ${formatChallengeRating(node.challenge.terrain)})`;
  const climateTitle = `Clima (ND ${formatChallengeRating(node.challenge.climate)})`;

  columns.className = "environment-columns";
  columns.appendChild(
    createEnvironmentGroup(terrainTitle, [node.environment.terrain, ...node.environment.terrain.features])
  );
  columns.appendChild(createEnvironmentGroup(climateTitle, node.environment.climate));

  return columns;
}

function renderModalFooter(footer, buttons) {
  footer.replaceChildren(...buttons);
}

function createCombatUnavailableNotice() {
  const notice = document.createElement("p");

  notice.className = "hidden-environment-notice";
  notice.textContent = "Escolha esta rota para preparar as criaturas e armadilhas do encontro.";

  return notice;
}

export function createNodeDialogController({
  canReinforceCreatures = () => false,
  canRerollCreatures = () => false,
  canRerollEscort = () => false,
  canRerollTrap = () => false,
  contentElement,
  dialogElement,
  footerElement,
  metaElement,
  onAttempt,
  onBeginHiddenRest = () => false,
  onChooseRoute,
  onComplete = () => {},
  onEncounterAdjusted = () => {},
  onExplore,
  onRecordSceneOutcome = () => {},
  getActiveMissions = () => [],
  getProfileId = () => null,
  onAdjustMissionProgress = null,
  onOpenMission = () => {},
  onRerollCreatures = () => false,
  onRerollEscort = () => false,
  onRerollTrap = () => false,
  onSetCreatureReinforcement = () => false,
  onRest,
  state,
  titleElement,
  typeElement
}) {
  let currentNode = null;
  const selectedEncounterItemByNode = new Map();
  const viewModeByNode = new Map();
  let pendingRerollStatus = "";

  function createAttemptControl(node) {
    const attempted = state.isNodeAttempted(node);
    return createModalCheckbox(
      "modal-choice attempt-choice",
      attempted,
      attempted || state.isNodeExplored(node),
      attempted ? "Falha registrada" : `Registrar falha (+${DISCOVERY_MINUTES} min)`,
      () => onAttempt(node)
    );
  }

  function createExploredControl(node) {
    const explored = state.isNodeExplored(node);
    const attempted = state.isNodeAttempted(node);

    return createModalCheckbox(
      "modal-choice explored-choice",
      explored,
      explored || attempted,
      explored ? "Sucesso registrado" : `Registrar sucesso (+${DISCOVERY_MINUTES} min)`,
      () => onExplore(node)
    );
  }

  function canRestAtNode(node) {
    return node.type === "camp" || (
      node.type === "unknown" &&
      state.isNodeChosen(node) &&
      node.revealedLabel === "Acampamento"
    );
  }

  function createRestControl(node) {
    return createModalCheckbox(
      "modal-choice rest-choice",
      state.isNodeRested(node),
      !state.canRestAtNode(node),
      state.isNodeRested(node) ? "Descanso registrado" : "Grupo descansou",
      () => onRest(node)
    );
  }

  function createRouteChoiceControl(node) {
    const nodeState = state.getNodeViewState(node);

    return createModalCheckbox(
      "modal-choice route-choice",
      nodeState.chosen,
      nodeState.chosen || (!nodeState.active && !nodeState.chosen),
      nodeState.chosen ? "Rota escolhida" : "Marcar como rota escolhida",
      () => onChooseRoute(node)
    );
  }

  function canShowCombatPage(node) {
    return state.isNodeChosen(node) && Boolean(node.resolvedEncounter?.items?.length);
  }

  function getViewMode(node) {
    const viewMode = viewModeByNode.get(node.id) || "environment";

    if (viewMode === "combat" && !canShowCombatPage(node)) return "environment";
    return viewMode;
  }

  function createPageToggleControls(node, viewMode) {
    const isCombat = viewMode === "combat";
    const items = node.resolvedEncounter?.items || [];
    const hasCreatures = items.some(item => item.kind !== "trap");
    const hasTraps = items.some(item => item.kind === "trap");
    const combatText = hasCreatures && hasTraps
      ? "Criaturas e armadilhas"
      : hasTraps
        ? "Armadilha"
        : "Criaturas";

    const environmentButton = createIconButton(
      "icon-button modal-page-toggle is-return-toggle",
      ENVIRONMENT_ICON,
      "Mostrar clima e terreno",
      () => {
        if (!isCombat) return;
        viewModeByNode.set(node.id, "environment");
        render(node);
        contentElement.scrollTop = 0;
        footerElement.querySelector(".is-return-toggle")?.focus();
      },
      "Clima e terreno"
    );
    environmentButton.setAttribute("aria-pressed", String(!isCombat));

    const combatButton = createIconButton(
      "icon-button modal-page-toggle is-combat-toggle",
      COMBAT_ICON,
      "Mostrar criaturas e armadilhas",
      () => {
        if (isCombat) return;
        viewModeByNode.set(node.id, "combat");
        render(node);
        contentElement.scrollTop = 0;
        footerElement.querySelector(".is-combat-toggle")?.focus();
      },
      combatText
    );
    combatButton.setAttribute("aria-pressed", String(isCombat));

    return [environmentButton, combatButton];
  }

  function createModalActions(node, content) {
    const actions = document.createElement("div");

    actions.className = "modal-actions";

    if (node.skill && node.dc && !state.isNodeChosen(node) && !content.campUndecided &&
      !(node.requiresCompletion && node.type === "unknown")) {
      const explanation = document.createElement("p");
      explanation.className = "node-dialog-meta discovery-cost-note";
      explanation.textContent = `Sucesso revela detalhes ocultos e abate ${DISCOVERY_MINUTES} min da travessia. Em caso de falha, a travessia cobra seu tempo integral.`;
      actions.append(createExploredControl(node), createAttemptControl(node), explanation);
    }

    if (canRestAtNode(node) && !content.campUndecided) {
      actions.appendChild(createRestControl(node));
    }

    actions.appendChild(createRouteChoiceControl(node));
    if (node.requiresCompletion && state.isNodeChosen(node) && !(node.scene?.kind === "crossing" && node.scene?.test)) {
      const completed = state.isNodeCompleted(node);
      let label = completed ? "Encontro concluído" : "Concluir encontro";
      if (node.type === "boss") label = completed ? "Quimera derrotada" : "Confirmar derrota da Quimera";
      if (content.campUndecided && !completed) label = "Seguir viagem";
      if (content.ambush) label = completed ? "Emboscada concluída" : "Confirmar conclusão da emboscada";
      actions.appendChild(createModalCheckbox(
        "modal-choice complete-choice", completed, completed,
        label,
        () => onComplete(node)
      ));
    }

    return actions;
  }

  function getTacticalObjectives(node) {
    return node.missionObjectives || (node.missionBindings || []).flatMap(binding => {
      const mission = getActiveMissions().find(item => item.id === binding.id);
      if (!mission?.objective) return [];
      const { targetType, targetId, targetName } = mission.objective;
      return [{ missionId: mission.id, targetType, targetId, targetName }];
    });
  }

  /** Salva e redesenha o encontro quando os PV mudam, aqui ou no mapa; null no nodo já concluído. */
  function getEncounterAdjuster(node) {
    if (state.isNodeCompleted(node)) return null;
    return () => {
      onEncounterAdjusted();
      render(node);
    };
  }

  function createTacticalMapControl(node) {
    if (!state.isNodeChosen(node)) return null;
    const objectives = getTacticalObjectives(node);
    if (!canShowCombatPage(node) && !objectives.length) return null;

    return createIconButton(
      "icon-button modal-tactical-map-toggle",
      TACTICAL_MAP_ICON,
      "Abrir mapa tático",
      () => {
        const map = createNodeTacticalMap(node, objectives, { profileId: getProfileId() });
        openTacticalMapFullscreen(map, { state: tacticalEncounterSession.openMap(`node:${node.id}`, map, createMapHealth(node, getEncounterAdjuster(node))) });
      },
      "Mapa tático"
    );
  }

  function getSelectedEncounterItemKey(node) {
    const selectedKey = selectedEncounterItemByNode.get(node.id);
    const selectedExists = node.resolvedEncounter?.items?.some((item, index) =>
      getEncounterItemKey(item, index) === selectedKey
    );

    if (selectedExists) return selectedKey;

    const fallbackKey = getDefaultEncounterItemKey(node);

    if (fallbackKey) selectedEncounterItemByNode.set(node.id, fallbackKey);
    return fallbackKey;
  }

  function renderEnvironmentPage(node) {
    if (canShowEnvironmentDetails(node, state)) {
      contentElement.appendChild(createEnvironmentColumns(node));
      if (node.treasureScene) contentElement.appendChild(createTreasureSceneSection(node));
      return;
    }

    contentElement.appendChild(createHiddenEnvironmentNotice());
  }

  function renderCombatPage(node) {
    if (!canShowCombatPage(node)) {
      contentElement.appendChild(createCombatUnavailableNotice());
      return;
    }

    const selectedKey = getSelectedEncounterItemKey(node);

    const selectNodeItem = (key) => {
      selectedEncounterItemByNode.set(node.id, key);
    };
    const rerollMessages = {
      creature: {
        success: "Criaturas atualizadas com o mesmo ND.",
        failure: "Nenhuma outra composição compatível foi encontrada."
      },
      escort: {
        success: "Escolta atualizada com o mesmo ND.",
        failure: "Nenhuma outra escolta compatível foi encontrada."
      },
      trap: {
        success: "Armadilha atualizada com o mesmo ND.",
        failure: "Nenhuma outra armadilha com o mesmo ND foi encontrada."
      }
    };
    const escortMode = canRerollEscort(node);
    const creatureMessages = rerollMessages[escortMode ? "escort" : "creature"];
    const reroll = { status: pendingRerollStatus, onRerolled: (kind) => {
      const items = node.resolvedEncounter.items;
      const index = items.findIndex(item => item.kind === kind);
      if (index !== -1) selectNodeItem(getEncounterItemKey(items[index], index));
      pendingRerollStatus = (kind === "trap" ? rerollMessages.trap : creatureMessages).success;
      render(node);
      contentElement.querySelector(`[data-encounter-reroll="${kind}"]`)?.focus();
    } };
    pendingRerollStatus = "";
    if (escortMode || canRerollCreatures(node)) {
      reroll.creature = {
        run: () => escortMode
          ? onRerollEscort(node, { tacticalLayout: node.tacticalLayout, objectives: getTacticalObjectives(node) })
          : onRerollCreatures(node),
        failure: creatureMessages.failure
      };
    }
    if (canRerollTrap(node)) {
      reroll.trap = {
        run: () => onRerollTrap(node, { tacticalLayout: node.tacticalLayout, objectives: getTacticalObjectives(node) }),
        failure: rerollMessages.trap.failure
      };
    }

    const page = createEncounterCombatPage(node, selectedKey, (nextSelectedKey) => {
      selectNodeItem(nextSelectedKey);
      render(node);
    }, getActiveMissions(), (missionId, delta, eventKey) => {
      onAdjustMissionProgress?.(missionId, delta, eventKey);
      render(node);
    }, {
      profileId: getProfileId(),
      reroll,
      onEncounterAdjusted: getEncounterAdjuster(node),
      onSetReinforcement: canReinforceCreatures(node) && ((item, stat, enabled) => {
        if (!onSetCreatureReinforcement(node, item, stat, enabled)) return;
        render(node);
        contentElement.querySelector(`[data-creature-reinforcement="${stat}"]`)?.focus();
      })
    });
    contentElement.appendChild(page);
  }

  function render(node) {
    if (!state.canOpenNode(node)) return;

    const nodeView = state.getNodeViewState(node);
    const content = getNodeContentPresentation(node, nodeView);
    const checkText = node.requiresCompletion && node.type === "unknown" && !state.isNodeChosen(node)
      ? "Revelado ao escolher a rota"
      : node.skill && node.dc && !content.campUndecided ? `${node.skill} (CD ${node.dc})` : "Indisponível";
    const explorationText = `${node.investigationMinutes} min`;
    const challenge = nodeView.revealed && !content.campUndecided ? node.challenge : null;
    const challengeParts = challenge ? getForestChallengeParts(node) : null;
    const viewMode = getViewMode(node);

    currentNode = node;
    titleElement.textContent = `Encontro ${node.level}`;
    typeElement.textContent = content.label;
    setNodeDialogMeta(metaElement, node.shortcut ? null : checkText, explorationText, challenge, challengeParts);
    contentElement.innerHTML = "";
    const pendingMarks = state.getPendingMarks?.() ?? [];
    if (pendingMarks.length) {
      contentElement.appendChild(createPendingMarksNotice(pendingMarks));
    }
    const progress = getNodeProgressPresentation(node, nodeView);
    const progressNotice = document.createElement("p");
    progressNotice.className = "node-progress-status";
    progressNotice.dataset.progress = progress.kind;
    progressNotice.setAttribute("role", "status");
    progressNotice.textContent = progress.label;
    contentElement.appendChild(progressNotice);
    if (node.shortcut) {
      // Salvamentos feitos antes de shortcut.floor ainda têm o mapa do próprio andar na entrada.
      const floor = node.shortcut.floor ?? state.getLevels()[0].find(node => node.shortcut?.index === 1).shortcut.mapFloor;
      contentElement.appendChild(createShortcutNotice(node, nodeView.chosen, floor));
    }
    contentElement.appendChild(createModalActions(node, content));
    const missionNotice = createNodeMissionNotice(node, onOpenMission, state);
    if (missionNotice) contentElement.appendChild(missionNotice);
    if (content.campUndecided) {
      contentElement.appendChild(createHiddenCamp(!nodeView.completed ? () => {
        if (!onBeginHiddenRest(node)) return false;
        if (node.resolvedEncounter) viewModeByNode.set(node.id, "combat");
        render(node);
        return true;
      } : null));
    } else if (node.scene && nodeView.chosen) {
      if (node.scene.kind === "crossing" && node.scene.test) {
        contentElement.appendChild(
          createCrossingScene(node, state.getSceneOutcome?.(node) ?? null, onRecordSceneOutcome, state.isNodeCompleted(node))
        );
      } else {
        contentElement.appendChild(createOutdoorScene(node));
      }
    }
    if (node.safeRest && nodeView.chosen && !content.campUndecided) {
      const safeRestNotice = document.createElement("p");
      safeRestNotice.className = "safe-rest-notice";
      safeRestNotice.textContent = node.safeRest.description;
      contentElement.appendChild(safeRestNotice);
    }

    if (viewMode === "combat") {
      renderCombatPage(node);
    } else if (!content.campUndecided) {
      renderEnvironmentPage(node);
    }

    const [environmentButton, combatButton] = canShowCombatPage(node) ? createPageToggleControls(node, viewMode) : [];
    const tacticalMapButton = createTacticalMapControl(node);
    const footerButtons = [environmentButton, tacticalMapButton, combatButton].filter(Boolean);

    renderModalFooter(footerElement, footerButtons);

    if (!dialogElement.open) {
      dialogElement.showModal();
      contentElement.scrollTop = 0;
    }
  }

  function rerenderCurrent() {
    if (dialogElement.open && currentNode) {
      render(currentNode);
    }
  }

  function clearCurrent() {
    currentNode = null;
  }

  return {
    clearCurrent,
    open(node) {
      if (!state.canOpenNode(node)) return;
      tacticalEncounterSession.activate(`node:${node.id}`);
      render(node);
    },
    rerenderCurrent
  };
}
