import { archipelagoMode } from "./archipelagoMode.js";
import { createArchipelagoScreen } from "./archipelagoScreen.js";
import { dungeonMode } from "./dungeonMode.js";
import { createDungeonScreen } from "./dungeonScreen.js";
import { nodeMapMode } from "./nodeMapMode.js";
import { createNodeMapScreen } from "./nodeMapScreen.js";
import { planesMode } from "./planesMode.js";
import { createPlanesScreen, decoratePlanesCard } from "./planesScreen.js";

// Tela de cada modo. Contrato completo: docs/arquitetura/modos.md.
export const SCREEN_FACTORIES = {
  [dungeonMode.id]: createDungeonScreen,
  [nodeMapMode.id]: createNodeMapScreen,
  [archipelagoMode.id]: createArchipelagoScreen,
  [planesMode.id]: createPlanesScreen
};

/** Aparência própria do cartão na tela inicial, para o modo que não usa o ícone comum. */
export const CARD_DECORATORS = { [planesMode.id]: decoratePlanesCard };
