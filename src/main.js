import "./styles.css";
import "./home.css";
import "./controls.css";
import { creatureCatalog } from "./creatureCatalog/index.js";
import { assetUrl } from "./assetUrl.js";
import { createEntryFloorPicker } from "./entryFloorPicker.js";
import { getRangeCardMeta } from "./floorProfiles/rangeCardMeta.js";
import { FLOOR_RANGES, applyTheme, getFloorRange, getNextFloorRange } from "./floorRanges.js";
import { formatElapsedTime } from "./format.js";
import { showLoadError } from "./loadError.js";
import { createManualEncounterDialogController } from "./manualEncounterDialog.js";
import { createMissionDialogController } from "./missions/missionDialog.js";
import { createMissionGenerationContext, generateMissionOffers } from "./missions/missionGenerator.js";
import { materializeMissionsForCurrentContent } from "./missions/missionProfileAdapters.js";
import { createMissionState } from "./missions/missionState.js";
import { getMode, MODES } from "./modes/index.js";
import { CARD_DECORATORS, SCREEN_FACTORIES } from "./modes/screens.js";
import { readParty, TABLE_IDS } from "./party.js";
import { createPartyPicker } from "./partyPicker.js";
import { registerServiceWorker, setupInstallButton, setupNewVersionNotice } from "./pwa.js";
import { setupControls } from "./controls.js";
import { setupHomeTools, setupLiveJoin } from "./homeTools.js";
import { bindQuickTools, prefetchTreasureModule } from "./quickTools.js";
import { createRandomSeed } from "./random.js";
import { openRangeAdvanceDialog } from "./rangeAdvanceDialog.js";
import { keepScreenOn } from "./screenWake.js";
import { createSavedExpedition, downloadSession } from "./savedExpedition.js";
import { buildSession, restoreModeState, toSessionFile } from "./sessionSnapshot.js";
import { validateSession } from "./sessionValidation.js";
import { tacticalEncounterSession } from "./tacticalEncounterSession.js";
import { readLiveCode } from "./tacticalLiveClient.js";
import { playerMapErrorMessage, readPlayerCode, unpackPlayerScene } from "./tacticalShare.js";
import { TIME_TRACKER_LABELS } from "./timeTrackerLabels.js";

// O que é comum a todas as faixas. O jeito de explorar de cada uma fica em src/modes/.

let tacticalParty = readParty(4, TABLE_IDS);
let partyPicker = null;

