# Perfis de andar e temas

[Índice da arquitetura](../../ARCHITECTURE.md)

## Perfis de andar (`floorProfiles/`)

Cada arquivo de perfil define o comportamento completo de uma faixa de andares. É o principal ponto de extensão do projeto.

Perfis atuais:
- `dungeon1to10.js`: andares 1 a 10, modo `extended-exploration`, regras de progresso, ações por andar, tabelas d100, efeitos mecânicos, tema e encontros finais.
- `forest11to20.js`: andares 11 a 20, modo `node-map`, regras de grafo, ambiente, criaturas, armadilhas e boss do andar 20.
- `archipelago21to30.js`: andares 21 a 30, modo `archipelago`, regras de viagem, ilhas, progresso e estado persistente da faixa.
- `planes31to50.js`: andares 31 a 50, modo `planes`, ainda oculta (`preview: true`). Veja [Planos Elementais](planos.md).

**Campos de um perfil** (o arquivo do perfil mais próximo é a referência exata):

| Campo | Para que serve |
|---|---|
| `id`, `label`, `card`, `floors`, `partyLevels` | Identidade, cartão da tela inicial, andares e níveis do grupo |
| `mode` | `extended-exploration`, `archipelago` ou `planes`; sem o campo, é o mapa em nodos |
| `recommendations` | Encontros e CD base por andar |
| `encounterRules` | Pesos dos tipos de sala, acampamentos, chefe e tempo (Floresta) |
| `challengeRules` | ND por faixa de andares (`floorBands`) e pesos de clima e terreno (Floresta) |
| `environmentRules` | Pesos de geração de clima e terreno (Floresta) |
| `creatureRules`, `trapRules`, `missionRules` | Criaturas, armadilhas e missões da faixa |
| `extendedExploration`, `archipelago` | Regras próprias do modo |
| `theme` | Variáveis CSS de cor, aplicadas por `applyTheme` (`floorRanges.js`) |

Para adicionar um novo perfil:
1. Criar `src/floorProfiles/meuPerfil.js` seguindo a estrutura acima.
2. Exportá-lo em `src/floorProfiles/index.js`.
3. Ele aparece automaticamente no seletor de faixa de andares.

## Temas visuais

O tema é aplicado injetando variáveis CSS no `:root` ao selecionar um perfil:

```javascript
// floorRanges.js
function applyTheme(profile) {
  const root = document.documentElement;
  for (const [key, value] of Object.entries(profile.theme)) {
    root.style.setProperty(key, value);
  }
}
```

Variáveis controladas: cor de fundo, painéis, header, ações, scrollbar, e 7 cores de colunas para diferenciar caminhos verticais no mapa.

A tela inicial (`#rangeDialog`) não usa esse tema. Ela tem uma paleta própria, sempre escura, com fundo `#13100d`, texto pergaminho `#ecdfc4` e destaque bronze `#b48a4e`. As variáveis `--home-*` ficam no escopo de `#rangeDialog`, então `applyTheme` não as alcança.

---
