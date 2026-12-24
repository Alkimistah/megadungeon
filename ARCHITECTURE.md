# Arquitetura — Mega Dungeon

Índice técnico. Ache a tarefa na tabela abaixo e leia só o arquivo de `docs/arquitetura/` indicado, sem carregar o resto.

## Tarefa → onde ler e mexer

| Tarefa | Leia | Mexa em |
|---|---|---|
| Geração do mapa de nodos, rotas, tempo e descanso da Floresta | [Floresta](docs/arquitetura/floresta.md) e [requisitos 11–20](REQUISITOS_ANDARES_11_A_20.md) | `src/generator.js`, `src/appState.js`, `src/floorProfiles/forest11to20.js` |
| Ações, eventos d100 e encontros finais dos andares 1–10 | [Masmorra](docs/arquitetura/masmorra.md) | `src/floorProfiles/dungeon1to10.js`, `src/floorProfiles/dungeon1to10FinalEncounters.js`, `src/extendedExplorationEffects.js` (efeitos), `src/extendedExplorationState.js` (fluxo) |
| Ilhas, setores, guardiões e fragmentos | [Arquipélago](docs/arquitetura/arquipelago.md) | `src/archipelagoPilot.js`, `src/archipelagoCreatureRules.js` e o arquivo da ilha |
| Clima do dia das ilhas (pesos, efeitos, onde aparece) | [Arquipélago](docs/arquitetura/arquipelago.md) | `src/floorProfiles/archipelago21to30Climates.js` (lista por ilha) e `src/archipelagoClimate.js`; teste em `scripts/archipelagoClimate.test.mjs` |
| Emboscada na liburna (chance, ND, composição, mapa) | [Arquipélago](docs/arquitetura/arquipelago.md) | `src/archipelagoBoatAmbush.js`; teste em `scripts/archipelagoState.test.mjs`; valores também nos [requisitos 21–30](REQUISITOS_ANDARES_21_A_30.md) (seção "Emboscada no barco") |
| Fenômenos, desafios, elenco ou chefe de um plano (31–50) | [Planos](docs/arquitetura/planos.md) | `src/planes/firePlane.js`, `src/planes/waterPlane.js`, `src/planes/earthPlane.js`, `src/planes/airPlane.js`, `src/planes/darkPlane.js` ou `src/planes/lightPlane.js` |
| Poder do chefe do andar 50 por pressão | [Planos](docs/arquitetura/planos.md) | `src/planes/fireBoss.js`, `src/planes/waterBoss.js`, `src/planes/earthBoss.js`, `src/planes/airBoss.js`, `src/planes/darkBoss.js` ou `src/planes/lightBoss.js`; comum em `src/planes/planeBoss.js`; testes em `scripts/planesState.test.mjs`, `scripts/planesGolden.test.mjs` e `scripts/qaPlanes.mjs` |
| Abrir um plano novo | [Planos](docs/arquitetura/planos.md), "Abrir um plano novo" | Fichas, mapas, regras e chefe em arquivos do plano; registros em `src/planes/planesContent.js`, `src/planes/planesRegistry.js` e `src/planes/planesTacticalMaps.js` |
| Telas e janelas dos Planos | [Arquivos dos Planos](docs/arquitetura/planos-arquivos.md) | `src/planes/planesRenderer.js` (salão e andar), `src/planes/planesDialogs.js` (janelas) |
| Missões dos Planos (textos, CD, prêmio, quadro) | [Planos](docs/arquitetura/planos.md) | `src/planes/planesMissions.js` (textos e conta), `src/planes/planesMissionDialogs.js` (janelas) |
| Acrescentar campo ao salvamento | [Sessão](docs/arquitetura/sessao.md) | O arquivo do modo em `src/modes/` (`saveSession`, `restoreSession`, `validateSession`) e o estado do modo; testes em `npm run test:session` |
| Ficha de criatura, etiqueta de ecologia ou livro | [Criaturas](docs/arquitetura/criaturas.md) | `src/creatureCatalog/` |
| Descrição da criatura ("Para contar aos jogadores") | [Criaturas](docs/arquitetura/criaturas.md) | `src/creatureCatalog/looks.js`, `src/creatureLooks.js` |
| Armadilha | [Criaturas](docs/arquitetura/criaturas.md) | `src/traps.js` e `trapRules` no perfil |
| ND, clima ou terreno | [ND e ambiente](docs/arquitetura/nd-e-ambiente.md) | `src/challenge.js`, `src/environment.js` e os pesos no perfil |
| Missões | [Missões](docs/arquitetura/missoes.md) | `src/missions/` |
| Grade tática, peças, áreas ou mapa dos jogadores | [Grade tática](docs/arquitetura/grade-tatica.md) | `src/tacticalMapRenderer.js` e os módulos `tactical` |
| Mapa ao vivo (sala, sincronização, o que os jogadores recebem) | [Grade tática](docs/arquitetura/grade-tatica.md), "Mapa ao vivo", e [API](api/README.md) | `src/tacticalLive*.js`, `src/tacticalPointer*.js` e `api/`; testes em `npm run test:live-map`, `npm run qa:live-map` e `npm run qa:live-pointer` |
| Tesouros e cristais | [Tesouros](docs/arquitetura/tesouros.md) | `src/treasure/`, `src/economy/crystalValues.js` |
| Botões, listas e campos do app | [Botões, listas e campos](docs/arquitetura/controles.md) | `src/controls.js`, `src/controls.css` |
| Tela inicial, modais, rodapé ou fim de faixa | [Tela inicial](docs/arquitetura/tela-inicial.md) | `index.html`, `src/main.js`, `src/savedExpedition.js`, `src/quickTools.js`, `src/styles.css` |
| Tempo entre aventuras | [Tempo entre aventuras](docs/arquitetura/tempo-entre-aventuras.md) | `src/downtime/` |
| Casas | [Casas](docs/arquitetura/casas.md) | `src/houses/` |
| Abrir uma faixa nova de andares | [Modos](docs/arquitetura/modos.md), "Abrir uma faixa nova" | Perfil em `src/floorProfiles/`, modo e tela em `src/modes/`, estado e telas em arquivos próprios da faixa |
| Tema de cores de uma faixa | [Perfis e temas](docs/arquitetura/perfis-e-temas.md) | `theme` no perfil em `src/floorProfiles/` |
| O que acontece ao gerar, trocar de faixa, salvar ou restaurar | [Modos](docs/arquitetura/modos.md) | `src/modes/`; a parte comum fica em `src/main.js` e `src/savedExpedition.js` |
| Tela do encontro (fichas, PV, rerrolagem) | [Criaturas](docs/arquitetura/criaturas.md) e [Floresta](docs/arquitetura/floresta.md) | `src/encounterCombatPage.js`, `src/creatureSheet.js`, `src/encounterRerolls.js` |
| Composição dos grupos de criaturas | [Criaturas](docs/arquitetura/criaturas.md) | `src/encounterGroups.js`; Floresta em `src/forestEncounters.js` |
| Novo tipo de sala | [Floresta](docs/arquitetura/floresta.md) | `src/tables.js`, `src/generator.js` e ícone em `public/assets/icons/` |
| Cache e uso offline | [PWA](docs/arquitetura/pwa.md) | `public/sw.js`, `build/swPrecache.js` |
| Framework, refatorações e limites | [Decisões técnicas](docs/arquitetura/decisoes-tecnicas.md) | — |

