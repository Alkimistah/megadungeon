import { PRESSURE_LEVELS } from "./planesContent.js";

export function feedBossCreature(creature, pressure, powers, changes = {}) {
  if (!creature || !Number.isInteger(pressure) || pressure <= 0) return creature;

  const clamped = Math.min(4, pressure);
  const copy = structuredClone(creature);

  if (clamped >= 1) {
    copy.stats.fortitude += 5;
    copy.stats.reflex += 5;
    copy.stats.will += 5;
  }

  for (const step of [2, 3]) {
    if (clamped >= step && typeof changes?.[step] === "function") {
      changes[step](copy);
    }
  }

  const activePowers = powers.slice(0, clamped);
  const pressureName = PRESSURE_LEVELS[clamped].name;
  copy.abilities.unshift({
    name: "Alimentado pela pressão",
    timing: null,
    text: `Pressão ${pressureName} no começo da luta. Já contado nesta ficha: ${activePowers.join("; ")}`
  });

  return copy;
}
