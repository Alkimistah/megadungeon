import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import test from "node:test";

import { createFireTacticalMap } from "../src/planes/fireMaps.js";
import { createPlanesState } from "../src/planes/planesState.js";
import { createRng, randomInt } from "../src/random.js";

// Gravado em d2df917, antes de o código conhecer mais de um plano, e refeito em 22/12/2026,
// quando a arma sorteada passou a manter o dano da ficha (só esse texto mudou).
const FIRE_HASH = "f4f3aa2e738db10a";

function canonical(value) {
  if (Array.isArray(value)) return value.map(canonical);
  if (value === null || typeof value !== "object") return value;
  return Object.fromEntries(Object.keys(value).sort()
    .filter((key) => value[key] !== undefined)
    .map((key) => [key, canonical(value[key])]));
}

function playExpedition(seed, record) {
  const state = createPlanesState();
  const rng = createRng(`${seed}:mesa`);
  state.initialize({ seed, partySize: 6 });

  for (let step = 0; step < 600; step += 1) {
    const snapshot = state.getSnapshot();
    if (snapshot.floor > 50) return snapshot.floor;
    if (snapshot.location === "hall") {
      state.initialize({}, { ...state.exportSessionState(), donePlanes: [] });
      state.enterPlane("fogo");
      continue;
    }
    record({ ...snapshot, donePlanes: undefined }, { ...state.exportSessionState(), donePlanes: undefined, missions: undefined });
    if (snapshot.canDescend) {
      state.descend();
      continue;
    }
    const free = snapshot.characters.find(({ status }) => status === "free");
    const open = snapshot.events.find((ev) => ev.status === "open" && !(ev.optional && rng() < 0.5));
    if (!free || !open) {
      state.endDay();
      continue;
    }
    if (rng() < 0.2) {
      state.send([free.id], "contain");
      state.resolveContain(["critical", "success", "failure", "fumble"][randomInt(rng, 0, 3)]);
      continue;
    }
    state.send([free.id], open.id);
    state.startEvent(open.id);
    if (open.kind === "suspicious") state.resolveSuspicious(open.id, rng() < 0.5);
    const ev = state.getSnapshot().events.find(({ id }) => id === open.id);
    if (ev.status !== "started") continue;
    record(ev);
    if (ev.kind === "challenge") {
      for (let row = 0; row < 5; row += 1) state.setChallengeMark(ev.id, row, rng() < 0.8 ? "success" : "failure");
      state.finishChallenge(ev.id);
    } else {
      record(createFireTacticalMap(ev, { seed, river: ev.river }));
      state.resolveCombat(ev.id, rng() < 0.75);
    }
  }
  return state.getSnapshot().floor;
}

test("plano do fogo: 40 expedições de 31 a 50 idênticas às de antes da etapa 3", () => {
  const digest = createHash("sha256");
  const record = (...values) => digest.update(JSON.stringify(canonical(values)));
  for (let i = 0; i < 40; i += 1) assert.equal(playExpedition(`ouro-${i}`, record), 51);
  assert.equal(digest.digest("hex").slice(0, 16), FIRE_HASH);
});
