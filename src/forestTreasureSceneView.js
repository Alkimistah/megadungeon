import { describeTreasureScene } from "./forestTreasureScene.js";

// Modelo de apresentação puro da cena de tesouro: lista de linhas
// { kind: "text", text } ou { kind: "trap", trap }.
export function buildTreasureSceneView(node, data) {
  const treasureScene = node.treasureScene;
  const view = describeTreasureScene(treasureScene, data);
  const text = (value) => ({ kind: "text", text: value });
  const rows = [];
  if (view.description) rows.push(text(view.description));

  if (view.climate) rows.push(text(view.climate));

  if (view.test) {
    if (view.test.successes) {
      rows.push(text(`Teste estendido: obtenha ${view.test.successes} sucessos antes de 2 falhas (CD ${view.test.dc}).`));
    }
    for (const step of view.test.steps) {
      const dcs = step.skillDcs ?? [];
      const differ = dcs.length > 1 && dcs.some((item) => item.dc !== dcs[0].dc);
      const label = differ
        ? dcs.map((item) => `${item.skill} (CD ${item.dc})`).join(" ou ")
        : `${step.skills.join(" ou ")} (CD ${step.dc})`;
      rows.push(text(`${label}: ${step.text}`));
    }
    rows.push(text(view.test.failureLine));
  }

  if (view.trapPlacement) rows.push(text(view.trapPlacement));
  if (treasureScene.format === "trap" && treasureScene.trap) {
    rows.push({ kind: "trap", trap: treasureScene.trap });
  }

  if (view.outcome) rows.push(text(view.outcome));
  rows.push(text(view.treasureLine));
  return rows;
}
