// Mapas táticos da Masmorra: cenas sorteadas (16x12), encontros finais (14x10) e sala da Matriarca (20x14).
import {
  createDungeonTacticalLayout,
  DUNGEON_MAP_HEIGHT as TACTICAL_HEIGHT,
  DUNGEON_MAP_WIDTH as TACTICAL_WIDTH,
  dungeonTacticalLayouts
} from "./dungeonTacticalLayouts.js";
import { createExtendedTacticalMap } from "./extendedTacticalMap.js";
import { pick, randomInt, shuffle } from "./random.js";

const BOSS_TACTICAL_WIDTH = 20;
const BOSS_TACTICAL_HEIGHT = 14;

function getEncounterEnemyCount(encounterNode) {
  return encounterNode?.resolvedEncounter?.items
    ?.filter((item) => item.kind === "creature")
    .reduce((total, item) => total + (item.quantity || 1), 0) || 0;
}

function hasTrap(encounterNode) {
  return Boolean(encounterNode?.resolvedEncounter?.items?.some((item) => item.kind === "trap"));
}

function setCells(cells, positions, marker) {
  positions.forEach(([x, y]) => {
    if (cells[y]?.[x]) cells[y][x] = marker;
  });
}

function getFreePositions(cells, positions) {
  return positions.filter(([x, y]) => cells[y]?.[x] === "floor");
}

function allFreePositions(cells) {
  const positions = [];
  for (let y = 1; y < TACTICAL_HEIGHT - 1; y += 1) {
    for (let x = 1; x < TACTICAL_WIDTH - 1; x += 1) {
      if (cells[y][x] === "floor") positions.push([x, y]);
    }
  }
  return positions;
}

function placeMarkers(cells, positions, marker, count, rng) {
  let placed = 0;
  const candidates = [
    ...shuffle(rng, getFreePositions(cells, positions)),
    ...shuffle(rng, allFreePositions(cells))
  ];

  for (const [x, y] of candidates) {
    if (placed >= count) break;
    if (cells[y]?.[x] === "floor") {
      cells[y][x] = marker;
      placed += 1;
    }
  }
}

function distanceBetween([x1, y1], [x2, y2]) {
  return Math.abs(x1 - x2) + Math.abs(y1 - y2);
}

function isolatePartyMarker(cells, rng) {
  const partyPositions = getMarkerPositions(cells, "party");
  if (partyPositions.length < 2) return;

  const remaining = partyPositions.slice(0, -1);
  const [removedX, removedY] = partyPositions[partyPositions.length - 1];
  cells[removedY][removedX] = "floor";

  const candidates = shuffle(rng, allFreePositions(cells))
    .map((position) => ({
      distance: Math.min(...remaining.map((partyPosition) => distanceBetween(position, partyPosition))),
      position
    }))
    .sort((a, b) => b.distance - a.distance);
  const selected = candidates.find((candidate) => candidate.distance >= 4) || candidates[0];

  if (selected) {
    const [x, y] = selected.position;
    cells[y][x] = "party";
  } else {
    cells[removedY][removedX] = "party";
  }
}

function isTrapPlacementCell(cell) {
  return cell === "floor" || cell === "advantage";
}

function getMarkerPositions(cells, marker) {
  const positions = [];
  for (let y = 0; y < TACTICAL_HEIGHT; y += 1) {
    for (let x = 0; x < TACTICAL_WIDTH; x += 1) {
      if (cells[y][x] === marker) positions.push([x, y]);
    }
  }
  return positions;
}

function getCenter(positions) {
  if (!positions.length) return [Math.floor(TACTICAL_WIDTH / 2), Math.floor(TACTICAL_HEIGHT / 2)];

  const [sumX, sumY] = positions.reduce(([accX, accY], [x, y]) => [accX + x, accY + y], [0, 0]);
  return [Math.round(sumX / positions.length), Math.round(sumY / positions.length)];
}

