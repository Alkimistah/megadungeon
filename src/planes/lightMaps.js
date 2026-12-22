// Mapas do Plano da Luz (andares 31–50).
import { board, cols, createPlaneMaps } from "./planeMaps.js";

const KEY = { ".": "floor", ":": "difficult", O: "obstacle", "#": "wall", "^": "advantage", "/": "slope", D: "door", C: "obstacle", M: "wall" };
const STOPS_BEAM = new Set(["wall", "obstacle", "door"]);
const DIRECTIONS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };

/** Desenha a partir de linhas de texto. O C é um cristal (obstáculo) e o M é uma parede de espelho. */
function fromRows(rows, beams = []) {
  const b = board(rows[0].length, rows.length);
  const crystals = [];
  const mirrors = [];
  rows.forEach((row, y) => {
    if (row.length !== b.w) throw new Error(`linha ${y} com ${row.length} em vez de ${b.w}: ${row}`);
    [...row].forEach((c, x) => {
      if (!KEY[c]) throw new Error(`letra ${c}`);
      b.set(x, y, KEY[c]);
      if (c === "C") crystals.push(y * b.w + x);
      if (c === "M") mirrors.push(y * b.w + x);
    });
  });
  for (const [x, y, direction] of beams) {
    if (!crystals.includes(y * b.w + x)) throw new Error(`feixe sem cristal em ${x},${y}`);
    b.mark("light-beam", beamFrom(b, x, y, DIRECTIONS[direction]));
  }
  b.mark("light-crystal", crystals);
  if (mirrors.length) b.mark("mirror", mirrors);
  return b;
}

/** O feixe sai do cristal e segue reto até a primeira parede, o primeiro obstáculo ou a borda do mapa. */
function beamFrom(b, startX, startY, [dx, dy]) {
  const cells = [];
  let [x, y] = [startX + dx, startY + dy];
  while (b.get(x, y) && !STOPS_BEAM.has(b.get(x, y))) {
    cells.push(y * b.w + x);
    x += dx;
    y += dy;
  }
  return cells;
}

const LIGHT = ["Nada se esconde", "Ninguém fica invisível, e não há sombra nem canto escuro. Só dá para se esconder atrás de uma parede."];
const BEAM = ["Feixes fixos", "Quem entra num feixe, ou começa o turno nele, fica ofuscado por 1 rodada (–2 em ataques e em Percepção). Vale para os dois lados e não causa dano."];
const CRYSTAL = ["Cristais", "Obstáculo. Quem está ao lado gira um cristal com uma ação de movimento e escolhe para onde o feixe vai. O feixe para na primeira parede ou obstáculo."];
const MASTER = ["Para o mestre", "Efeitos de invisibilidade não funcionam. Obstáculos e criaturas dão só cobertura leve e não bastam para se esconder. Se alguém girar um cristal, marque o feixe novo com a área Linha: o desenho do mapa não muda.", "hidden"];
const PILLARS = "Obstáculo. Dão cobertura e param os feixes.";
const HIGH = "Quem está em cima recebe +2 nos ataques contra quem está embaixo.";
const SLOPE = "Inclinação: subir custa o dobro do deslocamento.";

