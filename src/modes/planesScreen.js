import { applyTheme } from "../floorRanges.js";
import { TABLE_IDS } from "../party.js";
import { PLANE_DOORS } from "../planes/planesContent.js";
import { createPlanesRenderer } from "../planes/planesRenderer.js";
import { createPlanesState } from "../planes/planesState.js";
import { createPlaneSymbolsRow } from "../planes/planeSymbols.js";

let stylesPromise = null;
function ensureStyles() {
  stylesPromise ??= import("../planes/planes.css");
  return stylesPromise;
}

/** Cartão da tela inicial com a cor de cada porta. Devolve os símbolos no lugar do ícone comum. */
export function decoratePlanesCard({ button, dialog }) {
  button.classList.add("range-card--planes");
  PLANE_DOORS.forEach(({ id, color }) => {
    button.style.setProperty(`--plane-${id}`, color);
    dialog.style.setProperty(`--plane-${id}`, color);
  });
  return createPlaneSymbolsRow();
}

export function createPlanesScreen(app) {
  const { elements } = app;
  const state = createPlanesState();
  const renderer = createPlanesRenderer({
    container: elements.extendedExploration,
    getSnapshot: () => state.getSnapshot(),
    actions: state,
    getRangeTitleElements: () => ({
      titleElement: elements.floorRangeTitle,
      headerProgress: elements.planesHeaderProgress,
      dayCounters: elements.planesDayCounters,
      floorDayTracker: elements.planesFloorDayTracker,
      floorDayValue: elements.planesFloorDayValue,
      expeditionDayValue: elements.planesExpeditionDayValue
    }),
    getParty: app.getParty,
    onChanged: () => app.commit(),
    onEncounterAdjusted: app.save,
    onThemeChange: (theme) => applyTheme(theme || app.getProfile().theme),
    onFinish: () => void app.finishExpedition({ keepRange: true })
  });

  return {
    state,
    getTimeTracker: () => ({ minutes: 0 }),

    // As missões dos Planos moram no estado da faixa, não no quadro comum.
    openMissions() {
      renderer.openMissions();
      return true;
    },

    // O estilo dos Planos só carrega com a faixa aberta; até lá, outra faixa pode ter assumido a tela.
    render() {
      void ensureStyles().then(() => {
        if (app.isCurrentMode("planes")) renderer.render();
      });
    },

    enter: () => void ensureStyles(),

    leave() {
      elements.planesHeaderProgress.hidden = true;
      elements.planesDayCounters.hidden = true;
      elements.extendedExploration.className = "extended-exploration";
    },

    prepareNew: () => app.setParty(TABLE_IDS),

    /** Falso quando o grupo não pode mudar agora. */
    acceptsParty: (party) => state.setParty(party),

    generate({ reuseSeed, startSession }) {
      if (!reuseSeed) app.renewSeed();
      state.initialize({ seed: app.getSeed(), party: app.getParty(), floor: Number(elements.floorInput.value) });
      app.commit({ startSession });
    }
  };
}
