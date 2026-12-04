import { createRng } from "../random.js";
import { createTacticalScene } from "../tacticalScene.js";
import { getTacticalEncounterUnits, getTacticalPartyPieces, placeTacticalEncounterUnits } from "../tacticalScenePieces.js";

function board(w, h, fill = "floor") {
  const t = Array(w * h).fill(fill);
  const smoke = [];
  const inBounds = (x, y) => x >= 0 && y >= 0 && x < w && y < h;
  const get = (x, y) => inBounds(x, y) ? t[y * w + x] : null;
  const set = (x, y, value) => {
    if (inBounds(x, y)) t[y * w + x] = value;
  };
  const rect = (value, x, y, width = 1, height = 1) => {
    for (let row = y; row < y + height; row += 1) {
      for (let column = x; column < x + width; column += 1) set(column, row, value);
    }
  };
  return {
    w, h, t, smoke, get, set, rect,
    many(value, rectangles) {
      rectangles.forEach(bounds => rect(value, ...bounds));
    },
    blob(value, cx, cy, rx, ry) {
      for (let y = 0; y < h; y += 1) {
        for (let x = 0; x < w; x += 1) {
          const distance = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 + Math.sin(x * 2.1 + y * 1.3) * 0.14;
          if (distance < 1 && get(x, y) === "floor") set(x, y, value);
        }
      }
    },
    cloud(cx, cy, rx, ry) {
      for (let y = 0; y < h; y += 1) {
        for (let x = 0; x < w; x += 1) {
          const inside = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 < 1;
          if (inside && !["wall", "obstacle", "lava"].includes(get(x, y))) smoke.push(y * w + x);
        }
      }
    }
  };
}

const cols = (x1, x2, rows) => [...rows.map(y => [x1, y]), ...rows.map(y => [x2, y])];

