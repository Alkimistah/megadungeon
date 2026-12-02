import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { chromium } from "@playwright/test";

import { archipelago21to30Profile } from "../src/floorProfiles/archipelago21to30.js";
import { createArchipelagoState } from "../src/archipelagoState.js";
import { dungeon1to10Profile } from "../src/floorProfiles/dungeon1to10.js";
import { forest11to20Profile as profile } from "../src/floorProfiles/forest11to20.js";
import { resolveNodeEncounter } from "../src/encounterResolver.js";
import { prepareForestExpedition, serializeForestExpedition } from "../src/forestExpedition.js";
import { createMissionGenerationContext, generateMissionOffers } from "../src/missions/missionGenerator.js";
import { createRng } from "../src/random.js";
import { encodeSessionCode } from "../src/sessionCode.js";

const APP_URL = process.env.QA_APP_URL || "http://localhost:5173/megadungeon/";
const SAVE_SHOTS = process.argv.includes("--shots") || process.env.QA_TABLET_SHOTS === "1";
const SHOT_DIR = "tmp/previas/revisao-ui/depois";

const failures = [];
const pageErrors = [];

function check(condition, message) {
  if (!condition) {
    failures.push(message);
    console.error(`FALHOU: ${message}`);
  }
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

function buildSceneSessionCode({
  type = "normal",
  contentType = "normal",
  fixedComposition = { creatures: [{ id: "legionario", quantity: 3 }], traps: [] }
} = {}) {
  const expedition = prepareForestExpedition({ seed: "ui-7", profile, startFloor: 16, depth: 5, missions: [] });
  const entry = expedition.floors[0];
  const node = entry.levels[0][0];
  Object.assign(node, {
    type,
    contentType,
    scene: null,
    resolvedEncounter: null,
    fixedComposition
  });
  const encounter = resolveNodeEncounter(node, { profile, mapSeed: entry.mapSeed });
  const session = sessionFor(expedition);
  session.state.resolvedEncounters = [[node.id, encounter]];
  return encodeSessionCode(session);
}

async function openPage(browser, viewport, sessionCode = null) {
  const page = await browser.newPage({ viewport, serviceWorkers: "block" });
  page.on("pageerror", (error) => pageErrors.push(error.message));
  await page.goto(APP_URL);
  await page.locator("#rangeDialog[open]").waitFor();
  if (sessionCode) {
    const dir = await mkdtemp(join(tmpdir(), "md-tablet-ui-"));
    const file = join(dir, "sessao.txt");
    await writeFile(file, sessionCode);
    try {
      await page.locator("#sessionFile").setInputFiles(file);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
    await page.locator("#rangeDialog").waitFor({ state: "hidden" });
  }
  return page;
}

async function openSceneNode(page) {
  const settings = page.locator("#settingsToggle[aria-expanded=true]");
  if (await settings.isVisible()) await settings.click();
  await page.locator(".node").first().click();
  const dialog = page.locator("#nodeDialog");
  await dialog.waitFor({ state: "visible" });
  await dialog.locator(".route-choice").click();
  return dialog;
}

async function verifyMissions(browser) {
  let page = null;
  try {
    let top = null;
    for (let attempt = 0; attempt < 3; attempt += 1) {
      if (page) await page.close();
      page = await openPage(browser, { width: 1024, height: 480 });
      await page.locator(`[data-range="${profile.id}"]`).click();
      await page.locator("#rangeConfirm").click();
      await page.locator("#missionDialog[open]").waitFor();
      top = await page.evaluate(() => {
        const content = document.getElementById("missionDialogContent");
        const btn = document.querySelector(".mission-dialog-actions button");
        const cRect = content.getBoundingClientRect();
        const bRect = btn.getBoundingClientRect();
        return {
          scrollHeight: content.scrollHeight,
          clientHeight: content.clientHeight,
          scrollTop: content.scrollTop,
          inside:
            bRect.top >= cRect.top - 1 &&
            bRect.bottom <= cRect.bottom + 1 &&
            bRect.left >= cRect.left - 1 &&
            bRect.right <= cRect.right + 1,
          cRect: { top: cRect.top, bottom: cRect.bottom },
          bRect: { top: bRect.top, bottom: bRect.bottom }
        };
      });
      if (top.scrollHeight > top.clientHeight) break;
    }

    const inspect = () => page.evaluate(() => {
      const content = document.getElementById("missionDialogContent");
      const btn = document.querySelector(".mission-dialog-actions button");
      const cRect = content.getBoundingClientRect();
      const bRect = btn.getBoundingClientRect();
      return {
        scrollHeight: content.scrollHeight,
        clientHeight: content.clientHeight,
        scrollTop: content.scrollTop,
        inside:
          bRect.top >= cRect.top - 1 &&
          bRect.bottom <= cRect.bottom + 1 &&
          bRect.left >= cRect.left - 1 &&
          bRect.right <= cRect.right + 1,
        cRect: { top: cRect.top, bottom: cRect.bottom },
        bRect: { top: bRect.top, bottom: bRect.bottom }
      };
    });

    check(top.scrollHeight > top.clientHeight, `[missoes 1024x480] #missionDialogContent sem rolagem (${top.scrollHeight} <= ${top.clientHeight})`);
    check(top.inside, `[missoes 1024x480 topo] botao fora de #missionDialogContent (btn ${Math.round(top.bRect.top)}..${Math.round(top.bRect.bottom)} vs box ${Math.round(top.cRect.top)}..${Math.round(top.cRect.bottom)})`);
    if (SAVE_SHOTS) await page.screenshot({ path: join(SHOT_DIR, "01-missoes-1024x480.png") });

    await page.evaluate(() => {
      const content = document.getElementById("missionDialogContent");
      content.scrollTop = content.scrollHeight;
    });
    const bottom = await inspect();
    check(bottom.inside, `[missoes 1024x480 fim] botao fora de #missionDialogContent (btn ${Math.round(bottom.bRect.top)}..${Math.round(bottom.bRect.bottom)} vs box ${Math.round(bottom.cRect.top)}..${Math.round(bottom.cRect.bottom)})`);
    if (top.inside && bottom.inside) console.log("ok missoes 1024x480");
  } finally {
    if (page) await page.close();
  }
}

async function verifyCloseButton(browser, sessionCode) {
  for (const viewport of [{ width: 1024, height: 768 }, { width: 768, height: 1024 }]) {
    const tag = `${viewport.width}x${viewport.height}`;
    const page = await openPage(browser, viewport, sessionCode);
    try {
      await openSceneNode(page);
      const rect = await page.locator("#nodeDialogClose").evaluate((el) => {
        const r = el.getBoundingClientRect();
        return { width: r.width, height: r.height };
      });
      const ok = Math.abs(rect.width - 40) <= 1 && Math.abs(rect.height - 40) <= 1;
      check(ok, `[fechar ${tag}] #nodeDialogClose mede ${rect.width.toFixed(1)}x${rect.height.toFixed(1)} (esperado 40x40)`);
      if (ok) console.log(`ok fechar ${tag} (${rect.width.toFixed(1)}x${rect.height.toFixed(1)})`);
      if (SAVE_SHOTS && viewport.width === 768) {
        await page.screenshot({ path: join(SHOT_DIR, "02-fechar-768x1024.png") });
      }
    } finally {
      await page.close();
    }
  }
}

async function verifyTacticalMap(browser, sessionCode) {
  for (const viewport of [{ width: 768, height: 1024 }, { width: 768, height: 700 }]) {
    const tag = `${viewport.width}x${viewport.height}`;
    const page = await openPage(browser, viewport, sessionCode);
    try {
      await openSceneNode(page);
      await page.locator('[aria-label="Abrir mapa tático"]').click();
      await page.locator(".tactical-environment-panel").waitFor({ state: "visible" });

      const inspectControls = (labels, scopeSelector = "") => page.evaluate(({ targetLabels, scope }) => {
        const panel = document.querySelector(".tactical-environment-panel");
        const pRect = panel.getBoundingClientRect();
        const root = scope ? panel.querySelector(scope) : panel;
        const buttons = root ? [...root.querySelectorAll("button")] : [];
        return targetLabels.map((label) => {
          const btn = buttons.find((b) => b.textContent.trim() === label);
          if (!btn) return { label, found: false, inside: false };
          const bRect = btn.getBoundingClientRect();
          const inside =
            bRect.width > 0 &&
            bRect.height > 0 &&
            bRect.top >= pRect.top - 1 &&
            bRect.bottom <= pRect.bottom + 1 &&
            bRect.left >= pRect.left - 1 &&
            bRect.right <= pRect.right + 1;
          return {
            label,
            found: true,
            inside,
            panel: { top: pRect.top, bottom: pRect.bottom },
            btn: { top: bRect.top, bottom: bRect.bottom }
          };
        });
      }, { targetLabels: labels, scope: scopeSelector });

      const initial = await inspectControls(["Adicionar peça", "Área de efeito"]);
      for (const item of initial) {
        check(item.found && item.inside, `[tatico ${tag} topo] "${item.label}" fora do painel (btn ${Math.round(item.btn?.top ?? 0)}..${Math.round(item.btn?.bottom ?? 0)} vs panel ${Math.round(item.panel?.top ?? 0)}..${Math.round(item.panel?.bottom ?? 0)})`);
      }

      await page.evaluate(() => {
        const panel = document.querySelector(".tactical-environment-panel");
        panel.scrollTop = Math.floor((panel.scrollHeight - panel.clientHeight) / 2);
      });
      const scrolled = await inspectControls(["Adicionar peça", "Área de efeito"]);
      for (const item of scrolled) {
        check(item.found && item.inside, `[tatico ${tag} meio] "${item.label}" fora do painel (btn ${Math.round(item.btn?.top ?? 0)}..${Math.round(item.btn?.bottom ?? 0)} vs panel ${Math.round(item.panel?.top ?? 0)}..${Math.round(item.panel?.bottom ?? 0)})`);
      }
      if (SAVE_SHOTS && viewport.height === 700) {
        await page.screenshot({ path: join(SHOT_DIR, "03-tatico-768x700.png") });
      }

      await page.locator(".tactical-environment-panel button", { hasText: "Área de efeito" }).click();
      await page.locator(".tactical-area-card").waitFor({ state: "visible" });
      const areaOpen = await inspectControls(["Fixar", "Cancelar"], ".tactical-area-card");
      for (const item of areaOpen) {
        check(item.found && item.inside, `[tatico ${tag} area] "${item.label}" fora do painel (btn ${Math.round(item.btn?.top ?? 0)}..${Math.round(item.btn?.bottom ?? 0)} vs panel ${Math.round(item.panel?.top ?? 0)}..${Math.round(item.panel?.bottom ?? 0)})`);
      }

      if ([...initial, ...scrolled, ...areaOpen].every((i) => i.found && i.inside)) {
        console.log(`ok tatico ${tag}`);
      }
    } finally {
      await page.close();
    }
  }
}

async function verifyContrast(browser, sessionCode) {
  const page = await openPage(browser, { width: 768, height: 1024 }, sessionCode);
  try {
    await openSceneNode(page);
    await page.locator('[aria-label="Mostrar criaturas e armadilhas"]').click();
    await page.locator(".tormenta-creature-sheet").first().waitFor({ state: "visible" });

    const themes = [
      { id: profile.id, theme: null },
      { id: dungeon1to10Profile.id, theme: dungeon1to10Profile.theme },
      { id: archipelago21to30Profile.id, theme: archipelago21to30Profile.theme }
    ];

    for (const entry of themes) {
      if (entry.theme) {
        await page.evaluate(async (theme) => {
          const { applyTheme } = await import("/megadungeon/src/floorRanges.js");
          applyTheme(theme);
        }, entry.theme);
      }

      const results = await page.evaluate(() => {
        function parseRgba(str) {
          const rgbMatch = str.match(/rgba?\(([^)]+)\)/i);
          if (rgbMatch) {
            const parts = rgbMatch[1].split(",").map((p) => Number.parseFloat(p.trim()));
            return { r: parts[0], g: parts[1], b: parts[2], a: parts.length > 3 ? parts[3] : 1 };
          }
          const srgbMatch = str.match(/color\(srgb\s+([^)]+)\)/i);
          if (srgbMatch) {
            const [channels, alphaPart] = srgbMatch[1].split("/");
            const parts = channels.trim().split(/\s+/).map((p) => Number.parseFloat(p));
            const a = alphaPart ? Number.parseFloat(alphaPart.trim()) : 1;
            return { r: parts[0] * 255, g: parts[1] * 255, b: parts[2] * 255, a };
          }
          return null;
        }
        function compositeOver(fg, bg) {
          const a = fg.a;
          return {
            r: fg.r * a + bg.r * (1 - a),
            g: fg.g * a + bg.g * (1 - a),
            b: fg.b * a + bg.b * (1 - a),
            a: 1
          };
        }
        function effectiveBackground(el) {
          const layers = [];
          let cur = el;
          while (cur && cur.nodeType === 1) {
            const bg = parseRgba(getComputedStyle(cur).backgroundColor);
            if (bg && bg.a > 0) layers.push(bg);
            if (bg && bg.a >= 0.999) break;
            cur = cur.parentElement;
          }
          if (!layers.length) return { r: 0, g: 0, b: 0, a: 1 };
          let acc = layers[layers.length - 1];
          if (acc.a < 0.999) acc = compositeOver(acc, { r: 0, g: 0, b: 0, a: 1 });
          for (let i = layers.length - 2; i >= 0; i -= 1) {
            acc = compositeOver(layers[i], acc);
          }
          return acc;
        }
        function srgbChannel(v) {
          const c = v / 255;
          return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
        }
        function luminance(rgb) {
          return 0.2126 * srgbChannel(rgb.r) + 0.7152 * srgbChannel(rgb.g) + 0.0722 * srgbChannel(rgb.b);
        }
        function contrastRatio(fg, bg) {
          const l1 = luminance(fg);
          const l2 = luminance(bg);
          return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
        }

        const sheet = document.querySelector(".tormenta-creature-sheet");
        const nameEl = sheet.querySelector(".creature-sheet-header h3");
        const ndEl = sheet.querySelector(".creature-sheet-header span");
        const defEl = [...sheet.querySelectorAll(".sheet-line strong")].find((el) =>
          el.textContent.trim().toUpperCase().startsWith("DEFESA")
        );

        return [
          { label: "nome", el: nameEl },
          { label: "ND", el: ndEl },
          { label: "DEFESA", el: defEl }
        ].map(({ label, el }) => {
          if (!el) return { label, found: false, ratio: 0 };
          const fg = parseRgba(getComputedStyle(el).color);
          const bg = effectiveBackground(el);
          const ratio = contrastRatio(fg, bg);
          return {
            label,
            found: true,
            ratio,
            fg: getComputedStyle(el).color,
            bg: `rgb(${Math.round(bg.r)}, ${Math.round(bg.g)}, ${Math.round(bg.b)})`
          };
        });
      });

      for (const r of results) {
        check(
          r.found && r.ratio >= 4.5,
          `[contraste ${entry.id}] "${r.label}" com contraste ${r.ratio.toFixed(2)} (< 4.5) [fg=${r.fg} bg=${r.bg}]`
        );
      }
      if (results.every((r) => r.found && r.ratio >= 4.5)) {
        console.log(`ok contraste ${entry.id}: ${results.map((r) => `${r.label}=${r.ratio.toFixed(2)}`).join(", ")}`);
      }
      if (SAVE_SHOTS && entry.id === profile.id) {
        await page.screenshot({ path: join(SHOT_DIR, "04-ficha-contraste-768x1024.png") });
      }
    }
  } finally {
    if (page) await page.close();
  }
}

