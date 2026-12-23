import { mkdir, readFile } from "node:fs/promises";

import { chromium } from "@playwright/test";

import { archipelago21to30Profile } from "../src/floorProfiles/archipelago21to30.js";
import { createArchipelagoState } from "../src/archipelagoState.js";
import { prepareChimeraHeads } from "../src/chimeraCombat.js";
import { dungeon1to10Profile } from "../src/floorProfiles/dungeon1to10.js";
import { resolveNodeEncounter } from "../src/encounterResolver.js";
import { forest11to20Profile as profile } from "../src/floorProfiles/forest11to20.js";
import { prepareForestExpedition, serializeForestExpedition } from "../src/forestExpedition.js";
import { createMissionGenerationContext, generateMissionOffers } from "../src/missions/missionGenerator.js";
import { createRng } from "../src/random.js";
import { decodeSessionCode, encodeSessionCode } from "../src/sessionCode.js";
import { findMapSheetProblems } from "./qaMapSheet.mjs";
import { chooseSessionFile } from "./qaSessionFile.mjs";

const APP_URL = process.env.QA_APP_URL || "http://localhost:5173/megadungeon/";
const SHOT_DIR = "tmp/previas/dano-em-grupo/depois";

const failures = [];
const pageErrors = [];

function check(condition, message) {
  if (!condition) {
    failures.push(message);
    console.error(`FALHOU: ${message}`);
  }
}

async function checkMapSheet(where, page, dialog, mapButton, options) {
  const problems = await findMapSheetProblems(page, dialog, () => dialog.getByRole("button", { name: mapButton }).click(), options);
  for (const problem of problems) check(false, `[${where}] ficha no mapa: ${problem}`);
}

function sessionFor(expedition, floor = expedition.startFloor) {
  const entry = expedition.floors.find((f) => f.floor === floor);
  return {
    v: 1,
    mode: "node-map",
    profile: profile.id,
    floor,
    depth: entry.depth,
    baseDc: entry.baseDc,
    mapSeed: expedition.seed,
    unknownPaths: false,
    forestExpedition: serializeForestExpedition(expedition),
    missions: { profileId: profile.id, selected: expedition.missions, selectionLocked: true, history: [] },
    state: { chosenByLevel: [], completed: [], attempted: [], explored: [], rested: [], elapsedMinutes: 0 }
  };
}

function buildForestSceneSession({
  fixedComposition = {
    creatures: [
      { id: "dracomante", quantity: 2 },
      { id: "lobo-das-cavernas", quantity: 2 },
      { id: "cao-do-inferno", quantity: 2 },
      { id: "espada-da-floresta", quantity: 2 }
    ],
    traps: []
  },
  contentType = "normal",
  completed = false,
  seed = "gd-1"
} = {}) {
  const expedition = prepareForestExpedition({ seed, profile, startFloor: 16, depth: 5, missions: [] });
  const entry = expedition.floors[0];
  const node = entry.levels[0][0];
  Object.assign(node, {
    type: contentType === "boss" ? "boss" : "normal",
    contentType,
    scene: null,
    resolvedEncounter: null,
    fixedComposition
  });
  if (contentType === "boss") prepareChimeraHeads(entry.levels, entry.mapSeed);
  const encounter = resolveNodeEncounter(node, { profile, mapSeed: entry.mapSeed });
  const session = sessionFor(expedition);
  session.state.resolvedEncounters = [[node.id, encounter]];
  if (completed) {
    session.state.chosenByLevel = [[0, node.id]];
    session.state.completed = [node.id];
  }
  return encodeSessionCode(session);
}

async function openPage(browser, viewport, sessionCode = null) {
  const page = await browser.newPage({ viewport, serviceWorkers: "block" });
  page.on("pageerror", (error) => pageErrors.push(error.message));
  await page.goto(APP_URL);
  await page.locator("#rangeDialog[open]").waitFor();
  if (sessionCode) {
    await chooseSessionFile(page, sessionCode);
    await page.locator("#rangeDialog").waitFor({ state: "hidden" });
  }
  return page;
}

