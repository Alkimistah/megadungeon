// Aviso de que o encontro conta para uma missão.


function formatMissionMatchText(match) {
  if (match.recorded) return `${match.mission.title}: alvos deste encontro já registrados`;
  if (match.count <= 0) return `${match.mission.title}: meta atingida`;

  const countText = match.count === 1 ? "1 alvo" : `${match.count} alvos`;

  return `${match.mission.title}: conta ${countText}`;
}

export function createEncounterMissionBadge(match) {
  const badge = document.createElement("span");

  badge.className = "encounter-mission-badge";
  badge.textContent = formatMissionMatchText(match);

  return badge;
}

export function createEncounterMissionPanel(matches, onAdjustMissionProgress = null) {
  if (!matches.length) return null;

  const panel = document.createElement("div");
  const title = document.createElement("strong");

  panel.className = "encounter-mission-panel";
  title.textContent = "Conta para missão";
  panel.appendChild(title);
  matches.forEach((match) => {
    const row = document.createElement("div");
    const line = document.createElement("span");

    row.className = "encounter-mission-row";
    line.textContent = `${formatMissionMatchText(match)} (${match.current}/${match.required})`;
    row.appendChild(line);

    if (onAdjustMissionProgress && match.count > 0) {
      const button = document.createElement("button");

      button.type = "button";
      button.className = "extended-action is-compact encounter-mission-action";
      button.textContent = `Somar ${match.count}`;
      button.addEventListener("click", () => onAdjustMissionProgress(match.mission.id, match.count, match.eventKey));
      row.appendChild(button);
    }

    panel.appendChild(row);
  });

  return panel;
}
