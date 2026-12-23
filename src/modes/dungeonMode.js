import { withoutCombatInside } from "../encounterCreatureHealth.js";
import { createExtendedExplorationState } from "../extendedExplorationState.js";
import { createRng } from "../random.js";
import { isCount, isRecord, isRecordList, isSavedEncounter, isTextList, optional, requireRecord } from "../sessionChecks.js";

const PHASES = new Set(["exploring", "floorEncounter", "readyToAdvance", "boss", "completed"]);

/** Masmorra (1 a 10): testes por abordagem até o encontro final do andar. */
export const dungeonMode = {
  id: "extended-exploration",
  stateKey: "extended",
  label: "Labirinto",
  bodyClass: "extended-exploration-mode",
  stageClass: "extended-exploration",
  generateLabel: "Iniciar andar",
  hasMissions: true,
  hasLegend: false,
  unknownPathsHint: null,

  /** Estado vazio do modo. Também serve para ensaiar a restauração antes de mudar o app. */
  createState: (profile, seed) => createExtendedExplorationState(profile, createRng(seed)),

  saveSession({ disabledCreatureBooks, mapSeed, missions, state }) {
    return {
      floor: state.getSnapshot().floor,
      mapSeed,
      disabledCreatureBooks,
      missions,
      extendedState: state.exportSessionState()
    };
  },

  toFile: (session) => ({ ...session, extendedState: withoutCombatInside(session.extendedState) }),

  restoreSession(session, { profile, state }) {
    state.initialize(profile, session.floor, createRng(session.mapSeed), session.extendedState);
    return {};
  },

  validateSession({ extendedState: state }, { floors }) {
    if (!state) return;
    requireRecord(state, "extendedState");
    optional(state, ["floor"], (floor) => floors.includes(floor), "extendedState");
    optional(state, ["phase"], (phase) => PHASES.has(phase), "extendedState");
    optional(state, ["successes", "failures", "elapsedMinutes"], isCount, "extendedState");
    optional(state, ["usedApproachIds", "usedSuccessfulSkills"], isTextList, "extendedState");
    optional(state, ["currentResults", "log", "pendingSceneEffects", "pendingTestEffects", "nextFloorTestEffects"], isRecordList, "extendedState");
    for (const result of state.currentResults ?? []) {
      optional(result, ["immediateEffects", "sceneEffects"], Array.isArray, "extendedState.currentResults");
    }
    optional(state, ["currentResult", "finalEncounter", "bossEncounter"], isRecord, "extendedState");
    for (const scene of [...(state.currentResults ?? []), state.currentResult, state.finalEncounter, state.bossEncounter]) {
      if (!scene) continue;
      optional(scene, ["encounterNode"], isRecord, "extendedState");
      optional(scene.encounterNode ?? {}, ["resolvedEncounter"], isSavedEncounter, "extendedState.encounterNode");
    }
  }
};
