export const AREA_SHAPES = {
  cone: { label: "Cone", sizes: [4.5, 6, 9, 12, 15, 18, 30], initialSize: 9, usesOwner: true },
  circle: { label: "Círculo", sizes: [1.5, 3, 6, 9, 12, 15, 30], initialSize: 6, usesOwner: false },
  line: { label: "Linha", sizes: [6, 9, 12, 15, 18, 30], initialSize: 15, usesOwner: true },
  square: { label: "Quadrado", sizes: [1.5, 3, 4.5, 6, 9, 12], initialSize: 6, usesOwner: false },
  emanation: { label: "Emanação", sizes: [1.5, 3, 6, 9, 12, 30], initialSize: 3, usesOwner: true }
};

export const DIRECTIONS = [
  [1, 0],
  [1, 1],
  [0, 1],
  [-1, 1],
  [-1, 0],
  [-1, -1],
  [0, -1],
  [1, -1]
];

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

export function octant(x, y) {
  return (Math.round(Math.atan2(y, x) / (Math.PI / 4)) + 8) % 8;
}

function leaves(base, [ox, oy], [dx, dy]) {
  return (
    (dx > 0 && ox === base.x + base.width) ||
    (dx < 0 && ox === base.x - 1) ||
    (dy > 0 && oy === base.y + base.height) ||
    (dy < 0 && oy === base.y - 1)
  );
}

function isCorner(base, [ox, oy]) {
  return (
    (ox === base.x - 1 || ox === base.x + base.width) &&
    (oy === base.y - 1 || oy === base.y + base.height)
  );
}

function offsetForDirection(base, [dx, dy]) {
  return [
    dx < 0 ? -1 : dx > 0 ? base.width : Math.floor(base.width / 2),
    dy < 0 ? -1 : dy > 0 ? base.height : Math.floor(base.height / 2)
  ];
}

function coneCoords([sx, sy], dir, n) {
  const [dx, dy] = DIRECTIONS[dir];
  const out = [];
  if (dx && dy) {
    for (let i = 0; i < n; i++) {
      for (let j = 0; i + j < n; j++) {
        out.push([sx + dx * i, sy + dy * j]);
      }
    }
    return out;
  }
  for (let i = 0; i < n; i++) {
    const half = Math.floor((i + 1) / 2);
    for (let k = -half; k <= half; k++) {
      out.push(dx ? [sx + dx * i, sy + k] : [sx + k, sy + dy * i]);
    }
  }
  return out;
}

function circleCoords(cx, cy, n) {
  const out = [];
  for (let i = 0; i < n; i++) {
    for (let j = 0; i + j < n; j++) {
      out.push([cx + i, cy + j], [cx - 1 - i, cy + j], [cx + i, cy - 1 - j], [cx - 1 - i, cy - 1 - j]);
    }
  }
  return out;
}

function squareCoords(x, y, n) {
  const out = [];
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      out.push([x + i, y + j]);
    }
  }
  return out;
}

function emanationCoords(base, n) {
  const out = [];
  for (let y = base.y - n; y < base.y + base.height + n; y++) {
    for (let x = base.x - n; x < base.x + base.width + n; x++) {
      const dx = Math.max(0, base.x - x, x - (base.x + base.width - 1));
      const dy = Math.max(0, base.y - y, y - (base.y + base.height - 1));
      if (dx + dy <= n) out.push([x, y]);
    }
  }
  return out;
}

function lineCoords([sx, sy], vx, vy, n, corner) {
  const maxComp = Math.max(Math.abs(vx), Math.abs(vy)) || 1;
  const ux = vx / maxComp;
  const uy = vy / maxComp;
  const out = [[sx, sy]];
  let left = n - (corner ? 2 : 1);
  let x = sx;
  let y = sy;
  for (let i = 1; left > 0; i++) {
    const nx = sx + Math.round(ux * i);
    const ny = sy + Math.round(uy * i);
    const cost = nx !== x && ny !== y ? 2 : 1;
    if (cost > left) break;
    left -= cost;
    out.push([nx, ny]);
    x = nx;
    y = ny;
  }
  return out;
}

