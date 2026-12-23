import { createActionButton, createElement } from "./dom.js";
import { createStandaloneTacticalState } from "./tacticalEncounterSession.js";
import { getExploredCells, unpackCells } from "./tacticalExplored.js";
import { readLiveCode } from "./tacticalLiveClient.js";
import { openTacticalMapFullscreen } from "./tacticalMapRenderer.js";
import { playerMapErrorMessage, readPlayerCode, unpackPlayerScene } from "./tacticalShare.js";
import { PLAYER_SIGHT } from "./tacticalSight.js";
import { readTacticalTheme } from "./tacticalThemes.js";

export function openPlayerMap(playerScene) {
  const tacticalMap = {
    ...readTacticalTheme(playerScene),
    // O código antigo não traz a visão: vale o padrão do tema.
    sight: playerScene.sight ?? PLAYER_SIGHT[playerScene.theme] ?? 0,
    mist: playerScene.mist === true,
    scene: {
      width: playerScene.width,
      height: playerScene.height,
      terrain: playerScene.terrain,
      terrainBase: playerScene.terrainBase,
      features: playerScene.features,
      markers: playerScene.markers,
      traps: playerScene.traps,
      pieces: playerScene.pieces,
      climate: playerScene.climate
    },
    width: playerScene.width,
    height: playerScene.height,
    terrain: playerScene.info,
    climate: playerScene.climate
  };
  const partyPieces = playerScene.pieces.filter((piece) => piece.kind === "party");
  const partyCharacters = partyPieces.map((piece) => piece.character).filter(Boolean);
  const state = createStandaloneTacticalState(
    tacticalMap.scene,
    partyCharacters.length > 0 ? partyCharacters : partyPieces.length
  );
  if (tacticalMap.sight && !tacticalMap.mist) {
    const before = playerScene.explored ? unpackCells(playerScene.explored, playerScene.terrain.length) : [];
    tacticalMap.explored = getExploredCells(state, () => tacticalMap.sight, before);
  }
  openTacticalMapFullscreen(tacticalMap, { state, mode: "players" });
}

export function openImportDialog({ trigger } = {}) {
  const dialog = createElement("dialog", "tactical-share-dialog");
  const panel = createElement("div", "tactical-share-panel");
  const title = createElement("h2", null, "Importar mapa");

  const label = createElement("label", "tactical-share-label", "Cole o código ou o link recebido, ou digite o código da sala ao vivo:");
  label.htmlFor = "tacticalImportInput";

  const textarea = createElement("textarea", "tactical-share-textarea");
  textarea.id = "tacticalImportInput";
  textarea.rows = 5;

  const errorNode = createElement("p", "tactical-share-error");
  errorNode.setAttribute("role", "alert");

  function close() {
    if (dialog.open) dialog.close();
  }

  let opened = false;
  const openButton = createActionButton("Abrir mapa", "extended-action is-compact is-primary", async () => {
    const liveCode = readLiveCode(textarea.value);
    if (liveCode) {
      const { openLivePlayer } = await import("./tacticalLivePlayer.js");
      opened = true;
      close();
      openLivePlayer(liveCode);
      return;
    }
    const code = readPlayerCode(textarea.value);
    if (!code) {
      errorNode.textContent = "Não foi possível ler este mapa. Confira se o código foi copiado inteiro.";
      return;
    }
    try {
      const playerScene = await unpackPlayerScene(code);
      openPlayerMap(playerScene);
      opened = true;
      close();
    } catch (error) {
      errorNode.textContent = playerMapErrorMessage(error);
    }
  });

  const footer = createElement("div", "tactical-share-footer");
  footer.append(
    createActionButton("Cancelar", "extended-action is-compact", close),
    openButton
  );

  panel.append(title, label, textarea, errorNode, footer);
  dialog.appendChild(panel);

  dialog.addEventListener("cancel", (event) => {
    event.preventDefault();
    close();
  });
  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) close();
  });
  dialog.addEventListener("close", () => {
    dialog.remove();
    if (!opened && trigger && typeof trigger.focus === "function") trigger.focus();
  });

  document.body.appendChild(dialog);
  dialog.showModal();
  textarea.focus();
}
