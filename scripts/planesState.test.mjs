import test from "node:test";
import assert from "node:assert/strict";
import { PLANE_DOORS, PRESSURE_LEVELS, PLANES_TIERS, getPlanesTier } from "../src/planes/planesContent.js";
import { firePlane } from "../src/planes/firePlane.js";
import { createPlanesState, drawDayPhenomena } from "../src/planes/planesState.js";
import { getCreatureById } from "../src/creatureCatalog/index.js";
import { calculateCombatND } from "../src/challenge.js";
import { withCreatureHealthChange } from "../src/encounterCreatureHealth.js";
import { createNodeTacticalMap } from "../src/nodeTacticalMap.js";
import { createTacticalEncounterSession } from "../src/tacticalEncounterSession.js";

function getEvent(state, id) {
  return state.getSnapshot().events.find((event) => event.id === id);
}

function winChallenge(state, id) {
  const { rows } = getEvent(state, id).challenge.progress;
  for (const index of rows.keys()) {
    assert.equal(state.setChallengeMark(id, index, "success"), true);
  }
  assert.equal(state.finishChallenge(id), true);
}

function winOpenEvents(state) {
  for (const { id, kind } of state.getSnapshot().events.filter((event) => event.status === "open")) {
    const character = state.getSnapshot().characters.find(({ status }) => status === "free");
    if (!character) assert.equal(state.endDay(), true);
    assert.equal(state.send([character?.id ?? "azul"], id), true);
    assert.equal(state.startEvent(id), true);
    if (kind === "challenge") winChallenge(state, id);
    else assert.equal(state.resolveCombat(id, true), true);
  }
}

function enterFire(seed, floor = 31) {
  const state = createPlanesState();
  state.initialize({ seed, partySize: 8 });
  assert.equal(state.enterPlane("fogo"), true);
  while (state.getSnapshot().floor < floor) {
    winOpenEvents(state);
    if (state.getSnapshot().location === "hall") assert.equal(state.enterPlane("fogo"), true);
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
    assert.equal(door.playable, door.id === "fogo");
    if (door.id === "fogo") assert.equal(door.rule, null);
    else assert.ok(door.rule?.title && door.rule?.text);
    assert.equal(door.region.length, 2);
  }

  assert.equal(PRESSURE_LEVELS.length, 5);
  assert.equal(PRESSURE_LEVELS[0].rest, "descanso normal");
  assert.equal(PRESSURE_LEVELS[2].rest, "descanso ruim");
  assert.equal(PRESSURE_LEVELS[4].rest, "sem descanso");

  const expectedCR = {
    "salamandra-guerreira": 6,
    "salamandra-nobre": 8,
    dracomante: 5,
    "uraghian-jovem": 5,
    "uraghian-adulto": 8,
    "centopeia-dragao": 7,
    "ber-baram": 8
  };
  assert.deepEqual([...firePlane.roster].sort(), Object.keys(expectedCR).sort());
  for (const [id, cr] of Object.entries(expectedCR)) {
    const creature = getCreatureById(id);
    assert.ok(creature, `criatura ausente: ${id}`);
    assert.equal(creature.challengeRating, cr);
  }

  const boss35 = getCreatureById(firePlane.bosses[35].creatureId);
  const boss40 = getCreatureById(firePlane.bosses[40].creatureId);
  assert.equal(boss35.id, "rhayrachay");
  assert.equal(boss35.challengeRating, 11);
  assert.equal(boss40.id, "gizzehi");
  assert.equal(boss40.challengeRating, 12);

  assert.equal(getPlanesTier(34).dc, 24);
  assert.equal(getPlanesTier(36).challenge, 10);
  assert.equal(getPlanesTier(41), null);
  assert.equal(PLANES_TIERS.length, 2);
});

