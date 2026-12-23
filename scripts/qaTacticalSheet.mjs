// Ficha rápida no mapa: abas, teclado, PV, peça caída, desfazer movimento e a tela dos jogadores. Antes: npm run dev
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import path from "node:path";
import { chromium } from "@playwright/test";

const url = process.env.QA_APP_URL || "http://localhost:5173/megadungeon/";
const screenshotsDir = path.resolve("tmp/previas/ficha/qa");
await mkdir(screenshotsDir, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.QA_CHROME || "/usr/bin/google-chrome", args: ["--no-sandbox"] });
const errors = [];

async function openPage(name, viewport) {
  const page = await (await browser.newContext({ serviceWorkers: "block", hasTouch: true, viewport })).newPage();
  page.setDefaultTimeout(8000);
  page.on("pageerror", (error) => errors.push(`${name}: ${error.message}`));
  await page.goto(url);
  await page.locator("#rangeDialog[open]").waitFor();
  return page;
}

/** `kind`: "sala" tem terreno e clima, "vazio" não tem, "quimera" é a chefe e "lida" é um encontro já resolvido. */
const openMap = (page, kind) => page.evaluate(async (kind) => {
  document.querySelector(".tactical-map-fullscreen[open]")?.close();
  const src = "/megadungeon/src/";
  const { tacticalEncounterSession } = await import(`${src}tacticalEncounterSession.js`);
  const { openTacticalMapFullscreen } = await import(`${src}tacticalMapRenderer.js`);
  const { createMapHealth } = await import(`${src}encounterCreatureHealthMap.js`);
  const { getTacticalEncounterUnits } = await import(`${src}tacticalScenePieces.js`);
  const width = 14, height = 10;
  const creature = (creatureId, name, quantity, challengeLabel) => ({ kind: "creature", creatureId, name, quantity, challengeLabel });
  const items = kind === "quimera" ? [creature("quimera", "Quimera", 1, "8")]
    : [creature("ogro", "Ogro", 1, "4"), creature("lobo", "Lobo", 2, "1/2"), creature("gargula", "Gárgula", 1, "2")];
  const node = { resolvedEncounter: { items } };
  if (kind === "quimera") node.chimeraHeads = [["Leão", "slashing"], ["Dragão", "cold"], ["Bode", "piercing"], ["Hidra", "acid"]].map(([name, weakness]) => ({ name, weakness }));
  const places = [[6, 6], [7, 4], [11, 2], [11, 7]];
  const party = [[3, 5], [2, 2], [3, 8], [1, 8]].map(([x, y], index) => ({ id: `party:${index}`, name: `Personagem ${index + 1}`, side: "ally", kind: "party", x, y, width: 1, height: 1 }));
  const enemies = getTacticalEncounterUnits(items).map((unit, index) => ({ ...unit, x: places[index][0], y: places[index][1] }));
  const map = {
    width, height, enemyCount: enemies.length, trapCount: 0,
    ...(kind === "vazio" ? {} : { terrain: { name: "Sala", effect: "Chão de pedra." } }),
    scene: { width, height, terrain: Array(width * height).fill("floor"), features: [], climate: [], markers: [], pieces: [...party, ...enemies] }
  };
  window.__node = node;
  window.__saved = 0;
  const health = createMapHealth(node, kind === "lida" ? null : () => { window.__saved += 1; });
  window.__state = tacticalEncounterSession.openMap(`qa-ficha-${kind}`, map, health);
  openTacticalMapFullscreen(map, { state: window.__state });
}, kind);

