import { board, cols, createPlaneMaps } from "./planeMaps.js";

// Desenhos aprovados pelo PO em 04/12/2026 (recursos/…/31-40/lugares-da-agua).
/** Bolha de ar de 2 × 2 quadrados. */
function addBubble({ w, smoke }, x, y) {
  for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) smoke.push((y + dy) * w + x + dx);
}

const DEEP = "Nadar: ação de movimento e Atletismo CD 10 para avançar metade do deslocamento. Se falhar por 5 ou mais, afunda.";
const ICE = "À metade do deslocamento, sem teste. Andar normalmente ou investir exige Acrobacia CD 15, e sofrer dano exige Acrobacia com CD igual ao dano. Quem falha cai e desliza 1d4 × 1,5 m.";
const SHALLOW = "Terreno difícil.";

const PLACES = {
  "Banco de gelo fino": () => {
    const b = board(30, 20);
    for (let y = 0; y < 20; y++) for (let x = 0; x < 30; x++) if (Math.abs(x - 14.5 - Math.sin(y * .55) * 1.3) < 6) b.set(x, y, "frozen-river");
    for (let x = 7; x < 24; x++) { const a = Math.round(4 + Math.sin(x * .6) * 1.2), c = Math.round(15 + Math.cos(x * .5) * 1.2);
      for (const y of [a, a + 1, a + 2, c, c + 1, c + 2]) if (b.get(x, y) === "frozen-river") b.set(x, y, "ice"); }
    b.many("deep-water", [[12, 9, 2, 2], [16, 10, 2, 2], [14, 12, 2, 1], [18, 8]]);
    b.many("obstacle", [[6, 3, 1, 2], [6, 13, 2, 1], [4, 17, 2, 1], [5, 9], [23, 4, 2, 1], [23, 9, 1, 2], [24, 14, 1, 2], [14, 1, 2, 1], [11, 12], [17, 13], [15, 7]]);
    b.many("difficult", [[4, 1, 3, 2], [4, 11, 2, 2], [2, 15, 3, 2], [23, 1, 3, 2], [25, 7, 2, 2], [22, 16, 3, 2]]);
    return { ...b, party: cols(3, 1, [6, 8, 10, 12]), area: [22, 2, 8, 16], ground: "neve", name: "Banco de gelo fino", effect: "O caminho curto passa pelo gelo fino. As duas trilhas de gelo firme dão a volta.", features: [
      ["Gelo fino (rio congelado)", `${ICE} Se deslizar e rolar 1 no d4, o gelo quebra: ele afunda e sofre 1d6 de frio por rodada. Sair exige um buraco e uma ação de movimento. Abrir um buraco exige 10 de dano de impacto ou fogo.`],
      ["Gelo firme", "Os mesmos testes, mas não quebra."], ["Buracos", "Água profunda. 1d6 de frio por rodada."], ["Blocos de gelo", "Obstáculo. Dão cobertura."], ["Neve fofa", "Terreno difícil."]] };
  },
  "O poço azul": () => {
    const b = board(26, 18);
    for (let y = 0; y < 18; y++) for (let x = 0; x < 26; x++)
      if (Math.abs((x - 12.5) / 13.6) ** 3.4 + Math.abs((y - 8.5) / 9.3) ** 3.4 + Math.sin(x * 1.1 + y * .9) * .05 > 1) b.set(x, y, "wall");
    b.many("obstacle", [[6, 5, 2, 1], [6, 12, 1, 2], [10, 8, 1, 2], [12, 3], [13, 15, 2, 1], [15, 8, 1, 2], [18, 12, 2, 1], [19, 4, 1, 2]]);
    b.blob("foliage", 10.5, 13.5, 2.3, 1.8); b.blob("foliage", 15, 4.5, 2.2, 1.7); b.blob("foliage", 20.5, 9, 1.7, 2); b.blob("foliage", 5, 9, 1.2, 1.4);
    [[8, 2], [8, 10], [4, 14], [17, 7], [17, 15], [22, 3]].forEach(([x, y]) => addBubble(b, x, y));
    return { ...b, party: cols(3, 2, [6, 7, 10, 11]), area: [17, 2, 7, 14], ground: "fundo", name: "Fundo do poço", effect: "O combate inteiro acontece debaixo d’água.", features: [
      ["Submersos", "Quem não tem natação não fala nem lança magia e sofre –2 nos ataques e –5 em Percepção. Ataque à distância só com bestas, redes e armas de arremesso de perfuração. Corte e impacto causam metade do dano."],
      ["Nadar", "Ação de movimento e Atletismo CD 10 para avançar metade do deslocamento. Quem tem natação não testa."],
      ["Fôlego", "Dura 1 + Constituição rodadas. Depois, Fortitude CD 15 (+1 por teste anterior) a cada rodada. Quem falha cai a 0 PV."],
      ["Bolhas de ar", "Seis, cada uma com 2 × 2 quadrados. Dentro delas valem as regras de fora d’água: dá para respirar, falar, lançar magia e atirar. Quem está na água tem camuflagem e cobertura leves contra quem está na bolha."],
      ["Colunas de coral", "Obstáculo. Dão cobertura."], ["Algas", "Terreno difícil."]] };
  },
  "Recife na maré baixa": () => {
    const b = board(30, 20);
    b.blob("water", 11, 4.2, 6.4, 6.2); b.blob("water", 19, 15.2, 6.4, 6.4);
    b.blob("deep-water", 11, 3.6, 4.6, 4.7, ["water"]); b.blob("deep-water", 19, 15.8, 4.6, 4.9, ["water"]);
    b.blob("water", 7, 15, 2.6, 1.8); b.blob("water", 23, 4, 2.6, 1.8);
    b.many("obstacle", [[5, 7, 2, 1], [8, 12, 1, 2], [12, 12, 2, 1], [11, 16, 1, 2], [16, 7, 2, 1], [18, 3, 1, 2], [21, 8, 1, 2], [24, 13, 2, 1], [4, 3], [25, 7], [14, 9, 1, 2]]);
    b.many("difficult", [[9, 14, 2, 2], [13, 14, 1, 3], [15, 4, 2, 2], [19, 6, 2, 1], [4, 12, 2, 2], [25, 9, 2, 2], [3, 17, 3, 1], [25, 2, 2, 1]]);
    return { ...b, party: cols(3, 1, [6, 8, 10, 12]), area: [22, 2, 8, 15], ground: "coral", name: "Recife descoberto pela maré", effect: "Duas lagoas fecham o caminho reto. A passagem faz uma curva entre elas.", features: [
      ["Lagoas", `Água profunda. ${DEEP}`], ["Beira das lagoas e poças", SHALLOW], ["Paredes de coral", "Obstáculo. Dão cobertura."], ["Coral vivo", "Terreno difícil."]] };
  },
  "Cais afundado": () => {
    const b = board(26, 18, "deep-water");
    b.rect("floor", 0, 0, 5, 18); b.rect("water", 5, 0, 1, 18);
    b.rect("deck", 5, 7, 7, 4); b.rect("deck", 14, 7, 5, 4);
    b.many("deck", [[8, 2, 3, 5], [8, 1, 11, 3], [16, 1, 3, 6]]);
    b.many("deck", [[9, 13, 9, 3], [10, 12, 6, 1], [10, 16, 6, 1], [9, 11, 2, 2], [15, 11, 3, 2]]);
    b.rect("deck", 19, 3, 7, 12);
    b.many("obstacle", [[2, 3, 2, 1], [2, 14, 2, 1], [4, 6], [4, 11], [10, 7], [10, 10], [13, 1], [12, 14, 2, 1], [17, 4], [21, 5, 1, 2], [21, 11, 1, 2], [24, 8, 1, 2], [16, 8]]);
    b.many("difficult", [[14, 2, 2, 2], [10, 15, 2, 1], [16, 13, 1, 2], [22, 3, 2, 1], [22, 14, 2, 1], [1, 9, 1, 2]]);
    return { ...b, party: cols(3, 1, [5, 7, 10, 12]), area: [18, 3, 8, 12], name: "Cais quebrado", effect: "O cais partiu no meio. Os desvios passam pelas tábuas de cima ou pelo casco afundado, embaixo.", features: [
      ["Água profunda", DEEP], ["Vão do cais", "3 m. Saltar com corrida de 6 m: Atletismo CD 10. Sem corrida, CD 20."],
      ["Tábuas e casco", "Chão firme. Quem nada pode atacar pelos lados."], ["Caixas, mastros e postes", "Obstáculo. Dão cobertura."], ["Tábuas soltas e entulho", "Terreno difícil."]] };
  },
  "Gruta de gelo": () => {
    const b = board(20, 14, "wall");
    b.many("floor", [[0, 4, 8, 7], [1, 3, 6, 9], [2, 2, 4, 1]]);
    b.many("floor", [[11, 2, 9, 9], [12, 1, 6, 11], [13, 12, 4, 1]]);
    b.many("floor", [[7, 5, 5, 4], [7, 11, 5, 2], [6, 10, 2, 2], [11, 10, 2, 2]]);
    b.blob("ice", 9.5, 6.5, 4.4, 2.6); b.blob("ice", 15, 8.5, 2.6, 1.9);
    b.many("obstacle", [[5, 4], [6, 8], [9, 6], [13, 3], [12, 8], [16, 5, 1, 2], [17, 10], [3, 10]]);
    b.many("difficult", [[2, 2, 3, 1], [8, 11, 2, 2], [14, 1, 3, 1], [18, 3, 2, 2]]);
    return { ...b, party: cols(2, 0, [4, 5, 7, 9]), area: [12, 1, 8, 11], ground: "gruta", name: "Gruta de gelo", effect: "Duas câmaras ligadas por uma passagem de gelo e por um túnel lateral.", features: [
      ["Gelo", ICE], ["Túnel", "Contorna a passagem de gelo. Dois quadrados de largura."], ["Paredes da gruta", "Bloqueiam a passagem e a visão."], ["Colunas de gelo", "Obstáculo. Dão cobertura."], ["Neve fofa", "Terreno difícil."]] };
  },
  "Cisterna alagada": () => {
    const b = board(20, 14, "wall");
    b.rect("floor", 1, 1, 18, 12); b.many("door", [[0, 6, 1, 2], [19, 6, 1, 2]]);
    b.rect("water", 5, 3, 10, 8); b.many("advantage", [[6, 1, 8, 2], [6, 11, 8, 2]]);
    b.many("slope", [[5, 1, 1, 2], [14, 1, 1, 2], [5, 11, 1, 2], [14, 11, 1, 2]]);
    b.many("obstacle", [[6, 4], [9, 4, 2, 1], [13, 4], [6, 9], [9, 9, 2, 1], [13, 9], [3, 3], [16, 3], [3, 10], [16, 10]]);
    b.many("difficult", [[1, 1, 2, 2], [17, 1, 2, 2], [1, 11, 2, 2], [17, 11, 2, 2]]);
    return { ...b, party: cols(3, 1, [4, 6, 7, 9]), area: [12, 3, 7, 8], name: "Cisterna", effect: "Um tanque raso entre duas passarelas altas.", features: [
      ["Tanque", "Água rasa, terreno difícil."], ["Passarelas", "Quem está em cima recebe +2 nos ataques contra quem está embaixo. Os degraus são terreno difícil para subir. Escalar pela frente exige Atletismo CD 20."],
      ["Pilares", "Obstáculo. Dão cobertura."], ["Entulho", "Terreno difícil."]] };
  }
};

