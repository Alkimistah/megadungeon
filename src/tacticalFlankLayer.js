import { createSvgElement } from "./dom.js";
import { getFlankingSpots, getFlanks } from "./tacticalFlanking.js";

const ARROW = "M-.1-.12L.1 0L-.1.12Z";

function createArrow([x, y], [towardX, towardY]) {
  const angle = Math.atan2(towardY - y, towardX - x) * 180 / Math.PI;
  return createSvgElement("path", { class: "tactical-flank-arrow", d: ARROW, transform: `translate(${x} ${y}) rotate(${angle})` });
}

/** Tracejado entre os dois que flanqueiam, com uma seta em cada lado do alvo, e os pontos da peça escolhida. */
export function createFlankLayer(scene) {
  const node = createSvgElement("svg", {
    class: "tactical-flank-layer", viewBox: `0 0 ${scene.width} ${scene.height}`, preserveAspectRatio: "none", "aria-hidden": "true"
  });
  let current = { pieces: [], selectedId: null, isUnseen: null };
  let dragged = null;

  function draw() {
    const { selectedId, isUnseen } = current;
    const pieces = dragged ? current.pieces.map((piece) => (piece.id === dragged.id ? { ...piece, ...dragged } : piece)) : current.pieces;
    const flanks = getFlanks(pieces, scene);
    const selected = pieces.find(({ id }) => id === selectedId);
    const spots = selected ? getFlankingSpots(selectedId, pieces, scene) : [];
    node.replaceChildren(
      ...spots
        // Um ponto no escuro contaria aos jogadores que ali não há parede.
        .filter(([x, y]) => !isUnseen?.(y * scene.width + x))
        .map(([x, y]) => createSvgElement("circle", {
          class: `tactical-flank-spot is-${selected.side}`, cx: x + selected.width / 2, cy: y + selected.height / 2, r: 0.1
        })),
      ...flanks.map(({ side, from, to, crossing }) => {
        const group = createSvgElement("g", { class: `tactical-flank is-${side}` });
        const ends = { x1: from[0], y1: from[1], x2: to[0], y2: to[1] };
        group.append(
          createSvgElement("line", { class: "tactical-flank-casing", ...ends }),
          createSvgElement("line", { class: "tactical-flank-line", ...ends }),
          createArrow(crossing[0], to),
          createArrow(crossing[1], from)
        );
        return group;
      })
    );
    return new Set(flanks.map(({ targetId }) => targetId));
  }

  return {
    node,
    /** Devolve os ids das peças flanqueadas. `isUnseen` diz os quadrados que os jogadores não veem. */
    update(pieces, selectedId, isUnseen = null) {
      current = { pieces, selectedId, isUnseen };
      return draw();
    },
    /** Lugar da peça durante o arraste, antes de soltar; null quando ele acaba. */
    preview(place) {
      if (dragged?.id === place?.id && dragged?.x === place?.x && dragged?.y === place?.y) return;
      dragged = place;
      draw();
    }
  };
}