const PLACES = {
  "Margem do lago de lava": () => {
    const b = board(30, 20);
    const { w, h } = b;
    for (let y = 0; y < h; y += 1) {
      for (let x = 0; x < w; x += 1) {
        const u = (x + 0.5) / w;
        const v = (y + 0.5) / h;
        const shore = ((u - 0.5) / 0.25) ** 2 + ((v - 1.03) / 0.34) ** 2 + Math.sin(u * 19) * 0.07;
        const pool = ((x - 14.5) / 5.6) ** 2 + ((y - 7.9) / 4.6) ** 2 + Math.sin(y * 1.7 + x) * 0.06;
        const channel = Math.abs(x - 14.5 - Math.sin(y * 0.8) * 0.7);
        if (shore < 1 || pool < 1 || channel < 2.4) b.set(x, y, "lava");
      }
    }
    for (let x = 0; x < w; x += 1) {
      for (const y of [3, 4, 5, 11, 12, 13]) {
        if (b.get(x, y) === "lava") b.set(x, y, "bridge");
      }
    }
    b.many("obstacle", [[6, 5, 2, 1], [7, 8, 1, 2], [8, 14, 1, 2], [10, 1], [4, 17, 2, 1], [21, 7, 1, 2], [21, 14, 2, 1], [22, 2, 2, 1], [25, 17], [23, 10]]);
    b.many("difficult", [[7, 2, 2, 2], [5, 11, 2, 2], [19, 1, 2, 2], [20, 10, 1, 2], [23, 15, 3, 2], [3, 15, 2, 1]]);
    return {
      ...b,
      party: cols(3, 1, [7, 9, 11, 13]),
      area: [22, 3, 8, 13],
      name: "Basalto à beira da lava",
      effect: "A lava corta o campo de ponta a ponta. Só duas pontes atravessam.",
      features: [
        ["Lava", "Intransitável."],
        ["Pontes de pedra", "Três quadrados de largura. Criaturas enormes também passam."],
        ["Colunas de basalto", "Obstáculo. Dão cobertura."],
        ["Cascalho", "Terreno difícil."]
      ]
    };
  },
  "Escadaria de obsidiana": () => {
    const b = board(30, 20);
    b.rect("advantage", 11, 2, 19, 16);
    b.many("lava", [[11, 0, 19, 2], [11, 18, 19, 2]]);
    b.many("escarpment", [[9, 0, 2, 20], [16, 2, 2, 16]]);
    b.rect("slope", 9, 4, 2, 12);
    b.rect("slope", 16, 7, 2, 6);
    b.rect("steep-slope", 16, 3, 2, 3);
    b.many("obstacle", [[13, 4], [13, 15], [13, 8, 1, 2], [19, 5, 1, 2], [19, 13, 1, 2], [23, 3, 2, 1], [23, 16, 2, 1], [5, 3, 1, 2], [6, 14, 2, 1], [4, 9]]);
    b.many("difficult", [[11, 10, 2, 3], [14, 13, 2, 2], [7, 7, 2, 2], [3, 16, 3, 2], [20, 8, 2, 1], [26, 4, 2, 2]]);
    return {
      ...b,
      party: cols(2, 0, [6, 8, 11, 13]),
      area: [20, 3, 10, 14],
      name: "Escadaria de obsidiana",
      effect: "Dois lances de degraus ligam o pátio ao terraço.",
      features: [
        ["Degraus e rampa", "Terreno difícil para subir. Descer correndo ou em investida exige Acrobacia CD 10. Na falha, cai, rola 1d4 × 1,5 m e sofre 1d6 de impacto por 1,5 m."],
        ["Altura", "Quem está mais alto recebe +2 nos ataques contra quem está mais baixo."],
        ["Paredão", "Escalar exige Atletismo CD 25."],
        ["Lava", "Intransitável."],
        ["Lascas de obsidiana", "Terreno difícil."],
        ["Estátuas e parapeitos", "Obstáculo. Dão cobertura."]
      ]
    };
  },
  "Pátio das cinzas": () => {
    const b = board(26, 18);
    b.many("wall", [[0, 0, 8, 1], [11, 0, 10, 1], [24, 0, 2, 1], [0, 17, 5, 1], [8, 17, 9, 1], [20, 17, 6, 1], [25, 1, 1, 5], [25, 12, 1, 5]]);
    b.blob("difficult", 8, 3.5, 3.4, 2);
    b.blob("difficult", 7, 14, 3.6, 1.9);
    b.blob("difficult", 17.5, 13.5, 3.8, 2.2);
    b.blob("difficult", 18, 3, 2.6, 1.6);
    b.many("obstacle", [[6, 5], [10, 5], [14, 5], [18, 5], [6, 12], [14, 12], [18, 12], [10, 12, 2, 1], [9, 8, 1, 2], [20, 8, 1, 2]]);
    b.rect("obstacle", 12, 7, 4, 4);
    b.rect("lava", 13, 8, 2, 2);
    b.cloud(8, 14, 3.2, 2);
    b.cloud(17.5, 13.5, 3.2, 2);
    b.cloud(13.5, 2.5, 3.4, 1.8);
    return {
      ...b,
      party: cols(3, 1, [5, 7, 10, 12]),
      area: [18, 1, 7, 16],
      name: "Pátio em ruínas",
      effect: "Colunas em volta de um braseiro que ainda arde.",
      features: [
        ["Montes de cinza", "Terreno difícil."],
        ["Cinza no ar", "Camuflagem leve para quem está dentro."],
        ["Colunas e braseiro", "Obstáculo. Dão cobertura. O fogo no meio é intransitável."]
      ]
    };
  },
  "Ninho na rocha quente": () => {
    const b = board(26, 18);
    const { w, h } = b;
    for (let x = 0; x < 26; x += 1) {
      const top = Math.round(1.5 + Math.sin(x * 0.6) * 0.6);
      const bottom = Math.round(1.5 + Math.cos(x * 0.5) * 0.6);
      b.rect("cliff", x, 0, 1, top);
      b.rect("cliff", x, 18 - bottom, 1, bottom);
    }
    b.many("cliff", [[0, 0, 2, 5], [0, 13, 2, 5], [2, 0, 2, 3], [2, 15, 2, 3], [25, 0, 1, 18], [24, 0, 1, 4], [24, 14, 1, 4]]);
    const inNest = (x, y) => ((x - 17.5) / 6) ** 2 + ((y - 8.5) / 5.4) ** 2 < 1;
    for (let y = 0; y < h; y += 1) {
      for (let x = 0; x < w; x += 1) {
        if (!inNest(x, y)) continue;
        const edge = !(inNest(x - 1, y) && inNest(x + 1, y) && inNest(x, y - 1) && inNest(x, y + 1));
        const open = (y >= 7 && y <= 10) || (x >= 16 && x <= 19);
        b.set(x, y, edge && !open ? "obstacle" : "advantage");
      }
    }
    b.many("obstacle", [[16, 6], [19, 11], [7, 5, 2, 1], [6, 15, 2, 1]]);
    b.many("lava", [[7, 7, 1, 4], [10, 1, 1, 2], [21, 2, 2, 1], [20, 15, 2, 1]]);
    b.many("difficult", [[4, 4, 2, 1], [9, 3, 2, 2], [9, 13, 2, 2], [4, 12, 2, 2], [14, 9, 1, 2], [19, 6, 2, 1]]);
    return {
      ...b,
      party: cols(3, 1, [6, 8, 10, 11]),
      area: [16, 3, 8, 12],
      name: "Ninho na rocha quente",
      effect: "Uma toca aberta, com o ninho num monte de pedra.",
      features: [
        ["Monte do ninho", "Quem está em cima recebe +2 nos ataques contra quem está embaixo. As quatro aberturas são subidas comuns, sem teste."],
        ["Escalar a borda", "Ação de movimento e Atletismo CD 15. Se passar, avança metade do deslocamento. Se falhar por 5 ou mais, cai."],
        ["Rochas e ovos", "Obstáculo. Dão cobertura. Os dois blocos dentro do ninho são ovos."],
        ["Fendas de lava", "Intransitáveis."],
        ["Ossos e cascalho", "Terreno difícil."]
      ]
    };
  },
  "Corredor de basalto": () => {
    const b = board(20, 14, "wall");
    b.rect("floor", 0, 5, 10, 7);
    b.rect("floor", 7, 3, 6, 9);
    b.rect("floor", 10, 2, 10, 7);
    b.many("floor", [[3, 3, 3, 2], [14, 9, 4, 2]]);
    b.many("obstacle", [[4, 7], [6, 11], [8, 4], [10, 10, 1, 2], [13, 7], [16, 3], [17, 7]]);
    b.many("difficult", [[3, 3, 3, 1], [14, 10, 4, 1], [11, 3, 2, 1], [7, 11, 2, 1]]);
    return {
      ...b,
      party: cols(2, 0, [5, 7, 9, 11]),
      area: [12, 2, 8, 9],
      name: "Corredor de basalto",
      effect: "Um corredor largo, com uma curva no meio.",
      features: [
        ["Paredes", "Bloqueiam a passagem e a visão. A curva esconde parte do caminho."],
        ["Colunas", "Obstáculo. Dão cobertura."],
        ["Nichos e entulho", "Os nichos servem de abrigo, mas o fundo deles é terreno difícil."]
      ]
    };
  },
  "Fornalha vazia": () => {
    const b = board(20, 14, "wall");
    b.rect("floor", 1, 1, 18, 12);
    b.many("door", [[0, 6, 1, 2], [19, 6, 1, 2]]);
    b.rect("pit", 8, 5, 4, 4);
    b.many("pit", [[9, 4, 2, 1], [9, 9, 2, 1]]);
    b.rect("bridge", 8, 6, 4, 2);
    b.rect("advantage", 6, 1, 8, 2);
    b.many("slope", [[5, 1, 1, 2], [14, 1, 1, 2]]);
    b.many("obstacle", [[4, 4], [5, 10, 2, 1], [13, 10, 2, 1], [9, 11, 2, 1]]);
    b.many("difficult", [[1, 11, 3, 2], [16, 11, 3, 2], [6, 4, 1, 2]]);
    return {
      ...b,
      party: cols(3, 1, [5, 6, 8, 9]),
      area: [12, 3, 7, 10],
      name: "Fornalha apagada",
      effect: "Uma sala de forja fechada, com a boca da fornalha no meio.",
      features: [
        ["Boca da fornalha", "Buraco de 3 m. Quem cai sofre 2d6 de dano de impacto. Para sair, Atletismo CD 20."],
        ["Grelha", "Passagem de ferro sobre o buraco."],
        ["Galeria", "Quem está em cima recebe +2 nos ataques contra quem está embaixo. Os degraus são terreno difícil para subir. Escalar pela frente exige Atletismo CD 20."],
        ["Bigornas e moldes", "Obstáculo. Dão cobertura."],
        ["Montes de carvão", "Terreno difícil."]
      ]
    };
  }
};

