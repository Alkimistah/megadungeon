import { getThreatRole, inferThreatRole } from "../threatCreationRules.js";
import { buildPlaneVariant, withPlaneOrigin } from "./planeVariants.js";

const IMMUNE = "imunidade a acertos críticos, atordoado, cansaço, efeitos de metabolismo, frio e paralisia; vulnerabilidade a fogo";

const CARDUME = {
  id: "cardume-de-aquinne",
  name: "Cardume de Aquin’ne",
  type: "spirit",
  subtype: "elemental",
  size: "Médio",
  role: "minion",
  challengeRating: 5,
  stats: {
    initiative: 5,
    perception: 5,
    defense: 23,
    fortitude: 14,
    reflex: 11,
    will: 6,
    hitPoints: 40,
    speedText: "9m (6q), natação 15m (10q)",
    senses: "visão no escuro",
    defensesText: IMMUNE,
    attributes: { str: 4, dex: 2, con: 2, int: -2, wis: 2, cha: -2 }
  },
  actions: [{ name: "Corpo a Corpo", text: "[Bando] Tentáculo hídrico x2 +19 (4d4+12 corte)." }],
  abilities: [
    { name: "Afogar", timing: null, text: "Uma criatura agarrada pelo cardume de aquin’ne é considerada submersa até se soltar." },
    { name: "Agarrar Aprimorado", timing: "livre", text: "Tentáculo hídrico (teste +21)." },
    { name: "Redemoinho de Maresia", timing: "padrão", text: "O cardume toca um objeto adjacente, que perde 10 PV (Ref CD 20 evita)." },
    { name: "Varrer", timing: "livre", text: "Uma vez por rodada, quando o cardume de aquin’ne faz um ataque corpo a corpo e reduz os pontos de vida do alvo para 0 ou menos, pode realizar um ataque adicional contra outra criatura dentro do seu alcance." }
  ],
  skillsText: "Atletismo +7 (+15 para nadar), Furtividade +3 (+13 na água).",
  equipment: null,
  treasure: "2d4 doses de éter elemental (frio) (CD 20 para extrair)."
};

const KRAKEN = {
  id: "kraken-nd-13",
  name: "O Kraken Jovem",
  type: "monster",
  size: "Colossal",
  role: "solo",
  challengeRating: 13,
  stats: {
    initiative: 17,
    perception: 15,
    defense: 44,
    fortitude: 26,
    reflex: 13,
    will: 20,
    hitPoints: 655,
    speedText: "9m (6q), natação 24m (16q)",
    senses: "visão no escuro",
    defensesText: "redução de dano 10",
    attributes: { str: 15, dex: 5, con: 12, int: 10, wis: 4, cha: 7 }
  },
  actions: [{ name: "Corpo a Corpo", text: "Três tentáculos +35 (2d10+28) e mordida +35 (2d12+28)." }],
  abilities: [
    { name: "Agarrar Aprimorado", timing: "livre", text: "Tentáculo (teste +45)." },
    { name: "Constrição", timing: "livre", text: "No início de cada um de seus turnos, o kraken causa 2d10+28 pontos de dano de impacto em cada criatura que esteja agarrando." },
    { name: "Nuvem de Tinta", timing: "movimento", text: "O kraken expele uma nuvem de tinta num cone de 18m. Criaturas a até 1,5m têm camuflagem leve e criaturas a partir de 3m têm camuflagem total. Dentro da nuvem, criaturas têm seu deslocamento reduzido para 3m e sofrem –5 em testes de ataque e rolagens de dano. O kraken é imune aos efeitos da nuvem." },
    { name: "Terror do Mar Profundo", timing: null, text: "O kraken começa o combate submerso no poço, usando apenas três tentáculos para atacar. Cada tentáculo conta como uma criatura separada, com 65 PV, Defesa 39, imunidade a efeitos mentais e medo e demais características iguais às do kraken. Enquanto está submerso, o kraken não pode ser afetado por nenhum efeito, habilidade ou ataque. Quando os três tentáculos são destruídos, o kraken perde esta habilidade e emerge. Ele continua atacando com seus outros três tentáculos e sua mordida." }
  ],
  skillsText: "Atletismo +30, Diplomacia +22, Enganação +22, Intimidação +22.",
  equipment: null,
  treasure: "Dobro, 1d6 peças de pena de kraken (CD 28 para extrair) e 2d4 postas de kraken (CD 28 para extrair, cada posta vale T$ 20 para preparar um sashimi de kraken)."
};

