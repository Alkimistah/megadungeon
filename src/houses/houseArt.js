// Desenho dos cômodos em corte (200 × 150, chão em y = 150). Só texto constante: nomes digitados nunca entram aqui.
const C = { wood: "#7a5a32", dark: "#5b4126", lit: "#9a7444", metal: "#8b8f96", metalD: "#55595f", red: "#7c3b33", redL: "#9c4b40", blue: "#3f5a6e", blueL: "#4c6c82", paper: "#d8c8a4", glow: "#f2c66d", stone: "#6c6359", stoneD: "#4d463f", green: "#4e6b3c", greenL: "#6d8c50", wall: "#5a4532", fire: "#c0612b", ink: "#2b2119", sky: "#26384a", water: "#8fb6c9", sack: "#a8946a", violet: "#8a6fb0" };
const BOOKS = ["#7c3b33", "#3f5a6e", "#4e6b3c", "#8a6d2f", "#5c3f6b"];
const r = (x, y, w, h, fill, rx = 0) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${fill}"/>`;
const c = (x, y, radius, fill) => `<circle cx="${x}" cy="${y}" r="${radius}" fill="${fill}"/>`;
const p = (d, fill) => `<path d="${d}" fill="${fill}"/>`;
const s = (d, stroke, width = 3) => `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${width}"/>`;
const rep = (n, draw) => Array.from({ length: n }, (_, i) => draw(i)).join("");

