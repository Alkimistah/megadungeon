import { formatChallengeRating } from "../challenge.js";
import { getCreatureById } from "../creatureCatalog/index.js";
import { withoutCombatAdjustments } from "../encounterCreatureHealth.js";
import { pickEncounterGroupComposition } from "../encounterGroupComposition.js";
import { resolveNodeEncounter } from "../encounterResolver.js";
import { createRng, pick, randomInt, shuffle } from "../random.js";
import { CHARACTER_IDS, readParty } from "../party.js";
import { getPlane, getPlayablePlane } from "./planesRegistry.js";
import { describePlaneMission, getMissionLimit, getMissionOffers, MAX_MISSIONS, MISSION_STEPS } from "./planesMissions.js";
import { FIRST_PLANES_FLOOR, getPlanesTier, LAST_PLANES_FLOOR, PLANES_PROFILE_ID, PLANES_TIERS, PRESSURE_LEVELS } from "./planesContent.js";

const STATE_VERSION = 2;
const FLOOR_EVENT_COUNTS = [4, 4, 5, 6, 1];
const SUSPICIOUS_OUTCOMES = ["pressure-up", "pressure-down", "treasure", "combat", "challenge"];
const CONTAIN_DELTAS = {
  critical: -2,
  success: -1,
  failure: 0,
  fumble: 1
};

function compositionKey(creatures) {
  return creatures
    .map((c) => `${c.id}:${c.quantity}`)
    .sort()
    .join(",");
}

function formatCombatText(entries) {
  return entries.map((e) => `${e.quantity}× ${e.creature.name}`).join(", ");
}

function pickUniqueComposition(catalog, target, rng, usedKeys, acceptsGroup = null) {
  for (let attempt = 0; attempt < 40; attempt += 1) {
    const entries = pickEncounterGroupComposition({
      catalog,
      target,
      type: null,
      ecology: null,
      profileId: PLANES_PROFILE_ID,
      rng
    });
    if (!entries?.length) continue;
    if (acceptsGroup && !acceptsGroup(entries)) continue;
    const key = compositionKey(entries.map((e) => ({ id: e.creature.id, quantity: e.quantity })));
    if (!usedKeys.has(key)) {
      usedKeys.add(key);
      return entries;
    }
  }
  throw new Error(`Não foi possível sortear uma composição inédita de ND ${target} para o andar.`);
}

function buildCombat(id, title, challenge, catalog, rng, usedCompositions, terrainName, acceptsGroup = null) {
  const entries = pickUniqueComposition(catalog, challenge, rng, usedCompositions, acceptsGroup);
  return {
    title,
    text: formatCombatText(entries),
    node: {
      id: `planes-${id}`,
      type: "normal",
      environment: { terrain: { name: terrainName, tacticalTile: "floor" }, climate: [] },
      challenge: { total: challenge, encounter: challenge, creatures: challenge, trap: 0 },
      fixedComposition: {
        creatures: entries.map(({ creature, quantity }) => ({ id: creature.id, quantity })),
        traps: []
      }
    }
  };
}

function buildChallenge(scene) {
  return { title: scene.title, text: scene.text, skillsPool: [...scene.skills], attempt: 0, progress: null };
}

function isRequiredPending(event) {
  return !event.optional && event.status !== "done";
}

