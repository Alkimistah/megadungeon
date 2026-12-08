import { PRESSURE_LEVELS } from "../src/planes/planesContent.js";
import { createPlanesState } from "../src/planes/planesState.js";
import { EARTH_BOSS_POWERS } from "../src/planes/earthBoss.js";
import { earthPlane } from "../src/planes/earthPlane.js";
import { EMBLEM_PATHS } from "../src/tacticalEnemyArt.js";

const VIEWPORTS = [
  { width: 1138, height: 712 },
  { width: 1920, height: 945 },
  { width: 1138, height: 640 },
  { width: 712, height: 1138 },
  { width: 390, height: 844 }
];
const BOSSES = {
  35: { map: "Salão das estátuas", emblem: "olho" },
  40: { map: "Sala do trono partido", emblem: "gemeos" },
  45: { map: "Galeria do obelisco", emblem: "obelisco" },
  50: { map: "Ninho do verme", emblem: "fenda" }
};

function createEarthSession(seed, floor, pressure = 0) {
  const state = createPlanesState();
  state.initialize({ seed, partySize: 6 });
  state.initialize({}, { ...state.exportSessionState(), floor });
  if (!state.enterPlane("terra")) throw new Error(`A sessão de QA não entrou no andar ${floor} da Terra.`);
  state.initialize({}, { ...state.exportSessionState(), pressure });
  return state;
}

// Andar com um fenômeno pedido e um combate aberto. Para o Desabamento, o combate é o atingido.
function findCombat(floor, phenomenonId) {
  for (let i = 0; i < 400; i += 1) {
    const state = createEarthSession(`qa-terra-${phenomenonId}-${i}`, floor, 4);
    state.endDay();
    const snapshot = state.getSnapshot();
    if (!snapshot.phenomena.some(({ id }) => id === phenomenonId)) continue;
    const ev = snapshot.events.find(({ river, kind }) => kind === "combat" && (phenomenonId !== earthPlane.crossing.id || river));
    if (ev) return { state, ev };
  }
  throw new Error(`Nenhuma sessão de QA com ${phenomenonId} num combate.`);
}

