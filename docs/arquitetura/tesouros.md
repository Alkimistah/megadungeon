# Tesouros

[Índice da arquitetura](../../ARCHITECTURE.md)

A modal **Tesouros** rola tesouros e consulta as tabelas passo a passo. Regras, decisões do PO e critérios de validação estão em `docs/superpowers/specs/2026-11-20-rolagem-de-tesouros-design.md`. Os ajustes feitos após o uso no tablet estão em `docs/superpowers/specs/2026-11-20-ajustes-tesouros-design.md`, e o acabamento das abas, da cascata e do pré-cache offline em `docs/superpowers/specs/2026-11-21-acabamento-tesouros-design.md`.

- **Entrada.** Um botão no cabeçalho, com o ícone de baú aberto e junto aos acessos de encontros manuais e missões, abre a modal. Ela ocupa a tela inteira, como a modal do nodo, e as cores seguem o tema do perfil de andares selecionado.
- **Abas.** Seletor segmentado: **Gerar tesouros** e **Rolar na mesa**. É um controle único, com borda e cantos arredondados; a opção ativa fica preenchida com a cor de ação do tema, e o painel abaixo tem borda própria com os quatro cantos arredondados.
- **Aba Gerar tesouros.** Uma linha por rolagem, com ND, Quantidade (1 a 99), Tipo (Padrão, Metade ou Dobro) e o campo **Rolar**: **Itens e dinheiro**, **Só itens** ou **Só dinheiro**, sem legenda abaixo. Uma linha também pode apontar para uma tabela específica, inclusive as listas de outros livros; uma tabela específica escolhida explicitamente não recebe ponderação. **Rolar tudo** gera o lote: cada tesouro aparece numerado, com a cascata de passos (valor rolado, linha obtida, tabela seguinte e “Livro sorteado”, quando houve ponderação). Cada passo mostra também a página do livro ao lado do nome da tabela, entre parênteses: **(p. N)** no Livro Básico e **(<Livro> p. N)** nos outros livros.
- **Pesos entre livros.** Só nesta aba e só para cadeias que partem da Tabela 8-1: quando uma rolagem cai numa tabela secundária que outros livros ampliam, há 70% de chance para o Livro Básico e 30% para as listas dos outros livros, divididos na proporção do número de itens elegíveis de cada uma. Serviços de Heróis e Deuses (casamento, cerimônia religiosa, sacramento, condecoração militar, favor da pessoa amada) ficam fora do sorteio ponderado da Tabela 8-3, mas continuam nas listas para “Tabela específica”. As regras estão em `src/treasure/bookWeights.js` e são aplicadas pela fonte aleatória (`resolveWithDice`).
- **Rodapé do lote.** Cada item traz preço e componentes com livro e página (base, melhorias, material, encantos). Riquezas e itens ficam em seções separadas, com **Total em riquezas: T$ X** abaixo da lista de riquezas. O rodapé traz moedas, riquezas, itens e a linha **Valor total (dinheiro + riquezas): T$ Y**. Não há faixa fixa de totais.
- **Restrições dos itens superiores.** `src/treasure/itemRules.js` confere as regras do Capítulo 3 e as dos outros livros. Madeira Tollon só vai em armas de madeira, escudos leves e esotéricos. Mira telescópica só vai em armas de disparo, exceto fundas. Delicada só vai em armaduras pesadas. Reforçada e delicada não podem estar juntas, nem maciça e precisa. Alguns itens não aceitam material especial. Quando uma regra recusa um resultado, a melhoria ou o d6 do material é rolado de novo, e a cascata mostra o motivo, nas duas abas. As listas de armas de madeira e de escudos leves estão em `docs/superpowers/specs/2026-11-21-restricoes-melhorias-design.md`.
- **Preços.** `src/treasure/tables/prices.js` monta o preço de cada item: itens comuns pelas Tabelas 3-3, 3-5 e 3-6 do Capítulo 3; itens superiores somam as melhorias da Tabela 3-7 e o material da Tabela 3-9; itens mágicos encantados somam os encantos da Tabela 8-7; itens dos outros livros usam o preço impresso nas próprias listas.
- **Aba Rolar na mesa.** Os dados são rolados na mesa e o resultado é digitado na modal. Um tesouro por vez, a partir de uma tabela inicial (a 8-1 pede ND e coluna), com dois modos:
  - **Rolagem completa do livro (Tabela 8-1).** Em cada passo, a modal mostra a tabela daquele passo com as faixas de d% e destaca a linha obtida, dispensando a consulta às páginas. A coluna padrão é "Dinheiro e itens": a cadeia de dinheiro e depois a de itens, em histórico contínuo (também há "Só dinheiro" e "Só itens"). As linhas da tabela usam o texto impresso no livro. Ao fim, mostra o quadro completo de dinheiro, riquezas e itens. Segue só o Livro Básico, porque os dados físicos usam as faixas impressas.
  - **Pesquisa avulsa.** Qualquer outra tabela. Mostra só o resultado, com preço, livro e página, sem o quadro de dinheiro, riquezas e itens.

  Expressões de dados aceitam o total digitado ou um botão de rolagem. Encantos ou melhorias repetidos e linhas 2D pedem novo valor, com a explicação. “Nova consulta” reinicia.