const TENTACULO = {
  ...KRAKEN,
  id: "tentaculo-do-kraken-nd-13",
  name: "Tentáculo do Kraken",
  size: "Médio",
  stats: {
    ...KRAKEN.stats,
    defense: 39,
    hitPoints: 65,
    speedText: "nenhum",
    defensesText: "imunidade a efeitos mentais e medo, redução de dano 10"
  },
  actions: [{ name: "Corpo a Corpo", text: "Tentáculo +35 (2d10+28)." }],
  abilities: [
    { name: "Agarrar Aprimorado", timing: "livre", text: "Tentáculo (teste +45)." },
    { name: "Constrição", timing: "livre", text: "No início de cada turno do kraken, o tentáculo causa 2d10+28 pontos de dano de impacto na criatura que esteja agarrando." },
    { name: "Parte do Kraken", timing: null, text: "O tentáculo age no turno do kraken. Quando os três tentáculos são destruídos, o kraken emerge." }
  ],
  treasure: "Nenhum."
};

const SHEETS = {
  "cardume-de-aquinne": {
    attack: 19,
    trained: [false, false],
    forms: [
      {
        nd: 8,
        actions: ["[Bando] Tentáculo hídrico x2 +{A} (4d4+19 corte)."],
        swaps: {
          "Agarrar Aprimorado": [["+21", "+28"]],
          "Redemoinho de Maresia": [["10 PV", "15 PV"], ["CD 20", "CD 26"]]
        },
        treasure: ["2d4 doses de éter elemental (frio) (CD 20", "2d4+2 doses de éter elemental (frio) (CD 23"]
      }
    ]
  },
  stagh: {
    attack: 16,
    trained: [false, false],
    forms: [
      {
        nd: 6,
        actions: ["Duas garras +{A} (1d6+18 mais 2d6 frio)."],
        swaps: {
          "Aura de Frio": [["1d6+3", "3d6+6"], ["CD 17", "CD 22"]]
        },
        treasure: ["CD 18", "CD 21"]
      },
      {
        nd: 8,
        actions: ["Duas garras +{A} (1d6+20 mais 3d6 frio)."],
        swaps: {
          "Aura de Frio": [["1d6+3", "4d6+6"], ["CD 17", "CD 26"]]
        },
        treasure: ["CD 18", "CD 23"]
      }
    ]
  },
  corgann: {
    attack: 27,
    trained: [true, true],
    forms: [
      {
        nd: 10,
        actions: ["Jato d’água x2 +{A} (2d8+45 perfuração, 19/x3, alcance médio)."],
        swaps: {
          "Jato Pressurizado": [["+2d8", "+3d8"]]
        },
        treasure: ["CD 23", "CD 25"]
      }
    ]
  },
  yazzu: {
    attack: 25,
    trained: [true, false],
    forms: [
      {
        nd: 9,
        actions: [
          "Tridente x2 +{A} (1d10+16 mais 1d6 frio).",
          "Tridente +{A-2} (1d10+16 mais 1d6 frio)."
        ],
        swaps: {
          "Onda Poderosa": [["8d10", "7d10"], ["CD 32", "CD 30"]],
          "Turbilhão": [["+29", "+27"]],
          Magias: [["12º nível (CD 32)", "11º nível (CD 30)"]],
          "Área Escorregadia": [["CD 32", "CD 30"]]
        },
        manaPoints: 66
      }
    ]
  },
  "elfo-do-gelo-acolito-da-geada": {
    attack: 15,
    trained: [false, true],
    forms: [
      {
        nd: 8,
        actions: [
          "Machado de batalha x2 +{A} (1d12+12, x3, mais 4d6+2 frio).",
          [
            ["5º nível (CD 22)", "8º nível (CD 28)"],
            ["Arma Espiritual (Padrão, 5 PM", "Arma Espiritual (Padrão, 7 PM"],
            ["3d6 pontos", "4d6 pontos"],
            ["Curar Ferimentos (Padrão, 5 PM)", "Curar Ferimentos (Padrão, 8 PM)"],
            ["6d8+6", "9d8+9"],
            ["Sopro das Uivantes (Padrão, 5 PM)", "Sopro das Uivantes (Padrão, 7 PM)"],
            ["6d6+2", "8d6+2"]
          ]
        ],
        swaps: {
          "Bênção do Frio": [["CD 22", "CD 28"]]
        },
        manaPoints: 53
      }
    ]
  },
  "gigante-do-gelo": {
    attack: 26,
    trained: [false, false],
    forms: [
      {
        nd: 11,
        actions: ["Machado de batalha x2 +{A} (4d12+33, x3, mais 2d6 gelo)."],
        swaps: {
          "Arremessar Geleira": [["8d12", "10d12"], ["CD 28", "CD 31"]],
          "Barril Gigante de…": [["CD 28", "CD 31"]],
          "Fúria Gélida": [["4d6", "7d6"], ["CD 28", "CD 31"]]
        }
      }
    ]
  },
  keylor: {
    attack: 27,
    trained: [false, true],
    forms: [
      {
        nd: 7,
        actions: ["Machado de guerra x2 +{A} (3d6+22, x3)."],
        swaps: {
          "Arremessar Rochas": [["4d6+20", "4d6+14"], ["CD 28", "CD 24"]],
          "Aura de Frio": [["2d6+8", "2d6+6"]]
        }
      }
    ]
  },
  "verme-do-gelo-larva": {
    attack: 29,
    trained: [true, true],
    forms: [
      {
        nd: 8,
        actions: ["Mordida +{A} (4d8+43 mais 3d6 frio)."],
        swaps: {
          "Agarrar Aprimorado": [["+34", "+31"]],
          Engolir: [["2d6+20", "2d6+16"], ["4d6+10", "3d6+10"], ["total de 25", "total de 20"]],
          "Espasmo Mortal": [["mais 4d6", "mais 3d6"], ["CD 30", "CD 26"]],
          "Sopro Glacial": [["8d10", "7d10"], ["CD 30", "CD 26"]]
        },
        treasure: ["CD 25", "CD 23"]
      }
    ]
  },
  "urso-das-neves": {
    attack: 17,
    trained: [true, true],
    forms: [
      {
        nd: 8,
        actions: ["Mordida +{A} (1d8+15) e duas garras +{A} (1d6+15)."],
        swaps: {
          "Agarrar Aprimorado": [["+19", "+28"]]
        },
        treasure: ["CD 20", "CD 23"]
      }
    ]
  },
  glacioll: {
    attack: 17,
    trained: [false, true],
    forms: [
      {
        nd: 8,
        actions: ["Mordida +{A} (1d8+13) e duas garras +{A} (1d6+13)."],
        swaps: {
          Dilacerar: [["2d6+6", "4d6+8"]]
        },
        defenses: ["cura acelerada 15", "cura acelerada 20"]
      }
    ]
  },
  afogado: {
    attack: 26,
    trained: [true, true],
    forms: [
      {
        nd: 7,
        actions: ["Duas pancadas +{A} (2d6+18 mais 2d8 ácido)."],
        swaps: {
          "Aura de Afogamento": [
            ["CD 24", "CD 24"],
            ["até sair da área.", "até sair da área. Várias auras de afogamento contam como uma só: cada criatura faz um teste por rodada."]
          ]
        },
        originText: "Afogado (Ameaças de Arton, p. 253) com uma regra da masmorra: várias auras de afogamento contam como uma só."
      },
      {
        nd: 9,
        actions: ["Duas pancadas +{A} (2d6+24 mais 2d8 ácido)."],
        swaps: {
          "Aura de Afogamento": [
            ["CD 24", "CD 28"],
            ["até sair da área.", "até sair da área. Várias auras de afogamento contam como uma só: cada criatura faz um teste por rodada."]
          ]
        }
      }
    ]
  },
  "lula-gigante": {
    attack: 24,
    trained: [true, true],
    forms: [
      {
        nd: 9,
        actions: ["Quatro tentáculos +{A} (2d8+12)."],
        swaps: {
          "Agarrar Aprimorado": [["+31", "+34"]],
          Bicada: [["2d6+5", "2d6+7"]],
          "Constrição": [["4d8+9", "4d8+14"]]
        }
      }
    ]
  },
  "mega-selako": {
    attack: 34,
    trained: [true, true],
    forms: [
      {
        nd: 9,
        size: "Enorme",
        actions: ["Mordida x2 +{A} (4d12+8, 17/x3)."],
        swaps: {
          "Bote de Mandíbula": [["6d12", "3d12"]],
          Devorar: [
            ["Enorme ou menor", "Grande ou menor"],
            ["8d12+40", "5d12+15"],
            ["causando 50 pontos", "causando 25 pontos"]
          ]
        },
        defenses: ["redução de dano 10", "redução de dano 5"],
        treasure: ["CD 27", "CD 24"]
      },
      {
        nd: 11,
        actions: ["Mordida x2 +{A} (4d12+34, 17/x3)."],
        swaps: {
          "Bote de Mandíbula": [["6d12", "5d12"]],
          Devorar: [
            ["8d12+40", "8d12+31"],
            ["causando 50 pontos", "causando 45 pontos"]
          ]
        },
        treasure: ["CD 27", "CD 26"]
      }
    ]
  },
  "elfo-do-mar-druida": {
    attack: 22,
    trained: [true, true],
    forms: [
      {
        nd: 8,
        actions: [
          "Arpão +{A} (1d10+1d12+14, x3).",
          "Arpão +{A+2} (1d10+20, x3)."
        ],
        swaps: {
          "Forma Animal": [["+26 (2d6+28)", "+23 (2d6+23)"]],
          Magias: [["10º nível (CD 32)", "8º nível (CD 28)"]],
          "Curar Ferimentos": [["10d8+10", "9d8+9"]],
          "Despedaçar": [["5d8+10", "4d8+8"]]
        },
        manaPoints: 46,
        costs: {
          "Curar Ferimentos": "8 PM",
          "Despedaçar": "7 PM"
        },
        replace: {
          "Controlar Água": {
            name: "Névoa",
            timing: "padrão",
            cost: "2 PM",
            text: "Até o fim da cena, uma névoa espessa de 6m de raio e 6m de altura cobre um ponto em alcance médio. Criaturas a até 1,5m têm camuflagem leve e criaturas a partir de 3m têm camuflagem total. Debaixo d’água, é uma nuvem de tinta."
          }
        }
      }
    ]
  },
  fobossuco: {
    attack: 21,
    trained: [true, true],
    forms: [
      {
        nd: 8,
        actions: ["Mordida +{A} (2d10+24) e cauda +{A} (2d8+24)."],
        swaps: {
          "Agarrar Aprimorado": [["+26", "+32"]],
          "Giro da Morte": [["4d10", "5d10"]]
        },
        treasure: ["CD 21", "CD 23"]
      }
    ]
  },
  namasqall: {
    name: "A Tempestade que Anda",
    attack: 39,
    trained: [true, true],
    forms: [
      {
        nd: 15,
        actions: ["Quatro tentáculos d’água +{A} (2d10+33 impacto)."],
        swaps: {
          "Agarrar Aprimorado": [["+49", "+53"]],
          "Constrição": [["4d10+30", "4d10+34"]],
          Maremoto: [["12d6+40", "13d6+43"], ["CD 36", "CD 38"]]
        },
        treasure: ["CD 29", "CD 30"]
      }
    ]
  }
};

