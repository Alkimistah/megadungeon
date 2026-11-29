// Plantas da Ilha Elemental, derivadas dos esboços da prévia aprovada (7 colunas × 4 linhas) e ampliadas
// para a grade de 20 × 14.
// Legenda das letras da prévia:
//   p = acesso do grupo, e = área inicial inimiga, m = marco, . = chão firme (floor),
//   d = terreno difícil (difficult), r = rocha (obstacle), x = paredão (wall),
//   a = elevação (advantage), s = inclinação (slope), b = ponte de basalto (bridge),
//   w = água rasa (water), f = água funda (deep-water), l = lava (lava),
//   i = gelo (ice), v = vento forte (wind), k = fumaça (concealment).
function elementalLayout(landmark, effect, [x, y], [partyX, partyY], [minX, minY, maxX, maxY], zones) {
  return {
    landmark: { name: landmark, effect, x, y },
    partyPositions: [[partyX, partyY], [partyX + 1, partyY], [partyX, partyY + 1], [partyX + 1, partyY + 1]],
    enemyArea: { minX, minY, maxX, maxY },
    keepFootprintsInEnemyArea: true,
    zones: zones.map(([tile, x, y, width, height, label]) => ({ tile, x, y, width, height, ...(label ? { label } : {}) }))
  };
}

// Rosa dos Elementos: vento ao norte, gelo a oeste, lava a leste, água rasa/pedra ao sul e pedestal elevado no meio.
const arenaZones = [
  ["ice", 0, 3, 6, 8, "Gelo a oeste"],
  ["advantage", 6, 3, 3, 8, "Elevação central"],
  ["advantage", 9, 3, 3, 8],
  ["lava", 12, 3, 6, 8, "Lava a leste"],
  ["water", 0, 11, 6, 3, "Água rasa ao sul"],
  ["difficult", 6, 11, 6, 3, "Pedra solta ao sul"],
  ["obstacle", 12, 11, 3, 3, "Rocha ao sul"],
  ["wind", 3, 0, 15, 3, "Vento forte ao norte"]
];

