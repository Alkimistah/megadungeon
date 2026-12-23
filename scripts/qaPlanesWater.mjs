import { findMapSheetProblems } from "./qaMapSheet.mjs";
import { PRESSURE_LEVELS } from "../src/planes/planesContent.js";
import { createPlanesState } from "../src/planes/planesState.js";
import { WATER_BOSS_POWERS } from "../src/planes/waterBoss.js";
import { waterPlane } from "../src/planes/waterPlane.js";

const VIEWPORTS = [
  { width: 1138, height: 712 },
  { width: 1920, height: 945 },
  { width: 1138, height: 640 },
  { width: 712, height: 1138 },
  { width: 390, height: 844 }
];
const BOSSES = {
  35: { book: "Elfo-do-Gelo Campeão da Neve · ND 11", map: "Passo da nevasca", foes: ["EG"] },
  40: { book: "Nereida · ND 12", map: "Teatro das marés", foes: ["NE"] },
  45: { book: "Kraken · ND 13", map: "Salão do poço", foes: ["KJ", "T1", "T2", "T3"] },
  50: { book: "Namasqall · ND 15", map: "Olho da tempestade", foes: ["TQ", "C1", "C2"] }
};

function createWaterSession(seed, floor, pressure = 0) {
  const state = createPlanesState();
  state.initialize({ seed, partySize: 6 });
  state.initialize({}, { ...state.exportSessionState(), floor });
  if (!state.enterPlane("agua")) throw new Error(`A sessão de QA não entrou no andar ${floor} da Água.`);
  state.initialize({}, { ...state.exportSessionState(), pressure });
  return state;
}

// Andar com a Correnteza num combate aberto.
function findCurrentCombat(floor) {
  for (let i = 0; i < 300; i += 1) {
    const state = createWaterSession(`qa-correnteza-${i}`, floor, 4);
    state.endDay();
    const ev = state.getSnapshot().events.find(({ river, kind }) => river && kind === "combat");
    if (ev) return { state, ev };
  }
  throw new Error("Nenhuma sessão de QA com a Correnteza num combate.");
}

export async function checkWaterFloors(browser, { check, openFreshContext, loadDay, checkPlayerMapMatches, capture }) {
  const { context, page } = await openFreshContext(browser);
  const combat = page.locator("dialog.planes-combat-dialog[open]");
  const map = page.locator(".tactical-map-fullscreen[open]");
  const boss = page.locator(".planes-event.is-boss");
  const freeMeeple = page.locator(".planes-tray .planes-meeple:not(.is-away):not(.is-tired)").first();
  const start = async (card) => {
    await freeMeeple.click();
    await card.locator(".planes-event-hit").click();
    await card.locator(".planes-go").click();
    await combat.waitFor();
  };
  const openMap = async () => {
    await combat.getByRole("button", { name: "Abrir mapa tático" }).click();
    await map.waitFor();
  };
  const closeMap = async () => {
    await page.keyboard.press("Escape");
    await map.waitFor({ state: "hidden" });
  };
  const enemyGlyphs = () => map.locator('.tactical-piece[data-piece-id^="creature:"] .tactical-piece-disc').allTextContents();

  try {
    page.on("dialog", (dialog) => dialog.accept());

    // Andares cheios, sem cartão cortado
    for (const floor of [31, 34, 44, 49]) {
      await loadDay(page, createWaterSession("qa-etapa-3d", floor, 4));
      const title = (await page.locator("#floorRangeTitle").textContent()).trim();
      check(title === `Plano da Água · Andar ${floor}`, `Água ${floor}: título (${title})`);
      for (const viewport of VIEWPORTS) {
        await page.setViewportSize(viewport);
        const cut = await page.locator(".planes-event").evaluateAll((cards) =>
          cards.filter((card) => card.scrollHeight > card.clientHeight || card.scrollWidth > card.clientWidth).length);
        const sideways = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
        check(cut === 0 && !sideways, `Água ${floor}, ${viewport.width}×${viewport.height}: ${cut} cartões cortados, rolagem lateral ${sideways}`);
      }
      await page.setViewportSize(VIEWPORTS[0]);
      await capture(page, `andar-${floor}`);
    }

    // Combate com a Correnteza: aviso, mapa e link dos jogadores
    const { state, ev } = findCurrentCombat(33);
    await loadDay(page, state);
    await start(page.locator(".planes-event").filter({ has: page.locator(`[data-event-hit="${ev.id}"]`) }));
    check(await combat.getByText(waterPlane.crossing.combatText, { exact: true }).isVisible(), "Combate com a Correnteza mostra o aviso");
    await openMap();
    check(await map.getAttribute("data-map-theme") === "agua" && await map.locator(".tactical-cell.is-current").count() > 0,
      `${ev.title}: mapa da Água com a Correnteza`);
    check((await enemyGlyphs()).length === ev.node.fixedComposition.creatures.reduce((sum, { quantity }) => sum + quantity, 0),
      `${ev.title}: uma peça por inimigo`);
    await capture(page, "combate-correnteza-mapa");
    await checkPlayerMapMatches(browser, map, ev.title);
    await closeMap();
    for (const problem of await findMapSheetProblems(page, combat, openMap)) check(false, `Ficha no mapa, nos Planos: ${problem}`);

    // Os quatro chefes
    for (const [key, expected] of Object.entries(BOSSES)) {
      const floor = Number(key);
      const data = waterPlane.bosses[floor];
      await loadDay(page, createWaterSession("qa-etapa-3d", floor, 4));
      const card = await boss.innerText();
      check([data.title, expected.book, data.narration].every((text) => card.includes(text)), `Cartão do ${floor}: título, livro, ND e narração (${card})`);
      await capture(page, `chefe-${floor}-cartao`);
      await start(boss);
      await capture(page, `chefe-${floor}-janela`);
      const nd = expected.book.split(" · ND ")[1];
      const budget = await combat.locator(".encounter-budget").innerText();
      check(budget === `ND do combate: ${nd}`, `Janela do ${floor}: ND ${nd} (${budget})`);
      const sideways = await combat.evaluate((el) => el.scrollWidth > el.clientWidth);
      check(!sideways, `Janela do ${floor}: sem rolagem horizontal`);
      await openMap();
      const name = await map.locator(".tactical-environment-panel li strong").first().textContent();
      check(name === expected.map, `Mapa do ${floor}: ${expected.map} (achou ${name})`);
      const glyphs = await enemyGlyphs();
      check(JSON.stringify(glyphs) === JSON.stringify(expected.foes), `Mapa do ${floor}: ${expected.foes} (achou ${glyphs})`);
      await capture(page, `chefe-${floor}-mapa`);
      await checkPlayerMapMatches(browser, map, `Mapa do ${floor}`);
      await closeMap();
    }

    // Poderes do Namasqall em cada pressão
    for (let pressure = 0; pressure <= 4; pressure += 1) {
      const { name } = PRESSURE_LEVELS[pressure];
      await loadDay(page, createWaterSession("qa-etapa-3d", 50, pressure));
      const listed = await boss.locator(".planes-boss-powers-list li").allTextContents();
      check(JSON.stringify(listed) === JSON.stringify(WATER_BOSS_POWERS.slice(0, pressure)), `Cartão do 50 em ${name}: ${listed}`);
      await start(boss);
      const sheet = await combat.locator(".encounter-detail-card").first().innerText();
      check(sheet.includes(pressure >= 2 ? "cone de 18m" : "cone de 12m"), `Ficha do 50 em ${name}: cone do Maremoto`);
      check(/vulnerabilidade a fogo/i.test(sheet.replace(/Ele perde a vulnerabilidade a fogo/g, "")) === pressure < 3, `Ficha do 50 em ${name}: vulnerabilidade a fogo`);
    }

    // Kraken: os tentáculos têm PV próprios, e o dano fica depois de uma derrota
    await loadDay(page, createWaterSession("qa-etapa-3d", 45, 0));
    await start(boss);
    const units = combat.locator(".creature-health-unit");
    const texts = await units.allInnerTexts();
    check(texts.length === 4 && texts[0].includes("655") && texts.slice(1).every((text) => text.includes("65")), `PV do 45: kraken e três tentáculos (${texts})`);
    await combat.locator(".planes-notices-toggle").click();
    await units.nth(3).scrollIntoViewIfNeeded();
    check(await units.nth(3).isVisible(), "O terceiro tentáculo aparece na lista de PV");
    await capture(page, "chefe-45-tentaculos");
    for (const width of [390, 1138]) {
      await page.setViewportSize(VIEWPORTS.find((viewport) => viewport.width === width));
      check(await combat.evaluate((el) => el.scrollWidth <= el.clientWidth), `Janela do 45 em ${width}: sem rolagem horizontal`);
    }
  } finally {
    await context.close();
  }
}

