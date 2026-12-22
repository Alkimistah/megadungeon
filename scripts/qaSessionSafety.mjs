import { chromium } from "@playwright/test";

import { archipelago21to30Profile } from "../src/floorProfiles/archipelago21to30.js";
import { dungeon1to10Profile } from "../src/floorProfiles/dungeon1to10.js";
import { createArchipelagoState } from "../src/archipelagoState.js";
import { createRng } from "../src/random.js";
import { encodeSessionCode } from "../src/sessionCode.js";
import { packPlayerScene } from "../src/tacticalShare.js";

const APP_URL = process.env.QA_APP_URL || "http://localhost:5173/megadungeon/";
const PLAYER_SCENE = {
  v: 1, width: 2, height: 2, terrain: ["floor", "floor", "floor", "floor"], features: [], markers: [], climate: [], info: null,
  pieces: [{ id: "ally-1", name: "Jogador 1", glyph: "1", side: "ally", kind: "party", x: 0, y: 0, width: 1, height: 1 }]
};

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

function readRecord(page, key) {
  return page.evaluate((recordKey) => new Promise((resolve, reject) => {
    const request = indexedDB.open("mega-dungeon", 1);
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const get = request.result.transaction("autosaves", "readonly").objectStore("autosaves").get(recordKey);
      get.onsuccess = () => { request.result.close(); resolve(get.result); };
    };
  }), key);
}

function writeCurrent(page, value) {
  return page.evaluate((session) => new Promise((resolve, reject) => {
    const request = indexedDB.open("mega-dungeon", 1);
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const transaction = request.result.transaction("autosaves", "readwrite");
      transaction.objectStore("autosaves").put(session, "current");
      transaction.oncomplete = () => { request.result.close(); resolve(); };
    };
  }), value);
}

function createSession(seed) {
  const state = createArchipelagoState(archipelago21to30Profile, createRng(seed));
  return {
    v: 1, mode: "archipelago", profile: archipelago21to30Profile.id, floor: 21, mapSeed: seed,
    unknownPaths: false, archipelagoState: state.exportSessionState()
  };
}

async function openApp(context, dialogs, { answer = "accept", hash = "" } = {}) {
  const page = await context.newPage();
  page.on("dialog", async (dialog) => {
    dialogs.push(dialog.message());
    await dialog[answer]();
  });
  await page.goto(`${APP_URL}${hash}`);
  await page.locator("#rangeDialog[open]").waitFor();
  await page.locator("#rangeConfirm:enabled").waitFor();
  return page;
}

async function importSession(page, session) {
  await page.locator("#sessionFile").setInputFiles({
    name: "sessao.txt", mimeType: "text/plain", buffer: Buffer.from(encodeSessionCode(session))
  });
}

async function importAndEnter(page, session) {
  await importSession(page, session);
  await page.locator("#rangeDialog").waitFor({ state: "hidden" });
  await page.waitForTimeout(200);
}

async function withContext(browser, run) {
  const context = await browser.newContext({ serviceWorkers: "block", acceptDownloads: true });
  try {
    await run(context);
  } finally {
    await context.close();
  }
}

