import { materializeMissionsForCurrentContent } from "./missions/missionProfileAdapters.js";
import { createMissionState } from "./missions/missionState.js";
import { getMode } from "./modes/index.js";
import { readParty, TABLE_IDS } from "./party.js";
import { fail, isBoolean, isRecordList, optional, requireRecord } from "./sessionChecks.js";

function validateMissions(missions) {
  requireRecord(missions, "missions");
  optional(missions, ["selected"], isRecordList, "missions");
  optional(missions, ["history"], Array.isArray, "missions");
}

// Restaura uma cópia em estados descartáveis, com o mesmo código que o app usa. O que falharia no meio da
// restauração falha aqui, com o app ainda como estava.
function rehearseRestore(session, profile, mode) {
  const copy = structuredClone(session);
  const state = mode.createState(profile, copy.mapSeed);
  const tacticalParty = readParty(copy.tacticalParty ?? copy.tacticalPartySize, TABLE_IDS);
  const { levels = null } = mode.restoreSession(copy, { profile, state, tacticalParty });
  state.getSnapshot?.();
  state.exportSessionState();

  const missions = createMissionState();
  missions.importSessionState(copy.missions);
  if (mode.hasMissions) {
    materializeMissionsForCurrentContent({ floor: copy.floor, levels, missions: missions.getSelected() });
  }
}

/**
 * Confere uma sessão (arquivo .txt ou salvamento automático) antes de ela tocar no estado do app.
 * Lança erro se não puder ser restaurada; devolve o perfil da faixa quando está tudo certo.
 */
export function validateSession(session, profiles) {
  requireRecord(session, "conteúdo");
  if (session.v !== 1) fail("v");
  const profile = profiles.find(({ id }) => id === session.profile);
  if (!profile) fail("profile");
  const mode = getMode(profile);
  if (!profile.floors.includes(session.floor) && !mode.acceptsFloor?.(session.floor, profile.floors)) fail("floor");
  if (typeof session.mapSeed !== "string" || !session.mapSeed) fail("mapSeed");
  optional(session, ["unknownPaths"], isBoolean, "sessão");
  if (session.missions !== undefined && session.missions !== null) validateMissions(session.missions);
  mode.validateSession(session, profile);
  try {
    rehearseRestore(session, profile, mode);
  } catch (error) {
    // Erro com código próprio tem aviso próprio na tela inicial.
    if (error?.code) throw error;
    throw new Error("Sessão incompatível: não foi possível restaurar o conteúdo.", { cause: error });
  }
  return profile;
}
