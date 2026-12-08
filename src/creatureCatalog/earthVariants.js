import { buildPlaneVariant, withPlaneOrigin } from "./planeVariants.js";

// Fichas do Plano da Terra aprovadas pelo PO em 07/12/2026
// (recursos/ideias para faixas de andares futuros/31-40/fichas-da-terra/fichas.mjs).

// Matilha de Terriers ND 5: bando feito pela regra do livro (Ameaças de Arton p. 388) a partir do Terrier (p. 97).
const MATILHA = {
  "name": "Matilha de Terriers",
  "type": "spirit",
  "subtype": "elemental",
  "size": "Médio",
  "role": "solo",
  "challengeRating": 5,
  "stats": {
    "initiative": 2,
    "perception": 5,
    "defense": 24,
    "fortitude": 17,
    "reflex": 5,
    "will": 11,
    "hitPoints": 200,
    "speedText": "6m (4q)",
    "senses": "visão no escuro",
    "defensesText": "imunidade a acertos críticos, ácido, atordoado, cansaço, efeitos de metabolismo e paralisia; redução de dano 5/impacto; vulnerabilidade a eletricidade",
    "attributes": {
      "str": 3,
      "dex": 0,
      "con": 4,
      "int": -4,
      "wis": 1,
      "cha": -4
    }
  },
  "actions": [
    {
      "name": "Corpo a Corpo",
      "text": "[Bando] Duas pancadas +17 (2d6+8)."
    }
  ],
  "abilities": [
    {
      "name": "Pedra-Punho",
      "timing": "padrão",
      "text": "A matilha dispara pedras do tamanho de um punho humano em criaturas a sua escolha em alcance curto. Cada criatura sofre 2d6+8 pontos de dano de impacto e fica atordoada por 1 rodada (Fort CD 22 reduz à metade e evita a condição). Uma criatura que passe no teste de resistência não pode mais ser atordoada por esta habilidade até o fim da cena. Recarga (movimento)."
    },
    {
      "name": "Pedregoso",
      "timing": null,
      "text": "A matilha pode permanecer completamente imóvel. Se ela estiver assim, um personagem deve passar num teste de Percepção (CD 30) para perceber que são criaturas e não um monte de pedras."
    }
  ],
  "skillsText": null,
  "equipment": null,
  "treasure": "2d4 doses de éter elemental (ácido) (CD 20 para extrair)."
};

// Verme da Rocha ND 15: Verme do Gelo Adulto (Ameaças de Arton p. 357) adaptado do ND 18, com ácido no lugar do frio.
const VERME = {
  "name": "O Verme da Rocha",
  "type": "monster",
  "size": "Colossal",
  "role": "solo",
  "challengeRating": 15,
  "stats": {
    "initiative": 20,
    "perception": 17,
    "defense": 50,
    "fortitude": 28,
    "reflex": 22,
    "will": 15,
    "hitPoints": 765,
    "speedText": "15m (10q), escavação 18m (12q)",
    "senses": "faro, percepção às cegas, visão no escuro",
    "defensesText": "imunidade a ácido, caído e encantamento, redução de dano 10, vulnerabilidade a eletricidade",
    "attributes": {
      "str": 7,
      "dex": 3,
      "con": 5,
      "int": -5,
      "wis": 3,
      "cha": -4
    }
  },
  "actions": [
    {
      "name": "Corpo a Corpo",
      "text": "Mordida +43 (6d12+66 mais 7d8 ácido)."
    }
  ],
  "abilities": [
    {
      "name": "Agarrar Aprimorado",
      "timing": "livre",
      "text": "Mordida (teste +53)."
    },
    {
      "name": "Engolir",
      "timing": "padrão",
      "text": "No início de cada um dos turnos do verme, a criatura engolida sofre 4d6+20 pontos de dano de impacto mais 3d6+21 pontos de dano de ácido. Ela escapa causando um total de 140 pontos de dano a ele (Defesa 22, redução de dano 0)."
    },
    {
      "name": "Sopro Corrosivo",
      "timing": "padrão",
      "text": "Criaturas num cone de 12m sofrem 9d12 pontos de dano de ácido e ficam lentas (Ref CD 40 reduz à metade e evita a condição). Recarga (movimento)."
    },
    {
      "name": "Espasmo Mortal",
      "timing": null,
      "text": "Quando morre, estilhaços de pedra se projetam num raio de 6m: 7d8 de corte mais 7d8 de ácido, e as criaturas ficam caídas (Ref CD 40 evita). A área vira terreno difícil e dá cobertura leve."
    }
  ],
  "skillsText": "Furtividade +20 (+30 na terra).",
  "equipment": null,
  "treasure": "Padrão mais 2d6 doses de corrosivo mineral (CD 30 para extrair)."
};

