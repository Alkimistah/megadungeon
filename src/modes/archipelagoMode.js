import { createArchipelagoState } from "../archipelagoState.js";
import { withoutCombatInside } from "../encounterCreatureHealth.js";
import { createRng } from "../random.js";
import { fail, isCount, isRecord, isRecordList, isTextList, optional, requireRecord } from "../sessionChecks.js";

/** Arquipélago (21 a 30): ilhas com setores, guardião e fragmentos. */
export const archipelagoMode = {
  id: "archipelago",
  stateKey: "archipelago",
  label: "Arquipélago",
  bodyClass: "archipelago-mode",
  stageClass: "extended-exploration",
  generateLabel: "Gerar arquipélago",
  hasMissions: true,
  hasLegend: false,
  unknownPathsHint: "O tema e os objetivos de cada ilha se revelam ao iniciar a exploração.",

  /** Estado vazio do modo. Também serve para ensaiar a restauração antes de mudar o app. */
  createState: (profile, seed) => createArchipelagoState(profile, createRng(seed)),

  saveSession({ disabledCreatureBooks, mapSeed, missions, profile, state, unknownPaths }) {
    return {
      floor: state.getSnapshot().activeExploration?.floor || profile.floors[0],
      mapSeed,
      unknownPaths,
      disabledCreatureBooks,
      missions,
      archipelagoState: state.exportSessionState()
    };
  },

  // Só a exploração sem setores: o dano nas cenas dos setores e do guardião faz parte da visita.
  toFile(session) {
    const { activeExploration } = session.archipelagoState;
    if (!activeExploration?.scene) return session;
    const scene = withoutCombatInside(activeExploration.scene);
    return { ...session, archipelagoState: { ...session.archipelagoState, activeExploration: { ...activeExploration, scene } } };
  },

  restoreSession(session, { profile, state }) {
    state.initialize(profile, createRng(session.mapSeed), session.archipelagoState);
    return {};
  },

  validateSession({ archipelagoState: state }, { floors }) {
    if (!state) return;
    const isFloor = (floor) => floors.includes(Number(floor));
    const isFloorList = (value) => Array.isArray(value) && value.every(isFloor);

    requireRecord(state, "archipelagoState");
    optional(state, ["visitedFloors", "completedFloors"], isFloorList, "archipelagoState");
    optional(state, ["elapsedMinutes", "nightsAtBoat"], isCount, "archipelagoState");
    optional(state, ["log"], isTextList, "archipelagoState");
    optional(state, ["boatAmbush"], isRecord, "archipelagoState");
    optional(state, ["activeExploration"], (value) => isRecord(value) && isFloor(value.floor), "archipelagoState");
    optional(state, ["dailyClimate"], (value) => isRecord(value) && isCount(value.day) && typeof value.seed === "string"
      && isRecord(value.byFloor) && isFloorList(value.knownFloors), "archipelagoState");
    if (state.islands === undefined || state.islands === null) return;

    requireRecord(state.islands, "archipelagoState.islands");
    if (Object.keys(state.islands).length !== floors.length) fail("archipelagoState.islands");
    for (const floor of floors) {
      const island = state.islands[floor];
      if (!isRecord(island) || island.floor !== floor || typeof island.themeId !== "string"
        || typeof island.name !== "string" || !isRecordList(island.objectives) || !island.objectives.length) {
        fail(`archipelagoState.islands.${floor}`);
      }
    }
  }
};
