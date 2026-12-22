import { feedBossCreature } from "./planeBoss.js";

export const LIGHT_BOSS_POWERS = [
  "+5 em Fortitude, Reflexos e Vontade",
  "O Golpe Pessoal causa 14d6 de eletricidade, em vez de 10d6",
  "Ele perde a vulnerabilidade a trevas",
  "Dois Protetores lutam ao lado dele"
];

const LIGHT_BOSS_CHANGES = {
  2(copy) {
    const strike = copy.abilities.find((ability) => ability.name === "Golpe Pessoal");
    if (strike) strike.text = strike.text.replace("10d6 pontos", "14d6 pontos");
  },
  3(copy) {
    if (copy.stats?.defensesText) {
      copy.stats.defensesText = copy.stats.defensesText.replace(", vulnerabilidade a trevas", "");
    }
  }
};

export function getFedLightBoss(creature, pressure) {
  return feedBossCreature(creature, pressure, LIGHT_BOSS_POWERS, LIGHT_BOSS_CHANGES);
}