test("andares (200 seeds): quantidades, pressão, desafios, sem repetição, ND e criaturas", () => {
  const seenCreatures = new Set();

  for (let i = 0; i < 200; i += 1) {
    const seed = `SEED-${i}`;
    const state = createPlanesState();
    state.initialize({ seed, partySize: 6 });
    assert.equal(state.enterPlane("fogo"), true);

    const expectedCounts = [4, 4, 5, 6, 1];
    const expectedPressures = [0, 1, 2, 3, 4];

    for (let step = 1; step <= 5; step += 1) {
      const snap = state.getSnapshot();
      assert.equal(snap.step, step);
      assert.equal(snap.pressure, expectedPressures[step - 1]);
      assert.equal(snap.events.length, expectedCounts[step - 1]);

      if (step < 5) {
        const challenges = snap.events.filter((e) => e.kind === "challenge");
        const combats = snap.events.filter((e) => e.kind === "combat");
        assert.ok(challenges.length >= 1 && challenges.length <= 3);
        assert.ok(combats.length >= 2);

        const titles = new Set(snap.events.map((e) => e.title));
        assert.equal(titles.size, snap.events.length);

        const compositions = new Set();
        for (const ev of combats) {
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
          assert.equal(nd, snap.floor <= 35 ? 9 : 10);

          for (const c of comp) seenCreatures.add(c.id);
        }

        // Resolve tudo para poder descer
        for (const ev of snap.events) {
          assert.equal(state.send(["azul"], ev.id), true);
          assert.equal(state.startEvent(ev.id), true);
          if (ev.kind === "combat") {
            assert.equal(state.resolveCombat(ev.id, true), true);
          } else {
            winChallenge(state, ev.id);
          }
          assert.equal(state.endDay(), true);
        }
        assert.equal(state.descend(), true);
      } else {
        assert.equal(snap.events[0].kind, "boss");
      }
    }
  }

  for (const id of firePlane.roster) {
    assert.equal(seenCreatures.has(id), true, `criatura não apareceu: ${id}`);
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
    if (targetBossFloor === 40) bossState.enterPlane("fogo");
    for (let step = 1; step <= 4; step += 1) {
      for (const ev of bossState.getSnapshot().events) {
        bossState.send(["azul"], ev.id);
        bossState.startEvent(ev.id);
        if (ev.kind === "combat") bossState.resolveCombat(ev.id, true);
        else winChallenge(bossState, ev.id);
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
      if (ev.kind === "combat") state.resolveCombat(ev.id, true);
      else winChallenge(state, ev.id);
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
  assert.equal(state.enterPlane("agua"), false);
  assert.equal(state.enterPlane("fogo"), true);

  // Resolver 4 eventos sem encerrar o dia para testar exaustão na descida
  const firstEvents = state.getSnapshot().events;
  assert.equal(state.descend(), false);

  const ids = ["azul", "cinza", "amarelo", "preto"];
  firstEvents.forEach((ev, idx) => {
    state.send([ids[idx]], ev.id);
    state.startEvent(ev.id);
    if (ev.kind === "combat") state.resolveCombat(ev.id, true);
    else winChallenge(state, ev.id);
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
      if (ev.kind === "combat") state.resolveCombat(ev.id, true);
      else winChallenge(state, ev.id);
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
  assert.equal(state.enterPlane("fogo"), true);
  for (let step = 1; step <= 4; step += 1) {
    for (const ev of state.getSnapshot().events) {
      state.send(["azul"], ev.id);
      state.startEvent(ev.id);
      if (ev.kind === "combat") state.resolveCombat(ev.id, true);
      else winChallenge(state, ev.id);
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
  assert.equal(state.enterPlane("fogo"), false);
});

test("salvamento: 8 pontos mantêm snapshot idêntico após JSON roundtrip e permitem próxima ação; estado inválido lança erro", () => {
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
    if (ev.kind === "combat") s.resolveCombat(ev.id, true);
    else winChallenge(s, ev.id);
    s.endDay();
  }
  s = roundtrip(s);
  assert.equal(s.descend(), true);

  // 7. Salão em 36
  for (let step = 2; step <= 4; step += 1) {
    for (const ev of s.getSnapshot().events) {
      s.send(["azul"], ev.id);
      s.startEvent(ev.id);
      if (ev.kind === "combat") s.resolveCombat(ev.id, true);
      else winChallenge(s, ev.id);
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
  assert.equal(s.enterPlane("fogo"), true);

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
  assert.deepEqual(PLANES_TIERS.map(({ resistDc }) => resistDc), [28, 30]);
  assert.deepEqual(firePlane.columnDamage, { 31: "8d6", 36: "9d6" });
  for (const [floor, cd, damage] of [[32, 28, "8d6"], [37, 30, "9d6"]]) {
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