Cada assunto tem um `npm run test:<assunto>` e, quando há tela, um `npm run qa:<assunto>` (veja o `package.json`). `npm test` roda todos os testes de regras.

## Tecnologia

JavaScript puro com ES Modules, Vite 6, CSS com variáveis, mapas em SVG gerado no DOM e PWA. Não há framework de interface nem dependência em produção. O app não depende de servidor: só o mapa ao vivo, opcional, usa uma API pequena (`api/`). A expedição fica no IndexedDB do navegador e pode ser exportada como arquivo de sessão (`.txt`).

## Fluxo

`src/main.js` liga a tela inicial, os serviços comuns (missões, salvamento, mapa tático) e o modo da faixa escolhida. Cada modo tem em `src/modes/` um arquivo de regras de salvamento e rótulos e outro que liga o estado à tela ([contrato](docs/arquitetura/modos.md)):

| Andares | `mode` do perfil | Modo | Estado | Tela |
|---|---|---|---|---|
| 1–10 | `extended-exploration` | `dungeonMode.js`, `dungeonScreen.js` | `src/extendedExplorationState.js` | `src/extendedExplorationRenderer.js` |
| 11–20 | sem `mode` (mapa em nodos) | `nodeMapMode.js`, `nodeMapScreen.js` | `src/generator.js`, `src/appState.js`, `src/forestExpedition.js` | `src/mapRenderer.js`, `src/nodeDialog.js` |
| 21–30 | `archipelago` | `archipelagoMode.js`, `archipelagoScreen.js` | `src/archipelagoState.js` | `src/archipelagoRenderer.js` |
| 31–50 (oculta, `?planos=1`) | `planes` | `planesMode.js`, `planesScreen.js` | `src/planes/planesState.js` | `src/planes/planesRenderer.js` |

Regras e estado ficam em módulos sem DOM; as telas recebem o estado e desenham. Uma faixa não importa módulos de outra: o que duas usam vai para um módulo comum.

## Mapa de módulos

Todo arquivo de `src/` precisa aparecer aqui; `scripts/architectureDocs.test.mjs` confere. O `*` vale por parte do nome, e a pasta vale por tudo dentro dela. A coluna **Usa** lista as áreas que os módulos importam: antes de mudar a interface de uma área, procure quem a usa. O mesmo teste confere a coluna, os ciclos e a separação entre as faixas.

