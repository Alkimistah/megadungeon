import {
  AREA_SHAPES,
  aimArea,
  changeOwner,
  changeShape,
  createArea,
  getAreaBase,
  getAreaCells,
  getAreaLabel,
  getAreaOrigin,
  getPiecesInArea,
  nextAreaColor,
  rotateArea,
  slideAreaOrigin
} from "./tacticalAreas.js";

// A ordem não muda: o mapa ao vivo envia a posição na lista, e o rodízio usa as quatro primeiras.
const AREA_COLORS = [
  { name: "Laranja", value: "#ffb02e" },
  { name: "Azul", value: "#4fd1ff" },
  { name: "Roxo", value: "#c58bff" },
  { name: "Verde", value: "#7ee07a" },
  { name: "Vermelho", value: "#ff5a4f" },
  { name: "Branco", value: "#ffffff" }
];
const SHAPE_ORDER = ["cone", "circle", "line", "square", "emanation"];

const HINTS = {
  cone: "Arraste ou toque no mapa para apontar. Girar muda 45°.",
  line: "Arraste ou toque no mapa para apontar.",
  circle: "Arraste para mover ou toque para centrar.",
  square: "Arraste para mover ou toque para pôr.",
  emanation: "Toque numa peça para trocar o dono. A área anda com ela."
};

function createEl(tag, className, text) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (text != null) el.textContent = text;
  return el;
}

function createBtn(text, onClick, className = "extended-action is-compact") {
  const btn = createEl("button", className, text);
  btn.type = "button";
  btn.addEventListener("click", onClick);
  return btn;
}

function formatMeters(size) {
  return `${String(size).replace(".", ",")} m`;
}

