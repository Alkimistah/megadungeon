import { buildPlaneVariant, withPlaneOrigin } from "./planeVariants.js";

// Fichas do Plano do Ar (andares 31–50), pelo método de Ameaças de Arton p. 387 e 388.

// Revoada de T’Peel ND 5: bando feito pela regra do livro (p. 388) a partir do T’Peel (p. 92). Números aprovados pelo PO em 02/12/2026.
const REVOADA = {
  name: "Revoada de T’Peel",
  size: "Pequeno",
  stats: {
    initiative: 7,
    perception: 3,
    defense: 18,
    fortitude: 11,
    reflex: 16,
    will: 6,
    hitPoints: 43,
    speedText: "voo 9m (6q)",
    senses: "visão no escuro",
    defensesText: "imunidade a acertos críticos, atordoado, caído, cansaço, efeitos de metabolismo, eletricidade e paralisia; vulnerabilidade a ácido",
    attributes: { str: 0, dex: 4, con: 2, int: -2, wis: 0, cha: -1 }
  },
  actions: [
    { name: "Corpo a Corpo", text: "[Bando] Brisa agressiva x2 +20 (4d4+18 corte)." },
    { name: "À Distância", text: "[Bando] Lufada cortante x2 +20 (4d4+18 corte, alcance curto)." }
  ],
  abilities: [
    {
      name: "Corpo Eólico",
      timing: null,
      text: "A revoada pode atravessar qualquer fresta por onde o ar passaria, e só pode ser afetada por armas e efeitos mágicos."
    },
    {
      name: "…E o Vento Levou",
      timing: "livre",
      text: "Quando acerta um ataque de brisa agressiva, a revoada usa a manobra desarmar (teste +20). Se desarmar a vítima, ela prende a arma em seu redemoinho. Recuperar a arma exige vencer um teste de desarmar contra a revoada."
    },
    {
      name: "Coleção Nova",
      timing: null,
      text: "Enquanto carrega uma arma roubada, a revoada recebe +2 em testes de ataque e rolagens de dano. Quando é destruída, tudo o que carregava cai no chão."
    }
  ],
  skillsText: "Ladinagem +9",
  treasure: "Metade (role novamente qualquer item que ocupe mais de 2 espaços) e 2d4 doses de éter elemental (eletricidade) (CD 20 para extrair)."
};

const REVOADA_SHEET = {
  attack: 20,
  trained: [false, false],
  role: "minion",
  forms: [{
    nd: 8,
    actions: ["[Bando] Brisa agressiva x2 +{A} (4d4+27 corte).", "[Bando] Lufada cortante x2 +{A} (4d4+27 corte, alcance curto)."],
    swaps: { "…E o Vento Levou": [["+20", "+27"]] },
    treasure: ["2d4 doses de éter elemental (eletricidade) (CD 20", "2d4+2 doses de éter elemental (eletricidade) (CD 23"]
  }]
};

const REVOADA_ND_8_ORIGIN = "Adaptação da Revoada de T’Peel, ND 5 (bando de t’peels, Ameaças de Arton, p. 92 e 388), para o ND 8 pela tabela de Ameaças de Arton (p. 387).";

