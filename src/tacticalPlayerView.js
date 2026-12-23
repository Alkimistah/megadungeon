import { createActionButton, createElement } from "./dom.js";
import { keepScreenOn } from "./screenWake.js";

// Celular, em pé ou deitado. Tablet, computador e TV mostram o mapa inteiro.
const PHONE = "(max-width: 700px), (max-height: 540px)";
const RULER = 22;
const COMFORTABLE_CELL = 46;
const MAX_CELL = 96;
const PAN_START = 6;
const MINI_WIDTH = 112;
const MINI_MARGIN = 20;

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

/** Deslocamento de um eixo: o conteúdo que cabe com a folga fica no centro; o resto só sobra até `slack` no começo. */
export function clampOffset(offset, content, viewport, slack = 0) {
  return content + slack <= viewport ? (viewport - content) / 2 : clamp(offset, viewport - content, slack);
}

/** Quadrado que faz o mapa caber inteiro e quadrado com que ele abre, nunca menor que o primeiro. */
export function getCellSizes({ width, height }, stage) {
  const fit = Math.max(1, Math.min((stage.width - RULER) / width, (stage.height - RULER) / height));
  return { fit, start: Math.max(fit, COMFORTABLE_CELL) };
}

function drawMiniMap(canvas, frame, scene) {
  const scale = canvas.width / scene.width;
  const context = canvas.getContext("2d");
  const colors = new Map();
  context.clearRect(0, 0, canvas.width, canvas.height);
  frame.querySelectorAll(".tactical-grid > .tactical-cell").forEach((cell, index) => {
    if (!colors.has(cell.className)) colors.set(cell.className, getComputedStyle(cell).backgroundColor);
    context.fillStyle = colors.get(cell.className);
    context.fillRect((index % scene.width) * scale, Math.floor(index / scene.width) * scale, scale + 0.5, scale + 0.5);
  });
  frame.querySelectorAll(".tactical-fog-cell").forEach((cell, index) => {
    if (cell.hidden) return;
    context.fillStyle = cell.classList.contains("is-explored") ? "rgb(10 8 16 / 0.45)" : "rgb(10 8 16 / 0.85)";
    context.fillRect((index % scene.width) * scale, Math.floor(index / scene.width) * scale, scale + 0.5, scale + 0.5);
  });
  for (const token of frame.querySelectorAll(".tactical-piece[data-piece-id]")) {
    const read = (name) => Number(token.style.getPropertyValue(name));
    context.fillStyle = token.dataset.side === "enemy" ? "#ff5a4f" : "#5fd0ff";
    context.strokeStyle = "#0b0a08";
    context.lineWidth = scale * 0.2;
    context.beginPath();
    context.arc((read("--piece-x") + read("--piece-width") / 2) * scale, (read("--piece-y") + read("--piece-height") / 2) * scale,
      Math.max(read("--piece-width") * 0.6, 0.6) * scale, 0, Math.PI * 2);
    context.fill();
    context.stroke();
  }
}

/**
 * Mapa dos jogadores no celular: abre aproximado no grupo, um dedo arrasta, dois mudam o zoom, e as ferramentas
 * ficam embaixo. Em telas maiores não muda nada. Devolve `{ destroy, getWindow }`.
 */
