import { assetUrl } from "./assetUrl.js";
import { createTacticalAimTool } from "./tacticalAimTool.js";
import { createTacticalAreaTool } from "./tacticalAreaTool.js";
import { createFlankLayer } from "./tacticalFlankLayer.js";
import { createLiveButton } from "./tacticalLiveButton.js";
import { liveMaster } from "./tacticalLiveMaster.js";
import { createTacticalMarksTool, describeMarks, drawMarks } from "./tacticalMarksTool.js";
import { createTacticalMoveTool } from "./tacticalMoveTool.js";
import { isDoubleTap } from "./tacticalMovement.js";
import { drawPiece, drawPieceSwatch } from "./tacticalPieceArt.js";
import { createTacticalPointer } from "./tacticalPointerTool.js";
import { setupPlayerView } from "./tacticalPlayerView.js";
import { readLegacyTacticalScene } from "./tacticalScene.js";
import { getSeenCells, getVisiblePieces, isMistMap, PLAYER_SIGHT } from "./tacticalSight.js";
import { cellName, columnName, getHiddenPieceIds, isPieceHidden } from "./tacticalShare.js";
import { createTacticalSheet, describeHealth, drawHealth } from "./tacticalSheet.js";
import { readTacticalTheme } from "./tacticalThemes.js";
import { getSceneTraps, isTrapFeature, isTrapMarker } from "./tacticalTraps.js";
import {
  TACTICAL_FEATURE_LABELS,
  TACTICAL_MARKER_GLYPHS,
  TACTICAL_MARKER_LABELS,
  TACTICAL_TERRAIN_LABELS,
  getFeatureAutotileClasses,
  getTerrainTileClasses
} from "./tacticalTerrain.js";
import { createElement, createSvgElement } from "./dom.js";

const PIECE_LABELS = { party: "Grupo", boss: "Chefe", enemy: "Inimigo", extra: "Peça temporária" };
const SIDE_LABELS = { ally: "Aliado", party: "Aliado", enemy: "Inimigo" };
const DIRECTIONS = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };
const WATER_TILES = new Set(["water", "deep-water", "current"]);
const SIZE_OPTIONS = ["Minúsculo", "Pequeno", "Médio", "Grande", "Enorme", "Colossal"];
let panelCollapsed = false;
let panelTab = "map";
let environmentPanelId = 0;

export const TACTICAL_LEGEND_ORDER = [
  "wall", "party", "boss", "enemy", "hidden", "trap", "pit", "web",
  "water", "current", "lava", "shallow-lava", "deck", "bridge", "canopy", "tree", "foliage", "swamp", "loose-earth", "rubble", "wet", "clearing",
  "slope", "trench", "wind", "air-bubble", "quicksand", "dim-light", "shadow-web", "light-beam", "light-crystal", "mirror", "concealment", "difficult", "polished-crystal", "crystal-shards", "mechanism",
  "objective", "door", "advantage", "obstacle", "reinforcement"
];

function createButton(label, className, onClick) {
  const button = createElement("button", className, label);

  button.type = "button";
  button.addEventListener("click", onClick);

  return button;
}

function readScene(tacticalMap) {
  return tacticalMap?.scene ?? readLegacyTacticalScene(tacticalMap);
}

function createOverlay(entry, layer) {
  const { type } = entry;
  const labels = layer === "marker" ? TACTICAL_MARKER_LABELS : TACTICAL_FEATURE_LABELS;
  const overlay = createElement("span", `tactical-overlay tactical-${layer} tactical-sprite tactical-${layer}-sprite is-${type}`);
  overlay.title = entry.label || labels[type] || type;
  if (layer === "marker") overlay.textContent = TACTICAL_MARKER_GLYPHS[type] || "•";
  return overlay;
}

function positionPiece(token, x, y) {
  token.style.setProperty("--piece-x", String(x));
  token.style.setProperty("--piece-y", String(y));
}

function pieceColor(piece) {
  if (piece.kind === "boss") return "is-boss";
  return piece.side === "enemy" ? "is-enemy" : "is-ally";
}

/** Olho riscado na peça que o mestre vê e os jogadores não. */
function drawHiddenBadge(token, hidden) {
  const badge = token.querySelector(".tactical-hidden-badge");
  if (!hidden) badge?.remove();
  else if (!badge) token.appendChild(createHiddenBadge());
}

function createHiddenBadge() {
  const badge = createElement("span", "tactical-hidden-badge");
  const svg = createSvgElement("svg", {
    viewBox: "0 0 16 16", fill: "none", stroke: "currentColor", "stroke-width": 1.7, "stroke-linecap": "round", "aria-hidden": "true"
  });
  svg.append(
    createSvgElement("path", { d: "M1.5 8Q8 1.5 14.5 8 8 14.5 1.5 8z" }),
    createSvgElement("path", { d: "M8 7.9v.2M3 13.5l10-11" })
  );
  badge.appendChild(svg);
  return badge;
}

const isHiddenMarker = ({ type, pieceId }) => type === "hidden" && Boolean(pieceId);

const getTrapLayer = ({ type }) => (type === "trap" || type === "mechanism" ? "marker" : "feature");

/** Desenha o bloco da armadilha: contorno em volta e o símbolo ou o desenho em cada quadrado. */
function drawTrap(token, trap) {
  const taken = new Set(trap.cells.map(([x, y]) => `${x},${y}`));
  const layer = getTrapLayer(trap);
  token.replaceChildren(...trap.cells.map(([x, y]) => {
    const cell = createElement("span", "tactical-trap-cell");
    cell.style.gridColumn = String(x + 1);
    cell.style.gridRow = String(y + 1);
    for (const [edge, dx, dy] of [["top", 0, -1], ["right", 1, 0], ["bottom", 0, 1], ["left", -1, 0]]) {
      cell.classList.toggle(`edge-${edge}`, !taken.has(`${x + dx},${y + dy}`));
    }
    cell.appendChild(createOverlay({ type: trap.type, label: trap.label }, layer));
    return cell;
  }));
}

