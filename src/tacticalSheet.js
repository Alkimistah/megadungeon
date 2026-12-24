import { createCreatureLook } from "./creatureLooks.js";
import { damageTypeCatalog, getDamageType } from "./damageTypes.js";
import { createActionButton, createElement, createSvgElement } from "./dom.js";
import { formatPieceName } from "./tacticalAreaTool.js";

const MAX_DIGITS = 4;

/** Barra de PV, só na tela do mestre, e o X de quem caiu, que os jogadores também veem. */
export function drawHealth(token, piece, health) {
  token.classList.toggle("is-fallen", Boolean(piece.down));
  const cross = token.querySelector(".tactical-fallen-mark");
  if (piece.down && !cross) {
    const svg = createSvgElement("svg", { class: "tactical-fallen-mark", viewBox: "0 0 10 10", "aria-hidden": "true" });
    svg.append(...["is-edge", ""].map((name) => createSvgElement("path", { class: name, d: "M2 2l6 6M8 2l-6 6" })));
    token.appendChild(svg);
  } else if (!piece.down) cross?.remove();

  let bar = token.querySelector(".tactical-piece-health");
  if (!health || piece.down) {
    bar?.remove();
    return;
  }
  if (!bar) {
    bar = createElement("span", "tactical-piece-health");
    bar.appendChild(createElement("i"));
    token.appendChild(bar);
  }
  bar.firstChild.style.width = `${health.current / health.max * 100}%`;
}

/** ", 92 de 130 PV" ou ", caiu", para o leitor de tela. */
export const describeHealth = (piece, health) =>
  (health ? `, ${health.current} de ${health.max} PV` : "") + (piece.down ? ", caiu" : "");

function createParagraph(label, text) {
  const line = createElement("p", "tactical-sheet-line");
  line.append(createElement("strong", null, `${label}:`), ` ${text}`);
  return line;
}

/**
 * Ficha rápida do inimigo escolhido, no lugar do menu do painel. Lê e lança os PV por `state.health`. O teclado é próprio
 * para o do tablet não cobrir o mapa; `press` recebe também as teclas de um teclado de verdade.
 */
