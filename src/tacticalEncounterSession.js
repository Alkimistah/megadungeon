import { getCreatureById } from "./creatureCatalog/index.js";
import { readParty } from "./party.js";
import { MEEPLE_SPECS } from "./meeples.js";
import { getEnemyArt } from "./tacticalEnemyArt.js";
import { anchorArea, AREA_SHAPES } from "./tacticalAreas.js";
import { readMarks } from "./tacticalMarks.js";
import { getTacticalFootprint, readLegacyTacticalScene } from "./tacticalScene.js";
import { getTacticalEncounterUnits } from "./tacticalScenePieces.js";
import { isUnflankable } from "./tacticalFlanking.js";
import { createSavedCombat, getCombatSignature } from "./tacticalSavedCombat.js";
import { getSceneTraps } from "./tacticalTraps.js";

const partyBlocked = new Set(["wall", "pit", "abyss", "cliff", "escarpment", "obstacle", "lava", "shallow-lava"]);

function abbreviation(name) {
  const words = name.match(/[\p{L}\p{N}]+/gu) ?? [];
  const start = /^(?:[oa]s?|um|uma|uns|umas)$/iu.test(words[0] ?? "") && /^\p{L}{2,}$/u.test(words[1] ?? "")
    ? words.slice(1)
    : words;
  const significant = start.filter(word => !/^(d[aeo]s?|e)$/iu.test(word));
  const parts = significant.length ? significant : start;
  return (parts.length > 1 ? parts[0][0] + parts[1][0] : parts[0]?.slice(0, 2) || "P")
    .toLocaleUpperCase("pt-BR");
}

function labelPieces(pieces) {
  const groups = new Map();
  for (const piece of pieces) {
    if (piece.kind === "party") continue;
    const label = abbreviation(piece.name);
    const key = piece.kind === "extra" ? `extra:${piece.side}:${label}` : `encounter:${piece.creatureId ?? piece.name}`;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push({ piece, label });
  }

  const glyphs = new Map();
  for (const group of groups.values()) {
    group.forEach(({ piece, label }, index) => {
      const glyph = group.length === 1 ? label
        : `${piece.kind === "extra" ? label : label[0]}${index + 1}`;
      glyphs.set(piece.id, glyph);
    });
  }
  return pieces.map((piece) => {
    const glyph = glyphs.get(piece.id) ?? piece.glyph;
    const art = piece.art ?? (
      piece.creatureId
        ? getEnemyArt(
            getCreatureById(piece.creatureId)?.type,
            piece.kind === "boss" ? piece.creatureId : null
          )
        : null
    );
    const unflankable = piece.unflankable ?? isUnflankable(getCreatureById(piece.creatureId));
    return { ...piece, glyph, ...(art ? { art } : {}), ...(unflankable ? { unflankable } : {}) };
  });
}

