// Mapas do Plano da Terra (andares 31–50), aprovados pelo PO em 07/12/2026.
// Origem: recursos/ideias para faixas de andares futuros/31-40/lugares-da-terra/terra.mjs.
import { board, cols, createPlaneMaps } from "./planeMaps.js";

/** Desenha a partir de linhas de texto. Cada letra é um tipo de terreno. */
const KEY = { ".": "floor", e: "loose-earth", ":": "difficult", O: "obstacle", "#": "wall", "^": "advantage", "/": "slope", s: "steep-slope", A: "abyss", "=": "bridge", T: "obstacle", "~": "swamp", x: "crystal-shards", D: "door" };
function fromRows(rows) {
  const b = board(rows[0].length, rows.length);
  rows.forEach((row, y) => {
    if (row.length !== b.w) throw new Error(`linha ${y} com ${row.length} em vez de ${b.w}: ${row}`);
    [...row].forEach((c, x) => { if (!KEY[c]) throw new Error(`letra ${c}`); b.set(x, y, KEY[c]); });
  });
  return b;
}

const EARTH = "Terra solta. Quem tem escavação passa por baixo dela e surge em qualquer quadrado de terra solta. Na rocha firme, não.";
const ROCK = "Rocha firme. Ninguém escava por baixo dela.";