## Loot do combate

A janela **Loot** lista o que os inimigos derrotados deixam. Ela não rola nada: o mestre rola os tesouros na mesa ou na modal Tesouros.

- **Quando abre.** Sozinha, quando o último inimigo chega a 0 PV, na página do encontro ou no mapa tático; e a qualquer hora pelo botão **Loot**, ao lado do ND do combate ou na aba Ficha do mapa. Só o mestre vê.
- **Derrotados.** Quem está com 0 PV já vem marcado. O que o mestre marca ou desmarca à mão vale por cima dos PV até o encontro mudar.
- **Lista.** Linhas iguais são somadas, sem dizer de quem vieram, do maior ND para o menor, em três grupos: tesouros, cristais, e materiais e itens com a regra de extração.
- **Cristais (regra do PO, 24/12/2026).** Todo inimigo morto deixa um cristal do próprio ND. Azul para todos; verde ×5 para os chefes dos andares 10, 20, 30, 40 e 50; verde ×2 para os guardiões das ilhas e os chefes do 35 e do 45. Quando o guardião é um grupo, todos os principais deixam verde (ND do mais forte ou 1 abaixo), e os lacaios, azul. O cristal irregular é do PO e não aparece.
- **Código.** `src/combatLoot.js` lê o campo `treasure` das fichas e soma; `src/combatLootView.js` é a janela. Ficha nova: `npm run test:combat-loot` confere se nada do texto se perde.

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
- `treasureDialog.js`: a modal com as abas Gerar tesouros e Rolar na mesa. As duas abas usam um único `renderStep` privado para desenhar os passos da cascata. A modal é importada sob demanda na primeira abertura, e `prefetchTreasureModule` em `quickTools.js` a carrega em tempo ocioso.

Testes: `npm run test:treasure` roda o motor, as tabelas e o lote. `npm run test:sw` testa os helpers do pré-cache de `build/swPrecache.js`. `npm run qa:treasure` roda o roteiro Playwright contra um servidor (`QA_APP_URL`). `npm run qa:treasure-offline` abre a modal offline contra o build de produção, com um cenário de primeira visita.

Pré-cache offline: o plugin `swPrecachePlugin` em `vite.config.js` reescreve `dist/sw.js` ao fim do build, com a lista `PRECACHE` dos arquivos gerados e o nome de cache `mega-dungeon-<BUILD_ID>`. Na instalação, o service worker pré-carrega tudo, então o app funciona offline já na primeira visita. Em `vite dev`, `public/sw.js` roda com lista vazia (BUILD_ID "dev").

Ilhas do arquipélago: as imagens publicadas são WebP de 512 px em `public/assets/icons/islands/`. Os SVGs originais ficam em `assets-src/islands/`, que não é publicada, e `npm run build:islands` refaz a conversão a partir deles. Com isso, o build caiu de cerca de 15 MB para 4 MB. Veja `docs/superpowers/specs/2026-11-21-ilhas-webp-e-quantidade-design.md`.

Quantidade inválida: na aba Gerar tesouros, o erro limpa o lote anterior e marca o campo inválido até ser corrigido.

## Cristais

- **cristais na aba Gerar tesouros** (`docs/superpowers/specs/2026-11-21-cristais-design.md`):
  - a origem **Cristais** tem ND, Cor (Azul por padrão; Verde vale 5× e Irregular 10×, marcado como estimativa) e Quantidade, e convive com as outras linhas do lote;
  - o bloco de cristais fica logo abaixo de Dinheiro, com **Total em cristais**, e o valor total passa a somar os cristais;
  - **Dividir entre jogadores?**, de 1 a 10, mostra **Por jogador**, com o valor arredondado para baixo e o resto informado;
  - a tabela de `src/economy/crystalValues.js` vai agora até o ND 20. Isso também corrige as recompensas de missão acima do ND 10, que antes ficavam zeradas no ND 11.
