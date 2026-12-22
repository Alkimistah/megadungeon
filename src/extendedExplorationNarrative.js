// Textos do log da Masmorra: chegada ao andar e resultado das ações.
import { BOSS_FLOOR } from "./extendedExplorationRules.js";
import { pick } from "./random.js";

export function getFloorName(floor) {
  return {
    1: "primeiro andar",
    2: "segundo andar",
    3: "terceiro andar",
    4: "quarto andar",
    5: "quinto andar",
    6: "sexto andar",
    7: "sétimo andar",
    8: "oitavo andar",
    9: "nono andar",
    10: "décimo andar"
  }[floor] || `andar ${floor}`;
}

export function getFloorArrivalLog(floor, isInitial = false, rng = Math.random) {
  if (floor === BOSS_FLOOR) {
    return isInitial
      ? "A jornada começa diante da câmara final: fios grossos, casulos e silêncio anunciam a presença da Matriarca Aracnídea."
      : "O grupo desce até o décimo andar, onde a masmorra se abre no covil da Matriarca Aracnídea.";
  }

  if (isInitial || floor === 1) {
    return "O grupo entra na masmorra, começando sua jornada no primeiro andar.";
  }

  return pick(rng, [
    `O grupo desce mais profundamente na masmorra, chegando ao ${getFloorName(floor)}.`,
    `A escadaria termina em corredores mais escuros: o grupo alcança o ${getFloorName(floor)}.`,
    `A masmorra engole mais alguns passos, e o grupo chega ao ${getFloorName(floor)}.`
  ]);
}

function getApproachAction(approach) {
  return approach.label.includes(":")
    ? approach.label.split(":").slice(1).join(":").trim()
    : approach.label;
}

export function getApproachNarrative(approach, outcome) {
  const action = getApproachAction(approach);
  const actionLower = action.toLocaleLowerCase("pt-BR");
  const isSuccess = outcome === "success" || outcome === "criticalSuccess";
  const prefix = {
    Acrobacia: `Um personagem assume a dianteira e tenta ${actionLower} para vencer a geometria irregular do labirinto.`,
    Adestramento: `Um personagem tenta ${actionLower} para lidar com uma criatura ou sinal animal no caminho.`,
    Atletismo: `Um personagem usa força e impulso para ${actionLower} e abrir passagem pelo obstáculo.`,
    Conhecimento: `Um personagem recorre ao estudo para usar ${actionLower} como chave de leitura do labirinto.`,
    Cura: `Um personagem examina vestígios físicos e usa ${actionLower} para entender o que aconteceu ali.`,
    Diplomacia: `Um personagem tenta ${actionLower} para transformar um encontro social em rota segura.`,
    Enganação: `Um personagem usa ${actionLower} para atravessar a situação sem revelar a intenção do grupo.`,
    Fortitude: `Um personagem se coloca à prova para ${actionLower} e manter o grupo em movimento.`,
    Furtividade: `Um personagem reduz o ritmo do grupo para ${actionLower} sem chamar atenção.`,
    Guerra: `Um personagem lê o espaço como campo de batalha e tenta ${actionLower}.`,
    Intimidação: `Um personagem usa presença e ameaça para ${actionLower} e abrir caminho.`,
    Intuição: `Um personagem segue um pressentimento e tenta ${actionLower}.`,
    Investigação: `Um personagem assume a busca ativa e tenta ${actionLower} pistas úteis no labirinto.`,
    Ladinagem: `Um personagem trabalha com cuidado para ${actionLower} sem acionar riscos ocultos.`,
    Misticismo: `Um personagem interpreta sinais arcanos e tenta ${actionLower}.`,
    Nobreza: "Com sua educação de nobre, um personagem interpreta símbolos, etiqueta e arquitetura para indicar uma rota segura pelo labirinto.",
    Ofício: `Um personagem usa conhecimento técnico para ${actionLower} e transformar o obstáculo em passagem.`,
    Percepção: action === "Observar"
      ? "Um personagem decidiu tomar a liderança e observar possíveis caminhos."
      : `Um personagem se concentra nos seus sentidos e tenta ${actionLower} sinais do caminho.`,
    Reflexos: `Um personagem se move no instante certo para ${actionLower} ao perigo do labirinto.`,
    Religião: `Um personagem usa tradição sagrada para ${actionLower} os sinais do caminho.`,
    Sobrevivência: `Um personagem usa experiência de jornada para ${actionLower} dentro do labirinto.`,
    Vontade: `Um personagem se centra e tenta ${actionLower} diante da pressão mental da masmorra.`
  }[approach.skill] || `Um personagem tenta ${actionLower} para avançar pelo labirinto.`;

  return isSuccess
    ? `${prefix} A leitura se confirma, e a masmorra cede alguns metros de caminho.`
    : `${prefix} O caminho parece promissor por um instante, mas a masmorra distorce a rota.`;
}
