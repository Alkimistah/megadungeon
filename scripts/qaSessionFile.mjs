/** Escolhe um arquivo de sessão na tela inicial. O conteúdo vai da memória: um arquivo temporário apagado
 * logo depois poderia sumir antes de o app terminar de ler. */
export function chooseSessionFile(page, sessionCode) {
  return page.locator("#sessionFile").setInputFiles({
    name: "sessao.txt",
    mimeType: "text/plain",
    buffer: Buffer.from(sessionCode)
  });
}
