import { createActionButton, createElement } from "./dom.js";

// Todo `select` do app ganha o desenho do sistema: até quatro opções curtas, botões lado a lado; mais que isso,
// lista com busca. O `select` original continua na página, invisível: é ele que guarda o valor, avisa a mudança e
// atende o teclado e o leitor de tela. Por isso as telas criam e leem `select` como sempre.

const MAX_SEGMENTS = 4;
const MAX_SEGMENT_TEXT = 24;
const SEARCH_FROM = 8;
const EDGE = 12;

export const foldText = (text) => String(text ?? "").normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

/** `text` partido em [antes, achado, depois], sem ligar para acento nem caixa; null se não achou. */
export function findMatch(text, query) {
  const wanted = foldText(query.trim());
  if (!wanted) return [text, "", ""];
  // Letra a letra: tirar o acento muda o comprimento do texto decomposto.
  const letters = [...text];
  const folded = letters.map(foldText);
  const start = folded.join("").indexOf(wanted);
  if (start < 0) return null;
  let from = 0;
  let size = 0;
  while (size + folded[from].length <= start) size += folded[from++].length;
  let to = from;
  while (size < start + wanted.length) size += folded[to++].length;
  return [letters.slice(0, from).join(""), letters.slice(from, to).join(""), letters.slice(to).join("")];
}

/** `data-choice` no `select` decide quando o número de opções varia no uso: "list" ou "buttons". */
export function usesButtons(texts, choice) {
  if (choice) return choice === "buttons";
  return texts.length > 1 && texts.length <= MAX_SEGMENTS && texts.every((text) => text.length <= MAX_SEGMENT_TEXT);
}

export function stepNumber(value, direction, { min, max, step = 1 }) {
  const current = Number.isFinite(value) ? value : (min ?? 0) - (direction > 0 ? step : 0);
  return Math.min(max ?? Infinity, Math.max(min ?? -Infinity, current + direction * step));
}

const views = new WeakMap();
let openList = null;
// O toque no próprio campo que fecha a lista não pode também abri-la de novo.
let dismissed = null;

const textOf = (option) => option.textContent.trim();

function labelOf(select) {
  const label = select.getAttribute("aria-label") ?? [...(select.labels?.[0]?.childNodes ?? [])]
    .filter((node) => node !== select && !node.classList?.contains("choice")).map((node) => node.textContent).join(" ");
  return label.trim().replace(/:$/, "");
}

function choose(select, index) {
  const option = select.options[index];
  if (!option || option.disabled || select.matches(":disabled")) return;
  const changed = select.selectedIndex !== index;
  select.selectedIndex = index;
  if (!changed) return;
  select.dispatchEvent(new Event("input", { bubbles: true }));
  select.dispatchEvent(new Event("change", { bubbles: true }));
}

