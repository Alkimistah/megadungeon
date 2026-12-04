import { getThreatRole, inferThreatRole } from "../threatCreationRules.js";
import { sourceByCreatureId } from "./sources.js";

// Ameaças de Arton, tabelas 2-3 A, B e C. Colunas usadas: ataque, Defesa,
// resistência forte, média e fraca, e PV.
const THREAT_STATS = {
  solo: {
    3: [14, 21, 15, 9, 3, 105],
    5: [17, 24, 17, 11, 5, 200],
    6: [20, 27, 18, 12, 6, 240],
    7: [24, 31, 20, 14, 7, 280],
    8: [26, 33, 21, 15, 8, 320],
    9: [27, 34, 21, 15, 9, 360],
    10: [29, 36, 22, 16, 10, 400],
    14: [39, 46, 28, 22, 14, 700],
    15: [43, 50, 28, 22, 15, 750],
  },
  minion: {
    1: [11, 15, 10, 5, 1, 9],
    3: [16, 20, 14, 9, 4, 21],
    4: [17, 22, 15, 10, 5, 28],
    5: [20, 23, 16, 11, 6, 40],
    7: [26, 30, 19, 14, 8, 56],
    8: [27, 32, 20, 15, 9, 64],
    9: [29, 33, 20, 15, 10, 72],
  },
  special: {
    5: [15, 22, 17, 11, 5, 140],
    8: [24, 31, 21, 15, 8, 224],
    9: [25, 32, 21, 15, 9, 252],
    11: [32, 39, 24, 18, 11, 385],
    13: [35, 42, 26, 20, 13, 455],
  },
};