async function check(name, viewport) {
  const page = await openPage(name, viewport);
  const dialog = page.locator(".tactical-map-fullscreen[open]");
  const panel = dialog.locator(".tactical-environment-panel");
  const sheet = dialog.locator(".tactical-sheet");
  const tab = (text) => dialog.getByRole("tab", { name: text });
  const press = (text) => sheet.getByRole("button", { name: text, exact: true }).click();
  const type = async (digits) => { for (const digit of digits) await press(digit); };
  const piece = (label) => dialog.locator(`button.tactical-piece[aria-label^="${label}"]`);
  const foe = (id) => dialog.locator(`button.tactical-piece[data-piece-id="${id}"]`);
  const message = () => sheet.locator(".tactical-sheet-message").textContent();
  const meter = () => sheet.locator(".tactical-sheet-health").textContent();
  const choose = (label, value) => sheet.getByLabel(label, { exact: true }).selectOption(value);
  const shoot = (step) => page.screenshot({ path: path.join(screenshotsDir, `${name}-${step}.png`) });
  const checkFit = async (step) => {
    const bad = await page.evaluate(() => {
      const clipped = [...document.querySelectorAll(".tactical-map-fullscreen[open] :is(.tactical-panel-tabs, .tactical-sheet, .tactical-map-tools, .tactical-map-actions, .tactical-piece-buttons) button")]
        .filter((button) => button.checkVisibility() && (button.scrollWidth > button.clientWidth + 1 || button.getBoundingClientRect().right > innerWidth + 1))
        .map((button) => button.textContent);
      return [...clipped, ...(document.querySelector(".tactical-map-fullscreen[open]").scrollWidth > innerWidth + 1 ? ["rolagem lateral"] : [])];
    });
    assert.deepEqual(bad, [], `${name} ${step}`);
  };

  await openMap(page, "sala");
  // Abre no menu de sempre. A aba diz de quem é a ficha, e tocar numa peça não troca a aba.
  assert.equal(await tab("Mapa").getAttribute("aria-selected"), "true");
  assert.equal(await panel.locator(".tactical-environment-section").first().isVisible(), true);
  assert.equal(await sheet.isVisible(), false);
  await foe("creature:0:ogro:0").click();
  assert.equal(await sheet.isVisible(), false);
  await shoot("mapa");
  await checkFit("mapa");
  await tab("Ficha · OG").click();
  assert.equal(await panel.locator(".tactical-environment-section").first().isVisible(), false);
  assert.equal(await dialog.locator(".tactical-add-piece").isVisible(), false);
  assert.match(await sheet.textContent(), /Ogro \(OG\)ND 4/);

  // O teclado da ficha escreve, a conta aparece antes, e o aviso da habilidade também.
  await choose("Tipo de dano", "slashing");
  await type("21");
  assert.equal(await message(), "Dano 21 · metade 10 · confira a ficha");
  await press("Metade");
  assert.equal(await message(), "Perdeu 10 PV.");
  assert.equal(await meter(), "120 / 130 PV");
  await page.keyboard.type("5");
  await page.keyboard.press("7");
  await page.keyboard.press("Backspace");
  assert.equal(await sheet.locator("output").textContent(), "5");
  await press("Curar");
  assert.equal(await meter(), "125 / 130 PV");
  await sheet.getByRole("button", { name: /^Desfazer/ }).click();
  assert.equal(await meter(), "120 / 130 PV");
  assert.equal(await page.evaluate(() => window.__saved), 3);
  await checkFit("ficha");

  // Outra peça troca a ficha e limpa o valor. A redução de dano entra na conta.
  await type("9");
  await foe("creature:2:gargula:0").click();
  assert.equal(await tab("Ficha · GÁ").or(tab("Ficha · GA")).getAttribute("aria-selected"), "true");
  assert.equal(await sheet.locator("output").textContent(), "0");
  await choose("Tipo de dano", "fire");
  await type("12");
  assert.match(await message(), /^Dano 7 · metade 1 \(RD 5\)/);
  await shoot("ficha");
  await press("Limpar");
  await choose("Tipo de dano", "");

  // Com 0 PV, a peça fica apagada, com X, e sem barra. Curar a traz de volta.
  const wolf = foe("creature:1:lobo:0");
  await wolf.click();
  await type("14");
  await press("Dano");
  assert.equal(await message(), "Lobo caiu.");
  assert.match(await wolf.getAttribute("class"), /is-fallen/);
  assert.equal(await wolf.locator(".tactical-fallen-mark").count(), 1);
  assert.equal(await wolf.locator(".tactical-piece-health").count(), 0);
  assert.match(await wolf.getAttribute("aria-label"), /0 de 14 PV, caiu/);
  assert.equal(await dialog.locator(".tactical-piece-health").count(), 3);
  await shoot("caiu");

  // Personagem não tem ficha; a peça temporária também não.
  await piece("Azul").or(foe("party:0")).first().click();
  assert.match(await sheet.textContent(), /não tem ficha no app/);

  // Uma ferramenta aberta mostra o menu; fechada, a ficha volta. Tocar na aba fecha a ferramenta.
  await tab("Mapa").click();
  await dialog.locator(".tactical-marks-trigger").click();
  await wolf.click();
  assert.equal(await dialog.locator(".tactical-marks-card").isVisible(), true);
  await tab(/^Ficha/).click();
  assert.equal(await dialog.locator(".tactical-marks-card").isVisible(), false);
  assert.equal(await sheet.isVisible(), true);

  // Painel escondido: Ficha no topo abre direto nela, e a seta esconde de novo.
  const toggle = dialog.locator(".tactical-panel-toggle");
  await toggle.click();
  assert.equal(await panel.isVisible(), false);
  await foe("creature:0:ogro:0").click();
  assert.match(await dialog.locator(".tactical-map-header > strong").textContent(), /^Ogro · 120\/130 PV/);
  await page.evaluate(() => window.__state.movePiece("creature:0:ogro:0", 8, 6));
  await shoot("escondido");
  await checkFit("escondido");
  await dialog.locator(".tactical-map-tools .tactical-undo-move").click();
  assert.equal(await page.evaluate(() => window.__state.pieces.find(({ id }) => id === "creature:0:ogro:0").x), 6);
  assert.equal(await dialog.locator(".tactical-undo-move").isVisible(), false);
  await dialog.locator(".tactical-map-tools .tactical-sheet-trigger").click();
  assert.equal(await sheet.isVisible(), true);
  assert.equal(await dialog.locator(".tactical-sheet-trigger").count(), 0);
  await tab("Mapa").click();

  // Arrastar e desfazer pelo menu.
  const hero = foe("party:0");
  const box = await hero.boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height * 2.5, { steps: 4 });
  await page.mouse.up();
  const heroY = () => page.evaluate(() => window.__state.pieces.find(({ id }) => id === "party:0").y);
  assert.equal(await heroY(), 7);
  await dialog.locator(".tactical-undo-move").click();
  assert.equal(await heroY(), 5);

  // Jogadores (QR): veem quem caiu, sem abas, barra, PV nem desfazer.
  await dialog.locator(".tactical-share-export").click();
  const share = page.locator(".tactical-share-dialog[open]");
  await share.waitFor();
  const link = await share.getAttribute("data-player-link");
  await page.goto("about:blank");
  await page.goto(link);
  await dialog.waitFor();
  assert.equal(await dialog.locator(".is-fallen .tactical-fallen-mark").count(), 1);
  for (const hidden of [".tactical-piece-health", ".tactical-panel-tabs", ".tactical-sheet", ".tactical-sheet-trigger"]) {
    assert.equal(await dialog.locator(hidden).count(), 0, hidden);
  }
  assert.equal(await dialog.locator(".tactical-undo-move").isVisible(), false);
  assert.doesNotMatch(await dialog.textContent(), /\d PV/);
  await page.waitForTimeout(150);
  await shoot("jogadores");
  await page.goto("about:blank");
  await page.goto(url);
  await page.locator("#rangeDialog[open]").waitFor();

  // Mapa sem terreno nem clima: os botões seguem no topo, e a Ficha abre o painel.
  await openMap(page, "vazio");
  assert.equal(await panel.isVisible(), false);
  await foe("creature:0:ogro:0").click();
  await dialog.locator(".tactical-map-tools .tactical-sheet-trigger").click();
  assert.equal(await sheet.isVisible(), true);
  await toggle.click();
  assert.equal(await panel.isVisible(), false);

  // Quimera: alvo e tipo obrigatórios. Encontro resolvido: só leitura.
  await openMap(page, "quimera");
  await foe("creature:0:quimera:0").click();
  if (!await sheet.isVisible()) await tab(/^Ficha/).click();
  await type("20");
  assert.equal(await sheet.getByRole("button", { name: "Dano", exact: true }).isDisabled(), true);
  await choose("Tipo de dano", "slashing");
  assert.equal(await message(), "Dano 15 · metade 5 (RD 5)");
  await choose("Alvo do dano", "0");
  assert.equal(await message(), "Dano 20 · metade 10");
  await shoot("quimera");
  await checkFit("quimera");
  await press("Dano");
  assert.equal(await meter(), "313 / 333 PV");
  await openMap(page, "lida");
  await foe("creature:0:ogro:0").click();
  assert.equal(await sheet.locator(".tactical-sheet-launcher").isVisible(), false);
  assert.equal(await meter(), "130 / 130 PV");
  await shoot("resolvido");
  await page.context().close();
}