const PLACES = {
  "Corredor dos vitrais": () => {
    const b = fromRows([
      "####################",
      "#......C...........#",
      "#..................#",
      "#..OOO..OOO..OOO...#",
      "#..................#",
      "....................",
      "....................",
      "....................",
      "....................",
      "#..................#",
      "#..OOO..OOO..OOO...#",
      "#..................#",
      "#...........C......#",
      "####################"
    ], [[7, 1, "down"], [12, 12, "up"]]);
    return { ...b, party: cols(1, 2, [5, 6, 7, 8]), area: [13, 1, 6, 12], ground: "vitrais", name: "Corredor dos vitrais", effect: "Vitrais altos contam uma história em que o grupo já aparece. A cor deles corta o corredor de ponta a ponta.", features: [
      LIGHT, BEAM, CRYSTAL, ["Sem desvio", "Os dois feixes vão de uma parede à outra. Para passar, é preciso atravessar a luz ou girar o cristal."], ["Bancos", "Obstáculo. Dão cobertura."], MASTER] };
  },
  "Pátio do meio-dia": () => {
    const b = fromRows([
      "..............................",
      "..............................",
      "......O................O......",
      "..............................",
      "..............................",
      "..............................",
      "..............C...............",
      "...........^^^^^^^^...........",
      "........../^^^^^^^^/..........",
      "........../^^^OO^^^/..........",
      "........../^^^OO^^^/..........",
      "........../^^^^^^^^/..........",
      "...........^^^^^^^^...........",
      "...............C..............",
      "..............................",
      "..............................",
      "..............................",
      "......O................O......",
      "..............................",
      ".............................."
    ], [[14, 6, "up"], [15, 13, "down"]]);
    return { ...b, party: cols(1, 2, [8, 9, 10, 11]), area: [20, 1, 9, 18], ground: "patio", name: "Pátio do meio-dia", effect: "Um relógio de sol do tamanho de uma praça. Marca sempre meio-dia, e o ponteiro não faz sombra.", features: [
      LIGHT, BEAM, CRYSTAL, ["Relógio de sol", `${HIGH} É o único caminho sem feixe, e quem passa por ele fica à vista de todos.`], ["Degraus", SLOPE], ["Ponteiro e colunas", PILLARS], MASTER] };
  },
  "Jardim de cristal": () => {
    const b = fromRows([
      "........O......::::.......",
      "........O.....::::::......",
      "........C......:::::......",
      "...O..........::::::..O...",
      "...............::::.......",
      ".....::..........O........",
      "....:::...................",
      ".....:......O.............",
      "..........................",
      "..........................",
      ".............O......:.....",
      "...................:::....",
      "........O..........::.....",
      ".......::::...............",
      "...O..::::::..........O...",
      "......:::::......C........",
      "......::::::.....O........",
      ".......::::......O........"
    ], [[8, 2, "down"], [17, 15, "up"]]);
    return { ...b, party: cols(1, 2, [7, 8, 9, 10]), area: [18, 1, 7, 16], ground: "cristal", name: "Jardim de cristal", effect: "Flores de vidro se viram para o grupo quando ele passa. Se alguém pisa numa delas, todas tocam a mesma nota.", features: [
      LIGHT, BEAM, CRYSTAL, ["Canteiros de vidro", "Terreno difícil. Os dois caminhos sem feixe passam por eles, um embaixo e outro em cima."], ["Árvores de cristal", PILLARS], MASTER] };
  },
  "Galeria dos espelhos": () => {
    const b = fromRows([
      "##########################",
      "#............C...........#",
      "#....M.............M.....#",
      "#....M...MMM..MMM..M.....#",
      "#....M.............M.....#",
      "#........................#",
      "#......M..........M......#",
      ".......M..........M.......",
      "..........MM...MM.........",
      "..........MM...MM.........",
      ".......M..........M.......",
      "#......M..........M......#",
      "#........................#",
      "#....M.............M.....#",
      "#....M...MMM..MMM..M.....#",
      "#....M.............M.....#",
      "#............C...........#",
      "##########################"
    ], [[13, 1, "down"]]);
    return { ...b, party: cols(1, 2, [7, 8, 9, 10]), area: [16, 1, 9, 16], ground: "espelhos", name: "Galeria dos espelhos", effect: "Cada espelho mostra o grupo de um ângulo diferente. Um deles está meio segundo atrasado.", features: [
      LIGHT, ["Espelhos", "Bloqueiam a passagem e a visão. Mas quem está em linha reta na frente de um espelho aparece nele e não consegue se esconder, nem com cobertura total."], BEAM, CRYSTAL, ["Sem desvio", "O feixe corta a galeria inteira. Para passar, é preciso atravessar a luz ou girar o cristal."], MASTER] };
  },
  "Biblioteca em branco": () => {
    const b = fromRows([
      "##########################",
      "#........................#",
      "#....#..#..#..#..#..#....#",
      "#....#..#..#..#..#..#....#",
      "#........................#",
      "#....#..#..#..#..#..#....#",
      "#....#..#..#..#..#..#....#",
      "..........................",
      "....C................O....",
      "....O................C....",
      "..........................",
      "#....#..#..#..#..#..#....#",
      "#....#..#..#..#..#..#....#",
      "#........................#",
      "#....#..#..#..#..#..#....#",
      "#....#..#..#..#..#..#....#",
      "#........................#",
      "##########################"
    ], [[4, 8, "right"], [21, 9, "left"]]);
    return { ...b, party: cols(1, 2, [7, 8, 9, 10]), area: [15, 1, 10, 16], ground: "biblioteca", name: "Biblioteca em branco", effect: "Milhares de livros, e todas as páginas estão em branco. Alguém vira uma delas, em algum lugar.", features: [
      LIGHT, BEAM, CRYSTAL, ["Nave central", "Os dois feixes correm por ela. Trocar de lado da biblioteca é atravessar a luz."], ["Estantes", "Bloqueiam a passagem e a visão. É atrás delas que ainda dá para se esconder."], ["Mesas de leitura", "Obstáculo. Dão cobertura."], MASTER] };
  },
  "Escadaria branca": () => {
    const b = fromRows([
      "........../C^^^^^^^^/^^^^^^^^^",
      "........../^^^^^^^^^/^^^^^^^^^",
      "........../^^^^^^^^^/^^^^^^^^^",
      "....O...../^^^^O^^^^/^^^^O^^^^",
      "........../^^^^^^^^^/^^^^^^^^^",
      "........../^^^^^^^^^/^^^^^^^^^",
      "........../^^^^^^^^^/^^^^^^^^^",
      "........../^^^^^^^^^/^^^^^^^^^",
      "........../^^^^^^^^^/^^^^^^^^^",
      "........../^^^^O^^^^/^^^^^^^^^",
      "........../^^^^O^^^^/^^^^^^^^^",
      "........../^^^^^^^^^/^^^^^^^^^",
      "........../^^^^^^^^^/^^^^^^^^^",
      "........../^^^^^^^^^/^^^^^^^^^",
      "........../^^^^^^^^^/^^^^^^^^^",
      "........../^^^^^^^^^/^^^^^^^^^",
      "....O...../^^^^O^^^^/^^^^O^^^^",
      "........../^^^^^^^^^/^^^^^^^^^",
      "........../^^^^^^^^^/^^^^^^^^^",
      "........../^^^^^^^^^/C^^^^^^^^"
    ], [[11, 0, "down"], [21, 19, "up"]]);
    return { ...b, party: cols(1, 2, [8, 9, 10, 11]), area: [22, 1, 7, 18], ground: "escada", name: "Escadaria branca", effect: "Uma escadaria larga sobe no meio do nada. Cada degrau acende quando alguém pisa nele.", features: [
      LIGHT, BEAM, CRYSTAL, ["Patamares", "São três, cada um mais alto que o anterior. Quem está num patamar acima recebe +2 nos ataques contra quem está abaixo."], ["Degraus", `${SLOPE} No alto de cada lance, um feixe corre de ponta a ponta. Não há desvio.`], ["Colunas", PILLARS], MASTER] };
  }
};