const PLACES = {
  "Mina abandonada": () => {
    const b = fromRows([
      "##############################",
      "###eeee#########eeee##########",
      "#...ee.....O.eeee.......O...##",
      "#.O........:.eeeeee.........:#",
      "#.....:....#eeee......O......#",
      "####.#######e#########..######",
      "####..######ee########..######",
      "####..######ee########..######",
      "#....O.........e.....O......:#",
      "#.........O....ee...........:#",
      "#..............eee....O......#",
      "#:...O.........ee.....:......#",
      "######..######################",
      "######..#######eee####..######",
      "######..#######ee#####..######",
      "#.O....:..eeeeeee.......O....#",
      "#.........eeeeeeee...........#",
      "#....O....:eeeee......:...O..#",
      "###eeee########eeee###########",
      "##############################"
    ]);
    return { ...b, party: cols(2, 3, [8, 9, 10, 11]), area: [21, 2, 8, 16], ground: "mina", name: "Mina abandonada", effect: "Três galerias ligadas por poços estreitos. Os veios de terra solta cortam as galerias.", features: [
      ["Terra solta", EARTH], ["Galerias de rocha", ROCK], ["Vigas caídas e carrinhos", "Obstáculo. Dão cobertura."], ["Entulho", "Terreno difícil."], ["Paredes da mina", "Bloqueiam a passagem e a visão."]] };
  },
  "Floresta petrificada": () => {
    const b = fromRows([
      "eeeeeeeeeeeeeeeeeeeeeeeeee",
      "eeeTeeeeeTeeeeeeeTeeeeeTee",
      "eeeeeeeeeeeee::eeeeeeeeeee",
      "eTeeee:TeeeeeeeeeeTeeeeeee",
      "eeeeeeeeeeeTeeeeeeeeeeTeee",
      "eeeeTeeeeeeeeeeeTeeeeeeeee",
      "eeeeeeeeTeeeeeeeeeeeTeeeee",
      "eeeeeeeeeeeeeTeeeeeeeeeeee",
      "eeTeeeeeeeeee:eeeeTeeeeeee",
      "eeeeeeeeeeeeeeeeeeeeeeeeTe",
      "eeeeeeeTeeeeeeTeeeeeeeeeee",
      "eeeeeeeeeeeeeeeeeeeeTeeeee",
      "eeeeTeeeeeTeeeeeeeeeeeeeee",
      "eeeeeeeeeeeeeeeTeeeeeeTeee",
      "eTeeeeeeeeeeeeeeeeeeeeeeee",
      "eeeeee:TeeeeeeeeeTeeeeeeee",
      "eeeeeeeeeeeTeeeeeeeeeTeeee",
      "eeeeeeeeeeeeeeeeeeeeeeeeee"
    ]);
    return { ...b, party: cols(1, 2, [6, 7, 10, 11]), area: [18, 1, 7, 16], ground: "floresta", name: "Floresta petrificada", effect: "Árvores viraram pedra, e o chão inteiro é terra solta. Quem escava pode surgir em qualquer lugar.", features: [
      ["Terra solta", `${EARTH} Aqui, o mapa todo.`], ["Árvores de pedra", "Obstáculo. Dão cobertura. Não caem."], ["Raízes de pedra", "Terreno difícil."]] };
  },
  "Campo de cristais": () => {
    const b = fromRows([
      "..........................",
      "...O.......x.......O......",
      "...O......xx.......O...x..",
      "........O..........xx.....",
      ".O......O.....OO..........",
      "..........x...............",
      "......xx.........O....O...",
      "...O..x....O.....O........",
      "...........O..............",
      ".......OO.......xx...O....",
      ".x...............x...O....",
      ".x.......x.....O..........",
      "........xx.....O.....xx...",
      "..O..................x....",
      "..O........OO.....O.......",
      ".......x..........O....O..",
      "......xx..................",
      ".........................."
    ]);
    return { ...b, party: cols(1, 2, [6, 8, 9, 11]), area: [18, 1, 7, 16], ground: "cristais", name: "Campo de cristais", effect: "Um campo aberto de rocha, cheio de pilares de cristal da altura de um homem.", features: [
      ["Rocha firme", ROCK], ["Pilares de cristal", "Obstáculo. Dão cobertura."], ["Farpas de cristal", "Terreno difícil. Quem cai nelas sofre 1d6 de corte."]] };
  },
  "Fenda aberta": () => {
    const b = fromRows([
      "...........AAAA...............",
      "..O........AAAAA..........O...",
      "..........AAAAA...............",
      ".....:....AAAAA......:........",
      "..........==========..........",
      "..........==========...O......",
      "...O.......AAAAAA.............",
      "...........AAAAAA.............",
      "..:.......AAAAAA.........O....",
      "..........AAAAAA..............",
      "......O....AAAAA..............",
      "...........AAAAAA.....:.......",
      "............AAAAA.............",
      "..O.........AAAAA.............",
      "..........==========......O...",
      "..........==========..........",
      ".....:.....AAAAA..............",
      "...........AAAAAA........:....",
      "..O.........AAAAA.............",
      "............AAAA.............."
    ]);
    return { ...b, party: cols(2, 3, [7, 9, 10, 12]), area: [21, 1, 8, 18], name: "Fenda aberta", effect: "Uma fenda sem fundo corta o mapa. Só duas pontes de pedra ligam os lados.", features: [
      ["Rocha firme", ROCK], ["Fenda", "Abismo. Quem cai não volta: Reflexos CD 20 para se agarrar na borda."], ["Pontes de pedra", "Dois quadrados de largura. Quem é empurrado para fora delas cai na fenda (Reflexos CD 20 evita)."], ["Pedras", "Obstáculo. Dão cobertura."], ["Cascalho", "Terreno difícil."]] };
  },
  "Terraços em degraus": () => {
    const b = fromRows([
      "^^^^^^^^^^^^^^^^^^^^^^^^^^",
      "^^O^^^^^^^^^^^^^^^^^^^O^^^",
      "^^^^^^^^^^^^^^^^^^^^^^^^^^",
      "^^^^^^^^^^^^^^^^^^^^^^^^^^",
      "sssss//ssssssssssss//sssss",
      "sssss//ssssssssssss//sssss",
      "..........................",
      "...O........:.........O...",
      "........O........O........",
      "..........................",
      "...:........O.........:...",
      "..........................",
      "sssss//ssssssssssss//sssss",
      "sssss//ssssssssssss//sssss",
      "^^^^^^^^^^^^^^^^^^^^^^^^^^",
      "^^^^^^^^^^^^^^^^^^^^^^^^^^",
      "^^^O^^^^^^^^^^^^^^^^^^O^^^",
      "^^^^^^^^^^^^^^^^^^^^^^^^^^"
    ]);
    return { ...b, party: cols(1, 2, [7, 8, 9, 10]), area: [18, 0, 8, 18], name: "Terraços em degraus", effect: "Um vale entre dois terraços altos. Quem chega lá em cima atira de cima para baixo.", features: [
      ["Rocha firme", ROCK], ["Terraços", "Quem está em cima recebe +2 nos ataques contra quem está embaixo."], ["Paredões dos terraços", "Inclinação íngreme. Subir exige Atletismo CD 15 e custa o dobro do deslocamento."], ["Rampas", "Inclinação: subir custa o dobro do deslocamento, sem teste."], ["Pedras", "Obstáculo. Dão cobertura."], ["Cascalho", "Terreno difícil."]] };
  },
  "Caverna de lama": () => {
    const b = fromRows([
      "##########################",
      "#####......eeee.....######",
      "###...~~~..eee.......~~###",
      "##...~~~~~....O.....~~~~.#",
      "#....~~~~.........O..~~..#",
      "#..O.......~~~...........#",
      "#.........~~~~~.....eee..#",
      "#....eee...~~~......eeee.#",
      "#...eeee.......O.....ee..#",
      "#....ee.....O......~~~...#",
      "#..........~~~....~~~~~..#",
      "#...O.....~~~~~....~~~...#",
      "#..~~~.....~~~.......O...#",
      "##.~~~~..........eee....##",
      "##..~~.....O....eeee...###",
      "###.........eee..ee...####",
      "#####......eeee.....######",
      "##########################"
    ]);
    return { ...b, party: cols(2, 3, [6, 8, 9, 11]), area: [17, 2, 7, 14], ground: "lama", name: "Caverna de lama", effect: "Uma caverna úmida com poças de lama funda e bolsões de terra mole.", features: [
      ["Terra solta", EARTH], ["Rocha firme", ROCK], ["Lama funda", "Terreno difícil. Quem está nela sofre –2 na Defesa e não pode correr nem investir."], ["Colunas", "Obstáculo. Dão cobertura."], ["Paredes da caverna", "Bloqueiam a passagem e a visão."]] };
  }
};