const elements = {
  svg: document.getElementById("map"),
  extendedExploration: document.getElementById("extendedExploration"),
  info: document.getElementById("info"),
  timeTracker: document.getElementById("timeTracker"),
  timeTrackerLabel: document.getElementById("timeTrackerLabel"),
  timeTrackerValue: document.getElementById("timeTrackerValue"),
  totalTimeTracker: document.getElementById("totalTimeTracker"),
  totalTimeTrackerLabel: document.getElementById("totalTimeTrackerLabel"),
  totalTimeTrackerValue: document.getElementById("totalTimeTrackerValue"),
  autosaveError: document.getElementById("autosaveError"),
  floorRangeTitle: document.getElementById("floorRangeTitle"),
  planesHeaderProgress: document.getElementById("planesHeaderProgress"),
  planesDayCounters: document.getElementById("planesDayCounters"),
  planesFloorDayTracker: document.getElementById("planesFloorDayTracker"),
  planesFloorDayValue: document.getElementById("planesFloorDayValue"),
  planesExpeditionDayValue: document.getElementById("planesExpeditionDayValue"),
  floorInput: document.getElementById("floorInput"),
  depthInput: document.getElementById("depthInput"),
  baseDcInput: document.getElementById("baseDcInput"),
  sessionFile: document.getElementById("sessionFile"),
  importSessionFile: document.getElementById("importSessionFile"),
  unknownPathsInput: document.getElementById("unknownPathsInput"),
  generateButton: document.getElementById("generateButton"),
  installButton: document.getElementById("installButton"),
  reloadAppButton: document.getElementById("reloadAppButton"),
  missionButton: document.getElementById("missionButton"),
  treasureButton: document.getElementById("treasureButton"),
  treasureDialog: document.getElementById("treasureDialog"),
  praxisDialog: document.getElementById("praxisDialog"),
  downtimeDialog: document.getElementById("downtimeDialog"),
  housesDialog: document.getElementById("housesDialog"),
  missionClose: document.getElementById("missionClose"),
  missionDialog: document.getElementById("missionDialog"),
  missionDialogContent: document.getElementById("missionDialogContent"),
  manualEncounterButton: document.getElementById("manualEncounterButton"),
  manualEncounterChallengeInput: document.getElementById("manualEncounterChallengeInput"),
  manualEncounterClose: document.getElementById("manualEncounterClose"),
  manualEncounterCreatureTypeInput: document.getElementById("manualEncounterCreatureTypeInput"),
  manualEncounterDialog: document.getElementById("manualEncounterDialog"),
  manualEncounterForm: document.getElementById("manualEncounterForm"),
  manualEncounterResult: document.getElementById("manualEncounterResult"),
  manualEncounterTerrainInput: document.getElementById("manualEncounterTerrainInput"),
  manualEncounterTrapModeInput: document.getElementById("manualEncounterTrapModeInput"),
  advanceNodeFloorButton: document.getElementById("advanceNodeFloorButton"),
  nodeMapGuidance: document.getElementById("nodeMapGuidance"),
  rangeEndActions: document.getElementById("rangeEndActions"),
  settingsToggle: document.getElementById("settingsToggle"),
  settingsToggleIcon: document.getElementById("settingsToggleIcon"),
  settingsPanel: document.getElementById("settingsPanel"),
  encounterBooks: document.getElementById("encounterBooks"),
  encounterBookOptions: document.getElementById("encounterBookOptions"),
  encounterBooksStatus: document.getElementById("encounterBooksStatus"),
  legendToggle: document.getElementById("legendToggle"),
  legendPanel: document.getElementById("legendPanel"),
  legendClose: document.getElementById("legendClose"),
  rangeDialog: document.getElementById("rangeDialog"),
  entryFloorField: document.getElementById("entryFloorField"),
  aboutButton: document.getElementById("aboutButton"),
  aboutDialog: document.getElementById("aboutDialog"),
  aboutClose: document.getElementById("aboutClose"),
  rangeCards: document.getElementById("rangeCards"),
  resumeSection: document.getElementById("resumeSection"),
  resumeDetail: document.getElementById("resumeDetail"),
  initialUnknownPathsField: document.getElementById("initialUnknownPathsField"),
  initialUnknownPathsInput: document.getElementById("initialUnknownPathsInput"),
  quickEncounter: document.getElementById("quickEncounter"),
  quickTreasure: document.getElementById("quickTreasure"),
  quickCity: document.getElementById("quickCity"),
  quickDowntime: document.getElementById("quickDowntime"),
  quickHouses: document.getElementById("quickHouses"),
  quickImportMap: document.getElementById("quickImportMap"),
  homeToolsToggle: document.getElementById("homeToolsToggle"),
  liveCodeInput: document.getElementById("liveCodeInput"),
  liveCodeButton: document.getElementById("liveCodeButton"),
  liveCodeStatus: document.getElementById("liveCodeStatus"),
  rangeConfirm: document.getElementById("rangeConfirm"),
  resumeExpedition: document.getElementById("resumeExpedition"),
  sessionStatus: document.getElementById("sessionStatus"),
  partyPicker: document.getElementById("partyPicker"),
  nodeDialog: document.getElementById("nodeDialog"),
  nodeDialogTitle: document.getElementById("nodeDialogTitle"),
  nodeDialogType: document.getElementById("nodeDialogType"),
  nodeDialogMeta: document.getElementById("nodeDialogMeta"),
  nodeDialogContent: document.getElementById("nodeDialogContent"),
  nodeDialogFooter: document.getElementById("nodeDialogFooter")
};

const creatureBooks = [...new Set(creatureCatalog
  .flatMap(creature => (creature.sources ?? [creature.source]).map(source => source?.book))
  .filter(Boolean))]
  .sort((first, second) => first.localeCompare(second, "pt-BR"));
let disabledCreatureBooks = [];
let activeFloorRange = FLOOR_RANGES[0];
let currentMapSeed = createRandomSeed();
let infoMessageTimeout = null;
// "Caminhos desconhecidos" vale para as faixas com `unknownPathsHint`; nenhuma delas é dona da chave.
let unknownPaths = false;
const missionState = createMissionState();
const savedExpedition = createSavedExpedition({
  elements,
  getSession: getCurrentSession,
  restore: restoreSession,
  selectRange
});

