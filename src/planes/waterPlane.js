import { getCreatureById } from "../creatureCatalog/index.js";
import { WATER_BOSS_POWERS, getFedWaterBoss } from "./waterBoss.js";
import { WATER_PLACE_NAMES } from "./waterMaps.js";

export const waterPlane = {
  id: "agua",
  name: "Plano da Água",
  terrainName: "Pedra molhada",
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
  places: WATER_PLACE_NAMES,
  suspicious: [
    { title: "Uma bolha de ar com uma porta dentro", skills: ["Misticismo", "Percepção"] },
    { title: "Alguém parado dentro do gelo", skills: ["Cura", "Intuição"] },
    { title: "Um sino tocando no fundo do poço", skills: ["Conhecimento", "Investigação"] }
  ],
  rosters: {
    31: [
      "cardume-de-aquinne",
      "stagh-nd-6",
      "corgann",
      "yazzu-nd-9",
      "elfo-do-gelo-acolito-da-geada",
      "gigante-do-gelo",
      "keylor-nd-7",
      "verme-do-gelo-larva-nd-8",
      "golem-de-nor-grande",
      "urso-das-neves",
      "glacioll",
      "afogado-nd-7",
      "lula-gigante",
      "mega-selako-nd-9",
      "elfo-do-mar-druida-nd-8",
      "fobossuco"
    ],
    41: [
      "cardume-de-aquinne-nd-8",
      "stagh-nd-8",
      "corgann-nd-10",
      "yazzu",
      "elfo-do-gelo-acolito-da-geada-nd-8",
      "gigante-do-gelo-nd-11",
      "keylor",
      "verme-do-gelo-larva",
      "golem-de-nor-enorme",
      "urso-das-neves-nd-8",
      "glacioll-nd-8",
      "afogado-nd-9",
      "lula-gigante-nd-9",
      "mega-selako-nd-11",
      "elfo-do-mar-druida",
      "fobossuco-nd-8"
    ]
  },
  bosses: {
    35: {
      title: "A Lâmina da Geada",
      creatureId: "elfo-do-gelo-campeao-da-neve",
      challenge: 11,
      narration: "A neve para de cair em volta dele. O elfo saca o machado e a espada e espera alguém dar o primeiro passo."
    },
    40: {
      title: "A Dama das Marés",
      creatureId: "nereida",
      challenge: 12,
      narration: "A água sobe os degraus atrás dela como a cauda de um vestido. Ela olha o grupo e começa a escolher quem fará cada papel."
    },
    45: {
      title: "O Kraken Jovem",
      creatureId: "kraken-nd-13",
      challenge: 13,
      narration: "O poço no centro do salão é fundo demais para ter chão. Três tentáculos sobem, um de cada lado do grupo.",
      companions: [{ id: "tentaculo-do-kraken-nd-13", quantity: 3 }]
    },
    50: {
      title: "A Tempestade que Anda",
      creatureId: "namasqall-nd-15",
      challenge: 15,
      narration: "Chove para cima. No meio da tempestade, uma coluna de água gira e ergue braços sem mãos na direção do grupo."
    }
  },
  getRoster: getWaterRoster,
  acceptsGroup: (entries) => entries.every(({ creature, quantity }) => creature.size !== "Colossal" || quantity <= 2),
  finalBoss: {
    powers: WATER_BOSS_POWERS,
    guards: { id: "corgann-nd-10", quantity: 2 },
    feed: getFedWaterBoss
  }
};

export function getWaterRoster(floor, place = null) {
  if (!Number.isInteger(floor) || floor < 31 || floor > 50) return [];
  const base = floor <= 40 ? waterPlane.rosters[31] : waterPlane.rosters[41];
  if (place === "O poço azul") {
    return base.filter((id) => /natação/.test(getCreatureById(id)?.stats?.speedText ?? ""));
  }
  if (place === "Gruta de gelo" || place === "Cisterna alagada") {
    return base.filter((id) => getCreatureById(id)?.size !== "Colossal");
  }
  return [...base];
}
