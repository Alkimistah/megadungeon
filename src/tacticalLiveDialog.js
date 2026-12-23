import qrcode from "./vendor/qrcode.js";
import { createActionButton, createElement } from "./dom.js";
import { buildLiveLink } from "./tacticalLiveClient.js";
import { liveMaster } from "./tacticalLiveMaster.js";
import { createSightField } from "./tacticalSightField.js";

const STATUS_TEXT = {
  connecting: "Conectando…",
  offline: "Sem conexão. O app tenta de novo sozinho, e o mapa continua funcionando aqui."
};

function describeStatus() {
  if (liveMaster.status !== "online") return STATUS_TEXT[liveMaster.status] ?? "A sala foi encerrada.";
  if (liveMaster.players === 0) return "Ninguém entrou ainda.";
  return liveMaster.players === 1 ? "1 aparelho na sala." : `${liveMaster.players} aparelhos na sala.`;
}

function createQr(link) {
  const qr = qrcode(0, "M");
  qr.addData(link);
  qr.make();
  const box = createElement("div", "tactical-share-qr");
  const img = createElement("img");
  img.src = qr.createDataURL(6, 0);
  img.alt = "QR code para os jogadores entrarem";
  box.appendChild(img);
  return box;
}

/** Janela da sala aberta: convite dos jogadores, visão deles e encerramento. */
export function openLiveDialog({ tacticalMap, state, trigger }) {
  const link = buildLiveLink(liveMaster.code, window.location);
  const dialog = createElement("dialog", "tactical-share-dialog tactical-live-dialog");
  dialog.dataset.playerLink = link;
  const panel = createElement("div", "tactical-share-panel");
  const status = createElement("p", "tactical-share-status");
  status.setAttribute("role", "status");
  const message = createElement("p", "tactical-share-error");
  message.setAttribute("role", "alert");
  const code = createElement("p", "tactical-live-code");
  code.append("Sem câmera? Na tela inicial do app, digite em “Entrar no mapa ao vivo”: ", createElement("strong", null, liveMaster.code));

  const share = createActionButton(navigator.share ? "Compartilhar link" : "Copiar link", "extended-action is-compact is-primary", async () => {
    try {
      if (navigator.share) await navigator.share({ title: "Mapa ao vivo", url: link });
      else {
        await navigator.clipboard.writeText(link);
        share.textContent = "Link copiado";
      }
    } catch (error) {
      if (error?.name !== "AbortError") message.textContent = `Não foi possível copiar. O link é ${link}`;
    }
  });
  const actions = createElement("div", "tactical-share-actions");
  actions.append(share, createActionButton("Encerrar sala", "extended-action is-compact", () => {
    if (!liveMaster.end()) message.textContent = "Sem conexão: a sala ainda não foi encerrada.";
  }));

  const close = () => { if (dialog.open) dialog.close(); };
  const footer = createElement("div", "tactical-share-footer");
  footer.appendChild(createActionButton("Voltar ao mapa", "extended-action is-compact", close));
  panel.append(
    createElement("h2", null, "Mapa ao vivo"),
    createQr(link),
    code,
    status,
    createSightField(tacticalMap, state),
    actions,
    message,
    footer
  );
  dialog.appendChild(panel);

  function update() {
    status.textContent = describeStatus();
    if (liveMaster.status === "off") close();
  }
  const unsubscribe = liveMaster.subscribe(update);
  dialog.addEventListener("click", (event) => { if (event.target === dialog) close(); });
  dialog.addEventListener("close", () => {
    unsubscribe();
    dialog.remove();
    trigger?.focus();
  });
  document.body.appendChild(dialog);
  dialog.showModal();
  update();
}