export function createTacticalSheet(state) {
  const { health } = state;
  const panel = createElement("section", "tactical-sheet");
  panel.setAttribute("aria-label", "Ficha da criatura");
  panel.tabIndex = -1;
  const heading = createElement("div", "tactical-sheet-heading");
  const name = createElement("h3");
  const challenge = createElement("span");
  heading.append(name, challenge);
  const hint = createElement("p", "tactical-move-hint");

  const meter = createElement("div", "tactical-sheet-health");
  const meterBar = createElement("i");
  const meterText = createElement("b");
  meter.append(meterBar, meterText);

  function createSelect(label, className) {
    const select = createElement("select", className);
    select.setAttribute("aria-label", label);
    return select;
  }
  const setOptions = (select, options) => select.replaceChildren(...options.map(([value, text]) => {
    const option = createElement("option", null, text);
    option.value = value;
    return option;
  }));
  const target = createSelect("Alvo do dano");
  target.dataset.choice = "list";
  const type = createSelect("Tipo de dano");
  const value = createElement("output", "tactical-sheet-value");
  value.setAttribute("aria-label", "Valor");
  const amountRow = createElement("div", "tactical-sheet-amount");
  const typeField = createElement("div");
  typeField.appendChild(type);
  const targetField = createElement("div", "tactical-sheet-target");
  targetField.appendChild(target);
  amountRow.append(targetField, typeField, value);

  const pad = createElement("div", "tactical-sheet-pad");
  pad.setAttribute("role", "group");
  pad.setAttribute("aria-label", "Teclado do valor");
  for (const digit of [1, 2, 3, 4, 5, 6, 7, 8, 9, 0]) pad.appendChild(createActionButton(String(digit), "", () => press(String(digit))));
  const message = createElement("p", "tactical-sheet-message");
  message.setAttribute("role", "status");

  const damage = createActionButton("Dano", "is-primary", () => launch("damage"));
  const half = createActionButton("Metade", "", () => launch("half"));
  const heal = createActionButton("Curar", "", () => launch("heal"));
  const clear = createActionButton("Limpar", "", () => { amount = ""; update(); });
  const magic = createActionButton("Mágico", "", () => { magical = !magical; update(); });
  const undo = createActionButton("Desfazer", "", () => {
    const [pieceId, ...others] = health.undo();
    amount = "";
    if (pieceId && !others.length && pieceId !== shownId && state.pieces.some(({ id }) => id === pieceId)) state.selectPiece(pieceId);
    say("Último lançamento de PV desfeito.");
  });
  undo.setAttribute("aria-label", "Desfazer o último lançamento de PV");
  const actions = createElement("div", "tactical-sheet-actions");
  actions.append(damage, half, heal, clear, magic, undo);
  const launcher = createElement("div", "tactical-sheet-launcher");
  launcher.append(amountRow, pad, message, actions);

  const stats = createElement("dl", "tactical-sheet-stats");
  const lines = createElement("div", "tactical-sheet-lines");
  const description = createElement("div", "tactical-sheet-lines");
  const more = createElement("details", "tactical-sheet-abilities");
  const abilities = createElement("div", "tactical-sheet-lines");
  more.append(createElement("summary", null, "Habilidades"), abilities);
  const body = createElement("div", "tactical-sheet-body");
  body.append(meter, launcher, stats, lines, description, more);
  const loot = createActionButton("Loot", "tactical-sheet-loot", () => health.openLoot());
  panel.append(heading, hint, body, loot);

  let shownId = null;
  let shownText = "";
  let amount = "";
  let magical = false;
  let result = "";
  let hasTargets = null;

  function say(text) {
    result = text;
    update();
  }

  const getLaunch = () => ({ amount: Number(amount), typeId: type.value, magical, target: target.value });

  function launch(mode) {
    const piece = state.pieces.find(({ id }) => id === shownId);
    if (!piece || !Number(amount)) return;
    const { reasons } = health.preview(shownId, getLaunch());
    const change = health.apply(shownId, mode, getLaunch());
    if (change === null) return;
    amount = "";
    const why = mode !== "heal" && reasons.length ? ` (${reasons.join(", ")})` : "";
    if (!change) say(`Os PV não mudaram${why}.`);
    else if (change > 0) say(`Recuperou ${change} PV${why}.`);
    else say(health.getHealth(shownId).current ? `Perdeu ${-change} PV${why}.` : `${piece.name} caiu.`);
  }

  /** Tecla de um teclado de verdade. Devolve se ela serviu. */
  function press(key) {
    if (!shownId || launcher.hidden) return false;
    if (key === "Backspace") amount = amount.slice(0, -1);
    else if (/^\d$/.test(key)) amount = String(Number((amount + key).slice(0, MAX_DIGITS)) || "");
    else return false;
    result = "";
    update();
    return true;
  }

  for (const select of [type, target]) select.addEventListener("change", update);

  function describeLaunch() {
    if (!Number(amount)) return result || "Digite o valor.";
    if (type.value === "" && target.options.length) return "Escolha o tipo de dano.";
    const { full, half: halved, reasons, review } = health.preview(shownId, getLaunch());
    const show = (points) => (points < 0 ? `cura ${-points}` : String(points));
    return `Dano ${show(full)} · metade ${show(halved)}${reasons.length ? ` (${reasons.join(", ")})` : ""}${review ? " · confira a ficha" : ""}`;
  }

  /** Só o que mudou é refeito: o foco e a rolagem da ficha ficam onde estavam. */
  function update() {
    const piece = state.pieces.find(({ id }) => id === state.selectedId);
    const sheet = piece ? health.getSheet(piece.id) : null;
    if (piece?.id !== shownId) {
      amount = "";
      result = "";
      panel.scrollTop = 0;
    }
    shownId = piece?.id ?? null;
    name.textContent = piece ? formatPieceName(piece) : "Ficha";
    challenge.textContent = sheet?.challenge ? `ND ${sheet.challenge}` : "";
    body.hidden = !sheet;
    hint.hidden = Boolean(sheet);
    if (!sheet) {
      hint.textContent = !piece ? "Toque num inimigo para ver a ficha dele."
        : piece.kind === "party" ? "Personagem do grupo não tem ficha no app. Toque num inimigo."
          : "Esta peça não veio do encontro e não tem ficha. Toque num inimigo.";
      return;
    }

    const { current, max } = sheet.health ?? {};
    meterText.textContent = sheet.health ? `${current} / ${max} PV` : `PV: ${sheet.hitPointsText || "—"}`;
    meterBar.style.width = sheet.health ? `${current / max * 100}%` : "0";
    launcher.hidden = !health.canEdit || !sheet.health;

    const isChimera = sheet.targets.length > 0;
    if (hasTargets !== isChimera) {
      const typeId = type.value;
      setOptions(type, [["", isChimera ? "Tipo de dano" : "Sem tipo"], ...damageTypeCatalog.map(({ id, label }) => [id, label])]);
      type.value = getDamageType(typeId)?.id ?? "";
      setOptions(target, isChimera ? [["body", "Corpo"], ...sheet.targets] : []);
      hasTargets = isChimera;
    }
    targetField.hidden = !isChimera;
    amountRow.classList.toggle("has-target", isChimera);

    value.textContent = amount || "0";
    message.textContent = describeLaunch();
    const canDamage = Number(amount) > 0 && (!isChimera || type.value !== "");
    damage.disabled = half.disabled = !canDamage;
    heal.disabled = !Number(amount);
    clear.disabled = !amount;
    magic.hidden = isChimera;
    magic.disabled = !type.value;
    magic.setAttribute("aria-pressed", String(magical && Boolean(type.value)));
    undo.disabled = !health.canUndo;
    // Botão que se apaga ao ser tocado perderia o foco, e com ele o lugar de quem usa teclado.
    if (document.activeElement?.disabled && panel.contains(document.activeElement)) panel.focus({ preventScroll: true });

    const text = JSON.stringify([shownId, sheet.stats, sheet.lines, sheet.abilities, sheet.description]);
    if (text === shownText) return;
    shownText = text;
    stats.replaceChildren(...sheet.stats.map(([label, number]) => {
      const cell = createElement("div");
      cell.append(createElement("dt", null, label), createElement("dd", null, String(number)));
      return cell;
    }));
    lines.replaceChildren(...sheet.lines.map(([label, line]) => createParagraph(label, line)));
    abilities.replaceChildren(...sheet.abilities.map(([label, line]) => createParagraph(label, line)));
    more.hidden = !sheet.abilities.length;
    description.replaceChildren(...createCreatureLook(sheet.description));
    description.hidden = !sheet.description;
  }

  return { panel, update, press };
}
