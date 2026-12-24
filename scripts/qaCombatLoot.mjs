// Janela Loot: abre sozinha no último inimigo, no combate e no mapa, soma os derrotados e aceita marcas. Antes: npm run dev
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import path from "node:path";
import { chromium } from "@playwright/test";

const url = process.env.QA_APP_URL || "http://localhost:5173/megadungeon/";
const screenshotsDir = path.resolve("tmp/previas/loot/qa");
await mkdir(screenshotsDir, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.QA_CHROME || "/usr/bin/google-chrome", args: ["--no-sandbox"] });
const errors = [];

/** Página de combate de verdade numa janela, com um `node` que o teste escolhe. */
const openCombat = (page, options) => page.evaluate(async ({ creatures, node: extra = {}, readOnly = false }) => {
  document.querySelectorAll("dialog[open]").forEach((dialog) => dialog.close());
  document.querySelector("#qa-combate")?.remove();
  const src = "/megadungeon/src/";
  const { createEncounterCombatPage } = await import(`${src}encounterCombatPage.js`);
  const { getCreatureById } = await import(`${src}creatureCatalog/index.js`);
  const { formatChallengeRating } = await import(`${src}challenge.js`);
  const items = creatures.map(([creatureId, quantity]) => {
    const { name, challengeRating } = getCreatureById(creatureId);
    return { kind: "creature", creatureId, name, quantity, challengeRating, challengeLabel: formatChallengeRating(challengeRating) };
  });
  const node = { id: "qa", type: "normal", ...extra, resolvedEncounter: { seed: "qa", items, budget: { creatures: 5, trap: 0 } } };
  const host = Object.assign(document.createElement("dialog"), { id: "qa-combate", className: "archipelago-dialog" });
  document.body.appendChild(host);
  const show = (key) => host.replaceChildren(createEncounterCombatPage(node, key, show, [], null, {
    readOnly, onEncounterAdjusted: () => show(key)
  }));
  show();
  host.showModal();
  window.__node = node;
}, options);