/** Mapas exclusivos dos chefes. `boss` é o canto superior esquerdo da peça 2×2. */
const BOSSES = {
  35: () => {
    const b = board(24, 16, "lava");
    const shallow = [];
    b.rect("floor", 0, 5, 7, 6);
    b.rect("floor", 6, 2, 17, 12);
    b.many("lava", [[6, 2, 2, 1], [6, 13, 2, 1]]);
    b.many("wall", [[23, 0, 1, 16], [6, 0, 17, 1], [6, 15, 17, 1]]);
    b.rect("wall", 22, 1, 1, 5);
    b.rect("wall", 22, 10, 1, 5);
    b.rect("door", 22, 6, 1, 4);
    b.many("obstacle", [[10, 4, 2, 1], [10, 11, 2, 1], [18, 3, 2, 2], [18, 11, 2, 2]]);
    const markShallow = (x, y, width, height) => {
      for (let row = y; row < y + height; row += 1) {
        for (let column = x; column < x + width; column += 1) {
          if (b.get(column, row) === "floor") shallow.push(row * 24 + column);
        }
      }
    };
    markShallow(8, 6, 2, 4);
    markShallow(13, 2, 2, 5);
    markShallow(13, 9, 2, 5);
    markShallow(15, 5, 2, 1);
    markShallow(15, 10, 2, 1);
    return {
      ...b,
      shallow,
      party: cols(4, 2, [5, 7, 8, 10]),
      boss: [16, 7],
      name: "Pátio do portão",
      effect: "Uma passarela sobre a lava termina no pátio do cão.",
      features: [
        ["Vantagem do cão", "Ele é imune a fogo e cruza a lava rasa sem sofrer dano. Na passarela, o sopro de 6 m pega o grupo junto."],
        ["Lava rasa", "Terreno difícil e 2d6 de dano de fogo por rodada para quem estiver nela."],
        ["Lava funda", "Intransitável."],
        ["Estátuas", "Obstáculo. Dão cobertura."],
        ["Portão", "A saída, atrás do cão."]
      ]
    };
  },
  40: () => {
    const b = board(26, 18, "lava");
    b.rect("floor", 0, 3, 5, 12);
    b.many("floor", [[4, 1, 18, 2], [4, 15, 18, 2], [20, 1, 5, 16]]);
    b.many("lava", [[20, 5, 1, 8], [24, 1], [24, 16], [0, 3], [0, 14]]);
    b.rect("advantage", 10, 5, 7, 8);
    b.many("lava", [[10, 5], [16, 5], [10, 12], [16, 12]]);
    b.many("bridge", [[13, 3, 2, 2], [13, 13, 2, 2]]);
    b.many("obstacle", [[11, 8, 1, 2], [15, 8, 1, 2], [3, 5], [3, 12], [9, 1], [9, 16], [16, 2], [16, 15], [22, 5, 1, 2], [22, 11, 1, 2]]);
    return {
      ...b,
      shallow: [],
      party: cols(3, 1, [6, 8, 9, 11]),
      boss: [13, 8],
      name: "Ilha da lâmpada",
      effect: "O gênio flutua sobre a lâmpada partida, no meio de um lago de lava.",
      features: [
        ["Vantagem do gênio", "Ele voa e é imune a fogo: pode lutar sobre a lava, longe de quem só ataca de perto."],
        ["Ilha central", "Quem está em cima recebe +2 nos ataques contra quem está embaixo."],
        ["Pontes e beiradas", "Caminhos de dois quadrados de largura. Juntos, os personagens ficam expostos à coluna de chamas."],
        ["Lava", "Intransitável para quem não voa."],
        ["Lâmpada e colunas", "Obstáculo. Dão cobertura."]
      ]
    };
  },
  45: () => {
    const b = board(28, 18, "wall");
    const shallow = [];
    b.rect("floor", 1, 1, 26, 16);
    b.rect("door", 0, 7, 1, 4);
    const sh = (x, y, w, h) => {
      for (let j = y; j < y + h; j += 1) {
        for (let i = x; i < x + w; i += 1) {
          if (b.get(i, j) === "floor") shallow.push(j * 28 + i);
        }
      }
    };
    b.rect("bridge", 8, 7, 2, 4);
    sh(8, 1, 2, 16);
    b.rect("advantage", 18, 1, 9, 16);
    b.rect("slope", 16, 2, 2, 3);
    b.rect("slope", 16, 13, 2, 3);
    sh(16, 1, 2, 16);
    b.many("lava", [[24, 1, 3, 2], [24, 15, 3, 2]]);
    b.many("obstacle", [[5, 4, 2, 1], [5, 13, 2, 1], [12, 5, 1, 2], [12, 11, 1, 2], [13, 2, 2, 1], [13, 15, 2, 1], [19, 7, 1, 4]]);
    b.many("difficult", [[2, 1, 3, 2], [2, 15, 3, 2], [13, 8, 1, 2]]);
    return {
      ...b,
      shallow: shallow.filter(i => b.t[i] === "floor"),
      party: cols(3, 1, [7, 8, 9, 10]),
      boss: [22, 7],
      name: "Grande forja",
      effect: "Duas calhas de metal derretido separam a entrada do estrado da forja.",
      features: [
        ["Vantagem do gigante", "Ele é imune a fogo e pisa no metal derretido sem sofrer dano. Do estrado, alcança com o machado quem está na calha. Só se chega a ele pelas escadas, onde a bigorna pega o grupo junto."],
        ["Metal derretido", "Lava rasa. Terreno difícil e 2d6 de dano de fogo por rodada para quem estiver nele."],
        ["Estrado da forja", "Quem está em cima recebe +2 nos ataques contra quem está embaixo. Subir pela frente, sem usar as escadas, exige Atletismo CD 20."],
        ["Escadas", "Terreno difícil para subir."],
        ["Bigorna do gigante", "Começa com ele. Depois de arremessada, marque onde ela caiu: ele precisa buscá-la para usar de novo."],
        ["Fornos", "Lava funda, intransitável."],
        ["Moldes, colunas e forno central", "Obstáculo. Dão cobertura."],
        ["Carvão e sucata", "Terreno difícil."]
      ]
    };
  },
  50: () => {
    const b = board(30, 20);
    const { w, h } = b;
    const shallow = [];
    for (let x = 0; x < w; x += 1) {
      const a = Math.round(1.4 + Math.sin(x * 0.7) * 0.7);
      const c = Math.round(1.4 + Math.cos(x * 0.55) * 0.7);
      b.rect("cliff", x, 0, 1, a);
      b.rect("cliff", x, h - c, 1, c);
    }
    for (let y = 0; y < h; y += 1) {
      b.rect("cliff", w - Math.round(1.5 + Math.sin(y * 0.9) * 0.6), y, 3, 1);
      if (y < 5 || y > 14) b.rect("cliff", 0, y, y < 3 || y > 16 ? 3 : 2, 1);
    }
    const isle = new Set();
    const is = (x, y, cw, ch) => {
      for (let j = y; j < y + ch; j += 1) {
        for (let i = x; i < x + cw; i += 1) isle.add(j * w + i);
      }
    };
    is(11, 5, 3, 2);
    is(12, 13, 3, 2);
    is(21, 4, 2, 2);
    is(21, 13, 3, 2);
    for (let y = 0; y < h; y += 1) {
      for (let x = 0; x < w; x += 1) {
        if (b.get(x, y) === "floor" && !isle.has(y * w + x) && ((x - 17) / 8.6) ** 2 + ((y - 9.5) / 7.4) ** 2 + Math.sin(x * 1.3 + y * 0.9) * 0.06 < 1) {
          shallow.push(y * w + x);
        }
      }
    }
    b.many("cliff", [[6, 4, 2, 3], [6, 13, 2, 3]]);
    b.many("obstacle", [[11, 5], [14, 13], [4, 4], [4, 15], [22, 4], [21, 14], [26, 6, 1, 2], [26, 12, 1, 2]]);
    b.many("difficult", [[3, 5, 2, 1], [3, 13, 2, 2], [26, 8, 1, 3]]);
    return {
      ...b,
      shallow: shallow.filter(i => b.t[i] === "floor"),
      party: cols(3, 1, [7, 9, 10, 12]),
      boss: [16, 8],
      guards: [[12, 6], [13, 13]],
      name: "Lago de piche",
      effect: "Uma caverna com um lago de piche em brasa. O chefe começa no meio dele.",
      features: [
        ["Vantagem do serpentaar", "Ele é imune a fogo e escava 9 m por baixo do piche e das margens de cinza, mas não atravessa os paredões. Quem luta de perto precisa entrar no piche."],
        ["Piche em brasa", "Lava rasa. Terreno difícil e 2d6 de dano de fogo por rodada para quem estiver nele."],
        ["Crostas", "Chão firme dentro do lago, mas ao alcance da Aura de Calor."],
        ["Paredões", "Bloqueiam a passagem e a visão."],
        ["Pedras", "Obstáculo. Dão cobertura."],
        ["Margem quebrada", "Terreno difícil."]
      ]
    };
  }
};

