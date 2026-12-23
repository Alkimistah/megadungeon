import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { chromium, expect } from "@playwright/test";

const appUrl = new URL(process.env.QA_APP_URL || "http://localhost:5173/megadungeon/");
const screenshotDir = "tmp/previas/planos-etapa-2a";

async function setupBoard(page) {
  await page.route("**/tactical-panel-qa.html", (route) => route.fulfill({
    contentType: "text/html",
    body: '<!doctype html><html lang="pt-BR"><meta name="viewport" content="width=device-width, initial-scale=1"><body></body></html>'
  }));
  await page.goto(new URL("tactical-panel-qa.html", appUrl).href);
}

async function openBoard(page, options = {}) {
  await page.evaluate(async ({ width = 20, height = 14, mode = "master", environment = true, enemyName = "Sentinela" }) => {
    await import("./src/styles.css");
    const { openTacticalMapFullscreen } = await import("./src/tacticalMapRenderer.js");
    const { createStandaloneTacticalState } = await import("./src/tacticalEncounterSession.js");

    const terrain = Array(width * height).fill("floor");
    terrain[width + 4] = "obstacle";
    terrain[2 * width + 4] = "difficult";
    const scene = {
      width,
      height,
      terrain,
      pieces: [
        { id: "p1", name: "Azul", kind: "party", side: "ally", glyph: "1", x: 2, y: 7, width: 1, height: 1 },
        { id: "e1", name: enemyName, kind: "enemy", side: "enemy", glyph: "S", x: width - 4, y: 7, width: 1, height: 1 }
      ],
      features: [],
      markers: [],
      climate: environment ? [{ name: "Neblina", effect: "Camuflagem leve além de 9 m." }] : []
    };
    const map = {
      width,
      height,
      cells: terrain,
      enemyCount: 1,
      trapCount: 0,
      terrain: environment ? { name: "Floresta", effect: "Árvores esparsas.", features: [] } : null,
      scene
    };
    openTacticalMapFullscreen(map, { state: createStandaloneTacticalState(scene, 4), mode });
  }, options);
}

async function checkLayout(dialog) {
  const circle = dialog.locator(".tactical-panel-toggle span");
  assert.equal(await circle.evaluate((el) => el.getBoundingClientRect().width), 30);
  const toggle = await dialog.locator(".tactical-panel-toggle").boundingBox();
  assert.equal(toggle.width, 44);
  assert.equal(toggle.height, 44);

  const layout = await dialog.evaluate((el) => {
    const rect = (selector) => el.querySelector(selector).getBoundingClientRect().toJSON();
    return {
      viewportWidth: innerWidth,
      viewportHeight: innerHeight,
      scrollWidth: document.documentElement.scrollWidth,
      fullscreen: rect(".tactical-map-fullscreen-panel"),
      grid: rect(".tactical-grid"),
      board: rect(".tactical-board-frame"),
      circle: rect(".tactical-panel-toggle span"),
      environment: rect(".tactical-environment-panel"),
      header: rect(".tactical-map-header"),
      actions: rect(".tactical-map-actions"),
      overflow: el.firstElementChild.scrollHeight - el.firstElementChild.clientHeight
    };
  });
  const { grid, board, circle: bounds, header, actions } = layout;
  const overlaps = (a, b) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
  assert.ok(!overlaps(bounds, grid), "O círculo deve ficar fora da grade");
  assert.ok(!overlaps(bounds, board), "O círculo deve ficar fora das réguas");
  assert.ok(layout.scrollWidth <= layout.viewportWidth, "A página não deve rolar na horizontal");
  for (const rect of [grid, board, bounds, header, actions]) {
    assert.ok(rect.left >= 0 && rect.top >= 0
      && rect.right <= layout.viewportWidth && rect.bottom <= layout.viewportHeight,
    "Os controles e o mapa devem caber na janela");
  }
  if (layout.viewportHeight === 640) {
    assert.ok(layout.overflow <= 1, "A janela de 640 px não deve cortar o mapa");
    assert.ok(layout.fullscreen.bottom <= layout.viewportHeight);
  }
  if (layout.environment.width > 0) {
    if (layout.viewportWidth <= 820) {
      assert.ok(Math.abs(bounds.top + 15 - layout.environment.bottom) <= 1,
        `Centro vertical do botão (${bounds.top + 15}) deve coincidir com a borda do painel (${layout.environment.bottom})`);
    } else {
      assert.ok(Math.abs(bounds.left + 15 - layout.environment.right) <= 1);
    }
  }
  return grid.width;
}