async function openCombatNode(page, alreadyChosen = false) {
  const settings = page.locator("#settingsToggle[aria-expanded=true]");
  if (await settings.isVisible()) await settings.click();
  await page.locator(".node").first().click();
  const dialog = page.locator("#nodeDialog");
  await dialog.waitFor({ state: "visible" });
  if (!alreadyChosen) {
    await dialog.locator(".route-choice").click();
  }
  const combatBtn = dialog.getByRole("button", { name: /Mostrar criaturas/ });
  if (await combatBtn.isVisible()) {
    await combatBtn.click();
  }
  return dialog;
}

async function verifyMainDesktopFlow(browser) {
  const sessionCode = buildForestSceneSession();
  const page = await openPage(browser, { width: 1138, height: 712 }, sessionCode);
  try {
    const dialog = await openCombatNode(page);
    const bar = dialog.locator(".group-health-bar");
    await bar.waitFor({ state: "visible" });

    const typeSelect = dialog.getByLabel("Tipo de dano");
    const amountInput = dialog.getByLabel("Quantidade de PV");
    const damageBtn = dialog.getByRole("button", { name: "Aplicar dano" });
    const halfBtn = dialog.getByRole("button", { name: "Aplicar metade do dano" });
    const undoBtn = dialog.getByRole("button", { name: "Desfazer último lançamento" });

    const unit = (key) => dialog.locator(`.creature-health-unit[data-unit-key="${key}"]`);

    // 1. Marcar uma de cada (0:0 D1, 1:0 L1, 2:0 C1, 3:0 E1), 25 e Fogo
    await unit("0:0").click();
    await unit("1:0").click();
    await unit("2:0").click();
    await unit("3:0").click();
    await amountInput.fill("25");
    await typeSelect.selectOption("fire");

    check((await unit("0:0").innerText()).includes("−15 · metade −2"), `Previsto D1 esperado "−15 · metade −2", obtido "${await unit("0:0").innerText()}"`);
    check((await unit("1:0").innerText()).includes("−25 · metade −12"), `Previsto L1 esperado "−25 · metade −12", obtido "${await unit("1:0").innerText()}"`);
    check((await unit("2:0").innerText()).includes("imune"), `Previsto C1 esperado "imune", obtido "${await unit("2:0").innerText()}"`);
    check((await unit("3:0").innerText()).includes("−37 · metade −18"), `Previsto E1 esperado "−37 · metade −18", obtido "${await unit("3:0").innerText()}"`);

    await page.screenshot({ path: `${SHOT_DIR}/1138x712-marcado.png` });

    // 2. Verificar layout da barra (uma linha, nada cortado, tipo com pelo menos 92px, altura 48px +-1)
    const barMetrics = await dialog.evaluate(() => {
      const b = document.querySelector(".group-health-bar");
      const panel = document.querySelector(".encounter-list-panel");
      const sel = b.querySelector(".choice");
      const children = [...b.children];
      const tops = children.map((el) => Math.round(el.getBoundingClientRect().top));
      const heights = children.map((el) => Math.round(el.getBoundingClientRect().height));
      return {
        singleLine: new Set(tops).size === 1,
        barClipped: b.scrollWidth > b.clientWidth + 1,
        panelClipped: panel.scrollWidth > panel.clientWidth + 1,
        selectWidth: Math.round(sel.getBoundingClientRect().width),
        controlHeight: Math.max(...heights)
      };
    });
    check(barMetrics.singleLine, "Barra deve ficar em uma linha em 1138x712");
    check(!barMetrics.barClipped && !barMetrics.panelClipped, "Barra e coluna nao podem cortar na horizontal");
    check(barMetrics.selectWidth >= 91, `Seletor esperado com pelo menos 92px, obtido ${barMetrics.selectWidth}px`);
    check(Math.abs(barMetrics.controlHeight - 48) <= 1, `Altura da barra esperada ~48px, obtida ${barMetrics.controlHeight}px`);

    // 3. Aplicar dano
    await damageBtn.click();
    check((await unit("0:0").innerText()).includes("97/112"), `PV D1 esperado 97/112, obtido "${await unit("0:0").innerText()}"`);
    check((await unit("1:0").innerText()).includes("48/73"), `PV L1 esperado 48/73, obtido "${await unit("1:0").innerText()}"`);
    check((await unit("2:0").innerText()).includes("95/95"), `PV C1 esperado 95/95, obtido "${await unit("2:0").innerText()}"`);
    check((await unit("3:0").innerText()).includes("71/108"), `PV E1 esperado 71/108, obtido "${await unit("3:0").innerText()}"`);
    check((await unit("0:0").getAttribute("aria-pressed")) === "false", "Marcas devem sumir depois de aplicar");
    check((await amountInput.inputValue()) === "25", "Valor deve permanecer apos aplicar");
    check((await typeSelect.inputValue()) === "fire", "Tipo deve permanecer apos aplicar");

    await page.screenshot({ path: `${SHOT_DIR}/1138x712-aplicado.png` });

    // 4. Marcar as outras quatro e aplicar Metade, depois Desfazer
    await unit("0:1").click();
    await unit("1:1").click();
    await unit("2:1").click();
    await unit("3:1").click();
    await halfBtn.click();
    check((await unit("0:1").innerText()).includes("110/112"), `PV D2 esperado 110/112, obtido "${await unit("0:1").innerText()}"`);
    check((await unit("1:1").innerText()).includes("61/73"), `PV L2 esperado 61/73, obtido "${await unit("1:1").innerText()}"`);
    check((await unit("2:1").innerText()).includes("95/95"), `PV C2 esperado 95/95, obtido "${await unit("2:1").innerText()}"`);
    check((await unit("3:1").innerText()).includes("90/108"), `PV E2 esperado 90/108, obtido "${await unit("3:1").innerText()}"`);

    await undoBtn.click();
    check((await unit("0:1").innerText()).includes("112/112"), "Desfazer deve voltar D2 para 112/112");
    check((await unit("1:1").innerText()).includes("73/73"), "Desfazer deve voltar L2 para 73/73");
    check((await unit("3:1").innerText()).includes("108/108"), "Desfazer deve voltar E2 para 108/108");
    check((await unit("0:0").innerText()).includes("97/112"), "Desfazer nao deve desfazer o lancamento anterior em D1");

    // 5. Eletricidade com Espada-da-Floresta mostra "confira a ficha"
    await unit("3:0").click();
    await typeSelect.selectOption("electricity");
    check((await unit("3:0").innerText()).includes("confira a ficha"), "Eletricidade em Espada-da-Floresta deve mostrar 'confira a ficha'");

    // 6. Abrir outra ficha mantem as marcas
    await dialog.locator(".encounter-list-item").nth(2).click();
    check((await unit("3:0").getAttribute("aria-pressed")) === "true", "Abrir outra ficha deve manter as marcas");

    // 7. Nomes das criaturas sao os das fichas no mapa tatico
    const unitButtonLabels = await dialog.locator(".creature-health-unit b").allInnerTexts();
    await dialog.getByRole("button", { name: "Abrir mapa tático" }).click();
    const map = page.locator(".tactical-map-fullscreen-panel");
    await map.waitFor({ state: "visible" });
    const mapLabels = await map.locator(".tactical-piece[data-piece-id^='creature:']").allInnerTexts();
    await map.getByRole("button", { name: "Fechar", exact: true }).click();
    for (const label of unitButtonLabels) {
      check(mapLabels.some((m) => m.includes(label)), `Rotulo "${label}" deve existir no mapa tatico`);
    }

    // 8. Com a ficha rolada ate o fim, a barra continua inteira na tela e aplicar dano nao muda scrollTop
    const scrollBefore = await page.evaluate(() => {
      const content = document.getElementById("nodeDialogContent");
      content.scrollTop = content.scrollHeight;
      return content.scrollTop;
    });
    check(scrollBefore > 0, "Ficha deve rolar em 1138x712");
    const barRect = await bar.boundingBox();
    check(barRect && barRect.y >= 0 && barRect.y + barRect.height <= 712 + 1, "Barra deve continuar inteira na tela ao rolar ficha");
    await amountInput.fill("5");
    await typeSelect.selectOption("");
    await damageBtn.click();
    const scrollAfter = await page.evaluate(() => document.getElementById("nodeDialogContent").scrollTop);
    check(Math.abs(scrollAfter - scrollBefore) <= 2, `Aplicar dano nao pode resetar scrollTop (${scrollBefore} -> ${scrollAfter})`);

    // 9. Exportar e importar sessao volta os PV ao maximo
    await dialog.locator("#nodeDialogClose").click();
    if (!(await page.locator("#info").isVisible())) await page.locator("#settingsToggle").click();
    const [download] = await Promise.all([
      page.waitForEvent("download", { timeout: 5000 }),
      page.locator("#info").click()
    ]);
    const exportedCode = await readFile(await download.path(), "utf8");
    const decoded = decodeSessionCode(exportedCode);
    const savedEncounter = new Map(decoded.state.resolvedEncounters).values().next().value;
    check(savedEncounter.items.every((it) => !it.unitDamage), "Sessao exportada nao pode conter unitDamage");
    check(!savedEncounter.lastHealthEdit, "Sessao exportada nao pode conter lastHealthEdit");

    const page2 = await openPage(browser, { width: 1138, height: 712 }, exportedCode);
    try {
      const dialog2 = await openCombatNode(page2, true);
      check((await dialog2.locator(`.creature-health-unit[data-unit-key="0:0"]`).innerText()).includes("112/112"), "Apos importar, PV voltam ao maximo");
    } finally {
      await page2.close();
    }

    console.log("ok fluxo principal 1138x712");
  } finally {
    await page.close();
  }
}

