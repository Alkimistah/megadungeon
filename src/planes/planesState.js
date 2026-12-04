import { getCreatureById } from "../creatureCatalog/index.js";
import { getEncounterForSave } from "../encounterCreatureHealth.js";
import { pickEncounterGroupComposition } from "../encounterGroupComposition.js";
import { resolveNodeEncounter } from "../encounterResolver.js";
import { createRng, pick, randomInt } from "../random.js";
import { firePlane } from "./firePlane.js";
import { CHARACTER_IDS, getPlanesTier, PLANE_DOORS, PRESSURE_LEVELS } from "./planesContent.js";

const STATE_VERSION = 2;
const FLOOR_EVENT_COUNTS = [4, 4, 5, 6, 1];
const RIVER_SKILLS = ["Acrobacia", "Atletismo"];
const CONTAIN_DELTAS = {
  critical: -2,
  success: -1,
  failure: 0,
  fumble: 1
};

function shuffle(rng, list) {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = randomInt(rng, 0, i);
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function getPlaneById(planeId) {
  if (planeId === firePlane.id) return firePlane;
  return null;
}

function compositionKey(creatures) {
  return creatures
    .map((c) => `${c.id}:${c.quantity}`)
    .sort()
    .join(",");
}

function formatCombatText(entries) {
  return entries.map((e) => `${e.quantity}× ${e.creature.name}`).join(", ");
}

function pickUniqueComposition(catalog, target, rng, usedKeys) {
  for (let attempt = 0; attempt < 40; attempt += 1) {
    const entries = pickEncounterGroupComposition({
      catalog,
      target,
      type: null,
      ecology: null,
      profileId: "planes-31-50",
      rng
    });
    if (!entries?.length) continue;
    const key = compositionKey(entries.map((e) => ({ id: e.creature.id, quantity: e.quantity })));
    if (!usedKeys.has(key) || attempt === 39) {
      usedKeys.add(key);
      return entries;
    }
  }
  return null;
}

function createFloorEvents(seed, floor, plane) {
  const step = ((floor - 31) % 5) + 1;
  const rng = createRng(`${seed}:andar:${floor}`);

  if (step === 5) {
    const boss = plane.bosses[floor];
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
          environment: { terrain: { name: "Basalto", tacticalTile: "floor" }, climate: [] },
          challenge: {
            total: boss.challenge,
            encounter: boss.challenge,
            creatures: boss.challenge,
            trap: 0
          },
          fixedComposition: {
            creatures: [{ id: boss.creatureId, quantity: 1 }],
            traps: []
          }
        }
      }
    ];
  }

  const tier = getPlanesTier(floor);
  const totalEvents = FLOOR_EVENT_COUNTS[step - 1];
  const maxChallenges = Math.min(3, totalEvents - 2, plane.challenges.length);
  const numChallenges = randomInt(rng, 1, maxChallenges);
  const numCombats = totalEvents - numChallenges;

  const places = shuffle(rng, plane.places);
  const scenes = shuffle(rng, plane.challenges);
  const catalog = plane.roster.map((id) => getCreatureById(id)).filter(Boolean);
  const usedCompositions = new Set();

  const events = [];

  for (let i = 0; i < numCombats; i += 1) {
    const entries = pickUniqueComposition(catalog, tier.challenge, rng, usedCompositions);
    const fixedComposition = {
      creatures: entries.map((e) => ({ id: e.creature.id, quantity: e.quantity })),
      traps: []
    };
    const id = `floor-${floor}-combat-${i + 1}`;
    events.push({
      id,
      kind: "combat",
      title: places[i],
      text: formatCombatText(entries),
      status: "open",
      sent: [],
      node: {
        id: `planes-${floor}-${id}`,
        type: "normal",
        environment: { terrain: { name: "Basalto", tacticalTile: "floor" }, climate: [] },
        challenge: {
          total: tier.challenge,
          encounter: tier.challenge,
          creatures: tier.challenge,
          trap: 0
        },
        fixedComposition
      }
    });
  }

  for (let i = 0; i < numChallenges; i += 1) {
    const scene = scenes[i];
    events.push({
      id: `floor-${floor}-challenge-${i + 1}`,
      kind: "challenge",
      title: scene.title,
      text: scene.text,
      status: "open",
      sent: [],
      skillsPool: [...scene.skills],
      attempt: 0,
      progress: null
    });
  }

  return shuffle(rng, events);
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
  const targets = Object.hasOwn(plane.bosses, floor)
    ? []
    : events.filter((ev) => ev.status === "open" && isRiverTarget(ev));
  const candidates = plane.phenomena.filter(({ id }) => id !== "rio" || targets.length > 0);
  const tier = getPlanesTier(floor);
  const format = (text) => text.replaceAll("{cd}", tier.resistDc)
    .replaceAll("{colunas}", plane.columnDamage[tier.floors[0]]);
  const phenomena = shuffle(rng, candidates).slice(0, PRESSURE_LEVELS[pressure].phenomena)
    .map(({ id, name, when, text, combatText }) => ({
      id, name, when, text: format(text),
      ...(combatText ? { combatText: format(combatText) } : {})
    }));
  const riverEventId = phenomena.some(({ id }) => id === "rio") ? pick(rng, targets).id : null;
  return { phenomena, riverEventId };
}

