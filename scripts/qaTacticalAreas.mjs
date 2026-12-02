import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { chromium } from "@playwright/test";

const appUrl = new URL(process.env.QA_APP_URL || "http://localhost:5173/megadungeon/");
const outDir = path.resolve("tmp/previas/areas-de-efeito/qa");
fs.mkdirSync(outDir, { recursive: true });

const browser = await chromium.launch({
  executablePath: process.env.QA_CHROME || "/usr/bin/google-chrome",
  args: ["--no-sandbox"]
});

async function setupBoard(page, { mode = "master" } = {}) {
  await page.route("**/tactical-qa.html", (route) => route.fulfill({
    contentType: "text/html",
    body: '<!doctype html><html lang="pt-BR"><meta name="viewport" content="width=device-width, initial-scale=1"><body></body></html>'
  }));
  await page.goto(new URL("tactical-qa.html", appUrl).href);
  await page.evaluate(async (openMode) => {
    await import("./src/styles.css");
    const { openTacticalMapFullscreen } = await import("./src/tacticalMapRenderer.js");
    const { createStandaloneTacticalState } = await import("./src/tacticalEncounterSession.js");

    const width = 20;
    const height = 14;
    const terrain = Array(width * height).fill("floor");
    // C8=(2,7), D8=(3,7), C9=(2,8), D9=(3,8), G8=(6,7), N3=(13,2), M7=(12,6) 6x6
    const pieces = [
      { id: "p1", name: "Jogador 1", kind: "party", side: "ally", glyph: "1", x: 2, y: 7, width: 1, height: 1 },
      { id: "p2", name: "Jogador 2", kind: "party", side: "ally", glyph: "2", x: 3, y: 7, width: 1, height: 1 },
      { id: "p3", name: "Jogador 3", kind: "party", side: "ally", glyph: "3", x: 2, y: 8, width: 1, height: 1 },
      { id: "p4", name: "Jogador 4", kind: "party", side: "ally", glyph: "4", x: 3, y: 8, width: 1, height: 1 },
      { id: "e1", name: "Goblin", kind: "enemy", side: "enemy", glyph: "G1", x: 6, y: 7, width: 1, height: 1 },
      { id: "e2", name: "Arqueiro", kind: "enemy", side: "enemy", glyph: "A1", x: 13, y: 2, width: 1, height: 1 },
      { id: "boss", name: "Colosso", kind: "boss", side: "enemy", glyph: "CO", x: 12, y: 6, width: 6, height: 6 }
    ];
    const scene = { width, height, terrain, pieces, features: [], markers: [], climate: [{ name: "Neblina", effect: "Camuflagem leve além de 9 m." }] };
    const map = {
      width,
      height,
      cells: terrain,
      enemyCount: 3,
      trapCount: 0,
      terrain: { name: "Floresta", effect: "Árvores esparsas.", features: [] },
      scene
    };
    const state = createStandaloneTacticalState(scene, 4);
    openTacticalMapFullscreen(map, { state, mode: openMode });
  }, mode);
}

async function cellCoords(gridLocator, gx, gy) {
  const box = await gridLocator.boundingBox();
  return {
    x: box.x + ((gx + 0.5) / 20) * box.width,
    y: box.y + ((gy + 0.5) / 14) * box.height
  };
}

async function touchTap(cdp, x, y) {
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: Math.round(x), y: Math.round(y) }] });
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
}

async function touchDrag(cdp, x1, y1, x2, y2, steps = 5) {
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: Math.round(x1), y: Math.round(y1) }] });
  for (let i = 1; i <= steps; i++) {
    const x = Math.round(x1 + ((x2 - x1) * i) / steps);
    const y = Math.round(y1 + ((y2 - y1) * i) / steps);
    await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x, y }] });
  }
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
}

