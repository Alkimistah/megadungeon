import assert from "node:assert/strict";
import test from "node:test";
import { drawSubjectRumor } from "../src/downtime/downtimeQuest.js";
import { PRAXIS_AREAS } from "../src/praxis/praxisCity.js";
import { NPC_RUMORS, RUMOR_SUBJECTS, RUMOR_THREADS, subjectRumors, subjectWatchers } from "../src/praxis/praxisRumors.js";
import { createRng } from "../src/random.js";

const places = PRAXIS_AREAS.flatMap(area => area.places);

test("são 39 rumores: duas pistas e uma revelação para cada um dos 13 NPCs", () => {
  assert.equal(NPC_RUMORS.length, 13);
  const all = NPC_RUMORS.flatMap(({ clues, revelation }) => [...clues, revelation]);
  assert.ok(NPC_RUMORS.every(({ clues }) => clues.length === 2));
  assert.equal(all.length, 39);
  assert.equal(new Set(all.map(({ text }) => text)).size, 39);
  for (const { teller, text, truth, note } of all) assert.ok(teller && text && truth && note);
});

test("todo NPC existe no guia, no local indicado, e está em uma trama só", () => {
  for (const { name, placeId } of NPC_RUMORS) {
    const place = places.find(({ id }) => id === placeId);
    assert.ok(place?.npc.name.includes(name), `${name} em ${placeId}`);
  }
  assert.deepEqual(RUMOR_THREADS.flatMap(({ npcs }) => npcs).sort(), NPC_RUMORS.map(({ id }) => id).sort());
});

test("todo assunto tem pistas, revelações e alguém para ficar de olho", () => {
  assert.equal(RUMOR_SUBJECTS.length, 18);
  for (const { id } of RUMOR_SUBJECTS) {
    assert.ok(subjectRumors(id, "clue").length >= 2, id);
    assert.ok(subjectRumors(id, "revelation").length >= 1, id);
    assert.ok(subjectWatchers(id).every(({ name, place }) => name && place), id);
  }
});

test("outro rumor não repete o atual, e uma revelação única não trava", () => {
  for (let i = 0; i < 50; i += 1) {
    const first = drawSubjectRumor({ subject: "npc:kurobe", depth: "clue" }, createRng(`a-${i}`));
    assert.notEqual(drawSubjectRumor({ ...first, current: first.text }, createRng(`b-${i}`)).text, first.text);
  }
  const only = drawSubjectRumor({ subject: "npc:kurobe", depth: "revelation" }, createRng("x"));
  assert.equal(only.alternatives, 0);
  assert.equal(drawSubjectRumor({ ...only, current: only.text }, createRng("y")).text, only.text);
});

test("nenhum rumor revela o segredo da campanha, cita cristal irregular ou proíbe sair da cidade", () => {
  assert.doesNotMatch(JSON.stringify({ NPC_RUMORS, RUMOR_THREADS }), /archon|kally|regente velado|\bselo\b|irregular/i);
  assert.doesNotMatch(JSON.stringify(PRAXIS_AREAS), /não pode deixar Práxis|executaram/i);
});
