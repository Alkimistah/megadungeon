// Ids das fichas lidos direto dos módulos por tipo, sem importar ecology.js
// (index.js valida ecology.js ao ser importado, e um ecology.js quebrado não pode travar o apply).

import { animalCreatures } from "../../src/creatureCatalog/animals.js";
import { constructCreatures } from "../../src/creatureCatalog/constructs.js";
import { humanoidCreatures } from "../../src/creatureCatalog/humanoids.js";
import { monsterCreatures } from "../../src/creatureCatalog/monsters.js";
import { spiritCreatures } from "../../src/creatureCatalog/spirits.js";
import { undeadCreatures } from "../../src/creatureCatalog/undead.js";
import { eventCreatures } from "../../src/creatureCatalog/events.js";
import { getCrystalVariant } from "../../src/creatureCatalog/crystalVariants.js";
import { getVolcanicVariant } from "../../src/creatureCatalog/volcanicVariants.js";
import { getIceVariants } from "../../src/creatureCatalog/iceVariants.js";
import { getFireVariants } from "../../src/creatureCatalog/fireVariants.js";
import { getWaterVariants } from "../../src/creatureCatalog/waterVariants.js";
import { getEarthVariants } from "../../src/creatureCatalog/earthVariants.js";
import { getAirVariants } from "../../src/creatureCatalog/airVariants.js";
import { getDarkVariants } from "../../src/creatureCatalog/darkVariants.js";
import { getLightVariants } from "../../src/creatureCatalog/lightVariants.js";
import { bestiaryCreatures } from "../../src/creatureCatalog/bestiary.js";

// As fichas existentes precedem as inclusões do Bestiário.
export function rawCreatures() {
  const seen = new Map();
  for (const list of [animalCreatures, constructCreatures, spiritCreatures, humanoidCreatures, monsterCreatures, undeadCreatures, eventCreatures, bestiaryCreatures]) {
    for (const creature of list) if (!seen.has(creature.id)) seen.set(creature.id, creature);
  }
  for (const creature of [...seen.values()]) {
    for (const variant of [getCrystalVariant(creature), getVolcanicVariant(creature)]) {
      if (!variant) continue;
      seen.set(variant.id, variant);
      for (const lightVariant of getLightVariants(variant)) seen.set(lightVariant.id, lightVariant);
    }
    for (const variant of getIceVariants(creature)) {
      seen.set(variant.id, variant);
      for (const waterVariant of getWaterVariants(variant)) seen.set(waterVariant.id, waterVariant);
    }
    for (const variant of getFireVariants(creature)) seen.set(variant.id, variant);
    for (const variant of getWaterVariants(creature)) seen.set(variant.id, variant);
    for (const variant of getEarthVariants(creature)) seen.set(variant.id, variant);
    for (const variant of getAirVariants(creature)) seen.set(variant.id, variant);
    for (const variant of getDarkVariants(creature)) seen.set(variant.id, variant);
    for (const variant of getLightVariants(creature)) seen.set(variant.id, variant);
  }
  return seen;
}

export const catalogCreatureIds = () => new Set(rawCreatures().keys());
