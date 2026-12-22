// Mapas do Plano do Ar (andares 31–50).
import { board, cols, createPlaneMaps } from "./planeMaps.js";

/** Desenha a partir de linhas de texto. Cada letra é um tipo de terreno. */
const KEY = { ".": "floor", ":": "difficult", O: "obstacle", "#": "wall", "^": "advantage", "/": "slope", s: "steep-slope", A: "abyss", "=": "bridge", T: "tree", f: "foliage" };
function fromRows(rows) {
  const b = board(rows[0].length, rows.length);
  rows.forEach((row, y) => {
    if (row.length !== b.w) throw new Error(`linha ${y} com ${row.length} em vez de ${b.w}: ${row}`);
    [...row].forEach((c, x) => { if (!KEY[c]) throw new Error(`letra ${c}`); b.set(x, y, KEY[c]); });
  });
  return b;
}

const VOID = ["Vazio", "Abismo. Quem voa passa por cima, mesmo se for empurrado. Só cai quem perde o voo ou a capacidade de agir, como quem fica inconsciente ou paralisado. Quem cai volta no começo do próximo turno, jogado na borda mais próxima, caído e com 4d6 de dano de impacto."];
const HIGH = "Quem está em cima recebe +2 nos ataques contra quem está embaixo.";
const SLOPE = "Inclinação: subir custa o dobro do deslocamento, sem teste. Quem voa não paga.";

