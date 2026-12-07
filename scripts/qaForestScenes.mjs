import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium } from "@playwright/test";
import { forest11to20Profile as profile } from "../src/floorProfiles/forest11to20.js";
import { prepareForestExpedition, serializeForestExpedition } from "../src/forestExpedition.js";
import { encodeSessionCode } from "../src/sessionCode.js";
import { formatElapsedTime } from "../src/format.js";

const production = process.argv.includes("--production");
const url = process.env.QA_APP_URL || (production ? "http://localhost:4173/megadungeon/" : "http://localhost:5173/megadungeon/");
const VIEWPORT = { width: 1138, height: 712 };
const QA_DIR = "tmp/previas/cenas-floresta/qa";
const COMBAT_TYPES = new Set(["normal", "elite", "trap"]);

function isCombatNode(node) {
  return COMBAT_TYPES.has(node.contentType) || COMBAT_TYPES.has(node.type);
}

function findCrossingThenCombat() {
  for (let i = 1; i <= 200; i += 1) {
    const expedition = prepareForestExpedition({
      seed: `qa-forest-scenes-${i}`,
      profile,
      startFloor: 15,
      depth: 5,
      missions: []
    });
    const entry = expedition.floors.find(f => f.floor === 15);
    for (const first of entry.levels[0]) {
      if (first.scene?.kind === "crossing" && first.scene?.test && !first.scene.hard) {
        const combatNext = first.links.find(link => isCombatNode(link));
        if (combatNext) {
          return { expedition, entry, crossingNode: first, combatNode: combatNext };
        }
      }
    }
  }
  throw new Error("Nenhuma seed encontrada com Travessia comum seguida de combate no nível 1.");
}

function sessionFor(expedition, floor = expedition.startFloor) {
  const entry = expedition.floors.find(f => f.floor === floor);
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

function buildLegacySceneSession(expedition) {
  const saved = sessionFor(expedition);
  const entry = saved.forestExpedition.floors.find(f => f.floor === 15);
  const target = entry.levels[0][0];
  target.type = "unknown";
  target.contentType = "scene";
  target.requiresCompletion = true;
  target.revealedLabel = "Cena antiga";
  target.scene = {
    kind: "obstacle",
    id: "legacy-obstacle",
    title: "Tronco caído",
    description: "Um tronco enorme bloqueia a passagem.",
    approach: "Escalar ou contornar com cuidado.",
    success: "O grupo passa sem atraso.",
    failure: "O grupo perde tempo procurando desvio."
  };
  return saved;
}

const browser = await chromium.launch({
  headless: true,
  executablePath: process.env.QA_CHROME || "/usr/bin/google-chrome",
  args: ["--no-sandbox"]
});
const errors = [];
await mkdir(QA_DIR, { recursive: true });

async function pageFor(code) {
  const page = await browser.newPage({ viewport: VIEWPORT, serviceWorkers: "block" });
  page.on("pageerror", error => errors.push(error.message));
  await page.goto(url);
  await page.locator("#rangeDialog[open]").waitFor();
  const dir = await mkdtemp(join(tmpdir(), "md-scene-qa-"));
  const file = join(dir, "sessao.txt");
  await writeFile(file, code);
  try {
    await page.locator("#sessionFile").setInputFiles(file);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
  await page.locator("#rangeDialog").waitFor({ state: "hidden" });
  return page;
}

try {
  // 1-3: Fluxo de cena de travessia + marcas pendentes
  const { expedition, entry, crossingNode, combatNode } = findCrossingThenCombat();
  const flatNodes = entry.levels.flat();
  const crossingIndex = flatNodes.findIndex(n => n.id === crossingNode.id);
  const combatIndex = flatNodes.findIndex(n => n.id === combatNode.id);

  const page = await pageFor(encodeSessionCode(sessionFor(expedition)));
  await page.locator(".node").nth(crossingIndex).click();
  await page.locator("#nodeDialog[open]").waitFor();
  await page.locator(".route-choice").click();

  const dialog = page.locator("#nodeDialog");
  await dialog.locator(".crossing-scene").waitFor();
  const sceneText = (await dialog.locator(".crossing-scene").innerText()).replace(/\s+/g, " ");
  assert.ok(sceneText.includes(`Teste: ${crossingNode.scene.skill}`));
  assert.ok(sceneText.includes(`CD: ${crossingNode.scene.test.dc}`));
  assert.ok(sceneText.includes(`ND: ${crossingNode.scene.test.nd}`));
  assert.equal(await dialog.locator(".complete-choice").count(), 0);
  for (const box of await dialog.locator(".crossing-scene-actions button").evaluateAll(buttons => buttons.map(b => b.getBoundingClientRect().height))) {
    assert.ok(box >= 44, `botão de desfecho com ${box}px (mínimo 44)`);
  }

  await dialog.screenshot({ path: `${QA_DIR}/cena-antes.png` });

  const expectedTotalAfterFailure = crossingNode.investigationMinutes + crossingNode.scene.test.extraMinutes;
  await dialog.locator('button[data-scene-outcome="failure"]').click();

  assert.equal(await page.locator("#totalTimeTrackerValue").innerText(), formatElapsedTime(expectedTotalAfterFailure));
  const afterSceneText = (await dialog.locator(".crossing-scene").innerText()).replace(/\s+/g, " ");
  assert.ok(afterSceneText.includes("Resultado: Falha"));
  assert.equal(await dialog.locator(".crossing-scene-actions").count(), 0);

  await dialog.locator("#nodeDialogClose").click();
  await page.locator("#nodeDialog").waitFor({ state: "hidden" });

  // Próximo nodo de combate deve estar liberado
  await page.locator(".node").nth(combatIndex).click();
  await page.locator("#nodeDialog[open]").waitFor();
  await page.locator(".route-choice").click();
  await dialog.locator(".pending-marks-notice").waitFor();
  const marksText = (await dialog.locator(".pending-marks-notice").innerText()).replace(/\s+/g, " ");
  assert.ok(marksText.includes(crossingNode.scene.title));
  assert.ok(marksText.includes(crossingNode.scene.condition));
  assert.ok(marksText.includes("próximo encontro") && !marksText.includes("(no próximo encontro)"));

  await dialog.screenshot({ path: `${QA_DIR}/marcas-no-encontro.png` });

  // Concluir o combate remove a marca "no próximo encontro"
  await dialog.locator(".complete-choice").click();
  assert.equal(await dialog.locator(".pending-marks-notice").count(), 0);
  await page.close();
  console.log("QA cenas de travessia + marcas pendentes: passou.");

  // 4: Cena antiga (approach/success/failure, sem test)
  const legacySession = buildLegacySceneSession(expedition);
  const legacyPage = await pageFor(encodeSessionCode(legacySession));
  await legacyPage.locator(".node").first().click();
  await legacyPage.locator("#nodeDialog[open]").waitFor();
  await legacyPage.locator(".route-choice").click();

  const legacyDialog = legacyPage.locator("#nodeDialog");
  await legacyDialog.locator(".outdoor-scene").waitFor();
  const legacyText = (await legacyDialog.locator(".outdoor-scene").innerText()).replace(/\s+/g, " ");
  assert.ok(legacyText.includes("Abordagem:"));
  assert.ok(legacyText.includes("Sucesso:"));
  assert.ok(legacyText.includes("Falha:"));
  assert.equal(await legacyDialog.locator(".crossing-scene").count(), 0);
  assert.equal(await legacyDialog.locator(".complete-choice").count(), 1);
  await legacyPage.close();
  console.log("QA compatibilidade com cena antiga: passou.");

  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