function getTrapZoneCandidates(cells, [midX, midY], rng) {
  const zones = [];

  for (let y = 1; y < TACTICAL_HEIGHT - 1; y += 1) {
    zones.push(Array.from({ length: TACTICAL_WIDTH - 2 }, (_, index) => [index + 1, y]));
  }

  for (let x = 1; x < TACTICAL_WIDTH - 1; x += 1) {
    zones.push(Array.from({ length: TACTICAL_HEIGHT - 2 }, (_, index) => [x, index + 1]));
  }

  zones.push([[midX - 1, midY], [midX, midY], [midX + 1, midY], [midX, midY - 1], [midX, midY + 1]]);
  zones.push([[midX - 1, midY - 1], [midX, midY - 1], [midX + 1, midY - 1], [midX - 1, midY], [midX, midY], [midX + 1, midY]]);
  zones.push([[midX - 1, midY - 1], [midX - 1, midY], [midX - 1, midY + 1], [midX, midY - 1], [midX, midY], [midX, midY + 1]]);

  return shuffle(rng, zones)
    .map((zone) => zone.filter(([x, y]) =>
      x > 0 && y > 0 && x < TACTICAL_WIDTH - 1 && y < TACTICAL_HEIGHT - 1 && isTrapPlacementCell(cells[y][x])
    ))
    .filter((zone) => zone.length >= 2)
    .sort((a, b) => {
      const aCenter = getCenter(a);
      const bCenter = getCenter(b);
      const aScore = Math.abs(aCenter[0] - midX) + Math.abs(aCenter[1] - midY);
      const bScore = Math.abs(bCenter[0] - midX) + Math.abs(bCenter[1] - midY);
      return aScore - bScore;
    });
}

function placeTrapZone(cells, center, trapCount, rng) {
  if (trapCount <= 0) return;

  const targetSize = randomInt(rng, 3, 7);
  const candidates = getTrapZoneCandidates(cells, center, rng);
  const selected = candidates.find((zone) => zone.length >= targetSize) || candidates[0];

  if (!selected) return setCellsIfOpen(cells, [center], "trap");

  setCells(cells, selected.slice(0, Math.min(selected.length, targetSize)), "trap");
}

