import { mkdir } from "node:fs/promises";
import { join } from "node:path";

import { chromium } from "@playwright/test";

import { encodeSessionCode } from "../src/sessionCode.js";
import { decodeSessionCode } from "../src/sessionCode.js";
import { PLANE_DOORS, PRESSURE_LEVELS } from "../src/planes/planesContent.js";
import { BOSS_PRESSURE_POWERS } from "../src/planes/fireBoss.js";
import { createPlanesState } from "../src/planes/planesState.js";
import { createFireTacticalMap, getFireVariation } from "../src/planes/fireMaps.js";
import { getWaterVariation } from "../src/planes/waterMaps.js";
import { forest11to20Profile } from "../src/floorProfiles/forest11to20.js";
import { prepareForestExpedition, serializeForestExpedition } from "../src/forestExpedition.js";
import { getCreatureById } from "../src/creatureCatalog/index.js";
import { checkDoneDoors, checkWaterFloors } from "./qaPlanesWater.mjs";
import { checkAirFloors } from "./qaPlanesAir.mjs";
import { checkDarkFloors } from "./qaPlanesDark.mjs";
import { checkEarthFloors } from "./qaPlanesEarth.mjs";
import { checkLightFloors } from "./qaPlanesLight.mjs";
import { checkEntries } from "./qaPlanesEntries.mjs";
import { checkMissions } from "./qaPlanesMissions.mjs";
import { chooseSessionFile } from "./qaSessionFile.mjs";

const APP_URL = process.env.QA_APP_URL || "http://localhost:5173/megadungeon/";
const PREVIEW_URL = APP_URL.includes("?") ? `${APP_URL}&planos=1` : `${APP_URL}?planos=1`;
const CHROME_PATH = process.env.CHROME_PATH || "/usr/bin/google-chrome";
const VIEWPORT = { width: 1138, height: 712 };
const CAPTURE_PHENOMENA = process.argv.includes("--capturas-etapa-2c");
const PHENOMENA_PREVIEWS = "tmp/previas/planos-etapa-2c";
const CAPTURE_ETAPA_2D = process.argv.includes("--capturas-etapa-2d");
const ETAPA_2D_PREVIEWS = "tmp/previas/planos-etapa-2d";
const CAPTURE_ETAPA_3A = process.argv.includes("--capturas-etapa-3a");
const ETAPA_3A_PREVIEWS = "tmp/previas/planos-etapa-3a";
const CAPTURE_ETAPA_3B = process.argv.includes("--capturas-etapa-3b");
const ETAPA_3B_PREVIEWS = "tmp/previas/planos-etapa-3b";
const CAPTURE_ETAPA_3D = process.argv.includes("--capturas-etapa-3d");
const ETAPA_3D_PREVIEWS = "tmp/previas/planos-etapa-3d";
const CAPTURE_ETAPA_TERRA = process.argv.includes("--capturas-terra");
const ETAPA_TERRA_PREVIEWS = "tmp/previas/planos-terra";
const CAPTURE_ETAPA_AR = process.argv.includes("--capturas-ar");
const ETAPA_AR_PREVIEWS = "tmp/previas/planos-ar";
const CAPTURE_ETAPA_TREVAS = process.argv.includes("--capturas-trevas");
const ETAPA_TREVAS_PREVIEWS = "tmp/previas/planos-trevas";
const CAPTURE_ETAPA_LUZ = process.argv.includes("--capturas-luz");
const ETAPA_LUZ_PREVIEWS = "tmp/previas/planos-luz";
const CAPTURE_MISSOES = process.argv.includes("--capturas-missoes");
const MISSOES_PREVIEWS = "tmp/previas/planos-missoes";
const CAPTURE_ENTRADAS = process.argv.includes("--capturas-entradas");
const ENTRADAS_PREVIEWS = "tmp/previas/planos-entradas";

const failures = [];
const pageErrors = [];
const consoleErrors = [];

function check(condition, message) {
  if (!condition) {
    failures.push(message);
    console.error(`FALHOU: ${message}`);
  }
}

function buildPlanesSessionCode(state) {
  if (!state) {
    state = createPlanesState();
    state.initialize({ seed: "qa-planes-import", partySize: 6 });
  }
  const snapshot = state.getSnapshot();
  return encodeSessionCode({
    v: 1,
    tacticalPartySize: snapshot.characters.length,
    mode: "planes",
    profile: "planes-31-50",
    floor: snapshot.floor,
    mapSeed: snapshot.seed,
    missions: { profileId: "planes-31-50", selected: [], selectionLocked: false, history: [] },
    // Estas sessões já passaram do quadro de missões, que tem o roteiro dele em qaPlanesMissions.mjs.
    planesState: { ...state.exportSessionState(), missions: state.exportSessionState().missions ?? [] }
  });
}

function createFireFloor(seed, floor, partySize) {
  const state = createPlanesState();
  state.initialize({ seed, partySize });
  state.enterPlane("fogo");
  while (state.getSnapshot().floor < floor) {
    const { characters, events } = state.getSnapshot();
    events.forEach(({ id }, index) => {
      state.send([characters[index].id], id);
      state.startEvent(id);
      let event = state.getSnapshot().events.find((entry) => entry.id === id);
      if (event.kind === "suspicious") {
        state.resolveSuspicious(id, true);
        event = state.getSnapshot().events.find((entry) => entry.id === id);
      }
      if (event.status === "done") return;
      if (event.kind === "challenge") {
        for (const row of event.challenge.progress.rows.keys()) state.setChallengeMark(id, row, "success");
        state.finishChallenge(id);
      } else {
        state.resolveCombat(id, true);
      }
    });
    state.endDay();
    if (!state.descend()) throw new Error(`A sessão de QA não conseguiu descer até o andar ${floor}.`);
  }
  return state;
}