const PLACES = {
  "Ilhas em corrente": () => {
    const b = fromRows([
      "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAA",
      "AAAAAAAAAAAA......AAAAAAAAAAAA",
      "AAAAAAAAAAA........AAAAAAAAAAA",
      "AA....AAAA=....O...===AAAAAAAA",
      "A.......A=A.......AAAA=.....AA",
      "A.......==AA.....AAAAA.......A",
      "....O....AAAAA=AAAAAA...O.....",
      "..........AAAA=AAAAA..........",
      "..........AAAA=AAAAA.....:....",
      ".......:..AAA...AAAA..........",
      "..........===.O.====......O...",
      "..........AAA...AAAA..........",
      "...O.....AAAAA=AAAAAA.........",
      "A........AAAAA=AAAAAA........A",
      "A.......==AA.....AAAAA.......A",
      "AA.....AA=A.......AAAA=.....AA",
      "AAA..AAAAA=...O....===AAAAAAAA",
      "AAAAAAAAAAA........AAAAAAAAAAA",
      "AAAAAAAAAAAA......AAAAAAAAAAAA",
      "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAA"
    ]);
    return { ...b, party: cols(2, 3, [7, 8, 10, 11]), area: [20, 3, 10, 14], name: "Ilhas em corrente", effect: "Cinco ilhas presas umas às outras por correntes grossas como árvores. Há três caminhos para o outro lado, e o vazio entre eles.", features: [
      VOID, ["Correntes", "Um quadrado de largura. Dá para atravessar andando, com o deslocamento inteiro."], ["Pedras e argolas", "Obstáculo. Dão cobertura."], ["Cascalho solto", "Terreno difícil."]] };
  },
  "Ponte dos ventos": () => {
    const b = fromRows([
      "......AAAAAAAAAAAAAA......",
      ".......AAAAAAAAAAAA.......",
      "...O...AAAAA..AAAAAA...O..",
      ".......AAAA....AAAAA......",
      "......AAAAA.O..AAAA.......",
      "......AAAAAA..AAAAA.......",
      ".......AAAAAAAAAAAA...O...",
      "........==========........",
      "....:...==O====O==........",
      "........====O=====...:....",
      "........==========........",
      ".......AAAAAAAAAAAA.......",
      "...O...AAAAA...AAAAA......",
      "......AAAAA.....AAAA...O..",
      "......AAAAA...O.AAAA......",
      ".......AAAAA...AAAA.......",
      "......AAAAAAAAAAAAAA......",
      ".....AAAAAAAAAAAAAAAA....."
    ]);
    return { ...b, party: cols(2, 3, [6, 7, 9, 10]), area: [19, 1, 7, 16], ground: "ponte", name: "Ponte dos ventos", effect: "Uma ponte larga e sem parapeito liga dois penhascos. Quem voa pode pousar nas duas pedras soltas ao lado dela.", features: [
      VOID, ["Ponte", "Quatro quadrados de largura, sem parapeito. Dá para atravessar andando, com o deslocamento inteiro."], ["Pedras soltas no ar", "Só se chega nelas voando."], ["Estátuas e pilares", "Obstáculo. Dão cobertura."], ["Entulho", "Terreno difícil."]] };
  },
  "Ilha dos ninhos": () => {
    const b = fromRows([
      "AAAAAAAAAA.........AAAAAAA",
      "AAAAAA.................AAA",
      "AAAA..........ss//ss....AA",
      "AAA....O......s^^^^s.....A",
      "AA............s^^^^s.....A",
      "A.....:.......ssssss......",
      "A.........................",
      "..............O...........",
      "........:............O....",
      "..........................",
      "......................:...",
      "...........O..............",
      "A.............ssssss......",
      "A......:......s^^^^s.....A",
      "AA............s^^^^s.....A",
      "AAA...O.......ss//ss....AA",
      "AAAAA..................AAA",
      "AAAAAAAAA.........AAAAAAAA"
    ]);
    return { ...b, party: cols(2, 3, [6, 7, 9, 10]), area: [14, 1, 11, 16], ground: "ninhos", name: "Ilha dos ninhos", effect: "Uma ilha grande e plana com dois rochedos cobertos de ninhos. Quem toma os rochedos manda no resto.", features: [
      VOID, ["Rochedos dos ninhos", HIGH], ["Paredes dos rochedos", "Inclinação íngreme. Subir exige Atletismo CD 15 e custa o dobro do deslocamento. Quem voa não precisa subir."], ["Rampas", SLOPE], ["Pedras", "Obstáculo. Dão cobertura."], ["Galhos e ossos", "Terreno difícil."]] };
  },
  "Templo sem teto": () => {
    const b = fromRows([
      "AAA##############AAA",
      "AA#..............#AA",
      "A#...O..O..O..O...#A",
      "A#................#A",
      "A#.......AA.......#A",
      "A.......AAAA.......A",
      "........AAAA........",
      "........AAAA........",
      "A.......AAAA.......A",
      "A#.......AA.......#A",
      "A#................#A",
      "A#...O..O..O..O...#A",
      "AA#..............#AA",
      "AAA##############AAA"
    ]);
    return { ...b, party: cols(2, 3, [5, 6, 7, 8]), area: [12, 1, 7, 12], ground: "templo", name: "Templo sem teto", effect: "Restou só o piso de um templo, com o céu por cima e um buraco no meio.", features: [
      VOID, ["Buraco do piso", "O centro do templo desabou. É vazio, como o de fora."], ["Colunas", "Obstáculo. Dão cobertura."], ["Paredes", "Bloqueiam a passagem e a visão. São altas: ninguém voa por cima no combate."]] };
  },
  "Escadaria das nuvens": () => {
    const b = fromRows([
      "AAAAAAAAAAAAAAAAA^^^^^^AAA",
      "AAAAAAAAA........^^^^^^^^A",
      "AAAAAAA..........^^^^^^^^^",
      "AAAA.......O....//^^^^^^^^",
      "AA..............//^^^O^^^^",
      "A...............//^^^^^^^^",
      "..........AAAA...^^^^^^^^^",
      ".........AAAAAA..^^^^^^^^A",
      ".........AAAAAAAAA^^^^^^AA",
      ".........AAAAAAAAA^^^^^^AA",
      ".........AAAAAA..^^^^^^^^A",
      "..........AAAA...^^^^^^^^^",
      "A...............//^^^^^^^^",
      "AA..............//^^^O^^^^",
      "AAAA.......O....//^^^^^^^^",
      "AAAAAAA..........^^^^^^^^^",
      "AAAAAAAAA........^^^^^^^^A",
      "AAAAAAAAAAAAAAAAA^^^^^^AAA"
    ]);
    b.cloud(12.5, 8.5, 5.4, 2.7);
    b.cloud(9, 3, 3.2, 1.8);
    b.cloud(9, 14, 3.2, 1.8);
    return { ...b, party: cols(2, 3, [7, 8, 9, 10]), area: [18, 1, 8, 16], ground: "nuvens", name: "Escadaria das nuvens", effect: "Dois lances de degraus gastos sobem até um terraço alto. Entre eles há um buraco cheio de nuvem.", features: [
      VOID, ["Terraço", `${HIGH} Fora dos degraus, só se sobe voando.`], ["Degraus", SLOPE], ["Nuvens", "Dentro delas, quem está a até 1,5m tem camuflagem leve, e quem está além tem camuflagem total. Escondem o buraco do meio."], ["Pedras", "Obstáculo. Dão cobertura."]] };
  },
  "Jardim suspenso": () => {
    const b = fromRows([
      "AAAA...f...AAAA...fAAAAA",
      "AA...T......==..f...T.AA",
      "A....ff.....==......f..A",
      "...........AAA..T.......",
      ".f......T.AAAAA.........",
      ".........AAAAAAA..ff....",
      ".........AA..AAA..fT....",
      "........==.O..==........",
      "........==...O==........",
      "....Tf...AA..AAA........",
      "....ff...AAAAAAA.....T..",
      ".........AAAAAA..T......",
      "...T.......AAA.......f..",
      "A......f....==..ff.....A",
      "AA....T.....==...T....AA",
      "AAAA...f...AAAA....AAAAA"
    ]);
    return { ...b, party: cols(1, 2, [6, 7, 8, 9]), area: [16, 1, 7, 14], ground: "jardim", name: "Jardim suspenso", effect: "Dois canteiros enormes flutuam lado a lado, ligados por pontes de raiz. As flores se viram para quem passa.", features: [
      VOID, ["Pontes de raiz", "Dois quadrados de largura. Dá para atravessar andando, com o deslocamento inteiro."], ["Árvores", "Dão cobertura. Dá para subir nelas."], ["Moitas floridas", "Terreno difícil. Dão camuflagem leve."], ["Fontes secas", "Obstáculo. Dão cobertura."]] };
  }
};

