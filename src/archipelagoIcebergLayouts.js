function icebergLayout(landmark, effect, [x, y], [partyX, partyY], [minX, minY, maxX, maxY], zones) {
  return {
    landmark: { name: landmark, effect, x, y },
    partyPositions: [[partyX, partyY], [partyX + 1, partyY], [partyX, partyY + 1], [partyX + 1, partyY + 1]],
    enemyArea: { minX, minY, maxX, maxY },
    keepFootprintsInEnemyArea: true,
    zones: zones.map(([tile, x, y, width, height, label]) => ({ tile, x, y, width, height, ...(label ? { label } : {}) }))
  };
}

const iceFloor = ["ice", 0, 0, 20, 14];

export const icebergLayouts = {
  center: icebergLayout("Esquife de gelo", "O fragmento brilha encravado na tampa do esquife.", [10, 5], [1, 1], [12, 1, 19, 12], [
    iceFloor,
    ["pit", 12, 0, 3, 2, "Fenda ao norte"], ["pit", 6, 11, 5, 3, "Fenda ao sul"],
    ["obstacle", 15, 0, 3, 2], ["obstacle", 0, 11, 3, 3], ["obstacle", 15, 11, 3, 2]
  ]),
  byTask: {
    "Firmar a âncora": icebergLayout("Grampo da âncora", "Vença sem deixar um inimigo adjacente ao grampo no fim de uma rodada.", [7, 5], [6, 1], [15, 0, 19, 13], [
      ["deep-water", 0, 0, 6, 14, "Água gelada"], ["ice", 12, 0, 3, 3], ["ice", 9, 7, 6, 4],
      ["obstacle", 15, 3, 2, 3], ["obstacle", 6, 11, 3, 2]
    ]),
    "Escalar o paredão": icebergLayout("Patamar do paredão", "Suba pela rampa íngreme no canto leste sem teste. Para escalar a face, use Atletismo CD 20. Uma queda de 3 m causa 2d6.", [10, 1], [1, 11], [3, 0, 17, 3], [
      ["ice", 0, 0, 20, 4], ["escarpment", 0, 4, 18, 2], ["steep-slope", 18, 4, 2, 3, "Rampa íngreme"],
      ["ice", 6, 7, 6, 7]
    ]),
    "Cruzar o gelo fino": icebergLayout("Margem oposta", "Atravesse a faixa de gelo fino e alcance a margem após vencer o encontro.", [19, 8], [1, 1], [16, 0, 19, 13], [
      iceFloor, ["frozen-river", 6, 0, 9, 14, "Faixa de gelo fino"], ["deep-water", 9, 3, 3, 4, "Água gelada"],
      ["obstacle", 0, 11, 3, 3]
    ]),
    "Defender o buraco de pesca": icebergLayout("Trenó de pescadores", "Mantenha os inimigos longe do trenó preso à beira do buraco no gelo.", [13, 5], [1, 1], [16, 0, 19, 13], [
      ["ice", 9, 0, 3, 3], ["ice", 3, 3, 6, 8], ["deep-water", 9, 4, 3, 2, "Buraco de pesca"],
      ["obstacle", 0, 11, 3, 3], ["obstacle", 12, 11, 3, 3]
    ]),
    "Romper o cerco": icebergLayout("Clareira", "Passe entre os troncos congelados e vença o encontro na clareira.", [19, 8], [1, 1], [17, 0, 19, 13], [
      ["obstacle", 6, 0, 2, 3], ["obstacle", 12, 0, 2, 6], ["obstacle", 3, 4, 2, 2],
      ["obstacle", 6, 8, 2, 2], ["obstacle", 15, 7, 2, 3], ["obstacle", 3, 11, 2, 3], ["obstacle", 9, 11, 2, 2]
    ]),
    "Libertar o explorador": icebergLayout("Explorador preso", "Gaste duas ações padrão adjacente ao explorador para soltá-lo do tronco congelado.", [10, 5], [1, 1], [16, 0, 19, 13], [
      ["obstacle", 3, 0, 5, 2], ["obstacle", 12, 0, 2, 3], ["obstacle", 6, 4, 3, 2],
      ["obstacle", 15, 3, 1, 3], ["obstacle", 3, 7, 2, 3], ["obstacle", 12, 7, 2, 3], ["obstacle", 6, 11, 2, 3]
    ]),
    "Apagar a forja": icebergLayout("Forja de gelo eterno", "Gaste três ações padrão adjacente à forja para apagá-la.", [13, 5], [1, 1], [16, 0, 19, 13], [
      ["obstacle", 12, 0, 3, 3], ["obstacle", 6, 3, 3, 4], ["obstacle", 6, 8, 5, 3], ["obstacle", 12, 11, 3, 3]
    ]),
    "Cruzar o desfiladeiro": icebergLayout("Cabeceira da torre", "Atravesse pela ponte de gelo sem teste ou salte 3 m com Atletismo CD 10 após correr 6 m. A saliência fica 3 m abaixo e uma queda causa 2d6.", [16, 5], [1, 1], [15, 0, 19, 13], [
      ["pit", 8, 0, 2, 14, "Desfiladeiro"], ["bridge", 7, 5, 4, 1, "Ponte de gelo"]
    ]),
    "Derrubar o totem": icebergLayout("Totem de chifres", "Gaste duas ações padrão adjacente ao totem para derrubá-lo.", [13, 5], [1, 1], [12, 0, 19, 11], [
      ["difficult", 9, 0, 3, 3, "Neve funda"], ["difficult", 6, 3, 3, 4, "Neve funda"],
      ["difficult", 3, 7, 3, 4, "Neve funda"], ["difficult", 6, 11, 3, 3, "Neve funda"]
    ]),
    "Romper o círculo de tendas": icebergLayout("Fogueira da Manada", "Passe entre as tendas de pele e vença o encontro no centro do acampamento.", [13, 8], [1, 1], [9, 3, 17, 10], [
      ["obstacle", 9, 0, 2, 3], ["obstacle", 15, 0, 2, 3], ["obstacle", 6, 4, 2, 6],
      ["obstacle", 18, 4, 2, 6], ["obstacle", 9, 11, 2, 3], ["obstacle", 15, 11, 2, 3]
    ]),
    "Retirar a oferenda": icebergLayout("Oferenda", "Vença os caçadores que guardam a presa e retire a oferenda do altar.", [16, 5], [1, 1], [16, 0, 19, 13], [
      ["ice", 9, 0, 3, 3], ["ice", 3, 3, 3, 4], ["ice", 3, 7, 6, 4], ["ice", 9, 11, 3, 3],
      ["obstacle", 12, 3, 3, 8]
    ]),
    "Apagar os braseiros": icebergLayout("Braseiro norte", "Gaste uma ação padrão adjacente a cada braseiro de chama azul.", [10, 1], [1, 1], [15, 0, 19, 13], [
      ["ice", 3, 3, 6, 8], ["mechanism", 10, 12, 1, 1, "Braseiro sul"]
    ]),
    "Selar o veio": icebergLayout("Veio de gelo eterno", "Gaste duas ações padrão adjacente ao veio para selá-lo.", [13, 5], [1, 4], [15, 3, 19, 10], [
      ["obstacle", 0, 0, 20, 3], ["obstacle", 0, 11, 20, 3], ["obstacle", 6, 8, 6, 3]
    ]),
    "Proteger o carrinho": icebergLayout("Carrinho de minério", "Mantenha os inimigos longe do carrinho na boca da galeria.", [4, 5], [1, 4], [15, 3, 19, 13], [
      ["obstacle", 0, 0, 20, 3], ["obstacle", 0, 11, 15, 3], ["obstacle", 9, 8, 6, 3]
    ]),
    "Silenciar os sinos": icebergLayout("Sino norte", "Gaste uma ação padrão adjacente a cada sino de gelo.", [10, 1], [1, 4], [15, 3, 19, 10], [
      ["obstacle", 0, 0, 3, 3], ["obstacle", 18, 0, 2, 3], ["obstacle", 0, 11, 3, 3], ["obstacle", 18, 11, 2, 3],
      ["ice", 6, 3, 6, 8], ["mechanism", 10, 12, 1, 1, "Sino sul"]
    ]),
    "Fechar a passagem": icebergLayout("Soleira da passagem", "Feche a porta para a dimensão quente no fundo da nave depois do combate.", [19, 8], [1, 4], [16, 3, 19, 11], [
      ["obstacle", 0, 0, 3, 3], ["obstacle", 18, 0, 2, 3], ["obstacle", 0, 11, 3, 3], ["obstacle", 18, 11, 2, 3],
      ["ice", 6, 3, 6, 8], ["ice", 17, 7, 3, 3]
    ])
  }
};
