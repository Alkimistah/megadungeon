import { createActionButton, createElement, createSvgElement } from "./dom.js";
import { describeAim, getAim } from "./tacticalAim.js";
import { formatPieceName } from "./tacticalAreaTool.js";

const distance = (a, b) => Math.hypot(a.x + a.width / 2 - b.x - b.width / 2, a.y + a.height / 2 - b.y - b.height / 2);

/**
 * Mirar: toque escolhe o alvo (do outro lado) ou troca quem ataca (do mesmo lado). As peças continuam soltas para o arraste,
 * e a conta acompanha. `getContext` devolve `{ theme, mist, isUnseen }` do momento.
 */
export function createTacticalAimTool({ grid, scene, state, getContext, interactive = false, onOpen }) {
  if (!interactive) return null;

  const layer = createSvgElement("svg", {
    class: "tactical-aim-layer", viewBox: `0 0 ${scene.width} ${scene.height}`, preserveAspectRatio: "none", "aria-hidden": "true"
  });
  grid.appendChild(layer);

  const card = createElement("div", "tactical-aim-card");
  card.hidden = true;
  const title = createElement("strong", "tactical-aim-title");
  const results = createElement("dl", "tactical-aim-results");
  results.setAttribute("aria-live", "polite");
  const actions = createElement("div", "tactical-aim-actions");
  card.append(title, results, createElement("p", "tactical-move-hint", "Toque numa peça para trocar o alvo ou quem ataca."), actions);

  let attackerId = null;
  let targetId = null;
  let dragged = null;

  function setCardOpen(open) {
    if (card.hidden === !open) return;
    card.hidden = !open;
    card.closest(".tactical-add-piece")?.classList.toggle("has-aim-card", open);
    card.dispatchEvent(new Event("tactical-area-card-change"));
  }

  function close() {
    attackerId = null;
    targetId = null;
    dragged = null;
    layer.replaceChildren();
    setCardOpen(false);
  }

  const canOpen = () => new Set(state.pieces.map(({ side }) => side)).size > 1;

  function open() {
    if (!canOpen()) return;
    onOpen?.();
    attackerId = state.selectedId;
    targetId = null;
    setCardOpen(true);
    update();
  }

  const trigger = createActionButton("Mirar", "extended-action is-compact tactical-aim-trigger", open);
  actions.append(
    createActionButton("Trocar os dois", "extended-action is-compact", () => {
      [attackerId, targetId] = [targetId, attackerId];
      update();
    }),
    createActionButton("Fechar", "extended-action is-compact", () => {
      close();
      trigger.focus();
    })
  );

  /** Toque numa peça. Devolve se a ferramenta usou o toque. */
  function pick(id) {
    if (card.hidden) return false;
    const piece = state.pieces.find((item) => item.id === id);
    const attacker = state.pieces.find((item) => item.id === attackerId);
    if (!piece || !attacker) return false;
    if (piece.side === attacker.side) attackerId = id;
    else targetId = id;
    update();
    return true;
  }

  function drawRing(piece, kind) {
    return createSvgElement("rect", {
      class: `tactical-aim-ring is-${kind}`, x: piece.x + 0.04, y: piece.y + 0.04, width: piece.width - 0.08, height: piece.height - 0.08, rx: 0.08
    });
  }

  function drawLine({ from, to, cover }) {
    const [x1, y1] = from;
    const [x2, y2] = to;
    if (!cover) return [createSvgElement("line", { class: "tactical-aim-casing", x1, y1, x2, y2 }), createSvgElement("line", { class: "tactical-aim-line", x1, y1, x2, y2 })];
    const [cx, cy] = [x1 + (x2 - x1) * cover.at, y1 + (y2 - y1) * cover.at];
    return [
      createSvgElement("line", { class: "tactical-aim-casing", x1, y1, x2, y2 }),
      createSvgElement("line", { class: "tactical-aim-line", x1, y1, x2: cx, y2: cy }),
      createSvgElement("line", { class: "tactical-aim-line is-covered", x1: cx, y1: cy, x2, y2 }),
      createSvgElement("circle", { class: `tactical-aim-cover is-${cover.kind}`, cx, cy, r: 0.13 })
    ];
  }

  function update() {
    trigger.disabled = !canOpen();
    if (card.hidden) return;
    const pieces = dragged ? state.pieces.map((piece) => (piece.id === dragged.id ? { ...piece, ...dragged } : piece)) : state.pieces;
    if (trigger.disabled) {
      close();
      return;
    }
    // Quem saiu do mapa, ou da vista dos jogadores, dá lugar ao mais perto.
    const attacker = pieces.find(({ id }) => id === attackerId)
      ?? pieces.find(({ id, side }) => side === "ally" && id !== targetId) ?? pieces[0];
    const rivals = pieces.filter(({ side }) => side !== attacker.side);
    const target = rivals.find(({ id }) => id === targetId)
      ?? rivals.reduce((best, piece) => (distance(piece, attacker) < distance(best, attacker) ? piece : best));
    attackerId = attacker.id;
    targetId = target.id;

    const aim = getAim(attacker, target, pieces, scene, getContext());
    layer.replaceChildren(drawRing(attacker, "attacker"), drawRing(target, "target"), ...drawLine(aim));
    title.textContent = `${formatPieceName(attacker)} mira em ${formatPieceName(target)}`;
    const getName = (id) => formatPieceName(pieces.find((piece) => piece.id === id));
    results.replaceChildren(...describeAim(aim, getName).map(({ label, value, detail }) => {
      const row = createElement("div");
      row.append(createElement("dt", null, label), createElement("dd", "tactical-aim-value", value), createElement("dd", "tactical-aim-detail", detail));
      return row;
    }));
  }

  return {
    trigger, card, update, close, pick,
    /** Lugar da peça durante o arraste; null quando ele acaba. */
    preview(place) {
      if (dragged?.id === place?.id && dragged?.x === place?.x && dragged?.y === place?.y) return;
      dragged = place;
      if (!card.hidden) update();
    }
  };
}
