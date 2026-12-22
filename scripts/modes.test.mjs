import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import { archipelago21to30Profile } from "../src/floorProfiles/archipelago21to30.js";
import { dungeon1to10Profile } from "../src/floorProfiles/dungeon1to10.js";
import { forest11to20Profile } from "../src/floorProfiles/forest11to20.js";
import { planes31to50Profile } from "../src/floorProfiles/planes31to50.js";
import { getMode, MODES } from "../src/modes/index.js";
import { CARD_DECORATORS, SCREEN_FACTORIES } from "../src/modes/screens.js";

const PROFILES = [dungeon1to10Profile, forest11to20Profile, archipelago21to30Profile, planes31to50Profile];

test("toda faixa tem um modo registrado, e modo desconhecido não passa em silêncio", () => {
  assert.deepEqual(PROFILES.map(profile => getMode(profile).id), ["extended-exploration", "node-map", "archipelago", "planes"]);
  assert.throws(() => getMode({ mode: "inexistente" }), /Modo de exploração desconhecido/);
});

test("todo modo cumpre o contrato e tem uma tela", () => {
  for (const [id, mode] of Object.entries(MODES)) {
    for (const field of ["stateKey", "label", "generateLabel"]) assert.equal(typeof mode[field], "string", `${id}.${field}`);
    for (const field of ["hasMissions", "hasLegend"]) assert.equal(typeof mode[field], "boolean", `${id}.${field}`);
    for (const field of ["bodyClass", "stageClass", "unknownPathsHint"]) {
      assert.ok(mode[field] === null || typeof mode[field] === "string", `${id}.${field}`);
    }
    for (const field of ["createState", "saveSession", "restoreSession", "validateSession"]) assert.equal(typeof mode[field], "function", `${id}.${field}`);
    assert.equal(typeof SCREEN_FACTORIES[id], "function", `tela de ${id}`);
  }
  assert.equal(new Set(Object.values(MODES).map(mode => mode.stateKey)).size, Object.keys(MODES).length);
  assert.deepEqual(Object.keys(SCREEN_FACTORIES).sort(), Object.keys(MODES).sort());
  assert.ok(Object.keys(CARD_DECORATORS).every(id => MODES[id]));
});

// O que é de uma faixa fica no modo dela: a parte comum não testa modo nem faixa pelo nome.
test("a parte comum do app não conhece modos nem faixas pelo nome", () => {
  const names = [...Object.keys(MODES), ...PROFILES.map(profile => profile.id)];
  for (const file of ["main.js", "savedExpedition.js", "sessionSnapshot.js", "sessionValidation.js"]) {
    const source = readFileSync(new URL(`../src/${file}`, import.meta.url), "utf8");
    assert.deepEqual(names.filter(name => source.includes(`"${name}"`)), [], file);
  }
});
