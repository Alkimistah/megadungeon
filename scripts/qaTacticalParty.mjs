import assert from "node:assert/strict";
import { chromium } from "playwright";
import { encodeSessionCode } from "../src/sessionCode.js";

const url = process.env.QA_APP_URL || "http://localhost:5173/megadungeon/";
const browser = await chromium.launch({ executablePath: process.env.QA_CHROME || "/usr/bin/google-chrome", args: ["--no-sandbox"] });
const errors = [];
const all = ["azul", "cinza", "amarelo", "preto", "verde", "vermelho"];

try {
  const context = await browser.newContext({ viewport: { width: 1138, height: 712 }, serviceWorkers: "block" });
  const page = await context.newPage();
  page.setDefaultTimeout(8000);
  page.on("pageerror", (error) => errors.push(error.message));
  const picker = page.locator("#partyPicker");
  const toggle = (id) => picker.locator(`[data-party-id="${id}"]`).click();
  const chosen = () => picker.locator('[aria-pressed="true"]').evaluateAll((items) => items.map((item) => item.dataset.partyId));

  // 1. Seleção na tela principal, com o mínimo de um jogador.
  await page.goto(url);
  await page.locator('[data-range="dungeon-1-10"]').click();
  await page.locator("#rangeConfirm").click();
  await page.locator("#missionDialog").waitFor({ state: "visible" });
  await page.getByRole("button", { name: "Continuar sem missões" }).click();
  await page.locator("#settingsToggle").click();
  assert.deepEqual(await chosen(), all.slice(0, 4));
  await toggle("verde");
  await toggle("cinza");
  assert.deepEqual(await chosen(), ["azul", "amarelo", "preto", "verde"]);
  assert.equal(await picker.locator("legend").innerText(), "Quem está na mesa: 4 jogadores");
  for (const id of ["azul", "amarelo", "preto", "verde"]) await toggle(id);
  assert.deepEqual(await chosen(), ["verde"]);
  assert.equal(await picker.locator("legend").innerText(), "Quem está na mesa: 1 jogador");
  assert.equal(await picker.getByRole("status").innerText(), "Pelo menos um jogador precisa estar na mesa.");
  await toggle("cinza");
  assert.equal(await picker.getByRole("status").textContent(), "");

  for (const [width, height] of [[1138, 712], [712, 1138], [390, 844]]) {
    await page.setViewportSize({ width, height });
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), `cabe em ${width}×${height}`);
    const box = await picker.locator("button").first().boundingBox();
    assert.ok(box.width >= 44 && box.height >= 44, "alvo de toque");
  }
  await page.setViewportSize({ width: 1138, height: 712 });

  // 2. A escolha continua depois de recarregar.
  await page.waitForTimeout(500);
  await page.reload();
  await page.locator("#resumeSection button").first().click();
  await page.locator("#rangeDialog").waitFor({ state: "hidden" });
  assert.deepEqual(await chosen(), ["cinza", "verde"]);

  // 3. Sessões: a antiga só tem a quantidade; a nova diz quem está na mesa.
  const session = { v: 1, mode: "extended-exploration", profile: "dungeon-1-10", floor: 10, mapSeed: "qa-mesa", extendedState: { floor: 10, phase: "boss" } };
  for (const [saved, expected] of [
    [{ tacticalPartySize: 5 }, all.slice(0, 5)], [{ tacticalPartySize: 8 }, all], [{}, all.slice(0, 4)],
    [{ tacticalParty: ["cinza", "vermelho"] }, ["cinza", "vermelho"]]
  ]) {
    await page.evaluate(() => localStorage.clear());
    await page.goto(url);
    await page.locator("#rangeDialog[open]").waitFor();
    page.once("dialog", (dialog) => dialog.accept());
    await page.locator("#sessionFile").setInputFiles({ name: "mesa.txt", mimeType: "text/plain", buffer: Buffer.from(encodeSessionCode({ ...session, ...saved })) });
    await page.locator("#rangeDialog").waitFor({ state: "hidden" });
    assert.deepEqual(await chosen(), expected, JSON.stringify(saved));
  }

  // 4. O mapa do chefe do 10 mostra só quem está na mesa.
  await page.getByRole("button", { name: "Abrir encontro da Matriarca" }).click();
  const scene = page.locator(".scene-modal");
  const mapTab = scene.getByRole("tab", { name: /Mapa/ });
  if (await mapTab.count()) await mapTab.click();
  await scene.getByRole("button", { name: "Expandir" }).click();
  const map = page.locator(".tactical-map-fullscreen[open]");
  await map.waitFor();
  const party = map.locator('.tactical-piece[data-piece-id^="party"]');
  assert.deepEqual(await party.evaluateAll((items) => items.map((item) => item.getAttribute("aria-label"))), ["Cinza", "Vermelho"]);
  assert.equal(await party.locator(".is-art svg").count(), 2);
  assert.equal(await map.locator(".tactical-legend-item", { hasText: "Grupo" }).locator("svg").count(), 1);

  assert.deepEqual(errors, []);
  console.log("Mesa: seleção, salvamento, sessões antigas e bonecos no mapa passaram.");
} finally {
  await browser.close();
}
