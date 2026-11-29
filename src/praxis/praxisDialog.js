// Guia da cidade de Práxis: visão geral, mapa com áreas clicáveis e cartões dos locais de cada área.
import { PRAXIS_OVERVIEW, PRAXIS_AREAS, drawRumor } from "./praxisCity.js";
import { assetUrl } from "../assetUrl.js";
import { getCrystalValueTable, CRYSTAL_COLORS } from "../economy/crystalValues.js";

const MAP_SRC = "/assets/praxis/praxis-mapa.webp";
const wired = new WeakSet();

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

const money = (value) => `T$ ${value.toLocaleString("pt-BR")}`;
const challengeLabel = (challenge) => (challenge === 0.25 ? "1/4" : challenge === 0.5 ? "1/2" : String(challenge));

function buildHeader() {
  const header = el("div", "node-dialog-header");
  const titles = el("div");
  titles.append(el("p", "node-dialog-type", "Guia da cidade"));
  const title = el("h2", "", "Cidade de Práxis");
  title.id = "praxisDialogTitle";
  titles.append(title);
  const close = el("button", "icon-button");
  close.type = "button";
  close.setAttribute("aria-label", "Fechar");
  close.dataset.praxisClose = "";
  const icon = document.createElement("img");
  icon.src = assetUrl("/assets/icons/close-modal.svg");
  icon.alt = "";
  close.append(icon);
  header.append(titles, close);
  return header;
}

function buildOverview() {
  const section = el("section", "praxis-overview");
  for (const paragraph of PRAXIS_OVERVIEW.description) section.append(el("p", "", paragraph));
  section.append(el("p", "praxis-fact", PRAXIS_OVERVIEW.size));
  section.append(el("p", "praxis-fact", PRAXIS_OVERVIEW.population));
  const table = el("table", "praxis-travel");
  const head = el("tr");
  for (const label of ["Trajeto", "A pé", "Montado"]) head.append(el("th", "", label));
  table.append(el("caption", "", "Deslocamento"), head);
  for (const row of PRAXIS_OVERVIEW.travel) {
    const tr = el("tr");
    tr.append(el("td", "", row.route), el("td", "", row.onFoot), el("td", "", row.mounted));
    table.append(tr);
  }
  section.append(table, el("p", "praxis-travel-note", PRAXIS_OVERVIEW.travelNote));
  return section;
}

function buildCrystalTable() {
  const table = el("table", "praxis-crystal-table");
  const head = el("tr");
  head.append(el("th", "", "ND"), el("th", "", "Azul"));
  for (const key of Object.keys(CRYSTAL_COLORS)) {
    if (key !== "azul") head.append(el("th", "", CRYSTAL_COLORS[key].label));
  }
  table.append(el("caption", "", "Valor de cada cristal por ND"), head);
  for (const { challenge, value } of getCrystalValueTable()) {
    const tr = el("tr", "praxis-crystal-row");
    tr.append(el("td", "", challengeLabel(challenge)));
    for (const key of Object.keys(CRYSTAL_COLORS)) {
      tr.append(el("td", "", money(value * CRYSTAL_COLORS[key].multiplier)));
    }
    table.append(tr);
  }
  const wrap = el("div", "praxis-crystal-wrap");
  wrap.append(table);
  return wrap;
}

function buildPlace(place) {
  const card = el("article", "praxis-place");
  card.append(el("h4", "", place.name), el("p", "", place.description));
  if (place.npc) {
    const npc = el("p", "praxis-npc");
    npc.append(el("strong", "", `${place.npc.name}. `), place.npc.text);
    card.append(npc);
  }
  if (place.services?.length) {
    const list = el("ul", "praxis-services");
    for (const service of place.services) list.append(el("li", "", service));
    card.append(el("h5", "", "Serviços"), list);
  }
  if (place.crystalTable) card.append(buildCrystalTable());
  const rumors = el("ul", "praxis-rumors");
  for (const rumor of place.rumors) rumors.append(el("li", "", rumor));
  card.append(el("h5", "", "Rumores"), rumors);
  const button = el("button", "praxis-rumor-button", "Sortear rumor");
  button.type = "button";
  const drawn = el("p", "praxis-rumor-drawn");
  drawn.hidden = true;
  drawn.setAttribute("aria-live", "polite");
  let last = null;
  button.addEventListener("click", () => {
    last = drawRumor(place, last);
    drawn.textContent = last;
    drawn.hidden = false;
  });
  card.append(button, drawn);
  return card;
}

export function openPraxisDialog(dialog) {
  if (!wired.has(dialog)) {
    wired.add(dialog);
    dialog.addEventListener("click", (event) => {
      if (event.target === dialog || event.target.closest("[data-praxis-close]")) dialog.close();
    });
  }

  const shell = el("div", "node-dialog praxis-dialog");
  const body = el("div", "praxis-body");
  const mapSection = el("section", "praxis-map-section");
  const stage = el("div", "praxis-map");
  const image = document.createElement("img");
  image.src = assetUrl(MAP_SRC);
  image.alt = "Mapa de Práxis";
  image.addEventListener("error", () => { stage.hidden = true; });
  stage.append(image);
  const list = el("div", "praxis-area-list");
  const detail = el("section", "praxis-area-detail");
  detail.setAttribute("aria-live", "polite");
  const buttons = [];
  let selected = null;

  const selectArea = (areaId) => {
    selected = areaId;
    const area = PRAXIS_AREAS.find((item) => item.id === areaId);
    for (const node of dialog.querySelectorAll("[data-area]")) {
      node.setAttribute("aria-pressed", String(node.dataset.area === selected));
    }
    const heading = el("h3", "", area.name);
    heading.tabIndex = -1;
    detail.replaceChildren(heading, ...area.places.map(buildPlace));
    detail.scrollIntoView({ block: "start", behavior: "smooth" });
    heading.focus({ preventScroll: true });
  };

  for (const area of PRAXIS_AREAS) {
    const button = el("button", "praxis-area-button", area.name);
    button.type = "button";
    button.dataset.area = area.id;
    button.setAttribute("aria-pressed", "false");
    button.addEventListener("click", () => selectArea(area.id));
    buttons.push(button);
    list.append(button);
    for (const spot of area.hotspots) {
      const hotspot = el("button", "praxis-hotspot");
      hotspot.type = "button";
      hotspot.dataset.area = area.id;
      hotspot.setAttribute("aria-label", area.name);
      hotspot.setAttribute("aria-pressed", "false");
      hotspot.style.left = `${spot.x}%`;
      hotspot.style.top = `${spot.y}%`;
      hotspot.style.width = `${spot.r * 2}%`;
      hotspot.addEventListener("click", () => selectArea(area.id));
      stage.append(hotspot);
    }
  }
  mapSection.append(stage, list);
  body.append(buildOverview(), mapSection, detail);
  shell.append(buildHeader(), body);
  dialog.replaceChildren(shell);
  if (!dialog.open) dialog.showModal();
}
