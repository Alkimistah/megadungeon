import { mkdir } from "node:fs/promises";

import { chromium } from "@playwright/test";
import { TIME_TRACKER_LABELS } from "../src/timeTrackerLabels.js";

const APP_URL = process.env.QA_APP_URL || "http://localhost:5173/megadungeon/";
const SHOT_DIR = ".playwright-mcp/rodape";
const SHOT_DIR_MODAIS = ".playwright-mcp/modais";
const VIEWPORTS = [
  { width: 1024, height: 768 },
  { width: 768, height: 1024 }
];

// Unico ponto que escolhe a faixa e abre a tela principal.
async function startRange(page) {
  await page.goto(APP_URL);
  await page.locator(`[data-range="dungeon-1-10"]`).click();
  await page.locator("#rangeConfirm").click();
  await page.locator("#missionDialog").waitFor({ state: "visible" });
  await page.getByRole("button", { name: "Continuar sem missões" }).click();
  await page.locator("#missionDialog").waitFor({ state: "hidden" });
  // O último clique deixa o ponteiro sobre o rodapé, e o realce do botão contaria como fundo.
  await page.mouse.move(0, 0);
  await page.waitForFunction(() => !document.querySelector(".floating-tools :hover") && !document.getAnimations().length);
}

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

async function checkFooter(page, viewport) {
  const tag = `${viewport.width}x${viewport.height}`;
  const names = await page.locator(".floating-tools button span").allTextContents();
  assert(
    JSON.stringify(names.map((n) => n.trim())) === JSON.stringify(["Recarregar", "Encontro", "Missões", "Tesouros"]),
    `[${tag}] nomes dos botoes inesperados: ${JSON.stringify(names)}`
  );

  await page.evaluate(() => {
    const container = document.getElementById("container");
    container.scrollTop = container.scrollHeight;
    window.scrollTo(0, document.documentElement.scrollHeight);
  });

  const data = await page.evaluate(() => {
    const footer = document.querySelector(".floating-tools");
    const style = getComputedStyle(footer);
    const rect = footer.getBoundingClientRect();
    const container = document.getElementById("container");
    const blocks = [...container.children].filter((el) => el.getBoundingClientRect().height > 0);
    const last = blocks[blocks.length - 1];
    const lastBottom = last ? last.getBoundingClientRect().bottom : 0;
    const buttons = [...footer.querySelectorAll("button")].map((b) => b.getBoundingClientRect().top);
    const tracker = document.getElementById("timeTracker").getBoundingClientRect();
    return {
      position: style.position,
      bottom: rect.bottom,
      left: rect.left,
      width: rect.width,
      top: rect.top,
      viewportWidth: window.innerWidth,
      viewportHeight: window.innerHeight,
      lastBottom,
      buttons,
      trackerInside: footer.contains(document.getElementById("timeTracker")),
      trackerTop: tracker.top,
      trackerHeight: tracker.height,
      buttonHeights: [...footer.querySelectorAll("button")].map((b) => b.getBoundingClientRect().height)
    };
  });

  assert(data.position === "fixed", `[${tag}] rodape nao e fixed: ${data.position}`);
  assert(Math.abs(data.bottom - data.viewportHeight) <= 1, `[${tag}] rodape nao encosta embaixo: ${data.bottom}`);
  assert(Math.abs(data.width - data.viewportWidth) <= 1 && Math.abs(data.left) <= 1, `[${tag}] rodape sem largura total: ${data.width}`);
  assert(data.lastBottom <= data.top + 1, `[${tag}] conteudo (${data.lastBottom}) passa do topo do rodape (${data.top})`);
  assert(data.trackerInside, `[${tag}] #timeTracker fora do rodape`);
  // mesma linha: centros verticais alinhados (tolerancia de 2px)
  const centers = data.buttons.map((t, i) => t + data.buttonHeights[i] / 2);
  centers.push(data.trackerTop + data.trackerHeight / 2);
  assert(Math.max(...centers) - Math.min(...centers) <= 2, `[${tag}] itens fora da mesma linha: ${centers}`);
  const tops = [...data.buttons, data.trackerTop];
  assert(Math.max(...tops) - Math.min(...tops) <= 2, `[${tag}] tops diferentes: ${tops}`);

  await page.screenshot({ path: `${SHOT_DIR}/rodape-${tag}.png` });
  console.log(`ok ${tag}`);
}