const VERME_DESCRIPTION = "O túnel não foi cavado por ferramenta. O verme da rocha surge do chão, engole quem estiver por cima e cospe ácido. Ao morrer, estilhaços de pedra atingem quem estiver perto.";

const { "matilha-de-terriers": MATILHA_SHEET, ...SHEETS } = {
  "matilha-de-terriers": {
    "attack": 17,
    "trained": [
      false,
      false
    ],
    "forms": [
      {
        "nd": 8,
        "actions": [
          "[Bando] Duas pancadas +{A} (2d6+19)."
        ],
        "swaps": {
          "Pedra-Punho": [
            [
              "2d6+8",
              "2d6+18"
            ],
            [
              "CD 22",
              "CD 28"
            ]
          ]
        },
        "treasure": [
          "2d4 doses de éter elemental (ácido) (CD 20",
          "2d4+2 doses de éter elemental (ácido) (CD 23"
        ]
      }
    ],
    "role": "solo"
  },
  "pamgra": {
    "attack": 24,
    "trained": [
      false,
      false
    ],
    "forms": [
      {
        "nd": 9,
        "actions": [
          "Duas pancadas +{A} (2d10+20, 19)."
        ],
        "swaps": {
          "Cristalário": [
            [
              "CD 26",
              "CD 30"
            ]
          ],
          "Golpe Avassalador": [
            [
              "CD 24",
              "CD 28"
            ]
          ]
        },
        "treasure": [
          "CD 22",
          "CD 24"
        ]
      }
    ]
  },
  "anciao-das-rochas": {
    "attack": 24,
    "trained": [
      false,
      true
    ],
    "forms": [
      {
        "nd": 10,
        "actions": [
          "Duas pancadas +{A} (4d12+14)."
        ],
        "swaps": {
          "Senhor da Pedra": [
            [
              "CD 28",
              "CD 32"
            ]
          ],
          "Toque Pedregoso": [
            [
              "CD 28",
              "CD 32"
            ]
          ]
        }
      }
    ]
  },
  "ankthyr": {
    "attack": 26,
    "trained": [
      false,
      false
    ],
    "forms": [
      {
        "nd": 10,
        "actions": [
          "Mordida +{A} (4d12+36 mais 4d8 ácido)."
        ],
        "swaps": {
          "Agarrar Aprimorado": [
            [
              "+28",
              "+31"
            ]
          ],
          "Cuspe Ácido": [
            [
              "6d8+6",
              "6d8+12"
            ],
            [
              "3d8+3",
              "3d8+6"
            ],
            [
              "CD 26",
              "CD 30"
            ]
          ]
        },
        "treasure": [
          "CD 23",
          "CD 25"
        ]
      }
    ]
  },
  "bulette": {
    "attack": 23,
    "trained": [
      false,
      true
    ],
    "forms": [
      {
        "nd": 9,
        "actions": [
          "Mordida +{A} (3d8+34 mais 4d6 ácido)."
        ],
        "swaps": {
          "Agarrar Aprimorado": [
            [
              "+25",
              "+28"
            ]
          ],
          "Aura Cáustica": [
            [
              "4d6",
              "5d6"
            ]
          ],
          "Engolir": [
            [
              "2d8+12",
              "2d8+16"
            ],
            [
              "mais 4d6",
              "mais 5d6"
            ],
            [
              "total de 20",
              "total de 25"
            ]
          ]
        },
        "treasure": [
          "CD 22",
          "CD 24"
        ]
      }
    ]
  },
  "kemooz": {
    "attack": 25,
    "trained": [
      false,
      false
    ],
    "forms": [
      {
        "nd": 10,
        "actions": [
          "Pancada +{A} (2d8+48 mais 6d8 ácido)."
        ],
        "swaps": {
          "Magias": [
            [
              "9º nível (CD 30)",
              "10º nível (CD 32)"
            ]
          ]
        },
        "manaPoints": 63
      }
    ]
  },
  "gigante-das-rochas": {
    "attack": 26,
    "trained": [
      false,
      false
    ],
    "forms": [
      {
        "nd": 11,
        "actions": [
          "Machado de batalha x2 +{A} (4d12+37, x4)."
        ],
        "swaps": {
          "Barril Gigante de…": [
            [
              "CD 28",
              "CD 31"
            ],
            [
              "1d8+15",
              "1d8+30"
            ]
          ],
          "Arremessar Barris": [
            [
              "7d12",
              "10d12"
            ],
            [
              "CD 28",
              "CD 31"
            ]
          ]
        }
      }
    ]
  },
  "golem-de-barro": {
    "attack": 29,
    "trained": [
      false,
      false
    ],
    "forms": [
      {
        "nd": 8,
        "actions": [
          "Duas pancadas +{A} (2d10+20).",
          "Tiro de lama x4 +{A-3} (2d6+8 impacto, alcance médio)."
        ],
        "swaps": {
          "Ressecamento": [
            [
              "100 pontos",
              "80 pontos"
            ],
            [
              "2d10+30",
              "2d10+24"
            ]
          ]
        },
        "treasure": [
          "CD 25",
          "CD 23"
        ]
      }
    ]
  },
  "golem-de-pedra": {
    "attack": 36,
    "trained": [
      false,
      false
    ],
    "forms": [
      {
        "nd": 9,
        "actions": [
          "Duas pancadas +{A} (4d10+15)."
        ]
      },
      {
        "nd": 11,
        "actions": [
          "Duas pancadas +{A} (4d10+44)."
        ]
      }
    ]
  },
  "gargula-assassina": {
    "attack": 17,
    "trained": [
      true,
      true
    ],
    "forms": [
      {
        "nd": 5,
        "actions": [
          "Duas garras +{A} (2d8+19)."
        ],
        "swaps": {
          "Ataque Furtivo": [
            [
              "+2d6",
              "+3d6"
            ]
          ]
        }
      },
      {
        "nd": 8,
        "actions": [
          "Duas garras +{A} (4d8+30)."
        ],
        "swaps": {
          "Ataque Furtivo": [
            [
              "+2d6",
              "+6d6"
            ]
          ]
        }
      }
    ]
  },
  "defensor-rochoso": {
    "attack": 27,
    "trained": [
      false,
      false
    ],
    "forms": [
      {
        "nd": 10,
        "actions": [
          "Duas pancadas +{A} (4d8+34, x3)."
        ]
      }
    ]
  },
  "basilisco": {
    "attack": 16,
    "trained": [
      false,
      false
    ],
    "forms": [
      {
        "nd": 5,
        "actions": [
          "Mordida +{A} (4d8+17 mais veneno)."
        ],
        "swaps": {
          "Olhar Petrificante": [
            [
              "CD 18",
              "CD 20"
            ]
          ],
          "Veneno": [
            [
              "1d12",
              "1d12+4"
            ],
            [
              "CD 18",
              "CD 20"
            ]
          ]
        },
        "treasure": [
          "CD 19",
          "CD 20"
        ]
      },
      {
        "nd": 8,
        "actions": [
          "Mordida +{A} (4d8+41 mais veneno)."
        ],
        "swaps": {
          "Olhar Petrificante": [
            [
              "CD 18",
              "CD 26"
            ]
          ],
          "Veneno": [
            [
              "1d12",
              "3d12"
            ],
            [
              "CD 18",
              "CD 26"
            ]
          ]
        },
        "treasure": [
          "CD 19",
          "CD 23"
        ]
      }
    ]
  },
  "cocatriz-real": {
    "attack": 24,
    "trained": [
      false,
      false
    ],
    "forms": [
      {
        "nd": 9,
        "actions": [
          "Bicada +{A} (2d8+16 perfuração) e cauda de serpente +{A-4} (1d8+13 impacto)."
        ],
        "swaps": {
          "Bicada Petrificante": [
            [
              "CD 26",
              "CD 30"
            ]
          ]
        },
        "treasure": [
          "CD 22",
          "CD 24"
        ]
      }
    ]
  },
  "trog-rei-dos-tuneis": {
    "attack": 17,
    "trained": [
      false,
      false
    ],
    "forms": [
      {
        "nd": 8,
        "actions": [
          "Duas garras +{A} (1d8+13) e mordida +{A} (1d8+13)."
        ],
        "swaps": {
          "Dilacerar": [
            [
              "2d8+6",
              "2d8+17"
            ]
          ],
          "Mau Cheiro": [
            [
              "CD 20",
              "CD 26"
            ]
          ],
          "Terror dos Túneis": [
            [
              "CD 20",
              "CD 26"
            ]
          ]
        }
      }
    ]
  },
  "tausideros": {
    "attack": 27,
    "trained": [
      false,
      false
    ],
    "forms": [
      {
        "nd": 10,
        "actions": [
          "Chifres +{A} (4d8+31 mais 2d12 ácido)."
        ],
        "swaps": {
          "Investida Avassaladora": [
            [
              "CD 28",
              "CD 30"
            ]
          ],
          "Sopro Petrificante": [
            [
              "6d6",
              "6d6+2"
            ],
            [
              "CD 28",
              "CD 30"
            ]
          ]
        }
      }
    ]
  },
  "troll-das-cavernas": {
    "attack": 26,
    "trained": [
      false,
      false
    ],
    "forms": [
      {
        "nd": 10,
        "actions": [
          "Tacape +{A} (3d6+30) e mordida +{A} (2d6+30)."
        ],
        "swaps": {
          "Golpe Avassalador": [
            [
              "CD 28",
              "CD 30"
            ]
          ]
        }
      }
    ]
  },
  "gigante-bicefalo": {
    "name": "Os Dois Reis",
    "attack": 38,
    "trained": [
      false,
      true
    ],
    "forms": [
      {
        "nd": 12,
        "actions": [
          "Duas clavas +{A} (4d10+34)."
        ],
        "swaps": {
          "Arremessar Duas Rochas": [
            [
              "6d12",
              "5d12+3"
            ],
            [
              "CD 35",
              "CD 33"
            ]
          ],
          "Atropelamento": [
            [
              "6d10+40",
              "6d10+33"
            ],
            [
              "CD 35",
              "CD 33"
            ]
          ]
        }
      }
    ]
  }
};