const SHEETS = {
  "cao-do-inferno": {
    attack: 14,
    trained: [true, true],
    forms: [
      {
        nd: 6,
        actions: [
          "Mordida +{A} (2d8+25 mais 6d6 de fogo).",
        ],
        swaps: {
          Sopro: [["4d6+4", "8d6+16"], ["CD 17", "CD 22"]],
        },
        treasure: ["CD 18", "CD 21"],
      },
      {
        nd: 8,
        actions: [
          "Mordida +{A} (2d8+30 mais 8d6 de fogo).",
        ],
        swaps: {
          Sopro: [["4d6+4", "10d6+20"], ["CD 17", "CD 26"]],
        },
        treasure: ["CD 18", "CD 23"],
      },
    ]
  },
  "diabrete-explosivo": {
    attack: 14,
    trained: [true, true],
    forms: [
      {
        nd: 5,
        actions: [
          "Ferrão +{A} (2d6+20).",
        ],
        swaps: {
          "Detonação Final": [["2d6", "4d6"], ["CD 17", "CD 20"]],
          "Fogo Infernal": [["1d6 pontos de dano de fogo e 1d6", "2d6 pontos de dano de fogo e 2d6"], ["CD 17", "CD 20"]],
          "Inocular Pólvora": [["1d6 pontos de dano de fogo e 1d6", "2d6 pontos de dano de fogo e 2d6"], ["CD 17", "CD 20"]],
        },
      },
      {
        nd: 8,
        actions: [
          "Ferrão +{A} (3d6+26).",
        ],
        swaps: {
          "Detonação Final": [["2d6", "6d6"], ["CD 17", "CD 26"]],
          "Fogo Infernal": [["1d6 pontos de dano de fogo e 1d6", "3d6 pontos de dano de fogo e 3d6"], ["CD 17", "CD 26"]],
          "Inocular Pólvora": [["1d6 pontos de dano de fogo e 1d6", "3d6 pontos de dano de fogo e 3d6"], ["CD 17", "CD 26"]],
        },
      },
    ]
  },
  pakk: {
    name: "Enxame de Pakks",
    size: "Grande",
    attack: 11,
    trained: [true, false],
    forms: [
      {
        nd: 7,
        actions: [
          "[Bando] Queimadura x2 +{A} (8d6 fogo).",
        ],
        swaps: {
          "Arco de Chamas": [["3d6", "6d6"], ["CD 14", "CD 24"], ["O pakk projeta", "O enxame projeta"]],
          "Labareda Viva": [["1d4", "2d4"], ["turno do pakk", "turno do enxame"]],
        },
        treasure: ["1 dose de éter elemental (fogo) (CD 16", "2d4 doses de éter elemental (fogo) (CD 22"],
        extraAbilities: [
          {
            name: "Brasas Vivas",
            text: "O enxame pode entrar no espaço de outras criaturas. Uma criatura que comece o turno no espaço dele fica em chamas (Ref CD 24 evita)."
          },
        ],
      },
      {
        nd: 9,
        actions: [
          "[Bando] Queimadura x2 +{A} (8d6+5 fogo).",
        ],
        swaps: {
          "Arco de Chamas": [["3d6", "8d6"], ["CD 14", "CD 28"], ["O pakk projeta", "O enxame projeta"]],
          "Labareda Viva": [["1d4", "3d4"], ["turno do pakk", "turno do enxame"]],
        },
        treasure: ["1 dose de éter elemental (fogo) (CD 16", "2d4+2 doses de éter elemental (fogo) (CD 24"],
        extraAbilities: [
          {
            name: "Brasas Vivas",
            text: "O enxame pode entrar no espaço de outras criaturas. Uma criatura que comece o turno no espaço dele fica em chamas (Ref CD 28 evita)."
          },
        ],
      },
    ]
  },
  "salamandra-plebeia": {
    role: "minion",
    attack: 17,
    trained: [true, false],
    forms: [
      {
        nd: 5,
        actions: [
          "Lança +{A} (1d6+17 mais 2d6 fogo) e cauda +{A} (1d6+17 mais 2d6 fogo).",
          "Lança +{A} (1d6+17 mais 2d6 fogo).",
        ],
        swaps: {
          "Calor Natural": [["+1d6", "+2d6"]],
        },
      },
      {
        nd: 8,
        actions: [
          "Lança +{A} (1d6+26 mais 2d6 fogo) e cauda +{A} (1d6+26 mais 2d6 fogo).",
          "Lança +{A} (1d6+26 mais 2d6 fogo).",
        ],
        swaps: {
          "Calor Natural": [["+1d6", "+2d6"]],
        },
      },
    ]
  },
  "salamandra-guerreira": {
    attack: 20,
    trained: [true, false],
    forms: [
      {
        nd: 9,
        actions: [
          "Tridente +{A} (1d8+26, x3, mais 2d6 fogo) e cauda +{A} (1d6+26 mais 2d6 fogo).",
          "Tridente +{A} (1d8+26, x3, mais 2d6 fogo).",
        ],
        swaps: {
          "Onda de Chamas": [["6d6", "9d6"], ["CD 22", "CD 28"]],
          "Tridente Ardente": [["4d6", "5d6"], ["CD 22", "CD 28"]],
        },
      },
    ]
  },
  "salamandra-nobre": {
    attack: 26,
    trained: [true, false],
    forms: [
      {
        nd: 10,
        actions: [
          "Tridente +{A} (2d8+26, 19/x3, mais 2d6 fogo) e cauda +{A} (2d6+26 mais 2d6 fogo).",
          "Tridente +{A} (2d8+26, 19/x3, mais 2d6 fogo).",
        ],
        swaps: {
          "Onda de Chamas": [["8d6", "10d6"], ["CD 26", "CD 30"]],
          "Realeza Flamejante": [["2d6", "3d6"]],
          "Tridente Ardente": [["5d6", "6d6"], ["CD 26", "CD 30"]],
        },
      },
    ]
  },
  dracomante: {
    attack: null,
    manaPoints: 64,
    trained: [true, false],
    forms: [
      {
        nd: 8,
        actions: [],
        swaps: {
          "Raio Arcano": [["2d12+6", "4d12+6"], ["CD 22", "CD 28"]],
          Magias: [["5º nível (CD 22)", "8º nível (CD 28)"]],
          "Bola de Fogo": [["8d6+6", "10d6+6"]],
          "Explosão de Chamas": [["5d6+6", "8d6+6"]],
        },
      },
    ]
  },
  "uraghian-jovem": {
    attack: 17,
    trained: [true, true],
    forms: [
      {
        nd: 8,
        actions: [
          "Mordida +{A} (2d8+38 mais 6d6 fogo).",
        ],
        swaps: {
          "Rajada Flamejante": [["6d6+12", "10d6+20"], ["CD 20", "CD 26"]],
        },
        treasure: ["CD 20", "CD 23"],
      },
    ]
  },
  "uraghian-adulto": {
    attack: 26,
    trained: [true, true],
    forms: [
      {
        nd: 10,
        actions: [
          "Mordida +{A} (2d12+40 mais 8d6 fogo).",
        ],
        swaps: {
          "Couraça Cáustica": [["6d6", "8d6"]],
          "Rajada Flamejante": [["10d6+20", "12d6+24"], ["CD 26", "CD 30"]],
        },
        treasure: ["CD 23", "CD 25"],
      },
    ]
  },
  "centopeia-dragao": {
    attack: 24,
    trained: [true, true],
    forms: [
      {
        nd: 9,
        actions: [
          "Mordida +{A} (2d8+21 mais 3d6 de fogo).",
        ],
        swaps: {
          "Agarrar Aprimorado": [["+29", "+32"]],
          "Aura de Calor": [["4d6+9", "5d6+10"]],
          Engolir: [["2d6+18", "2d6+21"], ["4d6+9", "5d6+10"], ["causando 20 pontos", "causando 25 pontos"]],
        },
        treasure: ["CD 22", "CD 24"],
      },
    ]
  },
  "ber-baram": {
    attack: 26,
    trained: [false, true],
    forms: [
      {
        nd: 10,
        actions: [
          "Marrada +{A} (2d10+18 mais 3d6 fogo).",
        ],
        swaps: {
          "Baforada Flamejante": [["7d6", "8d6"], ["CD 26", "CD 30"]],
          "Marrada Explosiva": [["6d6", "7d6"], ["CD 26", "CD 30"]],
          "Sangue de Lava": [["4d6", "5d6"], ["CD 26", "CD 30"]],
        },
        treasure: ["CD 23", "CD 25"],
      },
    ]
  },
  "mashin-samurai": {
    name: "Autômato da Forja",
    attack: 18,
    trained: [true, false],
    forms: [
      {
        nd: 6,
        actions: [
          "Katana x2 +{A} (1d10+14, 19, mais 2d6 fogo).",
        ],
        swaps: {
          "Lâmina da Alma em Chamas": [["6d6", "8d6"], ["CD 20", "CD 22"]],
        },
      },
      {
        nd: 8,
        actions: [
          "Katana x2 +{A} (1d10+20, 19, mais 2d6 fogo).",
        ],
        swaps: {
          "Lâmina da Alma em Chamas": [["6d6", "10d6"], ["CD 20", "CD 26"]],
        },
      },
    ]
  },
  "golem-de-ferro": {
    attack: 30,
    trained: [false, false],
    forms: [
      {
        nd: 8,
        actions: [
          "Duas pancadas +{A} (2d10+20).",
        ],
        swaps: {
          Sopro: [["6d12", "5d12"], ["CD 30", "CD 26"]],
        },
      },
    ]
  },
  fenix: {
    attack: 28,
    trained: [true, true],
    forms: [
      {
        nd: 9,
        actions: [
          "Mordida +{A} (2d10+13 mais 2d6 fogo) e duas garras +{A} (2d8+13).",
        ],
        swaps: {
          "Sacrifício": [["14d6+14", "13d6+13"], ["CD 30", "CD 28"]],
        },
        treasure: ["CD 25", "CD 24"],
      },
    ]
  },
  "gigante-do-fogo": {
    attack: 27,
    trained: [true, true],
    forms: [
      {
        nd: 9,
        actions: [
          "Machado de batalha x2 +{A} (3d6+11, x3, mais 2d6 fogo).",
        ],
        swaps: {
          "Arremessar Bigorna": [["10d12", "6d12"], ["CD 33", "CD 30"]],
          "Ponto de Forja": [["4d6", "3d6"], ["CD 33", "CD 30"]],
        },
      },
      {
        nd: 13,
        name: "O Mestre da Forja",
        actions: [
          "Machado de batalha x3 +{A} (3d6+23, x3, mais 2d6 fogo).",
        ],
        swaps: {
          "Arremessar Bigorna": [["10d12", "12d12"], ["CD 33", "CD 37"]],
          "Ponto de Forja": [["4d6", "5d6"], ["CD 33", "CD 37"]],
        },
      },
    ]
  },
  serpentaar: {
    name: "O Coração da Fornalha",
    attack: 39,
    trained: [false, true],
    forms: [
      {
        nd: 15,
        actions: [
          "Mordida x2 +{A} (2d10+10 mais 6d6+34 fogo).",
        ],
        swaps: {
          "Aura de Calor": [["10d6+30", "11d6+32"]],
          "Corpo Ígneo": [["4d12", "4d12+2"], ["CD 38", "CD 40"]],
          Irromper: [["12d8", "13d8"], ["CD 28", "CD 30"]],
        },
        treasure: ["CD 29", "CD 30"],
      },
    ]
  },
};