async function verifyTwelveCreaturesScroll(browser) {
  const sessionCode = buildForestSceneSession({
    fixedComposition: {
      creatures: [
        { id: "dracomante", quantity: 3 },
        { id: "lobo-das-cavernas", quantity: 3 },
        { id: "cao-do-inferno", quantity: 3 },
        { id: "espada-da-floresta", quantity: 3 }
      ],
      traps: []
    },
    seed: "gd-12"
  });
  const page = await openPage(browser, { width: 1138, height: 712 }, sessionCode);
  try {
    const dialog = await openCombatNode(page);
    await dialog.locator(".group-health-bar").waitFor({ state: "visible" });
    const metrics = await page.evaluate(() => {
      const list = document.querySelector(".encounter-list");
      const bar = document.querySelector(".group-health-bar");
      const barBefore = bar.getBoundingClientRect();
      list.scrollTop = list.scrollHeight;
      const barAfter = bar.getBoundingClientRect();
      return {
        scrollsInternally: list.scrollHeight > list.clientHeight,
        barStays: Math.abs(barBefore.top - barAfter.top) <= 1 && barAfter.bottom <= 712 + 1
      };
    });
    check(metrics.scrollsInternally, "Com 12 criaturas, .encounter-list deve rolar por dentro");
    check(metrics.barStays, "Ao rolar a lista de 12 criaturas, a barra nao sai do lugar");
    console.log("ok 12 criaturas scroll interno");
  } finally {
    await page.close();
  }
}

