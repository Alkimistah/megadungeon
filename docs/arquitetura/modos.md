# Modos de exploração e faixas novas

[Índice da arquitetura](../../ARCHITECTURE.md)

Cada faixa de andares tem um jeito próprio de explorar: teste estendido, mapa em nodos, ilhas, planos. Esse jeito é um **modo**. O `mode` do perfil escolhe o modo, e tudo o que é só daquela faixa fica nele. `main.js`, `savedExpedition.js`, `sessionSnapshot.js` e `sessionValidation.js` não testam modo nem faixa pelo nome; `scripts/modes.test.mjs` confere.

O que não se repete entre as faixas é a forma de explorar. Cada uma gira em torno de uma decisão que o grupo discute na mesa:

| Modo | Andares | Decisão dominante |
|---|---|---|
| `extended-exploration` | 1–10 | Quem faz cada teste (um por jogador por andar) |
| `node-map` | 11–20 | O que revelar e para onde ir |
| `archipelago` | 21–30 | Quando parar e em que ordem visitar as ilhas |
| `planes` | 31–50 | Quem vai aonde, com o grupo separado |

Um modo tem duas partes, registradas em lugares diferentes para as regras rodarem em Node, sem tela:

| Parte | Arquivo | Registro |
|---|---|---|
| Rótulos, salvamento e conferência, sem DOM | `src/modes/planesMode.js` (exemplo) | `MODES`, em `src/modes/index.js` |
| Liga o estado à tela da faixa | `src/modes/planesScreen.js` (exemplo) | `SCREEN_FACTORIES`, em `src/modes/screens.js` |

O estado e o desenho continuam nos arquivos da própria faixa (`src/planes/`, `src/archipelago*.js` etc.).

## Contrato do modo

| Campo | O que é |
|---|---|
| `id` | O mesmo valor de `mode` no perfil. Vai para o salvamento: não renomeie |
| `stateKey` | Nome do estado do modo entre os estados da sessão. Único |
| `label`, `generateLabel` | Rótulo da área de jogo e do botão de gerar |
| `bodyClass`, `stageClass` | Classe do `body` e do palco com a faixa aberta, ou `null`. Sem `stageClass`, a tela é o SVG do mapa em nodos |
| `hasMissions`, `hasLegend` | Se a faixa oferece missões e se usa a legenda do mapa |
| `unknownPathsHint` | Texto da chave "Caminhos desconhecidos", ou `null` se a faixa não a usa. A chave mora em `main.js`; a tela a lê em `app.getUnknownPaths()` |
| `acceptsFloor(floor, floors)` | Opcional. Aceita no salvamento um andar fora da lista do perfil |
| `createState(profile, seed)` | Devolve um estado novo do modo. `sessionValidation.js` usa para ensaiar a restauração |
| `saveSession(context)` | Devolve os campos do modo para o salvamento. Os comuns (`v`, `mode`, `profile`, grupo) entram em `sessionSnapshot.js` |
| `toFile(session)` | Opcional. Devolve a sessão para o arquivo exportado, sem o que só vale no aparelho (o combate em curso) |
| `restoreSession(session, { profile, state, tacticalParty })` | Devolve o estado ao ponto salvo. O retorno chega em `afterRestore` da tela |
| `validateSession(session, profile)` | Lança erro (`fail`, em `sessionChecks.js`) apontando o campo errado. Roda antes do ensaio da restauração e de qualquer mudança no app |

## Contrato da tela

`createXScreen(app)` devolve um objeto. Obrigatórios: `state`, `render()`, `getTimeTracker()` e `generate({ reuseSeed, startSession })`. Os demais existem só quando a faixa precisa:

