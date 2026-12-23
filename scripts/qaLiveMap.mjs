// Mapa ao vivo de ponta a ponta, com a API local. Em dois terminais, antes:
//   cd api && npx wrangler@4 dev --port 8787
//   VITE_LIVE_API=http://localhost:8787 npm run dev
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import path from "node:path";
import { chromium } from "@playwright/test";

const url = process.env.QA_APP_URL || "http://localhost:5173/megadungeon/";
const screenshotsDir = path.resolve("tmp/previas/mapa-ao-vivo/qa");
await mkdir(screenshotsDir, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.QA_CHROME || "/usr/bin/google-chrome", args: ["--no-sandbox"] });
const errors = [];
const sent = [];

async function openPage(name, options) {
  const context = await browser.newContext({ serviceWorkers: "block", hasTouch: true, ...options });
  const page = await context.newPage();
  page.setDefaultTimeout(8000);
  page.on("pageerror", (error) => errors.push(`${name}: ${error.message}`));
  return page;
}

// Abre no app do mestre um mapa das Trevas, um com neblina ou um comum.
const openMasterMap = (page, kind) => page.evaluate(async (mapKind) => {
  const { openTacticalMapFullscreen } = await import("/megadungeon/src/tacticalMapRenderer.js");
  const { tacticalEncounterSession } = await import("/megadungeon/src/tacticalEncounterSession.js");
  let map;
  if (mapKind === "trevas") {
    const { createDarkTacticalMap } = await import("/megadungeon/src/planes/darkMaps.js");
    const items = [{ kind: "creature", creatureId: "mastim-das-sombras", quantity: 3 }];
    map = createDarkTacticalMap({ kind: "combat", title: "Cripta sem nomes", id: "floor-31-combat-1", node: { resolvedEncounter: { items } } }, { floor: 31, pressure: 0, seed: "vivo" });
    const corner = map.width * (map.height - 2) - 2;
    map.scene.markers.push({ type: "trap", label: "Lâmina oculta", indices: [corner, corner + 1] });
  } else {
    const foe = (id, x) => ({ id, name: "Ogro furioso", side: "enemy", kind: "enemy", x, y: 5, width: 1, height: 1 });
    const party = [0, 1, 2, 3].map((x) => ({ id: `party-${x}`, name: "Jogador", side: "ally", kind: "party", x: x + 1, y: 6, width: 1, height: 1 }));
    const climate = mapKind === "neblina" ? [{ name: "Bruma cerrada", rule: "Neblina", effect: "Regra de Neblina." }] : [];
    map = {
      width: 12, height: 8, enemyCount: 2, trapCount: 0, terrain: { name: "Sala", effect: "Sem efeito.", features: [] },
      scene: { width: 12, height: 8, terrain: Array(96).fill("floor"), features: [], markers: [], climate, pieces: [...party, foe("f1", 5), foe("f2", 9)] }
    };
  }
  const state = tacticalEncounterSession.openMap(mapKind, map);
  window.__qa = { state, map };
  openTacticalMapFullscreen(map, { state });
}, kind);

const board = (page) => page.locator(".tactical-map-fullscreen[open]");
const liveButton = (page) => board(page).locator(".tactical-live-button");
const position = (page, id) => board(page).locator(`[data-piece-id="${id}"]`).evaluate((node) => [node.style.getPropertyValue("--piece-x"), node.style.getPropertyValue("--piece-y")].map(Number));
const masterPiece = (page, id) => page.evaluate((pieceId) => window.__qa.state.pieces.filter((piece) => piece.id === pieceId).map(({ x, y }) => [x, y])[0], id);

async function until(check, message) {
  for (let i = 0; i < 100; i++) {
    if (await check()) return;
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  assert.fail(message);
}
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

async function drag(page, id, dx, dy, { drop = true } = {}) {
  const cell = (await board(page).locator(".tactical-cell").first().boundingBox()).width;
  const box = await board(page).locator(`[data-piece-id="${id}"]`).boundingBox();
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + dx * cell, y + dy * cell, { steps: 3 });
  if (drop) await page.mouse.up();
}

