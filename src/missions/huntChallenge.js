import { roundToQuarter } from "../challenge.js";

export const HUNT_CHALLENGE_BELOW = 0.5;
export const HUNT_CHALLENGE_ABOVE = 1;

export function getHuntChallengeWindow(baseChallenge) {
  return {
    minimum: Math.max(0.25, baseChallenge - HUNT_CHALLENGE_BELOW),
    maximum: baseChallenge + HUNT_CHALLENGE_ABOVE
  };
}

export function getHuntChallengeLimit(baseChallenge) {
  return roundToQuarter(baseChallenge + HUNT_CHALLENGE_ABOVE);
}