const HYDRAS = [
  {
    nd: 9, initiative: 8, defense: 28, fortitude: 21, reflex: 15, will: 7, hitPoints: 360,
    healing: 65, attack: "Três mordidas +27 (2d6+11 mais 2d6 fogo).",
    maxHeads: "seis", breath: "9d6 com três", dc: 28, skillsText: "Furtividade +3 (+13 em lava)"
  },
  {
    nd: 11, initiative: 9, defense: 35, fortitude: 24, reflex: 18, will: 9, hitPoints: 550,
    healing: 100, attack: "Cinco mordidas +34 (3d6+9 mais 2d6 fogo).",
    maxHeads: "dez", breath: "15d6 com cinco", dc: 31, skillsText: "Furtividade +4 (+14 em lava)"
  }
];

function withFireOrigin(base, nd, role, patch) {
  const origin = base.source ?? sourceByCreatureId[base.id];
  const band = base.id === "pakk" ? " e pela regra de bandos (p. 388)" : "";
  const description = `Adaptação de ${base.name}, ND ${base.challengeRating} (${origin.book}, p. ${origin.bookPage}), para o ND ${nd} pela tabela de Ameaças de Arton (p. 387)${band}.`;
  const source = { book: "Masmorra de Práxis" };
  const { confidence, reason } = inferThreatRole({ role });
  return {
    ...base,
    ...patch,
    id: `${base.id}-nd-${nd}`,
    challengeRating: nd,
    regionalVariantOf: base.id,
    adaptedFrom: base.name,
    source,
    sources: [source],
    description: [...(base.description ?? []), description],
    role,
    roleMetadata: getThreatRole(role),
    roleConfidence: confidence,
    roleInferenceReason: reason,
    roleSource: "explicit"
  };
}

