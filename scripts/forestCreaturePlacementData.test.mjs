import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";
import { creatureCatalog, getAutomaticCreatureCatalog } from "../src/creatureCatalog/index.js";
import { forest11to20Profile as profile } from "../src/floorProfiles/forest11to20.js";
import { explainForestPlacement, PLACEMENT_TYPES } from "../src/forestCreaturePlacement.js";
import { climateMarks, placementExceptions } from "../src/forestCreaturePlacementData.js";

const DATA = { placementExceptions, climateMarks };
const EMPTY = { placementExceptions: {}, climateMarks: {} };
const TERRAINS = ["Floresta", "Pântano", "Aquático", "Colinas", "Planície aberta"];
const byId = new Map(creatureCatalog.map((c) => [c.id, c]));
const requiredTag = profile.creatureRules.ecology.requiredTerrainTagByName ?? {};
const pool = getAutomaticCreatureCatalog(profile).filter((c) => PLACEMENT_TYPES.includes(c.type));
const aquaticOk = (c, t) => !requiredTag[t] || (c.ecology?.terrains ?? []).includes(requiredTag[t]);
const eligible = (c, t, data) => aquaticOk(c, t) && explainForestPlacement(c, { terrainName: t, climateNames: [] }, data).eligible;

test("exceções: ids existentes, tipos da regra, regra e motivo válidos", () => {
  assert.ok(Object.keys(placementExceptions).length > 0);
  for (const [id, ex] of Object.entries(placementExceptions)) {
    const c = byId.get(id);
    assert.ok(c, `id inexistente ${id}`);
    assert.notEqual(c.type, "animal", `${id} é animal`);
    assert.ok(PLACEMENT_TYPES.includes(c.type), `${id} fora da regra`);
    assert.ok(["allow", "exclude"].includes(ex.rule), `${id} regra inválida`);
    assert.ok(typeof ex.reason === "string" && ex.reason.trim(), `${id} sem motivo`);
  }
});

test("marcas de clima: ids existentes e valores válidos", () => {
  assert.ok(Object.keys(climateMarks).length > 0);
  for (const [id, mark] of Object.entries(climateMarks)) {
    assert.ok(byId.has(id), `id inexistente ${id}`);
    assert.ok(["frio", "calor"].includes(mark), `${id} marca inválida`);
  }
});

test("variantes do Livro Básico herdam exceção e marca da ficha base", () => {
  for (const c of creatureCatalog) {
    const base = c.variantOf;
    if (!base || c.id === base || !PLACEMENT_TYPES.includes(c.type)) continue;
    const be = placementExceptions[base];
    if (be) assert.equal(placementExceptions[c.id]?.rule, be.rule, `${c.id} sem exceção de ${base}`);
    if (climateMarks[base]) assert.equal(climateMarks[c.id], climateMarks[base], `${c.id} sem marca de ${base}`);
    const ve = placementExceptions[c.id];
    if (ve) assert.equal(be?.rule, ve.rule, `${c.id} tem exceção sem a base ${base} igual`);
    if (climateMarks[c.id]) assert.equal(climateMarks[base], climateMarks[c.id], `${c.id} tem marca sem a base ${base} igual`);
  }
});

test("nenhum tipo × terreno seco × faixa fica sem fichas elegíveis em normal", () => {
  for (const type of PLACEMENT_TYPES) for (const t of TERRAINS) for (const band of profile.challengeRules.floorBands) {
    const ofType = pool.filter((c) => c.type === type && c.challengeRating <= band.byType.normal);
    const depois = ofType.filter((c) => eligible(c, t, DATA)).length;
    const antes = ofType.filter((c) => aquaticOk(c, t)).length;
    if (t === "Aquático") { if (antes > 0) assert.ok(depois > 0 || ofType.filter((c) => eligible(c, t, EMPTY)).length === 0, `${type} ${t} ${band.floors}`); continue; }
    assert.ok(depois > 0, `0 fichas: ${type} · ${t} · andares ${band.floors.join("-")}`);
  }
});

const draftUrl = new URL("../recursos/lugar-das-criaturas/rascunho.json", import.meta.url);
test("dados gravados são iguais ao rascunho aprovado", { skip: !existsSync(draftUrl) }, () => {
  const draft = JSON.parse(readFileSync(draftUrl, "utf8"));
  assert.deepEqual(placementExceptions, draft.placementExceptions);
  assert.deepEqual(climateMarks, draft.climateMarks);
});
