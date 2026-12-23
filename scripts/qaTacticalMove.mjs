import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { chromium, expect } from "@playwright/test";

const appUrl = new URL(process.env.QA_APP_URL || "http://localhost:5173/megadungeon/");
const outDir = path.resolve("tmp/previas/mover-pecas/qa");
const width = 20;
const height = 14;
fs.mkdirSync(outDir, { recursive: true });

const browser = await chromium.launch({
  executablePath: process.env.QA_CHROME || "/usr/bin/google-chrome",
  args: ["--no-sandbox"]
});

async function setupBoard(page, { mode = "master", panel = false, expand = true } = {}) {
  await page.route("**/tactical-qa.html", route => route.fulfill({
    contentType: "text/html",
    body: '<!doctype html><html lang="pt-BR"><meta name="viewport" content="width=device-width, initial-scale=1"><body></body></html>'
  }));
  await page.goto(new URL("tactical-qa.html", appUrl).href);
  await page.evaluate(async ({ mode, panel, width, height }) => {
    await import("./src/styles.css");
    const { openTacticalMapFullscreen, createTacticalMapPanel } = await import("./src/tacticalMapRenderer.js");
    const { createStandaloneTacticalState } = await import("./src/tacticalEncounterSession.js");

    const terrain = Array(width * height).fill("floor");
    for (let y = 0; y < 10; y++) terrain[y * width + 8] = "wall";
    const pieces = [
      { id: "p1", name: "Azul", kind: "party", side: "ally", glyph: "1", x: 2, y: 7, width: 1, height: 1 },
      { id: "p2", name: "Cinza", kind: "party", side: "ally", glyph: "2", x: 3, y: 7, width: 1, height: 1 },
      { id: "p3", name: "Amarelo", kind: "party", side: "ally", glyph: "3", x: 2, y: 8, width: 1, height: 1 },
      { id: "p4", name: "Preto", kind: "party", side: "ally", glyph: "4", x: 3, y: 8, width: 1, height: 1 },
      { id: "e1", name: "Goblin", kind: "enemy", side: "enemy", glyph: "G1", x: 6, y: 7, width: 1, height: 1 },
      { id: "e2", name: "Arqueiro", kind: "enemy", side: "enemy", glyph: "A1", x: 13, y: 2, width: 1, height: 1 },
      { id: "boss", name: "Colosso", kind: "boss", side: "enemy", glyph: "CO", x: 12, y: 6, width: 6, height: 6 }
    ];
    const scene = {
      width, height, terrain, pieces, features: [], markers: [],
      climate: [{ name: "Neblina", effect: "Camuflagem leve além de 9 m." }]
    };
    const map = {
      width, height, cells: terrain, enemyCount: 3, trapCount: 0, scene,
      terrain: { name: "Floresta", effect: "Árvores esparsas.", features: [] }
    };
    const state = createStandaloneTacticalState(scene, 4);
    window.__qaState = state;
    if (panel) document.body.appendChild(createTacticalMapPanel(map, { state }));
    else openTacticalMapFullscreen(map, { state, mode });
  }, { mode, panel, width, height });
  if (panel && expand) await page.getByRole("button", { name: "Expandir", exact: true }).click();
}

function board(page) {
  const dialog = page.locator(".tactical-map-fullscreen[open]");
  const card = dialog.locator(".tactical-move-card");
  return {
    dialog,
    card,
    grid: dialog.locator(".tactical-grid"),
    mover: dialog.locator(".tactical-piece-buttons").getByRole("button", { name: "Mover", exact: true }),
    area: dialog.locator(".tactical-piece-buttons").getByRole("button", { name: "Área de efeito", exact: true }),
    pieceSelect: card.getByRole("combobox", { name: "Peça", exact: true }),
    speedSelect: card.getByRole("combobox", { name: "Deslocamento", exact: true }),
    close: card.getByRole("button", { name: "Fechar", exact: true }),
    piece: id => dialog.locator(`.tactical-piece[data-piece-id="${id}"]`),
    type: name => card.getByRole("button", { name, exact: true }),
    cells: dialog.locator(".tactical-move-cell")
  };
}

