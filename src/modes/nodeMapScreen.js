import { createExplorationState } from "../appState.js";
import { withCreatureReinforcement } from "../creatureReinforcement.js";
import {
  canRerollNodeCreatures, canRerollNodeEscort, canRerollNodeTrap, hasRecordedEncounterProgress,
  rerollNodeCreatures, rerollNodeEscort, rerollNodeTrap
} from "../encounterRerolls.js";
import { resolveNodeEncounter } from "../encounterResolver.js";
import { usesForestRules } from "../floorProfiles/profileRules.js";
import { resolveForestAmbush } from "../forestEncounters.js";
import { prepareForestExpedition } from "../forestExpedition.js";
import { generateMapData } from "../generator.js";
import { createMapRenderer } from "../mapRenderer.js";
import { createNodeDialogController } from "../nodeDialog.js";
import { clampToLimits, NODE_MAP_LIMITS } from "../nodeMapLimits.js";
import { getNodeMapGuidance, isFloorFinished } from "../nodeProgressPresentation.js";
import { createRng } from "../random.js";
import { createRangeEndActions } from "../rangeEndActions.js";

export function createNodeMapScreen(app) {
  const { elements } = app;
  const state = createExplorationState({ getUnknownPaths: app.getUnknownPaths });
  // Expedição da Floresta com os dez andares prontos; nula em mapa avulso ou sessão antiga.
  let forestExpedition = null;
  let drawnFloor = null;
  let drawnSettings = null;

  for (const [input, { min, max }] of [
    [elements.depthInput, NODE_MAP_LIMITS.depth], [elements.baseDcInput, NODE_MAP_LIMITS.baseDc]
  ]) {
    input.min = String(min);
    input.max = String(max);
  }

  const getFloor = () => Number(elements.floorInput.value);

  function isPendingForestEncounter(node) {
    return usesForestRules(app.getProfile().id) && node.requiresCompletion &&
      state.isNodeChosen(node) && !state.isNodeCompleted(node);
  }

  function canReinforceCreatures(node) {
    return isPendingForestEncounter(node) && ((node.contentType || node.type) !== "boss" || Boolean(node.chimeraHeads));
  }

  function canRerollCreatures(node) {
    if (!isPendingForestEncounter(node) || !canRerollNodeCreatures(node)) return false;
    return !hasRecordedEncounterProgress(node, app.missions.getSelected());
  }

  function getMissionContext(mission) {
    const bindings = (mission.integration?.bindings || []).filter(b => b.kind === "node");
    const currentBindings = bindings.filter(b => b.floor === drawnFloor).sort((a, b) => {
      const nodes = state.getLevels().flat();
      return (nodes.find(n => n.id === b.nodeId)?.level || 0) - (nodes.find(n => n.id === a.nodeId)?.level || 0);
    });
    const currentNodes = currentBindings.map(b => state.getLevels().flat().find(n => n.id === b.nodeId)).filter(Boolean);
    const nodeBinding = currentBindings.find(b => {
      const candidate = currentNodes.find(n => n.id === b.nodeId);
      return candidate && state.isNodeChosen(candidate);
    }) || currentBindings[0];

    if (!nodeBinding) {
      const future = bindings.some(b => b.floor > drawnFloor);
      return {
        kind: future || !bindings.length ? "pending-node" : "past-node",
        message: future ? "Os objetivos desta missão estão em andares seguintes."
          : bindings.length ? "Os objetivos desta missão ficaram em andares já percorridos. O mestre pode confirmar a entrega de algo já obtido."
          : "Aguardando o andar e o nodo da missão."
      };
    }

    const node = state.getLevels()
      .flat()
      .find((candidate) => candidate.id === nodeBinding.nodeId);

    if (!node) {
      return { kind: "pending-node" };
    }

    if (!state.isNodeChosen(node)) {
      const reachable = new Set();
      const pending = state.getLevels().flat().filter(n => state.getNodeViewState(n).active);
      // Uma cena escolhida ainda não concluída também possui saídas futuras.
      pending.push(...state.getLevels().flat().filter(n => state.isNodeChosen(n) && !state.isNodeCompleted(n)));
      while (pending.length) {
        const candidate = pending.pop();
        if (reachable.has(candidate.id)) continue;
        reachable.add(candidate.id);
        pending.push(...candidate.links);
      }
      return currentNodes.some(n => reachable.has(n.id))
        ? { kind: "pending-node", message: "Escolha e alcance um dos nodos vinculados para realizar esta missão." }
        : { kind: "past-node", message: "A rota escolhida deixou este objetivo para trás." };
    }

    resolveNodeEncounter(node, { mapSeed: app.getSeed(), profile: app.getProfile() });

    return {
      kind: "node",
      node
    };
  }

  const dialog = createNodeDialogController({
    canReinforceCreatures,
    canRerollCreatures,
    canRerollEscort: node => isPendingForestEncounter(node) && canRerollNodeEscort(node) &&
      !hasRecordedEncounterProgress(node, app.missions.getSelected()),
    canRerollTrap: node => isPendingForestEncounter(node) && canRerollNodeTrap(node),
    contentElement: elements.nodeDialogContent,
    dialogElement: elements.nodeDialog,
    footerElement: elements.nodeDialogFooter,
    getActiveMissions: () => app.missions.getSelected(),
    getProfileId: () => app.getProfile().id,
    metaElement: elements.nodeDialogMeta,
    onAttempt: (node) => {
      state.markAttempted(node);
      app.refresh();
      dialog.open(node);
    },
    onChooseRoute: (node) => {
      const changed = state.chooseRoute(node);

      if (changed) {
        resolveNodeEncounter(node, { mapSeed: app.getSeed(), profile: app.getProfile() });
      }

      app.refresh();
      dialog.open(node);
    },
    onComplete: (node) => {
      state.completeNode(node);
      app.refresh();
      dialog.open(node);
    },
    onEncounterAdjusted: () => app.refresh(),
    onAdjustMissionProgress: app.adjustMissionProgress,
    onExplore: (node) => {
      state.markExplored(node);
      app.refresh();
      dialog.open(node);
    },
    onRecordSceneOutcome: (node, outcome) => {
      state.recordSceneOutcome(node, outcome);
      app.refresh();
      dialog.open(node);
    },
    onOpenMission: app.openMission,
    onSetCreatureReinforcement: (node, item, stat, enabled) => {
      if (!canReinforceCreatures(node)) return false;
      const current = node.resolvedEncounter;
      const updated = withCreatureReinforcement(current, item, stat, enabled);
      if (updated === current) return false;
      node.resolvedEncounter = updated;
      app.refresh();
      return true;
    },
    onRerollCreatures: (node) => {
      if (!canRerollCreatures(node)) return false;
      const encounter = rerollNodeCreatures(node, app.getProfile());
      if (!encounter) return false;
      node.resolvedEncounter = encounter;
      app.refresh();
      return true;
    },
    onRerollEscort: (node, context) => {
      if (!isPendingForestEncounter(node)) return false;
      const encounter = rerollNodeEscort(node, app.getProfile(), context);
      if (!encounter) return false;
      node.resolvedEncounter = encounter;
      app.refresh();
      return true;
    },
    onRerollTrap: (node, context) => {
      if (!isPendingForestEncounter(node)) return false;
      const updated = rerollNodeTrap(node, app.getProfile(), context);
      if (!updated) return false;
      node.trap = updated.trap;
      node.resolvedEncounter = updated.encounter;
      app.refresh();
      return true;
    },
    onRest: (node) => {
      state.restAtNode(node);
      app.refresh();
      dialog.open(node);
    },
    onBeginHiddenRest: (node) => {
      if (!isPendingForestEncounter(node)) return false;
      if (node.scene?.kind === "falseRest") {
        const ambush = resolveForestAmbush(node, app.getProfile(), { mapSeed: app.getSeed() });
        if (!ambush) return false;
        node.resolvedEncounter = ambush;
      } else if (!state.restAtNode(node)) {
        return false;
      }
      app.refresh();
      return true;
    },
    state,
    titleElement: elements.nodeDialogTitle,
    typeElement: elements.nodeDialogType
  });

  const mapRenderer = createMapRenderer({
    svg: elements.svg,
    hiddenNodeIcon: app.getProfile().hiddenNodeIcon,
    onNodeOpen: (node) => dialog.open(node)
  });

  elements.nodeDialog.addEventListener("click", (event) => {
    if (event.target === elements.nodeDialog) elements.nodeDialog.close();
  });
  elements.nodeDialog.addEventListener("close", () => dialog.clearCurrent());
  elements.advanceNodeFloorButton.addEventListener("click", advanceFloor);

  function hasNextFloor() {
    const { floors } = app.getProfile();
    const index = floors.indexOf(getFloor());
    return index >= 0 && index < floors.length - 1;
  }

  function isDrawnFloorFinished() {
    return drawnFloor === getFloor() && isFloorFinished(state.getLevels(), state);
  }

  function syncAdvanceControl() {
    const finished = isDrawnFloorFinished();
    const hasNext = hasNextFloor();

    elements.advanceNodeFloorButton.disabled = !(hasNext && finished);
    elements.advanceNodeFloorButton.textContent = hasNext ? "Avançar andar" : finished ? "Faixa concluída" : "Último andar";
    elements.nodeMapGuidance.textContent = getNodeMapGuidance(state.getLevels(), state, hasNext, drawnFloor === getFloor());

    const rangeEnd = !hasNext && finished ? app.getRangeEnd() : null;
    elements.rangeEndActions.replaceChildren();
    elements.rangeEndActions.hidden = !rangeEnd;
    if (rangeEnd) elements.rangeEndActions.appendChild(createRangeEndActions(rangeEnd));
  }

  function advanceFloor() {
    if (elements.advanceNodeFloorButton.disabled) return;
    const { floors } = app.getProfile();
    const nextFloor = floors[floors.indexOf(getFloor()) + 1];
    if (!nextFloor) return;

    if (forestExpedition) {
      forestExpedition.floors.find((entry) => entry.floor === drawnFloor).state = state.exportSessionState();
    }
    elements.floorInput.value = String(nextFloor);
    app.syncRecommendations();
    app.generate({ reuseSeed: Boolean(forestExpedition) });
  }

  function forget() {
    forestExpedition = null;
    drawnFloor = null;
  }

  function rememberDrawnMap() {
    drawnFloor = getFloor();
    drawnSettings = {
      floor: drawnFloor,
      depth: Number(elements.depthInput.value),
      baseDc: Number(elements.baseDcInput.value)
    };
  }

  function drawLevels(levels, startSession, { resetTime = false, clearMarks = false } = {}) {
    // O desenho mede o SVG, que precisa estar visível.
    app.showStage();
    rememberDrawnMap();
    state.setLevels(levels, { resetTime, clearMarks });
    mapRenderer.drawMap(levels, app.getProfile().theme.columnColors);
    app.commit({ startSession });
  }

  function showSettings({ depth, baseDc }) {
    elements.depthInput.value = depth;
    elements.baseDcInput.value = baseDc;
  }

  function prepareExpedition(seed, missions, settings) {
    return prepareForestExpedition({ seed, profile: app.getProfile(), missions, startFloor: getFloor(), ...settings });
  }

  function getClampedSettings() {
    return {
      depth: clampToLimits(elements.depthInput.value, NODE_MAP_LIMITS.depth),
      baseDc: clampToLimits(elements.baseDcInput.value, NODE_MAP_LIMITS.baseDc)
    };
  }

  function renewForestExpedition() {
    const seed = app.createSeed();
    const missions = app.missions.getSelected().map((mission) => ({
      ...mission, integration: { ...mission.integration, bindings: [] }
    }));
    // Só troca de expedição e de seed se a nova ficar pronta.
    forestExpedition = prepareExpedition(seed, missions, getClampedSettings());
    app.setSeed(seed);
    app.missions.replaceSelected(forestExpedition.missions);
  }

  function resolveChosenRoute(levels, sessionState = {}) {
    const chosenNodeIds = new Set((sessionState.chosenByLevel || []).map(([, nodeId]) => nodeId));
    levels.flat().forEach((node) => {
      if (chosenNodeIds.has(node.id)) {
        resolveNodeEncounter(node, { mapSeed: app.getSeed(), profile: app.getProfile() });
      }
    });
  }

  return {
    state,
    getMissionContext,
    rerenderDialog: () => dialog.rerenderCurrent(),
    getSessionContext: () => ({ forestExpedition, nodeMapSettings: drawnSettings }),

    render() {
      mapRenderer.updateDisplay(state.getLevels(), state);
      syncAdvanceControl();
    },

    onFloorSelected: syncAdvanceControl,

    enter() {
      forget();
      mapRenderer.setHiddenNodeIcon(app.getProfile().hiddenNodeIcon);
    },

    leave() {
      forget();
      elements.nodeMapGuidance.textContent = "";
      elements.rangeEndActions.replaceChildren();
      elements.rangeEndActions.hidden = true;
    },

    // Na Floresta, o relógio principal conta desde o último descanso e há um segundo, com o total.
    getTimeTracker() {
      const minutes = state.getElapsedMinutes();
      if (!forestExpedition) return { minutes };
      const { totalElapsedMinutes, totalElapsedPartial } = state.getExplorationTime();
      return { minutes, total: { minutes: totalElapsedMinutes, partial: totalElapsedPartial } };
    },

    getLockedControls() {
      if (!forestExpedition) return {};
      const hasProgress = forestExpedition.floors.some((entry) => entry.state?.chosenByLevel?.length)
        || state.getLevels().flat().some((node) =>
          state.isNodeChosen(node) || state.isNodeAttempted(node) || state.isNodeExplored(node));
      return { floor: true, generate: hasProgress, settings: hasProgress };
    },

    generate({ reuseSeed, startSession }) {
      if (usesForestRules(app.getProfile().id)) {
        if (!reuseSeed) {
          if (elements.generateButton.disabled) return;
          renewForestExpedition();
        }
        if (forestExpedition) {
          const entry = forestExpedition.floors.find(({ floor }) => floor === getFloor());
          if (!entry) throw new Error("Andar não encontrado nesta expedição.");
          showSettings(entry);
          drawLevels(entry.levels, startSession, { resetTime: entry.floor === forestExpedition.startFloor });
          return;
        }
      }

      const settings = getClampedSettings();
      showSettings(settings);
      if (!reuseSeed) app.renewSeed();
      const levels = generateMapData(settings.depth, settings.baseDc, app.getProfile(), getFloor(), createRng(app.getSeed()));
      app.materializeMissions({ floor: getFloor(), levels });
      // Marcas das cenas de travessia só valem dentro da expedição da floresta.
      drawLevels(levels, startSession, { clearMarks: true });
    },

    /** Volta os campos ao mapa que continua na tela. */
    onGenerateFailed() {
      const current = forestExpedition?.floors.find((entry) => entry.floor === drawnFloor);
      if (!current) return;
      elements.floorInput.value = String(current.floor);
      showSettings(current);
    },

    /** Na Floresta, as missões escolhidas já saem ligadas aos nodos dos dez andares. */
    prepareMissions(missions) {
      if (!usesForestRules(app.getProfile().id)) return null;
      forestExpedition = prepareExpedition(app.getSeed(), missions, {
        depth: Number(elements.depthInput.value), baseDc: Number(elements.baseDcInput.value)
      });
      return forestExpedition.missions;
    },

    beforeRestore: showSettings,

    afterRestore(session, { levels, forestExpedition: restoredExpedition }) {
      if (restoredExpedition) {
        forestExpedition = restoredExpedition;
      } else {
        resolveChosenRoute(levels, session.state);
        app.materializeMissions({ floor: session.floor, levels });
      }
      mapRenderer.drawMap(levels, app.getProfile().theme.columnColors);
      rememberDrawnMap();
    }
  };
}