function installPieceInteractions(token, state, pieceId, layer, scene, showMovement, recordTap, showDrag, onPick) {
  const currentPiece = () => state.pieces.find((piece) => piece.id === pieceId);
  const canMove = (piece) => state.canMove?.(piece) ?? true;
  let drag = null;
  let tapOrigin = null;

  token.addEventListener("click", (event) => {
    state.selectPiece(pieceId);
    if (!recordTap || layer.inert) return;
    const origin = tapOrigin;
    tapOrigin = null;
    const piece = currentPiece();
    // O clique que encerra um arraste não escolhe ninguém. Peça que não se arrasta não tem origem guardada.
    const isTap = !event.detail || !piece || !canMove(piece) || (origin?.x === piece.x && origin?.y === piece.y);
    if (isTap && onPick?.(pieceId)) return;
    if (!event.detail || !origin || !piece || origin.x !== piece.x || origin.y !== piece.y) {
      recordTap(null);
      return;
    }
    recordTap({ pieceId, time: event.timeStamp, x: piece.x, y: piece.y });
  });
  token.addEventListener("keydown", (event) => {
    const direction = DIRECTIONS[event.key];
    const piece = currentPiece();
    if (!direction || !piece || !canMove(piece)) return;
    event.preventDefault();
    state.selectPiece(pieceId);
    state.movePiece(pieceId, piece.x + direction[0], piece.y + direction[1]);
  });

  function destination(event) {
    const { piece, startX, startY, cellWidth, cellHeight } = drag;
    return [
      Math.max(0, Math.min(scene.width - piece.width, piece.x + Math.round((event.clientX - startX) / cellWidth))),
      Math.max(0, Math.min(scene.height - piece.height, piece.y + Math.round((event.clientY - startY) / cellHeight)))
    ];
  }

  token.addEventListener("pointerdown", (event) => {
    if (drag || event.button !== 0 || !event.isPrimary) return;
    const piece = currentPiece();
    if (!piece || !canMove(piece)) return;
    if (recordTap) tapOrigin = { x: piece.x, y: piece.y };
    const bounds = layer.getBoundingClientRect();
    const origin = createElement("span", "tactical-piece tactical-drag-origin", "×");
    origin.setAttribute("aria-hidden", "true");
    positionPiece(origin, piece.x, piece.y);
    origin.style.setProperty("--piece-width", String(piece.width));
    origin.style.setProperty("--piece-height", String(piece.height));
    layer.prepend(origin);
    drag = {
      origin, piece, id: event.pointerId, startX: event.clientX, startY: event.clientY,
      cellWidth: bounds.width / scene.width, cellHeight: bounds.height / scene.height
    };
    token.setPointerCapture(event.pointerId);
    token.focus({ preventScroll: true });
    state.selectPiece(pieceId);
    token.classList.add("is-dragging");
  });

  token.addEventListener("pointermove", (event) => {
    if (drag?.id !== event.pointerId) return;
    const target = destination(event);
    positionPiece(token, ...target);
    showMovement(currentPiece(), state.previewMovement(...target));
    showDrag?.({ id: pieceId, x: target[0], y: target[1] });
  });
  token.addEventListener("pointerup", (event) => {
    if (drag?.id !== event.pointerId) return;
    const [x, y] = destination(event);
    drag.origin.remove();
    drag = null;
    token.classList.remove("is-dragging");
    positionPiece(token, x, y);
    state.movePiece(pieceId, x, y);
    showDrag?.(null);
    if (tapOrigin && (tapOrigin.x !== x || tapOrigin.y !== y)) {
      tapOrigin = null;
      recordTap(null);
    }
    showMovement(currentPiece(), state.movementSquares);
  });
  function cancelDrag(event) {
    if (drag?.id !== event.pointerId) return;
    drag.origin.remove();
    drag = null;
    tapOrigin = null;
    recordTap?.(null);
    token.classList.remove("is-dragging");
    const piece = currentPiece();
    if (piece) positionPiece(token, piece.x, piece.y);
    showDrag?.(null);
    showMovement(piece, state.movementSquares);
  }

  token.addEventListener("pointercancel", cancelDrag);
  token.addEventListener("lostpointercapture", cancelDrag);
}

