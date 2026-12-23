import { mkdir } from "node:fs/promises";

import { chromium } from "@playwright/test";

const APP_URL = process.env.QA_APP_URL || "http://localhost:5173/megadungeon/";
const SHOT_DIR = "tmp/previas/tempo-entre-aventuras/qa";
const VIEWPORTS = [
  { width: 1024, height: 768, tag: "paisagem" },
  { width: 768, height: 1024, tag: "retrato" },
];
// A senha do mestre não fica no repositório, que é público.
const MASTER_PASSWORD = process.env.QA_MASTER_PASSWORD;
if (!MASTER_PASSWORD) throw new Error("Defina QA_MASTER_PASSWORD com a senha do mestre para rodar esta QA.");
const FORBIDDEN = /archon|kallyadranoch|regente velado|\bselo\b/i;

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

const squash = (value) => value.replace(/\s+/g, " ").trim();

async function openHome(browser, viewport) {
  const context = await browser.newContext({ viewport, serviceWorkers: "block" });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (error) => errors.push(error));
  await page.goto(APP_URL);
  await page.locator("#rangeDialog[open]").waitFor();
  return { page, context, errors };
}

await mkdir(SHOT_DIR, { recursive: true });

const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || "/usr/bin/google-chrome",
  args: ["--no-sandbox"],
});

