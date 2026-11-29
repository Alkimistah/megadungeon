import assert from "node:assert/strict";
import test from "node:test";
import { atollExploration } from "../src/archipelagoAtoll.js";
import { coralCoastExploration } from "../src/archipelagoCoralCoast.js";
import { shipwreckedExploration } from "../src/archipelagoShipwrecked.js";
import { giantKelpExploration } from "../src/archipelagoGiantKelp.js";
import { mistExploration } from "../src/archipelagoMist.js";
import { shipGraveyardExploration } from "../src/archipelagoShipGraveyard.js";
import { abandonedShipExploration } from "../src/archipelagoAbandonedShip.js";
import { cyclopeanRuinsExploration } from "../src/archipelagoCyclopeanRuins.js";
import { seaCavesExploration } from "../src/archipelagoSeaCaves.js";
import { pirateFortExploration } from "../src/archipelagoPirateFort.js";
import { sacredExploration } from "../src/archipelagoSacred.js";
import { icebergExploration } from "../src/archipelagoIceberg.js";
import { saltAndBonesExploration } from "../src/archipelagoSaltAndBones.js";
import { getIslandCreatureIds } from "../src/archipelagoCreatureRules.js";
import { calculateCombatND } from "../src/challenge.js";
import { getCreatureById } from "../src/creatureCatalog/index.js";
import { createIslandGuardian } from "../src/archipelagoPilot.js";
import { withIslandTacticalLayout } from "../src/archipelagoTacticalMap.js";
import { createNodeTacticalMap } from "../src/nodeTacticalMap.js";
import { archipelago21to30Profile as profile } from "../src/floorProfiles/archipelago21to30.js";

const islands = [
  ["atoll", atollExploration],
  ["coral-coast", coralCoastExploration],
  ["shipwrecked", shipwreckedExploration],
  ["giant-kelp", giantKelpExploration],
  ["mist", mistExploration],
  ["ship-graveyard", shipGraveyardExploration],
  ["abandoned-ship", abandonedShipExploration],
  ["cyclopean-ruins", cyclopeanRuinsExploration],
  ["sea-caves", seaCavesExploration],
  ["pirate-held", pirateFortExploration],
  ["sacred", sacredExploration],
  ["iceberg", icebergExploration],
  ["salt-and-bones", saltAndBonesExploration]
];

const islandsByTheme = Object.fromEntries(islands);

test("nenhum guardião das ilhas antigas usa ficha do elenco de setor da própria ilha", () => {
  const exceptions = {
    "escolhidos-de-beluhga": ["elfo-do-gelo-cacador"],
    "devorador-da-carcaca": ["falange"],
    "mestre-dos-ouvintes": ["falso-vidente", "zumbi-fantasmagorico"]
  };
  for (const [themeId, exploration] of islands) {
    const roster = new Set(getIslandCreatureIds(themeId));
    exploration.guardians.forEach((guardian, index) => {
      const repeated = guardian.creatures
        .map(c => c.id)
        .filter(id => roster.has(id) && !(exceptions[guardian.id] || []).includes(id));
      assert.deepEqual(repeated, [], `${themeId} ${guardian.id ?? index}`);
    });
  }
});

test("as oito trocas fecham o ND do Centro com uma ficha só", () => {
  const swaps = [
    ["atoll", 2, "selako-tigre-rainha-da-lagoa", 8],
    ["coral-coast", 0, "elfo-do-mar-senhor-do-arco", 8],
    ["giant-kelp", 0, "khovantir", 8],
    ["giant-kelp", 1, "mare-urticante", 8],
    ["giant-kelp", 2, "elfo-do-mar-pastor-das-frondes", 8],
    ["abandoned-ship", 1, "fantasma-o-capitao", 9],
    ["cyclopean-ruins", 2, "troll-das-cavernas", 9],
    ["pirate-held", 1, "kemooz", 9]
  ];
  for (const [themeId, index, creatureId, nd] of swaps) {
    const guardian = islandsByTheme[themeId].guardians[index];
    assert.deepEqual(guardian.creatures, [{ id: creatureId, quantity: 1 }], `${themeId} ${index}`);
    assert.equal(
      calculateCombatND([{ challengeRating: getCreatureById(creatureId).challengeRating, quantity: 1 }]),
      nd,
      `${themeId} ${creatureId}`
    );
  }
});

test("o troll cabe na área inicial do Centro das Ruínas", () => {
  const enemyArea = { minX: 11, maxX: 15, minY: 2, maxY: 9 };
  for (let seed = 0; seed <= 7; seed += 1) {
    const cena = createIslandGuardian(
      { floor: 25, themeId: "cyclopean-ruins", baseChallenge: 9, objectives: [], outcomes: {} },
      "golem-religado",
      profile,
      `troll-${seed}`
    );
    const map = createNodeTacticalMap(withIslandTacticalLayout(cena, "cyclopean-ruins"));
    const enemies = map.scene.pieces.filter(piece => piece.side === "enemy");
    assert.ok(enemies.length > 0, `troll-${seed}: deve ter peça inimiga`);
    for (const piece of enemies) {
      assert.ok(
        piece.x >= enemyArea.minX &&
        piece.x + piece.width - 1 <= enemyArea.maxX &&
        piece.y >= enemyArea.minY &&
        piece.y + piece.height - 1 <= enemyArea.maxY,
        `troll-${seed}: peça fora da área ${JSON.stringify({ piece, enemyArea })}`
      );
    }
  }
});
