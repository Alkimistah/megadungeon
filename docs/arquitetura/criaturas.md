# Criaturas, ecologia e armadilhas

[Índice da arquitetura](../../ARCHITECTURE.md)

## Criaturas (`creatures.js`)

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

O diretório `creatureCatalog/` armazena fichas de criaturas específicas por tipo (`animals.js`, `constructs.js`, `humanoids.js`, `monsters.js`, `spirits.js`, `undead.js`) e as 181 fichas do Bestiário de Arton em `bestiary.js`. Cada ficha é um objeto exportado com identidade, ND, sentidos, estatísticas, ações, habilidades, perícias, equipamento e tesouro. O índice `creatureCatalog/index.js` agrega todas as fichas e expõe buscas por id, tipo, ND e papel de ameaça.

Além do tipo da criatura, o catálogo enriquece cada ficha com papel de ameaça (`role`): `solo`, `minion`/`lacaio` ou `special`/`especial`. Esse campo representa o ícone mecânico da ficha, não a espécie ou origem da criatura. Quando o papel não está explícito no cadastro, `inferThreatRole` compara PV, Defesa, ataque e quantidade de habilidades com as tabelas de criação de ameaças e marca o resultado com `roleSource: "inferred"` e `roleConfidence`; fichas cadastradas com papel explícito usam `roleSource: "explicit"`.

As referências vêm do campo `source` das fichas e do mapeamento por ID em `creatureCatalog/sources.js`. O índice reúne as referências aplicáveis em `sources`. As referências auditadas identificam livro, edição e página impressa e do PDF integral, com o intervalo quando a ficha ocupa mais de uma página.

As versões homônimas cadastradas têm IDs próprios. A variante aponta para o ID padrão em `variantOf`. O seletor manual e a lista de combate mostram o livro, e o sorteio usa a ficha padrão da família ou a preferência em `creatureRules.preferredCreatureIdsByFamily`. Saves e encontros fixos continuam a resolver pelo ID gravado. Especificação e progresso da auditoria: `docs/superpowers/specs/2026-11-18-auditoria-catalogo-criaturas-design.md`

**Ecologia das criaturas.** `creatureCatalog/ecologyVocabulary.js` define o vocabulário das etiquetas: terrenos, lugares, condições, `group` (comportamento de grupo), `rarity` (raridade) e `manualOnly` (só aparece por escolha manual). `creatureCatalog/ecology.js` é **gerado**, não editado à mão: tem uma entrada por ficha dos livros, e quase todas estão com `reviewed: false`. Uma criatura sem entrada recebe o padrão neutro. As etiquetas são **preferências (pesos)**, não filtros exclusivos: uma criatura etiquetada só com Pântano ainda pode aparecer em outros terrenos, com menos chance. Terreno vazio significa qualquer lugar. O perfil da Floresta (11–20) aplica as etiquetas no sorteio, na rerrolagem e nas emboscadas. O Arquipélago (21–30) declara contextos para suas ilhas e para o mar aberto. Nas quatro ilhas iniciais e na Ilha Vulcânica, os setores restringem o catálogo a criaturas temáticas. A ecologia aplica pesos dentro desse conjunto no sorteio e na rerrolagem. Os andares 1–10 mantêm a curadoria por andar e o sorteio anterior. Design da ecologia e dos encontros: `docs/superpowers/specs/2026-11-21-ecologia-e-encontros-design.md`

`encounterEcology.js` multiplica o peso do candidato por 3 quando o terreno coincide, por 2 quando o lugar coincide e por 2 quando a condição coincide. Cada categoria com etiquetas que divergem do contexto vale 0,75. Categoria ausente ou vazia vale 1. Comum, incomum e rara valem 1, 0,65 e 0,25. O perfil ajusta tipo e subtipo, e o tipo solicitado e o subtipo do líder têm peso 2 quando coincidem. Na comparação entre tamanhos viáveis de grupo, a quantidade preferida vale 4. Cada ficha de enxame já representa um grupo. O ajuste para o ND alvo usa o cálculo de combate existente. Os pesos e o plano estão registrados na fase 2: `docs/superpowers/plans/2026-11-22-ecologia-fase-2-gerador.md`.