function recomputeChallengeProgress(progress) {
  const { needed } = progress;
  const baseRows = progress.rows.slice(0, needed);
  const baseMarked = baseRows.every((row) => row.mark !== null);
  const baseFailures = baseRows.filter((row) => row.mark === "failure");

  let rows = baseRows.map((row) => ({ ...row }));

  if (baseMarked && baseFailures.length === 1) {
    const failed = baseFailures[0];
    const retry = progress.rows[needed];
    const mark = retry && retry.skill === failed.skill && retry.river === failed.river ? retry.mark : null;
    rows.push({ ...failed, mark });
  }

  const successes = rows.filter((row) => row.mark === "success").length;
  const failures = rows.filter((row) => row.mark === "failure").length;
  let outcome = null;
  if (successes >= needed) outcome = "won";
  else if (failures >= 2) outcome = "lost";

  return { rows, needed, successes, failures, outcome };
}

function validateSavedState(saved) {
  if (!saved || typeof saved !== "object" || Array.isArray(saved)) return false;
  if (saved.version !== STATE_VERSION) return false;
  if (typeof saved.seed !== "string" || !saved.seed) return false;
  if (saved.location !== "hall" && saved.location !== "floor") return false;
  if (!Number.isInteger(saved.floor) || saved.floor < 31) return false;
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

  for (const ev of saved.events) {
    if (!ev || typeof ev.id !== "string" || !["combat", "challenge", "boss"].includes(ev.kind)) return false;
    if (!["open", "started", "done"].includes(ev.status) || !Array.isArray(ev.sent)) return false;
    if (ev.kind !== "challenge") continue;
    if (ev.progress === null && ev.status !== "started") continue;
    const progress = ev.progress;
    if (!progress || ![3, 4].includes(progress.needed) || !Array.isArray(progress.rows)) return false;
    if (progress.rows.length < progress.needed || progress.rows.length > progress.needed + 1) return false;
    for (const [index, row] of progress.rows.entries()) {
      if (!row || typeof row.skill !== "string" || ![null, "success", "failure"].includes(row.mark)) return false;
      if (row.river !== undefined && (row.river !== true || !RIVER_SKILLS.includes(row.skill))) return false;
      if (index < progress.needed && (row.river === true) !== (index === 3)) return false;
    }
    if (ev.status === "started" && (progress.needed === 4) !== (saved.riverEventId === ev.id)) return false;
  }

  const seen = new Set();
  for (const phenomenon of saved.phenomena) {
    const source = firePlane.phenomena.find(({ id }) => id === phenomenon?.id);
    if (!source || seen.has(source.id) || typeof phenomenon.text !== "string") return false;
    if (phenomenon.name !== source.name || phenomenon.when !== source.when) return false;
    if (source.combatText ? typeof phenomenon.combatText !== "string" : phenomenon.combatText !== undefined) return false;
    seen.add(source.id);
  }
  if (seen.has("rio") !== (saved.riverEventId !== null)) return false;
  if (saved.riverEventId !== null && !saved.events.some((ev) => ev.id === saved.riverEventId && isRiverTarget(ev))) return false;
  if (saved.combatPhenomenaEventId !== null && (!saved.firstCombatStarted || !saved.events.some((ev) =>
    ev.id === saved.combatPhenomenaEventId && ev.status === "started" && (ev.kind === "combat" || ev.kind === "boss")
  ))) return false;
  if (saved.location === "hall" && (seen.size > 0 || saved.firstCombatStarted)) return false;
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

  function initialize({ seed, partySize = 6 } = {}, saved = null) {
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
      return;
    }

    const size = Number.isInteger(partySize) && partySize >= 1 && partySize <= 8 ? partySize : 6;
    state = {
      version: STATE_VERSION,
      seed: String(seed || "PLANOS"),
      location: "hall",
      planeId: null,
      floor: 31,
      step: null,
      pressure: 0,
      dayOnFloor: 1,
      expeditionDays: 1,
      characters: CHARACTER_IDS.slice(0, size).map((id) => ({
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
      containSent: null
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
    const remaining = state.events.filter((e) => e.status !== "done").length;
    const hasStartedEvent = state.events.some((e) => e.status === "started");
    const canDescend = state.location === "floor" && state.step < 5 && remaining === 0;

    return {
      seed: state.seed,
      location: state.location,
      planeId: state.planeId,
      floor: state.floor,
      step: state.step,
      pressure: state.pressure,
      dayOnFloor: state.dayOnFloor,
      expeditionDays: state.expeditionDays,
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
        } else if (ev.kind === "challenge" && ev.status === "started" && ev.progress) {
          base.challenge = {
            progress: {
              rows: ev.progress.rows.map((r) => ({ ...r })),
              needed: ev.progress.needed,
              successes: ev.progress.successes,
              failures: ev.progress.failures,
              outcome: ev.progress.outcome
            }
          };
        }
        return base;
      }),
      containSkill: state.containSkill,
      containSent: state.containSent,
      remaining,
      hasStartedEvent,
      canDescend
    };
  }

  function setPartySize(n) {
    if (!Number.isInteger(n) || n < 1 || n > 8) return false;
    const currentSize = state.characters.length;
    if (n === currentSize) return true;

    if (n < currentSize) {
      const removed = state.characters.slice(n);
      for (const char of removed) {
        if (char.status === "sent" && char.target && char.target !== "contain") {
          const ev = findEvent(char.target);
          if (ev && ev.status === "started") return false;
        }
      }
      for (const char of removed) {
        detachCharacter(char);
      }
      state.characters = state.characters.slice(0, n);
      return true;
    }

    for (let i = currentSize; i < n; i += 1) {
      state.characters.push({
        id: CHARACTER_IDS[i],
        status: "free",
        target: null
      });
    }
    return true;
  }

  function enterPlane(planeId) {
    if (state.location !== "hall") return false;
    if (!getPlanesTier(state.floor)) return false;
    const door = PLANE_DOORS.find((d) => d.id === planeId);
    const plane = getPlaneById(planeId);
    if (!door || !door.playable || !plane) return false;

    state.location = "floor";
    state.planeId = planeId;
    state.step = ((state.floor - 31) % 5) + 1;
    state.pressure = state.step - 1;
    state.dayOnFloor = 1;
    state.containAttempt = 0;
    state.containSent = null;
    state.containSkill = drawContainSkill(state.seed, state.floor, 0, null, plane);
    state.events = createFloorEvents(state.seed, state.floor, plane);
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

  function startEvent(eventId) {
    if (state.location !== "floor") return false;
    const ev = findEvent(eventId);
    if (!ev || ev.status !== "open" || ev.sent.length === 0) return false;

    ev.status = "started";

    if (ev.kind === "combat" || ev.kind === "boss") {
      resolveNodeEncounter(ev.node, {
        mapSeed: state.seed,
        profile: { id: "planes-31-50" }
      });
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
        const available = RIVER_SKILLS.filter((skill) => !selected.includes(skill));
        const riverRng = createRng(`${state.seed}:${ev.id}:rio:${ev.attempt}`);
        rows.push({ skill: pick(riverRng, available.length ? available : RIVER_SKILLS), mark: null, river: true });
      }
      ev.progress = recomputeChallengeProgress({ rows, needed: rows.length });
    }

    return true;
  }

  function resolveCombat(eventId, won) {
    if (state.location !== "floor") return false;
    const ev = findEvent(eventId);
    if (!ev || (ev.kind !== "combat" && ev.kind !== "boss") || ev.status !== "started") return false;

    if (state.combatPhenomenaEventId === ev.id) state.combatPhenomenaEventId = null;
    if (won && ev.kind === "boss") {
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

    for (const charId of ev.sent) {
      const char = findCharacter(charId);
      if (char) {
        char.status = "exhausted";
        char.target = null;
      }
    }

    if (won) {
      ev.status = "done";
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

    for (const charId of ev.sent) {
      const char = findCharacter(charId);
      if (char) {
        char.status = "exhausted";
        char.target = null;
      }
    }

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

    const plane = getPlaneById(state.planeId);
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
          ev.node.resolvedEncounter = getEncounterForSave(ev.node.resolvedEncounter);
        }
      }
    }

    state.pressure = Math.min(4, state.pressure + 1);
    state.dayOnFloor += 1;
    state.expeditionDays += 1;
    startPhenomenaDay(getPlaneById(state.planeId));
    return true;
  }

  function descend() {
    if (state.location !== "floor" || state.step >= 5) return false;
    if (state.events.some((e) => e.status !== "done")) return false;

    const plane = getPlaneById(state.planeId);
    state.floor += 1;
    state.step += 1;
    state.pressure = state.step - 1;
    state.dayOnFloor = 1;
    state.containAttempt = 0;

    if (state.containSent) {
      const char = findCharacter(state.containSent);
      if (char) {
        char.status = "free";
        char.target = null;
      }
      state.containSent = null;
    }

    state.containSkill = drawContainSkill(state.seed, state.floor, 0, null, plane);
    state.events = createFloorEvents(state.seed, state.floor, plane);
    startPhenomenaDay(plane);
    return true;
  }

  function exportSessionState() {
    return cloneJson(state);
  }

  return {
    initialize,
    getSnapshot,
    setPartySize,
    enterPlane,
    send,
    recall,
    startEvent,
    resolveCombat,
    setChallengeMark,
    finishChallenge,
    resolveContain,
    endDay,
    descend,
    exportSessionState
  };
}