function buildCardume(base) {
  const source = { ...base.source, bookPage: 389, pdfPage: 391 };
  const { confidence, reason } = inferThreatRole({ role: CARDUME.role });
  return {
    ...CARDUME,
    regionalVariantOf: base.id,
    adaptedFrom: CARDUME.name,
    source,
    sources: [source],
    description: [],
    roleMetadata: getThreatRole(CARDUME.role),
    roleConfidence: confidence,
    roleInferenceReason: reason,
    roleSource: "explicit"
  };
}

export function getWaterVariants(base) {
  if (base.id === "aquinne") {
    const cardume = buildCardume(base);
    const sheet = SHEETS["cardume-de-aquinne"];
    return [
      cardume,
      { ...buildPlaneVariant(cardume, sheet, sheet.forms[0]), regionalVariantOf: base.id }
    ];
  }
  if (base.id === "kraken") {
    return [
      withPlaneOrigin(base, 13, "solo", KRAKEN),
      { ...withPlaneOrigin(base, 13, "solo", TENTACULO), id: "tentaculo-do-kraken-nd-13" }
    ];
  }
  const sheet = SHEETS[base.id];
  if (!sheet) return [];
  return sheet.forms.map((form) => {
    const variant = buildPlaneVariant(base, sheet, form);
    return form.originText
      ? { ...variant, description: [...variant.description.slice(0, -1), form.originText] }
      : variant;
  });
}
