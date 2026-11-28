import { placementExceptions as defaultExceptions, climateMarks as defaultMarks } from "./forestCreaturePlacementData.js";

export const PLACEMENT_TYPES = ["humanoid", "monster", "spirit", "undead", "construct"];

const ALWAYS_TERRAIN = ["floresta", "pantano", "aquatico", "colina", "planicie"];
const ALWAYS_PLACE = ["masmorra", "ruinas", "catacumbas"];
const HOT = ["Calor", "Calor extremo"];
const COLD = ["Frio", "Frio extremo"];

function terrainTolerated(tag, creature, terrainName) {
  if (ALWAYS_TERRAIN.includes(tag)) return true;
  if (tag === "montanha") return terrainName === "Colinas";
  if (tag === "subterraneo") {
    return terrainName === "Pântano" && (creature.ecology?.places ?? []).includes("masmorra");
  }
  return false;
}

function placeTolerated(tag, terrainName) {
  if (ALWAYS_PLACE.includes(tag)) return true;
  if (tag === "alturas") return terrainName === "Colinas";
  if (tag === "costa-ilhas") return terrainName === "Aquático";
  return false;
}

function climateConflict(mark, climateNames) {
  if (mark === "frio") return climateNames.some((n) => HOT.includes(n));
  if (mark === "calor") return climateNames.some((n) => COLD.includes(n));
  return false;
}

export function explainForestPlacement(
  creature,
  { terrainName, climateNames } = {},
  { placementExceptions = defaultExceptions, climateMarks = defaultMarks } = {},
) {
  climateNames = climateNames ?? [];
  if (!PLACEMENT_TYPES.includes(creature.type)) return { eligible: true, rule: "allowed", tag: null };
  const baseId = creature.baseCreatureId ?? creature.id;
  const exception = placementExceptions[baseId];
  const mark = climateMarks[baseId];
  if (mark && climateConflict(mark, climateNames)) return { eligible: false, rule: "climate", tag: mark };
  if (exception) return { eligible: exception.rule === "allow", rule: "exception", tag: exception.rule };

  const terrains = creature.ecology?.terrains ?? [];
  const places = creature.ecology?.places ?? [];
  if (terrains.length) {
    const tolerated = terrains.find((t) => terrainTolerated(t, creature, terrainName));
    return tolerated
      ? { eligible: true, rule: "allowed", tag: tolerated }
      : { eligible: false, rule: "terrain", tag: terrains[0] };
  }
  if (places.length) {
    const tolerated = places.find((p) => placeTolerated(p, terrainName));
    return tolerated
      ? { eligible: true, rule: "allowed", tag: tolerated }
      : { eligible: false, rule: "place", tag: places[0] };
  }
  return { eligible: true, rule: "unmarked", tag: null };
}

export function isForestPlacementEligible(creature, context, data) {
  return explainForestPlacement(creature, context, data).eligible;
}
