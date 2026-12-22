import { feedBossCreature } from "./planeBoss.js";

export const DARK_BOSS_POWERS = [
  "+5 em Fortitude, Reflexos e Vontade",
  "As pancadas causam 6d8 de trevas, em vez de 2d8",
  "Ele começa a luta já sob o efeito de Velocidade",
  "Dois Mastins-das-Sombras lutam ao lado dele"
];

const DARK_BOSS_CHANGES = {
  2(copy) {
    const melee = copy.actions.find((action) => action.name === "Corpo a Corpo");
    if (melee) melee.text = melee.text.replace("mais 2d8 trevas", "mais 6d8 trevas");
  },
  3(copy) {
    const haste = copy.abilities.find((ability) => ability.name === "Velocidade");
    if (haste) haste.text += " Já está ativa no começo da luta, sem gastar a ação nem os PM de lançamento.";
  }
};

export function getFedDarkBoss(creature, pressure) {
  return feedBossCreature(creature, pressure, DARK_BOSS_POWERS, DARK_BOSS_CHANGES);
}
