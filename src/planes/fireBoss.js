import { PRESSURE_LEVELS } from "./planesContent.js";

export const BOSS_PRESSURE_POWERS = [
  "+5 em Fortitude, Reflexos e Vontade",
  "Irromper cria seis esferas, em vez de quatro",
  "O frio não apaga mais o Corpo Ígneo",
  "Duas Salamandras Guerreiras lutam ao lado dele"
];

export function getFedBossCreature(creature, pressure) {
  if (!creature || !Number.isInteger(pressure) || pressure <= 0) return creature;

  const clamped = Math.min(4, pressure);
  const copy = structuredClone(creature);

  if (clamped >= 1) {
    copy.stats.fortitude += 5;
    copy.stats.reflex += 5;
    copy.stats.will += 5;
  }

  if (clamped >= 2) {
    const irromper = copy.abilities.find((ability) => ability.name === "Irromper");
    if (irromper) {
      irromper.text = irromper.text.replace("quatro esferas", "seis esferas");
    }
  }

  if (clamped >= 3) {
    copy.abilities = copy.abilities.filter((ability) => ability.name !== "Resfriamento Forçado");
  }

  const activePowers = BOSS_PRESSURE_POWERS.slice(0, clamped);
  const pressureName = PRESSURE_LEVELS[clamped].name;
  copy.abilities.unshift({
    name: "Alimentado pela pressão",
    timing: null,
    text: `Pressão ${pressureName} no começo da luta. Já contado nesta ficha: ${activePowers.join("; ")}`
  });

  return copy;
}