function normalizeTag(tag) {
  return String(tag || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("pt-BR");
}

function trapHasAnyTag(trap, tags) {
  const normalizedTags = (trap?.tags || []).map(normalizeTag);
  const normalizedName = normalizeTag(`${trap?.id || ""} ${trap?.name || ""}`);

  return tags.some((tag) =>
    normalizedTags.includes(normalizeTag(tag)) || normalizedName.includes(normalizeTag(tag))
  );
}

function hasArachnidCreature(encounterNode) {
  return Boolean(encounterNode?.resolvedEncounter?.items?.some((item) =>
    item.kind === "creature" && normalizeTag(`${item.creatureId || ""} ${item.name || ""}`).includes("aranh")
  ));
}

function getTacticalThreatKind(encounterNode) {
  const trap = encounterNode?.trap;

  if (trapHasAnyTag(trap, ["fosso", "queda", "estacas"])) return "pit";
  if (trapHasAnyTag(trap, ["lamina", "pendulo", "corte", "multiplos ataques"])) return "blade";
  if (trapHasAnyTag(trap, ["virote", "projetil", "perfuracao"])) return "projectile";
  if (trapHasAnyTag(trap, ["magica", "runa", "simbolo"])) return "rune";
  if (trapHasAnyTag(trap, ["gas", "veneno", "nuvem"])) return "gas";
  if (trapHasAnyTag(trap, ["impacto", "bloco", "desabamento"])) return "rubble";
  if (trapHasAnyTag(trap, ["rede", "agarrado", "teia"])) return "web";
  if (hasArachnidCreature(encounterNode)) return "webCombat";

  return trap ? "generic" : "none";
}

function setCellsIfOpen(cells, positions, marker) {
  positions.forEach(([x, y]) => {
    if (x > 0 && y > 0 && x < TACTICAL_WIDTH - 1 && y < TACTICAL_HEIGHT - 1 &&
      ["floor", "trap", "web", "difficult", "advantage"].includes(cells[y]?.[x])) {
      cells[y][x] = marker;
    }
  });
}

function getThreatCenter(cells, openPassages, adjacentToParty) {
  const party = getMarkerPositions(cells, "party");
  const partyCenter = getCenter(party);
  const enemies = getMarkerPositions(cells, "enemy");
  const free = allFreePositions(cells);
  const exits = openPassages.slice(1).flatMap(passage => passage.inner);
  const farthest = free.reduce((best, point) =>
    distanceBetween(point, partyCenter) > distanceBetween(best, partyCenter) ? point : best, partyCenter);
  const target = enemies.length ? getCenter(enemies) : exits.length ? getCenter(exits) : farthest;
  const center = getCenter([partyCenter, target]);
  const distance = adjacentToParty
    ? point => Math.min(...party.map(position => distanceBetween(position, point)))
    : point => distanceBetween(point, center);
  return free.sort((a, b) => distance(a) - distance(b))[0] ?? center;
}

function getThreatLines(cells, center) {
  const trace = (dx, dy) => {
    const points = [];
    let [x, y] = center;
    x += dx;
    y += dy;
    while (isTrapPlacementCell(cells[y]?.[x]) &&
      x > 0 && y > 0 && x < TACTICAL_WIDTH - 1 && y < TACTICAL_HEIGHT - 1) {
      points.push([x, y]);
      x += dx;
      y += dy;
    }
    return points;
  };
  return [
    [...trace(-1, 0).reverse(), center, ...trace(1, 0)],
    [...trace(0, -1).reverse(), center, ...trace(0, 1)]
  ];
}

function placePitThreat(cells, center) {
  const lines = getThreatLines(cells, center).filter(line => line.length > 1);
  const crossSection = lines.sort((a, b) => a.length - b.length)[0] ?? [center];
  // A armadilha pode tomar uma faixa inteira quando a cena é só de travessia.
  const pit = getMarkerPositions(cells, "enemy").length ? crossSection.slice(0, -1) : crossSection;
  setCellsIfOpen(cells, pit.length ? pit : [center], "pit");
}

function placeBladeThreat(cells, [centerX, centerY]) {
  const bladeCells = [
    [centerX, centerY],
    [centerX + 1, centerY],
    [centerX, centerY + 1]
  ];

  setCellsIfOpen(cells, bladeCells, "trap");
}

function placeProjectileThreat(cells, center) {
  const [line] = getThreatLines(cells, center).sort((a, b) => b.length - a.length);
  setCellsIfOpen(cells, line, "trap");
  if (line.length > 1) setCellsIfOpen(cells, [line[0]], "mechanism");
}

function placeAreaThreat(cells, [centerX, centerY], marker = "trap") {
  const area = [
    [centerX - 1, centerY - 1], [centerX, centerY - 1],
    [centerX - 1, centerY], [centerX, centerY]
  ];

  setCellsIfOpen(cells, area, marker);
}

function placeRubbleThreat(cells, [centerX, centerY]) {
  const rubble = [
    [centerX - 1, centerY], [centerX, centerY], [centerX + 1, centerY],
    [centerX, centerY - 1], [centerX, centerY + 1]
  ];

  setCellsIfOpen(cells, rubble.slice(0, 2), "obstacle");
  setCellsIfOpen(cells, rubble.slice(2), "difficult");
}

function placeWebThreat(cells, [centerX, centerY], rng) {
  const web = [];

  for (let y = centerY - 1; y <= centerY + 1; y += 1) {
    for (let x = centerX - 1; x <= centerX + 1; x += 1) {
      web.push([x, y]);
    }
  }

  setCellsIfOpen(cells, web, "web");
  setCellsIfOpen(cells, [[centerX, centerY]], "reinforcement");

  const extra = shuffle(rng, allFreePositions(cells)).slice(0, 4);
  setCellsIfOpen(cells, extra, "web");
}

function placeThreatFeature(cells, { threat, openPassages, trapCount, rng, hasAdjacentThreat }) {
  if (threat === "none") return;

  const center = getThreatCenter(cells, openPassages, hasAdjacentThreat);
  if (threat === "pit") return placePitThreat(cells, center);
  if (threat === "blade") return placeBladeThreat(cells, center);
  if (threat === "projectile") return placeProjectileThreat(cells, center);
  if (threat === "rune") return placeAreaThreat(cells, center, "mechanism");
  if (threat === "gas") return placeAreaThreat(cells, center);
  if (threat === "rubble") return placeRubbleThreat(cells, center);
  if (threat === "web" || threat === "webCombat") return placeWebThreat(cells, center, rng);
  if (hasAdjacentThreat) return placeAreaThreat(cells, center);

  return placeTrapZone(cells, center, trapCount, rng);
}

// Tipo do bloco no mapa. A rede de aranhas do combate não é armadilha: continua no terreno.
const TRAP_ZONE_TYPES = { none: null, webCombat: null, pit: "pit", web: "web", rune: "mechanism" };

/** Quadrados tomados pela armadilha, para o mestre poder movê-la e escondê-la dos jogadores. */
function getTrapZone(before, cells, threat) {
  const type = threat in TRAP_ZONE_TYPES ? TRAP_ZONE_TYPES[threat] : "trap";
  if (!type) return null;
  const indices = cells.flat().flatMap((cell, index) => (cell === before[index] ? [] : [index]));
  return indices.length ? { type, indices, terrain: indices.map(index => before[index]) } : null;
}

export function createTacticalMap({ encounterNode, floor, rng, sceneEffects = [] }) {
  if (floor < 1 || floor > 9 || !encounterNode?.resolvedEncounter?.items?.length) return null;

  const enemyCount = getEncounterEnemyCount(encounterNode);
  const trapCount = hasTrap(encounterNode) ? 1 : 0;
  const hasAdvantage = sceneEffects.some(effect => effect.type === "partyAdvantage");
  const hasIsolatedParty = sceneEffects.some(effect => effect.type === "isolatedParty");
  const hasAdjacentThreat = sceneEffects.some(effect => effect.type === "partyAdjacentToThreat");
  const threat = getTacticalThreatKind(encounterNode);
  const usesRoom = ["gas", "rubble", "web", "webCombat"].includes(threat) || enemyCount >= 5;
  const usesCorridor = ["pit", "blade", "projectile"].includes(threat);
  const rank = layout => {
    if (usesCorridor) return layout.hall ? 1 : 0;
    if (usesRoom) return layout.hall || layout.room ? 0 : 1;
    return 0;
  };
  const candidates = shuffle(rng, dungeonTacticalLayouts).sort((a, b) => rank(a) - rank(b));
  let bestMap;
  let bestOverlap = Infinity;

  for (const layout of candidates) {
    const { cells, openPassages } = createDungeonTacticalLayout(layout, rng);
    const party = getMarkerPositions(cells, "party");
    const distanceToParty = point => Math.min(...party.map(position => distanceBetween(point, position)));
    const free = allFreePositions(cells);
    const enemyPositions = free.filter(position => distanceToParty(position) >= 5);
    const adjacentEnemy = hasAdjacentThreat && threat === "none" && enemyCount > 0
      ? pick(rng, free.filter(position => distanceToParty(position) === 1))
      : null;
    if (adjacentEnemy) setCells(cells, [adjacentEnemy], "enemy");
    placeMarkers(cells, enemyPositions, "enemy", enemyCount - Number(Boolean(adjacentEnemy)), rng);

    if (hasAdvantage) {
      const nearParty = allFreePositions(cells).filter(position => distanceToParty(position) <= 3);
      placeMarkers(cells, nearParty, "advantage", 2, rng);
    }

    const beforeThreat = cells.flat();
    placeThreatFeature(cells, { threat, openPassages, trapCount, rng, hasAdjacentThreat });
    const trapZone = getTrapZone(beforeThreat, cells, threat);
    if (hasIsolatedParty) isolatePartyMarker(cells, rng);

    const tacticalMap = {
      cells: cells.flat(),
      enemyCount,
      height: TACTICAL_HEIGHT,
      template: layout.id,
      trapCount,
      ...(trapZone ? { trapZone } : {}),
      width: TACTICAL_WIDTH
    };
    const { scene } = createExtendedTacticalMap({ tacticalMap, encounterNode });
    const occupied = new Set();
    let overlap = 0;
    for (const { x, y, width, height } of scene.pieces) {
      for (let row = y; row < y + height; row += 1) {
        for (let column = x; column < x + width; column += 1) {
          const index = row * TACTICAL_WIDTH + column;
          if (["wall", "pit", "obstacle", "reinforcement"].includes(tacticalMap.cells[index])) overlap += TACTICAL_WIDTH;
          if (occupied.has(index)) overlap += 1;
          occupied.add(index);
        }
      }
    }
    if (overlap === 0) return tacticalMap;
    if (overlap < bestOverlap) {
      bestOverlap = overlap;
      bestMap = tacticalMap;
    }
  }

  return bestMap;
}

// Mapas preset dos encontros finais: um caractere por célula, legenda no
// arquivo de dados do perfil (dungeon1to10FinalEncounters.js).
const PRESET_CELL_BY_CODE = {
  "#": "wall",
  ".": "floor",
  "P": "party",
  "E": "enemy",
  "H": "hidden",
  "T": "trap",
  "X": "pit",
  "W": "web",
  "D": "difficult",
  "M": "mechanism",
  "O": "objective",
  "d": "door",
  "V": "advantage",
  "B": "boss",
  "C": "obstacle",
  "R": "reinforcement"
};

export function createPresetTacticalMap(template, { enemyCount = 0, trapCount = 0 } = {}) {
  if (!template?.length) return null;

  const height = template.length;
  const width = Math.max(...template.map((row) => row.length));
  const cells = [];
  for (let y = 0; y < height; y += 1) {
    const row = template[y] || "";
    for (let x = 0; x < width; x += 1) {
      cells.push(PRESET_CELL_BY_CODE[row[x]] || "floor");
    }
  }

  return {
    cells,
    enemyCount,
    height,
    preset: true,
    template: "preset",
    trapCount,
    width
  };
}

export function createBossTacticalMap() {
  const cells = Array.from({ length: BOSS_TACTICAL_HEIGHT }, (_, y) =>
    Array.from({ length: BOSS_TACTICAL_WIDTH }, (_, x) =>
      x === 0 || y === 0 || x === BOSS_TACTICAL_WIDTH - 1 || y === BOSS_TACTICAL_HEIGHT - 1 ? "wall" : "floor"
    )
  );
  const webCenters = [[2, 2], [17, 2], [2, 11], [17, 11]];

  setCells(cells, [[0, 6], [0, 7]], "door");
  setCells(cells, [[19, 6], [19, 7]], "door");
  setCells(cells, [[1, 6], [2, 6], [1, 7], [2, 7]], "party");
  setCells(cells, [
    [4, 4], [8, 4], [11, 4], [15, 4],
    [4, 9], [8, 9], [11, 9], [15, 9]
  ], "obstacle");

  for (let y = 5; y <= 8; y += 1) {
    for (let x = 12; x <= 15; x += 1) {
      cells[y][x] = "web";
    }
  }
  setCells(cells, [[13, 6], [14, 6], [13, 7], [14, 7]], "boss");
  setCells(cells, [
    [17, 6], [18, 6], [17, 7], [18, 7],
    [5, 5], [6, 5], [5, 6], [6, 6],
    [10, 2], [11, 2], [10, 3], [11, 3],
    [8, 11], [9, 11], [8, 12], [9, 12],
    [9, 8], [10, 8], [9, 9], [10, 9]
  ], "web");

  webCenters.forEach(([centerX, centerY]) => {
    for (let y = centerY - 1; y <= centerY + 1; y += 1) {
      for (let x = centerX - 1; x <= centerX + 1; x += 1) {
        cells[y][x] = "web";
      }
    }
    cells[centerY][centerX] = "reinforcement";
  });

  return {
    cells: cells.flat(),
    enemyCount: 2,
    height: BOSS_TACTICAL_HEIGHT,
    preset: true,
    template: "boss-arachnid-arena",
    trapCount: webCenters.length,
    width: BOSS_TACTICAL_WIDTH
  };
}
