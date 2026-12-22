import { assetUrl } from "../assetUrl.js";

const openSea = { terrains: ["aquatico"], places: ["mar-aberto"], conditions: [] };
const coast = { terrains: ["aquatico"], places: ["costa-ilhas"], conditions: [] };
const island = { terrains: [], places: ["costa-ilhas"], conditions: [] };
const tropicalIsland = { ...island, terrains: ["floresta"] };
const shipwreck = { ...coast, places: ["costa-ilhas", "ruinas"] };

export const archipelagoEcologyContexts = {
  openSea,
  coast,
  island,
  byTheme: {
    tropical: tropicalIsland,
    mangrove: { ...island, terrains: ["pantano", "aquatico"] },
    atoll: coast,
    "coral-coast": coast,
    shipwrecked: shipwreck,
    "giant-kelp": coast,
    mist: { ...island, conditions: ["neblina"] },
    "ship-graveyard": shipwreck,
    volcanic: { ...island, terrains: ["montanha"], places: ["costa-ilhas", "vulcanico"], conditions: ["calor"] },
    "abandoned-ship": { ...shipwreck, conditions: ["escuridao"] },
    "cyclopean-ruins": shipwreck,
    sacred: { ...island, terrains: ["floresta", "colina"], places: ["costa-ilhas", "ruinas"] },
    "sea-caves": { ...coast, terrains: ["aquatico", "subterraneo"], places: ["costa-ilhas", "cavernas-profundas"] },
    "impossible-tide": coast,
    crystal: { ...island, terrains: ["subterraneo"] },
    iceberg: { ...openSea, terrains: ["artico", "montanha", "aquatico"], conditions: ["frio"] },
    floating: { ...island, places: ["costa-ilhas", "alturas"] },
    storm: { ...island, conditions: ["tempestade"] },
    "salt-and-bones": { ...coast, places: ["costa-ilhas", "catacumbas"], conditions: ["miasma"] },
    elemental: { ...island, places: ["costa-ilhas", "planos-elementais"] },
    living: { ...coast, places: ["costa-ilhas", "tormenta"] },
    dinosaurs: tropicalIsland
  }
};

// Ilha do chefe: abre com os fragmentos das outras nove e encerra a faixa.
export const FINAL_ISLAND_FLOOR = 30;

