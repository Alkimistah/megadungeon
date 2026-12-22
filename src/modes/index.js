import { archipelagoMode } from "./archipelagoMode.js";
import { dungeonMode } from "./dungeonMode.js";
import { nodeMapMode } from "./nodeMapMode.js";
import { planesMode } from "./planesMode.js";

// Um modo é o jeito de explorar de uma faixa. Aqui fica a parte sem tela: rótulos e salvamento.
// A tela de cada modo está em screens.js. Contrato completo: docs/arquitetura/modos.md.
const DEFAULT_MODE = "node-map";
export const MODES = Object.fromEntries([dungeonMode, nodeMapMode, archipelagoMode, planesMode].map((mode) => [mode.id, mode]));

/** Modo da faixa. Perfil sem `mode` usa o mapa em nodos. */
export function getMode(profile) {
  const id = profile.mode ?? DEFAULT_MODE;
  const mode = MODES[id];
  if (!mode) throw new Error(`Modo de exploração desconhecido: ${id}.`);
  return mode;
}