/** Lados trocados: onde o grupo começa e a área dos inimigos. */
const SWAPS = {
  "Ilhas em corrente": { party: cols(26, 27, [7, 8, 11, 12]), area: [0, 3, 10, 14] },
  "Ponte dos ventos": { party: cols(22, 23, [7, 8, 9, 10]), area: [0, 1, 7, 16] },
  "Ilha dos ninhos": { party: cols(23, 24, [6, 7, 9, 10]), area: [1, 1, 12, 16] },
  "Templo sem teto": { party: cols(16, 17, [5, 6, 7, 8]), area: [1, 1, 7, 12] },
  "Escadaria das nuvens": { party: cols(22, 23, [6, 7, 10, 11]), area: [0, 1, 9, 16] },
  "Jardim suspenso": { party: cols(21, 22, [6, 7, 8, 9]), area: [1, 1, 7, 14] }
};

const BOSSES = {
  35: () => {
    const b = fromRows([
      "AAAAAAAAAAAAAAAAAAAAAAAAAAAA",
      "AAAAAAAAAAAAAA..........AAAA",
      "AA...AAAAAAA..............AA",
      "A.....AAAAA....::OO::......A",
      "A.....AAAA....:^^^^^^:.....A",
      "AA...AAAAA...:^^^^^^^^:....A",
      "AAA==AAAA...O^^^^^^^^^^:....",
      ".....==.....:^^^^^^^^^^O....",
      "............:^^^^^^^^^^:....",
      "............O^^^^^^^^^^:....",
      "............:^^^^^^^^^^O....",
      ".....==.....O^^^^^^^^^^:....",
      "AAA==AAAA....:^^^^^^^^:....A",
      "AA...AAAAA....:^^^^^^:.....A",
      "A.....AAAA.....::OO::......A",
      "A.....AAAAA...............AA",
      "AA...AAAAAAAA...........AAAA",
      "AAAAAAAAAAAAAAAAAAAAAAAAAAAA"
    ]);
    return { ...b, party: cols(1, 2, [7, 8, 9, 10]), boss: [15, 6], ground: "ninhos", name: "Ninho da roca", effect: "Uma ilha inteira virou ninho, feito de troncos, carroças e cascos de barco. A roca desce sobre ele.", features: [
      ["Vantagem da roca", "O céu é todo dela: ela voa 36m, muito mais que o grupo, e mergulha do alto do ninho sobre qualquer ponto da ilha."],
      VOID, ["Ninho", HIGH], ["Borda de troncos", "Terreno difícil. É por onde se sobe no ninho andando."], ["Carroças e cascos de barco", "Obstáculo. Dão cobertura."], ["Ilhotas", "Longe do ninho, uma de cada lado da entrada."]] };
  },
  40: () => {
    const b = fromRows([
      "AAAAAAAAAAAAA......AAAAAAA",
      "AAAAAA..............OAAAAA",
      "AAAA....O..............AAA",
      "AAA..........ssssssss...AA",
      "AA...........s^^^^^^s....A",
      "A.......O....s^^^^^^s..O.A",
      ".............s^^^^^^s.....",
      "............//^^^^^^s.....",
      "............//^^^^^^s.....",
      ".............s^^^^^^s.....",
      "A.......O....s^^^^^^s..O.A",
      "AA...........s^^^^^^s....A",
      "AAA..........ssssssss...AA",
      "AAAA....O..............AAA",
      "AAAAAA..............OAAAAA",
      "AAAAAAAAAAAAA......AAAAAAA"
    ]);
    return { ...b, party: cols(1, 2, [6, 7, 8, 9]), boss: [16, 6], ground: "ninhos", name: "Trono dos grifos", effect: "Um rochedo alto no meio de uma ilha pelada. Os outros grifos assistem das pedras em volta e não entram na luta.", features: [
      ["Vantagem do rei", "Do alto do rochedo ele enxerga a ilha toda e mergulha sobre quem quiser. Só há uma rampa, e ela dá de frente para ele."],
      VOID, ["Rochedo", HIGH], ["Paredes do rochedo", "Inclinação íngreme. Subir exige Atletismo CD 15 e custa o dobro do deslocamento. Quem voa não precisa subir."], ["Rampa", SLOPE], ["Pedras dos grifos", "Obstáculo. Dão cobertura. Há um grifo pousado em cada uma."]] };
  },
  45: () => {
    const b = fromRows([
      "AAAAAAAA............AAAAAAAA",
      "AAAAA..................AAAAA",
      "AAA......................AAA",
      "AA........................AA",
      "A..........................A",
      "A..........................A",
      "............................",
      "............................",
      "............................",
      "............................",
      "A..........................A",
      "A..........................A",
      "AA........................AA",
      "AAA......................AAA",
      "AAAAA..................AAAAA",
      "AAAAAAAA............AAAAAAAA"
    ]);
    return { ...b, party: cols(1, 2, [6, 7, 8, 9]), boss: [23, 7], ground: "duelo", name: "Arena do duelo", effect: "Uma plataforma redonda de pedra polida, sem nada em cima. O cavaleiro espera do outro lado.", features: [
      ["Vantagem do duelista", "Não há onde se esconder dos relâmpagos dele. Montado, ele ainda se move uma vez a mais por turno e mantém a distância que quiser."],
      VOID, ["Pedra polida", "Chão firme e plano. Não há cobertura."]] };
  },
  50: () => {
    const b = fromRows([
      "AAAAAAAAAA..........AAAAAAAAAA",
      "AAAAAA..................AAAAAA",
      "AAAA......O........O......AAAA",
      "AAA.....AAAAAAAAAAAAAA.....AAA",
      "AA....AAAAAAAAAAAAAAAAAA....AA",
      "AA...AAAAAAAAAAAAAAAAAAAA...AA",
      "A...AAAAAAAAAAAAAAAAAAAAAA...A",
      "....AAAAAAAAAAAAAAAAAAAAAA....",
      ".....AAAAAAAAAAAAAAAAAAAA.O...",
      "......AAAAAAAAAAAAAAAAAA......",
      "......AAAAAAAAAAAAAAAAAA......",
      ".....AAAAAAAAAAAAAAAAAAAA.O...",
      "....AAAAAAAAAAAAAAAAAAAAAA....",
      "A...AAAAAAAAAAAAAAAAAAAAAA...A",
      "AA...AAAAAAAAAAAAAAAAAAAA...AA",
      "AA....AAAAAAAAAAAAAAAAAA....AA",
      "AAA.....AAAAAAAAAAAAAA.....AAA",
      "AAAA......O........O......AAAA",
      "AAAAAA..................AAAAAA",
      "AAAAAAAAAA..........AAAAAAAAAA"
    ]);
    return { ...b, party: cols(1, 2, [8, 9, 10, 11]), boss: [14, 7], guards: [[21, 2], [21, 17]], ground: "tempestade", name: "Coluna do céu", effect: "Um anel de pedra em volta da tempestade. O Hallus’tir gira no meio, sobre o vazio.", features: [
      ["Vantagem do Hallus’tir", "Ele fica no centro, sobre o vazio, e puxa para dentro da tempestade quem está em qualquer ponto do anel. Quem quiser lutar de perto precisa voar até ele."],
      VOID, ["Anel de pedra", "Chão firme. Dá a volta completa na tempestade."], ["Pontas de rocha", "Obstáculo. Dão cobertura."]] };
  }
};