/** Rio de lava: lava rasa de ponta a ponta, sem passagem. Começa na coluna `from`, em cima, e termina na `to`, embaixo, com 2 ou 3 de largura. */
const RIVERS = {
  "Margem do lago de lava": { from: 8, to: 5 },
  "Escadaria de obsidiana": { from: 4, to: 6 },
  "Pátio das cinzas": { from: 16, to: 18 },
  "Ninho na rocha quente": { from: 10, to: 8 },
  "Corredor de basalto": { from: 8, to: 10 },
  "Fornalha vazia": { from: 4, to: 6 }
};
/** Lados trocados: onde o grupo começa e a área dos inimigos. */
const SWAPS = {
  "Margem do lago de lava": { party: cols(26, 28, [7, 9, 11, 13]), area: [0, 3, 8, 14] },
  "Escadaria de obsidiana": { party: cols(21, 24, [6, 8, 11, 13]), area: [0, 2, 9, 16] },
  "Pátio das cinzas": { party: cols(22, 24, [5, 7, 10, 12]), area: [0, 1, 8, 16] },
  "Ninho na rocha quente": { party: cols(17, 19, [7, 8, 9, 10]), area: [0, 4, 9, 10] },
  "Corredor de basalto": { party: cols(17, 19, [2, 4, 5, 8]), area: [0, 5, 9, 7] },
  "Fornalha vazia": { party: cols(16, 18, [5, 6, 8, 9]), area: [1, 3, 7, 10] }
};

