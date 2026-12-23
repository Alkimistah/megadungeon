// Ponteiro do mapa ao vivo entre o mestre e dois jogadores, com a API local. Os outros dois terminais são os de `qaLiveMap.mjs`.
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import path from "node:path";
import { chromium } from "@playwright/test";

const url = process.env.QA_APP_URL || "http://localhost:5173/megadungeon/";
const screenshotsDir = path.resolve("tmp/previas/ponteiro/qa");
await mkdir(screenshotsDir, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.QA_CHROME || "/usr/bin/google-chrome", args: ["--no-sandbox"] });
const errors = [];
const sent = [];

async function openPage(name, options) {
  const context = await browser.newContext({ serviceWorkers: "block", hasTouch: true, ...options });
  const page = await context.newPage();
  page.setDefaultTimeout(8000);
  page.on("pageerror", (error) => errors.push(`${name}: ${error.message}`));
  page.on("websocket", (socket) => socket.on("framesent", ({ payload }) => sent.push(String(payload))));
  return page;
}

const openMasterMap = (page) => page.evaluate(async () => {
  const { openTacticalMapFullscreen } = await import("/megadungeon/src/tacticalMapRenderer.js");
  const { tacticalEncounterSession } = await import("/megadungeon/src/tacticalEncounterSession.js");
  const foe = (id, x) => ({ id, name: "Ogro furioso", side: "enemy", kind: "enemy", x, y: 5, width: 1, height: 1 });
  const party = [0, 1, 2, 3].map((x) => ({ id: `party-${x}`, name: "Jogador", side: "ally", kind: "party", x: x + 1, y: 6, width: 1, height: 1 }));
  const map = {
    width: 16, height: 12, enemyCount: 2, trapCount: 0, terrain: { name: "Sala", effect: "Sem efeito.", features: [] },
    scene: { width: 16, height: 12, terrain: Array(192).fill("floor"), features: [], markers: [], climate: [], pieces: [...party, foe("f1", 7), foe("f2", 14)] }
  };
  const state = tacticalEncounterSession.openMap("ponteiro", map);
  window.__qa = { state };
  openTacticalMapFullscreen(map, { state });
});

const board = (page) => page.locator(".tactical-map-fullscreen[open]");
const trigger = (page) => board(page).getByRole("button", { name: "Apontar", exact: true });
const mark = (page, who) => board(page).locator(`.tactical-pointer[data-who="${who}"]`);
const title = (page) => board(page).locator(".tactical-map-header > strong").textContent();
const places = (page) => board(page).locator(".tactical-piece[data-piece-id]").evaluateAll((nodes) => nodes.map((node) => node.style.cssText).join());