/** O mestre: a tela acende ao abrir o app, apaga depois de meia hora parada e volta com um toque. */
async function checkScreen() {
  const page = await (await browser.newContext({ serviceWorkers: "block" })).newPage();
  await page.clock.install();
  await page.addInitScript(() => {
    window.__locks = [];
    Object.defineProperty(navigator, "wakeLock", { value: { request: async () => {
      const lock = { released: false, release: async () => { lock.released = true; } };
      window.__locks.push(lock);
      return lock;
    } } });
  });
  await page.goto(url);
  await page.locator("#rangeDialog[open]").waitFor();
  const read = () => page.evaluate(() => window.__locks.map(({ released }) => released));
  assert.deepEqual(await read(), [false]);
  await page.clock.fastForward("20:00");
  await page.keyboard.press("Shift");
  await page.clock.fastForward("20:00");
  assert.deepEqual(await read(), [false], "um toque recomeça a contagem");
  await page.clock.fastForward("11:00");
  assert.deepEqual(await read(), [true]);
  await page.keyboard.press("Shift");
  assert.deepEqual(await read(), [true, false]);
  await page.context().close();
}

try {
  await checkScreen();
  await Promise.all([check("tablet", { width: 1180, height: 820 }), check("retrato", { width: 820, height: 1180 }), check("celular", { width: 390, height: 844 })]);
  assert.deepEqual(errors, []);
  console.log("Ficha rápida no mapa: tudo certo.");
} finally {
  await browser.close();
}