function replaceChecked(text, replacements, context) {
  for (const [from, to] of replacements) {
    if (!text.includes(from)) throw new Error(`${context}: não achei "${from}"`);
    text = text.replaceAll(from, to);
  }
  return text;
}

function trainingBonus(nd) {
  return nd >= 15 ? 6 : nd >= 7 ? 4 : 2;
}

function buildFireVariant(base, sheet, form) {
  const nd = form.nd;
  const role = sheet.role ?? inferThreatRole(base).role;
  const table = THREAT_STATS[role];
  const [attack, defense, ...resistancesAndHp] = table[nd].map((value, index) =>
    value - table[base.challengeRating][index]
  );
  const [strong, medium, weak, hitPoints] = resistancesAndHp;
  const halfLevel = Math.floor(nd / 2) - Math.floor(base.challengeRating / 2);
  const trained = halfLevel + trainingBonus(nd) - trainingBonus(base.challengeRating);
  const stats = {
    ...base.stats,
    initiative: base.stats.initiative + (sheet.trained[0] ? trained : halfLevel),
    perception: base.stats.perception + (sheet.trained[1] ? trained : halfLevel),
    defense: base.stats.defense + defense,
    hitPoints: base.stats.hitPoints + hitPoints
  };
  const saves = ["fortitude", "reflex", "will"].sort((left, right) => base.stats[right] - base.stats[left]);
  for (const [index, delta] of [strong, medium, weak].entries()) stats[saves[index]] += delta;
  if (sheet.manaPoints) stats.manaPoints = sheet.manaPoints;

  const context = `${base.id} ND ${nd}`;
  for (const name of Object.keys(form.swaps)) {
    if (!base.abilities.some((ability) => ability.name === name)) {
      throw new Error(`${context}: habilidade "${name}" ausente na ficha base`);
    }
  }
  const abilities = base.abilities.map((ability) => ({
    ...ability,
    text: replaceChecked(ability.text, form.swaps[ability.name] ?? [], `${context} ${ability.name}`)
  }));
  for (const extra of form.extraAbilities ?? []) abilities.push({ ...extra, timing: null });

  const attackBonus = sheet.attack === null ? null : sheet.attack + attack;
  const actions = base.actions.map((action, index) => ({
    ...action,
    text: form.actions[index].replaceAll("{A}", String(attackBonus))
  }));
  return withFireOrigin(base, nd, role, {
    name: form.name ?? sheet.name ?? base.name,
    size: sheet.size ?? base.size,
    stats,
    actions,
    abilities,
    skillsText: base.skillsText?.replace(/\+(\d+)/g, (_, value) => `+${Number(value) + trained}`) ?? null,
    treasure: form.treasure ? replaceChecked(base.treasure, [form.treasure], `${context} tesouro`) : base.treasure
  });
}