function renderTacticalGrid(scene, state, updateLegend, updateControls, { areaInteractive = false, sight = 0, mist = false, explored, movableTraps = false, editableMarks = false, getUnseenIds, theme = null, misty = false } = {}) {
  const frame = createElement("div", "tactical-board-frame");
  frame.style.setProperty("--tactical-width", String(scene.width));
  frame.style.setProperty("--tactical-height", String(scene.height));
  frame.style.setProperty("--tactical-aspect", `${scene.width} / ${scene.height}`);
  frame.style.setProperty("--tactical-fit-ratio", String(scene.width / scene.height));
  frame.style.setProperty("--tactical-max-width", `${scene.width * 40}px`);

  const colsRuler = createElement("div", "tactical-ruler tactical-ruler-cols");
  colsRuler.setAttribute("aria-hidden", "true");
  for (let x = 0; x < scene.width; x++) {
    colsRuler.appendChild(createElement("span", null, columnName(x)));
  }

  const rowsRuler = createElement("div", "tactical-ruler tactical-ruler-rows");
  rowsRuler.setAttribute("aria-hidden", "true");
  for (let y = 0; y < scene.height; y++) {
    rowsRuler.appendChild(createElement("span", null, String(y + 1)));
  }

  const grid = createElement("div", "tactical-grid");
  grid.setAttribute("role", "group");
  grid.setAttribute("aria-label", "Grade tática");
  grid.style.setProperty("--tactical-width", String(scene.width));
  grid.style.setProperty("--tactical-height", String(scene.height));
  grid.style.setProperty("--tactical-aspect", `${scene.width} / ${scene.height}`);
  grid.style.setProperty("--tactical-fit-ratio", String(scene.width / scene.height));
  grid.style.setProperty("--tactical-max-width", `${scene.width * 40}px`);

  const tiles = scene.terrain.map(() => grid.appendChild(createElement("span")));
  const attachedMarkers = new Map();
  let paintedTerrain = null;
  let canopyLayer = null;

  function paintTile(tile, index) {
    const type = scene.terrain[index];
    const base = scene.terrainBase?.[index] ?? null;
    tile.className = `tactical-cell tactical-sprite is-${base ?? type}`;
    tile.replaceChildren();
    if (base) tile.classList.add("has-item", `item-${type}`);
    const x = index % scene.width;
    const y = Math.floor(index / scene.width);
    tile.title = `${cellName(x, y)} · ${TACTICAL_TERRAIN_LABELS[type] || type}`;
    tile.classList.add(...getTerrainTileClasses(scene.terrain, scene.width, index, scene.terrainBase));
    if (WATER_TILES.has(type)) {
      const neighbors = {
        top: index >= scene.width ? index - scene.width : -1,
        right: x < scene.width - 1 ? index + 1 : -1,
        bottom: index + scene.width < scene.terrain.length ? index + scene.width : -1,
        left: x > 0 ? index - 1 : -1
      };
      for (const [side, neighbor] of Object.entries(neighbors)) {
        if (neighbor >= 0 && !WATER_TILES.has(scene.terrain[neighbor])) tile.classList.add(`shore-${side}`);
      }
    }
  }

  function addOverlay(entry, layer) {
    for (const index of entry.indices || []) {
      const tile = tiles[index];
      if (!tile) continue;
      const overlay = createOverlay(entry, layer);
      tile.title += ` · ${overlay.title}`;
      tile.appendChild(overlay);
    }
  }

  // Toldo: desenhado por cima das peças (sem capturar cliques), com contorno único por feature.
  function paintCanopy() {
    canopyLayer?.remove();
    canopyLayer = null;
    const cells = scene.features.filter((entry) => entry.type === "canopy").flatMap((entry) =>
      (entry.indices || []).map((index) => {
        const cell = createElement("span", "tactical-canopy-cell is-canopy");
        cell.classList.add(...getFeatureAutotileClasses("canopy", entry.indices, scene.width, index));
        cell.dataset.index = index;
        cell.style.gridColumn = String(index % scene.width + 1);
        cell.style.gridRow = String(Math.floor(index / scene.width) + 1);
        cell.title = entry.label || TACTICAL_FEATURE_LABELS.canopy || "canopy";
        return cell;
      }));
    if (!cells.length) return;
    canopyLayer = createElement("div", "tactical-canopy-layer");
    canopyLayer.append(...cells);
    grid.appendChild(canopyLayer);
  }

  // Ao vivo no escuro, o terreno chega aos poucos: a mesma grade é pintada de novo.
  function paintTerrain() {
    if (paintedTerrain === scene.terrain) return;
    paintedTerrain = scene.terrain;
    tiles.forEach(paintTile);
    scene.features.filter((entry) => entry.type !== "canopy" && !isTrapFeature(entry)).forEach((entry) => addOverlay(entry, "feature"));
    attachedMarkers.clear();
    scene.markers.filter((entry) => !isTrapMarker(entry) && !isHiddenMarker(entry)).forEach((entry) => {
      if (!entry.pieceId) {
        addOverlay(entry, "marker");
        return;
      }
      if (!attachedMarkers.has(entry.pieceId)) attachedMarkers.set(entry.pieceId, []);
      attachedMarkers.get(entry.pieceId).push(entry);
    });
    paintCanopy();
  }

  // Escuridão ou neblina na tela dos jogadores: cobre o que o grupo não enxerga. Ao vivo, vale o que o mestre enviou.
  const isLive = Boolean(state?.unseenCells);
  const fogLayer = sight || isLive ? createElement("div", "tactical-fog-layer") : null;
  const fog = fogLayer ? tiles.map((_, index) => {
    const cell = createElement("span", "tactical-fog-cell");
    cell.style.gridColumn = String(index % scene.width + 1);
    cell.style.gridRow = String(Math.floor(index / scene.width) + 1);
    return cell;
  }) : [];
  if (fogLayer) {
    fogLayer.append(...fog);
    grid.appendChild(fogLayer);
  }
  const visiblePieces = (pieces) => sight ? getVisiblePieces(pieces, scene, sight) : pieces;
  // As ferramentas de área e de movimento também só listam o que está à vista.
  const toolState = sight && state ? Object.create(state, { pieces: { get: () => visiblePieces(state.pieces) } }) : state;

  // Armadilhas: por cima da escuridão, porque as que os jogadores veem foram ativadas pelo mestre.
  const trapLayer = createElement("div", "tactical-trap-layer");
  const trapTokens = new Map();
  const getTraps = () => state?.traps ?? getSceneTraps(scene);
  const canMoveTraps = movableTraps && Boolean(state);
  // O arraste é o das peças, sem conta de deslocamento.
  const trapControls = canMoveTraps ? {
    get pieces() { return state.traps; },
    selectPiece: (id) => state.selectTrap(id),
    movePiece: (id, x, y) => state.moveTrap(id, x, y),
    canMove: () => !layer.inert,
    previewMovement: () => 0,
    movementSquares: 0
  } : null;
  grid.appendChild(trapLayer);

  const layer = createElement("div", "tactical-piece-layer");
  const tokens = new Map();
  let previousTap = null;
  const flankLayer = createFlankLayer(scene);
  grid.append(flankLayer.node, layer);
  const areaTool = state ? createTacticalAreaTool({
    grid, pieceLayer: layer, scene, state: toolState, interactive: areaInteractive,
    onOpen: () => {
      previousTap = null;
      moveTool?.close();
      aimTool?.close();
      marksTool?.close();
    }
  }) : null;
  const moveTool = state ? createTacticalMoveTool({
    grid, pieceLayer: layer, scene, state: toolState, interactive: areaInteractive,
    onOpen: () => {
      previousTap = null;
      areaTool?.close();
      aimTool?.close();
      marksTool?.close();
    }
  }) : null;
  // No escuro, o terreno que o grupo nunca viu fica fora da conta. A neblina deixa ver o terreno.
  const isTerrainUnseen = (index) => Boolean(fogLayer) && !(isLive ? state.mist : mist)
    && !fog[index].hidden && !fog[index].classList.contains("is-explored");
  const aimTool = state ? createTacticalAimTool({
    grid, scene, state: toolState, interactive: areaInteractive,
    getContext: () => ({ theme, mist: misty || Boolean(state.mist), isUnseen: isTerrainUnseen }),
    onOpen: () => {
      previousTap = null;
      areaTool?.close();
      moveTool?.close();
      marksTool?.close();
    }
  }) : null;
  const marksTool = state ? createTacticalMarksTool({
    state: toolState, interactive: areaInteractive, canEdit: editableMarks,
    onOpen: () => {
      previousTap = null;
      areaTool?.close();
      moveTool?.close();
      aimTool?.close();
    }
  }) : null;

  function previewDrag(place) {
    flankLayer.preview(place);
    aimTool?.preview(place);
  }

  function recordTap(tap) {
    if (tap && isDoubleTap(previousTap, tap)) {
      moveTool.openFor(tap.pieceId);
      return;
    }
    previousTap = tap;
  }

  function updateTraps() {
    const traps = getTraps();
    for (const [id, token] of trapTokens) {
      if (traps.some((trap) => trap.id === id)) continue;
      token.remove();
      trapTokens.delete(id);
    }
    for (const trap of traps) {
      let token = trapTokens.get(trap.id);
      if (!token) {
        token = createElement("div", "tactical-trap");
        drawTrap(token, trap);
        if (canMoveTraps) {
          token.classList.add("is-movable");
          token.tabIndex = 0;
          token.setAttribute("role", "button");
          installPieceInteractions(token, trapControls, trap.id, trapLayer, scene, () => {}, null);
        }
        token.style.setProperty("--piece-width", String(trap.width));
        token.style.setProperty("--piece-height", String(trap.height));
        trapLayer.appendChild(token);
        trapTokens.set(trap.id, token);
      }
      const isSelected = trap.id === state?.selectedTrap?.id;
      token.classList.toggle("is-shown", trap.active);
      token.classList.toggle("is-selected", isSelected);
      token.setAttribute("aria-label", trap.label);
      token.title = canMoveTraps ? `${trap.label} · ${trap.active ? "ativada, os jogadores veem" : "só o mestre vê"}` : trap.label;
      if (canMoveTraps) token.setAttribute("aria-pressed", String(isSelected));
      if (!token.classList.contains("is-dragging")) positionPiece(token, trap.x, trap.y);
    }
  }

  function update() {
    const allPieces = state?.pieces ?? scene.pieces;
    const pieces = visiblePieces(allPieces);
    paintTerrain();
    if (fogLayer) {
      const seen = isLive ? null : getSeenCells(allPieces, scene, sight);
      fog.forEach((cell, index) => {
        // O terreno já visto continua apagado, sem mostrar o que se passa nele.
        const isDim = isLive ? state.exploredCells.has(index) : !seen.has(index) && Boolean(explored?.has(index));
        cell.hidden = !isDim && (isLive ? !state.unseenCells.has(index) : seen.has(index));
        cell.classList.toggle("is-explored", isDim);
        // A neblina e o terreno já visto deixam ver o chão, mas não o objetivo.
        tiles[index].classList.toggle("is-unseen", !cell.hidden);
      });
      // O toldo fica por cima de tudo, inclusive desta camada.
      for (const cell of canopyLayer?.children ?? []) cell.classList.toggle("is-unseen", !fog[cell.dataset.index].hidden);
      fogLayer.classList.toggle("is-mist", isLive ? state.mist : mist);
    }
    updateTraps();
    const flanked = flankLayer.update(pieces, state?.selectedId, fogLayer ? (index) => !fog[index].hidden && !fog[index].classList.contains("is-explored") : null);
    const outOfSight = getUnseenIds?.();
    const hiddenIds = getHiddenPieceIds(scene);
    const ids = new Set(pieces.map((piece) => piece.id));
    for (const [id, token] of tokens) {
      if (!ids.has(id)) {
        token.remove();
        tokens.delete(id);
      }
    }
    for (const piece of pieces) {
      let token = tokens.get(piece.id);
      if (!token) {
        token = createElement(state ? "button" : "span", "tactical-piece");
        const disc = createElement("span", "tactical-piece-disc");
        token.appendChild(disc);
        for (const entry of attachedMarkers.get(piece.id) ?? []) token.appendChild(createOverlay(entry, "marker"));
        if (state) {
          token.type = "button";
          installPieceInteractions(token, state, piece.id, layer, scene, (piece, squares) => {
            if (piece?.id === state.selectedId) updateControls?.(piece, squares);
          }, moveTool ? recordTap : null, previewDrag, aimTool?.pick);
        }
        layer.appendChild(token);
        tokens.set(piece.id, token);
      }
      const isSelected = piece.id === state?.selectedId;
      const isHidden = isPieceHidden(piece, hiddenIds);
      const unseenLabel = isHidden ? "escondido dos jogadores" : outOfSight?.has(piece.id) ? "os jogadores não veem" : "";
      token.dataset.pieceId = piece.id;
      token.dataset.side = piece.side;
      token.classList.toggle("is-selected", isSelected);
      token.classList.toggle("is-out-of-sight", Boolean(unseenLabel));
      const color = pieceColor(piece);
      for (const name of ["is-ally", "is-enemy", "is-boss"]) token.classList.toggle(name, color === name);
      token.title = `${piece.name} · ${SIDE_LABELS[piece.side] || piece.side}${flanked.has(piece.id) ? " · flanqueado" : ""}${piece.marks?.length ? ` · ${describeMarks(piece)}` : ""}${unseenLabel && ` · ${unseenLabel}`}`;
      const health = state?.health?.getHealth(piece.id);
      token.setAttribute("aria-label", `${piece.name}${describeHealth(piece, health)}${piece.marks?.length ? `, ${describeMarks(piece)}` : ""}${unseenLabel && `, ${unseenLabel}`}`);
      if (state) token.setAttribute("aria-pressed", String(isSelected));
      token.style.setProperty("--piece-width", String(piece.width));
      token.style.setProperty("--piece-height", String(piece.height));
      if (!token.classList.contains("is-dragging")) positionPiece(token, piece.x, piece.y);
      drawPiece(token.firstElementChild, piece);
      drawMarks(token, piece);
      drawHealth(token, piece, health);
      drawHiddenBadge(token, isHidden);
    }
    updateLegend?.(pieces, getTraps());
    updateControls?.(pieces.find((piece) => piece.id === state?.selectedId), state?.movementSquares, canMoveTraps ? state.selectedTrap : null);
    areaTool?.update();
    moveTool?.update();
    aimTool?.update();
    marksTool?.update();
  }

  update();
  const unsubscribe = state?.subscribe(() => {
    if (grid.isConnected) update();
    else unsubscribe();
  });
  frame.append(colsRuler, rowsRuler, grid);
  return { grid: frame, unsubscribe, areaTool, moveTool, aimTool, marksTool, update };
}

