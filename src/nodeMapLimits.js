// Limites da profundidade e da CD base do mapa em nodos, usados na tela e na conferência do salvamento.
export const NODE_MAP_LIMITS = {
  depth: { min: 3, max: 20 },
  baseDc: { min: 5, max: 40 }
};

export function clampToLimits(value, { min, max }) {
  return Math.max(min, Math.min(max, Number(value)));
}
