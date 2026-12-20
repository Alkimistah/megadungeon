import { DISTRICTS, PORTES, ROOMS } from "./houseData.js";
import { roomMarkup } from "./houseArt.js";

const SVG_NS = "http://www.w3.org/2000/svg";
const PORTE_MAP = new Map(PORTES.map((p) => [p.id, p]));
const DISTRICT_MAP = new Map(DISTRICTS.map((d) => [d.id, d]));
const ROOM_MAP = new Map(ROOMS.map((r) => [r.id, r]));

const SLOT_WIDTH = 200;
const SLOT_HEIGHT = 150;
const WALL_GAP = 10;
const PAD = 40;
const HEAD = 110;
const FOOT = 30;
const STAGE_WIDTH = 740;
const STAGE_HEIGHT = 590;

let renderCounter = 0;

function columnsForPorte(porteId, slotsCount) {
  if (slotsCount === 0) return 0;
  if (porteId === "grandiosa") return 4;
  if (porteId === "suprema") return 5;
  return 3;
}

function districtLabel(house) {
  if (house.type === "movel") return "Base móvel";
  return DISTRICT_MAP.get(house.district)?.name ?? "";
}

export function truncateLabel(text, maxWidth, fontSize) {
  const charWidth = fontSize * 0.5;
  const maxChars = Math.max(4, Math.floor((maxWidth - 8) / charWidth));
  if (text.length <= maxChars) return text;
  return `${text.slice(0, Math.max(1, maxChars - 1)).trimEnd()}…`;
}

function roomAriaLabel(room, roomDef) {
  if (!room || !roomDef) return "Vaga livre, construir cômodo";
  const parts = [roomDef.name];
  if (room.owners?.length > 0) {
    parts.push(`de ${room.owners.join(" e ")}`);
  }
  if (room.damaged) {
    parts.push("danificada");
  }
  return parts.join(", ");
}

export function houseLayout(house) {
  const porteDef = PORTE_MAP.get(house.porte);
  if (!porteDef) throw new RangeError("Porte de base desconhecido.");

  if (porteDef.slots === 0) {
    const width = 240;
    const height = 180;
    const scale = Math.min(STAGE_WIDTH / width, STAGE_HEIGHT / height);
    const fontSize = Math.min(19, 12 / scale);
    return {
      width,
      height,
      columns: 0,
      rows: 0,
      fontSize,
      slots: [],
    };
  }

  const columns = columnsForPorte(porteDef.id, porteDef.slots);
  const rows = Math.ceil(porteDef.slots / columns);
  const bodyWidth = columns * (SLOT_WIDTH + WALL_GAP) + WALL_GAP;
  const bodyHeight = rows * (SLOT_HEIGHT + WALL_GAP) + WALL_GAP;
  const width = bodyWidth + PAD * 2;
  const height = bodyHeight + HEAD + FOOT;
  const scale = Math.min(STAGE_WIDTH / width, STAGE_HEIGHT / height);
  const fontSize = Math.min(19, 12 / scale);

  const slots = Array.from({ length: porteDef.slots }, (_, index) => ({
    index,
    x: PAD + WALL_GAP + (index % columns) * (SLOT_WIDTH + WALL_GAP),
    y: HEAD + WALL_GAP + Math.floor(index / columns) * (SLOT_HEIGHT + WALL_GAP),
    roomId: house.rooms?.[index]?.id ?? null,
  }));

  return {
    width,
    height,
    columns,
    rows,
    fontSize,
    slots,
  };
}

function svgEl(tag, attrs = {}) {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (value != null) el.setAttribute(key, String(value));
  }
  return el;
}

function appendRect(parent, x, y, width, height, fill, extra = {}) {
  const el = svgEl("rect", { x, y, width, height, fill, ...extra });
  parent.appendChild(el);
  return el;
}

function appendText(parent, text, attrs = {}) {
  const el = svgEl("text", attrs);
  el.textContent = text;
  parent.appendChild(el);
  return el;
}

