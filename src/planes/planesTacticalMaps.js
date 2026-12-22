import { createNodeTacticalMap } from "../nodeTacticalMap.js";
import { createAirTacticalMap } from "./airMaps.js";
import { createDarkTacticalMap } from "./darkMaps.js";
import { createEarthTacticalMap } from "./earthMaps.js";
import { createFireTacticalMap } from "./fireMaps.js";
import { createLightTacticalMap } from "./lightMaps.js";
import { createWaterTacticalMap } from "./waterMaps.js";

// Plano novo com plantas próprias: acrescente aqui.
export const PLANE_MAP_BUILDERS = {
  fogo: createFireTacticalMap,
  agua: createWaterTacticalMap,
  terra: createEarthTacticalMap,
  ar: createAirTacticalMap,
  trevas: createDarkTacticalMap,
  luz: createLightTacticalMap
};

/** Mapa do evento com as plantas do plano, ou o mapa comum de encontro se o plano ainda não tem as dele. */
export function createPlaneTacticalMap(planeId, event, options) {
  return PLANE_MAP_BUILDERS[planeId]?.(event, options) ?? createNodeTacticalMap(event.node);
}