Em **Configurações → Livros nos sorteios de criaturas**, a seleção vale para futuros sorteios e rerrolagens dos perfis ecológicos e é salva com a sessão. Sessões anteriores começam com todos os livros habilitados. O gerador exclui as fichas só manuais e as de livros desabilitados antes de escolher a variante de cada família. Fichas com mais de uma fonte seguem elegíveis enquanto pelo menos um de seus livros estiver habilitado. Fichas escolhidas explicitamente pelo mestre e composições curadas continuam disponíveis.

O diálogo **Encontro** usa `manualEncounterCatalog.js` para combinar busca por nome e filtros de terreno, lugar, condição, tipo, ND da ficha, papel e livro. A busca vale para o catálogo inteiro, incluindo variantes e fichas só manuais. O sorteio pelo orçamento seleciona dentro do resultado elegível dos filtros. Com uma ficha escolhida, o mestre pode montar uma criatura solitária, um grupo da mesma ficha ou uma ficha coletiva de enxame. O ND da composição usa o cálculo de combate existente. O atalho da tela inicial mantém a paleta bronze. Plano da fase 3: `docs/superpowers/plans/2026-11-22-ecologia-fase-3-encontro-manual.md`
O campo **Criatura** (`creatureCombobox.js` + `creatureComboboxModel.js`) unifica busca e escolha em um único combobox acessível com ordenação por ND, destaque da busca e aviso dinâmico abaixo do campo.

O fluxo de etiquetagem é: `npm run ecology:draft` (rascunho a partir das fichas) → `npm run ecology:batches -- split` (lotes) → conferência com o livro por lote (com `tools/pdf`, citação e página do PDF, e um revisor por amostragem em cada lote) → `ecology:batches -- merge` → `ecology:batches -- review` (gera `revisao.csv` e `vocabulario.csv` em `recursos/ecologia/`, já aplicando as regras do PO abaixo automaticamente, e recusa sobrescrever uma `revisao.csv` existente sem `--force`; o LEIA-ME da pasta é escrito à mão, não gerado) → `ecology:apply -- <csv>` (grava `ecology.js`). `npm run test:ecology` roda os testes dessa parte. Regras do PO (aplicadas pelo `review`): dragões sem terreno citado no livro recebem todos os terrenos abertos (todos, menos Subterrâneo); mortos-vivos sem terreno citado recebem Pântano, Catacumbas/necrópole e Miasma; avatares e aspectos de deuses, de qualquer livro, são só manuais (o Aspecto de Aharadak, de Ameaças de Arton, entrou por essa regra). A planilha CSV ficou difícil para o PO ler; a próxima revisão deve usar um formato visual, com um cartão por criatura. O cadastro de um livro novo (por exemplo o Bestiário de Arton, com cerca de 200 criaturas) deve trazer as etiquetas pelo mesmo fluxo.

O perfil da floresta usa `creatureRules.bossCreatureId: "quimera"` para selecionar a Quimera de Ameaças de Arton no andar 20.

`damageTypes.js` centraliza os tipos de dano (`acid`, `slashing`, `electricity`, `essence`, `fire`, `cold`, `bludgeoning`, `light`, `piercing`, `psychic`, `darkness`) com rótulos em português, aliases e categorias. Esse catálogo é usado como referência comum por ameaças, armadilhas, perigos ambientais e habilidades.

`generalCreatureAbilities.js` centraliza habilidades gerais de ameaças vindas do PDF textual de habilidades gerais, como Agarrar Aprimorado, Bando, Enxame, Evasão, Magias, Redução de Dano, Vulnerabilidade e sentidos especiais. Cada registro é um resumo estruturado com categoria, parâmetros esperados e fonte por página, para servir como base de seleção e composição em variantes de criaturas.

