import "./houses.css";
import { assetUrl } from "../assetUrl.js";
import { DISTRICTS, FURNITURE, HOUSE_TYPES, PORTES, ROOMS } from "./houseData.js";
import { freeSlots, maxGargoyles, roomBenefits, security, upgradeCost } from "./houseRules.js";
import { EMPTY_COLLECTION, loadHouses, parseHousesFile, saveHouses, serializeHouses } from "./houseStorage.js";
import { renderHouse } from "./houseView.js";
import { renderNewHouse } from "./newHouseScreen.js";
import { renderAction } from "./houseActions.js";

const DISTRICT_MAP = new Map(DISTRICTS.map((d) => [d.id, d]));
const TYPE_MAP = new Map(HOUSE_TYPES.map((t) => [t.id, t]));
const PORTE_MAP = new Map(PORTES.map((p) => [p.id, p]));
const ROOM_MAP = new Map(ROOMS.map((r) => [r.id, r]));
const FURNITURE_MAP = new Map(FURNITURE.map((f) => [f.id, f]));

const TYPE_SHORT = {
  "centro-de-poder": "+1 PM",
  empreendimento: "rende T$ por intervalo",
  esconderijo: "+1 em resistências",
  fortificacao: "+5 segurança, +1 Defesa",
  movel: "+1,5 m de deslocamento",
  residencia: "+3 PV e prato especial",
};

const MAX_UNDO = 20;

function formatTs(value) {
  return `T$ ${value.toLocaleString("pt-BR")}`;
}

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function buildCloseButton(onClose) {
  const close = el("button", "icon-button");
  close.type = "button";
  close.setAttribute("aria-label", "Fechar");
  close.dataset.housesClose = "";
  const icon = document.createElement("img");
  icon.src = assetUrl("/assets/icons/close-modal.svg");
  icon.alt = "";
  close.append(icon);
  close.addEventListener("click", onClose);
  return close;
}

function furnitureDescription(furnDef, roomDef, skillKey) {
  if (furnDef.choosesSkill) {
    const match = roomDef.effects.find((e) => e.skill && e.key === skillKey);
    return match ? match.text.replace("{v}", String(match.value ?? 1)) : "";
  }
  const list = furnDef.byRoom?.[roomDef.id] ?? furnDef.effects ?? [];
  return list.map((e) => e.text.replace("{v}", String(e.value ?? ""))).join("; ");
}

function resolveSelectedRoom(house, selectedSlot) {
  if (typeof selectedSlot === "string") {
    return house.rooms.find((r) => r.id === selectedSlot) ?? null;
  }
  if (typeof selectedSlot === "number") {
    return house.rooms[selectedSlot] ?? null;
  }
  return null;
}

