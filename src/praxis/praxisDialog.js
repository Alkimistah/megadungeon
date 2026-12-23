// Guia da cidade de Práxis: o mapa fica sempre à vista e o painel ao lado mostra o que foi tocado.
// Os rumores não aparecem aqui: só a busca do Tempo entre aventuras os revela.
import "./praxis.css";
import { PRAXIS_OVERVIEW, PRAXIS_AREAS } from "./praxisCity.js";
import { BUILDINGS, CITY_OUTLINE, DISTRICTS, MAP_SIZE, frameMap } from "./praxisMap.js";
import { assetUrl } from "../assetUrl.js";
import { getCrystalValueTable, CRYSTAL_COLORS } from "../economy/crystalValues.js";
import { createActionButton, createElement as el, createSvgElement as svg } from "../dom.js";
import { formatTs } from "../format.js";

const MAP_SRC = "/assets/praxis/praxis-mapa.webp";
const AREA_OF_PLACE = new Map(PRAXIS_AREAS.flatMap((area) => area.places.map((place) => [place.id, area])));
const resizeObservers = new WeakMap();

const challengeLabel = (challenge) => (challenge === 0.25 ? "1/4" : challenge === 0.5 ? "1/2" : String(challenge));

function buildTable(className, headers, rows) {
  const table = el("table", className);
  const head = el("tr");
  for (const label of headers) head.append(el("th", "", label));
  table.append(head);
  for (const cells of rows) {
    const tr = el("tr");
    for (const cell of cells) tr.append(el("td", "", cell));
    table.append(tr);
  }
  return table;
}

function buildFold(summary, content) {
  const fold = el("details", "praxis-fold");
  fold.append(el("summary", "", summary), content);
  return fold;
}

function buildList(items) {
  const list = el("ul");
  for (const item of items) list.append(el("li", "", item));
  return list;
}

function buildCrystalTable() {
  const colors = Object.values(CRYSTAL_COLORS);
  return buildTable("praxis-table praxis-crystal-table", ["ND", ...colors.map((color) => color.label)],
    getCrystalValueTable().map(({ challenge, value }) =>
      [challengeLabel(challenge), ...colors.map((color) => formatTs(value * color.multiplier))]));
}

function buildAbout() {
  const body = el("div", "praxis-panel-body");
  body.append(el("h3", "", "Sobre a cidade"));
  for (const text of [...PRAXIS_OVERVIEW.description, PRAXIS_OVERVIEW.size, PRAXIS_OVERVIEW.population]) {
    body.append(el("p", "", text));
  }
  return body;
}

function buildTravel() {
  const body = el("div", "praxis-panel-body");
  body.append(el("h3", "", "Deslocamento"), el("p", "", PRAXIS_OVERVIEW.travelNote),
    buildTable("praxis-table", ["Trajeto", "A pé", "Montado"],
      PRAXIS_OVERVIEW.travel.map((row) => [row.route, row.onFoot, row.mounted])));
  return body;
}

function buildIndex(go) {
  const body = el("div", "praxis-panel-body");
  body.append(el("p", "praxis-hint", "Toque num distrito do mapa ou vá direto a um local."));
  for (const area of PRAXIS_AREAS) {
    const group = el("section", "praxis-group");
    group.style.setProperty("--district", DISTRICTS[area.id].color);
    const places = el("div", "praxis-group-places");
    for (const place of area.places) {
      const button = createActionButton(place.name, "praxis-link", () => go({ area: area.id, place: place.id }));
      button.dataset.place = place.id;
      places.append(button);
    }
    group.append(el("h3", "", area.name), places);
    body.append(group);
  }
  return body;
}

function buildArea(area, go) {
  const body = el("div", "praxis-panel-body");
  body.append(createActionButton("‹ Cidade inteira", "praxis-back", () => go({})), el("h3", "", area.name));
  for (const place of area.places) {
    const card = createActionButton("", "praxis-card", () => go({ area: area.id, place: place.id }));
    card.dataset.place = place.id;
    card.append(el("strong", "", place.name));
    if (place.npc) card.append(el("span", "praxis-card-npc", place.npc.name));
    card.append(el("span", "praxis-card-text", place.description));
    body.append(card);
  }
  return body;
}

function buildPlace(area, place, go) {
  const body = el("div", "praxis-panel-body");
  // Uma área com um local só não tem lista para onde voltar.
  const back = area.places.length > 1
    ? createActionButton(`‹ ${area.name}`, "praxis-back", () => go({ area: area.id }))
    : createActionButton("‹ Cidade inteira", "praxis-back", () => go({}));
  body.append(back, el("h3", "", place.name));
  if (place.services?.length) {
    const services = el("section", "praxis-services");
    services.append(el("h4", "", "Serviços e regras"), buildList(place.services));
    body.append(services);
  }
  body.append(el("p", "", place.description));
  if (place.npc) {
    const npc = el("section", "praxis-npc");
    npc.append(el("h4", "", place.npc.name), el("p", "", place.npc.text));
    body.append(npc);
  }
  if (place.crystalTable) body.append(buildFold("Valor de cada cristal por ND", buildCrystalTable()));
  return body;
}