function withParty(scene, party, seatByCharacter) {
  const active = new Set(party);
  for (const charId of seatByCharacter.keys()) {
    if (!active.has(charId)) seatByCharacter.delete(charId);
  }
  const scenePlaces = scene.pieces.filter(piece => piece.kind === "party");
  // No mapa recebido pelos jogadores, cada lugar já diz de quem é.
  scenePlaces.forEach(({ character }, slot) => {
    if (active.has(character) && !seatByCharacter.has(character)) seatByCharacter.set(character, slot);
  });
  const usedSeats = new Set(seatByCharacter.values());
  let nextFreeSeat = 0;
  for (const charId of party) {
    if (seatByCharacter.has(charId)) continue;
    while (usedSeats.has(nextFreeSeat)) nextFreeSeat += 1;
    seatByCharacter.set(charId, nextFreeSeat);
    usedSeats.add(nextFreeSeat);
  }

  const otherPieces = scene.pieces.filter(piece => piece.kind !== "party");
  const anchor = scenePlaces[0] ?? { x: 1, y: scene.height - 2 };
  const candidates = scene.terrain.flatMap((type, index) => {
    if (partyBlocked.has(type)) return [];
    const x = index % scene.width;
    const y = Math.floor(index / scene.width);
    const occupied = scene.pieces.some(piece =>
      x >= piece.x && x < piece.x + piece.width && y >= piece.y && y < piece.y + piece.height
    );
    return occupied ? [] : [{ x, y, distance: Math.abs(x - anchor.x) + Math.abs(y - anchor.y) }];
  }).sort((a, b) => a.distance - b.distance);

  const partyPieces = [];
  const entries = party
    .map(charId => ({ charId, slot: seatByCharacter.get(charId) }))
    .sort((a, b) => a.slot - b.slot);

  for (const { charId, slot } of entries) {
    let basePiece = null;
    if (slot < scenePlaces.length) {
      basePiece = scenePlaces[slot];
    } else {
      const addedIndex = slot - scenePlaces.length;
      if (addedIndex < candidates.length) {
        const { x, y } = candidates[addedIndex];
        basePiece = { id: `party-added:${addedIndex}`, kind: "party", side: "ally", x, y, width: 1, height: 1 };
      }
    }
    if (!basePiece) continue;
    partyPieces.push({
      ...basePiece,
      character: charId,
      name: MEEPLE_SPECS[charId]?.name ?? charId,
      glyph: String(slot + 1)
    });
  }
  return [...partyPieces, ...otherPieces];
}

const MAX_UNDO = 30;

// No grupo, a marca é do personagem, não do lugar que ele ocupa.
const getMarkKey = (piece) => (piece.kind === "party" ? piece.character : piece.id);

const difficultTerrain = new Set(["difficult", "foliage", "swamp", "wet", "water", "shallow-lava"]);

function footprintIndices(piece, boardWidth) {
  const indices = [];
  for (let y = piece.y; y < piece.y + piece.height; y++) {
    for (let x = piece.x; x < piece.x + piece.width; x++) {
      indices.push(y * boardWidth + x);
    }
  }
  return indices;
}

function movementCost(scene, pieces, from, to) {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const steps = Math.max(Math.abs(dx), Math.abs(dy));
  if (!steps) return 0;

  const difficult = new Set();
  for (const effect of scene.features ?? []) {
    if (difficultTerrain.has(effect.type)) {
      for (const index of effect.indices) difficult.add(index);
    }
  }
  for (const piece of pieces) {
    if (!piece.down && (piece.side === "enemy") !== (from.side === "enemy")) {
      for (const index of footprintIndices(piece, scene.width)) difficult.add(index);
    }
  }

  let cost = 0;
  let previous = from;
  let occupied = new Set(footprintIndices(from, scene.width));
  for (let step = 1; step <= steps; step++) {
    const current = {
      ...from,
      x: Math.round(from.x + dx * step / steps),
      y: Math.round(from.y + dy * step / steps)
    };
    const next = footprintIndices(current, scene.width);
    const entered = next.filter(index => !occupied.has(index));
    const leavesTrench = [...occupied].some(index => scene.terrain[index] === "trench") &&
      !next.some(index => scene.terrain[index] === "trench");
    const isDifficult = leavesTrench || entered.some(index =>
      difficult.has(index) || difficultTerrain.has(scene.terrain[index]));
    const diagonal = current.x !== previous.x && current.y !== previous.y;
    cost += (diagonal ? 2 : 1) * (isDifficult ? 2 : 1);
    previous = current;
    occupied = new Set(next);
  }
  return cost;
}

