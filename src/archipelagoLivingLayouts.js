// Plantas da Ilha Viva, derivadas dos esboços da prévia aprovada (7 colunas × 4 linhas) e ampliadas
// para a grade de 20 × 14.
// Legenda das letras da prévia:
//   p = acesso do grupo, e = área inicial inimiga, m = marco, . = escama/areia (floor),
//   d = carne viva/crosta rubra (difficult), o = coral (obstacle), x = paredão/parede do estômago (wall),
//   s = rampa de cracas (slope), r = água rasa (water), w = água funda/poça de suco (deep-water),
//   c = correnteza/jato (current), a = fenda (pit).
function livingLayout(landmark, effect, [x, y], [partyX, partyY], [minX, minY, maxX, maxY], zones) {
  return {
    landmark: { name: landmark, effect, x, y },
    partyPositions: [[partyX, partyY], [partyX + 1, partyY], [partyX, partyY + 1], [partyX + 1, partyY + 1]],
    enemyArea: { minX, minY, maxX, maxY },
    keepFootprintsInEnemyArea: true,
    zones: zones.map(([tile, x, y, width, height, label, metadata]) => ({
      tile, x, y, width, height, ...(label ? { label } : {}), ...metadata
    }))
  };
}

// Ventre do Peixe-Recife: paredes nos cantos, poças de suco gástrico, carne viva, cascos engolidos e fragmento no centro.
const arenaZones = [
  ["wall", 0, 0, 3, 3],
  ["wall", 18, 0, 2, 3],
  ["wall", 0, 11, 3, 3],
  ["wall", 18, 11, 2, 3],
  ["deep-water", 6, 0, 6, 3, "Poça de suco gástrico"],
  ["deep-water", 6, 7, 3, 4, "Poça de suco gástrico"],
  ["deep-water", 12, 7, 3, 4, "Poça de suco gástrico"],
  ["deep-water", 9, 11, 3, 3, "Poça de suco gástrico"],
  ["difficult", 3, 0, 3, 3],
  ["difficult", 12, 0, 3, 3],
  ["difficult", 6, 3, 3, 4],
  ["difficult", 12, 3, 3, 4],
  ["difficult", 3, 11, 3, 3],
  ["difficult", 12, 11, 3, 3],
  ["obstacle", 15, 0, 3, 3],
  ["obstacle", 6, 11, 3, 3],
  ["obstacle", 15, 11, 3, 3]
];