// Serviços que as telas dos modos usam; elas não conhecem umas às outras.
const app = {
  elements,
  missions: missionState,
  adjustMissionProgress,
  commit,
  createSeed: createRandomSeed,
  finishExpedition,
  generate: generateMap,
  getParty: () => tacticalParty,
  getProfile: () => activeFloorRange,
  getRangeEnd,
  getSeed: () => currentMapSeed,
  getUnknownPaths: () => unknownPaths,
  isCurrentMode: (id) => currentMode().id === id,
  materializeMissions,
  openMission: openMissionById,
  refresh: refreshExplorationDisplay,
  renewSeed: () => setSeed(createRandomSeed()),
  save: savedExpedition.save,
  setParty: setTacticalParty,
  setSeed,
  showStage,
  syncControls,
  syncRecommendations
};

const screens = Object.fromEntries(Object.values(MODES).map(({ id }) => [id, SCREEN_FACTORIES[id](app)]));
const sessionStates = {
  missions: missionState,
  ...Object.fromEntries(Object.values(MODES).map(({ id, stateKey }) => [stateKey, screens[id].state]))
};

function currentMode() {
  return getMode(activeFloorRange);
}

function currentScreen() {
  return screens[currentMode().id];
}

function setSeed(seed) {
  currentMapSeed = seed;
}

const missionDialogController = createMissionDialogController({
  closeButton: elements.missionClose,
  contentElement: elements.missionDialogContent,
  dialogElement: elements.missionDialog,
  getMissionContext: (mission) => currentScreen().getMissionContext?.(mission) ?? null,
  getOffers: () => missionState.getOffers(),
  getUnknownPaths: app.getUnknownPaths,
  getProfile: app.getProfile,
  getSelected: () => missionState.getSelected(),
  onConfirmSelection: (selectedMissionIds) => {
    const chosen = missionState.getOffers().filter(({ id }) => selectedMissionIds.includes(id));
    // Pode falhar por falta de rota; nesse caso a escolha continua aberta.
    const prepared = currentScreen().prepareMissions?.(chosen);
    missionState.confirmSelection(selectedMissionIds);
    if (prepared) missionState.replaceSelected(prepared);
    generateMap({ reuseSeed: true });
  },
  onAdjustProgress: adjustMissionProgress,
  onMarkCompleted: (missionId) => {
    missionState.markCompleted(missionId);
    commit();
  },
  openButton: elements.missionButton,
  // Uma faixa com missões próprias abre a lista dela.
  openOwnList: () => currentScreen().openMissions?.() ?? false
});

const manualEncounterDialogController = createManualEncounterDialogController({
  challengeInput: elements.manualEncounterChallengeInput,
  closeButton: elements.manualEncounterClose,
  creatureCombobox: {
    input: document.getElementById("manualEncounterCreatureInput"),
    list: document.getElementById("manualEncounterCreatureList"),
    chosen: document.getElementById("manualEncounterCreatureChosen"),
    clear: document.getElementById("manualEncounterCreatureClear"),
    hint: document.getElementById("manualEncounterCreatureHint")
  },
  filters: {
    terrain: elements.manualEncounterTerrainInput,
    place: document.getElementById("manualEncounterPlaceInput"),
    condition: document.getElementById("manualEncounterConditionInput"),
    type: elements.manualEncounterCreatureTypeInput,
    challenge: document.getElementById("manualEncounterCatalogChallengeInput"),
    role: document.getElementById("manualEncounterRoleInput"),
    book: document.getElementById("manualEncounterBookInput")
  },
  compositionInput: document.getElementById("manualEncounterCompositionInput"),
  quantityField: document.getElementById("manualEncounterQuantityField"),
  quantityInput: document.getElementById("manualEncounterQuantityInput"),
  dialogElement: elements.manualEncounterDialog,
  formElement: elements.manualEncounterForm,
  getActiveMissions: () => missionState.getSelected(),
  getProfile: () => activeFloorRange,
  onAdjustMissionProgress: (missionId, delta) => {
    missionState.adjustProgress(missionId, delta);
    commit();
  },
  openButton: elements.manualEncounterButton,
  resultElement: elements.manualEncounterResult,
  trapModeInput: elements.manualEncounterTrapModeInput
});

