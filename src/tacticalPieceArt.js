import { createMeepleSvg } from "./planes/meeples.js";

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
  swatch.classList.remove("is-art");
  swatch.textContent = piece.glyph?.[0] ?? "";
}
