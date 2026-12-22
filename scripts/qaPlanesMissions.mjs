import { encodeSessionCode } from "../src/sessionCode.js";
import { PLANE_DOORS } from "../src/planes/planesContent.js";
import { getMissionOffers } from "../src/planes/planesMissions.js";
import { createPlanesState } from "../src/planes/planesState.js";

const VIEWPORTS = [
  { width: 1138, height: 712 },
  { width: 1920, height: 945 },
  { width: 1138, height: 640 },
  { width: 712, height: 1138 },
  { width: 390, height: 844 }
];

// Sessão no salão com o quadro ainda aberto, como numa expedição recém-começada.
function boardSessionCode(seed, floor) {
  const state = createPlanesState();
  state.initialize({ seed, partySize: 6 });
  return encodeSessionCode({
    v: 1, tacticalPartySize: 6, mode: "planes", profile: "planes-31-50", floor, mapSeed: seed,
    missions: { profileId: "planes-31-50", selected: [], selectionLocked: false, history: [] },
    planesState: { ...state.exportSessionState(), floor }
  });
}

// Sessão num andar com missão aceita. `wanted` escolhe comum ou arriscada e o andar do plano.
function createMissionSession(planeId, floor, { risky, step }) {
  for (let i = 0; i < 400; i += 1) {
    const seed = `qa-missoes-${i}`;
    const offer = getMissionOffers({ seed, floor }).find((entry) => entry.planeId === planeId);
    if (offer.risky !== risky || offer.step !== step) continue;
    const state = createPlanesState();
    state.initialize({ seed, partySize: 6 });
    state.initialize({}, { ...state.exportSessionState(), floor });
    state.acceptMissions([planeId]);
    state.enterPlane(planeId);
    return state;
  }
  throw new Error(`Nenhuma sessão de QA com missão em ${planeId}.`);
}

// Resolve tudo que não é opcional e desce um andar.
function descend(state) {
  const find = (id) => state.getSnapshot().events.find((entry) => entry.id === id);
  for (const { id, optional } of state.getSnapshot().events) {
    if (optional) continue;
    state.send([state.getSnapshot().characters.find(({ status }) => status === "free").id], id);
    state.startEvent(id);
    if (find(id).kind === "suspicious") state.resolveSuspicious(id, true);
    const { status, kind, challenge } = find(id);
    if (status === "done") continue;
    if (kind === "challenge") {
      challenge.progress.rows.forEach((_, row) => state.setChallengeMark(id, row, "success"));
      state.finishChallenge(id);
    } else {
      state.resolveCombat(id, true);
    }
  }
  state.endDay();
  if (!state.descend()) throw new Error("A sessão de QA não conseguiu descer.");
}

const fits = (element) => element.scrollWidth <= element.clientWidth;