async function checkToggle(dialog, collapsed) {
  const toggle = dialog.locator(".tactical-panel-toggle");
  const panel = dialog.locator(".tactical-environment-panel");
  const legend = dialog.locator(".tactical-legend");

  await expect(toggle).toBeVisible();
  await expect(toggle).toHaveAccessibleName(collapsed ? "Mostrar painel" : "Esconder painel");
  await expect(toggle).toHaveAttribute("aria-expanded", String(!collapsed));
  const panelId = await panel.getAttribute("id");
  assert.ok(panelId);
  await expect(toggle).toHaveAttribute("aria-controls", panelId);
  await expect(toggle.locator("svg")).toHaveCSS("transition-duration", "0s");

  if (collapsed) {
    await expect(dialog).toHaveClass(/\bis-panel-collapsed\b/);
    await expect(panel).toBeHidden();
    await expect(legend).toBeHidden();
  } else {
    await expect(panel).toBeVisible();
    await expect(legend).toBeVisible();
  }
  await expect(dialog.getByRole("button", { name: "Fechar", exact: true })).toBeVisible();
  return checkLayout(dialog);
}

async function closeBoard(dialog) {
  await dialog.getByRole("button", { name: "Fechar", exact: true }).click();
  await expect(dialog).toHaveCount(0);
}

async function checkMainViewport(page, dialog) {
  const toggle = dialog.locator(".tactical-panel-toggle");
  const exportButton = dialog.getByRole("button", { name: "Exportar para os jogadores" });
  await mkdir(screenshotDir, { recursive: true });
  for (const { width, height, openSize, minimum } of [
    { width: 20, height: 14, openSize: 39.8, minimum: 44 },
    { width: 30, height: 20, openSize: 26.5, minimum: 30.5 }
  ]) {
    await openBoard(page, { width, height });
    const size = `${width}x${height}`;
    const openWidth = await checkToggle(dialog, false);
    assert.ok(Math.abs(openWidth / width - openSize) <= 0.5, `Quadrado aberto em ${size}: ${openWidth / width} px`);
    await page.screenshot({ path: `${screenshotDir}/${size}-aberto.png` });
    await toggle.tap();
    await expect(toggle).toBeFocused();
    await expect(exportButton).toBeVisible();
    const closedWidth = await checkToggle(dialog, true);
    assert.ok(closedWidth / width >= minimum, `Quadrado recolhido em ${size}: ${closedWidth / width} px`);
    await page.screenshot({ path: `${screenshotDir}/${size}-escondido.png` });
    await toggle.tap();
    const reopenedWidth = await checkToggle(dialog, false);
    assert.ok(Math.abs(reopenedWidth - openWidth) / width <= 0.5);
    console.log(`${size}: ${(openWidth / width).toFixed(2)} → ${(closedWidth / width).toFixed(2)} px por quadrado`);
    await closeBoard(dialog);
  }

  await openBoard(page);
  const title = dialog.locator(".tactical-map-header > strong");
  const originalTitle = await title.textContent();
  await toggle.tap();
  for (const name of ["Adicionar peça", "Área de efeito", "Mover"]) {
    const box = await dialog.locator(".tactical-map-tools").getByRole("button", { name, exact: true }).boundingBox();
    assert.ok(box.height >= 44, `${name} no topo com ${box.height} px`);
  }
  const piece = dialog.getByRole("button", { name: "Azul", exact: true });
  await piece.tap();
  await expect(title).toHaveText("Azul · Aliado · 1×1 · 0 quadrados");
  await piece.press("ArrowRight");
  await expect(title).toHaveText("Azul · Aliado · 1×1 · 1 quadrado");
  await toggle.tap();
  await expect(title).toHaveText(originalTitle);

  const area = dialog.locator(".tactical-area-card");
  await dialog.getByRole("button", { name: "Área de efeito", exact: true }).tap();
  await expect(area).toBeVisible();
  await expect(toggle).toBeDisabled();
  await area.getByRole("button", { name: "Fixar", exact: true }).tap();
  await expect(toggle).toBeEnabled();
  await toggle.tap();
  await checkToggle(dialog, true);
  const areaCell = dialog.locator(".tactical-area-cell").first();
  await expect(areaCell).toBeVisible();
  await expect(areaCell).toHaveCSS("pointer-events", "none");
  const cell = await areaCell.boundingBox();
  await page.touchscreen.tap(cell.x + cell.width / 2, cell.y + cell.height / 2);
  await expect(area).toHaveJSProperty("hidden", true);

  await closeBoard(dialog);
  await openBoard(page, { width: 30, height: 20 });
  await checkToggle(dialog, true);
  await closeBoard(dialog);
  // Sem terreno nem clima, os botões ficam no topo e o painel só aparece com uma ferramenta ou áreas fixadas.
  await openBoard(page, { environment: false });
  await expect(toggle).toHaveCount(0);
  const tools = dialog.locator(".tactical-map-tools");
  const emptyPanel = dialog.locator(".tactical-environment-panel");
  await expect(tools.getByRole("button", { name: "Adicionar peça", exact: true })).toBeInViewport({ ratio: 1 });
  await expect(emptyPanel).toBeHidden();
  await tools.getByRole("button", { name: "Área de efeito", exact: true }).tap();
  await expect(area).toBeVisible();
  await area.getByRole("button", { name: "Fixar", exact: true }).tap();
  await expect(emptyPanel).toBeVisible();
  await dialog.locator(".tactical-area-list button").tap();
  await area.getByRole("button", { name: "Remover área" }).tap();
  await expect(emptyPanel).toBeHidden();
  await expect(tools.getByRole("button", { name: "Mover", exact: true })).toBeInViewport({ ratio: 1 });
  await closeBoard(dialog);

  await page.reload();
  await openBoard(page);
  await checkToggle(dialog, false);
}

