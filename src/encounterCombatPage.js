// Página de combate comum a todos os modos: lista do encontro, fichas de criatura e armadilha.
import { formatChallengeRating, isSpecialChallengeRating } from "./challenge.js";
import { createChimeraCombatControls } from "./chimeraCombatView.js";
import { isEncounterCleared } from "./combatLoot.js";
import { openCombatLoot } from "./combatLootView.js";
import { formatCreatureCatalogName, getCreatureById } from "./creatureCatalog/index.js";
import { createCreatureDetail, createDetailLine } from "./creatureSheet.js";
import { getDamageType } from "./damageTypes.js";
import { notifyCreatureHealth } from "./encounterCreatureHealthMap.js";
import { createCreatureHealthControls, createGroupHealthControls } from "./encounterCreatureHealthView.js";
import { createEncounterMissionBadge } from "./encounterMissionPanel.js";
import { getEncounterRerollLabel, getEncounterTabs } from "./encounterTabs.js";
import { createActionButton } from "./dom.js";
import { getForestTrapPresentation } from "./forestTrapPresentation.js";
import { buildTreasureSceneView } from "./forestTreasureSceneView.js";
import { getEncounterMissionMatches } from "./missions/missionEncounterIntegration.js";
import { getTrapById } from "./traps.js";
import * as forestTreasureData from "./forestTreasureScenes.js";

function formatSkillCheck(check) {
  if (!check) return "Sem CD cadastrada";
  return `${check.skill} CD ${check.dc}`;
}

function formatTrapSave(save) {
  if (!save) return "Sem teste de resistência";
  if (Array.isArray(save)) {
    return save.map((entry) => `${entry.ability} CD ${entry.dc} (${entry.effect})`).join("; ");
  }
  return `${save.ability} CD ${save.dc} (${save.effect})`;
}

function formatAdditionalTrapTests(tests = []) {
  if (!tests.length) return null;

  return tests.map((test) => {
    const action = test.action ? `, ${test.action}` : "";
    return `${test.test} CD ${test.dc}${action}: ${test.purpose}`;
  }).join("; ");
}

function formatTrapDamageTypes(trap) {
  if (!trap.damageTypes?.length) return null;

  return trap.damageTypes
    .map((damageType) => getDamageType(damageType)?.label || damageType)
    .join(", ");
}

export function getEncounterItemKey(item, index) {
  return `${item.kind}:${item.creatureId || item.trapId || item.name}:${index}`;
}

function createEncounterBudget(node) {
  const budget = document.createElement("p");
  const { creatures, trap } = node.resolvedEncounter.budget;
  const combatChallenge = isSpecialChallengeRating(creatures) ? creatures : (creatures || 0) + (trap || 0);

  budget.className = "encounter-budget";
  budget.textContent = `ND do combate: ${formatChallengeRating(combatChallenge)}`;

  return budget;
}

let pendingTabFocus = null;

function createEncounterTabBar(tabs, activeKind, onSelectKind) {
  const bar = document.createElement("div");
  const buttons = [];

  bar.className = "encounter-tabs";
  bar.setAttribute("role", "tablist");
  bar.setAttribute("aria-label", "Combate");
  tabs.forEach((tab, index) => {
    const button = document.createElement("button");
    const count = document.createElement("span");
    const selected = tab.kind === activeKind;

    button.type = "button";
    button.id = `encounter-tab-${tab.kind}`;
    button.className = `encounter-tab is-${tab.kind}${selected ? " is-selected" : ""}`;
    button.dataset.encounterTab = tab.kind;
    button.setAttribute("role", "tab");
    button.setAttribute("aria-selected", String(selected));
    button.tabIndex = selected ? 0 : -1;
    button.append(tab.label);
    count.className = "encounter-tab-count";
    count.textContent = `(${tab.count})`;
    button.append(" ", count);
    button.addEventListener("click", () => {
      if (selected) return;
      pendingTabFocus = tab.kind;
      onSelectKind(tab.kind);
    });
    button.addEventListener("keydown", (event) => {
      const step = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
      if (!step) return;
      event.preventDefault();
      buttons[(index + step + tabs.length) % tabs.length].click();
    });
    buttons.push(button);
    bar.appendChild(button);
    if (pendingTabFocus === tab.kind) {
      pendingTabFocus = null;
      requestAnimationFrame(() => { if (button.isConnected) button.focus(); });
    }
  });

  return bar;
}

function createEncounterRerollControls(node, activeKind, reroll, onRerolled) {
  const action = reroll?.[activeKind];
  if (!action) return null;

  const actions = document.createElement("div");
  const button = document.createElement("button");
  const status = document.createElement("p");

  actions.className = "encounter-reroll-actions";
  button.type = "button";
  button.className = "extended-action is-compact";
  button.dataset.encounterReroll = activeKind;
  button.textContent = getEncounterRerollLabel(node, activeKind);
  status.className = "node-dialog-meta encounter-reroll-status";
  status.setAttribute("role", "status");
  if (reroll.status) requestAnimationFrame(() => { status.textContent = reroll.status; });
  button.addEventListener("click", () => {
    if (action.run()) onRerolled?.(activeKind);
    else status.textContent = action.failure;
  });
  actions.appendChild(button);

  return [actions, status];
}