export const FIRE_PLACE_NAMES = Object.freeze(Object.keys(PLACES));
export const FIRE_BOSS_FLOORS = Object.freeze(Object.keys(BOSSES).map(Number));

const BLOCKED_STARTS = new Set(["wall", "pit", "abyss", "cliff", "escarpment", "obstacle", "lava", "shallow-lava"]);
const RIVER_TERRAIN = new Set(["floor", "difficult", "obstacle", "slope"]);
const canStartOn = tile => tile != null && !BLOCKED_STARTS.has(tile);

function addRiver(place, { from, to }, rng) {
  const shallow = [];
  let width = 2 + Math.floor(rng() * 2);
  let run = 0;
  let x = from;
  for (let y = 0; y < place.h; y += 1) {
    const goal = from + (to - from) * y / (place.h - 1) + (rng() - 0.5) * 0.4;
    if (y && run <= 0) {
      width = width === 2 ? 3 : 2;
      run = 2 + Math.floor(rng() * 3);
    }
    run -= 1;
    if (y) x += Math.max(-1, Math.min(1, Math.round(goal) - x));
    for (let i = x; i < x + width; i += 1) {
      if (!RIVER_TERRAIN.has(place.get(i, y))) continue;
      place.set(i, y, "floor");
      shallow.push(y * place.w + i);
    }
  }
  place.shallow = shallow;
  place.smoke = place.smoke.filter(index => !shallow.includes(index));
  place.features.unshift(["Rio de lava (fenômeno)", "Lava rasa de ponta a ponta. Terreno difícil e 2d6 de dano de fogo por rodada. Quem é imune a fogo não sofre o dano."]);
}

