// Plantas da Ilha de Sal e Ossos, derivadas dos esboços da prévia aprovada (7 colunas × 4 linhas) e ampliadas
// para a grade de 20 × 14. Terrenos: floor = sal firme, difficult = crosta/ossada, obstacle = recife e osso grande,
// wall = parede de osso, advantage = elevação, slope = inclinação, bridge = ponte, water/deep-water/current = salmoura.
function saltLayout(landmark, effect, [x, y], [partyX, partyY], [minX, minY, maxX, maxY], zones, enemyTiles) {
  return {
    landmark: { name: landmark, effect, x, y },
    partyPositions: [[partyX, partyY], [partyX + 1, partyY], [partyX, partyY + 1], [partyX + 1, partyY + 1]],
    enemyArea: { minX, minY, maxX, maxY },
    keepFootprintsInEnemyArea: true,
    ...(enemyTiles ? { enemyTiles } : {}),
    zones: zones.map(([tile, x, y, width, height, label]) => ({ tile, x, y, width, height, ...(label ? { label } : {}) }))
  };
}

// Gaiola das Costelas: lagoa funda de 9 × 11 (cabe uma peça Colossal 6 × 6), esterno em ilhota e bancos de sal.
const arenaZones = [
  ["deep-water", 9, 3, 9, 11, "Lagoa de salmoura"], ["deep-water", 6, 7, 3, 7],
  ["difficult", 3, 3, 6, 4, "Banco de sal"], ["difficult", 3, 7, 3, 4, "Banco de sal"],
  ["floor", 8, 7, 2, 1, "Banco de sal"], ["floor", 10, 7, 2, 2], ["obstacle", 6, 0, 3, 3], ["wall", 9, 0, 3, 3],
  ["obstacle", 12, 0, 3, 3], ["obstacle", 15, 3, 3, 3], ["obstacle", 15, 13, 3, 1], ["wall", 0, 11, 3, 3]
];

