// Marcas de status: mestre (pôr, tirar, Mirar e Mover) e jogadores (QR), que só leem. Antes: npm run dev
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import path from "node:path";
import { chromium } from "@playwright/test";

const url = process.env.QA_APP_URL || "http://localhost:5173/megadungeon/";
const screenshotsDir = path.resolve("tmp/previas/marcas/qa");
await mkdir(screenshotsDir, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.QA_CHROME || "/usr/bin/google-chrome", args: ["--no-sandbox"] });
const errors = [];

async function check(name, viewport) {
  const page = await (await browser.newContext({ serviceWorkers: "block", hasTouch: true, viewport })).newPage();
  page.setDefaultTimeout(8000);
  page.on("pageerror", (error) => errors.push(`${name}: ${error.message}`));
  await page.goto(url);
  await page.locator("#rangeDialog[open]").waitFor();
  await page.evaluate(async () => {
    const src = "/megadungeon/src/";
    const { tacticalEncounterSession } = await import(`${src}tacticalEncounterSession.js`);
    const { openTacticalMapFullscreen } = await import(`${src}tacticalMapRenderer.js`);
    const width = 14, height = 10;
    const foe = (id, name, x, y, size = 1) => ({ id: `creature:0:${name}:${id}`, creatureId: name, name, side: "enemy", kind: "enemy", x, y, width: size, height: size });
    const party = [[3, 5], [2, 2], [3, 8], [1, 8]].map(([x, y], index) => ({ id: `party:${index}`, name: `Personagem ${index + 1}`, side: "ally", kind: "party", x, y, width: 1, height: 1 }));
    const map = {
      width, height, enemyCount: 3, trapCount: 0, terrain: { name: "Sala", effect: "Chão de pedra." },
      scene: { width, height, terrain: Array(width * height).fill("floor"), features: [], climate: [], markers: [], pieces: [...party, foe(0, "lobo", 7, 5), foe(1, "lobo", 11, 2), foe(2, "ogro", 6, 7, 2)] }
    };
    window.__state = tacticalEncounterSession.openMap("qa-marcas", map);
    openTacticalMapFullscreen(map, { state: window.__state });
  });
  const dialog = page.locator(".tactical-map-fullscreen[open]");
  const card = dialog.locator(".tactical-marks-card");
  const trigger = dialog.locator(".tactical-marks-trigger");
  const enemies = dialog.locator('.tactical-piece[data-side="enemy"]');
  const heroes = dialog.locator('.tactical-piece[data-side="ally"]');
  const choice = (text) => card.getByRole("button", { name: text, exact: true });
  const effects = () => card.locator("li").allTextContents();
  const shoot = (step) => page.screenshot({ path: path.join(screenshotsDir, `${name}-${step}.png`) });

  // Sem peça escolhida, só a dica. A condição que causa outras acende as outras junto.
  await trigger.click();
  assert.match(await card.textContent(), /Toque numa peça/);
  await heroes.nth(0).click();
  await choice("Enredado").click();
  assert.equal((await effects()).length, 3);
  assert.ok((await effects()).some((text) => text.startsWith("Vulnerável (por enredado): –2 na Defesa")));
  assert.equal(await choice("Lento").getAttribute("aria-pressed"), "true");
  assert.equal(await choice("Lento").isDisabled(), true);
  assert.equal(await heroes.nth(0).locator(".tactical-mark").count(), 1);
  await choice("Enredado").click();
  assert.equal((await effects()).length, 0);
  await choice("Enredado").click();

  // Três marcas numa peça pequena viram um símbolo e "+2"; a caída fica deitada.
  await enemies.nth(0).click();
  await choice("Caído").click();
  await choice("Em chamas").click();
  await card.locator("summary").click();
  await choice("Abalado").click();
  assert.equal(await card.locator("details").evaluate((node) => node.open), true);
  assert.deepEqual(await enemies.nth(0).locator(".tactical-mark").allTextContents(), ["", "+2"]);
  assert.match(await enemies.nth(0).getAttribute("class"), /is-down/);
  await choice("Abalado").click();
  await card.locator("summary").click();
  await enemies.nth(2).click();
  await choice("Agarrado").click();
  await card.evaluate((node) => { node.closest(".tactical-environment-panel").scrollTop = 0; });
  await shoot("mestre");
  const clipped = await page.evaluate(() => [...document.querySelectorAll(".tactical-marks-card button")].filter((button) => button.offsetWidth && button.scrollWidth > button.clientWidth + 1).length);
  assert.equal(clipped, 0);

  // Mirar e Mover leem as marcas.
  await heroes.nth(0).click();
  await dialog.locator(".tactical-aim-trigger").click();
  assert.equal(await card.isVisible(), false);
  await enemies.nth(0).click();
  const rows = await dialog.locator(".tactical-aim-card dt").allTextContents();
  assert.ok(rows.includes("Alvo caído") && rows.includes("Ataque de quem mira"), rows.join());
  await shoot("mirar");
  await page.evaluate(() => window.__state.selectPiece("party:0"));
  await dialog.locator(".tactical-move-trigger").click();
  assert.match(await dialog.locator(".tactical-move-marks").textContent(), /^Lento por enredado: metade\. Agora: 4,5 m/);
  await shoot("mover");
  await dialog.locator(".tactical-move-card").getByRole("button", { name: "Fechar" }).click();

  // Jogadores: veem as marcas e leem o que cada uma faz, sem poder mexer.
  await dialog.locator(".tactical-share-export").click();
  const share = page.locator(".tactical-share-dialog[open]");
  await share.waitFor();
  const link = await share.getAttribute("data-player-link");
  await page.goto("about:blank");
  await page.goto(link);
  await dialog.waitFor();
  assert.equal(await dialog.locator(".tactical-mark").count(), 4);
  if (name === "celular") {
    await page.setViewportSize({ width: 360, height: 740 });
    assert.ok(await trigger.evaluate((node) => node.scrollWidth <= node.clientWidth), "o nome cabe no botão em 360 px");
    await page.setViewportSize(viewport);
  }
  await trigger.click();
  await enemies.nth(0).click();
  assert.equal((await effects()).length, 2);
  assert.deepEqual(await card.locator("button").allTextContents(), ["Fechar"]);
  await page.waitForTimeout(150);
  await shoot("jogadores");
  await page.context().close();
}

try {
  await Promise.all([check("tablet", { width: 1180, height: 820 }), check("retrato", { width: 820, height: 1180 }), check("celular", { width: 390, height: 844 })]);
  assert.deepEqual(errors, []);
  console.log("Marcas de status: tudo certo.");
} finally {
  await browser.close();
}