// Cada peça recebe o x do canto esquerdo.
export const PIECES = {
  estante: (x) => r(x, 30, 56, 120, C.dark) + rep(4, (j) => r(x, 56 + j * 30, 56, 4, C.wood) + rep(6, (i) => r(x + 4 + i * 8.3, 40 + j * 30 + (i + j) % 3, 7, 16 - (i + j) % 3, BOOKS[(i + j * 2) % 5]))),
  frascos: (x) => r(x, 46, 56, 104, C.dark) + rep(3, (j) => r(x, 76 + j * 32, 56, 4, C.wood) + rep(4, (i) => r(x + 5 + i * 13, 62 + j * 32, 9, 14, [C.green, C.violet, C.fire, C.water][(i + j) % 4], 3))),
  mesa: (x) => r(x, 104, 64, 7, C.lit) + r(x + 5, 111, 6, 39, C.dark) + r(x + 53, 111, 6, 39, C.dark) + r(x + 22, 98, 18, 6, C.paper),
  mesao: (x) => r(x, 106, 96, 9, C.lit) + r(x + 10, 115, 8, 35, C.dark) + r(x + 78, 115, 8, 35, C.dark) + r(x + 16, 101, 60, 5, C.paper) + rep(3, (i) => r(x + 24 + i * 18, 93, 5, 9, [C.red, C.blue, C.red][i])),
  bancada: (x) => r(x, 100, 90, 8, C.lit) + r(x + 5, 108, 6, 42, C.dark) + r(x + 79, 108, 6, 42, C.dark) + r(x + 12, 90, 20, 10, C.metalD) + r(x + 50, 86, 16, 14, C.paper) + r(x, 40, 90, 32, C.dark) + rep(5, (i) => r(x + 10 + i * 17, 46, 5, 14 + (i % 3) * 4, i % 2 ? C.metal : C.lit)),
  bigorna: (x) => p(`M${x + 8} 150L${x + 12} 130H${x + 34}L${x + 38} 150Z`, C.dark) + p(`M${x} 112H${x + 50}L${x + 40} 122L${x + 34} 130H${x + 12}Z`, C.metalD),
  forja: (x) => r(x, 84, 60, 66, C.stoneD) + r(x + 18, 0, 24, 84, C.stoneD) + p(`M${x + 10} 140V116Q${x + 30} 92 ${x + 50} 116V140Z`, C.ink) + p(`M${x + 16} 140Q${x + 24} 112 ${x + 30} 124Q${x + 36} 108 ${x + 44} 140Z`, C.fire) + p(`M${x + 24} 140Q${x + 30} 122 ${x + 37} 140Z`, C.glow),
  cama: (x) => r(x, 92, 8, 58, C.dark) + r(x, 118, 86, 18, C.red, 4) + r(x + 10, 109, 24, 12, C.paper, 5) + r(x + 40, 114, 46, 14, C.redL, 3) + r(x + 78, 130, 8, 20, C.dark),
  beliche: (x) => r(x, 56, 6, 94, C.dark) + r(x + 74, 56, 6, 94, C.dark) + rep(2, (i) => r(x, 82 + i * 44, 80, 10, C.blue) + r(x + 8, 75 + i * 44, 20, 8, C.paper, 3)),
  maca: (x) => r(x, 112, 76, 12, C.paper, 3) + r(x + 4, 104, 20, 9, "#efe6cf", 4) + r(x + 6, 124, 5, 26, C.metalD) + r(x + 65, 124, 5, 26, C.metalD) + r(x + 46, 112, 5, 12, C.redL),
  banheira: (x) => p(`M${x} 122H${x + 56}L${x + 50} 146H${x + 6}Z`, C.metal) + `<ellipse cx="${x + 28}" cy="122" rx="28" ry="5" fill="${C.water}"/>`,
  tina: (x) => p(`M${x} 112H${x + 50}L${x + 44} 150H${x + 6}Z`, C.wood) + r(x + 2, 122, 46, 4, C.metalD) + `<ellipse cx="${x + 25}" cy="112" rx="25" ry="5" fill="${C.water}"/>`,
  piscina: (x) => r(x, 120, 112, 30, C.stone) + r(x + 8, 124, 96, 26, C.water) + rep(3, (i) => s(`M${x + 24 + i * 30} 112q8-12 0-24q-8-12 0-24`, "#c9d6da", 4)),
  poltrona: (x) => p(`M${x} 150V112Q${x} 98 ${x + 14} 98H${x + 30}Q${x + 44} 98 ${x + 44} 112V150Z`, C.blue) + r(x - 3, 122, 50, 14, C.blueL, 4),
  banco: (x) => r(x, 126, 54, 7, C.stone) + r(x + 6, 133, 8, 17, C.stoneD) + r(x + 40, 133, 8, 17, C.stoneD),
  barril: (x) => r(x, 108, 32, 42, C.wood, 7) + r(x, 116, 32, 4, C.metalD) + r(x, 138, 32, 4, C.metalD),
  caixote: (x) => r(x, 116, 38, 34, C.lit) + r(x + 4, 120, 30, 26, C.dark) + r(x + 16, 120, 6, 26, C.lit),
  saco: (x) => p(`M${x + 4} 150Q${x - 4} 122 ${x + 12} 118L${x + 8} 110H${x + 24}L${x + 20} 118Q${x + 36} 122 ${x + 28} 150Z`, C.sack),
  armas: (x) => rep(3, (i) => r(x + 6 + i * 15, 34, 4, 116, C.dark) + p(`M${x + 2 + i * 15} 36L${x + 8 + i * 15} 16L${x + 14 + i * 15} 36Z`, C.metal)) + r(x, 92, 46, 6, C.lit),
  escudo: (x) => p(`M${x} 44H${x + 40}V70Q${x + 38} 92 ${x + 20} 100Q${x + 2} 92 ${x} 70Z`, C.metal) + p(`M${x + 6} 50H${x + 34}V70Q${x + 32} 86 ${x + 20} 93Q${x + 8} 86 ${x + 6} 70Z`, C.red) + r(x + 17, 50, 6, 42, C.glow),
  manequim: (x) => c(x + 20, 64, 9, C.metal) + p(`M${x + 4} 78H${x + 36}L${x + 31} 118H${x + 9}Z`, C.metal) + r(x + 18, 118, 4, 32, C.dark) + r(x + 8, 145, 24, 5, C.dark),
  alvo: (x) => r(x + 8, 80, 5, 70, C.dark) + r(x + 37, 80, 5, 70, C.dark) + c(x + 25, 88, 25, C.paper) + c(x + 25, 88, 17, C.red) + c(x + 25, 88, 8, C.paper),
  pesos: (x) => r(x, 130, 64, 5, C.metal) + r(x + 4, 116, 10, 34, C.metalD, 3) + r(x + 50, 116, 10, 34, C.metalD, 3),
  saco_pancada: (x) => r(x + 14, 0, 4, 48, C.metalD) + r(x, 48, 32, 66, C.redL, 10) + r(x, 70, 32, 5, C.ink),
  grade: (x) => r(x, 26, 92, 6, C.metalD) + r(x, 84, 92, 5, C.metalD) + rep(8, (i) => r(x + 3 + i * 12, 26, 5, 124, C.metal)),
  correntes: (x) => rep(2, (i) => s(`M${x + i * 24} 36v34`, C.metal, 4) + s(`M${x - 6 + i * 24} 78a6 6 0 1 0 12 0a6 6 0 1 0 -12 0`, C.metal, 4)),
  porta: (x) => p(`M${x} 150V66Q${x + 25} 36 ${x + 50} 66V150Z`, C.ink) + p(`M${x + 5} 150V69Q${x + 25} 44 ${x + 45} 69V150Z`, C.dark) + r(x + 24, 56, 2, 94, C.wood) + c(x + 36, 106, 3, C.metal),
  cofre: (x) => r(x, 52, 84, 98, C.metalD, 5) + r(x + 7, 59, 70, 84, C.metal, 4) + c(x + 42, 100, 18, C.metalD) + c(x + 42, 100, 6, C.glow) + s(`M${x + 42} 82v36M${x + 24} 100h36`, C.ink, 3),
  moedas: (x) => p(`M${x} 150Q${x + 22} 104 ${x + 48} 150Z`, C.glow) + c(x + 16, 140, 4, C.wood) + c(x + 30, 134, 4, C.wood),
  janela: (x) => r(x, 34, 38, 38, C.wood) + r(x + 4, 38, 30, 30, "#24303a") + r(x + 17, 38, 4, 30, C.wood),
  vidraca: (x) => r(x, 22, 190, 100, "#5d7f86") + rep(5, (i) => r(x + i * 47, 22, 4, 100, C.paper)) + r(x, 70, 190, 4, C.paper),
  lampiao: (x) => r(x + 6, 0, 2, 40, C.metalD) + c(x + 7, 48, 9, C.glow),
  quadro: (x) => r(x, 36, 72, 46, C.wood) + r(x + 4, 40, 64, 38, "#26352d") + s(`M${x + 12} 68l12-18l10 12l8-8M${x + 48} 50h14M${x + 48} 60h10`, C.paper, 2),
  mapa: (x) => r(x, 34, 76, 48, C.wood) + r(x + 4, 38, 68, 40, C.paper) + p(`M${x + 14} 64l8-16l16 4l12-8l12 14l-10 14h-26Z`, C.greenL) + s(`M${x + 22} 60l16-4l18 6`, C.red, 2),
  retrato: (x) => r(x, 36, 34, 42, C.glow) + r(x + 4, 40, 26, 34, C.ink) + c(x + 17, 52, 7, C.paper) + p(`M${x + 7} 74Q${x + 17} 56 ${x + 27} 74Z`, C.blue),
  planta: (x) => r(x + 8, 126, 24, 24, C.fire, 2) + c(x + 12, 114, 13, C.green) + c(x + 28, 112, 13, C.green) + c(x + 20, 98, 14, C.greenL),
  arvore: (x) => r(x + 22, 92, 10, 58, C.dark) + c(x + 14, 84, 20, C.green) + c(x + 40, 84, 20, C.green) + c(x + 27, 64, 23, C.greenL),
  flores: (x) => r(x, 138, 60, 12, C.green, 5) + rep(5, (i) => r(x + 6 + i * 12, 124, 2, 16, C.greenL) + c(x + 7 + i * 12, 122, 5, [C.redL, C.glow, C.violet][i % 3])),
  parapeito: (x) => r(x, 104, 200, 8, C.stone) + rep(9, (i) => r(x + 6 + i * 23, 112, 10, 38, C.stone, 4)),
  feno: (x) => r(x, 122, 58, 28, "#b79a4c", 4) + rep(4, (i) => r(x + 4 + i * 13, 126, 8, 3, "#8f7636")) + rep(4, (i) => r(x + 8 + i * 12, 138, 8, 3, "#8f7636")),
  baia: (x) => r(x, 92, 84, 8, C.lit) + r(x, 120, 84, 8, C.lit) + r(x, 84, 8, 66, C.dark) + r(x + 76, 84, 8, 66, C.dark),
  altar: (x) => r(x, 110, 64, 40, C.stone) + r(x - 4, 104, 72, 8, C.paper) + r(x + 8, 90, 5, 14, C.paper) + r(x + 51, 90, 5, 14, C.paper) + c(x + 10, 86, 4, C.glow) + c(x + 53, 86, 4, C.glow),
  halo: (x) => c(x + 16, 60, 16, C.glow) + c(x + 16, 60, 11, C.wall),
  velas: (x) => rep(3, (i) => r(x + i * 13, 128 - (i % 2) * 8, 7, 22 + (i % 2) * 8, C.paper) + c(x + 3.5 + i * 13, 123 - (i % 2) * 8, 4, C.glow)),
  almofada: (x) => r(x, 138, 56, 12, C.violet, 6) + r(x + 8, 130, 40, 10, "#a58cc6", 5),
  incenso: (x) => r(x, 138, 18, 12, C.metalD, 3) + s(`M${x + 9} 134q8-12 0-24q-8-12 0-24`, "#c9c2b2", 3),
  cristal: (x) => r(x, 132, 48, 18, C.stone) + p(`M${x + 24} 58L${x + 38} 84L${x + 30} 128H${x + 18}L${x + 10} 84Z`, C.water) + p(`M${x + 24} 58L${x + 30} 128H${x + 24}Z`, "#b9d7e2"),
  caldeirao: (x) => p(`M${x} 112H${x + 48}Q${x + 50} 144 ${x + 24} 144Q${x - 2} 144 ${x} 112Z`, C.metalD) + `<ellipse cx="${x + 24}" cy="112" rx="24" ry="5" fill="${C.greenL}"/>` + r(x + 6, 142, 5, 8, C.metalD) + r(x + 37, 142, 5, 8, C.metalD) + c(x + 18, 100, 4, C.greenL) + c(x + 30, 92, 3, C.greenL),
  luneta: (x) => p(`M${x + 4} 92L${x + 70} 46L${x + 80} 60L${x + 14} 104Z`, C.metal) + p(`M${x + 64} 46L${x + 74} 38L${x + 88} 58L${x + 78} 64Z`, C.glow) + s(`M${x + 42} 78L${x + 22} 150M${x + 42} 78L${x + 62} 150`, C.dark, 5),
  estrelas: (x) => r(x, 20, 90, 60, "#1b2438") + rep(7, (i) => c(x + 10 + (i * 31) % 74, 28 + (i * 17) % 44, i % 3 ? 2 : 3, C.paper)),
  varal: (x) => r(x, 44, 110, 2, C.paper) + r(x + 8, 46, 24, 32, C.redL) + r(x + 42, 46, 20, 26, C.paper) + r(x + 72, 46, 26, 36, C.blueL),
  cabides: (x) => r(x, 44, 92, 6, C.lit) + rep(3, (i) => p(`M${x + 16 + i * 30} 50L${x + 30 + i * 30} 100H${x + 2 + i * 30}Z`, [C.red, C.blue, C.green][i])),
  chapeus: (x) => r(x, 110, 60, 5, C.lit) + r(x + 5, 115, 5, 35, C.dark) + r(x + 50, 115, 5, 35, C.dark) + r(x + 4, 104, 26, 5, C.ink, 2) + r(x + 10, 92, 14, 13, C.ink, 3) + r(x + 34, 104, 24, 5, C.red, 2) + r(x + 40, 94, 12, 11, C.red, 5),
  estandarte: (x) => r(x, 26, 34, 4, C.lit) + p(`M${x + 3} 30H${x + 31}V88L${x + 17} 76L${x + 3} 88Z`, C.red) + c(x + 17, 54, 7, C.glow),
  engrenagens: (x) => s(`M${x + 2} 70a20 20 0 1 0 40 0a20 20 0 1 0 -40 0`, C.metal, 9) + c(x + 22, 70, 5, C.metal) + s(`M${x + 44} 100a13 13 0 1 0 26 0a13 13 0 1 0 -26 0`, C.lit, 7),
  espinhos: (x) => r(x, 144, 70, 6, C.metalD) + rep(5, (i) => p(`M${x + 2 + i * 14} 144L${x + 8 + i * 14} 122L${x + 14 + i * 14} 144Z`, C.metal)),
  jogo: (x) => r(x, 106, 74, 10, C.lit, 4) + r(x + 4, 104, 66, 5, C.green) + r(x + 32, 116, 10, 34, C.dark) + r(x + 12, 97, 8, 8, C.paper) + r(x + 24, 97, 8, 8, C.paper) + c(x + 52, 101, 4, C.redL),
  palco: (x) => r(x, 128, 184, 22, C.lit) + r(x, 136, 184, 3, C.dark) + p(`M${x} 20H${x + 40}Q${x + 34} 90 ${x} 128Z`, C.red) + p(`M${x + 184} 20H${x + 144}Q${x + 150} 90 ${x + 184} 128Z`, C.red) + r(x, 16, 184, 10, C.redL),
  alaude: (x) => `<ellipse cx="${x + 18}" cy="110" rx="15" ry="18" fill="${C.lit}"/>` + c(x + 18, 108, 5, C.ink) + r(x + 15, 58, 6, 40, C.dark),
  lustre: (x) => r(x + 30, 0, 3, 26, C.metalD) + r(x, 40, 64, 4, C.glow) + p(`M${x + 31} 24L${x + 60} 40H${x + 3}Z`, C.metalD) + rep(4, (i) => c(x + 4 + i * 18.5, 36, 4, C.paper)),
  coluna: (x) => r(x, 24, 18, 126, C.stone) + r(x - 4, 20, 26, 8, C.paper) + r(x - 4, 142, 26, 8, C.paper),
  tapete: (x) => r(x, 146, 76, 4, C.redL),
};

