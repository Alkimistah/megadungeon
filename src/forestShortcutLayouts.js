// Os 9 mapas do atalho da floresta (andares 11–19). Grade 20×14.
// Legenda: . chão · T árvore · f folhagem · d terreno difícil · A vantagem/elevação
// s inclinação suave · S inclinação íngreme · C penhasco · p fosso · b ponte
// w água rasa · ~ correnteza · m lodaçal · o obstáculo/cobertura · c clareira
const TILES = {
  ".": "floor", T: "tree", f: "foliage", d: "difficult", A: "advantage", s: "gentle-slope",
  S: "steep-slope", C: "cliff", p: "pit", b: "bridge", w: "water", "~": "current",
  m: "swamp", o: "obstacle", c: "clearing"
};

export const FOREST_SHORTCUT_ENCOUNTERS = { 11: 1, 12: 1, 13: 1, 14: 1, 15: 2, 16: 2, 17: 2, 18: 3, 19: 3 };

function layout(floor, name, terrainName, description, rows, party, [minX, minY, maxX, maxY], enemyTiles, options = {}) {
  if (rows.length !== 14 || rows.some(row => row.length !== 20)) throw new Error(`Mapa ${floor} fora da grade 20×14.`);
  const zones = [];
  rows.forEach((row, y) => {
    let x = 0;
    while (x < 20) {
      const char = row[x];
      let end = x;
      while (end + 1 < 20 && row[end + 1] === char) end += 1;
      if (char !== ".") zones.push({ tile: TILES[char], x, y, width: end - x + 1, height: 1 });
      x = end + 1;
    }
  });
  const [px, py] = party;
  return {
    floor, name, terrainName, description, rows,
    tacticalLayout: {
      partyPositions: [[px, py], [px + 1, py], [px, py + 1], [px + 1, py + 1]],
      enemyArea: { minX, minY, maxX, maxY },
      keepFootprintsInEnemyArea: true,
      enemyTiles,
      zones,
      ...options
    }
  };
}

