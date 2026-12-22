export const PLANE_DOORS = [
  {
    id: "fogo",
    name: "Plano do Fogo",
    color: "#ff7a2f",
    sensation: "O suor seca antes de escorrer. A porta estala como lenha no fogo, e o calor do chão atravessa as botas.",
    rule: null,
    playable: true,
    region: [0, 256]
  },
  {
    id: "agua",
    name: "Plano da Água",
    color: "#35c6ea",
    sensation: "O chão está molhado, e a porta geme como casco de navio. O ar tem gosto de sal e fica mais frio a cada passo.",
    rule: {
      title: "Quem nada, nada no ar",
      text: "Quem tem natação também a usa fora d’água, a até 1,5m do chão."
    },
    playable: true,
    region: [258, 514]
  },
  {
    id: "terra",
    name: "Plano da Terra",
    color: "#c3a05a",
    sensation: "O chão treme de leve, e cai poeira do arco da porta. O ar cheira a terra molhada e a pedra recém-quebrada.",
    rule: {
      title: "A pedra devolve",
      text: "Quem for petrificado volta ao normal no fim do dia."
    },
    playable: true,
    region: [522, 760]
  },
  {
    id: "ar",
    name: "Plano do Ar",
    color: "#8fc3ff",
    sensation: "O vento assobia por baixo da porta e puxa as capas. Por um instante, os pés de todos ficam leves demais.",
    rule: {
      title: "O vento carrega",
      text: "Quem não voa recebe voo igual à metade do deslocamento. Quem cai no vazio é devolvido à borda."
    },
    playable: true,
    region: [766, 1014]
  },
  {
    id: "trevas",
    name: "Plano das Trevas",
    color: "#b06bff",
    sensation: "A luz das tochas se inclina para a porta e encolhe. Vozes baixas pedem para o grupo se aproximar.",
    rule: {
      title: "Ninguém vê longe",
      text: "A visão de todos vai só até 3m. Quem ataca fica visível até o próximo turno. Petrificação e licantropia acabam no fim do dia."
    },
    playable: true,
    region: [1018, 1272]
  },
  {
    id: "luz",
    name: "Plano da Luz",
    color: "#ffd98a",
    sensation: "Não existem sombras aqui. A claridade passa pela porta fechada e continua ali mesmo de olhos fechados.",
    rule: {
      title: "Nada se esconde",
      text: "Ninguém fica invisível. Todo acerto crítico ofusca o alvo por 1 rodada."
    },
    playable: false,
    region: [1272, 1536]
  }
];

export const PRESSURE_LEVELS = [
  { name: "Nula", rest: "descanso normal", phenomena: 0 },
  { name: "Leve", rest: "descanso normal", phenomena: 1 },
  { name: "Moderada", rest: "descanso ruim", phenomena: 1 },
  { name: "Pesada", rest: "descanso ruim", phenomena: 2 },
  { name: "Extrema", rest: "sem descanso", phenomena: 3 }
];

// O momento em que o fenômeno acontece, igual em todos os planos: a janela "Encerrar o dia" lembra quem o usa.
const NIGHT_PHENOMENON = "À noite, depois do descanso";

export function getNightPhenomena(phenomena) {
  return phenomena.filter(({ when }) => when === NIGHT_PHENOMENON);
}

export const PLANES_TIERS = [
  { floors: [31, 35], challenge: 9, dc: 24, resistDc: 28 },
  { floors: [36, 40], challenge: 10, dc: 25, resistDc: 30 },
  { floors: [41, 45], challenge: 11, dc: 26, resistDc: 31 },
  { floors: [46, 50], challenge: 12, dc: 27, resistDc: 33 }
];

export const PLANES_PROFILE_ID = "planes-31-50";
export const FIRST_PLANES_FLOOR = PLANES_TIERS[0].floors[0];
export const LAST_PLANES_FLOOR = PLANES_TIERS.at(-1).floors[1];

/** Chave do elenco que vale no andar: 31 para 31 a 40, 41 para 41 a 50 e null fora da faixa. */
export function getRosterKey(floor) {
  if (!getPlanesTier(floor)) return null;
  return floor <= 40 ? 31 : 41;
}

export function getPlanesTier(floor) {
  if (!Number.isInteger(floor)) return null;
  return PLANES_TIERS.find((tier) => floor >= tier.floors[0] && floor <= tier.floors[1]) || null;
}
