import { createMeepleSvg } from "./planes/meeples.js";
import { EMBLEM_PATHS, TYPE_PATHS, isEnemyArt } from "./tacticalEnemyArt.js";

const SVG_NS = "http://www.w3.org/2000/svg";
const OCTAGON_PATH = "M256 4L442 82L508 256L442 430L256 508L70 430L4 256L70 82Z";

function svgEl(tag, attrs = {}, textContent) {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [key, value] of Object.entries(attrs)) {
    el.setAttribute(key, String(value));
  }
  if (textContent !== undefined) el.textContent = textContent;
  return el;
}

function createEnemyLabel(label, fontSize) {
  return svgEl("text", {
    x: 256,
    y: 418,
    "text-anchor": "middle",
    "dominant-baseline": "central",
    "font-size": fontSize,
    "font-family": "Consolas, monospace",
    "font-weight": "bold",
    fill: "#ffffff",
    stroke: "#1b0806",
    "stroke-width": 42,
    "stroke-linejoin": "round",
    "paint-order": "stroke"
  }, label);
}

function createEnemySvg(art, kind, label = "") {
  const svg = svgEl("svg", { viewBox: "-20 -20 552 552", "aria-hidden": "true" });

  if (Object.hasOwn(EMBLEM_PATHS, art)) {
    svg.appendChild(svgEl("path", {
      d: OCTAGON_PATH,
      fill: "#5d2a6b",
      stroke: "#f4d185",
      "stroke-width": 22,
      "stroke-linejoin": "round"
    }));
    svg.appendChild(svgEl("path", {
      d: EMBLEM_PATHS[art],
      fill: "#f4d185",
      transform: "translate(112 58) scale(.5625)"
    }));
    if (label) svg.appendChild(createEnemyLabel(label, 150));
    return svg;
  }

  const isBoss = kind === "boss";
  const g = svgEl("g", {
    fill: isBoss ? "#8d46a0" : "#a3352b",
    stroke: isBoss ? "#f4d185" : "#f7d9c8",
    "stroke-width": 20,
    "stroke-linejoin": "round",
    "paint-order": "stroke"
  });
  for (const d of TYPE_PATHS[art]) {
    g.appendChild(svgEl("path", { d }));
  }
  svg.appendChild(g);

  if (art === "construct") {
    svg.appendChild(svgEl("rect", { x: 204, y: 78, width: 104, height: 26, fill: "#0b0b0e" }));
  }
  if (label) svg.appendChild(createEnemyLabel(label, 190));
  return svg;
}

function mapMeepleStroke(characterId) {
  return {
    stroke: characterId === "preto" ? "#d2cdc5" : "#101216",
    strokeWidth: characterId === "cinza" ? 44 : 30
  };
}

export function drawPiece(disc, piece) {
  if (piece.character) {
    const key = `char:${piece.character}`;
    if (disc.dataset.artKey === key) return;
    disc.dataset.artKey = key;
    disc.classList.add("is-art");
    disc.replaceChildren(createMeepleSvg(piece.character, mapMeepleStroke(piece.character)));
    return;
  }

  const label = piece.glyph || piece.name?.slice(0, 2).toLocaleUpperCase("pt-BR") || "";
  if (isEnemyArt(piece.art)) {
    const key = `enemy:${piece.art}:${piece.kind}:${label}`;
    if (disc.dataset.artKey === key) return;
    disc.dataset.artKey = key;
    disc.classList.add("is-art");
    disc.replaceChildren(createEnemySvg(piece.art, piece.kind, label));
    return;
  }

  if (disc.dataset.artKey === "" && disc.textContent === label) return;
  disc.dataset.artKey = "";
  disc.classList.remove("is-art");
  disc.textContent = label;
}

export function drawPieceSwatch(swatch, piece) {
  if (piece.kind === "party") {
    swatch.classList.add("is-art");
    swatch.replaceChildren(createMeepleSvg("azul", mapMeepleStroke("azul")));
    return;
  }
  if (piece.kind === "enemy") {
    swatch.classList.add("is-art");
    swatch.replaceChildren(createEnemySvg("humanoid", "enemy"));
    return;
  }
  if (piece.kind === "boss" && isEnemyArt(piece.art)) {
    swatch.classList.add("is-art");
    swatch.replaceChildren(createEnemySvg(piece.art, "boss"));
    return;
  }
  swatch.classList.remove("is-art");
  swatch.textContent = piece.glyph?.[0] ?? "";
}