function adjustMissionProgress(missionId, delta, eventKey = null) {
  if (eventKey) missionState.recordEncounterProgress(missionId, eventKey, delta);
  else missionState.adjustProgress(missionId, delta);
  refreshExplorationDisplay();
  currentScreen().rerenderDialog?.();
  updateInfo();
}

function openMissionById(missionId, node = null) {
  missionDialogController.openMission(missionId, node ? { kind: "node", node } : null);
}

// Opções de fim de faixa: avançar para a próxima (se existir) ou encerrar a expedição.
function getRangeEnd() {
  const next = getNextFloorRange(activeFloorRange.id);

  return {
    nextName: next?.card.name || null,
    onAdvance: next ? () => advanceToNextRange() : null,
    onFinish: () => void finishExpedition()
  };
}

// Mesmo fluxo de uma expedição nova, sem a confirmação de substituição (a faixa anterior já terminou).
// Antes de começar, a janela de avanço mostra a chave "Caminhos desconhecidos" (decisão do PO, 30/11/2026).
function advanceToNextRange() {
  const next = getNextFloorRange(activeFloorRange.id);

  if (!next) return;
  const hint = getMode(next).unknownPathsHint;
  if (!hint) {
    startNextRange(next);
    return;
  }
  openRangeAdvanceDialog({
    nextName: next.card.name,
    hint,
    unknownPaths: elements.initialUnknownPathsInput.checked,
    onStart: (unknownPaths) => {
      elements.initialUnknownPathsInput.checked = unknownPaths;
      startNextRange(next);
    }
  });
}

function startNextRange(next) {
  savedExpedition.release();
  closeOpenDialogs();
  startNewExpedition(next.id);
}

function closeOpenDialogs() {
  document.querySelectorAll("dialog[open]").forEach((dialog) => dialog.close());
}

async function finishExpedition({ keepRange = false } = {}) {
  await savedExpedition.finish();
  if (!keepRange) selectRange(FLOOR_RANGES[0].id);
  closeOpenDialogs();
  elements.rangeDialog.showModal();
  focusHomeTitle();
}

// Ao abrir a tela inicial, o foco vai para o título: leitores de tela anunciam a tela e nenhum botão
// aparece com contorno de foco.
function focusHomeTitle() {
  document.getElementById("rangeDialogTitle")?.focus({ preventScroll: true });
}

function syncControls() {
  const locked = currentScreen().getLockedControls?.() ?? {};
  elements.floorInput.disabled = Boolean(locked.floor);
  elements.generateButton.disabled = Boolean(locked.generate);
  elements.depthInput.disabled = Boolean(locked.settings);
  elements.baseDcInput.disabled = Boolean(locked.settings);
}

function updateTimeTracker() {
  const { minutes, total } = currentScreen().getTimeTracker();
  const label = total ? TIME_TRACKER_LABELS.sinceRestFull : TIME_TRACKER_LABELS.exploration;

  elements.timeTrackerValue.textContent = formatElapsedTime(minutes);
  elements.timeTrackerLabel.textContent = total ? TIME_TRACKER_LABELS.sinceRestShort : label;
  elements.timeTrackerLabel.title = label;
  elements.totalTimeTracker.hidden = !total;
  if (!total) {
    elements.timeTracker.removeAttribute("aria-label");
    return;
  }
  const totalLabel = total.partial ? TIME_TRACKER_LABELS.totalPartialFull : TIME_TRACKER_LABELS.totalFull;
  elements.totalTimeTrackerLabel.textContent = total.partial ? TIME_TRACKER_LABELS.totalPartialShort : TIME_TRACKER_LABELS.totalShort;
  elements.totalTimeTrackerLabel.title = totalLabel;
  elements.totalTimeTracker.title = totalLabel;
  elements.totalTimeTrackerValue.textContent = formatElapsedTime(total.minutes);
  elements.timeTracker.setAttribute("aria-label", `${label}: ${formatElapsedTime(minutes)}. ${totalLabel}: ${formatElapsedTime(total.minutes)}`);
}

