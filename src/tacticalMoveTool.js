import { formatPieceName } from "./tacticalAreaTool.js";
import { DEFAULT_MOVE, MOVE_SPEEDS, MOVE_TYPES, formatSpeed, getReachableSquares } from "./tacticalMovement.js";
import { getMarkedSpeed } from "./tacticalMarks.js";
import { createElement } from "./dom.js";

function createButton(text, onClick) {
  const button = createElement("button", "extended-action is-compact", text);
  button.type = "button";
  button.addEventListener("click", onClick);
  return button;
}

function labeledSelect(text, select) {
  const label = createElement("label", "tactical-move-field", text);
  label.appendChild(select);
  return label;
}

export function createTacticalMoveTool({ grid, pieceLayer, scene, state, interactive = false, onOpen }) {
  if (!interactive) return null;

  const layer = createElement("div", "tactical-move-layer");
  layer.setAttribute("aria-hidden", "true");
  grid.insertBefore(layer, pieceLayer);
  const surface = createElement("div", "tactical-move-surface");
  surface.hidden = true;
  grid.appendChild(surface);

  const card = createElement("div", "tactical-move-card");
  card.hidden = true;
  const pieceSelect = createElement("select");
  pieceSelect.dataset.choice = "list";
  const speedSelect = createElement("select");
  const typeButtons = createElement("div", "tactical-move-types");
  typeButtons.setAttribute("role", "group");
  typeButtons.setAttribute("aria-label", "Tipo");
  typeButtons.appendChild(createElement("span", null, "Tipo"));

  const settingsByPiece = new Map();
  let pieceId = null;
  let optionsKey = "";
  let reachable = new Map();
  let gesture = null;

  // Ao vivo, o jogador só move as peças do grupo.
  const movablePieces = () => state.pieces.filter(piece => state.canMove?.(piece) ?? true);

  function initialPiece() {
    const pieces = movablePieces();
    return pieces.find(piece => piece.id === state.selectedId) ??
      pieces.find(piece => piece.side === "ally") ?? pieces[0];
  }

  function setCardOpen(open) {
    if (card.hidden === !open) return;
    card.hidden = !open;
    surface.hidden = !open;
    pieceLayer.inert = open;
    card.closest(".tactical-add-piece")?.classList.toggle("has-move-card", open);
    card.dispatchEvent(new Event("tactical-area-card-change"));
  }

  function close() {
    if (card.hidden) return;
    pieceId = null;
    gesture = null;
    reachable.clear();
    layer.replaceChildren();
    setCardOpen(false);
  }

  function openFor(id) {
    if (!movablePieces().some(piece => piece.id === id)) return;
    onOpen?.();
    pieceId = id;
    setCardOpen(true);
    state.selectPiece(pieceId);
  }

  const trigger = createButton("Mover", () => openFor(initialPiece()?.id));
  trigger.classList.add("tactical-move-trigger");
  pieceSelect.addEventListener("change", () => {
    pieceId = pieceSelect.value;
    state.selectPiece(pieceId);
  });

  function updateSetting(change) {
    settingsByPiece.set(pieceId, { ...(settingsByPiece.get(pieceId) ?? DEFAULT_MOVE), ...change });
    update();
  }

  const buttonsByType = new Map();
  for (const { id, label } of MOVE_TYPES) {
    const button = createButton(label, () => updateSetting({ type: id }));
    buttonsByType.set(id, button);
    typeButtons.appendChild(button);
  }
  speedSelect.append(...MOVE_SPEEDS.map(meters => new Option(formatSpeed(meters), meters)));
  speedSelect.addEventListener("change", () => updateSetting({ meters: Number(speedSelect.value) }));
  const closeButton = createButton("Fechar", () => {
    close();
    trigger.focus();
  });
  const markNote = createElement("p", "tactical-move-marks");
  markNote.setAttribute("role", "status");
  card.append(labeledSelect("Peça", pieceSelect), typeButtons, labeledSelect("Deslocamento", speedSelect), markNote,
    createElement("p", "tactical-move-hint", "Toque num quadrado destacado para mover."), closeButton);

  function drawReach(piece) {
    const highlighted = new Set();
    for (const index of reachable.keys()) {
      const startX = index % scene.width;
      const startY = Math.floor(index / scene.width);
      for (let y = startY; y < startY + piece.height; y++) {
        for (let x = startX; x < startX + piece.width; x++) {
          highlighted.add(y * scene.width + x);
        }
      }
    }
    const cells = document.createDocumentFragment();
    for (const index of highlighted) {
      const cell = createElement("span", "tactical-move-cell");
      cell.style.gridColumn = String(index % scene.width + 1);
      cell.style.gridRow = String(Math.floor(index / scene.width) + 1);
      cells.appendChild(cell);
    }
    layer.replaceChildren(cells);
  }

  function update() {
    trigger.disabled = movablePieces().length === 0;
    const ids = new Set(state.pieces.map(piece => piece.id));
    for (const id of settingsByPiece.keys()) {
      if (!ids.has(id)) settingsByPiece.delete(id);
    }
    if (card.hidden) return;

    if (!ids.has(pieceId)) {
      const replacement = initialPiece();
      if (!replacement) {
        close();
        return;
      }
      pieceId = replacement.id;
      state.selectPiece(pieceId);
      return;
    }

    // A ferramenta de área também sincroniza a camada de peças nas atualizações do mapa.
    pieceLayer.inert = true;
    const entries = movablePieces().map(piece => [piece.id, formatPieceName(piece)]);
    const nextOptionsKey = JSON.stringify(entries);
    if (optionsKey !== nextOptionsKey) {
      pieceSelect.replaceChildren(...entries.map(([id, label]) => new Option(label, id)));
      optionsKey = nextOptionsKey;
    }
    pieceSelect.value = pieceId;
    const settings = settingsByPiece.get(pieceId) ?? DEFAULT_MOVE;
    speedSelect.value = String(settings.meters);
    for (const [id, button] of buttonsByType) {
      button.setAttribute("aria-pressed", String(id === settings.type));
    }
    const piece = state.pieces.find(piece => piece.id === pieceId);
    const { meters, reason } = getMarkedSpeed(piece, settings.meters);
    markNote.hidden = !reason;
    markNote.textContent = reason && `${reason} Agora: ${formatSpeed(meters)}.`;
    reachable = getReachableSquares(scene, state.pieces, pieceId, { ...settings, meters });
    drawReach(piece);
  }

  function moved(event) {
    return Math.hypot(event.clientX - gesture.x, event.clientY - gesture.y) > 4;
  }

  surface.addEventListener("pointerdown", event => {
    if (event.button !== 0 || gesture) return;
    gesture = { id: event.pointerId, x: event.clientX, y: event.clientY, dragged: false };
    surface.setPointerCapture(event.pointerId);
  });
  surface.addEventListener("pointermove", event => {
    if (gesture?.id === event.pointerId && moved(event)) gesture.dragged = true;
  });
  surface.addEventListener("pointerup", event => {
    if (gesture?.id !== event.pointerId) return;
    const dragged = gesture.dragged || moved(event);
    gesture = null;
    if (dragged || card.hidden) return;

    const rect = layer.getBoundingClientRect();
    const x = Math.floor((event.clientX - rect.left) * scene.width / rect.width);
    const y = Math.floor((event.clientY - rect.top) * scene.height / rect.height);
    if (x < 0 || x >= scene.width || y < 0 || y >= scene.height) return;
    const cost = reachable.get(y * scene.width + x);
    if (cost > 0) state.movePiece(pieceId, x, y);
  });
  for (const type of ["pointercancel", "lostpointercapture"]) {
    surface.addEventListener(type, event => {
      if (gesture?.id === event.pointerId) gesture = null;
    });
  }

  return { trigger, card, update, close, openFor };
}
