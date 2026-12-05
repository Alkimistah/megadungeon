import test from "node:test";
import assert from "node:assert/strict";
import { PLANE_DOORS, PRESSURE_LEVELS, PLANES_TIERS, getPlanesTier } from "../src/planes/planesContent.js";
import { firePlane, getFireRoster } from "../src/planes/firePlane.js";
import { BOSS_PRESSURE_POWERS, getFedBossCreature } from "../src/planes/fireBoss.js";
import { createPlanesState, drawDayPhenomena } from "../src/planes/planesState.js";
import { getPlane, getPlayablePlane } from "../src/planes/planesRegistry.js";
import { getCreatureById } from "../src/creatureCatalog/index.js";
import { calculateCombatND } from "../src/challenge.js";
import { withCreatureAdded, withCreatureHealthChange } from "../src/encounterCreatureHealth.js";
import { createNodeTacticalMap } from "../src/nodeTacticalMap.js";
import { createTacticalEncounterSession } from "../src/tacticalEncounterSession.js";
import { createFireTacticalMap } from "../src/planes/fireMaps.js";
import { rollIslandSectorTreasure } from "../src/archipelagoSectorTreasure.js";

function getEvent(state, id) {
  return state.getSnapshot().events.find((event) => event.id === id);
}

function winChallenge(state, id) {
  const { rows, needed, bonus = 0 } = getEvent(state, id).challenge.progress;
  for (const index of rows.slice(0, needed - bonus).keys()) {
    assert.equal(state.setChallengeMark(id, index, "success"), true);
  }
  assert.equal(state.finishChallenge(id), true);
}

function winStartedEvent(state, { id, kind }) {
  if (kind === "suspicious") {
    assert.ok(state.resolveSuspicious(id, true));
    const revealed = getEvent(state, id);
    if (revealed.status === "done") return;
    kind = revealed.kind;
  }
  if (kind === "challenge") winChallenge(state, id);
  else assert.equal(state.resolveCombat(id, true), true);
}

function winOpenEvents(state, { skipOptional = false } = {}) {
  for (const event of state.getSnapshot().events.filter((ev) => ev.status === "open" && !(skipOptional && ev.optional))) {
    const character = state.getSnapshot().characters.find(({ status }) => status === "free");
    if (!character) assert.equal(state.endDay(), true);
    startWith(state, event.id, character?.id ?? "azul");
    winStartedEvent(state, event);
  }
}

// Na mesa, cada plano só se joga uma vez por expedição. Aqui o Fogo se repete para cobrir os quatro patamares.
function enterFireAgain(state) {
  state.initialize({}, { ...state.exportSessionState(), donePlanes: [] });
  return state.enterPlane("fogo");
}

function enterFire(seed, floor = 31) {
  const state = createPlanesState();
  state.initialize({ seed, partySize: 8 });
  assert.equal(state.enterPlane("fogo"), true);
  while (state.getSnapshot().floor < floor) {
    winOpenEvents(state);
    if (state.getSnapshot().location === "hall") assert.equal(enterFireAgain(state), true);
    else assert.equal(state.descend(), true);
  }
  return state;
}

function findPhenomenaDay(predicate, { floor = 31, day = 2 } = {}) {
  for (let i = 0; i < 200; i += 1) {
    const state = enterFire(`fenômenos:${i}`, floor);
    while (state.getSnapshot().dayOnFloor < day) assert.equal(state.endDay(), true);
    if (predicate(state.getSnapshot(), state)) return state;
  }
  assert.fail(`Nenhuma seed encontrada para o andar ${floor}, dia ${day}.`);
}

function hasPhenomenon(snapshot, id) {
  return snapshot.phenomena.some((phenomenon) => phenomenon.id === id);
}

test("conteúdo: sensações idênticas à spec, criaturas no catálogo com ND esperado e patamares", () => {
  const expectedSensations = {
    fogo: "O suor seca antes de escorrer. A porta estala como lenha no fogo, e o calor do chão atravessa as botas.",
    agua: "O chão está molhado, e a porta geme como casco de navio. O ar tem gosto de sal e fica mais frio a cada passo.",
    terra: "O chão treme de leve, e cai poeira do arco da porta. O ar cheira a terra molhada e a pedra recém-quebrada.",
    ar: "O vento assobia por baixo da porta e puxa as capas. Por um instante, os pés de todos ficam leves demais.",
    trevas: "A luz das tochas se inclina para a porta e encolhe. Vozes baixas pedem para o grupo se aproximar.",
    luz: "Não existem sombras aqui. A claridade passa pela porta fechada e continua ali mesmo de olhos fechados."
  };

  assert.deepEqual(PLANE_DOORS.map((d) => d.id), ["fogo", "agua", "terra", "ar", "trevas", "luz"]);
  for (const door of PLANE_DOORS) {
    assert.equal(door.sensation, expectedSensations[door.id]);
    assert.equal(door.playable, ["fogo", "agua"].includes(door.id));
    if (door.id === "fogo") assert.equal(door.rule, null);
    else assert.ok(door.rule?.title && door.rule?.text);
    assert.equal(door.region.length, 2);
  }

  assert.equal(PRESSURE_LEVELS.length, 5);
  assert.equal(PRESSURE_LEVELS[0].rest, "descanso normal");
  assert.equal(PRESSURE_LEVELS[2].rest, "descanso ruim");
  assert.equal(PRESSURE_LEVELS[4].rest, "sem descanso");

  const expected31 = [
    "cao-do-inferno-nd-6", "diabrete-explosivo-nd-5", "pakk-nd-7", "salamandra-plebeia-nd-5",
    "salamandra-guerreira", "salamandra-nobre", "dracomante", "uraghian-jovem",
    "uraghian-adulto", "centopeia-dragao", "ber-baram", "mashin-samurai-nd-6",
    "golem-de-ferro-nd-8", "fenix-nd-9", "gigante-do-fogo-nd-9", "hidra-nd-9"
  ];
  const expected41 = [
    "cao-do-inferno-nd-8", "diabrete-explosivo-nd-8", "pakk-nd-9", "salamandra-plebeia-nd-8",
    "salamandra-guerreira-nd-9", "salamandra-nobre-nd-10", "dracomante-nd-8", "uraghian-jovem-nd-8",
    "uraghian-adulto-nd-10", "centopeia-dragao-nd-9", "ber-baram-nd-10", "mashin-samurai-nd-8",
    "golem-de-ferro", "fenix", "gigante-do-fogo", "hidra-nd-11"
  ];
  assert.deepEqual([...firePlane.rosters[31]].sort(), [...expected31].sort());
  assert.deepEqual([...firePlane.rosters[41]].sort(), [...expected41].sort());
  for (const id of [...expected31, ...expected41]) {
    const creature = getCreatureById(id);
    assert.ok(creature, `criatura ausente: ${id}`);
  }

  const boss35 = getCreatureById(firePlane.bosses[35].creatureId);
  const boss40 = getCreatureById(firePlane.bosses[40].creatureId);
  assert.equal(boss35.id, "rhayrachay");
  assert.equal(boss35.challengeRating, 11);
  assert.equal(boss40.id, "gizzehi");
  assert.equal(boss40.challengeRating, 12);

  assert.equal(getPlanesTier(34).dc, 24);
  assert.equal(getPlanesTier(36).challenge, 10);
  assert.equal(getPlanesTier(41).challenge, 11);
  assert.equal(PLANES_TIERS.length, 4);
});

test("elenco por andar", () => {
  const expectedBookND = {
    "salamandra-guerreira": 6,
    "salamandra-nobre": 8,
    dracomante: 5,
    "uraghian-jovem": 5,
    "uraghian-adulto": 8,
    "centopeia-dragao": 7,
    "ber-baram": 8,
    "golem-de-ferro": 10,
    fenix: 10,
    "gigante-do-fogo": 11
  };
  for (let floor = 31; floor <= 50; floor += 1) {
    const roster = getFireRoster(floor);
    if (floor <= 40) {
      assert.equal(roster.length, 16, `andar ${floor}`);
      assert.deepEqual(roster, firePlane.rosters[31]);
    } else if (floor <= 45) {
      assert.equal(roster.length, 15, `andar ${floor}`);
      assert.equal(roster.includes("gigante-do-fogo"), false, `andar ${floor}`);
    } else {
      assert.equal(roster.length, 16, `andar ${floor}`);
      assert.deepEqual(roster, firePlane.rosters[41]);
    }
    for (const id of roster) {
      const creature = getCreatureById(id);
      assert.ok(creature, `criatura ausente: ${id}`);
      const match = /-nd-(\d+)$/.exec(id);
      const expectedCR = match ? Number(match[1]) : expectedBookND[id];
      assert.equal(creature.challengeRating, expectedCR, id);
    }
  }
});

test("patamares", () => {
  assert.equal(getPlanesTier(30), null);
  assert.equal(getPlanesTier(51), null);
  assert.deepEqual(PLANES_TIERS.map((t) => t.challenge), [9, 10, 11, 12]);
  assert.deepEqual(PLANES_TIERS.map((t) => t.dc), [24, 25, 26, 27]);
  assert.deepEqual(PLANES_TIERS.map((t) => t.resistDc), [28, 30, 31, 33]);
  assert.deepEqual(firePlane.initiativeDamage, { 31: "8d6", 36: "9d6", 41: "10d6", 46: "11d6" });
  for (const [floor, cd, damage] of [
    [32, 28, "8d6"],
    [37, 30, "9d6"],
    [42, 31, "10d6"],
    [47, 33, "11d6"]
  ]) {
    const state = findPhenomenaDay((snap) => hasPhenomenon(snap, "colunas"), { floor, day: 1 });
    const { text, combatText } = state.getSnapshot().phenomena.find(({ id }) => id === "colunas");
    assert.match(text, new RegExp(`${damage} de fogo.*CD ${cd}`));
    assert.match(combatText, new RegExp(`${damage} de fogo.*CD ${cd}`));
  }
});