function updateTacticalLegend(legend, scene, pieces, traps) {
  const appendEntry = (label, swatch) => {
    const item = createElement("span", "tactical-legend-item");
    item.append(swatch, document.createTextNode(label));
    legend.appendChild(item);
  };
  const addOverlays = (entries, layer, labels) => {
    const byLabel = new Map(entries.map((entry) => [entry.label || labels[entry.type] || entry.type, entry]));
    for (const [label, entry] of byLabel) {
      const swatch = createElement("span", "tactical-swatch tactical-overlay-swatch");
      swatch.appendChild(createOverlay(entry, layer));
      appendEntry(label, swatch);
    }
  };

  legend.replaceChildren();
  for (const type of new Set(scene.terrain)) {
    appendEntry(TACTICAL_TERRAIN_LABELS[type] || type, createElement("span", `tactical-swatch tactical-sprite is-${type}`));
  }
  addOverlays(scene.features.filter((entry) => !isTrapFeature(entry)), "feature", TACTICAL_FEATURE_LABELS);
  const visibleIds = new Set(pieces.map((piece) => piece.id));
  addOverlays(scene.markers.filter((entry) => !isTrapMarker(entry) && !isHiddenMarker(entry) && (!entry.pieceId || visibleIds.has(entry.pieceId))), "marker", TACTICAL_MARKER_LABELS);
  for (const layer of ["marker", "feature"]) addOverlays(traps.filter((trap) => getTrapLayer(trap) === layer), layer, {});

  const hiddenIds = getHiddenPieceIds(scene);
  if (pieces.some((piece) => isPieceHidden(piece, hiddenIds))) {
    const swatch = createElement("span", "tactical-swatch tactical-overlay-swatch");
    swatch.appendChild(createHiddenBadge());
    appendEntry("Escondido dos jogadores", swatch);
  }

  const pieceTypes = new Map(pieces.map((piece) => [
    piece.kind === "extra" ? `Peça temporária · ${SIDE_LABELS[piece.side]}` : PIECE_LABELS[piece.kind],
    piece
  ]));
  for (const [label, piece] of pieceTypes) {
    const swatch = createElement("span", `tactical-swatch tactical-piece-disc ${pieceColor(piece)}`);
    drawPieceSwatch(swatch, piece);
    appendEntry(label, swatch);
  }
}

