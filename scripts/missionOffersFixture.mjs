import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dungeon1to10Profile } from "../src/floorProfiles/dungeon1to10.js";
import { forest11to20Profile } from "../src/floorProfiles/forest11to20.js";
import { archipelago21to30Profile } from "../src/floorProfiles/archipelago21to30.js";
import { createRng } from "../src/random.js";
import { createArchipelagoState } from "../src/archipelagoState.js";
import { createMissionGenerationContext, generateMissionOffers } from "../src/missions/missionGenerator.js";
import { createArchipelagoHuntEncounter } from "../src/missions/archipelagoMissionEncounter.js";

const SEEDS = Array.from({ length: 8 }, (_, i) => `fixa-${i + 1}`);

function draftFor(seed, profile) {
  const snapshot = createArchipelagoState(profile, createRng(seed)).getSnapshot();
  return {
    islands: snapshot.islands.map((island) => ({
      baseChallenge: island.baseChallenge,
      difficulty: island.difficulty,
      floor: island.floor,
      name: island.name,
      objectives: island.objectives,
      themeId: island.themeId,
      themeName: island.themeName
    }))
  };
}

function sampleFlat(profile) {
  return Object.fromEntries(SEEDS.map(seed => [
    seed,
    generateMissionOffers(createMissionGenerationContext({ currentSeed: seed, profile }))
  ]));
}

function sampleArchipelago() {
  const profile = archipelago21to30Profile;
  return Object.fromEntries(SEEDS.map(seed => {
    const worldDraft = draftFor(seed, profile);
    const offers = generateMissionOffers(createMissionGenerationContext({ currentSeed: seed, profile, worldDraft }));
    const hunts = {};
    for (const mission of offers) {
      const encounter = createArchipelagoHuntEncounter(mission, profile);
      if (encounter) hunts[mission.id] = encounter;
    }
    return [seed, { offers, hunts }];
  }));
}

export function sampleMissionFixture() {
  return {
    dungeon: sampleFlat(dungeon1to10Profile),
    forest: sampleFlat(forest11to20Profile),
    archipelago: sampleArchipelago()
  };
}

if (process.argv[1] === fileURLToPath(import.meta.url) && process.argv.includes("--write")) {
  const target = fileURLToPath(new URL("./missionOffers.fixture.json", import.meta.url));
  writeFileSync(target, `${JSON.stringify(sampleMissionFixture(), null, 2)}\n`);
  console.log(`Gravado: ${target}`);
}
