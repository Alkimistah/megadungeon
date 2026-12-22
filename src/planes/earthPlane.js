import { getRosterKey } from "./planesContent.js";
import { EARTH_BOSS_POWERS, getFedEarthBoss } from "./earthBoss.js";
import { EARTH_PLACE_NAMES } from "./earthMaps.js";

// Plano da Terra (andares 31–50). Conteúdo aprovado pelo PO em 02/12/2026 e mapas, fichas e emblemas em 07/12/2026.
export const earthPlane = {
  id: "terra",
  name: "Plano da Terra",
  terrainName: "Rocha firme",
  landscape: "paisagem-terra.webp",
  revelation: {
    calmed: "A terra se acalma.",
    missed: "Era uma chance de acalmar a terra, e o grupo a perdeu. A pressão não muda.",
    treasureLost: "Era um tesouro, mas a terra o engole."
  },
  theme: {
    page: "#14130d",
    header: "#2f2c1b",
    headerBorder: "#857947",
    surface: "#222016",
    surfaceAlt: "#333020",
    panel: "rgba(34, 32, 22, 0.96)",
    border: "#857947",
    borderSoft: "#4b462d",
    action: "#55702d",
    actionHover: "#668637",
    scrollbarTrack: "#0e0d09",
    scrollbarThumb: "#857947",
    mapGlow: "rgba(220, 188, 104, 0.16)",
    columnColors: [
      "#dcbc68",
      "#9cb86a",
      "#ffe08a",
      "#9be0b0",
      "#d9d2b8",
      "#f4f0e1",
      "#857947"
    ]
  },
  containSkills: ["Adestramento", "Investigação", "Luta", "Sobrevivência"],
  initiativeDamage: { 31: "6d6", 36: "7d6", 41: "8d6", 46: "9d6" },
  crossing: {
    id: "desabamento",
    name: "Desabamento",
    skills: ["Atletismo", "Sobrevivência"],
    rowLabel: "desabamento",
    failureText: "Falhar no teste do desabamento causa 4d6 de impacto.",
    cardText: "Desabamento hoje",
    combatText: "Desabamento: o mapa tático já mostra os escombros e a passagem fechada."
  },
  mapHazard: "areia",
  phenomena: [
    {
      id: "peso",
      name: "Peso da terra",
      when: "De manhã, fora dos eventos",
      text: "O chão puxa tudo para baixo. Cada personagem fica lento até o fim do dia. Fortitude CD {cd} evita."
    },
    {
      id: "desabamento",
      name: "Desabamento",
      when: "De manhã, até o fim do dia, em um evento",
      text: "Num combate, o mapa ganha áreas de escombros, que são terreno difícil e dão cobertura leve, e uma passagem fechada. Num desafio, há um teste a mais, de Atletismo ou Sobrevivência, e são 4 sucessos antes de 2 falhas."
    },
    {
      id: "tremor",
      name: "Tremor",
      when: "No primeiro combate",
      text: "Iniciativa 1d20+10. Nas 3 primeiras rodadas, quem estiver no chão sofre {dano} de impacto e cai. Reflexos CD {cd} reduz à metade e evita a queda.",
      combatText: "O tremor entra na iniciativa, com 1d20+10. Nas 3 primeiras rodadas, na vez dele, quem estiver no chão sofre {dano} de impacto e cai, e Reflexos CD {cd} reduz à metade e evita a queda. Quem gastar uma ação de movimento para se firmar antes disso não sofre nada."
    },
    {
      id: "areia",
      name: "Areia movediça",
      when: "No primeiro combate",
      text: "O mapa esconde duas áreas de 6m de lado. Sobrevivência CD 25 revela. Quem entra fica agarrado e, depois de uma rodada inteira, afunda. Atletismo CD 25 solta.",
      combatText: "O mapa tático do mestre marca duas áreas escondidas de 6m de lado, que os jogadores não veem. Sobrevivência CD 25 revela. Quem entra fica agarrado e, depois de uma rodada inteira, afunda. Atletismo CD 25 solta, e os aliados podem ajudar. As criaturas do plano não afundam."
    },
    {
      id: "po",
      name: "Pó que corrói",
      when: "À noite, depois do descanso",
      text: "Um pó ácido cobre o acampamento. Quem falhar em Reflexos CD {cd} não protege o equipamento a tempo: uma arma, armadura ou escudo em uso, por sorteio, fica avariado (–5 nos ataques ou na Defesa). Um item já avariado não é sorteado. Consertar exige Ofício CD {cd} e uma ação do dia."
    },
    {
      id: "silencio",
      name: "Silêncio de pedra",
      when: "O dia todo",
      text: "Nada se mexe, nem a poeira. Nada acontece."
    }
  ],
  challenges: [
    {
      title: "A porta que pesa uma montanha",
      text: "Não há fechadura. Contrapesos antigos ainda se mexem dentro das paredes.",
      skills: ["Atletismo", "Investigação", "Ofício", "Luta", "Conhecimento"]
    },
    {
      title: "O rebanho de pedra",
      text: "Centenas de terriers dormem no único caminho. Acordar um acorda todos.",
      skills: ["Adestramento", "Furtividade", "Acrobacia", "Sobrevivência", "Percepção"]
    },
    {
      title: "A galeria dos nomes",
      text: "As paredes repetem o que ouvem, com a voz de quem já passou. Uma delas diz a saída.",
      skills: ["Conhecimento", "Intuição", "Investigação", "Misticismo", "Enganação"]
    }
  ],
  places: EARTH_PLACE_NAMES,
  suspicious: [
    { title: "Uma estátua de alguém do grupo", skills: ["Intuição", "Ofício"] },
    { title: "Um veio de ouro que pulsa", skills: ["Investigação", "Misticismo"] },
    { title: "Batidas vindas de baixo do chão", skills: ["Percepção", "Sobrevivência"] }
  ],
  rosters: {
    31: [
      "matilha-de-terriers",
      "pamgra",
      "anciao-das-rochas",
      "ankthyr",
      "bulette",
      "kemooz",
      "gigante-das-rochas",
      "golem-de-barro-nd-8",
      "golem-de-pedra-nd-9",
      "gargula-assassina-nd-5",
      "defensor-rochoso",
      "basilisco-nd-5",
      "cocatriz-real",
      "trog-rei-dos-tuneis",
      "tausideros",
      "troll-das-cavernas"
    ],
    41: [
      "matilha-de-terriers-nd-8",
      "pamgra-nd-9",
      "anciao-das-rochas-nd-10",
      "ankthyr-nd-10",
      "bulette-nd-9",
      "kemooz-nd-10",
      "gigante-das-rochas-nd-11",
      "golem-de-barro",
      "golem-de-pedra-nd-11",
      "gargula-assassina-nd-8",
      "defensor-rochoso-nd-10",
      "basilisco-nd-8",
      "cocatriz-real-nd-9",
      "trog-rei-dos-tuneis-nd-8",
      "tausideros-nd-10",
      "troll-das-cavernas-nd-10"
    ]
  },
  bosses: {
    35: {
      title: "A Colecionadora",
      creatureId: "euriade",
      challenge: 11,
      narration: "As estátuas do salão têm rostos assustados e armas de épocas diferentes. Um espaço vazio foi varrido há pouco."
    },
    40: {
      title: "Os Dois Reis",
      creatureId: "gigante-bicefalo-nd-12",
      challenge: 12,
      narration: "O trono é largo, e a coroa foi partida ao meio. As duas cabeças mandam o grupo se ajoelhar, cada uma para um lado."
    },
    45: {
      title: "O Monumento",
      creatureId: "tanaloom",
      challenge: 13,
      narration: "No fim da galeria há um obelisco coberto de letras que ninguém lê. Quando o grupo chega perto, ele vira o outro lado, e o outro lado tem um rosto."
    },
    50: {
      title: "O Verme da Rocha",
      creatureId: "verme-da-rocha-nd-15",
      challenge: 15,
      narration: "O túnel não foi cavado por ferramenta. As paredes ainda estão úmidas, e o chão começa a tremer."
    }
  },
  getRoster: getEarthRoster,
  finalBoss: {
    powers: EARTH_BOSS_POWERS,
    guards: { id: "bulette-nd-9", quantity: 2 },
    feed: getFedEarthBoss
  }
};

export function getEarthRoster(floor) {
  const key = getRosterKey(floor);
  return key ? [...earthPlane.rosters[key]] : [];
}