function getPlace(name, { flipH = false, flipV = false, swap = false, river = null } = {}) {
  const place = PLACES[name]();
  if (swap) Object.assign(place, SWAPS[name]);
  if (river) addRiver(place, RIVERS[name], river);

  const { w, h } = place;
  const at = (x, y) => [flipH ? w - 1 - x : x, flipV ? h - 1 - y : y];
  const mirror = index => {
    const [x, y] = at(index % w, Math.floor(index / w));
    return y * w + x;
  };
  const [ax, ay, aw, ah] = place.area;
  return {
    ...place,
    t: place.t.map((_, index) => place.t[mirror(index)]),
    smoke: place.smoke.map(mirror),
    shallow: place.shallow?.map(mirror),
    party: place.party.map(([x, y]) => at(x, y)),
    area: [flipH ? w - ax - aw : ax, flipV ? h - ay - ah : ay, aw, ah]
  };
}

function baseOf({ t, w, h }) {
  const directions = [[-1, 0], [1, 0], [0, -1], [0, 1]];
  const base = t.map(() => null);
  for (let pass = 0; pass < 4; pass += 1) {
    const raised = [];
    t.forEach((tile, index) => {
      if (base[index] || (tile !== "obstacle" && tile !== "difficult")) return;
      let advantage = 0;
      let floor = 0;
      for (const [dx, dy] of directions) {
        const x = index % w + dx;
        const y = Math.floor(index / w) + dy;
        if (x < 0 || y < 0 || x >= w || y >= h) continue;
        const neighbor = y * w + x;
        const surface = base[neighbor] ?? t[neighbor];
        if (surface === "advantage") advantage += 1;
        if (surface === "floor") floor += 1;
      }
      if (advantage > floor) raised.push(index);
    });
    raised.forEach(index => { base[index] = "advantage"; });
  }
  return base;
}