function createPieceControls(state, onSelectionChange, isMaster) {
  const selection = createElement("span", "tactical-selection", "Selecione uma peça");
  selection.setAttribute("aria-live", "polite");
  const editor = createElement("dialog", "tactical-piece-dialog");
  editor.setAttribute("aria-label", "Adicionar peça temporária");
  const trigger = createButton("Adicionar peça", "extended-action is-compact", () => {
    if (editor.open) return;
    status.textContent = "";
    editor.showModal();
    name.focus();
  });
  trigger.setAttribute("aria-haspopup", "dialog");
  const remove = createButton("Remover peça", "extended-action is-compact", () => {
    state.removePiece(state.selectedId);
    trigger.focus();
  });

  const showTrap = createButton("", "extended-action is-compact", () => {
    const trap = state.selectedTrap;
    if (trap) state.setTrapActive(trap.id, !trap.active);
  });
  showTrap.hidden = true;

  const isHidden = (piece) => isPieceHidden(piece, getHiddenPieceIds(state.scene));
  const hidePiece = createButton("", "extended-action is-compact tactical-hide-piece", () => {
    const piece = state.pieces.find(({ id }) => id === state.selectedId);
    if (piece) state.setPieceHidden(piece.id, !isHidden(piece));
  });
  hidePiece.hidden = true;

  const undoMove = createButton("Desfazer movimento", "extended-action is-compact tactical-undo-move", () => {
    const hadFocus = document.activeElement === undoMove;
    state.undoMove();
    if (hadFocus && undoMove.hidden) trigger.focus({ preventScroll: true });
  });
  undoMove.hidden = true;

  const form = createElement("div", "tactical-piece-form");
  form.setAttribute("role", "group");
  form.setAttribute("aria-label", "Adicionar peça temporária");
  const status = createElement("span", "tactical-piece-form-status");
  status.setAttribute("role", "status");
  const name = createElement("input");
  name.name = "name";
  name.required = true;
  name.maxLength = 60;
  name.placeholder = "Nome da peça";
  name.setAttribute("aria-label", "Nome da peça");
  function options(name, label, values, defaultValue) {
    const select = createElement("select");
    select.name = name;
    select.setAttribute("aria-label", label);
    for (const [value, text] of values) {
      const option = createElement("option", null, text);
      option.value = value;
      select.appendChild(option);
    }
    select.value = defaultValue;
    return select;
  }

  const size = options("size", "Porte da peça", SIZE_OPTIONS.map((size) => [size, size]), "Médio");
  const side = options("side", "Lado da peça", [["ally", "Aliado"], ["enemy", "Inimigo"]], "ally");
  const startHidden = createElement("input");
  startHidden.type = "checkbox";
  const startHiddenField = createElement("label", "tactical-start-hidden");
  startHiddenField.append(startHidden, "Já escondida dos jogadores");
  const syncStartHidden = () => { startHiddenField.hidden = !isMaster || side.value !== "enemy"; };
  side.addEventListener("change", syncStartHidden);
  syncStartHidden();
  function addPiece() {
    const piece = state.addPiece({ name: name.value, size: size.value, side: side.value, hidden: isMaster && startHidden.checked });
    status.textContent = piece ? "" : "Informe um nome e um porte que caiba na grade.";
    if (piece) {
      name.value = "";
      startHidden.checked = false;
      editor.close();
    }
  }
  name.addEventListener("keydown", (event) => {
    if (event.key !== "Enter") return;
    event.preventDefault();
    addPiece();
  });
  // Ao vivo, só o mestre põe e tira peças.
  trigger.hidden = Boolean(state.fixedPieces);
  const actions = createElement("div", "tactical-piece-dialog-actions");
  actions.append(
    createButton("Cancelar", "extended-action is-compact", () => editor.close()),
    createButton("Adicionar", "extended-action is-compact is-primary", addPiece)
  );
  const optionsRow = createElement("div", "tactical-piece-options");
  optionsRow.append(size, side);
  form.append(name, optionsRow, startHiddenField, status, actions);
  editor.append(createElement("h3", null, "Adicionar peça temporária"), createElement("hr"), form);
  editor.addEventListener("close", () => trigger.focus());
  const addControl = createElement("div", "tactical-add-piece");
  const buttons = createElement("div", "tactical-piece-buttons");
  buttons.append(trigger, remove, showTrap, hidePiece, undoMove);
  addControl.append(selection, buttons, editor);

  const formatHealth = ({ id }) => {
    const health = state.health?.getHealth(id);
    return health ? ` · ${health.current}/${health.max} PV` : "";
  };

  return { addControl, buttons, update(piece, squares, trap = null) {
    const label = trap ? `${trap.label} · ${trap.active ? "os jogadores veem" : "só você vê"}` : piece ? `${piece.name}${formatHealth(piece)} · ${SIDE_LABELS[piece.side]} · ${piece.width}×${piece.height} · ${squares} ${squares === 1 ? "quadrado" : "quadrados"}${isMaster && isHidden(piece) ? " · escondido dos jogadores" : ""}` : "Selecione uma peça";
    if (selection.textContent !== label) selection.textContent = label;
    remove.hidden = !piece || Boolean(state.fixedPieces);
    undoMove.hidden = !isMaster || !state.canUndoMove;
    hidePiece.hidden = !isMaster || piece?.side !== "enemy";
    if (!hidePiece.hidden) hidePiece.textContent = isHidden(piece) ? "Revelar aos jogadores" : "Esconder dos jogadores";
    showTrap.hidden = !trap;
    showTrap.textContent = trap?.active ? "Ocultar dos jogadores" : "Ativar para os jogadores";
    onSelectionChange?.(piece || trap ? label : null);
  } };
}

