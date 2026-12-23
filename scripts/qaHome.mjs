import { mkdir } from "node:fs/promises";

import { chromium } from "@playwright/test";

const APP_URL = process.env.QA_APP_URL || "http://localhost:5173/megadungeon/";
const SHOT_DIR = ".playwright-mcp/tela-inicial";
const VIEWPORTS = [
  { width: 1024, height: 768, tag: "paisagem" },
  { width: 768, height: 1024, tag: "retrato" }
];
const RANGES = [
  { id: "dungeon-1-10", name: "Masmorra", floors: "Andares 1–10", tagline: "Grande labirinto de corredores e salas", action: "rgb(91, 71, 50)", unknownPaths: false },
  { id: "forest-11-20", name: "Floresta", floors: "Andares 11–20", tagline: "Exploração em florestas, pântanos e colinas", action: "rgb(47, 107, 68)", unknownPaths: true },
  { id: "archipelago-21-30", name: "Arquipélago", floors: "Andares 21–30", tagline: "Reúna nove fragmentos e abra a rota final", action: "rgb(47, 111, 115)", unknownPaths: true }
];
const HOME_BG = "rgb(19, 16, 13)";
const SELECTED_ICON_COLORS = {
  "dungeon-1-10": "rgb(224, 162, 98)",
  "forest-11-20": "rgb(92, 199, 129)",
  "archipelago-21-30": "rgb(76, 201, 212)"
};
const ABOUT_TITLES = ["Para que serve", "As faixas de andares", "O que cada opção faz", "Como usar na mesa", "Sobre o projeto"];

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

const text = (page, selector) => page.locator(selector).innerText().then((value) => value.replace(/\s+/g, " ").trim());

async function openHome(browser, viewport) {
  const context = await browser.newContext({ viewport, serviceWorkers: "block" });
  const page = await context.newPage();
  page.on("pageerror", (error) => { throw error; });
  await page.goto(APP_URL);
  await page.locator("#rangeDialog[open]").waitFor();
  return page;
}

async function checkStructure(page) {
  assert((await text(page, "#rangeDialog h1")) === "Mega Dungeon de Práxis", "titulo incorreto");
  // Acessibilidade: ao abrir, o foco vai para o título (leitores de tela anunciam a tela), sem contorno visível.
  await page.waitForFunction(() => document.activeElement?.id === "rangeDialogTitle");
  const titleOutline = await page.locator("#rangeDialogTitle").evaluate((el) => getComputedStyle(el).outlineStyle);
  assert(titleOutline === "none", `titulo focado nao deveria mostrar contorno: ${titleOutline}`);
  assert((await text(page, "#rangeDialog .home-subtitle")) === "Gerador de aventuras para Tormenta20", "subtitulo incorreto");
  assert((await page.locator("#seedInput").count()) === 0, "#seedInput deveria ter sido removido");
  assert((await page.locator("#floorRangeInput").count()) === 0, "#floorRangeInput deveria ter sido removido");
  assert((await page.locator("#rangeDialog select").count()) === 0, "nao deve haver select na tela inicial");
  assert((await page.locator("button.range-card").count()) === 3, "esperados tres cartoes");
  for (const range of RANGES) {
    const card = page.locator(`button.range-card[data-range="${range.id}"]`);
    const content = (await card.innerText()).replace(/\s+/g, " ");
    for (const part of [range.name, range.floors, range.tagline]) {
      assert(content.includes(part), `cartao ${range.id} sem "${part}": ${content}`);
    }
  }
  assert((await text(page, "#initialUnknownPathsField")).includes("A rota de cada andar se revela conforme o grupo avança."), "explicacao do interruptor ausente");
  assert((await page.locator("#quickTreasure").isVisible()) && (await page.locator("#quickEncounter").isVisible()), "ferramentas rapidas deveriam estar visiveis");
  assert((await text(page, "#quickTreasure")) === "Rolar tesouros" && (await text(page, "#quickEncounter")) === "Encontro avulso", "rotulos das ferramentas rapidas");
  assert((await page.locator("#quickCity").isVisible()) && (await text(page, "#quickCity")) === "Cidade de Práxis", "ferramenta rapida da cidade");
  assert((await text(page, "#importSessionFile")).includes("Importar arquivo de sessão"), "botao de importar ausente");
}

