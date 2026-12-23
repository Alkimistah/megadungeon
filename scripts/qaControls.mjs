// Botões lado a lado, lista com busca e contador, no toque, no mouse e no teclado, e nenhum select fora do padrão.
import assert from "node:assert/strict";
import { chromium } from "@playwright/test";

const url = process.env.QA_APP_URL || "http://localhost:5173/megadungeon/";
const browser = await chromium.launch({ executablePath: process.env.QA_CHROME || "/usr/bin/google-chrome", args: ["--no-sandbox"] });
const errors = [];

async function openHome(options) {
  const context = await browser.newContext({ serviceWorkers: "block", ...options });
  const page = await context.newPage();
  page.setDefaultTimeout(8000);
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto(url);
  await page.locator("#rangeDialog[open]").waitFor();
  return page;
}

const choiceOf = (select) => select.locator("xpath=following-sibling::*[contains(@class, 'choice')][1]");

async function checkComputer() {
  const page = await openHome({ viewport: { width: 1280, height: 800 } });
  await page.locator("#quickTreasure").click();
  const dialog = page.locator("#treasureDialog[open]");
  await dialog.waitFor();
  const kind = dialog.locator(".treasure-f-kind");
  const table = dialog.locator(".treasure-f-table");
  const list = page.locator(".choice-panel");

  // Botões lado a lado mudam o select e avisam a tela.
  await choiceOf(kind).getByText("Tabela específica").click();
  assert.equal(await kind.inputValue(), "table");
  assert.ok(await choiceOf(table).isVisible(), "a escolha não avisou a tela");

  // Busca sem acento; Enter escolhe e o foco volta ao campo.
  await choiceOf(table).click();
  await page.keyboard.type("pocoes");
  assert.equal(await list.locator(".choice-item").count(), await table.locator("option").filter({ hasText: /poções/i }).count());
  await page.keyboard.press("Enter");
  assert.equal(await list.count(), 0);
  assert.match(await choiceOf(table).innerText(), /Poções/);
  assert.match(await table.evaluate((node) => node.selectedOptions[0].textContent), /Poções/);
  assert.ok(await table.evaluate((node) => node === document.activeElement));

  // Esc fecha só a lista; o segundo toque no campo também.
  await choiceOf(table).click();
  await page.keyboard.type("nada disso");
  await list.getByText("Nada com esse nome.").waitFor();
  await page.keyboard.press("Escape");
  assert.equal(await list.count(), 0);
  assert.ok(await dialog.isVisible(), "Esc na lista fechou a janela");
  await choiceOf(table).click();
  await choiceOf(table).click();
  assert.equal(await list.count(), 0, "o segundo toque não fechou a lista");
  await choiceOf(table).click();
  await dialog.locator("h2").first().click();
  assert.equal(await list.count(), 0, "tocar fora não fechou a lista");

  // Teclado: setas trocam os botões; no select longo, abrem a lista.
  await kind.focus();
  await page.keyboard.press("ArrowLeft");
  assert.equal(await kind.inputValue(), "nd");
  const nd = dialog.locator(".treasure-f-nd");
  await nd.focus();
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  assert.equal(await nd.evaluate((node) => node.selectedOptions[0].textContent), await nd.evaluate((node) =>
    node.options[[...node.options].findIndex(({ value }) => value === "1") + 1].textContent));

  // Valor posto pelo código e opção desligada aparecem no desenho.
  const mode = dialog.locator(".treasure-f-mode");
  await choiceOf(mode).getByText("Metade").click();
  await choiceOf(dialog.locator(".treasure-f-columns")).getByText("Só itens").click();
  assert.equal(await mode.inputValue(), "padrão");
  assert.equal(await choiceOf(mode).locator(".is-on").innerText(), "Padrão");
  await choiceOf(mode).getByText("Metade").click();
  assert.equal(await mode.inputValue(), "padrão", "a opção desligada foi escolhida");

  // Contador.
  const quantity = dialog.locator(".treasure-f-qty");
  const stepper = quantity.locator("xpath=..");
  await stepper.getByText("+").click();
  await stepper.getByText("+").click();
  await stepper.getByText("−").click();
  assert.equal(await quantity.inputValue(), "2");
  await stepper.getByText("−").click();
  await stepper.getByText("−").click();
  assert.equal(await quantity.inputValue(), "1");
  await dialog.locator(".treasure-add").click();
  await dialog.locator(".treasure-remove").last().click();
  assert.equal(await dialog.locator(".treasure-input-row").count(), 1);
  assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll("select:not(.choice-native)")].map((node) => node.id)), []);
  await page.context().close();
}

async function checkPhone() {
  const page = await openHome({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  await page.locator("#quickEncounter").tap();
  const dialog = page.locator("#manualEncounterDialog[open]");
  await dialog.waitFor();
  await dialog.locator("#manualEncounterFilters summary").tap();
  const type = dialog.locator("#manualEncounterCreatureTypeInput");
  await choiceOf(type).tap();
  const list = page.locator(".choice-panel");
  assert.notEqual(await page.evaluate(() => document.activeElement.className), "choice-search", "o teclado subiria sem a pessoa pedir");
  const box = await list.boundingBox();
  assert.ok(box.x >= 0 && box.x + box.width <= 390 && box.y >= 0 && box.y + box.height <= 844, `lista fora da tela: ${JSON.stringify(box)}`);
  await list.locator(".choice-search").fill("espirito");
  const item = list.locator(".choice-item").first();
  assert.ok((await item.boundingBox()).height >= 44);
  const text = await item.innerText();
  await item.tap();
  assert.equal(await choiceOf(type).innerText(), text);
  const small = await dialog.evaluate((node) => [...node.querySelectorAll("button, .choice, .stepper")]
    .filter((item) => item.offsetWidth && !item.closest(".stepper button, .stepper > button") && item.offsetHeight < 44).map((item) => item.textContent));
  assert.deepEqual(small, []);
  assert.ok(await dialog.evaluate((node) => node.scrollWidth <= node.clientWidth), "a janela rola de lado");
  await page.context().close();
}

try {
  await Promise.all([checkComputer(), checkPhone()]);
  assert.deepEqual(errors, []);
  console.log("QA dos controles: tudo certo.");
} finally {
  await browser.close();
}