function createBoardContents(tacticalMap, state, options = {}) {
  const scene = readScene(tacticalMap);
  const legend = createElement("div", "tactical-legend");
  const pieceControls = state ? createPieceControls(state, options.onSelectionChange, options.movableTraps) : null;
  const board = renderTacticalGrid(scene, state, (pieces, traps) => updateTacticalLegend(legend, scene, pieces, traps), pieceControls?.update, options);
  if (board.areaTool?.trigger && pieceControls) {
    board.areaTool.trigger.classList.add("tactical-area-trigger");
    pieceControls.buttons.appendChild(board.areaTool.trigger);
    pieceControls.addControl.append(board.areaTool.card, board.areaTool.list);
    board.areaTool.update();
  }
  if (board.moveTool && pieceControls) {
    pieceControls.buttons.appendChild(board.moveTool.trigger);
    board.areaTool.card.after(board.moveTool.card);
  }
  if (board.aimTool && pieceControls) {
    pieceControls.buttons.appendChild(board.aimTool.trigger);
    board.areaTool.card.after(board.aimTool.card);
  }
  if (board.marksTool && pieceControls) {
    pieceControls.buttons.appendChild(board.marksTool.trigger);
    board.areaTool.card.after(board.marksTool.card);
  }
  return { ...board, legend, addControl: pieceControls?.addControl, buttons: pieceControls?.buttons };
}

function appendClimate(header, tacticalMap) {
  const climates = (tacticalMap.scene?.climate ?? tacticalMap.climate ?? []).map((climate) => climate.name).filter(Boolean);
  if (climates.length) header.appendChild(createElement("span", "tactical-climate", climates.join(" · ")));
}

function createEnvironmentList(title, items) {
  const section = createElement("section", "tactical-environment-section");
  const heading = createElement("h3", null, title);
  const list = createElement("ul", "tactical-environment-list");

  items.forEach((item) => {
    const entry = createElement("li");
    const name = createElement("strong", null, item.name);
    const effect = createElement("span", null, item.effect);

    entry.appendChild(name);
    entry.appendChild(effect);
    list.appendChild(entry);
  });

  section.appendChild(heading);
  section.appendChild(list);
  return section;
}

function createTacticalEnvironmentPanel(tacticalMap, addControl) {
  const panel = createElement("aside", "tactical-environment-panel");
  const terrainItems = tacticalMap.terrain
    ? [tacticalMap.terrain, ...(tacticalMap.terrain.features || [])]
    : [];
  const climateItems = tacticalMap.scene?.climate ?? tacticalMap.climate ?? [];

  // Sem terreno nem clima, o painel só existe para o cartão de uma ferramenta aberta.
  if (!terrainItems.length && !climateItems.length && !addControl) return null;

  if (terrainItems.length) panel.appendChild(createEnvironmentList("Terreno", terrainItems));
  if (climateItems.length) panel.appendChild(createEnvironmentList("Clima", climateItems));
  if (addControl) panel.appendChild(addControl);

  return panel;
}

function createExportButton(tacticalMap, state) {
  const button = createElement("button", "icon-button tactical-share-export");
  button.type = "button";
  button.setAttribute("aria-label", "Exportar para os jogadores");
  button.title = "Exportar para os jogadores";

  const icon = document.createElement("img");
  icon.src = assetUrl("/assets/icons/lucide--upload.svg");
  icon.alt = "";
  button.appendChild(icon);

  // O diálogo (e o gerador de QR) só carrega no clique; o botão fica travado enquanto abre.
  button.addEventListener("click", async () => {
    if (button.disabled) return;
    button.disabled = true;
    try {
      const { openExportDialog } = await import("./tacticalExportDialog.js");
      await openExportDialog({
        tacticalMap,
        pieces: state?.pieces ?? readScene(tacticalMap).pieces,
        state,
        trigger: button
      });
    } catch (error) {
      console.error("Falha ao exportar o mapa", error);
      button.title = "Não foi possível exportar este mapa. Tente de novo.";
      button.setAttribute("aria-label", button.title);
      button.classList.add("has-error");
    } finally {
      button.disabled = false;
    }
  });

  return button;
}

const PANEL_TABS = [["map", "Mapa"], ["sheet", "Ficha"]];

