# Floresta (andares 11–20) e mapa em nodos

[Índice da arquitetura](../../ARCHITECTURE.md)

## Expedição da floresta (andares 11–20)

1. `main.js` seleciona o perfil e apresenta as ofertas; `src/modes/nodeMapScreen.js` aciona `prepareForestExpedition` e guarda a expedição aberta. [Perfil da floresta](../../src/floorProfiles/forest11to20.js) · [Preparação da expedição](../../src/forestExpedition.js).
2. `forestExpedition.js` prepara do andar inicial ao 20. O gerador cria grafo, ambiente e orçamento antes de o integrador materializar missões em rotas viáveis. O chefe recebe suas cabeças na preparação do andar. A geração atual é a versão 4. [Gerador](../../src/generator.js) · [Ambiente](../../src/forestEnvironment.js) · [Integração de missões](../../src/missions/forestMissionIntegration.js).
3. `appState.js` controla escolha, descoberta, conclusão, descanso e os relógios. O resolvedor prepara a composição ao abrir a rota e ao revelar uma emboscada: `encounterResolver.js` é a entrada, `forestEncounters.js` monta os elites e as escoltas, `encounterGroups.js` os grupos e `encounterRerolls.js` as trocas. A interface apresenta as fichas e o mapa tático com os marcadores de missão. [Estado](../../src/appState.js) · [Resolvedor](../../src/encounterResolver.js) · [Modal](../../src/nodeDialog.js) · [Mapa tático](../../src/nodeTacticalMap.js).
4. `forestBossEncounter.js` define arena e composição fixa. `chimeraCombat.js` define cabeças, fraquezas, dano, atordoamento e recarga. [Arena](../../src/forestBossEncounter.js) · [Mecânica da Quimera](../../src/chimeraCombat.js).
   Desde 20/12/2026 a arena é a toca da Quimera: árvores, mato fechado, troncos, lagoa rasa e o rochedo das ossadas, onde ela começa. O mapa fixo traz a cena pronta, para o rochedo continuar sob a peça. Expedições já salvas mantêm a arena antiga.
