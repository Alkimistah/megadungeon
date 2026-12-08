import { feedBossCreature } from "./planeBoss.js";

export const EARTH_BOSS_POWERS = [
  "+5 em Fortitude, Reflexos e Vontade",
  "O Sopro Corrosivo cobre um cone de 18m, em vez de 12m",
  "Ele perde a vulnerabilidade a eletricidade",
  "Dois Bulettes lutam ao lado dele"
];

const EARTH_BOSS_CHANGES = {
  2(copy) {
    const breath = copy.abilities.find((ability) => ability.name === "Sopro Corrosivo");
    if (breath) breath.text = breath.text.replace("cone de 12m", "cone de 18m");
  },
  3(copy) {
    if (copy.stats?.defensesText) {
      copy.stats.defensesText = copy.stats.defensesText.replace(", vulnerabilidade a eletricidade", "");
    }
  }
};

export function getFedEarthBoss(creature, pressure) {
  return feedBossCreature(creature, pressure, EARTH_BOSS_POWERS, EARTH_BOSS_CHANGES);
}
