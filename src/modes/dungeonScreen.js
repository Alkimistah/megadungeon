import { canConfigureExtendedExplorationFloor } from "../extendedExplorationControls.js";
import { createExtendedExplorationRenderer } from "../extendedExplorationRenderer.js";
import { createExtendedExplorationState } from "../extendedExplorationState.js";
import { createRandomSeed, createRng } from "../random.js";

export function createDungeonScreen(app) {
  const { elements } = app;
  const state = createExtendedExplorationState(app.getProfile(), createRng(app.getSeed()));
  const change = (action) => (...args) => {
    action(...args);
    app.commit();
  };
  const showStateFloor = () => {
    elements.floorInput.value = String(state.getSnapshot().floor);
  };

  const renderer = createExtendedExplorationRenderer({
    container: elements.extendedExploration,
    getActiveMissions: () => app.missions.getSelected(),
    getSnapshot: () => state.getSnapshot(),
    getRangeEnd: app.getRangeEnd,
    getMissionsForFloor: (floor) => app.missions.getMissionsForFloor(floor),
    onEncounterAdjusted: app.save,
    onOpenMission: app.openMission,
    onAdjustMissionProgress: app.adjustMissionProgress,
    onAdvanceFloor: change(() => {
      state.advanceFloor();
      showStateFloor();
    }),
    onConfirmFloorReset: change(() => state.confirmFloorReset()),
    onConfirmPitDescent: change(() => {
      state.confirmPitDescent();
      showStateFloor();
    }),
    onDismissPitDescent: change(() => state.dismissPitDescent()),
    onOutcome: change((outcome, approachId, manualRolls) => state.applyOutcome(outcome, approachId, manualRolls)),
    onResolveBossEncounter: change(() => state.resolveBossEncounter()),
    onResolveFinalEncounter: change(() => state.resolveFinalEncounter()),
    onRerollFinalEncounter: change(() => state.rerollFinalEncounter()),
    onRerollTacticalMap: change((target) => state.rerollTacticalMap(target))
  });

  const canConfigureFloor = () => canConfigureExtendedExplorationFloor(app.getProfile(), state.getSnapshot());

  return {
    state,
    render: () => renderer.render(),
    getTimeTracker: () => ({ minutes: state.getElapsedMinutes() }),
    beforeRestore: app.syncRecommendations,

    // Com o andar em curso, o campo volta ao andar do estado e fica travado.
    getLockedControls() {
      if (canConfigureFloor()) return {};
      showStateFloor();
      return { floor: true, generate: true };
    },

    generate({ reuseSeed, startSession }) {
      if (!canConfigureFloor()) {
        app.syncControls();
        return;
      }
      if (!reuseSeed) app.renewSeed();
      const floor = Number(elements.floorInput.value);
      state.initialize(app.getProfile(), floor, createRng(app.getSeed()));
      app.materializeMissions({ floor });
      app.commit({ startSession });
    },

    // Descarta fase "completed" de uma expedição anterior; senão o andar fica travado e o mapa não gera.
    prepareNew() {
      const [firstFloor] = app.getProfile().floors;
      state.initialize(app.getProfile(), firstFloor, createRng(createRandomSeed()));
      app.syncControls();
      elements.floorInput.value = String(firstFloor);
    }
  };
}