async function verifyFooterAndHeader(browser, sessionCode) {
  const viewports = [
    { width: 1024, height: 768, shot: "05-rodape-1024x768.png" },
    { width: 768, height: 1024, shot: "06-rodape-768x1024.png" },
    { width: 390, height: 844, shot: "07-rodape-390x844.png" }
  ];

  for (const vp of viewports) {
    const tag = `${vp.width}x${vp.height}`;
    const page = await openPage(browser, { width: vp.width, height: vp.height }, sessionCode);
    try {
      await openSceneNode(page);

      if (vp.width === 1024) {
        const metaText = await page.locator("#nodeDialogMeta").textContent();
        check(metaText.includes("Ambiente"), `[cabecalho ${tag}] sem "Ambiente": ${metaText}`);
        check(metaText.includes("Criaturas · ND 3"), `[cabecalho ${tag}] sem "Criaturas · ND 3": ${metaText}`);
        check(!metaText.includes("Armadilha"), `[cabecalho ${tag}] ainda mostra "Armadilha": ${metaText}`);
      }

      const footerState = await page.evaluate(() => {
        const dialog = document.getElementById("nodeDialog");
        const footer = document.getElementById("nodeDialogFooter");
        const buttons = [...footer.querySelectorAll("button")];
        const vw = window.innerWidth;
        const vh = window.innerHeight;
        return {
          dialogOverflowX: dialog.scrollWidth > dialog.clientWidth + 1,
          dialogScrollWidth: dialog.scrollWidth,
          dialogClientWidth: dialog.clientWidth,
          footerOverflowX: footer.scrollWidth > footer.clientWidth + 1,
          footerScrollWidth: footer.scrollWidth,
          footerClientWidth: footer.clientWidth,
          buttons: buttons.map((btn) => {
            const r = btn.getBoundingClientRect();
            const img = btn.querySelector("img");
            return {
              text: btn.textContent.trim(),
              ariaLabel: btn.getAttribute("aria-label"),
              ariaPressed: btn.getAttribute("aria-pressed"),
              hasImg: Boolean(img),
              imgHeight: img ? img.getBoundingClientRect().height : 0,
              height: r.height,
              width: r.width,
              inViewport: r.left >= -0.5 && r.right <= vw + 0.5 && r.top >= -0.5 && r.bottom <= vh + 0.5
            };
          })
        };
      });

      check(!footerState.dialogOverflowX, `[rodape ${tag}] #nodeDialog com rolagem horizontal (${footerState.dialogScrollWidth} > ${footerState.dialogClientWidth})`);
      check(!footerState.footerOverflowX, `[rodape ${tag}] #nodeDialogFooter com rolagem horizontal (${footerState.footerScrollWidth} > ${footerState.footerClientWidth})`);
      const expectedLabels = ["Clima e terreno", "Criaturas", "Mapa tático"];
      const actualLabels = footerState.buttons.map((b) => b.text);
      check(
        JSON.stringify(actualLabels) === JSON.stringify(expectedLabels),
        `[rodape ${tag}] botoes esperados ${JSON.stringify(expectedLabels)}, obtidos ${JSON.stringify(actualLabels)}`
      );
      for (const b of footerState.buttons) {
        check(b.hasImg && b.imgHeight > 0, `[rodape ${tag}] botao "${b.text}" sem imagem de icone`);
        check(b.height >= 40, `[rodape ${tag}] botao "${b.text}" com altura ${b.height.toFixed(1)} (< 40)`);
        check(b.inViewport, `[rodape ${tag}] botao "${b.text}" fora da janela`);
      }

      if (SAVE_SHOTS) {
        await page.screenshot({ path: join(SHOT_DIR, vp.shot) });
      }

      if (vp.width === 1024 && footerState.buttons.length === 3) {
        const envBtn = page.locator("#nodeDialogFooter button").nth(0);
        const combatBtn = page.locator("#nodeDialogFooter button").nth(1);
        check((await envBtn.getAttribute("aria-pressed")) === "true", `[rodape ${tag}] "Clima e terreno" nao comeca com aria-pressed="true"`);
        check((await combatBtn.getAttribute("aria-pressed")) === "false", `[rodape ${tag}] "Criaturas" nao comeca com aria-pressed="false"`);

        await envBtn.click();
        check((await envBtn.getAttribute("aria-pressed")) === "true", `[rodape ${tag}] tocar na pagina aberta alterou aria-pressed`);
        check(await page.locator(".tormenta-creature-sheet").count() === 0, `[rodape ${tag}] tocar na pagina aberta mudou de pagina`);

        await combatBtn.click();
        await page.locator(".tormenta-creature-sheet").first().waitFor({ state: "visible" });
        check((await envBtn.getAttribute("aria-pressed")) === "false", `[rodape ${tag}] "Clima e terreno" deveria ficar aria-pressed="false"`);
        check((await combatBtn.getAttribute("aria-pressed")) === "true", `[rodape ${tag}] "Criaturas" deveria ficar aria-pressed="true"`);
        const focusedLabel = await page.evaluate(() => document.activeElement?.textContent?.trim() || "");
        check(focusedLabel === "Criaturas", `[rodape ${tag}] foco esperado em "Criaturas", obtido "${focusedLabel}"`);
      }

      console.log(`ok rodape ${tag}`);
    } finally {
      await page.close();
    }
  }
}