/** Lista com busca, na camada do topo da janela em que o `select` está. */
function openChoiceList(select, anchor) {
  openList?.close();
  const label = labelOf(select);
  const panel = createElement("div", "choice-panel");
  const search = createElement("input", "choice-search");
  const list = createElement("div", "choice-list");
  const id = `choice-list-${Math.random().toString(36).slice(2)}`;
  const hasSearch = select.options.length >= SEARCH_FROM;
  let items = [];
  let active = -1;

  list.id = id;
  list.tabIndex = -1;
  list.setAttribute("role", "listbox");
  if (label) list.setAttribute("aria-label", label);
  search.type = "text";
  search.placeholder = "Buscar";
  search.autocomplete = "off";
  search.spellcheck = false;
  search.setAttribute("role", "combobox");
  search.setAttribute("aria-label", label ? `Buscar em ${label}` : "Buscar na lista");
  search.setAttribute("aria-controls", id);
  search.setAttribute("aria-expanded", "true");
  search.setAttribute("aria-autocomplete", "list");
  if (hasSearch) panel.appendChild(search);
  panel.appendChild(list);

  function setActive(next, scroll = true) {
    items[active]?.node.classList.remove("is-active");
    active = next;
    const item = items[active];
    for (const holder of [search, list]) {
      if (item) holder.setAttribute("aria-activedescendant", item.node.id);
      else holder.removeAttribute("aria-activedescendant");
    }
    item?.node.classList.add("is-active");
    if (scroll) item?.node.scrollIntoView({ block: "nearest" });
  }

  function draw() {
    const query = search.value;
    items = [];
    list.replaceChildren();
    let group = null;
    [...select.options].forEach((option, index) => {
      if (option.hidden) return;
      const parts = findMatch(textOf(option), query);
      if (!parts) return;
      const parent = option.parentElement.localName === "optgroup" ? option.parentElement : null;
      if (parent && parent !== group) list.appendChild(createElement("div", "choice-group", parent.label));
      group = parent;
      const node = createElement("div", "choice-item");
      node.id = `${id}-${index}`;
      node.setAttribute("role", "option");
      node.setAttribute("aria-selected", String(index === select.selectedIndex));
      if (option.disabled) node.setAttribute("aria-disabled", "true");
      node.append(parts[0], createElement("mark", null, parts[1]), parts[2]);
      node.addEventListener("click", () => pick(index));
      list.appendChild(node);
      items.push({ node, index });
    });
    if (!items.length) list.appendChild(createElement("p", "choice-empty", "Nada com esse nome."));
    setActive(query ? Math.min(0, items.length - 1) : items.findIndex(({ index }) => index === select.selectedIndex));
  }

  function pick(index) {
    if (select.options[index].disabled) return;
    close();
    choose(select, index);
  }

  function place() {
    const box = anchor.getBoundingClientRect();
    if (!anchor.isConnected || !box.width) {
      close({ focus: false });
      return;
    }
    // Com o teclado do celular aberto, só a parte de cima da tela fica à vista.
    const view = window.visualViewport;
    const height = view?.height ?? window.innerHeight;
    const top = view?.offsetTop ?? 0;
    const width = document.documentElement.clientWidth;
    const below = top + height - box.bottom - EDGE;
    const above = box.top - top - EDGE;
    const goesUp = below < 260 && above > below;
    const isNarrow = width < 600;
    const room = Math.max(160, goesUp ? above : below);
    // Num celular sem espaço dos dois lados, a lista ocupa a parte visível da tela.
    const fills = isNarrow && room < 300;
    panel.style.minWidth = `${Math.min(isNarrow ? width - EDGE * 2 : Math.max(box.width, 200), width - EDGE * 2)}px`;
    panel.style.maxWidth = `${Math.min(460, width - EDGE * 2)}px`;
    panel.style.maxHeight = `${Math.min(420, fills ? height - EDGE * 2 : room - 6)}px`;
    panel.style.left = `${Math.max(EDGE, Math.min(box.left, width - EDGE - panel.offsetWidth))}px`;
    if (fills) panel.style.top = `${top + EDGE}px`;
    else panel.style.top = `${goesUp ? box.top - 6 - panel.offsetHeight : box.bottom + 6}px`;
  }

  function onOutside(event) {
    if (panel.contains(event.target)) return;
    if (anchor.contains(event.target)) {
      dismissed = select;
      setTimeout(() => { dismissed = null; }, 500);
    }
    close({ focus: false });
  }

  function onScroll(event) {
    if (!panel.contains(event.target)) place();
  }

  function onKeyDown(event) {
    event.stopPropagation();
    const move = { ArrowDown: 1, ArrowUp: -1, PageDown: 8, PageUp: -8 }[event.key];
    if (move) {
      event.preventDefault();
      if (items.length) setActive(Math.max(0, Math.min(items.length - 1, active + move)));
    } else if (event.key === "Enter") {
      event.preventDefault();
      if (items[active]) pick(items[active].index);
    } else if (event.key === "Escape") {
      event.preventDefault();
      close();
    } else if (event.key === "Tab") close();
    else if (event.target !== search && hasSearch && event.key.length === 1 && !event.ctrlKey && !event.metaKey) search.focus();
  }

  function close({ focus = true } = {}) {
    if (openList?.panel !== panel) return;
    openList = null;
    anchor.classList.remove("is-open");
    document.removeEventListener("pointerdown", onOutside, true);
    document.removeEventListener("scroll", onScroll, true);
    window.removeEventListener("resize", place);
    window.visualViewport?.removeEventListener("resize", place);
    panel.remove();
    if (focus && select.isConnected) select.focus({ preventScroll: true });
  }

  search.addEventListener("input", draw);
  panel.addEventListener("keydown", onKeyDown);
  // A lista fica dentro da janela: fora dela, o `dialog` a deixaria inerte. O toque nela não é da janela.
  for (const type of ["click", "input", "change"]) panel.addEventListener(type, (event) => event.stopPropagation());
  (select.closest("dialog") ?? document.body).appendChild(panel);
  if (panel.showPopover) {
    panel.popover = "manual";
    panel.showPopover();
  }
  openList = { panel, select, close };
  anchor.classList.add("is-open");
  draw();
  place();
  setActive(active);
  document.addEventListener("pointerdown", onOutside, true);
  document.addEventListener("scroll", onScroll, true);
  window.addEventListener("resize", place);
  window.visualViewport?.addEventListener("resize", place);
  // No toque, o teclado só sobe quando a pessoa toca na busca.
  const usesSearch = hasSearch && window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  (usesSearch ? search : list).focus({ preventScroll: true });
}

