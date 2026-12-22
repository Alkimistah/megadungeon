// Mapas do Plano das Trevas (andares 31–50).
import { board, cols, createPlaneMaps } from "./planeMaps.js";

const KEY = { ".": "floor", ":": "difficult", O: "obstacle", "#": "wall", "^": "advantage", "/": "slope", p: "pit", "=": "bridge", T: "tree", D: "door", L: "obstacle" };
const LIGHT_REACH = 2;

/** Desenha a partir de linhas de texto. O L é uma luz fixa: um obstáculo que ilumina 3 m em volta. */
function fromRows(rows) {
  const b = board(rows[0].length, rows.length);
  const lamps = [];
  rows.forEach((row, y) => {
    if (row.length !== b.w) throw new Error(`linha ${y} com ${row.length} em vez de ${b.w}: ${row}`);
    [...row].forEach((c, x) => {
      if (!KEY[c]) throw new Error(`letra ${c}`);
      b.set(x, y, KEY[c]);
      if (c === "L") lamps.push([x, y]);
    });
  });
  for (const [lx, ly] of lamps) {
    const lit = [];
    for (let y = ly - LIGHT_REACH; y <= ly + LIGHT_REACH; y += 1) {
      for (let x = lx - LIGHT_REACH; x <= lx + LIGHT_REACH; x += 1) {
        if (Math.abs(x - lx) + Math.abs(y - ly) <= LIGHT_REACH && b.get(x, y) && b.get(x, y) !== "wall") lit.push(y * b.w + x);
      }
    }
    b.mark("dim-light", lit);
  }
  return b;
}

/** Faixas de cortina sobre o chão: escondem quem está do outro lado. */
function curtain(b, ...strips) {
  for (const [x0, y0, width, height] of strips) {
    for (let y = y0; y < y0 + height; y += 1) {
      for (let x = x0; x < x0 + width; x += 1) if (b.get(x, y) !== "wall") b.smoke.push(y * b.w + x);
    }
  }
}

function webs(b, spots) {
  b.mark("shadow-web", spots.flatMap(([x, y]) => [y * b.w + x, y * b.w + x + 1, (y + 1) * b.w + x, (y + 1) * b.w + x + 1]));
}

const DARK = ["Escuridão total", "Com luz ou visão no escuro, só se vê até 3m. Além disso há camuflagem total (50% de falha), e qualquer um pode se esconder. Sem luz nem visão no escuro, a pessoa conta como cega. Quem ataca ou lança magia fica visível para todos até o começo do próximo turno."];
const MASTER = ["Para o mestre", "Perceber quem não se vê exige Percepção CD 20, ou a Furtividade dele +10, se for maior. Com faro, em alcance curto, a falha cai para 20%. Só a magia Visão da Verdade enxerga além dos 3m. A área Emanação de 3m, presa a uma peça, mostra o que ela vê.", "hidden"];
const PIT = "6m de profundidade. Dá para ver a borda a 3m e parar. Quem está cego ou é arrastado cai e sofre 4d6 de impacto (Reflexos CD 20 evita). Subir de volta exige Atletismo CD 20.";
const light = (what) => `${what} Quem está a até 3m não conta como cego e não consegue se esconder. Apagar ou acender gasta uma ação padrão.`;
const HIGH = "Quem está em cima recebe +2 nos ataques contra quem está embaixo.";
const SLOPE = "Inclinação: subir custa o dobro do deslocamento.";

