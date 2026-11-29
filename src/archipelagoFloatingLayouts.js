// Plantas da Ilha Flutuante, derivadas dos esboços da prévia aprovada (7 colunas × 4 linhas) e ampliadas
// para a grade de 20 × 14.
// Legenda das letras da prévia:
//   p = acesso do grupo, e = área inicial inimiga, m = marco, . = pedra (floor),
//   a = vazio (pit, convertido em abismo pela Flutuante), b = ponte (deck),
//   v = vento (wind), h = elevação (advantage), s = inclinação (slope),
//   r = pedra molhada (wet), c = cascata (current), t = raiz grossa (tree),
//   d = raízes (difficult), o = obstáculo (obstacle).
function floatingLayout(landmark, effect, [x, y], [partyX, partyY], [minX, minY, maxX, maxY], zones) {
  return {
    landmark: { name: landmark, effect, x, y },
    partyPositions: [[partyX, partyY], [partyX + 1, partyY], [partyX, partyY + 1], [partyX + 1, partyY + 1]],
    enemyArea: { minX, minY, maxX, maxY },
    keepFootprintsInEnemyArea: true,
    zones: zones.map(([tile, x, y, width, height, label]) => ({ tile, x, y, width, height, ...(label ? { label } : {}) }))
  };
}

export const floatingTaskLayouts = {
  "Recuperar a âncora": floatingLayout(
    "Âncora presa",
    "A âncora da expedição anterior ficou presa entre as raízes, na borda da ilhota. Gaste duas ações padrão adjacente a ela para soltá-la e vença o encontro.",
    [7, 8], [1, 1], [15, 0, 19, 13],
    [
      ["pit", 0, 7, 3, 4], ["pit", 0, 11, 9, 3],
      ["wind", 9, 3, 3, 4], ["wind", 12, 7, 3, 4]
    ]
  ),
  "Defender a chegada": floatingLayout(
    "Amarra de desembarque",
    "Defenda a amarra do bote: vença o encontro sem deixar um inimigo adjacente à amarra no fim de uma rodada.",
    [7, 4], [7, 1], [15, 0, 19, 13],
    [
      ["pit", 0, 0, 6, 14], ["pit", 6, 11, 6, 3],
      ["wind", 12, 3, 3, 8]
    ]
  ),
  "Restaurar a passagem": floatingLayout(
    "Viga oeste",
    "Gaste uma ação padrão adjacente a cada uma das duas vigas para prender o cabo de travessia e vença o encontro.",
    [4, 5], [1, 1], [17, 0, 19, 13],
    [
      ["pit", 6, 0, 9, 3], ["pit", 3, 7, 12, 4], ["pit", 6, 11, 6, 3],
      ["deck", 6, 3, 9, 4, "Ponte quebrada"],
      ["mechanism", 16, 5, 1, 1, "Viga leste"]
    ]
  ),
  "Tomar a cabeceira": floatingLayout(
    "Cabeceira da ponte",
    "Atravesse o trecho estreito e vença o encontro na pedra maior, onde está o marco.",
    [16, 5], [1, 1], [17, 0, 19, 13],
    [
      ["pit", 6, 0, 6, 3], ["pit", 6, 7, 6, 7],
      ["deck", 6, 3, 9, 4, "Ponte estreita"]
    ]
  ),
  "Cruzar pela saliência": floatingLayout(
    "Marco do mirante",
    "Vença o encontro e alcance o marco do outro lado da saliência.",
    [18, 5], [1, 4], [15, 7, 19, 13],
    [
      ["pit", 0, 0, 20, 3], ["pit", 0, 11, 9, 3],
      ["wind", 6, 3, 9, 4], ["wind", 12, 7, 3, 4]
    ]
  ),
  "Liberar o mirante": floatingLayout(
    "Marco dos ninhos",
    "Suba pela encosta e vença o encontro no alto da rocha, onde está o marco.",
    [16, 5], [1, 4], [17, 0, 19, 13],
    [
      ["pit", 0, 0, 12, 3], ["pit", 0, 11, 6, 3],
      ["slope", 9, 3, 3, 8],
      ["advantage", 12, 3, 3, 8], ["advantage", 15, 7, 3, 4]
    ]
  ),
  "Recolher o marco": floatingLayout(
    "Marco caído",
    "Gaste duas ações padrão adjacente ao marco de rota para içá-lo e vença o encontro.",
    [4, 8], [1, 1], [15, 0, 19, 13],
    [
      ["pit", 0, 11, 12, 3],
      ["current", 9, 0, 6, 7],
      ["wet", 6, 3, 3, 4], ["wet", 6, 7, 6, 4]
    ]
  ),
  "Tomar a plataforma molhada": floatingLayout(
    "Marco da cascata",
    "Vença o encontro e firme a rota no marco por trás da queda-d’água.",
    [16, 5], [1, 4], [17, 0, 19, 13],
    [
      ["pit", 0, 0, 6, 3], ["pit", 0, 11, 6, 3],
      ["current", 9, 0, 6, 3], ["current", 9, 11, 6, 3],
      ["wet", 6, 3, 9, 8]
    ]
  ),
  "Travar as pás": floatingLayout(
    "Freio do rotor",
    "Gaste duas ações padrão adjacente ao freio do rotor para travar as pás e vença o encontro.",
    [10, 5], [1, 1], [15, 0, 19, 13],
    [
      ["pit", 0, 11, 12, 3],
      ["wind", 9, 0, 3, 3], ["wind", 6, 3, 3, 4], ["wind", 12, 3, 3, 4], ["wind", 9, 7, 3, 4]
    ]
  ),
  "Conquistar o moinho": floatingLayout(
    "Plataforma do rotor",
    "Vença o encontro no alto da plataforma do moinho para desligar a proteção.",
    [16, 5], [1, 1], [17, 0, 19, 13],
    [
      ["pit", 0, 11, 12, 3],
      ["wind", 9, 0, 6, 3], ["wind", 9, 3, 3, 8],
      ["advantage", 12, 3, 3, 8], ["advantage", 15, 7, 3, 4]
    ]
  ),
  "Soltar o contrapeso": floatingLayout(
    "Trava do contrapeso",
    "Gaste duas ações padrão adjacente à trava para soltar o contrapeso e vença o encontro.",
    [10, 5], [1, 1], [15, 0, 19, 10],
    [
      ["pit", 6, 0, 3, 3], ["pit", 12, 0, 3, 3], ["pit", 6, 7, 3, 4],
      ["pit", 0, 11, 9, 3], ["pit", 12, 11, 6, 3],
      ["wind", 6, 3, 3, 4]
    ]
  ),
  "Tomar a pedra maior": floatingLayout(
    "Contrapeso de órbita",
    "Salte entre as pedras e vença o encontro sobre a maior delas, onde está o marco.",
    [13, 5], [1, 1], [15, 0, 19, 10],
    [
      ["pit", 6, 0, 3, 7], ["pit", 6, 11, 3, 3], ["pit", 12, 11, 6, 3],
      ["wind", 6, 7, 3, 4]
    ]
  ),
  "Separar a raiz encantada": floatingLayout(
    "Raiz encantada",
    "Gaste duas ações padrão adjacente à raiz brilhante para cortá-la e vença o encontro.",
    [10, 5], [1, 1], [15, 0, 19, 13],
    [
      ["pit", 6, 0, 3, 3], ["pit", 6, 11, 3, 3],
      ["tree", 9, 0, 3, 3], ["tree", 3, 7, 3, 4],
      ["difficult", 6, 3, 3, 8], ["difficult", 12, 3, 3, 8]
    ]
  ),
  "Disputar o pedestal": floatingLayout(
    "Pedestal das raízes",
    "Vença o encontro entre as raízes expostas e libere o pedestal.",
    [13, 5], [1, 1], [15, 0, 19, 13],
    [
      ["pit", 6, 0, 3, 3], ["pit", 6, 11, 3, 3],
      ["tree", 12, 0, 3, 3], ["tree", 12, 7, 3, 4],
      ["difficult", 6, 3, 6, 8]
    ]
  ),
  "Desviar o feixe": floatingLayout(
    "Base do farol",
    "Gaste duas ações padrão adjacente à base do farol para girá-la e vença o encontro.",
    [13, 5], [1, 4], [15, 0, 19, 13],
    [
      ["pit", 0, 0, 6, 3], ["pit", 0, 11, 9, 3],
      ["wind", 9, 3, 3, 8]
    ]
  ),
  "Tomar o farol": floatingLayout(
    "Plataforma da lente",
    "Suba pela inclinação e vença o encontro na plataforma da lente, onde está o marco.",
    [16, 5], [1, 4], [17, 0, 19, 13],
    [
      ["pit", 0, 0, 6, 3], ["pit", 0, 11, 6, 3],
      ["slope", 9, 3, 3, 8],
      ["advantage", 12, 0, 6, 3], ["advantage", 12, 3, 3, 8], ["advantage", 15, 7, 3, 4]
    ]
  )
};
