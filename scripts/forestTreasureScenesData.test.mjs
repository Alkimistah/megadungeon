import assert from "node:assert/strict";
import test from "node:test";
import { generateMapData } from "../src/generator.js";
import { createRng } from "../src/random.js";
import { forest11to20Profile as profile } from "../src/floorProfiles/forest11to20.js";
import { getEligibleForestTraps, trapCatalog } from "../src/traps.js";
import { pickClimateName, pickTreasureScene } from "../src/forestTreasureScene.js";
import { skillOptionsByRoomType } from "../src/tables.js";
import { scenes, climateNotes } from "../src/forestTreasureScenes.js";

const MAPS = 300;
const errors = [];
const fail = (msg) => errors.push(msg);

// Perícias: as de src/tables.js mais as do livro básico.
const tableSkills = new Set();
for (const list of Object.values(skillOptionsByRoomType ?? {})) {
  for (const option of list ?? []) if (option?.skill) tableSkills.add(option.skill);
}
const BOOK_SKILLS = ["Acrobacia", "Adestramento", "Atletismo", "Atuação", "Cavalgar", "Conhecimento", "Cura",
  "Diplomacia", "Enganação", "Fortitude", "Furtividade", "Guerra", "Iniciativa", "Intimidação", "Intuição",
  "Investigação", "Jogatina", "Ladinagem", "Luta", "Misticismo", "Nobreza", "Percepção", "Pilotagem",
  "Pontaria", "Reflexos", "Religião", "Sobrevivência", "Vontade"];
const OFICIOS = ["alfaiate", "alquimista", "armeiro", "artesão", "carpinteiro", "cozinheiro", "escriba",
  "estalajadeiro", "fazendeiro", "ferreiro", "joalheiro", "marinheiro", "minerador", "pedreiro", "pescador", "tecelão"];
const SKILLS = new Set([...BOOK_SKILLS, ...tableSkills].filter((s) => s !== "Ofício"));
const isSkill = (s) => SKILLS.has(s) || OFICIOS.some((o) => s === `Ofício (${o})`);

// Terrenos e detalhes do perfil.
const terrainOptions = profile.environmentRules?.terrain?.terrainOptions
  ?? Object.values(profile).find((v) => v?.terrain?.terrainOptions)?.terrain?.terrainOptions;
const terrainNames = terrainOptions.map((o) => o.value.name);
const allTags = new Set(trapCatalog.flatMap((t) => t.tags ?? []));
const FAMILIES = ["chuva", "vento", "frio", "calor", "neblina", "granizo"];

// 1. Levantamento: 300 mapas v6.
const floorOf = (i) => 11 + (i % 10);
const counts = {};
const terrainCount = {};
const envs = [];
for (let i = 0; i < MAPS; i++) {
  const floor = floorOf(i);
  const seed = `verificar-task-4-${i}`;
  const depth = profile.recommendations.encountersByFloor[floor];
  const baseDC = profile.recommendations.baseDcByFloor[floor];
  const levels = generateMapData(depth, baseDC, profile, floor, createRng(seed), { version: 6, mapSeed: seed });
  for (const node of levels.flat()) {
    const type = node.contentType ?? node.type;
    if (!(type === "treasure" || node.revealedLabel === "Tesouro") || !node.environment) continue;
    const terrain = node.environment.terrain.name;
    const features = node.environment.terrain.features.map((f) => f.name);
    terrainCount[terrain] = (terrainCount[terrain] ?? 0) + 1;
    counts[terrain] ??= {};
    for (const f of features) counts[terrain][f] = (counts[terrain][f] ?? 0) + 1;
    envs.push({ floor, baseDC, terrain, features, climates: node.environment.climate.map((c) => c.name) });
  }
}