async function runViewportChecks(viewportName, viewport) {
  const context = await browser.newContext({ hasTouch: true, viewport });
  const page = await context.newPage();
  const consoleErrors = [];
  page.on("pageerror", (err) => consoleErrors.push(err.message));
  page.on("console", (msg) => {
    if (msg.type() === "error") {
      const text = msg.text();
      if (text.includes("ERR_BLOCKED_BY_LOCAL_NETWORK_ACCESS_CHECKS") || text.includes("[vite] failed to connect to websocket")) return;
      consoleErrors.push(text);
    }
  });

  await setupBoard(page, { mode: "master" });
  const cdp = await context.newCDPSession(page);

  const dialog = page.locator(".tactical-map-fullscreen");
  const grid = dialog.locator(".tactical-grid");
  const addPieceBtn = dialog.getByRole("button", { name: "Adicionar peça", exact: true });
  const areaBtn = dialog.getByRole("button", { name: "Área de efeito", exact: true });
  await areaBtn.waitFor({ state: "visible", timeout: 3000 });

  // 1. Abrir cartão esconde "Adicionar peça"
  await areaBtn.click();
  const card = dialog.locator(".tactical-area-card");
  await card.waitFor({ state: "visible" });
  assert.equal(await addPieceBtn.isVisible(), false, "Adicionar peça deve ficar oculto com cartão aberto");

  // 2. Cone de 9 m do Jogador 2 para a direita cobre 24 casas, só G8 tem is-in-area
  const originSelect = card.getByRole("combobox", { name: "Origem" });
  await originSelect.selectOption("p2");
  const targetRight = await cellCoords(grid, 7, 7); // H8 -> direita de D8 (3,7)
  await touchTap(cdp, targetRight.x, targetRight.y);

  const coneCells = await dialog.locator(".tactical-area-cell.is-active").count();
  assert.equal(coneCells, 24, `Cone de 9 m deve cobrir 24 casas (encontrou ${coneCells})`);

  const inAreaIds = await dialog.locator(".tactical-piece.is-in-area").evaluateAll((els) => els.map((e) => e.dataset.pieceId));
  assert.deepEqual(inAreaIds, ["e1"], "Apenas o inimigo em G8 (e1) deve ter is-in-area");
  const hitsText = await card.locator(".tactical-area-hits").innerText();
  assert.match(hitsText, /Na área: 1/);
  assert.match(hitsText, /Goblin \(GO\)/);

  await page.screenshot({ path: path.join(outDir, `${viewportName}-cone.png`) });

  // 3. Tocar e arrastar sobre uma peça com área aberta não move a peça; setas do teclado também não
  const goblin = dialog.getByRole("button", { name: "Goblin" });
  const beforeX = await goblin.evaluate((el) => el.style.getPropertyValue("--piece-x"));
  const beforeY = await goblin.evaluate((el) => el.style.getPropertyValue("--piece-y"));
  const g8 = await cellCoords(grid, 6, 7);
  const g5 = await cellCoords(grid, 6, 4);
  await touchDrag(cdp, g8.x, g8.y, g5.x, g5.y);
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowDown");
  const afterX = await goblin.evaluate((el) => el.style.getPropertyValue("--piece-x"));
  const afterY = await goblin.evaluate((el) => el.style.getPropertyValue("--piece-y"));
  assert.equal(afterX, beforeX, "Peça não pode se mover ao arrastar com área aberta");
  assert.equal(afterY, beforeY, "Peça não pode se mover com área aberta");

  // Reapontar para a direita após o teste de arraste
  await touchTap(cdp, targetRight.x, targetRight.y);

  // 4. Girar oito vezes volta ao mesmo desenho numa peça 1x1
  const getCellCoords = async () =>
    dialog.locator(".tactical-area-cell.is-active").evaluateAll((els) =>
      els.map((e) => `${e.style.left},${e.style.top}`).sort()
    );
  const initialShape = await getCellCoords();
  const rotateBtn = card.getByRole("button", { name: "Girar" });
  for (let i = 0; i < 8; i++) {
    await rotateBtn.click();
  }
  const afterRotateShape = await getCellCoords();
  assert.deepEqual(afterRotateShape, initialShape, "Girar 8 vezes deve voltar ao mesmo desenho em peça 1x1");

  // 5. Origem na criatura 6x6 (Colosso em M7..R12 -> x=12..17, y=6..11), arrastar ponto branco 3 casas
  await originSelect.selectOption("boss");
  const handle = dialog.locator(".tactical-area-handle");
  await handle.waitFor({ state: "visible" });
  const handleBox = await handle.boundingBox();
  const hx = handleBox.x + handleBox.width / 2;
  const hy = handleBox.y + handleBox.height / 2;
  const gridBox = await grid.boundingBox();
  const cellW = gridBox.width / 20;
  const cellH = gridBox.height / 14;

  const initialLeftPct = parseFloat(await handle.evaluate((el) => el.style.left));
  const initialTopPct = parseFloat(await handle.evaluate((el) => el.style.top));

  // Arrastar 3 casas para baixo ou para a direita/esquerda ao longo da borda adjacente
  // Se estiver na borda esquerda (x=11), arrastar 3 casas para baixo (dy = +3 * cellH) ou para cima
  const dyDir = initialTopPct > 65 ? -3 : 3;
  await touchDrag(cdp, hx, hy, hx, hy + dyDir * cellH, 8);
  const movedTopPct = parseFloat(await handle.evaluate((el) => el.style.top));
  const deltaRows = Math.round(Math.abs(movedTopPct - initialTopPct) * 14 / 100);
  assert.equal(deltaRows, 3, `Ponto branco deve mover 3 casas (moveu ${deltaRows})`);

  await page.screenshot({ path: path.join(outDir, `${viewportName}-origem-6x6.png`) });

  // Mirar em outra direção do mesmo lado mantém o ponto ali
  const sideLeftX = initialLeftPct < 60 ? 9 : 19;
  const newAim = await cellCoords(grid, sideLeftX, Math.round((movedTopPct / 100) * 14) + (dyDir > 0 ? 1 : -1));
  await touchTap(cdp, newAim.x, newAim.y);
  const afterAimTopPct = parseFloat(await handle.evaluate((el) => el.style.top));
  assert.equal(Math.round(afterAimTopPct * 10), Math.round(movedTopPct * 10), "Ponto branco deve permanecer no mesmo lugar ao mirar no mesmo lado");

  // 6. Círculo arrastado duas casas anda duas casas, e o toque o centra
  await card.getByRole("button", { name: "Círculo" }).click();
  const centerMarker = dialog.locator(".tactical-area-center");
  await centerMarker.waitFor({ state: "visible" });
  const cBeforeLeft = parseFloat(await centerMarker.evaluate((el) => el.style.left));
  const cBeforeTop = parseFloat(await centerMarker.evaluate((el) => el.style.top));
  const cStart = await cellCoords(grid, 10, 7);
  await touchDrag(cdp, cStart.x, cStart.y, cStart.x + 2 * cellW, cStart.y + 2 * cellH, 6);
  const cAfterLeft = parseFloat(await centerMarker.evaluate((el) => el.style.left));
  const cAfterTop = parseFloat(await centerMarker.evaluate((el) => el.style.top));
  assert.equal(Math.round((cAfterLeft - cBeforeLeft) * 20 / 100), 2, "Círculo deve andar 2 casas em X");
  assert.equal(Math.round((cAfterTop - cBeforeTop) * 14 / 100), 2, "Círculo deve andar 2 casas em Y");

  const tapCenter = await cellCoords(grid, 5, 5);
  await touchTap(cdp, tapCenter.x, tapCenter.y);
  const cTappedLeft = parseFloat(await centerMarker.evaluate((el) => el.style.left));
  const cTappedTop = parseFloat(await centerMarker.evaluate((el) => el.style.top));
  assert.ok(Math.abs((cTappedLeft / 100) * 20 - 6) <= 1, "Toque deve centrar o círculo perto da interseção tocada");
  assert.ok(Math.abs((cTappedTop / 100) * 14 - 6) <= 1, "Toque deve centrar o círculo perto da interseção tocada");

  // 7. Na emanação, tocar em outra peça troca o dono na lista e no select
  await card.getByRole("button", { name: "Emanação" }).click();
  const p1Coords = await cellCoords(grid, 2, 7); // Jogador 1
  await touchTap(cdp, p1Coords.x, p1Coords.y);
  assert.equal(await originSelect.inputValue(), "p1", "Select Origem deve atualizar para p1");
  const auraHits = await card.locator(".tactical-area-hits").innerText();
  assert.match(auraHits, /Jogador 2/);

  // 8. Cancelar não deixa área; Fixar deixa, com as peças por cima e arrastáveis de novo
  await card.getByRole("button", { name: "Cancelar" }).click();
  assert.equal(await dialog.locator(".tactical-area-cell").count(), 0, "Cancelar não deve deixar área");
  assert.equal(await addPieceBtn.isVisible(), true, "Adicionar peça deve reaparecer");

  await areaBtn.click();
  await card.getByRole("button", { name: "Fixar" }).click();
  assert.ok((await dialog.locator(".tactical-area-cell").count()) > 0, "Fixar deve deixar a área desenhada");
  assert.equal(await dialog.locator(".tactical-area-list button").count(), 1, "Lista de áreas fixadas deve ter 1 item");

  await page.screenshot({ path: path.join(outDir, `${viewportName}-fixada.png`) });

  // Peça volta a ser arrastável
  const g8After = await cellCoords(grid, 6, 7);
  const h8After = await cellCoords(grid, 7, 7);
  await touchDrag(cdp, g8After.x, g8After.y, h8After.x, h8After.y, 5);
  assert.equal(await goblin.evaluate((el) => el.style.getPropertyValue("--piece-x")), "7", "Peça deve voltar a ser arrastável após fixar");

  // 9. Modo players tem a ferramenta
  await setupBoard(page, { mode: "players" });
  const playersDialog = page.locator(".tactical-map-fullscreen");
  await playersDialog.getByRole("button", { name: "Área de efeito", exact: true }).waitFor({ state: "visible", timeout: 3000 });

  assert.deepEqual(consoleErrors, [], `Erros no console em ${viewportName}: ${consoleErrors.join("; ")}`);
  await context.close();
}

try {
  await runViewportChecks("1280x800", { width: 1280, height: 800 });
  await runViewportChecks("820x1180", { width: 820, height: 1180 });
  console.log("QA tactical areas OK");
} finally {
  await browser.close();
}