/** Lados trocados: onde o grupo começa e a área dos inimigos. */
const SWAPS = {
  "Mina abandonada": { party: cols(26, 27, [8, 9, 10, 11]), area: [1, 2, 8, 16] },
  "Floresta petrificada": { party: cols(23, 24, [6, 7, 10, 11]), area: [1, 1, 7, 16] },
  "Campo de cristais": { party: cols(23, 24, [6, 8, 9, 11]), area: [1, 1, 7, 16] },
  "Fenda aberta": { party: cols(26, 27, [7, 9, 10, 12]), area: [1, 1, 8, 18] },
  "Terraços em degraus": { party: cols(23, 24, [7, 8, 9, 10]), area: [0, 0, 8, 18] },
  "Caverna de lama": { party: cols(22, 23, [6, 8, 9, 11]), area: [2, 2, 7, 14] }
};

/** Desabamento num evento com combate: escombros (terreno difícil com cobertura leve) e uma passagem fechada. */
const COLLAPSES = {
  "Mina abandonada": { rubble: [[11, 8, 3, 4], [17, 15, 3, 3]], closed: [[4, 5, 2, 3]], closedText: "o poço da esquerda, entre a galeria de cima e a do meio" },
  "Floresta petrificada": { rubble: [[10, 5, 4, 3], [12, 11, 4, 3]], closed: [[13, 0, 2, 5]], closedText: "a passagem do alto, entre as árvores" },
  "Campo de cristais": { rubble: [[11, 4, 3, 3], [10, 12, 4, 3]], closed: [[12, 7, 2, 4]], closedText: "o caminho reto pelo meio do campo" },
  "Fenda aberta": { rubble: [[7, 13, 3, 4], [20, 3, 3, 3]], closed: [[10, 4, 10, 2]], closedText: "uma das duas pontes, que cai na fenda" },
  "Terraços em degraus": { rubble: [[9, 6, 3, 3], [15, 9, 3, 3]], closed: [[19, 4, 2, 2], [5, 12, 2, 2]], closedText: "duas das quatro rampas" },
  "Caverna de lama": { rubble: [[13, 5, 3, 3], [8, 13, 3, 3]], closed: [[7, 1, 4, 2], [7, 15, 4, 2]], closedText: "as duas beiradas da caverna, em cima e embaixo" }
};