async function cellCenter(grid, x, y) {
  const box = await grid.boundingBox();
  return {
    x: box.x + ((x + 0.5) / width) * box.width,
    y: box.y + ((y + 0.5) / height) * box.height
  };
}

async function tapCell(page, grid, x, y) {
  const center = await cellCenter(grid, x, y);
  await page.touchscreen.tap(center.x, center.y);
}

async function dragCell(cdp, grid, start, end) {
  const from = await cellCenter(grid, ...start);
  const to = await cellCenter(grid, ...end);
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [from] });
  for (let step = 1; step <= 5; step++) {
    const x = from.x + (to.x - from.x) * step / 5;
    const y = from.y + (to.y - from.y) * step / 5;
    await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x, y }] });
  }
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
}

async function highlightedCells(view) {
  const grid = await view.grid.boundingBox();
  return view.cells.evaluateAll((cells, { grid, width, height }) => cells.map(cell => {
    const box = cell.getBoundingClientRect();
    return [
      Math.floor((box.x + box.width / 2 - grid.x) * width / grid.width),
      Math.floor((box.y + box.height / 2 - grid.y) * height / grid.height)
    ];
  }), { grid, width, height });
}

async function expectPiece(view, id, x, y) {
  const token = view.piece(id);
  await expect(token).toHaveAttribute("data-piece-id", id);
  const position = await token.evaluate(el => ["--piece-x", "--piece-y"].map(key => el.style.getPropertyValue(key)));
  assert.deepEqual(position, [String(x), String(y)], `Posição da peça ${id}`);
}

async function expectDefaults(view) {
  await expect(view.card).toBeVisible();
  await expect(view.speedSelect.locator("option:checked")).toHaveText("9 m (6 q)");
  await expect(view.type("Normal")).toHaveAttribute("aria-pressed", "true");
}

async function captureOpenCard(page, view, name) {
  const card = await view.card.boundingBox();
  const grid = await view.grid.boundingBox();
  assert.ok(card.x + card.width <= grid.x || card.x >= grid.x + grid.width ||
    card.y + card.height <= grid.y || card.y >= grid.y + grid.height, "O cartão não deve cobrir a grade");
  await page.screenshot({ path: path.join(outDir, name) });
}