// O painel de um encontro avulso já fechado continua na página e não pode receber a rolagem e o foco deste.
async function verifyPanelAfterManualEncounter(browser) {
  const sessionCode = buildForestSceneSession({
    fixedComposition: {
      creatures: ["dracomante", "lobo-das-cavernas", "cao-do-inferno", "espada-da-floresta"].map(id => ({ id, quantity: 6 })),
      traps: []
    }
  });
  const page = await openPage(browser, { width: 1138, height: 712 }, sessionCode);
  try {
    await page.getByRole("button", { name: "Gerar encontro manual" }).click();
    const manual = page.locator("#manualEncounterDialog");
    await manual.getByRole("button", { name: "Gerar encontro", exact: true }).click();
    await manual.locator(".group-health-bar").waitFor();
    await page.keyboard.press("Escape");
    await manual.waitFor({ state: "hidden" });

    const dialog = await openCombatNode(page);
    const list = dialog.locator(".encounter-list");
    await list.evaluate(element => { element.scrollTop = element.scrollHeight; });
    await dialog.locator(".creature-health-unit").last().click();
    await dialog.getByLabel("Quantidade de PV").fill("9");
    const before = await list.evaluate(element => element.scrollTop);
    check(before > 0, "A lista de 24 criaturas deve rolar");
    await dialog.getByRole("button", { name: "Aplicar dano" }).click();
    await page.waitForTimeout(100);
    const after = await list.evaluate(element => element.scrollTop);
    check(Math.abs(after - before) <= 2, `Aplicar dano nao pode mexer na rolagem da lista (${before} -> ${after})`);
    const undo = dialog.getByRole("button", { name: "Desfazer último lançamento" });
    check(await undo.evaluate(element => element === document.activeElement), "O foco deve ir para Desfazer do encontro aberto");
    check(/−9/.test(await dialog.locator('.group-health-bar-wrap [role="status"]').textContent()), "O resumo deve ir para o encontro aberto");
    console.log("ok painel depois de um encontro avulso");
  } finally {
    await page.close();
  }
}