export const forestShortcutLayouts = {
  11: layout(11, "Trilha da emboscada", "Floresta",
    "A trilha corta a mata ao meio. Os inimigos esperam escondidos nas folhagens elevadas dos dois lados, à frente do grupo.", [
    "TTfTT.TTfffTTfffTTTT",
    "Tf..T..ffAAff.fAAffT",
    "T...TT..fAAf..fAAf.T",
    ".T.....T.ff.T..ff.TT",
    "..T..T.....T....T..T",
    "....................",
    "....................",
    "....................",
    "..T...T.....T....T..",
    ".T....T.ff..T.ff..TT",
    "T..T...fAAf..fAAf..T",
    "Tf..T..fAAff.fAAff.T",
    "TTf.TT.TffTTTffTTTTT",
    "TTTTTTTTTTTTTTTTTTTT"
  ], [1, 5], [8, 0, 18, 12], ["advantage", "foliage"]),
  12: layout(12, "Clareira cercada", "Floresta",
    "O grupo entra numa clareira aberta. Os inimigos ocupam a linha de árvores do outro lado, com folhagem e pontos altos.", [
    "TTTTTffTTTTTffTTTTTT",
    "TffTTf.ffAAff.ffAAfT",
    "T....TTccccccTTfAAfT",
    "T...TcccccccccTff..T",
    "...TcccccccccccT...T",
    "...ccccccccccccT.ff.",
    "...ccccccccccccc.fAA",
    "...ccccccccccccc.fAA",
    "...ccccccccccccT.ff.",
    "T..TcccccccccccT...T",
    "T...TcccccccccTff..T",
    "T....TTccccccTTfAAfT",
    "TffTTf.ffAAff.ffAAfT",
    "TTTTTffTTTTTffTTTTTT"
  ], [1, 6], [9, 0, 19, 13], ["advantage", "foliage"]),
  13: layout(13, "Vau vigiado", "Aquático",
    "O único vau atravessa a correnteza. Na outra margem, os inimigos esperam no barranco, atrás de pedras e folhagem.", [
    "TT..T..~~~~~..AAffTT",
    "T.....w~~~~~w.AAff.T",
    ".T...ww~~~~~ww..fT..",
    "....ww~~~~~~~ww....T",
    "T...w~~~~~~~~~w.ffAA",
    "....wwwwwwwwwwww.fAA",
    "....wwwwwwwwwwww.o..",
    "....wwwwwwwwwwww.o..",
    "....w~~~~~~~~~w..fAA",
    "T...ww~~~~~~~ww..fAA",
    ".T...ww~~~~~ww...T..",
    "T.....w~~~~~w..AAff.",
    "TT..T..~~~~~...AAffT",
    "TTT...~~~~~~~..TTTTT"
  ], [1, 6], [15, 0, 19, 13], ["advantage", "foliage"]),
  14: layout(14, "Encosta dos arqueiros", "Colinas",
    "O grupo começa no pé da colina, em terreno irregular. Uma subida íngreme e uma encosta suave levam à crista, onde os inimigos atiram do alto.", [
    "AAAAAAAAAAAAAAAAAAAA",
    "AAAAAAAAAAAAAAAAAAAA",
    "SSSSSSSSSSSSSSSSSSSS",
    "SSSSSSSSSSSSSSSSSSSS",
    "ssssssssssssssssssss",
    "ssssssssssssssssssss",
    "ssssssssssssssssssss",
    "...ddd.....dddd.....",
    "..o.ddd...o...ddd...",
    ".dddd.....ddd.......",
    "......dd.....o..ddd.",
    "......ddd.......dd..",
    "....dd.....o....ddd.",
    "..ddd.....ddd......."
  ], [2, 11], [0, 0, 19, 3], ["advantage"], { preferRanged: true }),
  15: layout(15, "Ponte de troncos", "Colinas",
    "Um fosso corta a trilha. A única passagem é uma ponte estreita, e os inimigos guardam a saída dela, atrás de cobertura.", [
    "TT......CppC...AA.TT",
    "T.......CppC..oAA..T",
    "..T.....CppC.......f",
    "........CppC..ffo...",
    "...T....CppC..ff..AA",
    "........CppC....o.AA",
    "........bbbb........",
    "........bbbb........",
    "........CppC....o.AA",
    "...T....CppC..ff..AA",
    "........CppC..ffo...",
    "..T.....CppC.......f",
    "T.......CppC..oAA..T",
    "TT......CppC...AA.TT"
  ], [1, 6], [12, 0, 19, 13], ["advantage", "foliage"]),
  16: layout(16, "Pântano de raízes", "Pântano",
    "O grupo afunda no lodaçal. Os inimigos estão em ilhotas secas e elevadas, cercadas de água e folhagem.", [
    "mmmwwwmmmwwwmm..fmmw",
    "mmTmmwwmmmwm..AA.fmw",
    "mmmmmwwwmmmm.AAAf.mm",
    "wwmmmmwwwmmmm....mmw",
    "wwwmmTmmwwwmmmwwmmmw",
    "..mmmmmmmwwwwmm..f.m",
    "..mmmwwmmmTmmm..AAfm",
    "..mmmwwmmmmmmm..AAfm",
    "..mmmmmmmwwwmm...f.m",
    "wwwmmTmmwwwmmmwwmmmw",
    "wwmmmmwwwmmmm....mmw",
    "mmmmmwwwmmmm.AAAf.mm",
    "mmTmmwwmmmwm..AA.fmw",
    "mmmwwwmmmwwwmm..fmmw"
  ], [0, 6], [12, 0, 19, 13], ["advantage", "foliage", "floor"]),
  17: layout(17, "Desfiladeiro", "Colinas",
    "Um corredor estreito entre paredões altos. Os inimigos atacam do alto das bordas, e uma rampa íngreme no fim do corredor leva para fora.", [
    "TT....AAAA.AAAA..TTT",
    "T....AAAAA.AAAAA...T",
    "CCCCCCCCCCCCCCCCSS..",
    "CCCCCCCCCCCCCCCCSS..",
    "CCCCCCCCCCCCCCCCSS..",
    "dd.......o...SSS.o..",
    "..........d..SSS....",
    "dd.......o...SSS.o..",
    "CCCCCCCCCCCCCCCCSS..",
    "CCCCCCCCCCCCCCCCSS..",
    "CCCCCCCCCCCCCCCCSS..",
    "T....AAAAA.AAAAA...T",
    "TT....AAAA.AAAA..TTT",
    "TTTTTTTTTTTTTTTTTTTT"
  ], [0, 6], [5, 0, 19, 12], ["advantage", "steep-slope"], { preferRanged: true }),
  18: layout(18, "Toca sob as raízes", "Floresta",
    "Troncos caídos formam trincheiras na mata fechada. Na frente do grupo, a vegetação rasteira atrasa o avanço, e os inimigos atiram de trás da cobertura.", [
    "TTTfTTTTffTTTfffTTTT",
    "T..........ff.oo.ffT",
    "T..T...T...ooo..fAAT",
    "T.....dddd......fAA.",
    "..T..ddddddd.oo.....",
    "......dddddd.oo..ff.",
    "......dddddd.....fAA",
    "......dddddd.oo..fAA",
    "......dddddd.oo..ff.",
    "..T..ddddddd........",
    "T.....dddd......fAA.",
    "T..T...T...ooo..fAAT",
    "T..........ff.oo.ffT",
    "TTTfTTTTffTTTfffTTTT"
  ], [1, 6], [12, 0, 19, 13], ["advantage", "foliage"]),
  19: layout(19, "Escarpa do rio", "Aquático",
    "O grupo precisa cruzar a correnteza e subir a escarpa. Os inimigos esperam na crista, de onde veem o rio inteiro.", [
    "TTAAAAAoAAAAAoAAAATT",
    "T.AAAAAAAAAAAAAAAA.T",
    "..SSSSSSSSSSSSSSSS..",
    "..SSSSoSSSSSSoSSSS..",
    "....ff.......ff.....",
    "~~~~~~~ww~~~~~~~~~~~",
    "~~~~~~~ww~~~~~ww~~~~",
    "~~~~~~~ww~~~~~ww~~~~",
    "~~~~~~~~~~~~~~ww~~~~",
    "....ff.......ff.....",
    "....................",
    "..T......o......T...",
    "....................",
    "TT...............TTT"
  ], [4, 11], [0, 0, 19, 3], ["advantage"])
};

export function getForestShortcutLayout(floor) {
  return Object.hasOwn(forestShortcutLayouts, floor) ? forestShortcutLayouts[floor] : null;
}
