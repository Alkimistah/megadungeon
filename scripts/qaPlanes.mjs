import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { chromium } from "@playwright/test";

import { encodeSessionCode } from "../src/sessionCode.js";

const APP_URL = process.env.QA_APP_URL || "http://localhost:5173/megadungeon/";
const PREVIEW_URL = APP_URL.includes("?") ? `${APP_URL}&planos=1` : `${APP_URL}?planos=1`;
const CHROME_PATH = process.env.CHROME_PATH || "/usr/bin/google-chrome";
const VIEWPORT = { width: 1138, height: 712 };

const failures = [];
const pageErrors = [];
const consoleErrors = [];

function check(condition, message) {
  if (!condition) {
    failures.push(message);
    console.error(`FALHOU: ${message}`);
  }
}

function buildPlanesSessionCode() {
  return encodeSessionCode({
    v: 1,
    tacticalPartySize: 6,
    mode: "planes",
    profile: "planes-31-50",
    floor: 31,
    mapSeed: "qa-planes-import",
    missions: { profileId: "planes-31-50", selected: [], selectionLocked: false, history: [] },
    planesState: {
      version: 1,
      location: "hall",
      floor: 31,
      step: null,
      planeId: null,
      seed: "qa-planes-import",
      characters: [
        { id: "azul", status: "free", target: null },
        { id: "cinza", status: "free", target: null },
        { id: "amarelo", status: "free", target: null },
        { id: "preto", status: "free", target: null },
        { id: "verde", status: "free", target: null },
        { id: "vermelho", status: "free", target: null }
      ],
      pressure: 0,
      dayOnFloor: 1,
      expeditionDays: 1,
      containSkill: null,
      containAttempt: 0,
      containSent: null,
      events: []
    }
  });
}

async function readAutosaveKey(page, key) {
  return page.evaluate((targetKey) => {
    return new Promise((resolve, reject) => {
      const req = indexedDB.open("mega-dungeon", 1);
      req.onupgradeneeded = () => req.result.createObjectStore("autosaves");
      req.onerror = () => reject(req.error);
      req.onsuccess = () => {
        const db = req.result;
        const tx = db.transaction("autosaves", "readonly");
        const getReq = tx.objectStore("autosaves").get(targetKey);
        tx.oncomplete = () => {
          db.close();
          resolve(getReq.result ?? null);
        };
        tx.onabort = () => {
          db.close();
          reject(tx.error);
        };
      };
    });
  }, key);
}

async function openFreshContext(browser) {
  const context = await browser.newContext({ viewport: VIEWPORT, serviceWorkers: "block" });
  const page = await context.newPage();
  page.on("pageerror", (error) => pageErrors.push(error.message));
  page.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(msg.text());
  });
  return { context, page };
}

