import { feedBossCreature } from "./planeBoss.js";

export const BOSS_PRESSURE_POWERS = [
  "+5 em Fortitude, Reflexos e Vontade",
  "Irromper cria seis esferas, em vez de quatro",
  "O frio não apaga mais o Corpo Ígneo",
  "Duas Salamandras Guerreiras lutam ao lado dele"
];

const FIRE_BOSS_CHANGES = {
  2(copy) {
    const irromper = copy.abilities.find((ability) => ability.name === "Irromper");
    if (irromper) {
      irromper.text = irromper.text.replace("quatro esferas", "seis esferas");
    }
  },
  3(copy) {
    copy.abilities = copy.abilities.filter((ability) => ability.name !== "Resfriamento Forçado");
  }
};

export function getFedBossCreature(creature, pressure) {
  return feedBossCreature(creature, pressure, BOSS_PRESSURE_POWERS, FIRE_BOSS_CHANGES);
}