function getCurrentSession() {
  return buildSession({
    profile: activeFloorRange,
    tacticalParty,
    mapSeed: currentMapSeed,
    disabledCreatureBooks,
    unknownPaths,
    states: sessionStates,
    ...currentScreen().getSessionContext?.()
  });
}

function updateInfo() {
  elements.info.textContent = `Exportar sessão (.txt) | ${currentMode().label} | Seed: ${currentMapSeed}`;
}

function showInfoMessage(message) {
  if (infoMessageTimeout) {
    clearTimeout(infoMessageTimeout);
  }

  elements.info.textContent = message;
  infoMessageTimeout = setTimeout(() => {
    updateInfo();
  }, 1800);
}

function exportCurrentSession() {
  const session = toSessionFile(getCurrentSession(), activeFloorRange);
  downloadSession(session, `mega-dungeon-andar-${session.floor}.txt`);
  showInfoMessage("Download do arquivo de sessão solicitado.");
}

function materializeMissions({ floor, levels = null }) {
  const missions = missionState.getSelected();
  if (!missions.length) return;
  missionState.replaceSelected(materializeMissionsForCurrentContent({ floor, levels, missions }));
}

function openMissionSelectionForNewExploration() {
  const context = createMissionGenerationContext({
    currentSeed: currentMapSeed,
    profile: activeFloorRange,
    worldDraft: currentScreen().getMissionWorldDraft?.() ?? null
  });

  missionState.startBoard(activeFloorRange.id, generateMissionOffers(context));
  missionDialogController.openSelection();
}

function setTacticalParty(value) {
  tacticalParty = readParty(value, TABLE_IDS);
  partyPicker?.setParty(tacticalParty);
  tacticalEncounterSession.setParty(tacticalParty);
}

/** `keepCombat` vale ao continuar a expedição deste aparelho: o combate guardado é dela, e não de um arquivo. */
function restoreSession(session, { keepCombat = false } = {}) {
  validateSession(session, FLOOR_RANGES);
  tacticalEncounterSession.reset({ keepSaved: keepCombat });
  setTacticalParty(session.tacticalParty ?? session.tacticalPartySize);
  const savedBooks = Array.isArray(session.disabledCreatureBooks) ? session.disabledCreatureBooks : [];
  disabledCreatureBooks = creatureBooks.filter(book => savedBooks.includes(book));
  applyFloorRange(session.profile);
  elements.floorInput.value = String(session.floor);
  currentMapSeed = session.mapSeed;
  missionState.importSessionState(session.missions);

  const mode = currentMode();
  const screen = currentScreen();
  screen.beforeRestore?.(session);
  if (mode.unknownPathsHint) setUnknownPathsMode(Boolean(session.unknownPaths));
  const restored = restoreModeState(session, { profile: activeFloorRange, tacticalParty, states: sessionStates });
  if (screen.afterRestore) screen.afterRestore(session, restored);
  else if (mode.hasMissions) materializeMissions({ floor: session.floor });

  commit({ startSession: true });
}

function showStage() {
  const { stageClass } = currentMode();
  elements.svg.hidden = Boolean(stageClass);
  elements.extendedExploration.hidden = !stageClass;
  if (stageClass) elements.extendedExploration.className = stageClass;
}

function refreshExplorationDisplay({ startSession = false } = {}) {
  syncControls();
  showStage();
  currentScreen().render();
  updateTimeTracker();
  if (startSession) savedExpedition.start();
  savedExpedition.save();
}

function commit(options) {
  refreshExplorationDisplay(options);
  updateInfo();
}

let selectedRangeId = FLOOR_RANGES[0].id;
const entryFloorPicker = createEntryFloorPicker(elements.entryFloorField);

function getSelectedRangeId() {
  return selectedRangeId;
}

function createRangeIcon(card) {
  const icon = document.createElement("span");
  icon.className = "range-icon";
  icon.setAttribute("aria-hidden", "true");
  icon.style.setProperty("--range-icon-mask", `url("${card.icon}")`);
  icon.style.setProperty("--range-icon-color", card.iconColor);
  return icon;
}

