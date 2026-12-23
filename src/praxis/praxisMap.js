// Mapa de Práxis: contorno de cada distrito, placas e edifícios, em pixels da imagem (1254 × 1254).
// O contorno acompanha as avenidas desenhadas no mapa.
export const MAP_SIZE = 1254;

export const CITY_OUTLINE = "M627 58A572 497 0 0 1 985 943L892 1004Q905 1090 820 1132Q720 1162 627 1162Q530 1162 440 1130Q365 1090 383 1016L282 958A572 497 0 0 1 627 58Z";

export const DISTRICTS = {
  coracao: {
    color: "#7cc4e8",
    label: { x: 627, y: 420 },
    outline: "M561 397A134 104 0 1 1 693 397Q716 404 738 420A196 178 0 1 1 516 420Q538 404 561 397Z",
    focus: [430, 235, 824, 810]
  },
  guilda: {
    color: "#5d9bd0",
    label: { x: 403, y: 178 },
    outline: "M612 66V238A134 104 0 0 0 553 400Q458 445 436 534H60A572 497 0 0 1 612 66Z",
    focus: [110, 95, 610, 545]
  },
  comercial: {
    color: "#d9785f",
    label: { x: 875, y: 178 },
    outline: "M642 66V238A134 104 0 0 1 701 400Q796 445 818 534H1194A572 497 0 0 0 642 66Z",
    focus: [690, 150, 1150, 545]
  },
  social: {
    color: "#e0a04a",
    label: { x: 291, y: 567 },
    outline: "M60 552H432Q440 660 508 732L448 797Q444 862 338 876L280 948A572 497 0 0 1 60 552Z",
    focus: [70, 535, 480, 900]
  },
  arcano: {
    color: "#a58be0",
    label: { x: 961, y: 567 },
    outline: "M822 552H1194A572 497 0 0 1 985 935L758 738Q820 660 822 552Z",
    focus: [790, 540, 1190, 890]
  },
  "borda-viva": {
    color: "#83bd5c",
    label: { x: 627, y: 941 },
    outline: "M518 740Q570 764 627 764Q690 764 746 738L978 943L892 1004Q905 1090 820 1132Q720 1162 627 1162Q530 1162 440 1130Q365 1090 383 1016L290 958L346 886Q452 868 458 800Z",
    focus: [370, 820, 900, 1165]
  },
  arredores: { color: "#b9a888", label: { x: 1085, y: 1130 }, outline: null, focus: null }
};

// Centro e raio do edifício. O raio define a área de toque; o nome fica logo abaixo dela.
export const BUILDINGS = {
  "praca-do-nucleo": { x: 627, y: 325, r: 62 },
  "entrada-da-masmorra": { x: 627, y: 565, r: 58 },
  "salao-de-registro": { x: 627, y: 684, r: 42 },
  "guilda-dos-exploradores": { x: 403, y: 268, r: 66 },
  "pavilhao-das-companhias": { x: 516, y: 146, r: 40 },
  "arena-de-simulacao": { x: 245, y: 345, r: 70 },
  "quartel-dos-vigias": { x: 274, y: 466, r: 48 },
  "salao-da-ascensao": { x: 406, y: 402, r: 54 },
  "mercado-dos-cristais": { x: 870, y: 250, r: 62 },
  "forja-de-magisteel": { x: 1008, y: 350, r: 72 },
  "casa-de-leiloes": { x: 902, y: 455, r: 60 },
  "multiplas-trishas": { x: 165, y: 628, r: 58 },
  "veu-da-nevoa": { x: 220, y: 738, r: 50 },
  "rubro-andar": { x: 345, y: 795, r: 60 },
  "instituto-arcano": { x: 940, y: 750, r: 76 },
  "arquivo-das-expedicoes": { x: 880, y: 630, r: 50 },
  "templo-dos-registros": { x: 1055, y: 655, r: 60 },
  "bairro-das-escamas": { x: 470, y: 975, r: 70 },
  "santuario-natural": { x: 775, y: 1000, r: 70 }
};

/** Escala e posição da imagem para caber a área em foco. Sem foco, mostra a cidade inteira. */
export function frameMap({ width, height }, focus) {
  const whole = Math.min(width, height) / MAP_SIZE;
  const [left, top, right, bottom] = focus ?? [0, 0, MAP_SIZE, MAP_SIZE];
  const scale = focus ? Math.max(whole, Math.min(width / (right - left), height / (bottom - top), whole * 2.4)) : whole;
  const place = (stage, center) => {
    const size = MAP_SIZE * scale;
    if (size <= stage) return (stage - size) / 2;
    return Math.min(0, Math.max(stage - size, stage / 2 - center * scale));
  };
  return { scale, x: place(width, (left + right) / 2), y: place(height, (top + bottom) / 2) };
}
