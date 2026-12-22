# API do mapa ao vivo

Uma sala por mesa, em Cloudflare Workers com Durable Objects (plano gratuito). O app continua no GitHub Pages; só o modo "Ao vivo" usa esta API.

- `src/worker.js`: rotas e sala. `POST /rooms` cria a sala e devolve `{ code, key }`; `GET /rooms/<código>/socket` abre a conexão.
- `src/protocol.js`: validação das mensagens. Testes: `npm run test:live-map`.
- `wrangler.jsonc`: nome, origens permitidas e armazenamento.

A sala guarda só a chave do mestre e a última cena que os jogadores podem ver. Some quando o mestre encerra ou depois de 12 horas sem uso.

## Publicar

No terminal, com a conta da Cloudflare do dono do projeto:

```
cd api
npx wrangler@4 login
npx wrangler@4 deploy
```

O endereço publicado precisa ser o de `LIVE_API`, em `src/tacticalLiveClient.js`. Enviar o app ao GitHub não publica a API: depois de mudar algo em `api/`, rode o `deploy` de novo.

## Testar no computador

```
cd api && npx wrangler@4 dev --port 8787
VITE_LIVE_API=http://localhost:8787 npm run dev
npm run qa:live-map
```

Cada comando vai num terminal. O segundo e o terceiro rodam na raiz do projeto.
