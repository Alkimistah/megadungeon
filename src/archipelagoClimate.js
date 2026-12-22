import { CLIMATE_NORMAL, getClimateByName } from "./environment.js";
import { createRng, pick } from "./random.js";

/** Climas da emboscada noturna. A ordem faz parte do sorteio: não reordene. */
export const boatWeather = [
  CLIMATE_NORMAL,
  { name: "Neblina", effect: "A neblina marítima concede camuflagem." },
  { name: "Vento forte", effect: "-2 em ataques à distância. A cada rodada, 50% de chance de apagar chamas ou dissipar névoas." },
  { name: "Chuva", effect: "-5 em testes de Percepção. Também aplica os efeitos de vento forte (-2 em ataques à distância e 50% de chance por rodada de apagar chamas ou dissipar névoas)." }
];

// Texto completo de cada regra. O da neblina marítima é só do barco.
export function getClimateRule(name) {
  if (name === "Neblina") return getClimateByName(name);
  return boatWeather.find(item => item.name === name) ?? getClimateByName(name);
}

function getClimates({ normalChance, byTheme }, themeId) {
  const { normal, climates } = byTheme[themeId] ?? { normal: "", climates: [] };
  return [{ name: CLIMATE_NORMAL.name, rule: CLIMATE_NORMAL.name, chance: normalChance, narrative: normal }, ...climates];
}

function pickClimateName(rules, themeId, rng) {
  const climates = getClimates(rules, themeId);
  let roll = rng() * climates.reduce((sum, { chance }) => sum + chance, 0);
  return climates.find(({ chance }) => (roll -= chance) < 0).name;
}

export const pickBoatWeather = rng => pick(rng, boatWeather);

/**
 * Clima de cada ilha no dia atual. Sai da seed e do número do dia; o nome sorteado vai para o
 * salvamento, então um ajuste nas chances não muda o dia em andamento. Nome que não é da ilha é sorteado de novo.
 */
export function createDailyClimate(rules, islands, saved) {
  const { seed } = saved;
  const byFloor = Object.fromEntries(Object.values(islands).map(({ floor, themeId }) => {
    const name = saved.byFloor?.[floor];
    return [floor, getClimates(rules, themeId).some(climate => climate.name === name)
      ? name
      : pickClimateName(rules, themeId, createRng(`${seed}:clima:dia-${saved.day}:ilha-${floor}`))];
  }));
  return { seed, day: saved.day, byFloor, knownFloors: saved.knownFloors ?? [] };
}

/** Clima do dia da ilha: nome e narração do tema, com o efeito da regra que ele usa. */
export function getIslandClimate(rules, { byFloor, knownFloors }, { floor, themeId }) {
  const { name, rule, narrative } = getClimates(rules, themeId).find(climate => climate.name === byFloor[floor]);
  const { effect } = getClimateRule(rule);
  return { name, rule, narrative, effect: name === rule ? effect : `Regra de ${rule}: ${effect}`, known: knownFloors.includes(floor) };
}

/** O clima só aparece no mapa: não entra na seed, no elenco nem na posição das peças. */
export function withMapClimate(tacticalMap, climate) {
  if (!tacticalMap || !climate) return tacticalMap;
  const entries = [{ name: climate.name, rule: climate.rule, effect: climate.effect }];
  return { ...tacticalMap, climate: entries, ...(tacticalMap.scene ? { scene: { ...tacticalMap.scene, climate: entries } } : {}) };
}
