import { mkdir } from "node:fs/promises";

import { chromium } from "@playwright/test";

const APP_URL = process.env.QA_APP_URL || "http://localhost:5173/megadungeon/";
const SHOT_DIR = "tmp/previas/cidade-de-praxis/qa";
const VIEWPORTS = [
  { width: 1024, height: 768, tag: "paisagem" },
  { width: 768, height: 1024, tag: "retrato" }
];
const FORBIDDEN = /archon|kallyadranoch|regente velado|\bselo\b/i;

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

const squash = (value) => value.replace(/\s+/g, " ").trim();

async function openHome(browser, viewport) {
  const context = await browser.newContext({ viewport, serviceWorkers: "block" });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (error) => errors.push(error));
  await page.goto(APP_URL);
  await page.locator("#rangeDialog[open]").waitFor();
  return { page, context, errors };
}

async function openArea(page, name) {
  await page.locator(".praxis-area-button", { hasText: name }).click();
}

try {
  await mkdir(SHOT_DIR, { recursive: true });
} catch (error) {
  throw error;
}
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || "/usr/bin/google-chrome", args: ["--no-sandbox"] });
try {
  for (const viewport of VIEWPORTS) {
    const { page, context, errors } = await openHome(browser, viewport);
    const shot = (name) => page.screenshot({ path: `${SHOT_DIR}/${name}-${viewport.tag}.png` });

    // 1. Botão como terceiro item.
    const tools = page.locator(".quick-tools .quick-tool");
    assert((await tools.count()) >= 3, "esperadas ao menos tres ferramentas rapidas");
    assert((await tools.nth(2).getAttribute("id")) === "quickCity", "#quickCity deveria ser o terceiro .quick-tool");
    assert(squash(await tools.nth(2).innerText()) === "Cidade de Práxis", "texto do botao da cidade");

    // 2. Abrir.
    await page.locator("#quickCity").click();
    await page.locator("#praxisDialog[open]").waitFor();
    assert(await page.locator("#praxisDialog").evaluate((el) => el.classList.contains("is-home-tool")), "#praxisDialog deveria ter is-home-tool");

    // 3. Áreas clicáveis: 6 áreas distintas (o Coração tem dois elementos) e 7 botões na lista.
    const hotspotAreas = await page.locator(".praxis-hotspot").evaluateAll((nodes) => [...new Set(nodes.map((n) => n.dataset.area))]);
    assert(hotspotAreas.length === 6, `esperadas 6 areas clicaveis distintas, vieram ${hotspotAreas.length}`);
    assert((await page.locator(".praxis-area-button").count()) === 7, "esperados 7 botoes na lista de areas");
    await page.waitForFunction(() => document.querySelector(".praxis-map img")?.complete);
    await page.locator(".praxis-map").scrollIntoViewIfNeeded();
    await page.waitForTimeout(500);
    await shot("mapa");

    // Em retrato, escolher pelo mapa leva o título da área à vista.
    if (viewport.tag === "retrato") {
      await page.locator('.praxis-hotspot[data-area="guilda"]').click();
      await page.waitForTimeout(1200);
      const box = await page.locator(".praxis-area-detail h3").boundingBox();
      assert(box && box.y >= 0 && box.y + box.height <= viewport.height, `titulo da area fora da janela: ${JSON.stringify(box)}`);
    }

    // 4. Distrito Social.
    await openArea(page, "Distrito Social");
    assert((await page.locator(".praxis-place").count()) === 3, "Distrito Social deveria ter 3 cartoes");

    // 5. Sorteio de rumor no Rubro Andar.
    const rubro = page.locator(".praxis-place", { hasText: "O Rubro Andar" });
    const seen = [];
    for (let i = 0; i < 5; i += 1) {
      await rubro.locator(".praxis-rumor-button").click();
      seen.push(squash(await rubro.locator(".praxis-rumor-drawn").innerText()));
    }
    for (let i = 1; i < seen.length; i += 1) assert(seen[i] !== seen[i - 1], `rumor repetido em cliques seguidos: ${seen[i]}`);
    await shot("distrito-social");

    // 6. Mercado dos Cristais.
    await openArea(page, "Distrito Comercial");
    const market = page.locator(".praxis-place", { hasText: "Mercado dos Cristais" });
    assert((await market.locator(".praxis-crystal-row").count()) === 22, "Mercado deveria mostrar 22 linhas de valores");
    assert(squash(await market.locator(".praxis-crystal-table").innerText()).includes("T$ 1.200"), "valor do ND 10 (T$ 1.200) ausente");
    await shot("distrito-comercial");

    // 7. Sem segredos.
    for (const area of ["Coração de Práxis", "Distrito da Guilda", "Distrito Comercial", "Distrito Social", "Distrito Arcano", "Borda Viva", "Arredores"]) {
      await openArea(page, area);
      const content = await page.locator("#praxisDialog").innerText();
      assert(!FORBIDDEN.test(content), `texto proibido na modal em ${area}`);
    }

    // 8. Esc.
    await page.keyboard.press("Escape");
    await page.locator("#praxisDialog[open]").waitFor({ state: "detached" }).catch(() => {});
    assert((await page.locator("#praxisDialog[open]").count()) === 0, "Esc deveria fechar a modal");
    assert((await page.evaluate(() => document.activeElement?.id)) === "quickCity", "foco deveria voltar a #quickCity");

    assert(errors.length === 0, `erros de pagina: ${errors.map((e) => e.message).join("; ")}`);
    await context.close();
    console.log(`ok cidade de Praxis ${viewport.tag}`);
  }
  console.log("qa:praxis passou");
} finally {
  await browser.close();
}
