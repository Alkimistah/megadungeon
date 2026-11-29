import { creatureCatalog } from "./creatureCatalog/index.js";
import { dinosaurExploration } from "./archipelagoFinalBoss.js";
// Ciclo de módulos inofensivo: ambos só usam o outro dentro de funções.
import { getIslandOwnCreatureIds } from "./archipelagoPilot.js";

const coastAnimals = ["canceronte", "enxame-de-aguas-vivas", "peixe-recife", "selako", "selako-tigre", "pliorex"];
const coastalHumanoids = ["elfo-do-mar-pescador", "elfo-do-mar-chefe", "irukanjin", "homem-piranha",
  "homem-piranha-imediato", "sahuagin-metamorfo"];

// Temas novos entram no fim da lista para não mudar a origem de criaturas já usadas.
const islandCreatures = {
  storm: ["lagarto-eletrico", "tempestade-de-lagartos", "hipogrifo-abissal", "lacedon",
    "serpe-ancia", "anciao-das-rochas", "grifo-celestial", "agua-viva-gigante", "harpia-saqueadora",
    "coruja-gigante", "rarvnaak", "agelfeld", "tengu-bandoleiro", "afogado", "imediato"],
  floating: ["grifo", "pteros-ceifador", "pteros-do-ceu-infinito", "serpe", "hipogrifo", "grifilho", "quimera",
    "gargula", "gargula-livro-basico", "gargula-assassina", "harpia-saqueadora", "abelha-grifo", "manticora",
    "manticora-ameacas-de-arton", "anciao-das-rochas", "defensor-rochoso"],
  "pirate-held": ["pirata", "bando-pirata", "capitao-pirata", "imediato", "galokk-capanga",
    "ogro-cacador", "capitao-baluarte", "chefe-bandido", "gnoll-filibusteiro", "capanga-minotauro",
    "harpia-saqueadora", "tengu-bandoleiro"],
  "sea-caves": [...coastAnimals, ...coastalHumanoids, "aquinne", "lacedon",
    "sahuagin-predador", "tabrachi-campeao", "afogado"],
  volcanic: [
    "cao-do-inferno", "diabrete-explosivo", "soldado-mecanico", "salamandra-plebeia", "salamandra-guerreira",
    "uraghian-jovem", "dracomante", "mashin-samurai", "ninhada-de-dragoes-filhotes", "ganchador",
    "centopeia-dragao", "bulette"
  ],
  "coral-coast": [...coastAnimals, ...coastalHumanoids, "naiade", "aquinne", "lacedon"],
  atoll: [...coastAnimals, ...coastalHumanoids, "bando-pirata", "pirata", "naiade", "aquinne", "lacedon"],
  mangrove: [
    "lagarto-perseguidor", "crocodilo", "fobossuco", "hipopotamo", "pantera",
    "elemental-do-veneno-pequeno", "aquinne", "naiade",
    "nagah-guardiao", "nagah-dormente", "nagah-mistica",
    "nagah-sacerdotisa", "tabrachi-campeao", "homem-piranha", "homem-piranha-imediato",
    "sapo-atroz", "alghari", "tempestade-de-lagartos", "otyugh", "troll",
    "esqueleto", "esqueleto-de-elite", "lacedon", "turba-zumbi", "aparicao", "empalhado-guardiao-ofidico"
  ],
  tropical: [
    "lagarto-perseguidor", "leao", "pantera", "tigre", "crocodilo", "deinonico", "abelha-grifo", "fobossuco",
    "gargula", "gargula-assassina", "gargula-de-topiaria-media", "gargula-de-topiaria-grande",
    "espada-da-floresta", "galhada-macho", "galhada-femea", "guardiao-de-palha", "golem-de-nor-medio",
    "kobold-veterano", "patrulha-kobold", "kobold-xama", "kobold-explosivo", "naja", "tendriculo", "cipo-assassino", "come-sonhos"
  ],
  shipwrecked: [
    "canceronte", "tumarkhan", "selako", "pliorex", "fobossuco", "crocodilo", "chefe-de-quadrilha",
    "saqueador-lider-de-bando", "saqueador-pugilista", "jagunco", "homem-piranha-imediato",
    "lacedon", "imediato", "zumbi-fantasmagorico", "turba-zumbi", "aparicao", "carnical", "harpia-saqueadora",
    "tempestade-de-lagartos"
  ],
  "giant-kelp": [
    "canceronte", "platan", "selako", "selako-tigre", "pliorex", "peixe-recife", "enxame-de-aguas-vivas", "agua-viva",
    "elfo-do-mar-pescador", "elfo-do-mar-chefe", "irukanjin", "sahuagin-metamorfo", "sahuagin-predador",
    "homem-piranha", "homem-piranha-imediato", "alghari", "cipo-assassino", "tendriculo", "naiade", "aquinne"
  ],
  mist: [
    "lacedon", "livido", "zumbi-fantasmagorico", "aparicao", "imediato",
    "come-sonhos", "silfide-travessa", "duende-menor", "duende-maior", "vestigio-da-encruzilhada", "corcel-das-trevas",
    "falso-vidente", "bruxo-rural", "pirata",
    "harpia-saqueadora", "coruja-gigante", "estirge", "enxame-estirge"
  ],
  "ship-graveyard": [
    "canceronte", "selako", "crocodilo", "rato-gigante", "aranhas-filhotes",
    "aranha-gigante", "aranha-matriarca", "mimico-menor", "otyugh", "ganchador",
    "gnoll-capanga", "gnoll-saqueador", "gnoll-filibusteiro", "gnoll-lider-de-alcateia", "gnoll-xama-de-megalokk",
    "esqueleto", "esqueleto-de-elite", "lacedon", "imediato"
  ],
  "cyclopean-ruins": [
    "canceronte", "selako", "selako-tigre", "pliorex", "lula-gigante", "crocodilo",
    "soldado-mecanico", "gargula", "gargula-assassina", "cariatide-mecanica", "carrasco-oco", "instrumento-divino",
    "cocatriz", "basilisco", "gorgona", "cocatriz-real", "grifo", "serpe",
    "esqueleto", "esqueleto-de-elite", "ogro-esqueleto", "gigante-esqueleto",
    "capanga", "jagunco", "lider-mercenario-de-aslothia", "gigante-das-colinas", "necromante"
  ],
  sacred: [
    "pegaso", "unicornio", "dragonete", "ninfa", "shiradi",
    "hipogrifo", "grifo", "coruja-gigante", "harpia-saqueadora",
    "recruta-purista", "soldado-purista", "purificado", "sargento-mor", "capelao-de-guerra",
    "arcano-de-guerra-adepto", "capitao-baluarte", "soldado-blindado"
  ],
  crystal: [
    "escorpiao-de-cristal", "ameba-gigante", "centopeia-dragao", "gargula-de-topiaria-grande", "gorgona",
    "besouros-facetados", "caranguejo-de-quartzo", "cocatriz-de-vidro", "ganchador-das-fendas",
    "zangao-prismatico", "bulette-de-geodo", "geodo-vivo"
  ],
  "abandoned-ship": [
    "livido", "ogro-esqueleto", "canceronte", "aparicao", "vampiro-neofito", "garra-zumbi-gigante", "ganchador",
    "fantasma", "alma-acorrentada", "afogado", "guerreiro-perpetuo", "mastim-das-sombras"
  ],
  "impossible-tide": [
    "canceronte", "sahuagin-metamorfo", "naiade", "nagah-guardiao", "homem-piranha-imediato",
    "selako-tigre", "elfo-do-mar-chefe", "pliorex", "nagah-sacerdotisa", "lula-gigante",
    "homem-piranha-capitao", "nagah-defensor"
  ],
  iceberg: [
    "carcaju", "golem-de-nor-medio",
    "elfo-do-gelo-cacador", "cavalo-glacial", "minotauro-da-manada", "soterrado-vagante", "lobo-das-cavernas",
    "stagh", "dragao-filhote-do-gelo", "ogro",
    "urso-das-neves", "elfo-do-gelo-acolito-da-geada", "ogro-furioso", "glacioll",
    "minotauro-chefe-da-manada", "rinoceronte-lanoso", "dragao-jovem-do-gelo",
    "mamute", "golem-de-nor-grande", "mamute-esqueleto"
  ],
  "salt-and-bones": [
    "carnical",
    "esqueleto", "crocodilo-esqueleto",
    "canceronte", "ogro-esqueleto", "garra-zumbi-enxame", "sarcodio", "manticora-zumbi",
    "gigante-esqueleto", "garra-zumbi-gigante", "serpe-esqueleto", "mumia", "quimera-zumbi",
    "fobossuco", "selako-tigre",
    "afogado", "amalgama-esqueleto", "golem-de-carne",
    "mamute-esqueleto", "falange"
  ],
  elemental: [
    "pakk", "t-peel", "terrier", "lagarto-eletrico",
    "aquinne",
    "stagh", "baleote", "dragao-filhote", "dragao-filhote-dos-rios", "dragao-filhote-do-gelo",
    "salamandra-plebeia",
    "glacioll", "tempestade-de-lagartos",
    "salamandra-guerreira", "kallyanach-barbaro",
    "bulette", "dragao-jovem",
    "salamandra-nobre", "golem-de-nor-grande", "uraghian-adulto"
  ],
  living: [
    "infecto", "uktril", "maniaco-lefou", "tatu-montanha", "vrakoll", "otyugh", "zyrrinaz",
    "iniciado-rubro", "fanatico-lefou", "enlouquecido-rubro", "bruxo-da-tormenta",
    "ameba-gigante", "turba-de-infectos", "homem-piranha-capitao",
    "lefeu-veridak", "enxame-infernal", "lider-fanatico-lefou"
  ]
};