function createEncounterList(node, selectedKey, onSelect, missions, trapPresentations, reroll = null, onEncounterAdjusted = null) {
  const panel = document.createElement("section");
  const heading = document.createElement("h3");
  const list = document.createElement("div");
  const items = node.resolvedEncounter.items;
  const tabs = getEncounterTabs(node);
  const selectedIndex = items.findIndex((item, index) => getEncounterItemKey(item, index) === selectedKey);
  const activeKind = items[selectedIndex]?.kind ?? tabs[0]?.kind;
  const groupControls = activeKind === "creature" ? createGroupHealthControls(node, onEncounterAdjusted) : null;

  panel.className = "encounter-list-panel";
  list.className = "encounter-list";
  if (tabs.length > 1) {
    list.setAttribute("role", "tabpanel");
    list.setAttribute("aria-labelledby", `encounter-tab-${activeKind}`);
  }

  items.forEach((item, index) => {
    if (item.kind !== activeKind) return;
    const key = getEncounterItemKey(item, index);
    const button = document.createElement("button");
    const name = document.createElement("strong");

    button.type = "button";
    const kindClass = item.kind === "trap" ? "is-trap" : "is-creature";
    const generatedClass = item.generated ? " is-generated" : "";
    button.className = `encounter-list-item ${kindClass}${generatedClass}`;
    button.classList.toggle("is-selected", key === selectedKey);
    const itemName = item.kind === "creature"
      ? formatCreatureCatalogName(item.creatureData ?? getCreatureById(item.creatureId), item.name)
      : trapPresentations.get(item)?.name || item.name;
    name.textContent = `${item.quantity} x ${itemName}`;
    button.appendChild(name);
    getEncounterMissionMatches({ ...item, encounterKey: node.resolvedEncounter.seed }, missions).forEach((match) => {
      button.appendChild(createEncounterMissionBadge(match));
    });
    button.addEventListener("click", () => onSelect(key));

    if (groupControls && item.kind === "creature") {
      const selectAll = groupControls.selectAllFor(item);
      const units = groupControls.unitsFor(item);
      if (selectAll || units) {
        const group = document.createElement("div");
        group.className = "encounter-creature-group";
        const header = document.createElement("div");
        header.className = "encounter-creature-header";
        header.appendChild(button);
        if (selectAll) header.appendChild(selectAll);
        group.appendChild(header);
        if (units) group.appendChild(units);
        list.appendChild(group);
        return;
      }
    }

    list.appendChild(button);
  });

  if (tabs.length > 1) {
    panel.appendChild(createEncounterTabBar(tabs, activeKind, (kind) => {
      const first = items.findIndex(item => item.kind === kind);
      onSelect(getEncounterItemKey(items[first], first));
    }));
  } else {
    heading.textContent = tabs[0]?.label ?? "Combate";
    panel.appendChild(heading);
  }
  const budgetRow = document.createElement("div");
  budgetRow.className = "encounter-budget-row";
  budgetRow.appendChild(createEncounterBudget(node));
  if (activeKind === "creature") budgetRow.appendChild(createActionButton("Loot", "encounter-loot-button", () => openCombatLoot(node)));
  if (groupControls?.undoButton) budgetRow.appendChild(groupControls.undoButton);
  panel.appendChild(budgetRow);
  panel.appendChild(list);
  const rerollControls = createEncounterRerollControls(node, activeKind, reroll, kind => reroll.onRerolled?.(kind));
  if (rerollControls) panel.append(...rerollControls);
  if (groupControls?.bar) panel.appendChild(groupControls.bar);

  return panel;
}

function getTrapForItem(node, item) {
  if (item.trapObject) return item.trapObject;
  if (node.trap?.id === item.trapId) return node.trap;
  return getTrapById(item.trapId);
}

