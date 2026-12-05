import { TABLE_IDS } from "./party.js";
import { MEEPLE_SPECS, createMeepleSvg } from "./planes/meeples.js";

function legendText(count) {
  return `Quem está na mesa: ${count} ${count === 1 ? "jogador" : "jogadores"}`;
}

export function createPartyPicker({ container, onChange }) {
  const legend = document.createElement("legend");
  const row = document.createElement("div");
  row.className = "party-picker-row";
  const status = document.createElement("p");
  status.className = "party-picker-status";
  status.setAttribute("role", "status");

  let activeIds = new Set(TABLE_IDS.slice(0, 4));
  const buttons = new Map();

  function renderSelection() {
    legend.textContent = legendText(activeIds.size);
    for (const [id, button] of buttons) {
      button.setAttribute("aria-pressed", String(activeIds.has(id)));
    }
  }

  for (const id of TABLE_IDS) {
    const spec = MEEPLE_SPECS[id];
    const button = document.createElement("button");
    button.type = "button";
    button.className = "party-picker-btn";
    button.dataset.partyId = id;
    button.setAttribute("aria-label", spec.name);
    button.title = spec.name;
    button.appendChild(createMeepleSvg(id));

    button.addEventListener("click", () => {
      if (activeIds.has(id)) {
        if (activeIds.size === 1) {
          status.textContent = "Pelo menos um jogador precisa estar na mesa.";
          return;
        }
        const next = TABLE_IDS.filter((item) => item !== id && activeIds.has(item));
        if (onChange?.(next) === false) {
          status.textContent = `${spec.name} está num evento começado. Termine o evento antes.`;
          return;
        }
        activeIds = new Set(next);
        status.textContent = "";
        renderSelection();
        return;
      }

      const next = TABLE_IDS.filter((item) => item === id || activeIds.has(item));
      if (onChange?.(next) === false) return;
      activeIds = new Set(next);
      status.textContent = "";
      renderSelection();
    });

    buttons.set(id, button);
    row.appendChild(button);
  }

  container.replaceChildren(legend, row, status);
  renderSelection();

  return {
    setParty(ids) {
      activeIds = new Set(ids);
      status.textContent = "";
      renderSelection();
    }
  };
}
