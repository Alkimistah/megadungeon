import { createPlanesState } from "../src/planes/planesState.js";

const VIEWPORTS = [
  { width: 1138, height: 712 },
  { width: 712, height: 1138 },
  { width: 390, height: 844 }
];
const ENTRIES = [[31, 3], [36, 3], [41, 2], [46, 1]];

// Expedição que começou em `floor` e venceu o chefe de um plano.
function beatBoss(floor) {
  const state = createPlanesState();
  state.initialize({ seed: `qa-entradas-${floor}`, partySize: 6, floor });
  state.initialize({}, { ...state.exportSessionState(), floor: floor + 4 });
  state.enterPlane("fogo");
  const bossId = `floor-${floor + 4}-boss`;
  state.send(["azul"], bossId);
  state.startEvent(bossId);
  state.resolveCombat(bossId, true);
  return state;
}

/** Entradas dos Planos: escolha na tela inicial, começo em cada andar e fim da expedição. */
export async function checkEntries(browser, { check, openFreshContext, previewUrl, loadHall, capture }) {
  const { context, page } = await openFreshContext(browser);
  const field = page.locator("#entryFloorField");
  const option = (floor) => field.locator(".entry-floor").filter({ has: page.locator(`input[value="${floor}"]`) });
  const checkedFloor = () => field.locator("input:checked").inputValue();
  const planesCard = page.locator('[data-range="planes-31-50"]');
  const board = page.locator(".planes-board-dialog[open]");
  const hall = page.locator(".planes-hall-floor");
  const openHome = async () => {
    await page.goto(previewUrl);
    await page.locator("#rangeDialog[open]").waitFor();
    await page.locator("#rangeConfirm:enabled").waitFor();
  };
  try {
    page.on("dialog", (dialog) => dialog.accept());

    await openHome();
    for (const id of ["dungeon-1-10", "forest-11-20", "archipelago-21-30"]) {
      await page.locator(`[data-range="${id}"]`).click();
      check(await field.isHidden(), `${id} não mostra as entradas`);
    }
    await planesCard.click();
    check(await field.isVisible() && await checkedFloor() === "31", "Os Planos mostram as entradas, com o 31 marcado");
    const note = field.locator(".entry-floor-note");
    check((await planesCard.innerText()).includes("Entrada T$ 800 (+T$ 200 por membro extra)"), "O cartão mostra o custo como os das outras faixas");
    for (const [floor, group, extra] of [[31, "800", "200"], [36, "1.200", "300"], [41, "1.600", "400"], [46, "2.400", "600"]]) {
      await option(floor).click();
      check((await option(floor).innerText()).includes(`T$ ${group} (+T$ ${extra} por extra)`), `O ${floor} mostra o custo`);
      check((await note.innerText()).includes("feita inteira") === (floor !== 31), `Aviso da faixa inteira na entrada ${floor}`);
      const start = await page.locator("#rangeConfirm").boundingBox();
      check(start.y + start.height <= VIEWPORTS[0].height, `Entrada ${floor}: Iniciar continua à vista no tablet`);
    }
    await option(41).click();
    await planesCard.click();
    check(await checkedFloor() === "41", "Tocar de novo no cartão mantém a entrada");
    await page.locator('[data-range="forest-11-20"]').click();
    await planesCard.click();
    check(await checkedFloor() === "31", "Trocar de faixa volta ao 31");
    await field.locator("input:checked").focus();
    await page.keyboard.press("ArrowRight");
    check(await checkedFloor() === "36", "A seta do teclado passa à próxima entrada");

    for (const viewport of VIEWPORTS) {
      await page.setViewportSize(viewport);
      const label = `[${viewport.width}x${viewport.height}]`;
      check(await page.locator("#rangeDialog").evaluate((el) => el.scrollWidth <= el.clientWidth), `${label} tela inicial sem rolagem horizontal`);
      check(await field.locator(".entry-floor").evaluateAll((all) =>
        all.every((el) => el.scrollWidth <= el.clientWidth && el.getBoundingClientRect().height >= 44)), `${label} entradas inteiras e fáceis de tocar`);
      check(await field.evaluate((el) => {
        const { right } = el.lastElementChild.getBoundingClientRect();
        return Math.abs(right - el.getBoundingClientRect().right) < 1;
      }), `${label} as entradas ocupam a largura toda`);
      await field.scrollIntoViewIfNeeded();
      await capture(page, `inicio-${viewport.width}x${viewport.height}`);
    }
    await page.setViewportSize(VIEWPORTS[0]);

    await page.locator("#quickCity").click();
    await page.locator(".praxis-area-button", { hasText: "Coração de Práxis" }).click();
    const services = page.locator(".praxis-services").first();
    check((await services.innerText()).includes("Retorno ao andar 46: T$ 2.400 mais T$ 600 por extra."), "O guia de Práxis traz os custos dos Planos");
    await services.scrollIntoViewIfNeeded();
    await capture(page, "guia");

    // Começar de verdade em cada entrada
    for (const [floor, limit] of ENTRIES) {
      await openHome();
      await planesCard.click();
      await option(floor).click();
      await page.locator("#rangeConfirm").click();
      await board.waitFor();
      check((await board.innerText()).includes(`Aceite até ${limit}.`), `Entrada ${floor}: até ${limit} missões`);
      await capture(page, `quadro-${floor}`);
      await board.locator(".planes-dialog-actions button").click();
      await board.waitFor({ state: "hidden" });
      check((await hall.innerText()).includes(`Andares ${floor} a ${floor + 4}`), `Entrada ${floor}: o salão mostra os andares do plano`);
      check(await hall.getByRole("button", { name: "Encerrar expedição" }).count() === 0, `Entrada ${floor}: nada a encerrar antes do primeiro plano`);
      await page.locator('[data-door="agua"]').click();
      await capture(page, `salao-${floor}`);
      await page.getByRole("button", { name: `Atravessar: andar ${floor}` }).click();
      await page.locator(".planes-event").first().waitFor();
      check((await page.locator("#floorRangeTitle").innerText()).includes(`Andar ${floor}`), `Entrada ${floor}: o grupo está no andar ${floor}`);
    }

    // Continuar traz o andar salvo
    await page.waitForTimeout(500);
    await page.reload();
    await page.locator("#resumeExpedition").waitFor();
    check((await page.locator("#resumeDetail").innerText()).includes("parado no Andar 46"), "Continuar mostra o andar 46");
    await page.locator("#resumeExpedition").click();
    await page.locator(".planes-event").first().waitFor();
    check((await page.locator("#floorRangeTitle").innerText()).includes("Andar 46"), "Continuar volta ao andar 46");

    // Fim da expedição
    await loadHall(page, beatBoss(36));
    check(await hall.getByRole("button", { name: "Encerrar expedição" }).count() === 1, "Depois do primeiro plano dá para encerrar");
    await loadHall(page, beatBoss(46));
    check((await hall.innerText()).includes("Os andares 46 a 50 foram vencidos."), "O fim diz os andares vencidos a partir do 46");
    await capture(page, "fim-46");
    await hall.getByRole("button", { name: "Encerrar expedição" }).click();
    await page.locator("#rangeDialog[open]").waitFor();
    check(await field.isVisible(), "Depois de encerrar, a tela inicial mostra as entradas");
  } finally {
    await context.close();
  }
}
