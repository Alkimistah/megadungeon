# Requisitos — Andares 1 a 10

Regras da Masmorra como estão no app. O planejamento original, com as alternativas descartadas, está no [histórico](docs/historico/PLANEJAMENTO_ANDARES_1_A_10.md). O código está descrito em [Masmorra](docs/arquitetura/masmorra.md).

## Princípios

- A unidade da exploração é o andar. O labirinto é um medidor de progresso e tensão, não uma planta.
- O mestre pode rolar dados físicos ou deixar o app rolar. O app registra o estado e não substitui o julgamento do mestre.
- O grupo começa no nível 1 e chega no máximo ao 4. CDs, NDs, armadilhas e recompensas ficam nesse patamar.
- Só entram as criaturas da lista do andar (`allowedCreatureIdsByFloor`), que é cumulativa: cada andar mantém as anteriores e acrescenta novas.
- As cenas são internas: sem clima nem terreno externo.

## Exploração (andares 1 a 9)

Cada andar é um teste estendido.

| Andar | Sucessos | Limite de falhas | CD base | Minutos base |
|---|---|---|---|---|
| 1 | 3 | 5 | 12 | 1 |
| 2 | 3 | 5 | 13 | 2 |
| 3 | 3 | 4 | 14 | 3 |
| 4 | 4 | 4 | 15 | 4 |
| 5 | 4 | 4 | 16 | 5 |
| 6 | 4 | 3 | 17 | 6 |
| 7 | 5 | 3 | 18 | 7 |
| 8 | 5 | 3 | 19 | 8 |
| 9 | 5 | 2 | 20 | 9 |

### Ações

- Cada andar oferece 10 ações no formato `Perícia: Ação`, cada uma com modificador de CD e de tempo.
- Na mesa, a regra é um teste por jogador por andar. O app não controla quem fez cada teste.
- Uma ação usada fica bloqueada até o fim ou o reset do andar, seja qual for o resultado. Outra ação da mesma perícia continua disponível.
- O teste consome o tempo base do andar vezes o multiplicador da ação, arredondado e de no mínimo 1 minuto.
- O app mostra a CD final antes do teste, já com os efeitos pendentes.

### Resultado

| Resultado | Efeito |
|---|---|
| Sucesso | +1 sucesso |
| Sucesso crítico ou margem 5+ | +1 sucesso e remove 1 falha, se houver |
| Falha | +1 falha e uma rolagem d100 |
| Falha crítica ou margem 5+ | +1 falha e duas rolagens d100 |

- O d100 pode ser automático ou digitado, e a cena mostra a origem.
- O d100 escolhe a categoria na tabela da faixa de andares: evento de exploração, presságio, encontro fácil, médio ou difícil, obstáculo ou armadilha, anomalia, ou tesouro.
- Encontro e armadilha já saem prontos, com fichas, ND conferido e mapa tático.

### Limite de falhas

Ao atingir o limite, a cena da última falha continua ativa. O andar só volta ao início, com sucessos, falhas e ações zerados, quando o mestre confirma.

### Fosso

Armadilhas de fosso nos andares 1 a 9 oferecem uma descida. Resolvida a cena, o grupo pode cair para o andar seguinte, sem o encontro final, ou contornar o fosso e continuar. Se as falhas já tinham chegado ao limite, contornar leva ao reset do andar. Se os sucessos já estavam completos, contornar abre o encontro final na hora.

### Avanço

- Com os sucessos completos, começa o encontro final. Só depois de resolvido o próximo andar é liberado.
- Não há retorno a andares anteriores.
- O andar inicial pode ser escolhido enquanto a exploração está intacta. Depois da primeira ação, o seletor fica travado.

## Eventos, presságios e anomalias

Os resultados abaixo têm efeito automático. O app avisa quando o efeito surge e quando se cumpre. Os outros são narrativos e ficam com o mestre.

| Resultado | Efeito |
|---|---|
| Sala se reconstrói sozinha | −1 sucesso |
| Corredor troca de lugar | −1 ou +1 sucesso, por sorteio |
| Corredor encurta | +1 sucesso |
| Rota circular evidente | −1 falha |
| Vozes repetem frases do grupo | +1 na CD do próximo teste mental ou social |
| Sombras agem com atraso | +1 na CD do próximo teste de Intuição ou Vontade |
| Cheiro de ácido, sangue ou ferrugem | −2 na CD do próximo teste apropriado |
| Corrente de ar diferente | −2 na CD do próximo teste de Percepção ou Sobrevivência |
| Visão do andar seguinte | −2 na CD do primeiro teste do próximo andar |
| Sangue ainda fresco | Os inimigos da próxima cena começam com 75% dos PV |
| Som de patrulha; Teias, ossos ou marcas de lâmina | O grupo tem posições de vantagem na próxima cena |
| Passagem estreita | Um personagem começa isolado na próxima cena |
| Cristais falsos brilham | O grupo começa ao lado da ameaça na próxima cena |
| Gravidade falha por instantes | Reflexos contra a CD do andar, ou dano: 1d6 (andares 1–2), 2d6 (3–4), 3d6 (5–6) ou 4d6 (7–9) |
| Parede respira lentamente | Fortitude contra a CD do andar, ou enjoado no próximo combate |