export function createArea(shape, { pieces = [], selectedId = null, board = { width: 20, height: 14 }, color = 0 } = {}) {
  const spec = AREA_SHAPES[shape] ?? AREA_SHAPES.cone;
  const owner =
    pieces.find((p) => p.id === selectedId) ??
    pieces.find((p) => p.side === "ally") ??
    pieces[0] ??
    null;
  const firstEnemy = pieces.find((p) => p.side === "enemy");
  const x = firstEnemy ? firstEnemy.x + 1 : Math.floor((board?.width ?? 20) / 2);
  const y = firstEnemy ? firstEnemy.y + 1 : Math.floor((board?.height ?? 14) / 2);

  let area = {
    id: null,
    shape: AREA_SHAPES[shape] ? shape : "cone",
    size: spec.initialSize,
    color,
    name: "",
    ownerId: owner ? owner.id : null,
    anchor: null,
    offset: owner ? offsetForDirection(owner, [1, 0]) : [1, 0],
    vector: [1, 0],
    pinned: false,
    x,
    y
  };

  if (owner) {
    const target = pieces.find((p) => p.side !== owner.side);
    if (target) {
      area = aimArea(area, owner, target.x + target.width / 2, target.y + target.height / 2);
    }
  }
  return area;
}

export function changeShape(area, shape) {
  const spec = AREA_SHAPES[shape];
  if (!spec) return { ...area };
  return { ...area, shape, size: spec.initialSize };
}

export function changeOwner(area, piece) {
  if (!piece) {
    return { ...area, ownerId: null, anchor: null, pinned: false };
  }
  const dir = DIRECTIONS[octant(...area.vector)];
  return {
    ...area,
    ownerId: piece.id,
    anchor: null,
    pinned: false,
    offset: offsetForDirection(piece, dir)
  };
}

/** Cone e linha fixados ficam onde estão, mesmo que a peça de origem ande. */
export function anchorArea(area, pieces) {
  if (area.shape !== "cone" && area.shape !== "line") return { ...area, anchor: null };
  const owner = area.ownerId ? pieces.find((piece) => piece.id === area.ownerId) : null;
  if (owner) return { ...area, anchor: { x: owner.x, y: owner.y, width: owner.width, height: owner.height } };
  return { ...area, anchor: area.anchor ? { ...area.anchor } : null };
}

export function getAreaBase(area, pieces) {
  if (area.anchor) return area.anchor;
  if (!area.ownerId || !pieces) return null;
  return pieces.find((p) => p.id === area.ownerId) ?? null;
}

export function getAreaOrigin(area, pieces) {
  const base = getAreaBase(area, pieces);
  if (!base) return null;
  return [base.x + area.offset[0], base.y + area.offset[1]];
}

function autoAim(area, base, gx, gy) {
  if (gx >= base.x && gx < base.x + base.width && gy >= base.y && gy < base.y + base.height) {
    return area;
  }
  const nx = clamp(Math.floor(gx), base.x, base.x + base.width - 1);
  const ny = clamp(Math.floor(gy), base.y, base.y + base.height - 1);
  const vector = [gx - nx - 0.5, gy - ny - 0.5];
  const [dx, dy] = DIRECTIONS[octant(...vector)];
  const origin = [nx + dx, ny + dy];
  return {
    ...area,
    pinned: false,
    vector,
    offset: [origin[0] - base.x, origin[1] - base.y]
  };
}

export function aimArea(area, base, gx, gy) {
  if (!base) return area;
  if (area.pinned) {
    const ox = base.x + area.offset[0];
    const oy = base.y + area.offset[1];
    const vx = gx - (ox + 0.5);
    const vy = gy - (oy + 0.5);
    if (Math.hypot(vx, vy) < 0.5) return area;
    const dir = DIRECTIONS[octant(vx, vy)];
    if (leaves(base, [ox, oy], dir)) {
      return { ...area, vector: [vx, vy] };
    }
    return autoAim({ ...area, pinned: false }, base, gx, gy);
  }
  return autoAim(area, base, gx, gy);
}