// 2. Regras.
const ids = new Set();
for (const s of scenes) {
  if (ids.has(s.id)) fail(`id repetido: ${s.id}`);
  ids.add(s.id);
  if (s.terrain !== null && !terrainNames.includes(s.terrain)) fail(`${s.id}: terreno desconhecido ${s.terrain}`);
  if (!["test", "trap", "free"].includes(s.format)) fail(`${s.id}: formato inválido`);
  if (!s.description?.trim()) fail(`${s.id}: sem descrição`);
  if (JSON.stringify(s).includes("undefined")) fail(`${s.id}: texto com undefined`);
  for (const f of s.features ?? []) {
    const known = terrainOptions.some((o) => o.value.featureOptions.some((fo) => fo.value.name === f)) || f === "Solo encharcado";
    if (!known) fail(`${s.id}: detalhe desconhecido ${f}`);
  }
  if (s.format === "test") {
    if (![2, 3].includes(s.successes)) fail(`${s.id}: successes ${s.successes} (deve ser 2 ou 3)`);
    if (!s.steps?.length) fail(`${s.id}: teste sem etapas`);
    if (!s.failure?.trim()) fail(`${s.id}: teste sem frase de falha`);
    for (const step of s.steps ?? []) {
      if (!step.text?.trim()) fail(`${s.id}: etapa sem texto`);
      for (const skill of step.skills ?? []) if (!isSkill(skill)) fail(`${s.id}: perícia fora de Tormenta20: ${skill}`);
    }
  }
  if (s.format === "trap") {
    if (!s.trapPlacement?.trim()) fail(`${s.id}: armadilha sem posição`);
    for (const tag of s.excludedTrapTags ?? []) if (!allTags.has(tag)) fail(`${s.id}: etiqueta desconhecida ${tag}`);
  }
}
if (scenes.length < 40 || scenes.length > 60) fail(`total de cenas ${scenes.length} fora de 40 a 60`);

const sorteaveis = terrainOptions.filter((o) => o.weight > 0).map((o) => o.value.name);
for (const terrain of sorteaveis) {
  for (const format of ["test", "trap", "free"]) {
    const ok = scenes.some((s) => s.format === format && (s.features ?? []).length === 0 && (s.terrain === terrain || s.terrain === null));
    if (!ok) fail(`${terrain}: sem cena genérica de formato ${format}`);
  }
}
for (const [terrain, feats] of Object.entries(counts)) {
  for (const [feature, n] of Object.entries(feats)) {
    if (n / terrainCount[terrain] < 0.05) continue;
    const ok = scenes.some((s) => (s.terrain === terrain || s.terrain === null) && (s.features ?? []).includes(feature));
    if (!ok) fail(`${terrain}/${feature} (${n}/${terrainCount[terrain]}): sem cena própria`);
  }
}
for (const note of climateNotes) {
  if (!FAMILIES.includes(note.family)) fail(`${note.id}: família desconhecida`);
  if (note.dcAdjustment != null && (note.dcAdjustment > 2 || note.dcAdjustment < 1)) fail(`${note.id}: dcAdjustment ${note.dcAdjustment}`);
  if (note.dcAdjustment != null && !note.affectsSkills?.length) fail(`${note.id}: ajuste sem perícia`);
  for (const skill of note.affectsSkills ?? []) if (!isSkill(skill)) fail(`${note.id}: perícia fora de Tormenta20: ${skill}`);
  if (ids.has(note.id)) fail(`id repetido: ${note.id}`);
  ids.add(note.id);
}
for (const family of FAMILIES) {
  if (!climateNotes.some((n) => n.family === family)) fail(`família de clima sem frase: ${family}`);
}


const formatCount = { test: 0, trap: 0, free: 0 };
for (const [index, env] of envs.entries()) {
  const band = profile.challengeRules.floorBands.find((b) => b.floors.includes(env.floor)).byType;
  const traps = getEligibleForestTraps(profile, { maximumChallenge: profile.trapRules.normalV5.maximumChallenge(band.normal), mode: "standalone" });
  try {
    const result = pickTreasureScene({
      environment: { terrain: env.terrain, features: env.features, climate: pickClimateName(env.climates) },
      scenes, climateNotes, traps, baseDC: env.baseDC, treasureChallenge: band.treasure, rng: createRng(`sim:${index}`)
    });
    formatCount[result.format]++;
    const scene = scenes.find((s) => s.id === result.sceneId);
    if (result.format === "trap" && result.trap && (scene.excludedTrapTags ?? []).some((t) => result.trap.tags.includes(t))) {
      fail(`${scene.id}: recebeu armadilha excluída ${result.trap.name}`);
    }
  } catch (error) {
    fail(`simulação: ${error.message}`);
  }
}

test("dados das cenas de tesouro respeitam as regras e sorteiam sem erro", () => {
  assert.ok(envs.length >= 200, `só ${envs.length} nós levantados`);
  assert.deepEqual(errors, []);
  assert.ok(formatCount.test > 0 && formatCount.trap > 0 && formatCount.free > 0);
});
