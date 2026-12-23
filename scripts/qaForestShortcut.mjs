import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import { chromium, expect } from "@playwright/test";
import { forest11to20Profile as profile } from "../src/floorProfiles/forest11to20.js";
import { prepareForestExpedition, serializeForestExpedition } from "../src/forestExpedition.js";
import { getForestShortcutLayout } from "../src/forestShortcutLayouts.js";
import { encodeSessionCode } from "../src/sessionCode.js";

const url = process.env.QA_APP_URL || "http://localhost:5173/megadungeon/";
const outDir = "tmp/previas/atalho-floresta/qa";
const viewport = { width: 1138, height: 712 };
const browser = await chromium.launch({
  headless: true, executablePath: process.env.QA_CHROME || "/usr/bin/google-chrome", args: ["--no-sandbox"]
});
const errors = [];

function sessionFor(expedition, floor) {
  const entry = expedition.floors.find(item => item.floor === floor);
  return encodeSessionCode({
    v: 1, mode: "node-map", profile: profile.id, floor, depth: entry.depth, baseDc: entry.baseDc,
    mapSeed: expedition.seed, unknownPaths: false, forestExpedition: serializeForestExpedition(expedition),
    missions: { profileId: profile.id, selected: [], selectionLocked: true, history: [] },
    state: { chosenByLevel: [], completed: [], attempted: [], explored: [], rested: [], elapsedMinutes: 0 }
  });
}

async function openPage(code = null) {
  const page = await browser.newPage({ viewport, serviceWorkers: "block" });
  page.setDefaultTimeout(5000);
  page.on("pageerror", error => errors.push(error.message));
  await page.goto(url, { waitUntil: "domcontentloaded", timeout: 30000 });
  await page.locator("#rangeDialog[open]").waitFor();
  if (code) {
    await page.locator("#sessionFile").setInputFiles({
      name: "sessao-atalho.txt", mimeType: "text/plain", buffer: Buffer.from(code)
    });
    await page.locator("#rangeDialog").waitFor({ state: "hidden" });
  }
  return page;
}

async function assertModal(dialog, index, { warning = false, borrowedMap = null } = {}) {
  await expect(dialog.getByText(`Atalho — encontro ${index} de 2.`, { exact: true })).toBeVisible();
  await expect(dialog.getByText("Elite com os inimigos em posição de vantagem. Cada encontro custa 1 hora e não há descanso no caminho.", { exact: true })).toBeVisible();
  await expect(dialog.getByText("Ao escolher o atalho, os outros nodos deste andar ficam para trás: tesouros, cristais, acampamentos e missões.", { exact: true })).toHaveCount(warning ? 1 : 0);
  if (borrowedMap) {
    await expect(dialog.getByText(`Mapa: ${borrowedMap.name} (do andar ${borrowedMap.floor}). O encontro conta como do andar 15.`, { exact: true })).toBeVisible();
  }
}

async function waitForTacticalTextures(tacticalMap) {
  await tacticalMap.evaluate(async map => {
    const sources = new Set();
    for (const sprite of map.querySelectorAll(".tactical-sprite, .tactical-canopy-cell, .tactical-piece")) {
      for (const pseudo of [null, "::before", "::after"]) {
        const background = getComputedStyle(sprite, pseudo).backgroundImage;
        for (const [, url] of background.matchAll(/url\(["']?([^"')]+)["']?\)/g)) sources.add(url);
      }
    }
    if (!sources.size) throw new Error("O mapa tático não tem texturas configuradas.");
    const textures = [...sources].map(url => {
      const image = new Image();
      image.src = url;
      return image.decode();
    });
    await Promise.all([...textures, ...[...map.querySelectorAll("img")].map(image => image.decode())]);
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  });
}