function renderRangeCards() {
  elements.rangeCards.innerHTML = "";

  FLOOR_RANGES.forEach((floorRange) => {
    const { card } = floorRange;
    const button = document.createElement("button");
    const name = document.createElement("b");
    const floors = document.createElement("span");
    const tagline = document.createElement("span");
    const meta = document.createElement("span");

    button.type = "button";
    button.className = "range-card";
    button.dataset.range = floorRange.id;
    button.style.setProperty("--c", floorRange.theme.action);
    button.setAttribute("aria-pressed", "false");
    const icon = CARD_DECORATORS[getMode(floorRange).id]?.({ button, dialog: elements.rangeDialog }) ?? createRangeIcon(card);
    name.textContent = card.name;
    floors.className = "range-floors";
    floors.textContent = `Andares ${floorRange.floors[0]}–${floorRange.floors[floorRange.floors.length - 1]}`;
    tagline.className = "range-tagline";
    tagline.textContent = card.tagline;
    meta.className = "range-meta";
    meta.textContent = getRangeCardMeta(floorRange);
    button.append(icon, name, floors, tagline, meta);
    button.addEventListener("click", () => selectRange(floorRange.id));
    elements.rangeCards.appendChild(button);
  });
}

function selectRange(rangeId) {
  const profile = getFloorRange(rangeId);

  selectedRangeId = profile.id;
  elements.rangeCards.querySelectorAll(".range-card").forEach((button) => {
    button.setAttribute("aria-pressed", String(button.dataset.range === profile.id));
  });
  elements.rangeDialog.style.setProperty("--range-action", profile.theme.action);
  elements.rangeDialog.dataset.mode = getMode(profile).id;
  elements.rangeConfirm.textContent = `Iniciar ${profile.card.name.toLowerCase()} ›`;
  syncInitialUnknownPathsVisibility();
  entryFloorPicker.setProfile(profile);
}

function populateFloorSelect(floorRange) {
  elements.floorInput.innerHTML = "";

  floorRange.floors.forEach((floor) => {
    const option = document.createElement("option");

    option.value = String(floor);
    option.textContent = String(floor);
    elements.floorInput.appendChild(option);
  });
}

function syncRecommendations() {
  const floor = Number(elements.floorInput.value);
  elements.depthInput.value = activeFloorRange.recommendations.encountersByFloor[floor];
  elements.baseDcInput.value = activeFloorRange.recommendations.baseDcByFloor[floor];
}

function applyFloorRange(floorRangeId) {
  activeFloorRange = { ...getFloorRange(floorRangeId) };
  elements.encounterBooks.hidden = !activeFloorRange.creatureRules?.ecology;
  if (!elements.encounterBooks.hidden) activeFloorRange.disabledCreatureBooks = disabledCreatureBooks;
  syncEncounterBookOptions();
  elements.floorRangeTitle.textContent = activeFloorRange.label;
  populateFloorSelect(activeFloorRange);
  applyTheme(activeFloorRange.theme);
  syncRecommendations();

  const mode = currentMode();
  for (const { id, bodyClass } of Object.values(MODES)) {
    if (bodyClass) document.body.classList.toggle(bodyClass, id === mode.id);
    if (id !== mode.id) screens[id].leave?.();
  }
  currentScreen().enter?.();
  elements.legendToggle.hidden = !mode.hasLegend;
  if (!mode.hasLegend) setLegendOpen(false);
  elements.generateButton.textContent = mode.generateLabel;
  syncControls();
  manualEncounterDialogController.syncProfileOptions();
}

function syncEncounterBookOptions() {
  for (const input of elements.encounterBookOptions.querySelectorAll("input")) {
    input.checked = !disabledCreatureBooks.includes(input.value);
  }
  elements.encounterBooksStatus.hidden = disabledCreatureBooks.length < creatureBooks.length;
}

function bindEncounterBookOptions() {
  for (const book of creatureBooks) {
    const label = document.createElement("label");
    label.className = "checkbox-field";
    const input = document.createElement("input");
    input.type = "checkbox";
    input.value = book;
    label.append(input, book);
    elements.encounterBookOptions.append(label);

    input.addEventListener("change", () => {
      const options = elements.encounterBookOptions.querySelectorAll("input:not(:checked)");
      disabledCreatureBooks = [...options].map(option => option.value);
      activeFloorRange.disabledCreatureBooks = disabledCreatureBooks;
      syncEncounterBookOptions();
      savedExpedition.save();
    });
  }
}

