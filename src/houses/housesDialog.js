import "./houses.css";
import { assetUrl } from "../assetUrl.js";
import { DISTRICTS, FURNITURE, HOUSE_TYPES, PORTES, ROOMS } from "./houseData.js";
import { roomBenefits, security } from "./houseRules.js";
import { loadHouses, saveHouses } from "./houseStorage.js";
import { renderHouse } from "./houseView.js";
import { renderNewHouse } from "./newHouseScreen.js";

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
  const undoStack = [];

  function currentHouse() {
    return houses.find((h) => h.id === selectedHouseId) ?? houses[0] ?? null;
  }

  async function commit(nextHouses, nextSelectedHouseId) {
    if (undoStack.length >= MAX_UNDO) undoStack.shift();
    undoStack.push({ houses, selectedHouseId });

    houses = nextHouses;
    selectedHouseId = nextSelectedHouseId;
    const active = currentHouse();
    selectedSlot = active?.rooms[0]?.id ?? 0;
    mode = houses.length === 0 ? "new" : "view";
    render();

    try {
      await saveHouses({ version: 1, houses });
      if (saveError) {
        saveError = false;
        render();
      }
    } catch {
      saveError = true;
      render();
    }
  }

  function renderLoadError() {
    const header = el("header", "houses-header");
    const title = el("h2", "", "Casas em Práxis");
    title.id = "housesDialogTitle";
    header.append(title, el("span", "houses-spacer"), buildCloseButton(() => dialog.close()));

    const card = el("div", "houses-load-error");
    card.setAttribute("role", "alert");
    card.append(el("h3", "", "Não foi possível abrir as casas salvas"), el("p", "", loadError));

    shell.replaceChildren(header, card);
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
        render();
      });
      tabs.append(tab);
    }

    const addTab = el("button", "houses-tab is-add", "+ Nova casa");
    addTab.type = "button";
    addTab.addEventListener("click", () => {
      mode = "new";
      render();
    });
    tabs.append(addTab);

    header.append(title, tabs, buildCloseButton(() => dialog.close()));

    const children = [header];
    if (saveError) {
      const banner = el(
        "p",
        "houses-save-error",
        "Não foi possível salvar neste aparelho. Exporte as casas para não perder.",
      );
      banner.setAttribute("role", "status");
      children.push(banner);
    }

    const main = el("div", "houses-view-main");
    const stage = el("section", "houses-stage");
    const svg = renderHouse(house, {
      selected: selectedSlot,
      onSelect: (slot) => {
        selectedSlot = slot.roomId ?? slot.index;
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

    if (house.residents.length > 0) {
      const resChips = el("div", "houses-chips");
      for (const resident of house.residents) {
        resChips.append(el("span", "houses-chip", resident));
      }
      meta.append(resChips);
    }

    const note = el("p", "houses-panel-note", "Regras: Heróis de Arton p. 244–251 · Regra de Práxis");
    panel.append(meta, renderRoomCard(house), note);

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