/** `saved` é o que `exportCombat` devolveu para este mesmo mapa. */
function createState(initialScene, initialParty, saved = null) {
  let scene = initialScene;
  let party = readParty(initialParty);
  const seatByCharacter = new Map(saved?.seats);
  const moved = new Map(saved?.moved.map(([id, token]) => [id, token]));
  const removed = new Set(saved?.removed);
  const removedParty = new Set(saved?.removedParty);
  const savedPlaces = new Map(saved?.moved.map(([id, , x, y]) => [id, { x, y }]));
  const pieceMarks = new Map();
  for (const [key, marks] of saved?.marks ?? initialScene.pieces.map(piece => [getMarkKey(piece), piece.marks])) {
    if (readMarks(marks).length) pieceMarks.set(key, readMarks(marks));
  }
  const hiddenChoices = new Map(saved?.hidden); // por id: true escondido dos jogadores, false revelado
  let health = null; // PV do encontro; só na tela do mestre
  let stopHealth = null;
  let pieces = labelMarked([
    ...placePieces((piece) => savedPlaces.get(piece.id)),
    ...(saved?.extras ?? []).map((piece) => fit(piece, piece.x, piece.y))
  ]);
  let selectedId = null;
  let movementSquares = 0;
  let moves = []; // movimentos que dá para desfazer, só em memória
  let nextId = saved?.nextId ?? 0;
  let nextAreaId = saved?.nextAreaId ?? 0;
  let areas = saved?.areas ?? [];
  let playerSight = saved?.playerSight ?? null;
  let explored = saved?.explored ?? null;
  let sceneTraps = getSceneTraps(scene);
  let selectedTrapId = null;
  const trapChanges = new Map(saved?.traps); // por id: { x, y, active }
  const listeners = new Set();

  function notify() {
    for (const listener of listeners) listener();
  }

  function fit(piece, x, y) {
    return {
      ...piece,
      x: Math.max(0, Math.min(scene.width - piece.width, Math.round(x))),
      y: Math.max(0, Math.min(scene.height - piece.height, Math.round(y)))
    };
  }

  /** Rótulos, marcas de condição, o que o mestre escondeu ou revelou e, com 0 PV, `down` em cada peça. No mapa recebido, quem caiu já vem dito. */
  function labelMarked(list) {
    return labelPieces(list.map(({ marks, down, hidden, ...piece }) => {
      const current = pieceMarks.get(getMarkKey(piece));
      const isDown = health ? health.getHealth(piece.id)?.current === 0 : down;
      return { ...piece, ...(current ? { marks: current } : {}), ...(isDown ? { down: true } : {}),
        ...(hiddenChoices.has(piece.id) ? { hidden: hiddenChoices.get(piece.id) } : {}) };
    }));
  }

  /** Peças do mapa e do grupo, sem as retiradas; as que alguém moveu ficam onde `getPlace` diz. */
  function placePieces(getPlace) {
    return withParty(scene, party, seatByCharacter)
      .filter(piece => piece.kind === "party" ? !removedParty.has(piece.character) : !removed.has(piece.id))
      .map(piece => {
        const place = getPlace(piece);
        const token = piece.kind === "party" ? piece.character : true;
        return place && moved.get(piece.id) === token ? fit(piece, place.x, place.y) : piece;
      });
  }

  const getTraps = () => sceneTraps.map(trap => ({ ...trap, ...trapChanges.get(trap.id) }));

  function changeTrap(id, change) {
    const trap = getTraps().find(item => item.id === id);
    if (!trap) return;
    trapChanges.set(id, { ...trapChanges.get(id), ...change(trap) });
    notify();
  }

  function setSelection(id) {
    selectedTrapId = null;
    if (id !== selectedId) movementSquares = 0;
    selectedId = id;
  }

  return {
    get movementSquares() { return movementSquares; },
    previewMovement(x, y) {
      const piece = pieces.find(piece => piece.id === selectedId);
      if (!piece || !Number.isFinite(x) || !Number.isFinite(y)) return movementSquares;
      return movementSquares + movementCost(scene, pieces, piece, fit(piece, x, y));
    },
    get pieces() { return pieces; },
    get selectedId() { return selectedId; },
    get areas() { return areas; },
    get health() { return health; },
    /** Há movimento de peça para desfazer? */
    get canUndoMove() { return moves.length > 0; },
    get scene() { return scene; },
    /** Armadilhas no lugar atual, com as que o mestre já ativou para os jogadores. */
    get traps() { return getTraps(); },
    get selectedTrap() { return getTraps().find(trap => trap.id === selectedTrapId) ?? null; },

    selectTrap(id) {
      setSelection(null);
      selectedTrapId = id;
      notify();
    },

    moveTrap(id, x, y) {
      changeTrap(id, trap => ({ x: fit(trap, x, y).x, y: fit(trap, x, y).y }));
    },

    setTrapActive(id, active) {
      changeTrap(id, () => ({ active }));
    },

    /** Visão dos jogadores escolhida pelo mestre neste mapa; null segue o padrão do mapa. */
    get playerSight() { return playerSight; },

    setPlayerSight(squares) {
      playerSight = squares;
      notify();
    },

    /** Quadrados que os jogadores já viram, no formato de `packCells`; null enquanto o mapa não foi mostrado. */
    get explored() { return explored; },

    setExplored(packed) {
      explored = packed;
    },

    /** O que o mestre mudou no mapa, para guardar; null quando nada mudou. */
    exportCombat() {
      const extras = pieces.filter(piece => piece.kind === "extra");
      const isUntouched = !moved.size && !removed.size && !removedParty.size && !extras.length && !areas.length
        && !trapChanges.size && !pieceMarks.size && !hiddenChoices.size && playerSight === null && explored === null;
      if (isUntouched) return null;
      const places = new Map(pieces.map(piece => [piece.id, piece]));
      return {
        seats: [...seatByCharacter],
        moved: [...moved].filter(([id]) => places.has(id)).map(([id, token]) => [id, token, places.get(id).x, places.get(id).y]),
        removed: [...removed],
        removedParty: [...removedParty],
        extras, nextId, areas, nextAreaId, playerSight, explored,
        traps: [...trapChanges],
        marks: [...pieceMarks],
        hidden: [...hiddenChoices]
      };
    },

    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },

    /** Liga as peças aos PV do encontro. Quem chama atualiza as peças em seguida, com `reconcile`. */
    setHealth(next) {
      stopHealth?.();
      health = next;
      stopHealth = health?.subscribe(() => {
        pieces = labelMarked(pieces);
        notify();
      }) ?? null;
    },

    reconcile(nextScene, nextParty = party) {
      if (getCombatSignature(nextScene) !== getCombatSignature(scene)) moves = [];
      scene = nextScene;
      sceneTraps = getSceneTraps(scene);
      party = readParty(nextParty);
      const active = new Set(party);
      for (const charId of [...removedParty]) {
        if (!active.has(charId)) removedParty.delete(charId);
      }
      for (const [id, token] of [...moved.entries()]) {
        if (typeof token === "string" && !active.has(token)) moved.delete(id);
      }
      for (const { character } of pieces) {
        if (character && !active.has(character)) pieceMarks.delete(character);
      }
      const existing = new Map(pieces.map(piece => [piece.id, piece]));
      const currentPieces = placePieces(piece => existing.get(piece.id));
      const extra = pieces.filter(piece => piece.kind === "extra").map(piece => fit(piece, piece.x, piece.y));
      pieces = labelMarked([...currentPieces, ...extra]);
      if (!pieces.some(piece => piece.id === selectedId)) setSelection(null);
      const pieceIds = new Set(pieces.map(piece => piece.id));
      areas = areas.filter(area => area.shape !== "emanation" || pieceIds.has(area.ownerId));
      notify();
    },

    setParty(nextParty) {
      this.reconcile(scene, nextParty);
    },

    selectPiece(id) {
      setSelection(pieces.some(piece => piece.id === id) ? id : null);
      notify();
    },

    movePiece(id, x, y) {
      if (!Number.isFinite(x) || !Number.isFinite(y)) return;
      const index = pieces.findIndex(piece => piece.id === id);
      if (index < 0) return;
      const next = fit(pieces[index], x, y);
      if (next.x === pieces[index].x && next.y === pieces[index].y) return;
      const squares = id === selectedId ? movementCost(scene, pieces, pieces[index], next) : 0;
      movementSquares += squares;
      const { x: fromX, y: fromY, character } = pieces[index];
      moves = [...moves, { id, character, x: fromX, y: fromY, squares, hadMoved: moved.has(id) }].slice(-MAX_UNDO);
      moved.set(id, pieces[index].kind === "party" ? pieces[index].character : true);
      pieces = pieces.map(piece => piece.id === id ? next : piece);
      notify();
    },

    /** Devolve a última peça movida ao lugar de onde ela saiu e a deixa escolhida. */
    undoMove() {
      let move;
      let piece;
      do {
        move = moves.at(-1);
        moves = moves.slice(0, -1);
        // Quem saiu do mapa, ou o personagem que deu lugar a outro, não volta.
        piece = move && pieces.find(({ id, character }) => id === move.id && character === move.character);
      } while (move && !piece);
      if (piece) {
        const squares = move.id === selectedId ? Math.max(0, movementSquares - move.squares) : 0;
        if (!move.hadMoved) moved.delete(move.id);
        pieces = pieces.map(item => item === piece ? fit(piece, move.x, move.y) : item);
        setSelection(move.id);
        movementSquares = squares;
      }
      notify();
    },

    /** Condições marcadas pelo mestre na peça, na ordem em que ele as pôs. */
    setPieceMarks(id, marks) {
      const piece = pieces.find(piece => piece.id === id);
      if (!piece) return;
      const next = readMarks(marks);
      if (next.length) pieceMarks.set(getMarkKey(piece), next);
      else pieceMarks.delete(getMarkKey(piece));
      pieces = labelMarked(pieces);
      notify();
    },

    /** Esconde o inimigo dos jogadores, ou o revela. O mestre continua a vê-lo. */
    setPieceHidden(id, hidden) {
      if (pieces.find(piece => piece.id === id)?.side !== "enemy") return;
      hiddenChoices.set(id, hidden);
      pieces = labelMarked(pieces);
      notify();
    },

    /** Troca todas as peças pelas recebidas ao vivo. O trecho andado pela peça selecionada entra na conta. */
    syncPieces(nextPieces) {
      const before = pieces.find(piece => piece.id === selectedId);
      const after = nextPieces.find(piece => piece.id === selectedId);
      if (before && after) movementSquares += movementCost(scene, pieces, before, after);
      else setSelection(null);
      pieces = nextPieces.map(piece => ({ ...piece }));
      const pieceIds = new Set(pieces.map(piece => piece.id));
      areas = areas.filter(area => area.shape !== "emanation" || pieceIds.has(area.ownerId));
      notify();
    },

    addPiece({ name, size, side, hidden = false }) {
      const label = name?.trim();
      if (!label || !["ally", "enemy"].includes(side)) return null;
      const { width, height } = getTacticalFootprint(size);
      if (width > scene.width || height > scene.height) return null;
      const anchor = pieces.find(piece => piece.id === selectedId) ??
        pieces.find(piece => piece.side === side) ?? { x: 0, y: 0 };
      const id = `extra:${++nextId}`;
      const piece = fit({ id, name: label, size, side, kind: "extra", width, height }, anchor.x + 1, anchor.y);
      if (hidden && side === "enemy") hiddenChoices.set(id, true);
      pieces = labelMarked([...pieces, piece]);
      setSelection(id);
      notify();
      return pieces.find(item => item.id === id);
    },

    removePiece(id) {
      const piece = pieces.find(piece => piece.id === id);
      if (!piece) return;
      if (piece.kind === "party") removedParty.add(piece.character);
      else if (piece.kind !== "extra") removed.add(id);
      moved.delete(id);
      pieceMarks.delete(getMarkKey(piece));
      hiddenChoices.delete(id);
      pieces = labelPieces(pieces.filter(piece => piece.id !== id));
      if (selectedId === id) setSelection(null);
      areas = areas.filter(area => !(area.shape === "emanation" && area.ownerId === id));
      notify();
    },

    saveArea(area) {
      const id = area.id || `area:${++nextAreaId}`;
      const name = (area.name ?? "").trim().slice(0, 40);
      const saved = { ...anchorArea(area, pieces), id, name };
      // Movida pelo mestre para sair de um inimigo, a área passa a ser dele: inteira, ela mostraria onde o inimigo está.
      const owner = pieces.find(piece => piece.id === area.ownerId);
      if (saved.fromPlayers && AREA_SHAPES[area.shape].usesOwner && owner?.side === "enemy") saved.fromPlayers = false;
      return this.putArea(saved);
    },

    /** Guarda a área como veio, sem refazer a origem. */
    putArea(saved) {
      areas = areas.some(item => item.id === saved.id)
        ? areas.map(item => item.id === saved.id ? saved : item)
        : [...areas, saved];
      notify();
      return saved;
    },

    renameArea(id, name) {
      if (!areas.some(area => area.id === id)) return;
      const trimmed = (name ?? "").trim().slice(0, 40);
      areas = areas.map(area => area.id === id ? { ...area, name: trimmed } : area);
      notify();
    },

    recolorArea(id, color) {
      if (!areas.some(area => area.id === id)) return;
      areas = areas.map(area => area.id === id ? { ...area, color } : area);
      notify();
    },

    removeArea(id) {
      const next = areas.filter(area => area.id !== id);
      if (next.length === areas.length) return;
      areas = next;
      notify();
    }
  };
}