export const elementalLayouts = {
  center: elementalLayout(
    "Pedestal do fragmento",
    "O fragmento flutua sobre um pedestal elevado no meio da Rosa dos Elementos.",
    [10, 5], [1, 1], [18, 0, 19, 13], arenaZones
  ),
  byTask: {
    "Achar o abrigo de gelo": elementalLayout(
      "Abrigo de gelo",
      "Vença o encontro e alcance o abrigo de gelo, onde está o marco.",
      [16, 5], [1, 1], [15, 0, 19, 13],
      [
        ["difficult", 6, 0, 6, 3], ["difficult", 15, 0, 3, 3],
        ["difficult", 3, 3, 6, 4], ["difficult", 0, 7, 6, 4],
        ["difficult", 12, 7, 6, 4], ["difficult", 6, 11, 6, 3],
        ["wind", 12, 0, 3, 3], ["wind", 9, 3, 6, 4], ["wind", 9, 7, 3, 4]
      ]
    ),
    "Quebrar o pilar de geada": elementalLayout(
      "Pilar de geada",
      "Gaste duas ações padrão adjacente ao pilar para quebrá-lo e vença o encontro.",
      [10, 5], [1, 1], [15, 0, 19, 13],
      [
        ["ice", 6, 0, 6, 3], ["ice", 6, 3, 3, 4], ["ice", 12, 3, 3, 4], ["ice", 6, 7, 6, 4],
        ["difficult", 15, 0, 3, 3], ["difficult", 3, 7, 3, 4],
        ["difficult", 0, 11, 6, 3], ["difficult", 12, 11, 6, 3]
      ]
    ),
    "Firmar as estacas": elementalLayout(
      "Estaca oeste",
      "Gaste uma ação padrão adjacente a cada uma das duas estacas para firmar a corda de travessia.",
      [7, 5], [1, 1], [15, 0, 19, 13],
      [
        ["obstacle", 0, 11, 3, 3], ["obstacle", 15, 11, 3, 3],
        ["wind", 3, 0, 15, 3], ["wind", 3, 7, 12, 4],
        ["mechanism", 13, 5, 1, 1, "Estaca leste"]
      ]
    ),
    "Calar a harpa de vento": elementalLayout(
      "Harpa de vento",
      "Gaste duas ações padrão adjacente à harpa para entupir os furos e vença o encontro.",
      [10, 5], [1, 1], [15, 0, 19, 13],
      [
        ["obstacle", 6, 0, 3, 3], ["obstacle", 12, 0, 3, 3],
        ["obstacle", 3, 7, 3, 4], ["obstacle", 9, 7, 3, 4],
        ["wind", 15, 0, 3, 3], ["wind", 6, 3, 3, 4], ["wind", 12, 3, 3, 4], ["wind", 6, 11, 9, 3]
      ]
    ),
    "Atravessar a chuva de brasas": elementalLayout(
      "Marco da chuva de brasas",
      "Vença o encontro e alcance o marco do outro lado, sob a fumaça.",
      [16, 5], [1, 1], [15, 0, 19, 13],
      [
        ["difficult", 3, 7, 3, 4], ["difficult", 12, 7, 6, 4], ["difficult", 6, 11, 9, 3],
        ["concealment", 6, 0, 9, 3], ["concealment", 6, 3, 9, 4], ["concealment", 6, 7, 6, 4]
      ]
    ),
    "Abrir o aceiro": elementalLayout(
      "Linha do aceiro",
      "Gaste duas ações padrão adjacente ao marco para abrir o aceiro e vença o encontro.",
      [7, 5], [1, 1], [15, 0, 19, 13],
      [
        ["difficult", 12, 0, 3, 3], ["lava", 0, 11, 12, 3],
        ["concealment", 12, 3, 6, 4], ["concealment", 3, 7, 12, 4]
      ]
    ),
    "Subir a onda congelada": elementalLayout(
      "Crista da onda congelada",
      "Suba pela inclinação de gelo e vença o encontro no alto, onde está o marco.",
      [16, 5], [1, 1], [15, 0, 19, 13],
      [
        ["slope", 6, 0, 6, 11],
        ["advantage", 12, 0, 6, 3], ["advantage", 12, 3, 3, 4], ["advantage", 12, 7, 6, 4],
        ["ice", 0, 7, 6, 4], ["ice", 0, 11, 12, 3]
      ]
    ),
    "Libertar o barco preso": elementalLayout(
      "Casco do barco preso",
      "Gaste duas ações padrão adjacente ao casco para soltá-lo e vença o encontro.",
      [10, 5], [1, 1], [15, 0, 19, 13],
      [
        ["ice", 6, 0, 9, 3], ["ice", 0, 3, 18, 4], ["ice", 3, 7, 12, 4], ["ice", 6, 11, 9, 3],
        ["deep-water", 0, 7, 3, 4], ["deep-water", 0, 11, 6, 3]
      ]
    ),
    "Atravessar a ponte de basalto": elementalLayout(
      "Margem da caldeira",
      "Vença o encontro sobre a ponte de basalto e alcance o marco do outro lado.",
      [16, 5], [1, 1], [15, 0, 19, 13],
      [
        ["lava", 6, 0, 9, 3], ["bridge", 6, 3, 9, 4, "Ponte de basalto"],
        ["lava", 6, 7, 9, 7], ["obstacle", 0, 11, 3, 3]
      ]
    ),
    "Abafar o braseiro": elementalLayout(
      "Braseiro do fragmento",
      "Gaste duas ações padrão adjacente ao braseiro para abafá-lo e vença o encontro.",
      [10, 5], [1, 1], [15, 7, 19, 13],
      [
        ["obstacle", 6, 0, 3, 3], ["obstacle", 6, 7, 3, 4],
        ["lava", 0, 3, 3, 4], ["lava", 15, 3, 3, 4], ["lava", 0, 7, 3, 4],
        ["lava", 0, 11, 6, 3], ["lava", 12, 11, 3, 3]
      ]
    ),
    "Escalar a morena": elementalLayout(
      "Alto da morena",
      "Suba pela inclinação e vença o encontro no alto, onde está o marco.",
      [16, 5], [1, 1], [15, 0, 19, 13],
      [
        ["slope", 6, 0, 6, 11],
        ["obstacle", 12, 0, 3, 3], ["obstacle", 12, 7, 3, 4],
        ["advantage", 15, 0, 3, 3], ["advantage", 12, 3, 3, 4],
        ["advantage", 15, 7, 3, 4], ["advantage", 12, 11, 3, 3],
        ["ice", 0, 7, 6, 7]
      ]
    ),
    "Derrubar o dólmen gelado": elementalLayout(
      "Dólmen gelado",
      "Gaste duas ações padrão adjacente ao dólmen para derrubá-lo e vença o encontro.",
      [10, 5], [1, 1], [15, 0, 19, 13],
      [
        ["ice", 6, 0, 3, 3], ["ice", 6, 3, 3, 4], ["ice", 12, 3, 3, 4],
        ["ice", 6, 7, 3, 4], ["ice", 12, 7, 3, 4],
        ["obstacle", 12, 0, 3, 3], ["obstacle", 0, 7, 3, 4], ["obstacle", 6, 11, 3, 3]
      ]
    ),
    "Atravessar o desfiladeiro": elementalLayout(
      "Saída do desfiladeiro",
      "Paredões de basalto formam um corredor estreito. Vença o encontro e alcance o marco na saída.",
      [16, 5], [1, 4], [15, 3, 19, 10],
      [
        ["wall", 0, 0, 20, 3], ["wall", 0, 11, 20, 3],
        ["difficult", 6, 3, 3, 4], ["difficult", 12, 3, 3, 4],
        ["difficult", 3, 7, 3, 4], ["difficult", 9, 7, 3, 4]
      ]
    ),
    "Escorar a passagem": elementalLayout(
      "Esteio oeste",
      "Gaste uma ação padrão adjacente a cada um dos dois esteios para escorá-los e vença o encontro.",
      [7, 5], [1, 4], [15, 3, 19, 13],
      [
        ["wall", 0, 0, 20, 3], ["wall", 0, 11, 6, 3], ["wall", 9, 11, 6, 3],
        ["difficult", 6, 7, 3, 4], ["difficult", 12, 7, 3, 4],
        ["mechanism", 13, 5, 1, 1, "Esteio leste"]
      ]
    ),
    "Saltar as ilhas de pedra": elementalLayout(
      "Ilha do marco",
      "Ilhas de pedra boiam num lago de magma. Vença o encontro sobre as ilhas e alcance o marco.",
      [16, 8], [1, 1], [15, 3, 19, 13],
      [
        ["lava", 6, 0, 6, 3], ["lava", 15, 0, 3, 3],
        ["lava", 0, 3, 3, 4], ["lava", 9, 3, 3, 4],
        ["lava", 0, 7, 6, 4], ["lava", 0, 11, 12, 3]
      ]
    ),
    "Tampar a fumarola": elementalLayout(
      "Fumarola",
      "Gaste duas ações padrão adjacente à fumarola para tampá-la e vença o encontro.",
      [10, 5], [1, 1], [15, 0, 19, 13],
      [
        ["obstacle", 0, 7, 3, 4], ["lava", 6, 11, 3, 3], ["lava", 12, 11, 3, 3],
        ["concealment", 6, 0, 9, 3], ["concealment", 6, 3, 3, 4],
        ["concealment", 12, 3, 3, 4], ["concealment", 6, 7, 9, 4]
      ]
    )
  }
};