test("andares de 31 a 50", () => {
  const seenByTier = [[new Set(), new Set()], [new Set(), new Set()], [new Set(), new Set()], [new Set(), new Set()]];

  for (let i = 0; i < 200; i += 1) {
    const seed = `SEED-${i}`;
    const state = createPlanesState();
    state.initialize({ seed, partySize: 6 });
    assert.equal(state.enterPlane("fogo"), true);

    const expectedCounts = [4, 4, 5, 6, 1];
    const expectedPressures = [0, 1, 2, 3, 4];

    for (let floor = 31; floor <= 50; floor += 1) {
      const step = ((floor - 31) % 5) + 1;
      const tierIdx = Math.floor((floor - 31) / 5);
      const snap = state.getSnapshot();
      assert.equal(snap.step, step);
      assert.equal(snap.floor, floor);
      assert.equal(snap.pressure, expectedPressures[step - 1]);
      assert.equal(snap.remaining, expectedCounts[step - 1]);
      const optionalCount = Number(step === 2 || step === 4);
      assert.equal(snap.events.length, expectedCounts[step - 1] + optionalCount);

      if (step < 5) {
        const challenges = snap.events.filter((e) => e.kind === "challenge");
        const combats = snap.events.filter((e) => e.kind === "combat" && !e.optional);
        const suspicious = snap.events.filter((e) => e.kind === "suspicious");
        const optional = snap.events.filter((e) => e.optional);
        assert.equal(suspicious.length, step === 4 ? 2 : 1);
        assert.equal(optional.length, optionalCount);
        if (optionalCount) {
          assert.equal(optional[0].id, `floor-${floor}-treasure-1`);
          assert.equal(optional[0].kind, "combat");
          assert.equal(optional[0], snap.events.at(-1));
        }
        if (step === 3) {
          assert.ok([2, 3].includes(combats.length));
          assert.equal(combats.length + challenges.length, 4);
        } else {
          assert.equal(combats.length, step === 4 ? 3 : 2);
          assert.equal(challenges.length, 1);
        }

        const titles = new Set(snap.events.map((e) => e.title));
        assert.equal(titles.size, snap.events.length);

        const reserved = state.exportSessionState().events.filter((e) => e.kind === "suspicious").map((ev) => ev.reserved);
        const places = [...combats, ...optional, ...reserved.map(({ combat }) => combat)].map(({ title }) => title);
        const scenes = [...challenges, ...reserved.map(({ challenge }) => challenge)].map(({ title }) => title);
        assert.equal(new Set(places).size, places.length);
        assert.equal(new Set(scenes).size, scenes.length);
        assert.ok(places.every((title) => firePlane.places.includes(title)));
        assert.ok(scenes.every((title) => firePlane.challenges.some((scene) => scene.title === title)));

        const compositions = new Set();
        const tierChallenge = getPlanesTier(floor).challenge;
        for (const ev of [...combats, ...optional, ...reserved.map(({ combat }) => combat)]) {
          const comp = ev.node.fixedComposition.creatures;
          const compKey = comp.map((c) => `${c.id}:${c.quantity}`).sort().join(",");
          assert.equal(compositions.has(compKey), false);
          compositions.add(compKey);

          const totalEnemies = comp.reduce((sum, c) => sum + c.quantity, 0);
          assert.ok(totalEnemies >= 2 && totalEnemies <= 6);

          const nd = calculateCombatND(comp.map((c) => ({
            challengeRating: getCreatureById(c.id).challengeRating,
            quantity: c.quantity
          })));
          const expectedNd = tierChallenge + Number(Boolean(ev.optional));
          assert.equal(ev.node.challenge.total, expectedNd);
          assert.equal(nd, expectedNd);

          for (const c of comp) seenByTier[tierIdx][0].add(c.id);
        }

        // Resolve tudo para poder descer
        for (const ev of snap.events) {
          assert.equal(state.send(["azul"], ev.id), true);
          assert.equal(state.startEvent(ev.id), true);
          winStartedEvent(state, ev);
          assert.equal(state.endDay(), true);
        }
        assert.equal(state.descend(), true);
      } else {
        assert.equal(snap.events[0].kind, "boss");
        startWith(state, snap.events[0].id, "azul");
        winStartedEvent(state, snap.events[0]);
        if (floor < 50) assert.equal(enterFireAgain(state), true);
      }
    }
  }

  for (const [tierIdx, floor] of [[0, 31], [1, 36], [2, 41], [3, 46]]) {
    for (const id of getFireRoster(floor)) {
      assert.equal(seenByTier[tierIdx][0].has(id), true, `criatura não apareceu no patamar ${floor}: ${id}`);
    }
  }

  const a = createPlanesState();
  const b = createPlanesState();
  a.initialize({ seed: "IGUAL", partySize: 6 });
  b.initialize({ seed: "IGUAL", partySize: 6 });
  a.enterPlane("fogo");
  b.enterPlane("fogo");
  assert.deepEqual(
    a.getSnapshot().events.map((e) => ({ id: e.id, title: e.title, text: e.text })),
    b.getSnapshot().events.map((e) => ({ id: e.id, title: e.title, text: e.text }))
  );
});

test("mapa: 60 combates e os dois chefes têm uma peça por inimigo e não sobrepõem com 1 e 8 jogadores", () => {
  const nodes = [];

  for (let s = 0; s < 30 && nodes.length < 60; s += 1) {
    const state = createPlanesState();
    state.initialize({ seed: `MAP-${s}`, partySize: 6 });
    state.enterPlane("fogo");
    for (const ev of state.getSnapshot().events) {
      if (ev.kind === "combat" && nodes.length < 60) {
        state.send(["azul"], ev.id);
        state.startEvent(ev.id);
        nodes.push(ev.node);
        state.resolveCombat(ev.id, true);
        state.endDay();
      }
    }
  }

  // Adiciona os dois chefes (35 e 40)
  const bossState = createPlanesState();
  bossState.initialize({ seed: "BOSS-MAP", partySize: 6 });
  bossState.enterPlane("fogo");
  for (const targetBossFloor of [35, 40]) {
    if (targetBossFloor === 40) enterFireAgain(bossState);
    for (let step = 1; step <= 4; step += 1) {
      for (const ev of bossState.getSnapshot().events) {
        bossState.send(["azul"], ev.id);
        bossState.startEvent(ev.id);
        winStartedEvent(bossState, ev);
        bossState.endDay();
      }
      bossState.descend();
    }
    const boss = bossState.getSnapshot().events[0];
    bossState.send(["azul"], boss.id);
    bossState.startEvent(boss.id);
    nodes.push(boss.node);
    bossState.resolveCombat(boss.id, true);
  }

  assert.equal(nodes.length, 62);

  for (const node of nodes) {
    const expectedEnemies = node.resolvedEncounter.items
      .filter((item) => item.kind === "creature")
      .reduce((sum, item) => sum + (item.quantity || 1), 0);

    const map = createNodeTacticalMap(node);
    for (const partySize of [1, 8]) {
      const session = createTacticalEncounterSession();
      session.setPartySize(partySize);
      const tacticalState = session.openMap(`planes:${node.id}:${partySize}`, map);
      const enemies = tacticalState.pieces.filter((p) => p.kind === "enemy" || p.kind === "boss");
      const players = tacticalState.pieces.filter((p) => p.kind === "party");
      assert.equal(enemies.length, expectedEnemies);
      assert.equal(players.length, partySize);

      const coords = new Set(tacticalState.pieces.map((p) => `${p.x},${p.y}`));
      assert.equal(coords.size, tacticalState.pieces.length);
    }
  }
});

test("envio: enviar 3, trazer 1 de volta, mudar de evento, Conter com um só, recusar exausto/começado/resolvido/vazio", () => {
  const state = createPlanesState();
  state.initialize({ seed: "ENVIO-1", partySize: 6 });
  state.enterPlane("fogo");
  const snap0 = state.getSnapshot();
  const [ev1, ev2] = snap0.events;

  assert.equal(state.startEvent(ev1.id), false);
  assert.equal(state.send(["azul", "cinza", "amarelo"], ev1.id), true);
  assert.deepEqual(state.getSnapshot().events[0].sent, ["azul", "cinza", "amarelo"]);

  assert.equal(state.recall("cinza"), true);
  assert.deepEqual(state.getSnapshot().events[0].sent, ["azul", "amarelo"]);

  assert.equal(state.send(["amarelo"], ev2.id), true);
  assert.deepEqual(state.getSnapshot().events[0].sent, ["azul"]);
  assert.deepEqual(state.getSnapshot().events[1].sent, ["amarelo"]);

  assert.equal(state.send(["cinza", "preto"], "contain"), false);
  assert.equal(state.send(["cinza"], "contain"), true);
  assert.equal(state.getSnapshot().containSent, "cinza");
  assert.equal(state.send(["preto"], "contain"), true);
  assert.equal(state.getSnapshot().containSent, "preto");
  assert.equal(state.getSnapshot().characters.find((c) => c.id === "cinza").status, "free");

  // Conter exaure preto
  assert.equal(state.resolveContain("failure"), true);
  assert.equal(state.getSnapshot().characters.find((c) => c.id === "preto").status, "exhausted");
  assert.equal(state.send(["preto"], ev1.id), false);

  // Começar ev1 recusa enviar mais gente e recusa recall de azul
  assert.equal(state.startEvent(ev1.id), true);
  assert.equal(state.send(["cinza"], ev1.id), false);
  assert.equal(state.recall("azul"), false);
  assert.equal(state.send(["azul"], ev2.id), false);

  // Resolve ev1 e recusa enviar para evento resolvido
  if (ev1.kind === "combat") {
    assert.equal(state.resolveCombat(ev1.id, true), true);
  } else {
    state.setChallengeMark(ev1.id, 0, "success");
    state.setChallengeMark(ev1.id, 1, "success");
    state.setChallengeMark(ev1.id, 2, "success");
    state.finishChallenge(ev1.id);
  }
  assert.equal(state.send(["cinza"], ev1.id), false);
});

