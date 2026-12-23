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

async function setupBoard(page, { mode = "master", environment = "default", panel = false } = {}) {
  await page.route("**/tactical-qa.html", (route) => route.fulfill({
    contentType: "text/html",
    body: '<!doctype html><html lang="pt-BR"><meta name="viewport" content="width=device-width, initial-scale=1"><body></body></html>'
  }));
  await page.goto(new URL("tactical-qa.html", appUrl).href);
  await page.evaluate(async ({ openMode, envMode, usePanel }) => {
    await import("./src/styles.css");
    const { openTacticalMapFullscreen, createTacticalMapPanel } = await import("./src/tacticalMapRenderer.js");
    const { createStandaloneTacticalState } = await import("./src/tacticalEncounterSession.js");

    const width = 20;
    const height = 14;
    const terrain = Array(width * height).fill("floor");
    // C8=(2,7), D8=(3,7), C9=(2,8), D9=(3,8), G8=(6,7), N3=(13,2), M7=(12,6) 6x6
    const pieces = [
      { id: "p1", name: "Azul", kind: "party", side: "ally", glyph: "1", x: 2, y: 7, width: 1, height: 1 },
      { id: "p2", name: "Cinza", kind: "party", side: "ally", glyph: "2", x: 3, y: 7, width: 1, height: 1 },
      { id: "p3", name: "Amarelo", kind: "party", side: "ally", glyph: "3", x: 2, y: 8, width: 1, height: 1 },
      { id: "p4", name: "Preto", kind: "party", side: "ally", glyph: "4", x: 3, y: 8, width: 1, height: 1 },
      { id: "e1", name: "Goblin", kind: "enemy", side: "enemy", glyph: "G1", x: 6, y: 7, width: 1, height: 1 },
      { id: "e2", name: "Arqueiro", kind: "enemy", side: "enemy", glyph: "A1", x: 13, y: 2, width: 1, height: 1 },
      { id: "boss", name: "Colosso", kind: "boss", side: "enemy", glyph: "CO", x: 12, y: 6, width: 6, height: 6 }
    ];

    let terrainSpec = { name: "Floresta", effect: "Árvores esparsas.", features: [] };
    let climate = [{ name: "Neblina", effect: "Camuflagem leve além de 9 m." }];
    if (envMode === "long") {
      terrainSpec = {
        name: "Floresta Densa",
        effect: "Árvores antigas bloqueiam a visão e criam cobertura parcial em vários pontos do campo.",
        features: Array.from({ length: 11 }, (_, i) => ({
          name: `Característica longa ${i + 1}`,
          effect: `Descrição extensa de terreno difícil, vegetação espessa e desníveis acentuados no trecho ${i + 1} do mapa.`
        }))
      };
    } else if (envMode === "empty") {
      terrainSpec = null;
      climate = [];
    }

    const scene = { width, height, terrain, pieces, features: [], markers: [], climate };
    const map = {
      width,
      height,
      cells: terrain,
      enemyCount: 3,
      trapCount: 0,
      terrain: terrainSpec,
      scene
    };
    const state = createStandaloneTacticalState(scene, 4);
    window.__qaReopenFullscreen = () => openTacticalMapFullscreen(map, { state, mode: openMode });
    window.__qaMountPanel = () => {
      const p = createTacticalMapPanel(map, { state });
      document.body.appendChild(p);
      return p;
    };
    if (usePanel) {
      window.__qaMountPanel();
    } else {
      window.__qaReopenFullscreen();
    }
  }, { openMode: mode, envMode: environment, usePanel: panel });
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
  const p1Coords = await cellCoords(grid, 2, 7); // Azul
  await touchTap(cdp, p1Coords.x, p1Coords.y);
  assert.equal(await originSelect.inputValue(), "p1", "Select Origem deve atualizar para p1");
  const auraHits = await card.locator(".tactical-area-hits").innerText();
  assert.match(auraHits, /Cinza/);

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

  // 10. Painel longo (12 itens): "Fixar" e "Cancelar" inteiros na janela e no painel sem rolar
  await setupBoard(page, { environment: "long" });
  const longDialog = page.locator(".tactical-map-fullscreen");
  await longDialog.getByRole("button", { name: "Área de efeito", exact: true }).click();
  const longCard = longDialog.locator(".tactical-area-card");
  await longCard.waitFor({ state: "visible" });
  const envPanel = longDialog.locator(".tactical-environment-panel");
  const panelBox = await envPanel.boundingBox();
  for (const label of ["Fixar", "Cancelar"]) {
    const btnBox = await longCard.getByRole("button", { name: label }).boundingBox();
    assert.ok(btnBox.y >= 0 && btnBox.y + btnBox.height <= viewport.height, `${label} deve caber na janela (${viewportName})`);
    assert.ok(btnBox.y >= panelBox.y && btnBox.y + btnBox.height <= panelBox.y + panelBox.height, `${label} deve caber no painel sem rolar (${viewportName})`);
  }
  const addPieceBg = await longDialog.locator(".tactical-add-piece.has-area-card").evaluate((el) => getComputedStyle(el).backgroundColor);
  assert.notEqual(addPieceBg, "rgba(0, 0, 0, 0)", "tactical-add-piece sticky precisa de fundo opaco");
  await page.screenshot({ path: path.join(outDir, `${viewportName}-painel-longo.png`) });

  // 11. Tarefa 3: gerenciamento de áreas fixadas
  await setupBoard(page);
  const d3 = page.locator(".tactical-map-fullscreen");
  const g3 = d3.locator(".tactical-grid");
  const card3 = d3.locator(".tactical-area-card");
  const list3 = d3.locator(".tactical-area-list");
  const areaBtn3 = d3.getByRole("button", { name: "Área de efeito", exact: true });

  // Fixar círculo em (13, 2) (Arqueiro e2 em N3 -> 1 acerto) e emanação no Jogador 2 (p2 em D8 -> pega p1, p3, p4 = 3 acertos)
  await areaBtn3.click();
  await card3.getByRole("button", { name: "Círculo" }).click();
  const n3 = await cellCoords(g3, 13, 2);
  await touchTap(cdp, n3.x, n3.y);
  await card3.getByRole("button", { name: "Fixar" }).click();

  await areaBtn3.click();
  await card3.getByRole("button", { name: "Emanação" }).click();
  await card3.getByRole("combobox", { name: "Origem" }).selectOption("p2");
  await card3.getByRole("button", { name: "Fixar" }).click();

  const chips = list3.locator("button");
  assert.equal(await chips.count(), 2, "Lista deve mostrar 2 áreas fixadas");
  const chip0Text = await chips.nth(0).innerText();
  const chip1Text = await chips.nth(1).innerText();
  assert.match(chip0Text, /Círculo de 6 m · 1/);
  assert.match(chip1Text, /Emanação de 3 m · 3/);
  const color0 = await chips.nth(0).locator("i").evaluate((el) => el.style.background);
  const color1 = await chips.nth(1).locator("i").evaluate((el) => el.style.background);
  assert.notEqual(color0, color1, "Áreas fixadas devem ter cores diferentes");

  // Cor: antes de fixar e depois, no cartão
  await areaBtn3.click();
  await card3.getByRole("button", { name: "Vermelho" }).click();
  assert.equal(await d3.locator(".tactical-area-cell.is-active").first().evaluate((el) => el.style.getPropertyValue("--area-color")), "#ff5a4f");
  await card3.getByRole("button", { name: "Fixar" }).click();
  await chips.nth(2).click();
  assert.equal(await card3.getByRole("button", { name: "Vermelho" }).getAttribute("aria-pressed"), "true");
  await card3.getByRole("button", { name: "Branco" }).click();
  assert.equal(await card3.getByRole("button", { name: "Vermelho" }).getAttribute("aria-pressed"), "false");
  assert.equal(await chips.nth(2).locator("i").evaluate((el) => el.style.background), "rgb(255, 255, 255)");
  await page.screenshot({ path: path.join(outDir, `${viewportName}-cores.png`) });
  await card3.getByRole("button", { name: "Remover área" }).click();

  // Abrir pela lista e renomear para "Névoa"
  await chips.nth(0).click();
  const nameInput = card3.getByRole("textbox", { name: "Nome da área" });
  await nameInput.fill("Névoa");
  await nameInput.press("Enter");
  await nameInput.evaluate((el) => el.dispatchEvent(new Event("change", { bubbles: true })));
  assert.match(await chips.nth(0).innerText(), /Névoa · 1/);
  await card3.getByRole("button", { name: "Voltar" }).click();

  // Abrir por uma casa livre da área (15, 2) e renomear com HTML <b>x</b> como texto literal
  const freeCircleCell = await cellCoords(g3, 15, 2);
  await touchTap(cdp, freeCircleCell.x, freeCircleCell.y);
  await nameInput.waitFor({ state: "visible" });
  await nameInput.fill("<b>x</b>");
  await nameInput.evaluate((el) => el.dispatchEvent(new Event("change", { bubbles: true })));
  assert.equal(await chips.nth(0).locator("b").count(), 0, "Nome com <b>x</b> não pode virar HTML");
  assert.match(await chips.nth(0).innerText(), /<b>x<\/b> · 1/);
  await nameInput.fill("Névoa");
  await nameInput.evaluate((el) => el.dispatchEvent(new Event("change", { bubbles: true })));

  // Mover e Cancelar deixam as mesmas casas, nome e cor
  const circleCellsBefore = await d3.locator(".tactical-area-cell").evaluateAll((els) =>
    els.map((e) => `${e.style.left},${e.style.top}`).sort()
  );
  await card3.getByRole("button", { name: "Mover", exact: true }).click();
  const f4 = await cellCoords(g3, 5, 3);
  await touchTap(cdp, f4.x, f4.y);
  await card3.getByRole("button", { name: "Cancelar" }).click();
  const circleCellsAfterCancel = await d3.locator(".tactical-area-cell").evaluateAll((els) =>
    els.map((e) => `${e.style.left},${e.style.top}`).sort()
  );
  assert.deepEqual(circleCellsAfterCancel, circleCellsBefore, "Cancelar após Mover deve restaurar as mesmas casas");
  assert.match(await chips.nth(0).innerText(), /Névoa · 1/);
  assert.equal(await chips.nth(0).locator("i").evaluate((el) => el.style.background), color0);

  // Fechar a tela cheia durante "Mover" e reabrir mostra a área no lugar original
  await chips.nth(0).click();
  await card3.getByRole("button", { name: "Mover", exact: true }).click();
  await touchTap(cdp, f4.x, f4.y);
  await d3.getByRole("button", { name: "Fechar" }).click();
  await d3.waitFor({ state: "detached" });
  await page.evaluate(() => window.__qaReopenFullscreen());
  const d3Reopen = page.locator(".tactical-map-fullscreen");
  const circleCellsAfterReopen = await d3Reopen.locator(".tactical-area-cell").evaluateAll((els) =>
    els.map((e) => `${e.style.left},${e.style.top}`).sort()
  );
  assert.deepEqual(circleCellsAfterReopen, circleCellsBefore, "Fechar durante Mover deve manter a área no lugar original");

  // Mover e Fixar mudam só a posição e não duplicam
  const chipsReopen = d3Reopen.locator(".tactical-area-list button");
  const cardReopen = d3Reopen.locator(".tactical-area-card");
  await chipsReopen.nth(0).click();
  await cardReopen.getByRole("button", { name: "Mover", exact: true }).click();
  const g3Reopen = d3Reopen.locator(".tactical-grid");
  const b2 = await cellCoords(g3Reopen, 1, 1);
  await touchTap(cdp, b2.x, b2.y);
  await cardReopen.getByRole("button", { name: "Fixar" }).click();
  assert.equal(await chipsReopen.count(), 2, "Mover e Fixar não deve duplicar a área");
  assert.match(await chipsReopen.nth(0).innerText(), /Névoa · 0/);

  // Fixar cone de p2, mover p2 (leva emanação junto), renomear cone não move cone; remover p2 tira emanação e mantém cone com "De: posição anterior"
  await d3Reopen.getByRole("button", { name: "Área de efeito", exact: true }).click();
  await cardReopen.getByRole("button", { name: "Cone" }).click();
  await cardReopen.getByRole("combobox", { name: "Origem" }).selectOption("p2");
  const rightOfP2 = await cellCoords(g3Reopen, 7, 7);
  await touchTap(cdp, rightOfP2.x, rightOfP2.y);
  await cardReopen.getByRole("button", { name: "Fixar" }).click();
  assert.equal(await chipsReopen.count(), 3);

  // Mover p2 para (4, 7) (E8) -> emanação anda junto (pega Goblin em G8)
  const p2Start = await cellCoords(g3Reopen, 3, 7);
  const p2End = await cellCoords(g3Reopen, 4, 7);
  await touchDrag(cdp, p2Start.x, p2Start.y, p2End.x, p2End.y, 5);
  assert.match(await chipsReopen.nth(1).innerText(), /Emanação de 3 m · 3/);

  // Renomear cone depois de p2 andar não move o cone
  await chipsReopen.nth(2).click();
  const coneCellsBefore = await d3Reopen.locator(".tactical-area-cell").evaluateAll((els) =>
    els.map((e) => `${e.style.left},${e.style.top}`).sort()
  );
  const coneName = cardReopen.getByRole("textbox", { name: "Nome da área" });
  await coneName.fill("Sopro");
  await coneName.evaluate((el) => el.dispatchEvent(new Event("change", { bubbles: true })));
  const coneCellsAfterRename = await d3Reopen.locator(".tactical-area-cell").evaluateAll((els) =>
    els.map((e) => `${e.style.left},${e.style.top}`).sort()
  );
  assert.deepEqual(coneCellsAfterRename, coneCellsBefore, "Renomear cone após dono andar não deve mover o cone");
  await cardReopen.getByRole("button", { name: "Voltar" }).click();

  // Remover p2 tira emanação e mantém cone com "De: posição anterior" ao abrir Mover
  await d3Reopen.getByRole("button", { name: "Cinza" }).click();
  await d3Reopen.getByRole("button", { name: "Remover peça" }).click();
  assert.equal(await chipsReopen.count(), 2, "Remover dono deve remover a emanação e manter o cone");
  await chipsReopen.nth(1).click();
  await cardReopen.getByRole("button", { name: "Mover", exact: true }).click();
  const originAfterRemove = cardReopen.getByRole("combobox", { name: "Origem" });
  const selectedOriginText = await originAfterRemove.locator("option:checked").innerText();
  assert.equal(selectedOriginText, "De: posição anterior", "Select Origem deve mostrar 'De: posição anterior' quando o dono foi removido");
  await cardReopen.getByRole("button", { name: "Cancelar" }).click();

  // Remover área tira a área com um toque
  await chipsReopen.nth(0).click();
  await cardReopen.getByRole("button", { name: "Remover área" }).click();
  assert.equal(await chipsReopen.count(), 1, "Remover área deve tirar a área da lista");

  // Grade pequena mostra as áreas e não tem "Área de efeito"
  await d3Reopen.getByRole("button", { name: "Fechar" }).click();
  await d3Reopen.waitFor({ state: "detached" });
  await page.evaluate(() => window.__qaMountPanel());
  const smallPanel = page.locator(".tactical-map-panel");
  assert.ok((await smallPanel.locator(".tactical-area-cell").count()) > 0, "Grade pequena deve mostrar áreas fixadas");
  assert.equal(await smallPanel.getByRole("button", { name: "Área de efeito" }).count(), 0, "Grade pequena não deve ter Área de efeito");

  // Digitar o nome e tocar direto num botão do cartão: o primeiro toque vale e o nome fica salvo
  await setupBoard(page);
  const dName = page.locator(".tactical-map-fullscreen");
  const cardName = dName.locator(".tactical-area-card");
  const chipsName = dName.locator(".tactical-area-list button");
  const tapButton = async (name) => {
    const box = await cardName.getByRole("button", { name, exact: true }).boundingBox();
    await touchTap(cdp, box.x + box.width / 2, box.y + box.height / 2);
  };
  await dName.getByRole("button", { name: "Área de efeito", exact: true }).click();
  await cardName.getByRole("button", { name: "Círculo" }).click();
  await cardName.getByRole("button", { name: "Fixar" }).click();
  await chipsName.first().click();
  await cardName.getByRole("textbox", { name: "Nome da área" }).pressSequentially("Névoa densa");
  await tapButton("Voltar");
  await cardName.waitFor({ state: "hidden", timeout: 2000 });
  assert.match(await chipsName.first().innerText(), /Névoa densa · /);
  await chipsName.first().click();
  await cardName.getByRole("textbox", { name: "Nome da área" }).fill("Aura");
  await tapButton("Mover");
  await cardName.getByRole("button", { name: "Fixar" }).click({ timeout: 2000 });
  assert.match(await chipsName.first().innerText(), /Aura · /, "Mover logo após digitar mantém o nome novo");
  await chipsName.first().click();
  await cardName.getByRole("textbox", { name: "Nome da área" }).fill("Outra");
  await tapButton("Remover área");
  await cardName.waitFor({ state: "hidden", timeout: 2000 });
  assert.equal(await chipsName.count(), 0);

  // Cone de dono removido que vira emanação passa para uma peça existente
  await dName.getByRole("button", { name: "Área de efeito", exact: true }).click();
  await cardName.getByRole("combobox", { name: "Origem" }).selectOption("p2");
  await cardName.getByRole("button", { name: "Fixar" }).click();
  await dName.getByRole("button", { name: "Cinza" }).click();
  await dName.getByRole("button", { name: "Remover peça" }).click();
  await chipsName.first().click();
  await cardName.getByRole("button", { name: "Mover", exact: true }).click();
  await cardName.getByRole("button", { name: "Emanação" }).click();
  assert.equal(await cardName.getByRole("combobox", { name: "Origem" }).inputValue(), "p1");
  assert.ok((await dName.locator(".tactical-area-cell.is-active").count()) > 0, "Emanação precisa de um dono que exista");

  // Cena sem terreno nem clima abre o painel só para o cartão
  await setupBoard(page, { environment: "empty" });
  const emptyDialog = page.locator(".tactical-map-fullscreen");
  await emptyDialog.getByRole("button", { name: "Área de efeito", exact: true }).click();
  const emptyCard = emptyDialog.locator(".tactical-area-card");
  await emptyCard.waitFor({ state: "visible" });
  const mapColBox = await emptyDialog.locator(".tactical-map-column .tactical-grid").boundingBox();
  const emptyCardBox = await emptyCard.boundingBox();
  const isBeside = emptyCardBox.x + emptyCardBox.width <= mapColBox.x && emptyCardBox.y < mapColBox.y + mapColBox.height / 2;
  const isAbove = emptyCardBox.y + emptyCardBox.height <= mapColBox.y;
  assert.ok(viewport.width > 820 ? isBeside : isAbove, "Sem terreno nem clima, o cartão deve ficar ao lado do mapa, ou acima dele na tela em pé");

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
