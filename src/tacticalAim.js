import { isInMelee } from "./tacticalFlanking.js";
import { canAct, describeIdle, describeMarkedAttack, hasMark } from "./tacticalMarks.js";
import { MIST_SIGHT, PLAYER_SIGHT } from "./tacticalSight.js";

// Mirar na grade: o que a posição diz sobre um ataque. Regras do Livro Básico (p. 143, 233, 238 e 239), com as decisões do PO:
// uma linha só, do centro de quem ataca ao centro do alvo, e conta apenas o que ela atravessa. A arma é da mesa.
const RANGES = [[6, "curto"], [20, "médio"], [60, "longo"]];
const METERS_PER_SQUARE = 1.5;
const COVER_NAMES = { obstacle: "Obstáculo", tree: "Árvore" };
const EPSILON = 1e-9;
// Nos Planos, a visibilidade reduzida tem regra própria: a nuvem do Ar e a cortina das Trevas.
const CLOUDS = {
  ar: ({ isAdjacent }) => (isAdjacent ? { chance: 20, why: "Nuvem, a até 1,5 m." } : { chance: 50, why: "Nuvem, além de 1,5 m." }),
  trevas: () => ({ chance: 50, why: "Cortina no caminho." })
};

const getCenter = ({ x, y, width, height }) => [x + width / 2, y + height / 2];
const listNames = (names) => (names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} e ${names.at(-1)}`);
const formatMeters = (squares) => `${String(squares * METERS_PER_SQUARE).replace(".", ",")} m`;

/** Quadrados de distância num eixo, contando o de chegada; 0 quando os dois se sobrepõem nele. */
const gap = (a, aSize, b, bSize) => Math.max(b - (a + aSize - 1), a - (b + bSize - 1), 0);

/** Fração da linha em que ela entra no retângulo; null se só encosta na quina ou corre pela borda. */
function getEntry(from, to, { x, y, width, height }) {
  let enter = 0;
  let leave = 1;
  for (const [axis, start, size] of [[0, x, width], [1, y, height]]) {
    const delta = to[axis] - from[axis];
    if (Math.abs(delta) < EPSILON) {
      if (from[axis] <= start + EPSILON || from[axis] >= start + size - EPSILON) return null;
      continue;
    }
    const sides = [(start - from[axis]) / delta, (start + size - from[axis]) / delta];
    enter = Math.max(enter, Math.min(...sides));
    leave = Math.min(leave, Math.max(...sides));
  }
  return leave - enter > 1e-6 ? enter : null;
}

/** Quadrados atravessados pela linha, do mais perto ao mais longe, fora os de quem ataca. */
function getCrossedCells(from, to, attacker, { width, height }) {
  const cells = [];
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const isOwn = x >= attacker.x && x < attacker.x + attacker.width && y >= attacker.y && y < attacker.y + attacker.height;
      if (isOwn) continue;
      const at = getEntry(from, to, { x, y, width: 1, height: 1 });
      if (at !== null) cells.push({ at, indices: [y * width + x] });
      // Correndo pela divisa, a linha só para se os dois quadrados vizinhos bloqueiam.
      else if (from[0] === to[0] && from[0] === x && x > 0) {
        const between = getEntry(from, to, { x: x - 0.5, y, width: 1, height: 1 });
        if (between !== null) cells.push({ at: between, indices: [y * width + x, y * width + x - 1] });
      } else if (from[1] === to[1] && from[1] === y && y > 0) {
        const between = getEntry(from, to, { x, y: y - 0.5, width: 1, height: 1 });
        if (between !== null) cells.push({ at: between, indices: [y * width + x, (y - 1) * width + x] });
      }
    }
  }
  // Passando exatamente pela quina entre dois quadrados na diagonal: um só não atrapalha, os dois juntos fecham a passagem.
  const [dx, dy] = [to[0] - from[0], to[1] - from[1]];
  if (dx && dy) {
    for (let x = Math.ceil(Math.min(from[0], to[0])); x <= Math.max(from[0], to[0]); x += 1) {
      const at = (x - from[0]) / dx;
      const y = Math.round(from[1] + dy * at);
      const isInside = at > 0 && at < 1 && x > 0 && x < width && y > 0 && y < height;
      if (!isInside || Math.abs(from[1] + dy * at - y) > EPSILON) continue;
      cells.push({ at, indices: dx * dy > 0 ? [(y - 1) * width + x, y * width + x - 1] : [(y - 1) * width + x - 1, y * width + x] });
    }
  }
  return cells.sort((a, b) => a.at - b.at);
}

/** Tipos de cada quadrado: terreno, base e elementos por cima. */
function readTypes({ terrain, terrainBase, features = [] }) {
  const byIndex = new Map();
  for (const { type, indices = [] } of features) {
    for (const index of indices) byIndex.set(index, [...(byIndex.get(index) ?? []), type]);
  }
  return (index) => [terrain[index], terrainBase?.[index], ...(byIndex.get(index) ?? [])];
}

function getPieceIndices({ x, y, width, height }, boardWidth) {
  const indices = [];
  for (let row = y; row < y + height; row += 1) {
    for (let column = x; column < x + width; column += 1) indices.push(row * boardWidth + column);
  }
  return indices;
}

/** A mais forte entre a escuridão ou neblina do mapa e o que cobre a linha ou o alvo. */
function getCamouflage({ squares, isAdjacent, theme, mist, cloudy, leafy }) {
  const found = [];
  if (mist) {
    found.push(isAdjacent ? { chance: 20, why: "Neblina, a até 1,5 m." } : { chance: 50, why: `Neblina, além de ${formatMeters(MIST_SIGHT)}.` });
  } else if (PLAYER_SIGHT[theme] && squares > PLAYER_SIGHT[theme]) {
    found.push({ chance: 50, why: `Escuridão, além de ${formatMeters(PLAYER_SIGHT[theme])}.` });
  }
  if (cloudy) found.push(CLOUDS[theme]?.({ isAdjacent }) ?? { chance: 20, why: "Visibilidade reduzida." });
  if (leafy) found.push({ chance: 20, why: "Folhagem." });
  return found.sort((a, b) => b.chance - a.chance)[0] ?? null;
}

/**
 * `pieces` são só as que a tela mostra: a conta não pode denunciar um inimigo escondido. `isUnseen` diz os quadrados cujo
 * terreno os jogadores não veem; eles ficam fora da conta e `hasUnseen` avisa.
 */
export function getAim(attacker, target, pieces, scene, { theme = null, mist = false, isUnseen = () => false } = {}) {
  const from = getCenter(attacker);
  const to = getCenter(target);
  const dx = gap(attacker.x, attacker.width, target.x, target.width);
  const dy = gap(attacker.y, attacker.height, target.y, target.height);
  const squares = dx + dy;
  const isAdjacent = Math.max(dx, dy) <= 1;

  const typesAt = readTypes(scene);
  const crossed = getCrossedCells(from, to, attacker, scene);
  const known = crossed.filter(({ indices }) => !indices.some(isUnseen));
  const findCrossed = (types) => known.find(({ indices }) => indices.every((index) => typesAt(index).some((type) => types.includes(type))));
  const targetIndices = getPieceIndices(target, scene.width);
  const isOn = (indices, type) => indices.some((index) => !isUnseen(index) && typesAt(index).includes(type));

  const wall = findCrossed(["wall"]);
  const things = Object.keys(COVER_NAMES).map((type) => ({ name: COVER_NAMES[type], cell: findCrossed([type]) })).filter(({ cell }) => cell);
  // Criatura menor que o alvo nunca dá cobertura. Do tamanho dele, só a partir da segunda. Quem caiu também não.
  const inWay = pieces
    .filter(({ id, width, down }) => !down && id !== attacker.id && id !== target.id && width >= target.width)
    .map((piece) => ({ piece, at: getEntry(from, to, piece) }))
    .filter(({ at }) => at !== null)
    .sort((a, b) => a.at - b.at);
  const larger = inWay.filter(({ piece }) => piece.width > target.width);
  const covering = inWay.length > 1 ? inWay : larger;

  let cover = null;
  if (wall) cover = { kind: "total", at: wall.at, things: ["Parede"], creatureIds: [] };
  else if (things.length || covering.length) {
    cover = {
      kind: "light",
      at: Math.min(...things.map(({ cell }) => cell.at), ...covering.map(({ at }) => at)),
      things: things.map(({ name }) => name),
      creatureIds: covering.map(({ piece }) => piece.id)
    };
  }

  return {
    from, to, squares, attacker, target,
    range: RANGES.find(([limit]) => squares <= limit)?.[1] ?? null,
    isInReach: isInMelee(attacker, target),
    cover,
    hasDoor: Boolean(findCrossed(["door"])),
    engagedByIds: pieces.filter((piece) => piece.side !== target.side && canAct(piece) && isInMelee(piece, target)).map(({ id }) => id),
    isHigher: isOn(getPieceIndices(attacker, scene.width), "advantage") && !isOn(targetIndices, "advantage"),
    camouflage: hasMark(attacker, "cego") ? { chance: 50, why: "Quem ataca está cego." } : getCamouflage({
      squares, isAdjacent, theme, mist,
      cloudy: Boolean(findCrossed(["concealment"])) || isOn(targetIndices, "concealment"),
      leafy: Boolean(findCrossed(["foliage"])) || isOn(targetIndices, "foliage")
    }),
    hasUnseen: known.length < crossed.length
  };
}

/** Linhas do cartão, só com o que vale neste ataque: `{ label, value, detail }`. */
export function describeAim(aim, getName) {
  const { squares, range, isInReach, cover, hasDoor, engagedByIds, isHigher, camouflage, hasUnseen, attacker, target } = aim;
  if (!canAct(attacker)) return [{ label: "Quem ataca não age", value: "sem ataque", detail: `${describeIdle(attacker)}: sem ações.` }];
  if (cover?.kind === "total") return [{ label: "Cobertura total", value: "sem ataque", detail: "A parede corta a linha até o alvo." }];

  const rows = [];
  const distance = squares === 0 ? "No mesmo espaço." : `${squares} ${squares === 1 ? "quadrado" : "quadrados"}, ${range ? `alcance ${range}` : "além do alcance longo"}.`;
  // Até o dobro do alcance da arma, o ataque sofre –5.
  const shorter = RANGES.find(([limit]) => squares > limit && squares <= limit * 2)?.[1];
  rows.push({
    label: "Distância",
    value: formatMeters(squares),
    detail: [distance, shorter && `Arma de alcance ${shorter} ataca com –5.`, isInReach && "Alcança em corpo a corpo."].filter(Boolean).join(" ")
  });
  if (cover) {
    const names = cover.creatureIds.map(getName);
    const creatures = names.length > 1 ? `${listNames(names)} no caminho.` : names.length ? `${names[0]} no caminho, maior que o alvo.` : "";
    rows.push({ label: "Cobertura leve", value: "+5 na Defesa", detail: [...cover.things.map((name) => `${name} no caminho.`), creatures].filter(Boolean).join(" ") });
  }
  if (hasDoor) rows.push({ label: "Porta no caminho", value: "a mesa decide", detail: "Fechada, é cobertura total." });
  rows.push(...describeMarkedAttack(attacker, target));
  if (engagedByIds.length) {
    rows.push({ label: "Alvo em corpo a corpo", value: "–5 no ataque", detail: `Só para ataque à distância. Está ao alcance de ${listNames(engagedByIds.map(getName))}.` });
  }
  if (isHigher) rows.push({ label: "Posição elevada", value: "+2 no ataque", detail: "Quem ataca está no alto, e o alvo não." });
  if (camouflage) {
    const isTotal = camouflage.chance === 50;
    rows.push({
      label: `Camuflagem ${isTotal ? "total" : "leve"}`, value: `${camouflage.chance}% de falha`,
      detail: `${camouflage.why} Role 1d10 junto: ${isTotal ? "de 1 a 5" : "1 ou 2"} erra.`
    });
  }
  if (hasUnseen) rows.push({ label: "Trecho no escuro", value: "o mestre diz", detail: "A linha passa por onde o grupo não vê." });
  return rows;
}
