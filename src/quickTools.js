import { showLoadError } from "./loadError.js";

const loadTreasure = () => import("./treasure/treasureDialog.js");

// Cada ferramenta carrega o próprio módulo no primeiro uso.
const TOOLS = {
  treasure: {
    errorId: "treasureLoadError", name: "os tesouros",
    open: async ({ treasureDialog }) => (await loadTreasure()).openTreasureDialog(treasureDialog)
  },
  city: {
    errorId: "cityLoadError", name: "o guia da cidade",
    open: async ({ praxisDialog }) => (await import("./praxis/praxisDialog.js")).openPraxisDialog(praxisDialog)
  },
  downtime: {
    errorId: "downtimeLoadError", name: "o tempo entre aventuras",
    open: async ({ downtimeDialog }) => (await import("./downtime/downtimeDialog.js")).openDowntimeDialog(downtimeDialog)
  },
  houses: {
    errorId: "housesLoadError", name: "as casas em Práxis",
    open: async ({ housesDialog }) => (await import("./houses/housesDialog.js")).openHousesDialog(housesDialog)
  },
  importMap: {
    errorId: "importMapLoadError", name: "a importação do mapa",
    open: async ({ quickImportMap }) => (await import("./tacticalShareDialog.js")).openImportDialog({ trigger: quickImportMap })
  }
};

async function openTool({ errorId, name, open }, elements) {
  try {
    await open(elements);
  } catch (error) {
    console.error(`Falha ao carregar ${name}`, error);
    showLoadError(errorId, `Não foi possível carregar ${name}. Verifique a conexão e tente de novo.`);
  }
}

/** Liga os botões da tela inicial e o botão de tesouros do rodapé. */
export function bindQuickTools(elements, { openManualEncounter }) {
  // Aberta da tela inicial, a ferramenta usa a paleta bronze dela e não o tema da faixa ativa.
  const bind = (button, dialog, open) => button.addEventListener("click", async () => {
    await open();
    if (!dialog?.open) return;
    dialog.classList.add("is-home-tool");
    dialog.addEventListener("close", () => {
      dialog.classList.remove("is-home-tool");
      button.focus();
    }, { once: true });
  });

  elements.treasureButton.addEventListener("click", () => void openTool(TOOLS.treasure, elements));
  bind(elements.quickTreasure, elements.treasureDialog, () => openTool(TOOLS.treasure, elements));
  bind(elements.quickCity, elements.praxisDialog, () => openTool(TOOLS.city, elements));
  bind(elements.quickDowntime, elements.downtimeDialog, () => openTool(TOOLS.downtime, elements));
  bind(elements.quickHouses, elements.housesDialog, () => openTool(TOOLS.houses, elements));
  bind(elements.quickImportMap, null, () => openTool(TOOLS.importMap, elements));
  bind(elements.quickEncounter, elements.manualEncounterDialog, openManualEncounter);
}

export function prefetchTreasureModule() {
  const prefetch = () => loadTreasure().catch((error) => {
    console.warn("Pré-carga do módulo de tesouros falhou", error);
  });
  if ("requestIdleCallback" in window) window.requestIdleCallback(prefetch);
  else setTimeout(prefetch, 2000);
}
