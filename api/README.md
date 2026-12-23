# API do mapa ao vivo

Uma sala por mesa, em Cloudflare Workers com Durable Objects (plano gratuito). O app continua no GitHub Pages; só o modo "Ao vivo" usa esta API.

- `src/worker.js`: rotas e sala. `POST /rooms` cria a sala e devolve `{ code, key }`; `GET /rooms/<código>/socket` abre a conexão.
- `src/protocol.js`: validação das mensagens. Testes: `npm run test:live-map`.
- `wrangler.jsonc`: nome, origens permitidas e armazenamento.

A sala guarda só a chave do mestre e a última cena que os jogadores podem ver. O ponteiro só passa por ela. Some quando o mestre encerra ou depois de 12 horas sem uso.

## Publicar

No terminal, com a conta da Cloudflare do dono do projeto:

```
cd api
npx wrangler@4 login
npx wrangler@4 deploy
```

O endereço publicado precisa ser o de `LIVE_API`, em `src/tacticalLiveClient.js`. A primeira publicação é sempre por aqui.

### Publicar junto com o push

Enviar o app ao GitHub só publica a API se o repositório estiver ligado a ela no painel da Cloudflare. Sem isso, rode o `deploy` de novo depois de mudar algo em `api/`.

Em **Workers & Pages > megadungeon-ao-vivo > Settings > Builds**, toque em **Connect**, escolha este repositório e preencha:

- Branch: `main`
- Build command: vazio
- Deploy command: `npx wrangler@4 deploy`
- Root directory: `api`
- Build watch paths: `api/*`, para publicar só quando a API muda

A Cloudflare cria a própria credencial. Nenhum token vai para o GitHub.

## Testar no computador

```
cd api && npx wrangler@4 dev --port 8787
VITE_LIVE_API=http://localhost:8787 npm run dev
npm run qa:live-map
npm run qa:live-pointer
```

Cada comando vai num terminal. Os três últimos rodam na raiz do projeto.