// Peças de cada cômodo, com o x de cada uma. O alto (y < 26) fica coberto pelo nome.
export const ROOM_ART = {
  adega: [["barril", 8], ["barril", 44], ["barril", 80], ["frascos", 134]],
  "ala-dos-criados": [["beliche", 8], ["cabides", 100], ["caixote", 120]],
  armorial: [["armas", 8], ["escudo", 72], ["manequim", 130]],
  biblioteca: [["estante", 8], ["estante", 70], ["lampiao", 146], ["poltrona", 148]],
  calabouco: [["grade", 8], ["correntes", 130], ["feno", 122]],
  "camara-de-meditacao": [["incenso", 28], ["almofada", 72], ["incenso", 152]],
  "casa-da-guarda": [["beliche", 8], ["caixote", 98], ["armas", 146]],
  chapelaria: [["cabides", 10], ["chapeus", 124]],
  cozinha: [["forja", 8], ["mesa", 78], ["saco", 156]],
  "domo-protetor": [["coluna", 20], ["cristal", 76], ["coluna", 162]],
  despensa: [["estante", 8], ["caixote", 74], ["saco", 118], ["saco", 156]],
  enfermaria: [["maca", 10], ["frascos", 130]],
  estabulo: [["baia", 8], ["feno", 22], ["feno", 104], ["barril", 164]],
  estufa: [["vidraca", 5], ["planta", 12], ["planta", 58], ["planta", 104], ["planta", 150]],
  forjaria: [["forja", 10], ["barril", 88], ["armas", 140]],
  "gabinete-mistico": [["estante", 8], ["lampiao", 102], ["mesa", 74], ["cristal", 146]],
  ginasio: [["saco_pancada", 24], ["pesos", 72], ["barril", 152]],
  guarita: [["janela", 18], ["mesa", 8], ["porta", 76], ["armas", 146]],
  "jardim-ornamental": [["arvore", 6], ["banco", 72], ["flores", 134]],
  "laboratorio-arcano": [["quadro", 12], ["caldeirao", 24], ["frascos", 92], ["cristal", 150]],
  lavanderia: [["varal", 12], ["tina", 16], ["tina", 78], ["caixote", 146]],
  memorial: [["retrato", 18], ["retrato", 82], ["retrato", 146], ["velas", 22], ["altar", 68], ["velas", 146]],
  observatorio: [["estrelas", 94], ["luneta", 84], ["mesa", 8]],
  "oficina-de-trabalho": [["bancada", 10], ["caixote", 104]],
  oratorio: [["halo", 84], ["altar", 68], ["banco", 6], ["banco", 142]],
  "patio-de-treinamento": [["armas", 10], ["alvo", 76], ["barril", 150]],
  "quarto-do-capitao": [["estandarte", 100], ["cama", 8], ["manequim", 148]],
  sacada: [["parapeito", 0], ["planta", 10], ["planta", 150]],
  "sala-de-estar": [["poltrona", 12], ["mesa", 68], ["poltrona", 146], ["lampiao", 93]],
  "sala-de-guerra": [["mapa", 62], ["mesao", 52], ["estandarte", 12], ["estandarte", 154]],
  "sala-de-jogos": [["lampiao", 93], ["jogo", 62], ["poltrona", 10], ["barril", 156]],
  "sala-de-mapas": [["mapa", 10], ["mesa", 18], ["estante", 128]],
  "sala-de-perigo": [["engrenagens", 14], ["espinhos", 8], ["manequim", 92], ["saco_pancada", 150]],
  "sala-do-tesouro": [["cofre", 58], ["moedas", 6], ["moedas", 146]],
  "salao-de-baile": [["coluna", 14], ["lustre", 68], ["coluna", 168], ["tapete", 62]],
  sauna: [["piscina", 44], ["coluna", 14], ["coluna", 168]],
  "sistema-de-seguranca": [["engrenagens", 14], ["espinhos", 12], ["porta", 94], ["correntes", 168]],
  suite: [["janela", 50], ["cama", 6]],
  tabernaculo: [["estante", 8], ["halo", 100], ["altar", 84], ["velas", 158]],
  tablado: [["palco", 8], ["alaude", 82]],
  vergel: [["arvore", 4], ["flores", 66], ["arvore", 134]],
};

// Mobílias com desenho próprio em cômodos que têm o espaço livre. As outras aparecem só pelo selo.
export const FURNITURE_ART = { "oficina-de-trabalho:bigorna": ["bigorna", 146], "suite:banheira": ["banheira", 130] };

export function roomMarkup(roomId, { outdoor = false, furniture = [] } = {}) {
  const art = ROOM_ART[roomId];
  if (!art) throw new RangeError(`Cômodo sem desenho: ${roomId}`);
  const background = outdoor ? r(0, 0, 200, 150, C.sky) + r(0, 130, 200, 20, C.green) : r(0, 0, 200, 150, C.wall) + r(0, 143, 200, 7, C.dark);
  const extra = furniture.map((item) => FURNITURE_ART[`${roomId}:${item}`]).filter(Boolean);
  return background + [...art, ...extra].map(([piece, x]) => PIECES[piece](x)).join("");
}