function setSettingsOpen(isOpen) {
  elements.settingsPanel.hidden = !isOpen;
  elements.settingsToggleIcon.setAttribute(
    "src",
    isOpen ? assetUrl("/assets/icons/expand-up.svg") : assetUrl("/assets/icons/expand-down.svg")
  );
  elements.settingsToggle.setAttribute("aria-expanded", String(isOpen));
  elements.settingsToggle.setAttribute(
    "aria-label",
    isOpen ? "Recolher configurações" : "Expandir configurações"
  );
}

function setLegendOpen(isOpen) {
  elements.legendPanel.hidden = !isOpen;
  elements.legendToggle.setAttribute("aria-expanded", String(isOpen));
  elements.legendToggle.setAttribute("aria-label", isOpen ? "Fechar legenda" : "Abrir legenda");
}

function setUnknownPathsMode(isEnabled) {
  unknownPaths = isEnabled;
  elements.unknownPathsInput.checked = isEnabled;
  elements.initialUnknownPathsInput.checked = isEnabled;
  document.body.classList.toggle("unknown-paths", isEnabled);
}

function generateMap({ reuseSeed = false, startSession = true } = {}) {
  // O mapa sorteado ao abrir o app não é expedição nova.
  tacticalEncounterSession.reset({ keepSaved: !startSession });
  currentScreen().generate({ reuseSeed, startSession });
}

// Fecha a janela ao tocar fora dela.
function closeOnBackdrop(dialog) {
  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) dialog.close();
  });
}

function bindEvents() {
  bindEncounterBookOptions();

  elements.floorInput.addEventListener("change", () => {
    if (currentScreen().getLockedControls?.().floor) {
      syncControls();
      return;
    }
    syncRecommendations();
    currentScreen().onFloorSelected?.();
  });

  elements.generateButton.addEventListener("click", () => {
    try {
      generateMap();
    } catch (error) {
      currentScreen().onGenerateFailed?.();
      showInfoMessage(error.message);
    }
  });

  elements.info.addEventListener("click", () => {
    try {
      exportCurrentSession();
    } catch {
      showInfoMessage("Não foi possível exportar a sessão atual.");
    }
  });

  elements.reloadAppButton.addEventListener("click", () => {
    window.location.reload();
  });

  partyPicker = createPartyPicker({
    container: elements.partyPicker,
    onChange(nextParty) {
      const { acceptsParty } = currentScreen();
      if (acceptsParty && !acceptsParty(nextParty)) return false;
      setTacticalParty(nextParty);
      if (acceptsParty) commit();
      else savedExpedition.save();
      return true;
    }
  });
  setTacticalParty(tacticalParty);

  elements.settingsToggle.addEventListener("click", () => {
    setSettingsOpen(elements.settingsPanel.hidden);
  });

  closeOnBackdrop(elements.manualEncounterDialog);
  closeOnBackdrop(elements.treasureDialog);

  elements.legendToggle.addEventListener("click", () => {
    setLegendOpen(elements.legendPanel.hidden);
  });

  elements.legendClose.addEventListener("click", () => {
    setLegendOpen(false);
  });

  elements.unknownPathsInput.addEventListener("change", () => {
    setUnknownPathsMode(elements.unknownPathsInput.checked);
    refreshExplorationDisplay();
    currentScreen().rerenderDialog?.();
  });

  elements.initialUnknownPathsInput.addEventListener("change", () => {
    setUnknownPathsMode(elements.initialUnknownPathsInput.checked);
  });

  elements.aboutButton.addEventListener("click", () => elements.aboutDialog.showModal());
  elements.aboutClose.addEventListener("click", () => elements.aboutDialog.close());
  elements.aboutDialog.addEventListener("close", () => elements.aboutButton.focus());
  elements.importSessionFile.addEventListener("click", () => elements.sessionFile.click());
  elements.sessionFile.addEventListener("change", () => void savedExpedition.importFile());

  bindQuickTools(elements, {
    openManualEncounter: () => manualEncounterDialogController.openStandalone(getFloorRange(getSelectedRangeId()))
  });

  setupHomeTools({
    layout: elements.rangeDialog.querySelector(".range-dialog"),
    toggle: elements.homeToolsToggle,
    toolButtons: elements.rangeDialog.querySelectorAll(".quick-tool")
  });
  setupLiveJoin({ input: elements.liveCodeInput, button: elements.liveCodeButton, status: elements.liveCodeStatus });

  elements.rangeDialog.addEventListener("cancel", (event) => event.preventDefault());
  // O Chrome só deixa o "cancel" ser cancelado de novo após uma interação; um segundo Esc seguido fecharia a
  // tela inicial. Barrar a tecla na própria tela cobre esse caso. Modais abertas por cima recebem o Esc antes.
  elements.rangeDialog.addEventListener("keydown", (event) => {
    if (event.key === "Escape") event.preventDefault();
  });

  elements.resumeExpedition.addEventListener("click", () => void savedExpedition.resume());

  elements.rangeConfirm.addEventListener("click", async (event) => {
    event.preventDefault();
    elements.rangeConfirm.disabled = true;
    try {
      if (await savedExpedition.confirmReplace()) startNewExpedition(getSelectedRangeId(), entryFloorPicker.getFloor());
    } finally {
      elements.rangeConfirm.disabled = false;
    }
  });

  document.addEventListener("click", (event) => {
    if (
      elements.legendPanel.hidden ||
      elements.legendPanel.contains(event.target) ||
      elements.legendToggle.contains(event.target)
    ) {
      return;
    }

    setLegendOpen(false);
  });
}

