import { createActionButton, createElement, createSvgElement } from "./dom.js";
import { createMeepleSvg } from "./meeples.js";
import { createPointStore, describePoints, getEdgeArrow, getPointerStyle, POINT_TIME, SEND_EVERY } from "./tacticalPointer.js";

const STORAGE_KEY = "mega-dungeon-pointer-character";
const SELF = "self";
const FADE = 500;
// O dedo parado também mantém o ponto aceso nos outros aparelhos.
const KEEP_EVERY = POINT_TIME / 3;
// Quadrado, em pixels, em que o ponto e o nome têm o tamanho normal. Em quadrado menor, eles não encolhem junto.
const FULL_SIZE_CELL = 36;
const ARROW_MARGIN = 28;

function readCharacter() {
  try {
    return localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

function saveCharacter(character) {
  try {
    localStorage.setItem(STORAGE_KEY, character);
  } catch {
    // Sem armazenamento, a escolha vale até fechar o mapa.
  }
}

function askCharacter(characters, onChoose) {
  const dialog = createElement("dialog", "tactical-share-dialog");
  const panel = createElement("div", "tactical-share-panel");
  const title = createElement("h2", null, "Quem é você?");
  title.id = "tacticalPointerTitle";
  dialog.setAttribute("aria-labelledby", title.id);
  const list = createElement("div", "tactical-pointer-characters");
  for (const character of characters) {
    const button = createActionButton("", "extended-action is-compact", () => {
      dialog.close();
      onChoose(character);
    });
    button.append(createMeepleSvg(character), getPointerStyle(character).name);
    list.appendChild(button);
  }
  const footer = createElement("div", "tactical-share-footer");
  footer.appendChild(createActionButton("Cancelar", "extended-action is-compact", () => dialog.close()));
  panel.append(title, createElement("p", "tactical-share-meta", "Seu ponto aparece para todos com a cor e o nome do personagem."), list, footer);
  dialog.appendChild(panel);
  dialog.addEventListener("close", () => dialog.remove());
  document.body.appendChild(dialog);
  dialog.showModal();
}

/**
 * Ponteiro do mapa ao vivo. `channel` é a ligação com a sala: `{ isOn, send, subscribe }`. `isMaster` dispensa a
 * escolha do personagem. `getWindow` devolve a parte do mapa à vista no celular, ou null. `onLabel` recebe quem aponta e onde.
 */
export function createTacticalPointer({ grid, scene, state, channel, isMaster, getWindow, onOpen, onLabel }) {
  const store = createPointStore(scene);
  const layer = createSvgElement("svg", {
    class: "tactical-pointer-layer", viewBox: `0 0 ${scene.width} ${scene.height}`, preserveAspectRatio: "none", "aria-hidden": "true"
  });
  const surface = createElement("div", "tactical-pointer-surface");
  surface.hidden = true;
  grid.append(layer, surface);

  const marks = new Map(); // por aparelho: { node, trail, dot, body, label }
  const arrows = new Map();
  let character = isMaster ? "gm" : readCharacter();
  let held = null; // { id, x, y, sentAt, timer }
  let keepTimer = 0;
  let frame = 0;
  let label = "";

  const getCharacters = () => [...new Set(state.pieces.flatMap((piece) => (piece.kind === "party" && piece.character ? [piece.character] : [])))];

  function transmit(phase) {
    clearTimeout(held.timer);
    held.timer = 0;
    held.sentAt = performance.now();
    channel.send({ x: held.x, y: held.y, phase, ...(isMaster || !character ? {} : { who: character }) });
  }

  function place(event, phase) {
    const box = surface.getBoundingClientRect();
    const limit = (value, max) => Math.max(0, Math.min(max, value));
    held.x = limit((event.clientX - box.left) / box.width * scene.width, scene.width);
    held.y = limit((event.clientY - box.top) / box.height * scene.height, scene.height);
    show(phase);
  }

  function show(phase) {
    store.put({ from: SELF, who: character, x: held.x, y: held.y, phase }, performance.now());
    frame ||= requestAnimationFrame(draw);
  }

  function release(phase) {
    if (!held) return;
    clearInterval(keepTimer);
    show(phase);
    transmit(phase);
    held = null;
  }

  surface.addEventListener("pointerdown", (event) => {
    if (held || event.button !== 0) return;
    held = { id: event.pointerId };
    surface.setPointerCapture(event.pointerId);
    place(event, "start");
    transmit("start");
    keepTimer = setInterval(() => {
      show("move");
      transmit("move");
    }, KEEP_EVERY);
  });
  surface.addEventListener("pointermove", (event) => {
    if (held?.id !== event.pointerId) return;
    place(event, "move");
    held.timer ||= setTimeout(() => transmit("move"), Math.max(0, held.sentAt + SEND_EVERY - performance.now()));
  });
  surface.addEventListener("pointerup", (event) => {
    if (held?.id === event.pointerId) release("end");
  });
  // O segundo dedo muda o zoom: o ponto que o primeiro acendeu não valia.
  surface.addEventListener("pointercancel", (event) => {
    if (held?.id === event.pointerId) release("off");
  });

  function createMark(point) {
    const { name, color } = getPointerStyle(point.who);
    const node = createSvgElement("g", { class: `tactical-pointer${point.from === SELF ? "" : " is-remote"}`, "data-who": point.who ?? "" });
    const trail = createSvgElement("polyline", { class: "tactical-pointer-trail", stroke: color });
    const dot = createSvgElement("g", { class: "tactical-pointer-dot" });
    const body = createSvgElement("g");
    const text = createSvgElement("text", { class: "tactical-pointer-name", fill: point.who === "preto" ? "#fff" : color }, name);
    body.append(
      createSvgElement("circle", { class: "tactical-pointer-pulse", r: 0.75, stroke: color }),
      createSvgElement("circle", { class: "tactical-pointer-core", r: 0.24, fill: color, stroke: point.who === "preto" ? "#fff" : "#120c0a" }),
      text
    );
    dot.appendChild(body);
    node.append(trail, dot);
    layer.appendChild(node);
    return { node, trail, dot, body, text, who: point.who };
  }

  function drawMark(point, now, window) {
    let mark = marks.get(point.from);
    if (mark && mark.who !== point.who) {
      mark.node.remove();
      mark = null;
    }
    if (!mark) {
      mark = createMark(point);
      marks.set(point.from, mark);
    }
    const scale = Math.max(1, FULL_SIZE_CELL * scene.width / (layer.clientWidth || 1));
    const isLeft = point.x > Math.min(scene.width, window?.right ?? scene.width) - 2.2 * scale;
    const isBelow = point.y < Math.max(0, window?.top ?? 0) + 0.9 * scale;
    mark.trail.setAttribute("points", point.trail.map(({ x, y }) => `${x},${y}`).join(" "));
    mark.dot.style.transform = `translate(${point.x}px, ${point.y}px)`;
    mark.body.setAttribute("transform", `scale(${scale})`);
    mark.text.setAttribute("x", isLeft ? -0.4 : 0.4);
    mark.text.setAttribute("y", isBelow ? 0.65 : -0.35);
    mark.text.setAttribute("text-anchor", isLeft ? "end" : "start");
    mark.node.style.opacity = Math.min(1, (point.until - now) / FADE);
  }

  function drawArrow(point, window) {
    const margin = window ? ARROW_MARGIN / window.cell : 0;
    const spot = window && point.from !== SELF ? getEdgeArrow(point, window, margin) : null;
    let arrow = arrows.get(point.from);
    if (!spot) {
      arrow?.remove();
      arrows.delete(point.from);
      return;
    }
    const { name, color } = getPointerStyle(point.who);
    if (!arrow) {
      arrow = createActionButton("", "tactical-pointer-arrow", () => getWindow()?.center(Number(arrow.dataset.x), Number(arrow.dataset.y)));
      arrow.innerHTML = '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';
      // Tocar na seta não arrasta o mapa.
      arrow.addEventListener("pointerdown", (event) => event.stopPropagation());
      arrows.set(point.from, arrow);
    }
    if (arrow.parentElement !== window.node) window.node.appendChild(arrow);
    arrow.setAttribute("aria-label", `Ir até onde ${name} aponta`);
    arrow.style.background = color;
    arrow.style.color = point.who === "preto" ? "#fff" : "#120c0a";
    Object.assign(arrow.dataset, { x: point.x, y: point.y });
    arrow.style.left = `${spot.x * 100}%`;
    arrow.style.top = `${spot.y * 100}%`;
    arrow.firstElementChild.style.transform = `rotate(${spot.angle}rad)`;
  }

  function draw() {
    const now = performance.now();
    const points = store.list(now);
    const window = getWindow?.() ?? null;
    const known = new Set(points.map(({ from }) => from));
    for (const nodes of [marks, arrows]) {
      for (const [from, item] of nodes) {
        if (known.has(from)) continue;
        (item.node ?? item).remove();
        nodes.delete(from);
      }
    }
    for (const point of points) {
      drawMark(point, now, window);
      drawArrow(point, window);
    }
    const next = describePoints(points.filter(({ from }) => from !== SELF), scene);
    if (next !== label) {
      label = next;
      onLabel(label);
    }
    frame = points.length ? requestAnimationFrame(draw) : 0;
  }

  function setOpen(open) {
    if (open === !surface.hidden) return;
    if (!open) release("end");
    surface.hidden = !open;
    update();
    if (open) onOpen?.();
  }

  function chooseCharacter(onDone) {
    askCharacter(getCharacters(), (chosen) => {
      character = chosen;
      saveCharacter(chosen);
      update();
      onDone?.();
    });
  }

  const trigger = createActionButton("Apontar", "extended-action is-compact tactical-pointer-trigger", () => {
    if (!surface.hidden) {
      setOpen(false);
      return;
    }
    const characters = isMaster ? [] : getCharacters();
    if (characters.length && !characters.includes(character)) chooseCharacter(() => setOpen(true));
    else setOpen(true);
  });
  const who = isMaster ? null : createActionButton("", "extended-action is-compact tactical-pointer-who", () => chooseCharacter());

  function update() {
    trigger.hidden = !channel.isOn();
    if (trigger.hidden) setOpen(false);
    const open = !surface.hidden;
    trigger.setAttribute("aria-pressed", String(open));
    if (!who) return;
    who.hidden = !open || !getCharacters().includes(character);
    if (who.hidden || who.dataset.character === character) return;
    who.dataset.character = character;
    who.title = `Você aponta como ${getPointerStyle(character).name}. Toque para trocar.`;
    who.setAttribute("aria-label", who.title);
    who.replaceChildren(createMeepleSvg(character));
  }

  const unsubscribe = channel.subscribe((point) => {
    if (!channel.isOn()) return;
    store.put(point, performance.now());
    frame ||= requestAnimationFrame(draw);
  });
  update();

  return {
    buttons: [who, trigger].filter(Boolean),
    update,
    close: () => setOpen(false),
    destroy() {
      setOpen(false);
      unsubscribe();
      cancelAnimationFrame(frame);
    }
  };
}