async function checkSelection(page) {
  for (const range of RANGES) {
    await page.locator(`button.range-card[data-range="${range.id}"]`).click();
    for (const other of RANGES) {
      const pressed = await page.locator(`button.range-card[data-range="${other.id}"]`).getAttribute("aria-pressed");
      assert(pressed === String(other.id === range.id), `aria-pressed de ${other.id} com ${range.id} escolhida: ${pressed}`);
      const icon = page.locator(`button.range-card[data-range="${other.id}"] .range-icon`);
      assert((await icon.count()) === 1, `cartao ${other.id} sem .range-icon`);
      const { backgroundColor, maskImage } = await icon.evaluate((el) => {
        const style = getComputedStyle(el);
        return { backgroundColor: style.backgroundColor, maskImage: style.maskImage };
      });
      const expectedColor = other.id === range.id ? SELECTED_ICON_COLORS[range.id] : "rgb(216, 201, 171)";
      assert(backgroundColor === expectedColor, `cor do icone de ${other.id} com ${range.id} escolhida: ${backgroundColor} != ${expectedColor}`);
      assert(maskImage && maskImage !== "none", `icone de ${other.id} sem mascara`);
    }
    const start = page.locator("#rangeConfirm");
    assert((await start.innerText()).trim() === `Iniciar ${range.name.toLowerCase()} ›`, `texto do botao iniciar para ${range.id}`);
    const bg = await start.evaluate((el) => getComputedStyle(el).backgroundColor);
    assert(bg === range.action, `cor do botao iniciar para ${range.id}: ${bg} != ${range.action}`);
    const visible = await page.locator("#initialUnknownPathsField").isVisible();
    assert(visible === range.unknownPaths, `interruptor visivel=${visible} em ${range.id}`);
    const dialogBg = await page.locator("#rangeDialog").evaluate((el) => getComputedStyle(el).backgroundColor);
    assert(dialogBg === HOME_BG, `fundo da tela inicial com ${range.id}: ${dialogBg}`);
  }
}

const CONFIRM_TEXT = "A expedição em andamento (Floresta, Andar 11) será substituída. Continuar?";

// Lê o IndexedDB direto (mesmo banco e chave de src/sessionAutosave.js) para funcionar também contra o build de produção.
const readAutosave = (page) => page.evaluate(() => new Promise((resolve, reject) => {
  const request = indexedDB.open("mega-dungeon", 1);
  request.onerror = () => reject(request.error);
  request.onsuccess = () => {
    const get = request.result.transaction("autosaves", "readonly").objectStore("autosaves").get("current");
    get.onsuccess = () => { request.result.close(); resolve(JSON.stringify(get.result)); };
    get.onerror = () => reject(get.error);
  };
}));

function trackDialogs(page) {
  const seen = [];
  page.on("dialog", async (dialog) => { seen.push(dialog.message()); if (seen.accept) await dialog.accept(); else await dialog.dismiss(); });
  return seen;
}

async function checkQuickTools(page, viewport) {
  const before = await readAutosave(page);
  assert(before && before !== "null", "autosave deveria existir antes das ferramentas");
  const resumeBefore = await text(page, "#resumeExpedition");

  // Tesouros por cima da tela inicial.
  await page.locator("#quickTreasure").click();
  await page.locator("#treasureDialog[open]").waitFor();
  assert(await page.locator("#rangeDialog").evaluate((el) => el.open), "tela inicial deveria continuar aberta sob os tesouros");
  await shot(page, viewport, "ferramentas-tesouro");
  const rollButton = page.locator("#treasurePanelRoll button[type=submit], #treasurePanelRoll button").first();
  await rollButton.click();
  await page.waitForTimeout(300);
  await page.keyboard.press("Escape");
  await page.locator("#treasureDialog[open]").waitFor({ state: "detached" }).catch(() => {});
  assert(!(await page.locator("#treasureDialog").evaluate((el) => el.open)), "Esc deveria fechar os tesouros");
  assert(await page.locator("#rangeDialog").evaluate((el) => el.open), "Esc nao deve fechar a tela inicial");
  assert((await page.evaluate(() => document.activeElement?.id)) === "quickTreasure", "foco deveria voltar a #quickTreasure");

  // Encontro avulso por cima da tela inicial.
  await page.locator("#quickEncounter").click();
  await page.locator("#manualEncounterDialog[open]").waitFor();
  assert(await page.locator("#rangeDialog").evaluate((el) => el.open), "tela inicial deveria continuar aberta sob o encontro");
  await page.locator("#manualEncounterForm button[type=submit]").first().click();
  await page.waitForTimeout(500);
  assert((await page.locator("#manualEncounterResult").innerText()).trim().length > 40, "encontro avulso nao gerou resultado");
  // A ficha usa --border/--header-border como cor de texto; na paleta bronze elas sao escuras demais.
  const sheetAccent = "rgb(180, 138, 78)";
  for (const selector of ["#manualEncounterResult .creature-sheet-header h3", "#manualEncounterResult .sheet-line strong"]) {
    const color = await page.locator(selector).first().evaluate((el) => getComputedStyle(el).color);
    assert(color === sheetAccent, `cor de ${selector} na tela inicial: ${color}`);
  }
  await shot(page, viewport, "ferramentas-encontro");
  await page.locator("#manualEncounterClose").click();
  assert(await page.locator("#rangeDialog").evaluate((el) => el.open), "fechar o encontro nao deve fechar a tela inicial");
  assert((await page.evaluate(() => document.activeElement?.id)) === "quickEncounter", "foco deveria voltar a #quickEncounter");

  await page.waitForTimeout(500);
  assert((await readAutosave(page)) === before, "as ferramentas rapidas alteraram o autosave");
  assert((await text(page, "#resumeExpedition")) === resumeBefore, "o Continuar mudou depois das ferramentas");
}

