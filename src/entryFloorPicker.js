import { createElement } from "./dom.js";
import { formatTs } from "./format.js";

/** Escolha do andar de entrada na tela inicial. Só aparece nas faixas com `entries` no perfil. */
export function createEntryFloorPicker(field) {
  let rangeId = null;
  let currentEntries = [];
  const note = createElement("p", "entry-floor-note");
  note.setAttribute("aria-live", "polite");
  field.addEventListener("change", renderNote);

  /** Aviso da entrada marcada. O app só informa: custo, nível e aviso ficam com o mestre. */
  function renderNote() {
    const entry = currentEntries.find(({ floor }) => floor === getFloor());
    if (!entry) return;
    note.textContent = entry.notice;
  }

  /** Trocar de faixa volta à primeira entrada; escolher a mesma faixa de novo mantém a escolha. */
  function setProfile({ id, entries }) {
    if (id === rangeId) return;
    rangeId = id;
    field.querySelectorAll(".entry-floor").forEach((option) => option.remove());
    field.hidden = !entries;
    currentEntries = entries ?? [];
    note.remove();

    currentEntries.forEach(({ floor, level, detail, cost }, index) => {
      const option = createElement("label", "entry-floor");
      const input = createElement("input");
      input.type = "radio";
      input.name = "entryFloor";
      input.value = String(floor);
      input.defaultChecked = index === 0;
      const box = createElement("span", "entry-floor-box");
      box.append(
        createElement("strong", null, String(floor)),
        createElement("small", null, `${detail} · nível ${level}`),
        createElement("small", "entry-floor-cost", `${formatTs(cost.group)} (+${formatTs(cost.extra)} por extra)`)
      );
      option.append(input, box);
      field.appendChild(option);
    });
    if (entries) field.querySelector("legend").after(note);
    renderNote();
  }

  /** Andar escolhido, ou null se a faixa não tem entradas. */
  function getFloor() {
    const checked = field.querySelector("input:checked");
    return checked ? Number(checked.value) : null;
  }

  return { setProfile, getFloor };
}
