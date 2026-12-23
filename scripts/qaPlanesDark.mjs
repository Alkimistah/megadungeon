import { PRESSURE_LEVELS } from "../src/planes/planesContent.js";
import { createPlanesState } from "../src/planes/planesState.js";
import { DARK_BOSS_POWERS } from "../src/planes/darkBoss.js";
import { darkPlane } from "../src/planes/darkPlane.js";
import { EMBLEM_PATHS } from "../src/tacticalEnemyArt.js";
import { PLAYER_SIGHT } from "../src/tacticalSight.js";

const VIEWPORTS = [
  { width: 1138, height: 712 },
  { width: 1920, height: 945 },
  { width: 1138, height: 640 },
  { width: 712, height: 1138 },
  { width: 390, height: 844 }
];
const BOSSES = {
  35: { map: "Covil das vozes", emblem: "aranha" },
  40: { map: "Poço das duas luas", emblem: "serpente" },
  45: { map: "Salão do olho", emblem: "pedunculo" },
  50: { map: "Mesa do contrato", emblem: "pena" }
};
const SIGHT = PLAYER_SIGHT.trevas;

function createDarkSession(seed, floor, pressure = 0) {
  const state = createPlanesState();
  state.initialize({ seed, partySize: 6 });
  state.initialize({}, { ...state.exportSessionState(), floor });
  if (!state.enterPlane("trevas")) throw new Error(`A sessão de QA não entrou no andar ${floor} das Trevas.`);
  state.initialize({}, { ...state.exportSessionState(), pressure });
  return state;
}

// Andar com um fenômeno pedido e um combate aberto. Para a Escuridão faminta, o combate é o atingido.
function findCombat(floor, phenomenonId) {
  for (let i = 0; i < 400; i += 1) {
    const state = createDarkSession(`qa-trevas-${phenomenonId}-${i}`, floor, 4);
    state.endDay();
    const snapshot = state.getSnapshot();
    if (!snapshot.phenomena.some(({ id }) => id === phenomenonId)) continue;
    const ev = snapshot.events.find(({ river, kind }) => kind === "combat" && (phenomenonId !== darkPlane.crossing.id || river));
    if (ev) return { state, ev };
  }
  throw new Error(`Nenhuma sessão de QA com ${phenomenonId} num combate.`);
}