test("combate: startEvent preenche resolvedEncounter, não vencer mantém dano e exaure, endDay zera dano, vencer marca done", () => {
  const state = createPlanesState();
  state.initialize({ seed: "COMBATE-1", partySize: 6 });
  state.enterPlane("fogo");
  const combat = state.getSnapshot().events.find((e) => e.kind === "combat");

  assert.equal(combat.node.resolvedEncounter, undefined);
  assert.equal(state.send(["azul", "cinza"], combat.id), true);
  assert.equal(state.startEvent(combat.id), true);

  const started = state.getSnapshot().events.find((e) => e.id === combat.id);
  assert.ok(started.node.resolvedEncounter);
  assert.equal(started.node, combat.node);
  started.node.resolvedEncounter = withCreatureHealthChange(
    started.node.resolvedEncounter,
    started.node.resolvedEncounter.items[0],
    0,
    15
  );

  assert.equal(state.resolveCombat(combat.id, false), true);
  const reopened = state.getSnapshot().events.find((e) => e.id === combat.id);
  assert.equal(reopened.status, "open");
  assert.deepEqual(reopened.node.resolvedEncounter.items[0].unitDamage, { 0: 15 });
  assert.equal(state.getSnapshot().characters.find((c) => c.id === "azul").status, "exhausted");
  assert.equal(state.getSnapshot().characters.find((c) => c.id === "cinza").status, "exhausted");

  assert.equal(state.endDay(), true);
  const afterNight = state.getSnapshot().events.find((e) => e.id === combat.id);
  assert.equal(afterNight.node.resolvedEncounter.items[0].unitDamage, undefined);

  assert.equal(state.send(["amarelo"], combat.id), true);
  assert.equal(state.startEvent(combat.id), true);
  assert.equal(state.resolveCombat(combat.id, true), true);
  assert.equal(state.getSnapshot().events.find((e) => e.id === combat.id).status, "done");
});

test("desafio: vitória, derrota com 3ª vazia, 4ª linha com perícia que falhou, correção remove 4ª linha e reabertura sorteia nova tentativa", () => {
  const state = createPlanesState();
  state.initialize({ seed: "DESAFIO-1", partySize: 6 });
  state.enterPlane("fogo");
  const ch = state.getSnapshot().events.find((e) => e.kind === "challenge");

  assert.equal(ch.challenge, undefined);
  assert.equal(state.send(["azul"], ch.id), true);
  assert.equal(state.startEvent(ch.id), true);

  let prog = state.getSnapshot().events.find((e) => e.id === ch.id).challenge.progress;
  assert.equal(prog.rows.length, 3);
  assert.equal(state.finishChallenge(ch.id), false);

  // Sucesso, falha, sucesso -> abre 4ª linha com a perícia da linha 1
  const failedSkill = prog.rows[1].skill;
  assert.equal(state.setChallengeMark(ch.id, 0, "success"), true);
  assert.equal(state.setChallengeMark(ch.id, 1, "failure"), true);
  assert.equal(state.setChallengeMark(ch.id, 2, "success"), true);
  prog = state.getSnapshot().events.find((e) => e.id === ch.id).challenge.progress;
  assert.equal(prog.rows.length, 4);
  assert.equal(prog.rows[3].skill, failedSkill);
  assert.equal(prog.outcome, null);

  // Corrigir a falha para sucesso remove a 4ª linha e dá won
  assert.equal(state.setChallengeMark(ch.id, 1, "success"), true);
  prog = state.getSnapshot().events.find((e) => e.id === ch.id).challenge.progress;
  assert.equal(prog.rows.length, 3);
  assert.equal(prog.outcome, "won");

  // Volta para testar derrota com 2 falhas e 3ª linha vazia
  assert.equal(state.setChallengeMark(ch.id, 2, null), true);
  assert.equal(state.setChallengeMark(ch.id, 0, "failure"), true);
  assert.equal(state.setChallengeMark(ch.id, 1, "failure"), true);
  prog = state.getSnapshot().events.find((e) => e.id === ch.id).challenge.progress;
  assert.equal(prog.rows.length, 3);
  assert.equal(prog.rows[2].mark, null);
  assert.equal(prog.outcome, "lost");

  const firstRows = prog.rows.map((r) => r.skill);
  assert.equal(state.finishChallenge(ch.id), true);
  assert.equal(state.getSnapshot().events.find((e) => e.id === ch.id).status, "open");
  assert.equal(state.getSnapshot().characters.find((c) => c.id === "azul").status, "exhausted");

  // Recomeça e sorteia com tentativa 2
  assert.equal(state.send(["cinza"], ch.id), true);
  assert.equal(state.startEvent(ch.id), true);
  const secondRows = state.getSnapshot().events.find((e) => e.id === ch.id).challenge.progress.rows.map((r) => r.skill);
  assert.equal(secondRows.length, 3);
  assert.notDeepEqual(secondRows, []);
  assert.ok(firstRows.length === 3);

  assert.equal(state.setChallengeMark(ch.id, 0, "success"), true);
  assert.equal(state.setChallengeMark(ch.id, 1, "success"), true);
  assert.equal(state.setChallengeMark(ch.id, 2, "success"), true);
  assert.equal(state.finishChallenge(ch.id), true);
  assert.equal(state.getSnapshot().events.find((e) => e.id === ch.id).status, "done");
});

test("conter: quatro efeitos, limites 0 e 4, troca de perícia e funcionamento no andar do chefe", () => {
  const state = createPlanesState();
  state.initialize({ seed: "CONTER-1", partySize: 6 });
  state.enterPlane("fogo");

  const skill0 = state.getSnapshot().containSkill;
  assert.equal(state.resolveContain("success"), false);

  state.send(["azul"], "contain");
  assert.equal(state.resolveContain("critical"), true);
  assert.equal(state.getSnapshot().pressure, 0);
  const skill1 = state.getSnapshot().containSkill;
  assert.notEqual(skill1, skill0);

  state.send(["cinza"], "contain");
  assert.equal(state.resolveContain("fumble"), true);
  assert.equal(state.getSnapshot().pressure, 1);
  const skill2 = state.getSnapshot().containSkill;
  assert.notEqual(skill2, skill1);

  state.send(["amarelo"], "contain");
  assert.equal(state.resolveContain("failure"), true);
  assert.equal(state.getSnapshot().pressure, 1);

  state.send(["preto"], "contain");
  assert.equal(state.resolveContain("success"), true);
  assert.equal(state.getSnapshot().pressure, 0);

  // Sobe até o 4 e testa limite superior
  state.endDay();
  state.endDay();
  state.endDay();
  state.endDay();
  assert.equal(state.getSnapshot().pressure, 4);
  state.send(["azul"], "contain");
  assert.equal(state.resolveContain("fumble"), true);
  assert.equal(state.getSnapshot().pressure, 4);

  // Avança até o andar 35 (chefe) e testa conter lá
  for (let step = 1; step <= 4; step += 1) {
    state.endDay();
    for (const ev of state.getSnapshot().events) {
      state.send(["azul"], ev.id);
      state.startEvent(ev.id);
      winStartedEvent(state, ev);
      state.endDay();
    }
    state.descend();
  }
  assert.equal(state.getSnapshot().step, 5);
  assert.equal(state.getSnapshot().pressure, 4);
  state.send(["cinza"], "contain");
  assert.equal(state.resolveContain("critical"), true);
  assert.equal(state.getSnapshot().pressure, 2);
});

test("dia: pressão 4 continua 4, contadores e recusa com evento começado", () => {
  const state = createPlanesState();
  state.initialize({ seed: "DIA-1", partySize: 6 });
  state.enterPlane("fogo");
  assert.equal(state.getSnapshot().dayOnFloor, 1);
  assert.equal(state.getSnapshot().expeditionDays, 1);

  const ev = state.getSnapshot().events[0];
  state.send(["azul"], ev.id);
  state.startEvent(ev.id);
  assert.equal(state.endDay(), false);

  if (ev.kind === "combat") state.resolveCombat(ev.id, true);
  else {
    state.setChallengeMark(ev.id, 0, "success");
    state.setChallengeMark(ev.id, 1, "success");
    state.setChallengeMark(ev.id, 2, "success");
    state.finishChallenge(ev.id);
  }
  assert.equal(state.endDay(), true);
  assert.equal(state.getSnapshot().dayOnFloor, 2);
  assert.equal(state.getSnapshot().expeditionDays, 2);
  assert.equal(state.getSnapshot().pressure, 1);

  state.endDay();
  state.endDay();
  state.endDay();
  assert.equal(state.getSnapshot().pressure, 4);
  state.endDay();
  assert.equal(state.getSnapshot().pressure, 4);
});