export const saltAndBonesLayouts = {
  center: saltLayout("Esterno do colosso", "O fragmento brilha cravado no esterno, numa ilhota de osso no meio da lagoa.", [10, 8], [1, 1], [12, 0, 19, 13], arenaZones, ["floor","difficult"]),
  byGuardian: {
    "pliorex-abissal": saltLayout("Esterno do colosso", "O fragmento brilha cravado no esterno, numa ilhota de osso no meio da lagoa.", [10, 8], [1, 1], [12, 0, 19, 13], arenaZones, ["water"])
  },
  byTask: {
    "Varar o bote no recife": saltLayout("Canal livre", "Encoste o bote neste canal e não deixe um inimigo adjacente a ele no fim de uma rodada.", [7, 4], [7, 1], [12, 0, 19, 13], [
      ["deep-water", 0, 0, 6, 3], ["obstacle", 12, 0, 3, 3], ["obstacle", 15, 0, 3, 3], ["deep-water", 0, 3, 3, 4],
      ["current", 3, 3, 3, 4, "Correnteza"], ["obstacle", 12, 3, 3, 4], ["deep-water", 0, 7, 6, 4],
      ["obstacle", 6, 7, 6, 4], ["obstacle", 15, 7, 3, 4], ["deep-water", 0, 11, 6, 3], ["obstacle", 12, 11, 3, 3],
      ["water", 15, 0, 5, 14, "Poço de salmoura"], ["water", 12, 7, 3, 4]
    ], ["water"]),
    "Cortar entre as costelas": saltLayout("Fim do corredor", "A praia no fim do corredor de costelas. Alcance-a depois de vencer o encontro.", [18, 4], [1, 4], [15, 7, 19, 13], [
      ["obstacle", 0, 0, 3, 3], ["obstacle", 6, 0, 3, 3], ["obstacle", 12, 0, 3, 3], ["obstacle", 18, 0, 2, 3],
      ["obstacle", 0, 7, 3, 4], ["obstacle", 6, 7, 3, 4], ["obstacle", 12, 7, 3, 4], ["water", 0, 11, 15, 3]
    ]),
    "Atravessar a salina": saltLayout("Borda da salina", "O outro lado da crosta branca. Alcance-o depois de vencer o encontro.", [16, 4], [1, 1], [15, 0, 19, 13], [
      ["difficult", 6, 0, 6, 3], ["difficult", 6, 3, 6, 4], ["difficult", 3, 7, 6, 4], ["difficult", 12, 7, 6, 4],
      ["difficult", 6, 11, 6, 3]
    ]),
    "Soltar o salineiro": saltLayout("Salineiro preso", "Gaste duas ações padrão adjacente ao salineiro para soltá-lo da crosta rompida.", [10, 5], [1, 1], [15, 0, 19, 13], [
      ["difficult", 12, 0, 3, 3], ["difficult", 6, 3, 3, 4], ["difficult", 12, 3, 3, 4], ["difficult", 9, 7, 3, 4],
      ["water", 0, 11, 6, 3]
    ]),
    "Espantar os carniceiros": saltLayout("Ponta da carcaça", "O outro extremo da carcaça. Alcance-o depois de espantar os carniceiros.", [16, 12], [1, 1], [15, 3, 19, 13], [
      ["obstacle", 9, 0, 9, 3], ["difficult", 6, 3, 3, 4], ["obstacle", 9, 3, 6, 4], ["advantage", 15, 3, 3, 4],
      ["difficult", 6, 7, 3, 4], ["obstacle", 9, 7, 9, 4], ["water", 0, 11, 9, 3], ["difficult", 9, 11, 6, 3]
    ]),
    "Abrir caminho pelo ventre": saltLayout("Saída do ventre", "A abertura do outro lado da carcaça. Alcance-a depois de vencer o encontro entre as costelas.", [18, 4], [1, 4], [12, 3, 19, 10], [
      ["wall", 0, 0, 20, 3], ["obstacle", 6, 4, 3, 2], ["obstacle", 3, 8, 3, 2], ["obstacle", 9, 8, 3, 2],
      ["wall", 0, 11, 20, 3]
    ]),
    "Subir pela mandíbula": saltLayout("Órbita do crânio", "No alto do crânio, depois da escadaria de dentes. Alcance-a depois de vencer o encontro.", [16, 4], [1, 1], [15, 0, 19, 13], [
      ["slope", 6, 0, 6, 3], ["advantage", 12, 0, 6, 3], ["slope", 6, 3, 6, 4], ["advantage", 12, 3, 3, 4],
      ["slope", 6, 7, 6, 4], ["advantage", 12, 7, 6, 4], ["obstacle", 15, 11, 3, 3]
    ]),
    "Derrubar o farol de ossos": saltLayout("Farol de ossos", "Gaste duas ações padrão adjacente ao farol para derrubá-lo.", [16, 4], [1, 4], [9, 3, 19, 10], [
      ["wall", 0, 0, 20, 3], ["obstacle", 6, 4, 3, 2], ["obstacle", 6, 8, 3, 2], ["obstacle", 12, 8, 3, 2],
      ["wall", 0, 11, 20, 3]
    ]),
    "Derrubar o totem de crânios": saltLayout("Totem de crânios", "Gaste duas ações padrão adjacente ao totem para derrubá-lo.", [13, 5], [1, 1], [15, 0, 19, 13], [
      ["difficult", 6, 0, 3, 3], ["difficult", 12, 0, 3, 3], ["difficult", 3, 3, 3, 4], ["difficult", 9, 3, 3, 4],
      ["difficult", 15, 3, 3, 4], ["difficult", 6, 7, 3, 4], ["difficult", 12, 7, 3, 4]
    ]),
    "Romper o banquete": saltLayout("Mesa do banquete", "O centro do ossuário. Alcance-o depois de vencer o encontro entre as pilhas de ossos roídos.", [16, 4], [1, 1], [15, 0, 19, 13], [
      ["obstacle", 6, 0, 3, 3], ["obstacle", 12, 0, 3, 3], ["difficult", 6, 3, 3, 4], ["difficult", 12, 3, 3, 4],
      ["obstacle", 3, 7, 3, 4], ["obstacle", 9, 7, 3, 4], ["difficult", 6, 11, 3, 3], ["difficult", 12, 11, 3, 3]
    ]),
    "Selar o poço de conserva": saltLayout("Poço de conserva", "Gaste duas ações padrão adjacente ao poço para tampá-lo.", [10, 5], [1, 1], [15, 0, 19, 13], [
      ["water", 9, 0, 6, 3], ["water", 6, 3, 3, 4], ["water", 12, 3, 3, 4], ["water", 9, 7, 6, 4]
    ]),
    "Romper o dique de sal": saltLayout("Ruptura oeste", "Gaste uma ação padrão adjacente a cada um dos dois pontos de ruptura do dique.", [7, 5], [1, 4], [9, 3, 19, 13], [
      ["water", 0, 0, 20, 3], ["difficult", 6, 11, 3, 3], ["difficult", 12, 11, 3, 3],
      ["mechanism", 13, 5, 1, 1, "Ruptura leste"]
    ]),
    "Cruzar a lagoa": saltLayout("Margem oposta", "Atravesse pelos bancos de ossos e alcance a margem oposta depois de vencer o encontro.", [19, 9], [1, 1], [12, 0, 19, 13], [
      ["deep-water", 6, 0, 12, 3], ["difficult", 6, 3, 3, 4], ["difficult", 12, 3, 3, 4], ["deep-water", 15, 3, 3, 4],
      ["deep-water", 0, 7, 12, 4], ["difficult", 12, 7, 3, 4], ["deep-water", 0, 11, 15, 3], ["water", 15, 7, 4, 4],
      ["water", 18, 0, 2, 7], ["water", 15, 11, 5, 3]
    ], ["water"]),
    "Resgatar o náufrago": saltLayout("Mastro do barco", "O mastro do barco afundado, no meio da lagoa. Alcance-o e vença o encontro.", [13, 5], [1, 1], [15, 0, 19, 13], [
      ["water", 6, 0, 3, 3], ["deep-water", 9, 0, 6, 3], ["water", 6, 3, 3, 4], ["deep-water", 9, 3, 3, 4],
      ["deep-water", 15, 3, 3, 4], ["water", 6, 7, 3, 4], ["deep-water", 9, 7, 6, 4], ["water", 6, 11, 9, 3],
      ["water", 12, 7, 3, 4, "Vau raso"], ["water", 15, 7, 5, 7], ["water", 15, 0, 5, 3], ["water", 18, 3, 2, 4]
    ], ["water"]),
    "Atravessar a espinha": saltLayout("Ponta da cauda", "A ponta da espinha. Atravesse a ponte de vértebras e alcance-a depois de vencer o encontro.", [16, 4], [1, 4], [15, 3, 19, 10], [
      ["deep-water", 0, 0, 20, 14, "Água funda"], ["floor", 0, 3, 3, 4], ["floor", 15, 3, 5, 8],
      ["bridge", 3, 4, 12, 2, "Ponte de vértebras"]
    ]),
    "Calar a trompa de osso": saltLayout("Trompa de osso", "Gaste duas ações padrão adjacente à trompa para quebrá-la.", [13, 5], [1, 1], [15, 0, 19, 13], [
      ["obstacle", 9, 0, 3, 3], ["obstacle", 6, 3, 3, 4], ["obstacle", 6, 7, 3, 4], ["obstacle", 12, 7, 3, 4],
      ["water", 0, 11, 6, 3]
    ])
  }
};
