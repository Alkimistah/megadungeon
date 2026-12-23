// Trava de tela das notas do mestre. O repositório é público: aqui fica só o resumo da senha, nunca a senha.
// Não protege contra quem lê o código do site, onde os textos continuam.
const DIGEST = "b989e5b8bcd7e55a19c535858acc7a2ed4289a5f29e874c4e635ce0d2c9ae629";

/** Diz se a senha digitada abre as notas. Exige página segura (https ou localhost), por causa de `crypto.subtle`. */
export async function isMasterPassword(typed) {
  const bytes = new TextEncoder().encode(`megadungeon:mestre:${typed}`);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(digest)].map(byte => byte.toString(16).padStart(2, "0")).join("") === DIGEST;
}
