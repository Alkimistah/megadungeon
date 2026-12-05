import assert from "node:assert/strict";
import { chromium } from "playwright";

const url = process.env.QA_APP_URL || "http://localhost:5173/megadungeon/";
const shots = process.argv.includes("--capturas") ? "tmp/previas/icones-prontos" : null;
const browser = await chromium.launch({ executablePath: process.env.QA_CHROME || "/usr/bin/google-chrome", args: ["--no-sandbox"] });
const errors = [];

try {
  const page = await browser.newPage({ viewport: { width: 1138, height: 712 }, serviceWorkers: "block" });
  page.setDefaultTimeout(8000);
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto(url);
  await page.locator("#rangeDialog[open]").waitFor();
  const map = page.locator(".tactical-map-fullscreen[open]");

  // Abre um mapa dos Planos com as criaturas pedidas, como mestre ou pelo link dos jogadores.
  async function open({ plane = "water", floor = 0, creatures, party = 6, link = false, shot }) {
    await page.evaluate(async ({ plane, floor, creatures, party, link }) => {
      document.querySelector(".tactical-map-fullscreen[open]")?.close();
      const load = (path) => import(`/megadungeon/src/${path}.js`);
      const [renderer, session, share, shareDialog, maps] = await Promise.all([
        load("tacticalMapRenderer"), load("tacticalEncounterSession"), load("tacticalShare"), load("tacticalShareDialog"), load(`planes/${plane}Maps`)
      ]);
      const build = plane === "water" ? maps.createWaterTacticalMap : maps.createFireTacticalMap;
      const event = {
        kind: floor ? "boss" : "combat", title: "Cais afundado", id: floor ? `floor-${floor}-boss` : "floor-31-combat-1",
        node: { resolvedEncounter: { items: creatures.map(([creatureId, quantity]) => ({ kind: "creature", creatureId, quantity })) } }
      };
      const tacticalMap = build(event, { seed: "a" });
      const state = session.createStandaloneTacticalState(tacticalMap.scene, party);
      if (!link) renderer.openTacticalMapFullscreen(tacticalMap, { state });
      else shareDialog.openPlayerMap(await share.unpackPlayerScene(await share.packPlayerScene(share.toPlayerScene(tacticalMap, state.pieces))));
    }, { plane, floor, creatures, party, link });
    await map.waitFor();
    if (shots && shot) await page.screenshot({ path: `${shots}/${shot}.png` });
  }
  const enemies = () => map.locator('.tactical-piece[data-side="enemy"]').evaluateAll((tokens) => tokens.map((token) => ({
    name: token.getAttribute("aria-label"), glyph: token.querySelector("text")?.textContent, shape: token.querySelector("path")?.getAttribute("d"),
    art: token.querySelector(".tactical-piece-disc").classList.contains("is-art")
  })));

  // 1. Um desenho por tipo, com as letras embaixo.
  const mixed = [["afogado-nd-7", 2], ["corgann", 1], ["urso-das-neves", 1], ["golem-de-nor-grande", 1], ["elfo-do-gelo-acolito-da-geada", 1]];
  await open({ creatures: mixed, shot: "mapa-misto" });
  const master = await enemies();
  assert.equal(master.length, 6);
  assert.ok(master.every(({ art, glyph }) => art && glyph));
  assert.equal(new Set(master.map(({ shape }) => shape)).size, 5, "os dois mortos-vivos são iguais, e os outros tipos, diferentes");
  assert.equal(new Set(master.map(({ glyph }) => glyph)).size, 6, "as letras distinguem criaturas iguais");
  const lowText = await map.locator('.tactical-piece[data-side="enemy"]').first().evaluate((token) => {
    const text = token.querySelector("text").getBoundingClientRect();
    const box = token.getBoundingClientRect();
    return text.top + text.height / 2 > box.top + box.height * 0.6;
  });
  assert.ok(lowText, "as letras ficam embaixo");

  // 2. No link, os mesmos desenhos e nenhum nome.
  await open({ creatures: mixed, link: true, shot: "link" });
  const linked = await enemies();
  assert.deepEqual(linked.map(({ shape }) => shape), master.map(({ shape }) => shape));
  assert.ok(linked.every(({ name, glyph }, index) => name === `Inimigo ${index + 1}` && glyph === `I${index + 1}`));
  assert.doesNotMatch(await map.innerHTML(), /Afogado|Corgann|Urso|Golem|Elfo/);

  // 3. Chefe com emblema e, ao lado dele, os inimigos comuns.
  await open({ floor: 45, creatures: [["kraken-nd-13", 1], ["tentaculo-do-kraken-nd-13", 3]], party: ["cinza", "verde"], shot: "chefe" });
  const boss = await enemies();
  assert.equal(new Set(boss.map(({ shape }) => shape)).size, 2);
  assert.equal(await map.locator('.tactical-piece[data-piece-id^="party"]').count(), 2);

  // 4. Peça temporária continua redonda, com letras.
  await map.getByRole("button", { name: "Adicionar peça", exact: true }).click();
  await map.locator('input[aria-label="Nome da peça"]').fill("Lobo aliado");
  await map.getByRole("button", { name: "Adicionar", exact: true }).click();
  const extra = map.getByRole("button", { name: "Lobo aliado", exact: true }).locator(".tactical-piece-disc");
  assert.equal(await extra.innerText(), "LA");
  assert.equal(await extra.evaluate((disc) => disc.classList.contains("is-art")), false);

  assert.deepEqual(errors, []);
  console.log("Inimigos: tipos, emblemas, link dos jogadores e peça temporária passaram.");
} finally {
  await browser.close();
}
