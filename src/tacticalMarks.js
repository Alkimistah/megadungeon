// Marcas de condição nas peças (Livro Básico, p. 394 e 395). O mestre põe e tira; o mapa só lê a posição e os números.
// `causes` são as condições que vêm junto. `idle` é quem não pode agir. Com `icon`, a marca fica na lista principal.
export const MARKS = {
  caido: { name: "Caído", icon: "M8 2v8M4.5 7L8 10.5 11.5 7M3 14h10", text: "–5 em ataque corpo a corpo e só 1,5 m de deslocamento. Na Defesa, –5 contra corpo a corpo e +5 contra ataque à distância." },
  agarrado: { name: "Agarrado", icon: "M4 2v6a4 4 0 0 0 8 0V2M2 5h4M10 5h4", causes: ["desprevenido", "imovel"], text: "Desprevenido e imóvel, –2 em ataque e só com arma leve. Tiro contra ele tem 50% de chance de ir no alvo errado." },
  cego: { name: "Cego", icon: "M2 8q6-6 12 0q-6 6-12 0M3 13L13 3", causes: ["desprevenido", "lento"], text: "Desprevenido, lento e –5 em perícias de Força e Destreza, inclusive ataque. Todos os alvos dele têm camuflagem total." },
  desprevenido: { name: "Desprevenido", icon: "M8 2l5 2v4q0 4-5 6q-5-2-5-6V4zM8 2L6.5 6l3 2-2 6", text: "–5 na Defesa e em Reflexos." },
  vulneravel: { name: "Vulnerável", icon: "M8 2l5 2v4q0 4-5 6q-5-2-5-6V4z", text: "–2 na Defesa." },
  enredado: { name: "Enredado", icon: "M3 3l10 10M13 3L3 13M8 2v12M2 8h12", causes: ["lento", "vulneravel"], text: "Lento, vulnerável e –2 em ataque." },
  lento: { name: "Lento", icon: "M8 3L3 8l5 5M13 3L8 8l5 5", text: "Metade do deslocamento. Não corre nem faz investida." },
  imovel: { name: "Imóvel", icon: "M4 7h8v7H4zM5.5 7V5a2.5 2.5 0 0 1 5 0v2", text: "Deslocamento 0." },
  ofuscado: { name: "Ofuscado", icon: "M8 5.5a2.5 2.5 0 1 0 .01 0M8 1v2M8 13v2M1 8h2M13 8h2M3 3l1.4 1.4M11.6 11.6L13 13M13 3l-1.4 1.4M4.4 11.6L3 13", text: "–2 em ataque e em Percepção." },
  atordoado: { name: "Atordoado", icon: "M8 8a1.5 1.5 0 1 1 3 0a4 4 0 1 1-8 0a6 6 0 0 1 10-4", causes: ["desprevenido"], idle: true, text: "Desprevenido e sem ações." },
  paralisado: { name: "Paralisado", icon: "M9 2L4 9h4l-1 5 5-7H8z", causes: ["imovel", "indefeso"], idle: true, text: "Imóvel e indefeso. Só ações mentais." },
  inconsciente: { name: "Inconsciente", icon: "M4 3h8L4 13h8", causes: ["indefeso"], idle: true, text: "Indefeso e sem ações." },
  indefeso: { name: "Indefeso", icon: "M3 3l10 10M13 3L3 13", causes: ["desprevenido"], text: "–10 na Defesa. Falha em Reflexos e pode sofrer golpe de misericórdia." },
  chamas: { name: "Em chamas", icon: "M8 2q4 4 4 7.5a4 4 0 0 1-8 0Q4 7 6 6q.5 2 2 2Q9 5 8 2z", text: "1d6 de fogo no início do turno. Apaga com ação padrão ou água." },
  sangrando: { name: "Sangrando", icon: "M8 2q4.5 6 4.5 8.5a4.5 4.5 0 0 1-9 0Q3.5 8 8 2z", text: "Constituição CD 15 no início do turno, ou perde 1d6 PV." },
  abalado: { name: "Abalado", text: "–2 em testes de perícia, inclusive ataque." },
  alquebrado: { name: "Alquebrado", text: "Habilidades custam +1 PM." },
  apavorado: { name: "Apavorado", text: "–5 em testes de perícia, inclusive ataque. Não se aproxima da fonte do medo." },
  confuso: { name: "Confuso", text: "Role 1d6 no início do turno." },
  debilitado: { name: "Debilitado", text: "–5 em Força, Destreza e Constituição e nas perícias delas, inclusive ataque." },
  doente: { name: "Doente", text: "Depende da doença." },
  enfeiticado: { name: "Enfeitiçado", text: "Prestativo com quem o enfeitiçou." },
  enjoado: { name: "Enjoado", text: "Só uma ação padrão ou de movimento por rodada." },
  envenenado: { name: "Envenenado", text: "Depende do veneno." },
  esmorecido: { name: "Esmorecido", text: "–5 em Inteligência, Sabedoria e Carisma e nas perícias delas." },
  exausto: { name: "Exausto", causes: ["debilitado", "lento", "vulneravel"], text: "Debilitado, lento e vulnerável." },
  fascinado: { name: "Fascinado", idle: true, text: "–5 em Percepção e sem ações, até sofrer ação hostil." },
  fatigado: { name: "Fatigado", causes: ["fraco", "vulneravel"], text: "Fraco e vulnerável." },
  fraco: { name: "Fraco", text: "–2 em Força, Destreza e Constituição e nas perícias delas, inclusive ataque." },
  frustrado: { name: "Frustrado", text: "–2 em Inteligência, Sabedoria e Carisma e nas perícias delas." },
  pasmo: { name: "Pasmo", idle: true, text: "Sem ações." },
  petrificado: { name: "Petrificado", causes: ["inconsciente"], idle: true, text: "Inconsciente, com redução de dano 8." },
  sobrecarregado: { name: "Sobrecarregado", text: "–5 de penalidade de armadura e –3 m de deslocamento." },
  surdo: { name: "Surdo", text: "Não ouve. –5 em Iniciativa." },
  surpreendido: { name: "Surpreendido", causes: ["desprevenido"], idle: true, text: "Desprevenido e sem ações." }
};

