import { PRESSURE_LEVELS } from "../src/planes/planesContent.js";
import { createPlanesState } from "../src/planes/planesState.js";
import { LIGHT_BOSS_POWERS } from "../src/planes/lightBoss.js";
import { LIGHT_PLACE_NAMES } from "../src/planes/lightMaps.js";
import { lightPlane } from "../src/planes/lightPlane.js";
import { EMBLEM_PATHS } from "../src/tacticalEnemyArt.js";

const VIEWPORTS = [
  { width: 1138, height: 712 },
  { width: 1920, height: 945 },
  { width: 1138, height: 640 },
  { width: 712, height: 1138 },
  { width: 390, height: 844 }
];
const BOSSES = {
  35: { map: "O tribunal", emblem: "balanca" },
  40: { map: "Pasto das estrelas", emblem: "touro" },
  45: { map: "Oficina do oleiro", emblem: "vaso" },
  50: { map: "Campo de honra", emblem: "cavaleiro" }
};
// Textos da tela do andar que precisam ser lidos sobre o fundo claro, com contraste mínimo de 4,5.
const TEXTS = ["#floorRangeTitle", ".planes-header-progress", ".planes-event h3", ".planes-event p", ".planes-box h2", ".planes-press p", ".planes-press strong"];
const COMBAT_TEXTS = [".planes-combat-dialog .encounter-budget", ".planes-combat-dialog .encounter-detail-card p", ".planes-combat-dialog .encounter-detail-card strong"];

function createLightSession(seed, floor, pressure = 0) {
  const state = createPlanesState();
  state.initialize({ seed, partySize: 6 });
  state.initialize({}, { ...state.exportSessionState(), floor });
  if (!state.enterPlane("luz")) throw new Error(`A sessão de QA não entrou no andar ${floor} da Luz.`);
  state.initialize({}, { ...state.exportSessionState(), pressure });
  return state;
}

// Andar com um combate aberto que serve: com o fenômeno pedido ou no lugar pedido.
function findCombat(floor, { phenomenonId, place }) {
  for (let i = 0; i < 400; i += 1) {
    const state = createLightSession(`qa-luz-${phenomenonId ?? place}-${i}`, floor, 4);
    state.endDay();
    const snapshot = state.getSnapshot();
    if (phenomenonId && !snapshot.phenomena.some(({ id }) => id === phenomenonId)) continue;
    const ev = snapshot.events.find(({ river, kind, title }) => kind === "combat"
      && (phenomenonId !== lightPlane.crossing.id || river)
      && (!place || (title === place && !river)));
    if (ev) return { state, ev };
  }
  throw new Error(`Nenhuma sessão de QA com ${phenomenonId ?? place} num combate.`);
}