async function until(check, message) {
  for (let i = 0; i < 120; i++) {
    if (await check()) return;
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  assert.fail(message);
}

const cellCenter = async (page, column, row) => {
  const box = await board(page).locator(".tactical-grid").boundingBox();
  return [box.x + box.width * (column + 0.5) / 16, box.y + box.height * (row + 0.5) / 12];
};

try {
  const master = await openPage("mestre", { viewport: { width: 1180, height: 820 } });
  await master.goto(url);
  await master.locator("#rangeDialog[open]").waitFor();
  await openMasterMap(master);
  assert.equal(await trigger(master).count(), 0, "Apontar apareceu sem jogadores");
  await board(master).locator(".tactical-live-button").click();
  const dialog = master.locator(".tactical-live-dialog[open]");
  await dialog.waitFor();
  const link = await dialog.getAttribute("data-player-link");
  await dialog.getByRole("button", { name: "Voltar ao mapa" }).click();

  const phone = await openPage("celular", { viewport: { width: 390, height: 844 }, isMobile: true });
  const tablet = await openPage("tablet", { viewport: { width: 1180, height: 820 } });
  await Promise.all([phone, tablet].map(async (page) => {
    await page.goto(link);
    await board(page).waitFor();
  }));

  // 1. O jogador escolhe o personagem uma vez. Cancelar não liga nada.
  await trigger(phone).click();
  await phone.getByRole("button", { name: "Cancelar" }).click();
  assert.equal(await trigger(phone).getAttribute("aria-pressed"), "false");
  await trigger(phone).click();
  const characters = await phone.locator(".tactical-pointer-characters button").allTextContents();
  assert.equal(characters.length, 4);
  assert.equal(await board(phone).locator(".tactical-map-actions .tactical-pointer-trigger").count(), 0, "no celular, Apontar ficou ao lado do Fechar");
  await phone.screenshot({ path: path.join(screenshotsDir, "escolha.png") });
  const [mine] = await phone.locator(".tactical-pointer-characters button").all();
  await mine.click();
  assert.equal(await trigger(phone).getAttribute("aria-pressed"), "true");
  await trigger(phone).click();
  await trigger(phone).click();
  assert.equal(await phone.locator(".tactical-pointer-characters").count(), 0, "perguntou o personagem de novo");
  const who = await phone.evaluate(() => localStorage.getItem("mega-dungeon-pointer-character"));

  // 2. O toque do jogador acende o ponto no mestre e no outro jogador, no mesmo quadrado, e nenhuma peça anda.
  const before = await places(master);
  await phone.touchscreen.tap(...await cellCenter(phone, 2, 6));
  await until(async () => await mark(master, who).count() === 1 && await mark(tablet, who).count() === 1, "o ponto do jogador não chegou");
  assert.equal(await title(master), `${characters[0]} aponta C7`);
  assert.equal(await title(tablet), `${characters[0]} aponta C7`);
  assert.equal(await places(master), before, "apontar moveu uma peça");

  // 3. O mestre arrasta: o ponto anda com o rastro nas outras telas, e a seta aparece no celular.
  await trigger(master).click();
  await master.mouse.move(...await cellCenter(master, 7, 5));
  await master.mouse.down();
  await master.mouse.move(...await cellCenter(master, 14, 1), { steps: 25 });
  await until(async () => (await title(tablet)).includes("Mestre aponta O2"), "o arraste do mestre não chegou");
  const trail = await mark(tablet, "gm").locator("polyline").getAttribute("points");
  assert.ok(trail.split(" ").length > 1, "sem rastro");
  const arrow = board(phone).locator(".tactical-pointer-arrow");
  await arrow.waitFor();
  await master.screenshot({ path: path.join(screenshotsDir, "mestre.png") });
  await phone.screenshot({ path: path.join(screenshotsDir, "celular-seta.png") });
  await tablet.screenshot({ path: path.join(screenshotsDir, "tablet.png") });
  assert.equal(await places(master), before, "apontar moveu uma peça do mestre");

  // O dedo parado mantém o ponto aceso além dos 4 segundos.
  await master.waitForTimeout(4600);
  assert.equal(await mark(tablet, "gm").count(), 1, "o ponto apagou com o dedo na tela");
  assert.equal(await mark(tablet, who).count(), 0, "o toque ficou aceso além do tempo");
  await arrow.click();
  await until(async () => await arrow.count() === 0, "a seta não levou ao ponto");
  await phone.screenshot({ path: path.join(screenshotsDir, "celular-ponto.png") });
  await master.mouse.up();
  await until(async () => await mark(tablet, "gm").count() === 0, "o ponto solto não apagou");
  assert.equal(await title(tablet), "Mapa dos jogadores · A1–P12");

  // 4. No celular, com Apontar ligado, dois dedos ainda mudam o zoom, e o ponto do primeiro some.
  const frame = board(phone).locator(".tactical-board-frame");
  const width = (await frame.boundingBox()).width;
  const stage = await board(phone).locator(".tactical-stage").boundingBox();
  const [cx, cy] = [stage.x + stage.width / 2, stage.y + stage.height / 2];
  const touch = await phone.context().newCDPSession(phone);
  const send = (type, points) => touch.send("Input.dispatchTouchEvent", { type, touchPoints: points.map(([x, y], id) => ({ x, y, id })) });
  await send("touchStart", [[cx - 30, cy]]);
  await send("touchStart", [[cx - 30, cy], [cx + 30, cy]]);
  await send("touchMove", [[cx - 60, cy], [cx + 60, cy]]);
  await send("touchEnd", []);
  assert.ok((await frame.boundingBox()).width > width * 1.2, "dois dedos não aproximaram");
  await until(async () => await board(master).locator(".tactical-pointer").count() === 0, "o zoom deixou um ponto");

  // 5. Outra ferramenta desliga o ponteiro, e o ponteiro fecha a ferramenta.
  await board(master).getByRole("button", { name: "Área de efeito" }).click();
  assert.equal(await trigger(master).getAttribute("aria-pressed"), "false");
  await trigger(master).click();
  assert.equal(await board(master).locator(".tactical-area-card").isVisible(), false);

  // 6. O arraste mais rápido fica abaixo do limite da API, e a conexão continua.
  sent.length = 0;
  const [x, y] = await cellCenter(master, 3, 3);
  await master.mouse.move(x, y);
  await master.mouse.down();
  const start = Date.now();
  while (Date.now() - start < 3000) await master.mouse.move(x + (Date.now() - start) / 20, y);
  await master.mouse.up();
  const count = sent.filter((text) => text.includes('"point"')).length;
  assert.ok(count > 15 && count < 45, `${count} mensagens em 3 segundos`);
  assert.match(await board(master).locator(".tactical-live-button").textContent(), /^Ao vivo · 2$/);
  assert.ok(!/Ogro/.test(sent.join()));

  // 7. A escolha fica no aparelho, e encerrar a sala tira o botão do mestre.
  await phone.reload();
  await board(phone).waitFor();
  await trigger(phone).click();
  assert.equal(await trigger(phone).getAttribute("aria-pressed"), "true");
  await board(phone).locator(".tactical-pointer-who").click();
  await phone.locator(".tactical-pointer-characters button").nth(1).click();
  assert.notEqual(await phone.evaluate(() => localStorage.getItem("mega-dungeon-pointer-character")), who);
  await board(master).locator(".tactical-live-button").click();
  await dialog.getByRole("button", { name: "Encerrar sala" }).click();
  await until(async () => await trigger(master).count() === 0, "Apontar ficou depois da sala encerrada");

  // 8. Virar o aparelho para uma tela grande devolve o botão ao topo, antes do Fechar.
  const other = await openPage("sala nova", { viewport: { width: 390, height: 844 }, isMobile: true });
  await board(master).locator(".tactical-live-button").click();
  await dialog.waitFor();
  await other.goto(await dialog.getAttribute("data-player-link"));
  await board(other).waitFor();
  await other.setViewportSize({ width: 1180, height: 820 });
  assert.deepEqual(await board(other).locator(".tactical-map-actions button:not([hidden])").allTextContents(), ["Apontar", "Fechar"]);

  assert.deepEqual(errors, []);
  console.log("Ponteiro ao vivo: tudo certo.");
} finally {
  await browser.close();
}