| Método | Quando é chamado |
|---|---|
| `enter()`, `leave()` | A faixa assume a tela ou a deixa |
| `prepareNew()` | Antes de uma expedição nova, depois de escolher a faixa |
| `getLockedControls()` | Devolve quais campos do cabeçalho travar: `{ floor, generate, settings }` |
| `onFloorSelected()` | O mestre muda o andar |
| `onGenerateFailed()` | A geração falhou e o mapa anterior continua na tela |
| `beforeRestore(session)`, `afterRestore(session, restored)` | Em volta de `restoreSession` |
| `getMissionWorldDraft()` | Sorteio das ofertas: devolve o mundo que a seed vai gerar |
| `prepareMissions(chosen)` | O mestre confirma as missões. Pode devolvê-las já ligadas ao mapa, ou lançar erro se não couberem |
| `getMissionContext(mission)` | A ficha da missão pede dados do mapa |
| `getSessionContext()` | Campos extras que `saveSession` recebe |
| `acceptsParty(party)` | O grupo da mesa muda. Devolver falso recusa a troca |
| `openMissions()` | A faixa tem missões próprias: abre a lista dela pelo botão "Missões" e devolve `true` |
| `rerenderDialog()` | Uma mudança feita fora da janela aberta precisa aparecer nela |

O objeto `app`, criado em `main.js`, é o que a tela pode usar do resto do app: `getProfile`, `getSeed`, `renewSeed`, `getParty`, `missions`, `commit()` (redesenha e salva), `save()` (só salva), `finishExpedition()` e os demais. A tela não importa `main.js`.

O cartão da tela inicial vem de `card` no perfil. Uma aparência própria entra em `CARD_DECORATORS`, em `src/modes/screens.js`.

## Abrir uma faixa nova

Decida primeiro se a faixa **reaproveita um modo** ou se **explora de outro jeito**, a partir da decisão dominante dela. Combate, fichas, mapas, tesouros e missões são comuns; o que muda é o caminho entre uma cena e outra.

**Com um modo que já existe:** passos 1, 2, 6 e 7.

1. **Requisitos.** `REQUISITOS_ANDARES_X_A_Y.md` com as regras fechadas pelo PO, só com o que vale na mesa. Planejamento e alternativas ficam no plano da etapa.
2. **Perfil.** `src/floorProfiles/meuPerfil.js`, registrado em `src/floorProfiles/index.js`, com `preview: true` até a liberação. Campos em [Perfis e temas](perfis-e-temas.md).
3. **Estado.** Arquivos próprios da faixa, sem DOM, com `initialize`, `getSnapshot` e `exportSessionState`. Todo sorteio usa o `rng` da seed.
4. **Modo.** `src/modes/meuModo.js`, em `MODES`. Teste de ida e volta do salvamento em `scripts/sessionSnapshot.test.mjs` e de conteúdo estragado em `scripts/sessionValidation.test.mjs`.
5. **Tela.** `src/modes/meuModoScreen.js`, em `SCREEN_FACTORIES`, com o desenho em arquivos da faixa. CSS grande carrega só com a faixa aberta, como `planes/planes.css`.
6. **Testes.** Acrescente o perfil a `PROFILES` em `scripts/modes.test.mjs`, um `test:<faixa>` e um `qa:<faixa>` no `package.json`.
7. **Guia.** Linha na tabela "Tarefa", na de fluxo e no mapa de módulos de `ARCHITECTURE.md`, a faixa na lista do teste de separação entre faixas e um arquivo em `docs/arquitetura/`.

**O que já está pronto para reaproveitar:** composição de grupos por ND (`encounterGroups.js`, `encounterResolver.js`), rerrolagem (`encounterRerolls.js`), ficha e PV (`encounterCombatPage.js`, `creatureSheet.js`), grade tática (`tacticalScene.js`, `tacticalMapRenderer.js`), tesouro de setor (`treasure/sectorTreasure.js`), fim de faixa (`rangeEndActions.js`), missões e grupo da mesa.

**Regra de separação:** uma faixa não importa módulos de outra. Se precisar de algo que está em outra faixa, mova para um módulo comum no mesmo plano.