async function check(name, viewport) {
  const page = await (await browser.newContext({ serviceWorkers: "block", hasTouch: true, viewport })).newPage();
  page.setDefaultTimeout(8000);
  page.on("pageerror", (error) => errors.push(`${name}: ${error.message}`));
  await page.goto(url);
  await page.locator("#rangeDialog[open]").waitFor();

  const loot = page.locator(".combat-loot-dialog[open]");
  const combat = page.locator("#qa-combate");
  const lines = async (title) => (await loot.locator(".combat-loot-group", { has: page.getByRole("heading", { name: title, exact: true }) })
    .locator("li").allInnerTexts()).map((text) => text.replace(/\s+/g, " "));
  const press = (text) => loot.getByRole("button", { name: text, exact: true }).click();
  const hit = async (amount) => {
    await combat.getByRole("spinbutton", { name: "Quantidade de PV" }).fill(String(amount));
    await combat.getByRole("button", { name: "Aplicar dano" }).click();
  };

  await openCombat(page, { creatures: [["drigg-cacador", 4], ["ganchador", 4], ["espada-da-floresta", 2]] });
  await combat.getByRole("button", { name: "Loot", exact: true }).click();
  await loot.getByText("Marque quem foi derrotado.").waitFor();
  await press("Marcar todos");
  assert.deepEqual(await lines("Tesouros"), ["4× Tesouro ND 5, metade", "4× Tesouro ND 1/2, metade"]);
  assert.deepEqual(await lines("Cristais"), ["4× Cristal azul ND 5", "2× Cristal azul ND 3", "4× Cristal azul ND 1/2"]);
  assert.equal((await lines("Materiais e itens")).length, 4);
  await page.screenshot({ path: path.join(screenshotsDir, `${name}.png`) });
  const [left, right] = [await loot.locator(".combat-loot-enemies").boundingBox(), await loot.locator(".combat-loot-list").boundingBox()];
  assert.equal(right.x > left.x, viewport.width > 680, `${name}: colunas`);
  await loot.getByRole("button", { name: "Fechar" }).click({ trial: true });
  const overflow = await loot.evaluate((dialog) => dialog.scrollWidth - dialog.clientWidth);
  assert.ok(overflow <= 0, `${name}: a janela rola de lado`);
  for (const button of await loot.getByRole("button").all()) {
    const { width, height } = await button.boundingBox();
    assert.ok(width >= 44 && height >= 40, `${name}: botão pequeno`);
  }
  await loot.locator(".combat-loot-units button").first().click();
  assert.equal((await lines("Tesouros"))[1], "3× Tesouro ND 1/2, metade");
  // A marca feita à mão continua quando a janela é aberta de novo.
  await press("Fechar");
  await combat.getByRole("button", { name: "Loot", exact: true }).click();
  assert.equal((await lines("Tesouros"))[1], "3× Tesouro ND 1/2, metade");
  await page.keyboard.press("Escape");
  await loot.waitFor({ state: "detached" });
  assert.ok(await combat.evaluate((dialog) => dialog.open), `${name}: Esc fecha só o Loot`);

  // Abre sozinha só quando o último cai.
  await openCombat(page, { creatures: [["ogro", 1], ["lobo", 2]], node: { type: "boss" } });
  await combat.locator(".creature-health-unit").first().click();
  await hit(9999);
  assert.equal(await loot.count(), 0);
  for (const unit of [1, 2]) await combat.locator(".creature-health-unit").nth(unit).click();
  await hit(9999);
  await loot.waitFor();
  assert.equal((await lines("Cristais"))[0], "1× Cristal verde (×5) ND 4");
  assert.equal(await loot.locator('.combat-loot-units button[aria-pressed="true"]').count(), 3);
  await press("Fechar");
  await combat.getByRole("button", { name: "Desfazer último lançamento" }).click();
  assert.equal(await loot.count(), 0);

  // O mesmo pelo mapa tático.
  await page.evaluate(async () => {
    const src = "/megadungeon/src/";
    const { tacticalEncounterSession } = await import(`${src}tacticalEncounterSession.js`);
    const { openTacticalMapFullscreen } = await import(`${src}tacticalMapRenderer.js`);
    const { createMapHealth } = await import(`${src}encounterCreatureHealthMap.js`);
    const { getTacticalEncounterUnits } = await import(`${src}tacticalScenePieces.js`);
    const pieces = getTacticalEncounterUnits(window.__node.resolvedEncounter.items).map((unit, index) => ({ ...unit, x: 2 + index * 3, y: 4 }));
    const map = {
      width: 14, height: 10, enemyCount: 3, trapCount: 0, terrain: { name: "Sala", effect: "Chão de pedra." },
      scene: { width: 14, height: 10, terrain: Array(140).fill("floor"), features: [], climate: [], markers: [], pieces }
    };
    openTacticalMapFullscreen(map, { state: tacticalEncounterSession.openMap("qa-loot", map, createMapHealth(window.__node, () => {})) });
  });
  const map = page.locator(".tactical-map-fullscreen[open]");
  const tab = map.getByRole("tab", { name: "Ficha" });
  if (!await tab.isVisible()) await map.getByRole("button", { name: /menu|painel/i }).first().click();
  await tab.click();
  await map.getByRole("button", { name: "Loot", exact: true }).click();
  assert.equal((await lines("Cristais")).length, 1);
  await page.screenshot({ path: path.join(screenshotsDir, `${name}-mapa.png`) });
  await press("Fechar");
  for (const unit of [0, 1]) {
    await map.locator(`button.tactical-piece[data-piece-id="creature:1:lobo:${unit}"]`).dispatchEvent("click");
    for (let digit = 0; digit < 4; digit++) await map.locator(".tactical-sheet").getByRole("button", { name: "9", exact: true }).click();
    await map.locator(".tactical-sheet").getByRole("button", { name: "Dano", exact: true }).click();
    assert.equal(await loot.count(), unit);
  }
  assert.equal(await loot.locator('.combat-loot-units button[aria-pressed="true"]').count(), 3);
  await press("Fechar");
  await page.screenshot({ path: path.join(screenshotsDir, `${name}-ficha.png`) });
  await page.close();
}

try {
  await check("tablet", { width: 1180, height: 820 });
  await check("tablet-em-pe", { width: 820, height: 1180 });
  await check("celular", { width: 390, height: 844 });
  assert.deepEqual(errors, []);
  console.log("QA do Loot: ok");
} finally {
  await browser.close();
}
