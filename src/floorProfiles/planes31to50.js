import { assetUrl } from "../assetUrl.js";

const FIRST_ENTRY_COST = { group: 800, extra: 200 };

function getLateEntryNotice(floor) {
  return `A faixa foi pensada para ser feita inteira, do 31 ao 50. Comece aqui só se o grupo já chegou ao ${floor}.`;
}

export const planes31to50Profile = {
  id: "planes-31-50",
  label: "Andares de 31 a 50",
  card: {
    icon: assetUrl("/assets/icons/game-icons--dungeon-gate.svg"),
    name: "Planos Elementais",
    tagline: "Escolha uma porta e atravesse um plano",
    entryCost: FIRST_ENTRY_COST
  },
  partyLevels: { entry: 10, maximum: 14 },
  // Andares em que a expedição pode começar, um por plano. `cost` é o retorno pago no Salão de Registro:
  // dobra a cada dez andares, como nas faixas anteriores, com o 36 e o 46 no meio do caminho.
  entries: [
    { floor: 31, level: 10, detail: "4 planos", cost: FIRST_ENTRY_COST, notice: "Quem desce direto do 30 não paga." },
    { floor: 36, level: 11, detail: "3 planos", cost: { group: 1200, extra: 300 }, notice: getLateEntryNotice(36) },
    { floor: 41, level: 12, detail: "2 planos", cost: { group: 1600, extra: 400 }, notice: getLateEntryNotice(41) },
    { floor: 46, level: 13, detail: "1 plano", cost: { group: 2400, extra: 600 }, notice: getLateEntryNotice(46) }
  ],
  mode: "planes",
  preview: true,
  floors: [31, 32, 33, 34, 35, 36, 37, 38, 39, 40, 41, 42, 43, 44, 45, 46, 47, 48, 49, 50],
  recommendations: {
    encountersByFloor: {
      31: 4, 32: 4, 33: 5, 34: 6, 35: 1,
      36: 4, 37: 4, 38: 5, 39: 6, 40: 1,
      41: 4, 42: 4, 43: 5, 44: 6, 45: 1,
      46: 4, 47: 4, 48: 5, 49: 6, 50: 1
    },
    baseDcByFloor: {
      31: 24, 32: 24, 33: 24, 34: 24, 35: 24,
      36: 25, 37: 25, 38: 25, 39: 25, 40: 25,
      41: 26, 42: 26, 43: 26, 44: 26, 45: 26,
      46: 27, 47: 27, 48: 27, 49: 27, 50: 27
    }
  },
  creatureRules: {},
  missionRules: { enabled: false },
  theme: {
    page: "#0c0b10",
    header: "#1b1920",
    headerBorder: "#6d6350",
    surface: "#17151c",
    surfaceAlt: "#221f29",
    panel: "rgba(21, 19, 26, 0.96)",
    border: "#8c7f67",
    borderSoft: "#4a4338",
    action: "#c99748",
    actionHover: "#dfad5c",
    scrollbarTrack: "#141219",
    scrollbarThumb: "#6d6350",
    mapGlow: "rgba(201, 151, 72, 0.14)",
    tacticalColors: {
      wall: "#1b1920",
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
      "#ff7a2f",
      "#35c6ea",
      "#c3a05a",
      "#8fc3ff",
      "#b06bff",
      "#ffd98a",
      "#9a86c9"
    ]
  }
};