// Sem rolar: o conteudo em repouso nao pode ficar atras do rodape.
async function checkAtRest(page, viewport) {
  const tag = `${viewport.width}x${viewport.height}`;
  const data = await page.evaluate(() => {
    const footer = document.querySelector(".floating-tools");
    const footerTop = footer.getBoundingClientRect().top;
    const footerStyle = getComputedStyle(footer);
    const container = document.getElementById("container");
    return {
      footerTop,
      footerBg: footerStyle.backgroundColor,
      footerBorder: footerStyle.borderTopWidth,
      itemStyles: [...footer.querySelectorAll(".reload-button, .time-tracker")].map((el) => {
        const cs = getComputedStyle(el);
        return { id: el.id || el.className, bg: cs.backgroundColor, border: cs.borderTopWidth };
      }),
      mainBottom: document.querySelector("main").getBoundingClientRect().bottom,
      containerBottom: container.getBoundingClientRect().bottom,
      pageScroll: document.documentElement.scrollHeight - window.innerHeight
    };
  });
  assert(data.mainBottom <= data.footerTop + 1, `[${tag}] main (${data.mainBottom}) atras do rodape (${data.footerTop})`);
  assert(data.containerBottom <= data.footerTop + 1, `[${tag}] #container (${data.containerBottom}) atras do rodape (${data.footerTop})`);
  assert(data.pageScroll <= 1, `[${tag}] pagina com rolagem vertical causada pelo rodape: ${data.pageScroll}`);
  // Pedido do PO: sem faixa sobrando entre o fim do andar e o rodapé, e a faixa do rodapé transparente e sem borda.
  assert(data.footerTop - data.containerBottom <= 2, `[${tag}] espaco vazio entre o andar e o rodape: ${data.footerTop - data.containerBottom}px`);
  assert(/rgba\(0, 0, 0, 0\)|transparent/.test(data.footerBg), `[${tag}] fundo do rodape deveria ser transparente: ${data.footerBg}`);
  assert(data.footerBorder === "0px", `[${tag}] rodape nao deveria ter borda superior: ${data.footerBorder}`);
  // Versão A escolhida pelo PO: botões e contador sem fundo, só com o contorno.
  for (const item of data.itemStyles) {
    assert(/rgba\(0, 0, 0, 0\)|transparent/.test(item.bg), `[${tag}] ${item.id} deveria ter fundo transparente: ${item.bg}`);
    assert(item.border !== "0px", `[${tag}] ${item.id} deveria manter o contorno`);
  }
}

// Tempo total visivel (faixa 11-20): forca a exibicao e confere que cabe.
async function checkTotalVariant(page, viewport) {
  await page.evaluate((labels) => {
    document.getElementById("totalTimeTracker").hidden = false;
    document.getElementById("totalTimeTrackerValue").textContent = "99h 59min";
    document.getElementById("timeTrackerValue").textContent = "99h 59min";
    // Mesmos textos curtos que updateTimeTracker (main.js) usa na faixa 11-20, lidos do módulo compartilhado.
    document.getElementById("timeTrackerLabel").textContent = labels.sinceRestShort;
    document.getElementById("totalTimeTrackerLabel").textContent = labels.totalPartialShort;
  }, TIME_TRACKER_LABELS);
  for (const width of [viewport.width, 600]) {
    const wantNames = width >= 640;
    await page.setViewportSize({ width, height: viewport.height });
    const d = await page.evaluate(() => {
      const f = document.querySelector(".floating-tools");
      const vw = document.documentElement.clientWidth;
      const items = [...f.querySelectorAll("button"), document.getElementById("timeTracker")].map((e) => e.getBoundingClientRect());
      return { scrollWidth: f.scrollWidth, clientWidth: f.clientWidth, vw, inside: items.every((r) => r.left >= 0 && r.right <= vw + 0.5), height: f.getBoundingClientRect().height, toolbar: parseFloat(getComputedStyle(document.body).getPropertyValue("--toolbar-height")) };
    });
    if (wantNames) {
      const shown = await page.locator(".floating-tools button span").evaluateAll((els) => els.every((e) => getComputedStyle(e).display !== "none" && e.getBoundingClientRect().width > 0));
      assert(shown, `[total ${width}] nomes dos botoes deveriam estar visiveis`);
    }
    assert(d.scrollWidth <= d.clientWidth, `[total ${width}] rodape com overflow horizontal ${d.scrollWidth} > ${d.clientWidth}`);
    assert(d.inside, `[total ${width}] itens fora da viewport`);
    assert(d.height <= d.toolbar + 0.5, `[total ${width}] rodape maior que --toolbar-height`);
    await page.screenshot({ path: `${SHOT_DIR}/rodape-total-${width}x${viewport.height}.png` });
    console.log(`ok total ${width}`);
  }
}