/** Abas do painel do mestre: o menu de sempre e a ficha do inimigo escolhido, no mesmo espaço. */
function createPanelTabs(environmentPanel, sheet, onSelect) {
  const bar = createElement("div", "tactical-panel-tabs");
  bar.setAttribute("role", "tablist");
  bar.setAttribute("aria-label", "Painel do mapa");
  const buttons = new Map(PANEL_TABS.map(([id, label]) => {
    const button = createButton(label, "", () => onSelect(id));
    button.setAttribute("role", "tab");
    button.addEventListener("keydown", (event) => {
      if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
      event.preventDefault();
      const next = id === "map" ? "sheet" : "map";
      onSelect(next);
      buttons.get(next).focus();
    });
    bar.appendChild(button);
    return [id, button];
  }));
  environmentPanel.prepend(bar);
  environmentPanel.appendChild(sheet.panel);
  return {
    focus: (id) => buttons.get(id).focus({ preventScroll: true }),
    show(id) {
      environmentPanel.classList.toggle("is-sheet", id === "sheet");
      for (const [tab, button] of buttons) {
        button.setAttribute("aria-selected", String(tab === id));
        button.tabIndex = tab === id ? 0 : -1;
      }
    },
    setPiece(piece) {
      const label = piece?.side === "enemy" && piece.glyph ? `Ficha · ${piece.glyph}` : "Ficha";
      if (buttons.get("sheet").textContent !== label) buttons.get("sheet").textContent = label;
    }
  };
}

/**
 * Círculo que esconde o painel. Escondido, ou em mapa sem terreno nem clima, os botões das peças sobem para `tools`,
 * no topo; o painel volta enquanto o cartão de uma ferramenta está aberto. Com `sheet`, o painel tem as abas Mapa e Ficha.
 */
function setupTacticalPanel({ overlay, content, environmentPanel, sheet, cardTools, board, state, tools, updateTitle }) {
  const cards = cardTools.map(({ card }) => card);
  const hasInfo = Boolean(environmentPanel.querySelector(".tactical-environment-section"));
  const hasToggle = hasInfo || Boolean(sheet);
  environmentPanel.id = `tactical-environment-panel-${++environmentPanelId}`;
  // Mapa sem terreno nem clima abre com o painel escondido, sem mudar a preferência dos outros mapas.
  let bareCollapsed = true;
  function setCollapsed(collapsed) {
    if (hasInfo) panelCollapsed = collapsed;
    else bareCollapsed = collapsed;
  }
  function selectTab(id) {
    for (const tool of cardTools) if (!tool.card.hidden) tool.close();
    panelTab = id;
    sync();
  }
  const tabs = sheet ? createPanelTabs(environmentPanel, sheet, selectTab) : null;
  const sheetButton = sheet ? createButton("Ficha", "extended-action is-compact tactical-sheet-trigger", () => {
    setCollapsed(false);
    selectTab("sheet");
    tabs.focus("sheet");
  }) : null;
  const toggle = createButton("", "tactical-panel-toggle", () => {
    setCollapsed(!overlay.classList.contains("is-panel-collapsed"));
    sync();
    toggle.focus({ preventScroll: true });
  });
  toggle.setAttribute("aria-controls", environmentPanel.id);
  const circle = createElement("span");
  circle.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 5-7 7 7 7"/></svg>';
  toggle.appendChild(circle);

  function sync() {
    const isPhone = overlay.classList.contains("is-phone-map");
    const cardOpen = cards.some(card => !card.hidden);
    // Sem terreno nem clima, o painel também fica enquanto há áreas fixadas: é na lista dele que se mexe nelas.
    const collapsed = !isPhone && !cardOpen && (hasInfo ? panelCollapsed : bareCollapsed && (board.areaTool?.list.hidden ?? true));
    overlay.classList.toggle("is-panel-collapsed", collapsed);
    content.classList.toggle("has-environment", !collapsed || hasToggle);
    toggle.disabled = cardOpen || (!hasInfo && bareCollapsed && !collapsed);
    tabs?.show(cardOpen ? "map" : panelTab);
    tabs?.setPiece(state.pieces.find(({ id }) => id === state.selectedId));
    toggle.setAttribute("aria-expanded", String(!collapsed));
    toggle.setAttribute("aria-label", collapsed ? "Mostrar painel" : "Esconder painel");
    if (board.buttons) {
      const home = collapsed ? tools : board.addControl;
      if (board.buttons.parentElement !== home) {
        const focused = board.buttons.contains(document.activeElement) ? document.activeElement : null;
        if (collapsed) tools.appendChild(board.buttons);
        else board.addControl.querySelector(".tactical-selection").after(board.buttons);
        if (focused?.checkVisibility()) focused.focus({ preventScroll: true });
      }
    }
    if (sheetButton) {
      if (collapsed) tools.appendChild(sheetButton);
      else sheetButton.remove();
    }
    updateTitle();
  }

  for (const card of cards) card.addEventListener("tactical-area-card-change", sync);
  content.appendChild(environmentPanel);
  if (hasToggle) content.appendChild(toggle);
  sync();
  const unsubscribe = state?.subscribe(() => {
    if (!overlay.isConnected) unsubscribe();
    else {
      sheet?.update();
      if (!hasInfo || sheet) sync();
    }
  });
  if (sheet) {
    sheet.update();
    // Teclado de verdade: os números vão para o valor da ficha à vista.
    const onKeyDown = (event) => {
      if (event.ctrlKey || event.metaKey || event.altKey || !sheet.panel.checkVisibility()) return;
      if (event.target.closest("input, textarea, select, .choice-panel, dialog:not(.tactical-map-fullscreen)")) return;
      if (sheet.press(event.key)) event.preventDefault();
    };
    document.addEventListener("keydown", onKeyDown);
    overlay.addEventListener("close", () => document.removeEventListener("keydown", onKeyDown));
  }
  return sync;
}