function createTrapDetail(node, item, presentation) {
  const trap = getTrapForItem(node, item);
  const section = document.createElement("section");
  const heading = document.createElement("h3");

  section.className = "encounter-detail-card trap-detail-card";
  heading.textContent = presentation?.name || item.name;
  section.appendChild(heading);

  if (presentation) {
    section.append(
      createDetailLine("Na cena", presentation.description),
      createDetailLine("Armadilha de referência", trap?.name || item.name)
    );
  }

  if (!trap) {
    section.appendChild(createDetailLine("ND", `ND ${item.challengeLabel}`));
    section.appendChild(createDetailLine("Aviso", "Armadilha não encontrada no catálogo atual."));
    return section;
  }

  const source = trap.source;
  const damageTypes = formatTrapDamageTypes(trap);
  const additionalTests = formatAdditionalTrapTests(trap.additionalTests);

  if (item.quantity > 1) section.appendChild(createDetailLine("Quantidade", String(item.quantity)));
  section.appendChild(createDetailLine("ND", `ND ${item.challengeLabel}`));
  section.appendChild(createDetailLine("Papel", `${trap.roleLabel || item.roleLabel} - ${trap.roleDescription || "Armadilha do encontro"}`));
  section.appendChild(createDetailLine("Efeito", trap.effect));
  section.appendChild(createDetailLine("Resistência", formatTrapSave(trap.save)));
  section.appendChild(createDetailLine("Investigação", formatSkillCheck(trap.detection)));
  section.appendChild(createDetailLine("Desarme", formatSkillCheck(trap.disable)));

  if (damageTypes) section.appendChild(createDetailLine("Tipo de dano", damageTypes));
  if (trap.area) section.appendChild(createDetailLine("Área", trap.area));
  if (additionalTests) section.appendChild(createDetailLine("Testes adicionais", additionalTests));
  if (trap.notes?.length) section.appendChild(createDetailLine("Observações", trap.notes.join(" ")));

  if (source) {
    const page = source.bookPage ? `, p. ${source.bookPage}` : "";
    section.appendChild(createDetailLine("Fonte", `${source.book}${page}`));
  }

  return section;
}

export function createTreasureSceneSection(node, data = forestTreasureData) {
  const section = document.createElement("section");
  const heading = document.createElement("h3");
  section.className = "treasure-scene mission-run-guidance";
  heading.textContent = "Cena do tesouro";
  section.appendChild(heading);

  for (const row of buildTreasureSceneView(node, data)) {
    if (row.kind === "trap") {
      const item = { name: row.trap.name, challengeLabel: row.trap.challengeLabel, roleLabel: row.trap.roleLabel, quantity: 1, trapObject: row.trap };
      section.appendChild(createTrapDetail(node, item, null));
    } else {
      const paragraph = document.createElement("p");
      paragraph.textContent = row.text;
      section.appendChild(paragraph);
    }
  }
  return section;
}

function createEncounterDetail(node, selectedKey, missions, onAdjustMissionProgress, trapPresentations, { onSetReinforcement, onEncounterAdjusted, readOnly = false }) {
  const panel = document.createElement("div");
  const selectedItem = node.resolvedEncounter.items.find((item, index) =>
    getEncounterItemKey(item, index) === selectedKey
  ) || node.resolvedEncounter.items[0];
  const chimeraHeads = (selectedItem.creatureId === "quimera" && node.chimeraHeads) || null;
  const setReinforcement = onSetReinforcement && ((stat, value) => onSetReinforcement(selectedItem, stat, value));

  panel.className = "encounter-detail-panel";
  panel.appendChild(
    selectedItem.kind === "trap"
      ? createTrapDetail(node, selectedItem, trapPresentations.get(selectedItem))
      : createCreatureDetail(
        { ...selectedItem, encounterKey: node.resolvedEncounter.seed },
        missions,
        onAdjustMissionProgress,
        setReinforcement,
        readOnly ? null : chimeraHeads
          ? createChimeraCombatControls(node, selectedItem, onEncounterAdjusted, setReinforcement)
          : createCreatureHealthControls(node, selectedItem, missions, onEncounterAdjusted),
        chimeraHeads
      )
  );

  return panel;
}

export function getDefaultEncounterItemKey(node) {
  const items = node.resolvedEncounter?.items || [];
  const kind = getEncounterTabs(node)[0]?.kind;
  const index = items.findIndex(item => item.kind === kind);
  return index === -1 ? null : getEncounterItemKey(items[index], index);
}

export function createEncounterCombatPage(
  node, selectedKey, onSelect = () => {}, missions = [], onAdjustMissionProgress = null, options = {}
) {
  const page = document.createElement("div");
  const currentSelectedKey = selectedKey || getDefaultEncounterItemKey(node);
  const trapPresentations = new Map(node.resolvedEncounter.items.map(item =>
    [item, getForestTrapPresentation(options.profileId, node, item)]
  ));

  // Sem o aviso, o mapa ao vivo só saberia de quem caiu ao ser aberto de novo.
  const wasCleared = isEncounterCleared(node);
  const onEncounterAdjusted = options.onEncounterAdjusted && (() => {
    options.onEncounterAdjusted();
    notifyCreatureHealth(node);
    if (!wasCleared && isEncounterCleared(node)) openCombatLoot(node);
  });

  page.className = "combat-page";
  page.appendChild(createEncounterList(
    node,
    currentSelectedKey,
    onSelect,
    missions,
    trapPresentations,
    options.reroll,
    options.readOnly ? null : onEncounterAdjusted
  ));
  page.appendChild(createEncounterDetail(node, currentSelectedKey, missions, onAdjustMissionProgress, trapPresentations, { ...options, onEncounterAdjusted }));

  return page;
}