| Área | Módulos | Usa |
|---|---|---|
| Entrada e tela inicial | `src/main.js`, `src/floorRanges.js`, `src/quickTools.js`, `src/homeTools.js`, `src/home.css`, `src/loadError.js`, `src/pwa.js`, `src/rangeAdvanceDialog.js`, `src/entryFloorPicker.js`, `src/timeTrackerLabels.js`, `src/partyPicker.js`, `src/styles.css` | Perfis, Modos de exploração, Salvamento, Base comum, Criaturas e armadilhas, Encontro avulso, Grade tática, Missões, Ferramentas rápidas |
| Perfis | `src/floorProfiles/`, `src/previewAccess.js` | Base comum, Encontros e ND |
| Modos de exploração | `src/modes/` | Entrada e tela inicial, Perfis, Salvamento, Base comum, Masmorra, Floresta, Janela do nodo, Arquipélago, Planos, Encontros e ND, Criaturas e armadilhas, Tela do encontro |
| Salvamento | `src/savedExpedition.js`, `src/sessionChecks.js`, `src/sessionAutosave.js`, `src/sessionCode.js`, `src/sessionSnapshot.js`, `src/sessionValidation.js` | Entrada e tela inicial, Perfis, Modos de exploração, Base comum, Missões |
| Base comum | `src/random.js`, `src/format.js`, `src/dom.js`, `src/assetUrl.js`, `src/escapeHtml.js`, `src/party.js`, `src/meeples.js`, `src/rangeEndActions.js`, `src/controls.js`, `src/controls.css`, `src/screenWake.js` | — |
| Masmorra | `src/extendedExploration*.js`, `src/extendedTacticalMap.js`, `src/dungeonTacticalLayouts.js` | Base comum, Tela do encontro, Encontros e ND, Criaturas e armadilhas, Grade tática |
| Floresta | `src/generator.js`, `src/appState.js`, `src/mapRenderer.js`, `src/tables.js`, `src/forest*.js`, `src/chimeraCombat*.js`, `src/nodeMapLimits.js` | Perfis, Base comum, Janela do nodo, Tela do encontro, Encontros e ND, Criaturas e armadilhas, Grade tática, Missões, Salvamento |
| Janela do nodo | `src/nodeDialog.js`, `src/nodeProgressPresentation.js`, `src/nodeTacticalMap.js` | Perfis, Base comum, Floresta, Tela do encontro, Encontros e ND, Grade tática |
| Tela do encontro | `src/encounterCombatPage.js`, `src/creatureSheet.js`, `src/encounterMissionPanel.js`, `src/encounterTabs.js`, `src/combatLoot*`, `src/encounterCreatureHealth*.js` | Floresta, Encontros e ND, Criaturas e armadilhas, Grade tática, Missões, Base comum |
| Arquipélago | `src/archipelago*.js` | Perfis, Base comum, Janela do nodo, Tela do encontro, Encontros e ND, Criaturas e armadilhas, Grade tática, Ferramentas rápidas |
| Planos | `src/planes/` | Base comum, Missões, Janela do nodo, Tela do encontro, Encontros e ND, Criaturas e armadilhas, Grade tática, Ferramentas rápidas |
| Encontros e ND | `src/encounterResolver.js`, `src/encounterGroups.js`, `src/encounterRerolls.js`, `src/creatureEliteVariant.js`, `src/encounterEcology.js`, `src/encounterGroupComposition.js`, `src/legacyEncounterPreferences.js`, `src/challenge.js`, `src/environment.js`, `src/threatCreationRules.js` | Perfis, Base comum, Floresta, Janela do nodo, Tela do encontro, Criaturas e armadilhas |
| Criaturas e armadilhas | `src/creatureCatalog/`, `src/creatures.js`, `src/creatureLooks.*`, `src/creatureDefenses.js`, `src/creatureReinforcement.js`, `src/damageTypes.js`, `src/generalCreatureAbilities.js`, `src/equipment/`, `src/traps.js` | Base comum, Encontros e ND |
| Encontro avulso | `src/manualEncounterDialog.js`, `src/manualEncounterCatalog.js`, `src/creatureCombobox*.js` | Base comum, Tela do encontro, Encontros e ND, Criaturas e armadilhas |
| Grade tática | `src/tactical*.js`, `src/tactical*.css`, `src/vendor/` | Base comum, Criaturas e armadilhas |
| Missões | `src/missions/` | Perfis, Base comum, Tela do encontro, Arquipélago, Encontros e ND, Criaturas e armadilhas, Grade tática, Ferramentas rápidas |
| Ferramentas rápidas | `src/treasure/`, `src/economy/`, `src/downtime/`, `src/houses/`, `src/praxis/` | Base comum, Perfis |

## Outros documentos

- Requisitos por faixa: [1–10](REQUISITOS_ANDARES_1_A_10.md), [11–20](REQUISITOS_ANDARES_11_A_20.md) e [21–30](REQUISITOS_ANDARES_21_A_30.md).
- Histórico: [`docs/historico/`](docs/historico/).
- `docs/superpowers/` (planos, especificações e processo de trabalho) existe só na cópia local, fora do Git. Os documentos citam esses caminhos sem link.
