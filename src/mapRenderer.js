import { SVG_NS } from "./dom.js";
import { assetUrl } from "./assetUrl.js";
import { getNodeContentPresentation, getNodeProgressPresentation } from "./nodeProgressPresentation.js";

const NODE_RADIUS = 22;
const LEVEL_HEIGHT = 160;
// Cabe o maior rótulo de teste sem encostar no vizinho.
const NODE_SPACING = 124;
const MARGIN_X = 60;
const MARGIN_Y = 52;
const GRID_WIDTH = 7;
const SHORTCUT_GAP = 28;
const ICONS_BY_ROOM_TYPE = {
  normal: assetUrl("/assets/icons/normal.svg"),
  elite: assetUrl("/assets/icons/elite.svg"),
  boss: assetUrl("/assets/icons/boss.svg"),
  trap: assetUrl("/assets/icons/trap.svg"),
  unknown: assetUrl("/assets/icons/unknown.svg"),
  treasure: assetUrl("/assets/icons/treasure.svg"),
  camp: assetUrl("/assets/icons/camp.svg"),
  scene: assetUrl("/assets/icons/game-icons--treasure-map.svg"),
};

function createSvgElement(tagName) {
  return document.createElementNS(SVG_NS, tagName);
}

function positionNodes(levels) {
  const rightmostColumn = Math.max(GRID_WIDTH - 1, ...levels.flat().map(node => node.column));
  const gap = rightmostColumn >= GRID_WIDTH ? SHORTCUT_GAP : 0;
  const gridWidth = rightmostColumn * NODE_SPACING + gap;
  const svgWidth = gridWidth + MARGIN_X * 2;
  const svgHeight = (levels.length - 1) * LEVEL_HEIGHT + MARGIN_Y * 2;
  const startX = (svgWidth - gridWidth) / 2;

  levels.forEach((levelNodes, levelIndex) => {
    levelNodes.forEach((node) => {
      node.x = startX + node.column * NODE_SPACING + (node.column >= GRID_WIDTH ? gap : 0);
      node.y = svgHeight - MARGIN_Y - levelIndex * LEVEL_HEIGHT;
    });
  });

  return { svgWidth, svgHeight };
}

function getShortcutLabel({ index, count }) {
  return `Atalho, encontro ${index} de ${count}`;
}

function createCheckLabel(node) {
  const checkGroup = createSvgElement("g");
  const checkBackground = createSvgElement("rect");
  const check = createSvgElement("text");

  check.textContent = `${node.skill} ${node.dc}`;
  check.setAttribute("y", "35");
  check.setAttribute("class", "check-text");

  const backgroundWidth = Math.max(66, check.textContent.length * 6.8 + 12);

  checkBackground.setAttribute("class", "check-background");
  checkBackground.setAttribute("x", String(-backgroundWidth / 2));
  checkBackground.setAttribute("y", "24");
  checkBackground.setAttribute("width", String(backgroundWidth));
  checkBackground.setAttribute("height", "21");
  checkBackground.setAttribute("rx", "4");

  checkGroup.setAttribute("class", "check-label");
  checkGroup.appendChild(checkBackground);
  checkGroup.appendChild(check);

  return checkGroup;
}

function createMissionLabel(node) {
  if (!node.missionBindings?.length) return null;

  const missionGroup = createSvgElement("g");
  const background = createSvgElement("rect");
  const label = createSvgElement("text");

  label.textContent = "Missão";
  label.setAttribute("y", "-32");
  label.setAttribute("class", "mission-node-text");

  background.setAttribute("class", "mission-node-background");
  background.setAttribute("x", "-28");
  background.setAttribute("y", "-45");
  background.setAttribute("width", "56");
  background.setAttribute("height", "18");
  background.setAttribute("rx", "4");

  missionGroup.setAttribute("class", "mission-node-label");
  missionGroup.append(background, label);

  return missionGroup;
}