export async function checkDarkFloors(browser, { check, openFreshContext, loadDay, capture }) {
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
  // Na tela dos jogadores, só aparece o que está a até 3 m do grupo.
  const checkPlayerSight = async (label, { name, move = false } = {}) => {
    const foes = await map.locator(".tactical-piece[data-side=enemy]").count();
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
      const readSight = () => playerMap.locator(".tactical-grid").evaluate((grid, sight) => {
        const width = Number(grid.style.getPropertyValue("--tactical-width"));
        const box = (el) => ["--piece-x", "--piece-y", "--piece-width", "--piece-height"].map((key) => Number(el.style.getPropertyValue(key)));
        const allies = [...grid.querySelectorAll('.tactical-piece[data-side="ally"]')].map(box);
        const far = (x, y) => allies.every(([ax, ay, aw, ah]) => Math.max(0, ax - x, x - ax - aw + 1) + Math.max(0, ay - y, y - ay - ah + 1) > sight);
        const lit = [...grid.querySelectorAll(".tactical-fog-cell")].flatMap((cell, index) => cell.hidden ? [[index % width, Math.floor(index / width)]] : []);
        return { lit: lit.length, wrong: lit.filter(([x, y]) => far(x, y)).length, foes: grid.querySelectorAll('.tactical-piece[data-side="enemy"]').length };
      }, SIGHT);
      const before = await readSight();
      check(before.lit > 0 && before.wrong === 0, `${label}: os jogadores só veem até 3 m (${JSON.stringify(before)})`);
      check(before.foes < foes, `${label}: inimigo longe não aparece aos jogadores (${before.foes} de ${foes})`);
      const text = await playerMap.innerText();
      check(!/Para o mestre|Teias de trevas|Teia de trevas/.test(text), `${label}: sem os textos do mestre`);
      if (name) await capture(player.page, name);
      if (move) {
        // Um passo do grupo muda o que se vê.
        const key = await map.locator('.tactical-piece[data-side="ally"]').first().evaluate((el) =>
          Number(el.style.getPropertyValue("--piece-x")) < Number(el.closest(".tactical-grid").style.getPropertyValue("--tactical-width")) / 2 ? "ArrowRight" : "ArrowLeft");
        for (const ally of await playerMap.locator('.tactical-piece[data-side="ally"]').all()) {
          await ally.focus();
          for (let i = 0; i < 4; i += 1) await player.page.keyboard.press(key);
        }
        const after = await readSight();
        check(after.wrong === 0 && after.lit > 0, `${label}: a escuridão acompanha o grupo (${JSON.stringify(after)})`);
        check(await playerMap.locator(".tactical-fog-cell.is-explored").count() > 0, `${label}: o terreno já visto fica apagado`);
        if (name) await capture(player.page, `${name}-depois`);
      }
    } finally {
      await player.context.close();
    }
  };
  const cardOf = (ev) => page.locator(".planes-event").filter({ has: page.locator(`[data-event-hit="${ev.id}"]`) });

  try {
    page.on("dialog", (dialog) => dialog.accept());

    // Andares cheios, sem cartão cortado
    for (const floor of [31, 34, 44, 49]) {
      await loadDay(page, createDarkSession("qa-trevas", floor, 4));
      const title = (await page.locator("#floorRangeTitle").textContent()).trim();
      check(title === `Plano das Trevas · Andar ${floor}`, `Trevas ${floor}: título (${title})`);
      for (const viewport of VIEWPORTS) {
        await page.setViewportSize(viewport);
        const cut = await page.locator(".planes-event").evaluateAll((cards) =>
          cards.filter((card) => card.scrollHeight > card.clientHeight || card.scrollWidth > card.clientWidth).length);
        const sideways = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
        check(cut === 0 && !sideways, `Trevas ${floor}, ${viewport.width}×${viewport.height}: ${cut} cartões cortados, rolagem lateral ${sideways}`);
      }
      await page.setViewportSize(VIEWPORTS[0]);
      await capture(page, `trevas-andar-${floor}`);
    }

    // Combate com a Escuridão faminta: aviso, texto no mapa e luzes apagadas
    {
      const { state, ev } = findCombat(33, "faminta");
      await loadDay(page, state);
      await start(cardOf(ev));
      check(await combat.getByText(darkPlane.crossing.combatText, { exact: true }).isVisible(), "Combate com a Escuridão faminta mostra o aviso");
      await openMap();
      check(await map.getAttribute("data-map-theme") === "trevas", `${ev.title}: mapa das Trevas`);
      check(/Todos ficam cegos até o fim do combate/.test(await map.locator(".tactical-environment-panel").innerText()), `${ev.title}: o painel diz que todos ficam cegos`);
      check(await map.locator(".tactical-grid .is-dim-light").count() === 0, `${ev.title}: nenhuma luz acesa`);
      await capture(page, "trevas-faminta-mapa");
      await closeMap();
    }

    // Primeiro combate com as Mãos no escuro e com as Sombras soltas: a regra aparece na janela
    for (const id of ["maos", "sombras"]) {
      const { state, ev } = findCombat(42, id);
      await loadDay(page, state);
      await start(cardOf(ev));
      const { name, combatText } = state.getSnapshot().phenomena.find((phenomenon) => phenomenon.id === id);
      check(await combat.getByText(combatText, { exact: true }).isVisible(), `Primeiro combate mostra a regra: ${name}`);
      await capture(page, `trevas-${id}-janela`);
      await openMap();
      check(await map.locator(".tactical-fog-cell").count() === 0, `${ev.title}: o mestre vê o mapa inteiro`);
      await checkPlayerSight(ev.title, { name: `trevas-${id}-jogadores`, move: true });
      await closeMap();
    }

    // Os quatro chefes
    for (const [key, expected] of Object.entries(BOSSES)) {
      const floor = Number(key);
      const data = darkPlane.bosses[floor];
      await loadDay(page, createDarkSession("qa-trevas", floor, 4));
      const card = await boss.innerText();
      check([data.title, `ND ${data.challenge}`, data.narration].every((text) => card.includes(text)), `Cartão do ${floor}: título, ND e narração (${card})`);
      await capture(page, `trevas-chefe-${floor}-cartao`);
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
      await capture(page, `trevas-chefe-${floor}-mapa`);
      if (floor === 35) check(await map.locator(".tactical-grid .is-shadow-web").count() === 36, "Mapa do 35: o mestre vê as nove teias");
      await checkPlayerSight(`Mapa do ${floor}`, { name: `trevas-chefe-${floor}-jogadores` });
      await closeMap();
    }

    // Poderes do Dabbus em cada pressão
    for (let pressure = 0; pressure <= 4; pressure += 1) {
      const { name } = PRESSURE_LEVELS[pressure];
      await loadDay(page, createDarkSession("qa-trevas", 50, pressure));
      const listed = await boss.locator(".planes-boss-powers-list li").allTextContents();
      check(JSON.stringify(listed) === JSON.stringify(DARK_BOSS_POWERS.slice(0, pressure)), `Cartão do 50 em ${name}: ${listed}`);
      await start(boss);
      const sheet = await combat.locator(".encounter-detail-card").first().innerText();
      check(sheet.includes(`mais ${pressure >= 2 ? 6 : 2}d8 trevas`), `Ficha do 50 em ${name}: dano das pancadas`);
      check(sheet.includes("Já está ativa no começo da luta") === pressure >= 3, `Ficha do 50 em ${name}: Velocidade`);
    }
  } finally {
    await context.close();
  }
}
