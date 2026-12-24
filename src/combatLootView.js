// Janela "Loot": o mestre marca os derrotados e a lista mostra o que eles deixam. Só na tela do mestre.
import { getCombatLoot, getFallenUnits } from "./combatLoot.js";
import { formatCreatureCatalogName, getCreatureById } from "./creatureCatalog/index.js";
import { createActionButton, createElement } from "./dom.js";
import { getEncounterUnitLabels } from "./tacticalEncounterSession.js";

// O que o mestre marcou à mão em cada cena vale por cima dos PV até o encontro mudar.
const choicesByNode = new WeakMap();

function getChoices(node) {
  const { items, seed } = node.resolvedEncounter;
  const key = JSON.stringify([seed, items.map(({ creatureId }) => creatureId)]);
  if (choicesByNode.get(node)?.key !== key) choicesByNode.set(node, { key, units: new Map() });
  return choicesByNode.get(node).units;
}

function createGroup(title, lines) {
  const group = createElement("section", "combat-loot-group");
  const list = createElement("ul");
  for (const { quantity, name, rule } of lines) {
    const line = createElement("li");
    const text = createElement("span", null, name);
    if (rule) text.appendChild(createElement("small", null, rule));
    line.append(createElement("b", null, `${quantity}×`), text);
    list.appendChild(line);
  }
  group.append(createElement("h3", null, title), list);
  return group;
}

export function openCombatLoot(node) {
  document.querySelector(".combat-loot-dialog")?.close();
  const choices = getChoices(node);
  const { items } = node.resolvedEncounter;
  const labels = getEncounterUnitLabels(items);
  const defeated = getFallenUnits(node);
  for (const [key, isDefeated] of choices) {
    if (isDefeated) defeated.add(key);
    else defeated.delete(key);
  }

  const dialog = createElement("dialog", "combat-loot-dialog");
  dialog.setAttribute("aria-label", "Loot");
  const layout = createElement("div", "combat-loot-layout");
  const enemies = createElement("section", "combat-loot-enemies");
  const enemiesHeading = createElement("header");
  const loot = createElement("section", "combat-loot-list");
  const lootHeading = createElement("header");
  const groups = createElement("div");
  groups.setAttribute("aria-live", "polite");
  const buttons = new Map();

  function mark(keys, isDefeated) {
    for (const key of keys) {
      choices.set(key, isDefeated);
      if (isDefeated) defeated.add(key);
      else defeated.delete(key);
    }
    update();
  }

  const allButton = createActionButton("", "extended-action is-compact", () => mark(buttons.keys(), defeated.size < buttons.size));
  enemiesHeading.append(createElement("h2", null, "Derrotados"), allButton);
  lootHeading.appendChild(createElement("h2", null, "Loot"));
  const closeButton = createActionButton("Fechar", "extended-action is-compact combat-loot-close", () => dialog.close());
  enemies.appendChild(enemiesHeading);
  loot.append(lootHeading, groups);

  items.forEach((item, itemIndex) => {
    if (item.kind !== "creature") return;
    const name = formatCreatureCatalogName(item.creatureData ?? getCreatureById(item.creatureId), item.name);
    const units = createElement("div", "combat-loot-units");
    for (let unit = 0; unit < item.quantity; unit++) {
      const key = `${itemIndex}:${unit}`;
      const label = labels.get(key) ?? String(unit + 1);
      const button = createActionButton(label, "", () => mark([key], !defeated.has(key)));
      button.setAttribute("aria-label", `${name} ${label}`);
      buttons.set(key, button);
      units.appendChild(button);
    }
    enemies.append(createElement("p", null, name), units);
  });

  function update() {
    for (const [key, button] of buttons) button.setAttribute("aria-pressed", String(defeated.has(key)));
    allButton.textContent = defeated.size < buttons.size ? "Marcar todos" : "Desmarcar todos";
    const { treasures, crystals, materials, unknown } = getCombatLoot(node, defeated);
    groups.replaceChildren(...[["Tesouros", treasures], ["Cristais", crystals], ["Materiais e itens", materials]]
      .filter(([, lines]) => lines.length).map(([title, lines]) => createGroup(title, lines)));
    if (!defeated.size) groups.appendChild(createElement("p", "combat-loot-note", "Marque quem foi derrotado."));
    if (unknown.length) groups.appendChild(createElement("p", "combat-loot-note", `O livro não diz o tesouro de: ${unknown.join(", ")}.`));
  }

  update();
  layout.append(enemies, loot, closeButton);
  dialog.appendChild(layout);
  dialog.addEventListener("click", (event) => { if (event.target === dialog) dialog.close(); });
  dialog.addEventListener("close", () => dialog.remove());
  document.body.appendChild(dialog);
  dialog.showModal();
}
