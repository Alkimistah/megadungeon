import { createActionButton, createElement, createSvgElement } from "./dom.js";
import { formatPieceName } from "./tacticalAreaTool.js";
import { MARKS, describeSources, getAllMarks } from "./tacticalMarks.js";

const ROOM = 2; // símbolos que cabem numa peça de um quadrado
const DOTS = "M4 8h.1M8 8h.1M12 8h.1";

function createMarkIcon(id) {
  const { icon } = MARKS[id];
  const svg = createSvgElement("svg", {
    viewBox: "0 0 16 16", fill: "none", stroke: "currentColor", "stroke-width": icon ? 1.7 : 2.6,
    "stroke-linecap": "round", "stroke-linejoin": "round", "aria-hidden": "true"
  });
  svg.appendChild(createSvgElement("path", { d: icon ?? DOTS }));
  return svg;
}

/** Símbolos na peça: só as marcas do mestre, sem as que vêm junto. Sem espaço, o resto vira "+2". */
export function drawMarks(token, piece) {
  const marks = piece.marks ?? [];
  const key = `${piece.width}:${marks.join()}`;
  if ((token.dataset.marks ?? `${piece.width}:`) === key) return;
  token.dataset.marks = key;
  token.classList.toggle("is-down", marks.includes("caido") || marks.includes("inconsciente"));
  token.querySelector(".tactical-marks")?.remove();
  if (!marks.length) return;
  const room = piece.width > 1 ? piece.width * 2 : ROOM;
  const shown = marks.length > room ? marks.slice(0, room - 1) : marks;
  const layer = createElement("span", "tactical-marks");
  for (const id of shown) {
    const badge = createElement("span", "tactical-mark");
    badge.appendChild(createMarkIcon(id));
    layer.appendChild(badge);
  }
  if (marks.length > shown.length) layer.appendChild(createElement("span", "tactical-mark is-more", `+${marks.length - shown.length}`));
  token.appendChild(layer);
}

/** Nomes das marcas, para o título e o leitor de tela. */
export const describeMarks = ({ marks = [] }) => marks.map((id) => MARKS[id].name.toLocaleLowerCase("pt-BR")).join(", ");

/** Marcas da peça escolhida no mapa. `canEdit` é da tela do mestre; os jogadores só leem. */
export function createTacticalMarksTool({ state, interactive = false, canEdit = false, onOpen }) {
  if (!interactive) return null;

  const card = createElement("div", "tactical-marks-card");
  card.hidden = true;
  const title = createElement("strong", "tactical-aim-title");
  const effects = createElement("ul", "tactical-marks-effects");
  effects.setAttribute("aria-live", "polite");
  const hint = createElement("p", "tactical-move-hint");
  const editor = createElement("div", "tactical-marks-editor");
  const actions = createElement("div", "tactical-aim-actions");
  card.append(title, effects, hint, editor, actions);

  const getPiece = () => state.pieces.find(({ id }) => id === state.selectedId);
  const buttons = new Map();

  function toggle(id) {
    const piece = getPiece();
    if (!piece) return;
    const marks = piece.marks ?? [];
    state.setPieceMarks(piece.id, marks.includes(id) ? marks.filter((mark) => mark !== id) : [...marks, id]);
  }

  function createChoices(ids) {
    const list = createElement("div", "tactical-marks-choices");
    for (const id of ids) {
      const button = createActionButton("", "extended-action is-compact", () => toggle(id));
      button.append(createMarkIcon(id), MARKS[id].name);
      buttons.set(id, button);
      list.appendChild(button);
    }
    return list;
  }

  const clearButton = createActionButton("Tirar todas", "extended-action is-compact", () => state.setPieceMarks(state.selectedId, []));
  if (canEdit) {
    const ids = Object.keys(MARKS);
    const more = createElement("details");
    more.append(createElement("summary", null, "Outras condições"), createChoices(ids.filter((id) => !MARKS[id].icon)));
    editor.append(createChoices(ids.filter((id) => MARKS[id].icon)), more);
    actions.appendChild(clearButton);
  }

  function setCardOpen(open) {
    if (card.hidden === !open) return;
    card.hidden = !open;
    card.closest(".tactical-add-piece")?.classList.toggle("has-marks-card", open);
    card.dispatchEvent(new Event("tactical-area-card-change"));
  }

  const trigger = createActionButton("Condições", "extended-action is-compact tactical-marks-trigger", () => {
    onOpen?.();
    setCardOpen(true);
    update();
  });
  actions.appendChild(createActionButton("Fechar", "extended-action is-compact", () => {
    setCardOpen(false);
    trigger.focus();
  }));

  function update() {
    if (card.hidden) return;
    const piece = getPiece();
    const all = piece ? getAllMarks(piece) : new Set();
    title.textContent = piece ? formatPieceName(piece) : "Condições";
    hint.textContent = !piece ? "Toque numa peça para ver as condições dela." : "Sem condições.";
    hint.hidden = all.size > 0;
    effects.replaceChildren(...[...all].map((id) => {
      const source = describeSources(piece, id);
      const item = createElement("li");
      item.append(createElement("strong", null, MARKS[id].name), `${source && ` (${source})`}: ${MARKS[id].text}`);
      return item;
    }));
    editor.hidden = !piece;
    clearButton.hidden = !piece?.marks?.length;
    for (const [id, button] of buttons) {
      const source = piece ? describeSources(piece, id) : "";
      button.setAttribute("aria-pressed", String(all.has(id)));
      // A que vem junto sai com a principal.
      button.disabled = Boolean(source);
      button.title = source && `Vem junto, ${source}`;
    }
  }

  return { trigger, card, update, close: () => setCardOpen(false) };
}