/** Peças, áreas e armadilhas do mapa aberto. `savedCombat` guarda as do último mapa mexido além da página. */
export function createTacticalEncounterSession(savedCombat = null) {
  let activeKey = null;
  let currentState = null;
  let party = readParty();

  function openState(key, scene) {
    const load = () => savedCombat?.load(key, getCombatSignature(scene)) ?? null;
    let state;
    try {
      state = createState(scene, party, load());
    } catch (error) {
      // Um combate guardado ilegível não pode impedir o mapa de abrir.
      console.error("Falha ao retomar o combate guardado", error);
      state = createState(scene, party);
    }
    if (!savedCombat) return state;
    let lastText = JSON.stringify(state.exportCombat());
    state.subscribe(() => {
      // O mapa que ficou para trás não apaga o que está aberto agora.
      if (state !== currentState) return;
      const data = state.exportCombat();
      const text = JSON.stringify(data);
      if (text === lastText) return;
      lastText = text;
      if (data) savedCombat.save(activeKey, getCombatSignature(state.scene), data);
      else savedCombat.clear();
    });
    return state;
  }

  return {
    activate(key) {
      if (key === activeKey) return;
      activeKey = key;
      currentState = null;
    },

    /** `keepSaved` é da sessão que volta ao abrir o app: o combate guardado é dela. */
    reset({ keepSaved = false } = {}) {
      activeKey = null;
      currentState = null;
      if (!keepSaved) savedCombat?.clear();
    },

    setParty(nextParty) {
      const normalized = readParty(nextParty);
      if (normalized.length === party.length && normalized.every((id, index) => id === party[index])) return;
      party = normalized;
      currentState?.setParty(party);
    },

    /** `health` é o de `createMapHealth`: os PV do encontro, que só a tela do mestre recebe. */
    openMap(key, map, health = null) {
      if (!map) return null;
      this.activate(key);
      const scene = map.scene ?? readLegacyTacticalScene(map);
      if (!scene) return null;
      currentState ??= openState(key, scene);
      currentState.setHealth(health);
      currentState.reconcile(scene, party);
      return currentState;
    }
  };
}

export const tacticalEncounterSession = createTacticalEncounterSession(createSavedCombat());

export function createStandaloneTacticalState(scene, party) {
  return createState(scene, party);
}

export function getEncounterUnitLabels(items) {
  const pieces = labelPieces(getTacticalEncounterUnits(items));
  const labels = new Map();
  for (const piece of pieces) {
    const match = /^creature:(\d+):.*:(\d+)$/.exec(piece.id);
    if (match) labels.set(`${match[1]}:${match[2]}`, piece.glyph);
  }
  return labels;
}