test("grupo: setPartySize(4) remove verde enviado, recusa em evento começado, aceita 1..8 e recusa 0, 9 e 2.5", () => {
  const state = createPlanesState();
  state.initialize({ seed: "GRUPO-1", partySize: 6 });
  state.enterPlane("fogo");
  const ev = state.getSnapshot().events[0];

  assert.equal(state.setPartySize(0), false);
  assert.equal(state.setPartySize(9), false);
  assert.equal(state.setPartySize(2.5), false);
  assert.equal(state.setPartySize(8), true);
  assert.equal(state.getSnapshot().characters.length, 8);

  assert.equal(state.send(["verde"], ev.id), true);
  assert.equal(state.setPartySize(4), true);
  assert.equal(state.getSnapshot().characters.length, 4);
  assert.deepEqual(state.getSnapshot().events[0].sent, []);

  assert.equal(state.setPartySize(6), true);
  assert.equal(state.send(["verde"], ev.id), true);
  assert.equal(state.startEvent(ev.id), true);
  assert.equal(state.setPartySize(4), false);
  assert.equal(state.getSnapshot().characters.length, 6);
});

test("descida e chefe: descend recusado pendente, exausto continua exausto, chefe 35 -> 36 e chefe 40 -> 41", () => {
  const state = createPlanesState();
  state.initialize({ seed: "CHEFE-1", partySize: 6 });
  assert.equal(state.enterPlane("terra"), false);
  assert.equal(state.enterPlane("fogo"), true);

  // Resolver 4 eventos sem encerrar o dia para testar exaustão na descida
  const firstEvents = state.getSnapshot().events;
  assert.equal(state.descend(), false);

  const ids = ["azul", "cinza", "amarelo", "preto"];
  firstEvents.forEach((ev, idx) => {
    state.send([ids[idx]], ev.id);
    state.startEvent(ev.id);
    winStartedEvent(state, ev);
  });
  state.send(["verde"], "contain");
  assert.equal(state.descend(), true);
  assert.equal(state.getSnapshot().floor, 32);
  assert.equal(state.getSnapshot().dayOnFloor, 1);
  assert.equal(state.getSnapshot().expeditionDays, 1);
  assert.equal(state.getSnapshot().characters.find((c) => c.id === "azul").status, "exhausted");
  assert.equal(state.getSnapshot().characters.find((c) => c.id === "verde").status, "free");

  // Segue até o chefe do 35
  for (let step = 2; step <= 4; step += 1) {
    state.endDay();
    for (const ev of state.getSnapshot().events) {
      state.send(["azul"], ev.id);
      state.startEvent(ev.id);
      winStartedEvent(state, ev);
      state.endDay();
    }
    state.descend();
  }

  const daysBeforeBoss35 = state.getSnapshot().expeditionDays;
  const boss35 = state.getSnapshot().events[0];
  state.send(["azul"], boss35.id);
  state.startEvent(boss35.id);
  assert.equal(state.resolveCombat(boss35.id, true), true);

  let snap = state.getSnapshot();
  assert.equal(snap.location, "hall");
  assert.equal(snap.floor, 36);
  assert.equal(snap.planeId, null);
  assert.equal(snap.step, null);
  assert.equal(snap.expeditionDays, daysBeforeBoss35 + 1);

  // Entra no 36 e vai até o 40
  assert.equal(enterFireAgain(state), true);
  for (let step = 1; step <= 4; step += 1) {
    for (const ev of state.getSnapshot().events) {
      state.send(["azul"], ev.id);
      state.startEvent(ev.id);
      winStartedEvent(state, ev);
      state.endDay();
    }
    state.descend();
  }

  const boss40 = state.getSnapshot().events[0];
  state.send(["azul"], boss40.id);
  state.startEvent(boss40.id);
  assert.equal(state.resolveCombat(boss40.id, true), true);

  snap = state.getSnapshot();
  assert.equal(snap.location, "hall");
  assert.equal(snap.floor, 41);
  assert.equal(enterFireAgain(state), true);
});

test("salvamento: 11 pontos mantêm snapshot idêntico após JSON roundtrip e permitem próxima ação; estado inválido lança erro", () => {
  const roundtrip = (state) => {
    const raw = JSON.parse(JSON.stringify(state.exportSessionState()));
    const restored = createPlanesState();
    restored.initialize({ seed: "IGNORED", partySize: 6 }, raw);
    assert.deepEqual(restored.getSnapshot(), JSON.parse(JSON.stringify(state.getSnapshot())));
    return restored;
  };

  assert.throws(() => createPlanesState().initialize({ seed: "X" }, { invalid: true }));
  assert.throws(() => createPlanesState().initialize({ seed: "X" }, "bad"));

  // 1. Salão
  let s = createPlanesState();
  s.initialize({ seed: "SAVE-1", partySize: 6 });
  s = roundtrip(s);
  assert.equal(s.enterPlane("fogo"), true);

  // 2. Enviados
  const combat = s.getSnapshot().events.find((e) => e.kind === "combat");
  const challenge = s.getSnapshot().events.find((e) => e.kind === "challenge");
  s.send(["azul", "cinza"], combat.id);
  s.send(["amarelo"], challenge.id);
  s = roundtrip(s);
  assert.equal(s.startEvent(combat.id), true);

  // 3. Combate ferido
  const woundedCombat = s.getSnapshot().events.find((e) => e.id === combat.id);
  woundedCombat.node.resolvedEncounter = withCreatureHealthChange(
    woundedCombat.node.resolvedEncounter,
    woundedCombat.node.resolvedEncounter.items[0],
    0,
    12
  );
  s = roundtrip(s);
  assert.deepEqual(
    s.getSnapshot().events.find((e) => e.id === combat.id).node.resolvedEncounter.items[0].unitDamage,
    { 0: 12 }
  );
  assert.equal(s.resolveCombat(combat.id, true), true);

  // 4. Desafio com 2 marcas
  assert.equal(s.startEvent(challenge.id), true);
  assert.equal(s.setChallengeMark(challenge.id, 0, "success"), true);
  assert.equal(s.setChallengeMark(challenge.id, 1, "failure"), true);
  s = roundtrip(s);
  assert.equal(s.setChallengeMark(challenge.id, 2, "success"), true);
  assert.equal(s.setChallengeMark(challenge.id, 3, "success"), true);
  assert.equal(s.finishChallenge(challenge.id), true);

  // 5. Fim do dia
  assert.equal(s.endDay(), true);
  s = roundtrip(s);

  // 6. Andar resolvido
  for (const ev of s.getSnapshot().events) {
    if (ev.status === "done") continue;
    s.send(["azul"], ev.id);
    s.startEvent(ev.id);
    winStartedEvent(s, ev);
    s.endDay();
  }
  s = roundtrip(s);
  assert.equal(s.descend(), true);

  // 7. Salão em 36
  for (let step = 2; step <= 4; step += 1) {
    for (const ev of s.getSnapshot().events) {
      s.send(["azul"], ev.id);
      s.startEvent(ev.id);
      winStartedEvent(s, ev);
      s.endDay();
    }
    s.descend();
  }
  const boss = s.getSnapshot().events[0];
  s.send(["azul"], boss.id);
  s.startEvent(boss.id);
  s.resolveCombat(boss.id, true);
  s = roundtrip(s);
  assert.equal(s.getSnapshot().floor, 36);
  assert.equal(enterFireAgain(s), true);

  // 8. Desafio com rio já começado
  s = findPhenomenaDay(({ events }) => events.some((ev) => ev.kind === "challenge" && ev.river));
  const riverId = s.getSnapshot().riverEventId;
  assert.equal(s.send(["azul"], riverId), true);
  assert.equal(s.startEvent(riverId), true);
  assert.equal(s.setChallengeMark(riverId, 3, "success"), true);
  s = roundtrip(s);
  assert.equal(getEvent(s, riverId).challenge.progress.needed, 4);
  assert.deepEqual(getEvent(s, riverId).challenge.progress.rows[3].mark, "success");
  winChallenge(s, riverId);

  // 9. Cena suspeita começada, com o resultado ainda oculto.
  const pending = findSuspicious("challenge");
  const { state: original, event } = pending;
  startWith(original, event.id, "azul");
  s = roundtrip(original);
  assert.equal(getEvent(s, event.id).kind, "suspicious");
  assert.deepEqual(s.exportSessionState(), original.exportSessionState());
  assert.deepEqual(original.resolveSuspicious(event.id, true), { outcome: "challenge", passed: true });
  assert.deepEqual(s.resolveSuspicious(event.id, true), { outcome: "challenge", passed: true });
  assert.deepEqual(s.getSnapshot(), original.getSnapshot());

  // 10. Cena já revelada como desafio, com bônus.
  s = roundtrip(s);
  assert.equal(getEvent(s, event.id).challenge.progress.bonus, 1);
  assert.equal(s.resolveSuspicious(event.id, true), false);
  winChallenge(s, event.id);

  // 11. Tesouro guardado vencido.
  s = enterFire("tesouro-salvo", 32);
  const { id } = s.getSnapshot().events.find(({ optional }) => optional);
  startWith(s, id);
  assert.equal(s.resolveCombat(id, true), true);
  s = roundtrip(s);
  assert.deepEqual(getEvent(s, id).treasure, { challenge: 9, seed: `tesouro-salvo:${id}:tesouro` });

  // 12. Salão do 41.
  s = enterFire("salao-41", 40);
  const boss40 = s.getSnapshot().events[0];
  startWith(s, boss40.id);
  assert.equal(s.resolveCombat(boss40.id, true), true);
  s = roundtrip(s);
  assert.equal(s.getSnapshot().location, "hall");
  assert.equal(s.getSnapshot().floor, 41);
  assert.equal(enterFireAgain(s), true);

  // 13. Chefe do 50 ferido e começado em Extrema.
  s = enterFire("chefe-50-salvo", 50);
  const boss50 = s.getSnapshot().events[0];
  startWith(s, boss50.id);
  const started50 = getEvent(s, boss50.id);
  assert.equal(started50.bossPressure, 4);
  started50.node.resolvedEncounter = withCreatureHealthChange(
    started50.node.resolvedEncounter,
    started50.node.resolvedEncounter.items[0],
    0,
    80
  );
  s = roundtrip(s);
  const restored50 = getEvent(s, boss50.id);
  assert.equal(restored50.bossPressure, 4);
  assert.deepEqual(restored50.bossPowers, BOSS_PRESSURE_POWERS);
  assert.deepEqual(restored50.node.resolvedEncounter.items[0].unitDamage, { 0: 80 });
  assert.equal(s.resolveCombat(boss50.id, true), true);
  assert.equal(s.getSnapshot().floor, 51);
});

