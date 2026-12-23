/**
 * PV indo e voltando entre a ficha do mapa tático e a página do encontro aberta por baixo, usada pelos roteiros de cada faixa.
 * `dialog` é a janela do encontro e `openMap` abre o mapa em tela cheia. Devolve os problemas achados.
 */
export async function findMapSheetProblems(page, dialog, openMap, { damageType = null } = {}) {
  const problems = [];
  const expect = (condition, text) => { if (!condition) problems.push(text); };
  const map = page.locator(".tactical-map-fullscreen[open]");
  const sheet = map.locator(".tactical-sheet");
  const readPage = () => dialog.locator(".creature-health-unit, .chimera-health-summary").first().innerText();
  const readMap = async () => (await sheet.locator(".tactical-sheet-health").innerText()).replace(/\s|PV/g, "");
  const showSheet = async () => {
    await openMap();
    await map.waitFor();
    await map.locator('button.tactical-piece[data-piece-id^="creature:0:"]').first().dispatchEvent("click");
    if (await sheet.isVisible()) return;
    const trigger = map.locator(".tactical-map-tools .tactical-sheet-trigger");
    if (await trigger.isVisible()) await trigger.click();
    else await map.getByRole("tab", { name: /^Ficha/ }).click();
  };
  const close = () => map.getByRole("button", { name: "Fechar", exact: true }).click();

  await showSheet();
  const full = await readMap();
  expect((await readPage()).replace(/\s/g, "").includes(full), `começam iguais (${full})`);
  if (damageType) await sheet.getByLabel("Tipo de dano").selectOption(damageType);
  for (const digit of "12") await sheet.getByRole("button", { name: digit, exact: true }).click();
  await sheet.getByRole("button", { name: "Dano", exact: true }).click();
  const hurt = await readMap();
  expect(hurt !== full, "o dano lançado no mapa muda os PV");
  expect((await readPage()).replace(/\s/g, "").includes(hurt), `a página do encontro mostra o dano do mapa (${hurt})`);
  await close();
  await dialog.getByRole("button", { name: /^Desfazer último lançamento/ }).click();
  expect((await readPage()).replace(/\s/g, "").includes(full), "a página desfaz o dano lançado no mapa");
  await showSheet();
  expect(await readMap() === full, "o mapa mostra o que a página desfez");
  await close();
  return problems;
}
