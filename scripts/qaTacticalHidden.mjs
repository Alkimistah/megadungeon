// Esconder e revelar inimigos, no ao vivo e no QR, com a API local. Em dois terminais, antes:
//   cd api && npx wrangler@4 dev --port 8787
//   VITE_LIVE_API=http://localhost:8787 npm run dev
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import path from "node:path";
import { chromium } from "@playwright/test";

const url = process.env.QA_APP_URL || "http://localhost:5173/megadungeon/";
const screenshotsDir = path.resolve("tmp/previas/esconder-inimigos/qa");
await mkdir(screenshotsDir, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.QA_CHROME || "/usr/bin/google-chrome", args: ["--no-sandbox"] });
const errors = [];
const sent = [];

async function openPage(name, options) {
  const page = await (await browser.newContext({ serviceWorkers: "block", hasTouch: true, ...options })).newPage();
  page.setDefaultTimeout(8000);
  page.on("pageerror", (error) => errors.push(`${name}: ${error.message}`));
  return page;
}

const openMasterMap = (page) => page.evaluate(async () => {
  const { openTacticalMapFullscreen } = await import("/megadungeon/src/tacticalMapRenderer.js");
  const { tacticalEncounterSession } = await import("/megadungeon/src/tacticalEncounterSession.js");
  const foe = (id, name, x, y) => ({ id, name, side: "enemy", kind: "enemy", x, y, width: 1, height: 1 });
  const party = [0, 1, 2, 3].map((x) => ({ id: `party-${x}`, name: "Jogador", side: "ally", kind: "party", x: x + 1, y: 6, width: 1, height: 1 }));
  const map = {
    width: 12, height: 8, enemyCount: 3, trapCount: 0, terrain: { name: "Sala", effect: "Sem efeito.", features: [] },
    scene: {
      width: 12, height: 8, terrain: Array(96).fill("floor"), features: [], climate: [],
      markers: [{ type: "hidden", label: "Inimigo oculto", pieceId: "tocaia" }],
      pieces: [...party, foe("f1", "Ogro furioso", 5, 4), foe("f2", "Bruxa do pântano", 8, 4), foe("tocaia", "Lobo à espreita", 10, 2)]
    }
  };
  const state = tacticalEncounterSession.openMap("esconder", map);
  window.__qa = { state };
  openTacticalMapFullscreen(map, { state });
});

async function until(check, message) {
  for (let i = 0; i < 100; i++) {
    if (await check()) return;
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  assert.fail(message);
}

const board = (page) => page.locator(".tactical-map-fullscreen[open]");
const enemies = (page) => board(page).locator(".tactical-piece.is-enemy");
const button = (page, name) => board(page).getByRole("button", { name, exact: true });

async function check(viewport) {
  const name = String(viewport.width);
  const master = await openPage(`mestre ${name}`, { viewport });
  const shoot = (page, file) => page.screenshot({ path: path.join(screenshotsDir, `${name}-${file}.png`) });
  const badges = board(master).locator(".tactical-piece .tactical-hidden-badge");
  const pick = (id) => board(master).locator(`[data-piece-id="${id}"]`).click();
  master.on("websocket", (socket) => socket.on("framesent", ({ payload }) => sent.push(String(payload))));
  await master.goto(url);
  await master.locator("#rangeDialog[open]").waitFor();
  await openMasterMap(master);

  // Esconder antes de mostrar o mapa: os jogadores nunca o recebem.
  assert.equal(await badges.count(), 1, "o oculto do mapa já vem com o sinal");
  await pick("party-0");
  assert.equal(await button(master, "Esconder dos jogadores").count(), 0, "aliado não se esconde");
  await pick("f2");
  await button(master, "Esconder dos jogadores").click();
  assert.equal(await badges.count(), 2);
  await shoot(master, "mestre");

  await board(master).locator(".tactical-live-button").click();
  const dialog = master.locator(".tactical-live-dialog[open]");
  await dialog.waitFor();
  const link = await dialog.getAttribute("data-player-link");
  const player = await openPage(`jogador ${name}`, { viewport: { width: 1180, height: 820 } });
  await player.goto(link);
  await board(player).waitFor();
  assert.equal(await enemies(player).count(), 1);
  assert.equal(await button(player, "Esconder dos jogadores").count(), 0);
  await dialog.getByRole("button", { name: "Voltar ao mapa" }).click();
  await shoot(player, "jogador-antes");

  // Mover o escondido não manda nada.
  await master.waitForTimeout(200);
  const before = sent.length;
  await master.evaluate(() => window.__qa.state.movePiece("f2", 7, 3));
  await master.waitForTimeout(300);
  assert.deepEqual(sent.slice(before).filter((text) => text !== "ping"), [], "o movimento do escondido saiu do aparelho");

  await pick("f2");
  await button(master, "Revelar aos jogadores").click();
  await until(async () => await enemies(player).count() === 2, "o revelado não apareceu");
  await pick("tocaia");
  await button(master, "Revelar aos jogadores").click();
  await until(async () => await enemies(player).count() === 3, "o oculto do mapa não apareceu");
  assert.equal(await badges.count(), 0);
  await shoot(player, "jogador-revelado");
  await pick("f1");
  await button(master, "Esconder dos jogadores").click();
  await until(async () => await enemies(player).count() === 2, "o escondido no meio do combate ficou à vista");

  // Reforço que já entra escondido.
  const seen = sent.length;
  await button(master, "Adicionar peça").click();
  const editor = master.locator(".tactical-piece-dialog[open]");
  await editor.getByLabel("Nome da peça").fill("Reforço");
  const startHidden = editor.getByLabel("Já escondida dos jogadores");
  assert.equal(await startHidden.isVisible(), false);
  // O app troca o select por botões; o valor é o mesmo.
  await editor.locator('select[name="side"]').evaluate((node) => {
    node.value = "enemy";
    node.dispatchEvent(new Event("change", { bubbles: true }));
  });
  await startHidden.check();
  await shoot(master, "adicionar");
  await editor.getByRole("button", { name: "Adicionar", exact: true }).click();
  await master.waitForTimeout(300);
  assert.equal(await badges.count(), 2);
  assert.equal(await enemies(player).count(), 2);
  assert.deepEqual(sent.slice(seen).filter((text) => text !== "ping"), [], "o reforço escondido saiu do aparelho");
  assert.ok(!/Ogro|Bruxa|Lobo|Reforço|hidden/.test(sent.join()), "nome ou sinal do escondido saiu do aparelho");

  // Pelo QR, também não vai. Recarregar guarda a escolha.
  await master.reload();
  await master.locator("#rangeDialog[open]").waitFor();
  await openMasterMap(master);
  assert.equal(await badges.count(), 2, "recarregar perdeu a escolha");
  await board(master).locator(".tactical-share-export").click();
  const share = master.locator(".tactical-share-dialog[open]");
  await share.waitFor();
  const qr = await share.getAttribute("data-player-link");
  await player.goto("about:blank");
  await player.goto(qr);
  await board(player).waitFor();
  assert.equal(await enemies(player).count(), 2);
  await master.context().close();
  await player.context().close();
}

try {
  await check({ width: 1180, height: 820 });
  await check({ width: 820, height: 1180 });
  await check({ width: 390, height: 844 });
  assert.deepEqual(errors, []);
  console.log("Esconder inimigos: tudo certo.");
} finally {
  await browser.close();
}
