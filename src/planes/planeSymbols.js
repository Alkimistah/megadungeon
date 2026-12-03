import { PLANE_DOORS } from "./planesContent.js";

const SVG_NS = "http://www.w3.org/2000/svg";
const ARC_Y = [36, 46, 52, 52, 46, 36];
const STROKE = 'fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"';

const sunRays = Array.from({ length: 12 }, (_, index) => {
  const angle = index * Math.PI / 6;
  const radius = index % 2 ? 42 : 50;
  const point = (direction, distance) => [
    (50 + distance * Math.sin(direction)).toFixed(1),
    (50 - distance * Math.cos(direction)).toFixed(1)
  ].join(" ");
  return `M${point(angle, radius)}L${point(angle + 0.17, 25)}L${point(angle - 0.17, 25)}z`;
}).join("");

const SYMBOLS = {
  fogo: '<path fill="currentColor" d="M55 2C60 22 44 30 38 44C34 36 34 30 35 24C18 38 8 52 10 68C12 86 28 98 48 98C70 98 90 86 90 64C90 52 86 44 80 36C80 46 77 52 71 56C75 36 70 14 55 2zM49 91C39 91 33 84 34 75C35 66 43 62 47 50C55 58 57 64 56 70C60 68 62 65 63 61C67 67 68 72 67 77C65 86 59 91 49 91z"/>',
  agua: `<path ${STROKE} stroke-width="8" d="M34 11A43 43 0 1 0 66 11"/><path ${STROKE} stroke-width="8" d="M50 6V76M30 34V44Q30 58 50 58Q70 58 70 44V34M38 78H62"/>`,
  terra: `<path ${STROKE} stroke-width="8" d="M35 42L50 12L65 42M50 88H6L28 50L50 88L72 50L94 88H50"/>`,
  ar: `<path ${STROKE} stroke-width="8" d="M4 62A13 13 0 1 1 26 68M6 70Q30 78 50 60Q72 40 88 46A12 12 0 1 1 76 62M50 42Q66 34 62 20A15 15 0 1 0 38 28M50 64Q36 74 42 86A13 13 0 1 0 62 78"/>`,
  trevas: '<path fill="currentColor" d="M72 8A46 46 0 1 1 22 12A37 37 0 1 0 72 8z"/>',
  luz: `<circle cx="50" cy="50" r="20" fill="currentColor"/><path fill="currentColor" d="${sunRays}"/>`
};

export function createPlaneSymbolsRow() {
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("viewBox", "0 0 360 100");
  svg.setAttribute("aria-hidden", "true");
  svg.classList.add("range-plane-symbols");

  PLANE_DOORS.forEach(({ id, color }, index) => {
    const group = document.createElementNS(SVG_NS, "g");
    group.dataset.plane = id;
    group.style.setProperty("--plane-color", color);
    group.setAttribute("transform", `translate(${6 + index * 60} ${ARC_Y[index] - 18}) scale(0.48)`);
    group.innerHTML = SYMBOLS[id];
    svg.append(group);
  });

  return svg;
}
