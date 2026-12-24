// Ficha de criatura mostrada em qualquer modo de exploração.
import { formatCreatureCatalogName, getCreatureById } from "./creatureCatalog/index.js";
import { createCreatureLook, getCreatureLook } from "./creatureLooks.js";
import { CREATURE_REINFORCEMENT_BONUSES, getCreatureReinforcement } from "./creatureReinforcement.js";
import { createEncounterMissionPanel } from "./encounterMissionPanel.js";
import { getWeaponVariationLabel } from "./equipment/weaponVariation.js";
import { GENERAL_CREATURE_ABILITIES, getSharedSubtypeRules } from "./generalCreatureAbilities.js";
import { getEncounterMissionMatches } from "./missions/missionEncounterIntegration.js";

export function createDetailLine(label, value) {
  const item = document.createElement("p");
  const name = document.createElement("strong");
  const text = document.createElement("span");

  item.className = "detail-line";
  name.textContent = `${label}: `;
  text.textContent = value;

  item.appendChild(name);
  item.appendChild(text);

  return item;
}

function formatAttribute(value) {
  return value === null || value === undefined ? "—" : String(value);
}

function formatAttributes(attributes = {}) {
  return [
    `For ${formatAttribute(attributes.str)}`,
    `Des ${formatAttribute(attributes.dex)}`,
    `Con ${formatAttribute(attributes.con)}`,
    `Int ${formatAttribute(attributes.int)}`,
    `Sab ${formatAttribute(attributes.wis)}`,
    `Car ${formatAttribute(attributes.cha)}`
  ].join(", ");
}

function formatModifier(value) {
  if (value === null || value === undefined) return "—";
  return value > 0 ? `+${value}` : String(value);
}

function createSheetLine(label, value, label2=null, value2=null) {
  const item = document.createElement("p");
  const name = document.createElement("strong");
  const text = document.createElement("span");
  let name2 = null;
  let text2 = null;
  if(label2 !== null){
    name2 = document.createElement("strong");
  }
  if(value2 !== null){
    text2 = document.createElement("span");
  }

  item.className = "sheet-line";
  name.textContent = `${label} `;
  text.textContent = value;
  if(label2 !== null){
    name2.textContent = `${label2} `;
  }
  if(value2 !== null){
    text2.textContent = value2;
  }

  item.appendChild(name);
  item.appendChild(text);
  if(label2 !== null){
    item.appendChild(name2);
  }
  if(value2 !== null){
    item.appendChild(text2);
  }

  return item;
}

function createSheetAbilityLine(label, text) {
  const item = document.createElement("p");
  const name = document.createElement("strong");
  const description = document.createElement("span");

  item.className = "sheet-ability-line";
  name.textContent = `${label} `;
  description.textContent = text;

  item.appendChild(name);
  item.appendChild(description);

  return item;
}

function createDivider() {
  const divider = document.createElement("hr");

  divider.className = "modal-divider";

  return divider;
}

function formatTiming(timing) {
  if (!timing) return null;

  return timing.charAt(0).toUpperCase() + timing.slice(1);
}

function formatEntryLabel(entry) {
  if (!entry?.name) return null;

  const timing = entry.name.includes("(") ? null : formatTiming(entry.timing);
  const details = [timing, entry.cost].filter(Boolean).join(", ");
  const name = entry.itemEnhanced ? `${entry.name}*` : entry.name;
  const label = details ? `${name} (${details})` : name;
  return entry.magical ? `${label} · Mágica` : label;
}

function removeRepeatedLabel(text, label) {
  if (!label || !text.startsWith(label)) return text.trim();

  return text.slice(label.length).trim();
}

function splitSheetAbility(text, fallbackLabel = null) {
  const knownLabels = [
    "Corpo a Corpo",
    "À Distância",
    "Agarrar Aprimorado",
    "Arremessar Rochas",
    "Ataque Furtivo",
    "Enxame"
  ];
  const label = knownLabels.find((knownLabel) => text.startsWith(knownLabel));

  if (label) {
    return { label, text: text.slice(label.length).trim() };
  }

  if (fallbackLabel && text.startsWith(fallbackLabel)) {
    return { label: fallbackLabel, text: text.slice(fallbackLabel.length).trim() };
  }

  const match = text.match(/^(.+?)(?=\s(?:Uma|Um|O|A|No|Na|Quando|Se|Criaturas|Todo|Toda|Cada|Ele|Ela)\b)/);

  if (match) {
    return { label: match[1].trim(), text: text.slice(match[1].length).trim() };
  }

  return { label: fallbackLabel || "Habilidade", text };
}

function createSheetAbilityOriginalLine(originalText) {
  const item = document.createElement("p");
  item.className = "sheet-ability-original";
  item.textContent = originalText;
  return item;
}