const DEFENSE = [["indefeso", 10], ["desprevenido", 5], ["vulneravel", 2]];
const ATTACK = [["apavorado", 5], ["debilitado", 5], ["cego", 5], ["agarrado", 2], ["enredado", 2], ["ofuscado", 2], ["abalado", 2], ["fraco", 2]];
const METERS_PER_SQUARE = 1.5;

const listNames = (ids) => {
  const names = ids.map((id, index) => (index ? MARKS[id].name.toLocaleLowerCase("pt-BR") : MARKS[id].name));
  return names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} e ${names.at(-1)}`;
};

export const isMark = (id) => typeof id === "string" && Object.hasOwn(MARKS, id);

/** Só as condições que o app conhece, sem repetir. */
export const readMarks = (marks) => (Array.isArray(marks) ? [...new Set(marks.filter(isMark))] : []);

/** As marcadas pelo mestre, na ordem dele, e depois as que vêm junto. */
export function getAllMarks({ marks = [] }) {
  const all = new Set(marks);
  // O Set cresce durante a volta: a causa da causa também entra.
  for (const id of all) for (const cause of MARKS[id].causes ?? []) all.add(cause);
  return all;
}

/** Marcas do mestre que trazem esta junto. */
export const getMarkSources = (piece, id) =>
  (piece.marks ?? []).filter((source) => source !== id && getAllMarks({ marks: [source] }).has(id));

/** "por enredado", ou vazio se a própria condição foi marcada. */
export function describeSources(piece, id) {
  if (piece.marks?.includes(id)) return "";
  const sources = getMarkSources(piece, id);
  return sources.length ? `por ${listNames(sources).toLocaleLowerCase("pt-BR")}` : "";
}

export function hasMark(piece, ...ids) {
  if (!piece.marks?.length) return false;
  const all = getAllMarks(piece);
  return ids.some((id) => all.has(id));
}

/** Quem não pode agir, ou caiu com 0 PV (`down`), não ameaça ninguém: decisão do PO. */
export const canAct = (piece) => !piece.down && ![...getAllMarks(piece)].some((id) => MARKS[id].idle);

/** Inimigo caído ou indefeso pode ser atravessado (Livro Básico, p. 238). */
export const isCrossable = (piece) => hasMark(piece, "caido", "indefeso");

/** Deslocamento com as marcas, em metros, e o motivo; `reason` vazio quando nada muda. */
export function getMarkedSpeed(piece, meters) {
  if (piece.down) return { meters: 0, reason: "Caiu com 0 PV." };
  if (!canAct(piece)) return { meters: 0, reason: "Não pode agir." };
  const withSource = (id) => [MARKS[id].name, describeSources(piece, id)].filter(Boolean).join(" ");
  if (hasMark(piece, "imovel")) return { meters: 0, reason: `${withSource("imovel")}: não se move.` };
  let squares = meters / METERS_PER_SQUARE;
  const reasons = [];
  if (hasMark(piece, "sobrecarregado")) {
    squares = Math.max(0, squares - 2);
    reasons.push("Sobrecarregado: –3 m.");
  }
  if (hasMark(piece, "lento")) {
    squares = Math.floor(squares / 2);
    reasons.push(`${withSource("lento")}: metade.`);
  }
  if (hasMark(piece, "caido")) {
    squares = Math.min(squares, 1);
    reasons.push("Caído: 1,5 m.");
  }
  return { meters: squares * METERS_PER_SQUARE, reason: reasons.join(" ") };
}

/** Linhas do Mirar que vêm das marcas: `{ label, value, detail }`. Efeitos iguais não se somam, vale o pior (p. 394). */
export function describeMarkedAttack(attacker, target) {
  const rows = [];
  const worst = DEFENSE.find(([id]) => hasMark(target, id));
  if (worst) {
    const source = describeSources(target, worst[0]);
    rows.push({ label: "Defesa do alvo", value: `–${worst[1]}`, detail: `${MARKS[worst[0]].name}${source && `, ${source}`}.` });
  }
  if (hasMark(target, "caido")) {
    rows.push({ label: "Alvo caído", value: "–5 ou +5", detail: "Na Defesa: –5 contra corpo a corpo, +5 contra ataque à distância. Soma com o resto." });
  }
  const found = ATTACK.filter(([id]) => hasMark(attacker, id));
  if (found.length) {
    const penalty = Math.max(...found.map(([, value]) => value));
    const names = listNames(found.filter(([, value]) => value === penalty).map(([id]) => id));
    rows.push({ label: "Ataque de quem mira", value: `–${penalty}`, detail: `${names}.${found.length > 1 ? " Não se somam, vale o pior." : ""}` });
  }
  if (hasMark(attacker, "caido")) {
    rows.push({ label: "Quem ataca está caído", value: "–5 no ataque", detail: `Só em corpo a corpo.${found.length ? " Não soma com a outra marca, vale o pior." : ""}` });
  }
  if (hasMark(attacker, "agarrado")) rows.push({ label: "Quem ataca está agarrado", value: "arma leve", detail: "Só pode atacar com arma leve." });
  if (hasMark(target, "agarrado")) rows.push({ label: "Tiro em alvo agarrado", value: "50% no errado", detail: "Só para ataque à distância." });
  return rows;
}

/** Condições que deixam a peça sem ações, por extenso. */
export const describeIdle = (piece) => piece.down ? "Caiu com 0 PV" : listNames((piece.marks ?? []).filter((id) => !canAct({ marks: [id] })));
