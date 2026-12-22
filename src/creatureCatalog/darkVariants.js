import { buildPlaneVariant } from "./planeVariants.js";

// Fichas do Plano das Trevas (andares 41–50), pelo método de Ameaças de Arton p. 387 e 388.
// Nos andares 31–40, todas as criaturas usam a ficha do livro.

const SHEETS = {
  "corcel-das-trevas": {
    attack: 18,
    forms: [{
      nd: 8,
      actions: ["Cascos +{A} (4d8+33 mais 2d12 frio)."],
      swaps: {
        Atropelamento: [["4d8+22", "4d8+33"], ["CD 24", "CD 28"]],
        "Poderes Sombrios": [["CD 24", "CD 28"], ["8d6+8", "10d6+9"]]
      },
      manaPoints: 30
    }]
  },
  "mastim-das-sombras": {
    attack: 25,
    forms: [{
      nd: 9,
      actions: ["Mordida +{A} (4d8+28 mais 7d6 trevas)."],
      swaps: { Derrubar: [["+25", "+28"]] }
    }]
  },
  // Números aprovados pelo PO em 03/12/2026.
  mantor: {
    attack: 17,
    forms: [{
      nd: 8,
      actions: ["Aguilhão +{A} (2d10+12 perfuração, x3, alcance 4,5m) e mordida +{A} (2d10+12)."],
      swaps: { Emantar: [["+22", "+31"], ["2d10+8", "3d10+16"]] },
      treasure: ["CD 20", "CD 23"]
    }]
  },
  aparicao: {
    attack: 18,
    forms: [{
      nd: 8,
      actions: [[["+18 (3d8+6", "+27 (5d8+11"], ["CD 21", "CD 27"], ["20 PV", "35 PV"]]]
    }]
  },
  fantasma: {
    attack: 23,
    forms: [{
      nd: 9,
      actions: ["Toque drenante +{A} (7d8+25 trevas)."],
      swaps: {
        Assustar: [["CD 24", "CD 28"]],
        "Drenar Vida": [["reduzidos em 10", "reduzidos em 12"], ["CD 24", "CD 28"]]
      }
    }]
  },
  "vampiro-neofito": {
    attack: 17,
    forms: [{
      nd: 8,
      actions: ["Duas garras +{A} (1d8+18 mais 2d10 trevas)."],
      swaps: {
        "Dominação Vampírica": [["CD 20", "CD 26"]],
        "Drenar Sangue": [["4d6", "7d6"]]
      }
    }]
  },
  "vampiro-fidalgo": {
    attack: 26,
    forms: [{
      nd: 10,
      actions: ["Espada longa +{A} (1d8+24, 18, mais 2d10 trevas) e garra +{A} (1d8+24 mais 2d10 trevas)."],
      swaps: {
        "Dominação Vampírica": [["CD 26", "CD 30"]],
        "Drenar Sangue": [["4d6", "5d6"]],
        "Presença Majestosa": [["CD 26", "CD 30"]]
      }
    }]
  },
  "armeiro-de-tenebra-devoto": {
    attack: 20,
    forms: [{
      nd: 8,
      actions: ["Machado de batalha +{A} (1d8+1, x3).", "Mosquete +{A} (2d8+17, 18/x3, mais 7d6 trevas)."],
      swaps: { "Manto da Penumbra": [["CD 22", "CD 26"]] }
    }]
  },
  "armeiro-de-tenebra-clerigo": {
    attack: 24,
    forms: [{
      nd: 10,
      actions: ["Machado de batalha +{A} (1d8+2, x3).", "Mosquete +{A} (2d8+22, 18/x3, mais 9d6 trevas)."],
      swaps: {
        Magias: [["8º nível (CD 28)", "10º nível (CD 32)"]],
        "Curar Ferimentos": [["9d8+9", "11d8+11"]],
        "Miasma Mefítico": [["7d6", "8d6"]]
      },
      costs: { "Curar Ferimentos": "10 PM", "Miasma Mefítico": "9 PM" },
      manaPoints: 57
    }]
  },
  "ceifeiro-sombrio": {
    attack: 20,
    forms: [{
      nd: 9,
      actions: [
        "Gadanho profano +{A} (4d4+6, x4, mais 5d8 frio).",
        [
          ["7º nível (CD 26", "9º nível (CD 30"],
          ["Curar Ferimentos (Padrão, 7 PM) Uma criatura adjacente cura 8d8+8", "Curar Ferimentos (Padrão, 9 PM) Uma criatura adjacente cura 10d8+10"],
          ["Toque Vampírico (Padrão, 7 PM)", "Toque Vampírico (Padrão, 9 PM)"],
          ["causa 8d6", "causa 10d6"]
        ]
      ],
      swaps: { "Gadanho Profano": [["+4d8", "+5d8"]] },
      manaPoints: 57
    }]
  },
  "aspecto-de-tenebra": {
    attack: 15,
    forms: [{
      nd: 8,
      actions: [
        "Garra +{A} (1d6+14 mais 4d6 trevas).",
        [
          ["5º nível (CD 22", "8º nível (CD 28"],
          ["Curar Ferimentos (Padrão, 5 PM) Uma criatura adjacente cura 6d8+6", "Curar Ferimentos (Padrão, 8 PM) Uma criatura adjacente cura 9d8+9"],
          ["Toque Vampírico (Padrão, 4 PM)", "Toque Vampírico (Padrão, 6 PM)"],
          ["causa 6d6", "causa 8d6"]
        ]
      ],
      swaps: { "Presença Manhosa": [["CD 22", "CD 28"]] },
      manaPoints: 50
    }]
  },
  "lobisomem-barbaro": {
    attack: 18,
    forms: [{
      nd: 8,
      actions: [[
        ["+18 (2d12+12", "+27 (2d12+30"],
        ["+20 (2d12+14", "+29 (2d12+33"],
        ["+20 (2d6+8", "+29 (2d6+18"],
        ["+18 (2d6+6", "+27 (2d6+15"]
      ]],
      swaps: {
        "Maldição da Licantropia": [["CD 22", "CD 28"]],
        "Mudança de Forma": [["+18", "+27"]]
      }
    }]
  },
  necromante: {
    attack: 22,
    // No catálogo, o equipamento e o tesouro vieram grudados nas perícias.
    clean: { skillsText: "Conhecimento +14, Misticismo +16.", equipment: "Adaga, essência de mana." },
    forms: [{
      nd: 9,
      actions: ["Adaga +{A} (1d4+1 mais 1d8 de trevas, 19)."],
      swaps: {
        "Ergam-se!": [["2d8 pontos", "2d8+2 pontos"], ["Defesa 25", "Defesa 28"], ["veneno. e", "veneno."]],
        Magias: [["7º nível (CD 26, 28", "9º nível (CD 30, 32"]],
        "Crânio Voador*": [["6d8+6", "7d8+7"]],
        "Toque Vampírico*": [["10d6", "12d6"]]
      },
      costs: { "Crânio Voador*": "8 PM", "Toque Vampírico*": "8 PM" },
      manaPoints: 71
    }]
  },
  "entessombra-broto": {
    attack: 27,
    forms: [{
      nd: 11,
      actions: ["Duas pancadas gélidas +{A} (6d6+14 frio mais 6d6+14 trevas)."],
      swaps: {
        "Drenar Vitalidade": [["CD 28", "CD 31"], ["20 PV", "35 PV"]],
        "Pastor dos Mortos": [["2d8", "3d8+2"], ["CD 28", "CD 31"]],
        "Travessia Sombria": [["4d6+3", "6d6+9"], ["CD 28", "CD 31"]]
      },
      treasure: ["CD 24", "CD 26"]
    }]
  },
  "legionario-condenado": {
    attack: 25,
    forms: [{
      nd: 9,
      actions: [
        "Gládio +{A} (2d6+17, 19/x3, mais 2d8 trevas) e chifres +{A} (2d6+17 mais 2d8 trevas).",
        "Azagaia +{A} (2d6+9 mais 2d8 trevas)."
      ]
    }]
  },
  "quimera-zumbi": {
    attack: 20,
    forms: [{
      nd: 8,
      actions: ["Três mordidas +{A} (3d6+17)."],
      swaps: {
        "Três Cabeças Zumbificadas": [["CD 20", "CD 26"], ["10d6+10", "12d6+18"], ["+22", "+29"]],
        "Fraqueza Zumbi": [["Defesa 33", "Defesa 42"]]
      },
      treasure: ["CD 20", "CD 23"]
    }]
  }
};

export function getDarkVariants(base) {
  const sheet = SHEETS[base.id];
  if (!sheet) return [];
  // Todas são treinadas em Iniciativa e Percepção na ficha do livro.
  return sheet.forms.map((form) => buildPlaneVariant({ ...base, ...sheet.clean }, { trained: [true, true], ...sheet }, form));
}