export function createMapRenderer({ svg, onNodeOpen, hiddenNodeIcon = assetUrl("/assets/icons/hidden-forest.svg") }) {
  let activeHiddenNodeIcon = hiddenNodeIcon;
  let nodeElements = new Map();
  let linkElements = [];

  function drawLinks(levels, columnColors) {
    linkElements = [];

    levels.flat().forEach((node) => {
      node.links.forEach((target) => {
        const path = createSvgElement("path");
        const d = `M ${node.x} ${node.y - NODE_RADIUS} L ${target.x} ${target.y + NODE_RADIUS}`;

        path.setAttribute("d", d);
        path.setAttribute("class", node.shortcut ? "link is-shortcut" : "link");
        if (!node.shortcut) path.setAttribute("stroke", columnColors[node.column]);
        linkElements.push({ path, source: node, target });
        svg.appendChild(path);
      });
    });
  }

  function drawNodes(levels, columnColors) {
    nodeElements = new Map();

    levels.flat().forEach((node) => {
      const group = createSvgElement("g");
      const circle = createSvgElement("circle");
      group.setAttribute("class", `node ${node.type}${node.shortcut ? " is-shortcut" : ""}`);
      group.setAttribute("transform", `translate(${node.x}, ${node.y})`);
      if (!node.shortcut) group.style.setProperty("--column-color", columnColors[node.column]);

      circle.setAttribute("r", NODE_RADIUS);

      group.appendChild(circle);
      if (node.shortcut) {
        const letter = createSvgElement("text");
        letter.setAttribute("class", "shortcut-node-letter");
        letter.setAttribute("aria-hidden", "true");
        letter.textContent = node.short;
        group.appendChild(letter);
      } else {
        const icon = createSvgElement("image");
        icon.setAttribute("href", ICONS_BY_ROOM_TYPE[node.type]);
        icon.setAttribute("x", "-16");
        icon.setAttribute("y", "-16");
        icon.setAttribute("width", "32");
        icon.setAttribute("height", "32");
        icon.setAttribute("class", "node-icon");
        group.appendChild(icon);
      }

      if (node.skill && node.dc) {
        group.appendChild(createCheckLabel(node));
      }

      const missionLabel = createMissionLabel(node);
      if (missionLabel) group.appendChild(missionLabel);

      const progressBadge = createSvgElement("g");
      progressBadge.setAttribute("class", "node-progress-badge");
      progressBadge.setAttribute("transform", "translate(25, -5)");
      progressBadge.setAttribute("visibility", "hidden");
      progressBadge.setAttribute("aria-hidden", "true");
      const badgeBackground = createSvgElement("circle");
      badgeBackground.setAttribute("r", "9");
      const badgeText = createSvgElement("text");
      badgeText.setAttribute("text-anchor", "middle");
      badgeText.setAttribute("dy", "0.35em");
      progressBadge.append(badgeBackground, badgeText);
      group.appendChild(progressBadge);

      group.setAttribute("role", "button");
      group.setAttribute("tabindex", "0");
      group.setAttribute(
        "aria-label",
        node.shortcut ? getShortcutLabel(node.shortcut) : `${node.label}, encontro ${node.level}, coluna ${node.column + 1}`
      );
      group.addEventListener("click", () => onNodeOpen(node));
      group.addEventListener("keydown", (event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          onNodeOpen(node);
        }
      });

      nodeElements.set(node.id, group);
      svg.appendChild(group);
    });
  }

  function drawMap(levels, columnColors) {
    const { svgWidth, svgHeight } = positionNodes(levels);

    svg.innerHTML = "";
    // O tamanho na tela é do CSS: o mapa cresce até ocupar o espaço livre, sem encolher as letras.
    svg.setAttribute("viewBox", `0 0 ${svgWidth} ${svgHeight}`);
    svg.style.setProperty("--map-width", svgWidth);
    svg.style.setProperty("--map-height", svgHeight);

    drawLinks(levels, columnColors);
    drawNodes(levels, columnColors);
  }

  function updateDisplay(levels, state) {
    levels.flat().forEach((node) => {
      const element = nodeElements.get(node.id);

      if (!element) return;

      const nodeState = state.getNodeViewState(node);
      const content = getNodeContentPresentation(node, nodeState);
      const progress = getNodeProgressPresentation(node, nodeState);
      element.dataset.progress = progress.kind;
      const icon = element.querySelector(".node-icon");
      element.classList.toggle("is-chosen", nodeState.chosen);
      element.classList.toggle("is-active", nodeState.active && !nodeState.chosen);
      element.classList.toggle("is-explored", nodeState.explored);
      element.classList.toggle("is-attempted", nodeState.attempted);
      element.classList.toggle("is-locked", nodeState.locked);
      element.classList.toggle("is-hidden-path", !nodeState.visible);
      element.classList.toggle("is-concealed", nodeState.visible && !nodeState.revealed);
      const badge = element.querySelector(".node-progress-badge");
      badge.setAttribute("visibility", progress.marker ? "visible" : "hidden");
      badge.querySelector("text").textContent = progress.marker || "";

      if (icon) {
        icon.setAttribute("href", nodeState.revealed ? ICONS_BY_ROOM_TYPE[content.iconType] : activeHiddenNodeIcon);
      }
      if (node.requiresCompletion && node.type === "unknown") {
        element.querySelector(".check-label")?.setAttribute("visibility", nodeState.chosen && !content.campUndecided ? "visible" : "hidden");
      }

      element.setAttribute("aria-disabled", String(!nodeState.canOpen));
      if (node.shortcut) {
        element.setAttribute("aria-description", progress.label);
      } else {
        element.setAttribute(
          "aria-label",
          `${content.label}, encontro ${node.level}, coluna ${node.column + 1}, ${progress.label}${nodeState.visible && node.missionBindings?.length ? ", missão vinculada" : ""}`
        );
      }
      element.setAttribute("aria-hidden", String(!nodeState.visible));
      element.setAttribute("tabindex", nodeState.canOpen ? "0" : "-1");
    });

    linkElements.forEach(({ path, source, target }) => {
      const linkState = state.getLinkViewState(source, target);

      path.classList.toggle("is-route", linkState.route);
      path.classList.toggle("is-dimmed", linkState.dimmed);
      path.classList.toggle("is-hidden-path", linkState.hidden && !source.shortcut);
    });
  }

  function setHiddenNodeIcon(nextHiddenNodeIcon) {
    activeHiddenNodeIcon = nextHiddenNodeIcon;
  }

  return {
    drawMap,
    setHiddenNodeIcon,
    updateDisplay
  };
}
