/** Planos Elementais (31 a 50): portas, dias e pressão do plano. */
export const planesMode = {
  id: "planes",
  stateKey: "planes",
  label: "Planos",
  bodyClass: "planes-mode",
  stageClass: "planes-exploration",
  generateLabel: "Gerar mapa",
  hasMissions: false,
  hasLegend: false,
  unknownPathsHint: null,

  // Vencidos os Planos, o grupo fica no salão seguinte ao último andar.
  acceptsFloor: (floor, floors) => floor === floors.at(-1) + 1,

  saveSession({ mapSeed, missions, state }) {
    return { floor: state.getSnapshot().floor, mapSeed, missions, planesState: state.exportSessionState() };
  },

  restoreSession(session, { state, tacticalParty }) {
    state.initialize({ seed: session.mapSeed, party: tacticalParty }, session.planesState);
    return {};
  },

  // A validação dos Planos é mais rigorosa e fica em planes/planesState.js, ao restaurar.
  validateSession() {}
};