export const archipelago21to30Profile = {
  id: "archipelago-21-30",
  label: "Andares de 21 a 30",
  card: { icon: assetUrl("/assets/icons/game-icons--island.svg"), iconColor: "#4cc9d4", name: "Arquipélago", tagline: "Reúna nove fragmentos e abra a rota final", entryCost: { group: 400, extra: 100 } },
  partyLevels: { entry: 7, maximum: 10 },
  mode: "archipelago",
  floors: [21, 22, 23, 24, 25, 26, 27, 28, 29, 30],
  recommendations: {
    encountersByFloor: {
      21: 3,
      22: 3,
      23: 5,
      24: 5,
      25: 7,
      26: 7,
      27: 9,
      28: 9,
      29: 11,
      30: 1
    },
    baseDcByFloor: {
      21: 22,
      22: 22,
      23: 23,
      24: 23,
      25: 24,
      26: 24,
      27: 25,
      28: 26,
      29: 26,
      30: 27
    }
  },
  creatureRules: {
    ecology: {
      defaults: island,
      terrainTagsByName: {
        Aquático: ["aquatico"]
      },
      conditionTagsByName: {
        Neblina: ["neblina"],
        "Calor extremo": ["calor"],
        "Frio extremo": ["frio"],
        Tempestade: ["tempestade"]
      },
      typeWeights: { animal: 1.15, monster: 1.2, construct: 0.75 },
      subtypeWeights: { "elfo-do-mar": 1.3, irukanjin: 1.3, sahuagin: 1.3 }
    }
  },
  archipelago: {
    explorationMinutes: 480,
    sectorTreasureChance: 0.01,
    // Clima do dia: pesos comuns e o que muda em cada tema. Peso 0 tira o clima da ilha.
    dailyClimate: {
      base: { "Clima normal": 45, "Vento forte": 17, "Chuva": 17, "Neblina": 11, "Vendaval": 5, "Tempestade": 4, "Furacão": 1 },
      byTheme: {
        tropical: { "Calor": 10 },
        mist: { "Neblina": 60 },
        volcanic: { "Calor": 30 },
        iceberg: { "Chuva": 0, "Frio": 30, "Neve": 15 },
        "salt-and-bones": { "Calor": 15 },
        elemental: { "Calor": 10, "Frio": 10 },
        storm: { "Clima normal": 15, "Vendaval": 15, "Tempestade": 25, "Furacão": 4 },
        dinosaurs: { "Calor": 10 }
      }
    },
    boatLabel: "Barco do grupo",
    boatIcon: "/assets/icons/archipelago-boat.svg",
    unlockRules: {
      initialFloors: [21, 22, 23, 24],
      intermediateRequires: [21, 22, 23, 24],
      advancedRequires: [25, 26, 27],
      bossRequiresFragments: 9
    },
    islandRows: [
      [30],
      [28, 29],
      [25, 26, 27],
      [21, 22, 23, 24]
    ],
    islandDifficultyByFloor: {
      21: "initial",
      22: "initial",
      23: "initial",
      24: "initial",
      25: "intermediate",
      26: "intermediate",
      27: "intermediate",
      28: "advanced",
      29: "advanced",
      30: "boss"
    },
    challengeByDifficulty: {
      initial: 8,
      intermediate: 9,
      advanced: 10,
      boss: 11
    },
    objectiveCountByFloor: {
      21: 3,
      22: 3,
      23: 5,
      24: 5,
      25: 7,
      26: 7,
      27: 9,
      28: 9,
      29: 11,
      30: 1
    },
    enabledThemeIds: [
      "tropical", "mangrove", "atoll", "coral-coast", "shipwrecked", "giant-kelp", "mist", "ship-graveyard",
      "volcanic", "sea-caves", "pirate-held", "cyclopean-ruins", "sacred", "crystal", "abandoned-ship", "impossible-tide",
      "iceberg", "salt-and-bones", "elemental", "living", "floating", "storm", "dinosaurs"
    ],
    themePools: {
      initial: [
        { id: "tropical", name: "Ilha Tropical", arenaName: "Templo Escalonado", icon: "/assets/icons/islands/ilha-tropical.webp", narrative: "Uma faixa de areia clara contorna a ilha, mas a mata logo toma conta da costa. Entre as copas, dá para ver o topo de um templo escalonado. Da praia, uma antiga calçada de pedra desaparece sob a vegetação na direção das ruínas.", objective: "Recuperar o fragmento protegido pelo guardião do templo escalonado." },
        { id: "mangrove", name: "Ilha Manguezal", arenaName: "Altar do Covil", icon: "/assets/icons/islands/ilha-manguezal.webp", narrative: "Parece mais um emaranhado de raízes saindo da água do que terra firme, com lama escura, canais tortos e silêncio pesado.", objective: "Atravessar canais rasos e raízes para alcançar um altar soterrado pela lama." },
        { id: "atoll", name: "Atol Circular", arenaName: "Banco da Lagoa", icon: "/assets/icons/islands/atol-circular.webp", narrative: "É um anel de areia branca cercando uma lagoa azul demais, bonito de longe, mas traiçoeiro quando a maré começa a mudar.", objective: "Explorar o anel de areia e a lagoa central antes que a maré feche a rota." },
        { id: "coral-coast", name: "Costa do Coral", arenaName: "Arco de Coral", icon: "/assets/icons/islands/costa-do-coral.webp", narrative: "Quase não há praia ali, só recifes coloridos, água rasa brilhando ao sol e sombras se movendo por baixo do casco.", objective: "Recuperar o fragmento em recifes vivos, trechos submersos e pouca terra firme." },
        { id: "shipwrecked", name: "Ilha dos Náufragos", arenaName: "Farol dos Acendedores", icon: "/assets/icons/islands/ilha-dos-naufragos.webp", narrative: "Dá para ver mastros quebrados, fumaça de fogueira e barracas remendadas, como se o mar cuspisse gente ali há anos.", objective: "Resgatar sobreviventes ou recuperar mapas entre acampamentos improvisados." },
        { id: "giant-kelp", name: "Ilha de Algas Gigantes", arenaName: "Coração das Frondes", icon: "/assets/icons/islands/ilha-de-algas-gigantes.webp", narrative: "O mar ao redor parece uma floresta submersa, com algas grossas agarrando as ondas como dedos verdes.", objective: "Abrir caminho por vegetação marinha e criaturas escondidas na arrebentação." },
        { id: "mist", name: "Ilha de Névoa", arenaName: "Campanário da Bruma", icon: "/assets/icons/islands/ilha-de-nevoa.webp", narrative: "Ela surge e some dentro de uma bruma fria, e as vozes que vêm de lá não acompanham o vento.", objective: "Localizar uma verdade escondida antes que ecos falsos confundam a expedição." },
        { id: "ship-graveyard", name: "Ilha-Cemitério de Navios", arenaName: "Nau Capitânia", icon: "/assets/icons/islands/ilha-cemiterio-de-navios.webp", narrative: "Não é bem uma ilha, é um monte de cascos mortos encalhados uns nos outros, rangendo como se ainda navegassem.", objective: "Investigar cascos encalhados que formam uma dungeon sobre o mar." }
      ],
      intermediate: [
        { id: "volcanic", name: "Ilha Vulcânica", arenaName: "Caldeira de Basalto", icon: "/assets/icons/islands/ilha-vulcanica.webp", narrative: "É uma montanha negra soltando fumaça, com rios vermelhos descendo pelas encostas e o ar tremendo de calor.", objective: "Sobreviver à instabilidade do vulcão e estabilizar a rota até o fragmento." },
        {
          id: "abandoned-ship", name: "Navio Abandonado", arenaName: "Cabine do Capitão",
          icon: "/assets/icons/islands/navio-abandonado.webp",
          narrative: "Sob uma noite eterna, o navio avança contra o vento. A cada badalada, os reflexos da tripulação voltam aos seus postos.",
          objective: "Reconstituir a última viagem do navio fantasma.",
          victoryNarrative: "O sol rompe a noite eterna. A primeira luz atravessa as janelas da cabine e rompe o caixão, revelando o fragmento. A maldição termina."
        },
        { id: "cyclopean-ruins", name: "Ilha das Ruínas Ciclópicas", arenaName: "Trono dos Gigantes", icon: "/assets/icons/islands/ilha-das-ruinas-ciclopicas.webp", narrative: "Pedras gigantes se erguem da água como ossos de deuses afogados, todas cobertas de musgo e sal.", objective: "Ativar ou atravessar estruturas gigantescas semi-afundadas." },
        { id: "sea-caves", name: "Ilha-Labirinto de Cavernas Marinhas", arenaName: "Câmara da Maré", icon: "/assets/icons/islands/ilha-labirinto-de-cavernas-marinhas.webp", narrative: "A costa é furada como queijo, cheia de bocas escuras onde a maré entra cantando baixo.", objective: "Navegar túneis inundados, bolsões de ar e passagens que somem com a maré." },
        { id: "pirate-held", name: "Ilha Tomada por Piratas", arenaName: "Galeão da Caveira", icon: "/assets/icons/islands/ilha-tomada-por-piratas.webp", narrative: "Dá para ver paliçadas, bandeiras rasgadas e gente armada nas pedras antes mesmo de ancorar.", objective: "Romper um fortim costeiro e recuperar o fragmento antes que ele seja vendido." },
        { id: "sacred", name: "Ilha Sagrada", arenaName: "Altar da Trilha Branca", icon: "/assets/icons/islands/ilha-sagrada.webp", narrative: "Ela parece calma demais, com pilares antigos, aves em círculo e uma sensação clara de que não fomos convidados.", objective: "Cumprir tabus, provações ou negociações com guardiões espirituais." },
        {
          id: "impossible-tide", name: "Ilha de Maré Impossível", arenaName: "Poço das Duas Marés",
          icon: "/assets/icons/islands/ilha-de-mare-impossivel.webp",
          narrative: "A água sobe, desce e corre contra si mesma. Seis marcos de uma expedição anterior indicam as passagens que reaparecem entre as inversões.",
          objective: "Siga as seis marcas e recupere o fragmento que prende as correntes em sentidos opostos.",
          victoryNarrative: "Ao retirar o fragmento, a corrente perde força. A água baixa pelas encostas e volta ao mar."
        },
        { id: "crystal", name: "Ilha de Cristal", arenaName: "Prisma da Maré", icon: "/assets/icons/islands/ilha-de-cristal.webp", narrative: "Brilha como uma joia quebrada no sol, cheia de torres translúcidas e reflexos que mostram coisas que não estão lá.", objective: "Atravessar cavernas brilhantes, ilusões naturais e formações cortantes." }
      ],
      advanced: [
        {
          id: "iceberg", name: "Iceberg", arenaName: "Esquife da Dragoa-Rainha", icon: "/assets/icons/islands/iceberg.webp",
          narrative: "É uma fortaleza de gelo à deriva, branca e azul, estalando alto como madeira prestes a partir.",
          objective: "Percorra os oito setores e recolha o fragmento que mantém o frio.",
          victoryNarrative: "Ao retirar o fragmento, o esquife perde o brilho. O iceberg estala de ponta a ponta e começa a se partir. O grupo volta ao barco enquanto a réplica das Uivantes afunda no mar."
        },
        { id: "floating", name: "Ilha Flutuante", arenaName: "Cume das Nuvens", icon: "/assets/icons/islands/ilha-flutuante.webp", narrative: "Fica suspensa acima do mar, com cachoeiras caindo no vazio e pedras menores girando ao redor dela.", objective: "Alcançar plataformas suspensas e lidar com quedas, ventos e rotas quebradas.", victoryNarrative: "Ao retirar o fragmento, as pedras em órbita param de girar. A ilha desce devagar até tocar o mar, as cachoeiras voltam a cair na água e o grupo volta ao barco pela última ponte." },
        { id: "storm", name: "Ilha de Tempestades Eternas", arenaName: "Olho da Tormenta", icon: "/assets/icons/islands/ilha-de-tempestades-eternas.webp", narrative: "Mesmo com céu limpo ao redor, aquela ilha vive debaixo de nuvens negras, raios e vento de arrancar vela.", objective: "Avançar sob chuva, raios e ventos que alteram cada cena.", victoryNarrative: "Ao retirar o fragmento, as nuvens negras se abrem pela primeira vez. A chuva para, o vento cai e o sol bate no farol enquanto o grupo volta ao barco." },
        {
          id: "living", name: "Ilha Viva", arenaName: "Ventre do Peixe-Recife", icon: "/assets/icons/islands/ilha-viva.webp",
          narrative: "A costa se mexe devagar, como se a própria terra respirasse antes de decidir se deixa alguém desembarcar.",
          objective: "Percorra os oito setores e arranque o fragmento que o peixe engoliu.",
          victoryNarrative: "Com o fragmento arrancado, o estômago se contrai uma última vez e o peixe cospe o grupo na praia de escamas, junto com cascos, redes e o fragmento. Pelo respiradouro sobe um jato altíssimo. Os devotos que resistiram sobem para o barco, e o peixe afunda devagar, curado, levando o recife de volta ao fundo."
        },
        {
          id: "salt-and-bones", name: "Ilha de Sal e Ossos", arenaName: "Gaiola das Costelas", icon: "/assets/icons/islands/ilha-de-sal-e-ossos.webp",
          narrative: "É branca como osso velho, cercada de recifes afiados e carcaças grandes demais para serem de baleia.",
          objective: "Percorra os oito setores e recolha o fragmento cravado no esterno.",
          victoryNarrative: "Ao retirar o fragmento, a ossada range de ponta a ponta. As costelas cedem uma a uma, a lagoa invade a salina e o grupo volta ao barco enquanto a ilha afunda devagar, deixando só o recife."
        },
        {
          id: "elemental", name: "Ilha Elemental", arenaName: "Rosa dos Elementos", icon: "/assets/icons/islands/ilha-elemental.webp",
          narrative: "Cada pedaço dela parece pertencer a um mundo diferente, com fogo, gelo, pedra e vento brigando pela mesma praia.",
          objective: "Percorra os oito setores e recolha o fragmento que prende os quatro mundos.",
          victoryNarrative: "Ao retirar o fragmento, os quatro mundos se soltam. A lava esfria, o gelo derrete, a pedra racha e o vento leva a cinza para o mar. O grupo volta ao barco enquanto a ilha se desfaz em vapor."
        }
      ],
      boss: [
        { id: "dinosaurs", name: "Ilha dos Dinossauros", arenaName: "Vale da Ossada", icon: "/assets/icons/islands/ilha-dos-dinossauros.webp", narrative: "A selva ruge antes da âncora cair, e as árvores se abrem para pegadas maiores que um bote.", objective: "Enfrentar a versão ND 11 do Rei Tirano para concluir a etapa." }
      ]
    },
    boss: {
      creatureId: "rei-tirano-nd-11",
      treasureChance: 0.01
    }
  },
  missionRules: {
    enabled: true,
    offerCountMin: 1,
    offerCountMax: 8,
    missionFloors: [21, 22, 23, 24, 25, 26, 27, 28, 29],
    allowedCategories: [
      "collection",
      "exploration",
      "recovery",
      "investigation",
      "rescue",
      "escort",
      "trial",
      "anomalous",
      "specialHunt"
    ],
    categoryWeights: {
      collection: 13,
      exploration: 17,
      recovery: 13,
      investigation: 14,
      rescue: 10,
      escort: 8,
      trial: 11,
      anomalous: 14,
      specialHunt: 10
    },
    issuerWeights: [
      { id: "imediato-barco", label: "o imediato do barco", kind: "request", weight: 22 },
      { id: "cartografo-expedicao", label: "um cartógrafo da expedição", kind: "request", weight: 17, categories: ["collection", "exploration", "investigation", "anomalous"] },
      { id: "vigia-conves", label: "a vigia do convés", kind: "request", weight: 12, categories: ["exploration", "investigation", "specialHunt", "anomalous"] },
      { id: "patrono-anonimo-arquipelago", label: "um patrono anônimo", kind: "request", weight: 8 },
      { id: "pedido-quadro-navio", label: "um pedido preso ao quadro do navio", kind: "writtenRequest", weight: 12, categories: ["recovery", "rescue", "escort"] },
      { id: "diario-bordo-recuperado", label: "um diário de bordo recuperado", kind: "record", weight: 11, categories: ["exploration", "investigation", "recovery", "rescue"] },
      { id: "sinal-pulseira-arquipelago", label: "missão sem fornecedor", kind: "signal", weight: 8, categories: ["anomalous", "exploration", "trial"] }
    ],
    rewardChallengeByFloor: {
      21: 8,
      22: 8,
      23: 8,
      24: 8,
      25: 9,
      26: 9,
      27: 9,
      28: 10,
      29: 10
    },
    targetPools: {
      locations: [
        "uma rota de desembarque instável",
        "um marco visível apenas na maré certa",
        "um ponto alto da ilha",
        "uma ruína costeira"
      ],
      materials: [
        "fragmentos de mapa náutico",
        "sal cristalizado incomum",
        "cordame resistente de um navio perdido"
      ],
      objects: [
        "um sextante quebrado",
        "um diário de bordo",
        "uma caixa lacrada",
        "um amuleto preso a um destroço",
        "uma vela com inscrições antigas"
      ],
      mementos: [
        "um diário de bordo de alguém que não voltou",
        "um medalhão preso a um destroço",
        "um mapa dobrado dentro de uma garrafa",
        "uma fita de família amarrada ao mastro"
      ],
      clues: [
        "marcas no casco de um navio",
        "coordenadas gravadas em pedra",
        "pegadas que somem na água",
        "um sinal repetido por aves"
      ],
      challenges: [
        "atravessar a maré no tempo certo",
        "ancorar sem perder suprimentos",
        "estabilizar uma rota até o fragmento",
        "superar um tabu local"
      ],
      phenomena: [
        "maré correndo contra o vento",
        "bruma que duplica vozes",
        "um brilho sob a água que acompanha o grupo"
      ]
    }
  },
  theme: {
    page: "#0e1718",
    header: "#17363a",
    headerBorder: "#4a8a8f",
    surface: "#111b1d",
    surfaceAlt: "#162729",
    panel: "rgba(15, 27, 29, 0.96)",
    border: "#5e9696",
    borderSoft: "#315b5e",
    action: "#2f6f73",
    actionHover: "#3f8589",
    scrollbarTrack: "#102022",
    scrollbarThumb: "#5e9696",
    mapGlow: "rgba(72, 150, 164, 0.16)",
    tacticalColors: {
      wall: "#102024",
      floor: "#b7a87a",
      party: "#2d6fc5",
      enemy: "#b72f28",
      hidden: "#b9d3ce",
      trap: "#5a8f3e",
      water: "#2f7899",
      current: "#23627d",
      tree: "#2e5f43",
      foliage: "#4f8a55",
      swamp: "#4f5f3c",
      wet: "#5a8079",
      clearing: "#c6b56f",
      slope: "#8d8851",
      wind: "#c9d7c0",
      concealment: "#9ead94",
      pit: "#2d3027",
      difficult: "#587044",
      mechanism: "#d4b13f",
      objective: "#3fa7b8",
      door: "#7a4c24",
      advantage: "#c5b76f",
      obstacle: "#334a2f",
      reinforcement: "#c65a42"
    },
    columnColors: [
      "#7bc4ba",
      "#d7bd7a",
      "#5b9cc0",
      "#90b75f",
      "#cc725a",
      "#b7d4de",
      "#9a86c9"
    ]
  }
};
