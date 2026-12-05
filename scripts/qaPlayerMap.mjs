import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import path from "node:path";
import { chromium } from "@playwright/test";
import { createArchipelagoState } from "../src/archipelagoState.js";
import { archipelago21to30Profile as profile } from "../src/floorProfiles/archipelago21to30.js";
import { createRng } from "../src/random.js";
import { encodeSessionCode } from "../src/sessionCode.js";
import { packPlayerScene, unpackPlayerScene } from "../src/tacticalShare.js";

const url = process.env.QA_APP_URL || "http://localhost:5173/megadungeon/";
const screenshotsDir = path.resolve("tmp/previas/mapa-para-jogadores/qa");
await mkdir(screenshotsDir, { recursive: true });

const browser = await chromium.launch({
  executablePath: process.env.QA_CHROME || "/usr/bin/google-chrome",
  args: ["--no-sandbox"]
});

const seed = "a";
const state = createArchipelagoState(profile, createRng(seed));
const worldDraft = { islands: state.getSnapshot().islands };
const island = worldDraft.islands.find(
  (item) => item.available && item.objectives.some((objective) => objective.type === "combate")
);
const sector = island.objectives.find((objective) => objective.type === "combate");
assert.ok(island && sector);
assert.ok(state.exploreIsland(island.floor, { mapSeed: seed }));
assert.ok(state.openSector(island.floor, sector.id));

const errors = [];
const readPos = async (piece) => ({
  x: await piece.evaluate((el) => el.style.getPropertyValue("--piece-x")),
  y: await piece.evaluate((el) => el.style.getPropertyValue("--piece-y"))
});

async function movePieceOneStep(piece) {
  const before = await readPos(piece);
  for (const key of ["ArrowRight", "ArrowLeft", "ArrowDown", "ArrowUp"]) {
    await piece.press(key);
    const after = await readPos(piece);
    if (after.x !== before.x || after.y !== before.y) return after;
  }
  throw new Error("Não foi possível mover a peça em nenhuma direção.");
}

async function verifyPlayerBoard(playerPage, expectedTitle, expectedEnemyPos, enemyNames, screenshotName) {
  const board = playerPage.locator(".tactical-map-fullscreen[open]");
  await board.locator(".tactical-piece.is-ally").first().waitFor();

  assert.equal(await board.locator(".tactical-piece.is-ally").count(), 6);
  for (const name of ["Azul", "Cinza", "Amarelo", "Preto", "Verde", "Vermelho"]) {
    assert.equal(await board.getByRole("button", { name, exact: true }).count(), 1);
  }

  const headerTitle = await board.locator(".tactical-map-header strong").textContent();
  assert.equal(headerTitle?.trim(), expectedTitle);
  assert.equal(await board.locator('button[aria-label="Exportar para os jogadores"]').count(), 0);

  const enemy = board.locator(".tactical-piece.is-enemy").first();
  const enemyPos = await readPos(enemy);
  assert.deepEqual(enemyPos, expectedEnemyPos);

  // Varredura de segredos
  assert.equal(await board.locator(".tactical-overlay.is-trap").count(), 0);
  const leakedText = await board.evaluate((root) => {
    const texts = [root.innerText];
    for (const el of root.querySelectorAll("[title], [aria-label]")) {
      const title = el.getAttribute("title");
      const label = el.getAttribute("aria-label");
      if (title) texts.push(title);
      if (label) texts.push(label);
    }
    return texts.join("\n");
  });
  assert.ok(!/armadilha|dardo|virote/i.test(leakedText), `Texto proibido vazou na tela dos jogadores: ${leakedText}`);
  for (const creatureName of enemyNames) {
    assert.ok(
      !leakedText.toLowerCase().includes(creatureName.toLowerCase()),
      `Nome de criatura "${creatureName}" vazou na tela dos jogadores.`
    );
  }

  // Verificar régua A na primeira coluna e 1 na primeira linha
  const rulerCheck = await board.evaluate((root) => {
    const colA = root.querySelector(".tactical-ruler-cols span");
    const row1 = root.querySelector(".tactical-ruler-rows span");
    const firstCell = root.querySelector(".tactical-grid .tactical-cell");
    if (!colA || !row1 || !firstCell) return null;
    const aRect = colA.getBoundingClientRect();
    const rRect = row1.getBoundingClientRect();
    const cRect = firstCell.getBoundingClientRect();
    return {
      colText: colA.textContent?.trim(),
      rowText: row1.textContent?.trim(),
      colDiff: Math.abs(aRect.left - cRect.left),
      rowDiff: Math.abs(rRect.top - cRect.top)
    };
  });
  assert.ok(rulerCheck);
  assert.equal(rulerCheck.colText, "A");
  assert.equal(rulerCheck.rowText, "1");
  assert.ok(rulerCheck.colDiff <= 4, `Régua A desalinhada: ${rulerCheck.colDiff}px`);
  assert.ok(rulerCheck.rowDiff <= 4, `Régua 1 desalinhada: ${rulerCheck.rowDiff}px`);

  if (screenshotName) {
    await playerPage.screenshot({ path: path.join(screenshotsDir, screenshotName) });
  }
}