async function verifyResponsiveViewports(browser) {
  for (const [width, height, shot] of [[712, 1138, "712x1138.png"], [390, 844, null]]) {
    const page = await openPage(browser, { width, height }, buildForestSceneSession());
    try {
      const dialog = await openCombatNode(page);
      await dialog.locator(".group-health-bar").waitFor({ state: "visible" });
      await dialog.locator(`.creature-health-unit[data-unit-key="0:0"]`).click();
      await dialog.getByLabel("Quantidade de PV").fill("10");
      await dialog.getByRole("button", { name: "Aplicar dano" }).click();
      check((await dialog.locator(`.creature-health-unit[data-unit-key="0:0"]`).innerText()).includes("102/112"), `[${width}x${height}] deve aplicar dano`);
      const overflow = await page.evaluate(() => {
        const content = document.getElementById("nodeDialogContent");
        return {
          doc: document.documentElement.scrollWidth > window.innerWidth + 1,
          dialog: content.scrollWidth > content.clientWidth + 1
        };
      });
      check(!overflow.doc && !overflow.dialog, `[${width}x${height}] nao deve ter rolagem horizontal`);
      if (width === 712) await checkMapSheet("floresta", page, dialog, "Abrir mapa tático");
      if (shot) await page.screenshot({ path: `${SHOT_DIR}/${shot}` });
      console.log(`ok viewport ${width}x${height}`);
    } finally {
      await page.close();
    }
  }
}

async function verifyManualEncounter(browser) {
  const page = await openPage(browser, { width: 1138, height: 712 }, buildForestSceneSession());
  try {
    await page.getByRole("button", { name: "Gerar encontro manual" }).click();
    const manual = page.locator("#manualEncounterDialog");
    await manual.waitFor({ state: "visible" });

    // Gerar outro encontro nao herda marcas
    await manual.getByRole("button", { name: "Gerar encontro", exact: true }).click();
    const firstUnit = manual.locator(".creature-health-unit").first();
    if (await firstUnit.count()) {
      const wasPressed = (await firstUnit.getAttribute("aria-pressed")) === "true";
      if (!wasPressed) await firstUnit.click();
      await manual.getByRole("button", { name: "Gerar encontro", exact: true }).click();
      const countAfter = await manual.locator(".creature-health-unit").count();
      if (countAfter > 1) {
        const pressedAfter = await manual.locator(`.creature-health-unit[aria-pressed="true"]`).count();
        check(pressedAfter === 0, "Gerar outro encontro avulso nao deve herdar marcas");
      }
    }

    // Criatura unica ja vem marcada
    const creatureInput = manual.getByLabel("Criatura", { exact: true });
    const creatureList = manual.locator("#manualEncounterCreatureList");
    await creatureInput.focus();
    await creatureInput.fill("Dracomante");
    await creatureList.locator('[role="option"]').first().click();
    await manual.getByRole("button", { name: "Gerar encontro", exact: true }).click();
    const singleUnits = manual.locator(".creature-health-unit");
    check((await singleUnits.count()) === 1, "Dracomante escolhido deve gerar 1 criatura");
    if ((await singleUnits.count()) === 1) {
      check((await singleUnits.first().getAttribute("aria-pressed")) === "true", "Criatura unica no encontro avulso deve vir marcada");
    }

    // gigante-maximo abre sem erro e sem barra
    await manual.getByRole("button", { name: "Limpar criatura" }).click();
    await creatureInput.focus();
    await creatureInput.fill("Gigante Máximo");
    await creatureList.locator('[role="option"]').first().click();
    await manual.getByRole("button", { name: "Gerar encontro", exact: true }).click();
    await manual.locator(".encounter-list-item").first().waitFor({ state: "visible" });
    check((await manual.locator(".group-health-bar").count()) === 0, "gigante-maximo nao deve mostrar barra de PV");
    console.log("ok encontro avulso");
  } finally {
    await page.close();
  }
}