function buildForestSessionCode(tacticalPartySize) {
  const seed = "qa-planos-floresta-0";
  const profile = forest11to20Profile;
  const expedition = prepareForestExpedition({ seed, profile, startFloor: 11, missions: [] });
  const [{ floor, depth, baseDc }] = expedition.floors;
  return encodeSessionCode({
    v: 1, tacticalPartySize, mode: "node-map", profile: profile.id, floor, depth, baseDc,
    mapSeed: seed, unknownPaths: false, forestExpedition: serializeForestExpedition(expedition),
    missions: { profileId: profile.id, selected: [], selectionLocked: true, history: [] },
    state: { chosenByLevel: [], completed: [], attempted: [], explored: [], rested: [], elapsedMinutes: 0 }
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

async function openFreshContext(browser, options = {}) {
  const context = await browser.newContext({ viewport: VIEWPORT, serviceWorkers: "block", ...options });
  const page = await context.newPage();
  page.on("pageerror", (error) => pageErrors.push(error.message));
  page.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(msg.text());
  });
  return { context, page };
}

async function importSessionViaFile(page, code) {
  await chooseSessionFile(page, code);
}

async function checkRangeCardSymbols(page) {
  const planesCard = page.locator('[data-range="planes-31-50"]');
  const dungeonCard = page.locator('[data-range="dungeon-1-10"]');
  const start = page.locator("#rangeConfirm");
  const symbols = planesCard.locator("g[data-plane]");
  const symbolColors = () => symbols.evaluateAll((groups) =>
    groups.map((group) => ({ id: group.dataset.plane, color: getComputedStyle(group).color }))
  );
  const startBackground = () => start.evaluate((el) => getComputedStyle(el).backgroundImage);

  await dungeonCard.click();
  check(await symbols.count() === 6, "Cartão dos Planos tem seis símbolos");
  const neutral = await symbolColors();
  check(neutral.length === 6 && neutral.every(({ color }) => color === "rgb(216, 201, 171)"),
    "Símbolos dos Planos ficam neutros sem seleção");

  await planesCard.click();
  const selected = await symbolColors();
  check(selected.length === 6 && PLANE_DOORS.every(({ id, color }, index) => {
    const rgb = color.slice(1).match(/../g).map((channel) => Number.parseInt(channel, 16));
    return selected[index].id === id && selected[index].color === `rgb(${rgb.join(", ")})`;
  }), "Símbolos dos Planos selecionados seguem a ordem e as cores das portas");
  check((await startBackground()).includes("gradient"), "Iniciar usa gradiente com Planos selecionados");

  for (const viewport of [VIEWPORT, { width: 390, height: 844 }]) {
    await page.setViewportSize(viewport);
    const noOverflow = await page.locator("#rangeDialog").evaluate((dialog) =>
      [document.documentElement, dialog].every((el) => el.scrollWidth <= el.clientWidth)
    );
    check(noOverflow, `Tela inicial sem rolagem horizontal em ${viewport.width}×${viewport.height}`);
  }
  await page.setViewportSize(VIEWPORT);
  await dungeonCard.click();
  check(await startBackground() === "none", "Iniciar volta à cor sólida com Masmorra selecionada");
}

const FIRE_MAPS = {
  "Margem do lago de lava": ["Basalto à beira da lava", 30, 20],
  "Escadaria de obsidiana": ["Escadaria de obsidiana", 30, 20],
  "Pátio das cinzas": ["Pátio em ruínas", 26, 18],
  "Ninho na rocha quente": ["Ninho na rocha quente", 26, 18],
  "Corredor de basalto": ["Corredor de basalto", 20, 14],
  "Fornalha vazia": ["Fornalha apagada", 20, 14]
};

function readPiecePositions(map) {
  return map.locator(".tactical-piece[data-piece-id]").evaluateAll((pieces) =>
    pieces.map((piece) => [
      piece.dataset.pieceId,
      piece.style.getPropertyValue("--piece-x"),
      piece.style.getPropertyValue("--piece-y")
    ]).sort(([left], [right]) => left.localeCompare(right))
  );
}

async function checkFireMap(map, [name, width, height]) {
  check(await map.getAttribute("data-map-theme") === "fogo", `${name}: janela marcada com o tema do fogo`);
  const environment = await map.locator(".tactical-environment-panel li strong").first().textContent();
  check(environment === name, `Painel mostra ${name} (achou ${environment})`);
  const columns = await map.locator(".tactical-ruler-cols span").count();
  const rows = await map.locator(".tactical-ruler-rows span").count();
  check(columns === width && rows === height, `${name}: grade ${width}x${height} (achou ${columns}x${rows})`);
}

async function checkImportedFireBosses(browser) {
  const { context, page } = await openFreshContext(browser);
  try {
    page.on("dialog", (dialog) => dialog.accept());
    for (const [floor, mapInfo] of [[35, ["Pátio do portão", 24, 16]], [40, ["Ilha da lâmpada", 26, 18]]]) {
      const session = decodeSessionCode(buildPlanesSessionCode());
      const state = createPlanesState();
      state.initialize({}, { ...session.planesState, floor });
      state.enterPlane("fogo");
      state.send(["azul"], `floor-${floor}-boss`);
      await page.goto(PREVIEW_URL);
      await page.locator("#rangeDialog[open]").waitFor();
      await importSessionViaFile(page, encodeSessionCode({ ...session, floor, planesState: state.exportSessionState() }));
      await page.locator(".planes-event.is-boss .planes-go").click();
      await page.getByRole("button", { name: "Abrir mapa tático" }).click();
      const map = page.locator(".tactical-map-fullscreen[open]");
      await map.waitFor();
      await checkFireMap(map, mapInfo);
      if (floor === 35) {
        check(await map.locator(".tactical-legend").getByText("Lava rasa", { exact: true }).isVisible(),
          "Legenda do chefe 35 tem Lava rasa");
        await map.getByRole("button", { name: "Exportar para os jogadores" }).click();
        const linkDialog = page.locator(".tactical-share-dialog[open][data-player-link]");
        const link = await linkDialog.getAttribute("data-player-link");
        check(!new URL(link).searchParams.has("planos"), "Link dos jogadores abre sem ?planos=1");

        const player = await openFreshContext(browser);
        try {
          await player.page.setViewportSize({ width: 390, height: 844 });
          await player.page.goto(link);
          const playerMap = player.page.locator(".tactical-map-fullscreen[open]");
          await playerMap.waitFor();
          check(await playerMap.getAttribute("data-map-theme") === "fogo", "Mapa dos jogadores usa o tema do fogo");
          await playerMap.getByRole("button", { name: "Terreno" }).click();
          check(await playerMap.locator(".tactical-legend").getByText("Lava rasa", { exact: true }).isVisible(),
            "Legenda dos jogadores tem Lava rasa");
          const fits = await playerMap.evaluate((map) =>
            [document.documentElement, map, map.querySelector(".tactical-map-fullscreen-panel"),
              map.querySelector(".tactical-map-content")].every((element) => element.scrollWidth <= element.clientWidth)
          );
          check(fits, "Mapa dos jogadores sem rolagem horizontal em 390x844");
        } finally {
          await player.context.close();
        }
      }
    }
  } finally {
    await context.close();
  }
}

async function checkImportedFireCombatSeeds(browser) {
  const session = decodeSessionCode(buildPlanesSessionCode());
  const state = createPlanesState();
  state.initialize({}, session.planesState);
  state.enterPlane("fogo");
  const { id, title } = state.getSnapshot().events.find((event) => event.kind === "combat");
  state.send(["azul", "cinza", "amarelo"], id);
  state.startEvent(id);
  const planesState = state.exportSessionState();
  const combat = planesState.events.find((event) => event.id === id);
  const seeds = ["qa-fogo-a", "qa-fogo-b"];
  const [firstVariation, secondVariation] = seeds.map((seed) => JSON.stringify(getFireVariation(seed, id)));
  check(firstVariation !== secondVariation, `As seeds de teste variam o mesmo combate ${id} (${title})`);
  const actualPositions = [];

  for (const seed of seeds) {
    const { context, page } = await openFreshContext(browser);
    try {
      const expected = createFireTacticalMap(combat, { seed, river: false }).scene.pieces
        .filter((piece) => piece.kind === "party")
        .slice(0, combat.sent.length)
        .map(({ id, x, y }) => [id, String(x), String(y)]);
      page.on("dialog", (dialog) => dialog.accept());
      await page.goto(PREVIEW_URL);
      await page.locator("#rangeDialog[open]").waitFor();
      await importSessionViaFile(page, encodeSessionCode({
        ...session,
        mapSeed: seed,
        planesState: { ...planesState, seed }
      }));
      const card = page.locator(".planes-event").filter({ has: page.getByRole("heading", { name: title, exact: true }) });
      await card.getByRole("button", { name: "Continuar", exact: true }).click();
      await page.getByRole("button", { name: "Abrir mapa tático" }).click();
      const map = page.locator(".tactical-map-fullscreen[open]");
      await map.waitFor();
      const positions = (await readPiecePositions(map)).filter(([pieceId]) => pieceId.startsWith("party:"));
      actualPositions.push(JSON.stringify(positions));
      check(JSON.stringify(positions) === JSON.stringify(expected),
        `${id} (${title}): posições da seed ${seed} devem ser ${JSON.stringify(expected)} (achou ${JSON.stringify(positions)})`);
    } finally {
      await context.close();
    }
  }
  check(actualPositions[0] !== actualPositions[1], `${id} (${title}): seeds importadas dão posições iniciais diferentes ao grupo`);
}

function findFireDay(floor, day, matches) {
  for (let attempt = 0; attempt < 200; attempt += 1) {
    const state = createFireFloor(`qa-fenomenos-${attempt}`, floor, 8);
    for (let current = 1; current < day; current += 1) state.endDay();
    if (matches(state)) return state;
  }
  throw new Error(`Nenhuma sessão de QA para o andar ${floor}, dia ${day}.`);
}

async function capturePhenomena(page, name) {
  if (CAPTURE_PHENOMENA) await page.screenshot({ path: join(PHENOMENA_PREVIEWS, "tarefa-5-" + name + ".png") });
}

async function loadFireDay(page, state) {
  await page.goto(PREVIEW_URL);
  await page.locator("#rangeDialog[open]").waitFor();
  await importSessionViaFile(page, buildPlanesSessionCode(state));
  await page.locator(".planes-floor").waitFor();
}

async function loadHall(page, state) {
  await page.goto(PREVIEW_URL);
  await page.locator("#rangeDialog[open]").waitFor();
  await importSessionViaFile(page, buildPlanesSessionCode(state));
  await page.locator(".planes-hall").waitFor();
}

async function checkPhenomenaPanel(page) {
  const panel = page.locator(".planes-phen");
  await loadFireDay(page, createFireFloor("qa-sem-fenomenos", 31, 8));
  check(await panel.getByText("Nenhum. O plano está quieto.", { exact: true }).isVisible(), "Pressão Nula mostra o painel sem fenômenos");

  const one = findFireDay(31, 2, (state) => state.getSnapshot().phenomena[0].id !== "rio");
  await loadFireDay(page, one);
  const [phenomenon] = one.getSnapshot().phenomena;
  check(await panel.getByRole("heading", { name: "Fenômeno de hoje", exact: true }).isVisible()
    && await panel.getByText(phenomenon.text, { exact: true }).isVisible()
    && await panel.getByRole("button").count() === 0, "Um fenômeno vem aberto, sem botão");
  await capturePhenomena(page, "andar-1-fenomeno");

  await loadFireDay(page, createFireFloor("qa-dois-fenomenos", 34, 8));
  check(await panel.getByRole("button").count() === 2, "Dois fenômenos aparecem como botões");

  const three = findFireDay(34, 2, (state) => state.getSnapshot().riverEventId !== null);
  const snapshot = three.getSnapshot();
  const { title } = snapshot.events.find(({ id }) => id === snapshot.riverEventId);
  await loadFireDay(page, three);
  const river = panel.getByRole("button", { name: /Rio de lava/ });
  check(await panel.getByRole("button").count() === 3, "Três fenômenos aparecem como botões");
  check(await panel.getByText(`Em "${title}"`, { exact: true }).isVisible(), "O rio no painel informa o nome do evento");
  await capturePhenomena(page, "andar-3-fenomenos-lista");
  if (!(await river.isVisible())) return;

  const toggleState = () => river.evaluate((button) => ({
    expanded: button.getAttribute("aria-expanded"), focused: document.activeElement === button
  }));
  await river.tap();
  let state = await toggleState();
  check(state.expanded === "true" && state.focused && await panel.locator("button:visible").count() === 1
    && await panel.getByText("ver os 3", { exact: true }).isVisible(),
  "Toque abre só o fenômeno selecionado e mantém o foco");
  await river.tap();
  state = await toggleState();
  check(state.expanded === "false" && state.focused && await panel.locator("button:visible").count() === 3
    && await panel.getByText("toque para ler", { exact: true }).isVisible(), "Novo toque volta à lista e mantém o foco");
  await river.focus();
  await river.press("Enter");
  state = await toggleState();
  check(state.expanded === "true" && state.focused, "Enter abre o fenômeno e mantém o foco");
  await river.press("Space");
  state = await toggleState();
  check(state.expanded === "false" && state.focused, "Espaço volta à lista e mantém o foco");
  await river.press("Enter");
  await capturePhenomena(page, "andar-3-fenomenos-aberto");

  for (const viewport of [VIEWPORT, { width: 1138, height: 640 }, { width: 1920, height: 945 },
    { width: 712, height: 1138 }, { width: 390, height: 844 }]) {
    await page.setViewportSize(viewport);
    const layout = await panel.evaluate((box) => {
      const container = document.getElementById("container");
      const hold = document.querySelector(".planes-hold").getBoundingClientRect();
      const tray = document.querySelector(".planes-tray").getBoundingClientRect();
      return {
        horizontal: [document.documentElement, container, box].every((element) => element.scrollWidth <= element.clientWidth),
        panelFits: box.scrollHeight <= box.clientHeight,
        controlsVisible: [hold, tray].every((rect) => rect.top >= 0 && rect.bottom <= window.innerHeight),
        targets: [...box.querySelectorAll("button")].filter((button) => button.offsetWidth)
          .every((button) => button.offsetHeight >= 44)
      };
    });
    const label = `${viewport.width}×${viewport.height}`;
    check(layout.horizontal && layout.targets, `${label}: sem rolagem horizontal e com alvos de 44 px`);
    if (viewport.width >= 1138) check(layout.panelFits && layout.controlsVisible,
      `${label}: texto inteiro, Conter o plano e fila de peças visíveis`);
  }
  await page.setViewportSize(VIEWPORT);
  await page.getByRole("button", { name: "Encerrar o dia", exact: true }).click();
  await page.locator("dialog.planes-dialog[open]").getByRole("button", { name: "Encerrar o dia", exact: true }).click();
  check(await panel.locator("button:visible").count() === 3 && await panel.locator('[aria-expanded="true"]').count() === 0,
    "Um novo dia reabre a lista dos três fenômenos");
}

async function checkPhenomenaEvents(page) {
  const both = findFireDay(31, 5, (state) => ["colunas", "fumaca"].every((id) => state.getSnapshot().phenomena.some((p) => p.id === id)));
  const [first, second] = both.getSnapshot().events.filter(({ kind }) => kind === "combat");
  both.send(["azul"], first.id);
  both.startEvent(first.id);
  both.send(["cinza"], second.id);
  both.startEvent(second.id);
  await loadFireDay(page, both);
  const combat = page.locator("dialog.planes-combat-dialog[open]");
  for (const [event, hasRules] of [[first, true], [second, false]]) {
    await page.locator(`.planes-go[data-event-go="${event.id}"]`).click();
    await combat.waitFor();
    for (const rule of both.getSnapshot().phenomena.filter(({ combatText }) => combatText)) {
      check(await combat.getByText(rule.name, { exact: true }).isVisible() === hasRules
        && await combat.getByText(rule.combatText, { exact: true }).isVisible() === hasRules,
      `${rule.name} aparece só na janela do primeiro combate`);
    }
    check(await combat.locator(".planes-notices-toggle").count() === Number(hasRules), "Só há botão de recolher quando há avisos");
    if (hasRules) await capturePhenomena(page, "combate-colunas-e-fumaca");
    await combat.getByRole("button", { name: "Voltar ao andar" }).click();
    await combat.waitFor({ state: "detached" });
  }

  const riverChallenge = findFireDay(31, 2, (state) => state.getSnapshot().events.some((ev) => ev.river && ev.kind === "challenge"));
  const challengeId = riverChallenge.getSnapshot().riverEventId;
  riverChallenge.send(["azul"], challengeId);
  await loadFireDay(page, riverChallenge);
  const challengeGo = page.locator(`.planes-go[data-event-go="${challengeId}"]`);
  const challengeCard = challengeGo.locator("..");
  check(await challengeCard.getByText("Rio de lava hoje", { exact: true }).isVisible()
    && await challengeCard.getByText("4 sucessos antes de 2 falhas", { exact: true }).isVisible(),
  "Cartão do desafio anuncia o rio e a meta de quatro sucessos");
  await challengeGo.click();
  const challenge = page.locator("dialog.planes-challenge-dialog[open]");
  await challenge.waitFor();
  const testRows = challenge.locator(".planes-test");
  check(await testRows.count() === 4
    && await testRows.last().getByText(/^(Acrobacia|Atletismo) \(rio de lava\)$/).isVisible()
    && await challenge.getByText("Falhar no teste do rio causa 4d6 de fogo.", { exact: true }).isVisible(),
  "Janela mostra a quarta perícia do rio e a consequência da falha");
  check((await challenge.locator(".planes-challenge-count").innerText()).includes("0 de 4 sucessos"), "A contagem do desafio usa a meta de quatro");
  await capturePhenomena(page, "desafio-com-rio");
  const win = challenge.getByRole("button", { name: "Desafio vencido: voltar ao andar" });
  for (const row of await testRows.all()) await row.getByRole("button", { name: "Sucesso" }).click();
  check(await win.isVisible(), "Quatro sucessos vencem o desafio com rio");
  await win.click();
  check(await page.getByText("Rio de lava hoje", { exact: true }).count() === 0, "Após resolver o alvo, o aviso sai do cartão");

  const riverCombat = findFireDay(31, 2, (state) => {
    const initial = state.getSnapshot();
    if (!initial.events.some((event) => event.river && event.kind === "combat")) return false;
    const next = createPlanesState();
    next.initialize({}, state.exportSessionState());
    next.endDay();
    return next.getSnapshot().riverEventId !== initial.riverEventId;
  });
  const riverId = riverCombat.getSnapshot().riverEventId;
  riverCombat.send(["azul"], riverId);
  await loadFireDay(page, riverCombat);
  await page.locator(`.planes-go[data-event-go="${riverId}"]`).click();
  check(await combat.getByText("Rio de lava: o mapa tático já mostra a lava rasa.", { exact: true }).isVisible(),
    "Janela do combate avisa que a lava rasa está no mapa");
  const map = page.locator(".tactical-map-fullscreen[open]");
  const lava = map.locator(".tactical-legend").getByText("Lava rasa", { exact: true });
  await combat.getByRole("button", { name: "Abrir mapa tático" }).click();
  await map.waitFor();
  check(await lava.isVisible(), "Legenda do combate com rio contém Lava rasa");
  await capturePhenomena(page, "mapa-com-rio");
  await page.keyboard.press("Escape");
  await map.waitFor({ state: "hidden" });
  await combat.getByRole("button", { name: "Não venceram", exact: true }).click();
  await combat.waitFor({ state: "detached" });
  await page.getByRole("button", { name: "Encerrar o dia", exact: true }).click();
  await page.locator("dialog.planes-dialog[open]").getByRole("button", { name: "Encerrar o dia", exact: true }).click();
  await page.locator('.planes-tray .planes-meeple[data-character-id="azul"]').click();
  await page.locator(`.planes-event-hit[data-event-hit="${riverId}"]`).click();
  await page.locator(`.planes-go[data-event-go="${riverId}"]`).click();
  await combat.getByRole("button", { name: "Abrir mapa tático" }).click();
  await map.waitFor();
  check(!(await lava.isVisible()), "No dia seguinte, o mapa do mesmo combate fica sem Lava rasa");
}

async function checkFirePhenomena(browser) {
  if (CAPTURE_PHENOMENA) await mkdir(PHENOMENA_PREVIEWS, { recursive: true });
  const { context, page } = await openFreshContext(browser, { hasTouch: true });
  try {
    page.on("dialog", (dialog) => dialog.accept());
    await checkPhenomenaPanel(page);
    await checkPhenomenaEvents(page);
    const heat = findFireDay(31, 3, (state) => state.getSnapshot().phenomena.some(({ id }) => id === "calor"));
    const { text } = heat.getSnapshot().phenomena.find(({ id }) => id === "calor");
    await loadFireDay(page, heat);
    await page.getByRole("button", { name: "Encerrar o dia", exact: true }).click();
    const dialog = page.locator("dialog.planes-dialog[open]");
    check(await dialog.getByText("Depois do descanso: Calor extremo.", { exact: true }).isVisible()
      && await dialog.getByText(text, { exact: true }).isVisible(), "Encerrar o dia mostra o texto de Calor extremo");
    check(await dialog.getByText("Amanhã: 2 fenômenos.", { exact: true }).isVisible(), "Encerrar o dia antecipa a quantidade de amanhã");
    await capturePhenomena(page, "encerrar-o-dia-calor-extremo");
  } finally {
    await context.close();
  }
}

// Fogo fica em checkFirePhenomena; aqui, o mesmo lembrete nos outros planos.
async function checkNightPhenomena(browser) {
  const { context, page } = await openFreshContext(browser);
  try {
    page.on("dialog", (dialog) => dialog.accept());
    for (const [planeId, phenomenonId] of [["agua", "frio"], ["terra", "po"], ["ar", "levou"]]) {
      let state = null;
      let phenomenon = null;
      for (let attempt = 0; attempt < 200 && !phenomenon; attempt += 1) {
        state = createPlanesState();
        state.initialize({ seed: `qa-noite-${planeId}-${attempt}`, partySize: 6 });
        state.enterPlane(planeId);
        state.endDay();
        phenomenon = state.getSnapshot().phenomena.find(({ id }) => id === phenomenonId);
      }
      if (!phenomenon) throw new Error(`Nenhuma sessão de QA com ${phenomenonId}.`);
      await loadFireDay(page, state);
      await page.getByRole("button", { name: "Encerrar o dia", exact: true }).click();
      const dialog = page.locator("dialog.planes-dialog[open]");
      await dialog.waitFor();
      check(await dialog.getByText(`Depois do descanso: ${phenomenon.name}.`, { exact: true }).isVisible()
        && await dialog.getByText(phenomenon.text, { exact: true }).isVisible(), `Encerrar o dia lembra ${phenomenon.name}`);
      await capturePhenomena(page, `encerrar-o-dia-${phenomenonId}`);
    }
  } finally {
    await context.close();
  }
}

const REVELATIONS = {
  "pressure-up": ["O plano reage. A pressão sobe para Moderada.", "O plano reage, mas o grupo percebe a tempo. A pressão não muda."],
  "pressure-down": ["Era uma chance de acalmar o fogo, e o grupo a perdeu. A pressão não muda.", "O fogo se acalma. A pressão desce para Nula."],
  treasure: ["Era um tesouro, mas ele se perde no fogo.", "Era um tesouro, e ele é do grupo."],
  combat: ["São inimigos, e o combate começa.", "São inimigos, e eles não esperavam o grupo: começam surpreendidos."],
  challenge: ["É um desafio, e o grupo começa do zero.", "É um desafio, e o grupo começa com 1 sucesso."]
};
const OLD_SESSION_MESSAGE = "Esta expedição de teste é de uma versão anterior dos Planos e não pode ser continuada. Comece uma nova.";

async function reloadSaved(page) {
  await page.waitForTimeout(300);
  await page.reload();
}

async function resumePlanes(page) {
  await reloadSaved(page);
  await page.locator("#rangeDialog[open]").waitFor();
  await page.locator("#resumeExpedition").click();
  await page.locator(".planes-floor").waitFor();
}

async function endPlanesDay(page) {
  await page.getByRole("button", { name: "Encerrar o dia", exact: true }).click();
  await page.locator("dialog.planes-dialog[open]").getByRole("button", { name: "Encerrar o dia", exact: true }).click();
  await page.locator("dialog.planes-dialog[open]").waitFor({ state: "detached" });
}

async function checkSuspiciousRevelations(page) {
  for (const [outcome, texts] of Object.entries(REVELATIONS)) {
    for (const passed of [true, false]) {
      const state = findFireDay(31, 2, (game) => game.exportSessionState().events.some((ev) => ev.reserved?.outcome === outcome));
      const { id, title, skills, reserved } = state.exportSessionState().events.find((ev) => ev.reserved?.outcome === outcome);
      state.send(["azul"], id);
      await loadFireDay(page, state);
      const card = page.locator(".planes-event").filter({ has: page.getByRole("heading", { name: title, exact: true }) });
      const go = page.locator(`.planes-go[data-event-go="${id}"]`);
      const secret = [reserved.combat.title, reserved.challenge.title, reserved.outcome,
        ...reserved.combat.node.fixedComposition.creatures.map(({ id: creatureId }) => getCreatureById(creatureId).name)];
      const noSecret = async (loc) => {
        const html = await loc.evaluate((el) => el.outerHTML);
        return secret.every((part) => !html.includes(part));
      };
      check(await card.getByText("Algo suspeito", { exact: true }).isVisible()
        && await card.getByText(`${skills.join(" ou ")}, CD 24`, { exact: true }).isVisible()
        && await noSecret(card), "O cartão mostra só a cena e as perícias, sem vazar o conteúdo no HTML");
      await go.click();
      const dlg = page.locator("dialog.planes-suspicious-dialog[open]");
      check(await dlg.isVisible(), `A janela do teste abre para ${outcome}`);
      if (!(await dlg.isVisible())) return;
      check((await dlg.innerText()).includes(`Um personagem faz um teste de ${skills.join(" ou ")}, CD 24.`)
        && await noSecret(dlg), "A janela antes da escolha não contém o conteúdo reservado nem em atributos");
      if (outcome === "pressure-up" && passed) {
        await capturePhenomena(page, "janela-do-teste");
        await dlg.getByRole("button", { name: "Voltar ao andar", exact: true }).click();
        await resumePlanes(page);
        await go.click();
        check(await noSecret(dlg), "Recarregar com teste pendente mantém o segredo");
      }
      await dlg.getByRole("button", { name: passed ? "Passou" : "Falhou", exact: true }).click();
      const text = texts[Number(passed)];
      check(await dlg.getByText(text, { exact: true }).isVisible(), `${outcome} (${passed}): frase literal da revelação`);
      if (passed && outcome === "treasure") await dlg.locator(".treasure-summary-block").first().waitFor();
      if (passed) await capturePhenomena(page, `revelacao-${outcome}`);
      if (outcome === "combat" || outcome === "challenge") {
        const next = outcome === "combat" ? "Começar o combate" : "Começar o desafio";
        check(await dlg.getByRole("button", { name: next, exact: true }).isVisible(), `Revelação oferece ${next}`);
        if (!passed) continue;
        if (outcome === "challenge") {
          await page.keyboard.press("Escape");
          await resumePlanes(page);
          check(await go.getByText("Continuar", { exact: true }).isVisible(), "Revelação já feita continua após recarregar");
          await go.click();
          const challenge = page.locator("dialog.planes-challenge-dialog[open]");
          check(await challenge.getByText("1 sucesso veio do teste inicial.", { exact: true }).isVisible(), "Desafio mostra o bônus de 1 sucesso");
          for (const row of [0, 1]) await challenge.locator(".planes-test").nth(row).getByRole("button", { name: "Sucesso" }).click();
          await challenge.getByRole("button", { name: "Desafio vencido: voltar ao andar" }).click();
        } else {
          await dlg.getByRole("button", { name: next, exact: true }).click();
          const combat = page.locator("dialog.planes-combat-dialog[open]");
          check(await combat.getByText("Os inimigos começam surpreendidos.", { exact: true }).isVisible(), "A primeira luta revela a surpresa");
          await combat.getByRole("button", { name: "Abrir mapa tático" }).click();
          const map = page.locator(".tactical-map-fullscreen[open]");
          await map.waitFor();
          await checkFireMap(map, FIRE_MAPS[reserved.combat.title]);
        }
      } else {
        await dlg.getByRole("button", { name: "Voltar ao andar", exact: true }).click();
        check(await card.getByText(text, { exact: true }).isVisible()
          && await card.getByText(`Era: ${title}`, { exact: true }).isVisible(), "Cartão mantém a cena e a frase da revelação");
        if (outcome.startsWith("pressure-")) {
          await resumePlanes(page);
          check(await card.getByText(text, { exact: true }).isVisible(), "A frase de pressão sobrevive ao recarregar");
          await endPlanesDay(page);
          check(await card.getByText(text, { exact: true }).isVisible(), "A frase de pressão permanece após encerrar o dia");
        }
      }
    }
  }
  for (const [outcome, day, passed, text] of [
    ["pressure-up", 5, false, "O plano reage. A pressão continua Extrema."],
    ["pressure-down", 1, true, "O fogo se acalma. A pressão continua Nula."]
  ]) {
    const state = findFireDay(31, day, (game) => game.exportSessionState().events.some((ev) => ev.reserved?.outcome === outcome));
    const { id, title } = state.exportSessionState().events.find((ev) => ev.reserved?.outcome === outcome);
    state.send(["azul"], id);
    await loadFireDay(page, state);
    await page.locator(`.planes-go[data-event-go="${id}"]`).click();
    const dlg = page.locator("dialog.planes-suspicious-dialog[open]");
    await dlg.getByRole("button", { name: passed ? "Passou" : "Falhou", exact: true }).click();
    check(await dlg.getByText(text, { exact: true }).isVisible(), `${outcome}: frase no limite`);
    await dlg.getByRole("button", { name: "Voltar ao andar", exact: true }).click();
    await resumePlanes(page);
    await endPlanesDay(page);
    const card = page.locator(".planes-event").filter({ has: page.getByRole("heading", { name: title, exact: true }) });
    check(await card.getByText(text, { exact: true }).isVisible(), `${outcome}: limite preservado após recarregar e encerrar o dia`);
  }
}

async function checkGuardedTreasure(page) {
  const state = createFireFloor("qa-tesouro-guardado", 32, 8);
  const { id, title } = state.getSnapshot().events.find(({ optional }) => optional);
  state.send(["azul"], id);
  await loadFireDay(page, state);
  const card = page.locator(".planes-event").filter({ has: page.getByRole("heading", { name: title, exact: true }) });
  check(await card.getByText("Tesouro guardado · opcional", { exact: true }).isVisible(), "Tesouro tem cartão opcional próprio");
  await page.locator(`.planes-go[data-event-go="${id}"]`).click();
  const combat = page.locator("dialog.planes-combat-dialog[open]");
  await combat.getByRole("button", { name: "Venceram", exact: true }).click();
  check(await combat.getByRole("heading", { name: "Tesouro conquistado" }).isVisible(), "Tesouro abre na mesma janela do combate");
  if (!(await combat.isVisible())) return;
  const line = combat.locator(".treasure-summary-block").first();
  await line.waitFor();
  const list = await combat.locator(".planes-treasure-summary").innerText();
  await capturePhenomena(page, "tesouro-conquistado");
  await combat.getByRole("button", { name: "Voltar ao andar", exact: true }).click();
  await resumePlanes(page);
  await card.getByRole("button", { name: "Ver tesouro", exact: true }).click();
  const savedList = page.locator("dialog[open] .planes-treasure-summary");
  await savedList.locator(".treasure-summary-block").first().waitFor();
  check(await savedList.innerText() === list, "Tesouro reaberto após recarregar mantém a lista");

  const leaving = createFireFloor("qa-deixar-tesouro", 32, 8);
  for (const [index, event] of leaving.getSnapshot().events.filter(({ optional }) => !optional).entries()) {
    leaving.send([leaving.getSnapshot().characters[index].id], event.id);
    leaving.startEvent(event.id);
    if (event.kind === "suspicious") leaving.resolveSuspicious(event.id, false);
    const current = leaving.getSnapshot().events.find(({ id }) => id === event.id);
    if (current.status === "done") continue;
    if (current.kind === "combat") leaving.resolveCombat(current.id, true);
    else {
      for (const row of current.challenge.progress.rows.keys()) leaving.setChallengeMark(current.id, row, "success");
      leaving.finishChallenge(current.id);
    }
  }
  await loadFireDay(page, leaving);
  const descend = page.getByRole("button", { name: "Descer ao andar 33", exact: true });
  await descend.click();
  const dialog = page.locator("dialog.planes-dialog[open]");
  check(await dialog.getByText("O tesouro guardado fica para trás.", { exact: true }).isVisible(), "Descer avisa que o tesouro aberto fica para trás");
  await dialog.getByRole("button", { name: "Descer ao andar 33", exact: true }).click();
  check(await page.getByRole("heading", { name: "Plano do Fogo · Andar 33", exact: true }).isVisible(), "Descida com tesouro opcional aberto chega ao 33");
}

async function checkOldSession(page) {
  const original = decodeSessionCode(buildForestSessionCode(6));
  const old = decodeSessionCode(buildPlanesSessionCode());
  old.planesState.version = 1;
  await page.goto(PREVIEW_URL);
  await page.locator("#rangeDialog[open]").waitFor();
  await page.evaluate(({ original, old }) => new Promise((resolve, reject) => {
    const request = indexedDB.open("mega-dungeon", 1);
    request.onerror = () => reject(request.error);
    request.onupgradeneeded = () => request.result.createObjectStore("autosaves");
    request.onsuccess = () => {
      const db = request.result;
      const tx = db.transaction("autosaves", "readwrite");
      const store = tx.objectStore("autosaves");
      store.put(original, "current");
      store.put(old, "planes-preview");
      tx.oncomplete = () => { db.close(); resolve(); };
      tx.onabort = () => { db.close(); reject(tx.error); };
    };
  }), { original, old });
  const unchanged = async () => JSON.stringify(await readAutosaveKey(page, "current")) === JSON.stringify(original)
    && JSON.stringify(await readAutosaveKey(page, "planes-preview")) === JSON.stringify(old);
  const status = page.locator("#sessionStatus:not([hidden])");
  await reloadSaved(page);
  await page.locator("#resumeExpedition").click();
  check(await status.innerText() === OLD_SESSION_MESSAGE && await page.locator("#resumeSection").isHidden(),
    "Versão 1 no Continuar mostra a mensagem e esconde a opção");
  check(await unchanged(), "Falha ao continuar versão 1 preserva ambos os salvamentos");
  await reloadSaved(page);
  await page.locator("#resumeExpedition").waitFor();
  check(await unchanged(), "Recarregar após falha preserva ambos os salvamentos");
  await importSessionViaFile(page, encodeSessionCode(old));
  await status.waitFor();
  check(await status.innerText() === OLD_SESSION_MESSAGE && await unchanged(), "Importar versão 1 mostra a mensagem sem gravar");
  await page.locator("#resumeExpedition").click();
  let prompts = 0;
  const countPrompt = () => { prompts += 1; };
  page.on("dialog", countPrompt);
  await page.locator('[data-range="planes-31-50"]').click();
  await page.locator("#rangeConfirm").click();
  await page.locator(".planes-hall").waitFor();
  page.off("dialog", countPrompt);
  check(prompts === 0 && JSON.stringify(await readAutosaveKey(page, "current")) === JSON.stringify(original),
    "Começar outra expedição dispensa confirmação e preserva a expedição real");
}

async function checkFullFireFloor(page) {
  for (const day of [1, 2]) {
    const state = findFireDay(34, day, (game) => game.getSnapshot().riverEventId !== null);
    await loadFireDay(page, state);
    const tests = day === 1
      ? [VIEWPORT, { width: 1920, height: 945 }, { width: 1138, height: 640 }, { width: 712, height: 1138 }, { width: 390, height: 844 }]
      : [VIEWPORT];
    for (const viewport of tests) {
      await page.setViewportSize(viewport);
      const layout = await page.locator(".planes-floor").evaluate((floor) => {
        const cards = [...floor.querySelectorAll(".planes-event")];
        const tray = floor.querySelector(".planes-tray");
        const panel = floor.querySelector(".planes-phen");
        const regions = [...cards, tray, floor.querySelector(".planes-floor-side")].map((el) => el.getBoundingClientRect());
        const overlaps = regions.some((a, index) => regions.slice(index + 1).some((b) =>
          a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom));
        return {
          cards: cards.length, players: tray.querySelectorAll(".planes-meeple").length,
          buttons: panel.querySelectorAll("button").length, overlaps,
          fits: [...cards, tray, panel, document.getElementById("container"), document.documentElement].every((el) => el.scrollWidth <= el.clientWidth)
            && [...cards, tray, panel].every((el) => el.scrollHeight <= el.clientHeight)
        };
      });
      check(layout.cards === 7 && layout.players === 8 && layout.buttons === day + 1 && !layout.overlaps && layout.fits,
        `Andar 34, dia ${day}, ${viewport.width}×${viewport.height}: 7 cartões, 8 personagens e ${day + 1} fenômenos sem corte ou sobreposição (${JSON.stringify(layout)})`);
      if (day === 1 && viewport === VIEWPORT) await capturePhenomena(page, "andar-34-cheio");
    }
    await page.setViewportSize(VIEWPORT);
  }
}

async function checkPlaneColors(page) {
  const state = createFireFloor("qa-plane-colors", 31, 6);
  const combatEv = state.getSnapshot().events.find((ev) => ev.kind === "combat");
  state.send(["azul"], "contain");
  state.send(["cinza"], combatEv.id);
  await loadFireDay(page, state);

  const floorPlane = await page.locator(".planes-floor").getAttribute("data-plane");
  const headerPlane = await page.locator("#planesHeaderProgress").getAttribute("data-plane");
  const pipBg = await page.locator("#planesHeaderProgress i.is-on").first().evaluate((el) => getComputedStyle(el).backgroundColor);
  check(floorPlane === "fogo" && headerPlane === "fogo", `Andar e progresso marcam data-plane="fogo" (${floorPlane}, ${headerPlane})`);
  check(pipBg === "rgb(242, 166, 90)", `Pip aceso usa a cor do Fogo (${pipBg})`);

  await page.locator("[data-contain-go]").click();
  const dialog = page.locator("dialog.planes-dialog[open]");
  await dialog.waitFor();
  const dialogAttr = await dialog.getAttribute("data-plane");
  const dialogColors = await dialog.evaluate((el) => {
    const s = getComputedStyle(el);
    return { bg: s.backgroundColor, border: s.borderTopColor, color: s.color };
  });
  check(dialogAttr === "fogo", `Janela de conter marca data-plane="fogo" (${dialogAttr})`);
  check(dialogColors.bg === "rgb(23, 16, 13)" && dialogColors.border === "rgb(138, 74, 49)" && dialogColors.color === "rgb(247, 234, 224)",
    `Janela de conter mantém cores do Fogo (${JSON.stringify(dialogColors)})`);
  await page.keyboard.press("Escape");
  await dialog.waitFor({ state: "detached" });

  await page.locator(`.planes-go[data-event-go="${combatEv.id}"]`).click();
  const combat = page.locator("dialog.planes-combat-dialog[open]");
  await combat.waitFor();
  const combatAttr = await combat.getAttribute("data-plane");
  const combatColors = await combat.evaluate((el) => {
    const s = getComputedStyle(el);
    const header = el.querySelector(".planes-combat-header");
    return {
      bg: s.backgroundColor,
      border: s.borderTopColor,
      color: s.color,
      headerBg: header ? getComputedStyle(header).backgroundColor : null
    };
  });
  check(combatAttr === "fogo", `Janela de combate marca data-plane="fogo" (${combatAttr})`);
  check(combatColors.bg === "rgb(23, 16, 13)" && combatColors.border === "rgb(138, 74, 49)"
    && combatColors.color === "rgb(247, 234, 224)" && combatColors.headerBg === "rgb(36, 24, 19)",
  `Janela de combate mantém cores do Fogo (${JSON.stringify(combatColors)})`);
}

async function capture2d(page, name) {
  if (!CAPTURE_ETAPA_2D) return;
  await page.waitForLoadState("networkidle");
  await page.waitForTimeout(400);
  await page.screenshot({ path: join(ETAPA_2D_PREVIEWS, `${name}.png`) });
}

async function captureEtapa3a(page, name) {
  if (!CAPTURE_ETAPA_3A) return;
  await page.waitForLoadState("networkidle");
  await page.waitForTimeout(400);
  await page.screenshot({ path: join(ETAPA_3A_PREVIEWS, `${name}.png`) });
}

async function captureEtapaTerra(page, name) {
  if (!CAPTURE_ETAPA_TERRA) return;
  await mkdir(ETAPA_TERRA_PREVIEWS, { recursive: true });
  await page.waitForLoadState("networkidle");
  await page.waitForTimeout(400);
  await page.screenshot({ path: join(ETAPA_TERRA_PREVIEWS, `${name}.png`) });
}

async function captureEtapaAr(page, name) {
  if (!CAPTURE_ETAPA_AR) return;
  await mkdir(ETAPA_AR_PREVIEWS, { recursive: true });
  await page.waitForLoadState("networkidle");
  await page.waitForTimeout(400);
  await page.screenshot({ path: join(ETAPA_AR_PREVIEWS, `${name}.png`) });
}

async function captureEtapaTrevas(page, name) {
  if (!CAPTURE_ETAPA_TREVAS) return;
  await mkdir(ETAPA_TREVAS_PREVIEWS, { recursive: true });
  await page.waitForLoadState("networkidle");
  await page.waitForTimeout(400);
  await page.screenshot({ path: join(ETAPA_TREVAS_PREVIEWS, `${name}.png`) });
}

async function captureEtapaLuz(page, name) {
  if (!CAPTURE_ETAPA_LUZ) return;
  await mkdir(ETAPA_LUZ_PREVIEWS, { recursive: true });
  await page.waitForLoadState("networkidle");
  await page.waitForTimeout(400);
  await page.screenshot({ path: join(ETAPA_LUZ_PREVIEWS, `${name}.png`) });
}

async function captureMissoes(page, name) {
  if (!CAPTURE_MISSOES) return;
  await mkdir(MISSOES_PREVIEWS, { recursive: true });
  await page.waitForTimeout(400);
  await page.screenshot({ path: join(MISSOES_PREVIEWS, `${name}.png`) });
}

async function captureEntradas(page, name) {
  if (!CAPTURE_ENTRADAS) return;
  await mkdir(ENTRADAS_PREVIEWS, { recursive: true });
  await page.waitForTimeout(400);
  await page.screenshot({ path: join(ENTRADAS_PREVIEWS, `${name}.png`) });
}

async function captureEtapa3d(page, name) {
  if (!CAPTURE_ETAPA_3D) return;
  await mkdir(ETAPA_3D_PREVIEWS, { recursive: true });
  await page.waitForLoadState("networkidle");
  await page.waitForTimeout(400);
  await page.screenshot({ path: join(ETAPA_3D_PREVIEWS, `${name}.png`) });
}

function hexContrastWithWhite(hex) {
  const clean = hex.trim().replace(/^#/, "");
  const rgb = [0, 2, 4].map((offset) => {
    const channel = parseInt(clean.slice(offset, offset + 2), 16) / 255;
    return channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  const lum = 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
  return (1 + 0.05) / (lum + 0.05);
}

async function checkWaterScreen(browser) {
  if (CAPTURE_ETAPA_3A) await mkdir(ETAPA_3A_PREVIEWS, { recursive: true });
  const { context, page } = await openFreshContext(browser, { hasTouch: true });
  try {
    page.on("dialog", (dialog) => dialog.accept());
    const fireState = findFireDay(33, 4, (state) => state.getSnapshot().pressure === 4);
    await loadFireDay(page, fireState);
    check(await page.locator(".planes-phen-rule").count() === 0, "No Fogo, .planes-phen-rule não existe");

    const waterResult = await page.evaluate(async (baseSnapshot) => {
      const { createPlanesRenderer } = await import("/megadungeon/src/planes/planesRenderer.js");
      const { drawDayPhenomena } = await import("/megadungeon/src/planes/planesState.js");
      const { waterPlane } = await import("/megadungeon/src/planes/waterPlane.js");
      const { applyTheme } = await import("/megadungeon/src/floorRanges.js");
      const drawn = drawDayPhenomena({
        seed: baseSnapshot.seed,
        floor: baseSnapshot.floor,
        dayOnFloor: baseSnapshot.dayOnFloor,
        pressure: baseSnapshot.pressure,
        events: baseSnapshot.events
      }, waterPlane);
      let currentSnapshot = {
        ...baseSnapshot,
        planeId: "agua",
        phenomena: drawn.phenomena,
        riverEventId: drawn.riverEventId
      };
      const noop = new Proxy({}, { get: () => () => false });
      const renderer = createPlanesRenderer({
        container: document.getElementById("extendedExploration"),
        getSnapshot: () => currentSnapshot,
        actions: noop,
        getRangeTitleElements: () => ({
          titleElement: document.getElementById("floorRangeTitle"),
          headerProgress: document.getElementById("planesHeaderProgress"),
          dayCounters: document.getElementById("planesDayCounters"),
          floorDayTracker: document.getElementById("planesFloorDayTracker"),
          floorDayValue: document.getElementById("planesFloorDayValue"),
          expeditionDayValue: document.getElementById("planesExpeditionDayValue")
        }),
        getParty: () => baseSnapshot.characters.map((c) => c.id),
        onThemeChange: applyTheme
      });
      window.__qaSetWaterPhenomena = (phenomena, riverEventId = null) => {
        currentSnapshot = { ...currentSnapshot, phenomena, riverEventId };
        renderer.render();
      };
      renderer.render();
      return { phenomenonIds: drawn.phenomena.map((p) => p.id) };
    }, fireState.getSnapshot());

    check(waterResult.phenomenonIds.length === 3, `Água andar 33 pressão Extrema mostra 3 fenômenos (${waterResult.phenomenonIds.length})`);
    const titleText = await page.locator("#floorRangeTitle").textContent();
    check(titleText?.trim() === "Plano da Água · Andar 33", `Título da Água deve ser "Plano da Água · Andar 33" (achou "${titleText}")`);
    const floorPlane = await page.locator(".planes-floor").getAttribute("data-plane");
    const headerPlane = await page.locator("#planesHeaderProgress").getAttribute("data-plane");
    check(floorPlane === "agua" && headerPlane === "agua", `Água marca data-plane="agua" (${floorPlane}, ${headerPlane})`);
    const landBg = await page.locator(".planes-floor-land").evaluate((el) => getComputedStyle(el).backgroundImage);
    check(landBg.includes("paisagem-agua.webp"), `Fundo da Água usa paisagem-agua.webp (${landBg})`);

    const actVars = await page.locator(".planes-floor").evaluate((el) => {
      const style = getComputedStyle(el);
      return {
        act: style.getPropertyValue("--act"),
        actHover: style.getPropertyValue("--act-hover")
      };
    });
    const actContrast = hexContrastWithWhite(actVars.act);
    const actHoverContrast = hexContrastWithWhite(actVars.actHover);
    check(actContrast >= 4.5 && actHoverContrast >= 4.5,
      `Contraste de --act (${actContrast.toFixed(2)}) e --act-hover (${actHoverContrast.toFixed(2)}) com branco >= 4.5`);

    const waterDoor = PLANE_DOORS.find((door) => door.id === "agua");
    const panel = page.locator(".planes-phen");
    const ruleBox = panel.locator(".planes-phen-rule");
    const isRuleVisible = async () => await ruleBox.isVisible()
      && await ruleBox.textContent() === waterDoor.rule.title + waterDoor.rule.text;
    const viewports = [
      VIEWPORT,
      { width: 1138, height: 640 },
      { width: 1920, height: 945 },
      { width: 712, height: 1138 },
      { width: 390, height: 844 }
    ];

    const checkRuleAndLayout = async (labelSuffix) => {
      check(await isRuleVisible(),
        `Regra da Água visível (${labelSuffix})`);
      for (const viewport of viewports) {
        await page.setViewportSize(viewport);
        const layout = await panel.evaluate((box) => {
          const container = document.getElementById("container");
          const rule = box.querySelector(".planes-phen-rule");
          const ruleRect = rule ? rule.getBoundingClientRect() : null;
          const boxRect = box.getBoundingClientRect();
          return {
            horizontal: [document.documentElement, container, box].every((el) => el.scrollWidth <= el.clientWidth),
            panelFits: box.scrollHeight <= box.clientHeight,
            ruleFits: Boolean(ruleRect) && ruleRect.bottom <= boxRect.bottom + 1 && ruleRect.right <= boxRect.right + 1
          };
        });
        const label = `${viewport.width}×${viewport.height} (${labelSuffix})`;
        check(layout.horizontal, `${label}: sem corte horizontal`);
        if (viewport.width >= 1138) {
          check(layout.panelFits && layout.ruleFits, `${label}: sem corte vertical no painel e na regra`);
        }
      }
      await page.setViewportSize(VIEWPORT);
    };

    await checkRuleAndLayout("3 fenômenos fechados");
    await captureEtapa3a(page, "andar-33-3-fenomenos");

    for (let i = 0; i < waterResult.phenomenonIds.length; i += 1) {
      const id = waterResult.phenomenonIds[i];
      const toggle = panel.locator(`[data-phenomenon-toggle="${id}"]`);
      await toggle.click();
      await checkRuleAndLayout(`fenômeno ${id} aberto`);
      if (i === 0) await captureEtapa3a(page, "andar-33-1-aberto");
      await toggle.click();
    }

    await page.evaluate(() => window.__qaSetWaterPhenomena([], null));
    check(await panel.getByText("Nenhum. O plano está quieto.", { exact: true }).isVisible()
      && await isRuleVisible(),
    "Água sem fenômenos mostra aviso quieto e regra juntos");
    await captureEtapa3a(page, "andar-33-sem-fenomenos");
  } finally {
    await context.close();
  }
}

async function captureEtapa3b(page, name) {
  if (!CAPTURE_ETAPA_3B) return;
  await page.screenshot({ path: join(ETAPA_3B_PREVIEWS, `${name}.png`) });
}

function findWaterSeed(eventId, predicate) {
  for (let i = 0; i < 200; i += 1) {
    const seed = `qa-agua-${i}`;
    if (predicate(getWaterVariation(seed, eventId))) return seed;
  }
  throw new Error(`Seed de água não encontrada para ${eventId}`);
}

const WATER_BOSS_ITEMS = {
  35: [["elfo-do-gelo-campeao-da-neve", 1]],
  40: [["nereida", 1]],
  45: [["kraken-nd-13", 1], ["tentaculo-do-kraken-nd-13", 3]],
  50: [["namasqall-nd-15", 1], ["corgann", 2]]
};

const WATER_QA_MAPS = [
  { key: "Banco de gelo fino", slug: "banco-de-gelo-fino", panelName: "Banco de gelo fino", width: 30, height: 20, ground: "neve" },
  { key: "O poço azul", slug: "poco-azul", panelName: "Fundo do poço", width: 26, height: 18, ground: "fundo" },
  { key: "Recife na maré baixa", slug: "recife-mare-baixa", panelName: "Recife descoberto pela maré", width: 30, height: 20, ground: "coral" },
  { key: "Cais afundado", slug: "cais-afundado", panelName: "Cais quebrado", width: 26, height: 18, ground: null },
  { key: "Gruta de gelo", slug: "gruta-de-gelo", panelName: "Gruta de gelo", width: 20, height: 14, ground: "gruta" },
  { key: "Cisterna alagada", slug: "cisterna-alagada", panelName: "Cisterna", width: 20, height: 14, ground: null },
  { key: 35, slug: "chefe-35", panelName: "Passo da nevasca", width: 24, height: 16, ground: "trilha" },
  { key: 40, slug: "chefe-40", panelName: "Teatro das marés", width: 26, height: 18, ground: null },
  { key: 45, slug: "chefe-45", panelName: "Salão do poço", width: 30, height: 20, ground: null },
  { key: 50, slug: "chefe-50", panelName: "Olho da tempestade", width: 30, height: 20, ground: null }
];

async function checkWaterMaps(browser) {
  if (CAPTURE_ETAPA_3B) await mkdir(ETAPA_3B_PREVIEWS, { recursive: true });
  const { context, page } = await openFreshContext(browser);
  try {
    page.on("dialog", (dialog) => dialog.accept());
    const fireState = findFireDay(33, 4, (state) => state.getSnapshot().pressure === 4);
    await loadFireDay(page, fireState);

    const openWaterMapInPage = async ({ key, seed = "qa-agua-base", river = false }) => {
      const isBoss = typeof key === "number";
      const event = isBoss
        ? {
          kind: "boss",
          title: "Chefe",
          id: `floor-${key}-boss`,
          node: { resolvedEncounter: { items: WATER_BOSS_ITEMS[key].map(([creatureId, quantity]) => ({ kind: "creature", creatureId, quantity })) } }
        }
        : {
          kind: "combat",
          title: key,
          id: "floor-31-combat-1",
          node: { resolvedEncounter: { items: [{ kind: "creature", creatureId: "stagh-nd-6", quantity: 2 }] } }
        };
      await page.evaluate(async ({ event: ev, seed: s, river: r }) => {
        document.querySelector(".tactical-map-fullscreen[open]")?.close();
        const { createWaterTacticalMap } = await import("/megadungeon/src/planes/waterMaps.js");
        const { openTacticalMapFullscreen } = await import("/megadungeon/src/tacticalMapRenderer.js");
        const { createStandaloneTacticalState } = await import("/megadungeon/src/tacticalEncounterSession.js");
        const map = createWaterTacticalMap(ev, { seed: s, river: r });
        const state = createStandaloneTacticalState(map.scene, 6);
        openTacticalMapFullscreen(map, { state });
      }, { event, seed, river });
      const mapLocator = page.locator(".tactical-map-fullscreen[open]");
      await mapLocator.waitFor();
      return mapLocator;
    };

    for (const spec of WATER_QA_MAPS) {
      const map = await openWaterMapInPage({ key: spec.key });
      check(await map.getAttribute("data-map-theme") === "agua", `${spec.key}: data-map-theme="agua"`);
      const actualGround = await map.getAttribute("data-map-ground");
      check(actualGround === spec.ground, `${spec.key}: data-map-ground=${spec.ground} (achou ${actualGround})`);
      const envName = await map.locator(".tactical-environment-panel li strong").first().textContent();
      check(envName === spec.panelName, `${spec.key}: painel mostra "${spec.panelName}" (achou "${envName}")`);
      const cols = await map.locator(".tactical-ruler-cols span").count();
      const rows = await map.locator(".tactical-ruler-rows span").count();
      check(cols === spec.width && rows === spec.height, `${spec.key}: grade ${spec.width}x${spec.height} (achou ${cols}x${rows})`);
      const fits = await map.evaluate((el) =>
        [document.documentElement, el, el.querySelector(".tactical-map-fullscreen-panel"),
          el.querySelector(".tactical-map-content")].every((node) => node.scrollWidth <= node.clientWidth)
      );
      check(fits, `${spec.key}: janela sem rolagem horizontal em 1138x712`);
      if (spec.key === 45) {
        const glyphs = await map.locator('.tactical-piece[data-side="enemy"] .tactical-piece-disc')
          .evaluateAll((els) => els.map((el) => el.textContent));
        check(JSON.stringify(glyphs) === JSON.stringify(["KJ", "T1", "T2", "T3"]),
          `Chefe 45: siglas inimigas KJ, T1, T2, T3 (achou ${glyphs.join(", ")})`);
      }
      await captureEtapa3b(page, spec.slug);
    }

    const seedUp = findWaterSeed("floor-31-combat-1", (v) => v.flipV);
    const seedDown = findWaterSeed("floor-31-combat-1", (v) => !v.flipV);
    const mapUp = await openWaterMapInPage({ key: "Cais afundado", seed: seedUp, river: true });
    check(await mapUp.getAttribute("data-map-flow") === "up", "Cais afundado com flipV: data-map-flow=\"up\"");
    const bgUp = await mapUp.locator(".tactical-cell.is-current").first().evaluate((el) => getComputedStyle(el).backgroundImage);
    await captureEtapa3b(page, "cais-correnteza-cima");

    const mapDown = await openWaterMapInPage({ key: "Cais afundado", seed: seedDown, river: true });
    check(await mapDown.getAttribute("data-map-flow") === null, "Cais afundado sem flipV: data-map-flow ausente");
    const bgDown = await mapDown.locator(".tactical-cell.is-current").first().evaluate((el) => getComputedStyle(el).backgroundImage);
    check(bgUp !== bgDown, "Correnteza espelhada muda o background-image de .tactical-cell.is-current");

    const wellMap = await openWaterMapInPage({ key: "O poço azul", seed: seedUp, river: true });
    await wellMap.getByRole("button", { name: "Exportar para os jogadores" }).click();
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
      check(await playerMap.getAttribute("data-map-theme") === "agua", "Jogadores (O poço azul): data-map-theme=\"agua\"");
      check(await playerMap.getAttribute("data-map-ground") === "fundo", "Jogadores (O poço azul): data-map-ground=\"fundo\"");
      check(await playerMap.getAttribute("data-map-flow") === "up", "Jogadores (O poço azul): data-map-flow=\"up\"");
      const legend = playerMap.locator(".tactical-legend");
      await playerMap.getByRole("button", { name: "Terreno" }).click();
      check(await legend.getByText("Bolha de ar", { exact: true }).isVisible(), "Jogadores (O poço azul): legenda tem Bolha de ar");
      check(await legend.getByText("Correnteza", { exact: true }).isVisible(), "Jogadores (O poço azul): legenda tem Correnteza");
      const playerFits = await playerMap.evaluate((el) =>
        [document.documentElement, el, el.querySelector(".tactical-map-fullscreen-panel"),
          el.querySelector(".tactical-map-content")].every((node) => node.scrollWidth <= node.clientWidth)
      );
      check(playerFits, "Jogadores (O poço azul): nenhuma rolagem horizontal em 390x844");
      await captureEtapa3b(player.page, "jogadores-poco-azul");
    } finally {
      await player.context.close();
    }

    await page.evaluate(async () => {
      document.querySelector(".tactical-map-fullscreen[open]")?.close();
      const { createFireTacticalMap } = await import("/megadungeon/src/planes/fireMaps.js");
      const { openTacticalMapFullscreen } = await import("/megadungeon/src/tacticalMapRenderer.js");
      const { createStandaloneTacticalState } = await import("/megadungeon/src/tacticalEncounterSession.js");
      const fireMap = createFireTacticalMap({
        kind: "combat",
        title: "Fornalha vazia",
        id: "floor-31-fire-1",
        node: { resolvedEncounter: { items: [{ kind: "creature", creatureId: "uraghian-adulto", quantity: 1 }] } }
      }, { seed: "qa-fogo-check", river: false });
      openTacticalMapFullscreen(fireMap, { state: createStandaloneTacticalState(fireMap.scene, 6) });
    });
    const fireMapEl = page.locator(".tactical-map-fullscreen[open]");
    await fireMapEl.waitFor();
    check(await fireMapEl.getAttribute("data-map-theme") === "fogo", "Mapa do Fogo continua com data-map-theme=\"fogo\"");
    check(await fireMapEl.getAttribute("data-map-ground") === null, "Mapa do Fogo continua sem data-map-ground");
    check(await fireMapEl.getAttribute("data-map-flow") === null, "Mapa do Fogo continua sem data-map-flow");
  } finally {
    await context.close();
  }
}

function readMapTerrain(map) {
  return map.locator(".tactical-cell").evaluateAll((cells) =>
    cells.map((cell) => cell.className)
  );
}

async function checkPlayerMapMatches(browser, map, label) {
  await map.getByRole("button", { name: "Exportar para os jogadores" }).click();
  const linkDialog = map.page().locator(".tactical-share-dialog[open][data-player-link]");
  const link = await linkDialog.getAttribute("data-player-link");
  const terrain = JSON.stringify(await readMapTerrain(map));
  // O link troca os ids e esconde as siglas dos inimigos: valem o tipo, o lugar e o tamanho.
  const readPieces = async (target) => JSON.stringify((await target.locator(".tactical-piece[data-piece-id]").evaluateAll((elements) =>
    elements.map((el) => [["is-boss", "is-enemy", "is-ally"].find((name) => el.classList.contains(name)), ...["--piece-x", "--piece-y", "--piece-width", "--piece-height"].map((name) => el.style.getPropertyValue(name))].join(" "))
  )).sort());
  const pieces = await readPieces(map);
  await map.page().keyboard.press("Escape");
  await linkDialog.waitFor({ state: "detached" });

  const player = await openFreshContext(browser);
  try {
    await player.page.goto(link);
    const playerMap = player.page.locator(".tactical-map-fullscreen[open]");
    await playerMap.waitFor();
    check(JSON.stringify(await readMapTerrain(playerMap)) === terrain, `${label}: terreno igual no link dos jogadores`);
    const playerPieces = await readPieces(playerMap);
    check(playerPieces === pieces, `${label}: peças iguais no link dos jogadores (${pieces} e ${playerPieces})`);
  } finally {
    await player.context.close();
  }
}

// Sessão de 6 personagens parada num andar do fogo, com a pressão pedida.
function createFireSession(floor, pressure = null) {
  const state = createPlanesState();
  state.initialize({ seed: `qa-etapa-2d-${floor}`, partySize: 6 });
  state.initialize({}, { ...state.exportSessionState(), floor });
  if (!state.enterPlane("fogo")) throw new Error(`A sessão de QA não entrou no andar ${floor}.`);
  if (pressure !== null) state.initialize({}, { ...state.exportSessionState(), pressure });
  return state;
}

async function checkPlanes41to50(browser) {
  if (CAPTURE_ETAPA_2D) await mkdir(ETAPA_2D_PREVIEWS, { recursive: true });
  const { context, page } = await openFreshContext(browser);
  const boss = page.locator(".planes-event.is-boss");
  const powers = page.locator(".planes-event.is-boss .planes-boss-powers");
  const combat = page.locator("dialog.planes-combat-dialog[open]");
  const map = page.locator(".tactical-map-fullscreen[open]");
  const freeMeeple = page.locator(".planes-tray .planes-meeple:not(.is-away):not(.is-tired)").first();
  const startBoss = async () => {
    await freeMeeple.click();
    await boss.locator(".planes-event-hit").click();
    await boss.locator(".planes-go").click();
    await combat.waitFor();
  };
  const leaveCombat = async (name) => {
    await combat.getByRole("button", { name, exact: true }).click();
    await combat.waitFor({ state: "detached" });
  };
  const openMap = async () => {
    await combat.getByRole("button", { name: "Abrir mapa tático" }).click();
    await map.waitFor();
  };
  const closeMap = async () => {
    await page.keyboard.press("Escape");
    await map.waitFor({ state: "hidden" });
  };
  const enemies = () => map.locator('.tactical-piece[data-piece-id^="creature:"]').count();
  const contain = async (label) => {
    await freeMeeple.click();
    await page.locator("[data-contain-hit]").click();
    await page.locator("[data-contain-go]").click();
    const dialog = page.locator("dialog.planes-dialog[open]");
    await dialog.getByRole("button", { name: label, exact: true }).click();
    await dialog.waitFor({ state: "detached" });
  };
  const powersText = (pressure, started) => [
    ...(pressure === 0
      ? ["Pressão Nula: o chefe luta sem poderes extras."]
      : [`Poderes da pressão ${PRESSURE_LEVELS[pressure].name}`, ...BOSS_PRESSURE_POWERS.slice(0, pressure)]),
    ...(started ? ["Vale a pressão do começo da luta."] : pressure > 0 ? ["Conter o plano tira um poder por degrau."] : [])
  ];
  const readPowers = (block) => block.locator("p, li").allTextContents();
  const samePowers = async (block, pressure, started) =>
    JSON.stringify(await readPowers(block)) === JSON.stringify(powersText(pressure, started));

  try {
    page.on("dialog", (dialog) => dialog.accept());

    // Salão do 41 salvo quando os andares estavam em construção
    const hall41 = createPlanesState();
    hall41.initialize({ seed: "qa-etapa-2d-salao", partySize: 6 });
    hall41.initialize({}, { ...hall41.exportSessionState(), floor: 41 });
    await page.goto(PREVIEW_URL);
    await page.locator("#rangeDialog[open]").waitFor();
    await importSessionViaFile(page, buildPlanesSessionCode(hall41));
    await page.locator(".planes-hall").waitFor();
    await page.locator('[data-door="luz"]').click();
    check(await page.getByRole("button", { name: "Atravessar: andar 41", exact: true }).isEnabled(), "Salão do 41 deixa atravessar as outras portas");
    await page.getByRole("button", { name: "Fechar a porta", exact: true }).click();
    await page.locator('[data-door="fogo"]').click();
    await page.getByRole("button", { name: "Atravessar: andar 41", exact: true }).click();
    await page.locator(".planes-floor").waitFor();
    const floor41 = await page.locator(".planes-floor").innerText();
    check(floor41.includes("CD 26") && floor41.includes("ND 11"), "Andar 41 mostra CD 26 e ND 11");

    await loadFireDay(page, createFireSession(44, 4));
    check(await page.locator(".planes-event").count() === 7, "Andar 44 tem 7 cartões");
    check(await page.locator(".planes-event").evaluateAll((cards) =>
      cards.every((card) => card.scrollHeight <= card.clientHeight && card.scrollWidth <= card.clientWidth)), "Andar 44 sem cartão cortado");
    await capture2d(page, "andar-44-cheio");

    // Chefe do 45
    await loadFireDay(page, createFireSession(45, 4));
    const card45 = await boss.innerText();
    check(["O Mestre da Forja", "Gigante do Fogo · ND 13", "O gigante tira a bigorna do fogo com a mão nua. Os martelos da forja param, um por um."]
      .every((text) => card45.includes(text)) && await powers.count() === 0, "Cartão do 45 tem título, livro, ND e narração, sem poderes de pressão");
    await capture2d(page, "cartao-45");
    await startBoss();
    check(await combat.locator(".planes-boss-powers").count() === 0, "Janela do 45 não mostra poderes de pressão");
    await openMap();
    await checkFireMap(map, ["Grande forja", 28, 18]);
    await capture2d(page, "mapa-45");
    await checkPlayerMapMatches(browser, map, "Mapa do 45");
    await closeMap();

    // Chefe do 50 nas cinco pressões, no cartão e na janela
    for (let pressure = 0; pressure <= 4; pressure += 1) {
      const name = PRESSURE_LEVELS[pressure].name;
      await loadFireDay(page, createFireSession(50, pressure));
      const card50 = await boss.innerText();
      check(["O Coração da Fornalha", "Serpentaar · ND 15", "O lago de piche se mexe."].every((text) => card50.includes(text)),
        `Cartão do 50 em ${name} tem título, livro, ND e narração`);
      check(await samePowers(powers, pressure, false), `Cartão do 50 em ${name}: poderes antes da luta (${await readPowers(powers)})`);
      if (pressure === 0) await capture2d(page, "cartao-50-nula");
      if (pressure === 4) await capture2d(page, "cartao-50-extrema");
      await startBoss();
      check(await samePowers(combat.locator(".planes-boss-powers"), pressure, true), `Janela do 50 em ${name}: poderes do começo da luta`);
      if (pressure === 4) await capture2d(page, "ficha-50-extrema");
    }

    // Os avisos recolhem ao toque e ficam assim até o fim da luta
    const toggle = combat.locator(".planes-notices-toggle");
    const notices = combat.locator(".planes-combat-phenomena, .planes-boss-narration, .planes-boss-powers");
    const readNotices = async () => {
      if (await toggle.count() !== 1) return "sem botão";
      const shown = await notices.evaluateAll((els) => els.filter((el) => el.checkVisibility()).length);
      return `${await toggle.getAttribute("aria-expanded")} ${shown}`;
    };
    check(await readNotices() === "true 3", `A luta começa com os avisos abertos (${await readNotices()})`);
    if (await toggle.count() === 1) {
      await toggle.click();
      check(await readNotices() === "false 0", `O toque recolhe os avisos (${await readNotices()})`);
      const label = await toggle.locator("strong").innerText();
      check(label === "Fumaça densa · Colunas de chamas · Poderes da pressão Extrema", `Recolhido, o botão mostra os títulos (${label})`);
      for (const viewport of [{ width: 390, height: 844 }, VIEWPORT]) {
        await page.setViewportSize(viewport);
        const box = await toggle.evaluate((el) => ({ height: el.getBoundingClientRect().height, cut: el.scrollWidth > el.clientWidth }));
        check(box.height >= 44 && !box.cut, `Botão dos avisos cabe em ${viewport.width} (${JSON.stringify(box)})`);
      }
      check(await combat.locator(".planes-combat-sheet .creature-health-unit").first().evaluate((el) => {
        const box = el.getBoundingClientRect();
        return el.contains(document.elementFromPoint(box.left + box.width / 2, box.bottom - 4));
      }), "Com os avisos recolhidos, os PV do chefe aparecem sem rolar");
      await capture2d(page, "ficha-50-extrema-recolhida");
      await leaveCombat("Voltar ao andar");
      await boss.locator(".planes-go").click();
      await combat.waitFor();
      check(await readNotices() === "false 0", "Reabrir a mesma luta mantém os avisos recolhidos");
      await toggle.click();
      check(await readNotices() === "true 3", "Outro toque abre os avisos");
      await toggle.click();
    }

    // Extrema: mapa com as Salamandras; perder, conter e voltar sem elas
    await openMap();
    await checkFireMap(map, ["Lago de piche", 30, 20]);
    check(await enemies() === 3, `Mapa do 50 em Extrema tem o chefe e as duas Salamandras (achou ${await enemies()})`);
    await capture2d(page, "mapa-50");
    await checkPlayerMapMatches(browser, map, "Mapa do 50");
    await closeMap();
    await leaveCombat("Não venceram");
    await contain("Sucesso: desce 1");
    check(await samePowers(powers, 3, false), "Conter antes da luta tira um poder do cartão");
    await startBoss();
    // Fumaça e colunas valem só no primeiro combate do dia: sobram narração e poderes.
    check(await readNotices() === "true 2", `Nova tentativa começa com os avisos abertos (${await readNotices()})`);
    const sheet = await combat.locator(".encounter-detail-card").first().innerText();
    check(/fort \+35/i.test(sheet) && sheet.includes("seis esferas") && /alimentado pela pressão/i.test(sheet)
      && !/resfriamento forçado/i.test(sheet), "Ficha do 50 em Pesada: Fort +35, seis esferas e sem Resfriamento Forçado");
    await openMap();
    check(await enemies() === 1, `Mapa do 50 em Pesada só tem o chefe (achou ${await enemies()})`);
    await closeMap();

    // Dano, conter com a luta começada, recarregar, perder e continuar
    const health = combat.locator(".creature-health-unit").first();
    const fullHealth = await health.innerText();
    // Um inimigo sozinho já vem marcado.
    if (await health.getAttribute("aria-pressed") !== "true") await health.click();
    await combat.getByLabel("Quantidade de PV").fill("100");
    await combat.getByRole("button", { name: "Aplicar dano" }).click();
    const damaged = await health.innerText();
    check(damaged !== fullHealth && damaged.includes("650/750"), `Dano no chefe do 50 (${damaged})`);
    await leaveCombat("Voltar ao andar");
    await contain("Sucesso: desce 1");
    check(await samePowers(powers, 3, true), "Conter com a luta começada não muda os poderes");
    await resumePlanes(page);
    check(await samePowers(powers, 3, true), "Recarregar com a luta começada mantém os poderes");
    await boss.locator(".planes-go").click();
    await combat.waitFor();
    check((await health.innerText()).includes("650/750"), "Recarregar mantém os PV do chefe do 50");
    await leaveCombat("Não venceram");
    await resumePlanes(page);
    check(await samePowers(powers, 2, false), "Depois da derrota, o cartão volta a mostrar a pressão atual");
    await startBoss();
    check((await health.innerText()).includes("650/750") && await samePowers(combat.locator(".planes-boss-powers"), 2, true),
      "Nova tentativa: chefe ferido e com os poderes da pressão atual");

    // Vitória e salão do 51
    await combat.getByRole("button", { name: "Venceram", exact: true }).click();
    check(await combat.getByRole("heading", { name: "O plano foi vencido", exact: true }).isVisible()
      && await combat.getByText("O grupo venceu o último andar dos Planos Elementais. A expedição termina no salão das portas.", { exact: true }).isVisible(),
    "Vitória no 50 fala do último andar");
    await capture2d(page, "vitoria-50");
    await leaveCombat("Voltar ao salão");
    const hallFloor = page.locator(".planes-hall-floor");
    // Esta sessão só tem um plano vencido, como a de quem começou no 46.
    check((await hallFloor.innerText()).includes("Os andares 46 a 50 foram vencidos."), "Salão do 51 avisa que os andares foram vencidos");
    check(JSON.stringify(await hallFloor.getByRole("button").allTextContents()) === JSON.stringify(["Encerrar expedição"]), "Salão do 51 só tem Encerrar expedição");
    await capture2d(page, "salao-51");
    for (const { id } of PLANE_DOORS) {
      const door = page.locator(`[data-door="${id}"]`);
      const box = await door.boundingBox();
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
      check(await door.evaluate((el) => getComputedStyle(el).backgroundColor) === "rgba(0, 0, 0, 0)", `Salão do 51: a porta ${id} não ganha fundo sob o ponteiro`);
      await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
      await door.evaluate((el) => el.focus());
      await page.keyboard.press("Enter");
      check(await page.locator(".planes-hall.has-selection, .planes-hall-go").count() === 0, `Salão do 51: a porta ${id} não abre por toque nem teclado`);
    }
    await page.getByRole("button", { name: "Encerrar expedição", exact: true }).click();
    await page.locator("#rangeDialog[open]").waitFor();
    check(await page.locator("#resumeSection").isHidden(), "Encerrar no salão do 51 limpa o salvamento de teste");

    // Cartão do 50 em Extrema, com os 6 enviados, em todas as telas
    const full = createFireSession(50, 4);
    full.send(full.getSnapshot().characters.map(({ id }) => id), "floor-50-boss");
    await loadFireDay(page, full);
    for (const viewport of [VIEWPORT, { width: 1920, height: 945 }, { width: 1138, height: 640 }, { width: 712, height: 1138 }, { width: 390, height: 844 }]) {
      await page.setViewportSize(viewport);
      const layout = await boss.evaluate((card) => {
        const parts = [...card.children].filter((el) => !el.matches(".planes-event-hit")).map((el) => el.getBoundingClientRect());
        const go = card.querySelector(".planes-go").getBoundingClientRect();
        // O rodapé fica fixo: o botão precisa estar acima dele.
        const reach = document.elementFromPoint(go.left + go.width / 2, go.bottom - 2);
        return {
          cut: card.scrollHeight > card.clientHeight || card.scrollWidth > card.clientWidth,
          overlaps: parts.some((box, index) => index > 0 && box.height > 0 && box.top < parts[index - 1].bottom - 1),
          sideways: document.documentElement.scrollWidth > window.innerWidth,
          goVisible: Boolean(reach?.closest(".planes-go"))
        };
      });
      check(!layout.cut && !layout.overlaps && !layout.sideways && (viewport.height !== 640 || layout.goVisible),
        `Cartão do 50 em Extrema, ${viewport.width}×${viewport.height}: nada cortado e "Começar" à vista (${JSON.stringify(layout)})`);
      await capture2d(page, `cartao-50-extrema-6-${viewport.width}x${viewport.height}`);
    }
  } finally {
    await context.close();
  }
}

async function main() {
  const browser = await chromium.launch({ executablePath: CHROME_PATH, args: ["--no-sandbox"] });
  try {
    const task5 = await openFreshContext(browser);
    try {
      task5.page.on("dialog", (dialog) => dialog.accept());
      await checkSuspiciousRevelations(task5.page);
      await checkGuardedTreasure(task5.page);
      await checkOldSession(task5.page);
      await checkFullFireFloor(task5.page);
      await checkPlaneColors(task5.page);
    } finally {
      await task5.context.close();
    }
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
    await checkRangeCardSymbols(page);

    // Começar Planos
    await page.locator('[data-range="planes-31-50"]').click();
    await page.locator("#rangeConfirm").click();
    await page.locator("#rangeDialog").waitFor({ state: "hidden" });
    await page.locator(".planes-hall").waitFor();
    await page.getByRole("button", { name: "Seguir sem missões", exact: true }).click();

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

    // Salão: 6 portas com nome acessível; cada uma mostra seu texto; todas atravessam; Fechar a porta volta; Encerrar expedição não aparece no 31
    const doors = [
      { label: "Porta do Plano do Fogo", text: "O suor seca antes de escorrer.", playable: true },
      { label: "Porta do Plano da Água", text: "O chão está molhado", playable: true },
      { label: "Porta do Plano da Terra", text: "O chão treme de leve", playable: true },
      { label: "Porta do Plano do Ar", text: "O vento assobia por baixo da porta", playable: true },
      { label: "Porta do Plano das Trevas", text: "A luz das tochas se inclina", playable: true },
      { label: "Porta do Plano da Luz", text: "Não existem sombras aqui.", playable: true }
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
    await reloadSaved(page);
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
    check((await page.locator('#partyPicker [data-party-id]').count()) === 6
      && (await page.locator('#partyPicker [aria-pressed="true"]').count()) === 6
      && (await page.locator(".planes-tray .planes-meeples .planes-meeple").count()) === 6, "O campo de jogadores vai até 6");
    await page.locator('#partyPicker [data-party-id="verde"]').click();
    await page.locator('#partyPicker [data-party-id="vermelho"]').click();
    check((await page.locator("#partyPicker legend").innerText()).trim() === "Quem está na mesa: 4 jogadores", "Legenda mostra 4 jogadores");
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
    await reloadSaved(page);
    await page.locator("#rangeDialog[open]").waitFor();
    await page.locator("#resumeExpedition").click();
    await page.locator("#rangeDialog").waitFor({ state: "hidden" });
    await page.locator(".planes-floor").waitFor();
    check((await page.locator('.planes-hold .planes-seats .planes-meeple[data-character-id="cinza"]').count()) === 1, "Recarregar mantém personagem enviado em conter");
    const fireBg = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--page").trim());
    check(fireBg.toLowerCase() === "#17100d", `Recarregar no andar do fogo aplica tema do fogo (${fireBg})`);

    // Sessão montada com 7 eventos e 8 personagens em 1138x712.
    const layoutPage = await context.newPage();
    layoutPage.on("pageerror", (error) => pageErrors.push(error.message));
    layoutPage.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });
    layoutPage.on("dialog", (dialog) => dialog.accept());
    await layoutPage.setViewportSize({ width: 1138, height: 712 });
    await layoutPage.goto(PREVIEW_URL);
    await layoutPage.locator("#rangeDialog[open]").waitFor();
    const floor34Code = buildPlanesSessionCode(createFireFloor("qa-floor-34", 34, 8));
    await importSessionViaFile(layoutPage, floor34Code);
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

    check(layoutMetrics.containerScrollY <= 0 && layoutMetrics.containerScrollX <= 0, `1138x712 com 7 eventos e 8 personagens sem rolagem no #container (X=${layoutMetrics.containerScrollX}, Y=${layoutMetrics.containerScrollY})`);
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

    // Tarefa 4: Combates, desafios, chefes e percurso completo 31 a 40
    const runPage = await context.newPage();
    runPage.on("pageerror", (error) => pageErrors.push(error.message));
    runPage.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });
    await runPage.setViewportSize(VIEWPORT);
    await runPage.goto(PREVIEW_URL);
    await runPage.locator("#rangeDialog[open]").waitFor();
    runPage.once("dialog", (dialog) => dialog.accept());
    // O desafio é feito no 2º dia e conta as linhas: a seed escolhida não tem o rio de lava nesse dia.
    const runState = createPlanesState();
    for (let attempt = 0, river = true; river; attempt += 1) {
      const seed = `qa-percurso-${attempt}`;
      const preview = createFireFloor(seed, 31, 6);
      preview.endDay();
      river = preview.getSnapshot().riverEventId !== null;
      if (!river) runState.initialize({ seed, partySize: 6 });
    }
    await importSessionViaFile(runPage, buildPlanesSessionCode(runState));
    await runPage.locator("#rangeDialog").waitFor({ state: "hidden" });
    await runPage.locator(".planes-hall").waitFor();

    // Garantir 6 jogadores no campo
    await runPage.locator("#settingsToggle").click();
    for (const btn of await runPage.locator('#partyPicker [aria-pressed="false"]').all()) {
      await btn.click();
    }
    await runPage.locator("#settingsToggle").click();

    await runPage.getByRole("button", { name: "Porta do Plano do Fogo" }).click();
    await runPage.getByRole("button", { name: "Atravessar: andar 31" }).click();
    await runPage.locator(".planes-floor").waitFor();

    const combatCards = runPage.locator(".planes-event").filter({ hasText: "Combate" });
    const challengeCards = runPage.locator(".planes-event").filter({ hasText: "Desafio de perícias" });
    const combat1 = combatCards.nth(0);
    const combat2 = combatCards.nth(1);
    const challenge1 = challengeCards.nth(0);

    // 4.1 Combate com 3 enviados: mapa com 3 jogadores e todos inimigos, dano em 2, rolagem mantida, recarregar, Não venceram, encerrar dia zera PV
    await runPage.locator('.planes-tray .planes-meeple[data-character-id="azul"]').click();
    await runPage.locator('.planes-tray .planes-meeple[data-character-id="cinza"]').click();
    await runPage.locator('.planes-tray .planes-meeple[data-character-id="amarelo"]').click();
    await combat1.locator(".planes-event-hit").click();
    await combat1.locator(".planes-go").click();

    const combatDialog = runPage.locator("dialog.archipelago-dialog.archipelago-encounter-dialog[open]");
    await combatDialog.waitFor();
    check((await combatDialog.locator(".archipelago-encounter-layout").count()) === 1, "Combate usa archipelago-encounter-layout");
    check((await combatDialog.locator(".archipelago-encounter-body").count()) === 1, "Combate usa archipelago-encounter-body");
    check((await combatDialog.locator(".archipelago-encounter-footer").count()) === 1, "Combate usa archipelago-encounter-footer");
    check((await combatDialog.locator(".planes-dialog-who .planes-meeple").count()) === 3, "Cabeçalho do combate mostra 3 meeples enviados");
    check((await combatDialog.locator("[data-encounter-reroll]").count()) === 0, "Combate dos Planos não tem botão de rerrolar");

    // Mapa tático tem 3 jogadores e todos os inimigos
    await combatDialog.getByRole("button", { name: "Abrir mapa tático" }).click();
    const tacMap = runPage.locator(".tactical-map-fullscreen-panel");
    await tacMap.waitFor();
    const partyPieces = await tacMap.locator('.tactical-piece[data-piece-id^="party"]').count();
    const enemyPieces = await tacMap.locator('.tactical-piece[data-piece-id^="creature:"]').count();
    check(partyPieces === 3, `Mapa tático do combate com 3 enviados mostra 3 jogadores (achou ${partyPieces})`);
    check(enemyPieces >= 2, `Mapa tático mostra os inimigos do combate (achou ${enemyPieces})`);
    const firePlace = await combat1.locator("h3").textContent();
    await checkFireMap(runPage.locator(".tactical-map-fullscreen[open]"), FIRE_MAPS[firePlace]);
    const initialPieces = JSON.stringify(await readPiecePositions(tacMap));
    await runPage.keyboard.press("Escape");
    await tacMap.waitFor({ state: "hidden" });

    await combatDialog.getByRole("button", { name: "Abrir mapa tático" }).click();
    await tacMap.waitFor();
    check(JSON.stringify(await readPiecePositions(tacMap)) === initialPieces,
      "Fechar e reabrir mantém a posição de todas as peças no andar 31");
    await runPage.keyboard.press("Escape");
    await tacMap.waitFor({ state: "hidden" });

    // Rolar ficha e aplicar dano em dois inimigos sem perder a rolagem
    const hp0Before = await combatDialog.locator(".creature-health-unit").nth(0).innerText();
    const hp1Before = await combatDialog.locator(".creature-health-unit").nth(1).innerText();
    const scrollInfo = await combatDialog.evaluate((dlg) => {
      const candidates = [
        dlg.querySelector(".archipelago-encounter-body"),
        dlg.querySelector(".encounter-detail-panel"),
        dlg.querySelector(".encounter-list-panel")
      ].filter(Boolean);
      const target = candidates.find((el) => el.scrollHeight > el.clientHeight);
      if (!target) return { found: false, before: 0 };
      target.scrollTop = 45;
      return { found: true, className: target.className, before: target.scrollTop };
    });
    await combatDialog.locator(".creature-health-unit").nth(0).click();
    await combatDialog.getByLabel("Quantidade de PV").fill("10");
    await combatDialog.getByRole("button", { name: "Aplicar dano" }).click();
    if (scrollInfo.found) {
      const scrollAfter = await combatDialog.evaluate((dlg) => {
        const candidates = [
          dlg.querySelector(".archipelago-encounter-body"),
          dlg.querySelector(".encounter-detail-panel"),
          dlg.querySelector(".encounter-list-panel")
        ].filter(Boolean);
        const target = candidates.find((el) => el.scrollHeight > el.clientHeight);
        return target ? target.scrollTop : 0;
      });
      check(Math.abs(scrollAfter - scrollInfo.before) <= 2, `Aplicar dano mantém a rolagem da ficha (${scrollInfo.before} -> ${scrollAfter})`);
    }

    await combatDialog.locator(".creature-health-unit").nth(1).click();
    await combatDialog.getByLabel("Quantidade de PV").fill("10");
    await combatDialog.getByRole("button", { name: "Aplicar dano" }).click();
    const hp0Damaged = await combatDialog.locator(".creature-health-unit").nth(0).innerText();
    const hp1Damaged = await combatDialog.locator(".creature-health-unit").nth(1).innerText();
    check(hp0Damaged !== hp0Before && hp1Damaged !== hp1Before, "Dano aplicado em dois inimigos do combate");

    // Voltar ao andar -> Continuar -> recarregar -> Continuar mantém dano
    await combatDialog.getByRole("button", { name: "Voltar ao andar" }).click();
    await combatDialog.waitFor({ state: "detached" });
    check((await combat1.locator(".planes-go").textContent()) === "Continuar", "Voltar ao andar mantém combate com Continuar");

    await runPage.waitForTimeout(250);
    await runPage.reload();
    await runPage.locator("#rangeDialog[open]").waitFor();
    await runPage.locator("#resumeExpedition").click();
    await runPage.locator("#rangeDialog").waitFor({ state: "hidden" });
    await runPage.locator(".planes-floor").waitFor();
    await combat1.locator(".planes-go").click();
    await combatDialog.waitFor();
    const hp0AfterReload = await combatDialog.locator(".creature-health-unit").nth(0).innerText();
    const hp1AfterReload = await combatDialog.locator(".creature-health-unit").nth(1).innerText();
    check(hp0AfterReload.split("\n")[0] === hp0Damaged.split("\n")[0], `Recarregar mantém dano no inimigo 1 (${hp0Damaged} vs ${hp0AfterReload})`);
    check(hp1AfterReload.split("\n")[0] === hp1Damaged.split("\n")[0], `Recarregar mantém dano no inimigo 2 (${hp1Damaged} vs ${hp1AfterReload})`);

    await combatDialog.getByRole("button", { name: "Abrir mapa tático" }).click();
    await tacMap.waitFor();
    check(JSON.stringify(await readPiecePositions(tacMap)) === initialPieces,
      "Recarregar e continuar mantém a posição de todas as peças no andar 31");
    await runPage.keyboard.press("Escape");
    await tacMap.waitFor({ state: "hidden" });

    // Não venceram mantém dano e deixa enviados exaustos
    await combatDialog.getByRole("button", { name: "Não venceram" }).click();
    await combatDialog.waitFor({ state: "detached" });
    check((await runPage.locator(".planes-tray .planes-meeple.is-tired").count()) === 3, "Não venceram deixa os 3 enviados exaustos");

    // Encerrar o dia recupera PV dos inimigos
    await runPage.getByRole("button", { name: "Encerrar o dia" }).click();
    await runPage.locator("dialog.planes-dialog[open]").waitFor();
    await runPage.locator("dialog.planes-dialog").getByRole("button", { name: "Encerrar o dia" }).click();
    await runPage.locator("dialog.planes-dialog[open]").waitFor({ state: "detached" });

    await runPage.locator('.planes-tray .planes-meeple[data-character-id="azul"]').click();
    await combat1.locator(".planes-event-hit").click();
    await combat1.locator(".planes-go").click();
    await combatDialog.waitFor();
    check((await combatDialog.locator(".creature-health-unit").nth(0).innerText()) === hp0Before, "Encerrar o dia restaura PV dos inimigos");
    await combatDialog.locator(".creature-health-unit").nth(0).click();
    await combatDialog.getByLabel("Quantidade de PV").fill("10");
    await combatDialog.getByRole("button", { name: "Aplicar dano" }).click();
    const c1Damaged = await combatDialog.locator(".creature-health-unit").nth(0).innerText();
    await combatDialog.getByRole("button", { name: "Voltar ao andar" }).click();
    await combatDialog.waitFor({ state: "detached" });

    // 4.2 Dois combates começados ao mesmo tempo sem misturar dano nem peças
    await runPage.locator('.planes-tray .planes-meeple[data-character-id="cinza"]').click();
    await runPage.locator('.planes-tray .planes-meeple[data-character-id="amarelo"]').click();
    await combat2.locator(".planes-event-hit").click();
    await combat2.locator(".planes-go").click();
    await combatDialog.waitFor();
    await combatDialog.locator(".creature-health-unit").nth(0).click();
    await combatDialog.getByLabel("Quantidade de PV").fill("10");
    await combatDialog.getByRole("button", { name: "Aplicar dano" }).click();
    const c2Damaged = await combatDialog.locator(".creature-health-unit").nth(0).innerText();
    await combatDialog.getByRole("button", { name: "Abrir mapa tático" }).click();
    await tacMap.waitFor();
    check((await tacMap.locator('.tactical-piece[data-piece-id^="party"]').count()) === 2, "Segundo combate tem 2 jogadores no mapa");
    await runPage.keyboard.press("Escape");
    await tacMap.waitFor({ state: "hidden" });
    await combatDialog.getByRole("button", { name: "Voltar ao andar" }).click();
    await combatDialog.waitFor({ state: "detached" });

    // Reabrir combate 1 e verificar que dano e peças não misturaram
    await combat1.locator(".planes-go").click();
    await combatDialog.waitFor();
    check((await combatDialog.locator(".creature-health-unit").nth(0).innerText()) === c1Damaged, "Combate 1 mantém seu próprio dano");
    await combatDialog.getByRole("button", { name: "Abrir mapa tático" }).click();
    await tacMap.waitFor();
    check((await tacMap.locator('.tactical-piece[data-piece-id^="party"]').count()) === 1, "Combate 1 mantém 1 jogador no mapa");
    await runPage.keyboard.press("Escape");
    await tacMap.waitFor({ state: "hidden" });
    await combatDialog.getByRole("button", { name: "Venceram", exact: true }).click();
    await combatDialog.waitFor({ state: "detached" });

    // Vencer combate 2 também
    await combat2.locator(".planes-go").click();
    await combatDialog.waitFor();
    check((await combatDialog.locator(".creature-health-unit").nth(0).innerText()) === c2Damaged, "Combate 2 mantém seu próprio dano");
    await combatDialog.getByRole("button", { name: "Venceram", exact: true }).click();
    await combatDialog.waitFor({ state: "detached" });

    // 4.3 Verificar que o campo de jogadores continua 6 após sair do evento
    const partyFieldVal = await runPage.locator('#partyPicker [aria-pressed="true"]').count();
    check(partyFieldVal === 6, `Campo de jogadores mantém 6 após evento dos Planos (${partyFieldVal})`);

    // 4.4 Desafio: Esc não fecha, clique fora não fecha, perder e recomeçar, 4ª linha, corrigir marca, recarregar no meio, vencer
    await runPage.locator('.planes-tray .planes-meeple[data-character-id="preto"]').click();
    await challenge1.locator(".planes-event-hit").click();
    await challenge1.locator(".planes-go").click();
    const chDialog = runPage.locator("dialog.planes-dialog[open]");
    await chDialog.waitFor();
    await runPage.keyboard.press("Escape");
    check(await chDialog.isVisible(), "Esc não fecha a janela do desafio");
    await runPage.mouse.click(5, 5);
    check(await chDialog.isVisible(), "Clique fora não fecha a janela do desafio");

    // Perder com 2 falhas e recomeçar
    await chDialog.locator(".planes-test").nth(0).getByRole("button", { name: "Falha" }).click();
    await chDialog.locator(".planes-test").nth(1).getByRole("button", { name: "Falha" }).click();
    await chDialog.getByRole("button", { name: "O desafio falhou: voltar ao andar" }).click();
    await chDialog.waitFor({ state: "detached" });
    check(!(await challenge1.evaluate((el) => el.classList.contains("is-done"))), "Desafio perdido volta para aberto");

    // Recomeçar desafio, testar 4ª linha, corrigir marca, recarregar no meio e vencer
    await runPage.locator('.planes-tray .planes-meeple[data-character-id="verde"]').click();
    await challenge1.locator(".planes-event-hit").click();
    await challenge1.locator(".planes-go").click();
    await chDialog.waitFor();
    await chDialog.locator(".planes-test").nth(0).getByRole("button", { name: "Sucesso" }).click();
    await chDialog.locator(".planes-test").nth(1).getByRole("button", { name: "Falha" }).click();
    await chDialog.locator(".planes-test").nth(2).getByRole("button", { name: "Sucesso" }).click();
    check((await chDialog.locator(".planes-test").count()) === 4, "Sucesso, falha e sucesso abrem a 4ª linha");

    // Tocar de novo limpa e fecha a 4ª linha; marcar de novo reabre
    await chDialog.locator(".planes-test").nth(2).getByRole("button", { name: "Sucesso" }).click();
    check((await chDialog.locator(".planes-test").nth(2).getByRole("button", { name: "Sucesso" }).getAttribute("aria-pressed")) === "false", "Tocar de novo limpa marca no desafio");
    check((await chDialog.locator(".planes-test").count()) === 3, "Limpar a 3ª marca remove a 4ª linha");
    await chDialog.locator(".planes-test").nth(2).getByRole("button", { name: "Sucesso" }).click();
    check((await chDialog.locator(".planes-test").count()) === 4, "Remarcar reabre a 4ª linha");

    // Recarregar no meio do desafio e continuar
    await runPage.waitForTimeout(250);
    await runPage.reload();
    await runPage.locator("#rangeDialog[open]").waitFor();
    await runPage.locator("#resumeExpedition").click();
    await runPage.locator("#rangeDialog").waitFor({ state: "hidden" });
    await runPage.locator(".planes-floor").waitFor();
    check((await challenge1.locator(".planes-go").textContent()) === "Continuar", "Desafio em andamento mostra Continuar após recarregar");
    await challenge1.locator(".planes-go").click();
    await chDialog.waitFor();
    check((await chDialog.locator(".planes-test").count()) === 4, "Continuar desafio mantém as marcas e a 4ª linha");
    await chDialog.locator(".planes-test").nth(3).getByRole("button", { name: "Sucesso" }).click();
    await chDialog.getByRole("button", { name: "Desafio vencido: voltar ao andar" }).click();
    await chDialog.waitFor({ state: "detached" });
    check(await challenge1.evaluate((el) => el.classList.contains("is-done")), "Desafio vencido fica resolvido");

    // 4.5 Percurso completo de 31 a 40 com a mesma seed
    async function finishOpenEventsOnFloor(targetPage) {
      while (true) {
        const openCards = targetPage.locator(".planes-event:not(.is-done)");
        if ((await openCards.count()) === 0) break;
        const card = openCards.first();
        const goCount = await card.locator(".planes-go").count();
        if (goCount === 0) {
          const freeMeeple = targetPage.locator(".planes-tray .planes-meeple:not(.is-away):not(.is-tired)").first();
          if ((await freeMeeple.count()) === 0) {
            await targetPage.getByRole("button", { name: "Encerrar o dia" }).click();
            const endDlg = targetPage.locator("dialog.planes-dialog[open]");
            await endDlg.waitFor();
            await endDlg.getByRole("button", { name: "Encerrar o dia" }).click();
            await endDlg.waitFor({ state: "detached" });
            continue;
          }
          await freeMeeple.click();
          await card.locator(".planes-event-hit").click();
        }
        const kind = await card.locator(".planes-event-kind").textContent();
        await card.locator(".planes-go").click();
        if (kind === "Algo suspeito") {
          const dlg = targetPage.locator("dialog.planes-suspicious-dialog[open]");
          await dlg.getByRole("button", { name: "Passou", exact: true }).click();
          await targetPage.keyboard.press("Escape");
          await dlg.waitFor({ state: "detached" });
          continue;
        }
        if (kind === "Desafio de perícias") {
          const dlg = targetPage.locator("dialog.planes-dialog[open]");
          await dlg.waitFor();
          const rows = await dlg.locator(".planes-test").count();
          for (let r = 0; r < rows; r += 1) {
            await dlg.locator(".planes-test").nth(r).getByRole("button", { name: "Sucesso" }).click();
          }
          await dlg.getByRole("button", { name: "Desafio vencido: voltar ao andar" }).click();
          await dlg.waitFor({ state: "detached" });
        } else {
          const dlg = targetPage.locator("dialog.archipelago-dialog.archipelago-encounter-dialog[open]");
          await dlg.waitFor();
          await dlg.getByRole("button", { name: "Venceram", exact: true }).click();
          if (kind === "Tesouro guardado · opcional") {
            await dlg.getByRole("heading", { name: "Tesouro conquistado" }).waitFor();
            await dlg.getByRole("button", { name: "Voltar ao andar", exact: true }).click();
          }
          await dlg.waitFor({ state: "detached" });
        }
      }
    }

    for (let floor = 31; floor <= 34; floor += 1) {
      await finishOpenEventsOnFloor(runPage);
      await runPage.getByRole("button", { name: `Descer ao andar ${floor + 1}` }).click();
      const downDlg = runPage.locator("dialog.planes-dialog[open]");
      await downDlg.waitFor();
      await downDlg.getByRole("button", { name: `Descer ao andar ${floor + 1}` }).click();
      await downDlg.waitFor({ state: "detached" });
    }

    // Andar 35: Chefe O Cão do Portão (Rhayrachay, ND 11)
    check((await runPage.locator(".header-main h1").innerText()).includes("Andar 35"), "Chegou ao andar 35");
    const boss35Text = await runPage.locator(".planes-event.is-boss").textContent();
    check(boss35Text.includes("O Cão do Portão") && boss35Text.includes("Rhayrachay") && boss35Text.includes("ND 11") && boss35Text.includes("A cota de malha negra"), "Cartão do chefe 35 mostra título, livro, ND e narração");
    await runPage.locator(".planes-tray .planes-meeple:not(.is-away):not(.is-tired)").first().click();
    await runPage.locator(".planes-event.is-boss .planes-event-hit").click();
    await runPage.locator(".planes-event.is-boss .planes-go").click();
    await combatDialog.waitFor();
    check((await combatDialog.locator(".archipelago-encounter-body").textContent()).includes("A cota de malha negra"), "Janela do chefe mostra narração no alto");
    await combatDialog.getByRole("button", { name: "Venceram", exact: true }).click();
    check((await combatDialog.textContent()).includes("O plano foi vencido"), "Venceram no chefe mostra O plano foi vencido");
    check((await runPage.locator(".header-main h1").innerText()).includes("Andar 35"), "Estado só muda ao clicar em Voltar ao salão");
    await combatDialog.getByRole("button", { name: "Voltar ao salão" }).click();
    await combatDialog.waitFor({ state: "detached" });

    // Salão em 36 -> porta do fogo fechada -> atravessar água -> andares 36..40
    await runPage.locator(".planes-hall").waitFor();
    check((await runPage.locator(".planes-hall-floor").textContent()).includes("Andares 36 a 40"), "Salão após 35 mostra Andares 36 a 40");
    await runPage.getByRole("button", { name: "Porta do Plano do Fogo, já vencido" }).click();
    check(await runPage.locator(".planes-hall-go").isDisabled(), "Porta do Fogo fica desabilitada no salão do 36");
    await runPage.getByRole("button", { name: "Porta do Plano da Água" }).click();
    await runPage.getByRole("button", { name: "Atravessar: andar 36" }).click();
    await runPage.locator(".planes-floor").waitFor();

    for (let floor = 36; floor <= 39; floor += 1) {
      await finishOpenEventsOnFloor(runPage);
      await runPage.getByRole("button", { name: `Descer ao andar ${floor + 1}` }).click();
      const downDlg = runPage.locator("dialog.planes-dialog[open]");
      await downDlg.waitFor();
      await downDlg.getByRole("button", { name: `Descer ao andar ${floor + 1}` }).click();
      await downDlg.waitFor({ state: "detached" });
    }

    // Andar 40: Chefe A Dama das Marés (Nereida, ND 12)
    check((await runPage.locator(".header-main h1").innerText()).includes("Andar 40"), "Chegou ao andar 40");
    const boss40Text = await runPage.locator(".planes-event.is-boss").textContent();
    check(boss40Text.includes("A Dama das Marés") && boss40Text.includes("Nereida") && boss40Text.includes("ND 12") && boss40Text.includes("A água sobe os degraus"), "Cartão do chefe 40 mostra título, livro, ND e narração");
    await runPage.locator(".planes-tray .planes-meeple:not(.is-away):not(.is-tired)").first().click();
    await runPage.locator(".planes-event.is-boss .planes-event-hit").click();
    await runPage.locator(".planes-event.is-boss .planes-go").click();
    await combatDialog.waitFor();
    await combatDialog.getByRole("button", { name: "Venceram", exact: true }).click();
    await combatDialog.getByRole("button", { name: "Voltar ao salão" }).click();
    await combatDialog.waitFor({ state: "detached" });

    // Salão em 41
    await runPage.locator(".planes-hall").waitFor();
    const hall41Text = await runPage.locator(".planes-hall-floor").textContent();
    check(hall41Text.includes("Andares 41 a 45") && !hall41Text.includes("em construção"), "Salão em 41 mostra Andares 41 a 45 sem aviso de construção");
    runPage.once("dialog", (dialog) => dialog.accept());
    await runPage.getByRole("button", { name: "Encerrar expedição" }).click();
    await runPage.locator("#rangeDialog[open]").waitFor();
    check(await runPage.locator("#resumeSection").isHidden(), "Encerrar expedição limpa o salvamento de teste");

    // Na mesma sessão, abrir uma faixa normal e conferir que o mapa tático usa o número de jogadores do campo (6), e não o do último evento
    const forestPartySize = await runPage.locator('#partyPicker [aria-pressed="true"]').count();
    await importSessionViaFile(runPage, buildForestSessionCode(forestPartySize));
    await runPage.locator("#rangeDialog").waitFor({ state: "hidden" });
    await runPage.locator(".node").first().click();
    await runPage.locator("#nodeDialog[open]").waitFor();
    const routeBtn = runPage.locator("#nodeDialog .route-choice");
    if ((await routeBtn.count()) > 0 && !(await routeBtn.isDisabled())) {
      await routeBtn.click();
    }
    const forestMapToggle = runPage.locator("#nodeDialog [aria-label='Abrir mapa tático']");
    check(await forestMapToggle.count() > 0, "Mapa da Floresta disponível para verificar o isolamento do tema");
    if ((await forestMapToggle.count()) > 0) {
      await forestMapToggle.click();
      await tacMap.waitFor();
      const forestPartyCount = await tacMap.locator('.tactical-piece[data-piece-id^="party"]').count();
      check(forestPartyCount === 6, `Mapa tático após sair dos Planos usa 6 jogadores do campo (achou ${forestPartyCount})`);
      const forestMap = runPage.locator(".tactical-map-fullscreen[open]");
      check(await forestMap.getAttribute("data-map-theme") === null, "Mapa da Floresta sem tema do fogo");
      const floorColor = await forestMap.locator(".tactical-cell.is-floor").first().evaluate((cell) =>
        getComputedStyle(cell).backgroundColor
      );
      check(floorColor === "rgb(142, 150, 106)", `Chão da Floresta mantém a cor original (${floorColor})`);
      await runPage.keyboard.press("Escape");
      await tacMap.waitFor({ state: "hidden" });
    }
    await runPage.close();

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

    await checkImportedFireBosses(browser);
    await checkImportedFireCombatSeeds(browser);
    await checkFirePhenomena(browser);
    await checkNightPhenomena(browser);
    await checkPlanes41to50(browser);
    await checkWaterScreen(browser);
    await checkWaterMaps(browser);
    await checkWaterFloors(browser, {
      check, openFreshContext, loadDay: loadFireDay, checkPlayerMapMatches, capture: captureEtapa3d
    });
    await checkEarthFloors(browser, {
      check, openFreshContext, loadDay: loadFireDay, checkPlayerMapMatches, capture: captureEtapaTerra
    });
    await checkAirFloors(browser, {
      check, openFreshContext, loadDay: loadFireDay, checkPlayerMapMatches, capture: captureEtapaAr
    });
    await checkDarkFloors(browser, {
      check, openFreshContext, loadDay: loadFireDay, capture: captureEtapaTrevas
    });
    await checkLightFloors(browser, {
      check, openFreshContext, loadDay: loadFireDay, checkPlayerMapMatches, capture: captureEtapaLuz
    });
    await checkMissions(browser, {
      check, openFreshContext, previewUrl: PREVIEW_URL, importSession: importSessionViaFile, loadDay: loadFireDay, capture: captureMissoes
    });
    await checkEntries(browser, {
      check, openFreshContext, previewUrl: PREVIEW_URL, loadHall, capture: captureEntradas
    });
    await checkDoneDoors(browser, {
      check, openFreshContext, loadHall, capture: captureEtapa3d
    });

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