async function verifyCompositionVariants(browser) {
  const trapOnlyCode = buildSceneSessionCode({
    type: "trap",
    contentType: "trap",
    fixedComposition: { creatures: [], traps: ["bloco-de-pedra"] }
  });
  const pageTrap = await openPage(browser, { width: 1024, height: 768 }, trapOnlyCode);
  try {
    await openSceneNode(pageTrap);
    const metaText = await pageTrap.locator("#nodeDialogMeta").textContent();
    check(!metaText.includes("Criaturas"), `[armadilha] cabecalho nao deveria ter "Criaturas": ${metaText}`);
    check(metaText.includes("Armadilha"), `[armadilha] cabecalho deveria ter "Armadilha": ${metaText}`);
    const combatBtnText = await pageTrap.locator('#nodeDialogFooter button[aria-label="Mostrar criaturas e armadilhas"]').textContent();
    check(combatBtnText.trim() === "Armadilha", `[armadilha] botao esperado "Armadilha", obtido "${combatBtnText.trim()}"`);
    console.log("ok variante armadilha");
  } finally {
    await pageTrap.close();
  }

  const mixedCode = buildSceneSessionCode({
    type: "normal",
    contentType: "normal",
    fixedComposition: { creatures: [{ id: "legionario", quantity: 3 }], traps: ["bloco-de-pedra"] }
  });
  const pageMixed = await openPage(browser, { width: 1024, height: 768 }, mixedCode);
  try {
    await openSceneNode(pageMixed);
    const combatBtnText = await pageMixed.locator('#nodeDialogFooter button[aria-label="Mostrar criaturas e armadilhas"]').textContent();
    check(combatBtnText.trim() === "Criaturas e armadilhas", `[misto] botao esperado "Criaturas e armadilhas", obtido "${combatBtnText.trim()}"`);
    console.log("ok variante criaturas e armadilhas");
  } finally {
    await pageMixed.close();
  }
}