test("fenômenos: quantidade pela pressão, sem repetir e sem rio no chefe", () => {
  const seen = Array.from({ length: 4 }, () => new Set());
  const ids = ["calor", "colunas", "fumaca", "rio", "tregua", "vento"];
  const counts = [0, 1, 1, 2, 3];
  assert.deepEqual(PRESSURE_LEVELS.map(({ phenomena }) => phenomena), counts);

  for (let i = 0; i < 200; i += 1) {
    const seed = `quantidade:${i}`;
    const state = enterFire(seed);
    for (let step = 0; step < 5; step += 1) {
      const snap = state.getSnapshot();
      assert.equal(snap.seed, seed);
      assert.equal(snap.phenomena.length, counts[step]);
      assert.equal(new Set(snap.phenomena.map(({ id }) => id)).size, counts[step]);
      if (step === 4) {
        assert.equal(snap.riverEventId, null);
        assert.equal(hasPhenomenon(snap, "rio"), false);
        assert.equal(state.endDay(), true);
        const next = state.getSnapshot();
        assert.equal(next.phenomena.length, 3);
        assert.equal(new Set(next.phenomena.map(({ id }) => id)).size, 3);
        assert.equal(hasPhenomenon(next, "rio"), false);
      } else {
        if (step === 0) assert.equal(state.endDay(), true);
        for (const { id } of state.getSnapshot().phenomena) seen[step].add(id);
        winOpenEvents(state);
        assert.equal(state.descend(), true);
      }
    }
  }
  for (const floor of seen) assert.deepEqual([...floor].sort(), ids);
});

test("fenômenos: conter a pressão não muda o dia, e muda a manhã seguinte", () => {
  const state = enterFire("conter-fenômenos", 35);
  const before = state.getSnapshot();
  assert.equal(before.pressure, 4);
  assert.equal(before.phenomena.length, 3);
  const character = before.characters.find(({ status }) => status === "free");
  assert.equal(state.send([character.id], "contain"), true);
  assert.equal(state.resolveContain("critical"), true);
  assert.equal(state.getSnapshot().pressure, 2);
  assert.deepEqual(state.getSnapshot().phenomena, before.phenomena);
  assert.equal(state.endDay(), true);
  assert.equal(state.getSnapshot().pressure, 3);
  assert.equal(state.getSnapshot().phenomena.length, 2);
});