const BOSSES = {
  35: () => {
    const b = board(24, 16, "difficult");
    for (let x = 0; x < 24; x++) { b.rect("cliff", x, 0, 1, Math.round(1.5 + Math.sin(x * .7) * .6)); const c = Math.round(1.5 + Math.cos(x * .6) * .6); b.rect("cliff", x, 16 - c, 1, c); }
    b.many("cliff", [[23, 0, 1, 5], [23, 11, 1, 5]]);
    b.rect("floor", 0, 5, 5, 6);
    for (let x = 5; x < 24; x++) b.rect("floor", x, Math.round(7 + Math.sin((x - 5) * .55) * 2.2), 1, 2);
    b.many("obstacle", [[8, 3, 1, 2], [9, 12, 2, 1], [12, 6, 1, 2], [14, 11, 1, 2], [15, 3, 2, 1], [20, 4, 1, 2], [20, 11, 2, 1]]);
    return { ...b, party: cols(4, 2, [5, 7, 8, 10]), boss: [17, 7], ground: "trilha", name: "Passo da nevasca", effect: "Um desfiladeiro coberto de neve. Só uma trilha estreita está batida.", features: [
      ["Vantagem do elfo", "A neve funda não o atrapalha: ele anda 12 m e investe por cima dela. Ele cruza o passo numa investida e usa o Bote na primeira rodada."],
      ["Neve funda", "Terreno difícil para o grupo. Não dá para investir por ela."], ["Trilha batida", "Dois quadrados de largura. Nela, o grupo anda junto, e a Bênção do Frio pega quem fica ao lado dele."],
      ["Pedras de gelo", "Obstáculo. Dão cobertura."], ["Paredões", "Bloqueiam a passagem e a visão."]] };
  },
  40: () => {
    const b = board(26, 18, "wall");
    b.rect("floor", 1, 1, 24, 16); b.rect("door", 0, 7, 1, 4);
    b.rect("water", 6, 1, 9, 16); b.rect("floor", 6, 8, 8, 2);
    b.rect("deep-water", 15, 4, 2, 10); b.many("slope", [[15, 1, 2, 3], [15, 14, 2, 3]]);
    b.rect("advantage", 17, 1, 8, 16);
    b.many("obstacle", [[7, 3, 1, 4], [7, 11, 1, 4], [10, 3, 1, 4], [10, 11, 1, 4], [13, 4, 1, 3], [13, 11, 1, 3], [20, 3, 1, 2], [20, 13, 1, 2], [23, 7, 1, 4]]);
    return { ...b, party: cols(3, 1, [7, 8, 9, 10]), boss: [18, 8], name: "Teatro das marés", effect: "Um teatro alagado. A nereida espera no palco.", features: [
      ["Vantagem da nereida", "Ela nada no ar: atravessa a plateia e o fosso a 18 m, sem tocar na água. O grupo só chega ao palco pelas escadas dos cantos ou nadando."],
      ["Palco", "Quem está em cima recebe +2 nos ataques contra quem está embaixo. Subir pelo fosso exige Atletismo CD 20."],
      ["Fosso da orquestra", `Água profunda. ${DEEP}`], ["Escadas", "Terreno difícil para subir."], ["Plateia alagada", "Água rasa, terreno difícil. O corredor do meio está seco, mas termina no fosso."], ["Bancos e cenário", "Obstáculo. Dão cobertura."]] };
  },
  45: () => {
    const b = board(30, 20, "wall");
    b.rect("floor", 1, 1, 28, 18); b.many("door", [[0, 8, 1, 4], [29, 8, 1, 4]]);
    b.rect("water", 12, 3, 13, 14); b.many("floor", [[12, 3, 2, 2], [23, 3, 2, 2], [12, 15, 2, 2], [23, 15, 2, 2]]);
    b.rect("deep-water", 14, 5, 9, 10); b.many("water", [[14, 5], [22, 5], [14, 14], [22, 14]]);
    b.many("deep-water", [[6, 3, 3, 3], [6, 14, 3, 3], [9, 8, 3, 4]]);
    b.many("obstacle", [[4, 5, 1, 2], [4, 13, 1, 2], [11, 1, 1, 2], [11, 17, 1, 2], [18, 1, 2, 1], [18, 18, 2, 1], [26, 5, 1, 2], [26, 13, 1, 2]]);
    b.many("difficult", [[1, 1, 2, 2], [1, 17, 2, 2], [27, 1, 2, 2], [27, 17, 2, 2]]);
    return { ...b, party: cols(3, 1, [7, 9, 10, 12]), boss: [15, 7], guards: [[7, 5], [7, 14], [9, 9]], name: "Salão do poço", effect: "Um poço sem fundo no meio do salão e três bocas menores em volta da entrada.", features: [
      ["Vantagem do kraken", "Ele começa no fundo do poço, e só os tentáculos podem ser atacados. Eles saem pelas três bocas, dos dois lados e na frente do grupo. Da beira das bocas, o corpo a corpo alcança os tentáculos."],
      ["Quando ele emerge", "Com os três tentáculos destruídos, o kraken sobe no poço. Ele nada no ar e pode sair dele."],
      ["Poço e bocas", `Água profunda. ${DEEP}`], ["Beira do poço", "Água rasa, terreno difícil."], ["Colunas", "Obstáculo. Dão cobertura."], ["Entulho", "Terreno difícil."]] };
  },
  50: () => {
    const b = board(30, 20, "water");
    for (let x = 0; x < 30; x++) { const a = Math.round(1.6 + Math.sin(x * .8) * .7), c = Math.round(1.6 + Math.cos(x * .7) * .7); b.rect("deep-water", x, 0, 1, a); b.rect("deep-water", x, 20 - c, 1, c); }
    for (let y = 0; y < 20; y++) { const a = Math.round(2.2 + Math.sin(y * .9) * .7); b.rect("deep-water", 30 - a, y, a, 1); }
    b.blob("floor", 0, 9.5, 5.6, 6.2, ["water", "deep-water"]);
    b.many("advantage", [[9, 4, 3, 3], [9, 13, 3, 3], [23, 3, 3, 2], [23, 15, 3, 2]]);
    b.many("obstacle", [[4, 6], [4, 13], [13, 3], [14, 16], [17, 3, 2, 1], [18, 16, 2, 1]]);
    b.many("difficult", [[2, 5, 2, 1], [2, 14, 2, 1]]);
    return { ...b, party: cols(3, 1, [7, 9, 10, 12]), boss: [16, 7], guards: [[13, 7], [13, 12]], name: "Olho da tempestade", effect: "Uma planície alagada no meio de uma tempestade que nunca para.", features: [
      ["Vantagem do namasqall", "Ele nada a 18 m por cima da água rasa, onde o grupo anda devagar. O Maremoto empurra 6 m: perto da borda, para a água profunda."],
      ["Tempestade", "Ela vem com ele: –10 em Percepção e –5 nos ataques à distância. Sem raios."], ["Água rasa", "Terreno difícil."], ["Água profunda", "Agitada. Nadar exige Atletismo CD 15. Se falhar por 5 ou mais, afunda."],
      ["Rochedos", "Chão firme. Quem está em cima recebe +2 nos ataques contra quem está embaixo."], ["Pedras", "Obstáculo. Dão cobertura."], ["Cascalho", "Terreno difícil."]] };
  }
};