function appendCreatureSheetAbilities(section, entries, { preferEntryName = false } = {}) {
  entries.filter(Boolean).forEach((entry) => {
    if (preferEntryName && typeof entry === "object" && entry.name) {
      const label = formatEntryLabel(entry);
      const text = removeRepeatedLabel(entry.text || "", entry.name);

      section.appendChild(createSheetAbilityLine(label, text));
      return;
    }

    const rawText = entry.text || entry.name || entry;
    const { label, text } = splitSheetAbility(rawText, entry.name);

    section.appendChild(createSheetAbilityLine(label, text));

    if (entry.originalText) {
      section.appendChild(createSheetAbilityOriginalLine(entry.originalText));
    }
  });
}

function createCreatureReinforcementControls(item, stats, onSetReinforcement, customHitPoints) {
  const controls = document.createElement("fieldset");
  controls.className = "creature-reinforcement";
  const legend = document.createElement("legend");
  legend.textContent = item.quantity > 1 ? `Reforço · ${item.quantity} criaturas desta ficha` : "Reforço";
  controls.appendChild(legend);
  const options = [
    ["initiative", "Iniciativa", Number.isFinite(stats.initiative) ? CREATURE_REINFORCEMENT_BONUSES.initiative : 0],
    ["attack", "Ataque", CREATURE_REINFORCEMENT_BONUSES.attack],
    ["hitPoints", "PV", stats.hitPoints]
  ];
  for (const [stat, label, bonus] of options) {
    if ((stat === "hitPoints" && customHitPoints) || !Number.isFinite(bonus) || bonus <= 0) continue;
    const button = document.createElement("button");
    const enabled = Boolean(item.reinforcement?.[stat]);
    button.type = "button";
    button.className = "extended-action is-compact";
    button.dataset.creatureReinforcement = stat;
    button.setAttribute("aria-pressed", String(enabled));
    button.textContent = `${label} +${bonus}`;
    button.addEventListener("click", () => onSetReinforcement(stat, !enabled));
    controls.appendChild(button);
  }
  return controls;
}

