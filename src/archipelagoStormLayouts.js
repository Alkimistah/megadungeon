// Plantas da Ilha de Tempestades Eternas, derivadas dos esboços da prévia aprovada (7 colunas × 4 linhas)
// e ampliadas para a grade de 20 × 14.
// Legenda das letras da prévia:
//   p = acesso do grupo, e = área inicial inimiga, m = marco, . = pedra (floor),
//   w = pedra encharcada (wet), r = água rasa (water), c = enxurrada (current),
//   v = vento (wind), k = chuva grossa (concealment),
//   x = paredão (wall), h = elevação (advantage), s = inclinação (slope),
//   b = plataforma (deck), o = obstáculo (obstacle).
function stormLayout(landmark, effect, [x, y], [partyX, partyY], [minX, minY, maxX, maxY], zones) {
  return {
    landmark: { name: landmark, effect, x, y },
    partyPositions: [[partyX, partyY], [partyX + 1, partyY], [partyX, partyY + 1], [partyX + 1, partyY + 1]],
    enemyArea: { minX, minY, maxX, maxY },
    keepFootprintsInEnemyArea: true,
    zones: zones.map(([tile, x, y, width, height, label]) => ({ tile, x, y, width, height, ...(label ? { label } : {}) }))
  };
}

export const stormTaskLayouts = {
  "Garantir o desembarque": stormLayout(
    "Cabo do desembarque",
    "Defenda o cabo que liga o barco à praia: vença o encontro sem deixar um inimigo adjacente ao cabo no fim de uma rodada.",
    [7, 8], [6, 4], [15, 3, 19, 13],
    [
      ["water", 0, 0, 20, 3],
      ["current", 0, 3, 6, 4], ["current", 9, 3, 3, 4],
      ["wet", 3, 7, 3, 4],
      ["obstacle", 12, 7, 3, 7]
    ]
  ),
  "Recuperar a boia de sinal": stormLayout(
    "Boia de sinal",
    "A boia de sinal da expedição ficou presa entre os mastros quebrados. Gaste duas ações padrão adjacente a ela para soltá-la e vença o encontro.",
    [10, 8], [1, 4], [15, 3, 19, 13],
    [
      ["water", 0, 0, 20, 3],
      ["current", 6, 3, 6, 4],
      ["obstacle", 3, 7, 3, 4], ["obstacle", 12, 7, 3, 4], ["obstacle", 6, 11, 3, 3]
    ]
  ),
  "Abrir a garganta": stormLayout(
    "Passagem da garganta",
    "A patrulha guarda o trecho que afunila o vento. O vento forte varre o corredor entre as paredes. Vença o encontro e tome a passagem, onde está o marco.",
    [16, 8], [1, 4], [17, 3, 19, 10],
    [
      ["wall", 0, 0, 20, 3], ["wall", 0, 11, 20, 3],
      ["wind", 6, 3, 9, 8]
    ]
  ),
  "Cruzar pela parede": stormLayout(
    "Apoio da saída",
    "Os apoios na parede são o único caminho fora do vento. Vença o encontro e alcance o marco do outro lado da garganta.",
    [18, 4], [1, 4], [15, 7, 19, 13],
    [
      ["wall", 0, 0, 20, 3], ["wall", 0, 11, 12, 3],
      ["wind", 6, 3, 6, 8]
    ]
  ),
  "Segurar a passagem rasa": stormLayout(
    "Marco da passagem rasa",
    "A enxurrada cerca os bancos de terra, e a correnteza arrasta quem entra nela. Vença o encontro e alcance a saída da várzea.",
    [18, 8], [1, 1], [15, 0, 19, 13],
    [
      ["current", 6, 0, 6, 14],
      ["wet", 12, 7, 3, 4]
    ]
  ),
  "Localizar os marcos submersos": stormLayout(
    "Marco oeste",
    "Dois marcos de pedra apontam a rota pela várzea, meio cobertos pela água. Gaste uma ação padrão adjacente a cada um para limpá-los e vença o encontro.",
    [4, 5], [1, 1], [17, 0, 19, 13],
    [
      ["water", 6, 0, 3, 14], ["water", 12, 0, 3, 14],
      ["current", 9, 0, 3, 14],
      ["mechanism", 16, 8, 1, 1, "Marco leste"]
    ]
  ),
  "Tomar o mirante": stormLayout(
    "Plataforma do mirante",
    "A chuva grossa esconde criaturas entre as pedras e dá camuflagem leve. Suba a encosta e vença o encontro na plataforma de observação.",
    [16, 5], [1, 1], [15, 0, 19, 13],
    [
      ["concealment", 6, 0, 6, 7],
      ["wind", 12, 0, 3, 2],
      ["slope", 12, 3, 3, 4], ["slope", 9, 7, 3, 4],
      ["advantage", 12, 7, 6, 4],
      ["obstacle", 3, 11, 3, 3]
    ]
  ),
  "Recuperar o sinalizador": stormLayout(
    "Sinalizador da cornija",
    "O sinalizador ficou preso numa cornija batida pelo vento. Gaste duas ações padrão adjacente a ele para içá-lo e vença o encontro.",
    [13, 5], [1, 1], [15, 0, 19, 13],
    [
      ["wind", 9, 0, 6, 3], ["wind", 9, 3, 3, 4],
      ["concealment", 6, 3, 3, 8],
      ["obstacle", 3, 11, 3, 3]
    ]
  ),
  "Tomar a plataforma de cobre": stormLayout(
    "Base das agulhas",
    "As criaturas defendem a base das agulhas, no vento forte. Vença o encontro sobre a plataforma para cortar uma proteção do guardião.",
    [16, 5], [1, 1], [17, 0, 19, 13],
    [
      ["wind", 9, 0, 3, 3], ["wind", 6, 3, 6, 4], ["wind", 6, 7, 3, 4],
      ["wet", 12, 3, 3, 8],
      ["obstacle", 12, 0, 3, 3], ["obstacle", 9, 11, 3, 3]
    ]
  ),
  "Abrir a caixa de ligação": stormLayout(
    "Caixa de ligação",
    "A caixa de ligação leva a carga das agulhas até o guardião. Gaste duas ações padrão adjacente a ela para remover o conector e vença o encontro.",
    [10, 5], [1, 1], [15, 0, 19, 13],
    [
      ["obstacle", 6, 0, 3, 3], ["obstacle", 3, 7, 3, 4],
      ["wet", 6, 3, 3, 4], ["wet", 12, 3, 3, 4],
      ["wind", 9, 7, 3, 4], ["wind", 6, 11, 6, 3]
    ]
  ),
  "Conquistar a comporta": stormLayout(
    "Alavanca da comporta",
    "A guarda mantém a alavanca fora de alcance, na plataforma entre dois canais. Vença o encontro na plataforma para soltar a proteção que ela alimenta.",
    [16, 5], [1, 1], [15, 0, 19, 6],
    [
      ["current", 6, 0, 6, 3], ["current", 6, 7, 6, 7],
      ["deck", 6, 3, 9, 4, "Plataforma da comporta"],
      ["wall", 15, 7, 3, 4]
    ]
  ),
  "Aliviar a pressão na comporta": stormLayout(
    "Alavanca de desvio",
    "A comporta está a ponto de estourar. Gaste duas ações padrão adjacente à alavanca de desvio para abri-la e vença o encontro.",
    [4, 5], [1, 1], [15, 0, 19, 13],
    [
      ["current", 9, 0, 6, 7], ["current", 9, 11, 6, 3],
      ["deck", 6, 7, 9, 4, "Plataforma da comporta"]
    ]
  ),
  "Tomar o altar do trovão": stormLayout(
    "Altar do trovão",
    "Criaturas se abrigam entre os sinos. Suba ao altar e vença o encontro para interromper a ressonância ligada ao Centro.",
    [16, 5], [1, 4], [17, 0, 19, 13],
    [
      ["wall", 0, 0, 3, 3], ["wall", 0, 11, 3, 3],
      ["obstacle", 6, 0, 3, 3], ["obstacle", 6, 11, 3, 3],
      ["wind", 6, 3, 6, 8],
      ["advantage", 12, 3, 3, 4], ["advantage", 12, 7, 6, 4]
    ]
  ),
  "Retirar o badalo": stormLayout(
    "Sino maior",
    "O badalo do sino maior ressoa a cada rajada e sustenta o guardião. Gaste duas ações padrão adjacente ao sino para soltar o badalo e vença o encontro.",
    [10, 5], [1, 4], [15, 0, 19, 13],
    [
      ["wall", 0, 0, 3, 3], ["wall", 0, 11, 3, 3],
      ["obstacle", 12, 0, 3, 3], ["obstacle", 12, 11, 3, 3],
      ["wind", 6, 7, 6, 4]
    ]
  ),
  "Conquistar o farol da tormenta": stormLayout(
    "Lente do farol",
    "A guarda resiste na plataforma do farol, exposta ao vento. Suba pela escada e vença o encontro na plataforma, onde está a lente.",
    [16, 5], [1, 1], [17, 0, 19, 13],
    [
      ["wind", 12, 0, 6, 3], ["wind", 12, 3, 3, 4],
      ["slope", 6, 3, 3, 8],
      ["advantage", 9, 7, 9, 4],
      ["wet", 9, 11, 3, 3]
    ]
  ),
  "Reorientar a lente": stormLayout(
    "Lente alinhada",
    "A lente do farol aponta o feixe para o Centro. Gaste duas ações padrão adjacente a ela para travá-la fora do alinhamento e vença o encontro.",
    [10, 5], [1, 1], [15, 0, 19, 13],
    [
      ["wind", 9, 0, 3, 3], ["wind", 6, 3, 3, 4],
      ["wet", 6, 7, 3, 4],
      ["advantage", 12, 7, 6, 4]
    ]
  )
};