const browser = await chromium.launch({ executablePath: process.env.QA_CHROME || "/usr/bin/google-chrome" });
try {
  await withContext(browser, async (context) => {
    const setup = await openApp(context, []);
    await importAndEnter(setup, createSession("qa-link"));
    await setup.close();

    const dialogs = [];
    const page = await openApp(context, dialogs, { answer: "dismiss", hash: `#mapa=${await packPlayerScene(PLAYER_SCENE)}` });
    await page.locator("#resumeSection:not([hidden])").waitFor({ state: "attached" });
    await page.keyboard.press("Escape");
    await page.locator("#rangeConfirm").evaluate((button) => button.click());
    await page.waitForTimeout(300);
    assert(dialogs.length === 1 && dialogs[0].includes("será substituída"), `link de mapa: faltou confirmar (${dialogs})`);
    assert((await readRecord(page, "current")).mapSeed === "qa-link", "link de mapa: a expedição salva mudou");
  });

  await withContext(browser, async (context) => {
    const page = await openApp(context, []);
    const session = createSession("qa-invalida");
    await importAndEnter(page, session);
    await page.reload();
    await page.locator("#resumeSection:not([hidden])").waitFor();
    await importSession(page, { v: 1, profile: dungeon1to10Profile.id, floor: 999, mapSeed: "x", extendedState: { floor: 999 } });
    await page.locator("#sessionStatus:not([hidden])").waitFor();
    assert(await page.locator("#rangeDialog[open]").isVisible(), "arquivo inválido não deveria sair da tela inicial");
    assert((await readRecord(page, "current")).mapSeed === "qa-invalida", "arquivo inválido substituiu a expedição");

    // O formato está certo, mas o conteúdo não dá para restaurar: nada do app pode mudar.
    const shown = () => page.evaluate(() => [document.getElementById("floorRangeTitle").textContent,
      document.body.className, document.getElementById("info").textContent, document.querySelectorAll("#partyPicker [aria-pressed=true]").length]);
    const before = await shown();
    const broken = structuredClone(session);
    broken.tacticalPartySize = 2;
    broken.archipelagoState.islands[21].objectives[0].variant = "x";
    await importSession(page, broken);
    await page.locator("#sessionStatus:not([hidden])").waitFor();
    assert(JSON.stringify(await shown()) === JSON.stringify(before), "arquivo que não dá para restaurar mudou o app aberto");
    assert((await readRecord(page, "current")).mapSeed === "qa-invalida", "arquivo que não dá para restaurar substituiu a expedição");

    session.archipelagoState.log = ['<img src="x" onerror="window.qaInjected = true">'];
    await importAndEnter(page, session);
    assert(await page.evaluate(() => window.qaInjected !== true), "texto da sessão executou como HTML");
    assert((await page.locator(".archipelago-summary-log strong").textContent()).startsWith("<img"), "o registro deveria aparecer como texto");
  });

  await withContext(browser, async (context) => {
    const setup = await openApp(context, []);
    await importAndEnter(setup, createSession("qa-ilegivel"));
    await writeCurrent(setup, { v: 99, mapSeed: "futura" });
    await setup.close();

    const dialogs = [];
    const page = await openApp(context, dialogs, { answer: "dismiss" });
    const [download] = await Promise.all([
      page.waitForEvent("download"),
      page.locator(".home-status-action").click()
    ]);
    assert(download.suggestedFilename() === "mega-dungeon-salvamento-ilegivel.txt", "nome da cópia do salvamento");
    await page.locator("#rangeConfirm").click();
    await page.waitForTimeout(300);
    assert(dialogs.length === 1 && dialogs[0].includes("não conseguiu ler"), "salvamento ilegível: faltou confirmar");
    assert((await readRecord(page, "current")).v === 99, "salvamento ilegível foi substituído sem confirmação");
  });

  await withContext(browser, async (context) => {
    const first = await openApp(context, []);
    const secondDialogs = [];
    const second = await openApp(context, secondDialogs);
    await importAndEnter(first, createSession("qa-aba-1"));
    await importAndEnter(second, createSession("qa-aba-2"));
    assert(secondDialogs.length === 1, "a segunda aba deveria perceber a expedição criada na primeira");

    await first.locator("#unknownPathsInput").evaluate((input) => input.click());
    await first.locator("#autosaveError:not([hidden])").waitFor();
    assert((await first.locator("#autosaveError").textContent()).includes("Outra aba"), "aviso de outra aba");
    assert((await readRecord(first, "current")).mapSeed === "qa-aba-2", "a primeira aba gravou por cima da segunda");
  });

  await withContext(browser, async (context) => {
    const first = await openApp(context, []);
    const second = await openApp(context, []);
    await importAndEnter(first, createSession("qa-antiga"));
    await second.reload();
    await second.locator("#resumeExpedition").click();
    await second.locator("#rangeDialog").waitFor({ state: "hidden" });
    await second.waitForTimeout(200);

    // Como a segunda aba deixa o salvamento ao encerrar a expedição: sem sessão, com ela como dona.
    await second.evaluate(async (address) => (await import(address)).clearAutosave(), new URL("src/sessionAutosave.js", APP_URL).href);
    assert(await readRecord(second, "current") === undefined, "encerrar deveria apagar a expedição salva");

    await first.locator("#unknownPathsInput").evaluate((input) => input.click());
    await first.locator("#autosaveError:not([hidden])").waitFor();
    assert(await readRecord(first, "current") === undefined, "a aba antiga recriou a expedição encerrada");
  });

  console.log("Salvamento protegido: link de mapa, arquivo inválido, texto da sessão, salvamento ilegível, duas abas e expedição encerrada em outra aba.");
} finally {
  await browser.close();
}