const browser = await chromium.launch({
  executablePath: process.env.QA_CHROME || "/usr/bin/google-chrome",
  // A página de teste vem de page.route; sem isto o Chrome bloqueia o WebSocket do Vite e acusa erro no console.
  args: ["--no-sandbox", "--disable-features=LocalNetworkAccessChecks"]
});

try {
  for (const { width, height, mode } of [
    { width: 1138, height: 712, mode: "master" },
    { width: 1138, height: 712, mode: "players" },
    { width: 1920, height: 945, mode: "master" },
    { width: 1138, height: 640, mode: "master" },
    { width: 712, height: 1138, mode: "master" },
    { width: 390, height: 844, mode: "players" }
  ]) {
    const context = await browser.newContext({ viewport: { width, height }, hasTouch: true, reducedMotion: "reduce" });
    try {
      const page = await context.newPage();
      const errors = [];
      page.on("pageerror", (error) => errors.push(error.message));
      page.on("console", (message) => {
        if (message.type() === "error") errors.push(message.text());
      });
      await setupBoard(page);
      const dialog = page.locator(".tactical-map-fullscreen[open]");
      if (width === 1138 && height === 712 && mode === "master") {
        await checkMainViewport(page, dialog);
      } else {
        const enemyName = "Sentinela de Monte Muralha, Guardiã das Montanhas, dos Vales e dos Portões do Mar";
        await openBoard(page, { mode, enemyName });
        const toggle = dialog.locator(".tactical-panel-toggle");
        if (width === 390) {
          // No celular dos jogadores não há círculo: o terreno abre pelo botão de baixo.
          await expect(toggle).toBeHidden();
          await expect(dialog.locator(".tactical-environment-panel")).toBeHidden();
          await dialog.getByRole("button", { name: "Terreno", exact: true }).tap();
          await expect(dialog.locator(".tactical-environment-panel")).toBeVisible();
          await dialog.getByRole("button", { name: "Terreno", exact: true }).tap();
          const title = dialog.locator(".tactical-map-header > strong");
          await dialog.getByRole("button", { name: enemyName, exact: true }).tap();
          await expect(title).toContainText(enemyName);
          await expect(title).toHaveCSS("text-overflow", "ellipsis");
          const { scrollWidth, clientWidth } = await title.evaluate((el) => ({
            scrollWidth: el.scrollWidth,
            clientWidth: el.clientWidth
          }));
          assert.ok(scrollWidth > clientWidth, `O título de ${scrollWidth} px deve encolher para ${clientWidth} px`);
          assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
          assert.deepEqual(errors, []);
          continue;
        }
        await checkToggle(dialog, false);
        await toggle.tap();
        await expect(toggle).toBeFocused();
        await checkToggle(dialog, true);
        await toggle.tap();
        await checkToggle(dialog, false);
      }
      assert.deepEqual(errors, [], `Erros em ${width}×${height} (${mode})`);
    } finally {
      await context.close();
    }
  }
  console.log("QA tactical panel OK");
} finally {
  await browser.close();
}