export function createCreatureDetail(item, missions = [], onAdjustMissionProgress = null, onSetReinforcement = null, healthControls = null, chimeraHeads = null) {
  const creature = item.creatureData ?? getCreatureById(item.creatureId);
  const section = document.createElement("section");
  const missionPanel = createEncounterMissionPanel(getEncounterMissionMatches(item, missions), onAdjustMissionProgress);

  section.className = "encounter-detail-card creature-detail-card tormenta-creature-sheet";

  if (!creature) {
    const heading = document.createElement("h3");
    heading.textContent = item.name;
    section.appendChild(heading);
    section.appendChild(createDetailLine("Quantidade", String(item.quantity)));
    section.appendChild(createDetailLine("ND", `ND ${item.challengeLabel}`));
    if (missionPanel) section.appendChild(missionPanel);
    if (healthControls) section.appendChild(healthControls);
    section.appendChild(createDetailLine("Aviso", "Criatura não encontrada no catálogo atual."));
    return section;
  }

  const header = document.createElement("header");
  const title = document.createElement("h3");
  const challenge = document.createElement("span");
  const subtitle = document.createElement("p");
  const stats = creature.stats || {};
  const source = creature.source || creature.sources?.[0];
  const typeText = `${item.typeLabel}${creature.subtype ? ` (${creature.subtype})` : ""}`;

  header.className = "creature-sheet-header";
  title.textContent = formatCreatureCatalogName(creature, item.name);
  challenge.textContent = `ND ${item.challengeLabel}`;
  subtitle.className = "creature-sheet-subtitle";
  const roleLabel = creature.roleMetadata?.label || item.roleLabel;
  subtitle.textContent = `${[typeText, creature.size].filter(Boolean).join(" ")} · ${roleLabel} · ${item.quantity} no encontro`;

  header.appendChild(title);
  if (item.generated) {
    const badge = document.createElement("span");
    badge.className = "creature-generated-badge";
    badge.textContent = "Gerada";
    header.appendChild(badge);
  }
  header.appendChild(challenge);
  section.appendChild(header);
  section.appendChild(subtitle);
  for (const block of createCreatureLook(getCreatureLook(creature, chimeraHeads))) section.appendChild(block);
  if (missionPanel) section.appendChild(missionPanel);
  if (onSetReinforcement) section.appendChild(createCreatureReinforcementControls(item, stats, onSetReinforcement, Boolean(chimeraHeads)));
  if (healthControls) section.appendChild(healthControls);
  section.appendChild(createDivider());

  const reinforcement = getCreatureReinforcement(item, stats.hitPoints);
  const initiative = Number.isFinite(stats.initiative) ? stats.initiative + reinforcement.initiative : stats.initiative;
  const initiativeNote = reinforcement.initiative ? ` (reforço +${reinforcement.initiative})` : "";
  const perceptionText = [formatModifier(stats.perception), stats.senses].filter(Boolean).join(", ");
  const hasValue = value => value !== null && value !== undefined && value !== "";
  // Linhas sem nenhum valor impresso são omitidas, como no Rival Espelho.
  if ([stats.initiative, stats.perception, stats.senses].some(hasValue)) {
    section.appendChild(createSheetLine("INICIATIVA", `${formatModifier(initiative)}${initiativeNote},`, " PERCEPÇÃO", `${perceptionText}`));
  }
  if ([stats.defense, stats.fortitude, stats.reflex, stats.will, stats.defensesText].some(hasValue)) {
    section.appendChild(createSheetLine("DEFESA", `${stats.defense ?? "—"}, FORT ${formatModifier(stats.fortitude)}, REF ${formatModifier(stats.reflex)}, VON ${formatModifier(stats.will)}${stats.defensesText ? `, ${stats.defensesText}` : ""}`));
  }
  const hitPointsText = reinforcement.hitPoints
    ? `${stats.hitPoints + reinforcement.hitPoints} (reforço +${reinforcement.hitPoints})`
    : String(stats.hitPoints ?? stats.hitPointsText ?? "—");
  if ([stats.hitPoints, stats.hitPointsText].some(hasValue)) {
    section.appendChild(createSheetLine("PONTOS DE VIDA", hitPointsText));
  }
  if (reinforcement.hitPoints) {
    section.appendChild(createSheetLine(
      "REFORÇO DE PV",
      `Ao ativar, some ${reinforcement.hitPoints} aos PV atuais. Ao desativar, retire esse bônus.`
    ));
  }

  if (stats.speedText) {
    section.appendChild(createSheetLine("DESLOCAMENTO", stats.speedText));
  }
  if (Number.isFinite(stats.manaPoints)) {
    section.appendChild(createSheetLine("PONTOS DE MANA", String(stats.manaPoints)));
  }

  section.appendChild(createDivider());

  if (reinforcement.attack) {
    section.appendChild(createSheetLine("REFORÇO DE ATAQUE", `Some +${reinforcement.attack} às jogadas de ataque da ficha.`));
  }
  if (creature.actions?.length) {
    appendCreatureSheetAbilities(section, creature.actions);
  }

  const weaponVariationLabel = getWeaponVariationLabel(creature);
  if (weaponVariationLabel) {
    section.appendChild(createSheetLine("ARMA SORTEADA", weaponVariationLabel));
  }

  if (creature.abilities?.length) {
    if (item.generated) {
      const note = document.createElement("p");
      note.className = "creature-generated-note";
      note.textContent = "Habilidades exibem valores da criatura base.";
      section.appendChild(note);
    }
    const abilities = chimeraHeads ? creature.abilities.filter(ability => ability.name === "Mente Tripla") : creature.abilities;
    appendCreatureSheetAbilities(section, abilities, { preferEntryName: true });
  }
  const entries = [...(creature.actions ?? []), ...(creature.abilities ?? [])];
  const groupRules = [
    [GENERAL_CREATURE_ABILITIES.band, entries.some(entry => /^\[Bando\]/i.test(entry.text))],
    [GENERAL_CREATURE_ABILITIES.swarm, entries.some(entry => entry.name === "Enxame")],
    ...getSharedSubtypeRules(creature).map(rule => [rule, true])
  ];
  for (const [rule, applies] of groupRules) {
    if (applies) {
      section.appendChild(createSheetAbilityLine(rule.label, [rule.summary, ...rule.notes].join(" ")));
    }
  }

  if (stats.attributes && Object.values(stats.attributes).some(value => value !== null && value !== undefined)) {
    section.appendChild(createDivider());
    section.appendChild(createSheetLine("", formatAttributes(stats.attributes)));
  }

  if (creature.skillsText) {
    section.appendChild(createSheetLine("PERÍCIAS", creature.skillsText.replace(/^Perícias\s*/i, "")));
  }

  if (creature.equipment) {
    section.appendChild(createSheetLine("EQUIPAMENTO", creature.equipment));
  }

  if (creature.treasure) {
    section.appendChild(createSheetLine("TESOURO", creature.treasure));
  }

  if (item.generated) {
    section.appendChild(createSheetLine("ORIGEM", `Variante gerada de ${creature.baseCreatureName || item.name}`));
  } else if (source) {
    const bookPage = source.bookPageEnd ? `${source.bookPage}–${source.bookPageEnd}` : source.bookPage;
    const pdfPage = source.pdfPageEnd ? `${source.pdfPage}–${source.pdfPageEnd}` : source.pdfPage;
    const reference = [
      source.book,
      source.edition,
      bookPage && `p. ${bookPage}`,
      source.edition && pdfPage && `PDF p. ${pdfPage}`
    ].filter(Boolean).join(" · ");
    section.appendChild(createSheetLine("FONTE", reference));
  }

  return section;
}
