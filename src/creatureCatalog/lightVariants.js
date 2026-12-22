import { buildPlaneVariant, withPlaneOrigin } from "./planeVariants.js";

// Fichas do Plano da Luz (andares 31–50), pelo método de Ameaças de Arton p. 387 e 388.

// Revoada de Pillys ND 5: bando de cerca de dez pillys (Deuses de Arton p. 274), pela regra de bandos (Ameaças p. 388).
const REVOADA = {
  name: "Revoada de Pillys",
  size: "Pequeno",
  stats: {
    initiative: 8,
    perception: 4,
    defense: 21,
    fortitude: 10,
    reflex: 16,
    will: 7,
    hitPoints: 41,
    speedText: "Voo 18m (12q)",
    senses: "visão no escuro",
    defensesText: null,
    attributes: { str: -3, dex: 4, con: -1, int: 1, wis: 0, cha: 3 }
  },
  actions: [],
  abilities: [
    {
      name: "Raio Iridescente",
      timing: "padrão",
      text: "[Bando] A revoada dispara raios coloridos em criaturas em alcance médio a sua escolha. Cada criatura sofre 4d4+12 pontos de dano de eletricidade (Ref CD 21 reduz à metade)."
    },
    {
      name: "Sono Tranquilo",
      timing: "padrão",
      text: "A revoada emana um pó fino de suas asas, que cobre um raio de 9m. Criaturas à escolha dela nessa área ficam inconscientes e caídas (Fort CD 21 reduz para exaustas por 1d4 rodadas). Cansaço."
    },
    {
      name: "Velocidade Celestial",
      timing: "livre",
      text: "A revoada aumenta seu deslocamento para 24m por 1 rodada, mas nesse turno só pode executar ações de movimento. Ela só pode usar esta habilidade no início do seu turno."
    }
  ],
  skillsText: "Acrobacia +10, Conhecimento +7, Diplomacia +9.",
  treasure: "Metade."
};

const REVOADA_SHEET = {
  attack: null,
  trained: [true, true],
  role: "minion",
  forms: [{
    nd: 8,
    actions: [],
    swaps: {
      "Raio Iridescente": [["4d4+12", "4d4+19"], ["CD 21", "CD 27"]],
      "Sono Tranquilo": [["CD 21", "CD 27"]]
    }
  }]
};

const REVOADA_ND_8_ORIGIN = "Adaptação da Revoada de Pillys, ND 5 (bando de pillys, Deuses de Arton, p. 274, e Ameaças de Arton, p. 388), para o ND 8 pela tabela de Ameaças de Arton (p. 387).";