export function setupPlayerView({ overlay, panel, content, mapColumn, board, environmentPanel, scene, state, pointerButtons = [], onLayout }) {
  const letScreenSleep = keepScreenOn();
  const { grid: frame, addControl, areaTool, moveTool, aimTool, marksTool } = board;
  const media = window.matchMedia(PHONE);
  const stage = createElement("div", "tactical-stage");
  const mini = createElement("div", "tactical-mini-map");
  const canvas = createElement("canvas");
  const viewport = createElement("i");
  canvas.width = MINI_WIDTH * 2;
  canvas.height = Math.round(canvas.width * scene.height / scene.width);
  mini.setAttribute("aria-hidden", "true");
  mini.append(canvas, viewport);

  let compact = false;
  let view = null; // { cell, x, y }
  let sizes = null;
  let stageBox = { width: 0, height: 0 };
  let miniTimer = 0;
  const pointers = new Map();
  let gesture = null;
  let suppressClick = false;

  const fitButton = createActionButton("Ver tudo", "extended-action is-compact", () => {
    if (isWhole()) focusParty();
    else setView({ cell: sizes.fit, x: 0, y: 0 });
  });
  const infoButton = createActionButton("Terreno", "extended-action is-compact", () => setInfoOpen(!overlay.classList.contains("is-info-open")));
  infoButton.setAttribute("aria-expanded", "false");

  const isWhole = () => view.cell <= sizes.fit * 1.02;

  function setInfoOpen(open) {
    overlay.classList.toggle("is-info-open", open);
    infoButton.setAttribute("aria-expanded", String(open));
  }

  function setView({ cell, x, y }) {
    const next = clamp(cell, sizes.fit, Math.max(MAX_CELL, sizes.fit));
    const width = next * scene.width + RULER;
    const height = next * scene.height + RULER;
    // A folga em cima deixa puxar para fora do mapinha o canto que ele cobre.
    const slack = next > sizes.fit * 1.02 ? canvas.height / 2 + MINI_MARGIN : 0;
    view = { cell: next, x: clampOffset(x, width, stageBox.width), y: clampOffset(y, height, stageBox.height, slack) };
    frame.style.setProperty("--player-board-width", `${width}px`);
    frame.style.transform = `translate(${view.x}px, ${view.y}px)`;
    const whole = isWhole();
    mini.hidden = whole;
    fitButton.textContent = whole ? "Aproximar" : "Ver tudo";
    const scale = MINI_WIDTH / (next * scene.width);
    const left = Math.max(0, -view.x - RULER) * scale;
    const top = Math.max(0, -view.y - RULER) * scale;
    viewport.style.left = `${left}px`;
    viewport.style.top = `${top}px`;
    viewport.style.width = `${Math.min(MINI_WIDTH - left, stageBox.width * scale)}px`;
    viewport.style.height = `${Math.min(canvas.height / 2 - top, stageBox.height * scale)}px`;
  }

  /** Põe o ponto do mapa, em quadrados, no meio da janela. */
  function centerOn(column, row, cell) {
    setView({ cell, x: stageBox.width / 2 - RULER - column * cell, y: stageBox.height / 2 - RULER - row * cell });
  }

  function focusParty() {
    const allies = state?.pieces.filter(({ side }) => side === "ally") ?? [];
    const middle = (axis, size) => allies.length
      ? allies.reduce((sum, piece) => sum + piece[axis] + piece[size] / 2, 0) / allies.length
      : scene[size] / 2;
    centerOn(middle("x", "width"), middle("y", "height"), sizes.start);
  }

  function zoomAt(cell, clientX, clientY, from = view) {
    const box = stage.getBoundingClientRect();
    const px = clientX - box.left;
    const py = clientY - box.top;
    const next = clamp(cell, sizes.fit, Math.max(MAX_CELL, sizes.fit));
    const ratio = next / from.cell;
    setView({ cell: next, x: px - RULER - (px - RULER - from.x) * ratio, y: py - RULER - (py - RULER - from.y) * ratio });
  }

  function refreshMini() {
    clearTimeout(miniTimer);
    miniTimer = setTimeout(() => {
      if (compact) drawMiniMap(canvas, frame, scene);
    }, 60);
  }

  const resize = new ResizeObserver(() => {
    if (!compact) return;
    const before = stageBox;
    stageBox = { width: stage.clientWidth, height: stage.clientHeight };
    if (!stageBox.width || !stageBox.height) return;
    const wasWhole = view && isWhole();
    sizes = getCellSizes(scene, stageBox);
    if (!view) focusParty();
    else if (wasWhole) setView({ cell: sizes.fit, x: 0, y: 0 });
    // Abrir um cartão ou virar o aparelho mantém no meio o que estava no meio.
    else setView({ cell: view.cell, x: view.x + (stageBox.width - before.width) / 2, y: view.y + (stageBox.height - before.height) / 2 });
  });

  // Um dedo numa peça que o jogador move ou no desenho da área não arrasta o mapa.
  function isPan(target) {
    if (target.closest(".tactical-area-surface, .tactical-pointer-surface")) return false;
    const token = target.closest("button.tactical-piece");
    const piece = token && state?.pieces.find(({ id }) => id === token.dataset.pieceId);
    return !piece || !(state.canMove?.(piece) ?? true);
  }

  function startPinch() {
    // O segundo dedo desfaz o que o primeiro tinha começado: arrastar peça ou desenhar área.
    for (const [pointerId, { target }] of pointers) {
      target.dispatchEvent(new PointerEvent("pointercancel", { pointerId, bubbles: true }));
    }
    const [a, b] = [...pointers.values()];
    gesture = {
      kind: "pinch", from: view,
      distance: Math.hypot(a.x - b.x, a.y - b.y) || 1, x: (a.x + b.x) / 2, y: (a.y + b.y) / 2
    };
    suppressClick = true;
  }

  function onDown(event) {
    if (!compact || (event.pointerType === "mouse" && event.button !== 0)) return;
    if (pointers.size === 0) suppressClick = false;
    if (pointers.size >= 2) return;
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY, target: event.target });
    if (pointers.size === 2) startPinch();
    else if (isPan(event.target)) gesture = { kind: "tap", x: event.clientX, y: event.clientY, from: view, id: event.pointerId };
  }

  function onMove(event) {
    const pointer = pointers.get(event.pointerId);
    if (!pointer) return;
    pointer.x = event.clientX;
    pointer.y = event.clientY;
    if (gesture?.kind === "pinch" && pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      const x = (a.x + b.x) / 2;
      const y = (a.y + b.y) / 2;
      const moved = { ...gesture.from, x: gesture.from.x + x - gesture.x, y: gesture.from.y + y - gesture.y };
      zoomAt(gesture.from.cell * Math.hypot(a.x - b.x, a.y - b.y) / gesture.distance, x, y, moved);
      return;
    }
    if (gesture?.id !== event.pointerId) return;
    const dx = event.clientX - gesture.x;
    const dy = event.clientY - gesture.y;
    if (gesture.kind === "tap") {
      if (Math.hypot(dx, dy) < PAN_START) return;
      gesture.kind = "pan";
      suppressClick = true;
      // Só agora: capturar no toque tiraria o clique das peças e da ferramenta Mover.
      stage.setPointerCapture(event.pointerId);
    }
    setView({ cell: view.cell, x: gesture.from.x + dx, y: gesture.from.y + dy });
  }

  function onUp(event) {
    // O cancelamento que o segundo dedo provoca não conta: os dois continuam na tela.
    if (!event.isTrusted || !pointers.delete(event.pointerId)) return;
    if (gesture?.kind === "pinch" || gesture?.id === event.pointerId) gesture = null;
  }

  stage.addEventListener("pointerdown", onDown);
  stage.addEventListener("pointermove", onMove);
  for (const type of ["pointerup", "pointercancel"]) stage.addEventListener(type, onUp);
  stage.addEventListener("click", (event) => {
    if (!suppressClick) return;
    suppressClick = false;
    event.stopPropagation();
    event.preventDefault();
  }, true);
  stage.addEventListener("wheel", (event) => {
    if (!compact) return;
    event.preventDefault();
    zoomAt(view.cell * Math.exp(-event.deltaY / 400), event.clientX, event.clientY);
  }, { passive: false });

  function jump(event) {
    const box = canvas.getBoundingClientRect();
    centerOn((event.clientX - box.left) / box.width * scene.width, (event.clientY - box.top) / box.height * scene.height, view.cell);
  }
  mini.addEventListener("pointerdown", (event) => {
    event.stopPropagation();
    mini.setPointerCapture(event.pointerId);
    jump(event);
  });
  mini.addEventListener("pointermove", (event) => {
    event.stopPropagation();
    if (mini.hasPointerCapture(event.pointerId)) jump(event);
  });

  const triggers = [[areaTool?.trigger, "Área"], [moveTool?.trigger, "Mover"], [aimTool?.trigger, "Mirar"], [marksTool?.trigger, "Condições"]].filter(([button]) => button);
  // No celular, o Apontar também desce: ao lado do Fechar, um toque errado tiraria o jogador da sala.
  const pointerHome = pointerButtons[0]?.parentElement;
  const pointerNext = pointerButtons.at(-1)?.nextSibling;
  const homes = [addControl, board.legend].filter(Boolean).map((node) => ({ node, parent: node.parentElement }));

  function layout() {
    if (compact === media.matches) return;
    compact = media.matches;
    overlay.classList.toggle("is-phone-map", compact);
    setInfoOpen(false);
    if (compact) {
      stage.append(frame, mini);
      mapColumn.prepend(stage);
      if (addControl) {
        panel.appendChild(addControl);
        board.buttons.append(fitButton, infoButton, ...pointerButtons);
      }
      for (const [button, label] of triggers) {
        button.setAttribute("aria-label", button.textContent);
        button.dataset.fullLabel = button.textContent;
        button.textContent = label;
      }
      (environmentPanel ?? content).appendChild(board.legend);
      resize.observe(stage);
      refreshMini();
    } else {
      resize.disconnect();
      view = null;
      frame.style.transform = "";
      frame.style.removeProperty("--player-board-width");
      stage.replaceWith(frame);
      for (const button of pointerButtons) pointerHome.insertBefore(button, pointerNext);
      fitButton.remove();
      infoButton.remove();
      for (const { node, parent } of homes) parent.appendChild(node);
      for (const [button] of triggers) {
        button.textContent = button.dataset.fullLabel;
        button.removeAttribute("aria-label");
      }
    }
    onLayout(compact);
  }

  media.addEventListener("change", layout);
  layout();
  const unsubscribe = state?.subscribe(refreshMini);

  return {
    /** Parte do mapa à vista, em quadrados, e como levar a vista a um ponto. Null quando o mapa não tem zoom. */
    getWindow() {
      if (!compact || !view) return null;
      const left = (-view.x - RULER) / view.cell;
      const top = (-view.y - RULER) / view.cell;
      return {
        node: stage, cell: view.cell, left, top,
        right: left + stageBox.width / view.cell, bottom: top + stageBox.height / view.cell,
        center: (column, row) => centerOn(column, row, view.cell)
      };
    },
    destroy() {
      media.removeEventListener("change", layout);
      resize.disconnect();
      unsubscribe?.();
      clearTimeout(miniTimer);
      letScreenSleep();
    }
  };
}