// Fichas que só entram no sorteio de um setor específico da ilha.
const sectorExtraCreatures = { iceberg: { SL: ["diabrete-negociante"] } };

export function getIslandCreatureRules(island, objective, rules) {
  const baseIds = islandCreatures[island.themeId];
  if (!baseIds) return rules;
  const regionalIds = [...baseIds, ...(sectorExtraCreatures[island.themeId]?.[objective.direction] ?? [])];
  const crystalGallery = island.themeId === "crystal" && objective.direction === "NO";
  const allowedCreatureIds = creatureCatalog
    .filter(creature => regionalIds.includes(creature.id) &&
      (crystalGallery || creature.id !== "escorpiao-de-cristal") &&
      (!objective.preferredType || creature.type === objective.preferredType))
    .map(creature => creature.id);
  return {
    ...rules,
    allowedCreatureIds,
    ...(island.themeId === "crystal" ? { preferAllowedVariants: true } : {}),
    ...(crystalGallery || ["volcanic", "sea-caves", "sacred", "impossible-tide", "iceberg", "living"].includes(island.themeId) ? { allowMixedChallengePairs: true } : {})
  };
}

export function getIslandCreatureIds(themeId) {
  return [...(islandCreatures[themeId] || [])];
}

export function getOutOfPlaceCreatureIds(themeId) {
  const own = new Set([
    ...(islandCreatures[themeId] || []), ...getIslandOwnCreatureIds(themeId),
    ...Object.values(sectorExtraCreatures[themeId] || {}).flat()
  ]);
  const dinosaurIds = Object.values(dinosaurExploration.sectorCompositions)
    .flat(2)
    .map(entry => entry.id);
  const otherIds = Object.entries(islandCreatures)
    .filter(([id]) => id !== themeId)
    .flatMap(([, ids]) => ids);

  return [...new Set([...otherIds, ...dinosaurIds])].filter(id => !own.has(id));
}