const context = await browser.newContext({ hasTouch: true, viewport: { width: 1138, height: 712 } });
try {
  const page = await context.newPage();
  page.setDefaultTimeout(5000);
  await setupBoard(page);
  const view = board(page);

  // 1. Mover fica imediatamente ao lado de Área de efeito.
  await expect(view.mover).toBeVisible({ timeout: 3000 });
  assert.equal(await view.mover.evaluate(el => el.previousElementSibling?.textContent), "Área de efeito");

  // 2. O cartão abre com o deslocamento e tipo padrão.
  await view.mover.tap();
  await expectDefaults(view);

  // 3. A faixa de parede fica sem destaque.
  const initial = await highlightedCells(view);
  assert.ok(initial.length > 0, "A grade deve destacar os destinos");
  assert.ok(initial.every(([x, y]) => x !== 8 || y >= 10), "A faixa de parede não deve acender");
  await captureOpenCard(page, view, "1138x712-mestre.png");

  // 3b. O quadrado do inimigo fica sem destaque.
  assert.ok(!initial.some(([x, y]) => x === 6 && y === 7), "O inimigo não deve estar em célula acesa");
  assert.ok(initial.some(([x, y]) => x === 6 && y === 6), "O quadrado ao lado do inimigo continua aceso");

  // 4. Um toque no centro de uma célula acesa vazia move a peça.
  assert.ok(initial.some(([x, y]) => x === 4 && y === 6), "O destino vazio deve estar aceso");
  await tapCell(page, view.grid, 4, 6);
  await expectPiece(view, "p1", 4, 6);

  // 5. Tocar em outro aliado aceso move a peça escolhida sem trocar a seleção.
  assert.ok((await highlightedCells(view)).some(([x, y]) => x === 3 && y === 7), "O aliado deve estar em célula acesa");
  await tapCell(page, view.grid, 3, 7);
  await expectPiece(view, "p1", 3, 7);
  await expectPiece(view, "p2", 3, 7);
  await expect(view.pieceSelect).toHaveValue("p1");
  assert.equal(await page.evaluate(() => window.__qaState.selectedId), "p1");

  // 6. Tocar numa célula apagada deixa a peça e a seleção no lugar.
  assert.ok(!(await highlightedCells(view)).some(([x, y]) => x === 8 && y === 7), "O destino apagado deve ficar sem destaque");
  await tapCell(page, view.grid, 8, 7);
  await expectPiece(view, "p1", 3, 7);
  await expect(view.pieceSelect).toHaveValue("p1");

  // 7. O cartão guarda o tipo e o deslocamento por peça.
  await view.type("Voo").tap();
  await view.speedSelect.selectOption({ label: "15 m (10 q)" });
  await view.pieceSelect.selectOption("p2");
  await expectDefaults(view);
  await view.pieceSelect.selectOption("p1");
  await expect(view.type("Voo")).toHaveAttribute("aria-pressed", "true");
  await expect(view.speedSelect.locator("option:checked")).toHaveText("15 m (10 q)");

  // 8. As duas ferramentas se fecham reciprocamente e a prévia de área é descartada.
  const areaCount = await page.evaluate(() => window.__qaState.areas.length);
  await view.area.tap();
  const areaCard = view.dialog.locator(".tactical-area-card");
  await expect(areaCard.getByRole("button", { name: "Cancelar", exact: true })).toBeVisible();
  await expect(view.card).toBeHidden();
  await expect(view.cells).toHaveCount(0);
  await view.mover.tap();
  await expect(view.card).toBeVisible();
  await expect(areaCard).toBeHidden();
  assert.equal(await page.evaluate(() => window.__qaState.areas.length), areaCount);
  await expect(view.dialog.locator(".tactical-area-cell.is-active")).toHaveCount(0);

  // 9. A partir do painel, recolher só volta a funcionar depois de fechar Mover.
  const panelPage = await context.newPage();
  await setupBoard(panelPage, { panel: true });
  const panelView = board(panelPage);
  const toggle = panelView.dialog.locator(".tactical-panel-toggle");
  await expect(toggle).toBeEnabled();
  await panelView.mover.tap();
  await expect(toggle).toBeDisabled();
  await captureOpenCard(panelPage, panelView, "1138x712-painel.png");
  await panelView.close.tap();
  await expect(toggle).toBeEnabled();
  await panelPage.close();

  // 10. Remover a peça selecionada escolhe a próxima e fechar ocorre ao esvaziar a cena.
  await page.evaluate(() => window.__qaState.removePiece("p1"));
  await expect(view.pieceSelect).toHaveValue("p2");
  assert.equal(await page.evaluate(() => window.__qaState.selectedId), "p2");
  await page.evaluate(() => {
    const state = window.__qaState;
    for (const piece of state.pieces.filter(piece => piece.side === "ally")) state.removePiece(piece.id);
  });
  await expect(view.pieceSelect).toHaveValue("e1");
  await page.evaluate(() => {
    const state = window.__qaState;
    for (const piece of [...state.pieces]) state.removePiece(piece.id);
  });
  await expect(view.card).toBeHidden();
  await page.close();

  // 11. Na tela dos jogadores, o cartão abre com os padrões e move por toque.
  const playersPage = await context.newPage();
  await setupBoard(playersPage, { mode: "players" });
  const players = board(playersPage);
  await players.mover.tap();
  await expectDefaults(players);
  assert.ok((await highlightedCells(players)).some(([x, y]) => x === 4 && y === 6));
  await tapCell(playersPage, players.grid, 4, 6);
  await expectPiece(players, "p1", 4, 6);
  await captureOpenCard(playersPage, players, "1138x712-jogadores.png");

  // 12. Com o cartão fechado, o arraste da peça continua funcionando.
  await players.close.tap();
  await expect(players.card).toBeHidden();
  const cdp = await context.newCDPSession(playersPage);
  await dragCell(cdp, players.grid, [4, 6], [5, 6]);
  await expectPiece(players, "p1", 5, 6);

  // 13. Duplo clique no mapa do mestre abre Mover com a peça clicada.
  const masterPage = await context.newPage();
  await setupBoard(masterPage);
  const master = board(masterPage);
  await master.piece("p2").dblclick();
  await expect(master.card).toBeVisible();
  await expect(master.pieceSelect).toHaveValue("p2");
  await captureOpenCard(masterPage, master, "1138x712-duplo-clique.png");

  // 14. Com Mover ou Área abertos, os cliques na grade não acionam as peças.
  const pieceLayer = master.dialog.locator(".tactical-piece-layer");
  const cinza = await cellCenter(master.grid, 3, 7);
  await expect(pieceLayer).toHaveAttribute("inert", "");
  await masterPage.mouse.dblclick(cinza.x, cinza.y);
  await expect(master.pieceSelect).toHaveValue("p2");
  await master.area.click();
  const masterArea = master.dialog.locator(".tactical-area-card");
  await expect(pieceLayer).toHaveAttribute("inert", "");
  await masterPage.mouse.dblclick(cinza.x, cinza.y);
  await expect(masterArea).toBeVisible();
  await expect(master.card).toBeHidden();
  await masterArea.getByRole("button", { name: "Cancelar", exact: true }).click();

  // 15. Arrastar duas casas e clicar uma vez só seleciona a peça.
  const start = await cellCenter(master.grid, 2, 7);
  const end = await cellCenter(master.grid, 4, 7);
  await masterPage.mouse.move(start.x, start.y);
  await masterPage.mouse.down();
  await masterPage.mouse.move(end.x, end.y, { steps: 5 });
  await masterPage.mouse.up();
  await masterPage.mouse.click(end.x, end.y);
  await expectPiece(master, "p1", 4, 7);
  await expect(master.piece("p1")).toHaveAttribute("aria-pressed", "true");
  await expect(master.card).toBeHidden();

  // 16. Dois toques na tela também abrem Mover com a peça escolhida.
  await masterPage.touchscreen.tap(cinza.x, cinza.y);
  await masterPage.touchscreen.tap(cinza.x, cinza.y);
  await expect(master.card).toBeVisible();
  await expect(master.pieceSelect).toHaveValue("p2");
  await masterPage.close();

  // 17. O duplo clique também funciona na tela cheia dos jogadores.
  await players.piece("p2").dblclick();
  await expect(players.card).toBeVisible();
  await expect(players.pieceSelect).toHaveValue("p2");
  await playersPage.close();

  // 18. Antes de expandir o painel, o duplo clique não abre Mover.
  const embeddedPage = await context.newPage();
  await setupBoard(embeddedPage, { panel: true, expand: false });
  const embedded = embeddedPage.locator(".tactical-map-panel");
  await expect(embedded.getByRole("button", { name: "Expandir", exact: true })).toBeVisible();
  await expect(embedded.getByRole("button", { name: "Mover", exact: true })).toHaveCount(0);
  await embedded.locator('.tactical-piece[data-piece-id="p2"]').dblclick();
  await expect(embeddedPage.locator(".tactical-move-card")).toHaveCount(0);
  await embeddedPage.close();

  console.log("QA tactical move OK (19 verificações)");
} finally {
  await browser.close();
}
