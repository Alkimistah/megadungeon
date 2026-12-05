const SVG_NS = "http://www.w3.org/2000/svg";

export const MEEPLE_BODY_PATH =
  "M256 54.99c-27 0-46.418 14.287-57.633 32.23c-10.03 16.047-14.203 34.66-15.017 50.962c-30.608 15.135-64.515 30.394-91.815 45.994c-14.32 8.183-26.805 16.414-36.203 25.26C45.934 218.28 39 228.24 39 239.99c0 5 2.44 9.075 5.19 12.065c2.754 2.99 6.054 5.312 9.812 7.48c7.515 4.336 16.99 7.95 27.412 11.076c15.483 4.646 32.823 8.1 47.9 9.577c-14.996 25.84-34.953 49.574-52.447 72.315C56.65 378.785 39 403.99 39 431.99c0 4-.044 7.123.31 10.26c.355 3.137 1.256 7.053 4.41 10.156s7.017 3.938 10.163 4.28c3.146.345 6.315.304 10.38.304h111.542c8.097 0 14.026.492 20.125-3.43c6.1-3.92 8.324-9.275 12.67-17.275l.088-.16l.08-.166s9.723-19.77 21.324-39.388c5.8-9.808 12.097-19.576 17.574-26.498c2.74-3.46 5.304-6.204 7.15-7.754c.564-.472.82-.56 1.184-.76c.363.2.62.288 1.184.76c1.846 1.55 4.41 4.294 7.15 7.754c5.477 6.922 11.774 16.69 17.574 26.498c11.6 19.618 21.324 39.387 21.324 39.387l.08.165l.088.16c4.346 8 6.55 13.323 12.61 17.254c6.058 3.93 11.974 3.45 19.957 3.45H448c4 0 7.12.043 10.244-.304s6.998-1.21 10.12-4.332c3.12-3.122 3.984-6.997 4.33-10.12c.348-3.122.306-6.244.306-10.244c0-28-17.65-53.205-37.867-79.488c-17.493-22.74-37.45-46.474-52.447-72.315c15.077-1.478 32.417-4.93 47.9-9.576c10.422-3.125 19.897-6.74 27.412-11.075c3.758-2.168 7.058-4.49 9.81-7.48S473 244.988 473 239.988c0-11.75-6.934-21.71-16.332-30.554c-9.398-8.846-21.883-17.077-36.203-25.26c-27.3-15.6-61.207-30.86-91.815-45.994c-.814-16.3-4.988-34.915-15.017-50.96C302.418 69.276 283 54.99 256 54.99";

export const MEEPLE_SPECS = {
  azul: {
    name: "Azul",
    color: "#2f8fe8",
    stroke: "#0009",
    extras: [
      { tag: "path", d: "M150 95h212L300 60 262-45 215 60zM8 -10q50-35 66 12q4 28-24 34q18-18 2-30q-14-8-18 8v446H2V20z" }
    ]
  },
  cinza: {
    name: "Cinza",
    color: "#b3a9a6",
    stroke: "#0009",
    extras: [{ tag: "path", d: "M2 -55L34 20H24V460H-10V20H-30z" }]
  },
  amarelo: {
    name: "Amarelo",
    color: "#f5a411",
    stroke: "#0009",
    extras: [
      { tag: "path", d: "M2 -45L26-12V190H50V216H22V262H-14V216H-42V190H-22V-12z" },
      { tag: "circle", cx: "462", cy: "260", r: "112" },
      { tag: "path", d: "M226 65Q232 5 205-30H307Q280 5 286 65z" }
    ]
  },
  preto: {
    name: "Preto",
    color: "#4a4950",
    stroke: "#efe9e4",
    extras: [
      {
        tag: "path",
        d: "M42 -20L62 10V175H86V199H62V240H26V199H0V175H24V10zM470-20L450 10V175H426V199H450V240H486V199H512V175H488V10z"
      }
    ]
  },
  verde: {
    name: "Verde",
    color: "#22b04a",
    stroke: "#0009",
    extras: [
      { tag: "path", d: "M60-20C-70 80-70 330 60 440L72 415C-20 320-20 110 72 8z" },
      { tag: "path", d: "M150 85Q256-25 362 85L385 110H130z" }
    ]
  },
  vermelho: {
    name: "Vermelho",
    color: "#e8291f",
    stroke: "#0009",
    extras: [
      { tag: "path", d: "M448 20H480V460H448z" },
      { tag: "path", d: "M400-25L440-5H490L530-25V100L490 80H440L400 100z" },
      { tag: "path", d: "M195 80L165 15L225 45zM317 80L347 15L287 45z" }
    ]
  },
  roxo: {
    name: "Roxo",
    color: "#9b59d0",
    stroke: "#0009",
    extras: []
  },
  branco: {
    name: "Branco",
    color: "#f2f0ec",
    stroke: "#0009",
    extras: []
  }
};

export function createMeepleSvg(characterId, { stroke, strokeWidth = 14 } = {}) {
  const spec = MEEPLE_SPECS[characterId] || MEEPLE_SPECS.azul;
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("viewBox", "-50 -60 620 530");
  svg.setAttribute("aria-hidden", "true");

  const g = document.createElementNS(SVG_NS, "g");
  g.setAttribute("fill", spec.color);
  g.setAttribute("stroke", stroke ?? spec.stroke);
  g.setAttribute("stroke-width", String(strokeWidth));
  g.setAttribute("stroke-linejoin", "round");
  g.setAttribute("paint-order", "stroke");

  for (const extra of spec.extras) {
    const el = document.createElementNS(SVG_NS, extra.tag);
    for (const [attr, val] of Object.entries(extra)) {
      if (attr !== "tag") el.setAttribute(attr, val);
    }
    g.appendChild(el);
  }

  const body = document.createElementNS(SVG_NS, "path");
  body.setAttribute("d", MEEPLE_BODY_PATH);
  g.appendChild(body);

  svg.appendChild(g);
  return svg;
}

export function createMeeple(characterId, { pressed, disabled = false, label } = {}) {
  const spec = MEEPLE_SPECS[characterId] || MEEPLE_SPECS.azul;
  const button = document.createElement("button");
  button.type = "button";
  button.className = "planes-meeple";
  button.dataset.characterId = characterId;

  const accessibleLabel = label || spec.name;
  button.setAttribute("aria-label", accessibleLabel);
  button.title = accessibleLabel;
  if (pressed !== undefined) {
    button.setAttribute("aria-pressed", String(Boolean(pressed)));
  }
  button.disabled = Boolean(disabled);

  button.appendChild(createMeepleSvg(characterId));
  return button;
}
