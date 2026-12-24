// Descrição da criatura na ficha do combate e na aba Ficha do mapa, com a Quimera das quatro cabeças. Antes: npm run dev
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import path from "node:path";
import { chromium } from "@playwright/test";

const url = process.env.QA_APP_URL || "http://localhost:5173/megadungeon/";
const screenshotsDir = path.resolve("tmp/previas/descricao/qa");
await mkdir(screenshotsDir, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.QA_CHROME || "/usr/bin/google-chrome", args: ["--no-sandbox"] });
const errors = [];
const HEADS = [["Dragão", "cold"], ["Leão", "slashing"], ["Serpente", "cold"], ["Javali", "psychic"]].map(([name, weakness]) => ({ name, weakness }));

/** Ficha do combate e painel do mapa de verdade, lado a lado numa janela. */
const open = (page, creatureId, chimeraHeads) => page.evaluate(async ({ creatureId, chimeraHeads }) => {
  document.querySelectorAll("dialog[open]").forEach((dialog) => dialog.close());
  document.querySelector("#qa-ficha")?.remove();
  const src = "/megadungeon/src/";
  const [{ createEncounterCombatPage }, { getCreatureById }, { createMapHealth }, { createTacticalSheet }] = await Promise.all(
    ["encounterCombatPage", "creatureCatalog/index", "encounterCreatureHealthMap", "tacticalSheet"].map((name) => import(`${src}${name}.js`)));
  const { name } = getCreatureById(creatureId);
  const items = [{ kind: "creature", creatureId, name, quantity: 1, typeLabel: "Monstro", challengeRating: 5, challengeLabel: "5" }];
  const node = { id: "qa", type: "normal", ...(chimeraHeads && { chimeraHeads }), resolvedEncounter: { seed: "qa", items, budget: { creatures: 5, trap: 0 } } };
  const host = Object.assign(document.createElement("dialog"), { id: "qa-ficha", className: "archipelago-dialog" });
  const id = `creature:0:${creatureId}:0`;
  const sheet = createTacticalSheet({ health: createMapHealth(node, () => {}), selectedId: id, pieces: [{ id, name, side: "enemy", kind: "enemy" }] });
  sheet.panel.style.width = "min(320px, 100%)";
  host.append(createEncounterCombatPage(node, null, () => {}, [], null, { onEncounterAdjusted() {} }), sheet.panel);
  document.body.appendChild(host);
  host.showModal();
  sheet.update();
}, { creatureId, chimeraHeads });

for (const [name, viewport] of [["tablet", { width: 1180, height: 820 }], ["celular", { width: 390, height: 844 }]]) {
  const page = await (await browser.newContext({ serviceWorkers: "block", hasTouch: true, viewport })).newPage();
  page.setDefaultTimeout(8000);
  page.on("pageerror", (error) => errors.push(`${name}: ${error.message}`));
  await page.goto(url);
  await page.locator("#rangeDialog[open]").waitFor();
  const places = { combate: page.locator("#qa-ficha .creature-detail-card"), mapa: page.locator("#qa-ficha .tactical-sheet") };

  for (const [creatureId, heads, expected] of [
    ["ganchador", null, /^Um besouro que anda em pé/],
    ["quimera", HEADS, /quatro cabeças: um dragão .*, um leão .*, uma serpente .* e um javali /]
  ]) {
    await open(page, creatureId, heads);
    for (const [place, sheet] of Object.entries(places)) {
      const look = sheet.locator(".creature-look");
      await look.scrollIntoViewIfNeeded();
      assert.match(await look.locator("p").innerText(), expected, `${name}, ${place}`);
      const about = sheet.locator(".creature-about");
      const summary = about.locator("summary");
      assert.equal(await about.locator("p").isVisible(), false, `${name}, ${place}: começa fechado`);
      assert.ok((await summary.boundingBox()).height >= 44, `${name}, ${place}: alvo pequeno`);
      await summary.tap();
      assert.match(await about.locator("p").innerText(), /\(.+, p\. \d+\)$/);
      assert.ok(await sheet.evaluate((element) => element.scrollWidth - element.clientWidth) <= 0, `${name}, ${place}: rola de lado`);
      await sheet.screenshot({ path: path.join(screenshotsDir, `${name}-${creatureId}-${place}.png`) });
    }
  }

  await open(page, "agua-viva");
  await places.combate.waitFor();
  assert.equal(await page.locator("#qa-ficha .creature-look").count(), 0, `${name}: sem texto no livro, sem bloco`);
  await page.close();
}

await browser.close();
assert.deepEqual(errors, []);
console.log("Descrição das criaturas: ok");
