# Mega Dungeon

Gerador procedural de exploração e encontros para a megamasmorra de Práxis, em Tormenta20. Cada faixa de andares tem um modo de jogo próprio:

| Andares | Faixa | Modo |
|---|---|---|
| 1–10 | Masmorra | exploração estendida, com eventos d100 e encontros finais curados |
| 11–20 | Floresta | mapa em grafo com rotas ramificadas e a Quimera no andar 20 |
| 21–30 | Arquipélago | dez ilhas jogáveis, do desembarque à conquista do fragmento |
| 31–50 | Planos Elementais | salão das portas e sequências de cinco andares por plano (em desenvolvimento) |

**App publicado:** <https://alkimistah.github.io/megadungeon/>

## O que o app faz

**Andares 1 a 10.** Conduz um teste estendido por andar: ações de perícia acumulam sucessos, e as falhas geram eventos d100, presságios, vantagens, anomalias, encontros e mapas táticos. Os encontros finais variam por tier, e o andar 10 tem a sala especial da Aranha Matriarca.

**Andares 11 a 20.** Gera um mapa de nós com vários níveis e caminhos ramificados. Cada nó tem tipo de sala (normal, elite, armadilha, tesouro, chefe ou acampamento), perícia de descoberta, CD, ND, ambiente (clima e terreno) e perfil de criatura. O grupo escolhe rotas, resolve encontros e missões e descansa em acampamentos. Há cenas de travessia e um atalho pela floresta. A Quimera do andar 20 tem arena fixa e mecânica própria de cabeças, fraquezas e recarga.

**Andares 21 a 30.** Distribui nove ilhas em três fileiras (quatro iniciais, três intermediárias e duas avançadas) e a ilha final do Rei Tirano. As ilhas têm quatro, seis ou oito setores, mapas táticos, um guardião exclusivo no Centro e missões ligadas ao tema. No descanso na liburna, a chance e o ND da emboscada dependem dos fragmentos.

**Andares 31 a 50.** O grupo parte do salão das seis portas, escolhe um plano e desce cinco andares até o chefe (35, 40, 45 e 50). Há envio de personagens para os eventos, exaustão, pressão crescente, fenômenos diários, cenas suspeitas e tesouros guardados. Cada plano só pode ser atravessado uma vez por expedição. O grupo pode começar no 31, 36, 41 ou 46. Os seis planos estão prontos: **Fogo, Água, Terra, Ar, Trevas e Luz**. A faixa ainda está oculta: só aparece com `?planos=1` no endereço, que usa um salvamento separado e não mexe na expedição real.

**Mapas táticos (todas as faixas).**

- Terreno e efeitos em camadas, coordenadas de tabuleiro (`A1`, `B3`…) e temas visuais por plano.
- Jogadores como bonecos e inimigos com silhuetas por tipo; os chefes têm emblemas próprios.
- Mover peças por toque, mouse ou teclado, com alcance de movimento; adicionar invocações aliadas ou inimigas e remover peças.
- Áreas de efeito na grade (cone, linha, círculo, quadrado e emanação), mostrando quem foi atingido.
- Dano aplicado de uma vez em várias criaturas do encontro.
- **Mapa para os jogadores:** o mestre exporta a cena por QR code, link ou código. O aparelho dos jogadores abre uma tela própria, sem armadilhas, criaturas escondidas nem nomes reais de inimigos.
- **Armadilhas no mapa:** o mestre arrasta para outro lugar e ativa quando quiser mostrá-las aos jogadores.
- **Mapa ao vivo:** com internet, o mestre abre uma sala, e os movimentos aparecem na hora nos dois lados, assim como as áreas de efeito fixadas. No escuro e na neblina, os jogadores só recebem o que o grupo enxerga.

**Tela inicial e ferramentas rápidas.**

- **Continuar expedição** e **Nova expedição** com um cartão por faixa. Ao fim de uma faixa, é possível avançar para a seguinte.
- **Rolar tesouros**, com as tabelas do livro e cristais.
- **Encontro avulso**, para montar um encontro com qualquer criatura do catálogo.
- **Cidade de Práxis**, um guia de mesa com mapa, áreas, serviços e rumores.
- **Tempo entre aventuras**, para treinamento, trabalho (sustento e fabricação) e busca.
- **Casas em Práxis**, para criar e acompanhar as bases do grupo em corte, cômodos, mobílias e manutenção.
- **Importar mapa**, para abrir no aparelho dos jogadores um mapa enviado pelo mestre.

**Salvamento.** A expedição é salva automaticamente no navegador e pode ser exportada e importada como arquivo de sessão (`.txt`), sem conta e sem servidor. Só o mapa ao vivo, opcional, usa internet (veja `api/README.md`). O app funciona offline e pode ser instalado como PWA.

O app é pensado para o tablet do mestre na mesa, com até seis jogadores. Iniciativa, turnos e condições ficam com a mesa.

## Desenvolvimento local

```bash
npm install       # dependências
npm run dev       # servidor local, só neste computador
npm run dev:tablet # servidor aberto na rede, para testar no tablet (só em rede de confiança)
npm run build     # versão de produção em dist/
npm run preview   # serve o build localmente
```

Cada push em `main` roda `npm test` e, se tudo passar, publica o app no GitHub Pages pelo workflow [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml).

## Estrutura resumida

