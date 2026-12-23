// Disposição das telas em tablet, computador e celular: tela inicial e mapa do andar.
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { chromium } from "@playwright/test";

const url = process.env.QA_APP_URL || "http://localhost:5173/megadungeon/";
const shots = "tmp/previas/revisao-telas";
await mkdir(shots, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.QA_CHROME || "/usr/bin/google-chrome", args: ["--no-sandbox"] });
const errors = [];

const boxOf = (page, selector) => page.locator(selector).boundingBox();
const overlaps = (a, b) => a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

async function checkTools(page, name) {
  const toggle = page.locator("#homeToolsToggle");
  const cards = async () => (await boxOf(page, "#rangeCards")).width;
  const openWidth = await cards();
  assert.equal(await toggle.getAttribute("aria-expanded"), "true");
  await toggle.click();
  assert.equal(await toggle.getAttribute("aria-expanded"), "false");
  assert.ok(await cards() > openWidth + 150, "os cartões não ganharam o espaço do menu");
  await page.screenshot({ path: `${shots}/${name}-inicio-fechado.png` });
  await page.reload();
  await page.locator("#resumeExpedition").waitFor();
  assert.equal(await toggle.getAttribute("aria-expanded"), "false", "o app esqueceu o menu fechado");
  // Só o ícone, com o nome para leitores de tela, e continua a um toque.
  const treasure = page.locator("#quickTools").getByRole("button", { name: "Rolar tesouros" });
  assert.ok((await treasure.boundingBox()).width < 60);
  await treasure.click();
  await page.locator("#treasureDialog[open]").waitFor();
  await page.keyboard.press("Escape");
  await toggle.click();
}

async function checkScreen({ name, width, height, isMobile = false }) {
  const context = await browser.newContext({ viewport: { width, height }, isMobile, hasTouch: true, serviceWorkers: "block" });
  const page = await context.newPage();
  page.setDefaultTimeout(10000);
  page.on("pageerror", (error) => errors.push(`${name}: ${error.message}`));
  await page.goto(url);
  await page.locator("#rangeDialog[open]").waitFor();
  const start = await boxOf(page, ".home-start");
  assert.ok(Math.abs((await boxOf(page, ".live-join")).width - start.width) <= 1, "sem expedição, a entrada ocupa a linha");

  await page.locator('[data-range="forest-11-20"]').click();
  await page.locator("#rangeConfirm").click();
  await page.getByRole("button", { name: "Continuar sem missões" }).click();
  await page.locator("#missionDialog").waitFor({ state: "hidden" });

  const scale = await page.locator("#map").evaluate((svg) => svg.getBoundingClientRect().width / svg.viewBox.baseVal.width);
  assert.ok(scale >= 0.99, `mapa do andar em ${scale}`);
  const container = await page.locator("#container").evaluate((node) => [node.scrollWidth, node.clientWidth, node.scrollHeight, node.clientHeight]);
  if (width >= 1024) assert.ok(container[0] <= container[1] && container[2] <= container[3], `mapa do andar rola em ${name}: ${container}`);
  assert.ok(!overlaps(await boxOf(page, "#advanceNodeFloorButton"), await boxOf(page, "#legendToggle")), "a legenda cobre Avançar andar");
  await page.screenshot({ path: `${shots}/${name}-andar.png` });
  await page.waitForTimeout(500);

  await page.reload();
  await page.locator("#resumeExpedition").waitFor();
  const resume = await boxOf(page, "#resumeSection");
  const join = await boxOf(page, ".live-join");
  if (width > 700) {
    const share = resume.width / (resume.width + join.width);
    assert.ok(Math.abs(share - 0.65) < 0.02 && Math.abs(resume.y - join.y) <= 1, `Continuar com ${share} da linha`);
  } else assert.ok(join.y >= resume.y + resume.height);
  const size = await page.locator("#rangeDialog").evaluate((node) => [node.scrollWidth, node.clientWidth, node.scrollHeight, node.clientHeight]);
  assert.ok(size[0] <= size[1], `a tela inicial rola de lado em ${name}`);
  if (width >= 820) assert.ok(size[2] <= size[3], `a tela inicial não cabe em ${name}: ${size}`);
  const small = await page.locator("#rangeDialog").evaluate((dialog) => [...dialog.querySelectorAll("button, input[type=text]")]
    .filter((node) => node.offsetWidth && node.offsetHeight < 44).map((node) => node.id || node.textContent));
  assert.deepEqual(small, [], `botões com menos de 44 px em ${name}`);
  await page.screenshot({ path: `${shots}/${name}-inicio.png` });
  if (width >= 900) await checkTools(page, name);
  await context.close();
  console.log(`${name}: ok`);
}

try {
  const screens = [
    { name: "tablet", width: 1180, height: 820 },
    { name: "tablet-8", width: 1024, height: 768 },
    { name: "tablet-em-pe", width: 820, height: 1180 },
    { name: "computador", width: 1440, height: 900 },
    { name: "celular", width: 390, height: 844, isMobile: true },
    { name: "celular-pequeno", width: 360, height: 640, isMobile: true }
  ];
  // Duas telas por vez: mais que isso atrasa o servidor de desenvolvimento.
  while (screens.length) await Promise.all(screens.splice(0, 2).map(checkScreen));
  assert.deepEqual(errors, []);
  console.log("QA das telas: tudo certo.");
} finally {
  await browser.close();
}
