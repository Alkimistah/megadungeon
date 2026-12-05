import { feedBossCreature } from "./planeBoss.js";

export const WATER_BOSS_POWERS = [
  "+5 em Fortitude, Reflexos e Vontade",
  "O Maremoto varre um cone de 18m, em vez de 12m",
  "Ele perde a vulnerabilidade a fogo",
  "Dois Corganns lutam ao lado dele"
];

const WATER_BOSS_CHANGES = {
  2(copy) {
    const maremoto = copy.abilities.find((ability) => ability.name === "Maremoto");
    if (maremoto) {
      maremoto.text = maremoto.text.replace("cone de 12m", "cone de 18m");
    }
  },
  3(copy) {
    if (copy.stats?.defensesText) {
      copy.stats.defensesText = copy.stats.defensesText.replace("; vulnerabilidade a fogo", "");
    }
  }
};

export function getFedWaterBoss(creature, pressure) {
  return feedBossCreature(creature, pressure, WATER_BOSS_POWERS, WATER_BOSS_CHANGES);
}
