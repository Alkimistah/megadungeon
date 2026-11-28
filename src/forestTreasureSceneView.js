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
      rows.push(text(`${step.skills.join(" ou ")} (CD ${step.dc}): ${step.text}`));
    }
    if (view.test.failure) rows.push(text(`Na segunda falha: ${view.test.failure}`));
  }

  if (view.trapPlacement) rows.push(text(view.trapPlacement));
  if (treasureScene.format === "trap" && treasureScene.trap) {
    rows.push({ kind: "trap", trap: treasureScene.trap });
  }

  rows.push(text(view.outcome), text(view.treasureLine));
  return rows;
}