export function getFireLayout(key, options) {
  let layout;
  if (Object.hasOwn(BOSSES, key)) layout = BOSSES[key]();
  else if (Object.hasOwn(PLACES, key)) layout = getPlace(key, options);
  else return null;

  const { w, h, t, shallow = [], smoke, party, area = null, boss = null, guards = [], name, effect, features } = layout;
  const terrainBase = baseOf(layout);
  const terrain = [...t];
  for (const index of shallow) terrain[index] = "shallow-lava";
  return {
    width: w, height: h, terrain, terrainBase, smoke: [...new Set(smoke)].sort((a, b) => a - b),
    party, area, boss, guards, name, effect, features: features.map(([name, effect]) => ({ name, effect }))
  };
}

function tryPlaceEnemies({ width, height, terrain, area }, units, rng, party) {
  const [ax, ay, aw, ah] = area;
  const cells = [];
  const canOccupy = index => canStartOn(terrain[index]);
  for (let y = ay; y < ay + ah; y += 1) {
    for (let x = ax; x < ax + aw; x += 1) {
      if (canOccupy(y * width + x)) cells.push([x, y, rng()]);
    }
  }
  cells.sort((a, b) => a[2] - b[2]);
  const preferred = cells.map(([x, y]) => [x, y]);
  const inArea = index => {
    const x = index % width;
    const y = Math.floor(index / width);
    return x >= ax && x < ax + aw && y >= ay && y < ay + ah;
  };

  const sorted = [...units].sort((a, b) => b.width - a.width);
  const right = ax + aw / 2 > width / 2;
  const back = [];
  for (let column = 0; column < width / 2; column += 1) {
    const x = right ? width - 1 - column : column;
    for (let y = 0; y < height; y += 1) {
      if (canOccupy(y * width + x)) back.push([x, y]);
    }
  }
  return placeTacticalEncounterUnits(sorted, preferred, [...preferred, ...back], { width, height }, party, {
    canOccupy,
    canPrefer: index => canOccupy(index) && inArea(index)
  });
}

function placeEnemies(layout, units, rng, party) {
  // Repete o sorteio da área se a tentativa deixou peças sobrepostas ou em terreno impróprio.
  for (let attempt = 0; ; attempt += 1) {
    const pieces = tryPlaceEnemies(layout, units, rng, party);
    const occupied = new Set(party.map(({ x, y }) => y * layout.width + x));
    const clash = pieces.some(piece => {
      for (let y = piece.y; y < piece.y + piece.height; y += 1) {
        for (let x = piece.x; x < piece.x + piece.width; x += 1) {
          const index = y * layout.width + x;
          if (occupied.has(index) || !canStartOn(layout.terrain[index])) return true;
          occupied.add(index);
        }
      }
      return false;
    });
    if (!clash) return pieces;
    if (attempt === 20) return packEnemies(layout, units, party) ?? pieces;
  }
}

