# Decisões técnicas

[Índice da arquitetura](../../ARCHITECTURE.md)

## Decisão atual sobre framework

O projeto deve continuar em JavaScript vanilla com ES Modules e Vite nesta etapa. Seu destino principal é uma aplicação estática no GitHub Pages, instalada ou aberta como PWA em um tablet, sem backend e sem necessidade atual de roteamento entre páginas. Adicionar React, Vue ou outro runtime não resolveria os principais pontos de pressão existentes e aumentaria o custo e o risco de uma reescrita.

O alerta de chunk acima de 500 kB também não justifica uma migração. Nos arquivos-fonte medidos, `creatureCatalog/` representa aproximadamente 1,0 MB de cerca de 1,55 MB de JavaScript e `creatureCatalog/index.js` importa todos os tipos antecipadamente. Portanto, a primeira investigação de carregamento deve tratar dados e imports antecipados; trocar a camada de UI não reduziria esse conteúdo.

A prioridade imediata é modularizar incrementalmente a base atual, preservando comportamento, códigos de sessão, funcionamento offline e compatibilidade com GitHub Pages.

## Ordem recomendada

### Atualizar e proteger os contratos entre módulos

**Como proceder:** documentar com JSDoc as estruturas compartilhadas de perfil, nodo, encontro resolvido, cena, missão e estado de sessão. Ativar `checkJs` gradualmente, começando pelos módulos de estado e persistência, sem converter todo o projeto para TypeScript de uma vez.

**Motivo:** os objetos atravessam estados, renderizadores, adaptadores de missão e persistência. Contratos explícitos reduzem regressões durante as extrações seguintes e oferecem boa parte do benefício de tipagem sem exigir uma troca de stack.

**Concluído quando:** os principais objetos compartilhados possuem tipos verificáveis e alterações incompatíveis são detectadas no desenvolvimento ou no build.

### Dividir `extendedExplorationState.js` por responsabilidade

**Como proceder:** extrair, em mudanças pequenas, a resolução de ações e efeitos, a geração de cenas d100, os encontros finais, a criação de mapas táticos e a serialização. `extendedExplorationState.js` deve permanecer como fachada do modo e manter sua API pública durante a transição.

**Motivo:** o arquivo concentra mais de 2.000 linhas e várias regras independentes. Separá-las diminui o impacto de cada alteração, melhora testes unitários e evita que detalhes de mapa, evento e progressão dependam acidentalmente uns dos outros.

**Concluído quando:** o estado principal apenas coordena módulos menores, a API consumida pelo renderer permanece estável e os testes dos andares 1 a 10 continuam passando.

### Transformar `main.js` em uma camada de aplicação menor

**Como proceder:** criar controladores próprios para `extended-exploration`, `node-map` e `archipelago`. Cada controlador deve expor operações uniformes de inicialização, renderização, exportação e restauração. Missões e diálogos continuam como serviços transversais, recebendo o contexto do controlador ativo.

**Motivo:** `main.js` tem cerca de 1.800 linhas e conhece detalhes dos quatro modos. Uma camada menor reduz condicionais por modo, torna o ciclo de vida mais previsível e prepara o carregamento sob demanda sem introduzir um framework.

**Concluído quando:** `main.js` seleciona e conecta o modo ativo, mas não implementa regras de progressão nem detalhes de renderização de cada perfil.

### Reduzir o carregamento inicial com imports sob demanda

**Como proceder:** medir primeiro o bundle e o tablet-alvo. Depois, aplicar `import()` a áreas fechadas, começando por modos não selecionados, modal de missões, gerador manual e recursos táticos grandes. Avaliar a divisão do catálogo por tipo ou por conjunto realmente permitido no perfil antes de configurar `manualChunks`.

**Situação (22/12/2026):** Tesouros, Praxis, Tempo entre aventuras, Casas e o QR code já são importados sob demanda. Na revisão geral, o app publicado abriu em 0,3 s num computador e em 0,9 s com o processador 6 vezes mais lento, então nada mais precisa mudar sem uma demora observada no tablet.

**Motivo:** os perfis, o módulo de missões e todo o catálogo são importados no início. A divisão por funcionalidade pode reduzir download, análise e execução iniciais sem alterar a interface ou adicionar runtime de UI.

**Concluído quando:** o primeiro chunk diminui de forma mensurável, os recursos continuam disponíveis offline depois de carregados e não há atraso incômodo ao abrir uma funcionalidade pela primeira vez.

### Criar uma referência de desempenho no tablet

**Como proceder:** medir no dispositivo usado nas sessões o primeiro carregamento, recarregamento, abertura das principais modais e interação com mapas. Registrar tamanho transferido e tempo de execução do JavaScript antes e depois de cada otimização. Definir o orçamento de desempenho a partir dessa referência real.

**Motivo:** o tamanho do bundle é um indicador, não o resultado percebido. A prioridade do app é funcionar de forma confiável no tablet; otimizações devem responder a demora observada nesse dispositivo.

**Concluído quando:** existe uma referência reproduzível e limites claros para detectar regressões relevantes no uso real.

## Reavaliação de framework

Um framework só deve ser reavaliado se, depois dessa modularização, continuar ocorrendo ao menos um destes problemas de forma recorrente:

- erros de sincronização entre estado e DOM em fluxos comuns;
- duplicação significativa de controles ou componentes interativos;
- mudanças simples de UI exigindo alterações coordenadas em muitos módulos;
- necessidade real de múltiplas páginas, rotas ou montagem dinâmica de grandes áreas da aplicação;
- dificuldade crescente para testar renderização e ciclo de vida dos painéis.

Se esses sinais aparecerem, a avaliação deve começar com uma prova pequena em um módulo isolado, como uma modal independente, comparando complexidade, tamanho final e desempenho no tablet. Preact é um candidato coerente para esse teste por permitir adoção incremental; uma reescrita integral não deve ser o primeiro passo.

## Restrições para a refatoração

- manter a saída como site estático compatível com o caminho `/megadungeon/` do GitHub Pages;
- preservar instalação e uso offline pelo Service Worker;
- manter compatibilidade dos códigos de sessão existentes;
- não misturar refatoração estrutural com alterações de regras ou balanceamento;
- executar testes automatizados, build e QA dos fluxos principais a cada extração relevante.

---
