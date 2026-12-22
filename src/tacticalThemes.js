const THEMES = {
  fogo: { grounds: new Set(), flows: new Set() },
  agua: { grounds: new Set(["neve", "gruta", "trilha", "coral", "fundo"]), flows: new Set(["up"]) },
  terra: { grounds: new Set(["floresta", "cristais", "lama", "mina", "ninho"]), flows: new Set() },
  ar: { grounds: new Set(["ponte", "ninhos", "templo", "nuvens", "jardim", "duelo", "tempestade"]), flows: new Set(["left", "right", "up", "down"]) },
  trevas: { grounds: new Set(["cripta", "velas", "teatro", "bosque", "rua", "passarela", "covil", "lua", "olho", "contrato"]), flows: new Set() },
  luz: { grounds: new Set(["vitrais", "patio", "cristal", "espelhos", "biblioteca", "escada", "tribunal", "pasto", "oficina", "honra"]), flows: new Set() }
};

export function readTacticalTheme(map) {
  const theme = typeof map?.theme === "string" && Object.hasOwn(THEMES, map.theme) ? map.theme : null;
  if (!theme) return {};
  const spec = THEMES[theme];
  return {
    theme,
    ...(typeof map.ground === "string" && spec.grounds.has(map.ground) ? { ground: map.ground } : {}),
    ...(typeof map.flow === "string" && spec.flows.has(map.flow) ? { flow: map.flow } : {})
  };
}

export function isValidTacticalTheme(data) {
  if (data.theme === undefined) return data.ground === undefined && data.flow === undefined;
  if (typeof data.theme !== "string" || !Object.hasOwn(THEMES, data.theme)) return false;
  const spec = THEMES[data.theme];
  return (data.ground === undefined || (typeof data.ground === "string" && spec.grounds.has(data.ground)))
    && (data.flow === undefined || (typeof data.flow === "string" && spec.flows.has(data.flow)));
}
