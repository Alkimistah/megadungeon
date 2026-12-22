import { getRosterKey } from "./planesContent.js";
import { getFedLightBoss, LIGHT_BOSS_POWERS } from "./lightBoss.js";
import { LIGHT_PLACE_NAMES } from "./lightMaps.js";

// Plano da Luz (andares 31–50). Conteúdo aprovado pelo PO em 03/12/2026.
export const lightPlane = {
  id: "luz",
  name: "Plano da Luz",
  terrainName: "Pedra clara",
  landscape: "paisagem-luz.webp",
  revelation: {
    calmed: "A claridade fica mansa por um instante.",
    missed: "Era uma chance de amansar a claridade, e o grupo a perdeu. A pressão não muda.",
    treasureLost: "Era um tesouro, mas ele se desfaz na claridade."
  },
  // A tela do andar é clara ([data-plane="luz"]); estas cores são as das janelas e do cabeçalho, que seguem escuras.
  theme: {
    page: "#2a2112",
    header: "#4a3713",
    headerBorder: "#c79a3a",
    surface: "#2a2112",
    surfaceAlt: "#3d301a",
    panel: "rgba(42, 33, 18, 0.96)",
    border: "#a9822f",
    borderSoft: "#6b5527",
    action: "#84540b",
    actionHover: "#9c6614",
    scrollbarTrack: "#1d160b",
    scrollbarThumb: "#a9822f",
    mapGlow: "rgba(255, 217, 138, 0.16)",
    columnColors: [
      "#ffd98a",
      "#e0b45c",
      "#fff1cf",
      "#9be0b0",
      "#d6c08e",
      "#f7eae0",
      "#c79a3a"
    ]
  },
  containSkills: ["Intuição", "Nobreza", "Percepção", "Religião"],
  initiativeDamage: { 31: "6d6", 36: "7d6", 41: "8d6", 46: "9d6" },
  crossing: {
    id: "miragem",
    name: "Miragem",
    skills: ["Intuição"],
    rowLabel: "miragem",
    failureText: "Falhar no teste da miragem causa 4d6 de luz.",
    cardText: "Miragem hoje",
    combatText: "Miragem: o mapa tático já traz dois inimigos falsos. Eles não causam dano e somem quando são atingidos."
  },
  phenomena: [
    {
      id: "demais",
      name: "Luz demais",
      when: "De manhã, fora dos eventos",
      text: "A claridade dói nos olhos. Quem falhar em Fortitude CD {cd} fica ofuscado até o fim do dia (–2 em ataques e em Percepção)."
    },
    {
      id: "miragem",
      name: "Miragem",
      when: "De manhã, até o fim do dia, em um evento",
      text: "Num combate, dois dos inimigos do mapa são falsos: não causam dano e somem quando são atingidos. Intuição CD {cd} e uma ação de movimento descobrem um deles. Num desafio, há um teste a mais, de Intuição, e são 4 sucessos antes de 2 falhas. Falhar nele causa 4d6 de luz."
    },
    {
      id: "feixes",
      name: "Feixes de luz",
      when: "No primeiro combate",
      text: "Iniciativa 1d20+10. Nas 3 primeiras rodadas, dois cristais do mapa disparam: {dano} de luz em todos na linha, inclusive os inimigos. Reflexos CD {cd} reduz à metade.",
      combatText: "Os cristais entram na iniciativa, com 1d20+10. No começo de cada uma das 3 primeiras rodadas, dois cristais do mapa acendem e mostram a linha do disparo. Na vez deles, todos na linha sofrem {dano} de luz, inclusive os inimigos. Reflexos CD {cd} reduz à metade. Quem está ao lado gira um cristal com uma ação de movimento e escolhe a direção."
    },
    {
      id: "restaura",
      name: "Luz que restaura",
      when: "No primeiro combate",
      text: "Quem estiver com metade dos PV ou menos recebe cura acelerada 10 até o fim do combate. Vale para os dois lados. Dano de trevas interrompe a cura por 1 rodada.",
      combatText: "Quem estiver com metade dos PV ou menos recebe cura acelerada 10 até o fim do combate. Vale para o grupo e para os inimigos. Quem sofre dano de trevas fica 1 rodada sem essa cura."
    },
    {
      id: "noite",
      name: "Noite sem escuro",
      when: "À noite, depois do descanso",
      text: "Não anoitece, e ninguém dorme direito. Quem falhar em Vontade CD {cd} começa o dia fatigado. Um personagem pode gastar a ação do dia para montar um abrigo escuro: com Sobrevivência ou Cura CD {cd}, o grupo todo descansa e perde a condição."
    },
    {
      id: "mansa",
      name: "Luz mansa",
      when: "O dia todo",
      text: "A luz fica dourada e morna. Nada acontece."
    }
  ],
  challenges: [
    {
      title: "O tribunal vazio",
      text: "As testemunhas são reflexos do próprio grupo. Elas contam o que cada um fez nos andares de cima.",
      skills: ["Diplomacia", "Intuição", "Nobreza", "Enganação", "Religião"]
    },
    {
      title: "O corredor de espelhos",
      text: "Só um dos reflexos anda na direção certa.",
      skills: ["Percepção", "Investigação", "Misticismo", "Acrobacia", "Intuição"]
    },
    {
      title: "O banquete dos cavaleiros",
      text: "Há lugares postos e regras que ninguém explica. Quem erra o gesto é convidado a sair.",
      skills: ["Nobreza", "Atuação", "Conhecimento", "Diplomacia", "Percepção"]
    }
  ],
  places: LIGHT_PLACE_NAMES,
  suspicious: [
    { title: "Uma sombra, a única do andar", skills: ["Percepção", "Misticismo"] },
    { title: "Uma criança lendo em voz alta", skills: ["Intuição", "Religião"] },
    { title: "Um espelho que mostra o grupo chegando", skills: ["Intuição", "Investigação"] }
  ],
  rosters: {
    31: [
      "revoada-de-pillys",
      "protetor",
      "shiradi",
      "fado",
      "instrumento-divino",
      "golem-de-espelhos",
      "centopeia-solar",
      "escorpiao-de-cristal-nd-5",
      "bulette-de-geodo",
      "aspecto-de-valkaria",
      "eiradaan-guardiao",
      "forjador-liturgico",
      "aspecto-de-azgher",
      "aspecto-de-khalmyr",
      "bufalo-paladino-de-bullton",
      "couatl-da-luz-nd-9"
    ],
    41: [
      "revoada-de-pillys-nd-8",
      "protetor-nd-9",
      "shiradi-nd-9",
      "fado-nd-10",
      "instrumento-divino-nd-9",
      "golem-de-espelhos-nd-11",
      "centopeia-solar-nd-10",
      "escorpiao-de-cristal-nd-8",
      "bulette-de-geodo-nd-9",
      "aspecto-de-valkaria-nd-8",
      "eiradaan-guardiao-nd-9",
      "forjador-liturgico-nd-10",
      "aspecto-de-azgher-nd-8",
      "aspecto-de-khalmyr-nd-8",
      "bufalo-paladino-de-bullton-nd-8",
      "couatl-da-luz-nd-11"
    ]
  },
  bosses: {
    35: {
      title: "O Juiz",
      creatureId: "probo",
      challenge: 11,
      narration: "Há uma cadeira para cada personagem, com o nome gravado. O juiz já está de pé, com a espada na mão e a sentença pronta."
    },
    40: {
      title: "O Touro do Meio-Dia",
      creatureId: "totem-do-pai-de-tudo-aspecto-de-azgher",
      challenge: 12,
      narration: "O sol desse andar está no chão, pastando. Quando ele ergue a cabeça, as estrelas em volta se acendem."
    },
    45: {
      title: "O Guardião da Criação",
      creatureId: "allaraz-nd-13",
      challenge: 13,
      narration: "Ele está consertando um vaso, caco por caco. Pede que o grupo espere. Depois olha as armas e suspira."
    },
    50: {
      title: "O Cavaleiro Sem Destino",
      creatureId: "muhir",
      challenge: 15,
      narration: "Ele não guarda porta nenhuma. Só estava passando, ouviu falar do grupo e resolveu esperar. Tira as luvas, sorri e pergunta se todos estão prontos."
    }
  },
  getRoster: getLightRoster,
  finalBoss: {
    powers: LIGHT_BOSS_POWERS,
    guards: { id: "protetor-nd-9", quantity: 2 },
    feed: getFedLightBoss
  }
};

export function getLightRoster(floor) {
  const key = getRosterKey(floor);
  return key ? [...lightPlane.rosters[key]] : [];
}