const BOSSES = {
  35: () => {
    const b = fromRows([
      "########################",
      "#......................#",
      "#..O...O...O...O...^^^^#",
      "#..................^^^^#",
      "#..O...O...O...O...^^^^#",
      "#..................^^^^#",
      "D..................//^^#",
      "D..................//^^#",
      "D..................//^^#",
      "D..................//^^#",
      "#..................^^^^#",
      "#..O...O...O...O...^^^^#",
      "#..................^^^^#",
      "#..O...O...O...O...^^^^#",
      "#......................#",
      "########################"
    ]);
    return { ...b, party: cols(1, 2, [6, 7, 8, 9]), boss: [21, 7], name: "Salão das estátuas", effect: "Um salão comprido de estátuas em fila. A euríade espera no estrado do fundo.", features: [
      ["Vantagem da euríade", "Do estrado, ela vê o salão inteiro. Os corredores entre as filas de estátuas ficam todos na linha do olhar."],
      ["Estátuas", "Obstáculo. Dão cobertura e bloqueiam a visão: atrás de uma, o olhar não alcança. São antigos aventureiros petrificados."],
      ["Estrado", "Quem está em cima recebe +2 nos ataques contra quem está embaixo."], ["Degraus", "Inclinação: subir custa o dobro do deslocamento."], ["Porta", "Por onde o grupo entrou."]] };
  },
  40: () => {
    const b = fromRows([
      "##########################",
      "#.O....................O.#",
      "#.........:........^^^^^^#",
      "#..................^^^^^^#",
      "#..................^^^^^^#",
      "#.....:............//^^^^#",
      "D..................//^^^^#",
      "D..................//^^^^#",
      "D..................//^^^^#",
      "D..................//^^^^#",
      "#.....:............//^^^^#",
      "#..................^^^^^^#",
      "#..................^^^^^^#",
      "#.........:........^^^^^^#",
      "#.O....................O.#",
      "##########################"
    ]);
    return { ...b, party: cols(1, 2, [6, 7, 8, 9]), boss: [21, 6], name: "Sala do trono partido", effect: "Uma sala do trono larga e vazia. O gigante está sentado no trono partido.", features: [
      ["Vantagem do gigante", "O salão é largo e sem colunas no meio: ele atropela em linha reta de uma ponta à outra. Os montes de pedra estão ao alcance dele para arremessar."],
      ["Trono e estrado", "Quem está em cima recebe +2 nos ataques contra quem está embaixo."], ["Degraus", "Inclinação: subir custa o dobro do deslocamento."], ["Pedras soltas", "Terreno difícil. Ele arremessa pedras daqui sem gastar ação para pegá-las."], ["Colunas dos cantos", "Obstáculo. Dão cobertura."], ["Porta", "Por onde o grupo entrou."]] };
  },
  45: () => {
    const b = fromRows([
      "##############################",
      "#....O.....O.....O.....O.....#",
      "#............................#",
      "#............................#",
      "D............................#",
      "D............................#",
      "D............................#",
      "D............................#",
      "D............................#",
      "#............................#",
      "#............................#",
      "#....O.....O.....O.....O.....#",
      "##############################"
    ]);
    return { ...b, party: cols(1, 2, [5, 6, 7, 8]), boss: [24, 5], name: "Galeria do obelisco", effect: "Uma galeria longa e reta. O obelisco está no fundo, longe da porta.", features: [
      ["Vantagem do tanaloom", "A galeria é comprida e sem abrigo: ele atira as flechas ácidas em quem vem de longe e desliza por cima de quem chega perto."],
      ["Colunas das paredes", "Obstáculo. Dão cobertura, mas só junto às paredes."], ["Porta", "Por onde o grupo entrou."]] };
  },
  50: () => {
    const b = fromRows([
      "##############################",
      "####eeeeeeeeeeeeeeeeeeeeee####",
      "##eeeeeeeeeeeeeeee..eeeeeeee##",
      "#eeeeeeeeeeeeeeee....eeeeeeee#",
      "#eeeeeeeeeeeeeeeee..eeeeeeeee#",
      "#eeeeeeeeeeeeeeeeeeeeeeeeeeee#",
      "D.eeeeeeeeeeeeeeeeeeeeeeeeeee#",
      "D..eeeeeeeeeeeeeeeeeeeeeeeeee#",
      "D..eeeeeeeeeeeeeeeeeeeeeeeeee#",
      "D..eeeeeeeeeeeeeeeeeeeeeeeeee#",
      "D..eeeeeeeeeeeeeeeeeeeeeeeeee#",
      "D.eeeeeeeeeeeeeeeeeeeeeeeeeee#",
      "#eeeeeeeeeeeeeeeeeeeeeeeeeeee#",
      "#eeeeeeeeeeeeeeeeeeeeeeeeeeee#",
      "#eeeeeeeeeeeeeeeeeeeeeeeeeeee#",
      "#eeeeeeeeeeeeeeeee..eeeeeeeee#",
      "##eeeeeeeeeeeeeee....eeeeeee##",
      "####eeeeeeeeeeeeee..eeeeee####",
      "######eeeeeeeeeeeeeeeeee######",
      "##############################"
    ]);
    return { ...b, party: cols(1, 2, [7, 8, 9, 10]), boss: [12, 6], guards: [[23, 5], [23, 13]], ground: "ninho", name: "Ninho do verme", effect: "Uma câmara de terra mole cavada pelo verme. Só a beira da entrada e duas lajes junto às paredes são de rocha.", features: [
      ["Vantagem do verme", "Quase todo o chão é terra solta: ele mergulha num turno e surge embaixo de quem quiser no seguinte. Só a beira da entrada e as duas lajes, junto às paredes de cima e de baixo, ficam a salvo."],
      ["Terra solta", EARTH], ["Rocha firme", ROCK], ["Porta", "Por onde o grupo entrou."]] };
  }
};

