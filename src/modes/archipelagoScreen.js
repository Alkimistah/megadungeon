import { createArchipelagoRenderer } from "../archipelagoRenderer.js";
import { createArchipelagoState } from "../archipelagoState.js";
import { createRng } from "../random.js";

export function createArchipelagoScreen(app) {
  const state = createArchipelagoState(app.getProfile(), createRng(app.getSeed()));
  const change = (action) => (...args) => {
    action(...args);
    app.commit();
  };
  // A rerrolagem redesenha só a janela da ilha: basta gravar quando algo mudou.
  const saveIfChanged = (changed) => {
    if (changed) app.save();
    return changed;
  };

  const renderer = createArchipelagoRenderer({
    container: app.elements.extendedExploration,
    getUnknownPaths: app.getUnknownPaths,
    onEncounterAdjusted: app.save,
    getMissionsForFloor: (floor) => app.missions.getMissionsForFloor(floor),
    getSnapshot: () => state.getSnapshot(),
    getMapSeed: app.getSeed,
    getRangeEnd: app.getRangeEnd,
    onCompleteIsland: change((floor) => state.completeIsland(floor)),
    onRevealClimate: change((floor) => state.revealClimate(floor)),
    onExploreIsland: change((floor) => state.exploreIsland(floor, { mapSeed: app.getSeed() })),
    onOpenMission: app.openMission,
    onOpenSector: (floor, objectiveId) => saveIfChanged(state.openSector(floor, objectiveId)),
    onRerollSector: (floor, objectiveId) => saveIfChanged(state.rerollSector(floor, objectiveId)),
    onStartGuardian: change((floor) => state.startGuardian(floor)),
    onLoseGuardian: change((floor) => state.loseGuardian(floor)),
    onResolveObjective: change((floor, objectiveId, outcome) => state.resolveObjective(floor, objectiveId, outcome)),
    onFinishExpedition: () => void app.finishExpedition(),
    onRestAtBoat: change(() => state.restAtBoat({ mapSeed: app.getSeed() })),
    onFinishBoatAmbush: change(() => state.finishBoatAmbush()),
    onRerollBoatAmbush: () => saveIfChanged(state.rerollBoatAmbush(app.getSeed()))
  });

  return {
    state,
    render: () => renderer.render(),
    getTimeTracker: () => ({ minutes: state.getElapsedMinutes() }),

    // A missão feita na ilha usa o clima do dia, se o grupo já o conhece.
    getMissionContext(mission) {
      const climate = state.getSnapshot().islands.find(({ floor }) => floor === mission.destination?.floor)?.climate;
      return climate?.known ? { kind: "island", climate } : null;
    },

    generate({ reuseSeed, startSession }) {
      if (!reuseSeed) app.renewSeed();
      const profile = app.getProfile();
      state.initialize(profile, createRng(app.getSeed()));
      app.materializeMissions({ floor: state.getSnapshot().activeExploration?.floor || profile.floors[0] });
      app.commit({ startSession });
    },

    // As missões são sorteadas antes da expedição, com base nas ilhas que a mesma seed vai gerar.
    getMissionWorldDraft() {
      const { islands } = createArchipelagoState(app.getProfile(), createRng(app.getSeed())).getSnapshot();
      return {
        islands: islands.map(({ baseChallenge, difficulty, floor, name, objectives, themeId, themeName }) =>
          ({ baseChallenge, difficulty, floor, name, objectives, themeId, themeName }))
      };
    }
  };
}
