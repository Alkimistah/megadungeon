export const waterPlane = {
  id: "agua",
  name: "Plano da Água",
  landscape: "paisagem-agua.webp",
  revelation: {
    calmed: "A água se acalma.",
    missed: "Era uma chance de acalmar a água, e o grupo a perdeu. A pressão não muda.",
    treasureLost: "Era um tesouro, mas a água o leva."
  },
  theme: {
    page: "#06151b",
    header: "#0b2f3c",
    headerBorder: "#2f88a0",
    surface: "#0c222b",
    surfaceAlt: "#12333f",
    panel: "rgba(12, 34, 43, 0.96)",
    border: "#2f88a0",
    borderSoft: "#1c4a58",
    action: "#0d6b86",
    actionHover: "#127f9e",
    scrollbarTrack: "#081c24",
    scrollbarThumb: "#2f88a0",
    mapGlow: "rgba(95, 214, 238, 0.16)",
    columnColors: [
      "#5fd6ee",
      "#57bfd8",
      "#ffe08a",
      "#9be0b0",
      "#bfdde4",
      "#e9f8fb",
      "#2f88a0"
    ]
  },
  containSkills: ["Atletismo", "Conhecimento", "Diplomacia", "Pilotagem"],
  initiativeDamage: { 31: "6d6", 36: "7d6", 41: "8d6", 46: "9d6" },
  crossing: {
    id: "correnteza",
    name: "Correnteza",
    skills: ["Atletismo"],
    rowLabel: "correnteza",
    failureText: "Falhar no teste da correnteza causa 4d6 de frio.",
    cardText: "Correnteza hoje",
    combatText: "Correnteza: o mapa tático já mostra a água corrente."
  },
  phenomena: [
    {
      id: "granizo",
      name: "Granizo",
      when: "De manhã e ao chegar",
      text: "Cada personagem sofre 4d6 de impacto e 4d6 de frio e fica fatigado. Fortitude CD {cd} reduz à metade e evita a condição."
    },
    {
      id: "correnteza",
      name: "Correnteza",
      when: "O dia todo, em um evento",
      text: "Num combate, uma faixa de água corrente cruza o mapa e arrasta 1d6 x 3m quem terminar a rodada nela. Quem tem natação não é arrastado. Num desafio, há um teste a mais, de Atletismo, e são 4 sucessos antes de 2 falhas."
    },
    {
      id: "vagalhao",
      name: "Vagalhão",
      when: "No primeiro combate",
      text: "Iniciativa 1d20+10. Nas 3 primeiras rodadas, uma onda varre o mapa: {dano} de impacto e empurra 6m. Reflexos CD {cd} reduz à metade e evita o empurrão.",
      combatText: "A onda entra na iniciativa, com 1d20+10. Nas 3 primeiras rodadas, assim que a rodada começa, sorteie de que lado do mapa ela vem. Na vez dela, a onda varre o mapa: {dano} de impacto e empurra 6m, e Reflexos CD {cd} reduz à metade e evita o empurrão. Quem estiver atrás de um obstáculo não sofre nada."
    },
    {
      id: "gelo",
      name: "Chão congelado",
      when: "No primeiro combate",
      text: "Andar à metade do deslocamento é seguro. Andar normalmente ou investir exige Acrobacia CD 15. Quem falha cai e desliza 1d4 x 1,5m.",
      combatText: "Andar à metade do deslocamento é seguro. Andar normalmente ou investir exige Acrobacia CD 15, e sofrer dano exige Acrobacia com CD igual ao dano. Quem falha cai e desliza 1d4 x 1,5m. As criaturas do plano não escorregam."
    },
    {
      id: "frio",
      name: "Frio nos ossos",
      when: "À noite, depois do descanso",
      text: "Cada personagem perde 2d6 PM, que só podem ser recuperados fora do plano. Fortitude CD {cd} evita."
    },
    {
      id: "mansa",
      name: "Maré mansa",
      when: "O dia todo",
      text: "A água fica lisa como vidro. Nada acontece."
    }
  ],
  challenges: [
    {
      title: "O navio preso no gelo",
      text: "O casco fecha a passagem. Dá para soltá-lo, atravessá-lo ou fazê-lo navegar uma última vez.",
      skills: ["Pilotagem", "Atletismo", "Ofício", "Investigação", "Percepção"]
    },
    {
      title: "O tribunal das marés",
      text: "Vozes na água acusam o grupo de trazer secura. Elas querem ouvir a defesa.",
      skills: ["Diplomacia", "Conhecimento", "Religião", "Atuação", "Intuição"]
    },
    {
      title: "A escada submersa",
      text: "O caminho desce por um poço e sobe do outro lado. É preciso achar a saída antes de o ar acabar.",
      skills: ["Atletismo", "Percepção", "Sobrevivência", "Cura", "Iniciativa"]
    }
  ],
  suspicious: [
    { title: "Uma bolha de ar com uma porta dentro", skills: ["Misticismo", "Percepção"] },
    { title: "Alguém parado dentro do gelo", skills: ["Cura", "Intuição"] },
    { title: "Um sino tocando no fundo do poço", skills: ["Conhecimento", "Investigação"] }
  ]
};
