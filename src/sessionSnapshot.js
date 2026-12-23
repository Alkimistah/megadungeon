import { getMode } from "./modes/index.js";
import { TABLE_IDS, readParty } from "./party.js";

function partyPreferences(tacticalParty) {
  const defaultParty = readParty(4, TABLE_IDS);
  const isDefaultParty = tacticalParty.length === defaultParty.length
    && tacticalParty.every((id, index) => id === defaultParty[index]);
  return isDefaultParty ? {} : { tacticalParty };
}

// Monta a sessão que vai para o salvamento automático e para o arquivo exportado.
// Os campos comuns ficam aqui; os do modo, em saveSession de src/modes/.
export function buildSession({ profile, tacticalParty, states, ...context }) {
  const mode = getMode(profile);
  return {
    v: 1,
    ...partyPreferences(tacticalParty),
    mode: mode.id,
    profile: profile.id,
    ...mode.saveSession({
      ...context,
      profile,
      missions: states.missions.exportSessionState(),
      state: states[mode.stateKey]
    })
  };
}

/** Sessão para o arquivo exportado. O combate em curso volta só no aparelho em que foi jogado, salvo regra do modo. */
export const toSessionFile = (session, profile) => getMode(profile).toFile?.(session) ?? session;

// Devolve o estado do modo ao que estava na sessão. No mapa em nodos, retorna os níveis e a expedição da Floresta.
export function restoreModeState(session, { profile, tacticalParty, states }) {
  const mode = getMode(profile);
  return mode.restoreSession(session, { profile, tacticalParty, state: states[mode.stateKey] });
}
