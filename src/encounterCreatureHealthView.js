import { formatCreatureCatalogName, getCreatureById } from "./creatureCatalog/index.js";
import { calculateCreatureDamage } from "./creatureDefenses.js";
import { damageTypeCatalog } from "./damageTypes.js";
import {
  canAddEncounterCreature,
  getCreatureUnits,
  withCreatureAdded,
  withCreaturesHealthChange,
  withLastHealthChangeUndone
} from "./encounterCreatureHealth.js";
import { getEncounterUnitLabels } from "./tacticalEncounterSession.js";

const groupStateByNode = new WeakMap();
const SCROLL_CONTAINER_SELECTOR = "#nodeDialogContent, .archipelago-encounter-body, .manual-encounter-result, .manual-encounter-dialog, .scene-modal-body, .scene-modal-panel";

function action(label, handler) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "extended-action is-compact";
  button.textContent = label;
  button.addEventListener("click", handler);
  return button;
}

function getCreatureData(item) {
  return item.creatureData ?? getCreatureById(item.creatureId);
}

function formatPreviewDelta(amount, isHeal) {
  if (amount === 0) return "0";
  const abs = Math.abs(amount);
  return isHeal ? `+${abs}` : `−${abs}`;
}

function formatPreview(creature, amount, typeId, magical) {
  const full = calculateCreatureDamage(creature, { amount, typeId: typeId || null, magical, half: false });
  const half = calculateCreatureDamage(creature, { amount, typeId: typeId || null, magical, half: true });
  const review = full.review || half.review;

  if (full.amount === 0 && half.amount === 0 && full.reasons.length === 1 &&
    (full.reasons[0] === "imune" || full.reasons[0] === "só mágico" || full.reasons[0] === "imune a magia")) {
    return { text: full.reasons[0], review };
  }

  const isHeal = full.amount < 0;
  return {
    text: `${formatPreviewDelta(full.amount, isHeal)} · metade ${formatPreviewDelta(half.amount, isHeal)}`,
    review
  };
}

function formatAppliedResult(amount, reasons) {
  if (amount === 0 && reasons.length === 1 &&
    (reasons[0] === "imune" || reasons[0] === "só mágico" || reasons[0] === "imune a magia")) {
    return reasons[0];
  }
  const base = amount === 0 ? "0" : `${amount < 0 ? "+" : "−"}${Math.abs(amount)}`;
  return reasons.length ? `${base} (${reasons.join(", ")})` : base;
}

function captureScrollState(element) {
  const panel = element.closest(".encounter-list-panel");
  const list = panel?.querySelector(".encounter-list");
  const listScrollTop = list ? list.scrollTop : 0;
  const pageScrolls = [];
  let current = element.parentElement;
  while (current) {
    if (current.scrollTop > 0 || current.matches?.(SCROLL_CONTAINER_SELECTOR)) {
      pageScrolls.push({ element: current, scrollTop: current.scrollTop });
    }
    current = current.parentElement;
  }
  return { pageScrolls, listScrollTop };
}

function restoreScrollState(scrollState, newElement) {
  for (const { element, scrollTop } of scrollState.pageScrolls) {
    if (element.isConnected) element.scrollTop = scrollTop;
  }
  const newList = newElement.closest(".encounter-list-panel")?.querySelector(".encounter-list");
  if (newList) newList.scrollTop = scrollState.listScrollTop;
}

function getGroupState(node, encounter, validUnitKeys) {
  const creatureIdsKey = encounter.items
    .filter(item => item.kind === "creature")
    .map(item => item.creatureId)
    .join("|");
  let state = groupStateByNode.get(node);
  if (!state) {
    state = {
      creatureIdsKey,
      seed: encounter.seed,
      marks: new Set(),
      amount: "",
      typeId: "",
      magical: false,
      results: new Map(),
      liveMessage: "",
      pendingFocus: null
    };
    groupStateByNode.set(node, state);
  } else if (state.creatureIdsKey !== creatureIdsKey || state.seed !== encounter.seed) {
    state.creatureIdsKey = creatureIdsKey;
    state.seed = encounter.seed;
    state.marks.clear();
    state.results.clear();
    state.liveMessage = "";
  }

  for (const key of state.marks) {
    if (!validUnitKeys.has(key)) state.marks.delete(key);
  }
  for (const key of state.results.keys()) {
    if (!validUnitKeys.has(key)) state.results.delete(key);
  }
  if (validUnitKeys.size === 1) {
    const [onlyKey] = validUnitKeys;
    state.marks.add(onlyKey);
  }
  return state;
}

function createUnitBarElement(unit) {
  const bar = document.createElement("i");
  bar.className = "creature-health-bar";
  bar.style.width = `${(unit.current / unit.max) * 100}%`;
  return bar;
}

