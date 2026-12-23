import { createExplorationState } from "../appState.js";
import { withoutCombatInside } from "../encounterCreatureHealth.js";
import { restoreForestExpedition, serializeForestExpedition, withForestExplorationTime } from "../forestExpedition.js";
import { generateMapData } from "../generator.js";
import { NODE_MAP_LIMITS } from "../nodeMapLimits.js";
import { createRng } from "../random.js";
import { fail, isCount, isNodeIdList, isPairList, isRecordList, isSavedEncounter, optional, requireRecord } from "../sessionChecks.js";

/** Mapa em nodos (Floresta, 11 a 20): rotas entre cenas de um andar. */
export const nodeMapMode = {
  id: "node-map",
  stateKey: "nodeMap",
  label: "Mapa",
  bodyClass: null,
  // Sem palco próprio: o mapa é o SVG da página.
  stageClass: null,
  generateLabel: "Gerar mapa",
  hasMissions: true,
  hasLegend: true,
  unknownPathsHint: "A rota de cada andar se revela conforme o grupo avança.",

  /** Estado vazio do modo. Também serve para ensaiar a restauração antes de mudar o app. */
  createState: () => createExplorationState(),

  saveSession({ disabledCreatureBooks, forestExpedition, mapSeed, missions, nodeMapSettings, state, unknownPaths }) {
    return {
      ...nodeMapSettings,
      unknownPaths,
      mapSeed,
      disabledCreatureBooks,
      missions,
      state: state.exportSessionState(),
      ...(forestExpedition ? { forestExpedition: serializeForestExpedition(forestExpedition) } : {})
    };
  },

  toFile: (session) => ({
    ...session,
    state: withoutCombatInside(session.state),
    ...(session.forestExpedition ? { forestExpedition: withoutCombatInside(session.forestExpedition) } : {})
  }),

  /** Devolve os níveis do andar e, na Floresta atual, a expedição com os dez andares. */
  restoreSession(session, { profile, state }) {
    if (session.forestExpedition) {
      const forestExpedition = restoreForestExpedition(session.forestExpedition);
      const entry = forestExpedition.floors.find(({ floor }) => floor === session.floor);
      if (!entry) throw new Error("Andar não encontrado na expedição salva.");
      state.setLevels(entry.levels);
      state.importSessionState(withForestExplorationTime(forestExpedition, session.floor, session.state));
      return { levels: entry.levels, forestExpedition };
    }

    // Sessão antiga, sem os mapas gravados: o mapa é refeito pela seed.
    const levels = generateMapData(session.depth, session.baseDc, profile, session.floor, createRng(session.mapSeed));
    state.setLevels(levels);
    state.importSessionState(session.state);
    return { levels };
  },

  validateSession({ baseDc, depth, state }) {
    // Sessões antigas podem ter menos salas do que o mínimo atual.
    if (!Number.isInteger(depth) || depth < 1 || depth > NODE_MAP_LIMITS.depth.max) fail("depth");
    if (!isCount(baseDc)) fail("baseDc");
    if (state === undefined || state === null) return;

    requireRecord(state, "state");
    optional(state, ["attempted", "explored", "rested", "completed"], isNodeIdList, "state");
    optional(state, ["chosenByLevel", "resolvedEncounters", "sceneOutcomes"], isPairList, "state");
    optional(state, ["resolvedEncounters"], (pairs) => pairs.every(([, encounter]) => isSavedEncounter(encounter)), "state");
    optional(state, ["pendingMarks"], isRecordList, "state");
    optional(state, ["elapsedMinutes", "totalElapsedMinutes"], isCount, "state");
  }
};