const SAND_TEXT = "Duas áreas de 6 m de lado, escondidas: só o mestre vê. Sobrevivência CD 25 revela. Quem entra fica agarrado e, depois de uma rodada inteira, afunda. Atletismo CD 25 solta, e os aliados podem ajudar. As criaturas do plano não afundam.";
const SAND_GROUND = new Set(["floor", "loose-earth", "difficult", "swamp"]);

/** Desabamento: escombros (terreno difícil com cobertura leve) e uma passagem fechada. */
function addCollapse(place, collapse) {
  for (const [x0, y0, width, height] of collapse.rubble) {
    for (let y = y0; y < y0 + height; y += 1) {
      for (let x = x0; x < x0 + width; x += 1) {
        if (!["wall", "abyss"].includes(place.get(x, y))) place.set(x, y, "rubble");
      }
    }
  }
  const closedTile = place.name === "Fenda aberta" ? "abyss" : "wall";
  collapse.closed.forEach(bounds => place.rect(closedTile, ...bounds));
  place.features.unshift(["Desabamento (fenômeno)", `Escombros espalhados: terreno difícil que dá cobertura leve. Desabou ${collapse.closedText}.`]);
}

/** Areia movediça: duas áreas de 4 × 4 quadrados a pelo menos 3 m do grupo, só para o mestre. */
function addQuicksand(place, rng) {
  const party = new Set();
  for (const [px, py] of place.party) {
    for (let y = py - 2; y <= py + 2; y += 1) {
      for (let x = px - 2; x <= px + 2; x += 1) party.add(y * place.w + x);
    }
  }
  const candidates = [];
  for (let y = 0; y + 4 <= place.h; y += 1) {
    for (let x = 0; x + 4 <= place.w; x += 1) {
      const cells = [];
      for (let row = 0; row < 4; row += 1) {
        for (let column = 0; column < 4; column += 1) cells.push((y + row) * place.w + x + column);
      }
      if (cells.every(index => SAND_GROUND.has(place.t[index]) && !party.has(index))) candidates.push(cells);
    }
  }
  const spots = [];
  while (spots.length < 2) {
    const taken = new Set(spots.flat());
    const free = candidates.filter(cells => cells.every(index => !taken.has(index)));
    if (!free.length) break;
    spots.push(free[Math.floor(rng() * free.length)]);
  }
  place.smoke.push(...spots.flat());
  place.features.unshift(["Areia movediça (fenômeno)", SAND_TEXT, "hidden"]);
}

const earthMaps = createPlaneMaps({
  theme: "terra",
  places: PLACES,
  bosses: BOSSES,
  crossings: COLLAPSES,
  swaps: SWAPS,
  shallowTile: "current",
  crossingTerrain: new Set(),
  crossingFeature: () => ["", ""],
  addCrossing: addCollapse,
  addHazard: addQuicksand,
  noStartTiles: ["steep-slope"],
  cloud: { type: "quicksand", label: "Areia movediça" }
});

export const EARTH_PLACE_NAMES = earthMaps.placeNames;
export const EARTH_BOSS_FLOORS = earthMaps.bossFloors;
export const getEarthLayout = earthMaps.getLayout;
export const getEarthVariation = earthMaps.getVariation;
export const createEarthTacticalMap = earthMaps.createTacticalMap;