const SHEETS = {
  protetor: {
    attack: 24,
    trained: [true, true],
    forms: [{
      nd: 9,
      actions: ["Maça +{A} (2d8+28, 19, mais 4d6+14 luz)."],
      swaps: { Rasante: [["+4d6", "+5d6"]] }
    }]
  },
  shiradi: {
    attack: 26,
    trained: [true, true],
    forms: [{
      nd: 9,
      actions: ["Garras x2 +{A} (2d12+24, 19)."],
      swaps: {
        "Brincar com a Comida": [["CD 24", "CD 28"]],
        "Entrada Majestosa": [["CD 24", "CD 28"]],
        "Rugido Divino": [["CD 24", "CD 28"]]
      }
    }]
  },
  fado: {
    attack: 23,
    trained: [true, true],
    forms: [{
      nd: 10,
      actions: ["Corrente de espinhos sagrada x2 +{A} (1d10+23, 19, mais 2d6 fogo)."],
      swaps: { "Derrubar e Desarmar": [["+29", "+32"]] }
    }]
  },
  "instrumento-divino": {
    attack: 24,
    trained: [true, true],
    forms: [{
      nd: 9,
      actions: ["Espada longa +{A} (2d8+34, 19, mais 5d8 luz mágica)."],
      swaps: {
        "Aura de Arrependimento": [["CD 24", "CD 28"]],
        "Quebrar Superior": [["+28", "+31"]]
      }
    }]
  },
  "golem-de-espelhos": {
    attack: 28,
    trained: [true, true],
    forms: [{
      nd: 11,
      actions: ["Espada bastarda x2 +{A} (3d10+46, 18)."],
      treasure: ["CD 24", "CD 26"]
    }]
  },
  "centopeia-solar": {
    attack: 27,
    trained: [true, true],
    forms: [{
      nd: 10,
      actions: ["Mordida +{A} (2d10+32 mais 2d6 de fogo)."],
      swaps: {
        "Agarrar Aprimorado": [["+32", "+34"]],
        "Aura de Calor": [["6d6+9", "6d6+12"], ["CD 28", "CD 30"]],
        Engolir: [["2d10+26", "2d10+32"]]
      }
    }]
  },
  "escorpiao-de-cristal": {
    attack: 16,
    trained: [true, true],
    forms: [
      {
        nd: 5,
        actions: ["Pinças +{A} (2d6+14) e ferrão +{A} (1d10+13)."],
        swaps: { "Agarrar Aprimorado": [["+18", "+19"]], "Ferrão Farpado": [["CD 18", "CD 20"]] }
      },
      {
        nd: 8,
        actions: ["Pinças +{A} (3d6+24) e ferrão +{A} (2d10+22)."],
        swaps: { "Agarrar Aprimorado": [["+18", "+28"]], "Ferrão Farpado": [["CD 18", "CD 26"]] }
      }
    ]
  },
  "bulette-de-geodo": {
    attack: 23,
    trained: [true, true],
    forms: [{
      nd: 9,
      actions: ["Mordida +{A} (3d8+36 mais 4d6 ácido)."],
      swaps: {
        "Agarrar Aprimorado": [["+25", "+28"]],
        "Estilhaços Soltos": [["4d6", "5d6"]],
        Engolir: [["2d8+12", "2d8+16"], ["4d6", "5d6"], ["total de 20", "total de 25"]]
      },
      treasure: ["CD 22", "CD 24"]
    }]
  },
  "aspecto-de-valkaria": {
    attack: 18,
    trained: [true, true],
    // No catálogo, o tamanho está no feminino.
    size: "Médio",
    forms: [{
      nd: 8,
      actions: ["Florete x2 +{A} (1d6+22, 15/x3)."],
      swaps: { "Bloqueio Contundente": [["2d6", "4d6"]] }
    }]
  },
  "eiradaan-guardiao": {
    attack: 22,
    trained: [true, true],
    forms: [{
      nd: 9,
      actions: ["Espada longa de mitral x2 +{A} (3d8+26, 18)."],
      swaps: {
        Magias: [["7º nível (CD 26)", "9º nível (CD 30)"]],
        "Relâmpago": [["8d8", "10d8"]]
      },
      costs: { "Relâmpago": "8 PM" },
      manaPoints: 45
    }]
  },
  "forjador-liturgico": {
    attack: 25,
    trained: [true, true],
    forms: [{ nd: 10, actions: ["Armamento sagrado x2 +{A} (2d12+23, 19/x3)."] }]
  },
  "aspecto-de-azgher": {
    attack: 17,
    trained: [true, true],
    forms: [{
      nd: 8,
      actions: ["Cimitarra +{A} (5d6+18, 18, mais 8d6 fogo).", "Arco curto +{A} (14d8 luz, x3)."],
      swaps: { "Fulgor Solar": [["CD 20", "CD 26"]], "Inimigo dos Mortos": [["+2d6", "+3d6"]] }
    }]
  },
  "aspecto-de-khalmyr": {
    attack: 17,
    trained: [true, true],
    forms: [{
      nd: 8,
      actions: ["Espada-calibre +{A} x2 (29, 19).", "Espada-calibre +{A} (17, 19/x3)."],
      swaps: {
        "Cura pelas Mãos": [["5 pontos", "8 pontos"]],
        "Destruir o Crime": [["+9 na rolagem", "+15 na rolagem"]],
        "Espada-Calibre": [["+7 pontos", "+12 pontos"]]
      }
    }]
  },
  "bufalo-paladino-de-bullton": {
    attack: 18,
    trained: [false, false],
    forms: [{ nd: 8, actions: ["Montante +{A} (3d6+21, 19) e chifres +{A} (1d6+16)."] }]
  },
  "couatl-da-luz": {
    attack: 34,
    trained: [true, true],
    forms: [
      {
        nd: 9,
        actions: [
          "Mordida x2 +{A} (2d8+7 mais 2d12 fogo).",
          [
            ["12º nível (CD 35)", "9º nível (CD 30)"],
            ["Coluna de Chamas (Padrão, 12 PM)", "Coluna de Chamas (Padrão, 9 PM)"],
            ["9d6 pontos", "7d6 pontos"],
            ["Curar Ferimentos (Padrão, 12 PM) Uma criatura adjacente cura 13d8+13", "Curar Ferimentos (Padrão, 9 PM) Uma criatura adjacente cura 10d8+10"],
            // Libertação custa 10 PM, acima do limite de um conjurador de 9º nível.
            [" • Libertação (Padrão, 10 PM) Até o fim da cena, uma criatura em alcance curto fica imune a efeitos de movimento, ignora qualquer efeito que impeça ou restrinja seu deslocamento e pode usar habilidades que exigem liberdade de movimentos mesmo se estiver usando armadura ou escudo.", ""]
          ]
        ],
        swaps: {
          "Agarrar Aprimorado": [["+36", "+27"]],
          "Constrição": [["4d8+20", "2d8+7"], ["4d12", "2d12"]]
        },
        manaPoints: 49
      },
      {
        nd: 11,
        actions: [
          "Mordida x2 +{A} (4d8+13 mais 4d12 fogo).",
          [
            ["12º nível (CD 35)", "11º nível (CD 33)"],
            ["Coluna de Chamas (Padrão, 12 PM)", "Coluna de Chamas (Padrão, 10 PM)"],
            ["9d6 pontos", "8d6 pontos"],
            ["Curar Ferimentos (Padrão, 12 PM) Uma criatura adjacente cura 13d8+13", "Curar Ferimentos (Padrão, 11 PM) Uma criatura adjacente cura 12d8+12"]
          ]
        ],
        swaps: {
          "Agarrar Aprimorado": [["+36", "+34"]],
          "Constrição": [["4d8+20", "4d8+13"]]
        },
        manaPoints: 59
      }
    ]
  },
  // Chefe do 45. Números aprovados pelo PO em 03/12/2026.
  allaraz: {
    attack: 37,
    trained: [true, true],
    forms: [{
      nd: 13,
      actions: ["Pancada x2 +{A} (4d8+21, mais 2d6 luz)."],
      swaps: { Magias: [["14º nível (CD 40, limite de PM 22)", "13º nível (CD 37, limite de PM 21)"]] },
      manaPoints: 105
    }]
  }
};

/** As criaturas da própria masmorra não têm página de livro. */
function withoutPage(form) {
  return { ...form, description: form.description.map((text) => text.replace("(Masmorra de Práxis, p. undefined)", "(Masmorra de Práxis)")) };
}

export function getLightVariants(base) {
  if (base.id === "pilly") {
    const revoada = {
      ...withPlaneOrigin(base, 5, "minion", REVOADA, " e pela regra de bandos (p. 388)"),
      id: "revoada-de-pillys",
      adaptedFrom: base.name
    };
    const nd8 = buildPlaneVariant(revoada, REVOADA_SHEET, REVOADA_SHEET.forms[0]);
    return [
      revoada,
      { ...nd8, regionalVariantOf: base.id, adaptedFrom: base.name, description: [...nd8.description.slice(0, -1), REVOADA_ND_8_ORIGIN] }
    ];
  }
  const sheet = SHEETS[base.id];
  if (!sheet) return [];
  return sheet.forms.map((form) => withoutPage(buildPlaneVariant(base, sheet, form)));
}