const bgOf = (page, selector) => page.locator(selector).first().evaluate((el) => getComputedStyle(el).backgroundColor);
const HOME_ACTION = "rgb(122, 90, 50)";

// Ferramentas abertas da tela inicial usam a paleta bronze, mesmo com a expedicao salva sendo da Floresta.
async function checkToolsPalette(page, viewport) {
  await page.locator("#quickTreasure").click();
  await page.locator("#treasureDialog[open]").waitFor();
  assert(await page.locator("#treasureDialog").evaluate((el) => el.classList.contains("is-home-tool")), "tesouros sem is-home-tool");
  assert((await bgOf(page, "#treasureDialog")) === HOME_BG, `fundo dos tesouros na tela inicial: ${await bgOf(page, "#treasureDialog")}`);
  assert((await bgOf(page, "#treasureDialog .treasure-roll")) === HOME_ACTION, `botao Rolar tudo: ${await bgOf(page, "#treasureDialog .treasure-roll")}`);
  await page.screenshot({ path: `.playwright-mcp/ferramentas-bronze/tesouros-${viewport.tag}.png` });
  await page.keyboard.press("Escape");
  await page.waitForTimeout(200);
  assert(!(await page.locator("#treasureDialog").evaluate((el) => el.open || el.classList.contains("is-home-tool"))), "tesouros deveriam fechar e perder is-home-tool");

  await page.locator("#quickEncounter").click();
  await page.locator("#manualEncounterDialog[open]").waitFor();
  assert(await page.locator("#manualEncounterDialog").evaluate((el) => el.classList.contains("is-home-tool")), "encontro sem is-home-tool");
  assert((await bgOf(page, "#manualEncounterDialog")) === HOME_BG, `fundo do encontro na tela inicial: ${await bgOf(page, "#manualEncounterDialog")}`);
  // O botão do menu fica onde a janela abre: sem tirar o mouse, a cor lida é a de passar por cima.
  await page.mouse.move(0, 0);
  await page.waitForTimeout(200);
  assert((await bgOf(page, "#manualEncounterForm button[type=submit]")) === HOME_ACTION, `botao Gerar encontro: ${await bgOf(page, "#manualEncounterForm button[type=submit]")}`);
  await page.screenshot({ path: `.playwright-mcp/ferramentas-bronze/encontro-${viewport.tag}.png` });
  await page.locator("#manualEncounterClose").click();
  await page.waitForTimeout(200);
  assert(!(await page.locator("#manualEncounterDialog").evaluate((el) => el.classList.contains("is-home-tool"))), "encontro deveria perder is-home-tool");

  // Dentro da expedicao o tema da faixa continua valendo.
  await page.locator("#resumeExpedition").click();
  await page.locator("#rangeDialog").waitFor({ state: "hidden" });
  await page.locator("#treasureButton").click();
  await page.locator("#treasureDialog[open]").waitFor();
  assert(!(await page.locator("#treasureDialog").evaluate((el) => el.classList.contains("is-home-tool"))), "tesouros da expedicao nao devem ter is-home-tool");
  assert((await bgOf(page, "#treasureDialog")) !== HOME_BG, "tesouros da expedicao deveriam usar o tema da faixa");
  await page.keyboard.press("Escape");
}

