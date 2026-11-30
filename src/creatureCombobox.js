import { highlightParts, limitOptions } from "./creatureComboboxModel.js";

/**
 * Controla o campo único de busca e escolha de criatura com padrão ARIA combobox.
 */
export function createCreatureCombobox({ input, list, chosen, clear, hint, onChange }) {
  let options = [];
  let visibleOptions = [];
  let hiddenCount = 0;
  let chosenOption = null;
  let queryText = "";
  let activeIndex = -1;
  let open = false;

  function renderBox() {
    if (chosenOption) {
      input.hidden = true;
      input.dataset.creatureId = chosenOption.id;
      chosen.hidden = false;
      chosen.textContent = `${chosenOption.label} · ND ${chosenOption.challengeLabel}`;
    } else {
      input.hidden = false;
      input.dataset.creatureId = "";
      chosen.hidden = true;
      chosen.textContent = "";
    }
    clear.hidden = !chosenOption && !queryText;
  }

  function createHighlightedName(label) {
    const nameEl = document.createElement("span");
    nameEl.className = "creature-combobox-name";
    for (const part of highlightParts(label, queryText)) {
      if (part.match) {
        const mark = document.createElement("mark");
        mark.textContent = part.text;
        nameEl.append(mark);
      } else {
        nameEl.append(document.createTextNode(part.text));
      }
    }
    return nameEl;
  }

  function renderList() {
    list.replaceChildren();
    if (!open) {
      list.hidden = true;
      input.setAttribute("aria-expanded", "false");
      input.removeAttribute("aria-activedescendant");
      return;
    }

    list.hidden = false;
    input.setAttribute("aria-expanded", "true");

    if (visibleOptions.length === 0) {
      const emptyItem = document.createElement("li");
      emptyItem.className = "creature-combobox-empty";
      const trimmed = queryText.trim();
      emptyItem.textContent = trimmed
        ? `Nenhuma ficha com "${trimmed}".`
        : "Nenhuma ficha com esses filtros.";
      list.append(emptyItem);
      input.removeAttribute("aria-activedescendant");
      return;
    }

    const prefix = list.id || "creatureCombobox";
    visibleOptions.forEach((option, index) => {
      const item = document.createElement("li");
      item.id = `${prefix}-opt-${index}`;
      item.setAttribute("role", "option");
      item.setAttribute("aria-selected", String(index === activeIndex));

      const meta = document.createElement("span");
      meta.className = "creature-combobox-meta";
      meta.title = option.bookName;

      const nd = document.createElement("span");
      nd.className = "creature-combobox-nd";
      nd.textContent = `ND ${option.challengeLabel}`;
      meta.append(nd, `${option.typeLabel} · ${option.bookAbbreviation}`);

      item.append(createHighlightedName(option.label), meta);
      item.addEventListener("pointerdown", (event) => {
        event.preventDefault();
        choose(option);
      });
      list.append(item);
    });

    if (hiddenCount > 0) {
      const moreItem = document.createElement("li");
      moreItem.className = "creature-combobox-more";
      moreItem.textContent = `…e mais ${hiddenCount}. Digite mais letras ou use os filtros.`;
      list.append(moreItem);
    }

    const activeItem = activeIndex >= 0 ? list.children[activeIndex] : null;
    if (activeItem) {
      activeItem.scrollIntoView({ block: "nearest" });
      input.setAttribute("aria-activedescendant", activeItem.id);
    } else {
      input.removeAttribute("aria-activedescendant");
    }
  }

  function choose(option) {
    chosenOption = option;
    queryText = "";
    input.value = "";
    open = false;
    activeIndex = -1;
    renderBox();
    renderList();
    onChange?.();
  }

  function resetState({ keepOpen = false } = {}) {
    chosenOption = null;
    queryText = "";
    input.value = "";
    open = keepOpen;
    activeIndex = -1;
    renderBox();
    renderList();
  }

  chosen.addEventListener("click", () => {
    chosenOption = null;
    open = true;
    activeIndex = -1;
    renderBox();
    renderList();
    onChange?.();
    input.focus();
  });

  chosen.addEventListener("keydown", (event) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      chosen.click();
    }
  });

  input.addEventListener("focus", () => {
    open = true;
    renderList();
  });

  input.addEventListener("blur", () => {
    open = false;
    activeIndex = -1;
    renderList();
  });

  input.addEventListener("input", () => {
    queryText = input.value;
    open = true;
    activeIndex = -1;
    renderBox();
    onChange?.();
  });

  input.addEventListener("keydown", (event) => {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      open = true;
      if (visibleOptions.length > 0) {
        activeIndex = Math.min(activeIndex + 1, visibleOptions.length - 1);
      }
      renderList();
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      if (visibleOptions.length > 0) {
        activeIndex = Math.max(activeIndex - 1, 0);
      }
      renderList();
    } else if (event.key === "Enter" && open && activeIndex >= 0 && visibleOptions[activeIndex]) {
      event.preventDefault();
      choose(visibleOptions[activeIndex]);
    } else if (event.key === "Escape" && open) {
      event.preventDefault();
      event.stopPropagation();
      open = false;
      activeIndex = -1;
      renderList();
    }
  });

  clear.addEventListener("click", () => {
    resetState({ keepOpen: false });
    onChange?.();
    input.focus();
  });

  renderBox();
  renderList();

  return {
    get value() {
      return chosenOption ? chosenOption.id : "";
    },
    get query() {
      return chosenOption ? "" : queryText;
    },
    setOptions(nextOptions) {
      options = Array.isArray(nextOptions) ? nextOptions : [];
      const limited = limitOptions(options);
      visibleOptions = limited.visible;
      hiddenCount = limited.hiddenCount;
      if (chosenOption) {
        chosenOption = options.find((option) => option.id === chosenOption.id) ?? null;
      }
      if (activeIndex >= visibleOptions.length) {
        activeIndex = visibleOptions.length - 1;
      }
      renderBox();
      renderList();
    },
    setHint({ text, kind }) {
      hint.textContent = text ?? "";
      hint.className = kind === "warn" ? "creature-combobox-hint warn" : "creature-combobox-hint";
    },
    clear() {
      resetState({ keepOpen: false });
    }
  };
}