function packEnemies({ width, height, terrain, area }, units, party) {
  const [ax, , aw] = area;
  const right = ax + aw / 2 > width / 2;
  const partyTiles = new Set(party.map(({ x, y }) => y * width + x));
  const sorted = [...units].sort((a, b) => b.width - a.width);
  const cells = [];
  for (let column = 0; column < width; column += 1) {
    for (let y = 0; y < height; y += 1) cells.push([column, y]);
  }

  // Começa pela borda do lado dos inimigos e volta atrás se uma peça não couber.
  const stepLimit = 20_000;
  let steps = 0;
  const search = (index, occupied, pieces) => {
    if (index === sorted.length) return pieces;
    steps += 1;
    if (steps > stepLimit) return null;
    const unit = sorted[index];
    for (const [column, y] of cells) {
      const x = right ? width - column - unit.width : column;
      if (x < 0 || x + unit.width > width || y + unit.height > height) continue;

      const tiles = [];
      let fits = true;
      for (let row = y; fits && row < y + unit.height; row += 1) {
        for (let col = x; col < x + unit.width; col += 1) {
          const tile = row * width + col;
          if (occupied.has(tile) || !canStartOn(terrain[tile])) {
            fits = false;
            break;
          }
          tiles.push(tile);
        }
      }
      if (!fits) continue;

      const found = search(index + 1, new Set([...occupied, ...tiles]), [...pieces, { ...unit, x, y }]);
      if (found) return found;
      if (steps > stepLimit) return null;
    }
    return null;
  };
  return search(0, partyTiles, []);
}

function placeBossUnits({ boss, guards = [], width, height, terrain }, units, party) {
  const fallback = terrain.flatMap((tile, index) =>
    canStartOn(tile) ? [[index % width, Math.floor(index / width)]] : []);
  const [first] = units;
  const inBossFootprint = index => {
    if (!first || terrain[index] !== "shallow-lava") return false;
    const x = index % width;
    const y = Math.floor(index / width);
    return x >= boss[0] && x < boss[0] + first.width && y >= boss[1] && y < boss[1] + first.height;
  };
  return placeTacticalEncounterUnits(units, [boss, ...guards], fallback, { width, height }, party, {
    canOccupy: index => canStartOn(terrain[index]),
    canPrefer: (index, unit) => canStartOn(terrain[index]) || (unit === first && inBossFootprint(index))
  });
}

export function getFireVariation(seed, eventId) {
  const rng = createRng(`${seed}:${eventId}:mapa`);
  return { flipH: rng() < 0.5, flipV: rng() < 0.5, swap: rng() < 0.5 };
}

export function createFireTacticalMap(event, { seed, river = false } = {}) {
  const encounter = event.node?.resolvedEncounter;
  if (!encounter) return null;

  const isBoss = event.kind === "boss";
  let layout;
  if (isBoss) {
    const match = /^floor-(\d+)-boss$/.exec(event.id);
    if (match) layout = getFireLayout(Number(match[1]));
  } else if (event.kind === "combat" && Object.hasOwn(PLACES, event.title)) {
    layout = getFireLayout(event.title, {
      ...getFireVariation(seed, event.id),
      river: river ? createRng(`${seed}:${event.id}:rio`) : null
    });
  }
  if (!layout) return null;

  const { width, height, terrain, terrainBase, party, boss, smoke, name, effect, features } = layout;
  const allies = getTacticalPartyPieces(party);
  const bossCreatureId = isBoss ? encounter.items.find(item => item.kind === "creature")?.creatureId : undefined;
  const units = getTacticalEncounterUnits(encounter.items, { isBoss, bossCreatureId });
  const enemies = boss
    ? placeBossUnits(layout, units, allies)
    : placeEnemies(layout, units, createRng(`${seed}:${event.id}:inimigos`), allies);
  const scene = createTacticalScene({
    width, height, terrain, terrainBase, pieces: [...allies, ...enemies],
    features: smoke.length ? [{ type: "concealment", label: "Cinza no ar", indices: smoke }] : []
  });
  return {
    theme: "fogo", scene, width, height, climate: [], enemyCount: enemies.length, trapCount: 0,
    terrain: { name, effect, features }
  };
}
