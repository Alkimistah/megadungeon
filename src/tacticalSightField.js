import { createElement } from "./dom.js";
import { SIGHT_OPTIONS, getPlayerSight } from "./tacticalSight.js";

/** Escolha do mestre: até onde os jogadores veem neste mapa. */
export function createSightField(tacticalMap, state, onChange) {
  const label = createElement("label", "tactical-sight-field", "Os jogadores veem");
  const select = createElement("select");
  select.append(...SIGHT_OPTIONS.map((option) => new Option(option.label, option.value)));
  select.value = String(getPlayerSight(tacticalMap, state.playerSight));
  select.addEventListener("change", () => {
    state.setPlayerSight(Number(select.value));
    onChange?.();
  });
  label.appendChild(select);
  return label;
}