const PLACES = {
  "Cripta sem nomes": () => {
    const b = fromRows([
      "################",
      "#..#..O..O..#..#",
      "#..#...pp...#..#",
      "#.....####.....#",
      "#..O..#..#..O..#",
      "......#..#......",
      "......#..#......",
      "#..O..#..#..O..#",
      "#..............#",
      "#..#...pp...#..#",
      "#..#..O..O..#..#",
      "################"
    ]);
    return { ...b, party: cols(1, 2, [4, 5, 6, 7]), area: [9, 1, 6, 10], ground: "cripta", name: "Cripta sem nomes", effect: "Uma cripta apertada, sem nenhuma luz. Alguém raspou os nomes de todos os túmulos.", features: [
      DARK, ["Covas abertas", PIT], ["Sarcófagos", "Obstáculo. Dão cobertura."], ["Câmara do meio", "Só tem uma entrada. Boa para emboscar, ruim para fugir."], ["Paredes", "Bloqueiam a passagem e a visão. Entre elas e a escuridão, o inimigo só aparece quando já está perto."], MASTER] };
  },
  "Procissão de velas": () => {
    const b = fromRows([
      "####################",
      "#..................#",
      "#...L.....L....L...#",
      "#..................#",
      "#.....O......O.....#",
      "......O......O......",
      ".........pp.........",
      ".........pp.........",
      "......O......O......",
      "#.....O......O.....#",
      "#..................#",
      "#...L....L.....L...#",
      "#..................#",
      "####################"
    ]);
    return { ...b, party: cols(1, 2, [5, 6, 7, 8]), area: [12, 1, 7, 12], ground: "velas", name: "Procissão de velas", effect: "Candelabros acesos dos dois lados de um corredor. Ninguém sabe quem troca as velas.", features: [
      DARK, ["Candelabros", light("Obstáculo aceso.")], ["Corredor do meio", "É o caminho mais curto e o mais escuro. Há um fosso no centro."], ["Fosso", PIT], ["Colunas", "Obstáculo. Dão cobertura."], MASTER] };
  },
  "Teatro vazio": () => {
    const b = fromRows([
      "##########################",
      "#...............^^^^^^^^^#",
      "#..::::.::::....^^^^^^^^^#",
      "#..::::.::::....^^^^^^^^^#",
      "#............../^^^^^^^^^#",
      "#..::::.::::.../^^^^^^O^^#",
      "#..::::.::::....^^^^^^^^^#",
      "#...............^^^^^^^^^#",
      "................^^^^^^^^^#",
      "................^^^^^^^^^#",
      "#...............^^^^^^^^^#",
      "#..::::.::::....^^^^^^^^^#",
      "#..::::.::::.../^^^^^^O^^#",
      "#............../^^^^^^^^^#",
      "#..::::.::::....^^^^^^^^^#",
      "#..::::.::::....^^^^^^^^^#",
      "#...............^^^^^^^^^#",
      "##########################"
    ]);
    curtain(b, [17, 1, 1, 16], [20, 1, 1, 6], [20, 11, 1, 6]);
    return { ...b, party: cols(1, 2, [7, 8, 9, 10]), area: [16, 1, 9, 16], ground: "teatro", name: "Teatro vazio", effect: "A plateia está vazia, mas alguém aplaude. O palco fica atrás das cortinas pretas.", features: [
      DARK, ["Cortinas pretas", "Quem está do outro lado tem camuflagem total, mesmo ao lado. Atravessar não custa nada."], ["Mantor", "Parado, parece mais uma cortina.", "hidden"], ["Palco", HIGH], ["Degraus", SLOPE], ["Poltronas", "Terreno difícil."], ["Cenários", "Obstáculo. Dão cobertura."], MASTER] };
  },
  "Bosque sem folhas": () => {
    const b = fromRows([
      "T..T..T...T..T..T...T..T.T",
      "..T.....T..:....T.T...T...",
      "T....T....T..T......T...T.",
      "...T...T:.....T..T....:..T",
      ".T....T...T........T.T....",
      "....T......T..T:T......T..",
      "......:.T....T.....T.....T",
      ".........L......T....T....",
      "......T.....T.......L...T.",
      "......T..T.....T..T.......",
      "..........T.:.......T.T...",
      "....T:..T....T..T.........",
      "..T.......T........T..T..T",
      "T...T..T....T..T:....T....",
      "...T.....T:......T.T....T.",
      ".T....T.....T..T......T...",
      "...T....T..T......T.:...T.",
      "T....T........T.T....T...T"
    ]);
    return { ...b, party: cols(1, 2, [6, 7, 8, 9]), area: [14, 1, 11, 16], ground: "bosque", name: "Bosque sem folhas", effect: "Árvores mortas, muito juntas. Não há vento, e mesmo assim os galhos se mexem.", features: [
      DARK, ["Troncos", "Dão cobertura. Dá para subir neles."], ["Lampiões pendurados", light("Alguém os deixou acesos.")], ["Raízes", "Terreno difícil."], MASTER] };
  },
  "Rua das janelas apagadas": () => {
    const b = fromRows([
      "..............................",
      "..............................",
      "..####...#####....#####..####.",
      "..####...#...#....#...#..####.",
      "..####...#...#....#...#..####.",
      "..####...#...D....D...#..####.",
      "..####...#...#....#...#..####.",
      ".........#####....#####.......",
      "...............L..............",
      "......:.................:.....",
      "......:.................:.....",
      "..............L...............",
      ".........#####....#####.......",
      "..####...#...#....#...#..####.",
      "..####...#...D....D...#..####.",
      "..####...#...#....#...#..####.",
      "..####...#...#....#...#..####.",
      "..####...#####....#####..####.",
      "..............................",
      ".............................."
    ]);
    return { ...b, party: cols(1, 2, [8, 9, 10, 11]), area: [18, 1, 12, 18], ground: "rua", name: "Rua das janelas apagadas", effect: "Uma rua de casas iguais. Atrás de cada janela, alguém recua um passo.", features: [
      DARK, ["Postes", light("Dois postes acesos na praça.")], ["Casas abertas", "Quatro têm porta. De dentro delas, dá para ouvir quem passa e atacar pelas costas."], ["Casas fechadas", "Bloqueiam a passagem e a visão."], ["Becos", "Passam por trás das casas e saem na praça pelo outro lado."], ["Entulho", "Terreno difícil."], MASTER] };
  },
  "Passarelas cegas": () => {
    const b = fromRows([
      "......pppppppppppppppppp......",
      "......pppppppppppppppppp......",
      "...O..pppppppppppppppppp..O...",
      "......=========pppp=====......",
      "......=========pppp=====......",
      "......pppppppppppppppppp......",
      "......pppppppppppppppppp......",
      "......pppppp.....ppppppp......",
      "......pppppp.....ppppppp......",
      "......======.....====ppp......",
      "......======.....====ppp......",
      "......pppppp.....ppppppp......",
      "......ppppppp==ppppppppp......",
      "......ppppppp==ppppppppp......",
      "......ppppppp==ppppppppp......",
      "......====ppp===========......",
      "......====ppp===========......",
      "...O..pppppppppppppppppp..O...",
      "......pppppppppppppppppp......",
      "......pppppppppppppppppp......"
    ]);
    return { ...b, party: cols(2, 3, [8, 9, 10, 11]), area: [24, 1, 6, 18], ground: "passarela", name: "Passarelas cegas", effect: "Passarelas saem no escuro sobre um fosso largo. Vozes indicam o caminho certo, e nem todas mentem.", features: [
      DARK, ["Passarelas", "Duas pessoas de largura, sem parapeito. Algumas acabam no ar, e o fim só se vê a 3m."], ["Caminho certo", "Só um vai de um lado ao outro, pela pedra do meio. Nas pontas, dá para saltar com corrida até o outro lado: Atletismo CD 20 na passarela de cima (6m) e CD 15 nas outras (4,5m).", "hidden"], ["Fosso", PIT], ["Pedra do meio", "Chão firme. É por ela que todos passam.", "hidden"], ["Pilares", "Obstáculo. Dão cobertura."], MASTER] };
  }
};