async function verifyArchipelagoMapButton(browser) {
  const seed = "a";
  const state = createArchipelagoState(archipelago21to30Profile, createRng(seed));
  const worldDraft = { islands: state.getSnapshot().islands };
  const island = worldDraft.islands.find((item) => item.available && item.objectives.some((objective) => objective.type === "combate"));
  const sector = island.objectives.find((objective) => objective.type === "combate");
  const mission = generateMissionOffers(createMissionGenerationContext({ currentSeed: seed, profile: archipelago21to30Profile, worldDraft }))
    .find((offer) => offer.destination.floor === island.floor);
  state.exploreIsland(island.floor, { mapSeed: seed });
  state.openSector(island.floor, sector.id);

  const session = encodeSessionCode({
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

  const page = await openPage(browser, { width: 1024, height: 768 }, session);
  try {
    await page.locator(".archipelago-island").first().waitFor();
    await page.locator(".archipelago-island").filter({ has: page.getByText(island.name, { exact: true }) }).click();
    const islandDialog = page.locator("dialog.archipelago-dialog:not(.archipelago-encounter-dialog)[open]");
    await islandDialog.locator(`[data-direction="${sector.direction}"]`).click();
    const encounter = page.locator(".archipelago-encounter-dialog[open]");
    const mapBtn = encounter.getByRole("button", { name: "Abrir mapa tático" });
    await mapBtn.waitFor({ state: "visible" });
    const btnText = (await mapBtn.textContent()).trim();
    check(btnText === "Mapa tático", `[arquipelago] botao do mapa esperado "Mapa tático", obtido "${btnText}"`);
    await mapBtn.click();
    await page.locator(".tactical-map-fullscreen[open]").waitFor({ state: "visible" });
    console.log("ok arquipelago mapa tatico");
  } finally {
    await page.close();
  }
}

if (SAVE_SHOTS) await mkdir(SHOT_DIR, { recursive: true });
const sessionCode = buildSceneSessionCode();
const browser = await chromium.launch({
  headless: true,
  executablePath: process.env.QA_CHROME || "/usr/bin/google-chrome",
  args: ["--no-sandbox"]
});

try {
  await verifyMissions(browser);
  await verifyCloseButton(browser, sessionCode);
  await verifyTacticalMap(browser, sessionCode);
  await verifyContrast(browser, sessionCode);
  await verifyFooterAndHeader(browser, sessionCode);
  await verifyCompositionVariants(browser);
  await verifyArchipelagoMapButton(browser);
  check(pageErrors.length === 0, `Erros de pagina encontrados: ${pageErrors.join(" | ")}`);
  if (failures.length > 0) {
    throw new Error(`qa:tablet-ui falhou com ${failures.length} erro(s).`);
  }
  console.log("qa:tablet-ui passou");
} finally {
  await browser.close();
}
