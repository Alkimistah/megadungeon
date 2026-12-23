import test from "node:test";
import assert from "node:assert/strict";
import { createRng } from "../src/random.js";
import { buildBatch } from "../src/treasure/treasureBatch.js";
import {
  praxisNpcs,
  praxisRumorPlaces,
  treasureRequest,
  treasureLabel,
  rollQuestConsequences,
  entryText,
  summarizeQuest,
} from "../src/downtime/downtimeQuest.js";

const FORBIDDEN_RE = /archon|kallyadranoch|regente velado|\bselo\b/i;

test("praxisNpcs e praxisRumorPlaces expõem ganchos válidos de Práxis", () => {
  const npcs = praxisNpcs();
  assert.ok(npcs.length > 0);
  for (const npc of npcs) {
    assert.ok(npc.name && npc.place && npc.text);
  }

  const places = praxisRumorPlaces();
  assert.ok(places.length > 0);
  for (const place of places) {
    assert.ok(place.name);
    assert.ok(Array.isArray(place.rumors) && place.rumors.length > 0);
  }
});

test("com 200 sementes de createRng, 0 sucessos geram 1 castigo e 3 ousados geram 3 recompensas", () => {
  for (let i = 0; i < 200; i += 1) {
    const rng0 = createRng(`quest-0-${i}`);
    const res0 = rollQuestConsequences({ level: 6, successes: 0, bold: false }, rng0);
    assert.equal(res0.length, 1);
    assert.equal(res0[0].side, "punishment");

    const rng3 = createRng(`quest-3-${i}`);
    const res3 = rollQuestConsequences({ level: 6, successes: 3, bold: true }, rng3);
    assert.equal(res3.length, 3);
    for (const entry of res3) {
      assert.equal(entry.side, "reward");
    }
  }
});

test("com 500 sementes e 3 sucessos ousados, nenhuma chamada tem dois favor com o mesmo NPC", () => {
  for (let i = 0; i < 500; i += 1) {
    const rng = createRng(`favor-uniq-${i}`);
    const entries = rollQuestConsequences({ level: 6, successes: 3, bold: true }, rng);
    const favors = entries.filter((e) => e.type === "favor");
    const names = favors.map((f) => f.npc.name);
    assert.equal(new Set(names).size, names.length);
  }
});

test("no nível 20, nenhuma entrada é power", () => {
  for (let i = 0; i < 200; i += 1) {
    const rng = createRng(`lvl20-${i}`);
    const entries = rollQuestConsequences({ level: 20, successes: 3, bold: true }, rng);
    assert.equal(entries.length, 3);
    for (const entry of entries) {
      assert.notEqual(entry.type, "power");
    }
  }
});

test("no nível 6, shaken.pm === -6 e ruin minor tem amount === 750", () => {
  let foundShaken = false;
  let foundMinorRuin = false;
  for (let i = 0; i < 200; i += 1) {
    const rng = createRng(`punish-6-${i}`);
    const [entry] = rollQuestConsequences({ level: 6, successes: 0, bold: false }, rng);
    if (entry.type === "shaken") {
      assert.equal(entry.pm, -6);
      foundShaken = true;
    }
    if (entry.type === "ruin" && entry.severity === "minor") {
      assert.equal(entry.amount, 750);
      foundMinorRuin = true;
    }
    if (foundShaken && foundMinorRuin) break;
  }
  assert.ok(foundShaken, "deve sortear shaken em 200 sementes");
  assert.ok(foundMinorRuin, "deve sortear ruin minor em 200 sementes");
});

test("treasureLabel e treasureRequest integram com treasureBatch", () => {
  assert.equal(treasureLabel(6, "items"), "Tesouro · ND 6 · Padrão · Só itens");
  assert.equal(treasureLabel(6, "money"), "Tesouro · ND 6 · Padrão · Só dinheiro");
  assert.equal(treasureLabel(6, "both"), "Tesouro · ND 6 · Padrão · Itens e dinheiro");

  const req = treasureRequest(6, "both");
  assert.deepEqual(req, {
    challengeRating: "6",
    columns: "both",
    mode: "padrão",
    quantity: 1,
  });
  const batch = buildBatch([req]);
  assert.equal(batch.length, 1);
  assert.equal(batch[0].treasures.length, 1);
});

