# Arquitetura — Mega Dungeon

Índice técnico. Ache a tarefa na tabela abaixo e leia só o arquivo de `docs/arquitetura/` indicado, sem carregar o resto.

## Tarefa → onde ler e mexer

| Tarefa | Leia | Mexa em |
|---|---|---|
| Geração do mapa de nodos, rotas, tempo e descanso da Floresta | [Floresta](docs/arquitetura/floresta.md) e [requisitos 11–20](REQUISITOS_ANDARES_11_A_20.md) | `src/generator.js`, `src/appState.js`, `src/floorProfiles/forest11to20.js` |
| Ações, eventos d100 e encontros finais dos andares 1–10 | [Masmorra](docs/arquitetura/masmorra.md) | `src/floorProfiles/dungeon1to10.js`, `src/floorProfiles/dungeon1to10FinalEncounters.js`, `src/extendedExplorationState.js` |
| Ilhas, setores, guardiões e fragmentos | [Arquipélago](docs/arquitetura/arquipelago.md) | `src/archipelagoPilot.js`, `src/archipelagoCreatureRules.js` e o arquivo da ilha |
| Emboscada na liburna (chance, ND, composição, mapa) | [Arquipélago](docs/arquitetura/arquipelago.md) | `src/archipelagoBoatAmbush.js`; teste em `scripts/archipelagoState.test.mjs`; valores também nos [requisitos 21–30](REQUISITOS_ANDARES_21_A_30.md) (busque "emboscada noturna") |
| Fenômenos, desafios, elenco ou chefe de um plano (31–50) | [Planos](docs/arquitetura/planos.md) | `src/planes/firePlane.js`, `src/planes/waterPlane.js` ou `src/planes/earthPlane.js` |
| Poder do chefe do andar 50 por pressão | [Planos](docs/arquitetura/planos.md) | `src/planes/fireBoss.js`, `src/planes/waterBoss.js` ou `src/planes/earthBoss.js`; comum em `src/planes/planeBoss.js`; testes em `scripts/planesState.test.mjs`, `scripts/planesGolden.test.mjs` e `scripts/qaPlanes.mjs` |
| Abrir um plano novo | [Planos](docs/arquitetura/planos.md), "Contrato de um plano" | `src/planes/planesContent.js`, `src/planes/planesRegistry.js` e um arquivo de dados, chefe, mapas e fichas do plano |
| Acrescentar campo ao salvamento | [Sessão](docs/arquitetura/sessao.md) | `src/sessionSnapshot.js`, o estado do modo e `src/sessionValidation.js`; testes em `npm run test:session` |
| Ficha de criatura, etiqueta de ecologia ou livro | [Criaturas](docs/arquitetura/criaturas.md) | `src/creatureCatalog/` |
| Armadilha | [Criaturas](docs/arquitetura/criaturas.md) | `src/traps.js` e `trapRules` no perfil |
| ND, clima ou terreno | [ND e ambiente](docs/arquitetura/nd-e-ambiente.md) | `src/challenge.js`, `src/environment.js` e os pesos no perfil |
| Missões | [Missões](docs/arquitetura/missoes.md) | `src/missions/` |
| Grade tática, peças, áreas ou mapa dos jogadores | [Grade tática](docs/arquitetura/grade-tatica.md) | `src/tacticalMapRenderer.js` e os módulos `tactical` |
| Tesouros e cristais | [Tesouros](docs/arquitetura/tesouros.md) | `src/treasure/`, `src/economy/crystalValues.js` |
| Tela inicial, modais, rodapé ou fim de faixa | [Tela inicial](docs/arquitetura/tela-inicial.md) | `index.html`, `src/main.js`, `src/styles.css` |
| Tempo entre aventuras | [Tempo entre aventuras](docs/arquitetura/tempo-entre-aventuras.md) | `src/downtime/` |
| Casas | [Casas](docs/arquitetura/casas.md) | `src/houses/` |
| Nova faixa de andares ou tema de cores | [Perfis e temas](docs/arquitetura/perfis-e-temas.md) | Novo arquivo em `src/floorProfiles/`, exportado em `src/floorProfiles/index.js` |
| Novo tipo de sala | [Floresta](docs/arquitetura/floresta.md) | `src/tables.js`, `src/generator.js` e ícone em `public/assets/icons/` |
| Cache e uso offline | [PWA](docs/arquitetura/pwa.md) | `public/sw.js`, `build/swPrecache.js` |
| Framework, refatorações e limites | [Decisões técnicas](docs/arquitetura/decisoes-tecnicas.md) | — |