5. Ao avançar, o estado do andar fica arquivado na expedição. Autosave e TXT carregam o snapshot dos mapas e o estado da sessão. Consulte o [contrato de persistência da floresta](../../REQUISITOS_ANDARES_11_A_20.md#persistência-e-compatibilidade).

## Geração de mapas em nodos (`generator.js`)

O mapa em nodos é usado pelos andares 11 a 20. Ele é um grafo dirigido acíclico com layout em "taça" (cup layout): os níveis do meio têm mais nós que as extremidades, seguindo uma curva senoidal.

**Funções principais:**

| Função | O que faz |
|---|---|
| `generateMapData(depth, baseDC, profile, floor, rng)` | Orquestrador principal; retorna o array `levels` completo |
| `createCupLevels(depth, profile, rng)` | Cria os níveis com quantidade de nós variável por template de coluna |
| `connectCupLevels(levels, rng)` | Liga nós entre níveis garantindo acessibilidade |
| `addFinalBoss(levels, profile, floor)` | Substitui o último nível por sala de boss se o perfil permitir |
| `convertMergedPathsToUnknown(levels)` | Nós com 3+ entradas viram "desconhecido" |

**Estrutura de um nó:**

```javascript
{
  id, level, column,
  type: "normal" | "elite" | "trap" | "treasure" | "boss" | "camp" | "unknown",
  label, short,           // nome descritivo e abreviação
  x, y,                   // coordenadas SVG calculadas pelo renderer
  links: [targetNode],    // referências diretas aos nós filhos
  skill, dc,              // perícia e DC do teste de descoberta
  investigationMinutes,   // tempo gasto ao explorar
  environment: {
    climate: [...],       // 0-3 variações climáticas
    terrain: { type, features: [...] }
  },
  challenge: {
    encounter, climate, terrain, total  // componentes do ND
  },
  revealedLabel           // nome real de nós "desconhecido"
}
```

**Regras de conexão:**
- Cada nó do nível N se conecta ao nó mais próximo e menos utilizado do nível N+1.
- Todo nó do próximo nível recebe ao menos uma conexão (garantia de acessibilidade).
- 18% de chance de conexão secundária para nós próximos.
- Acampamentos são inseridos conforme `encounterRules.camps`; por padrão, um nodo é convertido a cada 4 níveis, enquanto o perfil 11-20 converte o nível inteiro a cada 4 níveis e permite nodos raros de acampamento fora desses níveis.

## Estado de exploração em nodos (`appState.js`)

Gerencia o que o jogador já viu, tentou e escolheu no modo `node-map`. Toda a lógica de progressão de rota está aqui.

**Estado interno:**

```javascript
{
  attempted: Set<nodeId>,
  completed: Set<nodeId>,
  explored: Set<nodeId>,
  rested: Set<nodeId>,
  chosenByLevel: Map<level, nodeId>,
  elapsedMinutes: number
}
```

**Funções principais:**

| Função | O que faz |
|---|---|
| `setLevels(levels)` | Inicializa o estado a partir do mapa gerado |
| `chooseRoute(node)` | Escolhe a rota e cobra a travessia. Mapas legados podem liberar as saídas nesse momento |
| `completeNode(node)` | Confirma a resolução e libera as saídas de um nodo que exige conclusão |
| `markExplored(node)` | Registra sucesso no teste de descoberta e cobra 15 minutos, que entram no tempo da travessia se a rota for escolhida |
| `markAttempted(node)` | Registra falha na descoberta e cobra 15 minutos |
| `restAtNode(node)` | Registra descanso em acampamento elegível e zera o tempo desde o último descanso |
| `getNodeViewState(node)` | Retorna o estado de visibilidade, escolha, descoberta e conclusão para a interface |
| `getLinkViewState(source, target)` | Retorna estado visual do link (rota/opaco/oculto) |

**Visibilidade de nós** (modo "caminhos desconhecidos"):
- `locked`: nó não atingível pela rota atual — oculto se o modo estiver ativo.
- `active`: nó atingível mas ainda não escolhido.
- `chosen`: nó já selecionado como parte da rota.

## Renderização SVG (`mapRenderer.js`)

Gera e atualiza o mapa diretamente no DOM como SVG.

**Funções principais:**

| Função | O que faz |
|---|---|
| `drawMap(levels, columnColors)` | Renderização inicial: cria todos os elementos SVG |
| `updateDisplay(levels, state)` | Atualiza classes CSS e visibilidade conforme o estado |
| `positionNodes(levels)` | Calcula coordenadas XY de cada nó baseado em grid |

O SVG é responsivo: escala com a largura do viewport. Nós são grupos `<g>` com `<circle>` e `<image>` para o ícone. Links são `<line>` com classes que refletem o estado.

**Classes CSS dinâmicas nos nós:**
- `node--chosen`, `node--explored`, `node--attempted`: estado de progressão
- `node--active`: disponível para seleção
- `node--locked`, `node--hidden`: restrito ou oculto

## Modal de nó (`nodeDialog.js`)

`nodeDialog.js` cuida da janela, do ambiente e das ações da rota. A página de combate, comum a todas as faixas, está em `encounterCombatPage.js`; a ficha da criatura, em `creatureSheet.js`; e o quadro da missão, em `encounterMissionPanel.js`.

Controla o `<dialog>` HTML que aparece ao clicar em um nó ativo.

Renderiza:
- Tipo e nome da sala.
- Perícia e CD do teste de descoberta, com registro explícito de sucesso ou falha.
- ND do encontro (com breakdown: base + clima + terreno).
- Perfil de criatura quando aplicável (tipo predominante, ND da criatura e orientação de ajuste).
- Clima gerado (temperatura, precipitação, vento, névoa).
- Terreno (tipo + características).
- Ações de descoberta, escolha, descanso e conclusão. Na floresta, a modal ocupa a tela inteira, com cabeçalho e rodapé fixos. O rodapé alterna as fichas de ambiente e combate e abre o mapa tático quando disponível. Os botões ficam com Clima e terreno à esquerda, Mapa tático no meio e Criaturas à direita.

## Tabelas de perícias (`tables.js`)

Define pesos de perícias por tipo de sala para o sistema Tormenta20:

| Tipo | Perícias com maior peso |
|---|---|
| Normal | Percepção, Sobrevivência, Conhecimento |
| Elite | Percepção, Sobrevivência, Misticismo |
| Armadilha | Furtividade, Ladinagem, Reflexos |
| Tesouro | Investigação, Misticismo, Percepção |
| Acampamento | Medicina, Sobrevivência |

---
