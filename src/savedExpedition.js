import { FLOOR_RANGES } from "./floorRanges.js";
import { AutosaveConflictError, clearAutosave, loadAutosave, saveAutosave } from "./sessionAutosave.js";
import { decodeSessionCode, encodeSessionCode } from "./sessionCode.js";
import { validateSession } from "./sessionValidation.js";

export function downloadSession(session, fileName) {
  const file = new Blob([encodeSessionCode(session)], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(file);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  try {
    link.click();
  } finally {
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}

/** Salvamento automático, Continuar e importação da tela inicial. */
export function createSavedExpedition({ elements, getSession, restore, selectRange }) {
  // Falso na tela inicial: nada é gravado até uma expedição começar ou continuar.
  let active = false;
  let savedExpedition;
  // Conteúdo do salvamento automático que o app não conseguiu ler; só é substituído com confirmação.
  let unreadableAutosave = null;
  // Expedição de versão antiga que o app já avisou não poder continuar; substituí-la não pede confirmação.
  let obsoleteAutosave = null;
  // Verdadeiro na tela inicial: a próxima expedição iniciada ou continuada assume o salvamento para esta aba.
  let claimAutosave = true;

  async function save() {
    if (!active) return;
    const claim = claimAutosave;
    claimAutosave = false;
    try {
      await saveAutosave(getSession(), { claim });
      unreadableAutosave = null;
      elements.autosaveError.hidden = true;
    } catch (error) {
      if (claim) claimAutosave = true;
      elements.autosaveError.textContent = error instanceof AutosaveConflictError
        ? "Outra aba assumiu esta expedição, e esta aba parou de salvar. Exporte a sessão se quiser guardar o que fez aqui, ou recarregue a página para ver a expedição que está salva."
        : "O progresso recente não foi salvo no aplicativo. Exporte a sessão para guardar uma cópia.";
      elements.autosaveError.hidden = false;
    }
  }

  function showSessionStatus(message) {
    elements.sessionStatus.textContent = message;
    elements.sessionStatus.hidden = false;
  }

  function showUnreadableAutosave() {
    savedExpedition = null;
    elements.resumeSection.hidden = true;
    showSessionStatus("Não foi possível ler o salvamento automático. Você pode importar o arquivo de sessão.");
    if (!unreadableAutosave) return;
    const button = document.createElement("button");
    button.type = "button";
    button.className = "home-status-action";
    button.textContent = "Baixar cópia do salvamento";
    button.addEventListener("click", () => downloadSession(unreadableAutosave, "mega-dungeon-salvamento-ilegivel.txt"));
    elements.sessionStatus.append(" ", button);
  }

  // Lê o salvamento de novo: outra aba pode ter gravado desde que esta foi aberta.
  async function refreshSavedExpedition() {
    let stored;
    try {
      stored = await loadAutosave();
    } catch {
      unreadableAutosave = null;
      showUnreadableAutosave();
      return;
    }
    if (stored && JSON.stringify(stored) === obsoleteAutosave) stored = null;
    savedExpedition = stored ?? null;
    unreadableAutosave = null;
    if (!stored) return;
    try {
      validateSession(stored, FLOOR_RANGES);
    } catch (error) {
      // Versão antiga dos Planos: continua oferecida, e o Continuar explica por que não abre.
      if (error?.code === "PLANES_OLD_SESSION") return;
      unreadableAutosave = stored;
      showUnreadableAutosave();
    }
  }

  // Verdadeiro quando não há expedição salva ou o usuário aceita substituí-la.
  async function confirmReplaceExpedition() {
    await refreshSavedExpedition();
    if (unreadableAutosave) {
      return window.confirm("Há um salvamento que o app não conseguiu ler, e ele será substituído. Baixe a cópia antes, se quiser guardá-lo. Continuar?");
    }
    if (!savedExpedition) return true;
    const profile = FLOOR_RANGES.find(({ id }) => id === savedExpedition.profile);
    return window.confirm(`A expedição em andamento (${profile.card.name}, Andar ${savedExpedition.floor}) será substituída. Continuar?`);
  }

  async function offerSavedExpedition() {
    elements.rangeConfirm.disabled = true;
    elements.importSessionFile.disabled = true;
    try {
      await refreshSavedExpedition();
      if (!savedExpedition) return;
      const profile = FLOOR_RANGES.find(({ id }) => id === savedExpedition.profile);
      const { floors, card } = profile;
      elements.resumeDetail.textContent = `${card.name} · Andares ${floors[0]}–${floors[floors.length - 1]} · parado no Andar ${savedExpedition.floor}`;
      elements.resumeSection.hidden = false;
      selectRange(profile.id);
    } finally {
      elements.rangeConfirm.disabled = false;
      elements.importSessionFile.disabled = false;
    }
  }

  async function resumeSavedExpedition() {
    await refreshSavedExpedition();
    if (!savedExpedition) {
      elements.resumeSection.hidden = true;
      if (!unreadableAutosave) showSessionStatus("A expedição salva não está mais neste navegador.");
      return;
    }
    try {
      restore(savedExpedition, { keepCombat: true });
      elements.rangeDialog.close();
    } catch (error) {
      if (error?.code === "PLANES_OLD_SESSION") {
        obsoleteAutosave = JSON.stringify(savedExpedition);
        savedExpedition = null;
        elements.resumeSection.hidden = true;
        showSessionStatus("Esta expedição de teste é de uma versão anterior dos Planos e não pode ser continuada. Comece uma nova.");
      } else {
        showSessionStatus("Não foi possível continuar a expedição salva. Você pode importar o arquivo de sessão.");
      }
    }
  }

  async function importSessionFile() {
    const [file] = elements.sessionFile.files;
    if (!file) return;

    // A leitura começa já: o arquivo pode mudar ou sumir enquanto a confirmação está aberta.
    const reading = file.text();
    reading.catch(() => {});
    elements.sessionFile.value = "";
    if (!await confirmReplaceExpedition()) return;
    elements.importSessionFile.disabled = true;
    elements.sessionStatus.hidden = true;
    try {
      const code = await reading;
      if (!elements.rangeDialog.open) return;
      restore(decodeSessionCode(code));
      elements.rangeDialog.close();
    } catch (error) {
      if (elements.rangeDialog.open && error?.code === "PLANES_OLD_SESSION") {
        showSessionStatus("Esta expedição de teste é de uma versão anterior dos Planos e não pode ser continuada. Comece uma nova.");
      } else if (elements.rangeDialog.open) {
        showSessionStatus("Não foi possível importar o arquivo. Selecione um .txt com o código MD1 completo.");
      }
    } finally {
      elements.importSessionFile.disabled = false;
    }
  }

  // Para de gravar e esquece a expedição oferecida em Continuar.
  function release() {
    active = false;
    savedExpedition = null;
    elements.resumeSection.hidden = true;
  }

  return {
    confirmReplace: confirmReplaceExpedition,
    importFile: importSessionFile,
    offer: offerSavedExpedition,
    release,
    resume: resumeSavedExpedition,
    save: () => void save(),
    start() {
      active = true;
    },

    /** A expedição acabou: apaga o salvamento e volta ao estado da tela inicial. */
    async finish() {
      release();
      claimAutosave = true;
      elements.sessionStatus.hidden = true;
      try {
        await clearAutosave();
      } catch {
        // Sem salvamento acessível, a tela inicial segue sem Continuar.
      }
    }
  };
}
