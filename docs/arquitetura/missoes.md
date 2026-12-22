# Missões

[Índice da arquitetura](../../ARCHITECTURE.md)

O módulo `src/missions/` atende todas as faixas. O gerador não conhece as estruturas de exploração: os adaptadores ligam as missões ao modo ativo.

| Arquivo | Papel |
|---|---|
| `missionGenerator.js`, `missionTables.js`, `missionValidator.js` | Geração das ofertas, tabelas e conferência |
| `missionState.js`, `missionRewards.js` | Missões escolhidas, progresso e recompensas (vão no salvamento) |
| `missionProfileAdapters.js`, `missionEncounterIntegration.js` | Ligação com cada faixa e com o encontro |
| `missionDialog.js`, `missionDestinationLabel.js` | Modal de seleção e acompanhamento |
| `missionTacticalMap.js`, `huntChallenge.js` | Marcadores no mapa tático e ND das caçadas |
| `forestMissionIntegration.js`, `forestMissionScenes.js` | Floresta: rotas e cenas (veja [Floresta](floresta.md)) |
| `archipelagoMissionThemes.js`, `archipelagoMissionEncounter.js` | Arquipélago: pacote de cada ilha e encontro da caçada (veja [Arquipélago](arquipelago.md)) |

Testes: `npm run test:missions` e `npm run test:archipelago-missions`.