export function formatPieceName(piece) {
  return piece.side === "enemy" && piece.glyph ? `${piece.name} (${piece.glyph})` : piece.name;
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function getColor(area) {
  return AREA_COLORS[area.color % AREA_COLORS.length].value;
}

function createSwatch(area) {
  const swatch = createEl("i");
  swatch.style.background = getColor(area);
  return swatch;
}

function createColorPicker(area, onPick) {
  const row = createEl("div", "tactical-area-colors");
  row.setAttribute("role", "group");
  row.setAttribute("aria-label", "Cor da área");
  AREA_COLORS.forEach(({ name, value }, index) => {
    const btn = createBtn("", () => {
      for (const other of row.children) other.setAttribute("aria-pressed", String(other === btn));
      onPick(index);
    }, "tactical-area-color");
    btn.style.setProperty("--area-color", value);
    btn.title = name;
    btn.setAttribute("aria-label", name);
    btn.setAttribute("aria-pressed", String(index === area.color % AREA_COLORS.length));
    row.appendChild(btn);
  });
  return row;
}

function isDirected(area) {
  return area?.shape === "cone" || area?.shape === "line";
}

export function createTacticalAreaTool({ grid, pieceLayer, scene, state, interactive = false, onOpen }) {
  const areaLayer = createEl("div", "tactical-area-layer");
  grid.insertBefore(areaLayer, pieceLayer);

  // Áreas do mestre no mapa ao vivo: o jogador só as vê.
  const getSharedAreas = () => state.sharedAreas ?? [];
  function drawSharedAreas() {
    for (const area of getSharedAreas()) drawCells(areaLayer, area.indices, getColor(area), scene);
  }

  if (!interactive) {
    function drawReadonly() {
      areaLayer.replaceChildren();
      drawSharedAreas();
      for (const area of state.areas) {
        drawAreaCells(areaLayer, area, false, scene, state.pieces, null);
      }
    }
    return {
      trigger: null,
      card: null,
      list: null,
      update: drawReadonly
    };
  }

  const surface = createEl("div", "tactical-area-surface");
  surface.hidden = true;
  grid.appendChild(surface);

  const card = createEl("div", "tactical-area-card");
  card.hidden = true;
  const list = createEl("div", "tactical-area-list");

  let active = null;
  let selectedAreaId = null;
  let activePointerId = null;
  let gesture = null;
  let hitsBox = null;
  let cardAreaId = null;

  const trigger = createBtn("Área de efeito", () => {
    onOpen?.();
    const initialShape = state.pieces.length ? "cone" : "circle";
    selectedAreaId = null;
    active = createArea(initialShape, {
      pieces: state.pieces,
      selectedId: state.selectedId,
      board: { width: scene.width, height: scene.height },
      color: nextAreaColor([...getSharedAreas(), ...state.areas])
    });
    update();
  });

  function buildHitsBox(area) {
    const box = createEl("div", "tactical-area-hits");
    const hits = getPiecesInArea(area, state.pieces, scene);
    box.appendChild(createEl("strong", null, `Na área: ${hits.length}`));
    for (const [side, label] of [["ally", "Aliados"], ["enemy", "Inimigos"]]) {
      const group = hits.filter((p) => p.side === side);
      if (group.length) {
        const row = createEl("div");
        row.appendChild(createEl("em", null, `${label} `));
        row.appendChild(document.createTextNode(group.map(formatPieceName).join(", ")));
        box.appendChild(row);
      }
    }
    return box;
  }

  function updatePieceHighlights() {
    const shown = active || state.areas.find((a) => a.id === selectedAreaId) || null;
    const hitIds = new Set(shown ? getPiecesInArea(shown, state.pieces, scene).map((p) => p.id) : []);
    for (const token of pieceLayer.querySelectorAll("[data-piece-id]")) {
      token.classList.toggle("is-in-area", hitIds.has(token.dataset.pieceId));
    }
  }

  function drawLayer() {
    areaLayer.replaceChildren();
    drawSharedAreas();
    for (const area of state.areas) {
      if (active && area.id === active.id) continue;
      drawAreaCells(areaLayer, area, area.id === selectedAreaId, scene, state.pieces, (clickedId) => {
        selectedAreaId = selectedAreaId === clickedId ? null : clickedId;
        state.selectPiece(null);
        update();
      });
    }
    if (active) {
      drawAreaCells(areaLayer, active, true, scene, state.pieces, null);
      if (isDirected(active)) {
        const base = getAreaBase(active, state.pieces);
        if (base && base.width > 1) {
          const [ox, oy] = getAreaOrigin(active, state.pieces);
          const handle = createEl("span", "tactical-area-handle");
          handle.style.left = `${((ox + 0.5) / scene.width) * 100}%`;
          handle.style.top = `${((oy + 0.5) / scene.height) * 100}%`;
          areaLayer.appendChild(handle);
        }
      } else if (active.shape === "circle") {
        const center = createEl("span", "tactical-area-center");
        center.style.left = `${(active.x / scene.width) * 100}%`;
        center.style.top = `${(active.y / scene.height) * 100}%`;
        areaLayer.appendChild(center);
      }
    }
  }

  function updateGestureVisuals() {
    drawLayer();
    updatePieceHighlights();
    if (active && hitsBox && hitsBox.parentElement === card) {
      refreshHits(active);
    }
  }

  function refreshHits(area) {
    const nextHits = buildHitsBox(area);
    hitsBox.replaceWith(nextHits);
    hitsBox = nextHits;
  }

  function drawCard() {
    const shown = active || state.areas.find((a) => a.id === selectedAreaId) || null;
    // Com o cartão da mesma área aberto, só a lista muda: recriar os botões perderia o toque e o foco do nome.
    if (shown && !active && cardAreaId === shown.id) {
      refreshHits(shown);
      return;
    }
    card.replaceChildren();
    hitsBox = null;
    cardAreaId = shown && !active ? shown.id : null;
    const wasHidden = card.hidden;
    card.hidden = !shown;
    const addContainer = card.closest(".tactical-add-piece");
    if (addContainer) addContainer.classList.toggle("has-area-card", Boolean(shown));
    if (card.hidden !== wasHidden) card.dispatchEvent(new Event("tactical-area-card-change"));
    if (!shown) return;

    if (active) {
      const shapesRow = createEl("div", "tactical-area-shapes");
      for (const key of SHAPE_ORDER) {
        const spec = AREA_SHAPES[key];
        const isCurrent = key === active.shape;
        const btn = createBtn(spec.label, () => {
          active = changeShape(active, key);
          // A emanação segue a peça viva; o cone e a linha ainda podem sair da posição anterior.
          const needsOwner = key === "emanation"
            ? !state.pieces.some((p) => p.id === active.ownerId)
            : AREA_SHAPES[key].usesOwner && !getAreaBase(active, state.pieces);
          if (needsOwner && state.pieces.length) {
            active = changeOwner(active, state.pieces.find((p) => p.side === "ally") ?? state.pieces[0]);
          }
          update();
        }, `tactical-area-chip${isCurrent ? " is-active" : ""}`);
        btn.setAttribute("aria-pressed", String(isCurrent));
        if (spec.usesOwner && state.pieces.length === 0) btn.disabled = true;
        shapesRow.appendChild(btn);
      }

      const row = createEl("div", "tactical-area-row");
      const sizeSelect = createEl("select");
      sizeSelect.setAttribute("aria-label", "Tamanho");
      const isRadius = active.shape === "circle" || active.shape === "emanation";
      for (const m of AREA_SHAPES[active.shape].sizes) {
        const opt = createEl("option", null, `${isRadius ? "Raio " : ""}${formatMeters(m)}`);
        opt.value = String(m);
        sizeSelect.appendChild(opt);
      }
      sizeSelect.value = String(active.size);
      sizeSelect.addEventListener("change", () => {
        active = { ...active, size: Number(sizeSelect.value) };
        update();
      });
      row.appendChild(sizeSelect);

      if (AREA_SHAPES[active.shape].usesOwner) {
        const originSelect = createEl("select");
        originSelect.setAttribute("aria-label", "Origem");
        originSelect.dataset.choice = "list";
        const hasOwner = state.pieces.some((p) => p.id === active.ownerId);
        if (!hasOwner) {
          const missingOpt = createEl("option", null, "De: posição anterior");
          missingOpt.value = "";
          originSelect.appendChild(missingOpt);
        }
        for (const p of state.pieces) {
          const opt = createEl("option", null, `De: ${formatPieceName(p)}`);
          opt.value = p.id;
          originSelect.appendChild(opt);
        }
        originSelect.value = hasOwner ? active.ownerId : "";
        originSelect.addEventListener("change", () => {
          const piece = state.pieces.find((p) => p.id === originSelect.value);
          if (!piece) return;
          active = changeOwner(active, piece);
          active = aimArea(
            active,
            piece,
            piece.x + piece.width / 2 + active.vector[0] * 99,
            piece.y + piece.height / 2 + active.vector[1] * 99
          );
          update();
        });
        row.appendChild(originSelect);
      }

      const base = getAreaBase(active, state.pieces);
      const hintText = HINTS[active.shape] + (isDirected(active) && base && base.width > 1 ? " Arraste o ponto branco para mudar de onde sai." : "");
      const hint = createEl("small", "tactical-area-hint", hintText);

      const colors = createColorPicker(active, (color) => {
        active = { ...active, color };
        drawLayer();
      });

      hitsBox = buildHitsBox(active);

      const actions = createEl("div", "tactical-area-actions");
      if (isDirected(active)) {
        actions.appendChild(createBtn("Girar", () => {
          active = rotateArea(active, getAreaBase(active, state.pieces));
          update();
        }));
      }
      actions.appendChild(createBtn("Fixar", () => {
        const toSave = active;
        active = null;
        selectedAreaId = null;
        state.saveArea(toSave);
        update();
        trigger.focus();
      }, "extended-action is-compact is-primary"));
      actions.appendChild(createBtn("Cancelar", () => {
        close();
        trigger.focus();
      }));

      card.append(shapesRow, row, colors, hint, hitsBox, actions);
      return;
    }

    const title = createEl("div", "tactical-area-title");
    const nameInput = createEl("input");
    nameInput.type = "text";
    nameInput.maxLength = 40;
    nameInput.value = shown.name || "";
    nameInput.placeholder = getAreaLabel({ ...shown, name: "" });
    nameInput.setAttribute("aria-label", "Nome da área");
    nameInput.addEventListener("input", () => {
      state.renameArea(shown.id, nameInput.value);
    });
    title.append(nameInput);
    const colors = createColorPicker(shown, (color) => state.recolorArea(shown.id, color));

    hitsBox = buildHitsBox(shown);

    const actions = createEl("div", "tactical-area-actions");
    actions.appendChild(createBtn("Mover", () => {
      const area = state.areas.find((a) => a.id === shown.id);
      const owner = area.ownerId ? state.pieces.find((p) => p.id === area.ownerId) : null;
      active = isDirected(area) && owner ? { ...area, anchor: null } : { ...area };
      selectedAreaId = null;
      update();
    }));
    actions.appendChild(createBtn("Remover área", () => {
      const id = shown.id;
      selectedAreaId = null;
      state.removeArea(id);
      update();
    }));
    actions.appendChild(createBtn("Voltar", () => {
      close();
    }));

    card.append(title, colors, hitsBox, actions);
  }

  function drawList() {
    list.replaceChildren();
    list.hidden = state.areas.length + getSharedAreas().length === 0;
    for (const area of getSharedAreas()) {
      const item = createEl("span", "tactical-area-shared");
      item.append(createSwatch(area), document.createTextNode(area.label));
      list.appendChild(item);
    }
    for (const area of state.areas) {
      const hits = getPiecesInArea(area, state.pieces, scene);
      const isSelected = area.id === selectedAreaId;
      const btn = createBtn("", () => {
        selectedAreaId = isSelected ? null : area.id;
        state.selectPiece(null);
        update();
      }, `tactical-area-chip${isSelected ? " is-active" : ""}`);
      btn.append(createSwatch(area), document.createTextNode(`${getAreaLabel(area)} · ${hits.length}`));
      list.appendChild(btn);
    }
  }

  function update() {
    if (selectedAreaId && !state.areas.some((a) => a.id === selectedAreaId)) {
      selectedAreaId = null;
    }
    if (active && AREA_SHAPES[active.shape]?.usesOwner && !getAreaBase(active, state.pieces)) {
      if (state.pieces.length) {
        active = changeOwner(active, state.pieces[0]);
      } else {
        active = null;
      }
    }
    surface.hidden = !active;
    pieceLayer.inert = Boolean(active);
    drawLayer();
    drawCard();
    drawList();
    updatePieceHighlights();
  }

  function gridCoords(event) {
    const rect = areaLayer.getBoundingClientRect();
    return [
      ((event.clientX - rect.left) / rect.width) * scene.width,
      ((event.clientY - rect.top) / rect.height) * scene.height
    ];
  }

  surface.addEventListener("pointerdown", (event) => {
    if (!active || activePointerId !== null || !event.isPrimary) return;
    activePointerId = event.pointerId;
    surface.setPointerCapture(event.pointerId);
    const [gx, gy] = gridCoords(event);
    gesture = { startX: gx, startY: gy, ox: active.x, oy: active.y, moved: false, slide: false };

    if (isDirected(active)) {
      const base = getAreaBase(active, state.pieces);
      if (base && base.width > 1) {
        const [ox, oy] = getAreaOrigin(active, state.pieces);
        const cellPx = grid.clientWidth / scene.width || 1;
        const halfTouch = Math.max(0.6, 22 / cellPx);
        gesture.slide = Math.max(Math.abs(gx - (ox + 0.5)), Math.abs(gy - (oy + 0.5))) <= halfTouch;
      }
      if (!gesture.slide && base) {
        active = aimArea(active, base, gx, gy);
        updateGestureVisuals();
      }
    }
  });

  surface.addEventListener("pointermove", (event) => {
    if (!gesture || event.pointerId !== activePointerId || !active) return;
    const [gx, gy] = gridCoords(event);
    if (Math.hypot(gx - gesture.startX, gy - gesture.startY) > 0.4) gesture.moved = true;

    if (isDirected(active)) {
      const base = getAreaBase(active, state.pieces);
      if (gesture.slide) {
        if (gesture.moved && base) active = slideAreaOrigin(active, base, gx, gy);
      } else if (base) {
        active = aimArea(active, base, gx, gy);
      }
    } else if (gesture.moved && active.shape !== "emanation") {
      active = {
        ...active,
        x: clamp(gesture.ox + Math.round(gx - gesture.startX), 0, scene.width),
        y: clamp(gesture.oy + Math.round(gy - gesture.startY), 0, scene.height)
      };
    }
    updateGestureVisuals();
  });

  surface.addEventListener("pointerup", (event) => {
    if (!gesture || event.pointerId !== activePointerId) return;
    const [gx, gy] = gridCoords(event);
    const moved = gesture.moved;
    gesture = null;
    activePointerId = null;
    if (moved || !active) return;

    if (active.shape === "circle") {
      active = {
        ...active,
        x: clamp(Math.round(gx), 0, scene.width),
        y: clamp(Math.round(gy), 0, scene.height)
      };
      updateGestureVisuals();
    } else if (active.shape === "square") {
      const odd = Math.round(active.size / 1.5) % 2;
      active = {
        ...active,
        x: clamp(odd ? Math.floor(gx) : Math.round(gx), 0, scene.width),
        y: clamp(odd ? Math.floor(gy) : Math.round(gy), 0, scene.height)
      };
      updateGestureVisuals();
    } else if (active.shape === "emanation") {
      const piece = state.pieces.find((p) => gx >= p.x && gx < p.x + p.width && gy >= p.y && gy < p.y + p.height);
      if (piece) {
        active = changeOwner(active, piece);
        update();
      }
    }
  });

  surface.addEventListener("pointercancel", (event) => {
    if (event.pointerId !== activePointerId) return;
    gesture = null;
    activePointerId = null;
  });

  function close() {
    active = null;
    selectedAreaId = null;
    update();
  }

  return { trigger, card, list, update, close };
}

function drawAreaCells(container, area, isActive, scene, pieces, onSelect) {
  const select = onSelect && area.id ? () => onSelect(area.id) : null;
  drawCells(container, getAreaCells(area, pieces, scene), getColor(area), scene, isActive, select);
}

function drawCells(container, cells, color, scene, isActive = false, onSelect = null) {
  const set = new Set(cells);
  const widthPct = 100 / scene.width;
  const heightPct = 100 / scene.height;

  for (const index of cells) {
    const x = index % scene.width;
    const y = Math.floor(index / scene.width);
    const cell = createEl("span", `tactical-area-cell${isActive ? " is-active" : ""}`);
    cell.style.left = `${x * widthPct}%`;
    cell.style.top = `${y * heightPct}%`;
    cell.style.width = `${widthPct}%`;
    cell.style.height = `${heightPct}%`;
    cell.style.setProperty("--area-color", color);

    if (y === 0 || !set.has((y - 1) * scene.width + x)) cell.style.borderTop = "2px solid var(--area-color)";
    if (x === scene.width - 1 || !set.has(y * scene.width + (x + 1))) cell.style.borderRight = "2px solid var(--area-color)";
    if (y === scene.height - 1 || !set.has((y + 1) * scene.width + x)) cell.style.borderBottom = "2px solid var(--area-color)";
    if (x === 0 || !set.has(y * scene.width + (x - 1))) cell.style.borderLeft = "2px solid var(--area-color)";

    if (onSelect) {
      cell.style.pointerEvents = "auto";
      cell.style.cursor = "pointer";
      cell.addEventListener("click", onSelect);
    }
    container.appendChild(cell);
  }
}