function createChoiceView(select) {
  const view = createElement("span", "choice");
  view.setAttribute("aria-hidden", "true");
  let signature = "";

  function draw() {
    const options = [...select.options];
    const isButtons = usesButtons(options.map(textOf), select.dataset.choice);
    const next = JSON.stringify([isButtons, options.map((option) => [textOf(option), option.disabled, option.hidden])]);
    if (next !== signature) {
      signature = next;
      view.classList.toggle("is-buttons", isButtons);
      view.replaceChildren(...(isButtons ? options.map((option, index) => {
        const item = createElement("span", "choice-option", textOf(option));
        item.dataset.index = String(index);
        item.hidden = option.hidden;
        item.classList.toggle("is-disabled", option.disabled);
        return item;
      }) : [createElement("span", "choice-value")]));
    }
    if (isButtons) {
      [...view.children].forEach((item, index) => item.classList.toggle("is-on", index === select.selectedIndex));
    } else view.firstChild.textContent = select.selectedIndex < 0 ? "" : textOf(options[select.selectedIndex]);
    view.hidden = select.hidden;
    view.classList.toggle("is-disabled", select.matches(":disabled"));
    view.classList.toggle("is-invalid", select.getAttribute("aria-invalid") === "true");
  }

  function activate(target) {
    if (select.matches(":disabled")) return;
    if (!view.classList.contains("is-buttons")) openChoiceList(select, view);
    else if (target?.dataset.index) choose(select, Number(target.dataset.index));
  }

  // O foco fica no `select`: o desenho é só para o olho e o dedo.
  view.addEventListener("mousedown", (event) => event.preventDefault());
  view.addEventListener("click", (event) => {
    event.preventDefault();
    event.stopPropagation();
    if (dismissed === select) {
      dismissed = null;
      return;
    }
    if (!select.matches(":disabled")) select.focus({ preventScroll: true });
    activate(event.target.closest("[data-index]"));
  });
  // Um toque de verdade no `select` (leitor de tela, por exemplo) abre a lista do aparelho, que também serve.
  select.addEventListener("keydown", (event) => {
    if (event.ctrlKey || event.metaKey) return;
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];
    if (view.classList.contains("is-buttons")) {
      if (!step) return;
      event.preventDefault();
      let index = select.selectedIndex + step;
      while (select.options[index]?.disabled) index += step;
      choose(select, index);
    } else if (event.key === " " || event.key === "Enter" || event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      activate();
    }
  });
  select.addEventListener("input", draw);
  select.addEventListener("change", draw);
  select.form?.addEventListener("reset", () => setTimeout(draw));

  // `select.value = x` no código não avisa ninguém.
  for (const name of ["value", "selectedIndex"]) {
    const native = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, name);
    Object.defineProperty(select, name, {
      configurable: true,
      enumerable: true,
      get() { return native.get.call(this); },
      set(value) {
        native.set.call(this, value);
        draw();
      }
    });
  }
  new MutationObserver(draw).observe(select, {
    childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ["disabled", "hidden", "aria-invalid", "label"]
  });
  draw();
  return { node: view, draw };
}

function enhanceSelect(select) {
  if (select.multiple || select.size > 1 || !select.parentElement) return;
  if (!views.has(select)) {
    views.set(select, createChoiceView(select));
    select.classList.add("choice-native");
  }
  const { node, draw } = views.get(select);
  if (select.nextSibling !== node) select.after(node);
  // Ancorado no próprio campo, o `select` invisível não cria rolagem na janela.
  if (getComputedStyle(select.parentElement).position === "static") select.parentElement.classList.add("choice-anchor");
  draw();
}

/** `data-stepper` num campo de número põe os botões de menos e mais. O campo continua digitável. */
function enhanceStepper(input) {
  if (input.parentElement?.classList.contains("stepper") || !input.parentElement) return;
  const box = createElement("span", "stepper");
  const read = (name) => (input[name] === "" ? undefined : Number(input[name]));
  const bump = (direction) => {
    const next = stepNumber(input.valueAsNumber, direction, { min: read("min"), max: read("max"), step: read("step") || 1 });
    if (String(next) === input.value) return;
    input.value = String(next);
    input.dispatchEvent(new Event("input", { bubbles: true }));
    input.dispatchEvent(new Event("change", { bubbles: true }));
  };
  const button = (text, direction) => {
    const node = createActionButton(text, "stepper-button", () => bump(direction));
    // O campo de número já aumenta e diminui pelo teclado e pelo leitor de tela.
    node.tabIndex = -1;
    node.setAttribute("aria-hidden", "true");
    return node;
  };
  input.replaceWith(box);
  box.append(button("−", -1), input, button("+", 1));
  // O rótulo em volta mandaria o toque no botão para o campo e abriria o teclado.
  box.addEventListener("click", (event) => { if (event.target !== input) event.preventDefault(); });
}

const forEachMatch = (node, selector, action) => {
  if (node.matches(selector)) action(node);
  node.querySelectorAll(selector).forEach(action);
};

/** Vale para o que já está na página e para tudo o que as telas criarem depois. */
export function setupControls(root = document.documentElement) {
  const enhance = (node) => {
    forEachMatch(node, "select", enhanceSelect);
    forEachMatch(node, "input[data-stepper]", enhanceStepper);
  };
  enhance(root);
  new MutationObserver((records) => {
    for (const { addedNodes, removedNodes } of records) {
      for (const node of removedNodes) {
        const view = views.get(node)?.node;
        if (view && !node.isConnected) view.remove();
      }
      for (const node of addedNodes) if (node.nodeType === Node.ELEMENT_NODE && node.isConnected) enhance(node);
    }
    // A tela foi refeita com a lista aberta: ela não serve mais.
    if (openList && !openList.select.isConnected) openList.close({ focus: false });
  }).observe(root, { childList: true, subtree: true });
}