/** Lados trocados: onde o grupo começa e a área dos inimigos. */
const SWAPS = {
  "Cripta sem nomes": { party: cols(13, 14, [4, 5, 6, 7]), area: [1, 1, 6, 10] },
  "Procissão de velas": { party: cols(17, 18, [5, 6, 7, 8]), area: [1, 1, 7, 12] },
  "Teatro vazio": { party: cols(23, 24, [7, 8, 9, 10]), area: [1, 1, 11, 16] },
  "Bosque sem folhas": { party: cols(23, 24, [6, 7, 9, 10]), area: [1, 1, 11, 16] },
  "Rua das janelas apagadas": { party: cols(27, 28, [8, 9, 10, 11]), area: [0, 1, 12, 18] },
  "Passarelas cegas": { party: cols(26, 27, [8, 9, 10, 11]), area: [0, 1, 6, 18] }
};

const BOSSES = {
  35: () => {
    const b = fromRows([
      "##########################",
      "#####......####.......####",
      "###..........#..........##",
      "##......O...............##",
      "#...........##.....O.....#",
      "#....##....####..........#",
      "D....###...####...........",
      "D.....##....##.......O...#",
      "D........................#",
      "D........................#",
      "D.....##....##.......O...#",
      "D....###...####...........",
      "#....##....####..........#",
      "#...........##.....O.....#",
      "##......O...............##",
      "###..........#..........##",
      "#####......####.......####",
      "##########################"
    ]);
    webs(b, [[5, 8], [8, 6], [8, 10], [9, 2], [9, 14], [12, 8], [16, 3], [16, 13], [16, 8]]);
    return { ...b, party: cols(1, 2, [7, 8, 9, 10]), boss: [21, 8], ground: "covil", name: "Covil das vozes", effect: "Três galerias levam ao mesmo lugar. De cada uma delas, a voz de alguém do grupo pede ajuda.", features: [
      ["Vantagem da aranha", "Ela conhece as galerias e chama de um lado para atacar do outro. Quem se separa para procurar a voz cai na teia sozinho.", "hidden"],
      DARK, ["Teias de trevas", "Nove, já armadas, de 3m de lado. Percepção CD 25 enxerga. Quem entra fica enredado e não recupera PV até se soltar: ação completa e Força ou Acrobacia CD 25, ou cortar (10 PV, RD 5). A aranha sente quem toca numa delas.", "hidden"], ["Pilares de rocha", "Bloqueiam a passagem e a visão."], ["Ossadas empilhadas", "Obstáculo. Dão cobertura."], MASTER] };
  },
  40: () => {
    const b = fromRows([
      "##########################",
      "######..............######",
      "####..................####",
      "###....L..........L....###",
      "##......................##",
      "#..........pppp..........#",
      "#........pppppppp........#",
      "........ppp^^^^ppp........",
      "D.......pp^^^^^^pp.......#",
      "D.......pp^^^^^^pp.......#",
      "........ppp^^^^ppp........",
      "#........pppppppp........#",
      "#..........pppp..........#",
      "##......................##",
      "###....L..........L....###",
      "####..................####",
      "######..............######",
      "##########################"
    ]);
    return { ...b, party: cols(1, 2, [7, 8, 9, 10]), boss: [12, 8], ground: "lua", name: "Poço das duas luas", effect: "Um poço redondo com uma pedra no meio. As duas luas lá no alto são olhos, e estão descendo.", features: [
      ["Vantagem da serpente", "Ela voa, e o poço cerca a pedra onde descansa. A escuridão que ela emana cobre as lamparinas a até 6m."],
      DARK, ["Lamparinas", light("Quatro, longe umas das outras.")], ["Poço", PIT], ["Pedra do meio", `${HIGH} O poço tem 3m de largura nos lados: um salto com corrida exige Atletismo CD 10.`], MASTER] };
  },
  45: () => {
    const b = fromRows([
      "############################",
      "#..........................#",
      "#..........................#",
      "#....##......#.......O.....#",
      "#....#.......#.............#",
      "#............#....##.......#",
      "D..................#.......#",
      "D........##................#",
      "D........#.................#",
      "D........#.................#",
      "D........##................#",
      "D..................#.......#",
      "#............#....##.......#",
      "#....#.......#.............#",
      "#....##......#.......O.....#",
      "#..........................#",
      "#..........................#",
      "############################"
    ]);
    return { ...b, party: cols(1, 2, [7, 8, 9, 10]), boss: [23, 8], ground: "olho", name: "Salão do olho", effect: "Um salão de paredes soltas, erguidas por quem tentou se esconder. Não adiantou para eles.", features: [
      ["Vantagem do tirano", "Só ele enxerga o salão inteiro, no escuro e sem limite. O grupo só o vê a até 3m, ou depois que ele ataca, até o turno seguinte dele."],
      DARK, ["Paredes soltas", "Bloqueiam a passagem e a visão, inclusive a dele. Ir de uma parede a outra é o jeito de chegar perto."], ["Blocos caídos", "Obstáculo. Dão cobertura."], ["Petrificação", "Só neste plano, ela acaba no fim do dia."], MASTER] };
  },
  50: () => {
    const b = fromRows([
      "##############################",
      "#............................#",
      "#............................#",
      "#.....L...........L..........#",
      "#............................#",
      "#..........O.................#",
      "#............................#",
      "#............................#",
      "D............OOOO............#",
      "D............OOOO............#",
      "D............OOOO............#",
      "D............OOOO............#",
      "#............................#",
      "#............................#",
      "#..........O.................#",
      "#............................#",
      "#.....L...........L..........#",
      "#............................#",
      "#............................#",
      "##############################"
    ]);
    return { ...b, party: cols(1, 2, [8, 9, 10, 11]), boss: [18, 9], guards: [[22, 5], [22, 14]], ground: "contrato", name: "Mesa do contrato", effect: "Uma mesa comprida, uma pena e um contrato já preenchido com o nome de todos. O credor espera na cabeceira.", features: [
      ["Vantagem do credor", "Com o Manto das Trevas, ele entra numa sombra e sai em outra, em alcance médio. Aqui, tudo o que não está a até 3m de uma luz é sombra."],
      DARK, ["Candelabros", light("Ele não consegue surgir dentro da luz.")], ["Mesa", "Obstáculo. Dá cobertura. O contrato não vale nada, assinado ou não."], ["Cadeiras viradas", "Obstáculo. Dão cobertura."], MASTER] };
  }
};

/** Escuridão faminta: as luzes se apagam, e ninguém enxerga nada. */
function addHunger(place) {
  delete place.marks["dim-light"];
  place.features.unshift(["Escuridão faminta (fenômeno)", "Todos ficam cegos até o fim do combate, inclusive os inimigos: desprevenidos, lentos e com 50% de falha em todo ataque. As luzes se apagam e não acendem de novo."]);
}

const darkMaps = createPlaneMaps({
  theme: "trevas",
  places: PLACES,
  bosses: BOSSES,
  crossings: {},
  swaps: SWAPS,
  shallowTile: "abyss",
  crossingTerrain: new Set(),
  crossingFeature: () => ["", ""],
  addCrossing: addHunger,
  noStartTiles: ["tree", "bridge"],
  cloud: { type: "concealment", label: "Cortina" }
});

export const DARK_PLACE_NAMES = darkMaps.placeNames;
export const DARK_BOSS_FLOORS = darkMaps.bossFloors;
export const getDarkLayout = darkMaps.getLayout;
export const createDarkTacticalMap = darkMaps.createTacticalMap;