function readContrast(selector) {
  const element = [...document.querySelectorAll(selector)].find((el) => el.checkVisibility() && el.textContent.trim());
  if (!element) return null;
  const canvas = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
  const rgb = (color) => {
    canvas.clearRect(0, 0, 1, 1);
    canvas.fillStyle = color;
    canvas.fillRect(0, 0, 1, 1);
    const [r, g, b, a] = canvas.getImageData(0, 0, 1, 1).data;
    return { r, g, b, a: a / 255 };
  };
  const luminance = ({ r, g, b }) => {
    const [x, y, z] = [r, g, b].map((v) => v / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    return 0.2126 * x + 0.7152 * y + 0.0722 * z;
  };
  let back = null;
  for (let el = element; el && !back; el = el.parentElement) {
    const color = rgb(getComputedStyle(el).backgroundColor);
    if (color.a > 0.5) back = color;
  }
  const [a, b] = [luminance(rgb(getComputedStyle(element).color)), luminance(back ?? { r: 255, g: 255, b: 255 })].sort((x, y) => y - x);
  return Math.round((a + 0.05) / (b + 0.05) * 10) / 10;
}

export async function checkLightFloors(browser, { check, openFreshContext, loadDay, checkPlayerMapMatches, capture }) {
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
  // Na tela dos jogadores, nada pode dizer quais inimigos são falsos.
  const checkPlayerMirage = async (label, total) => {
    await map.getByRole("button", { name: "Exportar para os jogadores" }).click();
    const linkDialog = page.locator(".tactical-share-dialog[open][data-player-link]");
    const link = await linkDialog.getAttribute("data-player-link");
    await page.keyboard.press("Escape");
    await linkDialog.waitFor({ state: "detached" });
    const player = await openFreshContext(browser);
    try {
      await player.page.goto(link);
      const playerMap = player.page.locator(".tactical-map-fullscreen[open]");
      await playerMap.waitFor();
      const foes = playerMap.locator('.tactical-piece[data-side="enemy"]');
      check(await foes.count() === total, `${label}: os jogadores veem ${total} inimigos (${await foes.count()})`);
      const html = await playerMap.innerHTML();
      check(!/Miragem de|mirage:|Para o mestre|Reflexos/.test(html), `${label}: nada mostra quais são falsos`);
      await capture(player.page, "luz-miragem-jogadores");
    } finally {
      await player.context.close();
    }
  };

  try {
    page.on("dialog", (dialog) => dialog.accept());

    // Andares cheios, sem cartão cortado e com texto legível no fundo claro
    for (const floor of [31, 34, 44, 49]) {
      await loadDay(page, createLightSession("qa-luz", floor, 4));
      const title = (await page.locator("#floorRangeTitle").textContent()).trim();
      check(title === `Plano da Luz · Andar ${floor}`, `Luz ${floor}: título (${title})`);
      for (const viewport of VIEWPORTS) {
        await page.setViewportSize(viewport);
        const cut = await page.locator(".planes-event").evaluateAll((cards) =>
          cards.filter((card) => card.scrollHeight > card.clientHeight || card.scrollWidth > card.clientWidth).length);
        const sideways = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
        check(cut === 0 && !sideways, `Luz ${floor}, ${viewport.width}×${viewport.height}: ${cut} cartões cortados, rolagem lateral ${sideways}`);
      }
      await page.setViewportSize(VIEWPORTS[0]);
      for (const selector of TEXTS) {
        const contrast = await page.evaluate(readContrast, selector);
        check(contrast === null || contrast >= 4.5, `Luz ${floor}: contraste de ${selector} (${contrast})`);
      }
      await capture(page, `luz-andar-${floor}`);
    }

    // Combate com a Miragem: aviso, duas peças falsas para o mestre e nenhuma pista para os jogadores
    {
      const { state, ev } = findCombat(33, { phenomenonId: "miragem" });
      await loadDay(page, state);
      await start(cardOf(ev));
      check(await combat.getByText(lightPlane.crossing.combatText, { exact: true }).isVisible(), "Combate com a Miragem mostra o aviso");
      await openMap();
      const real = await map.locator('.tactical-piece[data-piece-id^="creature:"]').count();
      const fake = await map.locator('.tactical-piece[data-piece-id^="mirage:"]').count();
      check(fake === 2, `${ev.title}: duas peças falsas (${fake})`);
      check(/Dois dos inimigos são reflexos/.test(await map.locator(".tactical-environment-panel").innerText()), `${ev.title}: o painel explica a Miragem`);
      await capture(page, "luz-miragem-mapa");
      await checkPlayerMirage(`${ev.title} com Miragem`, real + fake);
      await closeMap();
    }

    // Primeiro combate com os Feixes de luz e com a Luz que restaura: a regra aparece na janela
    for (const id of ["feixes", "restaura"]) {
      const { state, ev } = findCombat(42, { phenomenonId: id });
      await loadDay(page, state);
      await start(cardOf(ev));
      const { name, combatText } = state.getSnapshot().phenomena.find((phenomenon) => phenomenon.id === id);
      check(await combat.getByText(combatText, { exact: true }).isVisible(), `Primeiro combate mostra a regra: ${name}`);
      for (const selector of COMBAT_TEXTS) {
        const contrast = await page.evaluate(readContrast, selector);
        check(contrast !== null && contrast >= 4.5, `Janela com ${name}: contraste de ${selector} (${contrast})`);
      }
      await capture(page, `luz-${id}-janela`);
    }

    // Os seis lugares
    for (const place of LIGHT_PLACE_NAMES) {
      const { state, ev } = findCombat(33, { place });
      await loadDay(page, state);
      await start(cardOf(ev));
      await openMap();
      check(await map.getAttribute("data-map-theme") === "luz", `${place}: mapa da Luz`);
      check(await map.locator(".tactical-grid .is-light-beam").count() > 0, `${place}: os feixes aparecem`);
      await capture(page, `luz-mapa-${LIGHT_PLACE_NAMES.indexOf(place) + 1}`);
      await checkPlayerMapMatches(browser, map, place);
      await closeMap();
    }

    // Os quatro chefes
    for (const [key, expected] of Object.entries(BOSSES)) {
      const floor = Number(key);
      const data = lightPlane.bosses[floor];
      await loadDay(page, createLightSession("qa-luz", floor, 4));
      const card = await boss.innerText();
      check([data.title, `ND ${data.challenge}`, data.narration].every((text) => card.includes(text)), `Cartão do ${floor}: título, ND e narração (${card})`);
      await capture(page, `luz-chefe-${floor}-cartao`);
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
      await capture(page, `luz-chefe-${floor}-mapa`);
      await checkPlayerMapMatches(browser, map, `Mapa do ${floor}`);
      await closeMap();
    }

    // Poderes do Muhir em cada pressão
    for (let pressure = 0; pressure <= 4; pressure += 1) {
      const { name } = PRESSURE_LEVELS[pressure];
      await loadDay(page, createLightSession("qa-luz", 50, pressure));
      const listed = await boss.locator(".planes-boss-powers-list li").allTextContents();
      check(JSON.stringify(listed) === JSON.stringify(LIGHT_BOSS_POWERS.slice(0, pressure)), `Cartão do 50 em ${name}: ${listed}`);
      await start(boss);
      const sheet = await combat.locator(".encounter-detail-card").first().innerText();
      check(sheet.includes(`${pressure >= 2 ? 14 : 10}d6 pontos de dano de eletricidade`), `Ficha do 50 em ${name}: dano do Golpe Pessoal`);
      check(sheet.includes("redução de dano 10, vulnerabilidade a trevas") === pressure < 3, `Ficha do 50 em ${name}: vulnerabilidade a trevas`);
    }
  } finally {
    await context.close();
  }
}
