import qrcode from "./vendor/qrcode.js";
import { createActionButton, createElement } from "./dom.js";
import { getExploredCells } from "./tacticalExplored.js";
import { getPlayerSight } from "./tacticalSight.js";
import { createSightField } from "./tacticalSightField.js";
import { buildPlayerLink, packPlayerScene, toPlayerScene } from "./tacticalShare.js";
import { toShownTraps } from "./tacticalTraps.js";

const MAX_QR_LINK_LENGTH = 2000;
const QR_LEVEL_L_THRESHOLD = 1200;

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

export async function openExportDialog({ tacticalMap, pieces, state, trigger } = {}) {
  const getSight = () => getPlayerSight(tacticalMap, state?.playerSight);
  const playerScene = toPlayerScene(tacticalMap, pieces, {
    sight: getSight(),
    ...(state ? { explored: getExploredCells(state, getSight) } : {}),
    traps: toShownTraps(state?.traps ?? [], tacticalMap.width)
  });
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

  if (state) {
    // A visão vai dentro do código: trocar refaz o QR.
    panel.appendChild(createSightField(tacticalMap, state, () => {
      close();
      void openExportDialog({ tacticalMap, pieces, state, trigger });
    }));
  }

  const statusNode = createElement("p", "tactical-share-status");
  statusNode.setAttribute("role", "status");

  const actions = createElement("div", "tactical-share-actions");
  const canShare = typeof navigator.share === "function";
  const shareButton = createActionButton(
    canShare ? "Compartilhar link" : "Copiar link",
    "extended-action is-compact is-primary",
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