async function checkAbout(page, viewport) {
  const aboutBox = await page.locator("#aboutButton").boundingBox();
  const importBox = await page.locator("#importSessionFile").boundingBox();
  assert(aboutBox && importBox, "botoes do rodape ausentes");
  assert(Math.abs(aboutBox.y - importBox.y) < 4, "Sobre o app e Importar devem estar na mesma linha");
  assert(aboutBox.x + aboutBox.width <= importBox.x, "Sobre o app deve ficar a esquerda de Importar");
  assert((await text(page, "#aboutButton")) === "Sobre o app", "rotulo do botao Sobre o app");
  await shot(page, viewport, "rodape");

  await page.locator("#aboutButton").click();
  await page.locator("#aboutDialog[open]").waitFor();
  assert(await page.locator("#rangeDialog").evaluate((el) => el.open), "tela inicial deve continuar aberta sob a modal Sobre");
  const box = await page.locator("#aboutDialog").boundingBox();
  assert(box && box.x === 0 && box.y === 0 && box.width === viewport.width && box.height === viewport.height, `modal Sobre nao esta em tela cheia: ${JSON.stringify(box)}`);
  const bg = await page.locator("#aboutDialog").evaluate((el) => getComputedStyle(el).backgroundColor);
  assert(bg === HOME_BG, `fundo da modal Sobre: ${bg}`);
  const titles = (await page.locator("#aboutDialog h2").allInnerTexts()).map((t) => t.trim());
  assert(JSON.stringify(titles) === JSON.stringify(ABOUT_TITLES), `titulos da modal Sobre: ${JSON.stringify(titles)}`);
  const aboutText = await text(page, "#aboutDialog");
  assert(!/game-icons|Lorc|Delapouite/.test(aboutText), "a modal Sobre nao deve creditar icones");
  await shot(page, viewport, "sobre");

  await page.locator("#aboutClose").click();
  await page.locator("#aboutDialog").waitFor({ state: "hidden" });
  assert(await page.locator("#rangeDialog").evaluate((el) => el.open), "fechar Sobre nao deve fechar a tela inicial");
  assert((await page.evaluate(() => document.activeElement?.id)) === "aboutButton", "foco deveria voltar a #aboutButton ao fechar pelo X");

  await page.locator("#aboutButton").click();
  await page.locator("#aboutDialog[open]").waitFor();
  await page.keyboard.press("Escape");
  await page.locator("#aboutDialog").waitFor({ state: "hidden" });
  assert(await page.locator("#rangeDialog").evaluate((el) => el.open), "Esc na modal Sobre nao deve fechar a tela inicial");
  assert((await page.evaluate(() => document.activeElement?.id)) === "aboutButton", "foco deveria voltar a #aboutButton ao fechar com Esc");
}

async function checkReplaceConfirm(page, dialogs) {
  const before = await readAutosave(page);
  const resumeBefore = await text(page, "#resumeExpedition");
  dialogs.length = 0;
  await page.locator('button.range-card[data-range="dungeon-1-10"]').click();
  await page.locator("#rangeConfirm").click();
  await page.waitForTimeout(300);
  assert(dialogs.length === 1 && dialogs[0] === CONFIRM_TEXT, `confirm ao iniciar: ${JSON.stringify(dialogs)}`);
  assert(await page.locator("#rangeDialog").evaluate((el) => el.open), "tela inicial deveria continuar aberta apos cancelar");
  assert(await page.locator("#missionDialog").isHidden(), "cancelar nao deve abrir missoes");

  dialogs.length = 0;
  await page.locator("#sessionFile").setInputFiles({ name: "sessao.txt", mimeType: "text/plain", buffer: Buffer.from("MD1:lixo") });
  await page.waitForTimeout(400);
  assert(dialogs.length === 1 && dialogs[0] === CONFIRM_TEXT, `confirm ao importar: ${JSON.stringify(dialogs)}`);
  assert(await page.locator("#sessionStatus").isHidden(), "cancelar a importacao nao deve ler o arquivo");
  assert(await page.locator("#rangeDialog").evaluate((el) => el.open), "tela inicial deveria continuar aberta apos cancelar importacao");
  await page.waitForTimeout(300);
  assert((await readAutosave(page)) === before, "autosave mudou apos cancelar");
  assert((await text(page, "#resumeExpedition")) === resumeBefore, "Continuar mudou apos cancelar");
  await page.locator('button.range-card[data-range="forest-11-20"]').click();
}