## Encontro final do andar

- É obrigatório e concede XP integral. Garante ganho em todo andar, com poucas ou muitas falhas na exploração.
- São 25 cenas curadas, 5 por faixa de andares (1–2, 3–4, 5–6, 7–8 e 9), com um gimmick por andar por cima. O gimmick só aparece quando a composição atende às condições dele.
- A cena pode ser combate, combate com armadilha, obstáculo, ou negociação. O mestre pode sortear outra cena da mesma faixa.
- Toda cena é explícita: criaturas com ficha do catálogo, armadilha exata, posição no mapa e regras de rodada quando houver. A fonte é `src/floorProfiles/dungeon1to10FinalEncounters.js`.
- O ND respeita o máximo do andar, contando os reforços. A cena concede tesouro padrão do ND. Em combate ou armadilha, ele se soma ao que as criaturas soltam; nas outras cenas, depende do sucesso do grupo.
- Reforços são proibidos nos andares 1 a 4. Do 5 ao 9, no máximo 1 criatura ou enxame a cada 2 rodadas, com total por cena. Crias geradas por habilidade de ficha não contam.
- Sinais da Matriarca (teias, ovos, crias) aparecem a partir do andar 7.

## Mapas táticos

| Cena | Tamanho |
|---|---|
| Encontros e armadilhas sorteados | 16×12, a partir de 12 plantas |
| Encontros finais | 14×10, um mapa fixo por cena |
| Sala da Matriarca | 20×14, fixo |

- As plantas são: corredor reto, beco sem saída, corredor em L, cotovelo duplo, junção em T, encruzilhada, corredor para salão, salão em zigue-zague, corredor com uma sala lateral, com duas, corredores paralelos e duas salas em sequência.
- O mapa mostra exatamente as criaturas e armadilhas da composição.
- Os corredores principais têm 2 quadrados de largura. O grupo começa junto à abertura de chegada, em 4 quadrados vizinhos.
- Grupo e inimigos não começam lado a lado, salvo quando a cena pede. Sempre há uma rota entre eles.
- As armadilhas são zonas que bloqueiam ou pressionam o caminho, desenhadas conforme a ameaça: fosso, teia, projétil, runa, gás ou desabamento. Não cobrem todas as rotas.
- A legenda traz só o que está no mapa. As cores vêm do tema do perfil (`tacticalColors`).
- O mestre pode sortear outra planta para os encontros do d100. Os mapas fixos não mudam.

## Andar 10: a Matriarca Aracnídea

- Abre direto na sala da chefe, sem testes de exploração. O ND é 4, fixo.
- A luta tem crias desde o início, ovos que eclodem como reforços e teias como terreno difícil e perigo ativo. Oito pilares dão cobertura.
- O grupo começa alinhado ao centro da entrada. A Matriarca ocupa 2×2 perto da saída, cercada por uma área 4×4 de teia. Os quatro cantos têm zonas 3×3 de teia com ovos.
- A recompensa principal é o cristal verde: um tesouro sem efeito mecânico, que vale o dobro ou o quádruplo de um cristal azul de mesmo ND, à escolha da mesa.
- Vencida a chefe, o app mostra a conclusão da faixa. Os andares 11 a 20 começam pelo perfil deles.

## Persistência

A expedição guarda o andar, a fase, sucessos, falhas, ações usadas, tempo, efeitos pendentes, log recente e as cenas em curso, com encontro e mapa. O dano nas criaturas e as criaturas extras voltam ao recarregar o app, mas não vão para o arquivo exportado. Salvamentos antigos, sem as cenas, continuam abrindo: o encontro final pendente é sorteado de novo.

## Apresentação

- Labirinto abstrato com um segmento por sucesso e as falhas como marcas de instabilidade. A porta final ganha destaque no encontro final.
- Tema de pedra escura, com azul para a magia da masmorra, verde só para itens raros e a recompensa da chefe, e mais teias do andar 7 em diante.
- Leitura rápida na mesa: poucos elementos decorativos.
