import { mkdir } from "node:fs/promises";

import { chromium } from "@playwright/test";

import { PRAXIS_AREAS } from "../src/praxis/praxisCity.js";

const APP_URL = process.env.QA_APP_URL || "http://localhost:5173/megadungeon/";
const SHOT_DIR = "tmp/previas/cidade-de-praxis/qa";
const VIEWPORTS = [
  { width: 1280, height: 800, tag: "paisagem-larga" },
  { width: 800, height: 1280, tag: "retrato-alto" },
  { width: 1024, height: 768, tag: "paisagem" },
  { width: 768, height: 1024, tag: "retrato" }
];
const AREAS = ["Coração de Práxis", "Distrito da Guilda", "Distrito Comercial", "Distrito Social", "Distrito Arcano", "Borda Viva", "Arredores"];
const RUMORS = PRAXIS_AREAS.flatMap((area) => area.places).flatMap((place) => place.rumors);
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

/** Do ponto em que estiver, volta à cidade inteira e abre a área pela placa do mapa. */
async function openArea(page, name) {
  const whole = page.locator(".praxis-whole");
  if (await whole.isVisible()) await whole.click();
  await page.locator(".praxis-label", { hasText: name }).click();
}

async function openPlace(page, area, name) {
  await openArea(page, area);
  await page.locator(".praxis-card", { hasText: name }).click();
}

/** Nomes de edifícios cortados pelo quadro ou um sobre o outro. */
function findLabelProblems() {
  const stage = document.querySelector(".praxis-stage").getBoundingClientRect();
  const labels = [...document.querySelectorAll(".praxis-pin:not([hidden]) span")].map((node) => [node.textContent, node.getBoundingClientRect()]);
  return labels.flatMap(([name, a], index) => [
    ...(a.left < stage.left || a.right > stage.right || a.top < stage.top || a.bottom > stage.bottom ? [`${name} cortado`] : []),
    ...labels.slice(index + 1).filter(([, b]) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom).map(([other]) => `${name} sobre ${other}`)
  ]);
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

    // 3. Abre no mapa: sete placas, vinte locais na lista e nenhum círculo.
    assert((await page.locator(".praxis-label:visible").count()) === 7, "esperadas 7 placas no mapa");
    assert((await page.locator(".praxis-link").count()) === 20, "esperados 20 locais na lista");
    await page.waitForFunction(() => document.querySelector(".praxis-layer img")?.complete);
    await shot("cidade");

    // 4. Tocar no desenho do distrito, fora da placa, abre o distrito e o mapa continua à vista.
    const spot = await page.locator('.praxis-region[data-area="guilda"]').evaluate((region) => {
      const point = new DOMPoint(245, 345).matrixTransform(region.getScreenCTM());
      return { x: point.x, y: point.y };
    });
    await page.mouse.click(spot.x, spot.y);
    assert((await page.locator(".praxis-panel h3").innerText()) === "Distrito da Guilda", "tocar no mapa deveria abrir a Guilda");
    for (const area of AREAS) {
      await openArea(page, area);
      await page.waitForTimeout(450);
      const problems = await page.evaluate(findLabelProblems);
      assert(problems.length === 0, `${area}: ${problems.join("; ")}`);
      const map = await page.locator(".praxis-stage").boundingBox();
      assert(map.y >= 0 && map.y + map.height <= viewport.height && map.height > 300, `mapa fora da vista em ${area}`);
    }

    // 5. Tocar no edifício abre o local.
    await openArea(page, "Distrito Social");
    await page.waitForTimeout(450);
    await shot("distrito-social");
    await page.locator('.praxis-pin[data-place="rubro-andar"]').click();
    assert((await page.locator(".praxis-panel h3").innerText()) === "O Rubro Andar", "tocar no edificio deveria abrir o local");
    await shot("rubro-andar");
    await page.locator(".praxis-back").click();
    assert((await page.locator(".praxis-card").count()) === 3, "voltar deveria mostrar os 3 locais do Distrito Social");

    // 6. Mercado dos Cristais.
    await openPlace(page, "Distrito Comercial", "Mercado dos Cristais");
    await page.locator(".praxis-fold summary", { hasText: "Valor de cada cristal" }).click();
    assert((await page.locator(".praxis-crystal-table tr").count()) === 23, "Mercado deveria mostrar o cabecalho e 22 linhas");
    assert(squash(await page.locator(".praxis-crystal-table").innerText()).includes("T$ 1.200"), "valor do ND 10 (T$ 1.200) ausente");

    // 7. Sobre a cidade, Deslocamento e nenhum segredo nem rumor em tela alguma.
    const checkSecrets = async (where) => {
      const text = await page.locator("#praxisDialog").evaluate((node) => node.textContent);
      assert(!FORBIDDEN.test(text), `texto proibido na modal em ${where}`);
      assert(!RUMORS.some((rumor) => text.includes(rumor)), `rumor na modal em ${where}`);
    };
    await page.locator(".praxis-tab", { hasText: "Sobre a cidade" }).click();
    assert((await page.locator(".praxis-panel").innerText()).includes("3,2 km"), "tamanho da cidade ausente");
    await checkSecrets("Sobre a cidade");
    await page.locator(".praxis-tab", { hasText: "Deslocamento" }).click();
    assert((await page.locator(".praxis-table tr").count()) === 9, "deslocamento deveria ter 8 trajetos");
    await page.locator(".praxis-tab", { hasText: "Deslocamento" }).click();
    for (let i = 0; i < 20; i += 1) {
      await page.locator(".praxis-link").nth(i).click();
      await checkSecrets(await page.locator(".praxis-panel h3").innerText());
      await page.locator(".praxis-whole").click();
    }

    // 8. Esc.
    await page.keyboard.press("Escape");
    await page.locator("#praxisDialog[open]").waitFor({ state: "detached" }).catch(() => {});
    assert((await page.locator("#praxisDialog[open]").count()) === 0, "Esc deveria fechar a modal");
    assert((await page.evaluate(() => document.activeElement?.id)) === "quickCity", "foco deveria voltar a #quickCity");

    // 9. Sem a imagem, a lista de locais ocupa a janela e continua funcionando.
    await page.route("**/praxis-mapa.webp", (route) => route.abort());
    await page.locator("#quickCity").click();
    await page.locator(".praxis-shell.has-no-map").waitFor();
    await page.locator('.praxis-link[data-place="forja-de-magisteel"]').click();
    assert((await page.locator(".praxis-panel h3").innerText()) === "Forja de Magisteel", "a lista deveria funcionar sem o mapa");
    await page.locator(".praxis-close").click();

    assert(errors.length === 0, `erros de pagina: ${errors.map((e) => e.message).join("; ")}`);
    await context.close();
    console.log(`ok cidade de Praxis ${viewport.tag}`);
  }
  console.log("qa:praxis passou");
} finally {
  await browser.close();
}