try {
  for (const viewport of VIEWPORTS) {
    const { page, context, errors } = await openHome(browser, viewport);
    const shot = (name) => page.screenshot({ path: `${SHOT_DIR}/${name}-${viewport.tag}.png` });
    const dialog = page.locator("#downtimeDialog");

    const checkNoSecrets = async (label) => {
      const content = await dialog.innerText();
      assert(!FORBIDDEN.test(content), `texto proibido na modal (${label})`);
    };

    // 1. Botão "Tempo entre aventuras" abre a modal, Esc fecha devolvendo o foco.
    const quickBtn = page.locator("#quickDowntime");
    assert((await quickBtn.count()) === 1, "#quickDowntime deveria existir");
    assert(squash(await quickBtn.innerText()) === "Tempo entre aventuras", "texto do botao #quickDowntime");
    await quickBtn.click();
    await page.locator("#downtimeDialog[open]").waitFor();
    assert(
      await dialog.evaluate((el) => el.classList.contains("is-home-tool")),
      "#downtimeDialog deveria ter is-home-tool",
    );
    await checkNoSecrets("inicio");
    await shot("inicio");

    await page.keyboard.press("Escape");
    await page.locator("#downtimeDialog[open]").waitFor({ state: "detached" }).catch(() => {});
    assert((await page.locator("#downtimeDialog[open]").count()) === 0, "Esc deveria fechar a modal");
    assert(
      (await page.evaluate(() => document.activeElement?.id)) === "quickDowntime",
      "foco deveria voltar a #quickDowntime",
    );

    // Reabre para os fluxos.
    await quickBtn.click();
    await page.locator("#downtimeDialog[open]").waitFor();

    // 2. Busca ousada no nível 6.
    await dialog.locator("#downtimeLevel").selectOption("6");
    await dialog.getByRole("button", { name: "Busca" }).click();
    await dialog.getByRole("button", { name: "Continuar" }).click();

    await dialog.getByLabel(/Busca ousada/i).check();
    const stripText = squash(await dialog.locator(".downtime-strip").innerText());
    assert(stripText.includes("CD 28"), `faixa deveria mostrar "CD 28", veio: ${stripText}`);
    await checkNoSecrets("busca-1");

    await dialog.getByRole("button", { name: "Continuar" }).click();
    await dialog.getByRole("button", { name: "Rolar 3ª perícia" }).click();
    const bigRoll = squash(await dialog.locator(".downtime-big-roll").innerText());
    assert(/^\d+\s*·\s*\S+/.test(bigRoll), `esperado numero e nome na 3a pericia, veio: ${bigRoll}`);
    await checkNoSecrets("busca-2");

    await dialog.getByRole("button", { name: "Continuar" }).click();
    await dialog.locator('[data-seg="ok"] button[data-v="3"]').click();
    await dialog.getByRole("button", { name: "Ver resultado" }).click();

    const rewardCards = dialog.locator(".downtime-result-card");
    assert((await rewardCards.count()) === 3, `esperados 3 cartoes de recompensa, vieram ${await rewardCards.count()}`);
    const rollHereBtns = dialog.getByRole("button", { name: "Rolar aqui" });
    const rollHereCount = await rollHereBtns.count();
    if (rollHereCount > 0) {
      await rollHereBtns.last().click();
      await dialog.locator(".downtime-treasure-summary").last().waitFor();
      const updatedSummary = squash(await dialog.locator("#downtimeSummaryText").innerText());
      assert(!updatedSummary.includes("(T$ 0)"), `resumo nao deveria mostrar (T$ 0): ${updatedSummary}`);
    }
    const summaryText = squash(await dialog.locator("#downtimeSummaryText").innerText());
    assert(summaryText.length > 0, "resumo da busca nao deveria estar vazio");
    await checkNoSecrets("busca-resultado");
    await shot("busca-resultado");

    // 3. "Voltar ao início" mantém "Busca" e "Busca ousada" marcados, e a 3ª perícia volta a "a rolar".
    await dialog.getByRole("button", { name: "Voltar ao início" }).click();
    const questPressed = await dialog.locator('[data-seg="act"] button[data-v="busca"]').getAttribute("aria-pressed");
    assert(questPressed === "true", '"Busca" deveria continuar marcado');
    await dialog.getByRole("button", { name: "Continuar" }).click();
    assert(await dialog.getByLabel(/Busca ousada/i).isChecked(), '"Busca ousada" deveria continuar marcado');
    const stripAfterRestart = squash(await dialog.locator(".downtime-strip").innerText());
    assert(stripAfterRestart.includes("a rolar"), `3a pericia deveria voltar a "a rolar", veio: ${stripAfterRestart}`);

    // 3b. Informação sobre um NPC: 3 sucessos dão a revelação dele, e a nota do mestre fica recolhida e fora do resumo.
    await dialog.locator('[data-seg="goal"] button[data-v="information"]').click();
    await dialog.locator("#downtimeSubject").selectOption("npc:zegion");
    await dialog.getByLabel(/Busca ousada/i).uncheck();
    await shot("informacao-assunto");
    await dialog.getByRole("button", { name: "Continuar" }).click();
    await dialog.getByRole("button", { name: "Rolar 3ª perícia" }).click();
    await dialog.getByRole("button", { name: "Continuar" }).click();
    await dialog.locator('[data-seg="ok"] button[data-v="3"]').click();
    await dialog.getByRole("button", { name: "Ver resultado" }).click();
    const firstCard = dialog.locator(".downtime-result-card").first();
    assert((await dialog.locator(".downtime-result-card").count()) === 2, "3 sucessos deveriam dar 2 recompensas");
    assert(squash(await firstCard.innerText()).includes("Revelação: Zegion"), "a primeira recompensa deveria ser a revelação");
    const secret = firstCard.locator(".downtime-secret p");
    assert((await secret.count()) === 0, "a nota do mestre nao deveria estar na tela antes da senha");
    await shot("informacao-revelacao");
    await firstCard.getByText("Só para o mestre").click();
    const passwordInput = firstCard.getByLabel("Senha do mestre");
    await passwordInput.fill("errada");
    await firstCard.getByRole("button", { name: "Abrir" }).click();
    await firstCard.getByText("Senha errada.").waitFor();
    assert((await secret.count()) === 0, "a nota nao deveria estar na tela com a senha errada");
    await shot("informacao-senha");
    await passwordInput.fill(MASTER_PASSWORD);
    await passwordInput.press("Enter");
    await secret.waitFor();
    const secretText = squash(await secret.innerText());
    assert(secretText.length > 0 && !squash(await dialog.locator("#downtimeSummaryText").innerText()).includes(secretText),
      "a nota do mestre nao deveria entrar no resumo");
    await shot("informacao-mestre");

    // Pista: "Outro rumor" troca a fala.
    await dialog.getByRole("button", { name: "Voltar", exact: true }).click();
    await dialog.locator('[data-seg="ok"] button[data-v="2"]').click();
    await dialog.getByRole("button", { name: "Ver resultado" }).click();
    const quote = dialog.locator(".downtime-rumor");
    const before = await quote.innerText();
    await dialog.getByRole("button", { name: "Outro rumor" }).click();
    assert((await quote.innerText()) !== before, '"Outro rumor" deveria trocar a fala');
    assert(squash(await dialog.locator("#downtimeSummaryText").innerText()).includes(squash(await quote.innerText())),
      "o resumo deveria acompanhar o rumor novo");
    await checkNoSecrets("busca-informacao");
    await dialog.getByRole("button", { name: "Voltar ao início" }).click();
    await dialog.getByRole("button", { name: "Continuar" }).click();

    // Volta ao início para testar Sustento.
    await dialog.getByRole("button", { name: "Voltar" }).click();

    // 4. Sustento: com 3 semanas, "Ver resultado" desabilitado enquanto houver campo vazio. Com 18, 12 e 21, total T$ 11.
    await dialog.getByRole("button", { name: "Trabalho" }).click();
    await dialog.getByRole("button", { name: "Continuar" }).click();
    await dialog.getByRole("button", { name: "Ganhar dinheiro" }).click();
    await dialog.locator('[data-seg="ww"] button[data-v="3"]').click();
    await dialog.getByRole("button", { name: "Continuar" }).click();

    const seeResultBtn = dialog.getByRole("button", { name: "Ver resultado" });
    assert(await seeResultBtn.isDisabled(), '"Ver resultado" deveria estar desabilitado com campos vazios');
    const weekInputs = dialog.locator("input[data-week]");
    assert((await weekInputs.count()) === 3, "esperados 3 campos semanais");
    await weekInputs.nth(0).fill("18");
    await weekInputs.nth(1).fill("12");
    assert(await seeResultBtn.isDisabled(), '"Ver resultado" deveria continuar desabilitado com 1 campo vazio');
    await weekInputs.nth(2).fill("21");
    assert(!(await seeResultBtn.isDisabled()), '"Ver resultado" deveria habilitar com todos os campos preenchidos');
    await seeResultBtn.click();

    const workResultText = squash(await dialog.locator(".downtime-result").innerText());
    assert(workResultText.includes("T$ 11"), `esperado total de T$ 11, veio: ${workResultText}`);
    const remainingText = squash(await dialog.innerText());
    assert(remainingText.includes("Resta 1 semana: volte ao início para usá-la em outro trabalho."),
      `esperado "Resta 1 semana ... usá-la" no singular, veio: ${remainingText}`);
    assert(!remainingText.includes("Restam 1 semana"), 'não deveria aparecer "Restam 1 semana"');
    await checkNoSecrets("sustento-resultado");
    await shot("sustento-resultado");

    // 5. Superior ao melhorar um item que já existe: "Falhou por 5 ou mais" aparece e o resultado diz que o item se estraga.
    await dialog.getByRole("button", { name: "Voltar ao início" }).click();
    await dialog.getByRole("button", { name: "Trabalho" }).click();
    await dialog.getByRole("button", { name: "Continuar" }).click();
    await dialog.getByRole("button", { name: "Fabricar" }).click();

    // Testa "Outro (digitar nome e preço)" habilitando "Continuar" durante a digitação e limpeza de passed ao mudar semanas.
    const itemSelect = dialog.locator("select").first();
    await itemSelect.selectOption("-1");
    const continueCraftBtn = dialog.getByRole("button", { name: "Continuar" });
    assert(await continueCraftBtn.isDisabled(), '"Continuar" deveria estar desabilitado sem preco customizado');
    await dialog.getByRole("textbox", { name: "Nome" }).fill("Alabarda de teste");
    await dialog.getByLabel("Preço (T$)").fill("50");
    assert(!(await continueCraftBtn.isDisabled()), '"Continuar" deveria habilitar ao digitar preco valido');
    await dialog.locator('[data-seg="ww"] button[data-v="4"]').click();
    await continueCraftBtn.click();
    await dialog.locator('[data-seg="wp"] button[data-v="4"]').click();
    await dialog.getByRole("button", { name: "Voltar" }).click();
    await dialog.locator('[data-seg="ww"] button[data-v="2"]').click();
    await dialog.getByRole("button", { name: "Continuar" }).click();
    assert(
      await dialog.getByRole("button", { name: "Ver resultado" }).isDisabled(),
      '"Ver resultado" deveria estar desabilitado apos mudar semanas',
    );
    await dialog.getByRole("button", { name: "Voltar" }).click();

    await dialog.locator('[data-seg="wk"] button[data-v="superior"]').click();
    await dialog.getByLabel(/Melhorar um item que o personagem já tem/i).check();
    await shot("superior-config");
    await dialog.getByRole("button", { name: "Continuar" }).click();

    const failBy5Btn = dialog.getByRole("button", { name: "Falhou por 5 ou mais" });
    assert((await failBy5Btn.count()) === 1, 'opcao "Falhou por 5 ou mais" deveria aparecer');
    await failBy5Btn.click();
    await dialog.getByRole("button", { name: "Ver resultado" }).click();
    const ruinedText = squash(await dialog.locator(".downtime-result").innerText());
    assert(/estraga/i.test(ruinedText), `resultado deveria dizer que o item se estraga, veio: ${ruinedText}`);
    await checkNoSecrets("superior-resultado");

    // 6. Nível 20, treinamento: aparece o aviso de que não se aplica.
    await dialog.getByRole("button", { name: "Voltar ao início" }).click();
    await dialog.locator("#downtimeLevel").selectOption("20");
    await dialog.getByRole("button", { name: "Treinamento" }).click();
    await dialog.getByRole("button", { name: "Continuar" }).click();
    const warnText = squash(await dialog.locator(".downtime-warn").innerText());
    assert(/não se aplica/i.test(warnText), `esperado aviso de que nao se aplica, veio: ${warnText}`);
    await checkNoSecrets("treino-nivel-20");

    assert(errors.length === 0, `erros de pagina: ${errors.map((e) => e.message).join("; ")}`);
    await context.close();
    console.log(`ok tempo entre aventuras ${viewport.tag}`);
  }
  console.log("qa:downtime passou");
} finally {
  await browser.close();
}