try {
  await mkdir(outDir, { recursive: true });
  const fresh = await openPage();
  await fresh.locator(`[data-range="${profile.id}"]`).click();
  await fresh.locator("#rangeConfirm").click();
  await fresh.locator("#missionDialog .mission-dialog-actions .generate-button").click();
  await fresh.locator("#missionDialog").waitFor({ state: "hidden" });
  await expect(fresh.locator("#floorInput")).toHaveValue("11");
  const entrance = fresh.getByRole("button", { name: "Atalho, encontro 1 de 1", exact: true });
  await expect(entrance).toHaveClass(/is-shortcut/);
  await expect(entrance.locator(".shortcut-node-letter")).toHaveText("A");
  await expect(entrance.locator("circle").first()).toHaveCSS("stroke", "rgb(228, 233, 187)");
  await entrance.scrollIntoViewIfNeeded();
  await fresh.screenshot({ path: join(outDir, "andar-11-mapa-de-nodos.png") });

  await fresh.locator("#settingsToggle").click();
  const unknownPaths = fresh.locator("#unknownPathsInput");
  await unknownPaths.check();
  await expect(unknownPaths).toBeChecked();
  await fresh.locator("#settingsToggle").click();
  await expect(entrance).not.toHaveClass(/is-concealed|is-hidden-path/);
  const concealed = fresh.locator("#map .node:not(.is-shortcut).is-concealed.is-active").first();
  await expect(concealed).toBeVisible();
  await concealed.locator("image").evaluate(async icon => {
    const image = new Image();
    image.src = icon.href.baseVal;
    await image.decode();
  });
  await expect(fresh.locator("#map .node.is-hidden-path").first()).toHaveCSS("opacity", "0");
  await entrance.scrollIntoViewIfNeeded();
  await fresh.screenshot({ path: join(outDir, "andar-11-caminhos-desconhecidos.png"), animations: "disabled" });
  await entrance.click();
  const unknownPathsDialog = fresh.locator("#nodeDialog");
  await expect(unknownPathsDialog.getByText("Atalho — encontro 1 de 1.", { exact: true })).toBeVisible();
  await expect(unknownPathsDialog.locator("#nodeDialogMeta")).toContainText(/Criaturas\s*·\s*ND \d/);
  await expect(unknownPathsDialog.locator("#nodeDialogMeta")).not.toContainText("Teste de descoberta");
  await expect(unknownPathsDialog.getByRole("checkbox", { name: "Marcar como rota escolhida", exact: true })).toBeEnabled();
  await fresh.close();

  const expedition = prepareForestExpedition({ seed: "qa-forest-shortcut", profile, missions: [] });
  const floor15 = expedition.floors.find(entry => entry.floor === 15);
  const [, second] = floor15.levels.flat().filter(node => node.shortcut);
  const page = await openPage(sessionFor(expedition, 15));
  await expect(page.locator("#floorInput")).toHaveValue("15");
  const map = page.locator("#map");
  const regularPositions = await map.locator(".node:not(.is-shortcut)").evaluateAll(nodes =>
    nodes.map(node => node.transform.baseVal.getItem(0).matrix.e));
  assert.ok(regularPositions.length > 0);
  const firstNode = page.getByRole("button", { name: "Atalho, encontro 1 de 2", exact: true });
  const secondNode = page.getByRole("button", { name: "Atalho, encontro 2 de 2", exact: true });
  const shortcutX = await firstNode.evaluate(node => node.transform.baseVal.getItem(0).matrix.e);
  assert.ok(shortcutX - Math.max(...regularPositions) > 110, "O ramo deve ter espaço extra à direita.");
  assert.ok(shortcutX + 22 < await map.evaluate(node => node.viewBox.baseVal.width), "O SVG deve conter todo o nodo.");
  const link = map.locator(".link.is-shortcut");
  await expect(link).toHaveCount(1);
  assert.notEqual(await link.evaluate(node => getComputedStyle(node).strokeDasharray), "none");

  const dialog = page.locator("#nodeDialog");
  const advance = page.locator("#advanceNodeFloorButton");
  await expect(advance).toBeDisabled();
  await firstNode.click();
  await assertModal(dialog, 1, { warning: true });
  await page.screenshot({ path: join(outDir, "andar-15-modal-encontro-1.png") });
  await dialog.locator(".route-choice").click();
  await assertModal(dialog, 1);
  await expect(map.locator(".node:not(.is-shortcut).is-active")).toHaveCount(0);
  await expect(map.locator(".node:not(.is-shortcut)[aria-disabled='false']")).toHaveCount(0);
  await expect(secondNode).toHaveAttribute("aria-disabled", "true");
  await expect(link).toHaveCSS("opacity", "0.14");

  await dialog.locator(".complete-choice").click();
  await expect(advance).toBeDisabled();
  await dialog.locator("#nodeDialogClose").click();
  await secondNode.click();
  const borrowedMap = getForestShortcutLayout(second.shortcut.mapFloor);
  await assertModal(dialog, 2, { borrowedMap });
  await dialog.locator(".route-choice").click();
  await dialog.locator(".is-combat-toggle").click();
  await assertModal(dialog, 2, { borrowedMap });
  await page.screenshot({ path: join(outDir, "andar-15-modal-encontro-2.png") });
  await dialog.getByRole("button", { name: "Abrir mapa tático" }).click();
  const tacticalMap = page.locator(".tactical-map-fullscreen[open]");
  await expect(tacticalMap).toBeVisible();
  await waitForTacticalTextures(tacticalMap);
  await page.screenshot({ path: join(outDir, "andar-15-mapa-tatico-encontro-2.png") });
  await tacticalMap.getByRole("button", { name: "Fechar", exact: true }).click();
  await expect(advance).toBeDisabled();
  await dialog.locator(".complete-choice").click();
  await dialog.locator("#nodeDialogClose").click();
  await expect(advance).toBeEnabled();
  await expect(page.locator("#totalTimeTrackerValue")).toHaveText("2h");
  await expect(page.locator("#timeTrackerValue")).toHaveText("2h");
  await expect(page.locator("#nodeMapGuidance")).toHaveText("Andar concluído. Você já pode avançar.");
  await page.close();

  const lastFloor = await openPage(sessionFor(expedition, 20));
  await expect(lastFloor.locator("#floorInput")).toHaveValue("20");
  await expect(lastFloor.locator("#map .node.boss")).toHaveCount(1);
  await expect(lastFloor.locator("#map .is-shortcut")).toHaveCount(0);
  await lastFloor.close();
  assert.deepEqual(errors, [], "Erros de JavaScript no navegador");
  console.log("QA do atalho da floresta passou. Cinco capturas de 1138×712 em " + outDir);
} finally {
  await browser.close();
}
