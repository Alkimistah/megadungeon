// Efeitos automáticos de presságios, eventos e anomalias, reconhecidos pelo texto da tabela.
import { BOSS_FLOOR, getFloorRules } from "./extendedExplorationRules.js";

const MENTAL_SOCIAL_SKILLS = ["Conhecimento", "Diplomacia", "Enganação", "Intimidação", "Intuição", "Misticismo", "Nobreza", "Religião", "Vontade"];
const SUBSTANCE_TRACE_SKILLS = ["Cura", "Investigação", "Ladinagem", "Misticismo", "Ofício", "Percepção", "Sobrevivência"];

function getGravityDamageDice(floor) {
  if (floor <= 2) return "1d6";
  if (floor <= 4) return "2d6";
  if (floor <= 6) return "3d6";
  return "4d6";
}

export function createSceneEffect(detail) {
  if (detail.includes("Sangue ainda fresco")) {
    return {
      label: "Rastro de sangue fresco: a próxima criatura entra ferida",
      type: "enemyWounded",
      value: 0.75,
      note: "Os sinais apontam para uma luta recente. Aplique PV inicial em 75% para cada inimigo gerado."
    };
  }

  if (detail.includes("Som de patrulha") || detail.includes("Teias, ossos") || detail.includes("menos surpreendente")) {
    return {
      label: "O grupo antecipa o perigo: próxima cena começa com vantagem",
      type: "partyAdvantage",
      note: "A ameaça deixa sinais suficientes para preparação. O mapa inclui posições claras de vantagem para o grupo."
    };
  }

  if (detail.includes("Passagem estreita")) {
    return {
      label: "A passagem aperta: um personagem começa isolado na próxima cena",
      type: "isolatedParty",
      note: "O grupo atravessa em fila e perde coesão. O mapa posiciona 1 marcador do grupo separado dos demais."
    };
  }

  if (detail.includes("Cristais falsos brilham")) {
    return {
      label: "Cristais falsos atraem o grupo para perto da ameaça",
      type: "partyAdjacentToThreat",
      note: "O brilho funciona como isca. O mapa posiciona o grupo adjacente à criatura, armadilha ou ameaça principal."
    };
  }

  return null;
}

export function createImmediateSceneEffect(detail, profile, floor) {
  if (detail.includes("Sala se reconstrói sozinha") || detail.includes("remove 1 sucesso")) {
    return {
      label: "A sala se reconstrói e apaga parte da rota",
      type: "loseSuccess",
      value: 1
    };
  }

  if (detail.includes("adiciona 1 sucesso") || detail.includes("Corredor encurta")) {
    return {
      label: "Um atalho se revela entre os corredores",
      type: "gainSuccess",
      value: 1
    };
  }

  if (detail.includes("Rota circular evidente")) {
    return {
      label: "A rota circular finalmente faz sentido",
      type: "removeFailure",
      value: 1
    };
  }

  if (detail.includes("Gravidade falha por instantes")) {
    const dc = getFloorRules(profile, floor)?.baseDc || 10;
    const damage = getGravityDamageDice(floor);

    return {
      label: `A gravidade falha: teste de Reflexos DC ${dc}`,
      type: "sceneInstruction",
      note: `O chão foge sob os pés por um instante. Cada personagem faz teste de Reflexos DC ${dc}; em falha, sofre ${damage} de dano.`
    };
  }

  if (detail.includes("Parede respira lentamente")) {
    const dc = getFloorRules(profile, floor)?.baseDc || 10;

    return {
      label: `A parede respira: teste de Fortitude DC ${dc}`,
      type: "sceneInstruction",
      note: `A pedra pulsa como carne viva. O grupo faz teste de Fortitude DC ${dc}; em falha, fica enjoado no próximo combate.`
    };
  }

  return null;
}

function createTestEffectId(type) {
  return `${type}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function createPendingTestEffect(detail, currentFloor) {
  if (detail.includes("Vozes repetem frases do grupo")) {
    return {
      id: createTestEffectId("voices"),
      label: "As vozes da masmorra confundem o próximo teste: dificuldade +1",
      type: "testModifier",
      dcModifier: 1,
      skills: MENTAL_SOCIAL_SKILLS,
      note: "As paredes devolvem frases do grupo em tons errados. Aplica-se ao próximo teste mental ou social relevante."
    };
  }

  if (detail.includes("Sombras agem com atraso")) {
    return {
      id: createTestEffectId("delayed-shadows"),
      label: "As sombras se atrasam e traem os sentidos: dificuldade +1",
      type: "testModifier",
      dcModifier: 1,
      skills: ["Intuição", "Vontade"],
      note: "Os movimentos não batem com os reflexos na parede. Aplica-se ao próximo teste de Intuição ou Vontade."
    };
  }

  if (detail.includes("Cheiro de ácido") || detail.includes("Cheiro de sangue") || detail.includes("Cheiro de ferrugem")) {
    return {
      id: createTestEffectId("trace-scent"),
      label: `${detail.split(":")[0]} guia o caminho: dificuldade -2`,
      type: "testModifier",
      dcModifier: -2,
      skills: SUBSTANCE_TRACE_SKILLS,
      note: "O odor denuncia algo que a pedra tentava esconder. Aplica-se ao próximo teste apropriado para interpretar rastros, substâncias, mecanismos ou passagem."
    };
  }

  if (detail.includes("Corrente de ar diferente")) {
    return {
      id: createTestEffectId("air-current"),
      label: "Uma corrente de ar revela a rota: dificuldade -2",
      type: "testModifier",
      dcModifier: -2,
      skills: ["Percepção", "Sobrevivência"],
      note: "O vento carrega cheiro de espaço aberto. Aplica-se ao próximo teste de Percepção ou Sobrevivência para rota."
    };
  }

  if (detail.includes("Visão do andar seguinte")) {
    return {
      id: createTestEffectId("next-floor-vision"),
      label: "Um vislumbre do andar inferior permanece na memória: dificuldade -2",
      type: "testModifier",
      dcModifier: -2,
      targetFloor: Math.min(currentFloor + 1, BOSS_FLOOR),
      note: "A masmorra mostra uma imagem breve do caminho adiante. Aplica-se ao primeiro teste do próximo andar."
    };
  }

  return null;
}

export function isTestEffectApplicable(effect, approach) {
  if (!effect || !approach) return false;
  if (effect.targetFloor) return false;
  if (!effect.skills?.length) return true;

  return effect.skills.includes(approach.skill);
}