test("todo information.rumor pertence ao rumors do local devolvido e nenhum texto vaza segredos", () => {
  const rumorPlaces = praxisRumorPlaces();
  const byName = new Map(rumorPlaces.map((p) => [p.name, p]));

  for (let i = 0; i < 200; i += 1) {
    const rngR = createRng(`info-r-${i}`);
    const rewards = rollQuestConsequences({ level: 6, successes: 3, bold: true }, rngR);
    for (const entry of rewards) {
      if (entry.type === "information") {
        const place = byName.get(entry.place);
        assert.ok(place, `local desconhecido: ${entry.place}`);
        assert.ok(place.rumors.includes(entry.rumor));
      }
      const txt = entryText(entry);
      assert.ok(txt.title && txt.body && txt.short);
      assert.doesNotMatch(`${txt.title} ${txt.body} ${txt.short}`, FORBIDDEN_RE);
    }

    const rngP = createRng(`info-p-${i}`);
    const punishments = rollQuestConsequences({ level: 6, successes: 0, bold: false }, rngP);
    for (const entry of punishments) {
      const txt = entryText(entry);
      assert.ok(txt.title && txt.body && txt.short);
      assert.doesNotMatch(`${txt.title} ${txt.body} ${txt.short}`, FORBIDDEN_RE);
    }
  }
});

test("entryText traz textos fixos de sugestão para Favor e Informação e summarizeQuest formata resumo", () => {
  const npcs = praxisNpcs();
  const places = praxisRumorPlaces();
  const favorEntry = {
    die: 2,
    side: "reward",
    type: "favor",
    title: "Favor",
    npc: npcs[0],
  };
  const favorTxt = entryText(favorEntry);
  assert.equal(
    favorTxt.body,
    `Um favor de um NPC (sugestão: ${npcs[0].name}, ${npcs[0].place}) ou outro favor à escolha do jogador, com aprovação do mestre. Vale por uma cena.`,
  );

  const infoEntry = {
    die: 4,
    side: "reward",
    type: "information",
    title: "Informação",
    place: places[0].name,
    rumor: places[0].rumors[0],
  };
  const infoTxt = entryText(infoEntry);
  assert.equal(
    infoTxt.body,
    `Um rumor (sugestão do ${places[0].name}: "${places[0].rumors[0]}") ou outra informação à escolha do jogador, com aprovação do mestre.`,
  );

  const summary = summarizeQuest({
    level: 6,
    bold: true,
    description: "mapa do subsolo",
    skills: ["Investigação", "Percepção", { roll: 15, skill: "Diplomacia" }],
    successes: 3,
    entries: [favorEntry, infoEntry],
  });
  assert.equal(
    summary,
    `Busca ousada (mapa do subsolo) — Investigação, Percepção, 15 Diplomacia; CD 28: 3 sucessos. ${favorTxt.short} ${infoTxt.short}`,
  );
});

test("com objetivo, a primeira recompensa é o pedido e as outras são sorteadas", () => {
  for (const [successes, bold, total] of [[2, false, 1], [3, false, 2], [2, true, 2], [3, true, 3]]) {
    for (let i = 0; i < 50; i += 1) {
      const roll = (extra) => rollQuestConsequences({ level: 6, successes, bold, ...extra }, createRng(`goal-${i}`));
      const other = roll({ goal: "other" });
      assert.equal(other.length, total);
      assert.equal(other[0].type, "wanted");
      const info = roll({ goal: "information", subject: "npc:zegion" });
      assert.equal(info.length, total);
      assert.equal(info[0].type, "rumor");
      assert.equal(info[0].npc, "Zegion");
      assert.equal(info[0].depth, successes === 3 ? "revelation" : "clue");
      for (const entry of [...other.slice(1), ...info.slice(1)]) assert.ok(entry.die >= 1 && entry.die <= 6);
    }
  }
});

test("com objetivo, 1 sucesso não dá nada e a complicação vem da trama do assunto", () => {
  assert.deepEqual(rollQuestConsequences({ level: 6, successes: 1, bold: true, goal: "other" }, createRng("um")), []);
  const watchers = new Set();
  for (let i = 0; i < 300; i += 1) {
    const [entry] = rollQuestConsequences({ level: 6, successes: 0, goal: "information", subject: "npc:heitor" }, createRng(`c-${i}`));
    assert.equal(entry.side, "punishment");
    if (entry.type === "complication") watchers.add(entry.npc.name);
  }
  assert.deepEqual([...watchers].sort(), ["Benamar Rubrion", "Heitor Granbel"]);
});

test("o resumo leva a fala do rumor e nunca a nota do mestre", () => {
  const [entry] = rollQuestConsequences({ level: 6, successes: 2, goal: "information", subject: "trama:sonho" }, createRng("resumo"));
  const { body, short } = entryText(entry);
  assert.ok(short.includes(entry.text) && body.includes(entry.text));
  assert.ok(!short.includes(entry.note) && !body.includes(entry.note));
});

test("objetivo ou assunto desconhecido é recusado", () => {
  const rng = createRng("erro");
  assert.throws(() => rollQuestConsequences({ level: 6, successes: 2, goal: "x" }, rng), RangeError);
  assert.throws(() => rollQuestConsequences({ level: 6, successes: 2, goal: "information", subject: "npc:x" }, rng), RangeError);
});
