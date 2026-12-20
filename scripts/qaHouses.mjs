import { mkdir } from "node:fs/promises";
import { chromium } from "@playwright/test";

const APP_URL = process.env.QA_APP_URL || "http://localhost:5173/megadungeon/";
const SHOT_DIR = "tmp/previas/casas-em-praxis/qa";
const VIEWPORTS = [
  { width: 1138, height: 712, tag: "tablet" },
  { width: 768, height: 1024, tag: "retrato" },
];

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

await mkdir(SHOT_DIR, { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || "/usr/bin/google-chrome",
  args: ["--no-sandbox"],
});

try {
  for (const viewport of VIEWPORTS) {
    const { page, context, errors } = await openHome(browser, viewport);
    const shot = (name) => page.screenshot({ path: `${SHOT_DIR}/${name}-${viewport.tag}.png` });

    // 1. #quickHouses existe com o texto "Casas em Práxis". A modal abre com is-home-tool, na Nova casa.
    const quickBtn = page.locator("#quickHouses");
    assert((await quickBtn.count()) === 1, "#quickHouses não encontrado");
    assert(squash(await quickBtn.innerText()) === "Casas em Práxis", "texto de #quickHouses deveria ser Casas em Práxis");

    await quickBtn.click();
    await page.locator("#housesDialog[open]").waitFor();
    assert(
      await page.locator("#housesDialog").evaluate((el) => el.classList.contains("is-home-tool")),
      "#housesDialog deveria ter is-home-tool",
    );
    await page.locator(".houses-new-screen").waitFor();

    // 2. O cartão Distrito Social mostra "T$ 3.250" e "CD 22", e o formulário mostra "CD 20" com Residência.
    const socialCard = page.locator('[data-start-id="social"]');
    await socialCard.click();
    const socialText = squash(await socialCard.innerText());
    assert(socialText.includes("T$ 3.250") && socialText.includes("CD 22"), `cartão Social inválido: ${socialText}`);
    const formSummary = squash(await page.locator(".houses-form-summary").innerText());
    assert(formSummary.includes("CD 20"), `formulário Social deveria mostrar CD 20: ${formSummary}`);
    await shot("nova-casa-social");

    // 3. Casa comum: Centro de Poder só aparece na lista com Distrito Arcano.
    await page.locator('[data-start-id="comum"]').click();
    const typeSelect = page.locator('select[name="houseType"]');
    const districtSelect = page.locator('select[name="houseDistrict"]');
    const typesBefore = await typeSelect.locator("option").allTextContents();
    assert(!typesBefore.some((t) => t.includes("Centro de Poder")), "Centro de Poder não deveria aparecer sem Distrito Arcano");
    await districtSelect.selectOption("arcano");
    const typesAfter = await typeSelect.locator("option").allTextContents();
    assert(typesAfter.some((t) => t.includes("Centro de Poder")), "Centro de Poder deveria aparecer com Distrito Arcano");

    // 4. "Falhou" mostra o aviso, e nenhuma casa aparece ao fechar e abrir.
    await page.getByRole("button", { name: "Falhou" }).click();
    const failMsg = squash(await page.locator(".houses-form-msg").innerText());
    assert(failMsg.includes("Não foi desta vez"), `aviso de falha ausente: ${failMsg}`);
    await page.locator("#housesDialog [data-houses-close]").click();
    await page.locator("#housesDialog[open]").waitFor({ state: "detached" }).catch(() => {});
    await quickBtn.click();
    await page.locator("#housesDialog[open]").waitFor();
    await page.locator(".houses-new-screen").waitFor();

    // 5. Criar a casa do Social com o nome <b>Zé "Tov"</b>: a aba mostra o texto literal, e não há <b> criado a partir dele.
    const xssName = '<b>Zé "Tov"</b>';
    await page.locator('[data-start-id="social"]').click();
    await page.locator('input[name="houseName"]').fill(xssName);
    await page.getByRole("button", { name: "Passou" }).click();
    const activeTab = page.locator('.houses-tab[aria-pressed="true"]');
    await activeTab.waitFor();
    assert(squash(await activeTab.innerText()) === xssName, "aba deveria mostrar o nome literal");
    assert((await activeTab.locator("b").count()) === 0, "não deveria criar elemento <b> a partir do nome");
    await shot("casa-social");

    // 6. Fechar a modal e recarregar a página: a casa continua lá, com a Cozinha.
    await page.locator("#housesDialog [data-houses-close]").click();
    await page.reload();
    await page.locator("#rangeDialog[open]").waitFor();
    await page.locator("#quickHouses").click();
    await page.locator("#housesDialog[open]").waitFor();
    const reloadedTab = page.locator('.houses-tab[aria-pressed="true"]');
    await reloadedTab.waitFor();
    assert(squash(await reloadedTab.innerText()) === xssName, "casa deveria persistir após recarregar");
    const stageText = squash(await page.locator(".houses-stage").innerText());
    assert(stageText.includes("Cozinha"), `Cozinha deveria aparecer na casa: ${stageText}`);

    // 7. Base recebida Suprema com 15 cômodos: a casa cabe no palco, e a página não rola.
    await page.locator(".houses-tab.is-add").click();
    await page.locator('[data-start-id="recebida"]').click();
    await page.locator('select[name="housePorte"]').selectOption("suprema");
    await page.locator('input[name="houseName"]').fill("Fortaleza Suprema");
    await page.getByRole("button", { name: "Cadastrar base" }).click();
    const roomCheckboxes = page.locator('.houses-room-picker input[type="checkbox"]');
    const cbCount = await roomCheckboxes.count();
    let checked = 0;
    for (let i = 0; i < cbCount && checked < 15; i += 1) {
      const cb = roomCheckboxes.nth(i);
      if (!(await cb.isDisabled())) {
        await cb.check();
        checked += 1;
      }
    }
    assert(checked === 15, `esperados 15 cômodos marcados, marquei ${checked}`);
    const picker = page.locator(".houses-room-picker");
    const overflowing = await page
      .locator(".houses-room-option")
      .evaluateAll((cards) => cards.filter((card) => card.scrollHeight > card.clientHeight + 1).length);
    assert(overflowing === 0, `${overflowing} cartões de cômodo com texto para fora`);
    const lastChecked = page.locator('.houses-room-picker input[type="checkbox"]:checked').last();
    await lastChecked.click();
    await picker.evaluate((node) => { node.scrollTop = node.scrollHeight; });
    const scrollBefore = await picker.evaluate((node) => node.scrollTop);
    await roomCheckboxes.last().check();
    const scrollAfter = await picker.evaluate((node) => node.scrollTop);
    assert(scrollBefore > 0 && scrollAfter === scrollBefore, `lista voltou ao topo ao marcar: ${scrollBefore} -> ${scrollAfter}`);
    await page.getByRole("button", { name: "Concluir" }).click();
    await page.locator(".houses-stage svg").waitFor();

    const stageBox = await page.locator(".houses-stage").boundingBox();
    const svgBox = await page.locator(".houses-stage svg").boundingBox();
    assert(stageBox && svgBox, "palco ou SVG ausente");
    assert(
      svgBox.width <= stageBox.width + 1 && svgBox.height <= stageBox.height + 1,
      `casa Suprema não coube no palco: svg=${JSON.stringify(svgBox)} stage=${JSON.stringify(stageBox)}`,
    );
    const pageScroll = await page.evaluate(() => ({
      scrollW: document.documentElement.scrollWidth,
      innerW: window.innerWidth,
      scrollH: document.documentElement.scrollHeight,
      innerH: window.innerHeight,
    }));
    assert(
      pageScroll.scrollW <= pageScroll.innerW && pageScroll.scrollH <= pageScroll.innerH,
      `página rolou: ${JSON.stringify(pageScroll)}`,
    );
    await shot("suprema-15-comodos");

    // 8. Esc fecha e devolve o foco. Nenhum erro de página.
    await page.keyboard.press("Escape");
    await page.locator("#housesDialog[open]").waitFor({ state: "detached" }).catch(() => {});
    assert((await page.locator("#housesDialog[open]").count()) === 0, "Esc deveria fechar a modal");
    assert((await page.evaluate(() => document.activeElement?.id)) === "quickHouses", "foco deveria voltar a #quickHouses");

    assert(errors.length === 0, `erros de página: ${errors.map((e) => e.message).join("; ")}`);
    await context.close();
    console.log(`ok casas em Praxis ${viewport.tag}`);
  }
  console.log("qa:houses passou");
} finally {
  await browser.close();
}
