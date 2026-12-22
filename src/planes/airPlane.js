import { getRosterKey } from "./planesContent.js";
import { AIR_BOSS_POWERS, getFedAirBoss } from "./airBoss.js";
import { AIR_PLACE_NAMES } from "./airMaps.js";

// Plano do Ar (andares 31–50). Conteúdo aprovado pelo PO em 02/12/2026.
export const airPlane = {
  id: "ar",
  name: "Plano do Ar",
  terrainName: "Ilha de pedra",
  landscape: "paisagem-ar.webp",
  revelation: {
    calmed: "O vento se acalma.",
    missed: "Era uma chance de acalmar o vento, e o grupo a perdeu. A pressão não muda.",
    treasureLost: "Era um tesouro, mas o vento o leva."
  },
  theme: {
    page: "#172234",
    header: "#2d4364",
    headerBorder: "#84a5cf",
    surface: "#233249",
    surfaceAlt: "#31445f",
    panel: "rgba(35, 50, 73, 0.96)",
    border: "#84a5cf",
    borderSoft: "#4b6486",
    action: "#3b6aa5",
    actionHover: "#4a7dbd",
    scrollbarTrack: "#101927",
    scrollbarThumb: "#84a5cf",
    mapGlow: "rgba(207, 228, 255, 0.16)",
    columnColors: [
      "#cfe4ff",
      "#a5c6ef",
      "#ffe08a",
      "#b4efc6",
      "#cddbee",
      "#f4f8ff",
      "#84a5cf"
    ]
  },
  containSkills: ["Acrobacia", "Atuação", "Cavalgar", "Iniciativa", "Pontaria"],
  initiativeDamage: { 31: "6d6", 36: "7d6", 41: "8d6", 46: "9d6" },
  crossing: {
    id: "vendaval",
    name: "Vendaval",
    skills: ["Acrobacia"],
    rowLabel: "vendaval",
    failureText: "Falhar no teste do vendaval causa 4d6 de impacto.",
    cardText: "Vendaval hoje",
    combatText: "Vendaval: ataques à distância sofrem –5, e voar contra o vento custa o dobro. O mapa tático mostra a direção."
  },
  phenomena: [
    {
      id: "raio",
      name: "Raio perdido",
      when: "De manhã, fora dos eventos",
      text: "Um raio cai sem aviso. Um personagem sorteado sofre 8d10 de eletricidade. Reflexos CD {cd} reduz à metade."
    },
    {
      id: "vendaval",
      name: "Vendaval",
      when: "De manhã, até o fim do dia, em um evento",
      text: "Num combate, ataques à distância sofrem –5, e voar contra o vento custa o dobro. O mapa mostra a direção. Num desafio, há um teste a mais, de Acrobacia, e são 4 sucessos antes de 2 falhas. Falhar nele causa 4d6 de impacto."
    },
    {
      id: "cadeia",
      name: "Raio em cadeia",
      when: "No primeiro combate",
      text: "Iniciativa 1d20+10. Nas 3 primeiras rodadas, um personagem sorteado é marcado. Na vez do raio, ele e todos a até 6m sofrem {dano} de eletricidade. Reflexos CD {cd} reduz à metade.",
      combatText: "O raio entra na iniciativa, com 1d20+10. Nas 3 primeiras rodadas, sorteie no começo da rodada um personagem, que fica marcado. Na vez do raio, ele e todos a até 6m, inclusive os inimigos, sofrem {dano} de eletricidade, e Reflexos CD {cd} reduz à metade. O marcado pode se afastar dos aliados ou correr para perto dos inimigos."
    },
    {
      id: "nuvem",
      name: "Nuvem baixa",
      when: "No primeiro combate",
      text: "Uma nuvem cobre o mapa. A até 1,5m há camuflagem leve, e além disso, camuflagem total. Um vento forte pode dissipar a nuvem.",
      combatText: "Uma nuvem cobre o mapa, para os dois lados. A até 1,5m há camuflagem leve, e além disso, camuflagem total. Um vento forte tem 50% de chance por rodada de dissipar a nuvem, e um vendaval dissipa na hora."
    },
    {
      id: "levou",
      name: "O vento levou",
      when: "À noite, depois do descanso",
      text: "T’peels passam pelo acampamento. Quem falhar em Reflexos CD {cd} perde um item consumível, por sorteio. Reaver exige Percepção ou Ladinagem CD {cd} e uma ação do dia."
    },
    {
      id: "calmaria",
      name: "Calmaria",
      when: "O dia todo",
      text: "O vento para, e as ilhas ficam imóveis. Nada acontece."
    }
  ],
  challenges: [
    {
      title: "A ponte que muda de lugar",
      text: "As pedras da travessia giram com o vento. Há um ritmo, mas ele não se repete por muito tempo.",
      skills: ["Acrobacia", "Iniciativa", "Percepção", "Atletismo", "Intuição"]
    },
    {
      title: "O coro das correntes",
      text: "O vento canta numa fenda e só abre passagem para quem responde no tom certo.",
      skills: ["Atuação", "Conhecimento", "Misticismo", "Diplomacia", "Religião"]
    },
    {
      title: "A revoada selvagem",
      text: "Hipogrifos passam perto da borda, a caminho da próxima ilha. Dá para ir com eles.",
      skills: ["Cavalgar", "Adestramento", "Pontaria", "Acrobacia", "Sobrevivência"]
    }
  ],
  places: AIR_PLACE_NAMES,
  suspicious: [
    { title: "Uma pipa sem ninguém segurando", skills: ["Percepção", "Pontaria"] },
    { title: "Uma ilha pequena que segue o grupo", skills: ["Intuição", "Sobrevivência"] },
    { title: "Uma conversa trazida pelo vento", skills: ["Misticismo", "Atuação"] }
  ],
  rosters: {
    31: [
      "revoada-de-t-peel",
      "rarvnaak",
      "agelfeld",
      "jairuan",
      "tempestade-de-lagartos",
      "pteros-do-ceu-infinito",
      "daitengu",
      "tengu-bandoleiro",
      "grifo-celestial",
      "silfide-encantadora",
      "serpe-ancia",
      "manticora-ameacas-de-arton",
      "quimera",
      "hipogrifo-abissal",
      "dragao-celestial-jovem-nd-9",
      "enxame-estirge"
    ],
    41: [
      "revoada-de-t-peel-nd-8",
      "rarvnaak-nd-9",
      "agelfeld-nd-8",
      "jairuan-nd-8",
      "tempestade-de-lagartos-nd-8",
      "pteros-do-ceu-infinito-nd-8",
      "daitengu-nd-10",
      "tengu-bandoleiro-nd-8",
      "grifo-celestial-nd-10",
      "silfide-encantadora-nd-10",
      "serpe-ancia-nd-10",
      "manticora-ameacas-de-arton-nd-8",
      "quimera-nd-10",
      "hipogrifo-abissal-nd-9",
      "dragao-celestial-jovem-nd-11",
      "enxame-estirge-nd-8"
    ]
  },
  bosses: {
    35: {
      title: "A Sombra nas Nuvens",
      creatureId: "roca",
      challenge: 11,
      narration: "Uma sombra cobre a ilha inteira, e não há nuvem no céu. Depois vem o vento das asas."
    },
    40: {
      title: "O Rei do Alto",
      creatureId: "grifo-rei",
      challenge: 12,
      narration: "Dezenas de grifos estão pousados nas pedras em volta. Nenhum se mexe. Todos olham para o maior."
    },
    45: {
      title: "O Duelista do Relâmpago",
      creatureId: "eiradaan-nobre",
      challenge: 13,
      narration: "Um cavaleiro espera sobre um gamo que pisa no ar. Ele cumprimenta o grupo e pergunta quem será o primeiro."
    },
    50: {
      title: "A Coluna do Céu",
      creatureId: "hallus-tir",
      challenge: 15,
      narration: "O que parecia uma coluna sustentando o céu está girando. Os relâmpagos lá dentro desenham um rosto, e o rosto muda quando vê o grupo."
    }
  },
  getRoster: getAirRoster,
  finalBoss: {
    powers: AIR_BOSS_POWERS,
    guards: { id: "rarvnaak-nd-9", quantity: 2 },
    feed: getFedAirBoss
  }
};

export function getAirRoster(floor) {
  const key = getRosterKey(floor);
  return key ? [...airPlane.rosters[key]] : [];
}
