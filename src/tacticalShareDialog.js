import qrcode from "./vendor/qrcode.js";
import { createStandaloneTacticalState } from "./tacticalEncounterSession.js";
import { openTacticalMapFullscreen } from "./tacticalMapRenderer.js";
import {
  buildPlayerLink,
  packPlayerScene,
  readPlayerCode,
  toPlayerScene,
  unpackPlayerScene,
  playerMapErrorMessage
} from "./tacticalShare.js";
import { readTacticalTheme } from "./tacticalThemes.js";

const MAX_QR_LINK_LENGTH = 2000;
const QR_LEVEL_L_THRESHOLD = 1200;

function createElement(tagName, className = null, text = null) {
  const element = document.createElement(tagName);
  if (className) element.className = className;
  if (text !== null) element.textContent = text;
  return element;
}

function createActionButton(label, className, onClick) {
  const button = createElement("button", className, label);
  button.type = "button";
  button.addEventListener("click", onClick);
  return button;
}

async function copyText(text, statusNode, successMessage) {
  if (!navigator.clipboard?.writeText) {
    statusNode.textContent = "Não foi possível copiar automaticamente neste navegador.";
    return;
  }
  try {
    await navigator.clipboard.writeText(text);
    statusNode.textContent = successMessage;
  } catch {
    statusNode.textContent = "Não foi possível copiar automaticamente neste navegador.";
  }
}

export async function openExportDialog({ tacticalMap, pieces, trigger } = {}) {
  const playerScene = toPlayerScene(tacticalMap, pieces);
  const code = await packPlayerScene(playerScene);
  const link = buildPlayerLink(code, window.location);

  const dialog = createElement("dialog", "tactical-share-dialog");
  dialog.dataset.playerLink = link;

  const panel = createElement("div", "tactical-share-panel");
  const title = createElement("h2", null, "Exportar para os jogadores");
  panel.appendChild(title);

  if (link.length > MAX_QR_LINK_LENGTH) {
    panel.appendChild(
      createElement("p", "tactical-share-meta", "Mapa grande demais para QR: use o link ou o código.")
    );
  } else {
    const qr = qrcode(0, link.length > QR_LEVEL_L_THRESHOLD ? "L" : "M");
    qr.addData(link);
    qr.make();

    const qrBox = createElement("div", "tactical-share-qr");
    const img = document.createElement("img");
    img.src = qr.createDataURL(6, 0);
    img.alt = "QR code do mapa";
    qrBox.appendChild(img);
    panel.appendChild(qrBox);
    panel.appendChild(
      createElement(
        "p",
        "tactical-share-meta",
        `Aponte a câmera do celular. Código com ${code.length} caracteres (link: ${link.length}).`
      )
    );
  }

  const statusNode = createElement("p", "tactical-share-status");
  statusNode.setAttribute("role", "status");

  const actions = createElement("div", "tactical-share-actions");
  const canShare = typeof navigator.share === "function";
  const shareButton = createActionButton(
    canShare ? "Compartilhar link" : "Copiar link",
    "extended-action is-compact",
    async () => {
      if (canShare) {
        try {
          await navigator.share({ title: "Mapa tático", url: link });
          return;
        } catch (error) {
          if (error?.name === "AbortError") return;
        }
      }
      await copyText(link, statusNode, "Link copiado.");
    }
  );
  const copyCodeButton = createActionButton(
    "Copiar código",
    "extended-action is-compact",
    () => copyText(code, statusNode, "Código copiado.")
  );
  actions.append(shareButton, copyCodeButton);
  panel.append(actions, statusNode);

  panel.appendChild(
    createElement(
      "p",
      "tactical-share-meta",
      "A foto leva terreno, clima, objetivos e a posição das peças. Nomes dos inimigos, armadilhas e criaturas escondidas ficam de fora."
    )
  );

  function close() {
    if (dialog.open) dialog.close();
  }

  const footer = createElement("div", "tactical-share-footer");
  footer.appendChild(createActionButton("Fechar", "extended-action is-compact", close));
  panel.appendChild(footer);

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
    if (trigger && typeof trigger.focus === "function") trigger.focus();
  });

  document.body.appendChild(dialog);
  dialog.showModal();
}

export function openPlayerMap(playerScene) {
  const tacticalMap = {
    ...readTacticalTheme(playerScene),
    scene: {
      width: playerScene.width,
      height: playerScene.height,
      terrain: playerScene.terrain,
      terrainBase: playerScene.terrainBase,
      features: playerScene.features,
      markers: playerScene.markers,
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
  openTacticalMapFullscreen(tacticalMap, { state, mode: "players" });
}

export function openImportDialog({ trigger } = {}) {
  const dialog = createElement("dialog", "tactical-share-dialog");
  const panel = createElement("div", "tactical-share-panel");
  const title = createElement("h2", null, "Importar mapa");

  const label = createElement("label", "tactical-share-label", "Cole o código ou o link recebido:");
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
  const openButton = createActionButton("Abrir mapa", "extended-action is-compact", async () => {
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
