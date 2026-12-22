import { firePlane } from "./firePlane.js";
import { waterPlane } from "./waterPlane.js";
import { earthPlane } from "./earthPlane.js";
import { airPlane } from "./airPlane.js";
import { darkPlane } from "./darkPlane.js";
import { lightPlane } from "./lightPlane.js";
import { PLANE_DOORS } from "./planesContent.js";

const PLANES_BY_ID = new Map([
  [firePlane.id, firePlane],
  [waterPlane.id, waterPlane],
  [earthPlane.id, earthPlane],
  [airPlane.id, airPlane],
  [darkPlane.id, darkPlane],
  [lightPlane.id, lightPlane]
]);

export function getPlane(planeId) {
  if (typeof planeId !== "string") return null;
  return PLANES_BY_ID.get(planeId) ?? null;
}

export function getPlayablePlane(planeId) {
  const plane = getPlane(planeId);
  if (!plane) return null;
  const door = PLANE_DOORS.find((d) => d.id === planeId);
  return door?.playable === true ? plane : null;
}
