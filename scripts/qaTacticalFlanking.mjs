// Flanqueamento no mapa: mestre, arraste, jogadores no escuro e celular. Antes: npm run dev
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import path from "node:path";
import { chromium } from "@playwright/test";

const url = process.env.QA_APP_URL || "http://localhost:5173/megadungeon/";
const screenshotsDir = path.resolve("tmp/previas/flanqueamento/qa");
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
    const enemy = (id, creatureId, x, y, size = 1) => ({ id: `creature:0:${creatureId}:${id}`, creatureId, name: creatureId, side: "enemy", kind: "enemy", x, y, width: size, height: size });
    const party = [[3, 4], [6, 5], [9, 3], [10, 7]].map(([x, y], index) => ({ id: `party:${index}`, name: `Personagem ${index + 1}`, side: "ally", kind: "party", x, y, width: 1, height: 1 }));
    const map = {
      width, height, enemyCount: 5, trapCount: 0, ...(theme ? { theme } : {}),
      terrain: { name: "Sala", effect: "" },
      scene: {
        width, height, terrain: Array(width * height).fill("floor"), features: [], climate: [], markers: [],
        pieces: [...party, enemy(0, "ogro", 4, 4, 2), enemy(1, "lobo", 8, 3), enemy(2, "lobo", 10, 3), enemy(3, "uktril", 11, 7), enemy(4, "lobo", 12, 1)]
      }
    };
    window.__state = tacticalEncounterSession.openMap("qa-flanco", map);
    openTacticalMapFullscreen(map, { state: window.__state });
  }, theme);
  const dialog = page.locator(".tactical-map-fullscreen[open]");
  const count = (side) => dialog.locator(`.tactical-flank.is-${side}`).count();
  const token = (label, index = 0) => dialog.locator(`.tactical-piece[aria-label="${label}"]`).nth(index);
  const shoot = (step) => page.screenshot({ path: path.join(screenshotsDir, `${name}-${step}.png`) });
  assert.deepEqual([await count("ally"), await count("enemy")], [1, 1]);
  assert.match(await token("ogro").getAttribute("title"), /flanqueado/);
  await shoot("mestre");

  // A linha some enquanto a peça ainda está sendo arrastada, antes de soltar.
  const party = dialog.locator('.tactical-piece[data-side="ally"]');
  const box = await party.nth(1).boundingBox();
  const center = [box.x + box.width / 2, box.y + box.height / 2];
  await page.mouse.move(...center);
  await page.mouse.down();
  assert.ok(await dialog.locator(".tactical-flank-spot").count() > 0, "sem os pontos da peça escolhida");
  await page.mouse.move(center[0], center[1] + box.height * 2, { steps: 5 });
  assert.equal(await count("ally"), 0);
  await page.mouse.move(...center, { steps: 5 });
  assert.equal(await count("ally"), 1);
  await shoot("arraste");
  await page.mouse.up();
  assert.equal(await count("ally"), 1);

  // Um herói de cada lado do uktril, que não pode ser flanqueado.
  await page.evaluate(() => window.__state.movePiece("party:0", 12, 7));
  assert.equal(await count("ally"), 0);
  await page.evaluate(() => window.__state.movePiece("party:0", 3, 4));

  await dialog.locator(".tactical-share-export").click();
  const share = page.locator(".tactical-share-dialog[open]");
  await share.waitFor();
  const link = await share.getAttribute("data-player-link");
  await page.goto("about:blank");
  await page.goto(link);
  await dialog.waitFor();
  assert.deepEqual([await count("ally"), await count("enemy")], [1, 1], "os jogadores veem o mesmo");
  await party.nth(2).click();
  await page.waitForTimeout(150);
  await shoot("jogadores");
  await page.context().close();
}

try {
  await check({ width: 1180, height: 820 }, { name: "tablet" });
  await check({ width: 1180, height: 820 }, { name: "trevas", theme: "trevas" });
  await check({ width: 390, height: 844 }, { name: "celular" });
  assert.deepEqual(errors, []);
  console.log("Flanqueamento no mapa: tudo certo.");
} finally {
  await browser.close();
}