function renderMinimalHouse(svg, house, layout) {
  const { width, height, fontSize } = layout;
  appendRect(svg, 0, 0, width, height, "#171a22");
  appendRect(svg, 0, height - FOOT, width, FOOT, "#2a2a24");

  const hut = svgEl("g", { transform: "translate(20 12)" });
  appendRect(hut, 48, 72, 104, 66, "#6c6359");
  appendRect(hut, 56, 80, 88, 58, "#5a4532");
  hut.appendChild(svgEl("path", { d: "M34 74L100 24L166 74Z", fill: "#5c2e22" }));
  appendRect(hut, 86, 96, 28, 42, "#5b4126");
  hut.appendChild(svgEl("circle", { cx: 108, cy: 118, r: 2, fill: "#8b8f96" }));
  svg.appendChild(hut);

  appendText(svg, districtLabel(house), {
    x: width / 2,
    y: height - 9,
    "text-anchor": "middle",
    "font-size": fontSize,
    fill: "#c9b892",
  });
}

function appendDamageOverlay(parent, fontSize) {
  const cracks = [
    "M28 18L52 48L38 78L68 112L54 142",
    "M148 16L126 52L144 80L116 120",
    "M82 54L110 72L96 98",
  ];
  for (const d of cracks) {
    parent.appendChild(
      svgEl("path", { d, fill: "none", stroke: "#1b1611", "stroke-width": 3.5, "stroke-linecap": "round" }),
    );
    parent.appendChild(
      svgEl("path", { d, fill: "none", stroke: "#c9b892", "stroke-width": 1, "stroke-linecap": "round" }),
    );
  }

  const bannerHeight = Math.max(20, fontSize * 1.55);
  const bannerY = (SLOT_HEIGHT - bannerHeight) / 2;
  appendRect(parent, 22, bannerY, 156, bannerHeight, "#5c221d", {
    rx: 4,
    stroke: "#d97a6c",
    "stroke-width": 1.5,
  });
  appendText(parent, "Danificado", {
    x: SLOT_WIDTH / 2,
    y: bannerY + bannerHeight * 0.72,
    "text-anchor": "middle",
    "font-size": fontSize,
    "font-weight": "bold",
    fill: "#fbe4df",
  });
}

function appendFurnitureBadge(parent, count, fontSize) {
  const badgeFont = fontSize;
  const radius = Math.max(11, badgeFont * 0.85);
  const cx = SLOT_WIDTH - radius - 6;
  const cy = SLOT_HEIGHT - radius - 6;

  parent.appendChild(
    svgEl("circle", {
      cx,
      cy,
      r: radius,
      fill: "#b48a4e",
      stroke: "#f2c66d",
      "stroke-width": 1.5,
    }),
  );
  appendText(parent, String(count), {
    x: cx,
    y: cy + badgeFont * 0.36,
    "text-anchor": "middle",
    "font-size": badgeFont,
    "font-weight": "bold",
    fill: "#1b1611",
  });
}

