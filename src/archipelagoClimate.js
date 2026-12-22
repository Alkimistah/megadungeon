import { CLIMATE_NORMAL, getClimateByName } from "./environment.js";
import { createRng, pick } from "./random.js";

/** Climas da emboscada noturna. A ordem faz parte do sorteio: não reordene. */
export const boatWeather = [
  CLIMATE_NORMAL,
  { name: "Neblina", effect: "A neblina marítima concede camuflagem." },
  { name: "Vento forte", effect: "-2 em ataques à distância. A cada rodada, 50% de chance de apagar chamas ou dissipar névoas." },
  { name: "Chuva", effect: "-5 em testes de Percepção. Também aplica os efeitos de vento forte (-2 em ataques à distância e 50% de chance por rodada de apagar chamas ou dissipar névoas)." }
];

const narratives = {
  "Clima normal": "O dia está firme, com mar calmo em volta da ilha.",
  Neblina: "Uma neblina baixa cobre a costa e esconde o que está a poucos passos.",
  "Vento forte": "O vento sopra firme do mar e não dá trégua.",
  Chuva: "Uma chuva pesada cai sobre a ilha desde cedo.",
  Vendaval: "Rajadas fortes dobram o que está de pé e levam embora o que está solto.",
  Tempestade: "Nuvens negras fecham o céu, e os raios caem perto da costa.",
  Furacão: "O mar está revolto, e o vento arranca tudo o que não está preso ao chão.",
  Calor: "O ar treme de calor, e a sombra não alivia.",
  Frio: "O frio corta a pele e congela o borrifo das ondas.",
  Neve: "A neve cai sem parar e cobre o caminho."
};

function getClimate(name) {
  const climate = boatWeather.find(item => item.name === name) ?? getClimateByName(name);
  return { name, effect: climate.effect, narrative: narratives[name] };
}

function pickClimateName({ base, byTheme }, themeId, rng) {
  const weights = Object.entries({ ...base, ...byTheme[themeId] });
  let roll = rng() * weights.reduce((sum, [, weight]) => sum + weight, 0);
  return weights.find(([, weight]) => (roll -= weight) < 0)[0];
}

export const pickBoatWeather = rng => pick(rng, boatWeather);

/**
 * Clima de cada ilha no dia atual. Sai da seed e do número do dia; o nome sorteado vai para o
 * salvamento, então um ajuste nos pesos não muda o dia em andamento.
 */
export function createDailyClimate(rules, islands, saved) {
  const { seed } = saved;
  const byFloor = Object.fromEntries(Object.values(islands).map(({ floor, themeId }) => {
    const name = saved.byFloor?.[floor];
    return [floor, Object.hasOwn(narratives, name ?? "")
      ? name
      : pickClimateName(rules, themeId, createRng(`${seed}:clima:dia-${saved.day}:ilha-${floor}`))];
  }));
  return { seed, day: saved.day, byFloor, knownFloors: saved.knownFloors ?? [] };
}

export function getIslandClimate({ byFloor, knownFloors }, floor) {
  return { ...getClimate(byFloor[floor]), known: knownFloors.includes(floor) };
}

/** O clima só aparece no mapa: não entra na seed, no elenco nem na posição das peças. */
export function withMapClimate(tacticalMap, climate) {
  if (!tacticalMap || !climate) return tacticalMap;
  const entries = [{ name: climate.name, effect: climate.effect }];
  return { ...tacticalMap, climate: entries, ...(tacticalMap.scene ? { scene: { ...tacticalMap.scene, climate: entries } } : {}) };
}