function buildMap(go) {
  const stage = el("div", "praxis-stage");
  const layer = el("div", "praxis-layer");
  const image = document.createElement("img");
  image.src = assetUrl(MAP_SRC);
  image.alt = "";
  image.addEventListener("error", () => stage.closest(".praxis-shell")?.classList.add("has-no-map"));
  const drawing = svg("svg", { viewBox: `0 0 ${MAP_SIZE} ${MAP_SIZE}`, "aria-hidden": "true" });
  const shade = svg("path", { class: "praxis-shade", "fill-rule": "evenodd" });
  drawing.append(shade);
  const marks = el("div", "praxis-marks");

  for (const area of PRAXIS_AREAS) {
    const district = DISTRICTS[area.id];
    if (district.outline) {
      const region = svg("path", { class: "praxis-region", d: district.outline, "data-area": area.id });
      region.style.setProperty("--district", district.color);
      region.addEventListener("click", () => go({ area: area.id }));
      drawing.append(region);
    }
    const label = createActionButton(area.name, "praxis-label", () => go({ area: area.id }));
    label.dataset.area = area.id;
    label.style.setProperty("--district", district.color);
    marks.append(label);
    for (const place of area.places) {
      if (!BUILDINGS[place.id]) continue;
      const pin = createActionButton("", "praxis-pin", () => go({ area: area.id, place: place.id }));
      pin.dataset.place = place.id;
      pin.style.setProperty("--district", district.color);
      pin.append(el("span", "", place.name));
      marks.append(pin);
    }
  }
  layer.append(image, drawing);
  const whole = createActionButton("Ver a cidade inteira", "praxis-whole", () => go({}));
  stage.append(layer, marks, whole);

  const update = ({ area = null, place = null }) => {
    const { width, height } = stage.getBoundingClientRect();
    if (!width || !height) return;
    const frame = frameMap({ width, height }, area && DISTRICTS[area].focus);
    layer.style.transform = `translate(${frame.x}px, ${frame.y}px) scale(${frame.scale})`;
    const put = (node, x, y) => {
      node.style.left = `${frame.x + x * frame.scale}px`;
      node.style.top = `${frame.y + y * frame.scale}px`;
    };
    for (const label of marks.querySelectorAll(".praxis-label")) {
      const { x, y } = DISTRICTS[label.dataset.area].label;
      put(label, x, y);
      label.hidden = Boolean(area);
    }
    for (const pin of marks.querySelectorAll(".praxis-pin")) {
      const { x, y, r } = BUILDINGS[pin.dataset.place];
      put(pin, x, y);
      pin.style.width = pin.style.height = `${r * 2 * frame.scale}px`;
      pin.hidden = AREA_OF_PLACE.get(pin.dataset.place).id !== area;
      pin.setAttribute("aria-pressed", String(pin.dataset.place === place));
    }
    for (const region of drawing.querySelectorAll(".praxis-region")) {
      region.classList.toggle("is-selected", region.dataset.area === area);
    }
    const lit = area && (DISTRICTS[area].outline ? `M0 0H${MAP_SIZE}V${MAP_SIZE}H0Z${DISTRICTS[area].outline}` : CITY_OUTLINE);
    shade.setAttribute("d", lit || "");
    whole.hidden = !area;
  };
  return { stage, update };
}

export function openPraxisDialog(dialog) {
  let state = {};
  const shell = el("div", "praxis-shell");
  const panel = el("section", "praxis-panel");
  const header = el("div", "praxis-header");
  const title = el("h2", "", "Cidade de Práxis");
  title.id = "praxisDialogTitle";
  const about = createActionButton("Sobre a cidade", "praxis-tab", () => go({ page: "about" }));
  const travel = createActionButton("Deslocamento", "praxis-tab", () => go({ page: "travel" }));
  const close = createActionButton("×", "praxis-close", () => dialog.close());
  close.setAttribute("aria-label", "Fechar");

  function render() {
    const area = PRAXIS_AREAS.find((item) => item.id === state.area);
    const place = area?.places.find((item) => item.id === state.place);
    panel.style.setProperty("--district", area ? DISTRICTS[area.id].color : "#b48a4e");
    let content;
    if (state.page === "about") content = buildAbout();
    else if (state.page === "travel") content = buildTravel();
    else if (place) content = buildPlace(area, place, go);
    else if (area) content = buildArea(area, go);
    else content = buildIndex(go);
    panel.replaceChildren(content);
    about.setAttribute("aria-pressed", String(state.page === "about"));
    travel.setAttribute("aria-pressed", String(state.page === "travel"));
    map.update(state);
  }

  function go(next) {
    // Tocar de novo em "Sobre a cidade" ou "Deslocamento" volta ao índice.
    state = next.page && next.page === state.page ? {} : next;
    const area = PRAXIS_AREAS.find((item) => item.id === state.area);
    if (area?.places.length === 1) state = { area: area.id, place: area.places[0].id };
    render();
    const heading = panel.querySelector("h3");
    heading.tabIndex = -1;
    heading.focus({ preventScroll: true });
  }

  const map = buildMap(go);
  header.append(title, about, travel, close);
  shell.append(header, map.stage, panel);
  dialog.replaceChildren(shell);
  if (!dialog.open) dialog.showModal();
  resizeObservers.get(dialog)?.disconnect();
  const observer = new ResizeObserver(() => map.update(state));
  observer.observe(map.stage);
  resizeObservers.set(dialog, observer);
  render();
}