async function verifyArchipelagoAndDungeonAndSpecials(browser) {
  // 1. Arquipelago
  const seed = "a";
  const state = createArchipelagoState(archipelago21to30Profile, createRng(seed));
  const worldDraft = { islands: state.getSnapshot().islands };
  const island = worldDraft.islands.find((item) => item.available && item.objectives.some((o) => o.type === "combate"));
  const sector = island.objectives.find((o) => o.type === "combate");
  const mission = generateMissionOffers(createMissionGenerationContext({ currentSeed: seed, profile: archipelago21to30Profile, worldDraft }))
    .find((offer) => offer.destination.floor === island.floor);
  state.exploreIsland(island.floor, { mapSeed: seed });
  state.openSector(island.floor, sector.id);
  const archSession = encodeSessionCode({
    v: 1,
    mode: archipelago21to30Profile.mode,
    profile: archipelago21to30Profile.id,
    floor: island.floor,
    mapSeed: seed,
    unknownPaths: false,
    tacticalPartySize: 6,
    missions: { profileId: archipelago21to30Profile.id, selected: [{ ...mission, status: "selected" }], selectionLocked: true, history: [] },
    archipelagoState: state.exportSessionState()
  });

  const archPage = await openPage(browser, { width: 1138, height: 712 }, archSession);
  try {
    await archPage.locator(".archipelago-island").first().waitFor();
    await archPage.locator(".archipelago-island").filter({ has: archPage.getByText(island.name, { exact: true }) }).click();
    const islandDialog = archPage.locator("dialog.archipelago-dialog:not(.archipelago-encounter-dialog)[open]");
    await islandDialog.locator(`[data-direction="${sector.direction}"]`).click();
    const encDialog = archPage.locator(".archipelago-encounter-dialog[open]");
    await encDialog.locator(".group-health-bar").waitFor({ state: "visible" });
    const firstUnit = encDialog.locator(".creature-health-unit").first();
    const beforeText = await firstUnit.innerText();
    if ((await firstUnit.getAttribute("aria-pressed")) !== "true") await firstUnit.click();
    await encDialog.getByLabel("Quantidade de PV").fill("10");
    await encDialog.getByRole("button", { name: "Aplicar dano" }).click();
    check((await encDialog.locator(".creature-health-unit").first().innerText()) !== beforeText, "[arquipelago] deve aplicar dano");
    await encDialog.getByRole("button", { name: "Desfazer último lançamento" }).click();
    check((await encDialog.locator(".creature-health-unit").first().innerText()).includes(beforeText.split("\n")[0]), "[arquipelago] deve desfazer dano");
    await checkMapSheet("arquipelago", archPage, encDialog, "Abrir mapa tático");
    await archPage.screenshot({ path: `${SHOT_DIR}/ilhas.png` });
    console.log("ok arquipelago");
  } finally {
    await archPage.close();
  }

  // 2. Masmorra (Matriarca)
  const dungeonSession = encodeSessionCode({
    v: 1,
    mode: dungeon1to10Profile.mode,
    profile: dungeon1to10Profile.id,
    floor: 10,
    mapSeed: "qa-boss",
    missions: { history: [], profileId: dungeon1to10Profile.id, selected: [], selectionLocked: true },
    extendedState: {
      descentPending: false, elapsedMinutes: 0, failures: 0, floor: 10, log: [],
      nextFloorTestEffects: [], pendingSceneEffects: [], pendingTestEffects: [],
      phase: "boss", resetPending: false, successes: 0, usedApproachIds: []
    }
  });
  const dungeonPage = await openPage(browser, { width: 1138, height: 712 }, dungeonSession);
  try {
    await dungeonPage.getByRole("button", { name: "Abrir encontro da Matriarca" }).click();
    const bossDialog = dungeonPage.locator(".scene-modal-panel");
    await bossDialog.locator(".group-health-bar").waitFor({ state: "visible" });
    const unit = bossDialog.locator(".creature-health-unit").first();
    const before = await unit.innerText();
    if ((await unit.getAttribute("aria-pressed")) !== "true") await unit.click();
    await bossDialog.getByLabel("Quantidade de PV").fill("15");
    await bossDialog.getByRole("button", { name: "Aplicar dano" }).click();
    check((await bossDialog.locator(".creature-health-unit").first().innerText()) !== before, "[masmorra] deve aplicar dano na Matriarca");
    await bossDialog.getByRole("button", { name: "Desfazer último lançamento" }).click();
    check((await bossDialog.locator(".creature-health-unit").first().innerText()).includes(before.split("\n")[0]), "[masmorra] deve desfazer dano na Matriarca");
    await checkMapSheet("masmorra", dungeonPage, bossDialog, "Expandir");
    await dungeonPage.screenshot({ path: `${SHOT_DIR}/masmorra.png` });
    console.log("ok masmorra Matriarca");
  } finally {
    await dungeonPage.close();
  }

  // 3. Quimera (so painel proprio)
  const chimeraSession = buildForestSceneSession({
    fixedComposition: { creatures: [{ id: "quimera", quantity: 1 }], traps: [] },
    contentType: "boss",
    seed: "gd-quimera"
  });
  const chimeraPage = await openPage(browser, { width: 1138, height: 712 }, chimeraSession);
  try {
    const dialog = await openCombatNode(chimeraPage);
    await dialog.locator(".chimera-combat").waitFor({ state: "visible" });
    check((await dialog.locator(".group-health-bar").count()) === 0, "Quimera nao deve mostrar barra de dano em grupo");
    await checkMapSheet("quimera", chimeraPage, dialog, "Abrir mapa tático", { damageType: "fire" });
    console.log("ok quimera");
  } finally {
    await chimeraPage.close();
  }

  // 4. Nodo concluido (PV visiveis, sem barra)
  const completedSession = buildForestSceneSession({ completed: true, seed: "gd-done" });
  const completedPage = await openPage(browser, { width: 1138, height: 712 }, completedSession);
  try {
    const dialog = await openCombatNode(completedPage, true);
    await dialog.locator(".creature-health-unit.is-readonly").first().waitFor({ state: "visible" });
    check((await dialog.locator(".group-health-bar").count()) === 0, "Nodo concluido nao deve mostrar barra");
    check((await dialog.locator("button.creature-health-unit").count()) === 0, "Nodo concluido nao deve ter botoes de criatura");
    console.log("ok nodo concluido");
  } finally {
    await completedPage.close();
  }
}

await mkdir(SHOT_DIR, { recursive: true });
const browser = await chromium.launch({
  headless: true,
  executablePath: process.env.QA_CHROME || "/usr/bin/google-chrome",
  args: ["--no-sandbox"]
});

try {
  await verifyMainDesktopFlow(browser);
  await verifyTwelveCreaturesScroll(browser);
  await verifyPanelAfterManualEncounter(browser);
  await verifyResponsiveViewports(browser);
  await verifyManualEncounter(browser);
  await verifyArchipelagoAndDungeonAndSpecials(browser);
  check(pageErrors.length === 0, `Erros de pagina: ${pageErrors.join(" | ")}`);
  if (failures.length > 0) {
    throw new Error(`qa:group-damage falhou com ${failures.length} erro(s).`);
  }
  console.log("qa:group-damage passou");
} finally {
  await browser.close();
}
