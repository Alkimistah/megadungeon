// Fixture congelada: não regravar. Este script só roda com a geração 7; regravar depois
// de mudanças no gerador ou no resolvedor invalida a comparação com a v7.
// Grava a expedição v7 serializada (rodar só com GENERATION_VERSION = 7).
import { writeFileSync } from "node:fs";
import { forest11to20Profile as profile } from "../../src/floorProfiles/forest11to20.js";
import { prepareForestExpedition, serializeForestExpedition } from "../../src/forestExpedition.js";

const expedition = prepareForestExpedition({ seed: "restauracao-v7", profile, missions: [], startFloor: 19, depth: 8, baseDc: 23 });
if (expedition.generationVersion !== 7) throw new Error("Rodar apenas com a geração 7.");
writeFileSync(new URL("./forestV7Expedition.json", import.meta.url), JSON.stringify(serializeForestExpedition(expedition)));