const WINDS = { left: "da direita para a esquerda", right: "da esquerda para a direita", up: "de baixo para cima", down: "de cima para baixo" };

/** Vendaval: o vento sopra numa direção sorteada. O texto só sai depois do espelhamento, com a direção final. */
function addGale(place, _crossing, rng) {
  place.flow = Object.keys(WINDS)[Math.floor(rng() * 4)];
  place.features.unshift(["Vendaval (fenômeno)", flow => `O vento sopra ${WINDS[flow]} no mapa, como mostram os riscos no céu. Ataques à distância sofrem –5, e voar contra o vento custa o dobro.`]);
}

const airMaps = createPlaneMaps({
  theme: "ar",
  places: PLACES,
  bosses: BOSSES,
  crossings: {},
  swaps: SWAPS,
  // O Hallus’tir começa sobre o vazio; os outros inimigos, no chão.
  shallowTile: "abyss",
  crossingTerrain: new Set(),
  crossingFeature: () => ["", ""],
  addCrossing: addGale,
  noStartTiles: ["steep-slope"],
  cloud: { type: "concealment", label: "Nuvem" }
});

export const AIR_PLACE_NAMES = airMaps.placeNames;
export const AIR_BOSS_FLOORS = airMaps.bossFloors;
export const getAirLayout = airMaps.getLayout;
export const createAirTacticalMap = airMaps.createTacticalMap;