export const livingLayouts = {
  center: livingLayout(
    "Fragmento engolido",
    "O fragmento está cravado na parede do estômago, cercado de crosta rubra.",
    [10, 5], [1, 5], [15, 3, 19, 10], arenaZones
  ),
  byTask: {
    "Varar o bote nas escamas": livingLayout(
      "Bote encalhado",
      "Vença o encontro sem deixar um inimigo adjacente ao bote no fim de uma rodada.",
      [7, 4], [6, 1], [15, 0, 19, 13],
      [
        ["deep-water", 0, 0, 6, 14],
        ["obstacle", 12, 3, 3, 4],
        ["obstacle", 6, 11, 3, 3],
        ["difficult", 12, 7, 3, 4]
      ]
    ),
    "Limpar a linha da maré": livingLayout(
      "Monte da maré norte",
      "Gaste uma ação padrão adjacente a cada um dos dois montes e vença o encontro.",
      [10, 1], [1, 1], [15, 0, 19, 13],
      [
        ["water", 0, 3, 3, 8],
        ["water", 0, 11, 6, 3],
        ["difficult", 9, 7, 3, 4],
        ["mechanism", 10, 12, 1, 1, "Monte da maré sul"]
      ]
    ),
    "Atravessar entre os jatos": livingLayout(
      "Margem oposta",
      "Vença o encontro e alcance o marco na margem oposta.",
      [19, 8], [1, 1], [15, 0, 19, 13],
      [
        ["water", 6, 0, 3, 14],
        ["current", 9, 0, 3, 14, "Jato do respiradouro", { terrainType: "water" }],
        ["water", 12, 0, 3, 14]
      ]
    ),
    "Desentupir o respiradouro": livingLayout(
      "Crosta do respiradouro",
      "Gaste duas ações padrão adjacente à crosta para arrancá-la e vença o encontro.",
      [10, 8], [1, 1], [14, 0, 19, 13],
      [
        ["water", 9, 0, 3, 3],
        ["water", 3, 3, 3, 8],
        ["water", 12, 3, 3, 4],
        ["water", 3, 11, 9, 3],
        ["deep-water", 6, 3, 6, 4],
        ["deep-water", 6, 7, 3, 4]
      ]
    ),
    "Libertar os pescadores": livingLayout(
      "Porta da casa de concha",
      "Gaste duas ações padrão adjacente à porta para abri-la e vença o encontro.",
      [13, 5], [1, 1], [14, 0, 19, 13],
      [
        ["obstacle", 6, 0, 2, 3],
        ["obstacle", 12, 0, 2, 3],
        ["obstacle", 6, 3, 2, 3],
        ["obstacle", 3, 7, 2, 3],
        ["obstacle", 12, 7, 2, 3],
        ["obstacle", 6, 11, 2, 3]
      ]
    ),
    "Derrubar o altar rubro": livingLayout(
      "Altar rubro",
      "Gaste duas ações padrão adjacente ao altar para derrubá-lo e vença o encontro.",
      [13, 5], [1, 4], [12, 3, 19, 10],
      [
        ["wall", 0, 0, 3, 3],
        ["wall", 18, 0, 2, 3],
        ["wall", 0, 11, 3, 3],
        ["wall", 18, 11, 2, 3],
        ["difficult", 9, 3, 3, 4],
        ["difficult", 6, 7, 9, 4]
      ]
    ),
    "Atravessar a floresta de coral": livingLayout(
      "Clareira da floresta",
      "Vença o encontro e alcance a clareira.",
      [19, 8], [1, 1], [15, 0, 19, 13],
      [
        ["obstacle", 3, 0, 2, 3],
        ["obstacle", 9, 0, 2, 3],
        ["obstacle", 15, 0, 2, 1],
        ["obstacle", 12, 3, 2, 4],
        ["obstacle", 3, 7, 2, 4],
        ["obstacle", 9, 7, 2, 4],
        ["obstacle", 0, 11, 2, 3],
        ["obstacle", 15, 13, 2, 1],
        ["difficult", 6, 3, 3, 4],
        ["difficult", 15, 7, 3, 4],
        ["difficult", 9, 11, 3, 3]
      ]
    ),
    "Arrancar o coral podre": livingLayout(
      "Mancha de coral podre",
      "Gaste duas ações padrão adjacente à mancha para arrancá-la e vença o encontro.",
      [13, 5], [1, 1], [14, 0, 19, 13],
      [
        ["obstacle", 6, 0, 2, 3],
        ["obstacle", 15, 0, 1, 2],
        ["obstacle", 3, 7, 2, 4],
        ["obstacle", 15, 8, 1, 2],
        ["obstacle", 6, 11, 2, 3],
        ["difficult", 6, 3, 6, 4],
        ["difficult", 6, 7, 6, 4]
      ]
    ),
    "Cauterizar a ferida": livingLayout(
      "Borda da ferida",
      "Gaste duas ações padrão adjacente à borda da ferida para cauterizá-la e vença o encontro.",
      [16, 5], [1, 1], [14, 0, 19, 13],
      [
        ["difficult", 9, 0, 6, 3],
        ["difficult", 6, 3, 9, 8],
        ["difficult", 12, 11, 3, 3]
      ]
    ),
    "Romper o casulo": livingLayout(
      "Casulo rubro",
      "Gaste duas ações padrão adjacente ao casulo para rompê-lo e vença o encontro.",
      [10, 5], [1, 1], [14, 0, 19, 13],
      [
        ["difficult", 6, 0, 3, 3],
        ["difficult", 3, 3, 6, 4],
        ["difficult", 6, 7, 6, 4],
        ["difficult", 9, 11, 3, 3]
      ]
    ),
    "Escalar a barbatana": livingLayout(
      "Alto da barbatana",
      "Escale com Atletismo CD 20 ou suba pela rampa de cracas. Vença o encontro no alto, onde está o marco.",
      [10, 1], [1, 11], [3, 0, 17, 2],
      [
        ["wall", 0, 3, 18, 4],
        ["slope", 18, 3, 2, 4, "Rampa de cracas"],
        ["obstacle", 6, 7, 3, 4],
        ["obstacle", 18, 11, 2, 3]
      ]
    ),
    "Cortar os vermes da barbatana": livingLayout(
      "Ninho de vermes norte",
      "Gaste uma ação padrão adjacente a cada um dos dois ninhos e vença o encontro.",
      [7, 5], [1, 4], [14, 3, 19, 13],
      [
        ["wall", 0, 0, 20, 3],
        ["obstacle", 6, 7, 3, 4],
        ["mechanism", 10, 12, 1, 1, "Ninho de vermes sul"]
      ]
    ),
    "Cruzar a guelra": livingLayout(
      "Saída da guelra",
      "Vença o encontro e alcance o marco do outro lado.",
      [16, 10], [1, 4], [14, 3, 19, 10],
      [
        ["wall", 0, 0, 20, 3],
        ["wall", 0, 11, 20, 3],
        ["current", 6, 3, 9, 8, "Correnteza da guelra", { terrainType: "water" }]
      ]
    ),
    "Desobstruir a guelra": livingLayout(
      "Entulho da guelra",
      "Gaste três ações padrão adjacente ao entulho para soltá-lo e vença o encontro.",
      [10, 8], [1, 4], [13, 3, 19, 13],
      [
        ["wall", 0, 0, 20, 3],
        ["wall", 0, 11, 15, 3],
        ["obstacle", 9, 3, 2, 3],
        ["obstacle", 12, 3, 1, 7],
        ["deep-water", 6, 7, 3, 4]
      ]
    ),
    "Queimar os ovos": livingLayout(
      "Cacho de ovos norte",
      "Gaste uma ação padrão adjacente a cada um dos dois cachos e vença o encontro.",
      [7, 1], [1, 1], [14, 0, 19, 13],
      [
        ["difficult", 12, 0, 3, 3],
        ["difficult", 6, 3, 9, 4],
        ["difficult", 3, 7, 9, 4],
        ["difficult", 12, 11, 3, 3],
        ["mechanism", 10, 12, 1, 1, "Cacho de ovos sul"]
      ]
    ),
    "Fechar a fenda": livingLayout(
      "Borda da fenda",
      "Vença o encontro diante da fenda para selá-la.",
      [12, 5], [1, 1], [14, 0, 19, 13],
      [
        ["pit", 9, 1, 2, 2],
        ["pit", 6, 3, 6, 4],
        ["pit", 6, 7, 3, 7]
      ]
    )
  }
};
