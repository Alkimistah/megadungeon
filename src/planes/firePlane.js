import { BOSS_PRESSURE_POWERS, getFedBossCreature } from "./fireBoss.js";

export const firePlane = {
  id: "fogo",
  name: "Plano do Fogo",
  terrainName: "Basalto",
  landscape: "paisagem-fogo.webp",
  revelation: {
    calmed: "O fogo se acalma.",
    missed: "Era uma chance de acalmar o fogo, e o grupo a perdeu. A pressão não muda.",
    treasureLost: "Era um tesouro, mas ele se perde no fogo."
  },
  theme: {
    page: "#17100d",
    header: "#34190f",
    headerBorder: "#8a4a31",
    surface: "#241813",
    surfaceAlt: "#34201a",
    panel: "rgba(36, 24, 19, 0.96)",
    border: "#8a4a31",
    borderSoft: "#553024",
    action: "#a1441f",
    actionHover: "#b85229",
    scrollbarTrack: "#1d130f",
    scrollbarThumb: "#8a4a31",
    mapGlow: "rgba(242, 166, 90, 0.16)",
    columnColors: [
      "#f2a65a",
      "#e08a5c",
      "#ffe08a",
      "#9be0b0",
      "#e8d0c1",
      "#f7eae0",
      "#c96c45"
    ]
  },
  containSkills: ["Cura", "Guerra", "Intimidação", "Ofício"],
  initiativeDamage: { 31: "8d6", 36: "9d6", 41: "10d6", 46: "11d6" },
  crossing: {
    id: "rio",
    name: "Rio de lava",
    skills: ["Acrobacia", "Atletismo"],
    rowLabel: "rio de lava",
    failureText: "Falhar no teste do rio causa 4d6 de fogo.",
    cardText: "Rio de lava hoje",
    combatText: "Rio de lava: o mapa tático já mostra a lava rasa."
  },
  phenomena: [
    {
      id: "vento",
      name: "Vento abrasador",
      when: "De manhã e ao chegar",
      text: "Cada personagem sofre 4d6 de corte e 4d6 de fogo e fica fatigado. Fortitude CD {cd} reduz à metade e evita a condição."
    },
    {
      id: "rio",
      name: "Rio de lava",
      when: "O dia todo, em um evento",
      text: "Num combate, lava rasa corta o mapa de ponta a ponta: terreno difícil e 2d6 de fogo por rodada em quem estiver nela. Num desafio, há um teste a mais, de Acrobacia ou Atletismo, e são 4 sucessos antes de 2 falhas."
    },
    {
      id: "colunas",
      name: "Colunas de chamas",
      when: "No primeiro combate",
      text: "Iniciativa 1d20+10. Nas 3 primeiras rodadas, o chão brilha sob dois personagens. Na vez das colunas, {dano} de fogo num raio de 3m. Reflexos CD {cd} reduz à metade.",
      combatText: "As colunas entram na iniciativa, com 1d20+10. Nas 3 primeiras rodadas, assim que a rodada começa, o chão brilha sob dois personagens sorteados. Quem agir antes das colunas pode sair. Na vez delas, o fogo sobe num raio de 3m em cada ponto: {dano} de fogo, e Reflexos CD {cd} reduz à metade."
    },
    {
      id: "fumaca",
      name: "Fumaça densa",
      when: "No primeiro combate",
      text: "Camuflagem leve para todos. No início do turno, cada personagem testa Fortitude, CD 10 +1 por teste anterior. Quem falhar perde o turno tossindo.",
      combatText: "Camuflagem leve para todos. No início do turno, cada personagem testa Fortitude, CD 10 +1 por teste anterior. Quem falhar perde o turno tossindo. As criaturas do plano não tossem."
    },
    {
      id: "calor",
      name: "Calor extremo",
      when: "À noite, depois do descanso",
      text: "3d6 de fogo que só podem ser curados fora do plano. Fortitude CD {cd} evita."
    },
    {
      id: "tregua",
      name: "Trégua das chamas",
      when: "O dia todo",
      text: "O fogo baixa por um momento. Nada acontece."
    }
  ],
  places: [
    "Pátio das cinzas",
    "Ninho na rocha quente",
    "Corredor de basalto",
    "Margem do lago de lava",
    "Escadaria de obsidiana",
    "Fornalha vazia"
  ],
  challenges: [
    {
      title: "A forja parada",
      text: "Um zigurate das salamandras está sem fogo, e a porta só abre com a fornalha acesa.",
      skills: ["Ofício", "Atletismo", "Conhecimento", "Investigação", "Luta"]
    },
    {
      title: "A ponte que esfria",
      text: "A crosta sobre o rio de lava só aguenta enquanto está escura. O grupo precisa achar o ritmo da travessia.",
      skills: ["Acrobacia", "Atletismo", "Percepção", "Sobrevivência", "Iniciativa"]
    },
    {
      title: "A corte das brasas",
      text: "Uma nobre salamandra cobra passagem. Ela despreza quem implora e respeita quem a enfrenta.",
      skills: ["Intimidação", "Diplomacia", "Nobreza", "Enganação", "Intuição"]
    }
  ],
  suspicious: [
    { title: "Uma fogueira acesa, com lugares em volta", skills: ["Intuição", "Sobrevivência"] },
    { title: "Um baú de ferro em brasa", skills: ["Investigação", "Ladinagem"] },
    { title: "Marteladas atrás de uma parede de basalto", skills: ["Percepção", "Ofício"] }
  ],
  rosters: {
    31: [
      "cao-do-inferno-nd-6",
      "diabrete-explosivo-nd-5",
      "pakk-nd-7",
      "salamandra-plebeia-nd-5",
      "salamandra-guerreira",
      "salamandra-nobre",
      "dracomante",
      "uraghian-jovem",
      "uraghian-adulto",
      "centopeia-dragao",
      "ber-baram",
      "mashin-samurai-nd-6",
      "golem-de-ferro-nd-8",
      "fenix-nd-9",
      "gigante-do-fogo-nd-9",
      "hidra-nd-9"
    ],
    41: [
      "cao-do-inferno-nd-8",
      "diabrete-explosivo-nd-8",
      "pakk-nd-9",
      "salamandra-plebeia-nd-8",
      "salamandra-guerreira-nd-9",
      "salamandra-nobre-nd-10",
      "dracomante-nd-8",
      "uraghian-jovem-nd-8",
      "uraghian-adulto-nd-10",
      "centopeia-dragao-nd-9",
      "ber-baram-nd-10",
      "mashin-samurai-nd-8",
      "golem-de-ferro",
      "fenix",
      "gigante-do-fogo",
      "hidra-nd-11"
    ]
  },
  bosses: {
    35: {
      title: "O Cão do Portão",
      creatureId: "rhayrachay",
      challenge: 11,
      narration: "A cota de malha negra arrasta no chão em brasa. O cão fareja o grupo e fica de pé diante da saída."
    },
    40: {
      title: "O Gênio sem Amo",
      creatureId: "gizzehi",
      challenge: 12,
      narration: "Uma figura de fogo flutua sobre uma lâmpada partida. Ela sorri e pergunta quem do grupo quer mandar nela."
    },
    45: {
      title: "O Mestre da Forja",
      creatureId: "gigante-do-fogo-nd-13",
      challenge: 13,
      narration: "O gigante tira a bigorna do fogo com a mão nua. Os martelos da forja param, um por um."
    },
    50: {
      title: "O Coração da Fornalha",
      creatureId: "serpentaar-nd-15",
      challenge: 15,
      narration: "O lago de piche se mexe. O que parecia a margem é o corpo dele, e cada bolha que estoura ilumina o teto da caverna."
    }
  },
  getRoster: getFireRoster,
  finalBoss: {
    powers: BOSS_PRESSURE_POWERS,
    guards: { id: "salamandra-guerreira-nd-9", quantity: 2 },
    feed: getFedBossCreature
  }
};

export function getFireRoster(floor) {
  if (!Number.isInteger(floor) || floor < 31 || floor > 50) return [];
  if (floor <= 40) return [...firePlane.rosters[31]];
  if (floor <= 45) return firePlane.rosters[41].filter((id) => id !== "gigante-do-fogo");
  return [...firePlane.rosters[41]];
}