function createReadonlyUnits(item, itemIndex, unitLabels) {
  const units = getCreatureUnits(item);
  if (!units.length) return null;

  const container = document.createElement("div");
  container.className = "creature-health-units is-readonly";
  for (const unit of units) {
    const key = `${itemIndex}:${unit.index}`;
    const label = unitLabels.get(key) || `#${unit.index + 1}`;
    const chip = document.createElement("span");
    chip.className = `creature-health-unit is-readonly${unit.current === 0 ? " is-zero" : ""}`;
    const main = document.createElement("span");
    main.className = "creature-health-unit-main";
    const bold = document.createElement("b");
    bold.textContent = label;
    main.append(bold, ` ${unit.current}/${unit.max}`);
    chip.append(main, createUnitBarElement(unit));
    container.appendChild(chip);
  }
  return container;
}

export function createGroupHealthControls(node, onEncounterAdjusted) {
  const encounter = node?.resolvedEncounter;
  const items = encounter?.items || [];
  if (!items.length) return null;

  const isChimeraBoss = Boolean(node.chimeraHeads) &&
    items.some(item => item.kind === "creature" && item.creatureId === "quimera");
  if (isChimeraBoss) return null;

  const hasNumericHitPoints = items.some(item => item.kind === "creature" && getCreatureUnits(item).length > 0);
  if (!hasNumericHitPoints) return null;

  const unitLabels = getEncounterUnitLabels(items);

  if (!onEncounterAdjusted) {
    return {
      unitsFor(item) {
        if (item?.kind !== "creature") return null;
        const itemIndex = items.indexOf(item);
        if (itemIndex < 0) return null;
        return createReadonlyUnits(item, itemIndex, unitLabels);
      },
      selectAllFor: () => null,
      undoButton: null,
      bar: null
    };
  }

  const validUnitKeys = new Set();
  items.forEach((item, itemIndex) => {
    if (item.kind !== "creature") return;
    for (const unit of getCreatureUnits(item)) {
      validUnitKeys.add(`${itemIndex}:${unit.index}`);
    }
  });

  const state = getGroupState(node, encounter, validUnitKeys);
  const unitButtons = [];
  const selectAllEntries = [];

  const undoButton = document.createElement("button");
  undoButton.type = "button";
  undoButton.className = "encounter-undo-button";
  undoButton.textContent = "↶ Desfazer";
  undoButton.setAttribute("aria-label", "Desfazer último lançamento");
  undoButton.disabled = !encounter.lastHealthEdit;

  const barWrap = document.createElement("div");
  barWrap.className = "group-health-bar-wrap";
  const bar = document.createElement("div");
  bar.className = "group-health-bar";
  bar.setAttribute("role", "group");
  bar.setAttribute("aria-label", "Lançar PV nos inimigos marcados");

  const typeSelect = document.createElement("select");
  typeSelect.setAttribute("aria-label", "Tipo de dano");
  const noTypeOption = document.createElement("option");
  noTypeOption.value = "";
  noTypeOption.textContent = "Sem tipo";
  typeSelect.appendChild(noTypeOption);
  for (const dt of damageTypeCatalog) {
    const option = document.createElement("option");
    option.value = dt.id;
    option.textContent = dt.label;
    typeSelect.appendChild(option);
  }
  typeSelect.value = state.typeId;

  const magicButton = document.createElement("button");
  magicButton.type = "button";
  magicButton.className = "group-health-magic";
  magicButton.textContent = "Mágico";

  const amountInput = document.createElement("input");
  amountInput.type = "number";
  amountInput.min = "1";
  amountInput.step = "1";
  amountInput.inputMode = "numeric";
  amountInput.placeholder = "PV";
  amountInput.setAttribute("aria-label", "Quantidade de PV");
  amountInput.value = state.amount;

  const damageButton = document.createElement("button");
  damageButton.type = "button";
  damageButton.textContent = "Dano";
  damageButton.setAttribute("aria-label", "Aplicar dano");

  const halfButton = document.createElement("button");
  halfButton.type = "button";
  halfButton.textContent = "Metade";
  halfButton.setAttribute("aria-label", "Aplicar metade do dano");

  const healButton = document.createElement("button");
  healButton.type = "button";
  healButton.className = "group-health-heal";
  healButton.textContent = "Curar";
  healButton.setAttribute("aria-label", "Curar");

  const liveRegion = document.createElement("p");
  liveRegion.className = "sr-only";
  liveRegion.setAttribute("role", "status");

  bar.append(typeSelect, magicButton, amountInput, damageButton, halfButton, healButton);
  barWrap.append(bar, liveRegion);

  function getParsedAmount() {
    const parsed = Number(state.amount);
    return Number.isSafeInteger(parsed) && parsed >= 1 ? parsed : null;
  }

  function sync() {
    const parsedAmount = getParsedAmount();
    const canApply = parsedAmount !== null && state.marks.size > 0;

    for (const entry of unitButtons) {
      const marked = state.marks.has(entry.key);
      entry.button.setAttribute("aria-pressed", String(marked));
      let noteText = "";
      let showReview = false;

      if (state.results.has(entry.key)) {
        const res = state.results.get(entry.key);
        noteText = res.text;
        showReview = res.review;
      } else if (marked && parsedAmount !== null) {
        const preview = formatPreview(entry.creature, parsedAmount, state.typeId, state.magical);
        noteText = preview.text;
        showReview = preview.review;
      }

      entry.note.textContent = noteText;
      entry.note.hidden = !noteText;
      entry.review.hidden = !showReview;
    }

    for (const entry of selectAllEntries) {
      const allSelected = entry.aliveKeys.length > 0 && entry.aliveKeys.every(k => state.marks.has(k));
      entry.button.textContent = allSelected ? "Nenhum" : "Todos";
      entry.button.disabled = entry.aliveKeys.length === 0;
      entry.button.setAttribute("aria-label", `${allSelected ? "Desmarcar" : "Marcar"} todos: ${entry.displayName}`);
    }

    damageButton.disabled = !canApply;
    halfButton.disabled = !canApply;
    healButton.disabled = !canApply;
    magicButton.disabled = !state.typeId;
    magicButton.setAttribute("aria-pressed", String(state.magical));
    undoButton.disabled = !encounter.lastHealthEdit;
    typeSelect.value = state.typeId;
    if (amountInput.value !== state.amount) amountInput.value = state.amount;
  }

  function commitUpdate(next, scrollState, focusAction) {
    if (next === encounter) {
      sync();
      liveRegion.textContent = state.liveMessage;
      return;
    }
    state.pendingFocus = focusAction;
    node.resolvedEncounter = next;
    onEncounterAdjusted();
    queueMicrotask(() => {
      const currentWrap = document.querySelector(".group-health-bar-wrap");
      if (currentWrap) restoreScrollState(scrollState, currentWrap);
      if (state.pendingFocus) {
        const actionMap = {
          damage: 'button[aria-label="Aplicar dano"]',
          half: 'button[aria-label="Aplicar metade do dano"]',
          heal: 'button[aria-label="Curar"]',
          undo: 'button[aria-label="Desfazer último lançamento"]'
        };
        const targetBar = document.querySelector(".group-health-bar");
        const targetUndo = document.querySelector(".encounter-undo-button");
        const desired = state.pendingFocus === "undo"
          ? targetUndo
          : targetBar?.querySelector(actionMap[state.pendingFocus]);
        if (desired && !desired.disabled) {
          desired.focus({ preventScroll: true });
        } else if (targetUndo && !targetUndo.disabled) {
          targetUndo.focus({ preventScroll: true });
        } else {
          const fallbackSelect = targetBar?.querySelector("select");
          fallbackSelect?.focus({ preventScroll: true });
        }
        state.pendingFocus = null;
      }
      const currentLive = document.querySelector('.group-health-bar-wrap [role="status"]');
      if (currentLive && state.liveMessage) {
        currentLive.textContent = state.liveMessage;
      }
    });
  }

  function applyHealthChange(mode) {
    const parsedAmount = getParsedAmount();
    if (parsedAmount === null || state.marks.size === 0) return;

    const changes = [];
    const nextResults = new Map();
    const summaryParts = [];

    for (const key of state.marks) {
      const [itemIndex, unitIndex] = key.split(":").map(Number);
      const item = items[itemIndex];
      if (!item || item.kind !== "creature") continue;
      const creature = getCreatureData(item);

      let damage;
      let reasons = [];
      let review = false;
      if (mode === "heal") {
        damage = -parsedAmount;
      } else {
        const calc = calculateCreatureDamage(creature, {
          amount: parsedAmount,
          typeId: state.typeId || null,
          magical: state.magical,
          half: mode === "half"
        });
        damage = calc.amount;
        reasons = calc.reasons;
        review = calc.review;
      }

      changes.push({ itemIndex, unitIndex, damage });
      const resultText = formatAppliedResult(damage, reasons);
      nextResults.set(key, { text: resultText, review });
      summaryParts.push(`${unitLabels.get(key) || key} ${resultText}`);
    }

    const next = withCreaturesHealthChange(encounter, changes);
    state.results = nextResults;
    state.liveMessage = summaryParts.join("; ");
    if (validUnitKeys.size === 1) {
      const [onlyKey] = validUnitKeys;
      state.marks.clear();
      state.marks.add(onlyKey);
    } else {
      state.marks.clear();
    }

    const scrollState = captureScrollState(barWrap);
    commitUpdate(next, scrollState, mode);
  }

  typeSelect.addEventListener("change", () => {
    state.typeId = typeSelect.value;
    if (!state.typeId) state.magical = false;
    state.results.clear();
    sync();
  });

  magicButton.addEventListener("click", () => {
    state.magical = !state.magical;
    state.results.clear();
    sync();
  });

  amountInput.addEventListener("input", () => {
    state.amount = amountInput.value;
    state.results.clear();
    sync();
  });

  amountInput.addEventListener("focus", () => {
    amountInput.select();
  });

  amountInput.addEventListener("keydown", (event) => {
    if (event.key === "Enter") event.preventDefault();
  });

  damageButton.addEventListener("click", () => applyHealthChange("damage"));
  halfButton.addEventListener("click", () => applyHealthChange("half"));
  healButton.addEventListener("click", () => applyHealthChange("heal"));

  undoButton.addEventListener("click", () => {
    const next = withLastHealthChangeUndone(encounter);
    if (next === encounter) return;
    state.results.clear();
    state.liveMessage = "Último lançamento desfeito.";
    const scrollState = captureScrollState(undoButton);
    commitUpdate(next, scrollState, "undo");
  });

  return {
    unitsFor(item) {
      if (item?.kind !== "creature") return null;
      const itemIndex = items.indexOf(item);
      if (itemIndex < 0) return null;
      const units = getCreatureUnits(item);
      if (!units.length) return null;

      const creature = getCreatureData(item);
      const container = document.createElement("div");
      container.className = "creature-health-units";

      for (const unit of units) {
        const key = `${itemIndex}:${unit.index}`;
        const label = unitLabels.get(key) || `#${unit.index + 1}`;
        const button = document.createElement("button");
        button.type = "button";
        button.className = `creature-health-unit${unit.current === 0 ? " is-zero" : ""}`;
        button.dataset.unitKey = key;

        const main = document.createElement("span");
        main.className = "creature-health-unit-main";
        const bold = document.createElement("b");
        bold.textContent = label;
        main.append(bold, ` ${unit.current}/${unit.max}`);

        const note = document.createElement("em");
        note.className = "creature-health-unit-note";
        note.hidden = true;

        const review = document.createElement("em");
        review.className = "creature-health-unit-review";
        review.textContent = "confira a ficha";
        review.hidden = true;

        button.append(main, note, review, createUnitBarElement(unit));
        button.addEventListener("click", () => {
          state.results.clear();
          if (state.marks.has(key)) state.marks.delete(key);
          else state.marks.add(key);
          sync();
        });

        unitButtons.push({ key, creature, button, note, review });
        container.appendChild(button);
      }

      sync();
      return container;
    },
    selectAllFor(item) {
      if (item?.kind !== "creature") return null;
      const itemIndex = items.indexOf(item);
      if (itemIndex < 0) return null;
      const units = getCreatureUnits(item);
      if (!units.length) return null;

      const aliveKeys = units.filter(u => u.current > 0).map(u => `${itemIndex}:${u.index}`);
      const displayName = formatCreatureCatalogName(getCreatureData(item), item.name);
      const button = document.createElement("button");
      button.type = "button";
      button.className = "encounter-select-all";
      button.addEventListener("click", () => {
        state.results.clear();
        const allSelected = aliveKeys.length > 0 && aliveKeys.every(k => state.marks.has(k));
        for (const k of aliveKeys) {
          if (allSelected) state.marks.delete(k);
          else state.marks.add(k);
        }
        sync();
      });

      selectAllEntries.push({ aliveKeys, displayName, button });
      sync();
      return button;
    },
    undoButton,
    bar: barWrap
  };
}

export function createCreatureHealthControls(node, item, missions, onEncounterAdjusted) {
  if (!onEncounterAdjusted) return null;
  const encounter = node.resolvedEncounter;
  const isFixedChimera = node.contentType === "boss" && item.creatureId === "quimera";
  const canAdd = !isFixedChimera && canAddEncounterCreature(item, missions);

  const panel = document.createElement("fieldset");
  panel.className = "creature-health";
  const legend = document.createElement("legend");
  legend.textContent = "PV individuais";
  panel.appendChild(legend);

  const add = action("Adicionar criatura", () => {
    if (!canAdd) return;
    const next = withCreatureAdded(encounter, item, missions);
    if (next === encounter) return;
    node.resolvedEncounter = next;
    onEncounterAdjusted();
  });
  add.disabled = !canAdd;
  panel.appendChild(add);

  if (!canAdd) {
    const reason = document.createElement("p");
    reason.textContent = isFixedChimera
      ? "A Quimera é a única criatura deste encontro."
      : "A quantidade do alvo de extermínio permanece fixa para a missão.";
    panel.appendChild(reason);
  }
  return panel;
}
