import { mkdir } from "node:fs/promises";
import assert from "node:assert/strict";

import { chromium } from "@playwright/test";

import { creatureCatalog } from "../src/creatureCatalog/index.js";

const APP_URL = process.env.QA_APP_URL || "http://localhost:5173/megadungeon/";
const SHOT_DIR = "tmp/previas/encontro-avulso-busca/qa";
const VIEWPORTS = [
  { width: 1024, height: 768, tag: "paisagem", hasTouch: false },
  { width: 768, height: 1024, tag: "retrato", hasTouch: true }
];
const TOTAL_CREATURES = creatureCatalog.length;

async function openEncounterFromHome(browser, viewport) {
  const context = await browser.newContext({
    viewport: { width: viewport.width, height: viewport.height },
    hasTouch: viewport.hasTouch,
    serviceWorkers: "block"
  });
  const page = await context.newPage();
  page.on("pageerror", (error) => {
    throw error;
  });
  await page.goto(APP_URL);
  await page.locator("#rangeDialog[open]").waitFor();
  await page.locator("#quickEncounter").click();
  await page.locator("#manualEncounterDialog[open]").waitFor();
  return page;
}

async function runChecks(page, viewport) {
  const dialog = page.locator("#manualEncounterDialog");
  const input = dialog.getByLabel("Criatura", { exact: true });
  const list = dialog.locator("#manualEncounterCreatureList");
  const chosen = dialog.locator("#manualEncounterCreatureChosen");
  const clear = dialog.getByRole("button", { name: "Limpar criatura" });
  const hint = dialog.locator("#manualEncounterCreatureHint");
  const budget = dialog.getByLabel("Orçamento de combate");
  const filterChallenge = dialog.locator("#manualEncounterCatalogChallengeInput");
  const filtersDetails = dialog.locator("#manualEncounterFilters");

  // 1. Focar abre a lista; digitar "aranha" mostra 5 opções ordenadas, com "ND" e aviso correto.
  await input.focus();
  await list.waitFor({ state: "visible" });
  assert.equal(await input.getAttribute("aria-expanded"), "true");

  await input.fill("aranha");
  const options = list.locator('[role="option"]');
  assert.equal(await options.count(), 5, "esperadas 5 fichas com 'aranha'");
  const optionTexts = await options.allInnerTexts();
  for (const text of optionTexts) {
    assert.ok(text.includes("ND"), `opção sem ND: ${text}`);
  }
  const normalizedHint = (await hint.innerText()).replace(/\s+/g, " ").trim();
  assert.equal(normalizedHint, 'Sorteio entre 5 fichas com "aranha" — ou escolha uma acima.');
  await page.screenshot({ path: `${SHOT_DIR}/aranha-lista-${viewport.tag}.png` });

  // 2. ArrowDown 3 vezes e Enter escolhe "Aranha Gigante · ND 2", desativa orçamento e gera encontro.
  await input.press("ArrowDown");
  await input.press("ArrowDown");
  await input.press("ArrowDown");
  await input.press("Enter");

  await chosen.waitFor({ state: "visible" });
  assert.equal((await chosen.innerText()).trim(), "Aranha Gigante · ND 2");
  assert.equal(await input.getAttribute("data-creature-id"), "aranha-gigante");
  assert.equal(await budget.isEnabled(), false, "orçamento deveria estar desativado");

  await dialog.getByRole("button", { name: "Gerar encontro", exact: true }).click();
  const encounterItems = dialog.locator(".encounter-list-item");
  assert.equal(await encounterItems.count(), 1);
  assert.ok((await encounterItems.first().innerText()).includes("1 x Aranha Gigante"));
  await page.screenshot({ path: `${SHOT_DIR}/escolhida-${viewport.tag}.png` });

  // 3. Limpar com ✕ restaura orçamento e aviso padrão.
  await clear.click();
  assert.equal(await chosen.isHidden(), true);
  assert.equal(await input.getAttribute("data-creature-id") || "", "");
  assert.equal(await budget.isEnabled(), true, "orçamento deveria voltar a ficar ativo");
  assert.equal(
    (await hint.innerText()).replace(/\s+/g, " ").trim(),
    `Sorteio pelo orçamento entre ${TOTAL_CREATURES} fichas.`
  );

  // 4. "aranha" + filtro ND da ficha = 2 deixa só Aranha Gigante; trocar filtro para 4 limpa escolha.
  await input.press("Escape");
  if (!(await filtersDetails.evaluate((el) => el.open))) {
    await filtersDetails.locator("summary").click();
  }
  await input.fill("aranha");
  await filterChallenge.selectOption("2");
  await input.focus();
  await list.waitFor({ state: "visible" });
  assert.equal(await options.count(), 1);
  assert.ok((await options.first().innerText()).includes("Aranha Gigante"));

  await options.first().click();
  await chosen.waitFor({ state: "visible" });
  assert.equal(await input.getAttribute("data-creature-id"), "aranha-gigante");

  await filterChallenge.selectOption("4");
  assert.equal(await chosen.isHidden(), true, "trocar filtro para ND 4 deveria limpar a escolha");
  assert.equal(await input.getAttribute("data-creature-id") || "", "");
  assert.equal(await budget.isEnabled(), true);

  await filterChallenge.selectOption("");

  // 5. "xyz" mostra mensagem vazia na lista e aviso de alerta.
  await input.focus();
  await input.fill("xyz");
  assert.equal(await options.count(), 0);
  assert.equal((await list.innerText()).trim(), 'Nenhuma ficha com "xyz".');
  assert.equal(
    (await hint.innerText()).replace(/\s+/g, " ").trim(),
    'Nenhuma ficha com "xyz": não há o que sortear.'
  );
  assert.ok(await hint.evaluate((el) => el.classList.contains("warn")), "aviso deveria ter classe warn");
  await page.screenshot({ path: `${SHOT_DIR}/vazio-${viewport.tag}.png` });

  // 6. No viewport com toque, tap numa opção escolhe a ficha.
  if (viewport.hasTouch) {
    await clear.click();
    await input.focus();
    await input.fill("aranha");
    await list.waitFor({ state: "visible" });
    await options.nth(2).tap();
    await chosen.waitFor({ state: "visible" });
    assert.equal(await input.getAttribute("data-creature-id"), "aranha-gigante");
  }

  // 7. Fechar e reabrir pela tela inicial deixa o campo vazio.
  await dialog.locator("#manualEncounterClose").click();
  await dialog.waitFor({ state: "hidden" });
  await page.locator("#quickEncounter").click();
  await dialog.waitFor({ state: "visible" });
  assert.equal(await chosen.isHidden(), true);
  assert.equal(await input.inputValue(), "");
  assert.equal(await input.getAttribute("data-creature-id") || "", "");
  assert.equal(await budget.isEnabled(), true);
}

await mkdir(SHOT_DIR, { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || "/usr/bin/google-chrome",
  args: ["--no-sandbox"]
});

try {
  for (const viewport of VIEWPORTS) {
    const page = await openEncounterFromHome(browser, viewport);
    await runChecks(page, viewport);
    await page.context().close();
    console.log(`ok busca encontro avulso ${viewport.tag}`);
  }
  console.log("qa:encounter-search passou");
} finally {
  await browser.close();
}