function buildFireHydra(base, form) {
  const { nd, initiative, defense, fortitude, reflex, will, hitPoints, healing, attack, maxHeads, breath, dc, skillsText } = form;
  return withFireOrigin(base, nd, inferThreatRole(base).role, {
    name: "Hidra de Fogo",
    stats: {
      ...base.stats, initiative, perception: initiative, defense, fortitude, reflex, will, hitPoints,
      defensesText: `cura acelerada ${healing}, imunidade a fogo`,
      speedText: "9m (6q), natação 9m (6q), inclusive em lava"
    },
    actions: [{ name: "Corpo a Corpo", text: attack }],
    abilities: [
      {
        name: "Cortar Cabeças",
        timing: null,
        text: `Atacar uma cabeça impõe –2 no teste de ataque. Se o ataque causar pelo menos 25 pontos de dano de corte, a cabeça é decepada e a hidra perde uma mordida. Depois de 1d4 rodadas, duas novas nascem no lugar (até ${maxHeads} cabeças). Para impedir isso, é preciso cauterizar o pescoço, causando 25 pontos de dano de ácido ou frio na hidra. Se todas as cabeças forem decepadas e todos os pescoços cauterizados, ela morre.`
      },
      {
        name: "Sopro das Cabeças",
        timing: "Padrão",
        text: `As cabeças sopram juntas num cone de 9m. Criaturas na área sofrem 3d6 pontos de dano de fogo por cabeça (${breath}; Ref CD ${dc} reduz à metade). Recarga (movimento).`
      }
    ],
    skillsText
  });
}

export function getFireVariants(base) {
  if (base.id === "hidra") return HYDRAS.map((form) => buildFireHydra(base, form));
  if (!Object.hasOwn(SHEETS, base.id)) return [];
  const sheet = SHEETS[base.id];
  return sheet.forms.map((form) => buildFireVariant(base, sheet, form));
}
