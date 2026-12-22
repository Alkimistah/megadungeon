import { getMode } from "./modes/index.js";
import { fail, isBoolean, isRecordList, optional, requireRecord } from "./sessionChecks.js";

function validateMissions(missions) {
  requireRecord(missions, "missions");
  optional(missions, ["selected"], isRecordList, "missions");
  optional(missions, ["history"], Array.isArray, "missions");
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
  return profile;
}