export function slideAreaOrigin(area, base, gx, gy) {
  if (!base) return area;
  let best = null;
  let bestDist = Infinity;
  for (let y = base.y - 1; y <= base.y + base.height; y++) {
    for (let x = base.x - 1; x <= base.x + base.width; x++) {
      if (x >= base.x && x < base.x + base.width && y >= base.y && y < base.y + base.height) continue;
      const dist = Math.hypot(x + 0.5 - gx, y + 0.5 - gy);
      if (dist < bestDist) {
        bestDist = dist;
        best = [x, y];
      }
    }
  }
  const [ox, oy] = best;
  const dir = DIRECTIONS[octant(...area.vector)];
  const vector = leaves(base, best, dir)
    ? area.vector
    : [
        ox < base.x ? -1 : ox >= base.x + base.width ? 1 : 0,
        oy < base.y ? -1 : oy >= base.y + base.height ? 1 : 0
      ];
  return {
    ...area,
    offset: [ox - base.x, oy - base.y],
    vector,
    pinned: true
  };
}

export function rotateArea(area, base) {
  const nextIndex = (octant(...area.vector) + 1) % DIRECTIONS.length;
  const [dx, dy] = DIRECTIONS[nextIndex];
  if (!base) {
    return { ...area, vector: [dx, dy] };
  }
  const ox = base.x + area.offset[0];
  const oy = base.y + area.offset[1];
  const is1x1 = base.width === 1 && base.height === 1;
  if (!is1x1 && leaves(base, [ox, oy], [dx, dy])) {
    return { ...area, vector: [dx, dy] };
  }
  return {
    ...area,
    vector: [dx, dy],
    offset: [
      dx < 0 ? -1 : dx > 0 ? base.width : clamp(area.offset[0], 0, base.width - 1),
      dy < 0 ? -1 : dy > 0 ? base.height : clamp(area.offset[1], 0, base.height - 1)
    ]
  };
}

export function getAreaCells(area, pieces, { width, height }) {
  if (!area || width <= 0 || height <= 0) return [];
  const n = Math.round(area.size / 1.5);
  if (n <= 0) return [];

  let coords = [];
  if (area.shape === "cone") {
    const base = getAreaBase(area, pieces);
    if (!base) return [];
    const origin = [base.x + area.offset[0], base.y + area.offset[1]];
    coords = coneCoords(origin, octant(...area.vector), n);
  } else if (area.shape === "line") {
    const base = getAreaBase(area, pieces);
    if (!base) return [];
    const origin = [base.x + area.offset[0], base.y + area.offset[1]];
    coords = lineCoords(origin, area.vector[0], area.vector[1], n, isCorner(base, origin));
  } else if (area.shape === "circle") {
    coords = circleCoords(area.x, area.y, n);
  } else if (area.shape === "square") {
    const half = Math.floor(n / 2);
    coords = squareCoords(area.x - half, area.y - half, n);
  } else if (area.shape === "emanation") {
    const owner = pieces?.find((p) => p.id === area.ownerId);
    if (!owner) return [];
    coords = emanationCoords(owner, n);
  }

  const seen = new Set();
  const out = [];
  for (const [x, y] of coords) {
    if (x < 0 || x >= width || y < 0 || y >= height) continue;
    const index = y * width + x;
    if (!seen.has(index)) {
      seen.add(index);
      out.push(index);
    }
  }
  return out;
}

export function getPiecesInArea(area, pieces, board) {
  const cells = new Set(getAreaCells(area, pieces, board));
  if (!cells.size) return [];
  return pieces.filter((piece) => {
    if (area.shape === "emanation" && piece.id === area.ownerId) return false;
    for (let y = piece.y; y < piece.y + piece.height; y++) {
      for (let x = piece.x; x < piece.x + piece.width; x++) {
        if (x >= 0 && x < board.width && y >= 0 && y < board.height && cells.has(y * board.width + x)) {
          return true;
        }
      }
    }
    return false;
  });
}

export function getAreaLabel(area) {
  const custom = area.name?.trim();
  if (custom) return custom;
  const shapeLabel = AREA_SHAPES[area.shape]?.label ?? area.shape;
  const sizeLabel = String(area.size).replace(".", ",");
  return `${shapeLabel} de ${sizeLabel} m`;
}

export function nextAreaColor(areas) {
  const used = new Set(areas.map((area) => area.color));
  for (let color = 0; color < 4; color++) {
    if (!used.has(color)) return color;
  }
  return areas.length % 4;
}