export async function checkEarthFloors(browser, { check, openFreshContext, loadDay, checkPlayerMapMatches, capture }) {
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
      await loadDay(page, createEarthSession("qa-terra", floor, 4));
      const title = (await page.locator("#floorRangeTitle").textContent()).trim();
      check(title === `Plano da Terra · Andar ${floor}`, `Terra ${floor}: título (${title})`);
      for (const viewport of VIEWPORTS) {
        await page.setViewportSize(viewport);
        const cut = await page.locator(".planes-event").evaluateAll((cards) =>
          cards.filter((card) => card.scrollHeight > card.clientHeight || card.scrollWidth > card.clientWidth).length);
        const sideways = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
        check(cut === 0 && !sideways, `Terra ${floor}, ${viewport.width}×${viewport.height}: ${cut} cartões cortados, rolagem lateral ${sideways}`);
      }
      await page.setViewportSize(VIEWPORTS[0]);
      await capture(page, `terra-andar-${floor}`);
    }

    // Combate com o Desabamento: aviso, escombros e link dos jogadores
    {
      const { state, ev } = findCombat(33, "desabamento");
      await loadDay(page, state);
      await start(cardOf(ev));
      check(await combat.getByText(earthPlane.crossing.combatText, { exact: true }).isVisible(), "Combate com o Desabamento mostra o aviso");
      await openMap();
      check(await map.getAttribute("data-map-theme") === "terra" && await map.locator(".tactical-cell.is-rubble").count() > 0,
        `${ev.title}: mapa da Terra com escombros`);
      await capture(page, "terra-desabamento-mapa");
      await checkPlayerMapMatches(browser, map, `${ev.title} com Desabamento`);
      await closeMap();
    }

    // Primeiro combate com a Areia movediça: o mestre vê, os jogadores não
    {
      const { state, ev } = findCombat(42, "areia");
      await loadDay(page, state);
      await start(cardOf(ev));
      const sandText = state.getSnapshot().phenomena.find(({ id }) => id === "areia").combatText;
      check(await combat.getByText(sandText, { exact: true }).isVisible(), "Primeiro combate mostra a regra da Areia movediça");
      await openMap();
      // A legenda também desenha uma amostra da areia: conta só o que está no tabuleiro.
      const sand = await map.locator(".tactical-feature-sprite.is-quicksand").evaluateAll((els) => els.filter((el) => !el.closest(".tactical-legend")).length);
      check(sand === 32, `${ev.title}: o mestre vê as duas áreas de areia (${sand} quadrados)`);
      check(await map.locator(".tactical-legend").getByText("Areia movediça", { exact: true }).isVisible(), `${ev.title}: legenda do mestre com Areia movediça`);
      await capture(page, "terra-areia-mestre");

      await map.getByRole("button", { name: "Exportar para os jogadores" }).click();
      const linkDialog = page.locator(".tactical-share-dialog[open][data-player-link]");
      const link = await linkDialog.getAttribute("data-player-link");
      await page.keyboard.press("Escape");
      await linkDialog.waitFor({ state: "detached" });
      const player = await openFreshContext(browser);
      try {
        await player.page.setViewportSize({ width: 390, height: 844 });
        await player.page.goto(link);
        const playerMap = player.page.locator(".tactical-map-fullscreen[open]");
        await playerMap.waitFor();
        check(await playerMap.getAttribute("data-map-theme") === "terra", "Link dos jogadores com o tema da Terra");
        check(await playerMap.locator(".tactical-feature-sprite.is-quicksand").count() === 0, "Link dos jogadores sem a areia");
        check(!/Areia movediça/.test(await playerMap.innerText()), "Link dos jogadores não fala da areia");
        check(await player.page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), "Link dos jogadores sem rolagem lateral em 390×844");
        await capture(player.page, "terra-areia-jogadores");
      } finally {
        await player.context.close();
      }
      await closeMap();
    }

    // Os quatro chefes
    for (const [key, expected] of Object.entries(BOSSES)) {
      const floor = Number(key);
      const data = earthPlane.bosses[floor];
      await loadDay(page, createEarthSession("qa-terra", floor, 4));
      const card = await boss.innerText();
      check([data.title, `ND ${data.challenge}`, data.narration].every((text) => card.includes(text)), `Cartão do ${floor}: título, ND e narração (${card})`);
      await capture(page, `terra-chefe-${floor}-cartao`);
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
      await capture(page, `terra-chefe-${floor}-mapa`);
      await checkPlayerMapMatches(browser, map, `Mapa do ${floor}`);
      await closeMap();
    }

    // Poderes do Verme da Rocha em cada pressão
    for (let pressure = 0; pressure <= 4; pressure += 1) {
      const { name } = PRESSURE_LEVELS[pressure];
      await loadDay(page, createEarthSession("qa-terra", 50, pressure));
      const listed = await boss.locator(".planes-boss-powers-list li").allTextContents();
      check(JSON.stringify(listed) === JSON.stringify(EARTH_BOSS_POWERS.slice(0, pressure)), `Cartão do 50 em ${name}: ${listed}`);
      await start(boss);
      const sheet = await combat.locator(".encounter-detail-card").first().innerText();
      check(sheet.includes(pressure >= 2 ? "cone de 18m" : "cone de 12m"), `Ficha do 50 em ${name}: cone do Sopro Corrosivo`);
      check(/vulnerabilidade a eletricidade/i.test(sheet.replace(/Ele perde a vulnerabilidade a eletricidade/g, "")) === pressure < 3, `Ficha do 50 em ${name}: vulnerabilidade a eletricidade`);
    }
  } finally {
    await context.close();
  }
}