export async function openHousesDialog(dialog) {
  if (!dialog.open) dialog.showModal();

  const shell = el("div", "houses-shell");
  dialog.replaceChildren(shell);

  let houses = [];
  let selectedHouseId = null;
  let selectedSlot = 0;
  let mode = "view"; // "view" | "new"
  let saveError = false;
  let loadError = "";
  let confirmReset = false;
  let importError = "";
  let pendingImport = null; // { houses }
  let activeAction = null; // { kind, roomId?, resident? }
  const undoStack = [];

  const fileInput = document.createElement("input");
  fileInput.type = "file";
  fileInput.accept = ".json,application/json";
  fileInput.hidden = true;
  fileInput.dataset.housesImportInput = "";

  function currentHouse() {
    return houses.find((h) => h.id === selectedHouseId) ?? houses[0] ?? null;
  }

  function resolveNextSlot(prevHouse, nextHouse) {
    if (!nextHouse) return 0;
    if (prevHouse && prevHouse.id === nextHouse.id && nextHouse.rooms.length > prevHouse.rooms.length) {
      const prevIds = new Set(prevHouse.rooms.map((r) => r.id));
      const added = nextHouse.rooms.find((r) => !prevIds.has(r.id));
      if (added) return added.id;
    }
    if (typeof selectedSlot === "string" && nextHouse.rooms.some((r) => r.id === selectedSlot)) {
      return selectedSlot;
    }
    const maxSlots = PORTE_MAP.get(nextHouse.porte)?.slots ?? 0;
    if (typeof selectedSlot === "number" && selectedSlot >= 0 && selectedSlot < maxSlots) {
      return selectedSlot;
    }
    return nextHouse.rooms[0]?.id ?? 0;
  }

  async function persistHouses(nextHouses) {
    try {
      await saveHouses({ version: 1, houses: nextHouses });
      if (saveError) {
        saveError = false;
        render();
      }
    } catch {
      saveError = true;
      render();
    }
  }

  async function commit(nextHouses, nextSelectedHouseId) {
    const prevHouse = currentHouse();
    if (undoStack.length >= MAX_UNDO) undoStack.shift();
    undoStack.push({ houses, selectedHouseId });

    houses = nextHouses;
    selectedHouseId = nextSelectedHouseId;
    const active = currentHouse();
    selectedSlot = resolveNextSlot(prevHouse, active);
    activeAction = null;
    importError = "";
    pendingImport = null;
    mode = houses.length === 0 ? "new" : "view";
    render();

    await persistHouses(houses);
  }

  async function undo() {
    if (undoStack.length === 0) return;
    const prev = undoStack.pop();
    houses = prev.houses;
    selectedHouseId = prev.selectedHouseId;
    const active = currentHouse();
    selectedSlot = resolveNextSlot(null, active);
    activeAction = null;
    importError = "";
    pendingImport = null;
    mode = houses.length === 0 ? "new" : "view";
    render();

    await persistHouses(houses);
  }

  function exportHouses() {
    const json = serializeHouses({ version: 1, houses });
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "casas-em-praxis.json";
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  fileInput.addEventListener("change", async () => {
    const file = fileInput.files?.[0];
    fileInput.value = "";
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = parseHousesFile(text);
      importError = "";
      if (loadError) {
        loadError = "";
        confirmReset = false;
        houses = parsed.houses;
        selectedHouseId = houses[0]?.id ?? null;
        selectedSlot = houses[0]?.rooms[0]?.id ?? 0;
        mode = houses.length === 0 ? "new" : "view";
        render();
        await persistHouses(houses);
        return;
      }
      pendingImport = { houses: parsed.houses };
      render();
    } catch (error) {
      importError = error?.message || "Não foi possível importar o arquivo.";
      pendingImport = null;
      render();
    }
  });

  function renderLoadError() {
    const header = el("header", "houses-header");
    const title = el("h2", "", "Casas em Práxis");
    title.id = "housesDialogTitle";
    header.append(title, el("span", "houses-spacer"), buildCloseButton(() => dialog.close()));

    const card = el("div", "houses-load-error");
    card.setAttribute("role", "alert");
    card.append(el("h3", "", "Não foi possível abrir as casas salvas"), el("p", "", loadError));

    if (importError) {
      const errMsg = el("p", "houses-import-error", importError);
      errMsg.setAttribute("role", "status");
      card.append(errMsg);
    }

    if (confirmReset) {
      card.append(el("p", "", "Isso apaga o dado corrompido deste aparelho. Deseja começar de novo?"));
      const row = el("div", "houses-form-actions");
      const cancelBtn = el("button", "houses-btn", "Cancelar");
      cancelBtn.type = "button";
      cancelBtn.addEventListener("click", () => {
        confirmReset = false;
        render();
      });
      const confirmBtn = el("button", "houses-btn is-primary", "Confirmar");
      confirmBtn.type = "button";
      confirmBtn.addEventListener("click", async () => {
        confirmBtn.disabled = true;
        cancelBtn.disabled = true;
        loadError = "";
        confirmReset = false;
        houses = [];
        selectedHouseId = null;
        selectedSlot = 0;
        mode = "new";
        render();
        await persistHouses(EMPTY_COLLECTION.houses);
      });
      row.append(cancelBtn, confirmBtn);
      card.append(row);
    } else {
      const row = el("div", "houses-form-actions");
      const importBtn = el("button", "houses-btn is-primary", "Importar casas");
      importBtn.type = "button";
      importBtn.addEventListener("click", () => fileInput.click());

      const resetBtn = el("button", "houses-btn", "Começar de novo");
      resetBtn.type = "button";
      resetBtn.addEventListener("click", () => {
        confirmReset = true;
        render();
      });
      row.append(importBtn, resetBtn);
      card.append(row);
    }

    shell.replaceChildren(header, card, fileInput);
  }

  function openAction(kind, extra = {}) {
    activeAction = { kind, ...extra };
    render();
  }

  function renderRoomCard(house) {
    const card = el("div", "houses-room-card");
    const porteDef = PORTES.find((p) => p.id === house.porte);
    const room = resolveSelectedRoom(house, selectedSlot);

    if (room) {
      const roomDef = ROOM_MAP.get(room.room);
      card.append(el("h4", "", roomDef.name));
      if (room.owners?.length > 0) {
        card.append(el("div", "houses-room-owner", `Cômodo de ${room.owners.join(" e ")}`));
      }
      if (room.damaged) {
        card.append(el("div", "houses-room-damaged", "Danificado — sem bônus até o reparo."));
      }

      const benefits = roomBenefits(house, room.id);
      if (benefits.length > 0) {
        const list = el("ul", "houses-room-benefits");
        for (const text of benefits) {
          list.append(el("li", "", text));
        }
        card.append(list);
      } else if (roomDef.security) {
        card.append(el("p", "", `A base recebe +${roomDef.security} em segurança.`));
      } else if (roomDef.note) {
        card.append(el("p", "", roomDef.note));
      }

      if (room.furniture?.length > 0) {
        const furnBox = el("div", "houses-room-furn");
        for (const item of room.furniture) {
          const furnDef = FURNITURE_MAP.get(item.item);
          if (!furnDef) continue;
          const line = el("p");
          const desc = furnitureDescription(furnDef, roomDef, item.skill);
          line.append(
            el("strong", "", `Mobília: ${furnDef.name}. `),
            document.createTextNode(desc ? `${desc} (Heróis de Arton p. ${furnDef.page})` : `Heróis de Arton p. ${furnDef.page}`),
          );
          furnBox.append(line);
        }
        card.append(furnBox);
      }

      card.append(el("div", "houses-room-src", `Heróis de Arton p. ${roomDef.page}`));

      const roomActions = el("div", "houses-room-actions");
      if (room.damaged) {
        const repairBtn = el("button", "houses-btn is-primary", "Reparar");
        repairBtn.type = "button";
        repairBtn.addEventListener("click", () => openAction("repair", { roomId: room.id }));
        roomActions.append(repairBtn);
      }
      const furnBtn = el("button", "houses-btn", "Mobília");
      furnBtn.type = "button";
      furnBtn.addEventListener("click", () => openAction("furniture", { roomId: room.id }));

      const ownersBtn = el("button", "houses-btn", "Donos");
      ownersBtn.type = "button";
      ownersBtn.addEventListener("click", () => openAction("owners", { roomId: room.id }));

      const removeBtn = el("button", "houses-btn is-danger", "Remover cômodo");
      removeBtn.type = "button";
      removeBtn.addEventListener("click", () => openAction("removeRoom", { roomId: room.id }));

      roomActions.append(furnBtn, ownersBtn, removeBtn);
      card.append(roomActions);
      return card;
    }

    if (porteDef?.slots === 0) {
      card.append(
        el("h4", "", "Casa Mínima"),
        el("p", "", "Esta casa não tem vagas de cômodo. Suba para Modesta para construir cômodos."),
        el("div", "houses-room-src", "Heróis de Arton p. 244"),
      );
      return card;
    }

    card.append(
      el("h4", "", "Vaga livre"),
      el("p", "", "Escolha um cômodo do livro quando quiser construir."),
      el("div", "houses-room-src", "Heróis de Arton p. 246"),
    );
    const buildSlotBtn = el("button", "houses-btn is-primary", "Construir nesta vaga");
    buildSlotBtn.type = "button";
    buildSlotBtn.addEventListener("click", () => openAction("build"));
    card.append(buildSlotBtn);
    return card;
  }

  function renderView() {
    const house = currentHouse();
    if (!house) {
      mode = "new";
      render();
      return;
    }

    const header = el("header", "houses-header");
    const title = el("h2", "", "Casas em Práxis");
    title.id = "housesDialogTitle";

    const tabs = el("div", "houses-tabs");
    for (const h of houses) {
      const tab = el("button", "houses-tab", h.name);
      tab.type = "button";
      tab.dataset.houseId = h.id;
      tab.setAttribute("aria-pressed", String(h.id === house.id));
      tab.addEventListener("click", () => {
        selectedHouseId = h.id;
        selectedSlot = h.rooms[0]?.id ?? 0;
        activeAction = null;
        render();
      });
      tabs.append(tab);
    }

    const addTab = el("button", "houses-tab is-add", "+ Nova casa");
    addTab.type = "button";
    addTab.addEventListener("click", () => {
      mode = "new";
      activeAction = null;
      render();
    });
    tabs.append(addTab);

    const headerTools = el("div", "houses-header-tools");
    const undoBtn = el("button", "houses-header-btn", "Desfazer");
    undoBtn.type = "button";
    undoBtn.disabled = undoStack.length === 0;
    undoBtn.addEventListener("click", () => {
      void undo();
    });

    const exportBtn = el("button", "houses-header-btn", "Exportar casas");
    exportBtn.type = "button";
    exportBtn.addEventListener("click", exportHouses);

    const importBtn = el("button", "houses-header-btn", "Importar casas");
    importBtn.type = "button";
    importBtn.addEventListener("click", () => fileInput.click());

    headerTools.append(undoBtn, exportBtn, importBtn);
    header.append(title, tabs, headerTools, buildCloseButton(() => dialog.close()));

    const children = [header, fileInput];
    if (saveError) {
      const banner = el(
        "p",
        "houses-save-error",
        "Não foi possível salvar neste aparelho. Exporte as casas para não perder.",
      );
      banner.setAttribute("role", "status");
      children.push(banner);
    }

    if (importError) {
      const errBanner = el("p", "houses-import-error", importError);
      errBanner.setAttribute("role", "status");
      children.push(errBanner);
    }

    if (pendingImport) {
      const confirmBanner = el("div", "houses-import-confirm");
      confirmBanner.setAttribute("role", "alertdialog");
      confirmBanner.append(el("span", "", `Substituir as ${houses.length} casas deste aparelho?`));
      const btnRow = el("div", "houses-import-confirm-btns");
      const cancelImp = el("button", "houses-btn", "Cancelar");
      cancelImp.type = "button";
      cancelImp.addEventListener("click", () => {
        pendingImport = null;
        render();
      });
      const okImp = el("button", "houses-btn is-primary", "Confirmar importação");
      okImp.type = "button";
      okImp.addEventListener("click", async () => {
        okImp.disabled = true;
        cancelImp.disabled = true;
        const imported = pendingImport.houses;
        await commit(imported, imported[0]?.id ?? null);
      });
      btnRow.append(cancelImp, okImp);
      confirmBanner.append(btnRow);
      children.push(confirmBanner);
    }

    const main = el("div", "houses-view-main");
    const stage = el("section", "houses-stage");
    const svg = renderHouse(house, {
      selected: selectedSlot,
      onSelect: (slot) => {
        selectedSlot = slot.roomId ?? slot.index;
        activeAction = null;
        render();
      },
    });
    const hint = el(
      "p",
      "houses-stage-hint",
      "Toque num cômodo para ver o benefício. Vagas tracejadas ainda podem ser construídas.",
    );
    stage.append(svg, hint);

    const panel = el("aside", "houses-panel");
    const meta = el("div", "houses-meta");
    const districtName = house.type === "movel" ? "Base móvel" : DISTRICT_MAP.get(house.district)?.name ?? "";
    const typeDef = TYPE_MAP.get(house.type);
    const porteDef = PORTE_MAP.get(house.porte);
    const slotText =
      porteDef.slots === 0 ? "sem vagas" : `${house.rooms.length} de ${porteDef.slots} cômodos`;

    meta.append(
      el("h3", "", house.name),
      el("div", "houses-meta-line", `${districtName} · ${typeDef.name} · ${porteDef.name} (${slotText})`),
    );

    const chips = el("div", "houses-chips");
    const chipSec = el("span", "houses-chip");
    chipSec.append(document.createTextNode("Segurança "), el("strong", "", String(security(house))));
    const chipUpkeep = el("span", "houses-chip");
    chipUpkeep.append(
      document.createTextNode("Manutenção "),
      el("strong", "", formatTs(porteDef.upkeep)),
      document.createTextNode(" por entrada"),
    );
    const chipType = el("span", "houses-chip");
    chipType.append(document.createTextNode("Tipo: "), el("strong", "", TYPE_SHORT[house.type] ?? typeDef.name));
    chips.append(chipSec, chipUpkeep, chipType);

    if (house.gargoyles > 0) {
      const chipGarg = el("span", "houses-chip");
      chipGarg.append(document.createTextNode("Gárgulas: "), el("strong", "", String(house.gargoyles)));
      chips.append(chipGarg);
    }
    meta.append(chips);

    const resRow = el("div", "houses-chips");
    for (const resident of house.residents) {
      const resBtn = el("button", "houses-chip is-clickable", resident);
      resBtn.type = "button";
      resBtn.addEventListener("click", () => openAction("residentBenefits", { resident }));
      resRow.append(resBtn);
    }
    const editResBtn = el("button", "houses-chip is-clickable", "Moradores");
    editResBtn.type = "button";
    editResBtn.addEventListener("click", () => openAction("residents"));
    resRow.append(editResBtn);
    meta.append(resRow);

    if (activeAction) {
      const actionEl = renderAction(activeAction.kind, {
        house,
        roomId: activeAction.roomId ?? null,
        houses,
        resident: activeAction.resident ?? "",
        onDone: async (nextHouse) => {
          if (nextHouse === null) {
            const remaining = houses.filter((h) => h.id !== house.id);
            await commit(remaining, remaining[0]?.id ?? null);
            return;
          }
          const nextList = houses.map((h) => (h.id === house.id ? nextHouse : h));
          await commit(nextList, house.id);
        },
        onCancel: () => {
          activeAction = null;
          render();
        },
      });
      const note = el("p", "houses-panel-note", "Regras: Heróis de Arton p. 244–251 · Regra de Práxis");
      panel.append(meta, actionEl, note);
    } else {
      const panelActions = el("div", "houses-panel-actions");
      if (freeSlots(house) > 0) {
        const buildBtn = el("button", "houses-btn is-primary", "Construir cômodo");
        buildBtn.type = "button";
        buildBtn.addEventListener("click", () => openAction("build"));
        panelActions.append(buildBtn);
      }
      if (upgradeCost(house)) {
        const upgBtn = el("button", "houses-btn", "Subir de porte");
        upgBtn.type = "button";
        upgBtn.addEventListener("click", () => openAction("upgrade"));
        panelActions.append(upgBtn);
      }
      const refBtn = el("button", "houses-btn", "Reformar");
      refBtn.type = "button";
      refBtn.addEventListener("click", () => openAction("reform"));
      panelActions.append(refBtn);

      if (maxGargoyles(house) > 0) {
        const gargBtn = el("button", "houses-btn", "Gárgulas");
        gargBtn.type = "button";
        gargBtn.addEventListener("click", () => openAction("gargoyles"));
        panelActions.append(gargBtn);
      }

      const upkeepBtn = el("button", "houses-btn", "Nova entrada");
      upkeepBtn.type = "button";
      upkeepBtn.addEventListener("click", () => openAction("upkeep"));
      panelActions.append(upkeepBtn);

      const delBtn = el("button", "houses-btn is-danger", "Excluir casa");
      delBtn.type = "button";
      delBtn.addEventListener("click", () => openAction("deleteHouse"));

      const note = el("p", "houses-panel-note", "Regras: Heróis de Arton p. 244–251 · Regra de Práxis");
      panel.append(meta, panelActions, renderRoomCard(house), delBtn, note);
    }

    main.append(stage, panel);
    children.push(main);
    shell.replaceChildren(...children);
  }

  function render() {
    if (loadError) {
      renderLoadError();
      return;
    }
    if (mode === "new") {
      const screen = renderNewHouse({
        onCreate: async (house) => {
          await commit([...houses, house], house.id);
        },
        onCancel: houses.length > 0 ? () => {
          mode = "view";
          render();
        } : null,
        onClose: () => dialog.close(),
      });
      if (saveError) {
        const banner = el(
          "p",
          "houses-save-error",
          "Não foi possível salvar neste aparelho. Exporte as casas para não perder.",
        );
        banner.setAttribute("role", "status");
        shell.replaceChildren(banner, screen);
      } else {
        shell.replaceChildren(screen);
      }
      return;
    }
    renderView();
  }

  try {
    const collection = await loadHouses();
    houses = collection.houses.slice();
    if (houses.length === 0) {
      mode = "new";
      selectedHouseId = null;
    } else {
      mode = "view";
      selectedHouseId = houses[0].id;
      selectedSlot = houses[0].rooms[0]?.id ?? 0;
    }
  } catch (error) {
    loadError = error?.message || "Não foi possível carregar as casas.";
  }

  render();
}