async function importSessionViaFile(page, code) {
  const dir = await mkdtemp(join(tmpdir(), "md-qa-planes-"));
  const file = join(dir, "sessao.txt");
  await writeFile(file, code);
  try {
    await page.locator("#sessionFile").setInputFiles(file);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

async function main() {
  const browser = await chromium.launch({ executablePath: CHROME_PATH, args: ["--no-sandbox"] });
  try {
    const { context, page } = await openFreshContext(browser);

    const planeImageRequests = [];
    page.on("request", (req) => {
      if (req.url().includes("assets/planes/")) {
        planeImageRequests.push(req.url());
      }
    });

    // 1. Sem endereço: 3 cartões, nenhuma imagem de assets/planes/ pedida, salvar Floresta.
    await page.goto(APP_URL);
    await page.locator("#rangeDialog[open]").waitFor();
    const normalCardCount = await page.locator(".range-card").count();
    check(normalCardCount === 3, `Sem ?planos=1 devem existir 3 cartões (achou ${normalCardCount})`);
    check(planeImageRequests.length === 0, `Nenhuma imagem de assets/planes/ antes de entrar (achou ${planeImageRequests.length})`);

    // Salva Floresta no endereço normal
    await page.locator('[data-range="forest-11-20"]').click();
    await page.locator("#rangeConfirm").click();
    await page.locator("#missionDialog[open]").waitFor();
    await page.locator("#missionDialog .mission-dialog-actions button").first().click();
    await page.locator("#missionDialog").waitFor({ state: "hidden" });
    await page.waitForTimeout(300);

    const savedCurrentBefore = await readAutosaveKey(page, "current");
    check(Boolean(savedCurrentBefore && savedCurrentBefore.profile === "forest-11-20"), "Expedição da Floresta salva em current");

    // 2. Importar sessão dos Planos sem ?planos=1 deve recusar sem alterar current
    await page.goto(APP_URL);
    await page.locator("#rangeDialog[open]").waitFor();
    page.once("dialog", (dialog) => dialog.accept());
    await importSessionViaFile(page, buildPlanesSessionCode());
    await page.locator("#sessionStatus:not([hidden])").waitFor();
    const statusText = await page.locator("#sessionStatus").textContent();
    check(statusText.includes("Não foi possível importar o arquivo"), `Importar Planos sem ?planos=1 mostra erro: ${statusText}`);
    const savedCurrentAfterImport = await readAutosaveKey(page, "current");
    check(
      JSON.stringify(savedCurrentAfterImport) === JSON.stringify(savedCurrentBefore),
      "Importar Planos sem ?planos=1 não altera current"
    );

    // 3. Abrir ?planos=1: nenhuma imagem de assets/planes/ antes de entrar na faixa
    planeImageRequests.length = 0;
    await page.goto(PREVIEW_URL);
    await page.locator("#rangeDialog[open]").waitFor();
    const previewCardCount = await page.locator(".range-card").count();
    check(previewCardCount === 4, `Com ?planos=1 devem existir 4 cartões (achou ${previewCardCount})`);
    check(planeImageRequests.length === 0, `Em ?planos=1 na tela inicial não pede assets/planes/ (achou ${planeImageRequests.length})`);

    // Começar Planos
    await page.locator('[data-range="planes-31-50"]').click();
    await page.locator("#rangeConfirm").click();
    await page.locator("#rangeDialog").waitFor({ state: "hidden" });
    await page.locator(".planes-hall").waitFor();

    check(planeImageRequests.length > 0, "Ao entrar nos Planos, imagens de assets/planes/ são carregadas");
    check(await page.locator(".header-main h1").innerText().then((t) => t.trim() === "Planos Elementais · Salão das portas"), "Título no salão é Planos Elementais · Salão das portas");

    // Salão: 6 portas com nome acessível; cada uma mostra seu texto; só fogo atravessa; Fechar a porta volta; Encerrar expedição não aparece no 31
    const doors = [
      { label: "Porta do Plano do Fogo", text: "O suor seca antes de escorrer.", playable: true },
      { label: "Porta do Plano da Água", text: "O chão está molhado", playable: false },
      { label: "Porta do Plano da Terra", text: "O chão treme de leve", playable: false },
      { label: "Porta do Plano do Ar", text: "O vento assobia por baixo da porta", playable: false },
      { label: "Porta do Plano das Trevas", text: "A luz das tochas se inclina", playable: false },
      { label: "Porta do Plano da Luz", text: "Não existem sombras aqui.", playable: false }
    ];

    for (const door of doors) {
      const btn = page.getByRole("button", { name: door.label });
      check((await btn.count()) === 1, `Botão acessível "${door.label}" presente`);
      await btn.click();
      const doorBackground = await btn.evaluate((element) => getComputedStyle(element).backgroundColor);
      check(doorBackground === "rgba(0, 0, 0, 0)", `A porta tocada não é coberta por cor em "${door.label}" (${doorBackground})`);
      const floorText = await page.locator(".planes-hall-floor").textContent();
      check(floorText.includes(door.text), `Texto da porta "${door.label}" exibido`);
      const goBtn = page.locator(".planes-hall-act .planes-hall-go");
      if (door.playable) {
        check(!(await goBtn.isDisabled()), `Botão atravessar habilitado em ${door.label}`);
      } else {
        check(await goBtn.isDisabled(), `Botão desabilitado em ${door.label}`);
        check((await goBtn.textContent()).includes("Em construção"), `Aviso Em construção em ${door.label}`);
      }
    }

    await page.getByRole("button", { name: "Fechar a porta" }).click();
    const initialFloorText = await page.locator(".planes-hall-floor").textContent();
    check(initialFloorText.includes("Seis portas, seis símbolos"), "Fechar a porta volta ao estado inicial do salão");
    check((await page.getByRole("button", { name: "Encerrar expedição" }).count()) === 0, "Encerrar expedição não aparece no andar 31");

    // Abrir Encontro e Tesouros no salão, sem erro
    await page.locator("#manualEncounterButton").click();
    await page.locator("#manualEncounterDialog[open]").waitFor();
    await page.keyboard.press("Escape");
    await page.locator("#manualEncounterDialog").waitFor({ state: "hidden" });

    await page.locator("#treasureButton").click();
    await page.locator("#treasureDialog[open]").waitFor();
    await page.keyboard.press("Escape");
    await page.locator("#treasureDialog").waitFor({ state: "hidden" });

    // Recarregar no salão e continuar
    await page.reload();
    await page.locator("#rangeDialog[open]").waitFor();
    await page.locator("#resumeExpedition").click();
    await page.locator("#rangeDialog").waitFor({ state: "hidden" });
    await page.locator(".planes-hall").waitFor();
    check((await page.locator(".header-main h1").innerText()).trim() === "Planos Elementais · Salão das portas", "Recarregar no salão e continuar mantém o salão");

    // Atravessar o fogo
    await page.getByRole("button", { name: "Porta do Plano do Fogo" }).click();
    await page.getByRole("button", { name: "Atravessar: andar 31" }).click();
    await page.waitForTimeout(300);
    check((await page.locator(".header-main h1").innerText()).includes("Plano do Fogo · Andar 31"), "Atravessar fogo vai ao andar 31");

    // Isolamento: current permanece idêntico ao da Floresta
    const savedCurrentDuringPlanes = await readAutosaveKey(page, "current");
    check(
      JSON.stringify(savedCurrentDuringPlanes) === JSON.stringify(savedCurrentBefore),
      "Jogar ?planos=1 mantém current idêntico"
    );

    // Reabrir sem endereço e continuar a Floresta
    await page.goto(APP_URL);
    await page.locator("#rangeDialog[open]").waitFor();
    await page.locator("#resumeExpedition").click();
    await page.locator("#rangeDialog").waitFor({ state: "hidden" });
    check((await page.locator("#floorRangeTitle").textContent()).includes("Andares de 11 a 20"), "Sem ?planos=1 continua a Floresta");

    // Em ?planos=1, começar Floresta depois dos Planos e conferir título, Missões e tempo de exploração
    await page.goto(PREVIEW_URL);
    await page.locator("#rangeDialog[open]").waitFor();
    await page.locator('[data-range="forest-11-20"]').click();
    page.once("dialog", (dialog) => dialog.accept());
    await page.locator("#rangeConfirm").click();
    await page.locator("#missionDialog[open]").waitFor();
    await page.locator("#missionDialog .mission-dialog-actions button").first().click();
    await page.locator("#missionDialog").waitFor({ state: "hidden" });
    check(!(await page.evaluate(() => document.body.classList.contains("planes-mode"))), "Sair de Planos remove planes-mode do body");
    check(await page.locator("#missionButton").isVisible(), "Missões volta a ficar visível na Floresta");
    check(await page.locator("#timeTracker").isVisible(), "Tempo de exploração volta a ficar visível na Floresta");
    check((await page.locator(".header-main h1").innerText()).includes("Mapa Aleatório de Encontros -"), "Título completo volta na Floresta");

    await context.close();
  } finally {
    await browser.close();
  }

  if (pageErrors.length > 0) failures.push(`Erros de página: ${pageErrors.join("; ")}`);
  if (consoleErrors.length > 0) failures.push(`Erros de console: ${consoleErrors.join("; ")}`);

  if (failures.length > 0) {
    console.error(`QA Planos falhou com ${failures.length} erro(s).`);
    process.exit(1);
  }
  console.log("QA Planos (Tarefa 2): todos os cenários passaram.");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
