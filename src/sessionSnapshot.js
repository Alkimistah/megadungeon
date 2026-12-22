import { generateMapData } from "./generator.js";
import { restoreForestExpedition, serializeForestExpedition, withForestExplorationTime } from "./forestExpedition.js";
import { TABLE_IDS, readParty } from "./party.js";
import { createRng } from "./random.js";

function partyPreferences(tacticalParty) {
  const defaultParty = readParty(4, TABLE_IDS);
  const isDefaultParty = tacticalParty.length === defaultParty.length
    && tacticalParty.every((id, index) => id === defaultParty[index]);
  return isDefaultParty ? {} : { tacticalParty };
}

// Monta a sessão que vai para o salvamento automático e para o arquivo exportado.
export function buildSession({ profile, tacticalParty, mapSeed, disabledCreatureBooks, nodeMapSettings, forestExpedition, states }) {
  const base = { v: 1, ...partyPreferences(tacticalParty), mode: profile.mode ?? "node-map", profile: profile.id };
  const missions = states.missions.exportSessionState();

  if (profile.mode === "planes") {
    return {
      ...base,
      floor: states.planes.getSnapshot().floor,
      mapSeed,
      missions,
      planesState: states.planes.exportSessionState()
    };
  }

  if (profile.mode === "archipelago") {
    return {
      ...base,
      floor: states.archipelago.getSnapshot().activeExploration?.floor || 21,
      mapSeed,
      unknownPaths: states.nodeMap.isUnknownPathsEnabled(),
      disabledCreatureBooks,
      missions,
      archipelagoState: states.archipelago.exportSessionState()
    };
  }

  if (profile.mode === "extended-exploration") {
    return {
      ...base,
      floor: states.extended.getSnapshot().floor,
      mapSeed,
      disabledCreatureBooks,
      missions,
      extendedState: states.extended.exportSessionState()
    };
  }

  return {
    ...base,
    ...nodeMapSettings,
    unknownPaths: states.nodeMap.isUnknownPathsEnabled(),
    mapSeed,
    disabledCreatureBooks,
    missions,
    state: states.nodeMap.exportSessionState(),
    ...(forestExpedition ? { forestExpedition: serializeForestExpedition(forestExpedition) } : {})
  };
}

// Devolve o estado do modo ao que estava na sessão. No mapa em nodos, retorna os níveis e a expedição da Floresta.
export function restoreModeState(session, { profile, tacticalParty, states }) {
  if (profile.mode === "extended-exploration") {
    states.extended.initialize(profile, session.floor, createRng(session.mapSeed), session.extendedState);
    return {};
  }

  if (profile.mode === "archipelago") {
    states.archipelago.initialize(profile, createRng(session.mapSeed), session.archipelagoState);
    return {};
  }

  if (profile.mode === "planes") {
    states.planes.initialize({ seed: session.mapSeed, party: tacticalParty }, session.planesState);
    return {};
  }

  if (session.forestExpedition) {
    const forestExpedition = restoreForestExpedition(session.forestExpedition);
    const entry = forestExpedition.floors.find(({ floor }) => floor === session.floor);
    if (!entry) throw new Error("Andar não encontrado na expedição salva.");
    states.nodeMap.setLevels(entry.levels);
    states.nodeMap.importSessionState(withForestExplorationTime(forestExpedition, session.floor, session.state));
    return { levels: entry.levels, forestExpedition };
  }

  // Sessão antiga, sem os mapas gravados: o mapa é refeito pela seed.
  const levels = generateMapData(session.depth, session.baseDc, profile, session.floor, createRng(session.mapSeed));
  states.nodeMap.setLevels(levels);
  states.nodeMap.importSessionState(session.state);
  return { levels };
}
