// Contas do ponteiro do mapa ao vivo. Coordenadas em quadrados, com fração.
import { MEEPLE_SPECS } from "./meeples.js";
import { cellName } from "./tacticalShare.js";

export const POINT_TIME = 4000;
export const TRAIL_TIME = 700;
/** Intervalo entre envios durante o arraste. A API derruba quem passa de 40 mensagens por segundo. */
export const SEND_EVERY = 80;
const PHASES = new Set(["start", "move", "end", "off"]);

// Mais claras que as das peças, para aparecerem em qualquer terreno.
const COLORS = {
  azul: "#4da8ff", cinza: "#cfc6c3", amarelo: "#ff9d1f", preto: "#2b2a30",
  verde: "#4fd06a", vermelho: "#ff5a4d", roxo: "#c08cf0", branco: "#ffffff"
};

/** Nome e cor de quem aponta: "gm", um personagem, ou qualquer outra coisa para jogador sem personagem. */
export function getPointerStyle(who) {
  if (who === "gm") return { name: "Mestre", color: "#ffd23f" };
  if (Object.hasOwn(COLORS, who ?? "")) return { name: MEEPLE_SPECS[who].name, color: COLORS[who] };
  return { name: "Jogador", color: "#ffffff" };
}

/** Pontos acesos, um por aparelho. Cada um some sozinho, mesmo se a conexão de quem aponta cair no meio do arraste. */
export function createPointStore({ width, height }) {
  const points = new Map();
  return {
    put({ from, who, x, y, phase }, now) {
      if (!PHASES.has(phase) || !Number.isFinite(x) || !Number.isFinite(y)) return;
      if (phase === "off") {
        points.delete(from);
        return;
      }
      const place = { x: Math.max(0, Math.min(width, x)), y: Math.max(0, Math.min(height, y)) };
      const trail = phase === "start" ? [] : points.get(from)?.trail ?? [];
      // Ao soltar, o rastro só termina de sumir.
      if (phase !== "end") trail.push({ ...place, time: now });
      points.set(from, { from, who, ...place, trail, until: now + POINT_TIME });
    },
    list(now) {
      for (const [from, point] of points) {
        if (now >= point.until) points.delete(from);
        else point.trail = point.trail.filter(({ time }) => now - time < TRAIL_TIME);
      }
      return [...points.values()];
    },
    clear: () => points.clear()
  };
}

/** "Azul aponta D6", para quem está vendo. */
export function describePoints(points, { width, height }) {
  return points.map(({ who, x, y }) =>
    `${getPointerStyle(who).name} aponta ${cellName(Math.min(width - 1, Math.floor(x)), Math.min(height - 1, Math.floor(y)))}`).join(", ");
}

/** Lugar da seta na borda da janela, em fração dela, e o ângulo; null se o ponto está à vista. */
export function getEdgeArrow({ x, y }, { left, top, right, bottom }, margin) {
  if (x >= left && x <= right && y >= top && y <= bottom) return null;
  const width = right - left;
  const height = bottom - top;
  const dx = x - (left + right) / 2;
  const dy = y - (top + bottom) / 2;
  const reach = Math.min(Math.max(0, width / 2 - margin) / Math.abs(dx || 1e-6), Math.max(0, height / 2 - margin) / Math.abs(dy || 1e-6));
  return { x: 0.5 + dx * reach / width, y: 0.5 + dy * reach / height, angle: Math.atan2(dy, dx) };
}