try {
  const master = await openPage("mestre", { viewport: { width: 1180, height: 820 } });
  const requests = [];
  master.on("request", (request) => { if (request.url().includes("/rooms")) requests.push(request.url()); });
  master.on("websocket", (socket) => socket.on("framesent", ({ payload }) => sent.push(String(payload))));
  await master.goto(url);
  await master.locator("#rangeDialog[open]").waitFor();

  // 1. Sem tocar em "Ao vivo", o app não chama a API.
  await openMasterMap(master, "comum");
  assert.equal(await liveButton(master).textContent(), "Ao vivo");
  assert.deepEqual(requests, []);

  // 2. Abrir a sala mostra o convite; o jogador entra pelo link.
  await liveButton(master).click();
  const dialog = master.locator(".tactical-live-dialog[open]");
  await dialog.waitFor();
  const link = await dialog.getAttribute("data-player-link");
  await master.screenshot({ path: path.join(screenshotsDir, "mestre-convite.png") });
  const player = await openPage("jogador", { viewport: { width: 390, height: 844 }, isMobile: true });
  await player.goto(link);
  await board(player).waitFor();
  assert.equal(await board(player).locator(".tactical-piece.is-enemy").count(), 2);
  assert.equal(await board(player).locator(".tactical-live-button, .tactical-share-export").count(), 0);
  assert.equal(await board(player).getByRole("button", { name: "Adicionar peça" }).count(), 0);
  await until(async () => (await dialog.textContent()).includes("1 aparelho na sala"), "o mestre não viu o jogador entrar");
  await dialog.getByRole("button", { name: "Voltar ao mapa" }).click();

  // 3. Movimento nos dois sentidos, com o painel do celular recolhido ou não.
  await drag(master, "f1", 1, 0);
  await until(async () => same(await position(player, "enemy-1"), [6, 5]), "o movimento do mestre não chegou");
  await drag(player, "ally-1", 0, -2);
  await until(async () => same(await masterPiece(master, "party-0"), [1, 4]), "o movimento do jogador não chegou");
  await drag(player, "enemy-1", 0, -2);
  assert.deepEqual(await position(player, "enemy-1"), [6, 5], "o jogador moveu um inimigo");
  assert.deepEqual(await masterPiece(master, "f1"), [6, 5]);

  // 4. A ferramenta Mover do jogador só oferece as peças do grupo e continua aberta quando chega outra cena.
  await board(player).getByRole("button", { name: "Mover", exact: true }).click();
  const card = board(player).locator(".tactical-move-card");
  assert.equal(await card.locator("select").first().locator("option").count(), 4);
  await drag(master, "f1", 1, 0);
  await until(async () => same(await position(player, "enemy-1"), [7, 5]), "cena com a ferramenta aberta");
  assert.ok(await card.isVisible());
  await card.getByRole("button", { name: "Fechar" }).click();

  // Áreas: a que está em posicionamento fica só com o mestre; a fixada chega com a cor e sai ao remover.
  const areaCard = board(master).locator(".tactical-area-card");
  const playerAreas = board(player).locator(".tactical-area-cell");
  await board(master).getByRole("button", { name: "Área de efeito" }).click();
  await areaCard.getByRole("button", { name: "Círculo" }).click();
  await areaCard.getByRole("button", { name: "Vermelho" }).click();
  await master.waitForTimeout(400);
  assert.equal(await playerAreas.count(), 0, "a área não fixada apareceu para o jogador");
  await areaCard.getByRole("button", { name: "Fixar" }).click();
  await until(async () => await playerAreas.count() > 0, "a área fixada não chegou");
  assert.equal(await playerAreas.count(), await board(master).locator(".tactical-area-cell").count());
  assert.equal(await playerAreas.first().evaluate((node) => node.style.getPropertyValue("--area-color")), "#ff5a4f");
  assert.equal(await board(player).locator(".tactical-area-shared").textContent(), "Círculo de 6 m");
  await player.screenshot({ path: path.join(screenshotsDir, "jogador-area.png") });
  await board(master).screenshot({ path: path.join(screenshotsDir, "mestre-area.png") });
  await board(player).getByRole("button", { name: "Área de efeito" }).click();
  await board(player).locator(".tactical-area-card").getByRole("button", { name: "Fixar" }).click();
  const masterChips = board(master).locator(".tactical-area-list button");
  const playerChips = board(player).locator(".tactical-area-list button");
  await until(async () => await masterChips.count() === 2, "a área do jogador não chegou ao mestre");
  // O jogador muda a cor da dele; o mestre a renomeia só para si e remove as duas.
  await playerChips.first().click();
  await board(player).locator(".tactical-area-card").getByRole("button", { name: "Verde" }).click();
  await until(async () => await masterChips.nth(1).locator("i").evaluate((node) => node.style.background) === "rgb(126, 224, 122)", "a cor não chegou ao mestre");
  await board(player).getByRole("button", { name: "Voltar" }).click();
  await masterChips.nth(1).click();
  await areaCard.getByRole("textbox").fill("Segredo do mestre");
  await areaCard.getByRole("button", { name: "Remover área" }).click();
  await until(async () => await playerChips.count() === 0, "o mestre não removeu a área do jogador");
  await masterChips.click();
  await areaCard.getByRole("textbox").fill("Segredo do mestre");
  await areaCard.getByRole("button", { name: "Remover área" }).click();
  await until(async () => await board(player).locator(".tactical-area-shared").count() === 0, "a área removida ficou com o jogador");
  assert.ok(!sent.join().includes("Segredo"), "o nome digitado da área saiu do aparelho");

  // 5. Conflito: os dois arrastam a mesma peça, e vale o mestre.
  await drag(master, "party-1", 2, -1, { drop: false });
  await drag(player, "ally-2", 0, -3);
  await until(async () => same(await masterPiece(master, "party-1"), [2, 3]), "pedido durante o arraste");
  await master.mouse.up();
  await until(async () => same(await position(player, "ally-2"), await masterPiece(master, "party-1")), "conflito sem acordo");
  assert.deepEqual(await masterPiece(master, "party-1"), [4, 5]);

  // 6. Outro mapa só aparece quando o mestre manda. Nas Trevas, nada escondido sai do aparelho.
  await board(master).getByRole("button", { name: "Fechar", exact: true }).click();
  sent.length = 0;
  await openMasterMap(master, "trevas");
  assert.equal(await liveButton(master).textContent(), "Mostrar aos jogadores");
  await master.waitForTimeout(300);
  assert.deepEqual(sent.filter((text) => text !== "ping"), [], "abrir um mapa para consultar enviou algo");
  await liveButton(master).click();
  await until(async () => await board(player).getAttribute("data-map-theme") === "trevas", "o mapa das Trevas não chegou");

  // Armadilha: oculta até o mestre ativar, visível no escuro, acompanha o arraste e some ao ocultar.
  const playerTraps = board(player).locator(".tactical-trap");
  const masterTrap = board(master).locator(".tactical-trap").first();
  assert.equal(await playerTraps.count(), 0);
  await masterTrap.focus();
  await master.keyboard.press("ArrowDown");
  await board(master).getByRole("button", { name: "Ativar para os jogadores" }).click();
  await until(async () => await playerTraps.count() === 1, "a armadilha ativada não chegou");
  const trapPlace = (locator) => locator.evaluate((node) => [node.style.getPropertyValue("--piece-x"), node.style.getPropertyValue("--piece-y")]);
  await masterTrap.press("ArrowUp");
  await until(async () => same(await trapPlace(playerTraps), await trapPlace(masterTrap)), "a armadilha não acompanhou");
  await player.screenshot({ path: path.join(screenshotsDir, "jogador-armadilha.png") });
  await board(master).getByRole("button", { name: "Ocultar dos jogadores" }).click();
  await until(async () => await playerTraps.count() === 0, "a armadilha ocultada continuou à vista");
  assert.ok(!sent.join().includes("Lâmina"), "o nome da armadilha saiu do aparelho");
  assert.equal(await board(player).count(), 1);
  const secrets = () => {
    const visible = new Set(JSON.parse(sent.findLast((text) => text.includes("scene"))).scene.pieces.map(({ name }) => name));
    assert.ok(!/mastim|creature/i.test(sent.join()), "nome verdadeiro enviado");
    return visible;
  };
  assert.equal([...secrets()].some((name) => name.startsWith("Inimigo")), false);
  assert.equal(await board(player).locator(".tactical-piece.is-enemy").count(), 0);
  assert.equal(await board(master).locator(".is-out-of-sight").count(), 3);
  assert.ok(await board(player).locator(".tactical-fog-cell:not([hidden])").count() > 60);
  await board(master).screenshot({ path: path.join(screenshotsDir, "mestre-trevas.png") });

  // 7. O jogador chega perto, e o inimigo e o terreno aparecem.
  const near = await master.evaluate(() => {
    const { state, map } = window.__qa;
    const foe = state.pieces.find(({ side }) => side === "enemy");
    const free = [[-1, 0], [1, 0], [0, -1], [0, 1]].map(([x, y]) => [foe.x + x, foe.y + y])
      .find(([x, y]) => map.scene.terrain[y * map.scene.width + x] === "floor");
    return free ?? [foe.x - 1, foe.y];
  });
  const from = await position(player, "ally-1");
  const explored = board(player).locator(".tactical-fog-cell.is-explored");
  assert.equal(await explored.count(), 0);
  await drag(player, "ally-1", near[0] - from[0], near[1] - from[1]);
  await until(async () => await explored.count() > 0, "o terreno já visto não ficou apagado");
  await until(async () => await board(player).locator(".tactical-piece.is-enemy").count() >= 1, "o inimigo perto não apareceu");
  await player.screenshot({ path: path.join(screenshotsDir, "jogador-trevas.png") });
  secrets();

  // O grupo se afasta: o inimigo some, e o chão por onde passaram continua, apagado.
  const dim = await explored.count();
  await board(player).getByRole("button", { name: "Ver tudo" }).click();
  await drag(player, "ally-1", from[0] - near[0], from[1] - near[1]);
  await until(async () => await board(player).locator(".tactical-piece.is-enemy").count() === 0, "o inimigo ficou à vista no terreno apagado");
  assert.ok(await explored.count() >= dim);
  await player.screenshot({ path: path.join(screenshotsDir, "jogador-trevas-ja-visto.png") });
  secrets();

  // Um círculo grande chega cortado no que o grupo vê.
  await board(master).getByRole("button", { name: "Área de efeito" }).click();
  await areaCard.getByRole("button", { name: "Círculo" }).click();
  await areaCard.getByLabel("Tamanho").selectOption("30");
  await areaCard.getByRole("button", { name: "Fixar" }).click();
  await until(async () => await playerAreas.count() > 0, "a área no escuro não chegou");
  assert.ok(await playerAreas.count() < await board(master).locator(".tactical-area-cell").count());
  await player.screenshot({ path: path.join(screenshotsDir, "jogador-area-trevas.png") });

  // A do jogador chega inteira ao mestre e a outro jogador, mesmo no escuro.
  const other = await openPage("outro jogador", { viewport: { width: 1180, height: 820 } });
  await other.goto(link);
  await board(other).waitFor();
  await board(player).getByRole("button", { name: "Área de efeito" }).click();
  await board(player).locator(".tactical-area-card").getByRole("button", { name: "Vermelho" }).click();
  await board(player).locator(".tactical-area-card").getByRole("button", { name: "Fixar" }).click();
  const redCells = (page) => board(page).locator(".tactical-area-cell").evaluateAll((nodes) =>
    nodes.filter((node) => node.style.getPropertyValue("--area-color") === "#ff5a4f").length);
  await until(async () => await redCells(master) > 0 && await redCells(other) > 0, "a área do jogador no escuro não chegou");
  assert.deepEqual([await redCells(master), await redCells(other)], [await redCells(player), await redCells(player)]);
  await other.screenshot({ path: path.join(screenshotsDir, "outro-jogador-area.png") });
  await board(master).screenshot({ path: path.join(screenshotsDir, "mestre-area-do-jogador.png") });
  await board(other).locator(".tactical-area-list button").click();
  await board(other).getByRole("button", { name: "Remover área" }).click();
  await until(async () => await redCells(master) === 0 && await redCells(player) === 0, "outro jogador não removeu a área");
  await other.context().close();

  // O mestre adiciona um aliado: ele abre visão, e o jogador o move, mas não o remove.
  const fogCount = () => board(player).locator(".tactical-fog-cell:not([hidden])").count();
  const covered = await fogCount();
  const ally = await master.evaluate(() => {
    const { state } = window.__qa;
    const { id } = state.addPiece({ name: "Lobo aliado", size: "Médio", side: "ally" });
    state.selectPiece(null);
    state.movePiece(id, 7, 6);
    return id;
  });
  await until(async () => await fogCount() < covered, "o aliado não abriu visão");
  const allyId = await board(player).locator(".tactical-piece").evaluateAll((nodes) =>
    nodes.find((node) => node.style.getPropertyValue("--piece-x") === "7" && node.style.getPropertyValue("--piece-y") === "6").dataset.pieceId);
  await drag(player, allyId, 1, 0);
  await until(async () => same(await masterPiece(master, ally), [8, 6]), "o jogador não moveu o aliado");
  assert.equal(await board(player).getByRole("button", { name: "Remover peça" }).count(), 0);

  // 8. Queda de rede do jogador, recarga do mestre e volta à mesma sala.
  await player.context().setOffline(true);
  await until(async () => (await board(player).textContent()).includes("Sem conexão"), "o jogador não soube da queda");
  await player.context().setOffline(false);
  await until(async () => (await board(player).locator(".tactical-live-status").textContent()) === "Ao vivo", "o jogador não voltou");
  await master.reload();
  await master.locator("#rangeDialog[open]").waitFor();
  await until(async () => (await board(player).textContent()).includes("Mestre sem conexão"), "o jogador não soube da saída do mestre");
  await drag(player, "ally-2", 0, -1);
  await until(async () => (await board(player).textContent()).includes("a peça voltou"), "movimento sem mestre");
  await openMasterMap(master, "neblina");
  await liveButton(master).click();
  await dialog.waitFor();
  assert.equal(await dialog.getAttribute("data-player-link"), link, "a sala mudou depois da recarga");

  // 9. Neblina: 1,5 m por padrão, e o mestre abre a visão quando ela se dissipa.
  await until(async () => await board(player).locator(".tactical-fog-layer.is-mist").count() === 1, "a neblina não chegou");
  assert.equal(await dialog.locator("select").inputValue(), "1");
  assert.equal(await board(player).locator(".tactical-piece.is-enemy").count(), 1, "só o inimigo encostado aparece");
  await player.screenshot({ path: path.join(screenshotsDir, "jogador-neblina.png") });
  assert.equal(await dialog.locator("select").selectOption("2").then(() => player.waitForTimeout(400))
    .then(() => board(player).locator(".tactical-fog-layer.is-mist").count()), 1, "em 3 m, a neblina continua neblina");
  await dialog.locator("select").selectOption("0");
  await until(async () => await board(player).locator(".tactical-piece.is-enemy").count() === 2, "a visão não abriu");
  assert.equal(await board(player).locator(".tactical-fog-cell:not([hidden])").count(), 0);

  // 10. TV sem câmera: digitar o código da sala em Importar mapa.
  const tv = await openPage("tv", { viewport: { width: 1920, height: 1080 } });
  await tv.goto(url);
  await tv.locator("#rangeDialog[open]").waitFor();
  await tv.getByRole("button", { name: "Importar mapa" }).first().click();
  await tv.locator("#tacticalImportInput").fill(link.split("=")[1].toLowerCase());
  await tv.getByRole("button", { name: "Abrir mapa" }).click();
  await board(tv).waitFor();
  assert.equal(await board(tv).locator(".tactical-piece.is-enemy").count(), 2);
  await board(tv).getByRole("button", { name: "Fechar", exact: true }).click();
  await tv.getByRole("button", { name: "Ir para a tela inicial" }).click();
  // Pela tela inicial, o Enter entra na sala e não inicia expedição.
  await tv.locator("#liveCodeInput").fill("abc");
  await tv.locator("#liveCodeInput").press("Enter");
  assert.equal(await tv.locator("#liveCodeStatus").textContent(), "Confira o código com o mestre.");
  assert.ok(await tv.locator("#rangeDialog").evaluate((node) => node.open));
  await tv.locator("#liveCodeInput").fill(link.split("=")[1].toLowerCase());
  await tv.locator("#liveCodeInput").press("Enter");
  await board(tv).waitFor();

  // 11. No celular, um dedo arrasta o mapa, dois mudam o zoom, e o Fechar tem volta sem o link.
  await dialog.getByRole("button", { name: "Voltar ao mapa" }).click();
  const frame = board(player).locator(".tactical-board-frame");
  const boxOf = async (locator) => (await locator.boundingBox());
  const touch = await player.context().newCDPSession(player);
  const send = (type, points) => touch.send("Input.dispatchTouchEvent", { type, touchPoints: points.map(([x, y], id) => ({ x, y, id })) });
  if (await board(player).getByRole("button", { name: "Aproximar" }).count()) await board(player).getByRole("button", { name: "Aproximar" }).click();
  const stage = await boxOf(board(player).locator(".tactical-stage"));
  const mini = await boxOf(board(player).locator(".tactical-mini-map"));
  const closeBox = await boxOf(board(player).getByRole("button", { name: "Fechar", exact: true }));
  assert.ok(mini.x + mini.width < closeBox.x, "o mapinha ficou perto do Fechar");
  const [cx, cy] = [stage.x + stage.width / 2, stage.y + stage.height / 2 - 60];
  const placesBefore = await player.evaluate(() => [...document.querySelectorAll(".tactical-piece")].map((node) => node.style.cssText));
  let before = await boxOf(frame);
  await send("touchStart", [[cx, cy]]);
  await send("touchMove", [[cx - 30, cy]]);
  await send("touchMove", [[cx - 80, cy]]);
  await send("touchEnd", []);
  let after = await boxOf(frame);
  assert.ok(before.x - after.x > 40, `o dedo não arrastou o mapa: ${before.x} e ${after.x}`);
  assert.equal(Math.round(after.width), Math.round(before.width));
  before = after;
  await send("touchStart", [[cx - 30, cy], [cx + 30, cy]]);
  await send("touchMove", [[cx - 50, cy], [cx + 50, cy]]);
  await send("touchEnd", []);
  after = await boxOf(frame);
  assert.ok(after.width > before.width * 1.4, "dois dedos não aproximaram");
  assert.deepEqual(await player.evaluate(() => [...document.querySelectorAll(".tactical-piece")].map((node) => node.style.cssText)), placesBefore, "arrastar o mapa moveu peças");
  await board(player).getByRole("button", { name: "Fechar", exact: true }).click();
  await player.getByRole("button", { name: "Voltar ao mapa" }).click();
  await board(player).waitFor();
  await until(async () => await board(master).locator(".tactical-live-button").textContent() !== "Ao vivo · 1", "o jogador não voltou à sala");

  // Recarregar com o mapa ao vivo: a sala volta sem toque, e a peça fica onde estava.
  await master.evaluate(() => window.__qa.state.movePiece("f1", 3, 2));
  await master.waitForTimeout(200);
  await master.reload();
  await master.locator("#rangeDialog[open]").waitFor();
  await openMasterMap(master, "neblina");
  await until(async () => /^Ao vivo · \d/.test(await liveButton(master).textContent()), "a sala não voltou sozinha");
  assert.equal(await master.locator(".tactical-live-dialog").count(), 0);
  assert.deepEqual(await masterPiece(master, "f1"), [3, 2]);
  await liveButton(master).click();
  await dialog.waitFor();

  // 12. Encerrar fecha para todos, e o link antigo avisa que a sala acabou.
  await dialog.getByRole("button", { name: "Encerrar sala" }).click();
  await player.getByText("A sala foi encerrada.").waitFor();
  assert.equal(await board(player).count(), 0);
  assert.equal(await liveButton(master).textContent(), "Ao vivo");
  await player.goto("about:blank");
  await player.goto(link);
  await player.getByText("Esta sala não existe mais").waitFor();

  assert.deepEqual(errors, []);
  console.log("Mapa ao vivo: tudo certo.");
} finally {
  await browser.close();
}
