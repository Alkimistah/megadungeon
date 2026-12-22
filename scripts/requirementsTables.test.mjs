import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import { archipelago21to30Profile } from "../src/floorProfiles/archipelago21to30.js";
import { dungeon1to10Profile } from "../src/floorProfiles/dungeon1to10.js";
import { forest11to20Profile } from "../src/floorProfiles/forest11to20.js";
import { createArchipelagoState } from "../src/archipelagoState.js";
import { createRng } from "../src/random.js";

// Os requisitos repetem números do perfil para o mestre ler; estes testes impedem que divirjam.
const read = file => readFileSync(new URL(`../${file}`, import.meta.url), "utf8");
function readTable(file, header) {
  const lines = read(file).split("\n");
  const start = lines.findIndex(line => line.startsWith(header));
  assert.ok(start >= 0, `${file} sem a tabela "${header}"`);
  const end = lines.findIndex((line, index) => index > start && !line.startsWith("|"));
  return lines.slice(start + 2, end).map(line => line.split("|").slice(1, -1).map(cell => cell.trim()));
}

test("requisitos 1–10: progresso, CD e tempo seguem o perfil", () => {
  const { baseMinutesByFloor, progressByFloor } = dungeon1to10Profile.extendedExploration;
  assert.deepEqual(
    readTable("REQUISITOS_ANDARES_1_A_10.md", "| Andar | Sucessos").map(row => row.map(Number)),
    Object.entries(progressByFloor).map(([floor, rules]) =>
      [Number(floor), rules.successesRequired, rules.failureLimit, rules.baseDc, baseMinutesByFloor[floor]])
  );
});

test("requisitos 11–20: profundidade e CD seguem o perfil", () => {
  const { baseDcByFloor, encountersByFloor } = forest11to20Profile.recommendations;
  assert.deepEqual(
    readTable("REQUISITOS_ANDARES_11_A_20.md", "| Andar | Profundidade").map(row => row.map(Number)),
    forest11to20Profile.floors.map(floor => [floor, encountersByFloor[floor], baseDcByFloor[floor]])
  );
});

test("requisitos 21–30: setores e ND dos guardiões seguem o código", () => {
  const { islands } = createArchipelagoState(archipelago21to30Profile, createRng("requisitos")).getSnapshot();
  const byDifficulty = ["initial", "intermediate", "advanced"].map(difficulty => islands.find(island => island.difficulty === difficulty));
  const file = "REQUISITOS_ANDARES_21_A_30.md";
  const [sectors] = readTable(file, "| | Iniciais");
  assert.deepEqual(sectors.slice(1).map(Number), byDifficulty.map(island => island.objectives.length));

  const { dailyClimate, themePools } = archipelago21to30Profile.archipelago;
  assert.deepEqual(readTable(file, "| Ilha | Climas além do normal"), Object.values(themePools).flat().map(({ id, name }) =>
    [name, dailyClimate.byTheme[id].climates.map(climate =>
      `${climate.name}${climate.name === climate.rule ? "" : ` (${climate.rule})`} ${climate.chance}`).join(", ")]));

  const challenges = readTable(file, "| Faixa | Combates de setor");
  assert.deepEqual(challenges.map(([, , guardian]) => parseInt(guardian, 10)),
    [...byDifficulty, islands.at(-1)].map(island => island.baseChallenge));
});