test("fenômenos: valores do patamar", () => {
  assert.deepEqual(PLANES_TIERS.map(({ resistDc }) => resistDc), [28, 30, 31, 33]);
  assert.deepEqual(firePlane.initiativeDamage, { 31: "8d6", 36: "9d6", 41: "10d6", 46: "11d6" });
  for (const [floor, cd, damage] of [[32, 28, "8d6"], [37, 30, "9d6"], [42, 31, "10d6"], [47, 33, "11d6"]]) {
    const state = findPhenomenaDay((snap) => hasPhenomenon(snap, "colunas"), { floor, day: 1 });
    const { phenomena } = state.getSnapshot();
    const { text, combatText } = phenomena.find(({ id }) => id === "colunas");
    assert.match(text, new RegExp(`${damage} de fogo.*CD ${cd}`));
    assert.match(combatText, new RegExp(`${damage} de fogo.*CD ${cd}`));
    for (const phenomenon of phenomena) {
      assert.doesNotMatch(phenomenon.text, /\{/);
      if (phenomenon.combatText) assert.doesNotMatch(phenomenon.combatText, /\{/);
    }
  }
});

test("rio: um alvo aberto, até o fim do dia", () => {
  const state = findPhenomenaDay(({ events }) => events.some((ev) => ev.kind === "combat" && ev.river));
  const { riverEventId: id, events } = state.getSnapshot();
  assert.deepEqual(events.filter(({ river }) => river).map((ev) => ev.id), [id]);
  assert.equal(getEvent(state, id).status, "open");
  for (const character of ["azul", "cinza"]) {
    assert.equal(state.send([character], id), true);
    assert.equal(state.startEvent(id), true);
    assert.equal(getEvent(state, id).river, true);
    assert.equal(state.resolveCombat(id, false), true);
  }
  assert.equal(state.getSnapshot().riverEventId, id);
  winOpenEvents(state);
  assert.equal(state.getSnapshot().remaining, 0);
  assert.equal(state.getSnapshot().riverEventId, id);
  assert.equal(state.endDay(), true);
  const snap = state.getSnapshot();
  assert.equal(snap.pressure, 2);
  assert.equal(snap.phenomena.length, 1);
  assert.equal(hasPhenomenon(snap, "rio"), false);
  assert.equal(snap.riverEventId, null);
  assert.ok(snap.events.every(({ river }) => river === false));
});

test("rio: só restam cenas suspeitas ou nenhum evento aberto", () => {
  const combat = { id: "combate", kind: "combat", status: "open" };
  const suspicious = { id: "suspeito", kind: "suspicious", status: "open" };
  let tested = 0;
  for (let i = 0; i < 200; i += 1) {
    const day = { seed: `sem-alvo:${i}`, floor: 34, dayOnFloor: 2, pressure: 4 };
    const eligible = drawDayPhenomena({ ...day, events: [combat, suspicious] }, firePlane);
    if (eligible.riverEventId === null) continue;
    assert.equal(eligible.riverEventId, combat.id);
    tested += 1;

    for (const openEvents of [[suspicious], []]) {
      const events = [...openEvents, { ...combat, status: "done" }];
      const draw = drawDayPhenomena({ ...day, events }, firePlane);
      assert.equal(draw.riverEventId, null);
      assert.equal(draw.phenomena.length, 3);
      assert.equal(hasPhenomenon(draw, "rio"), false);
    }
  }
  assert.ok(tested > 0);
});

test("rio no desafio", () => {
  const state = findPhenomenaDay(({ events, riverEventId }, current) => {
    if (!events.some((ev) => ev.kind === "challenge" && ev.river)) return false;
    const next = createPlanesState();
    next.initialize({}, current.exportSessionState());
    assert.equal(next.endDay(), true);
    return next.getSnapshot().riverEventId !== riverEventId;
  });
  const { riverEventId: id } = state.getSnapshot();
  const progress = () => getEvent(state, id).challenge.progress;
  assert.equal(state.send(["azul"], id), true);
  assert.equal(state.startEvent(id), true);
  const { rows, needed } = progress();
  assert.equal(needed, 4);
  assert.equal(rows.length, 4);
  assert.equal(rows[3].river, true);
  const riverSkills = ["Acrobacia", "Atletismo"];
  const unusedSkills = riverSkills.filter((skill) => !rows.slice(0, 3).some((row) => row.skill === skill));
  assert.ok((unusedSkills.length ? unusedSkills : riverSkills).includes(rows[3].skill));
  for (const index of [0, 1, 2]) assert.equal(state.setChallengeMark(id, index, "success"), true);
  assert.equal(progress().outcome, null);
  assert.equal(state.finishChallenge(id), false);
  assert.equal(state.setChallengeMark(id, 3, "failure"), true);
  assert.equal(progress().rows.length, 5);
  assert.deepEqual(progress().rows[4], { ...rows[3], mark: null });
  assert.equal(state.setChallengeMark(id, 4, "success"), true);
  assert.equal(progress().outcome, "won");

  assert.equal(state.setChallengeMark(id, 0, "failure"), true);
  assert.equal(progress().outcome, "lost");
  assert.equal(progress().rows.length, 4);
  assert.equal(state.finishChallenge(id), true);
  assert.equal(getEvent(state, id).river, true);
  assert.equal(state.send(["cinza"], id), true);
  assert.equal(state.startEvent(id), true);
  assert.equal(progress().needed, 4);
  for (const index of [0, 1]) assert.equal(state.setChallengeMark(id, index, "failure"), true);
  assert.equal(progress().outcome, "lost");
  assert.equal(state.finishChallenge(id), true);

  assert.equal(state.endDay(), true);
  assert.equal(getEvent(state, id).river, false);
  assert.equal(state.send(["azul"], id), true);
  assert.equal(state.startEvent(id), true);
  assert.equal(progress().needed, 3);
  assert.equal(progress().rows.length, 3);
  assert.ok(progress().rows.every(({ river }) => !river));
});

test("primeiro combate do dia", () => {
  const both = (snap) => hasPhenomenon(snap, "colunas") && hasPhenomenon(snap, "fumaca");
  const state = findPhenomenaDay(both, { day: 5 });
  const [second, first] = state.getSnapshot().events.filter(({ kind }) => kind === "combat");
  assert.equal(state.send(["azul"], first.id), true);
  assert.equal(state.send(["cinza"], second.id), true);
  assert.equal(state.startEvent(first.id), true);
  assert.equal(state.startEvent(second.id), true);
  assert.deepEqual([...getEvent(state, first.id).combatPhenomena].sort(), ["colunas", "fumaca"]);
  assert.deepEqual(getEvent(state, second.id).combatPhenomena, []);
  assert.equal(state.resolveCombat(first.id, false), true);
  assert.deepEqual(getEvent(state, first.id).combatPhenomena, []);
  assert.equal(state.send(["amarelo"], first.id), true);
  assert.equal(state.startEvent(first.id), true);
  assert.deepEqual(getEvent(state, first.id).combatPhenomena, []);
  assert.equal(state.resolveCombat(first.id, false), true);
  assert.equal(state.resolveCombat(second.id, false), true);
  assert.equal(state.endDay(), true);
  const today = state.getSnapshot().phenomena.filter(({ when }) => when === "No primeiro combate").map(({ id }) => id);
  assert.equal(state.send(["azul"], second.id), true);
  assert.equal(state.startEvent(second.id), true);
  assert.deepEqual(getEvent(state, second.id).combatPhenomena, today);

  const bossState = findPhenomenaDay(both, { floor: 35, day: 1 });
  const { events: [boss], characters } = bossState.getSnapshot();
  assert.equal(boss.kind, "boss");
  const character = characters.find(({ status }) => status === "free");
  assert.equal(bossState.send([character.id], boss.id), true);
  assert.equal(bossState.startEvent(boss.id), true);
  assert.deepEqual([...getEvent(bossState, boss.id).combatPhenomena].sort(), ["colunas", "fumaca"]);
  assert.equal(bossState.resolveCombat(boss.id, true), true);
  assert.deepEqual(bossState.getSnapshot().phenomena, []);
  assert.equal(bossState.getSnapshot().riverEventId, null);
});

test("sessão antiga", () => {
  const state = enterFire("sessão-antiga");
  const saved = state.exportSessionState();
  assert.throws(() => createPlanesState().initialize({}, { ...saved, version: 1 }), { code: "PLANES_OLD_SESSION" });
  assert.equal(saved.version, 2);
});

const SUSPICIOUS_OUTCOMES = ["pressure-up", "pressure-down", "treasure", "combat", "challenge"];

function startWith(state, id, character = state.getSnapshot().characters.find((c) => c.status === "free").id) {
  assert.equal(state.send([character], id), true);
  assert.equal(state.startEvent(id), true);
}

function findSuspicious(outcome, matches = () => true) {
  for (let i = 0; i < 200; i += 1) {
    const state = enterFire(`suspeito:${i}`);
    const event = state.exportSessionState().events.find((ev) => ev.kind === "suspicious" && ev.reserved.outcome === outcome);
    if (event && matches(state)) return { state, event };
  }
  assert.fail(`Nenhuma cena suspeita com resultado ${outcome}.`);
}

test("suspeito: os cinco resultados com a mesma chance", () => {
  const results = Object.fromEntries(SUSPICIOUS_OUTCOMES.map((outcome) => [outcome, 0]));
  for (let i = 0; i < 2000; i += 1) {
    const state = enterFire(`chance-suspeito:${i}`);
    const event = state.exportSessionState().events.find(({ kind }) => kind === "suspicious");
    assert.ok(event, `Cena ausente na seed ${i}`);
    assert.ok(Object.hasOwn(results, event.reserved.outcome));
    results[event.reserved.outcome] += 1;
  }
  for (const [outcome, count] of Object.entries(results)) {
    assert.ok(count >= 320 && count <= 480, `${outcome}: ${count} em 2000`);
  }
});

test("suspeito: o segredo não vaza", () => {
  assert.deepEqual(firePlane.suspicious, [
    { title: "Uma fogueira acesa, com lugares em volta", skills: ["Intuição", "Sobrevivência"] },
    { title: "Um baú de ferro em brasa", skills: ["Investigação", "Ladinagem"] },
    { title: "Marteladas atrás de uma parede de basalto", skills: ["Percepção", "Ofício"] }
  ]);
  for (const outcome of SUSPICIOUS_OUTCOMES) {
    const { state, event: { id, title, skills } } = findSuspicious(outcome);
    const expected = {
      id, kind: "suspicious", title, text: "Ninguém sabe o que é.", skills,
      status: "open", sent: [], river: false, combatPhenomena: []
    };
    assert.deepEqual(getEvent(state, id), expected);
    assert.equal(state.resolveSuspicious(id, true), false);
    startWith(state, id, "azul");
    assert.deepEqual(getEvent(state, id), { ...expected, status: "started", sent: ["azul"] });
    assert.equal(state.resolveSuspicious(id, null), false);
  }
});

test("suspeito: os dez desfechos", () => {
  for (const outcome of SUSPICIOUS_OUTCOMES) {
    for (const passed of [true, false]) {
      const { state, event: { id, title, reserved } } = findSuspicious(outcome);
      assert.equal(state.endDay(), true);
      assert.equal(state.getSnapshot().pressure, 1);
      const phenomena = state.getSnapshot().phenomena;
      startWith(state, id, "azul");
      assert.deepEqual(state.resolveSuspicious(id, passed), { outcome, passed });
      const revealed = getEvent(state, id);
      assert.equal(state.resolveSuspicious(id, passed), false);
      const delta = outcome === "pressure-up" && !passed ? 1 : outcome === "pressure-down" && passed ? -1 : 0;
      const pressure = outcome === "pressure-up" || outcome === "pressure-down" ? { before: 1, after: 1 + delta } : undefined;
      assert.deepEqual(revealed.revealed, { scene: title, outcome, passed, ...(pressure && { pressure }) });
      assert.equal(state.getSnapshot().pressure, 1 + delta);
      assert.deepEqual(state.getSnapshot().phenomena, phenomena);
      assert.deepEqual(revealed.sent, ["azul"]);
      assert.equal(revealed.river, false);
      const actor = state.getSnapshot().characters.find((c) => c.id === "azul");
      if (outcome === "combat") {
        assert.equal(actor.status, "sent");
        assert.equal(revealed.status, "started");
        assert.equal(revealed.kind, "combat");
        assert.equal(revealed.title, reserved.combat.title);
        assert.equal(revealed.text, reserved.combat.text);
        assert.deepEqual(revealed.node.fixedComposition, reserved.combat.node.fixedComposition);
        assert.equal(revealed.surprised, passed ? true : undefined);
      } else if (outcome === "challenge") {
        assert.equal(actor.status, "sent");
        assert.equal(revealed.status, "started");
        assert.equal(revealed.kind, "challenge");
        assert.equal(revealed.title, reserved.challenge.title);
        assert.equal(revealed.text, reserved.challenge.text);
        assert.equal(revealed.challenge.progress.successes, Number(passed));
        assert.equal(revealed.challenge.progress.bonus ?? 0, Number(passed));
        assert.ok(revealed.challenge.progress.rows.every(({ skill }) => reserved.challenge.skillsPool.includes(skill)));
      } else {
        assert.equal(actor.status, "exhausted");
        assert.equal(revealed.status, "done");
        assert.equal(revealed.title, title);
        assert.deepEqual(revealed.treasure, outcome === "treasure" && passed
          ? { challenge: 9, seed: `${state.getSnapshot().seed}:${id}:tesouro` } : undefined);
      }
    }
  }

  for (const [outcome, days, passed, pressure] of [["pressure-up", 4, false, 4], ["pressure-down", 0, true, 0]]) {
    const { state, event } = findSuspicious(outcome);
    for (let day = 0; day < days; day += 1) assert.equal(state.endDay(), true);
    startWith(state, event.id, "azul");
    assert.deepEqual(state.resolveSuspicious(event.id, passed), { outcome, passed });
    assert.equal(state.getSnapshot().pressure, pressure);
  }
});

test("suspeito: pressão da revelação persiste no limite, no salvamento e no próximo dia", () => {
  const cases = [
    ["pressure-up", false, 3, 4],
    ["pressure-up", false, 4, 4],
    ["pressure-down", true, 1, 0],
    ["pressure-down", true, 0, 0]
  ];
  for (const [outcome, passed, before, after] of cases) {
    const { state, event: { id } } = findSuspicious(outcome);
    for (let day = 0; day < before; day += 1) assert.equal(state.endDay(), true);
    startWith(state, id);
    assert.deepEqual(state.resolveSuspicious(id, passed), { outcome, passed });
    const expected = { before, after };
    const snapshot = getEvent(state, id);
    assert.deepEqual(snapshot.revealed.pressure, expected);
    snapshot.revealed.pressure.after = -1;
    assert.deepEqual(getEvent(state, id).revealed.pressure, expected);

    const restored = createPlanesState();
    restored.initialize({}, JSON.parse(JSON.stringify(state.exportSessionState())));
    assert.deepEqual(getEvent(restored, id).revealed.pressure, expected);
    assert.equal(restored.endDay(), true);
    assert.deepEqual(getEvent(restored, id).revealed.pressure, expected);
  }
});

test("suspeito: sessão recusa pressão ausente, incoerente ou em resultado indevido", () => {
  const { state, event: { id } } = findSuspicious("pressure-up");
  startWith(state, id);
  assert.deepEqual(state.resolveSuspicious(id, false), { outcome: "pressure-up", passed: false });
  for (const pressure of [undefined, { before: 0, after: 0 }, { before: -1, after: 0 }, { before: 4, after: 5 }]) {
    const saved = state.exportSessionState();
    const { revealed } = saved.events.find((ev) => ev.id === id);
    if (pressure === undefined) delete revealed.pressure;
    else revealed.pressure = pressure;
    assert.throws(() => createPlanesState().initialize({}, saved), /Formato de estado salvo/);
  }
  const treasure = findSuspicious("treasure");
  startWith(treasure.state, treasure.event.id);
  treasure.state.resolveSuspicious(treasure.event.id, true);
  const saved = treasure.state.exportSessionState();
  saved.events.find((ev) => ev.id === treasure.event.id).revealed.pressure = { before: 0, after: 0 };
  assert.throws(() => createPlanesState().initialize({}, saved), /Formato de estado salvo/);
});

test("suspeito: perder não repete a vantagem", () => {
  const combat = findSuspicious("combat");
  startWith(combat.state, combat.event.id, "azul");
  combat.state.resolveSuspicious(combat.event.id, true);
  assert.equal(getEvent(combat.state, combat.event.id).surprised, true);
  assert.equal(combat.state.resolveCombat(combat.event.id, false), true);
  startWith(combat.state, combat.event.id, "cinza");
  assert.equal(getEvent(combat.state, combat.event.id).surprised, undefined);

  const challenge = findSuspicious("challenge");
  const { state, event: { id } } = challenge;
  startWith(state, id, "azul");
  state.resolveSuspicious(id, true);
  const progress = () => getEvent(state, id).challenge.progress;
  assert.equal(progress().bonus, 1);
  for (const row of [0, 1]) assert.equal(state.setChallengeMark(id, row, "success"), true);
  assert.equal(progress().outcome, "won");
  assert.equal(state.setChallengeMark(id, 2, "failure"), true);
  assert.equal(progress().rows.length, 3);
  assert.equal(progress().outcome, "won");
  for (const row of [0, 1]) assert.equal(state.setChallengeMark(id, row, "failure"), true);
  assert.equal(progress().outcome, "lost");
  assert.equal(state.finishChallenge(id), true);
  startWith(state, id, "cinza");
  assert.equal(progress().bonus ?? 0, 0);
  assert.equal(progress().successes, 0);
  assert.equal(progress().needed, 3);
});

test("suspeito revelado como combate recebe colunas e fumaça", () => {
  const { state, event } = findSuspicious("combat", (game) => {
    const candidate = createPlanesState();
    candidate.initialize({}, game.exportSessionState());
    for (let day = 0; day < 4; day += 1) candidate.endDay();
    return ["colunas", "fumaca"].every((id) => hasPhenomenon(candidate.getSnapshot(), id));
  });
  for (let day = 0; day < 4; day += 1) assert.equal(state.endDay(), true);
  startWith(state, event.id, "azul");
  assert.deepEqual(getEvent(state, event.id).combatPhenomena, []);
  state.resolveSuspicious(event.id, true);
  const combat = getEvent(state, event.id);
  assert.deepEqual([...combat.combatPhenomena].sort(), ["colunas", "fumaca"]);
  assert.ok(createFireTacticalMap(combat, { seed: state.getSnapshot().seed }));
  const second = state.getSnapshot().events.find((ev) => ev.kind === "combat" && ev.id !== event.id);
  startWith(state, second.id, "cinza");
  assert.deepEqual(getEvent(state, second.id).combatPhenomena, []);
});

test("tesouro guardado: opcional", () => {
  const state = enterFire("tesouro-opcional", 32);
  const { id } = state.getSnapshot().events.find(({ optional }) => optional);
  assert.equal(state.endDay(), true);
  startWith(state, id);
  winOpenEvents(state, { skipOptional: true });
  assert.equal(state.getSnapshot().remaining, 0);
  assert.equal(state.getSnapshot().canDescend, false);
  assert.equal(state.descend(), false);

  const combat = getEvent(state, id);
  const encounter = combat.node.resolvedEncounter;
  combat.node.resolvedEncounter = withCreatureHealthChange(encounter, encounter.items[0], 0, 15);
  assert.equal(state.resolveCombat(id, false), true);
  assert.deepEqual(getEvent(state, id).node.resolvedEncounter.items[0].unitDamage, { 0: 15 });
  assert.equal(state.endDay(), true);
  assert.equal(getEvent(state, id).node.resolvedEncounter.items[0].unitDamage, undefined);
  assert.equal(getEvent(state, id).treasure, undefined);
  assert.equal(state.getSnapshot().canDescend, true);
  assert.equal(state.descend(), true);
  assert.equal(getEvent(state, id), undefined);

  for (const [floor, challenge] of [[32, 9], [37, 10]]) {
    const won = enterFire(`tesouro-ganho:${floor}`, floor);
    const { id: treasureId } = won.getSnapshot().events.find(({ optional }) => optional);
    startWith(won, treasureId);
    assert.equal(won.resolveCombat(treasureId, true), true);
    assert.deepEqual(getEvent(won, treasureId).treasure, {
      challenge, seed: `tesouro-ganho:${floor}:${treasureId}:tesouro`
    });
  }
});

test("tesouro: mesma seed, mesmo conteúdo", () => {
  for (let i = 0; i < 200; i += 1) {
    const state = enterFire(`tesouro:${i}`, 32);
    const { id } = state.getSnapshot().events.find(({ optional }) => optional);
    startWith(state, id);
    assert.equal(state.resolveCombat(id, true), true);
    const { seed, challenge } = getEvent(state, id).treasure;
    const result = rollIslandSectorTreasure(challenge, seed);
    assert.ok(result.gains.length > 0, seed);
    assert.deepEqual(result, rollIslandSectorTreasure(challenge, seed));
  }
});

test("rio: tesouro guardado é alvo e cena suspeita fechada fica de fora", () => {
  const state = findPhenomenaDay(({ events }) => events.some(({ optional, river }) => optional && river), { floor: 32 });
  const day = state.getSnapshot();
  assert.ok(day.events.some(({ kind, river }) => kind === "suspicious" && !river));
  assert.deepEqual(day.events.filter(({ river }) => river).map(({ id, optional }) => [id, optional]), [[day.riverEventId, true]]);
  for (const event of day.events.filter(({ kind }) => kind !== "suspicious")) {
    startWith(state, event.id);
    winStartedEvent(state, event);
  }
  assert.equal(state.getSnapshot().remaining, 1);
  assert.equal(state.endDay(), true);
  const tomorrow = state.getSnapshot();
  assert.equal(tomorrow.phenomena.length, PRESSURE_LEVELS[tomorrow.pressure].phenomena);
  assert.equal(tomorrow.riverEventId, null);
  assert.ok(tomorrow.events.every(({ river }) => !river));
});

test("o segundo baú não repete o guarda do primeiro", () => {
  for (const [floor2, floor4] of [[32, 34], [37, 39], [42, 44], [47, 49]]) {
    const expectedNd = getPlanesTier(floor4).challenge + 1;
    for (let i = 0; i < 200; i += 1) {
      const seed = `bau-unico:${floor2}:${i}`;
      const state2 = enterFire(seed, floor2);
      const t2 = state2.getSnapshot().events.find((ev) => ev.optional);
      const comp2 = t2.node.fixedComposition.creatures;
      const maxCR = Math.max(...comp2.map((c) => getCreatureById(c.id).challengeRating));
      const banned = new Set(comp2.filter((c) => getCreatureById(c.id).challengeRating === maxCR).map((c) => c.id));

      winOpenEvents(state2);
      assert.equal(state2.descend(), true);
      winOpenEvents(state2);

      const savedAt3 = JSON.parse(JSON.stringify(state2.exportSessionState()));
      assert.equal(state2.descend(), true);
      const t4 = state2.getSnapshot().events.find((ev) => ev.optional);
      const comp4 = t4.node.fixedComposition.creatures;
      for (const c of comp4) {
        assert.equal(banned.has(c.id), false, `seed ${seed} andar ${floor4} repetiu ${c.id}`);
      }
      const nd4 = calculateCombatND(comp4.map((c) => ({
        challengeRating: getCreatureById(c.id).challengeRating,
        quantity: c.quantity
      })));
      assert.equal(nd4, expectedNd);

      const restored = createPlanesState();
      restored.initialize({}, savedAt3);
      assert.equal(restored.descend(), true);
      assert.deepEqual(
        restored.getSnapshot().events.find((ev) => ev.optional).node.fixedComposition,
        t4.node.fixedComposition
      );
    }
  }
});

test("chefe do 50: um poder por degrau", () => {
  const base = getCreatureById("serpentaar-nd-15");
  const originalSnapshot = JSON.stringify(base);
  assert.equal(BOSS_PRESSURE_POWERS.length, 4);

  const fed0 = getFedBossCreature(base, 0);
  assert.equal(fed0, base);

  const fed1 = getFedBossCreature(base, 1);
  assert.equal(fed1.abilities[0].name, "Alimentado pela pressão");
  assert.equal(fed1.abilities[0].timing, null);
  assert.equal(
    fed1.abilities[0].text,
    `Pressão Leve no começo da luta. Já contado nesta ficha: ${BOSS_PRESSURE_POWERS[0]}`
  );
  assert.equal(fed1.stats.fortitude, 35);
  assert.equal(fed1.stats.reflex, 27);
  assert.equal(fed1.stats.will, 20);
  assert.match(fed1.abilities.find((a) => a.name === "Irromper").text, /quatro esferas/);
  assert.ok(fed1.abilities.some((a) => a.name === "Resfriamento Forçado"));

  const fed2 = getFedBossCreature(base, 2);
  assert.equal(
    fed2.abilities[0].text,
    `Pressão Moderada no começo da luta. Já contado nesta ficha: ${BOSS_PRESSURE_POWERS.slice(0, 2).join("; ")}`
  );
  assert.match(fed2.abilities.find((a) => a.name === "Irromper").text, /seis esferas/);
  assert.doesNotMatch(fed2.abilities.find((a) => a.name === "Irromper").text, /quatro esferas/);
  assert.ok(fed2.abilities.some((a) => a.name === "Resfriamento Forçado"));

  const fed3 = getFedBossCreature(base, 3);
  assert.equal(
    fed3.abilities[0].text,
    `Pressão Pesada no começo da luta. Já contado nesta ficha: ${BOSS_PRESSURE_POWERS.slice(0, 3).join("; ")}`
  );
  assert.equal(fed3.abilities.some((a) => a.name === "Resfriamento Forçado"), false);

  const fed4 = getFedBossCreature(base, 4);
  assert.equal(
    fed4.abilities[0].text,
    `Pressão Extrema no começo da luta. Já contado nesta ficha: ${BOSS_PRESSURE_POWERS.join("; ")}`
  );
  assert.equal(fed4.abilities.some((a) => a.name === "Resfriamento Forçado"), false);

  assert.equal(JSON.stringify(base), originalSnapshot);
});

test("chefe do 50: a pressão do começo vale", () => {
  // Review Focus 2: Conter a pressão com a luta do 50 já começada: ficha, cartão e mapa não mudam.
  const s1 = enterFire("chefe-50-conter-durante", 50);
  assert.equal(s1.endDay(), true);
  assert.equal(s1.send(["azul"], "contain"), true);
  assert.equal(s1.resolveContain("success"), true);
  assert.equal(s1.getSnapshot().pressure, 3);
  const beforeStart = getEvent(s1, "floor-50-boss");
  assert.equal(beforeStart.bossPressure, 3);
  assert.deepEqual(beforeStart.bossPowers, BOSS_PRESSURE_POWERS.slice(0, 3));

  startWith(s1, "floor-50-boss", "cinza");
  const started = getEvent(s1, "floor-50-boss");
  const encounterBeforeContain = JSON.stringify(started.node.resolvedEncounter);
  const mapBeforeContain = JSON.stringify(createFireTacticalMap(started, { seed: s1.getSnapshot().seed }));

  assert.equal(s1.send(["amarelo"], "contain"), true);
  assert.equal(s1.resolveContain("critical"), true);
  assert.equal(s1.getSnapshot().pressure, 1);

  const afterContain = getEvent(s1, "floor-50-boss");
  assert.equal(afterContain.bossPressure, 3);
  assert.deepEqual(afterContain.bossPowers, BOSS_PRESSURE_POWERS.slice(0, 3));
  assert.equal(JSON.stringify(afterContain.node.resolvedEncounter), encounterBeforeContain);
  assert.equal(JSON.stringify(createFireTacticalMap(afterContain, { seed: s1.getSnapshot().seed })), mapBeforeContain);

  // Review Focus 1: Perder para o chefe do 50, conter a pressão e voltar no mesmo dia:
  // os poderes mudam, e os PV dele continuam feridos.
  afterContain.node.resolvedEncounter = withCreatureHealthChange(
    afterContain.node.resolvedEncounter,
    afterContain.node.resolvedEncounter.items[0],
    0,
    100
  );
  afterContain.node.resolvedEncounter = withCreatureAdded(
    afterContain.node.resolvedEncounter,
    afterContain.node.resolvedEncounter.items[0]
  );
  assert.equal(s1.resolveCombat("floor-50-boss", false), true);
  const reopened = getEvent(s1, "floor-50-boss");
  assert.equal(reopened.bossPressure, 1);
  assert.deepEqual(reopened.bossPowers, BOSS_PRESSURE_POWERS.slice(0, 1));

  startWith(s1, "floor-50-boss", "preto");
  const retried = getEvent(s1, "floor-50-boss");
  assert.equal(retried.bossPressure, 1);
  assert.deepEqual(retried.bossPowers, BOSS_PRESSURE_POWERS.slice(0, 1));
  assert.deepEqual(retried.node.resolvedEncounter.items[0].unitDamage, { 0: 100 });
  assert.equal(retried.node.resolvedEncounter.items[0].addedQuantity, 1);
  assert.equal(retried.node.resolvedEncounter.items[0].quantity, 2);
  assert.equal(retried.node.resolvedEncounter.items[0].creatureData.stats.fortitude, 35);
  assert.ok(retried.node.resolvedEncounter.items[0].creatureData.abilities.some((a) => a.name === "Resfriamento Forçado"));

  // Mesma pressão -> o encontro é o mesmo objeto
  assert.equal(s1.resolveCombat("floor-50-boss", false), true);
  const sameObjBefore = getEvent(s1, "floor-50-boss").node.resolvedEncounter;
  startWith(s1, "floor-50-boss", "verde");
  assert.equal(getEvent(s1, "floor-50-boss").node.resolvedEncounter, sameObjBefore);

  // Perder em Extrema e voltar em Pesada tira as Salamandras
  const s2 = enterFire("chefe-50-extrema", 50);
  assert.equal(s2.endDay(), true);
  assert.equal(s2.getSnapshot().pressure, 4);
  startWith(s2, "floor-50-boss", "azul");
  const extStarted = getEvent(s2, "floor-50-boss");
  assert.equal(extStarted.node.resolvedEncounter.items.length, 2);
  assert.equal(extStarted.node.resolvedEncounter.items[1].creatureId, "salamandra-guerreira-nd-9");
  assert.equal(extStarted.node.resolvedEncounter.items[1].quantity, 2);
  assert.equal(extStarted.node.challenge.total, 15);
  assert.equal(s2.resolveCombat("floor-50-boss", false), true);
  assert.equal(s2.send(["cinza"], "contain"), true);
  assert.equal(s2.resolveContain("success"), true);
  assert.equal(s2.getSnapshot().pressure, 3);
  startWith(s2, "floor-50-boss", "amarelo");
  const pesStarted = getEvent(s2, "floor-50-boss");
  assert.equal(pesStarted.node.resolvedEncounter.items.length, 1);
  assert.equal(pesStarted.node.resolvedEncounter.items[0].creatureId, "serpentaar-nd-15");

  // Pressão 0 -> bossPowers [] e ficha sem Alimentado pela pressão
  assert.equal(s2.resolveCombat("floor-50-boss", false), true);
  assert.equal(s2.send(["preto"], "contain"), true);
  assert.equal(s2.resolveContain("critical"), true);
  assert.equal(s2.send(["verde"], "contain"), true);
  assert.equal(s2.resolveContain("success"), true);
  assert.equal(s2.getSnapshot().pressure, 0);
  const open0 = getEvent(s2, "floor-50-boss");
  assert.equal(open0.bossPressure, 0);
  assert.deepEqual(open0.bossPowers, []);
  startWith(s2, "floor-50-boss", "vermelho");
  const started0 = getEvent(s2, "floor-50-boss");
  assert.equal(started0.node.resolvedEncounter.items[0].creatureData.abilities[0].name, "Aura de Calor");
});

test("chefe do 45: sem bossPressure nem bossPowers", () => {
  const s = enterFire("chefe-45", 45);
  assert.equal(s.endDay(), true);
  const boss45 = getEvent(s, "floor-45-boss");
  assert.equal("bossPressure" in boss45, false);
  assert.equal("bossPowers" in boss45, false);
  startWith(s, "floor-45-boss", "azul");
  const started45 = getEvent(s, "floor-45-boss");
  assert.equal("bossPressure" in started45, false);
  assert.equal("bossPowers" in started45, false);
});

test("fim do 50", () => {
  const s = enterFire("fim-50", 50);
  assert.equal(s.endDay(), true);
  startWith(s, "floor-50-boss", "azul");
  assert.equal(s.resolveCombat("floor-50-boss", true), true);
  const snap = s.getSnapshot();
  assert.equal(snap.location, "hall");
  assert.equal(snap.floor, 51);
  for (const door of PLANE_DOORS) {
    assert.equal(s.enterPlane(door.id), false);
  }
});

test("registro: só planos com porta aberta são jogáveis", () => {
  assert.equal(getPlane("fogo"), firePlane);
  assert.equal(getPlayablePlane("fogo"), firePlane);
  for (const id of ["terra", "ar", "trevas", "luz", "toString", "", null, undefined]) {
    assert.equal(getPlayablePlane(id), null, String(id));
  }
});

test("sessão num andar exige um plano jogável", () => {
  const state = createPlanesState();
  state.initialize({ seed: "plano-desconhecido", partySize: 6 });
  state.enterPlane("fogo");
  const saved = state.exportSessionState();
  for (const planeId of ["terra", "gelo", "toString", null, undefined]) {
    assert.throws(() => createPlanesState().initialize({}, { ...saved, planeId }), String(planeId));
  }
  createPlanesState().initialize({}, saved);
});
