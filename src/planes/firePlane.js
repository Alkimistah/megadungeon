export const firePlane = {
  id: "fogo",
  name: "Plano do Fogo",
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
  roster: [
    "salamandra-guerreira",
    "salamandra-nobre",
    "dracomante",
    "uraghian-jovem",
    "uraghian-adulto",
    "centopeia-dragao",
    "ber-baram"
  ],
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
    }
  }
};
