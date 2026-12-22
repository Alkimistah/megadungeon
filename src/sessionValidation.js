// Confere uma sessão (arquivo .txt ou salvamento automático) antes de ela tocar no estado do app.
// Campos ausentes são aceitos, porque sessões antigas não têm todos; campos presentes precisam ter o tipo certo.
const EXTENDED_PHASES = new Set(["exploring", "floorEncounter", "readyToAdvance", "boss", "completed"]);

function fail(field) {
  throw new Error(`Sessão incompatível: ${field}.`);
}

function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function requireRecord(value, field) {
  if (!isRecord(value)) fail(field);
}

function optional(source, keys, isValid, prefix) {
  for (const key of keys) {
    if (source[key] !== undefined && source[key] !== null && !isValid(source[key])) fail(`${prefix}.${key}`);
  }
}

const isCount = (value) => Number.isFinite(value) && value >= 0;
const isRecordList = (value) => Array.isArray(value) && value.every(isRecord);
const isTextList = (value) => Array.isArray(value) && value.every((entry) => typeof entry === "string");
const isNodeIdList = (value) => Array.isArray(value) && value.every((id) => typeof id === "string" || Number.isInteger(id));
const isBoolean = (value) => typeof value === "boolean";

function validateMissions(missions) {
  requireRecord(missions, "missions");
  optional(missions, ["selected"], isRecordList, "missions");
  optional(missions, ["history"], Array.isArray, "missions");
}

function validateExtendedState(state, floors) {
  requireRecord(state, "extendedState");
  optional(state, ["floor"], (floor) => floors.includes(floor), "extendedState");
  optional(state, ["phase"], (phase) => EXTENDED_PHASES.has(phase), "extendedState");
  optional(state, ["successes", "failures", "elapsedMinutes"], isCount, "extendedState");
  optional(state, ["usedApproachIds", "usedSuccessfulSkills"], isTextList, "extendedState");
  optional(state, ["currentResults", "log", "pendingSceneEffects", "pendingTestEffects", "nextFloorTestEffects"], isRecordList, "extendedState");
  optional(state, ["currentResult", "finalEncounter", "bossEncounter"], isRecord, "extendedState");
}

function validateArchipelagoState(state, floors) {
  const isFloor = (floor) => floors.includes(Number(floor));
  const isFloorList = (value) => Array.isArray(value) && value.every(isFloor);

  requireRecord(state, "archipelagoState");
  optional(state, ["visitedFloors", "completedFloors"], isFloorList, "archipelagoState");
  optional(state, ["elapsedMinutes", "nightsAtBoat"], isCount, "archipelagoState");
  optional(state, ["log"], isTextList, "archipelagoState");
  optional(state, ["boatAmbush"], isRecord, "archipelagoState");
  optional(state, ["activeExploration"], (value) => isRecord(value) && isFloor(value.floor), "archipelagoState");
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

function validateNodeMap(session) {
  if (!Number.isInteger(session.depth) || session.depth < 1 || session.depth > 20) fail("depth");
  if (!isCount(session.baseDc)) fail("baseDc");
  if (session.state === undefined || session.state === null) return;

  const { state } = session;
  requireRecord(state, "state");
  optional(state, ["attempted", "explored", "rested", "completed"], isNodeIdList, "state");
  optional(state, ["chosenByLevel", "resolvedEncounters", "sceneOutcomes"],
    (value) => Array.isArray(value) && value.every((entry) => Array.isArray(entry) && entry.length === 2), "state");
  optional(state, ["pendingMarks"], isRecordList, "state");
  optional(state, ["elapsedMinutes", "totalElapsedMinutes"], isCount, "state");
}

/** Lança erro se a sessão não puder ser restaurada; devolve o perfil da faixa quando está tudo certo. */
export function validateSession(session, profiles) {
  requireRecord(session, "conteúdo");
  if (session.v !== 1) fail("v");
  const profile = profiles.find(({ id }) => id === session.profile);
  if (!profile) fail("profile");
  const { floors, mode } = profile;
  // Vencidos os Planos, o grupo fica no salão seguinte ao último andar.
  const isAfterPlanes = mode === "planes" && session.floor === floors.at(-1) + 1;
  if (!floors.includes(session.floor) && !isAfterPlanes) fail("floor");
  if (typeof session.mapSeed !== "string" || !session.mapSeed) fail("mapSeed");
  optional(session, ["unknownPaths"], isBoolean, "sessão");
  if (session.missions !== undefined && session.missions !== null) validateMissions(session.missions);

  if (mode === "extended-exploration") {
    if (session.extendedState) validateExtendedState(session.extendedState, floors);
  } else if (mode === "archipelago") {
    if (session.archipelagoState) validateArchipelagoState(session.archipelagoState, floors);
  } else if (mode !== "planes") {
    // Como em main.js, faixa sem modo declarado usa o mapa em nodos.
    validateNodeMap(session);
  }
  // Os Planos têm validação própria, mais rigorosa, em planes/planesState.js.
  return profile;
}