/** Lados trocados: onde o grupo começa e a área dos inimigos. */
const SWAPS = {
  "Corredor dos vitrais": { party: cols(17, 18, [5, 6, 7, 8]), area: [1, 1, 6, 12] },
  "Pátio do meio-dia": { party: cols(27, 28, [8, 9, 10, 11]), area: [1, 1, 9, 18] },
  "Jardim de cristal": { party: cols(23, 24, [7, 8, 9, 10]), area: [1, 1, 7, 16] },
  "Galeria dos espelhos": { party: cols(23, 24, [7, 8, 9, 10]), area: [1, 1, 9, 16] },
  "Biblioteca em branco": { party: cols(23, 24, [7, 8, 9, 10]), area: [1, 1, 10, 16] },
  "Escadaria branca": { party: cols(27, 28, [8, 9, 10, 11]), area: [1, 1, 9, 18] }
};

const BOSSES = {
  35: () => {
    const b = fromRows([
      "##########################",
      "#...........C............#",
      "#.................^^^^^^^#",
      "#.................^^^^^^^#",
      "#....O..O.........^^^^^^^#",
      "#.............O...^^^^^^^#",
      "#....O..O.....O...^^^^^^^#",
      "D.............O../^^^^^^^#",
      "D................/^^^^^^^#",
      "D................/^^^^^^^#",
      "D.............O../^^^^^^^#",
      "#....O..O.....O...^^^^^^^#",
      "#.............O...^^^^^^^#",
      "#....O..O.........^^^^^^^#",
      "#.................^^^^^^^#",
      "#.................^^^^^^^#",
      "#...........C............#",
      "##########################"
    ], [[12, 1, "down"]]);
    return { ...b, party: cols(1, 2, [7, 8, 9, 10]), boss: [21, 8], ground: "tribunal", name: "O tribunal", effect: "Oito cadeiras, cada uma com um nome gravado. A plateia é de pedra e já tomou partido.", features: [
      ["Vantagem do juiz", "Ele sempre sabe onde está quem veio condenar, e nenhuma ilusão o engana. Julga do alto, e só se chega a ele atravessando a barra de luz."],
      LIGHT, ["Barra de luz", "O feixe corta a sala inteira, sem desvio. Quem entra nele, ou começa o turno nele, fica ofuscado por 1 rodada (–2 em ataques e em Percepção). Vale para os dois lados."], CRYSTAL, ["Tribuna", HIGH], ["Degraus", SLOPE], ["Cadeiras e balaustrada", "Obstáculo. Dão cobertura."], MASTER] };
  },
  40: () => {
    const b = fromRows([
      "..............................",
      "..............................",
      "..........C...................",
      ".................::::::.......",
      "...............::::::::::.....",
      ".....O........:::......:::....",
      "..............::........::....",
      ".............::..........::...",
      ".............::..........::...",
      ".............::..........::...",
      ".............::..........::...",
      ".............::..........::...",
      ".............::..........::...",
      "..............::........::....",
      ".....O........:::......:::....",
      "...............::::::::::.....",
      ".................::::::.......",
      "..........C...................",
      "..............................",
      ".............................."
    ], [[10, 2, "down"]]);
    return { ...b, party: cols(1, 2, [8, 9, 10, 11]), boss: [18, 8], ground: "pasto", name: "Pasto das estrelas", effect: "Um campo aberto de capim dourado. Há estrelas caídas na grama, ainda quentes, em volta de onde o touro pasta.", features: [
      ["Vantagem do touro", "O campo é aberto, e ele está no meio. A aura cansa quem demora, e as estrelas caídas atrasam quem tenta chegar perto."],
      LIGHT, BEAM, CRYSTAL, ["Estrelas caídas", "Terreno difícil. Formam um anel em volta do touro."], ["Pedras em pé", PILLARS], MASTER] };
  },
  45: () => {
    const b = fromRows([
      "############################",
      "#..........................#",
      "#..........................#",
      "#....#####..#####..###.....#",
      "#..........................#",
      "#........::................#",
      "#....#####..#####..###.....#",
      "D..........................#",
      "D......C............O......#",
      "D......O............C......#",
      "D..........................#",
      "#....#####..#####..###.....#",
      "#...............::.........#",
      "#..........................#",
      "#....#####..#####..###.....#",
      "#..........................#",
      "#..........................#",
      "############################"
    ], [[7, 8, "right"], [20, 9, "left"]]);
    return { ...b, party: cols(1, 2, [7, 8, 9, 10]), boss: [23, 8], ground: "oficina", name: "Oficina do oleiro", effect: "Prateleiras de vasos remendados com ouro. Nenhum é igual ao outro, e ele se lembra de quem quebrou cada um.", features: [
      ["Vantagem do guardião", "Os corredores são compridos e retos, e o Raio Solar acerta todos em linha. Ele voa, mas não passa por cima das prateleiras."],
      LIGHT, BEAM, CRYSTAL, ["Prateleiras", "Vão até o teto. Bloqueiam a passagem, a visão e o Raio Solar. Ir de uma a outra é o jeito de chegar perto."], ["Cacos", "Terreno difícil."], ["Bancadas", "Obstáculo. Dão cobertura."], MASTER] };
  },
  50: () => {
    const b = fromRows([
      "..............C...............",
      "..............................",
      "....O....................O....",
      "..............................",
      "..............................",
      ".........O..........O.........",
      "..............................",
      "..............................",
      "..............................",
      "..............................",
      "..............................",
      "..............................",
      "..............................",
      "..............................",
      ".........O..........O.........",
      "..............................",
      "..............................",
      "....O....................O....",
      "..............................",
      "..............C..............."
    ], [[14, 0, "down"]]);
    return { ...b, party: cols(1, 2, [8, 9, 10, 11]), boss: [22, 9], guards: [[24, 5], [24, 14]], ground: "honra", name: "Campo de honra", effect: "Um campo raso e branco, com uma linha de luz no meio. É ali que se espera o sinal.", features: [
      ["Vantagem do cavaleiro", "Quase não há cobertura. De longe, ele usa as pistolas. De perto, quem se afasta dele leva um tiro."],
      LIGHT, ["Linha de honra", "O feixe divide o campo inteiro, sem desvio. Quem entra nele, ou começa o turno nele, fica ofuscado por 1 rodada (–2 em ataques e em Percepção). Vale para os dois lados."], CRYSTAL, ["Marcos de pedra", PILLARS], MASTER] };
  }
};

/** Miragem: dois inimigos a mais no mapa, que são só reflexos. */
function addMirage(place) {
  place.features.unshift(
    ["Miragem (fenômeno)", "Dois dos inimigos são reflexos: não causam dano e somem quando são atingidos. Com uma ação de movimento e um teste de Intuição (CD do fenômeno), um personagem descobre um deles."],
    ["Reflexos", "As peças chamadas “Miragem de…” são as falsas. Na tela dos jogadores elas parecem iguais às outras. Remova a peça quando for atingida ou descoberta.", "hidden"]
  );
}

const lightMaps = createPlaneMaps({
  theme: "luz",
  places: PLACES,
  bosses: BOSSES,
  crossings: {},
  swaps: SWAPS,
  shallowTile: "abyss",
  crossingTerrain: new Set(),
  crossingFeature: () => ["", ""],
  addCrossing: addMirage,
  mirages: 2,
  noStartMarks: ["light-beam"],
  cloud: { type: "concealment", label: "Clarão" }
});

export const LIGHT_PLACE_NAMES = lightMaps.placeNames;
export const LIGHT_BOSS_FLOORS = lightMaps.bossFloors;
export const getLightLayout = lightMaps.getLayout;
export const createLightTacticalMap = lightMaps.createTacticalMap;
