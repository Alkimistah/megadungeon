import assert from "node:assert/strict";
import { chromium } from "@playwright/test";
import { createArchipelagoState } from "../src/archipelagoState.js";
import { archipelago21to30Profile as profile } from "../src/floorProfiles/archipelago21to30.js";
import { createRng } from "../src/random.js";
import { encodeSessionCode } from "../src/sessionCode.js";

// Clima do dia (oculto, revelado, no setor e no mapa) e fim da expedição na derrota.
const url = process.env.QA_APP_URL || "http://localhost:5173/megadungeon/";
const browser = await chromium.launch({ executablePath: process.env.QA_CHROME || "/usr/bin/google-chrome", args: ["--no-sandbox"] });
const seed = "a";
const state = createArchipelagoState(profile, createRng(seed));
const island = state.getSnapshot().islands.find(({ available, objectives }) => available && objectives.some(({ type }) => type === "combate"));
const sector = island.objectives.find(({ type }) => type === "combate");
const storm = profile.archipelago.dailyClimate.byTheme[island.themeId].climates.find(({ rule }) => rule === "Tempestade").name;
const errors = [];
let page;
let islandDialog;
let encounter;
let board;
const screenshot = name => process.env.QA_SHOTS && page.screenshot({ path: `${process.env.QA_SHOTS}/${name}.png` });

async function load(unknownPaths) {
  const archipelagoState = JSON.parse(JSON.stringify(state.exportSessionState()));
  archipelagoState.dailyClimate.byFloor[island.floor] = storm;
  const session = encodeSessionCode({
    v: 1, mode: profile.mode, profile: profile.id, floor: island.floor, mapSeed: seed, unknownPaths, tacticalPartySize: 4,
    missions: { profileId: profile.id, selected: [], selectionLocked: true, history: [] }, archipelagoState
  });
  await page?.close();
  page = await browser.newPage({ viewport: { width: 1024, height: 768 }, serviceWorkers: "block" });
  page.setDefaultTimeout(8000);
  page.on("pageerror", error => errors.push(error.message));
  islandDialog = page.locator("dialog.archipelago-dialog:not(.archipelago-encounter-dialog)[open]");
  encounter = page.locator(".archipelago-encounter-dialog[open]");
  board = page.locator(".tactical-map-fullscreen[open]");
  await page.goto(url);
  await page.locator("#rangeDialog[open]").waitFor();
  await page.locator("#sessionFile").setInputFiles({ name: "clima-qa.txt", mimeType: "text/plain", buffer: Buffer.from(session) });
  await page.locator("#rangeDialog").waitFor({ state: "hidden" });
  await page.locator(".archipelago-island").filter({ has: page.getByText(String(island.floor), { exact: true }) }).click();
}

try {
  await load(true);
  const climate = islandDialog.locator(".archipelago-climate");
  await climate.getByText("Clima do dia: desconhecido").waitFor();
  assert.equal(await islandDialog.getByText(storm).count(), 0);
  await climate.getByText(`CD ${profile.recommendations.baseDcByFloor[island.floor]}`).waitFor();
  await screenshot("clima-oculto");
  await climate.getByRole("button", { name: "Revelar clima" }).click();
  await climate.getByText(`Clima do dia: ${storm}`).waitFor();
  assert.equal(await climate.getByRole("button").count(), 0);

  await islandDialog.getByRole("button", { name: "Explorar ilha (8h)" }).click();
  await screenshot("clima-ilha");
  await islandDialog.locator(`[data-direction="${sector.direction}"]`).click();
  await encounter.getByText(`Clima do dia: ${storm}`).waitFor();
  await screenshot("clima-setor");
  await encounter.getByRole("button", { name: "Abrir mapa tático" }).click();
  await board.locator(".tactical-environment-list").getByText(storm, { exact: true }).waitFor();
  await screenshot("clima-mapa");
  await board.getByRole("button", { name: "Fechar", exact: true }).click();

  assert.ok(state.exploreIsland(island.floor, { mapSeed: seed }));
  for (const { id } of island.objectives) assert.ok(state.resolveObjective(island.floor, id, "success"));
  assert.ok(state.startGuardian(island.floor));
  await load(false);
  await encounter.getByText(`Clima do dia: ${storm}`).waitFor();
  page.once("dialog", dialog => dialog.dismiss());
  await encounter.getByRole("button", { name: "Registrar derrota" }).click();
  assert.ok(await encounter.isVisible(), "cancelar mantém o combate");
  page.once("dialog", dialog => dialog.accept());
  await encounter.getByRole("button", { name: "Registrar derrota" }).click();
  await page.getByRole("heading", { name: "O grupo morreu" }).waitFor();
  assert.equal(await page.locator("dialog[open]").count(), 0);
  const ending = await page.locator(".range-end-block").boundingBox();
  const finish = await page.getByRole("button", { name: "Encerrar expedição" }).boundingBox();
  assert.ok(ending.y >= 0 && finish.y + finish.height < 700, "o aviso e o botão de encerrar aparecem sem rolar a tela");
  assert.equal(await page.getByRole("button", { name: "Retornar ao barco" }).count(), 0);
  await screenshot("derrota");
  await page.locator(".archipelago-island").filter({ has: page.getByText("22", { exact: true }) }).click();
  assert.equal(await islandDialog.getByRole("button", { name: /Explorar|Desembarcar|Retornar/ }).count(), 0);
  await islandDialog.getByRole("button", { name: "Voltar ao arquipélago" }).click();
  await page.getByRole("button", { name: "Encerrar expedição" }).click();
  await page.locator("#rangeDialog[open]").waitFor();
  assert.deepEqual(errors, []);
  console.log("Clima do dia e fim da expedição na derrota: passaram.");
} finally {
  await browser.close();
}