/** Correnteza: coluna em que ela entra (alto do mapa) e em que sai. */
const CURRENTS = {
  "Banco de gelo fino": { from: 7, to: 5 }, "O poço azul": { from: 10, to: 13 }, "Recife na maré baixa": { from: 13, to: 16 },
  "Cais afundado": { from: 6, to: 6 }, "Gruta de gelo": { from: 8, to: 9 }, "Cisterna alagada": { from: 8, to: 10 }
};
/** Lados trocados: onde o grupo começa e a área dos inimigos. */
const SWAPS = {
  "Banco de gelo fino": { party: cols(26, 28, [6, 8, 10, 12]), area: [0, 2, 8, 16] }, "O poço azul": { party: cols(22, 23, [6, 7, 10, 11]), area: [2, 2, 7, 14] },
  "Recife na maré baixa": { party: cols(26, 28, [6, 8, 10, 12]), area: [0, 2, 8, 15] }, "Cais afundado": { party: cols(22, 25, [6, 8, 9, 11]), area: [0, 2, 8, 14] },
  "Gruta de gelo": { party: cols(17, 19, [4, 6, 7, 8]), area: [0, 2, 8, 10] }, "Cisterna alagada": { party: cols(16, 18, [4, 6, 7, 9]), area: [1, 3, 7, 8] }
};

const waterMaps = createPlaneMaps({
  theme: "agua",
  places: PLACES,
  bosses: BOSSES,
  crossings: CURRENTS,
  swaps: SWAPS,
  shallowTile: "current",
  crossingTerrain: new Set(["floor", "difficult", "obstacle", "slope", "advantage", "water", "deep-water", "ice", "frozen-river", "deck", "foliage"]),
  crossingFeature: ({ flipV }) => ["Correnteza (fenômeno)", `Água corrente de ponta a ponta. Quem terminar a rodada nela é arrastado 1d6 × 3 m para a borda de ${flipV ? "cima" : "baixo"} do mapa. Quem chega à borda para ali. Nadar nela exige Atletismo CD 15, ou CD 20 depois de um arrasto de mais de 9 m. Quem tem natação não é arrastado.`],
  hasFlow: true,
  cloud: { type: "air-bubble", label: "Bolha de ar" }
});

export const WATER_PLACE_NAMES = waterMaps.placeNames;
export const WATER_BOSS_FLOORS = waterMaps.bossFloors;
export const getWaterLayout = waterMaps.getLayout;
export const getWaterVariation = waterMaps.getVariation;
export const createWaterTacticalMap = waterMaps.createTacticalMap;