// Modais em tela cheia: retangulo = viewport, sem cantos arredondados, conteudo no topo.
async function checkFullscreenDialog(page, selector, firstFieldSelector, label, tag, shot) {
  const d = await page.evaluate(({ selector, firstFieldSelector }) => {
    const dialog = document.querySelector(selector);
    const rect = dialog.getBoundingClientRect();
    const field = dialog.querySelector(firstFieldSelector);
    const content = dialog.firstElementChild;
    return {
      rect: { top: rect.top, left: rect.left, width: rect.width, height: rect.height },
      radius: getComputedStyle(dialog).borderRadius,
      fieldTop: field ? field.getBoundingClientRect().top : null,
      contentWidth: content ? content.getBoundingClientRect().width : 0,
      vw: window.innerWidth,
      vh: window.innerHeight
    };
  }, { selector, firstFieldSelector });
  const name = `[${tag}] ${label}`;
  assert(Math.abs(d.rect.top) <= 1 && Math.abs(d.rect.left) <= 1, `${name}: nao comeca em 0,0 (${d.rect.left},${d.rect.top})`);
  assert(Math.abs(d.rect.width - d.vw) <= 1 && Math.abs(d.rect.height - d.vh) <= 1, `${name}: tamanho ${d.rect.width}x${d.rect.height} != ${d.vw}x${d.vh}`);
  assert(d.radius === "0px", `${name}: border-radius ${d.radius}`);
  assert(d.fieldTop !== null && d.fieldTop < 200, `${name}: primeiro campo em top=${d.fieldTop}`);
  await page.screenshot({ path: `${SHOT_DIR_MODAIS}/final-${shot}-${tag}.png` });
  console.log(`ok ${name}`);
}

async function checkDialogs(browser, viewport) {
  const tag = `${viewport.width}x${viewport.height}`;
  const page = await browser.newPage({ viewport });
  // Quadro de selecao de missoes (abre ao escolher a faixa 1-10).
  await page.goto(APP_URL);
  await page.locator(`[data-range="dungeon-1-10"]`).click();
  await page.locator("#rangeConfirm").click();
  await page.locator("#missionDialog").waitFor({ state: "visible" });
  await checkFullscreenDialog(page, "#missionDialog", "button, input, select", "missoes (selecao)", tag, "missoes-selecao");
  await page.getByRole("button", { name: "Continuar sem missões" }).click();
  await page.locator("#missionDialog").waitFor({ state: "hidden" });
  // Acompanhamento.
  await page.locator("#missionButton").click();
  await page.locator("#missionDialog").waitFor({ state: "visible" });
  await checkFullscreenDialog(page, "#missionDialog", "button, input, select", "missoes (acompanhamento)", tag, "missoes-acompanhamento");
  await page.keyboard.press("Escape");
  await page.locator("#missionDialog").waitFor({ state: "hidden" });
  // Encontro manual.
  await page.locator("#manualEncounterButton").click();
  await page.locator("#manualEncounterDialog").waitFor({ state: "visible" });
  await checkFullscreenDialog(page, "#manualEncounterDialog", "select, input", "encontro manual", tag, "encontro");
  await page.close();
  // Ilha do arquipelago.
  const island = await browser.newPage({ viewport });
  await island.goto(APP_URL);
  await island.locator(`[data-range="archipelago-21-30"]`).click();
  await island.locator("#rangeConfirm").click();
  await island.locator("#missionDialog").waitFor({ state: "visible" });
  await island.getByRole("button", { name: "Continuar sem missões" }).click();
  await island.locator("#missionDialog").waitFor({ state: "hidden" });
  await island.locator(".archipelago-island").first().waitFor({ state: "visible" });
  await island.locator('.archipelago-island:not([aria-disabled="true"])').first().click();
  await island.locator(".archipelago-dialog").waitFor({ state: "visible" });
  await checkFullscreenDialog(island, ".archipelago-dialog", "button, select, input", "ilha", tag, "ilha");
  await island.close();
}

async function checkNarrow(page) {
  await page.setViewportSize({ width: 480, height: 800 });
  const visible = await page.locator(".floating-tools button span").evaluateAll((els) => els.map((e) => getComputedStyle(e).display !== "none" && e.getBoundingClientRect().width > 0));
  assert(visible.every((v) => !v), "nomes deveriam sumir abaixo de 640px");
  const labels = await page.locator(".floating-tools button").evaluateAll((els) => els.map((e) => e.getAttribute("aria-label")));
  assert(labels.every(Boolean), "aria-label ausente");
  console.log("ok 480 sem nomes");
}

await mkdir(SHOT_DIR, { recursive: true });
await mkdir(SHOT_DIR_MODAIS, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || "/usr/bin/google-chrome", args: ["--no-sandbox"] });
try {
  for (const viewport of VIEWPORTS) {
    const page = await browser.newPage({ viewport });
    await startRange(page);
    await checkAtRest(page, viewport);
    await checkFooter(page, viewport);
    if (viewport.width === 1024) await checkNarrow(page);
    await page.setViewportSize(viewport);
    await checkTotalVariant(page, viewport);
    await page.close();
  }
  for (const viewport of VIEWPORTS) await checkDialogs(browser, viewport);
  console.log("qa:layout passou");
} finally {
  await browser.close();
}