/** `statusNode`, `pointer` (ligação do ponteiro com a sala) e `onClose` são da tela dos jogadores ao vivo. Devolve `{ close }`. */
export function openTacticalMapFullscreen(tacticalMap, { state, mode = "master", statusNode, pointer: playerPointer, onClose } = {}) {
  if (!tacticalMap) return null;
  const isPlayers = mode === "players";
  const overlay = createElement("dialog", "tactical-fullscreen tactical-map-fullscreen");
  const { theme, ground, flow } = readTacticalTheme(tacticalMap);
  for (const [attr, value] of [["mapTheme", theme], ["mapGround", ground], ["mapFlow", flow]]) {
    if (value) overlay.dataset[attr] = value;
  }
  const panel = createElement("div", "tactical-fullscreen-panel tactical-map-fullscreen-panel");
  const header = createElement("div", "tactical-map-header");
  const content = createElement("div", "tactical-map-content");
  const mapColumn = createElement("div", "tactical-map-column");
  const titleText = isPlayers
    ? `Mapa dos jogadores · A1–${cellName(tacticalMap.width - 1, tacticalMap.height - 1)}`
    : `Mapa ${tacticalMap.width}x${tacticalMap.height} | ${tacticalMap.enemyCount} inimigo(s) | ${tacticalMap.trapCount} zona(s) de risco`;
  const title = createElement("strong", null, titleText);
  let selectionLabel = null;
  let pointerLabel = "";
  function updateTitle() {
    const isShort = overlay.classList.contains("is-panel-collapsed") || overlay.classList.contains("is-phone-map");
    const label = pointerLabel || (isShort && selectionLabel ? selectionLabel : titleText);
    if (title.textContent !== label) title.textContent = label;
  }
  const board = createBoardContents(tacticalMap, state, {
    areaInteractive: true,
    sight: isPlayers && !state?.unseenCells ? tacticalMap.sight ?? PLAYER_SIGHT[theme] ?? 0 : 0,
    mist: Boolean(tacticalMap.mist),
    explored: tacticalMap.explored,
    theme,
    misty: Boolean(tacticalMap.mist) || isMistMap(tacticalMap),
    movableTraps: !isPlayers,
    editableMarks: !isPlayers,
    getUnseenIds: !isPlayers && state ? () => liveMaster.getUnseenIds(state, tacticalMap) : null,
    onSelectionChange(label) {
      selectionLabel = label;
      updateTitle();
    }
  });
  const environmentPanel = createTacticalEnvironmentPanel(tacticalMap, board.addControl);

  function close() {
    if (isPlayers && window.location.hash.startsWith("#mapa=")) {
      window.history.replaceState(null, "", `${window.location.pathname}${window.location.search}`);
    }
    if (overlay.open) overlay.close();
  }

  overlay.addEventListener("cancel", event => {
    event.preventDefault();
    close();
  });

  overlay.addEventListener("click", (event) => {
    if (event.target === overlay) close();
  });
  overlay.addEventListener("close", () => {
    board.unsubscribe?.();
    live?.unsubscribe();
    unsubscribeLive?.();
    pointer?.destroy();
    playerView?.destroy();
    overlay.remove();
    onClose?.();
    if (isPlayers && window.location.hash.startsWith("#mapa=")) {
      window.history.replaceState(null, "", `${window.location.pathname}${window.location.search}`);
    }
  });

  const headerActions = createElement("div", "tactical-map-actions");
  const live = !isPlayers && state ? createLiveButton(tacticalMap, state) : null;
  // Mostrar o mapa ou encerrar a sala muda quem aparece como fora da visão.
  const unsubscribeLive = live ? liveMaster.subscribe(() => {
    board.update();
    pointer.update();
  }) : null;
  const tacticalTools = [board.areaTool, board.moveTool, board.aimTool, board.marksTool].filter(Boolean);
  const channel = playerPointer ?? (live ? liveMaster.getPointerChannel(state, tacticalMap) : null);
  const pointer = channel ? createTacticalPointer({
    grid: board.grid.querySelector(".tactical-grid"), scene: readScene(tacticalMap), state, channel, isMaster: !isPlayers,
    getWindow: () => playerView?.getWindow(),
    onOpen: () => tacticalTools.filter(({ card }) => !card.hidden).forEach((tool) => tool.close()),
    onLabel(label) {
      pointerLabel = label;
      updateTitle();
    }
  }) : null;
  // As outras ferramentas também usam o toque na grade: abrir uma desliga o ponteiro.
  if (pointer) {
    for (const { card } of tacticalTools) card.addEventListener("tactical-area-card-change", () => { if (!card.hidden) pointer.close(); });
  }
  if (statusNode) headerActions.appendChild(statusNode);
  if (pointer) headerActions.append(...pointer.buttons);
  if (live) headerActions.appendChild(live.button);
  if (!isPlayers) headerActions.appendChild(createExportButton(tacticalMap, state));
  headerActions.appendChild(createButton("Fechar", "extended-action is-compact", close));

  header.appendChild(title);
  header.appendChild(headerActions);
  panel.appendChild(header);
  const tools = createElement("div", "tactical-map-tools");
  title.after(tools);
  const syncPanel = environmentPanel ? setupTacticalPanel({
    overlay, content, environmentPanel, board, state, tools, updateTitle,
    sheet: !isPlayers && state?.health ? createTacticalSheet(state) : null,
    cardTools: tacticalTools
  }) : updateTitle;
  mapColumn.append(board.grid, board.legend);
  content.appendChild(mapColumn);
  panel.appendChild(content);
  overlay.appendChild(panel);
  document.body.appendChild(overlay);
  const playerView = isPlayers ? setupPlayerView({
    overlay, panel, content, mapColumn, board, environmentPanel, scene: readScene(tacticalMap), state, pointerButtons: pointer?.buttons, onLayout: syncPanel
  }) : null;
  overlay.showModal();
  return { close };
}

export function createTacticalMapPanel(tacticalMap, {
  extraActions = [],
  mapKind = null,
  onRerollMap = null,
  state
} = {}) {
  if (!tacticalMap) return null;

  const section = createElement("div", "tactical-map-panel");
  const header = createElement("div", "tactical-map-header");
  const title = createElement(
    "strong",
    null,
    `${mapKind || (tacticalMap.preset ? "Mapa da cena (fixo)" : "Mapa")} ${tacticalMap.width}x${tacticalMap.height} | ${tacticalMap.enemyCount} inimigo(s) | ${tacticalMap.trapCount} zona(s) de risco`
  );
  const actions = createElement("div", "tactical-map-actions");

  actions.appendChild(createButton("Expandir", "extended-action is-compact", () => openTacticalMapFullscreen(tacticalMap, { state })));
  extraActions.forEach((action) => actions.appendChild(action));
  if (onRerollMap && !tacticalMap.preset) {
    actions.appendChild(createButton("Gerar outro mapa", "extended-action is-compact", onRerollMap));
  }

  header.appendChild(title);
  appendClimate(header, tacticalMap);
  header.appendChild(actions);
  section.appendChild(header);
  const board = createBoardContents(tacticalMap, state, { movableTraps: true });
  section.append(board.grid, board.legend);
  if (board.addControl) section.appendChild(board.addControl);

  return section;
}