const MATILHA_ND_8_ORIGIN = "Adaptação da Matilha de Terriers, ND 5 (bando de terriers, Ameaças de Arton, p. 97 e 388), para o ND 8 pela tabela de Ameaças de Arton (p. 387).";

export function getEarthVariants(base) {
  if (base.id === "terrier") {
    const matilha = {
      ...withPlaneOrigin(base, 5, "solo", MATILHA, " e pela regra de bandos (p. 388)"),
      id: "matilha-de-terriers",
      adaptedFrom: base.name
    };
    const nd8 = buildPlaneVariant(matilha, MATILHA_SHEET, MATILHA_SHEET.forms[0]);
    return [
      matilha,
      { ...nd8, regionalVariantOf: base.id, adaptedFrom: base.name, description: [...nd8.description.slice(0, -1), MATILHA_ND_8_ORIGIN] }
    ];
  }
  if (base.id === "verme-do-gelo-adulto") {
    const verme = withPlaneOrigin(base, 15, "solo", VERME);
    return [{ ...verme, id: "verme-da-rocha-nd-15", description: [VERME_DESCRIPTION, verme.description.at(-1)] }];
  }
  const sheet = SHEETS[base.id];
  if (!sheet) return [];
  return sheet.forms.map((form) => buildPlaneVariant(base, sheet, form));
}
