import weapons from "../equipment/weapons.json" with { type: "json" };
import { BASE_PRICES, chapter3PageOf, normalizeName } from "../treasure/tables/prices.js";

const WEAPON_COMPLEXITY = new Map(
  weapons.map((w) => [normalizeName(w.nome), w.categoria !== "simples"]),
);

const AMMO_NAMES = new Set([
  "Virotes (20)",
  "Pedras (20)",
  "Flechas (20)",
  "Balas (20)",
]);

const GENERAL_CONSUMABLES = new Set(["Água benta", "Óleo", "Tocha"]);

const DISPLAY_OVERRIDES = {
  "Instrumentos de <ofício>": "Instrumentos de ofício",
};

const BLOCKS = [
  {
    kind: "weapon",
    names: [
      "Adaga", "Espada curta", "Foice", "Clava", "Lança", "Maça", "Bordão", "Pique",
      "Tacape", "Azagaia", "Besta leve", "Virotes (20)", "Funda", "Pedras (20)",
      "Arco curto", "Flechas (20)", "Machadinha", "Cimitarra", "Espada longa",
      "Florete", "Machado de batalha", "Mangual", "Martelo de guerra", "Picareta",
      "Tridente", "Alabarda", "Alfange", "Gadanho", "Lança montada",
      "Machado de guerra", "Marreta", "Montante", "Arco longo", "Besta pesada",
      "Chicote", "Espada bastarda", "Katana", "Machado anão",
      "Corrente de espinhos", "Machado táurico", "Rede", "Pistola", "Balas (20)",
      "Mosquete",
    ],
  },
  {
    kind: "common",
    complex: false,
    names: ["Armadura acolchoada", "Armadura de couro", "Couro batido", "Gibão de peles", "Couraça"],
  },
  {
    kind: "common",
    complex: true,
    names: ["Brunea", "Cota de malha", "Loriga segmentada", "Meia armadura", "Armadura completa"],
  },
  {
    kind: "common",
    complex: false,
    names: ["Escudo leve", "Escudo pesado"],
  },
  {
    kind: "general",
    complex: false,
    names: [
      "Água benta", "Algemas", "Arpéu", "Bandoleira de poções", "Barraca", "Corda",
      "Espelho", "Lampião", "Mochila", "Mochila de aventureiro", "Óleo",
      "Organizador de pergaminhos", "Pé de cabra", "Saco de dormir",
      "Símbolo sagrado", "Tocha", "Vara de madeira (3m)",
    ],
  },
  {
    kind: "common",
    complex: true,
    names: [
      "Alaúde élfico", "Coleção de livros", "Equipamento de viagem",
      "Estojo de disfarces", "Flauta mística", "Gazua", "Instrumentos de <ofício>",
      "Instrumento musical", "Luneta", "Maleta de medicamentos", "Sela",
      "Tambor das profundezas",
    ],
  },
  {
    kind: "common",
    complex: true,
    names: [
      "Andrajos de aldeão", "Bandana", "Botas reforçadas", "Camisa bufante",
      "Capa esvoaçante", "Capa pesada", "Casaco longo", "Chapéu arcano",
      "Enfeite de elmo", "Farrapos de ermitão", "Gorro de ervas", "Luva de pelica",
      "Manopla", "Manto camuflado", "Manto eclesiástico", "Robe místico",
      "Sapatos de camurça", "Tabardo", "Traje da corte", "Traje de viajante",
      "Veste de seda",
    ],
  },
  {
    kind: "common",
    complex: true,
    names: [
      "Bolsa de pó", "Cajado arcano", "Cetro elemental", "Costela de lich",
      "Dedo de ente", "Luva de ferro", "Medalhão de prata", "Orbe cristalina",
      "Tomo hermético", "Varinha arcana",
    ],
  },
  {
    kind: "consumable",
    complex: false,
    names: [
      "Ácido", "Bálsamo restaurador", "Bomba", "Cosmético", "Elixir do amor",
      "Essência de mana", "Fogo alquímico", "Pó do desaparecimento",
    ],
  },
  {
    kind: "consumable",
    complex: false,
    names: [
      "Baga-de-fogo", "Dente-de-dragão", "Essência abissal", "Líquen lilás",
      "Musgo púrpura", "Ossos de monstro", "Pó de cristal", "Pó de giz",
      "Ramo verdejante", "Saco de sal", "Seixo de âmbar", "Terra de cemitério",
    ],
  },
  {
    kind: "consumable",
    complex: true,
    names: [
      "Beladona", "Bruma sonolenta", "Cicuta", "Essência de sombra",
      "Névoa tóxica", "Peçonha comum", "Peçonha concentrada", "Peçonha potente",
      "Pó de lich", "Riso de Nimb",
    ],
  },
];

function classifyWeapon(rawName) {
  if (AMMO_NAMES.has(rawName)) {
    return { kind: "consumable", complex: false };
  }
  const complex = WEAPON_COMPLEXITY.get(normalizeName(rawName));
  if (complex === undefined) {
    throw new Error(`Arma sem categoria em weapons.json: ${rawName}`);
  }
  return { kind: "common", complex };
}

function classifyEntry(block, rawName) {
  if (block.kind === "weapon") return classifyWeapon(rawName);
  if (block.kind === "general") {
    return {
      kind: GENERAL_CONSUMABLES.has(rawName) ? "consumable" : "common",
      complex: false,
    };
  }
  return { kind: block.kind, complex: block.complex };
}

function buildCraftItems() {
  const items = [];
  for (const block of BLOCKS) {
    for (const rawName of block.names) {
      const key = normalizeName(rawName);
      const price = BASE_PRICES.get(key);
      if (typeof price !== "number") continue;
      const page = chapter3PageOf(rawName);
      const { kind, complex } = classifyEntry(block, rawName);
      items.push(
        Object.freeze({
          name: DISPLAY_OVERRIDES[rawName] ?? rawName,
          price,
          kind,
          complex,
          page,
        }),
      );
    }
  }
  return Object.freeze(items);
}

export const CRAFT_ITEMS = buildCraftItems();