Cada assunto tem um `npm run test:<assunto>` e, quando há tela, um `npm run qa:<assunto>` (veja o `package.json`). `npm test` roda todos os testes de regras.

## Tecnologia

JavaScript puro com ES Modules, Vite 6, CSS com variáveis, mapas em SVG gerado no DOM e PWA. Não há framework de interface, dependência em produção nem backend. A expedição fica no IndexedDB do navegador e pode ser exportada como arquivo de sessão (`.txt`).

## Fluxo

`src/main.js` liga a tela, os serviços comuns (missões, salvamento, mapa tático) e o modo da faixa escolhida:

| Andares | `mode` do perfil | Estado | Tela |
|---|---|---|---|
| 1–10 | `extended-exploration` | `src/extendedExplorationState.js` | `src/extendedExplorationRenderer.js` |
| 11–20 | sem `mode` (mapa em nodos) | `src/generator.js`, `src/appState.js`, `src/forestExpedition.js` | `src/mapRenderer.js`, `src/nodeDialog.js` |
| 21–30 | `archipelago` | `src/archipelagoState.js` | `src/archipelagoRenderer.js` |
| 31–50 (oculta, `?planos=1`) | `planes` | `src/planes/planesState.js` | `src/planes/planesRenderer.js` |

Regras e estado ficam em módulos sem DOM; as telas recebem o estado e desenham.

## Mapa de módulos

Todo arquivo de `src/` precisa aparecer aqui; `scripts/architectureDocs.test.mjs` confere. O `*` vale por parte do nome, e a pasta vale por tudo dentro dela.

| Área | Módulos |
|---|---|
| Entrada e tela inicial | `src/main.js`, `src/floorRanges.js`, `src/rangeAdvanceDialog.js`, `src/rangeEndActions.js`, `src/previewAccess.js`, `src/timeTrackerLabels.js`, `src/styles.css`, `src/party.js`, `src/partyPicker.js` |
| Perfis | `src/floorProfiles/` |
| Salvamento | `src/sessionAutosave.js`, `src/sessionCode.js`, `src/sessionSnapshot.js`, `src/sessionValidation.js` |
| Utilitários | `src/random.js`, `src/format.js`, `src/dom.js`, `src/assetUrl.js`, `src/escapeHtml.js` |
| Masmorra | `src/extendedExploration*.js`, `src/extendedTacticalMap.js`, `src/dungeonTacticalLayouts.js` |
| Floresta | `src/generator.js`, `src/appState.js`, `src/mapRenderer.js`, `src/tables.js`, `src/forest*.js`, `src/chimeraCombat*.js` |
| Janela do nodo | `src/nodeDialog.js`, `src/nodeProgressPresentation.js`, `src/nodeTacticalMap.js` |
| Tela do encontro (todos os modos) | `src/encounterCombatPage.js`, `src/creatureSheet.js`, `src/encounterMissionPanel.js`, `src/encounterTabs.js`, `src/encounterCreatureHealth*.js` |
| Arquipélago | `src/archipelago*.js` |
| Planos | `src/planes/` |
| Encontros e ND | `src/encounterResolver.js`, `src/encounterGroups.js`, `src/encounterRerolls.js`, `src/creatureEliteVariant.js`, `src/encounterEcology.js`, `src/encounterGroupComposition.js`, `src/legacyEncounterPreferences.js`, `src/challenge.js`, `src/environment.js`, `src/threatCreationRules.js` |
| Criaturas e armadilhas | `src/creatureCatalog/`, `src/creatures.js`, `src/creatureDefenses.js`, `src/creatureReinforcement.js`, `src/damageTypes.js`, `src/generalCreatureAbilities.js`, `src/equipment/`, `src/traps.js` |
| Encontro avulso | `src/manualEncounterDialog.js`, `src/manualEncounterCatalog.js`, `src/creatureCombobox*.js` |
| Grade tática | `src/tactical*.js`, `src/tactical*.css`, `src/vendor/` |
| Missões | `src/missions/` |
| Ferramentas rápidas | `src/treasure/`, `src/economy/`, `src/downtime/`, `src/houses/`, `src/praxis/` |

## Outros documentos

- Requisitos por faixa: [1–10](REQUISITOS_ANDARES_1_A_10.md), [11–20](REQUISITOS_ANDARES_11_A_20.md) e [21–30](REQUISITOS_ANDARES_21_A_30.md).
- Histórico: [`docs/historico/`](docs/historico/).
- `docs/superpowers/` (planos, especificações e processo de trabalho) existe só na cópia local, fora do Git. Os documentos citam esses caminhos sem link.
