import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { sampleMissionFixture } from "./missionOffersFixture.mjs";

const fixture = JSON.parse(readFileSync(new URL("./missionOffers.fixture.json", import.meta.url), "utf8"));

test("ofertas da masmorra (andares 1-10) seguem o fixture fixo", () => {
  assert.deepEqual(sampleMissionFixture().dungeon, fixture.dungeon);
});

test("ofertas da floresta (andares 11-20) seguem o fixture fixo", () => {
  assert.deepEqual(sampleMissionFixture().forest, fixture.forest);
});

test("ofertas e caçadas do arquipélago (andares 21-30) seguem o fixture fixo", () => {
  assert.deepEqual(sampleMissionFixture().archipelago, fixture.archipelago);
});
