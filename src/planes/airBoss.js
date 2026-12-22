import { feedBossCreature } from "./planeBoss.js";

export const AIR_BOSS_POWERS = [
  "+5 em Fortitude, Reflexos e Vontade",
  "O Relâmpago Selvagem atinge duas criaturas, em vez de uma",
  "Ele perde a vulnerabilidade a ácido",
  "Dois Rarvnaaks invisíveis lutam ao lado dele"
];

const AIR_BOSS_CHANGES = {
  2(copy) {
    const lightning = copy.abilities.find((ability) => ability.name === "Relâmpago Selvagem");
    if (lightning) lightning.text = lightning.text.replace("em uma criatura em alcance médio", "em duas criaturas em alcance médio");
  },
  3(copy) {
    if (copy.stats?.defensesText) {
      copy.stats.defensesText = copy.stats.defensesText.replace("; vulnerabilidade a ácido", "");
    }
  }
};

export function getFedAirBoss(creature, pressure) {
  return feedBossCreature(creature, pressure, AIR_BOSS_POWERS, AIR_BOSS_CHANGES);
}