function createFloorEvents(seed, floor, plane) {
  const step = ((floor - 31) % 5) + 1;
  const rng = createRng(`${seed}:andar:${floor}`);

  if (step === 5) {
    const boss = plane.bosses[floor];
    const companions = boss.companions?.map(({ id, quantity }) => ({ id, quantity })) || [];
    return [
      {
        id: `floor-${floor}-boss`,
        kind: "boss",
        title: boss.title,
        text: boss.narration,
        status: "open",
        sent: [],
        node: {
          id: `planes-${floor}-boss`,
          type: "boss",
          environment: { terrain: { name: plane.terrainName, tacticalTile: "floor" }, climate: [] },
          challenge: {
            total: boss.challenge,
            encounter: boss.challenge,
            creatures: boss.challenge,
            trap: 0
          },
          fixedComposition: {
            creatures: [{ id: boss.creatureId, quantity: 1 }, ...companions],
            traps: []
          }
        }
      }
    ];
  }

  const tier = getPlanesTier(floor);
  const numSuspicious = step === 4 ? 2 : 1;
  const numChallenges = randomInt(rng, 1, step === 3 ? 2 : 1);
  const numCombats = FLOOR_EVENT_COUNTS[step - 1] - numChallenges - numSuspicious;

  const places = shuffle(rng, plane.places);
  const scenes = shuffle(rng, plane.challenges);
  const rosterFor = (place) => plane.getRoster(floor, place).map((id) => getCreatureById(id)).filter(Boolean);
  const usedCompositions = new Set();

  const events = [];

  for (let i = 0; i < numCombats; i += 1) {
    const id = `floor-${floor}-combat-${i + 1}`;
    const place = places[i];
    events.push({
      id,
      kind: "combat",
      status: "open",
      sent: [],
      ...buildCombat(`${floor}-${id}`, place, tier.challenge, rosterFor(place), rng, usedCompositions, plane.terrainName, plane.acceptsGroup)
    });
  }

  for (let i = 0; i < numChallenges; i += 1) {
    events.push({
      id: `floor-${floor}-challenge-${i + 1}`,
      kind: "challenge",
      status: "open",
      sent: [],
      ...buildChallenge(scenes[i])
    });
  }

  const suspiciousRng = createRng(`${seed}:suspeitos:${floor}`);
  const suspiciousScenes = shuffle(suspiciousRng, plane.suspicious);
  for (let i = 0; i < numSuspicious; i += 1) {
    const id = `floor-${floor}-suspicious-${i + 1}`;
    const { title, skills } = suspiciousScenes[i];
    const outcomeRng = createRng(`${seed}:${id}:desfecho`);
    const place = places[numCombats + i];
    events.push({
      id, kind: "suspicious", title, skills: [...skills], text: "Ninguém sabe o que é.", status: "open", sent: [],
      reserved: {
        outcome: pick(outcomeRng, SUSPICIOUS_OUTCOMES),
        combat: buildCombat(`${floor}-${id}`, place, tier.challenge, rosterFor(place), suspiciousRng, usedCompositions, plane.terrainName, plane.acceptsGroup),
        challenge: buildChallenge(scenes[numChallenges + i])
      }
    });
  }

  const ordered = shuffle(rng, events);
  if (step === 2 || step === 4) {
    const treasurePlace = places[numCombats + numSuspicious];
    let treasureCatalog = rosterFor(treasurePlace);
    if (step === 4) {
      const prevTreasure = createFloorEvents(seed, floor - 2, plane).find((ev) => ev.optional);
      if (prevTreasure) {
        const prevCreatures = prevTreasure.node.fixedComposition.creatures;
        const maxCR = Math.max(...prevCreatures.map((c) => getCreatureById(c.id).challengeRating));
        const excludedIds = new Set(
          prevCreatures.filter((c) => getCreatureById(c.id).challengeRating === maxCR).map((c) => c.id)
        );
        treasureCatalog = treasureCatalog.filter((c) => !excludedIds.has(c.id));
      }
    }
    const id = `floor-${floor}-treasure-1`;
    const treasureRng = createRng(`${seed}:${id}:guardiao`);
    ordered.push({
      id, kind: "combat", status: "open", optional: true, sent: [],
      ...buildCombat(`${floor}-${id}`, treasurePlace, tier.challenge + 1, treasureCatalog, treasureRng, usedCompositions, plane.terrainName, plane.acceptsGroup)
    });
  }
  return ordered;
}

// A missão aceita para o andar entra depois dos eventos sorteados, sem mexer no sorteio deles.
function createMissionEvent(entry) {
  const { missionId, floor } = entry;
  const { title, text, skills, risky } = describePlaneMission(entry);
  return {
    id: `floor-${floor}-mission`, kind: "mission", optional: true, missionId, risky,
    title, text, skills, status: "open", sent: []
  };
}

function isOpenMission(entry, planeId, floor) {
  return !entry.done && entry.planeId === planeId && entry.floor === floor;
}

function drawContainSkill(seed, floor, attempt, previousSkill, plane) {
  const rng = createRng(`${seed}:conter:${floor}:${attempt}`);
  const candidates = previousSkill
    ? plane.containSkills.filter((skill) => skill !== previousSkill)
    : plane.containSkills;
  return pick(rng, candidates);
}

function isRiverTarget(event) {
  return event.kind === "combat" || event.kind === "challenge";
}

export function drawDayPhenomena({ seed, floor, dayOnFloor, pressure, events }, plane) {
  const rng = createRng(`${seed}:fenomenos:${floor}:${dayOnFloor}`);
  const targets = floor % 5 === 0
    ? []
    : events.filter((ev) => ev.status === "open" && isRiverTarget(ev));
  const candidates = plane.phenomena.filter(({ id }) => id !== plane.crossing.id || targets.length > 0);
  const tier = getPlanesTier(floor);
  const format = (text) => text.replaceAll("{cd}", tier.resistDc)
    .replaceAll("{dano}", plane.initiativeDamage[tier.floors[0]]);
  const phenomena = shuffle(rng, candidates).slice(0, PRESSURE_LEVELS[pressure].phenomena)
    .map(({ id, name, when, text, combatText }) => ({
      id, name, when, text: format(text),
      ...(combatText ? { combatText: format(combatText) } : {})
    }));
  const riverEventId = phenomena.some(({ id }) => id === plane.crossing.id) ? pick(rng, targets).id : null;
  return { phenomena, riverEventId };
}

function recomputeChallengeProgress(progress) {
  const { needed, bonus = 0 } = progress;
  const baseRows = progress.rows.slice(0, needed);
  const baseMarked = baseRows.every((row) => row.mark !== null);
  const baseFailures = baseRows.filter((row) => row.mark === "failure");

  const rows = baseRows.map((row) => ({ ...row }));
  let successes = rows.filter((row) => row.mark === "success").length + bonus;
  let failures = baseFailures.length;

  if (baseMarked && failures === 1 && successes < needed) {
    const failed = baseFailures[0];
    const retry = progress.rows[needed];
    const mark = retry && retry.skill === failed.skill && retry.river === failed.river ? retry.mark : null;
    rows.push({ ...failed, mark });
    if (mark === "success") successes += 1;
    if (mark === "failure") failures += 1;
  }

  let outcome = null;
  if (successes >= needed) outcome = "won";
  else if (failures >= 2) outcome = "lost";

  return { rows, needed, successes, failures, outcome, ...(bonus ? { bonus } : {}) };
}