`traps.js` centraliza o catálogo de armadilhas do Livro Básico e de Ameaças de Arton e as regras de atribuição aos nodos. Nodos do tipo `trap` ou desconhecidos revelados como Armadilha recebem armadilha principal; encontros normais, elites e boss podem receber armadilha incidental conforme `trapRules.incidentalChanceByRoomType`. Armadilhas incidentais não aumentam `challenge.total`; elas consomem parte de `challenge.encounter` e reduzem `challenge.creatures`. Armadilhas principais definem o ND base efetivo do encontro antes da soma de clima e terreno.

`nodeTacticalMap.js` gera mapas táticos 20x14 para encontros resolvidos dos andares 11 a 20. O mapa é aberto, sem paredes por padrão, e deriva água, cobertura, terreno difícil, elevação, visibilidade e zonas de risco de `node.environment`, `node.trap` e `node.resolvedEncounter`. `tacticalMapRenderer.js` compartilha a grade, legenda e modal fullscreen entre esses mapas e a exploração estendida.

## Descrição na ficha

`creatureCatalog/looks.js` guarda, por ID, `look` (aparência, duas ou três frases para o mestre contar) e `about` (hábitos; pode ser vazio). São resumos dos livros: o que o livro não descreve não ganha texto e entra em `CREATURES_WITHOUT_LOOK`, até a revisão do mestre. O `description` do catálogo continua sendo o texto de conferência e não aparece na tela.

`creatureLooks.js` acha o texto da ficha (o próprio, ou o da ficha de origem por `baseCreatureId`, `regionalVariantOf` ou `variantOf`) e monta os blocos "Para contar aos jogadores" e "Sobre a criatura". Eles aparecem na ficha do combate (`creatureSheet.js`) e na aba Ficha do mapa (`tacticalSheet.js`). Na Quimera do andar 20, o texto é montado com as quatro cabeças de `node.chimeraHeads`, na mesma ordem da ficha.

Toda ficha nova do catálogo precisa de texto, ou de entrar em `CREATURES_WITHOUT_LOOK`: `npm run test:creature-looks` aponta as que faltam.

## Fases da ecologia

A fase 1 etiquetou as 574 fichas do catálogo original. A fase 2 integrou a ecologia aos sorteios da Floresta e adicionou a seleção de livros por sessão. O Arquipélago tem contextos configurados para ilhas, costa e mar aberto. Os setores das quatro ilhas iniciais e da Ilha Vulcânica usam listas temáticas, os contextos ecológicos e os livros habilitados para sortear criaturas.

A fase 3 entregou a busca, os filtros de catálogo e a composição manual de encontros. Foram verificados o build, os testes de ecologia, os andares 1–30 e as missões, além da QA no Chrome na tela inicial e na Floresta. Plano do encontro manual: `docs/superpowers/plans/2026-11-22-ecologia-fase-3-encontro-manual.md`

**Fase 4 — Bestiário de Arton.** As 181 entradas do apêndice «Criaturas por ND» (p. 188 do PDF) foram cruzadas com o catálogo anterior. As fichas publicadas de criaturas transformadas, como a Mantícora Zumbi e os Condenados da Legio Precita, têm estatísticas próprias e foram cadastradas com IDs próprios. Quando o apêndice e o bloco divergiam, foi usado o bloco, incluindo o ND 8 do Ancião das Rochas. Os papéis vêm dos ícones impressos e as fontes registram a página impressa e o intervalo no PDF. As etiquetas foram cadastradas com `reviewed: false` e os cartões locais para revisão estão em `tmp/ecologia/bestiario/cartoes.html`. Design da ecologia: `docs/superpowers/specs/2026-11-21-ecologia-e-encontros-design.md`

**Revisão das etiquetas.** Encerrada em 30/11/2026 por decisão do PO: etiqueta vazia é neutra no sorteio. Volta a fazer sentido ao montar as listas das faixas 31+, em formato visual. Os números da medição estão em [Pontos de retomada encerrados](../historico/RETOMADAS_2026.md).
