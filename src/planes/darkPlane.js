import { getRosterKey } from "./planesContent.js";
import { DARK_BOSS_POWERS, getFedDarkBoss } from "./darkBoss.js";
import { DARK_PLACE_NAMES } from "./darkMaps.js";

// Plano das Trevas (andares 31–50). Conteúdo aprovado pelo PO em 03/12/2026.
export const darkPlane = {
  id: "trevas",
  name: "Plano das Trevas",
  terrainName: "Pedra negra",
  landscape: "paisagem-trevas.webp",
  revelation: {
    calmed: "As vozes se calam por um instante.",
    missed: "Era uma chance de calar as vozes, e o grupo a perdeu. A pressão não muda.",
    treasureLost: "Era um tesouro, mas a escuridão o engole."
  },
  theme: {
    page: "#0f0d14",
    header: "#1f152e",
    headerBorder: "#8a62c4",
    surface: "#17121f",
    surfaceAlt: "#271b38",
    panel: "rgba(23, 18, 31, 0.96)",
    border: "#8a62c4",
    borderSoft: "#594277",
    action: "#6b3fa8",
    actionHover: "#7d50bd",
    scrollbarTrack: "#08070b",
    scrollbarThumb: "#8a62c4",
    mapGlow: "rgba(176, 107, 255, 0.14)",
    columnColors: [
      "#c9a4fb",
      "#a07bd6",
      "#ffe08a",
      "#9be0b0",
      "#c6bcd4",
      "#f5ebe4",
      "#8a62c4"
    ]
  },
  containSkills: ["Enganação", "Furtividade", "Jogatina", "Ladinagem", "Misticismo"],
  initiativeDamage: { 31: "6d6", 36: "7d6", 41: "8d6", 46: "9d6" },
  crossing: {
    id: "faminta",
    name: "Escuridão faminta",
    skills: ["Misticismo", "Furtividade"],
    rowLabel: "escuridão faminta",
    failureText: "Falhar no teste da escuridão causa 4d6 de trevas.",
    cardText: "Escuridão faminta hoje",
    combatText: "Escuridão faminta: todos ficam cegos até o fim do combate, inclusive os inimigos, e nenhuma luz acende."
  },
  phenomena: [
    {
      id: "medo",
      name: "Medo antigo",
      when: "De manhã, fora dos eventos",
      text: "Uma lembrança que não é de ninguém passa pelo grupo. Quem falhar em Vontade CD {cd} fica abalado até o fim do dia (–2 em testes de perícia)."
    },
    {
      id: "faminta",
      name: "Escuridão faminta",
      when: "De manhã, até o fim do dia, em um evento",
      text: "Num combate, todos ficam cegos até o fim, inclusive os inimigos. Num desafio, há um teste a mais, de Misticismo ou Furtividade, e são 4 sucessos antes de 2 falhas. Falhar nele causa 4d6 de trevas."
    },
    {
      id: "maos",
      name: "Mãos no escuro",
      when: "No primeiro combate",
      text: "Iniciativa 1d20+10. Nas 3 primeiras rodadas, cada personagem sem um aliado a até 3m sofre {dano} de trevas e é arrastado 9m. Fortitude CD {cd} reduz à metade e evita o arrasto.",
      combatText: "As mãos entram na iniciativa, com 1d20+10. Nas 3 primeiras rodadas, na vez delas, cada personagem sem um aliado a até 3m sofre {dano} de trevas e é arrastado 9m para longe do grupo. Fortitude CD {cd} reduz à metade e evita o arrasto. Quem está acompanhado não sofre nada."
    },
    {
      id: "sombras",
      name: "Sombras soltas",
      when: "No primeiro combate",
      text: "Na 2ª rodada, a sombra de cada personagem se agarra a ele e causa 2d10 de trevas no começo de cada turno do dono. Ela tem 1 PV e Defesa {cd}.",
      combatText: "No começo da 2ª rodada, a sombra de cada personagem se agarra a ele e só ataca o dono: 2d10 de trevas no começo de cada turno dele, sem ataque nem teste de resistência. Cada sombra tem 1 PV e Defesa {cd}, e qualquer um pode atacá-la. Elas somem no fim do combate e não contam no ND."
    },
    {
      id: "esqueci",
      name: "O que eu sabia fazer?",
      when: "À noite, depois do descanso",
      text: "Quem falhar em Vontade CD {cd} esquece uma perícia treinada, por sorteio. Outro personagem pode ajudar a lembrar: gasta a ação do dia e passa em Misticismo ou Intuição CD {cd}. Ao sair do plano, tudo volta."
    },
    {
      id: "quieto",
      name: "Escuro quieto",
      when: "O dia todo",
      text: "As vozes se calam. Nada acontece."
    }
  ],
  challenges: [
    {
      title: "A mesa de apostas",
      text: "Os jogadores não têm rosto. Apostam lembranças e aceitam trapaça, desde que seja bem feita.",
      skills: ["Jogatina", "Enganação", "Ladinagem", "Intuição", "Percepção"]
    },
    {
      title: "O dormitório",
      text: "Centenas de coisas dormem penduradas no teto. A saída fica do outro lado.",
      skills: ["Furtividade", "Acrobacia", "Adestramento", "Iniciativa", "Sobrevivência"]
    },
    {
      title: "A fechadura que mente",
      text: "Ela diz em voz alta como deve ser aberta. Só uma das instruções é verdadeira.",
      skills: ["Ladinagem", "Intuição", "Misticismo", "Investigação", "Enganação"]
    }
  ],
  places: DARK_PLACE_NAMES,
  suspicious: [
    { title: "Uma vela acesa", skills: ["Misticismo", "Percepção"] },
    { title: "Passos iguais aos do grupo", skills: ["Furtividade", "Percepção"] },
    { title: "Uma porta que diz “obrigado”", skills: ["Intuição", "Enganação"] }
  ],
  rosters: {
    31: [
      "corcel-das-trevas",
      "mastim-das-sombras",
      "mantor",
      "aparicao",
      "fantasma",
      "vampiro-neofito",
      "vampiro-fidalgo",
      "armeiro-de-tenebra-devoto",
      "armeiro-de-tenebra-clerigo",
      "ceifeiro-sombrio",
      "aspecto-de-tenebra",
      "lobisomem-barbaro",
      "necromante",
      "entessombra-broto",
      "legionario-condenado",
      "quimera-zumbi"
    ],
    41: [
      "corcel-das-trevas-nd-8",
      "mastim-das-sombras-nd-9",
      "mantor-nd-8",
      "aparicao-nd-8",
      "fantasma-nd-9",
      "vampiro-neofito-nd-8",
      "vampiro-fidalgo-nd-10",
      "armeiro-de-tenebra-devoto-nd-8",
      "armeiro-de-tenebra-clerigo-nd-10",
      "ceifeiro-sombrio-nd-9",
      "aspecto-de-tenebra-nd-8",
      "lobisomem-barbaro-nd-8",
      "necromante-nd-9",
      "entessombra-broto-nd-11",
      "legionario-condenado-nd-9",
      "quimera-zumbi-nd-8"
    ]
  },
  bosses: {
    35: {
      title: "A Voz dos Outros",
      creatureId: "aranha-ossea",
      challenge: 11,
      narration: "Alguém do grupo chama por ajuda lá na frente. Ele está bem ao seu lado e não abriu a boca."
    },
    40: {
      title: "A Serpente da Noite",
      creatureId: "couatl-das-trevas",
      challenge: 12,
      narration: "Dois olhos de prata se acendem no alto, como luas. Uma voz dentro da cabeça de cada um diz boa noite, pelo nome."
    },
    45: {
      title: "O Que Enxerga",
      creatureId: "tirano-ocular",
      challenge: 13,
      narration: "No plano em que ninguém vê, alguma coisa abre um olho. Depois outro. Depois todos."
    },
    50: {
      title: "O Credor",
      creatureId: "dabbus",
      challenge: 15,
      narration: "Há uma mesa, um contrato e uma pena. Ele oferece levar o grupo até o fundo da masmorra, de graça. O preço está numa linha que ninguém consegue ler."
    }
  },
  getRoster: getDarkRoster,
  finalBoss: {
    powers: DARK_BOSS_POWERS,
    guards: { id: "mastim-das-sombras-nd-9", quantity: 2 },
    feed: getFedDarkBoss
  }
};

export function getDarkRoster(floor) {
  const key = getRosterKey(floor);
  return key ? [...darkPlane.rosters[key]] : [];
}
