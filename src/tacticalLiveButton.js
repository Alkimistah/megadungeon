import { createActionButton } from "./dom.js";
import { liveMaster } from "./tacticalLiveMaster.js";

/** Botão do mapa em tela cheia: abre a sala, mostra este mapa ou reabre o convite. */
export function createLiveButton(tacticalMap, state) {
  const button = createActionButton("", "extended-action is-compact tactical-live-button", async () => {
    if (button.disabled) return;
    failed = false;
    if (liveMaster.status !== "off") {
      if (liveMaster.isShowing(state, tacticalMap)) await openDialog();
      else liveMaster.show(state, tacticalMap);
      return;
    }
    opening = true;
    update();
    try {
      await liveMaster.start();
    } catch (error) {
      console.error("Falha ao abrir o mapa ao vivo", error);
      failed = true;
    } finally {
      opening = false;
      update();
    }
    if (failed) return;
    liveMaster.show(state, tacticalMap);
    await openDialog();
  });
  let opening = false;
  let failed = false;

  // O gerador de QR só carrega aqui.
  async function openDialog() {
    try {
      const { openLiveDialog } = await import("./tacticalLiveDialog.js");
      openLiveDialog({ tacticalMap, state, trigger: button });
    } catch (error) {
      // A sala está aberta. Se faltou o arquivo, quem avisa é `setupNewVersionNotice`.
      console.error("Falha ao abrir o convite do mapa ao vivo", error);
      button.title = "Não foi possível abrir o convite. Toque para tentar de novo.";
    }
  }

  function update() {
    const showing = liveMaster.isShowing(state, tacticalMap);
    const { status, players } = liveMaster;
    let label = "Ao vivo";
    if (opening) label = "Abrindo a sala…";
    else if (failed) label = "Sem conexão. Tentar de novo";
    else if (status !== "off" && !showing) label = "Mostrar aos jogadores";
    else if (status === "online") label = `Ao vivo · ${players}`;
    else if (showing) label = "Ao vivo · sem conexão";
    if (button.textContent !== label) button.textContent = label;
    button.title = failed ? "O mapa ao vivo precisa de internet. O QR do botão ao lado funciona sem ela." : "Mapa ao vivo para os jogadores";
    button.disabled = opening;
    button.classList.toggle("is-live", showing && status === "online");
  }
  update();
  const unsubscribe = liveMaster.subscribe(update);
  if (liveMaster.canResume(state)) {
    opening = true;
    update();
    void liveMaster.resume(state, tacticalMap).finally(() => {
      opening = false;
      update();
    });
  }
  return { button, unsubscribe };
}
