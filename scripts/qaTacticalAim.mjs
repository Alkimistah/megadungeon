// Mirar no mapa: mestre, arraste, jogadores (QR) no escuro e celular. Antes: npm run dev
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import path from "node:path";
import { chromium } from "@playwright/test";

const url = process.env.QA_APP_URL || "http://localhost:5173/megadungeon/";
const screenshotsDir = path.resolve("tmp/previas/mirar/qa");
await mkdir(screenshotsDir, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.QA_CHROME || "/usr/bin/google-chrome", args: ["--no-sandbox"] });
const errors = [];

async function check(viewport, { theme, name }) {
  const page = await (await browser.newContext({ serviceWorkers: "block", hasTouch: true, viewport })).newPage();
  page.setDefaultTimeout(8000);
  page.on("pageerror", (error) => errors.push(`${name}: ${error.message}`));
  await page.goto(url);
  await page.locator("#rangeDialog[open]").waitFor();
  await page.evaluate(async (theme) => {
    const src = "/megadungeon/src/";
    const { tacticalEncounterSession } = await import(`${src}tacticalEncounterSession.js`);
    const { openTacticalMapFullscreen } = await import(`${src}tacticalMapRenderer.js`);
    const width = 14, height = 10;
    const terrain = Array(width * height).fill("floor");
    for (let y = 0; y < 4; y += 1) terrain[y * width + 9] = "wall";
    terrain[5 * width + 5] = "obstacle";
    const foe = (id, name, x, y, size = 1) => ({ id: `creature:0:${name}:${id}`, creatureId: name, name, side: "enemy", kind: "enemy", x, y, width: size, height: size });
    const party = [[3, 5], [2, 2], [3, 8], [1, 8]].map(([x, y], index) => ({ id: `party:${index}`, name: `Personagem ${index + 1}`, side: "ally", kind: "party", x, y, width: 1, height: 1 }));
    const map = {
      width, height, enemyCount: 3, trapCount: 0, ...(theme ? { theme } : {}),
      terrain: { name: "Sala", effect: "" },
      scene: { width, height, terrain, features: [], climate: [], markers: [], pieces: [...party, foe(0, "lobo", 7, 5), foe(1, "lobo", 11, 2), foe(2, "ogro", 6, 7, 2)] }
    };
    window.__state = tacticalEncounterSession.openMap("qa-mirar", map);
    openTacticalMapFullscreen(map, { state: window.__state });
  }, theme);
  const dialog = page.locator(".tactical-map-fullscreen[open]");
  const card = dialog.locator(".tactical-aim-card");
  const trigger = dialog.locator(".tactical-aim-trigger");
  const labels = () => card.locator("dt").allTextContents();
  const token = (label, index = 0) => dialog.locator(`.tactical-piece[aria-label="${label}"]`).nth(index);
  const heroes = dialog.locator('.tactical-piece[data-side="ally"]');
  const shoot = (step) => page.screenshot({ path: path.join(screenshotsDir, `${name}-${step}.png`) });
  const place = (id) => page.evaluate((pieceId) => { const { x, y } = window.__state.pieces.find((piece) => piece.id === pieceId); return [x, y]; }, id);

  // Abre com a peça escolhida e o inimigo mais perto.
  await heroes.nth(0).click();
  await trigger.click();
  assert.match(await card.locator(".tactical-aim-title").textContent(), /^\S.* mira em (lobo|ogro) \(/);
  await token("lobo", 0).click();
  assert.ok((await labels()).includes("Cobertura leve"));
  assert.equal(await dialog.locator(".tactical-aim-cover.is-light").count(), 1);
  await shoot("mestre");

  // A parede: cobertura total. O toque escolhe o alvo sem mover nada.
  const before = await place("creature:0:lobo:1");
  await heroes.nth(1).click();
  await token("lobo", 1).click();
  assert.deepEqual(await labels(), ["Cobertura total"]);
  assert.deepEqual(await place("creature:0:lobo:1"), before);
  await shoot("parede");

  // O arraste recalcula antes de soltar, move a peça e não troca o alvo.
  const title = await card.locator(".tactical-aim-title").textContent();
  const box = await token("lobo", 1).boundingBox();
  const center = [box.x + box.width / 2, box.y + box.height / 2];
  await page.mouse.move(...center);
  await page.mouse.down();
  await page.mouse.move(center[0] - box.width * 4, center[1], { steps: 5 });
  assert.ok(!(await labels()).includes("Cobertura total"));
  await page.mouse.up();
  assert.deepEqual(await place("creature:0:lobo:1"), [before[0] - 4, before[1]]);
  assert.equal(await card.locator(".tactical-aim-title").textContent(), title);

  // Arrastar um herói também não o torna quem ataca.
  const hero = await heroes.nth(3).boundingBox();
  await page.mouse.move(hero.x + hero.width / 2, hero.y + hero.height / 2);
  await page.mouse.down();
  await page.mouse.move(hero.x + hero.width / 2, hero.y - hero.height / 2, { steps: 4 });
  await page.mouse.up();
  assert.equal(await card.locator(".tactical-aim-title").textContent(), title);

  // Trocar, abrir outra ferramenta e voltar.
  await card.getByRole("button", { name: "Trocar os dois" }).click();
  assert.match(await card.locator(".tactical-aim-title").textContent(), /^lobo/);
  await dialog.locator(".tactical-move-trigger").click();
  assert.equal(await card.isVisible(), false);
  assert.equal(await dialog.locator(".tactical-aim-layer > *").count(), 0);
  await trigger.click();
  assert.equal(await dialog.locator(".tactical-move-card").isVisible(), false);
  await card.getByRole("button", { name: "Fechar" }).click();
  assert.equal(await card.isVisible(), false);
  await page.evaluate(([x, y]) => window.__state.movePiece("creature:0:lobo:1", x, y), before);

  // Jogadores: nomes genéricos e, no escuro, só quem está à vista.
  await dialog.locator(".tactical-share-export").click();
  const share = page.locator(".tactical-share-dialog[open]");
  await share.waitFor();
  const link = await share.getAttribute("data-player-link");
  await page.goto("about:blank");
  await page.goto(link);
  await dialog.waitFor();
  assert.equal(await trigger.isVisible(), true);
  if (theme === "trevas") {
    assert.equal(await dialog.locator('.tactical-piece[data-side="enemy"]').count(), 0);
    assert.equal(await trigger.isDisabled(), true, "sem inimigo à vista, não há em quem mirar");
    await shoot("jogadores");
  } else {
    await heroes.nth(0).click();
    await trigger.click();
    await dialog.locator('.tactical-piece[data-side="enemy"]').first().click();
    assert.match(await card.locator(".tactical-aim-title").textContent(), / mira em Inimigo 1/);
    assert.ok((await labels()).includes("Cobertura leve"));
    await page.waitForTimeout(150);
    await shoot("jogadores");
    if (name === "celular") {
      await page.setViewportSize({ width: 844, height: 390 });
      await page.waitForTimeout(200);
      await shoot("deitado");
      const bounds = await card.boundingBox();
      assert.ok(bounds.y + bounds.height <= 390, "o cartão cabe na tela deitada");
    }
  }
  await page.context().close();
}

try {
  await Promise.all([
    check({ width: 1180, height: 820 }, { name: "tablet" }),
    check({ width: 1180, height: 820 }, { name: "trevas", theme: "trevas" }),
    check({ width: 390, height: 844 }, { name: "celular" })
  ]);
  assert.deepEqual(errors, []);
  console.log("Mirar no mapa: tudo certo.");
} finally {
  await browser.close();
}
