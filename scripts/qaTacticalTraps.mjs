// Armadilhas no mapa: arrastar, ativar, ocultar e reabrir. Antes: npm run dev
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import path from "node:path";
import { chromium } from "@playwright/test";

const url = process.env.QA_APP_URL || "http://localhost:5173/megadungeon/";
const screenshotsDir = path.resolve("tmp/previas/armadilhas/qa");
await mkdir(screenshotsDir, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.QA_CHROME || "/usr/bin/google-chrome", args: ["--no-sandbox"] });
const errors = [];

async function check(kind, viewport) {
  const page = await (await browser.newContext({ serviceWorkers: "block", hasTouch: true, viewport })).newPage();
  page.setDefaultTimeout(8000);
  page.on("pageerror", (error) => errors.push(`${kind}: ${error.message}`));
  await page.goto(url);
  await page.locator("#rangeDialog[open]").waitFor();
  await page.evaluate(async (trapId) => {
    const src = "/megadungeon/src/";
    const { trapCatalog } = await import(`${src}traps.js`);
    const { createRng } = await import(`${src}random.js`);
    const { createTacticalMap } = await import(`${src}extendedExplorationMaps.js`);
    const { createExtendedTacticalMap } = await import(`${src}extendedTacticalMap.js`);
    const { createNodeTacticalMap } = await import(`${src}nodeTacticalMap.js`);
    const { tacticalEncounterSession } = await import(`${src}tacticalEncounterSession.js`);
    const { openTacticalMapFullscreen } = await import(`${src}tacticalMapRenderer.js`);
    const trap = trapCatalog.find(({ id, name }) => id === trapId || name === trapId);
    const items = [{ kind: "trap", trapId: trap.id, name: trap.name, quantity: 1 }];
    const node = { id: "n1", type: "trap", trap, resolvedEncounter: { items } };
    const map = trapId === "Agulha Envenenada"
      ? createNodeTacticalMap({ ...node, environment: { terrain: { name: "Floresta", effect: "" }, features: [], climate: [] } }, [], { profileId: "forest11to20" })
      : createExtendedTacticalMap({ encounterNode: node, tacticalMap: createTacticalMap({ encounterNode: node, floor: 5, rng: createRng("qa") }) });
    window.__open = () => openTacticalMapFullscreen(map, { state: window.__state = tacticalEncounterSession.openMap("qa", map) });
    window.__open();
  }, kind);
  const dialog = page.locator(".tactical-map-fullscreen[open]");
  const trap = dialog.locator(".tactical-trap").first();
  const place = () => trap.evaluate((node) => [node.style.getPropertyValue("--piece-x"), node.style.getPropertyValue("--piece-y")].map(Number));
  const shoot = (name) => page.screenshot({ path: path.join(screenshotsDir, `${kind.split(" ")[0].toLowerCase()}-${viewport.width}-${name}.png`) });
  const count = await dialog.locator(".tactical-trap").count();
  assert.ok(kind === "Rede" ? count > 1 : count === 1, `${kind}: ${count} blocos`);
  await shoot("oculta");

  const cell = (await dialog.locator(".tactical-cell").first().boundingBox()).width;
  const [x, y] = await place();
  const goal = [x > 2 ? x - 2 : x + 2, y > 1 ? y - 1 : y + 1];
  const box = await trap.locator(".tactical-trap-cell").last().boundingBox();
  const from = [box.x + box.width / 2, box.y + box.height / 2];
  await page.mouse.move(...from);
  await page.mouse.down();
  await page.mouse.move(from[0] + (goal[0] - x) * cell, from[1] + (goal[1] - y) * cell, { steps: 4 });
  await page.mouse.up();
  const moved = await place();
  assert.notDeepEqual(moved, [x, y], `${kind}: não andou`);

  assert.match(await dialog.locator(".tactical-selection").textContent(), new RegExp(`${kind}.*só você vê`));
  await dialog.getByRole("button", { name: "Ativar para os jogadores" }).click();
  assert.equal(await trap.evaluate((node) => node.classList.contains("is-shown")), true);
  await shoot("ativada");

  await dialog.getByRole("button", { name: "Fechar", exact: true }).click();
  await page.evaluate(() => window.__open());
  assert.deepEqual(await place(), moved, "reabrir perdeu o lugar");

  // Pelo QR, os jogadores veem a ativada e não a movem.
  await dialog.locator(".tactical-share-export").click();
  const share = page.locator(".tactical-share-dialog[open]");
  await share.waitFor();
  const link = await share.getAttribute("data-player-link");
  await page.goto("about:blank");
  await page.goto(link);
  await dialog.waitFor();
  assert.deepEqual(await place(), moved);
  assert.equal(await trap.evaluate((node) => node.classList.contains("is-movable")), false);
  assert.equal((await dialog.textContent()).includes(kind), false, "o nome da armadilha apareceu para os jogadores");
  await shoot("jogadores");
  await page.context().close();
}

try {
  await Promise.all([
    check("Fosso Camuflado", { width: 1180, height: 820 }), check("Agulha Envenenada", { width: 1180, height: 820 }),
    check("Rede", { width: 820, height: 1180 }), check("Bloco de Pedra", { width: 390, height: 844 })
  ]);
  assert.deepEqual(errors, []);
  console.log("Armadilhas no mapa: tudo certo.");
} finally {
  await browser.close();
}