function renderSlot(slot, room, { includeOwners, fontSize, isSelected, clipId, onSelect }) {
  const roomDef = room ? ROOM_MAP.get(room.room) : null;
  const group = svgEl("g", {
    class: isSelected ? "room is-selected" : "room",
    role: "button",
    tabindex: "0",
    "aria-label": roomAriaLabel(room, roomDef),
    "data-slot-index": slot.index,
    transform: `translate(${slot.x} ${slot.y})`,
  });

  if (slot.roomId) {
    group.setAttribute("data-room-id", slot.roomId);
  }

  const clipPath = svgEl("clipPath", { id: clipId });
  appendRect(clipPath, 0, 0, SLOT_WIDTH, SLOT_HEIGHT, null);
  group.appendChild(clipPath);

  const clipped = svgEl("g", { "clip-path": `url(#${clipId})` });
  let label = null;

  if (!room || !roomDef) {
    appendRect(clipped, 0, 0, SLOT_WIDTH, SLOT_HEIGHT, "#2b2119");
    appendRect(clipped, 38, 20, 5, 130, "#5b4126");
    appendRect(clipped, 157, 20, 5, 130, "#5b4126");
    appendRect(clipped, 32, 40, 136, 5, "#5b4126");
    appendRect(clipped, 6, 6, 188, 138, "none", {
      stroke: "#b48a4e",
      "stroke-width": 2,
      "stroke-dasharray": "8 6",
    });
    appendText(clipped, "+ Construir", {
      x: 100,
      y: 88,
      "text-anchor": "middle",
      "font-size": fontSize * 1.15,
      fill: "#d9b47a",
    });
  } else {
    const artGroup = svgEl("g");
    if (room.damaged) {
      artGroup.setAttribute("opacity", "0.45");
    }
    const furnitureIds = (room.furniture ?? []).map((f) => f.item);
    artGroup.innerHTML = roomMarkup(room.room, {
      outdoor: Boolean(roomDef.outdoor),
      furniture: furnitureIds,
    });
    clipped.appendChild(artGroup);

    if (room.damaged) {
      appendDamageOverlay(clipped, fontSize);
    }

    if (furnitureIds.length > 0) {
      appendFurnitureBadge(clipped, furnitureIds.length, fontSize);
    }

    const rawTitle =
      includeOwners && room.owners?.length > 0
        ? `${roomDef.name} · ${room.owners.join(" e ")}`
        : roomDef.name;
    const labelText = truncateLabel(rawTitle, SLOT_WIDTH - 4, fontSize);
    const labelWidth = Math.min(SLOT_WIDTH - 2, Math.max(40, labelText.length * fontSize * 0.56 + 12));

    label = svgEl("g", { "clip-path": `url(#${clipId})` });
    appendRect(label, 100 - labelWidth / 2, 0, labelWidth, fontSize * 1.5, "#1b1611", {
      rx: 3,
      stroke: "#b48a4e",
    });
    appendText(label, labelText, {
      x: 100,
      y: fontSize * 1.1,
      "text-anchor": "middle",
      "font-size": fontSize,
      fill: "#ecdfc4",
    });
  }

  group.appendChild(clipped);
  if (isSelected) {
    appendRect(group, 1, 1, SLOT_WIDTH - 2, SLOT_HEIGHT - 2, "none", {
      class: "sel",
      stroke: "#f2c66d",
      "stroke-width": 4,
    });
  }
  if (label) group.appendChild(label);

  const activate = () => {
    if (typeof onSelect === "function") onSelect(slot);
  };
  group.addEventListener("click", activate);
  group.addEventListener("keydown", (event) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      activate();
    }
  });

  return group;
}

export function renderHouse(house, { selected = null, onSelect = null } = {}) {
  const layout = houseLayout(house);
  const svg = svgEl("svg", {
    viewBox: `0 0 ${layout.width} ${layout.height}`,
    preserveAspectRatio: "xMidYMid meet",
  });

  if (layout.slots.length === 0) {
    renderMinimalHouse(svg, house, layout);
    return svg;
  }

  const { width, height, fontSize, slots } = layout;
  const bodyWidth = width - PAD * 2;
  const bodyHeight = height - HEAD - FOOT;

  appendRect(svg, 0, 0, width, height, "#171a22");
  appendRect(svg, 0, height - FOOT, width, FOOT, "#2a2a24");

  svg.appendChild(
    svgEl("path", {
      d: `M${PAD - 22} ${HEAD}L${PAD + 90} 14H${PAD + bodyWidth - 90}L${PAD + bodyWidth + 22} ${HEAD}Z`,
      fill: "#5c2e22",
    }),
  );
  for (let i = 0; i < 4; i++) {
    appendRect(
      svg,
      PAD + 6 + (3 - i) * 24,
      32 + i * 20,
      bodyWidth - 12 - (3 - i) * 48,
      3,
      "#3f1f17",
    );
  }

  appendRect(svg, PAD + bodyWidth - 170, 0, 28, 50, "#4d463f");
  appendRect(svg, PAD, HEAD, bodyWidth, bodyHeight, "#6c6359");

  const renderId = ++renderCounter;
  const includeOwners = slots.length <= 6;
  const roomById = new Map((house.rooms ?? []).map((r) => [r.id, r]));

  for (const slot of slots) {
    const room = slot.roomId ? roomById.get(slot.roomId) ?? null : null;
    const isSelected =
      (typeof selected === "number" && selected === slot.index) ||
      (typeof selected === "string" && slot.roomId !== null && selected === slot.roomId);

    const slotEl = renderSlot(slot, room, {
      includeOwners,
      fontSize,
      isSelected,
      clipId: `house-clip-${renderId}-${slot.index}`,
      onSelect,
    });
    svg.appendChild(slotEl);
  }

  appendText(svg, districtLabel(house), {
    x: width / 2,
    y: height - 9,
    "text-anchor": "middle",
    "font-size": fontSize,
    fill: "#c9b892",
  });

  return svg;
}