/** Sem `entryFloor`, a expedição começa no primeiro andar da faixa. */
function startNewExpedition(rangeId, entryFloor = null) {
  applyFloorRange(rangeId);
  if (entryFloor) {
    elements.floorInput.value = String(entryFloor);
    syncRecommendations();
  }
  currentScreen().prepareNew?.();
  setSeed(createRandomSeed());
  if (elements.rangeDialog.open) elements.rangeDialog.close();
  if (!currentMode().hasMissions) {
    missionState.reset();
    generateMap({ reuseSeed: true });
    return;
  }
  setUnknownPathsMode(elements.initialUnknownPathsInput.checked);
  openMissionSelectionForNewExploration();
}

function syncInitialUnknownPathsVisibility() {
  const hint = getMode(getFloorRange(getSelectedRangeId())).unknownPathsHint;
  elements.initialUnknownPathsField.hidden = !hint;
  if (hint) document.getElementById("initialUnknownPathsHint").textContent = hint;
}

function boot() {
  setupControls();
  // O mestre alterna entre o mapa, as fichas e a mesa: a tela só apaga depois de meia hora sem toque.
  keepScreenOn({ idleMinutes: 30 });
  bindEvents();
  setupInstallButton(elements.installButton);
  registerServiceWorker();
  setupNewVersionNotice();
  renderRangeCards();
  selectRange(getSelectedRangeId());
  applyFloorRange(activeFloorRange.id);
  generateMap({ startSession: false });

  window.addEventListener("load", async () => {
    elements.rangeDialog.showModal();
    focusHomeTitle();
    // Também com um link de mapa: o aparelho pode ser o do mestre e ter uma expedição salva.
    void savedExpedition.offer();
    await openPlayerMapFromHash();
    // Um segundo link de mapa aberto na mesma aba só muda o hash: abre sem recarregar.
    window.addEventListener("hashchange", () => {
      void openPlayerMapFromHash();
    });
    prefetchTreasureModule();
  });
}

async function openPlayerMapFromHash() {
  const liveCode = window.location.hash.startsWith("#aovivo=") ? readLiveCode(window.location.hash) : null;
  if (liveCode) {
    try {
      (await import("./tacticalLivePlayer.js")).openLivePlayer(liveCode);
    } catch (error) {
      console.error("Falha ao abrir o mapa ao vivo", error);
      showLoadError("playerMapLoadError", "Não foi possível abrir o mapa ao vivo. Recarregue a página.");
    }
    return;
  }
  const playerCode = readPlayerCode(window.location.hash);
  if (!playerCode) return;
  try {
    const { openPlayerMap } = await import("./tacticalShareDialog.js");
    openPlayerMap(await unpackPlayerScene(playerCode));
  } catch (error) {
    console.error("Falha ao abrir o mapa dos jogadores", error);
    showLoadError("playerMapLoadError", playerMapErrorMessage(error));
  }
}

boot();