// Estas fichas já tinham origem antes de entrar no elenco vulcânico.
const existingOriginByCreatureId = new Map([
  ["soldado-mecanico", "cyclopean-ruins"],
  ["ganchador", "ship-graveyard"],
  ["tabrachi-campeao", "mangrove"],
  ["afogado", "abandoned-ship"],
  ["gnoll-filibusteiro", "ship-graveyard"],
  // Saíram do elenco quando os guardiões ganharam versões próprias.
  ["fantasma", "mist"],
  ["amalgama-esqueleto", "ship-graveyard"],
  // Já tinham origem antes de entrar no elenco da Flutuante
  ["serpe", "cyclopean-ruins"],
  ["hipogrifo", "sacred"],
  // Já tinham origem antes de entrar no elenco da Tempestades
  ["tengu-bandoleiro", "pirate-held"],
  ["imediato", "pirate-held"],
  // Saíram dos setores na revisão dos guardiões (29/11)
  ["cavaleiro-desonrado", "shipwrecked"],
  ["duplo", "mist"],
  ["necromante", "mist"],
  ["mimico", "ship-graveyard"],
  ["gnoll-cacador-de-cabecas", "ship-graveyard"],
  ["lula-gigante", "sea-caves"],
  ["homem-piranha-capitao", "sea-caves"],
  ["protetor", "sacred"],
  ["eiradaan-guardiao", "sacred"]
]);

function findCreatureOriginThemeId(creatureId) {
  return existingOriginByCreatureId.get(creatureId) ??
    Object.keys(islandCreatures).find(themeId => islandCreatures[themeId].includes(creatureId));
}

// A origem serve à caçada de um alvo fora do lugar.
export function getCreatureOriginIds(creatureId) {
  const themeId = findCreatureOriginThemeId(creatureId);
  if (themeId) return getIslandCreatureIds(themeId);
  const dinosaurIds = [...new Set(Object.values(dinosaurExploration.sectorCompositions)
    .flat(2)
    .map(entry => entry.id))];
  return dinosaurIds.includes(creatureId) ? dinosaurIds : [];
}

export function getCreatureOriginThemeId(creatureId) {
  return findCreatureOriginThemeId(creatureId) ??
    (getCreatureOriginIds(creatureId).length ? "dinosaurs" : null);
}
