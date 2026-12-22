import { PRESSURE_LEVELS } from "../src/planes/planesContent.js";
import { createPlanesState } from "../src/planes/planesState.js";
import { AIR_BOSS_POWERS } from "../src/planes/airBoss.js";
import { airPlane } from "../src/planes/airPlane.js";
import { EMBLEM_PATHS } from "../src/tacticalEnemyArt.js";

const VIEWPORTS = [
  { width: 1138, height: 712 },
  { width: 1920, height: 945 },
  { width: 1138, height: 640 },
  { width: 712, height: 1138 },
  { width: 390, height: 844 }
];
const BOSSES = {
  35: { map: "Ninho da roca", emblem: "ave" },
  40: { map: "Trono dos grifos", emblem: "grifo" },
  45: { map: "Arena do duelo", emblem: "duelo" },
  50: { map: "Coluna do céu", emblem: "tornado" }
};

function createAirSession(seed, floor, pressure = 0) {
  const state = createPlanesState();
  state.initialize({ seed, partySize: 6 });
  state.initialize({}, { ...state.exportSessionState(), floor });
  if (!state.enterPlane("ar")) throw new Error(`A sessão de QA não entrou no andar ${floor} do Ar.`);
  state.initialize({}, { ...state.exportSessionState(), pressure });
  return state;
}

// Andar com um fenômeno pedido e um combate aberto. Para o Vendaval, o combate é o atingido.
function findCombat(floor, phenomenonId) {
  for (let i = 0; i < 400; i += 1) {
    const state = createAirSession(`qa-ar-${phenomenonId}-${i}`, floor, 4);
    state.endDay();
    const snapshot = state.getSnapshot();
    if (!snapshot.phenomena.some(({ id }) => id === phenomenonId)) continue;
    const ev = snapshot.events.find(({ river, kind }) => kind === "combat" && (phenomenonId !== airPlane.crossing.id || river));
    if (ev) return { state, ev };
  }
  throw new Error(`Nenhuma sessão de QA com ${phenomenonId} num combate.`);
}

export async function checkAirFloors(browser, { check, openFreshContext, loadDay, checkPlayerMapMatches, capture }) {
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
  const cardOf = (ev) => page.locator(".planes-event").filter({ has: page.locator(`[data-event-hit="${ev.id}"]`) });

  try {
    page.on("dialog", (dialog) => dialog.accept());

    // Andares cheios, sem cartão cortado
    for (const floor of [31, 34, 44, 49]) {
      await loadDay(page, createAirSession("qa-ar", floor, 4));
      const title = (await page.locator("#floorRangeTitle").textContent()).trim();
      check(title === `Plano do Ar · Andar ${floor}`, `Ar ${floor}: título (${title})`);
      for (const viewport of VIEWPORTS) {
        await page.setViewportSize(viewport);
        const cut = await page.locator(".planes-event").evaluateAll((cards) =>
          cards.filter((card) => card.scrollHeight > card.clientHeight || card.scrollWidth > card.clientWidth).length);
        const sideways = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
        check(cut === 0 && !sideways, `Ar ${floor}, ${viewport.width}×${viewport.height}: ${cut} cartões cortados, rolagem lateral ${sideways}`);
      }
      await page.setViewportSize(VIEWPORTS[0]);
      await capture(page, `ar-andar-${floor}`);
    }

    // Combate com o Vendaval: aviso, direção no mapa e link dos jogadores
    {
      const { state, ev } = findCombat(33, "vendaval");
      await loadDay(page, state);
      await start(cardOf(ev));
      check(await combat.getByText(airPlane.crossing.combatText, { exact: true }).isVisible(), "Combate com o Vendaval mostra o aviso");
      await openMap();
      const flow = await map.getAttribute("data-map-flow");
      check(await map.getAttribute("data-map-theme") === "ar" && ["left", "right", "up", "down"].includes(flow), `${ev.title}: mapa do Ar com a direção do vento (${flow})`);
      check(/O vento sopra d/.test(await map.locator(".tactical-environment-panel").innerText()), `${ev.title}: o painel diz a direção do vento`);
      await capture(page, "ar-vendaval-mapa");
      await checkPlayerMapMatches(browser, map, `${ev.title} com Vendaval`);
      await closeMap();
    }

    // Primeiro combate com o Raio em cadeia e com a Nuvem baixa: a regra aparece na janela
    for (const id of ["cadeia", "nuvem"]) {
      const { state, ev } = findCombat(42, id);
      await loadDay(page, state);
      await start(cardOf(ev));
      const { name, combatText } = state.getSnapshot().phenomena.find((phenomenon) => phenomenon.id === id);
      check(await combat.getByText(combatText, { exact: true }).isVisible(), `Primeiro combate mostra a regra: ${name}`);
      await capture(page, `ar-${id}-janela`);
    }

    // Os quatro chefes
    for (const [key, expected] of Object.entries(BOSSES)) {
      const floor = Number(key);
      const data = airPlane.bosses[floor];
      await loadDay(page, createAirSession("qa-ar", floor, 4));
      const card = await boss.innerText();
      check([data.title, `ND ${data.challenge}`, data.narration].every((text) => card.includes(text)), `Cartão do ${floor}: título, ND e narração (${card})`);
      await capture(page, `ar-chefe-${floor}-cartao`);
      await start(boss);
      const budget = await combat.locator(".encounter-budget").innerText();
      check(budget === `ND do combate: ${data.challenge}`, `Janela do ${floor}: ND ${data.challenge} (${budget})`);
      check(await combat.evaluate((el) => el.scrollWidth <= el.clientWidth), `Janela do ${floor}: sem rolagem horizontal`);
      await openMap();
      const name = await map.locator(".tactical-environment-panel li strong").first().textContent();
      check(name === expected.map, `Mapa do ${floor}: ${expected.map} (achou ${name})`);
      const emblem = await map.locator(".tactical-piece.is-boss svg path").nth(1).getAttribute("d");
      check(emblem === EMBLEM_PATHS[expected.emblem], `Mapa do ${floor}: emblema ${expected.emblem}`);
      const foes = await map.locator('.tactical-piece[data-piece-id^="creature:"]').count();
      check(foes === (floor === 50 ? 3 : 1), `Mapa do ${floor}: ${foes} inimigos`);
      await capture(page, `ar-chefe-${floor}-mapa`);
      await checkPlayerMapMatches(browser, map, `Mapa do ${floor}`);
      await closeMap();
    }

    // Poderes do Hallus’tir em cada pressão
    for (let pressure = 0; pressure <= 4; pressure += 1) {
      const { name } = PRESSURE_LEVELS[pressure];
      await loadDay(page, createAirSession("qa-ar", 50, pressure));
      const listed = await boss.locator(".planes-boss-powers-list li").allTextContents();
      check(JSON.stringify(listed) === JSON.stringify(AIR_BOSS_POWERS.slice(0, pressure)), `Cartão do 50 em ${name}: ${listed}`);
      await start(boss);
      const sheet = await combat.locator(".encounter-detail-card").first().innerText();
      check(sheet.includes(pressure >= 2 ? "em duas criaturas em alcance médio" : "em uma criatura em alcance médio"), `Ficha do 50 em ${name}: alvos do Relâmpago Selvagem`);
      check(/vulnerabilidade a ácido/i.test(sheet.replace(/Ele perde a vulnerabilidade a ácido/g, "")) === pressure < 3, `Ficha do 50 em ${name}: vulnerabilidade a ácido`);
    }
  } finally {
    await context.close();
  }
}