async function checkEscAndAccept(page, dialogs) {
  const before = JSON.parse(await readAutosave(page));
  // Dois Esc seguidos: o Chrome só deixa cancelar o "cancel" de novo após interação, então o segundo Esc
  // também precisa ser barrado.
  await page.keyboard.press("Escape");
  await page.waitForTimeout(100);
  await page.keyboard.press("Escape");
  await page.waitForTimeout(200);
  assert(await page.locator("#rangeDialog").evaluate((el) => el.open), "Esc (duas vezes) nao deve fechar a tela inicial");

  // Aceitar a confirmacao: abre a selecao de missoes e, ao confirmar, o autosave passa a ser o da faixa nova.
  dialogs.length = 0;
  dialogs.accept = true;
  await page.locator('button.range-card[data-range="dungeon-1-10"]').click();
  await page.locator("#rangeConfirm").click();
  await page.locator("#missionDialog").waitFor({ state: "visible" });
  assert(dialogs.length === 1 && dialogs[0] === CONFIRM_TEXT, `confirm aceito: ${JSON.stringify(dialogs)}`);
  await page.getByRole("button", { name: "Continuar sem missões" }).click();
  await page.locator("#missionDialog").waitFor({ state: "hidden" });
  let saved = null;
  for (let i = 0; i < 40; i += 1) {
    saved = JSON.parse(await readAutosave(page));
    if (saved?.profile === "dungeon-1-10") break;
    await page.waitForTimeout(100);
  }
  assert(saved?.profile === "dungeon-1-10" && saved.floor === 1, `autosave da faixa nova: ${saved?.profile} andar ${saved?.floor}`);
  assert(before?.profile === "forest-11-20", "autosave anterior deveria ser da floresta");
  dialogs.accept = false;
}

async function shot(page, viewport, name) {
  await page.screenshot({ path: `${SHOT_DIR}/final-${name}-${viewport.tag}.png` });
}

await mkdir(SHOT_DIR, { recursive: true });
await mkdir(".playwright-mcp/ferramentas-bronze", { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || "/usr/bin/google-chrome", args: ["--no-sandbox"] });
try {
  for (const viewport of VIEWPORTS) {
    // Sem expedicao salva.
    const page = await openHome(browser, viewport);
    const dialogs = trackDialogs(page);
    assert(await page.locator("#resumeExpedition").isHidden(), "Continuar deveria estar oculto sem expedicao salva");
    assert((await page.locator('button.range-card[data-range="dungeon-1-10"]').getAttribute("aria-pressed")) === "true", "Masmorra deveria vir escolhida");
    await checkStructure(page);
    await shot(page, viewport, "masmorra-sem-continuar");
    await checkSelection(page);
    // Sem expedicao salva, importar nao pede confirmacao (o arquivo invalido so gera o erro).
    await page.locator("#sessionFile").setInputFiles({ name: "x.txt", mimeType: "text/plain", buffer: Buffer.from("lixo") });
    await page.locator("#sessionStatus").waitFor({ state: "visible" });
    assert(dialogs.length === 0, `confirm inesperado sem expedicao salva: ${JSON.stringify(dialogs)}`);

    // Inicia a Floresta e recarrega: a expedicao salva aparece no Continuar.
    await page.locator('button.range-card[data-range="forest-11-20"]').click();
    await page.locator("#rangeConfirm").click();
    assert(dialogs.length === 0, "confirm inesperado ao iniciar sem expedicao salva");
    await page.locator("#missionDialog").waitFor({ state: "visible" });
    await page.getByRole("button", { name: "Continuar sem missões" }).click();
    await page.locator("#missionDialog").waitFor({ state: "hidden" });
    await page.waitForTimeout(500);
    await page.reload();
    await page.locator("#rangeDialog[open]").waitFor();
    await page.locator("#resumeExpedition").waitFor({ state: "visible" });
    const resume = await text(page, "#resumeExpedition");
    assert(/Continuar expedição/.test(resume) && resume.includes("Floresta · Andares 11–20 · parado no Andar 11") && resume.includes("Continuar ›"), `texto do Continuar: ${resume}`);
    assert((await page.locator('button.range-card[data-range="forest-11-20"]').getAttribute("aria-pressed")) === "true", "cartao da faixa salva deveria vir escolhido");
    const dialogBg = await page.locator("#rangeDialog").evaluate((el) => getComputedStyle(el).backgroundColor);
    assert(dialogBg === HOME_BG, `fundo apos usar a 11-20 e recarregar: ${dialogBg}`);
    await shot(page, viewport, "floresta-com-continuar");
    await shot(page, viewport, "ferramentas");
    if (viewport.tag === "paisagem") {
      await checkToolsPalette(page, viewport);
      await page.waitForTimeout(500);
      await page.reload();
      await page.locator("#rangeDialog[open]").waitFor();
      await page.locator("#resumeExpedition").waitFor({ state: "visible" });
    }
    await checkReplaceConfirm(page, dialogs);
    await checkQuickTools(page, viewport);
    await checkAbout(page, viewport);
    await checkEscAndAccept(page, dialogs);
    await page.context().close();
    console.log(`ok tela inicial ${viewport.tag}`);
  }
  console.log("qa:home passou");
} finally {
  await browser.close();
}