function getStep(floor) {
  return ((floor - FIRST_PLANES_FLOOR) % 5) + 1;
}

// `null` é o quadro ainda aberto; uma sessão de antes das missões não tem o campo.
function isValidMissionLog(saved) {
  if (saved.missions === undefined) return true;
  if (saved.missions === null) return saved.location === "hall";
  if (!Array.isArray(saved.missions) || saved.missions.length > MAX_MISSIONS) return false;
  const planes = new Set();
  for (const entry of saved.missions) {
    if (!entry || typeof entry.done !== "boolean" || !MISSION_STEPS.includes(entry.step)) return false;
    const { planeId, floor, step, done } = entry;
    if (planes.has(planeId) || !describePlaneMission({ ...entry, fromFloor: FIRST_PLANES_FLOOR })) return false;
    planes.add(planeId);
    if (floor === null ? done || planeId === saved.planeId : getStep(floor) !== step) return false;
    if (planeId === saved.planeId && floor - step !== saved.floor - getStep(saved.floor)) return false;
  }
  return true;
}

function isValidMissionEvent(ev, saved) {
  const entry = saved.missions?.find(({ planeId, floor }) => planeId === saved.planeId && floor === saved.floor);
  return Boolean(entry) && entry.missionId === ev.missionId
    && entry.done === (ev.status === "done") && ev.optional === true && ev.sent.length <= 1
    && typeof ev.risky === "boolean" && typeof ev.title === "string" && typeof ev.text === "string"
    && Array.isArray(ev.skills) && ev.skills.length === 2 && ev.skills.every((skill) => typeof skill === "string");
}

