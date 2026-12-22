# PWA e uso offline

[Índice da arquitetura](../../ARCHITECTURE.md)

O app funciona offline pelo service worker `public/sw.js`, e `public/manifest.webmanifest` permite instalar.

Pré-cache offline: o plugin `swPrecachePlugin` em `vite.config.js` reescreve `dist/sw.js` ao fim do build, com a lista `PRECACHE` dos arquivos gerados e o nome de cache `mega-dungeon-<BUILD_ID>`. Na instalação, o service worker pré-carrega tudo, então o app funciona offline já na primeira visita. Em `vite dev`, `public/sw.js` roda com lista vazia (BUILD_ID "dev").

- **Só respostas boas entram no cache.** Uma página de erro do servidor nunca é guardada. Com erro 5xx ou sem rede, o app usa a cópia guardada.
- **Só o cache do app.** O endereço é dividido com outros projetos. O app lê só o próprio cache e, ao atualizar, apaga só os caches antigos com o prefixo `mega-dungeon-`.
- Pedidos a outros sites não passam pelo cache.
- **Risco conhecido:** o pré-cache é tudo ou nada. Se um arquivo falhar durante a instalação, a versão nova não instala, e a anterior continua valendo.
- Testes: `npm run test:sw` e, contra o build de produção (`npm run build` e `npm run preview`), `npm run qa:treasure-offline`.
