import { getCreatureById } from "../creatureCatalog/index.js";
import { createRng } from "../random.js";
import { getEnemyArt } from "../tacticalEnemyArt.js";
import { createTacticalScene } from "../tacticalScene.js";
import { getTacticalEncounterUnits, getTacticalPartyPieces, placeTacticalEncounterUnits } from "../tacticalScenePieces.js";
import { TACTICAL_FEATURE_LABELS } from "../tacticalTerrain.js";

export function board(w, h, fill = "floor") {
  const t = Array(w * h).fill(fill);
  const smoke = [];
  // Efeitos locais além da nuvem do plano: tipo → índices (luzes e teias das Trevas).
  const marks = {};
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
    w, h, t, smoke, marks, get, set, rect,
    mark(type, indices) {
      marks[type] = [...new Set([...(marks[type] ?? []), ...indices])];
    },
    many(value, rectangles) {
      rectangles.forEach(bounds => rect(value, ...bounds));
    },
    blob(value, cx, cy, rx, ry, over = ["floor"]) {
      for (let y = 0; y < h; y += 1) {
        for (let x = 0; x < w; x += 1) {
          const distance = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 + Math.sin(x * 2.1 + y * 1.3) * 0.14;
          if (distance < 1 && over.includes(get(x, y))) set(x, y, value);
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

const MIRRORED_FLOW = { flipH: { left: "right", right: "left" }, flipV: { up: "down", down: "up" } };

function mirrorFlow(flow, { flipH, flipV }) {
  const across = flipH ? MIRRORED_FLOW.flipH[flow] ?? flow : flow;
  return flipV ? MIRRORED_FLOW.flipV[across] ?? across : across;
}

export const cols = (x1, x2, rows) => [...rows.map(y => [x1, y]), ...rows.map(y => [x2, y])];

const canSwim = unit => /natação/i.test(getCreatureById(unit?.creatureId)?.stats?.speedText ?? "");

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

export function createPlaneMaps({
  theme,
  places,
  bosses,
  crossings,
  swaps,
  shallowTile,
  crossingTerrain,
  crossingFeature,
  hasFlow = false,
  cloud,
  addCrossing = null,
  addHazard = null,
  noStartTiles = [],
  noStartMarks = [],
  mirages = 0
}) {
  const placeNames = Object.freeze(Object.keys(places));
  const bossFloors = Object.freeze(Object.keys(bosses).map(Number));

  const blockedStarts = new Set(["wall", "pit", "abyss", "cliff", "escarpment", "obstacle", "lava", "deep-water", shallowTile, ...noStartTiles]);
  const canStartOn = tile => tile != null && !blockedStarts.has(tile);
  const canUnitStartOn = (tile, unit) => canStartOn(tile) || (tile === "deep-water" && canSwim(unit));

  function addRiver(place, { from, to }, rng, flipV) {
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
        if (!crossingTerrain.has(place.get(i, y))) continue;
        place.set(i, y, "floor");
        shallow.push(y * place.w + i);
      }
    }
    place.shallow = shallow;
    place.smoke = place.smoke.filter(index => !shallow.includes(index));
    place.features.unshift(crossingFeature({ flipV }));
  }

  function getPlace(name, { flipH = false, flipV = false, swap = false, river = null, hazard = null } = {}) {
    const place = places[name]();
    if (swap) Object.assign(place, swaps[name]);
    if (river && addCrossing) addCrossing(place, crossings[name], river);
    else if (river) addRiver(place, crossings[name], river, flipV);
    if (hazard && addHazard) addHazard(place, hazard);

    const { w, h } = place;
    const at = (x, y) => [flipH ? w - 1 - x : x, flipV ? h - 1 - y : y];
    const mirror = index => {
      const [x, y] = at(index % w, Math.floor(index / w));
      return y * w + x;
    };
    const [ax, ay, aw, ah] = place.area;
    return {
      ...place,
      ...(river && hasFlow && flipV ? { flow: "up" } : {}),
      ...(place.flow ? { flow: mirrorFlow(place.flow, { flipH, flipV }) } : {}),
      t: place.t.map((_, index) => place.t[mirror(index)]),
      smoke: place.smoke.map(mirror),
      shallow: place.shallow?.map(mirror),
      marks: Object.fromEntries(Object.entries(place.marks).map(([type, indices]) => [type, indices.map(mirror)])),
      party: place.party.map(([x, y]) => at(x, y)),
      area: [flipH ? w - ax - aw : ax, flipV ? h - ay - ah : ay, aw, ah]
    };
  }

  function getLayout(key, options) {
    let layout;
    if (Object.hasOwn(bosses, key)) {
      layout = bosses[key]();
      if (options?.hazard && addHazard) addHazard(layout, options.hazard);
    } else if (Object.hasOwn(places, key)) layout = getPlace(key, options);
    else return null;

    const { w, h, t, shallow = [], smoke, marks, party, area = null, boss = null, guards = [], ground, flow, name, effect, features } = layout;
    const terrainBase = baseOf(layout);
    const terrain = [...t];
    for (const index of shallow) terrain[index] = shallowTile;
    return {
      width: w, height: h, terrain, terrainBase, smoke: [...new Set(smoke)].sort((a, b) => a - b),
      ...(Object.keys(marks).length ? { marks } : {}), party, area, boss, guards, ...(ground ? { ground } : {}), ...(flow ? { flow } : {}),
      name, effect, features: features.map(([name, effect, hidden]) => ({
        name, effect: typeof effect === "function" ? effect(flow) : effect, ...(hidden ? { hidden: true } : {})
      }))
    };
  }

  function tryPlaceEnemies({ width, height, terrain, area }, units, rng, party) {
    const [ax, ay, aw, ah] = area;
    const cells = [];
    const canOccupy = (index, unit) => canUnitStartOn(terrain[index], unit);
    const anyCanOccupy = index => units.some(unit => canOccupy(index, unit));
    for (let y = ay; y < ay + ah; y += 1) {
      for (let x = ax; x < ax + aw; x += 1) {
        if (anyCanOccupy(y * width + x)) cells.push([x, y, rng()]);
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
        if (anyCanOccupy(y * width + x)) back.push([x, y]);
      }
    }
    return placeTacticalEncounterUnits(sorted, preferred, [...preferred, ...back], { width, height }, party, {
      canOccupy,
      canPrefer: (index, unit) => canOccupy(index, unit) && inArea(index)
    });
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
            if (occupied.has(tile) || !canUnitStartOn(terrain[tile], unit)) {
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

  /** Ninguém começa em cima de certos efeitos: para posicionar as peças, eles contam como obstáculo. */
  function withStartLimits(layout) {
    const avoided = noStartMarks.flatMap(type => layout.marks?.[type] ?? []);
    if (!avoided.length) return layout;
    const terrain = [...layout.terrain];
    for (const index of avoided) terrain[index] = "obstacle";
    return { ...layout, terrain };
  }

  /**
   * Reflexos de inimigos do próprio combate, misturados aos verdadeiros: os jogadores leem "Inimigo 1, 2, 3"
   * na ordem da lista, e ela não pode dizer quais são os falsos.
   */
  function withMirages(units, rng) {
    if (!units.length) return units;
    const mixed = [...units];
    for (let i = 0; i < mirages; i += 1) {
      const { creatureId, name, width, height } = units[Math.floor(rng() * units.length)];
      const art = getEnemyArt(getCreatureById(creatureId)?.type);
      mixed.splice(Math.floor(rng() * (mixed.length + 1)), 0, {
        id: `mirage:${i}`, name: `Miragem de ${name}`, side: "enemy", kind: "enemy", width, height, ...(art ? { art } : {})
      });
    }
    return mixed;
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
            if (occupied.has(index) || !canUnitStartOn(layout.terrain[index], piece)) return true;
            occupied.add(index);
          }
        }
        return false;
      });
      if (!clash) return pieces;
      if (attempt === 20) return packEnemies(layout, units, party) ?? pieces;
    }
  }

  function placeBossUnits({ boss, guards = [], width, height, terrain }, units, party) {
    const fallback = terrain.flatMap((tile, index) =>
      canStartOn(tile) ? [[index % width, Math.floor(index / width)]] : []);
    const [first] = units;
    const inFootprint = (index, unit, [ax, ay]) => {
      const x = index % width;
      const y = Math.floor(index / width);
      return x >= ax && x < ax + unit.width && y >= ay && y < ay + unit.height;
    };
    const inBossFootprint = index => first
      && (terrain[index] === shallowTile || terrain[index] === "deep-water")
      && inFootprint(index, first, boss);
    const inGuardPosition = (index, unit) => {
      const guard = guards[units.indexOf(unit) - 1];
      return guard && terrain[index] === "deep-water" && inFootprint(index, unit, guard);
    };
    return placeTacticalEncounterUnits(units, [boss, ...guards], fallback, { width, height }, party, {
      canOccupy: index => canStartOn(terrain[index]),
      canPrefer: (index, unit) => canStartOn(terrain[index])
        || (unit === first ? inBossFootprint(index) : inGuardPosition(index, unit))
    });
  }

  function getVariation(seed, eventId) {
    const rng = createRng(`${seed}:${eventId}:mapa`);
    return { flipH: rng() < 0.5, flipV: rng() < 0.5, swap: rng() < 0.5 };
  }

  function createTacticalMap(event, { seed, river = false, hazard = false } = {}) {
    const encounter = event.node?.resolvedEncounter;
    if (!encounter) return null;

    const isBoss = event.kind === "boss";
    const hazardRng = hazard && addHazard ? createRng(`${seed}:${event.id}:perigo`) : null;
    let layout;
    if (isBoss) {
      const match = /^floor-(\d+)-boss$/.exec(event.id);
      if (match) layout = getLayout(Number(match[1]), { hazard: hazardRng });
    } else if (event.kind === "combat" && Object.hasOwn(places, event.title)) {
      layout = getLayout(event.title, {
        ...getVariation(seed, event.id),
        river: river ? createRng(`${seed}:${event.id}:rio`) : null,
        hazard: hazardRng
      });
    }
    if (!layout) return null;

    const { width, height, terrain, terrainBase, party, boss, smoke, marks = {}, ground, flow, name, effect, features } = layout;
    const allies = getTacticalPartyPieces(party);
    const bossCreatureId = isBoss ? encounter.items.find(item => item.kind === "creature")?.creatureId : undefined;
    const units = getTacticalEncounterUnits(encounter.items, { isBoss, bossCreatureId });
    const starts = withStartLimits(layout);
    const placed = river && mirages && !isBoss ? withMirages(units, createRng(`${seed}:${event.id}:miragem`)) : units;
    const enemies = boss
      ? placeBossUnits(starts, units, allies)
      : placeEnemies(starts, placed, createRng(`${seed}:${event.id}:inimigos`), allies);
    const scene = createTacticalScene({
      width, height, terrain, terrainBase, pieces: [...allies, ...enemies],
      features: [
        ...(smoke.length ? [{ type: cloud.type, label: cloud.label, indices: smoke }] : []),
        ...Object.entries(marks).map(([type, indices]) => ({ type, label: TACTICAL_FEATURE_LABELS[type], indices }))
      ]
    });
    return {
      theme, ...(ground ? { ground } : {}), ...(flow ? { flow } : {}),
      scene, width, height, climate: [], enemyCount: units.length, trapCount: 0,
      terrain: { name, effect, features }
    };
  }

  return { placeNames, bossFloors, getLayout, getVariation, createTacticalMap };
}
