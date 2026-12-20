# Arquitetura — Mega Dungeon

Guia técnico para desenvolvedores. Descreve estrutura de arquivos, sistemas principais, fluxo de dados e pontos de extensão do projeto.

---

## Estrutura de diretórios

```
Mega Dungeon/
├── src/
│   ├── main.js              # Entrada da aplicação; bindings de UI e orquestração
│   ├── appState.js          # Estado da exploração por mapa em nodos
│   ├── extendedExplorationState.js    # Estado dos andares 1 a 10
│   ├── extendedExplorationRenderer.js # UI dos andares 1 a 10
│   ├── archipelagoState.js             # Estado dos andares 21 a 30
│   ├── archipelagoRenderer.js          # UI do arquipélago
│   ├── generator.js         # Algoritmo de geração procedural do mapa em nodos
│   ├── mapRenderer.js       # Renderização SVG do mapa em nodos
│   ├── nodeDialog.js        # Controlador do modal de detalhes do nó
│   ├── manualEncounterDialog.js # Gerador manual de encontro
│   ├── encounterResolver.js # Composição de encontros e armadilhas
│   ├── nodeTacticalMap.js   # Mapas táticos abertos para nodos 11-20
│   ├── tacticalMapRenderer.js # Renderização compartilhada de mapas táticos
│   ├── tacticalAreas.js     # Geometria e acertos de áreas de efeito na grade
│   ├── tacticalAreaTool.js  # Ferramenta interativa de áreas de efeito na grade
│   ├── tacticalMovement.js  # Alcance de movimento na grade
│   ├── tacticalMoveTool.js  # Ferramenta interativa de mover peças
│   ├── challenge.js         # Cálculo de Nível de Desafio (ND)
│   ├── environment.js       # Geração de clima e terreno
│   ├── tables.js            # Tabelas de perícias e tipos de sala
│   ├── floorRanges.js       # Gerenciamento de perfis de andar
│   ├── floorProfiles/
│   │   ├── index.js         # Re-exporta todos os perfis
│   │   ├── dungeon1to10.js  # Perfil: labirinto, andares 1-10
│   │   ├── dungeon1to10FinalEncounters.js # Encontros finais 1-9 e chefe 10
│   │   ├── forest11to20.js  # Perfil: Floresta, andares 11-20
│   │   └── archipelago21to30.js # Perfil: arquipélago, andares 21-30
│   ├── missions/            # Geração, estado, integração e UI de missões
│   ├── creatureCatalog/     # Fichas de criaturas por tipo e fonte
│   ├── equipment/           # Variações e dados de equipamento
│   ├── random.js            # RNG com seed (cyrb128 + sfc32)
│   ├── sessionCode.js       # Codificação/decodificação de sessão
│   ├── format.js            # Formatação de tempo decorrido
│   └── styles.css           # Estilos globais com variáveis CSS para temas
├── public/
│   ├── assets/icons/        # Ícones de tipos de sala e UI
│   ├── manifest.webmanifest # Manifesto PWA
│   └── sw.js                # Service Worker para suporte offline
├── index.html               # Ponto de entrada HTML
└── package.json             # Scripts e dependências de desenvolvimento (Vite e Playwright)
```

---

## Stack tecnológica

| Camada | Tecnologia |
|---|---|
| Frontend | JavaScript vanilla com ES Modules |
| Build | Vite 6 |
| Estilo | CSS puro com variáveis CSS para temas dinâmicos |
| Renderização de mapa | SVG gerado dinamicamente via DOM |
| Persistência | Código de sessão Base64-URL (sem backend, sem localStorage) |
| PWA | Service Worker + Web Manifest |

Não há frameworks de UI (sem React, Vue, etc.). Toda a lógica é modular via ES Modules.

---

## Fluxo geral da aplicação

```
Usuário configura parâmetros
        │
        ▼
main.js → seleciona perfil
        │
        ├── mode: extended-exploration
        │       ├── extendedExplorationState.js    → inicializa andar, sucessos, falhas e log
        │       └── extendedExplorationRenderer.js → renderiza painel, cenas e mapas táticos
        │
        ├── mode: node-map
        │       ├── generator.js    → gera estrutura de nós e links
        │       ├── appState.js     → inicializa rota, visibilidade e tempo
        │       └── mapRenderer.js  → renderiza SVG na tela
        │
        └── mode: archipelago
                ├── archipelagoState.js    → controla viagem e progresso
                └── archipelagoRenderer.js → renderiza ilhas e ações
```

Os andares 1 a 10 usam o modo `extended-exploration`: o labirinto é abstrato, o progresso é medido por sucessos/falhas, e cenas táticas surgem dinamicamente a partir de falhas d100, encontros finais e sala de chefe.

Os andares 11 a 20 usam o modo `node-map`. O grafo representa as rotas da região e o mapa tático representa a cena de um nodo. O escopo da faixa está fechado. A documentação específica reúne regras, dados persistidos, arquivos responsáveis e verificações de regressão. [Requisitos dos andares 11–20](REQUISITOS_ANDARES_11_A_20.md).

Os andares 21 a 30 usam o modo `archipelago`: a base funcional de navegação, persistência e progresso fica em `archipelagoState.js`, enquanto `archipelagoRenderer.js` controla sua apresentação. Conteúdo definitivo, mapas táticos e parte da revisão visual dessa faixa continuam evoluindo separadamente.

O módulo `missions/` é transversal aos perfis. Ele gera ofertas para a faixa ativa, preserva as missões escolhidas no código de sessão e usa adaptadores para integrá-las ao modo atual sem fazer o gerador conhecer diretamente cada estrutura de exploração.

---

## Sistemas principais

### Expedição da floresta (andares 11–20)

1. `main.js` seleciona o perfil, apresenta as ofertas e aciona `prepareForestExpedition`. [Perfil da floresta](src/floorProfiles/forest11to20.js) · [Preparação da expedição](src/forestExpedition.js).
2. `forestExpedition.js` prepara do andar inicial ao 20. O gerador cria grafo, ambiente e orçamento antes de o integrador materializar missões em rotas viáveis. O chefe recebe suas cabeças na preparação do andar. A geração atual é a versão 4. [Gerador](src/generator.js) · [Ambiente](src/forestEnvironment.js) · [Integração de missões](src/missions/forestMissionIntegration.js).
3. `appState.js` controla escolha, descoberta, conclusão, descanso e os relógios. O resolvedor prepara a composição ao abrir a rota e ao revelar uma emboscada. A interface apresenta as fichas e o mapa tático com os marcadores de missão. [Estado](src/appState.js) · [Resolvedor](src/encounterResolver.js) · [Modal](src/nodeDialog.js) · [Mapa tático](src/nodeTacticalMap.js).
4. `forestBossEncounter.js` define arena e composição fixa. `chimeraCombat.js` define cabeças, fraquezas, dano, atordoamento e recarga. [Arena](src/forestBossEncounter.js) · [Mecânica da Quimera](src/chimeraCombat.js).
   Desde 20/12/2026 a arena é a toca da Quimera: árvores, mato fechado, troncos, lagoa rasa e o rochedo das ossadas, onde ela começa. O mapa fixo traz a cena pronta, para o rochedo continuar sob a peça. Expedições já salvas mantêm a arena antiga.