function validateSavedState(saved) {
  if (!saved || typeof saved !== "object" || Array.isArray(saved)) return false;
  if (saved.version !== STATE_VERSION) return false;
  if (typeof saved.seed !== "string" || !saved.seed) return false;
  if (saved.location !== "hall" && saved.location !== "floor") return false;
  const plane = saved.location === "floor" ? getPlayablePlane(saved.planeId) : null;
  if (saved.location === "floor" && !plane) return false;
  if (saved.location === "hall" && saved.planeId !== null) return false;
  if (!Number.isInteger(saved.floor) || saved.floor < FIRST_PLANES_FLOOR) return false;
  if (!Number.isInteger(saved.pressure) || saved.pressure < 0 || saved.pressure > 4) return false;
  if (!Number.isInteger(saved.dayOnFloor) || saved.dayOnFloor < 1) return false;
  if (!Number.isInteger(saved.expeditionDays) || saved.expeditionDays < 1) return false;
  if (!Array.isArray(saved.characters) || saved.characters.length < 1 || saved.characters.length > 8) return false;
  if (!Array.isArray(saved.events)) return false;
  if (!Array.isArray(saved.phenomena) || saved.phenomena.length > 3) return false;
  if (typeof saved.firstCombatStarted !== "boolean") return false;

  for (const char of saved.characters) {
    if (!char || !CHARACTER_IDS.includes(char.id)) return false;
    if (!["free", "sent", "exhausted"].includes(char.status)) return false;
  }

  if (!isValidMissionLog(saved)) return false;

  for (const ev of saved.events) {
    if (!ev || typeof ev.id !== "string" || !["combat", "challenge", "boss", "suspicious", "mission"].includes(ev.kind)) return false;
    if (!["open", "started", "done"].includes(ev.status) || !Array.isArray(ev.sent)) return false;
    if (ev.optional !== undefined && (ev.optional !== true || !["combat", "mission"].includes(ev.kind))) return false;
    if (ev.bossPressure !== undefined && (ev.kind !== "boss" || !Number.isInteger(ev.bossPressure) || ev.bossPressure < 0 || ev.bossPressure > 4)) return false;
    if (ev.revealed && (!SUSPICIOUS_OUTCOMES.includes(ev.revealed.outcome)
      || typeof ev.revealed.scene !== "string" || typeof ev.revealed.passed !== "boolean")) return false;
    if (ev.revealed) {
      const { outcome, passed, pressure } = ev.revealed;
      if (outcome === "pressure-up" || outcome === "pressure-down") {
        if (!pressure || !Number.isInteger(pressure.before) || pressure.before < 0 || pressure.before > 4) return false;
        let expected = pressure.before;
        if (outcome === "pressure-up" && !passed) expected = Math.min(4, expected + 1);
        if (outcome === "pressure-down" && passed) expected = Math.max(0, expected - 1);
        if (pressure.after !== expected) return false;
      } else if (Object.hasOwn(ev.revealed, "pressure")) return false;
    }
    if (ev.surprised !== undefined && (ev.surprised !== true || ev.kind !== "combat" || ev.status !== "started"
      || ev.revealed?.outcome !== "combat" || ev.revealed.passed !== true)) return false;
    if (ev.treasure && (ev.status !== "done" || ev.treasure.challenge !== getPlanesTier(saved.floor)?.challenge
      || ev.treasure.seed !== `${saved.seed}:${ev.id}:tesouro`)) return false;
    if (ev.kind === "suspicious" && ev.status !== "done") {
      const { reserved, skills } = ev;
      if (!Array.isArray(skills) || skills.length !== 2 || !skills.every((skill) => typeof skill === "string")) return false;
      if (!reserved || ev.revealed || !SUSPICIOUS_OUTCOMES.includes(reserved.outcome)) return false;
      const { combat, challenge } = reserved;
      if (!combat?.node?.fixedComposition || typeof combat.title !== "string" || typeof combat.text !== "string") return false;
      if (!Array.isArray(challenge?.skillsPool) || challenge.skillsPool.length < 3
        || typeof challenge.title !== "string" || typeof challenge.text !== "string") return false;
    }
    if (ev.kind === "mission" && !isValidMissionEvent(ev, saved)) return false;
    if (ev.kind !== "challenge") continue;
    if (ev.progress === null && ev.status !== "started") continue;
    const progress = ev.progress;
    if (!progress || ![3, 4].includes(progress.needed) || !Array.isArray(progress.rows)) return false;
    if (progress.bonus !== undefined && (progress.bonus !== 1 || ev.attempt !== 1
      || ev.revealed?.outcome !== "challenge" || ev.revealed.passed !== true)) return false;
    if (progress.rows.length < progress.needed || progress.rows.length > progress.needed + 1) return false;
    for (const [index, row] of progress.rows.entries()) {
      if (!row || typeof row.skill !== "string" || ![null, "success", "failure"].includes(row.mark)) return false;
      if (row.river !== undefined && (row.river !== true || !plane?.crossing.skills.includes(row.skill))) return false;
      if (index < progress.needed && (row.river === true) !== (index === 3)) return false;
    }
    if (ev.status === "started" && (progress.needed === 4) !== (saved.riverEventId === ev.id)) return false;
  }

  const seen = new Set();
  for (const phenomenon of saved.phenomena) {
    const source = plane?.phenomena.find(({ id }) => id === phenomenon?.id);
    if (!source || seen.has(source.id) || typeof phenomenon.text !== "string") return false;
    if (phenomenon.name !== source.name || phenomenon.when !== source.when) return false;
    if (source.combatText ? typeof phenomenon.combatText !== "string" : phenomenon.combatText !== undefined) return false;
    seen.add(source.id);
  }
  if (plane ? seen.has(plane.crossing.id) !== (saved.riverEventId !== null) : saved.riverEventId !== null) return false;
  if (saved.riverEventId !== null && !saved.events.some((ev) => ev.id === saved.riverEventId && isRiverTarget(ev))) return false;
  if (saved.combatPhenomenaEventId !== null && (!saved.firstCombatStarted || !saved.events.some((ev) =>
    ev.id === saved.combatPhenomenaEventId && ev.status === "started" && (ev.kind === "combat" || ev.kind === "boss")
  ))) return false;
  if (saved.location === "hall" && (seen.size > 0 || saved.firstCombatStarted)) return false;
  if (saved.donePlanes !== undefined) {
    if (!Array.isArray(saved.donePlanes)) return false;
    const doneSet = new Set();
    for (const id of saved.donePlanes) {
      if (typeof id !== "string" || !getPlane(id) || doneSet.has(id) || id === saved.planeId) return false;
      doneSet.add(id);
    }
  }
  return true;
}

function cloneJson(value) {
  return JSON.parse(JSON.stringify(value));
}

