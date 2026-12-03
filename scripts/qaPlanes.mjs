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

    // A imagem do salão acompanha a tela, e o texto fica sobre ela, abaixo das portas
    for (const viewport of [{ width: 1920, height: 945 }, { width: 1138, height: 640 }, VIEWPORT]) {
      await page.setViewportSize(viewport);
      const hall = await page.evaluate(() => {
        const rect = (selector) => document.querySelector(selector).getBoundingClientRect();
        return {
          width: rect("#container").width,
          image: rect(".planes-hall-img-wrap"),
          doorsBottom: rect(".planes-door").bottom,
          text: rect(".planes-hall-tx")
        };
      });
      const label = `${viewport.width}x${viewport.height}`;
      check(hall.image.width >= hall.width * 0.98, `[${label}] a imagem do salão ocupa a largura da tela`);
      check(hall.text.top >= hall.doorsBottom, `[${label}] o texto fica abaixo das portas`);
      check(hall.text.bottom <= hall.image.bottom, `[${label}] o texto fica sobre a imagem`);
    }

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
    await page.locator(".planes-floor").waitFor();
    check((await page.locator(".header-main h1").innerText()).includes("Plano do Fogo · Andar 31"), "Atravessar fogo vai ao andar 31");
    check((await page.locator("#planesHeaderProgress").textContent()).includes("1 de 5"), "Cabeçalho mostra 1 de 5 no andar 31");

    // Tarefa 3.1: enviar três, trazer um de volta e trocar de evento; "Conter" aceita um só
    const trayMeeples = page.locator(".planes-tray .planes-meeples .planes-meeple");
    check((await trayMeeples.count()) === 6, `Fila inicial tem 6 personagens (achou ${await trayMeeples.count()})`);

    await page.locator('.planes-tray .planes-meeple[data-character-id="azul"]').click();
    await page.locator('.planes-tray .planes-meeple[data-character-id="cinza"]').click();
    await page.locator('.planes-tray .planes-meeple[data-character-id="amarelo"]').click();
    const firstCard = page.locator(".planes-event").nth(0);
    const secondCard = page.locator(".planes-event").nth(1);
    await firstCard.locator(".planes-event-hit").click();
    check((await firstCard.locator(".planes-seats .planes-meeple").count()) === 3, "Primeiro evento recebeu 3 personagens");

    // Trazer um de volta tocando no assento do cartão
    await firstCard.locator('.planes-seats .planes-meeple[data-character-id="cinza"]').click();
    check((await firstCard.locator(".planes-seats .planes-meeple").count()) === 2, "Trazer 1 de volta deixa 2 no primeiro evento");

    // Trocar de evento: selecionar amarelo (que está no 1º evento? Não, amarelo está enviado, clicar nele na fila traz de volta)
    // Vamos selecionar verde e preto e enviar ao 2º evento, depois mover verde para o 1º? Melhor: clicar em azul na fila traz de volta, selecionar azul e enviar ao 2º evento
    await page.locator('.planes-tray .planes-meeple[data-character-id="azul"]').click();
    check((await firstCard.locator(".planes-seats .planes-meeple").count()) === 1, "Clicar em enviado na fila o traz de volta");
    await page.locator('.planes-tray .planes-meeple[data-character-id="azul"]').click();
    await secondCard.locator(".planes-event-hit").click();
    check((await secondCard.locator(".planes-seats .planes-meeple").count()) === 1, "Enviar azul ao segundo evento funciona");

    // "Conter" aceita um só
    await page.locator('.planes-tray .planes-meeple[data-character-id="cinza"]').click();
    await page.locator('.planes-tray .planes-meeple[data-character-id="verde"]').click();
    await page.locator(".planes-hold .planes-event-hit").click();
    check((await page.locator(".planes-hold .planes-seats .planes-meeple").count()) === 1, "Conter o plano aceita apenas um personagem");

    // Tarefa 3.2: conter com sucesso baixa a pressão na tela, e a perícia muda
    // Primeiro subimos a pressão encerrando o dia, para depois baixar com Conter
    await page.getByRole("button", { name: "Encerrar o dia" }).click();
    await page.locator("dialog.planes-dialog[open]").waitFor();
    const endDayDialogText = await page.locator("dialog.planes-dialog").textContent();
    check(endDayDialogText.includes("6 personagens ainda não agiram hoje"), "Janela de encerrar o dia mostra quantos não agiram");
    check(endDayDialogText.includes("descanso normal"), "Janela de encerrar o dia mostra o descanso desta noite");
    check(endDayDialogText.includes("Leve"), "Janela de encerrar o dia mostra a pressão de amanhã");
    await page.locator("dialog.planes-dialog").getByRole("button", { name: "Encerrar o dia" }).click();
    await page.locator("dialog.planes-dialog[open]").waitFor({ state: "detached" });

    check((await page.locator(".planes-press strong").textContent()) === "Leve", "Pressão sobe para Leve após encerrar o dia");
    check((await page.locator("#planesFloorDayValue").textContent()) === "2", "Dia neste andar sobe para 2");
    check((await page.locator("#planesExpeditionDayValue").textContent()) === "2", "Dias nesta expedição sobe para 2");
    check((await page.locator(".planes-tray .planes-meeple.is-tired").count()) === 0, "Todos os meeples ficam de pé após encerrar o dia");

    const skillBeforeContain = await page.locator(".planes-hold small").textContent();
    await page.locator('.planes-tray .planes-meeple[data-character-id="azul"]').click();
    await page.locator(".planes-hold .planes-event-hit").click();
    await page.locator(".planes-hold .planes-go").click();
    await page.locator("dialog.planes-dialog[open]").waitFor();
    await page.locator("dialog.planes-dialog").getByRole("button", { name: "Sucesso: desce 1" }).click();
    await page.locator("dialog.planes-dialog[open]").waitFor({ state: "detached" });
    check((await page.locator(".planes-press strong").textContent()) === "Nula", "Conter com sucesso baixa a pressão para Nula");
    const skillAfterContain = await page.locator(".planes-hold small").textContent();
    check(skillAfterContain !== skillBeforeContain, "Perícia de conter muda após tentativa");

    // Tarefa 3.3: reduzir para 4 jogadores com verde enviado
    await page.locator('.planes-tray .planes-meeple[data-character-id="verde"]').click();
    await firstCard.locator(".planes-event-hit").click();
    check((await firstCard.locator('.planes-seats .planes-meeple[data-character-id="verde"]').count()) === 1, "Verde foi enviado ao evento");
    await page.locator("#settingsToggle").click();
    await page.locator("#tacticalPartySizeInput").fill("4");
    await page.locator("#tacticalPartySizeInput").dispatchEvent("change");
    await page.locator("#settingsToggle").click();
    check((await page.locator(".planes-tray .planes-meeples .planes-meeple").count()) === 4, "Reduzir para 4 jogadores atualiza a fila");
    check((await firstCard.locator('.planes-seats .planes-meeple[data-character-id="verde"]').count()) === 0, "Verde enviado sai do evento ao reduzir para 4 jogadores");

    // Tarefa 3.4: teclado: selecionar, enviar, abrir e fechar uma janela
    await page.locator('.planes-tray .planes-meeple[data-character-id="cinza"]').focus();
    await page.keyboard.press("Enter");
    check((await page.locator('.planes-tray .planes-meeple[data-character-id="cinza"]').getAttribute("aria-pressed")) === "true", "Teclado seleciona meeple");
    await page.locator(".planes-hold .planes-event-hit").focus();
    await page.keyboard.press("Enter");
    check((await page.locator('.planes-hold .planes-seats .planes-meeple[data-character-id="cinza"]').count()) === 1, "Teclado envia meeple para conter");
    await page.locator(".planes-hold .planes-go").focus();
    await page.keyboard.press("Enter");
    await page.locator("dialog.planes-dialog[open]").waitFor();
    await page.keyboard.press("Escape");
    await page.locator("dialog.planes-dialog[open]").waitFor({ state: "detached" });
    check((await page.locator('.planes-hold .planes-seats .planes-meeple[data-character-id="cinza"]').count()) === 1, "Esc fecha janela de conter sem gastar ação");

    // Tarefa 3.5: recarregar com enviados: tudo volta, com as cores do fogo
    await page.reload();
    await page.locator("#rangeDialog[open]").waitFor();
    await page.locator("#resumeExpedition").click();
    await page.locator("#rangeDialog").waitFor({ state: "hidden" });
    await page.locator(".planes-floor").waitFor();
    check((await page.locator('.planes-hold .planes-seats .planes-meeple[data-character-id="cinza"]').count()) === 1, "Recarregar mantém personagem enviado em conter");
    const fireBg = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--page").trim());
    check(fireBg.toLowerCase() === "#17100d", `Recarregar no andar do fogo aplica tema do fogo (${fireBg})`);

    // Tarefa 3.6: sessão montada com 6 eventos e 8 personagens em 1138x712
    const layoutPage = await context.newPage();
    layoutPage.on("dialog", (dialog) => dialog.accept());
    await layoutPage.setViewportSize({ width: 1138, height: 712 });
    await layoutPage.goto(PREVIEW_URL);
    await layoutPage.locator("#rangeDialog[open]").waitFor();
    const floor34Code = encodeSessionCode({
      v: 1,
      tacticalPartySize: 8,
      mode: "planes",
      profile: "planes-31-50",
      floor: 34,
      mapSeed: "qa-floor-34",
      missions: { profileId: "planes-31-50", selected: [], selectionLocked: false, history: [] },
      planesState: {
        version: 1,
        location: "floor",
        floor: 34,
        step: 4,
        planeId: "fogo",
        seed: "qa-floor-34",
        characters: [
          { id: "azul", status: "free", target: null },
          { id: "cinza", status: "free", target: null },
          { id: "amarelo", status: "free", target: null },
          { id: "preto", status: "free", target: null },
          { id: "verde", status: "free", target: null },
          { id: "vermelho", status: "free", target: null },
          { id: "roxo", status: "free", target: null },
          { id: "branco", status: "free", target: null }
        ],
        pressure: 3,
        dayOnFloor: 1,
        expeditionDays: 4,
        containSkill: "Ofício",
        containAttempt: 0,
        containSent: null,
        events: [
          { id: "e1", kind: "combat", title: "Pátio das cinzas", text: "2× Salamandra Guerreira, 1× Dracomante", status: "open", sent: [], node: { id: "n1", type: "normal", challenge: { total: 9 } } },
          { id: "e2", kind: "challenge", title: "A forja parada", text: "Um zigurate das salamandras está sem fogo, e a porta só abre com a fornalha acesa.", status: "open", sent: [] },
          { id: "e3", kind: "combat", title: "Ninho na rocha quente", text: "1× Uraghian Adulto, 1× Dracomante", status: "open", sent: [], node: { id: "n3", type: "normal", challenge: { total: 9 } } },
          { id: "e4", kind: "challenge", title: "A ponte que esfria", text: "A crosta sobre o rio de lava só aguenta enquanto está escura.", status: "open", sent: [] },
          { id: "e5", kind: "combat", title: "Corredor de basalto", text: "1× Centopeia-dragão, 1× Salamandra Guerreira", status: "open", sent: [], node: { id: "n5", type: "normal", challenge: { total: 9 } } },
          { id: "e6", kind: "combat", title: "Fornalha vazia", text: "1× Ber-baram, 1× Uraghian Jovem", status: "open", sent: [], node: { id: "n6", type: "normal", challenge: { total: 9 } } }
        ]
      }
    });
    const dir34 = await mkdtemp(join(tmpdir(), "md-qa-34-"));
    const file34 = join(dir34, "sessao34.txt");
    await writeFile(file34, floor34Code);
    try {
      await layoutPage.locator("#sessionFile").setInputFiles(file34);
    } finally {
      await rm(dir34, { recursive: true, force: true });
    }
    await layoutPage.locator(".planes-floor").waitFor();

    const layoutMetrics = await layoutPage.evaluate(() => {
      const container = document.getElementById("container");
      const side = document.querySelector(".planes-floor-side");
      const tray = document.querySelector(".planes-tray");
      const cards = [...document.querySelectorAll(".planes-event")];
      const touchTargets = [...document.querySelectorAll(".planes-floor button")].filter((b) => !b.classList.contains("planes-event-hit"));
      const smallTargets = touchTargets
        .map((b) => ({ label: b.getAttribute("aria-label") || b.textContent.trim(), r: b.getBoundingClientRect() }))
        .filter((item) => item.r.width < 40 || item.r.height < 40);

      return {
        containerScrollY: container.scrollHeight - container.clientHeight,
        containerScrollX: container.scrollWidth - container.clientWidth,
        sideWidth: side.getBoundingClientRect().width,
        sideClipped: side.scrollWidth > side.clientWidth || side.scrollHeight > side.clientHeight,
        trayClipped: tray.scrollWidth > tray.clientWidth || tray.scrollHeight > tray.clientHeight,
        cardsClipped: cards.some((c) => c.scrollWidth > c.clientWidth || c.scrollHeight > c.clientHeight),
        smallTargets
      };
    });

    check(layoutMetrics.containerScrollY <= 0 && layoutMetrics.containerScrollX <= 0, `1138x712 com 6 eventos e 8 personagens sem rolagem no #container (X=${layoutMetrics.containerScrollX}, Y=${layoutMetrics.containerScrollY})`);
    check(Math.abs(layoutMetrics.sideWidth - 262) <= 1, `Coluna da direita mede 262px (mediu ${layoutMetrics.sideWidth})`);
    check(!layoutMetrics.sideClipped && !layoutMetrics.trayClipped && !layoutMetrics.cardsClipped, "Nada cortado nos cartões, na fila e na coluna");
    check(layoutMetrics.smallTargets.length === 0, `Alvos de toque >= 40px (menores: ${JSON.stringify(layoutMetrics.smallTargets)})`);

    // Sete enviados ao mesmo evento: todos aparecem dentro do cartão, sem rolagem
    const crowdedIds = ["azul", "cinza", "amarelo", "preto", "verde", "vermelho", "roxo"];
    for (const id of crowdedIds) await layoutPage.locator(`.planes-tray .planes-meeple[data-character-id="${id}"]`).click();
    await layoutPage.locator(".planes-event").nth(1).locator(".planes-event-hit").click();
    const crowded = await layoutPage.evaluate(() => {
      const card = document.querySelectorAll(".planes-event")[1];
      const bounds = card.getBoundingClientRect();
      const container = document.getElementById("container");
      const go = card.querySelector(".planes-go").getBoundingClientRect();
      const seats = [...card.querySelectorAll(".planes-seats .planes-meeple")].map((seat) => seat.getBoundingClientRect());
      return {
        inside: seats.filter((seat) => seat.top >= bounds.top && seat.bottom <= go.top && seat.right <= bounds.right).length,
        scroll: container.scrollHeight - container.clientHeight
      };
    });
    check(crowded.inside === 7, `Os 7 enviados aparecem no cartão (${crowded.inside})`);
    check(crowded.scroll <= 0, `7 enviados ao mesmo evento não criam rolagem em 1138x712 (${crowded.scroll})`);

    // 712x1138 e 390x844 sem rolagem horizontal
    for (const vp of [{ width: 712, height: 1138 }, { width: 390, height: 844 }]) {
      await layoutPage.setViewportSize(vp);
      const overflowX = await layoutPage.evaluate(() => ({
        doc: document.documentElement.scrollWidth - window.innerWidth,
        container: document.getElementById("container").scrollWidth - document.getElementById("container").clientWidth
      }));
      check(overflowX.doc <= 0 && overflowX.container <= 0, `${vp.width}x${vp.height} sem rolagem horizontal (doc=${overflowX.doc}, container=${overflowX.container})`);
    }
    await layoutPage.close();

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
  console.log("QA Planos: todos os cenários passaram.");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