5. Ao avançar, o estado do andar fica arquivado na expedição. Autosave e TXT carregam o snapshot dos mapas e o estado da sessão. Consulte o [contrato de persistência da floresta](REQUISITOS_ANDARES_11_A_20.md#persistência-e-compatibilidade).

### 1. Geração de mapas em nodos (`generator.js`)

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

---

### 2. Estado de exploração em nodos (`appState.js`)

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

---

### 3. Exploração estendida (`extendedExplorationState.js`, `extendedExplorationRenderer.js`)

Controla o fluxo dos andares 1 a 10. Em vez de exibir um grafo pré-gerado, cada andar funciona como um teste estendido: o grupo escolhe ações de perícia, o mestre informa o resultado, sucessos aproximam a saída e falhas geram consequências pela tabela d100.

**Estado principal:**

```javascript
{
  floor,
  successes,
  failures,
  usedApproachIds,
  log,
  currentScene,
  finalEncounter,
  pendingEffects,
  status
}
```

**Características do fluxo:**
- Ações são independentes no formato `Perícia: Ação`; depois de usadas no andar, ficam bloqueadas até mudança/reset do andar.
- A CD vem da regra do andar, com modificadores de ação e efeitos pendentes.
- Falhas geram eventos d100: encontro, obstáculo, tesouro, anomalia, presságio ou vantagem.
- Presságios, vantagens, eventos e anomalias podem alterar sucessos/falhas, criar modificadores de próximo teste ou alterar posicionamento na próxima cena.
- Cenas relevantes podem abrir modal com ficha de encontro, mapa tático, legenda e ações de resolução.
- Ao completar sucessos dos andares 1 a 9, o app sorteia encontro final do tier. O andar 10 usa a sala fixa da Aranha Matriarca.
- Após resolver a Matriarca, a etapa 1-10 entra em estado `completed`.

### 4. Renderização SVG (`mapRenderer.js`)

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

---

### 5. Modal de nó (`nodeDialog.js`)

Controla o `<dialog>` HTML que aparece ao clicar em um nó ativo.

Renderiza:
- Tipo e nome da sala.
- Perícia e CD do teste de descoberta, com registro explícito de sucesso ou falha.
- ND do encontro (com breakdown: base + clima + terreno).
- Perfil de criatura quando aplicável (tipo predominante, ND da criatura e orientação de ajuste).
- Clima gerado (temperatura, precipitação, vento, névoa).
- Terreno (tipo + características).
- Ações de descoberta, escolha, descanso e conclusão. Na floresta, a modal ocupa a tela inteira, com cabeçalho e rodapé fixos. O rodapé alterna as fichas de ambiente e combate e abre o mapa tático quando disponível. Os botões ficam com Clima e terreno à esquerda, Mapa tático no meio e Criaturas à direita.

---

### 6. Nível de Desafio (`challenge.js`)

Calcula o ND de cada nó combinando três componentes:

```
ND total = ND base do encontro + modificador de clima + modificador de terreno
```

- **ND base**: definido por faixa de andar e tipo de sala no perfil (ex: andares 11-12, sala normal → ND 1).
- **Clima e terreno**: adicionam ND conforme tabelas de peso no perfil. Múltiplas características se somam.
- Resultado clampado entre 0.25 e 8 (configurável por perfil).

---

### 7. Criaturas (`creatures.js`)

Define os tipos gerais de criatura de Tormenta20 e atribui um perfil de criatura a nós que representam encontro.

Tipos cadastrados:
- Animais
- Construtos
- Espíritos
- Humanoides
- Monstros
- Mortos-vivos

A seleção usa pesos por terreno definidos em `creatureRules.typeWeightsByTerrain` no perfil de andar. Assim, um perfil florestal pode favorecer Animais e Monstros em Floresta/Pântano, enquanto Colinas e Planície aberta podem aumentar Humanoides.

O ND da criatura inicial vem de `creatureRules.challengeSource`:
- `creatures`: usa o orçamento restante para criaturas depois de reservar ND para armadilhas.
- `encounter`: usa apenas o ND base do tipo de sala.
- `total`: usa o ND total do encontro, incluindo clima e terreno.

O app separa o ND em camadas: `challenge.encounter` é o orçamento base do encontro; `challenge.trap` consome parte desse orçamento; `challenge.creatures` é o orçamento restante para criatura ou grupo; `challenge.climate` e `challenge.terrain` são modificadores externos. Assim, o total segue a regra `total = encounter + climate + terrain`, enquanto a composição interna segue `encounter = creatures + trap` quando uma armadilha incidental existe.

O diretório `creatureCatalog/` armazena fichas de criaturas específicas por tipo (`animals.js`, `constructs.js`, `humanoids.js`, `monsters.js`, `spirits.js`, `undead.js`) e as 181 fichas do Bestiário de Arton em `bestiary.js`. Cada ficha é um objeto exportado com identidade, ND, sentidos, estatísticas, ações, habilidades, perícias, equipamento e tesouro. O índice `creatureCatalog/index.js` agrega as 755 fichas e expõe buscas por id, tipo, ND e papel de ameaça.

Além do tipo da criatura, o catálogo enriquece cada ficha com papel de ameaça (`role`): `solo`, `minion`/`lacaio` ou `special`/`especial`. Esse campo representa o ícone mecânico da ficha, não a espécie ou origem da criatura. Quando o papel não está explícito no cadastro, `inferThreatRole` compara PV, Defesa, ataque e quantidade de habilidades com as tabelas de criação de ameaças e marca o resultado com `roleSource: "inferred"` e `roleConfidence`; fichas cadastradas com papel explícito usam `roleSource: "explicit"`.

As referências vêm do campo `source` das fichas e do mapeamento por ID em `creatureCatalog/sources.js`. O índice reúne as referências aplicáveis em `sources`. As referências auditadas identificam livro, edição e página impressa e do PDF integral, com o intervalo quando a ficha ocupa mais de uma página.

As versões homônimas cadastradas têm IDs próprios. A variante aponta para o ID padrão em `variantOf`. O seletor manual e a lista de combate mostram o livro, e o sorteio usa a ficha padrão da família ou a preferência em `creatureRules.preferredCreatureIdsByFamily`. Saves e encontros fixos continuam a resolver pelo ID gravado. [Especificação e progresso da auditoria](docs/superpowers/specs/2026-11-18-auditoria-catalogo-criaturas-design.md)

**Ecologia das criaturas.** `creatureCatalog/ecologyVocabulary.js` define o vocabulário das etiquetas: terrenos, lugares, condições, `group` (comportamento de grupo), `rarity` (raridade) e `manualOnly` (só aparece por escolha manual). `creatureCatalog/ecology.js` é **gerado**, não editado à mão: tem 574 entradas, uma por ficha, todas com `reviewed: false`. Uma criatura sem entrada recebe o padrão neutro. As etiquetas são **preferências (pesos)**, não filtros exclusivos: uma criatura etiquetada só com Pântano ainda pode aparecer em outros terrenos, com menos chance. Terreno vazio significa qualquer lugar. O perfil da Floresta (11–20) aplica as etiquetas no sorteio, na rerrolagem e nas emboscadas. O Arquipélago (21–30) declara contextos para suas ilhas e para o mar aberto. Nas quatro ilhas iniciais e na Ilha Vulcânica, os setores restringem o catálogo a criaturas temáticas. A ecologia aplica pesos dentro desse conjunto no sorteio e na rerrolagem. Os andares 1–10 mantêm a curadoria por andar e o sorteio anterior. [Design da ecologia e dos encontros](docs/superpowers/specs/2026-11-21-ecologia-e-encontros-design.md)

`encounterEcology.js` multiplica o peso do candidato por 3 quando o terreno coincide, por 2 quando o lugar coincide e por 2 quando a condição coincide. Cada categoria com etiquetas que divergem do contexto vale 0,75. Categoria ausente ou vazia vale 1. Comum, incomum e rara valem 1, 0,65 e 0,25. O perfil ajusta tipo e subtipo, e o tipo solicitado e o subtipo do líder têm peso 2 quando coincidem. Na comparação entre tamanhos viáveis de grupo, a quantidade preferida vale 4. Cada ficha de enxame já representa um grupo. O ajuste para o ND alvo usa o cálculo de combate existente. Os pesos e o plano estão registrados na [fase 2](docs/superpowers/plans/2026-11-22-ecologia-fase-2-gerador.md).

Em **Configurações → Livros nos sorteios de criaturas**, a seleção vale para futuros sorteios e rerrolagens dos perfis ecológicos e é salva com a sessão. Sessões anteriores começam com todos os livros habilitados. O gerador exclui as fichas só manuais e as de livros desabilitados antes de escolher a variante de cada família. Fichas com mais de uma fonte seguem elegíveis enquanto pelo menos um de seus livros estiver habilitado. Fichas escolhidas explicitamente pelo mestre e composições curadas continuam disponíveis.

O diálogo **Encontro** usa `manualEncounterCatalog.js` para combinar busca por nome e filtros de terreno, lugar, condição, tipo, ND da ficha, papel e livro. A busca vale para o catálogo inteiro, incluindo variantes e fichas só manuais. O sorteio pelo orçamento seleciona dentro do resultado elegível dos filtros. Com uma ficha escolhida, o mestre pode montar uma criatura solitária, um grupo da mesma ficha ou uma ficha coletiva de enxame. O ND da composição usa o cálculo de combate existente. O atalho da tela inicial mantém a paleta bronze. [Plano da fase 3](docs/superpowers/plans/2026-11-22-ecologia-fase-3-encontro-manual.md)
O campo **Criatura** (`creatureCombobox.js` + `creatureComboboxModel.js`) unifica busca e escolha em um único combobox acessível com ordenação por ND, destaque da busca e aviso dinâmico abaixo do campo.

O fluxo de etiquetagem é: `npm run ecology:draft` (rascunho a partir das fichas) → `npm run ecology:batches -- split` (lotes) → conferência com o livro por lote (com `tools/pdf`, citação e página do PDF, e um revisor por amostragem em cada lote) → `ecology:batches -- merge` → `ecology:batches -- review` (gera `revisao.csv` e `vocabulario.csv` em `recursos/ecologia/`, já aplicando as regras do PO abaixo automaticamente, e recusa sobrescrever uma `revisao.csv` existente sem `--force`; o LEIA-ME da pasta é escrito à mão, não gerado) → `ecology:apply -- <csv>` (grava `ecology.js`). `npm run test:ecology` roda os testes dessa parte. Regras do PO (aplicadas pelo `review`): dragões sem terreno citado no livro recebem todos os terrenos abertos (todos, menos Subterrâneo); mortos-vivos sem terreno citado recebem Pântano, Catacumbas/necrópole e Miasma; avatares e aspectos de deuses, de qualquer livro, são só manuais (o Aspecto de Aharadak, de Ameaças de Arton, entrou por essa regra). A planilha CSV ficou difícil para o PO ler; a próxima revisão deve usar um formato visual, com um cartão por criatura. O cadastro de um livro novo (por exemplo o Bestiário de Arton, com cerca de 200 criaturas) deve trazer as etiquetas pelo mesmo fluxo.

O perfil da floresta usa `creatureRules.bossCreatureId: "quimera"` para selecionar a Quimera de Ameaças de Arton no andar 20.

`damageTypes.js` centraliza os tipos de dano (`acid`, `slashing`, `electricity`, `essence`, `fire`, `cold`, `bludgeoning`, `light`, `piercing`, `psychic`, `darkness`) com rótulos em português, aliases e categorias. Esse catálogo é usado como referência comum por ameaças, armadilhas, perigos ambientais e habilidades.

`generalCreatureAbilities.js` centraliza habilidades gerais de ameaças vindas do PDF textual de habilidades gerais, como Agarrar Aprimorado, Bando, Enxame, Evasão, Magias, Redução de Dano, Vulnerabilidade e sentidos especiais. Cada registro é um resumo estruturado com categoria, parâmetros esperados e fonte por página, para servir como base de seleção e composição em variantes de criaturas.

`traps.js` centraliza o catálogo de armadilhas do Livro Básico e de Ameaças de Arton e as regras de atribuição aos nodos. Nodos do tipo `trap` ou desconhecidos revelados como Armadilha recebem armadilha principal; encontros normais, elites e boss podem receber armadilha incidental conforme `trapRules.incidentalChanceByRoomType`. Armadilhas incidentais não aumentam `challenge.total`; elas consomem parte de `challenge.encounter` e reduzem `challenge.creatures`. Armadilhas principais definem o ND base efetivo do encontro antes da soma de clima e terreno.

`nodeTacticalMap.js` gera mapas táticos 20x14 para encontros resolvidos dos andares 11 a 20. O mapa é aberto, sem paredes por padrão, e deriva água, cobertura, terreno difícil, elevação, visibilidade e zonas de risco de `node.environment`, `node.trap` e `node.resolvedEncounter`. `tacticalMapRenderer.js` compartilha a grade, legenda e modal fullscreen entre esses mapas e a exploração estendida.

### 8. Criação e Modificação de Ameaças (`threatCreationRules.js`)

Modela as regras do PDF de criação e modificação de ameaças como dados e helpers puros. O módulo contém:
- Funções narrativas sugeridas (`combatant`, `caster`, `trickster`, `henchman`, `boss`) e seus papéis prováveis.
- Papéis mecânicos (`solo`, `minion`/`lacaio`, `special`/`especial`) com metadados de ícone, descrição e uso em encontro.
- Patamares de ND e recomendação de quantidade de habilidades por patamar.
- Tabela de deslocamentos por forma corporal/tipo de movimento.
- Parâmetros de combate por papel e ND: ataque, dano médio, Defesa, resistências forte/média/fraca, PV e CD de habilidade.
- Helpers para criar uma ficha-base, aplicar ajustes de estatística por ND, planejar modificação de uma criatura existente e criar um template de bando.

O módulo não altera o mapa nem escolhe monstros automaticamente; ele fornece a camada de regras para criação de encontros e variantes quando outro módulo precisar compor ameaças.

---

### 9. Ambiente (`environment.js`)

Gera clima e terreno proceduralmente para cada nó.

**Clima** — seleciona 0-3 variações de:
- Temperatura (frio intenso, quente, abafado...)
- Precipitação (chuva leve, tempestade, neve...)
- Vento (rajadas, vendaval...)
- Névoa (névoa leve, espessa...)

Regras de incompatibilidade: vento forte cancela névoa.

**Terreno** — seleciona tipo primário (floresta, pântano, aquático, colinas, planícies) e 1-3 características únicas (ex: vegetação densa, terreno movediço, penhascos).

Pesos de seleção são definidos por `environmentRules` no perfil do andar.

---

### 10. Perfis de andar (`floorProfiles/`)

Cada arquivo de perfil define o comportamento completo de uma faixa de andares. É o principal ponto de extensão do projeto.

Perfis atuais:
- `dungeon1to10.js`: andares 1 a 10, modo `extended-exploration`, regras de progresso, ações por andar, tabelas d100, efeitos mecânicos, tema e encontros finais.
- `forest11to20.js`: andares 11 a 20, modo `node-map`, regras de grafo, ambiente, criaturas, armadilhas e boss do andar 20.
- `archipelago21to30.js`: andares 21 a 30, modo `archipelago`, regras de viagem, ilhas, progresso e estado persistente da faixa.

**Estrutura de um perfil:**

```javascript
{
  id: "forest-11-20",
  label: "Floresta (11-20)",
  mode: "node-map",
  floors: [11, 12, 13, 14, 15, 16, 17, 18, 19, 20],

  encounterRules: {
    roomWeights: { normal, elite, trap, treasure },  // pesos para tipo de sala
    timeMultiplier,           // multiplicador de tempo de exploração
    bossCondition(floor),     // retorna true se deve gerar boss
  },

  challengeRules: {
    floorBands: [             // faixas de 2 andares com ND por tipo
      { floors: [11, 12], normal: 1, elite: 3, trap: 1, treasure: 1 },
      ...
    ],
    climateWeights: [...],    // peso de cada variação climática no ND
    terrainWeights: [...],    // peso de cada terreno no ND
    maxCR: 8,
  },

  theme: {                    // variáveis CSS injetadas dinamicamente
    "--color-page-bg": "#1a1a2e",
    "--color-column-1": "#4a9eff",
    // ...12 variáveis de cor + 7 cores de colunas
  },

  environmentRules: {         // pesos de geração de ambiente
    climate: { temperature, precipitation, wind, fog },
    terrain: { types, features },
  },
}
```

Para adicionar um novo perfil:
1. Criar `src/floorProfiles/meuPerfil.js` seguindo a estrutura acima.
2. Exportá-lo em `src/floorProfiles/index.js`.
3. Ele aparece automaticamente no seletor de faixa de andares.

---

### 11. RNG com seed (`random.js`)

Usa os algoritmos **cyrb128** (hash de string para 4 inteiros de 32 bits) e **sfc32** (gerador de números pseudoaleatórios).

```javascript
const seed = cyrb128("ABC123XY");   // hash da string de seed
const rng = sfc32(...seed);          // função rng() → float [0, 1)
```

Toda geração de mapa usa um único `rng` derivado do seed. O mesmo seed + mesmos parâmetros produz o mesmo mapa.

**Funções utilitárias:**

| Função | O que faz |
|---|---|
| `generateSeed(length)` | Gera string aleatória (ex: "ABC123XY") para novos mapas |
| `weightedRandom(items, rng)` | Seleciona item de array com base em campo `weight` |
| `shuffle(array, rng)` | Embaralha array in-place com Fisher-Yates |

---

### 12. Código de sessão (`sessionCode.js`)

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

O exemplo acima ilustra o envelope legado da floresta. O envelope atual acrescenta `missions`, `forestExpedition` e campos de conclusão, relógio total e encontros resolvidos no estado. `forestExpedition.js` restaura os mapas gravados e religa os nodos por ID. Códigos legados sem snapshot continuam regenerando o mapa pela seed. Autosave e TXT preservam o mesmo estado lógico, com ajustes temporários de PV e unidades excluídos. [Contrato de sessão dos andares 11–20](REQUISITOS_ANDARES_11_A_20.md#persistência-e-compatibilidade).

Para os andares 1 a 10, o payload salva `extendedState`, incluindo andar atual, sucessos, falhas, ações usadas, efeitos pendentes, cenas e log recente.

---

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

## Tela inicial, modais e rodapé

Design: [docs/superpowers/specs/2026-11-21-tela-inicial-e-modais-design.md](docs/superpowers/specs/2026-11-21-tela-inicial-e-modais-design.md). Plano: [docs/superpowers/plans/2026-11-21-tela-inicial-e-modais.md](docs/superpowers/plans/2026-11-21-tela-inicial-e-modais.md).

**Já entregue (tarefas 1 a 6 do plano):**

- **Tela inicial.**
  - Leva o título “Mega Dungeon de Práxis” e o subtítulo “Gerador de aventuras para Tormenta20”.
  - **Continuar expedição** só aparece com uma expedição salva e mostra a faixa e o andar.
  - **Nova expedição** usa três cartões de faixa (`button.range-card[data-range]`, com `aria-pressed`), montados a partir de `card: { icon, iconColor, name, tagline }` nos perfis. A máscara de `icon` aparece em cor neutra e assume `iconColor` na seleção. Em `?planos=1`, o quarto cartão usa os seis símbolos de `src/planes/planeSymbols.js`. Ao selecioná-lo, as cores de `PLANE_DOORS` pintam os símbolos e formam o gradiente do cartão e do botão **Iniciar**.
  - **Caminhos desconhecidos** virou um interruptor e só aparece nas faixas em mapa de nodos.
  - **Importar arquivo de sessão** fica no rodapé da tela. O campo de colar o código de sessão foi removido, e o `.txt` cobre a recuperação.
  - **Ferramentas rápidas:** **Rolar tesouros** e **Encontro avulso** abrem por cima da tela inicial sem entrar numa faixa. Ao fechar, o foco volta ao botão. Elas não mexem no salvamento automático nem na faixa ativa. O encontro avulso usa `openStandalone(profile)` em `manualEncounterDialog.js`, com o perfil do cartão escolhido e sem missões.
  - **Cidade de Práxis:** terceira ferramenta rápida, com guia da cidade (mapa, áreas, serviços, rumores). Os dados ficam em `src/praxis/praxisCity.js` e a modal em `src/praxis/praxisDialog.js`, carregada por import dinâmico.
  - **Confirmação de substituição:** com uma expedição salva, “Iniciar” e “Importar arquivo de sessão” pedem confirmação: “A expedição em andamento (<Faixa>, Andar N) será substituída. Continuar?”. Cancelar não muda nada.
- **Modais em tela cheia.** Missões (seleção e acompanhamento), Encontro manual e a ilha do arquipélago seguem o padrão de Nodo e Tesouros: `100vw × 100vh`, sem cantos e com o conteúdo no topo, limitado a cerca de 1100 px.
- **Rodapé de ferramentas.**
  - `.floating-tools` agora é um rodapé fixo, com fundo e borda próprios, e a página reserva o espaço dele (`--toolbar-height`).
  - Os botões mostram o nome: Recarregar, Encontro, Missões e Tesouros. Abaixo de 640 px, só os ícones aparecem.
  - O tempo de exploração fica à direita. Na faixa 11–20, com o tempo total visível, os rótulos encurtam para “Desde descanso” e “Total”.
- **QA.** `npm run qa:home` testa a tela inicial e `npm run qa:layout` testa o rodapé e as modais. Os roteiros escolhem a faixa pelos cartões e carregam sessões pelo arquivo (`#sessionFile`).
- **Fim de faixa.**
  - Ao fim de cada faixa, o bloco de conclusão oferece **Avançar para <próxima faixa>** (`getNextFloorRange`), que inicia a próxima faixa pela seleção de missões, sem confirmação de substituição, ou **Encerrar expedição**.
  - **Encerrar expedição** chama `clearAutosave`, zera `savedExpedition`, esconde o Continuar e volta à tela inicial.
  - A faixa 21–30 mostra só Encerrar.
  - Os botões ficam em `src/rangeEndActions.js`.
  - QA: `npm run qa:range-end` e `npm run test:ranges`.
- **"Sobre o app".** `#aboutButton` fica à esquerda do rodapé da tela inicial e abre `#aboutDialog` em tela cheia, com a paleta da tela inicial. O texto foi aprovado no spec.
- **Créditos.** Os ícones de terceiros e suas licenças estão em `CREDITOS.md`.

**Ponto de recomeço.** O plano de tela inicial, modais e rodapé está concluído, com a revisão final do branch (`1c04d27..`) e uma rodada de correções. As correções foram:
- uma Masmorra nova volta a começar depois de “Encerrar expedição”, com o estado estendido reiniciado em `startNewExpedition`;
- Esc não fecha mais a tela inicial (`cancel` e `keydown` barrados), o que impedia sobrescrever a expedição salva sem aviso;
- `autosaveActive` fica desligado durante o Avançar;
- `#rangeConfirm` e `#importSessionFile` ficam desabilitados até a leitura do salvamento;
- o `aria-label` do contador é limpo fora da floresta;
- o rodapé de ferramentas, a pedido do PO, deixou de sobrar espaço: o `body` virou uma coluna de altura `100dvh` e o `main` ocupa todo o espaço entre o cabeçalho e o rodapé, sem o antigo `calc(100vh - 98px …)`. A faixa do rodapé é transparente e sem borda, e só os botões e o contador têm fundo. O `qa:layout` confere que não há espaço vazio entre o andar e o rodapé. Os botões e o contador também ficaram sem fundo, só com o contorno, que foi a versão A escolhida pelo PO;
- o Tesouros e o Encontro avulso abertos pela tela inicial recebem a classe `is-home-tool` e usam a paleta bronze. Abertos de dentro de uma expedição, mantêm o tema da faixa;
- **cristais na aba Gerar tesouros** ([docs/superpowers/specs/2026-11-21-cristais-design.md](docs/superpowers/specs/2026-11-21-cristais-design.md)):
  - a origem **Cristais** tem ND, Cor (Azul por padrão; Verde vale 5× e Irregular 10×, marcado como estimativa) e Quantidade, e convive com as outras linhas do lote;
  - o bloco de cristais fica logo abaixo de Dinheiro, com **Total em cristais**, e o valor total passa a somar os cristais;
  - **Dividir entre jogadores?**, de 1 a 10, mostra **Por jogador**, com o valor arredondado para baixo e o resto informado;
  - a tabela de `src/economy/crystalValues.js` vai agora até o ND 20. Isso também corrige as recompensas de missão acima do ND 10, que antes ficavam zeradas no ND 11.

### Retomada da ecologia

A fase 1 etiquetou as 574 fichas do catálogo original. A fase 2 integrou a ecologia aos sorteios da Floresta e adicionou a seleção de livros por sessão. O Arquipélago tem contextos configurados para ilhas, costa e mar aberto. Os setores das quatro ilhas iniciais e da Ilha Vulcânica usam listas temáticas, os contextos ecológicos e os livros habilitados para sortear criaturas.

A fase 3 entregou a busca, os filtros de catálogo e a composição manual de encontros. Foram verificados o build, os testes de ecologia, os andares 1–30 e as missões, além da QA no Chrome na tela inicial e na Floresta. [Plano do encontro manual](docs/superpowers/plans/2026-11-22-ecologia-fase-3-encontro-manual.md)

**Fase 4 — Bestiário de Arton.** As 181 entradas do apêndice «Criaturas por ND» (p. 188 do PDF) foram cruzadas com o catálogo anterior. As fichas publicadas de criaturas transformadas, como a Mantícora Zumbi e os Condenados da Legio Precita, têm estatísticas próprias e foram cadastradas com IDs próprios. Quando o apêndice e o bloco divergiam, foi usado o bloco, incluindo o ND 8 do Ancião das Rochas. Os papéis vêm dos ícones impressos e as fontes registram a página impressa e o intervalo no PDF. As etiquetas foram cadastradas com `reviewed: false` e os cartões locais para revisão estão em `tmp/ecologia/bestiario/cartoes.html`. [Design da ecologia](docs/superpowers/specs/2026-11-21-ecologia-e-encontros-design.md)

### Retomada do Arquipélago

Os 22 temas de ilha e a Ilha dos Dinossauros cobrem o fluxo do desembarque ao fragmento. Cada tema com setores próprios tem um arquivo `src/archipelago<Tema>.js` com setores, terreno e guardiões, e as plantas por combate ficam em `src/archipelago<Tema>Layouts.js` quando a ilha está no formato novo. `archipelagoPilot.js` monta as cenas e os guardiões, `archipelagoCreatureRules.js` define os grupos disponíveis por ilha e `archipelagoTacticalMap.js` fornece o terreno e os marcos de cada setor e Centro. `archipelagoGuardianPenalties.js` define as vantagens de setor e as restrições por ficha do guardião. `archipelagoState.js` registra os resultados, a reabertura, as rerrolagens e o confronto do Centro. `archipelagoRenderer.js` apresenta as zonas e as fichas em modais de tela inteira. [Estado, decisões e próximos passos](REQUISITOS_ANDARES_21_A_30.md#retomada-do-arquipélago)

A faixa está completa desde 29/11/2026: as três fileiras de ilhas, a Ilha dos Dinossauros com o Rei Tirano e a revisão dos guardiões exclusivos (`scripts/guardioesExclusivos.test.mjs`). O próximo passo é a validação da campanha em mesa.

As missões por ilha ficam em `src/missions/`. `archipelagoMissionThemes.js` tem o pacote de cada tema ativo: listas de alvos, uma missão em destaque e os marcadores do mapa. `archipelagoMissionEncounter.js` monta o encontro da caçada, com o alvo marcado e os acompanhantes do elenco da ilha, ou da origem do alvo quando ele está fora do lugar. `missionDestinationLabel.js` mostra "Ilha N" quando Caminhos desconhecidos está ativo. O mapa tático usa `getIslandThemeTerrain` de `archipelagoPilot.js`, e o rodapé da ficha em `archipelagoRenderer.js` mostra o acesso à missão. A CD da missão vem de `getAbilityDcForChallenge` em `threatCreationRules.js`, que lê a CD de efeito da tabela de solos para o ND do encontro mais 1. [Missões por ilha](docs/superpowers/specs/2026-11-23-missoes-por-ilha-design.md)

O descanso após uma exploração pode abrir uma emboscada no convés. `archipelagoBoatAmbush.js` define a chance de 15% mais 5 pontos percentuais por fragmento, o ND por faixa, as composições e o mapa da liburna. `archipelagoState.js` salva o número da noite e o combate em andamento e só libera o próximo dia quando o mestre conclui a emboscada. O mapa tático coloca os atacantes aquáticos na água e os outros no convés.

O botão de descanso usa `public/assets/icons/archipelago-boat.svg`. Na pirâmide, `index.html` define o filtro que transforma o brilho das artes com preenchimento em transparência. `src/styles.css` aplica o filtro aos temas que precisam dele e ao ícone de ilha desconhecida. O estado de conclusão usa a mesma cor verde para todos os temas.

### Grade tática compartilhada

Os mapas existentes dos andares 1 a 30 usam o renderizador compartilhado, incluindo setores, arenas, liburna e missões. `tacticalScene.js` reúne terreno, efeitos locais, marcadores, peças e clima. Os geradores preservam os layouts de cada contexto, e a adaptação dos mapas legados preserva as posições iniciais disponíveis. O atlas de pixel art faz parte do build e do cache offline. [Design](docs/superpowers/specs/2026-11-23-grade-tatica-design.md) · [Plano e critérios de validação](docs/superpowers/plans/2026-11-23-grade-tatica.md)

- **Terreno e ficha.** Elementos táticos localizados aparecem no mapa e na legenda. Efeitos globais ficam no cabeçalho. Em cenas de submersão global, a base é de água profunda, com elementos do ambiente por cima. O atlas distingue água rasa, água profunda e correnteza, além de penhasco, fosso, abismo, paredão, gelo, rio congelado, dunas, seixos e inclinações.
- **Peças e sessão.** Os jogadores na mesa são escolhidos em `src/party.js` (`readParty`, `TABLE_IDS`) e `src/partyPicker.js`, e desenhados nos mapas táticos como bonecos SVG via `src/tacticalPieceArt.js` e `createMeepleSvg` (`src/planes/meeples.js`). Cada boneco guarda seu próprio lugar em `tacticalEncounterSession.js` (quem sai libera o lugar, sem deslocar os demais). Os inimigos usam silhuetas SVG por tipo de criatura e os chefes dos Planos e a Quimera usam emblemas octagonais próprios definidos em `src/tacticalEnemyArt.js` (com sigla sobreposta no mapa, sem letras na legenda, e campo `art` preservado no link dos jogadores via `tacticalShare.js`), respeitando seu porte; peças temporárias e tipos sem arte seguem em tokens redondos. O mestre pode mover peças por mouse, toque ou teclado, acrescentar invocações dos dois lados e remover qualquer peça. O rodapé do painel de ambiente reúne a peça selecionada e os botões de inclusão e remoção. As alterações do tabuleiro ficam em memória até a troca de encontro e ficam fora do arquivo de sessão.
- **Deslocamento.** A posição de partida fica marcada com um X vermelho durante o arraste. O contador soma os trechos enquanto a peça estiver selecionada. A contagem considera diagonais, terreno difícil, quadrados de inimigos e saída de trincheira. Água rasa e lava rasa contam como terreno difícil para todas as peças. Colossais ocupam 6×6. Natação, voo e regras que dependem da direção da inclinação ficam a cargo do mestre.
- **Áreas de efeito.** Implementado em `src/tacticalAreas.js` e `src/tacticalAreaTool.js`, com cone, linha, círculo e quadrado conforme os modelos do Livro Básico (p. 225) e a emanação, que nasce na peça e anda com ela. Paredes não cortam o cálculo das áreas, que vivem na memória da cena (junto às peças em `tacticalEncounterSession.js`) e ficam fora da exportação para jogadores.
- **Painel recolhível.** Em mapas com ambiente em tela cheia, inclusive os dos jogadores, o botão de `tacticalMapRenderer.js` recolhe o painel e a legenda para ampliar a grade. A preferência vale até recarregar o app. Com o painel recolhido, a seleção e o deslocamento aparecem no título, e as áreas fixadas continuam visíveis sem receber toques. O botão fica desabilitado enquanto o cartão de área estiver aberto.
- **Dano em grupo na coluna dos inimigos.** Implementado em `src/creatureDefenses.js`, `src/encounterCreatureHealth.js`, `src/encounterCreatureHealthView.js` e `src/nodeDialog.js` (`createEncounterList`), com rótulos compartilhados por `getEncounterUnitLabels` em `src/tacticalEncounterSession.js`. A conta segue a ordem do Livro Básico (p. 226): metade (teste de resistência), multiplicações (vulnerabilidade ×1,5) e subtrações (soma das reduções de dano aplicáveis, com arredondamento para baixo em cada etapa), considerando ainda imunidades, incorporeidade, cura de mortos-vivos com trevas e "Imunidade a Magia". Sinais de "confira a ficha" aparecem quando há cláusulas de defesa não padronizadas, redução ignorada por material especial (adamante, mitral, prata, armas primitivas), "Imunidade a Magia" com Mágico ligado ou habilidades que reagem ao tipo de dano escolhido (`sofre…`, `Absorver…`, `Imunidade Elemental…`). PV, marcas, valor, tipo e resultados são temporários e ficam fora da sessão exportada.

#### Plantas publicadas e ponto de retomada (24/11/2026)

- **Andares 1 a 9.** Os encontros sorteados usam 12 plantas de corredores e salas de 16×12 em `dungeonTacticalLayouts.js`. O grupo parte junto à abertura de chegada, e as demais extremidades podem ficar abertas, receber portas ou terminar em paredes. `extendedExplorationState.js` considera a ameaça e o espaço para as peças. As cenas finais curadas e a arena do andar 10 têm seus mapas próprios.
- **Andares 11 a 20.** `forestTacticalLayouts.js` fornece 20 plantas reutilizáveis e quatro cenas específicas de missão. Há travessias com ponte, desfiladeiros de borda a borda e paredões com inclinação íngreme na volta. `nodeTacticalMap.js` posiciona os riscos e objetivos conforme o nodo. Na **Floresta**, o elemento "Personagens submersos" gera um poço alagado local (`x` 4–8, `y` 10–13) em `deep-water`, mantendo o restante do terreno, o grupo e a clareira da missão em terra firme (o terreno Aquático segue todo submerso). A arena da Quimera tem precedência.
- **Encontros aquáticos.** A geração automática e a rerrolagem no terreno Aquático usam criaturas com a etiqueta `aquatico`. A regra respeita livros habilitados e o catálogo permitido.
- **Rerrolagem de armadilhas.** Nos nodos pendentes da Floresta, armadilhas principais e incidentais podem ser substituídas por outra com o mesmo ND. A ficha e o mapa passam a usar a armadilha nova, que é registrada no código de sessão. Em encontros mistos, os botões de criaturas e armadilha ficam juntos.

**Ao retomar, começar pela validação da grade no tablet**, comparando ficha, mapa e legenda em água rasa/profunda, submersão, ponte com armadilha e terreno elevado. Status dos casos reproduzíveis (30/11/2026):

1. **Corrigido (30/11/2026):** nos andares 11 a 20, na Floresta com "Personagens submersos", a submersão passou a ser um poço alagado local (`x` 4–8, `y` 10–13), preservando o grupo em `floor` e mantendo seca a clareira de "cinzas frias em uma clareira".
2. **Corrigido (30/11/2026):** em `placeTacticalEncounterUnits` (`src/tacticalScenePieces.js`), peças maiores que 1×1 passam a testar âncoras `(x − dx, y − dy)` que ainda cobrem a casa marcada antes de recuar para outros candidatos; nos andares 1 a 9 com **Cristais falsos**, o `lobo-das-cavernas` (2×2) voltou a ficar colado ao grupo em 300 de 300 sementes (antes 117 de 300).
3. Registrar os casos observados em uso real e ajustar as plantas e suas condições de seleção. Depois, avaliar variações para os andares 21 a 30. O mapa tático avulso continua como prioridade baixa.

#### Mapa para os jogadores

Implementado em `src/tacticalShare.js`, `src/tacticalShareDialog.js`, `src/vendor/qrcode.js`, `src/tacticalMapRenderer.js` e `src/main.js`. O mestre exporta a cena atual de qualquer grade tática (com nomes genéricos de inimigos e sem armadilhas, criaturas escondidas ou efeitos/riscos de missão) para um QR code, link `#mapa=` ou código comprimido (`deflate-raw` + base64url). O aparelho dos jogadores abre a **tela dos jogadores** por `#mapa=` (também quando só o hash muda, na mesma aba) ou pelo botão **Importar mapa** da tela inicial. Nessa tela dá para mover, adicionar e remover peças, e tudo fica só na memória: nada de sessão nem de `localStorage`. O importador trata o código como dado não confiável: aceita só tipos de terreno, elementos e peças que o app conhece, até 1 MB descomprimido, e mostra apenas as três mensagens de erro da spec. O gerador de QR é carregado só ao exportar ou importar. Todas as grades contam com réguas de coordenadas de tabuleiro (`A1`, `B3`…).

Pendências antigas (todas resolvidas ou encerradas em 30/11/2026):

1. **Etiquetas de ecologia (encerrado em 30/11/2026, decisão do PO).** A revisão linha a linha das etiquetas (`reviewed: false` em quase todas) foi substituída por uma medição de uso, em 8.455 encontros de Floresta gerados como na mesa:
   - só 271 das 770 criaturas aparecem, porque cada andar tem a sua lista;
   - das que aparecem, 112 não têm terreno (31% das aparições) e 72 não têm terreno nem lugar (18%);
   - etiqueta vazia é neutra no sorteio, ou seja, "cabe em qualquer lugar", o que é o comportamento certo para bandidos, gnolls, kobolds e afins;
   - grupo e raridade estão preenchidos nas 770, e o PO considerou justos os encontros rolados até agora.

   A revisão volta a fazer sentido ao montar as listas das faixas 31+. Nesse caso, ela deve ser visual (cartões, decisões por regra) e gravar a planilha em `recursos/ecologia/`; o `review` recusa sobrescrevê-la sem `--force`. Registro técnico da fase 4, que segue valendo: a janela de negação fica limitada à frase, a confiança alta exige evidência forte, o indício fraco de água saiu da análise de conflitos e a regra de dragões usa o subtipo `dragão`.
2. **Origem dos ícones (resolvida em 30/11/2026).** Foram confirmados pelo desenho no Iconify: 8 ícones do game-icons, `close-modal` (Heroicons), `earth-arrow-left` (Material Design Icons) e `info` (Sargam Icons). O `archipelago-boat` foi gerado por IA e não tem fonte. Os `expand-*`, cuja origem não foi encontrada, foram trocados pelos equivalentes do Gravity UI (MIT). Tudo está registrado no `CREDITOS.md`.
3. **Pontos menores (resolvidos em 30/11/2026):**
   - os rótulos do contador de tempo ficam em `src/timeTrackerLabels.js`, usado pelo app e pelo `qaLayout.mjs`;
   - ao abrir, a tela inicial põe o foco no título (`#rangeDialogTitle`, sem contorno), no lugar do `blur()`;
   - o `qaMissionFlows.mjs` registra e confere o texto de cada `confirm`/`alert`;
   - o `openQuickTool` recebe o diálogo de cada botão;
   - "Avançar para <faixa>" abre uma janela (`src/rangeAdvanceDialog.js`) com a chave "Caminhos desconhecidos" antes de começar, por decisão do PO. O `qaRangeEnd.mjs` também deixou de clicar no antigo "Concluir boss", que não existe desde 23/11, e passou a carregar a ilha 30 já concluída.

---

## PWA

O app funciona offline via Service Worker (`public/sw.js`) com cache de todos os assets estáticos. O `manifest.webmanifest` permite instalação como app standalone em desktop e mobile.

---

## Pontos de extensão

| O que adicionar | Onde mexer |
|---|---|
| Nova faixa de andares | Novo arquivo em `src/floorProfiles/`, exportar em `index.js` |
| Novo tipo de sala | `tables.js` (pesos de perícia) + `generator.js` (lógica de inserção) + ícone em `public/assets/icons/` |
| Nova variação climática | `environment.js` (definição) + `challengeRules.climateWeights` no perfil |
| Novo terreno | `environment.js` + `challengeRules.terrainWeights` no perfil |
| Novo efeito dos andares 1-10 | Tabelas e resolvedores em `dungeon1to10.js` + aplicação em `extendedExplorationState.js` |
| Novo encontro final dos andares 1-10 | `dungeon1to10FinalEncounters.js`, usando fichas do catálogo e mapa tático coerente |
| Ajuste nos mapas táticos dos andares 11–20 | Atualizar `nodeTacticalMap.js` e `tacticalMapRenderer.js`, mantendo a composição do resolvedor e os marcadores de missão |
| Nova categoria ou integração de missão | `missions/missionTables.js`, `missionGenerator.js` e o adaptador do perfil em `missionProfileAdapters.js` |
| Internacionalização | Strings de label estão em `tables.js` e nos perfis |

---

## Ideias futuras do sistema

### Rolagem de tesouros

A modal **Tesouros** rola tesouros e consulta as tabelas passo a passo. Regras, decisões do PO e critérios de validação estão em [docs/superpowers/specs/2026-11-20-rolagem-de-tesouros-design.md](docs/superpowers/specs/2026-11-20-rolagem-de-tesouros-design.md). Os ajustes feitos após o uso no tablet estão em [docs/superpowers/specs/2026-11-20-ajustes-tesouros-design.md](docs/superpowers/specs/2026-11-20-ajustes-tesouros-design.md), e o acabamento das abas, da cascata e do pré-cache offline em [docs/superpowers/specs/2026-11-21-acabamento-tesouros-design.md](docs/superpowers/specs/2026-11-21-acabamento-tesouros-design.md).

- **Entrada.** Um botão no cabeçalho, com o ícone de baú aberto e junto aos acessos de encontros manuais e missões, abre a modal. Ela ocupa a tela inteira, como a modal do nodo, e as cores seguem o tema do perfil de andares selecionado.
- **Abas.** Seletor segmentado: **Gerar tesouros** e **Rolar na mesa**. É um controle único, com borda e cantos arredondados; a opção ativa fica preenchida com a cor de ação do tema, e o painel abaixo tem borda própria com os quatro cantos arredondados.
- **Aba Gerar tesouros.** Uma linha por rolagem, com ND, Quantidade (1 a 99), Tipo (Padrão, Metade ou Dobro) e o campo **Rolar**: **Itens e dinheiro**, **Só itens** ou **Só dinheiro**, sem legenda abaixo. Uma linha também pode apontar para uma tabela específica, inclusive as listas de outros livros; uma tabela específica escolhida explicitamente não recebe ponderação. **Rolar tudo** gera o lote: cada tesouro aparece numerado, com a cascata de passos (valor rolado, linha obtida, tabela seguinte e “Livro sorteado”, quando houve ponderação). Cada passo mostra também a página do livro ao lado do nome da tabela, entre parênteses: **(p. N)** no Livro Básico e **(<Livro> p. N)** nos outros livros.
- **Pesos entre livros.** Só nesta aba e só para cadeias que partem da Tabela 8-1: quando uma rolagem cai numa tabela secundária que outros livros ampliam, há 70% de chance para o Livro Básico e 30% para as listas dos outros livros, divididos na proporção do número de itens elegíveis de cada uma. Serviços de Heróis e Deuses (casamento, cerimônia religiosa, sacramento, condecoração militar, favor da pessoa amada) ficam fora do sorteio ponderado da Tabela 8-3, mas continuam nas listas para “Tabela específica”. As regras estão em `src/treasure/bookWeights.js` e são aplicadas pela fonte aleatória (`resolveWithDice`).
- **Rodapé do lote.** Cada item traz preço e componentes com livro e página (base, melhorias, material, encantos). Riquezas e itens ficam em seções separadas, com **Total em riquezas: T$ X** abaixo da lista de riquezas. O rodapé traz moedas, riquezas, itens e a linha **Valor total (dinheiro + riquezas): T$ Y**. Não há faixa fixa de totais.
- **Restrições dos itens superiores.** `src/treasure/itemRules.js` confere as regras do Capítulo 3 e as dos outros livros. Madeira Tollon só vai em armas de madeira, escudos leves e esotéricos. Mira telescópica só vai em armas de disparo, exceto fundas. Delicada só vai em armaduras pesadas. Reforçada e delicada não podem estar juntas, nem maciça e precisa. Alguns itens não aceitam material especial. Quando uma regra recusa um resultado, a melhoria ou o d6 do material é rolado de novo, e a cascata mostra o motivo, nas duas abas. As listas de armas de madeira e de escudos leves estão em [docs/superpowers/specs/2026-11-21-restricoes-melhorias-design.md](docs/superpowers/specs/2026-11-21-restricoes-melhorias-design.md).
- **Preços.** `src/treasure/tables/prices.js` monta o preço de cada item: itens comuns pelas Tabelas 3-3, 3-5 e 3-6 do Capítulo 3; itens superiores somam as melhorias da Tabela 3-7 e o material da Tabela 3-9; itens mágicos encantados somam os encantos da Tabela 8-7; itens dos outros livros usam o preço impresso nas próprias listas.
- **Aba Rolar na mesa.** Os dados são rolados na mesa e o resultado é digitado na modal. Um tesouro por vez, a partir de uma tabela inicial (a 8-1 pede ND e coluna), com dois modos:
  - **Rolagem completa do livro (Tabela 8-1).** Em cada passo, a modal mostra a tabela daquele passo com as faixas de d% e destaca a linha obtida, dispensando a consulta às páginas. A coluna padrão é "Dinheiro e itens": a cadeia de dinheiro e depois a de itens, em histórico contínuo (também há "Só dinheiro" e "Só itens"). As linhas da tabela usam o texto impresso no livro. Ao fim, mostra o quadro completo de dinheiro, riquezas e itens. Segue só o Livro Básico, porque os dados físicos usam as faixas impressas.
  - **Pesquisa avulsa.** Qualquer outra tabela. Mostra só o resultado, com preço, livro e página, sem o quadro de dinheiro, riquezas e itens.

  Expressões de dados aceitam o total digitado ou um botão de rolagem. Encantos ou melhorias repetidos e linhas 2D pedem novo valor, com a explicação. “Nova consulta” reinicia.

Módulos em `src/treasure/`:

- `tables/basicBook.js`: Tabelas 8-1 a 8-15 do Livro Básico.
- `tables/threats.js`, `heroes.js`, `gods.js`: listas de itens de Ameaças, Heróis e Deuses de Arton, como tabelas à parte. `tables/index.js` reúne tudo em `ALL_TABLES`.
- `tables/schema.js`: formato comum das tabelas (livro, página, faixas e linhas) usado pelas listas acima.
- `tables/prices.js`: preços de itens comuns, superiores, mágicos e dos outros livros, com as composições descritas acima.
- `bookWeights.js`: pesos de 70% e 30% entre o Livro Básico e as listas dos outros livros, por categoria.
- `treasureEngine.js`: motor com funções puras (`startTreasure`, `startTable`, `nextStep`, `applyRoll`, `resolveWithDice`).
- `dice.js`: expressões de dados (`parseDice`, `rollDice`).
- `treasureBatch.js`: linhas do lote e rolagem em lote.
- `treasureSummary.js`: agregação do rodapé.
- `treasureFormat.js`: textos dos passos e dos resultados.
- `treasureDialog.js`: a modal com as abas Gerar tesouros e Rolar na mesa. As duas abas usam um único `renderStep` privado para desenhar os passos da cascata. A modal é importada sob demanda na primeira abertura, e `prefetchTreasureModule` em `main.js` a carrega em tempo ocioso.

Testes: `npm run test:treasure` roda o motor, as tabelas e o lote. `npm run test:sw` testa os helpers do pré-cache de `build/swPrecache.js`. `npm run qa:treasure` roda o roteiro Playwright contra um servidor (`QA_APP_URL`). `npm run qa:treasure-offline` abre a modal offline contra o build de produção, com um cenário de primeira visita.

Pré-cache offline: o plugin `swPrecachePlugin` em `vite.config.js` reescreve `dist/sw.js` ao fim do build, com a lista `PRECACHE` dos arquivos gerados e o nome de cache `mega-dungeon-<BUILD_ID>`. Na instalação, o service worker pré-carrega tudo, então o app funciona offline já na primeira visita. Em `vite dev`, `public/sw.js` roda com lista vazia (BUILD_ID "dev").

Ilhas do arquipélago: as imagens publicadas são WebP de 512 px em `public/assets/icons/islands/`. Os SVGs originais ficam em `assets-src/islands/`, que não é publicada, e `npm run build:islands` refaz a conversão a partir deles. Com isso, o build caiu de cerca de 15 MB para 4 MB. Veja [docs/superpowers/specs/2026-11-21-ilhas-webp-e-quantidade-design.md](docs/superpowers/specs/2026-11-21-ilhas-webp-e-quantidade-design.md).

Quantidade inválida: na aba Gerar tesouros, o erro limpa o lote anterior e marca o campo inválido até ser corrigido.

**Próximos passos**

- O pré-cache é tudo-ou-nada: se um arquivo falhar durante a instalação, o service worker não instala. Com cerca de 4 MB, o risco é menor; pré-carregar as imagens uma a uma, tolerando falhas, resolveria de vez.

---

## Prioridade Arquitetural Próxima

### Decisão atual sobre framework

O projeto deve continuar em JavaScript vanilla com ES Modules e Vite nesta etapa. Seu destino principal é uma aplicação estática no GitHub Pages, instalada ou aberta como PWA em um tablet, sem backend e sem necessidade atual de roteamento entre páginas. Adicionar React, Vue ou outro runtime não resolveria os principais pontos de pressão existentes e aumentaria o custo e o risco de uma reescrita.

O alerta de chunk acima de 500 kB também não justifica uma migração. Nos arquivos-fonte medidos, `creatureCatalog/` representa aproximadamente 1,0 MB de cerca de 1,55 MB de JavaScript e `creatureCatalog/index.js` importa todos os tipos antecipadamente. Portanto, a primeira investigação de carregamento deve tratar dados e imports antecipados; trocar a camada de UI não reduziria esse conteúdo.

A prioridade imediata é modularizar incrementalmente a base atual, preservando comportamento, códigos de sessão, funcionamento offline e compatibilidade com GitHub Pages.

### Ordem recomendada

#### 1. Atualizar e proteger os contratos entre módulos

**Como proceder:** documentar com JSDoc as estruturas compartilhadas de perfil, nodo, encontro resolvido, cena, missão e estado de sessão. Ativar `checkJs` gradualmente, começando pelos módulos de estado e persistência, sem converter todo o projeto para TypeScript de uma vez.

**Motivo:** os objetos atravessam estados, renderizadores, adaptadores de missão e persistência. Contratos explícitos reduzem regressões durante as extrações seguintes e oferecem boa parte do benefício de tipagem sem exigir uma troca de stack.

**Concluído quando:** os principais objetos compartilhados possuem tipos verificáveis e alterações incompatíveis são detectadas no desenvolvimento ou no build.

#### 2. Dividir `extendedExplorationState.js` por responsabilidade

**Como proceder:** extrair, em mudanças pequenas, a resolução de ações e efeitos, a geração de cenas d100, os encontros finais, a criação de mapas táticos e a serialização. `extendedExplorationState.js` deve permanecer como fachada do modo e manter sua API pública durante a transição.

**Motivo:** o arquivo concentra mais de 2.000 linhas e várias regras independentes. Separá-las diminui o impacto de cada alteração, melhora testes unitários e evita que detalhes de mapa, evento e progressão dependam acidentalmente uns dos outros.

**Concluído quando:** o estado principal apenas coordena módulos menores, a API consumida pelo renderer permanece estável e os testes dos andares 1 a 10 continuam passando.

#### 3. Transformar `main.js` em uma camada de aplicação menor

**Como proceder:** criar controladores próprios para `extended-exploration`, `node-map` e `archipelago`. Cada controlador deve expor operações uniformes de inicialização, renderização, exportação e restauração. Missões e diálogos continuam como serviços transversais, recebendo o contexto do controlador ativo.

**Motivo:** `main.js` possui aproximadamente 900 linhas e conhece detalhes dos três modos. Uma camada menor reduz condicionais por modo, torna o ciclo de vida mais previsível e prepara o carregamento sob demanda sem introduzir um framework.

**Concluído quando:** `main.js` seleciona e conecta o modo ativo, mas não implementa regras de progressão nem detalhes de renderização de cada perfil.

#### 4. Reduzir o carregamento inicial com imports sob demanda

**Como proceder:** medir primeiro o bundle e o tablet-alvo. Depois, aplicar `import()` a áreas fechadas, começando por modos não selecionados, modal de missões, gerador manual e recursos táticos grandes. Avaliar a divisão do catálogo por tipo ou por conjunto realmente permitido no perfil antes de configurar `manualChunks`.

**Motivo:** os três perfis, o módulo de missões e todo o catálogo são importados no início. A divisão por funcionalidade pode reduzir download, análise e execução iniciais sem alterar a interface ou adicionar runtime de UI.

**Concluído quando:** o primeiro chunk diminui de forma mensurável, os recursos continuam disponíveis offline depois de carregados e não há atraso incômodo ao abrir uma funcionalidade pela primeira vez.

#### 5. Criar uma referência de desempenho no tablet

**Como proceder:** medir no dispositivo usado nas sessões o primeiro carregamento, recarregamento, abertura das principais modais e interação com mapas. Registrar tamanho transferido e tempo de execução do JavaScript antes e depois de cada otimização. Definir o orçamento de desempenho a partir dessa referência real.

**Motivo:** o tamanho do bundle é um indicador, não o resultado percebido. A prioridade do app é funcionar de forma confiável no tablet; otimizações devem responder a demora observada nesse dispositivo.

**Concluído quando:** existe uma referência reproduzível e limites claros para detectar regressões relevantes no uso real.

### Reavaliação de framework

Um framework só deve ser reavaliado se, depois dessa modularização, continuar ocorrendo ao menos um destes problemas de forma recorrente:

- erros de sincronização entre estado e DOM em fluxos comuns;
- duplicação significativa de controles ou componentes interativos;
- mudanças simples de UI exigindo alterações coordenadas em muitos módulos;
- necessidade real de múltiplas páginas, rotas ou montagem dinâmica de grandes áreas da aplicação;
- dificuldade crescente para testar renderização e ciclo de vida dos painéis.

Se esses sinais aparecerem, a avaliação deve começar com uma prova pequena em um módulo isolado, como uma modal independente, comparando complexidade, tamanho final e desempenho no tablet. Preact é um candidato coerente para esse teste por permitir adoção incremental; uma reescrita integral não deve ser o primeiro passo.

### Restrições para a refatoração

- manter a saída como site estático compatível com o caminho `/megadungeon/` do GitHub Pages;
- preservar instalação e uso offline pelo Service Worker;
- manter compatibilidade dos códigos de sessão existentes;
- não misturar refatoração estrutural com alterações de regras ou balanceamento;
- executar testes automatizados, build e QA dos fluxos principais a cada extração relevante.

---

## Tempo entre aventuras

Ferramenta rápida da tela inicial (`#quickDowntime` / `#downtimeDialog`), carregada por import dinâmico a partir de `src/downtime/downtimeDialog.js`.

- **Módulos em `src/downtime/`:**
  - `downtimeRules.js`: regras puras de Treinamento (LB p. 277–278), Busca (CD, Tabela 6-6 e Tabela 6-7, LB p. 278–279), Trabalho/Sustento (LB p. 122), Fabricação (consumíveis, itens comuns e superiores, LB p. 122 e 167), Ruína (Tabela 3-1, LB p. 140), formatação em T$/TC e resumos.
  - `craftCatalog.js`: catálogo de itens fabricáveis derivados de `BASE_PRICES` e `weapons.json`.
  - `downtimeQuest.js`: rolagem de recompensas e castigos da busca com ganchos de NPCs e rumores de `PRAXIS_AREAS` (sem segredos) e integração com `treasureBatch`.
  - `downtimeDialog.js`: modal em etapas com faixa fixa (`.downtime-strip`), rolagem sob demanda de tesouros via `renderSummary` (`treasureDialog.js`) e cópia do resumo.
- **Sem memória:** nenhum estado do Tempo entre aventuras vai para `localStorage` ou código de sessão. O botão "Voltar ao início" mantém apenas nível, ação e opções da ação em memória, limpando 3ª perícia, sucessos, rolagens e resultado.
- **Testes e QA:** `npm run test:downtime` e `npm run qa:downtime`.

---

## Planos Elementais (31–50)

Modo próprio (`mode: "planes"`) para a faixa 31–50. Atualmente Fogo, Água e Terra são jogáveis em todos os andares (31–50), com mapas próprios, fenômenos diários, cenas suspeitas, tesouros guardados e quatro chefes (35, 40, 45 e 50).

- **Acesso e isolamento:** a faixa fica oculta no uso normal (`preview: true` em `src/floorProfiles/planes31to50.js`, excluída dos cartões iniciais e de `getNextFloorRange`). Só aparece quando o app é aberto com `?planos=1`, que ativa um espaço de salvamento separado (`planes-preview` em `src/sessionAutosave.js`) sem ler nem alterar a expedição real (`current`). As imagens de `public/assets/planes/` ficam fora da pré-carga até entrar na faixa.
- **Arquivos principais:**
  - `src/floorProfiles/planes31to50.js`: perfil da faixa (níveis 10 a 14, tema base e `mode: "planes"`).
  - `src/planes/planesContent.js`: definição das seis portas, escala de pressão e os quatro patamares (`PLANES_TIERS`: 31–35 ND 9 / CD 24, 36–40 ND 10 / CD 25, 41–45 ND 11 / CD 26, 46–50 ND 12 / CD 27).
  - `src/creatureCatalog/planeVariants.js`: cálculo comum das fichas adaptadas por ND pela tabela de *Ameaças de Arton* (`buildPlaneVariant`, `withPlaneOrigin`), compartilhado entre os planos.
  - `src/creatureCatalog/fireVariants.js`: as 24 fichas do Plano do Fogo com ND ajustado (5 a 15), derivadas das fichas do livro. `adaptedFrom` guarda o nome da criatura original, e `regionalVariantOf` as tira do sorteio automático das outras faixas.
  - `src/creatureCatalog/waterVariants.js`: as 22 fichas do Plano da Água (adaptadas por ND, `cardume-de-aquinne`, `kraken-nd-13`, `tentaculo-do-kraken-nd-13`, `afogado-nd-7` e a variante do `glacioll` de `iceVariants.js`), todas com `regionalVariantOf` para ficar fora do sorteio das outras faixas.
  - `src/creatureCatalog/earthVariants.js`: as 22 fichas do Plano da Terra (adaptadas por ND, `matilha-de-terriers`, `gigante-bicefalo-nd-12` e `verme-da-rocha-nd-15`), todas com `regionalVariantOf` para ficar fora do sorteio das outras faixas.
  - `src/planes/planesRegistry.js`: registro dos planos (`getPlane` e `getPlayablePlane`, que exige `playable: true` na porta em `planesContent.js`).
  - `src/planes/planeMaps.js`: motor comum dos mapas (`createPlaneMaps`), que recebe os desenhos e as regras de cada plano (com as opções `addCrossing`, `addHazard` e `noStartTiles`, usadas só pela Terra; `createTacticalMap(event, { hazard })`). Usado por `fireMaps.js`, `waterMaps.js` e `earthMaps.js`; `planesRenderer.js` escolhe o mapa pelo plano em `MAP_BUILDERS`.
  - `src/planes/waterPlane.js`: dados do Plano da Água (textos, tema, fenômenos, desafios, cenas suspeitas, `crossing`, `revelation`, `containSkills`, `initiativeDamage`, lugares, elenco por andar/lugar via `getWaterRoster`, `acceptsGroup`, chefes 35, 40, 45 e 50 e `finalBoss`).
  - `src/planes/firePlane.js`: cenas de desafio e suspeitas, lugares, fenômenos, elenco por andar (`rosters` em 31 e 41 e `getFireRoster`), perícias de conter, chefes (35, 40, 45 e 50) e paleta do Plano do Fogo.
  - `src/planes/earthPlane.js`: dados do Plano da Terra (`terrainName: "Rocha firme"`, tema, fenômenos Peso da terra, Desabamento, Tremor, Areia movediça, Pó que corrói e Silêncio de pedra, desafios, cenas suspeitas, `crossing` Desabamento, `mapHazard: "areia"`, `revelation`, `containSkills`, `initiativeDamage`, lugares em `EARTH_PLACE_NAMES`, elenco por andar em `rosters` 31 e 41 via `getEarthRoster`, chefes 35 A Colecionadora, 40 Os Dois Reis, 45 O Monumento e 50 O Verme da Rocha, e `finalBoss` com dois `bulette-nd-9`).
  - `src/planes/planeBoss.js`: helper comum (`feedBossCreature`) que aplica o bônus de pressão (+5 em Fortitude, Reflexos e Vontade) e as transformações de ficha do chefe do 50.
  - `src/planes/fireBoss.js`: poderes do chefe do 50 do Fogo por degrau de pressão (`BOSS_PRESSURE_POWERS`) e a ficha dele já com os poderes (`getFedBossCreature`). As Salamandras da pressão Extrema entram no encontro em `planesState.js`.
  - `src/planes/waterBoss.js`: poderes do chefe do 50 da Água (Namasqall) por degrau de pressão (`WATER_BOSS_POWERS`) e a ficha dele já com os poderes (`getFedWaterBoss`). Os Corganns da pressão Extrema entram no encontro em `planesState.js`.
  - `src/planes/earthBoss.js`: poderes do chefe do 50 da Terra (`EARTH_BOSS_POWERS`) e a ficha dele já com os poderes (`getFedEarthBoss`: bônus de pressão via `feedBossCreature`, Sopro Corrosivo de 12m para 18m e perda da vulnerabilidade a eletricidade). Os dois `bulette-nd-9` da pressão Extrema entram em `finalBoss.guards` e no encontro em `planesState.js`.
  - `src/planes/fireMaps.js`: seis mapas de lugares e quatro de chefes. Nos lugares, a seed e o evento escolhem uma de oito combinações de espelho horizontal, espelho vertical e troca de lados. Os chefes 35, 40, 45 e 50 têm mapas fixos.
  - `src/planes/waterMaps.js`: seis mapas de lugares e quatro de chefes da Água (gelo fino, poço submerso com bolhas de ar, recife, cais com Correnteza, gruta, cisterna e os chefes 35, 40, 45 e 50). Nos lugares, a seed e o evento variam espelho horizontal, espelho vertical (que inverte a Correnteza) e troca de lados.
  - `src/planes/earthMaps.js`: seis mapas de lugares e quatro de chefes da Terra (Mina abandonada, Floresta petrificada, Campo de cristais, Fenda aberta, Terraços em degraus e Caverna de lama; Salão das estátuas, Sala do trono partido, Galeria do obelisco e Ninho do verme), com terra solta, o Desabamento (`addCrossing`: escombros e uma passagem fechada) e a Areia movediça (`addHazard`: duas áreas 4 × 4 escondidas, a pelo menos 3 m do grupo, também nos chefes). Ninguém começa na encosta íngreme (`noStartTiles`). Nos lugares, a seed e o evento variam espelho horizontal, espelho vertical e troca de lados.
  - `src/tacticalThemes.js`: registro e validação dos atributos de tema dos mapas (`readTacticalTheme` e `isValidTacticalTheme`), usado na janela do mapa e no link dos jogadores.
  - `src/tacticalFireTheme.css`: paleta dos mapas do fogo, limitada à janela com `data-map-theme="fogo"` e carregada também na visão dos jogadores.
  - `src/tacticalWaterTheme.css`: paleta e variações visuais dos mapas da Água (`data-map-theme="agua"`, `data-map-ground` e `data-map-flow="up"`), carregada também na visão dos jogadores.
  - `src/tacticalEarthTheme.css`: paleta e variações visuais dos mapas da Terra (`data-map-theme="terra"` e `data-map-ground`), carregada também na visão dos jogadores.
  - `src/tacticalTerrain.js` / `src/tacticalShare.js`: `TACTICAL_HIDDEN_FEATURES` (hoje só `quicksand`) e os textos do painel com `hidden: true` ficam só na janela do mestre; `toPlayerScene` não os leva para o link dos jogadores.
  - `src/planes/planesState.js`: máquina de estado pura (salão ou andar, sorteio determinístico por seed, seleção de mesa via `setParty`, envios, exaustão, pressão, dias, progresso de desafios e combates em andamento).
  - `src/planes/planesRenderer.js`, `src/planes/meeples.js`, `src/planes/planes.css`: telas do salão, andar, janelas de combate/chefe/desafio/conter/encerrar dia/descer e miniaturas SVG (`createMeepleSvg` reutilizado nos mapas táticos e no seletor da mesa). As cores de cada plano vêm de `[data-plane="<id>"]` em `planes.css`, aplicado no andar, no progresso do cabeçalho e nas janelas de conter e combate.
  - **Contrato de um plano:** cada objeto de plano expõe `id`, `name`, `landscape`, `theme`, `containSkills`, `initiativeDamage`, `crossing` (`id`, `name`, `skills`, `rowLabel`, `failureText`, `cardText`, `combatText`), `mapHazard` (opcional: id de um fenômeno de combate; quando ele vale no combate, `planesRenderer.js` pede o mapa com `hazard: true` e guarda a sessão do mapa com o sufixo `:perigo`, como a Areia movediça da Terra), `revelation` (`calmed`, `missed`, `treasureLost`), `phenomena`, `challenges` e `suspicious` (usados nas telas de andar, fenômenos, conter, desafio, suspeito e encerrar dia), além dos campos de abertura do plano (`terrainName`, `places`, `rosters`, `getRoster(floor, place)` com `place` opcional, `acceptsGroup` opcional, `bosses` com `companions` opcional e `finalBoss`, usados no sorteio de encontros, mapas e chefes).
  - **Testes de referência:** `npm run test:planes` (`scripts/planesState.test.mjs`, `scripts/fireMaps.test.mjs`, `scripts/fireCreatures.test.mjs`, `scripts/planesGolden.test.mjs`, `scripts/waterPlane.test.mjs`, `scripts/waterCreatures.test.mjs`, `scripts/waterMaps.test.mjs`, `scripts/waterExpedition.test.mjs`, `scripts/planesDoors.test.mjs`, `scripts/earthCreatures.test.mjs`, `scripts/earthMaps.test.mjs` e `scripts/earthPlane.test.mjs`), `npm run test:tactical-share` e `npm run qa:planes` (com os cenários dos andares da Água e portas vencidas em `scripts/qaPlanesWater.mjs` e os cenários dos andares da Terra em `scripts/qaPlanesEarth.mjs`).
  - `scripts/buildPlanesImages.mjs`: gera os WebP do salão e da paisagem em `public/assets/planes/`.
- **Regras do estado:**
  - O grupo parte do salão das portas (`location: "hall"`), escolhe uma porta jogável (atualmente Fogo, Água e Terra) e desce cinco andares (`step` 1 a 5), enfrentando o chefe no 5º andar (35, 40, 45 e 50).
  - Personagens disponíveis são enviados para eventos ou para "Conter o plano" (1 por vez), ficam exaustos ao resolver um evento e descansam só ao encerrar o dia (que recupera os PV de combates não vencidos e sobe a pressão em 1, até Extrema).
  - A pressão no início do dia determina a quantidade de fenômenos, sorteados pela seed ao entrar, descer ou encerrar o dia. Colunas de chamas e Fumaça densa valem apenas no primeiro combate iniciado no dia. Os testes e danos dos fenômenos são resolvidos na mesa.
  - O Rio de lava tem um alvo aberto até o fim do dia. Fica fora do sorteio no andar do chefe e quando só há cenas suspeitas fechadas ou nenhum alvo disponível. Acrescenta lava rasa ao mapa de um combate ou um teste de Acrobacia ou Atletismo ao desafio, que então exige quatro sucessos.
  - Combates e chefes reutilizam `createEncounterCombatPage`, `openTacticalMapFullscreen` e `tacticalEncounterSession`, com o grupo ajustado para os bonecos enviados (`setParty(ev.sent)`) enquanto a janela está aberta. `createFireTacticalMap` usa a seed e uma chave tática `planes:${node.id}`, acrescida de `:rio` quando o rio está ativo e `:guardas` no chefe do 50 em pressão Extrema (com duas Salamandras). `createNodeTacticalMap` atende aos eventos sem mapa próprio. Os avisos da luta (fenômenos, narração e poderes do chefe) recolhem ao toque numa linha de títulos; a escolha vale para aquela luta naquele dia e não vai para o salvamento.
  - No andar 50, a pressão ao iniciar o combate fixa `bossPressure` (0–4) e os poderes extras do chefe (`bossPowers`) para toda a luta; em Extrema, duas Salamandras acompanham o chefe. Numa nova tentativa com outra pressão, o encontro é refeito e o chefe mantém o dano sofrido. O tesouro guardado do 4º andar não repete a criatura de maior ND do tesouro do 2º.
  - Uma cena suspeita guarda o resultado e o conteúdo reservado apenas na sessão até a revelação. Depois do teste, pode mudar a pressão, conceder um tesouro ou continuar como combate ou desafio comum. O salvamento registra a pressão de antes e depois da revelação para preservar a frase exibida no cartão.
  - O segundo e o quarto andares de cada sequência têm um tesouro guardado. O combate é opcional e tem ND do andar +1. A recompensa usa o ND do andar e uma seed derivada da expedição e do evento. A lista é reconstruída quando aberta. É possível descer e deixar o tesouro para trás se o combate ainda não começou.
  - Descer de andar não descansa ninguém; vencer o chefe devolve o grupo ao salão com +1 dia e pressão zerada e acrescenta o plano a `donePlanes` (`string[]` em `getSnapshot()` e `exportSessionState()`). Cada plano só pode ser atravessado uma vez por expedição: `enterPlane` recusa planos já presentes em `donePlanes`, e o salão mostra o botão desabilitado (`Já vencido nesta expedição`), desenha a porta fechada e quase sem cor (`.planes-hall-spent`) e lista os planos vencidos abaixo da orientação inicial. Uma expedição nova começa com `donePlanes` vazio; sessões salvas sem o campo abrem com a lista vazia. Ao vencer o 50, o grupo chega ao salão do 51 ("Os andares 31 a 50 foram vencidos."), com as portas desabilitadas e apenas "Encerrar expedição".
- **Sessão:** o estado dos Planos usa a versão 2. A versão 1 é recusada ao continuar ou importar e a tentativa de abertura preserva o salvamento.
- **Etapas seguintes (o que falta para abrir ao grupo):**
  - **Etapa 2 (Fogo completo):** concluída (criaturas com ND ajustado em `fireVariants.js`, elenco por andar, quatro patamares e chefes 45 e 50).
  - **Etapa 3 (Demais planos):** Água concluída (3A a 3D) e regra de porta única por expedição concluída (3E); Terra concluída (blocos 1 a 3); faltam Ar, Trevas e Luz (um por vez).
  - **Etapa 4 (Missões e abertura):** missões, entradas em 31/36/41/46, custos, avisos e remoção de `preview: true` para liberar a faixa ao grupo.

---

## Casas em Práxis

Ferramenta rápida da tela inicial (`#quickHouses` / `#housesDialog`), carregada sob demanda por import dinâmico a partir de `src/houses/housesDialog.js`.

- **Módulos em `src/houses/`:**
  - `houseData.js`: catálogo de portes, bairros, tipos de base, inícios, 41 cômodos e 25 mobílias (*Heróis de Arton* p. 244–251).
  - `houseRules.js`: funções puras de criação, custos, pré-requisitos (`roomOptions`, `furnitureOptions`), ações (`addRoom`, `removeRoom`, `upgradeHouse`, `reformHouse`, `installFurniture`, `moveFurniture`, `removeFurniture`, `setGargoyles`, `payUpkeep`, `skipUpkeep`, `repairRoom`, `setResidents`, `setOwners`) e cálculos (`security`, `roomBenefits`, `residentBenefits`).
  - `houseStorage.js`: validação (`parseCollection`), importação/exportação JSON (`serializeHouses`, `parseHousesFile`) e persistência em fila no IndexedDB.
  - `houseArt.js` e `houseView.js`: desenho SVG da casa em corte (`houseLayout`, `renderHouse`, `roomMarkup`), com vagas, placas, selos de mobília e faixa de dano.
  - `newHouseScreen.js`: criação de casa do zero, por bairro ou base recebida.
  - `houseActions.js`: painéis de ação (construir, subir de porte, reformar, mobília, gárgulas, manutenção, reparo, moradores, donos, benefícios por morador, remover cômodo e excluir casa).
  - `housesDialog.js` e `houses.css`: modal, abas por casa, histórico de desfazer em memória (até 20 passos), importação/exportação e recuperação de dado salvo inválido.
- **Formato salvo:** `{ format: "mega-dungeon-casas", version: 1, houses: [...] }`, onde cada casa guarda `id`, `name`, `start`, `district`, `type`, `porte`, `residents`, `rooms` (`{ id, room, owners, damaged, furniture }`), `stored`, `gargoyles` e `lastUpkeep`. Mobílias (`Item`) usam `{ id, item, skill }`.
- **Banco próprio:** usa o banco IndexedDB `mega-dungeon-houses` (store `collections`, chave `current`), isolado do banco da expedição (`sessionAutosave.js`). Encerrar, importar ou apagar uma expedição não altera as casas.
- **Regras de Práxis:** além das regras do livro, inclui os quatro inícios de bairro (Modesta com um cômodo pronto), o Casarão abandonado (que reduz em um nível o porte exigido pelos cômodos, marcado como "Regra de Práxis") e o desconto de −2 na CD quando o tipo escolhido combina com o início.
- **Testes e QA:** `npm run test:houses` (`scripts/houseRules.test.mjs`, `scripts/houseStorage.test.mjs`, `scripts/houseView.test.mjs`) e `npm run qa:houses` (`scripts/qaHouses.mjs`).
