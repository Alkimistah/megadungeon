import { dungeon1to10Profile } from "./dungeon1to10.js";
import { forest11to20Profile } from "./forest11to20.js";
import { archipelago21to30Profile } from "./archipelago21to30.js";
import { planes31to50Profile } from "./planes31to50.js";
import { isPlanesPreview } from "../previewAccess.js";

export const FLOOR_PROFILES = isPlanesPreview()
  ? [dungeon1to10Profile, forest11to20Profile, archipelago21to30Profile, planes31to50Profile]
  : [dungeon1to10Profile, forest11to20Profile, archipelago21to30Profile];

export function getNextFloorRange(profileId) {
  const index = FLOOR_PROFILES.findIndex((profile) => profile.id === profileId);
  const next = index >= 0 ? FLOOR_PROFILES[index + 1] || null : null;
  return next?.preview ? null : next;
}

export function getFloorProfile(profileId) {
  return FLOOR_PROFILES.find((profile) => profile.id === profileId) || FLOOR_PROFILES[0];
}