try {
  // 1. Mestre: carregar sessão do arquipélago com 6 jogadores, mover inimigo e exportar
  const masterPage = await browser.newPage({ viewport: { width: 1024, height: 768 }, serviceWorkers: "block" });
  masterPage.setDefaultTimeout(8000);
  masterPage.on("pageerror", (error) => errors.push(`master: ${error.message}`));

  const session = encodeSessionCode({
    v: 1,
    mode: profile.mode,
    profile: profile.id,
    floor: island.floor,
    mapSeed: seed,
    unknownPaths: false,
    tacticalPartySize: 6,
    missions: { profileId: profile.id, selected: [], selectionLocked: false, history: [] },
    archipelagoState: state.exportSessionState()
  });

  await masterPage.goto(url);
  await masterPage.locator("#rangeDialog[open]").waitFor();
  await masterPage.locator("#sessionFile").setInputFiles({
    name: "player-map-qa.txt",
    mimeType: "text/plain",
    buffer: Buffer.from(session)
  });
  await masterPage.locator("#rangeDialog").waitFor({ state: "hidden" });
  await masterPage.locator(".archipelago-island").filter({ has: masterPage.getByText(island.name, { exact: true }) }).click();

  const islandDialog = masterPage.locator("dialog.archipelago-dialog:not(.archipelago-encounter-dialog)[open]");
  await islandDialog.locator(`[data-direction="${sector.direction}"]`).click();

  const encounter = masterPage.locator(".archipelago-encounter-dialog[open]");
  await encounter.getByRole("button", { name: "Abrir mapa tático" }).click();

  const masterBoard = masterPage.locator(".tactical-map-fullscreen[open]");
  await masterBoard.locator(".tactical-piece.is-ally").first().waitFor();
  assert.equal(await masterBoard.locator(".tactical-piece.is-ally").count(), 6);

  const enemyNames = await masterBoard.locator(".tactical-piece.is-enemy").evaluateAll((nodes) =>
    nodes
      .map((node) => node.getAttribute("aria-label") || "")
      .map((name) => name.replace(/\s+\d+$/, "").trim())
      .filter((name) => name.length >= 3)
  );
  assert.ok(enemyNames.length > 0, "Nenhuma criatura inimiga encontrada na cena do mestre.");

  const masterEnemy = masterBoard.locator(".tactical-piece.is-enemy").first();
  const movedEnemyPos = await movePieceOneStep(masterEnemy);

  // Descobrir a coordenada final esperada a partir da grade do mestre
  const gridDims = await masterBoard.evaluate((root) => ({
    cols: root.querySelectorAll(".tactical-ruler-cols span").length,
    rows: root.querySelectorAll(".tactical-ruler-rows span").length
  }));
  const lastCol = String.fromCharCode(65 + gridDims.cols - 1);
  const expectedTitle = `Mapa dos jogadores · A1–${lastCol}${gridDims.rows}`;

  // Toque duplo em exportar abre uma única janela.
  await masterBoard.locator('button[aria-label="Exportar para os jogadores"]').dblclick();
  const shareDialog = masterPage.locator("dialog.tactical-share-dialog[open]");
  await shareDialog.waitFor();
  await masterPage.waitForTimeout(400);
  assert.equal(await masterPage.locator("dialog.tactical-share-dialog[open]").count(), 1, "toque duplo abriu mais de uma janela de exportar");
  const playerLink = await shareDialog.getAttribute("data-player-link");
  assert.ok(playerLink && playerLink.includes("#mapa="), "data-player-link ausente ou inválido.");
  const qrSrc = await shareDialog.locator(".tactical-share-qr img").getAttribute("src");
  assert.ok(qrSrc && qrSrc.startsWith("data:image/"), "QR code não foi gerado.");
  await masterPage.close();

  // 2 e 3. Abrir link em páginas novas (1024x768 e 768x1024)
  for (const viewport of [
    { width: 1024, height: 768, file: "player-map-1024x768.png" },
    { width: 768, height: 1024, file: "player-map-768x1024.png" }
  ]) {
    const playerPage = await browser.newPage({ viewport: { width: viewport.width, height: viewport.height }, serviceWorkers: "block" });
    playerPage.setDefaultTimeout(8000);
    playerPage.on("pageerror", (error) => errors.push(`player-${viewport.width}: ${error.message}`));

    await playerPage.goto(playerLink);
    await verifyPlayerBoard(playerPage, expectedTitle, movedEnemyPos, enemyNames, viewport.file);

    if (viewport.width === 1024) {
      // 4. Mover peça, Adicionar peça e Remover peça na tela dos jogadores
      const playerBoard = playerPage.locator(".tactical-map-fullscreen[open]");
      const p1 = playerBoard.getByRole("button", { name: "Azul", exact: true });
      await movePieceOneStep(p1);

      const initialAllies = await playerBoard.locator(".tactical-piece.is-ally").count();
      await playerBoard.getByRole("button", { name: "Adicionar peça", exact: true }).click();
      const pieceDialog = playerPage.locator("dialog.tactical-piece-dialog[open]");
      await pieceDialog.locator('input[aria-label="Nome da peça"]').fill("Escudeiro");
      await pieceDialog.getByRole("button", { name: "Adicionar", exact: true }).click();
      await pieceDialog.waitFor({ state: "hidden" });
      assert.equal(await playerBoard.locator(".tactical-piece.is-ally").count(), initialAllies + 1);

      await playerBoard.getByRole("button", { name: "Escudeiro", exact: true }).click();
      await playerBoard.getByRole("button", { name: "Remover peça", exact: true }).click();
      assert.equal(await playerBoard.locator(".tactical-piece.is-ally").count(), initialAllies);

      // 5. Fechar remove #mapa= e recarregar não reabre o mapa
      await playerBoard.getByRole("button", { name: "Fechar", exact: true }).click();
      await playerPage.locator(".tactical-map-fullscreen[open]").waitFor({ state: "hidden" });
      assert.ok(!playerPage.url().includes("#mapa="), "URL ainda contém #mapa= após fechar.");

      await playerPage.reload();
      await playerPage.locator("#rangeDialog[open]").waitFor();
      assert.equal(await playerPage.locator(".tactical-map-fullscreen[open]").count(), 0);
    }

    await playerPage.close();
  }

  // 6. Importar mapa na tela inicial
  const homePage = await browser.newPage({ viewport: { width: 1024, height: 768 }, serviceWorkers: "block" });
  homePage.setDefaultTimeout(8000);
  homePage.on("pageerror", (error) => errors.push(`home: ${error.message}`));

  await homePage.goto(url);
  await homePage.locator("#rangeDialog[open]").waitFor();
  await homePage.locator("#quickImportMap").click();

  const importDialog = homePage.locator("dialog.tactical-share-dialog[open]");
  await importDialog.waitFor();
  await importDialog.locator("textarea").fill("abc");
  await importDialog.getByRole("button", { name: "Abrir mapa", exact: true }).click();
  await importDialog.locator('[role="alert"]').waitFor();
  const errorText = await importDialog.locator('[role="alert"]').textContent();
  assert.ok(errorText?.includes("Não foi possível ler este mapa"), `Mensagem inesperada: ${errorText}`);

  const code = playerLink.split("#mapa=")[1];
  await importDialog.locator("textarea").fill(code);
  await importDialog.getByRole("button", { name: "Abrir mapa", exact: true }).click();
  await importDialog.waitFor({ state: "hidden" });

  await verifyPlayerBoard(homePage, expectedTitle, movedEnemyPos, enemyNames, null);

  // 7. Segundo link na mesma aba (só muda o hash) abre o mapa de novo.
  await homePage.locator(".tactical-map-fullscreen[open]").getByRole("button", { name: "Fechar", exact: true }).click();
  await homePage.locator(".tactical-map-fullscreen[open]").waitFor({ state: "hidden" });
  await homePage.evaluate((mapCode) => { window.location.hash = `mapa=${mapCode}`; }, code);
  await verifyPlayerBoard(homePage, expectedTitle, movedEnemyPos, enemyNames, null);
  await homePage.locator(".tactical-map-fullscreen[open]").getByRole("button", { name: "Fechar", exact: true }).click();
  await homePage.locator(".tactical-map-fullscreen[open]").waitFor({ state: "hidden" });

  // 8. Código com tipo de terreno inválido: erro na própria janela de importar, sem tela quebrada.
  const broken = await unpackPlayerScene(code);
  broken.terrain[0] = "constructor";
  await homePage.locator("#quickImportMap").click();
  const brokenDialog = homePage.locator("dialog.tactical-share-dialog[open]");
  await brokenDialog.locator("textarea").fill(await packPlayerScene(broken));
  await brokenDialog.getByRole("button", { name: "Abrir mapa", exact: true }).click();
  await homePage.waitForFunction(() => document.querySelector('dialog.tactical-share-dialog[open] [role="alert"]')?.textContent.trim());
  assert.match(await brokenDialog.locator('[role="alert"]').textContent(), /Não foi possível ler este mapa/);
  assert.equal(await homePage.locator(".tactical-map-fullscreen[open]").count(), 0);
  await brokenDialog.getByRole("button", { name: "Cancelar", exact: true }).click();

  // 9. O clima do painel da grade (masmorra e missões) mantém o estilo.
  const climateStyle = await homePage.evaluate(() => {
    const probe = document.createElement("span");
    probe.className = "tactical-climate";
    document.body.append(probe);
    const { color, fontSize } = getComputedStyle(probe);
    probe.remove();
    return { color, fontSize };
  });
  assert.deepEqual(climateStyle, { color: "rgb(232, 215, 190)", fontSize: "12px" }, "estilo de .tactical-climate");
  await homePage.close();

  assert.deepEqual(errors, []);
  console.log("Tela dos jogadores, varredura de segredos, importação e réguas: passaram.");
} finally {
  await browser.close();
}
