import { createElement } from "./dom.js";

/** Escolha do andar de entrada na tela inicial. Só aparece nas faixas com `entries` no perfil. */
export function createEntryFloorPicker(field) {
  let rangeId = null;

  /** Trocar de faixa volta à primeira entrada; escolher a mesma faixa de novo mantém a escolha. */
  function setProfile({ id, entries }) {
    if (id === rangeId) return;
    rangeId = id;
    field.querySelectorAll(".entry-floor").forEach((option) => option.remove());
    field.hidden = !entries;

    entries?.forEach(({ floor, level, detail }, index) => {
      const option = createElement("label", "entry-floor");
      const input = createElement("input");
      input.type = "radio";
      input.name = "entryFloor";
      input.value = String(floor);
      input.defaultChecked = index === 0;
      const box = createElement("span", "entry-floor-box");
      box.append(
        createElement("strong", null, String(floor)),
        createElement("small", null, detail),
        createElement("small", null, `Grupo de nível ${level}`)
      );
      option.append(input, box);
      field.appendChild(option);
    });
  }

  /** Andar escolhido, ou null se a faixa não tem entradas. */
  function getFloor() {
    const checked = field.querySelector("input:checked");
    return checked ? Number(checked.value) : null;
  }

  return { setProfile, getFloor };
}
