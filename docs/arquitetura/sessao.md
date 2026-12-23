# Sessão, salvamento e sorteio com seed

[Índice da arquitetura](../../ARCHITECTURE.md)

## Código de sessão (`sessionCode.js`)

Permite salvar e restaurar o estado completo da exploração como uma string portátil. O payload inclui o `mode` para distinguir a exploração estendida do mapa em nodos.

**Formato codificado:**

```javascript
// Prefixo "MD1." + JSON Base64-URL
"MD1.eyJ2IjoxLCJwcm9maWxlIjoiZm9yZXN0LTExLTIwIiwiZmxvb3IiOjExLCJkZXB0aCI6NiwiYm..."
```

**Payload JSON:**

```javascript
{
  v: 1,                      // versão do formato
  mode: "node-map",
  profile: "forest-11-20",
  floor: 11,
  depth: 6,
  baseDc: 15,
  unknownPaths: false,
  mapSeed: "ABC123XY",       // seed para regenerar o mapa
  state: {
    attempted: [nodeIds],
    explored: [nodeIds],
    chosenByLevel: [[level, nodeId], ...],
    rested: [nodeIds],
    elapsedMinutes: 120
  }
}
```

O exemplo acima ilustra o envelope legado da floresta. O envelope atual acrescenta `missions`, `forestExpedition` e campos de conclusão, relógio total e encontros resolvidos no estado. `forestExpedition.js` restaura os mapas gravados e religa os nodos por ID. Códigos legados sem snapshot continuam regenerando o mapa pela seed. O salvamento automático guarda também o combate em curso (dano, criaturas extras e Desfazer). O arquivo exportado passa por `toFile` do modo, que o retira nos andares 1 a 20 e na exploração sem setores do Arquipélago; nos setores, guardiões e Planos o dano faz parte do estado e vai no arquivo. [Contrato de sessão dos andares 11–20](../../REQUISITOS_ANDARES_11_A_20.md#persistência-e-compatibilidade).

Para os andares 1 a 10, o payload salva `extendedState`, incluindo andar atual, sucessos, falhas, ações usadas, efeitos pendentes, cenas e log recente.

## Salvamento automático (`sessionAutosave.js`)

- Banco IndexedDB `mega-dungeon`, store `autosaves`. A chave é `current`, ou `planes-preview` quando o app abre com `?planos=1`.
- **Dono do salvamento.** A chave `<chave>:owner` guarda a aba que está jogando. A aba assume o salvamento ao iniciar, continuar ou importar uma expedição (`claim`). Uma aba que perdeu a posse recebe `AutosaveConflictError`, para de gravar e avisa o mestre. Encerrar a expedição só apaga o salvamento da própria aba, e o dono continua gravado para que uma aba antiga não recrie a expedição.
- **Salvamento ilegível.** Não é apagado nem substituído em silêncio. A tela inicial avisa, oferece **Baixar cópia do salvamento** e pede confirmação antes de começar outra expedição.
- As casas ficam em outro banco (veja [Casas em Práxis](casas.md)).

## Conferência da sessão (`sessionValidation.js`)

`validateSession(session, profiles)` roda antes de continuar ou importar, e antes de qualquer mudança no estado. Confere versão, faixa, andar, seed e o formato do estado de cada modo. Depois ensaia a restauração: restaura uma cópia em um estado descartável do modo (`createState`), com as missões. O que falharia no meio da restauração falha ali, com o app ainda como estava. O ensaio não desenha a tela: a estrutura de que o desenho depende precisa ser conferida, como `forestExpedition.js` faz com os níveis de todos os andares da Floresta. Um campo novo no salvamento precisa ser **opcional** aqui, porque as sessões antigas não o têm. O teste é `npm run test:session`, e o roteiro de tela é `npm run qa:session`.

**Onde fica cada parte.** `sessionSnapshot.js` monta os campos comuns e `sessionValidation.js` confere os comuns. O que é de uma faixa fica no modo dela, em `src/modes/` (`saveSession`, `restoreSession` e `validateSession`; veja [Modos](modos.md)). `savedExpedition.js` cuida do Continuar, da importação e da gravação.

**Para acrescentar um campo ao salvamento:** grave e leia no modo, ou no `exportSessionState`/`importSessionState` do estado dele; aceite a falta do campo em `validateSession`, com os ajudantes de `sessionChecks.js`; e acrescente um caso em `scripts/sessionValidation.test.mjs` e em `scripts/sessionSnapshot.test.mjs`.

Textos vindos da sessão ou de um arquivo passam por `escapeHtml` (`escapeHtml.js`) antes de entrar em `innerHTML`.

## RNG com seed (`random.js`)

Usa os algoritmos **cyrb128** (hash de string para 4 inteiros de 32 bits) e **sfc32** (gerador de números pseudoaleatórios).

```javascript
const seed = cyrb128("ABC123XY");   // hash da string de seed
const rng = sfc32(...seed);          // função rng() → float [0, 1)
```

Toda geração de mapa usa um único `rng` derivado do seed. O mesmo seed + mesmos parâmetros produz o mesmo mapa.

**Funções utilitárias:**

| Função | O que faz |
|---|---|
| `createRng(seed)` | Devolve a função de sorteio de uma seed |
| `createRandomSeed()` | Gera uma seed nova para um mapa |
| `randomInt(rng, min, max)` | Inteiro entre os dois limites |
| `shuffle(rng, items)` | Cópia embaralhada (Fisher-Yates) |
| `pick(rng, array)` | Escolhe um item |
| `pickWeighted(rng, options)` | Escolhe um item pelo campo `weight` |

A ordem das chamadas ao `rng` faz parte do contrato: um sorteio a mais ou a menos muda todos os mapas das seeds já anotadas.

---