const SHEETS = {
  rarvnaak: {
    role: "solo",
    attack: 20,
    trained: [true, true],
    forms: [{
      nd: 9,
      actions: ["Dois socos pneumáticos +{A} (1d8+20 impacto, x3)."],
      swaps: { "Ataque Furtivo": [["+4d6", "+5d6"]] },
      treasure: ["CD 22", "CD 24"]
    }]
  },
  agelfeld: {
    attack: 15,
    trained: [true, true],
    forms: [{
      nd: 8,
      actions: ["Duas garras +{A} (2d8+19 mais 2d6 eletricidade)."],
      swaps: {
        "Aura de Fumaça": [["CD 22", "CD 28"], ["perde 1d6 pontos", "perde 1d6+2 pontos"]],
        "Força dos Ventos": [["teste +22", "teste +31"]]
      }
    }]
  },
  jairuan: {
    attack: 18,
    trained: [true, false],
    forms: [{
      nd: 8,
      actions: ["Cimitarra x2 +{A} (1d8+13, 18)."],
      swaps: {
        Vendaval: [["4d8+25", "4d8+34"], ["CD 22", "CD 26"]],
        Magias: [["6º nível (CD 22)", "8º nível (CD 26)"]],
        "Relâmpago": [["8d6", "10d6"]]
      },
      costs: { "Relâmpago": "7 PM" },
      manaPoints: 53
    }]
  },
  "tempestade-de-lagartos": {
    attack: 15,
    trained: [true, true],
    forms: [{
      nd: 8,
      actions: ["Mordida +{A} (2d6+15)."],
      swaps: {
        Choque: [["6d6+6", "10d6+11"], ["CD 22", "CD 28"]],
        "Relâmpago Conjunto": [["8d6+8", "14d6+12"], ["CD 22", "CD 28"]]
      }
    }]
  },
  "pteros-do-ceu-infinito": {
    attack: 15,
    trained: [true, true],
    forms: [{
      nd: 8,
      actions: ["Duas garras +{A} (2d6+4)."],
      swaps: {
        Magias: [["5º nível (CD 22)", "8º nível (CD 28)"]],
        "Curar Ferimentos": [["6d8+6", "9d8+9"]],
        "Toque Chocante": [["4d8+4", "7d8+7"]],
        "Tempestade Divina": [["3d8", "5d8"]]
      },
      costs: { "Curar Ferimentos": "8 PM", "Toque Chocante": "8 PM", "Tempestade Divina": "8 PM, sustentada" },
      manaPoints: 48
    }]
  },
  daitengu: {
    attack: 26,
    trained: [true, true],
    forms: [{
      nd: 10,
      actions: ["Duas katanas +{A} (2d10+30, 19)."],
      swaps: { Magias: [["8º nível (CD 28)", "10º nível (CD 32)"]] },
      manaPoints: 76
    }]
  },
  "tengu-bandoleiro": {
    attack: 25,
    trained: [true, true],
    forms: [{ nd: 8, actions: ["Katana x2 +{A} (2d10+27, 19)."] }]
  },
  "grifo-celestial": {
    attack: 26,
    trained: [true, true],
    forms: [{
      nd: 10,
      actions: ["Mordida +{A} (2d12+18) e duas garras +{A} (2d6+18)."],
      swaps: { "Presença Majestosa": [["CD 26", "CD 30"]] }
    }]
  },
  "silfide-encantadora": {
    attack: null,
    trained: [false, false],
    forms: [{
      nd: 10,
      actions: [],
      swaps: {
        "Raio Arcano": [["4d12+12", "5d12+12"], ["CD 28", "CD 32"]],
        Magias: [["9º nível (CD 28, limite de PM 9)", "11º nível (CD 32, limite de PM 11)"]]
      },
      manaPoints: 72
    }]
  },
  "serpe-ancia": {
    attack: 26,
    trained: [false, false],
    forms: [{
      nd: 10,
      actions: ["Mordida +{A} (3d6+20) e ferrão +{A} (2d12+20 mais veneno)."],
      swaps: {
        "Agarrar Aprimorado": [["+31", "+34"]],
        "Jato de Podridão": [["6d12", "7d12"], ["CD 26", "CD 30"]],
        Veneno: [["3d12", "3d12+3"], ["CD 26", "CD 30"]]
      },
      treasure: ["CD 23", "CD 25"]
    }]
  },
  "manticora-ameacas-de-arton": {
    attack: 18,
    trained: [true, true],
    forms: [{
      nd: 8,
      actions: ["Mordida +{A} (1d10+16) e duas garras +{A} (1d8+16)."],
      swaps: { Espinhos: [["1d8+7", "1d8+9"], ["CD 22", "CD 26"]] },
      treasure: ["CD 21", "CD 23"]
    }]
  },
  quimera: {
    attack: 26,
    trained: [false, true],
    forms: [{
      nd: 10,
      actions: ["Três mordidas +{A} (3d8+11) e duas garras +{A-2} (2d6+13)."],
      swaps: {
        Bode: [["CD 26", "CD 30"]],
        "Dragão": [["10d6+20", "10d6+30"], ["CD 26", "CD 30"]],
        Gorlogg: [["+28", "+31"]],
        "Leão": [["+28", "+31"]],
        Serpente: [["2d12", "2d12+2"], ["CD 26", "CD 30"]],
        Tigre: [["4d6+20", "4d6+26"]],
        "Tubarão": [["CD 26", "CD 30"]]
      },
      treasure: ["CD 23", "CD 25"]
    }]
  },
  "hipogrifo-abissal": {
    attack: 24,
    trained: [true, true],
    forms: [{
      nd: 9,
      actions: ["Mordida +{A} (2d6+15 mais 2d6 frio) e duas garras +{A} (1d6+15 mais 2d6 frio) ou cascos +{A} (2d6+15 mais 2d6 frio)."],
      treasure: ["CD 22", "CD 24"]
    }]
  },
  "dragao-celestial-jovem": {
    attack: 29,
    trained: [false, true],
    forms: [
      {
        nd: 9,
        actions: ["Mordida +{A} (4d10+17, 18) e duas garras +{A} (3d10+17, 18)."],
        swaps: {
          Magias: [["10º nível (CD 32)", "9º nível (CD 30)"]],
          "Coluna de Chamas": [["8d6 pontos de dano de luz", "7d6 pontos de dano de luz"]],
          "Curar Ferimentos": [["11d8+11", "10d8+10"], ["6d8+6", "5d8+5"]],
          "Santuário": [["contra ela, ou contra uma área que a inclui, perde a ação", "contra ela perde a ação"]]
        },
        costs: { "Coluna de Chamas": "9 PM", "Curar Ferimentos": "9 PM", "Santuário": "1 PM" },
        manaPoints: 70
      },
      {
        nd: 11,
        actions: ["Mordida +{A} (4d10+44, 18) e duas garras +{A} (3d10+44, 18)."],
        swaps: { Magias: [["10º nível (CD 32)", "11º nível (CD 33)"]] },
        manaPoints: 80
      }
    ]
  },
  "enxame-estirge": {
    attack: null,
    trained: [true, true],
    forms: [{
      nd: 8,
      actions: ["1d6+1 pontos de dano de perfuração. Para cada ponto de dano sofrido dessa forma, uma criatura perde 1d6 pontos de vida como um efeito metabólico."],
      swaps: { Sangrar: [["CD 20", "CD 26"]] }
    }]
  }
};

export function getAirVariants(base) {
  if (base.id === "t-peel") {
    const revoada = {
      ...withPlaneOrigin(base, 5, "minion", REVOADA, " e pela regra de bandos (p. 388)"),
      id: "revoada-de-t-peel",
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
  return sheet.forms.map((form) => buildPlaneVariant(base, sheet, form));
}