```
src/
├── main.js                  # Entrada; liga a tela inicial, os serviços comuns e o modo da faixa
├── modes/                   # Modo de cada faixa: rótulos, salvamento e tela
├── floorRanges.js           # Faixas de andar e passagem entre elas
├── floorProfiles/           # Perfis 1–10, 11–20, 21–30 e 31–50
├── extendedExploration*.js  # Estado e UI dos andares 1 a 10
├── generator.js, appState.js, mapRenderer.js, nodeDialog.js  # Mapa em nodos (11 a 20)
├── forest*.js, chimeraCombat.js  # Cenas, atalho, tesouros e chefe da Floresta
├── archipelago*.js          # Estado, UI, ilhas e plantas dos andares 21 a 30
├── planes/                  # Planos Elementais (31 a 50): estado, telas, planos, mapas e chefes
├── tactical*.js             # Grade tática: terreno, peças, movimento, áreas, temas e mapa dos jogadores
├── encounter*.js, creatureSheet.js, challenge.js  # Composição, tela do encontro e cálculo de ND
├── creatureCatalog/         # Fichas do Livro Básico e de Ameaças de Arton, variantes por região e ecologia
├── missions/                # Geração e acompanhamento de missões
├── treasure/, economy/      # Rolagem de tesouros e valores de cristais
├── downtime/                # Tempo entre aventuras
├── houses/                  # Casas em Práxis: dados, regras, salvamento, desenho em corte e UI
├── praxis/                  # Cidade de Práxis
├── savedExpedition.js, session*.js  # Continuar, salvamento automático e arquivo de sessão
└── random.js                # RNG com seed (cyrb128 + sfc32)
```

A documentação técnica começa em [`ARCHITECTURE.md`](ARCHITECTURE.md), que indica por tarefa qual arquivo de [`docs/arquitetura/`](docs/arquitetura/) ler.

Outros documentos:

- [Progressão de níveis do grupo](PROGRESSAO_NIVEIS_GRUPO.md): referência oficial de campanha por faixa de andares.
- Requisitos por faixa: [1–10](REQUISITOS_ANDARES_1_A_10.md), [11–20](REQUISITOS_ANDARES_11_A_20.md) e [21–30](REQUISITOS_ANDARES_21_A_30.md).
- Documentos antigos de planejamento em [`docs/historico/`](docs/historico/).
- [Créditos](CREDITOS.md) dos ícones de terceiros e suas licenças.

## Perfis de andar

- `dungeon1to10`: exploração estendida, com ações por andar, tabela d100, efeitos mecânicos, mapas táticos, encontros finais e chefe do andar 10.
- `forest11to20`: mapa em nodos que representa uma área maior com rotas pré-geradas, missões e a Quimera.
- `archipelago-21-30`: dez ilhas com progressão por fragmentos e missões por tema.
- `planes31to50`: Planos Elementais (`mode: "planes"`), ainda com `preview: true`.

Para abrir uma faixa nova, siga [Modos e faixas novas](docs/arquitetura/modos.md#abrir-uma-faixa-nova).

## Testes e QA

Testes de regras e dados (Node):

```bash
npm test                  # todos os testes; o GitHub também roda antes de publicar
npm run test:floors-1-10
npm run test:floors-11-20
npm run test:missions
npm run test:archipelago
npm run test:planes
npm run test:ecology
npm run test:downtime
npm run test:treasure
npm run test:houses
```

Os demais `test:*` e os roteiros `qa:*` estão em [`package.json`](package.json). Os roteiros `qa:*` rodam os fluxos no Chrome com o servidor local ativo. Defina `QA_CHROME` se o executável não estiver em `/usr/bin/google-chrome`. Para testar o build e o cache offline, rode `npm run preview -- --port 4173` e `node scripts/qaForestMvp.mjs --production`.

## Próximos passos

- Planos Elementais: custos e avisos, validação em mesa e liberação da faixa ao grupo (remover `preview: true`).
- Validar a campanha completa em mesa.

### Desempenho do bundle

O build de produção gera um chunk JavaScript principal de cerca de 2.911 kB minificado e 780 kB após gzip (medido em 08/12/2026), acima do alerta de 500 kB do Vite. Tesouros, Práxis, Tempo entre aventuras e o mapa dos jogadores já carregam sob demanda. Isso não bloqueia nada, mas deve ser reavaliado se o primeiro carregamento ficar lento no tablet da mesa.

Soluções possíveis, a aplicar só depois de medir o impacto no tablet:

- carregar sob demanda, com `import()`, os perfis das faixas que não estão em uso, as missões e partes dos mapas táticos;
- separar módulos estáveis com `build.rollupOptions.output.manualChunks`;
- inspecionar a composição do bundle com um visualizador antes de escolher os pontos de divisão.

## Tormenta20 e direitos

Tormenta20 é um jogo da [Jambô Editora](https://jamboeditora.com.br). O Mega Dungeon é um projeto de fã, sem vínculo oficial com a Jambô nem aprovação dela.

As regras, fichas de criaturas, tabelas, nomes e textos de Tormenta20, inclusive os do *Livro Básico* e de *Ameaças de Arton*, pertencem à Jambô Editora e aos seus autores. Eles aparecem aqui só para uso na mesa, e quem for usar o app precisa dos livros.

O código do projeto não tem licença de uso: todos os direitos são reservados ao autor. Os ícones de terceiros seguem as próprias licenças, listadas em [`CREDITOS.md`](CREDITOS.md).