/** Missões dos Planos: quadro do começo da expedição, porta, andar e lista do rodapé. */
export async function checkMissions(browser, { check, openFreshContext, previewUrl, importSession, loadDay, capture }) {
  const { context, page } = await openFreshContext(browser);
  const board = page.locator(".planes-board-dialog[open]");
  const cards = board.locator(".planes-board-card");
  const list = page.locator(".planes-missions-dialog[open]");
  const missionCard = page.locator(".planes-event").filter({ hasText: "Missão · opcional" });
  const loadBoard = async (seed, floor) => {
    await page.goto(previewUrl);
    await page.locator("#rangeDialog[open]").waitFor();
    await importSession(page, boardSessionCode(seed, floor));
    await board.waitFor();
  };
  try {
    page.on("dialog", (dialog) => dialog.accept());

    // Expedição nova, pela tela inicial
    await page.goto(previewUrl);
    await page.locator("#rangeDialog[open]").waitFor();
    check(await board.count() === 0, "O quadro não abre por cima da tela inicial");
    await page.locator('[data-range="planes-31-50"]').click();
    await page.locator("#rangeConfirm").click();
    await board.waitFor();
    check(await cards.count() === PLANE_DOORS.length, "O quadro tem um pedido por plano");

    await loadBoard("qa-missoes-quadro", 31);
    for (const viewport of VIEWPORTS) {
      await page.setViewportSize(viewport);
      const label = `[${viewport.width}x${viewport.height}]`;
      check(await board.evaluate(fits), `${label} quadro sem rolagem horizontal`);
      check(await cards.evaluateAll((all) => all.every((card) => card.scrollWidth <= card.clientWidth && card.scrollHeight <= card.clientHeight)),
        `${label} nenhum pedido cortado`);
      if (viewport.width >= 1138 && viewport.height >= 712) {
        check(await board.evaluate((el) => el.scrollHeight <= el.clientHeight), `${label} quadro inteiro sem rolar`);
      }
      await capture(page, `quadro-${viewport.width}x${viewport.height}`);
    }
    await page.setViewportSize(VIEWPORTS[0]);

    // O quadro só fecha com a escolha
    await page.keyboard.press("Escape");
    await page.keyboard.press("Escape");
    await page.mouse.click(3, 3);
    check(await board.isVisible(), "Esc e toque fora não fecham o quadro");
    const confirm = board.locator(".planes-dialog-actions button");
    check(await confirm.innerText() === "Seguir sem missões", "Sem escolha, o botão segue sem missões");
    for (const id of ["fogo", "ar", "luz"]) await board.locator(`[data-mission-plane="${id}"]`).click();
    check(await confirm.innerText() === "Aceitar 3 missões", "O botão conta as missões escolhidas");
    check(await board.locator(".planes-board-card:disabled").count() === 3, "Com três escolhidas, as outras travam");
    await board.locator('[data-mission-plane="ar"]').click();
    check(await confirm.innerText() === "Aceitar 2 missões", "Tocar de novo desfaz a escolha");
    await capture(page, "quadro-escolha");

    // Recarregar com o quadro aberto: ele volta
    await page.waitForTimeout(500);
    await page.reload();
    await page.locator("#resumeExpedition").click();
    await board.waitFor();
    check(await cards.count() === PLANE_DOORS.length, "Continuar uma expedição sem escolha reabre o quadro");
    for (const id of ["fogo", "luz"]) await board.locator(`[data-mission-plane="${id}"]`).click();
    await confirm.click();
    await board.waitFor({ state: "hidden" });

    // Salão: a porta mostra a missão, e o botão do rodapé abre a lista
    await page.locator('[data-door="fogo"]').click();
    check((await page.locator(".planes-hall-mission").innerText()).startsWith("Missão aceita aqui: "), "A porta mostra a missão aceita");
    await capture(page, "porta");
    await page.locator('[data-door="agua"]').click();
    check(await page.locator(".planes-hall-mission").count() === 0, "Porta sem missão aceita não mostra nada");
    await page.locator("#missionButton").click();
    await list.waitFor();
    check(await list.locator("li").count() === 2, "A lista mostra as duas missões aceitas");
    await capture(page, "lista-salao");
    await page.keyboard.press("Escape");
    await list.waitFor({ state: "hidden" });

    // Último plano: só cabe uma, com CD e prêmio exatos
    await loadBoard("qa-missoes-46", 46);
    await cards.first().click();
    check(await board.locator(".planes-board-card:disabled").count() === 5, "No andar 46 só cabe uma missão");
    check((await cards.first().innerText()).includes("CD 27\n"), "No andar 46 a CD é exata");
    await confirm.click();
    await board.waitFor({ state: "hidden" });

    // Andar: um personagem só, falha arriscada sobe a pressão, sucesso entra na lista
    await loadDay(page, createMissionSession("fogo", 31, { risky: true, step: 1 }));
    check(await missionCard.count() === 1, "O andar tem o cartão da missão");
    const selectCharacters = async (...ids) => {
      for (const id of ids) await page.locator(`.planes-tray .planes-meeple[data-character-id="${id}"]`).click();
    };
    await selectCharacters("azul", "cinza");
    await missionCard.locator(".planes-event-hit").click();
    check(await missionCard.locator(".planes-meeple").count() === 1, "Só um personagem vai à missão");
    await capture(page, "andar-fogo");
    await missionCard.locator(".planes-go").click();
    const dialog = page.locator(".planes-dialog[open]");
    await dialog.waitFor();
    await capture(page, "missao-arriscada");
    await dialog.getByRole("button", { name: "Não cumprida", exact: true }).click();
    check((await dialog.innerText()).includes("A pressão sobe para"), "Falhar na arriscada sobe a pressão");
    await dialog.getByRole("button", { name: "Voltar ao andar", exact: true }).click();
    check(await missionCard.locator(".planes-event-done").count() === 0, "A missão que falhou continua aberta");

    // O segundo personagem continuou selecionado
    await missionCard.locator(".planes-event-hit").click();
    await missionCard.locator(".planes-go").click();
    await dialog.getByRole("button", { name: "Cumprida", exact: true }).click();
    await capture(page, "missao-cumprida");
    await dialog.getByRole("button", { name: "Voltar ao andar", exact: true }).click();
    check(await missionCard.locator(".planes-event-done").innerText() === "Cumprida", "O cartão mostra a missão cumprida");
    await page.locator("#missionButton").click();
    check((await list.innerText()).includes("A receber no Salão de Registro: T$ 1.552"), "A lista soma o prêmio");
    await capture(page, "lista-andar");
    await page.keyboard.press("Escape");

    // Andar mais cheio com missão (3º do plano), no plano claro e num escuro
    for (const [planeId, floor] of [["luz", 46], ["trevas", 41]]) {
      const state = createMissionSession(planeId, floor, { risky: true, step: 3 });
      check(!state.getSnapshot().events.some(({ kind }) => kind === "mission"), `${planeId}: missão do 3º andar não aparece no 1º`);
      descend(state);
      descend(state);
      await loadDay(page, state);
      check(await page.locator(".planes-event").count() === 6 && await missionCard.count() === 1, `${planeId}: 3º andar tem cinco eventos e a missão`);
      check(await page.locator(".planes-event").evaluateAll((all) =>
        all.every((card) => card.scrollHeight <= card.clientHeight && card.scrollWidth <= card.clientWidth)), `${planeId}: nenhum cartão cortado`);
      check(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), `${planeId}: sem rolagem horizontal`);
      await capture(page, `andar-${planeId}`);
    }
  } finally {
    await context.close();
  }
}