// Salão com planos já vencidos. `loadHall` importa a sessão e espera o salão.
export async function checkDoneDoors(browser, { check, openFreshContext, loadHall, capture }) {
  const { context, page } = await openFreshContext(browser);
  const hallText = page.locator(".planes-hall-floor");
  const doneHint = page.locator(".planes-hall-done");
  const go = page.locator(".planes-hall-go");
  const hall = (floor, donePlanes) => {
    const state = createPlanesState();
    state.initialize({ seed: "qa-portas", partySize: 6 });
    state.initialize({}, { ...state.exportSessionState(), floor, donePlanes });
    return state;
  };
  try {
    page.on("dialog", (dialog) => dialog.accept());
    await loadHall(page, hall(31, []));
    check(await doneHint.count() === 0, "Salão do 31 não fala de planos vencidos");

    await loadHall(page, hall(36, ["agua"]));
    check(await doneHint.innerText() === "Já vencidos: Plano da Água.", "Salão do 36 lista a Água");
    await page.getByRole("button", { name: "Porta do Plano da Água, já vencido", exact: true }).click();
    check(await go.isDisabled() && await go.innerText() === "Já vencido nesta expedição", "A porta da Água não abre de novo");
    check(await page.locator(".planes-hall-spent").count() === 1 && await page.locator(".planes-hall-open.is-open").count() === 0, "A porta da Água aparece apagada e fechada");
    check(await hallText.getByRole("button", { name: "Voltar", exact: true }).isVisible(), "A porta vencida tem o botão Voltar");
    await capture(page, "porta-vencida");
    await page.locator('[data-door="fogo"]').click();
    check(await page.locator(".planes-hall-open.is-open").count() === 1, "A porta do Fogo abre");
    check(await hallText.getByRole("button", { name: "Fechar a porta", exact: true }).isVisible(), "A porta aberta tem o botão Fechar a porta");
    check(await go.isEnabled() && await go.innerText() === "Atravessar: andar 36", "A porta do Fogo continua aberta");

    await loadHall(page, hall(41, ["agua", "fogo"]));
    check(await hallText.getByRole("button", { name: "Encerrar expedição", exact: true }).isEnabled(), "Sem porta para abrir, dá para encerrar a expedição");
    for (const viewport of VIEWPORTS) {
      await page.setViewportSize(viewport);
      const fits = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
      check(fits && await doneHint.isVisible(), `Salão com dois planos vencidos cabe em ${viewport.width}×${viewport.height}`);
    }
    await page.setViewportSize(VIEWPORTS[0]);
    await capture(page, "salao-dois-vencidos");
  } finally {
    await context.close();
  }
}
