# Masmorra (andares 1–10)

[Índice da arquitetura](../../ARCHITECTURE.md)

## Exploração estendida (`extendedExplorationState.js`, `extendedExplorationRenderer.js`)

Controla o fluxo dos andares 1 a 10. Em vez de exibir um grafo pré-gerado, cada andar funciona como um teste estendido: o grupo escolhe ações de perícia, o mestre informa o resultado, sucessos aproximam a saída e falhas geram consequências pela tabela d100.

**Estado principal** (`exportSessionState` grava os mesmos nomes):

| Campo | Conteúdo |
|---|---|
| `phase` | `exploring`, `floorEncounter`, `readyToAdvance`, `boss` ou `completed` |
| `floor`, `successes`, `failures`, `elapsedMinutes` | Progresso do andar e tempo |
| `usedApproachIds` | Ações já usadas no andar |
| `currentResults` | Cenas do d100 em curso: uma, ou duas na falha crítica |
| `finalEncounter`, `bossEncounter` | Encontro final do andar e sala da Matriarca |
| `pendingSceneEffects` | Efeitos para a próxima cena (inimigo ferido, grupo isolado) |
| `pendingTestEffects`, `nextFloorTestEffects` | Modificadores do próximo teste e do primeiro teste do andar seguinte |
| `resetPending`, `descentPending` | Reset ou descida pelo fosso à espera da confirmação do mestre |
| `log` | Histórico recente |

**Onde mexer:**

| O quê | Onde |
|---|---|
| Sucessos, falhas, CD, tempo e ações por andar | `progressByFloor`, `baseMinutesByFloor`, `approaches` e `approachIdsByFloor`, em `dungeon1to10.js` |
| Tabela d100, ND por categoria e textos | `tiers`, `categories` e `commonTables`, no mesmo perfil |
| Efeito automático de um presságio, evento ou anomalia | `createSceneEffect`, `createImmediateSceneEffect` e `createPendingTestEffect`, em `extendedExplorationEffects.js`. O efeito é reconhecido pelo texto da tabela |
| Encontros finais e gimmicks | `dungeon1to10FinalEncounters.js` |
| Plantas 16×12 e mapas | `dungeonTacticalLayouts.js` (plantas), `extendedExplorationMaps.js` (peças e ameaças na planta) e `extendedTacticalMap.js` (cena da grade tática) |
| Textos do log | `extendedExplorationNarrative.js` |
| Travas, botões e troca de andar | `src/modes/dungeonScreen.js` |

As regras de jogo estão nos [requisitos 1–10](../../REQUISITOS_ANDARES_1_A_10.md).