export function createPlanesState() {
  let state = null;

  function findCharacter(id) {
    return state.characters.find((c) => c.id === id) || null;
  }

  function findEvent(eventId) {
    return state.events.find((e) => e.id === eventId) || null;
  }

  function isTargetOpen(target) {
    if (target === "contain") return true;
    const ev = findEvent(target);
    return Boolean(ev && ev.status === "open");
  }

  function detachCharacter(char) {
    if (char.status !== "sent" || !char.target) return;
    if (char.target === "contain") {
      if (state.containSent === char.id) state.containSent = null;
    } else {
      const ev = findEvent(char.target);
      if (ev) ev.sent = ev.sent.filter((id) => id !== char.id);
    }
    char.status = "free";
    char.target = null;
  }

  function initialize({ seed, party, partySize = 6, floor = FIRST_PLANES_FLOOR } = {}, saved = null) {
    if (saved !== null && saved !== undefined) {
      if (saved.version === 1) {
        const error = new Error("A sessão dos Planos Elementais é de uma versão antiga.");
        error.code = "PLANES_OLD_SESSION";
        throw error;
      }
      if (!validateSavedState(saved)) {
        throw new Error("Formato de estado salvo dos Planos Elementais desconhecido.");
      }
      state = cloneJson(saved);
      if (!state.donePlanes) state.donePlanes = [];
      if (state.missions === undefined) state.missions = [];
      return;
    }

    if (!PLANES_TIERS.some(({ floors }) => floors[0] === floor)) {
      throw new Error(`A expedição dos Planos Elementais não começa no andar ${floor}.`);
    }
    const initialParty = readParty(party ?? partySize);
    state = {
      version: STATE_VERSION,
      seed: String(seed || "PLANOS"),
      location: "hall",
      planeId: null,
      floor,
      step: null,
      pressure: 0,
      dayOnFloor: 1,
      expeditionDays: 1,
      characters: initialParty.map((id) => ({
        id,
        status: "free",
        target: null
      })),
      events: [],
      phenomena: [],
      riverEventId: null,
      firstCombatStarted: false,
      combatPhenomenaEventId: null,
      containSkill: null,
      containAttempt: 0,
      containSent: null,
      donePlanes: [],
      missions: null
    };
  }

  function startPhenomenaDay(plane) {
    const { phenomena, riverEventId } = drawDayPhenomena(state, plane);
    state.phenomena = phenomena;
    state.riverEventId = riverEventId;
    state.firstCombatStarted = false;
    state.combatPhenomenaEventId = null;
  }

  function getSnapshot() {
    const remaining = state.events.filter(isRequiredPending).length;
    const hasStartedEvent = state.events.some((e) => e.status === "started");
    const canDescend = state.location === "floor" && state.step < 5 && remaining === 0 && !hasStartedEvent;

    return {
      seed: state.seed,
      location: state.location,
      planeId: state.planeId,
      floor: state.floor,
      step: state.step,
      pressure: state.pressure,
      dayOnFloor: state.dayOnFloor,
      expeditionDays: state.expeditionDays,
      donePlanes: [...state.donePlanes],
      phenomena: state.phenomena.map((phenomenon) => ({ ...phenomenon })),
      riverEventId: state.riverEventId,
      characters: state.characters.map((c) => ({ ...c })),
      events: state.events.map((ev) => {
        const base = {
          id: ev.id,
          kind: ev.kind,
          title: ev.title,
          text: ev.text,
          status: ev.status,
          sent: [...ev.sent],
          river: ev.id === state.riverEventId,
          combatPhenomena: ev.id === state.combatPhenomenaEventId
            ? state.phenomena.filter(({ combatText }) => combatText).map(({ id }) => id)
            : []
        };
        if (ev.kind === "combat" || ev.kind === "boss") {
          base.node = ev.node;
          if (ev.id === "floor-50-boss") {
            const bossPressure = ev.status === "started" ? ev.bossPressure : state.pressure;
            const plane = getPlane(state.planeId);
            base.bossPressure = bossPressure;
            base.bossPowers = plane.finalBoss.powers.slice(0, bossPressure);
          }
        } else if (ev.kind === "challenge" && ev.status === "started" && ev.progress) {
          base.challenge = {
            progress: {
              rows: ev.progress.rows.map((r) => ({ ...r })),
              needed: ev.progress.needed,
              successes: ev.progress.successes,
              failures: ev.progress.failures,
              outcome: ev.progress.outcome,
              ...(ev.progress.bonus ? { bonus: ev.progress.bonus } : {})
            }
          };
        } else if (ev.kind === "suspicious" && !ev.revealed) {
          base.skills = [...ev.skills];
        } else if (ev.kind === "mission") {
          base.mission = describePlaneMission(
            state.missions.find(({ planeId }) => planeId === state.planeId)
          );
        }
        if (ev.revealed) {
          base.revealed = { ...ev.revealed };
          if (ev.revealed.pressure) base.revealed.pressure = { ...ev.revealed.pressure };
        }
        if (ev.surprised) base.surprised = true;
        if (ev.optional) base.optional = true;
        if (ev.treasure) base.treasure = { ...ev.treasure };
        return base;
      }),
      containSkill: state.containSkill,
      containSent: state.containSent,
      remaining,
      hasStartedEvent,
      canDescend
    };
  }

  function setParty(ids) {
    if (!Array.isArray(ids) || ids.length === 0) return false;
    const allowed = new Set(CHARACTER_IDS);
    if (!ids.every((id) => typeof id === "string" && allowed.has(id))) return false;
    const nextIds = new Set(ids);
    if (nextIds.size !== ids.length) return false;

    const existing = new Map(state.characters.map((char) => [char.id, char]));
    const removed = state.characters.filter((char) => !nextIds.has(char.id));
    for (const char of removed) {
      if (char.status === "sent" && char.target && char.target !== "contain") {
        const ev = findEvent(char.target);
        if (ev && ev.status === "started") return false;
      }
    }
    for (const char of removed) {
      detachCharacter(char);
    }

    state.characters = CHARACTER_IDS
      .filter((id) => nextIds.has(id))
      .map((id) => existing.get(id) ?? {
        id,
        status: "free",
        target: null
      });
    return true;
  }

  /** Quadro do começo da expedição. Vazio depois que o grupo escolheu. */
  function getMissionBoard() {
    if (state.missions !== null || state.floor > LAST_PLANES_FLOOR) return { offers: [], limit: 0 };
    return {
      offers: getMissionOffers({ seed: state.seed, floor: state.floor }),
      limit: getMissionLimit(state.floor)
    };
  }

  /** Aceita os pedidos dos planos indicados, até o limite, e fecha o quadro. */
  function acceptMissions(planeIds) {
    const { offers, limit } = getMissionBoard();
    if (offers.length === 0 || !Array.isArray(planeIds)) return false;
    if (planeIds.length > limit || new Set(planeIds).size !== planeIds.length) return false;
    const chosen = offers.filter(({ planeId }) => planeIds.includes(planeId));
    if (chosen.length !== planeIds.length) return false;
    state.missions = chosen.map(({ planeId, id, step }) => ({ planeId, missionId: id, step, floor: null, done: false }));
    return true;
  }

  function getMissionStatus({ done, floor }) {
    if (done) return "done";
    if (floor !== null) return state.floor > floor ? "missed" : "open";
    // Plano ainda não visitado: a missão vale enquanto houver outra porta pela frente.
    const nextDoorFloor = state.location === "hall" ? state.floor : state.floor - getStep(state.floor) + 6;
    return nextDoorFloor > LAST_PLANES_FLOOR ? "missed" : "open";
  }

  /** Missões aceitas na expedição: "open", "done" ou "missed" (o grupo passou do andar ou não foi ao plano). */
  function getMissions() {
    return (state.missions ?? []).map((entry) => ({
      ...describePlaneMission({ ...entry, fromFloor: Math.min(state.floor, LAST_PLANES_FLOOR) }),
      status: getMissionStatus(entry)
    }));
  }

  function addFloorMission() {
    const entry = state.missions.find((mission) => isOpenMission(mission, state.planeId, state.floor));
    if (entry) state.events.push(createMissionEvent(entry));
  }

  function enterPlane(planeId) {
    if (state.location !== "hall") return false;
    if (state.donePlanes.includes(planeId)) return false;
    if (!getPlanesTier(state.floor)) return false;
    const plane = getPlayablePlane(planeId);
    if (!plane) return false;

    // Atravessar sem passar pelo quadro é seguir sem missões.
    state.missions ??= [];
    const mission = state.missions.find((entry) => entry.planeId === planeId);
    if (mission) mission.floor = state.floor + mission.step - 1;
    state.location = "floor";
    state.planeId = planeId;
    state.step = ((state.floor - 31) % 5) + 1;
    state.pressure = state.step - 1;
    state.dayOnFloor = 1;
    state.containAttempt = 0;
    state.containSent = null;
    state.containSkill = drawContainSkill(state.seed, state.floor, 0, null, plane);
    state.events = createFloorEvents(state.seed, state.floor, plane);
    addFloorMission();
    startPhenomenaDay(plane);

    for (const char of state.characters) {
      char.status = "free";
      char.target = null;
    }
    return true;
  }

  function send(characterIds, target) {
    if (state.location !== "floor") return false;
    if (!Array.isArray(characterIds) || characterIds.length === 0) return false;
    const uniqueIds = [...new Set(characterIds)];
    if (uniqueIds.length !== characterIds.length) return false;

    if (target === "contain") {
      if (uniqueIds.length !== 1) return false;
    } else {
      const ev = findEvent(target);
      if (!ev || ev.status !== "open") return false;
      if (ev.kind === "mission" && uniqueIds.length !== 1) return false;
    }

    const chars = uniqueIds.map(findCharacter);
    if (chars.some((c) => !c)) return false;

    for (const char of chars) {
      if (char.status === "exhausted") return false;
      if (char.status === "sent" && !isTargetOpen(char.target)) return false;
    }

    if (target === "contain") {
      const char = chars[0];
      if (state.containSent === char.id) return true;
      if (state.containSent) {
        const previous = findCharacter(state.containSent);
        if (previous) {
          previous.status = "free";
          previous.target = null;
        }
      }
      detachCharacter(char);
      char.status = "sent";
      char.target = "contain";
      state.containSent = char.id;
      return true;
    }

    const ev = findEvent(target);
    // Na missão cabe um só: quem chega troca de lugar com quem estava.
    if (ev.kind === "mission" && ev.sent[0] && ev.sent[0] !== chars[0].id) detachCharacter(findCharacter(ev.sent[0]));
    for (const char of chars) {
      if (char.status === "sent" && char.target === target) continue;
      detachCharacter(char);
      char.status = "sent";
      char.target = target;
      ev.sent.push(char.id);
    }
    return true;
  }

  function recall(characterId) {
    if (state.location !== "floor") return false;
    const char = findCharacter(characterId);
    if (!char || char.status !== "sent" || !isTargetOpen(char.target)) return false;
    detachCharacter(char);
    return true;
  }

  function beginEvent(ev, bonus = 0) {
    ev.status = "started";

    if (ev.kind === "combat" || ev.kind === "boss") {
      if (ev.id === "floor-50-boss") {
        const plane = getPlane(state.planeId);
        const baseCreatureId = plane.bosses[50].creatureId;
        const { guards, feed } = plane.finalBoss;
        const buildComposition = (pressure) => (pressure === 4
          ? [{ id: baseCreatureId, quantity: 1 }, { id: guards.id, quantity: guards.quantity }]
          : [{ id: baseCreatureId, quantity: 1 }]);

        if (!ev.node.resolvedEncounter) {
          ev.bossPressure = state.pressure;
          ev.node.fixedComposition.creatures = buildComposition(ev.bossPressure);
          resolveNodeEncounter(ev.node, {
            mapSeed: state.seed,
            profile: { id: PLANES_PROFILE_ID }
          });
          ev.node.resolvedEncounter.items[0].creatureData = feed(
            getCreatureById(baseCreatureId),
            ev.bossPressure
          );
        } else if (ev.bossPressure !== state.pressure) {
          const oldBossItem = ev.node.resolvedEncounter.items[0];
          ev.bossPressure = state.pressure;
          delete ev.node.resolvedEncounter;
          ev.node.fixedComposition.creatures = buildComposition(ev.bossPressure);
          resolveNodeEncounter(ev.node, {
            mapSeed: state.seed,
            profile: { id: PLANES_PROFILE_ID }
          });
          const newBossItem = ev.node.resolvedEncounter.items[0];
          newBossItem.creatureData = feed(
            getCreatureById(baseCreatureId),
            ev.bossPressure
          );
          if (oldBossItem?.unitDamage) {
            newBossItem.unitDamage = cloneJson(oldBossItem.unitDamage);
            ev.node.resolvedEncounter.temporaryAdjustments = true;
          }
          if (oldBossItem?.addedQuantity) {
            newBossItem.addedQuantity = oldBossItem.addedQuantity;
            newBossItem.quantity += oldBossItem.addedQuantity;
            ev.node.resolvedEncounter.temporaryAdjustments = true;
          }
        }
      } else {
        resolveNodeEncounter(ev.node, {
          mapSeed: state.seed,
          profile: { id: PLANES_PROFILE_ID }
        });
      }
      if (ev.kind === "boss") {
        const boss = getPlane(state.planeId).bosses[state.floor];
        if (boss?.companions?.length && ev.node.resolvedEncounter?.budget) {
          ev.node.resolvedEncounter.budget.creatures = ev.node.challenge.creatures;
          ev.node.resolvedEncounter.budget.creaturesLabel = formatChallengeRating(ev.node.challenge.creatures);
        }
      }
      if (!state.firstCombatStarted) {
        state.firstCombatStarted = true;
        state.combatPhenomenaEventId = ev.id;
      }
    } else if (ev.kind === "challenge") {
      ev.attempt = (ev.attempt || 0) + 1;
      const rng = createRng(`${state.seed}:${ev.id}:testes:${ev.attempt}`);
      const selected = shuffle(rng, ev.skillsPool).slice(0, 3);
      const rows = selected.map((skill) => ({ skill, mark: null }));
      if (ev.id === state.riverEventId) {
        const crossingSkills = getPlane(state.planeId).crossing.skills;
        const available = crossingSkills.filter((skill) => !selected.includes(skill));
        const riverRng = createRng(`${state.seed}:${ev.id}:rio:${ev.attempt}`);
        rows.push({ skill: pick(riverRng, available.length ? available : crossingSkills), mark: null, river: true });
      }
      ev.progress = recomputeChallengeProgress({ rows, needed: rows.length, bonus });
    }
  }

  function startEvent(eventId) {
    if (state.location !== "floor") return false;
    const ev = findEvent(eventId);
    if (!ev || ev.status !== "open" || ev.sent.length === 0) return false;
    beginEvent(ev);
    return true;
  }

  function exhaustSentCharacters(ev) {
    for (const charId of ev.sent) {
      const char = findCharacter(charId);
      if (char) {
        char.status = "exhausted";
        char.target = null;
      }
    }
  }

  function awardTreasure(ev) {
    ev.treasure = {
      challenge: getPlanesTier(state.floor).challenge,
      seed: `${state.seed}:${ev.id}:tesouro`
    };
  }

  function resolveSuspicious(eventId, passed) {
    if (state.location !== "floor" || typeof passed !== "boolean") return false;
    const ev = findEvent(eventId);
    if (!ev || ev.kind !== "suspicious" || ev.status !== "started") return false;

    const { outcome, combat, challenge } = ev.reserved;
    ev.revealed = { scene: ev.title, outcome, passed };
    delete ev.reserved;
    delete ev.skills;
    if (outcome === "combat") {
      ev.kind = "combat";
      ev.title = combat.title;
      ev.text = combat.text;
      ev.node = combat.node;
      if (passed) ev.surprised = true;
      beginEvent(ev);
    } else if (outcome === "challenge") {
      ev.kind = "challenge";
      ev.title = challenge.title;
      ev.text = challenge.text;
      ev.skillsPool = challenge.skillsPool;
      ev.attempt = 0;
      beginEvent(ev, Number(passed));
    } else {
      const before = state.pressure;
      if (outcome === "pressure-up" && !passed) state.pressure = Math.min(4, state.pressure + 1);
      if (outcome === "pressure-down" && passed) state.pressure = Math.max(0, state.pressure - 1);
      if (outcome === "pressure-up" || outcome === "pressure-down") {
        ev.revealed.pressure = { before, after: state.pressure };
      }
      if (outcome === "treasure" && passed) awardTreasure(ev);
      exhaustSentCharacters(ev);
      ev.status = "done";
    }
    return { outcome, passed };
  }

  function resolveMission(eventId, done) {
    if (state.location !== "floor" || typeof done !== "boolean") return false;
    const ev = findEvent(eventId);
    if (!ev || ev.kind !== "mission" || ev.status !== "started") return false;

    exhaustSentCharacters(ev);
    if (done) {
      ev.status = "done";
      state.missions.find((entry) => isOpenMission(entry, state.planeId, state.floor)).done = true;
    } else {
      ev.status = "open";
      ev.sent = [];
      if (ev.risky) state.pressure = Math.min(4, state.pressure + 1);
    }
    return true;
  }

  function resolveCombat(eventId, won) {
    if (state.location !== "floor") return false;
    const ev = findEvent(eventId);
    if (!ev || (ev.kind !== "combat" && ev.kind !== "boss") || ev.status !== "started") return false;

    if (state.combatPhenomenaEventId === ev.id) state.combatPhenomenaEventId = null;
    if (won && ev.kind === "boss") {
      if (state.planeId && !state.donePlanes.includes(state.planeId)) state.donePlanes.push(state.planeId);
      state.location = "hall";
      state.planeId = null;
      state.step = null;
      state.floor += 1;
      state.pressure = 0;
      state.dayOnFloor = 1;
      state.expeditionDays += 1;
      state.events = [];
      state.phenomena = [];
      state.riverEventId = null;
      state.firstCombatStarted = false;
      state.containSkill = null;
      state.containAttempt = 0;
      state.containSent = null;
      for (const char of state.characters) {
        char.status = "free";
        char.target = null;
      }
      return true;
    }

    exhaustSentCharacters(ev);
    if (ev.surprised) delete ev.surprised;
    if (won) {
      ev.status = "done";
      if (ev.optional) awardTreasure(ev);
    } else {
      ev.status = "open";
      ev.sent = [];
    }

    return true;
  }

  function setChallengeMark(eventId, rowIndex, mark) {
    if (state.location !== "floor") return false;
    if (mark !== "success" && mark !== "failure" && mark !== null) return false;
    const ev = findEvent(eventId);
    if (!ev || ev.kind !== "challenge" || ev.status !== "started" || !ev.progress) return false;
    if (!Number.isInteger(rowIndex) || rowIndex < 0 || rowIndex >= ev.progress.rows.length) return false;

    ev.progress.rows[rowIndex].mark = mark;
    ev.progress = recomputeChallengeProgress(ev.progress);
    return true;
  }

  function finishChallenge(eventId) {
    if (state.location !== "floor") return false;
    const ev = findEvent(eventId);
    if (!ev || ev.kind !== "challenge" || ev.status !== "started" || !ev.progress?.outcome) return false;

    exhaustSentCharacters(ev);
    if (ev.progress.outcome === "won") {
      ev.status = "done";
    } else {
      ev.status = "open";
      ev.sent = [];
      ev.progress = null;
    }

    return true;
  }

  function resolveContain(result) {
    if (state.location !== "floor" || !state.containSent) return false;
    if (!(result in CONTAIN_DELTAS)) return false;

    const delta = CONTAIN_DELTAS[result];
    state.pressure = Math.max(0, Math.min(4, state.pressure + delta));

    const char = findCharacter(state.containSent);
    if (char) {
      char.status = "exhausted";
      char.target = null;
    }
    state.containSent = null;

    const plane = getPlane(state.planeId);
    state.containAttempt += 1;
    state.containSkill = drawContainSkill(state.seed, state.floor, state.containAttempt, state.containSkill, plane);
    return true;
  }

  function endDay() {
    if (state.location !== "floor") return false;
    if (state.events.some((e) => e.status === "started")) return false;

    for (const char of state.characters) {
      char.status = "free";
      char.target = null;
    }

    state.containSent = null;

    for (const ev of state.events) {
      if (ev.status === "open") {
        ev.sent = [];
        if ((ev.kind === "combat" || ev.kind === "boss") && ev.node?.resolvedEncounter) {
          ev.node.resolvedEncounter = withoutCombatAdjustments(ev.node.resolvedEncounter);
        }
      }
    }

    state.pressure = Math.min(4, state.pressure + 1);
    state.dayOnFloor += 1;
    state.expeditionDays += 1;
    startPhenomenaDay(getPlane(state.planeId));
    return true;
  }

  function descend() {
    if (state.location !== "floor" || state.step >= 5) return false;
    if (state.events.some((ev) => ev.status === "started" || isRequiredPending(ev))) return false;

    const plane = getPlane(state.planeId);
    state.floor += 1;
    state.step += 1;
    state.pressure = state.step - 1;
    state.dayOnFloor = 1;
    state.containAttempt = 0;

    for (const char of state.characters) {
      detachCharacter(char);
    }

    state.containSkill = drawContainSkill(state.seed, state.floor, 0, null, plane);
    state.events = createFloorEvents(state.seed, state.floor, plane);
    addFloorMission();
    startPhenomenaDay(plane);
    return true;
  }

  function exportSessionState() {
    return cloneJson(state);
  }

  return {
    initialize,
    getSnapshot,
    getMissions,
    getMissionBoard,
    acceptMissions,
    setParty,
    enterPlane,
    send,
    recall,
    startEvent,
    resolveSuspicious,
    resolveMission,
    resolveCombat,
    setChallengeMark,
    finishChallenge,
    resolveContain,
    endDay,
    descend,
    exportSessionState
  };
}
