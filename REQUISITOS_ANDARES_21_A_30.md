# Requisitos — Andares 21 a 30

Regras do Arquipélago como estão no app. A faixa está completa desde 29/11/2026. O planejamento original, com as alternativas descartadas, está no [histórico](docs/historico/PLANEJAMENTO_ANDARES_21_A_30.md). O código está descrito em [Arquipélago](docs/arquitetura/arquipelago.md).

## Princípios

- A unidade da exploração é a ilha. O grupo escolhe a ordem das ilhas abertas, sem progressão linear.
- Cada ilha tem identidade própria: tema, setores, elenco, plantas, guardião e uma missão em destaque.
- O mestre registra os resultados. O app guarda progresso, encontros e recompensas e não decide a narrativa. Cristais, XP e inventário ficam com o mestre.
- O mapa principal é estratégico. Mapas táticos existem só nas cenas: setores, Centro, emboscada e missões.
- O grupo começa a faixa no nível 7 e chega no máximo ao 10. A referência é subir para 8, 9 e 10 com 4, 7 e 9 fragmentos.

## Mapa e desbloqueio

```text
               [30]
          [28]      [29]
      [25]    [26]      [27]
  [21]    [22]    [23]      [24]
```

| Ilhas | Abrem com |
|---|---|
| 21 a 24 | Desde o início |
| 25 a 27 | As quatro iniciais concluídas |
| 28 e 29 | As três intermediárias concluídas |
| 30 | Os 9 fragmentos |

- Cada ilha concluída de 21 a 29 concede um fragmento do mapa de rotas.
- Com **Caminhos desconhecidos** ligado, as fileiras bloqueadas ficam ocultas e toda ilha inédita, incluindo a 30, usa número e ícone genérico até o desembarque. Desligado, o mestre pode abrir a prévia de qualquer ilha e consultar os setores sem gastar o dia.
- O ícone do barco fica na última ilha explorada. Durante a visita, **Retornar ao barco** aparece acima da barra de ferramentas e no rodapé da ficha da ilha, onde se alterna com **Explorar ilha**.
- Ícones de ilhas visitadas ou em andamento são brancos; os das concluídas, esverdeados.

## Dia de exploração e descanso

- Explorar uma ilha consome 8 horas e o esforço do dia. Outra exploração exige descansar no barco.
- As 8 horas já incluem aproximação, desembarque e retorno. Não há teste nem evento de viagem entre ilhas.
- O descanso devolve o esforço e zera o tempo exibido. Antes dele pode haver uma emboscada (abaixo).
- Com o combate do Centro iniciado, o grupo só sai por vitória ou derrota.

### Clima do dia

Cada ilha tem um clima por dia. Ele vale para os setores, o Centro e as missões daquela visita. No descanso, todas as ilhas sorteiam outro.

Toda ilha tem 45% de chance de clima normal. Os outros climas combinam com o conceito dela. Quando o nome é próprio da ilha, a regra usada aparece entre parênteses, e o número é a chance em 100.

| Ilha | Climas além do normal |
|---|---|
| Ilha Tropical | Chuva de verão (Chuva) 22, Calor abafado (Calor) 12, Vento de monção (Vento forte) 10, Névoa da mata (Neblina) 6, Tempestade tropical (Tempestade) 5 |
| Ilha Manguezal | Garoa morna (Chuva) 20, Névoa do lodo (Neblina) 20, Calor úmido (Calor) 10, Tempestade tropical (Tempestade) 5 |
| Atol Circular | Vento do mar aberto (Vento forte) 20, Pancada de chuva (Chuva) 15, Sol a pino (Calor) 10, Ventania (Vendaval) 6, Tempestade no mar (Tempestade) 4 |
| Costa do Coral | Vento marinho (Vento forte) 20, Pancada de chuva (Chuva) 17, Maresia densa (Neblina) 10, Sol a pino (Calor) 4, Tempestade no mar (Tempestade) 4 |
| Ilha dos Náufragos | Vento contra a costa (Vento forte) 18, Chuva fria (Chuva) 15, Neblina costeira (Neblina) 12, Ventania (Vendaval) 6, Tempestade no mar (Tempestade) 4 |
| Ilha de Algas Gigantes | Neblina salgada (Neblina) 18, Chuva miúda (Chuva) 17, Vento marinho (Vento forte) 14, Ventania (Vendaval) 4, Tempestade no mar (Tempestade) 2 |
| Ilha de Névoa | Bruma cerrada (Neblina) 45, Bruma gelada (Frio) 10 |
| Ilha-Cemitério de Navios | Neblina entre os cascos (Neblina) 20, Vento nos mastros (Vento forte) 15, Chuva salgada (Chuva) 14, Ventania (Vendaval) 4, Tempestade no mar (Tempestade) 2 |
| Ilha Vulcânica | Bafo da caldeira (Calor) 18, Chuva de cinzas (Neve) 15, Fumaça da cratera (Neblina) 12, Tempestade de cinzas (Tempestade) 6, Chuva de pedra-pomes (Granizo) 4 |
| Navio Abandonado | Vento contrário (Vento forte) 22, Neblina sem lua (Neblina) 18, Chuva da última viagem (Chuva) 10, Temporal da travessia (Tempestade) 5 |
| Ilha das Ruínas Ciclópicas | Chuva nas pedras (Chuva) 17, Vento entre as pedras (Vento forte) 17, Maresia densa (Neblina) 14, Ventania (Vendaval) 5, Tempestade no mar (Tempestade) 2 |
| Ilha-Labirinto de Cavernas Marinhas | Sopro das cavernas (Vento forte) 22, Névoa de maresia (Neblina) 20, Chuva infiltrada (Chuva) 13 |
| Ilha Tomada por Piratas | Vento do mar (Vento forte) 17, Pancada de chuva (Chuva) 17, Neblina do ancoradouro (Neblina) 11, Ventania (Vendaval) 6, Tempestade no mar (Tempestade) 4 |
| Ilha Sagrada | Chuva mansa (Chuva) 20, Névoa dos espíritos (Neblina) 18, Vento dos pilares (Vento forte) 17 |
| Ilha de Maré Impossível | Chuva que sobe (Chuva) 18, Vento em círculos (Vento forte) 17, Vapor das inversões (Neblina) 11, Ventania às avessas (Vendaval) 6, Tromba-d'água (Furacão) 3 |
| Ilha de Cristal | Vento cantante (Vento forte) 17, Névoa prismática (Neblina) 15, Luz escaldante (Calor) 15, Chuva de farpas (Granizo) 8 |
| Iceberg | Frio polar (Frio) 18, Nevasca (Neve) 14, Vento glacial (Vento forte) 10, Ventania de gelo (Vendaval) 5, Névoa gelada (Neblina) 4, Granizo 4 |
| Ilha Flutuante | Vento de altitude (Vento forte) 23, Rajadas do vazio (Vendaval) 15, Nuvem baixa (Neblina) 12, Chuva de altitude (Chuva) 5 |
| Ilha de Tempestades Eternas | Tempestade de raios (Tempestade) 22, Chuva grossa (Chuva) 15, Vendaval 14, Furacão 4 |
| Ilha Viva | Respiração da ilha (Vento forte) 20, Hálito úmido (Neblina) 18, Febre da ilha (Calor) 10, Suor da couraça (Chuva) 7 |
| Ilha de Sal e Ossos | Vento de sal (Vento forte) 20, Sol no sal (Calor) 15, Nuvem de sal (Neblina) 12, Tempestade de sal (Vendaval) 8 |
| Ilha Elemental | Vento do planalto (Vento forte) 13, Onda de brasas (Calor) 12, Sopro da geleira (Frio) 12, Nevasca errante (Neve) 8, Vapor do encontro (Neblina) 6, Choque dos elementos (Tempestade) 4 |
| Ilha dos Dinossauros | Chuva torrencial (Chuva) 18, Calor da selva (Calor) 14, Névoa do vale (Neblina) 12, Vento no vale (Vento forte) 6, Tempestade tropical (Tempestade) 5 |

- Antes de desembarcar, o grupo pode avaliar o clima com Percepção ou Sobrevivência, na CD base da ilha. Com **Caminhos desconhecidos**, o clima fica oculto até o desembarque ou até o mestre tocar em **Revelar clima**.
- O clima aparece na janela da ilha, nas fichas dos setores e do Centro e nos mapas táticos. O mestre aplica o efeito e decide se ele alcança lugares fechados ou submersos.
- O clima não muda o ND, o elenco nem a recompensa.
- Em expedições de antes desta regra, a exploração em andamento segue com clima normal até o descanso.

### Emboscada no barco

O grupo pode sofrer uma emboscada noturna no barco. A rolagem ocorre uma vez ao tentar descansar depois de gastar o esforço do dia. A chance começa em 15% e sobe 5 pontos percentuais por fragmento, até 60%.

| Fragmentos | Chance | ND |
|---|---|---|
| 0–3 | 15%–30% | 6 |
| 4–6 | 35%–45% | 7 |
| 7–8 | 50%–55% | 8 |
| 9 | 60% | 9 |

A emboscada sorteia uma categoria entre aquáticos, voadores, piratas e criaturas da última ilha visitada, onde a liburna está ancorada. A quarta opção depende de haver elenco local. O mesmo sorteador dos setores gera a composição no ND da noite. Se uma categoria não consegue montar um grupo válido para aquele ND e mapa, o sorteio tenta as demais. Clima normal, neblina, vento forte ou chuva é sorteado para a cena e exibido no painel e no mapa.

O mapa mostra o convés estreito com proa afilada, mastro da vela quadrada e toldo na popa. Inimigos que dependem de água começam junto ao casco, os que precisam de chão entram no convés e voadores podem começar nas duas superfícies. O sorteio confere se todas as peças cabem na área inicial. O mestre conclui a emboscada para zerar o tempo do dia, liberar a próxima exploração e aplicar as regras normais de progresso dos setores.

Antes de registrar dano ou ajustar o combate, o mestre pode rerrolar as criaturas no rodapé da lista. A rerrolagem gera outro grupo no mesmo ND e mantém o clima e a ilha de ancoragem. O código de sessão guarda a noite, a composição e os ajustes de combate.

## Setores e Centro

| | Iniciais | Intermediárias | Avançadas |
|---|---|---|---|
| Setores | 4 | 6 | 8 |
| Setores que aplicam penalidade ao guardião | 4 | 4 | 4 |
| Setores que removem um bônus do guardião | — | 2 | 4 |

- Os setores são explorados em ordem livre. Cada um recebe um objetivo por seed: combate ou teste estendido.
- O mestre registra sucesso ou falha, e os dois contam para abrir o Centro. O sucesso concede uma vez a indicação de XP e tesouro e aplica a penalidade ou remove o bônus ligado ao setor.
- O Centro abre com todos os resultados. O app sorteia uma das composições da ilha e a mantém na expedição. O mestre confere as fichas já ajustadas antes de confirmar o combate.
- A vitória conclui a ilha e concede o fragmento. Na derrota, o grupo morre e a expedição na faixa acaba, em qualquer ilha. Não há nova tentativa. O app pede confirmação antes de registrar e depois só oferece encerrar.
- Só a derrota na luta contra o guardião encerra a faixa. Falhar ou desistir de um setor, deixar um tesouro para trás ou voltar ao barco antes do guardião não encerra nada: a falha conta como resultado do setor, o guardião fica sem aquele enfraquecimento, e a exploração segue.
- O progresso dos setores persiste depois do descanso. No retorno, cada setor resolvido soma 10% de chance de que um setor sorteado reabra com outro objetivo. O Centro fica bloqueado até o novo resultado, que substitui o enfraquecimento anterior. As recompensas já recebidas continuam registradas.
- O mestre pode rerrolar os combates de setor antes de registrar dano ou ajustes, no mesmo ND e com o mesmo elenco.

### ND dos encontros

O ND é o do encontro inteiro.

| Faixa | Combates de setor | Guardião |
| --- | ---: | ---: |
| Ilhas iniciais (21–24) | 6 | 8 |
| Ilhas intermediárias (25–27) | 7 | 9 |
| Ilhas avançadas (28–29) | 8 | 10 |
| Ilha dos Dinossauros (30) | 10 | 11 (Rei Tirano) |

### Penalidades e bônus do guardião

As quatro ilhas iniciais sorteiam quatro penalidades distintas do conjunto compartilhado de 16. O sorteio considera as proteções do guardião e fica salvo na expedição. As penalidades só afetam a criatura principal, e um setor reaberto mantém a penalidade sorteada.

- A ficha aplica automaticamente as penalidades de PV máximos, Defesa, Iniciativa e testes de resistência.
- As vulnerabilidades de ácido, eletricidade, fogo e frio acrescentam 50% ao dano do tipo correspondente antes da RD. O mestre calcula o dano final antes de lançá-lo na ficha.
- O mestre aplica a redução de proteção indicada ou a condição de primeiro turno. As condições possíveis são abalado, atordoado, caído, desprevenido, lento, ofuscado e vulnerável.

### Tesouro escondido

Em novas expedições, cada setor das nove ilhas de exploração tem 1% de chance de começar como **Tesouro escondido**. O achado ocupa um setor, conta como resultado para abrir o Centro e preserva as proteções e penalidades do guardião. Recuperá-lo rola uma recompensa padrão no ND base da ilha (8, 9 ou 10). A recompensa fica salva e é concedida uma vez por setor. Se o setor reabrir, recebe uma variante normal. O sorteio é independente por setor.

## Temas das ilhas

A seed sorteia os temas dentro de cada fileira. São 8 temas iniciais para 4 vagas, 8 intermediários para 3 vagas e 6 avançados para 2 vagas, em `themePools` de `src/floorProfiles/archipelago21to30.js`. A Ilha dos Dinossauros é fixa no andar 30.

### Iniciais (21 a 24)

#### Tropical

A Ilha Tropical usa quatro setores em torno de um templo escalonado. A calçada inundada, os terraços de cultivo, a Praça do Templo e o observatório têm quatro variantes cada, três próprias das ruínas e uma reutilizável. O Centro sorteia e salva um de três guardiões ND 8. A Sentinela do Sol usa o Golem de Nor Grande, o Defensor do Templo usa o Defensor Rochoso e a Serpe do Disco Solar usa a Serpe Anciã. Os sucessos nos setores enfraquecem o guardião sorteado.

#### Manguezal

O Manguezal tem 19 variantes entre o Canal das Raízes, a Comporta do Lodaçal, o Posto da Vazante e o Santuário das Oferendas. O Centro sorteia Catóblepa, Elemental do Veneno Médio ou Capitão Homem-Piranha com Tempestade de Lagartos. São 12 combates de ND 6 e sete testes estendidos de ND 2 ou 3. Cada setor começa com 70% de chance de combate. Os combates concedem o XP do encontro e o tesouro indicado nas fichas das criaturas. Os testes indicam XP e tesouro conforme seu ND. A recompensa de sucesso é registrada uma vez por setor.

#### Atol Circular

O Atol Circular tem quatro setores. O Banco da Vazante, o Canal da Enchente, o Destroço na Areia e o Poço da Lagoa têm quatro variantes cada, incluindo uma compartilhada. Em expedições novas, o Centro sorteia Água-viva Gigante, Capitão do Conclave Pirata ou a Rainha da Lagoa (Selako-Tigre adaptada), em composições de ND 8. Expedições que já tinham sorteado o Armento de Burafontes mantêm o confronto original.

#### Costa do Coral

A Costa do Coral tem quatro setores. O Jardim de Corais, a Parede do Recife, as Grutas Inundadas e o Santuário das Pérolas têm quatro variantes cada, incluindo uma compartilhada. O Centro sorteia uma de três composições ND 8: O Senhor do Arco (Elfo-do-Mar adaptado), Lula-Rainha do Recife ou Reishid do Recife.

#### Náufragos

A Ilha dos Náufragos é a ilha dos Acendedores, um bando que mantém um farol falso para atrair navios ao recife e saquear os destroços. Ela tem quatro setores. A Praia dos Destroços, o Acampamento dos Remendados, a Nascente da Encosta e a Gruta dos Mapas têm quatro variantes cada, incluindo uma compartilhada. Os combates são de ND 6 e usam só a lista de criaturas da ilha. O Centro sorteia um de três guardiões ND 8. O Último Legionário (Legionário Insano), o Senhor dos Acendedores (Cavaleiro Desonrado com Bando Pirata) ou o Primeiro Náufrago (versão de guardião do Afogado). A arena do Centro é o Farol dos Acendedores. Cada combate tem planta própria. O Acampamento dos Remendados tem dois combates. O Farol é uma torre com a lente no centro. A regra da lente vale só para o Primeiro Náufrago e aparece na ficha dele: uma personagem adjacente à lente gasta uma ação padrão para expor a aparição à luz do dia, e ela fica debilitada até o fim do próximo turno dela. A missão em destaque é o resgate dos sobreviventes do Estrela-d’Alva.

#### Algas Gigantes

A Ilha de Algas Gigantes é uma floresta de frondes que sobe do fundo do mar, onde pastores de algas cuidam do que vive entre elas e predadores caçam nas sombras. Ela tem quatro setores. A Muralha das Frondes, o Viveiro dos Pastores, o Banco das Gavinhas e os Cascos Engolidos têm quatro variantes cada, incluindo uma compartilhada. Os combates são de ND 6 e usam só a lista de criaturas da ilha. Cada combate tem planta própria, montada em volta das frondes, dos canais e da água. O Centro sorteia um de três guardiões ND 8: a Isca do Coração (Khovantir), a Maré Urticante ou o Pastor das Frondes. A arena do Centro é o Coração das Frondes. A missão em destaque é a coleta da seiva das frondes antigas.

#### Névoa

A Ilha de Névoa é uma ilha coberta de bruma, onde ecos falsos chamam os viajantes e os Ouvintes da Bruma, um culto que repete as palavras de uma voz oculta, esperam por quem se perde. Ela tem quatro setores. O Cais das Vozes, a Aldeia dos Ouvintes, o Charco das Luzes e o Cemitério dos que Esperam têm quatro variantes cada, incluindo uma compartilhada. Os combates são de ND 6 e usam só a lista de criaturas da ilha. Cada combate tem planta própria, montada em volta do cais, das casas, do lodo e das lápides. O Centro sorteia um de três guardiões ND 8: o Sineiro (versão de guardião do Fantasma), os Rostos Emprestados (quatro Duplos) ou o Mestre dos Ouvintes (Necromante com três Falsos Videntes e dois Zumbis fantasmagóricos). A arena do Centro é o Campanário da Bruma. A regra Memento do Sineiro vale só para o Sineiro e aparece na ficha dele: uma personagem adjacente ao sino rachado gasta uma ação padrão em duas rodadas diferentes para tocá-lo. Depois da segunda badalada, o fantasma pode ser destruído normalmente. Se ele chegar a 0 PV antes disso, some e volta no início da rodada seguinte, adjacente ao sino, com todos os PV. A missão em destaque é a investigação do que houve com o último barco do sineiro.

#### Cemitério de Navios

A Ilha-Cemitério de Navios é um monte de cascos encalhados e empilhados, onde os Desmanchadores, um bando de gnolls, desmontam navios mortos e tiram deles o que ainda vale algo. Ela tem quatro setores. As Proas Encalhadas, os Porões Alagados, o Convés dos Desmanchadores e o Casco da Carranca têm quatro variantes cada, incluindo uma compartilhada. Os combates são de ND 6 e usam só a lista de criaturas da ilha. Cada combate tem planta própria, montada em volta dos conveses, das pranchas, da água e das escotilhas. O Centro sorteia um de três guardiões ND 8: o Capitão dos Ossos (versão de guardião do Amálgama Esqueleto), o Tesouro que Morde (dois Mímicos) ou o Caçador de Cabeças (Gnoll Caçador de Cabeças, sozinho). A arena do Centro é a Nau Capitânia. A missão em destaque é a recuperação da bandeira da frota do almirante. Com esta ilha, a fileira inicial está completa: todos os seus temas já entram no sorteio.

### Intermediárias (25 a 27)

#### Ruínas Ciclópicas

A Ilha das Ruínas Ciclópicas é a primeira ilha intermediária no formato novo, com seis setores de dois combates e um teste cada e uma planta própria por combate. Pedras do tamanho de casas saem da água, cobertas de sal, e os mercenários de Aslothia disputam com os construtos e os gigantes das ruínas o trono no centro. Os setores são a Escadaria afundada, o Jardim das estátuas, o Poço do olho, o Acampamento de Aslothia, o Arco partido e o Trono afundado, com três variantes próprias cada. Os combates são de ND 7 e usam a lista da ilha com os tipos previstos por tarefa. O sorteio admite pares de NDs diferentes, inclui o Soldado Blindado e o Shiradi e alcança doze fichas. Os quatro primeiros setores aplicam penalidades distintas à criatura principal, e o Arco partido e o Trono afundado concedem bônus ao guardião. O Centro sorteia um de três guardiões ND 9: o Gigante do Trono (Gigante dos Mares), a Senhora das Estátuas ou o Troll das Fundações (Troll das Cavernas). A arena do Centro é o Trono dos Gigantes. A missão em destaque é copiar as inscrições dos construtores antes que os mercenários as quebrem.

#### Ilha Sagrada

A Ilha Sagrada é uma ilha dividida em duas metades por uma trilha de pedras brancas, no formato novo: seis setores de dois combates e um teste cada e uma planta própria por combate. A oeste (NO, O e SO) ficam os pilares antigos, a fonte das aves e o bosque dos espíritos. A leste (NL, L e SL) acampa a cruzada da Supremacia Purista, uma releitura inspirada no Atlas de Arton (pp. 172–187), com muralhas de madeira, estandartes e prisioneiros não humanos. Os combates são de ND 7 e usam a lista da ilha com os tipos previstos por tarefa. O sorteio admite pares de NDs diferentes, inclui o Soldado Blindado e o Shiradi e alcança doze fichas. Os quatro primeiros setores aplicam penalidades distintas à criatura principal, e os dois últimos concedem bônus ao guardião. O Centro sorteia um de três guardiões ND 9: o Protetor da Ilha, a Companhia Blindada ou o Forjador Litúrgico. A arena do Centro é o Altar da Trilha Branca. A missão em destaque é a prova das duas metades, para conquistar o favor dos espíritos da ilha.

#### Ilha de Cristal

A Ilha de Cristal é um recife translúcido com placas polidas, campos de farpas e focos solares. Os seis setores têm dois combates ND 7, sorteáveis e rerroláveis, e um teste estendido. O elenco de setor tem 12 fichas. O Escorpião de Cristal pode aparecer nas Galerias sob o Piso. Sete variantes de Masmorra de Práxis ampliam o sorteio: Besouros Facetados, Caranguejo de Quartzo, Cocatriz de Vidro, Ganchador das Fendas, Zangão Prismático, Bulette de Geodo e Geodo Vivo. No Centro, o Prisma da Maré alterna três zonas de luz no início das rodadas. Os guardiões de ND 9 são o Golem de Espelhos, o Tausideros ou a Centopeia Solar. A petrificação do Tausideros é narrada como cristalização, com as regras da ficha. A Ameba Gigante continua no elenco dos setores. A missão em destaque é abrir uma passagem à sombra.

#### Navio Abandonado

O Navio Abandonado tem seis setores com reflexos da última viagem. As almas que ajudam aparecem nos testes e cenas sem combate. Os encontros de setor são sorteáveis e rerroláveis em ND 7, com doze fichas regionais, incluindo o Mastim-das-Sombras. A Cabine do Capitão é uma arena apertada com três opções de ND 9: o Passageiro da Última Viagem, o Capitão (Fantasma adaptado) ou a Sombra do Caixão (Entessombra Broto). A noite eterna impede a incidência de luz solar durante os combates. Com a vitória, o sol rompe a noite, abre o caixão, revela o fragmento e encerra a maldição. A missão em destaque é A Última Entrada.

#### Ilha Vulcânica

A Ilha Vulcânica tem seis setores. A Praia de Cinzas, a Ponte de Basalto, o Campo de Fumarolas, a Galeria de Obsidiana, o Terraço da Forja e a Borda da Caldeira têm dois combates sorteáveis de ND 7, cada um com planta própria, e um teste estendido de três sucessos antes de duas falhas. A recompensa segue a mesma regra das ilhas iniciais. Os mapas incluem cinzas, lava intransitável, fumarolas e obstáculos de obsidiana conforme a cena.

Os seis setores compartilham um elenco de doze fichas para sorteio e rerrolagem em ND 7: Cão do Inferno, Diabrete Explosivo, Soldado Mecânico, Salamandra Plebeia, Salamandra Guerreira, Uraghian Jovem, Dracomante, Mashin Samurai, Ninhada de Dragões Filhotes, Ganchador, Centopeia-dragão e Bulette. O sorteio também aceita pares de NDs diferentes, permitindo a dupla de salamandras.

O Centro abre após seis resultados e usa uma de três composições de ND 9. A Fornalha de Bronze usa um Golem de Bronze, a Sentinela da Caldeira usa o Ber-baram da Caldeira, uma adaptação regional solo de ND 9 do elemental de fogo, e a Regente das Brasas usa uma Salamandra Nobre acompanhada por uma Salamandra Guerreira. Quatro setores aplicam penalidades sorteadas à criatura principal em caso de sucesso. O Terraço da Forja e a Borda da Caldeira sorteiam dois bônus distintos para a criatura principal, ambos ativos de início. A tabela inclui +2 na Defesa, +15% dos PV máximos base, RD 5 contra um elemento, +5 à maior RD da ficha e imunidade a uma condição até o fim do segundo turno do guardião. O mestre aplica RD e imunidades conforme indicado na ficha. A expedição guarda o sorteio; sessões anteriores conservam seus bônus de Defesa e PV. O sucesso no setor correspondente remove o bônus, e a eventual reabertura do setor o restaura. A vitória concede um fragmento. Ao importar uma sessão anterior, a ilha Vulcânica adota os seis setores se a expedição ainda não a visitou. Visitas já registradas preservam seu fluxo original.

#### Cavernas Marinhas

A Ilha-Labirinto de Cavernas Marinhas tem seis setores, cada um com dois combates sorteáveis de ND 7 com plantas próprias e um teste estendido de três sucessos antes de duas falhas. A Boca da Maré, a Galeria dos Ecos, o Bolsão de Ar, o Túnel da Corrente, a Comporta Submersa e o Poço dos Contrapesos usam mapas com canais, água corrente, passagens estreitas e plataformas. O elenco compartilhado inclui o Tabrachi Campeão e o Afogado. Grupos mistos de NDs diferentes também entram no sorteio. As 17 fichas regionais apareceram na amostra de encontros de ND 7. A Comporta e o Poço removem dois bônus sorteados do guardião, e os outros quatro setores podem aplicar penalidades. O Centro tem três composições ND 9: Cardume de Selakos, Gigante dos Mares ou Capitão Homem-Piranha com Lula Gigante.

#### Ilha Tomada por Piratas

A Ilha Tomada por Piratas tem seis setores em torno de um fortim costeiro. Cais dos Contrabandistas, Passarela da Paliçada, Armazém de Saque, Torre de Vigia, Capela da Quilha e Casa do Contramestre têm dois combates sorteáveis de ND 7 com plantas próprias e um teste estendido por setor. O elenco de doze fichas inclui Gnoll Filibusteiro, Capanga Minotauro, Harpia Saqueadora e Tengu Bandoleiro. Os mapas incluem passarelas elevadas, água no entorno do cais e cobertura de barricas e engradados. A Capela e a Casa do Contramestre removem os bônus sorteados do guardião. No Galeão da Caveira, o combate acontece no convés e sorteia uma de três composições ND 9: Capitão do Leilão, O Lote Principal (Kemooz) ou Ogro da Quilha.

#### Maré Impossível

Os seis setores têm duas variantes de combate com plantas próprias e um teste estendido. Os combates compartilham doze fichas sorteáveis em ND 7, incluindo pares de NDs diferentes. Cada planta mostra a fase da maré e preserva uma rota seca.

No Poço das Duas Marés, o Gigante dos Mares, o Cardume de Selakos e o Corgann das Duas Marés são opções de ND 9. O Corgann é uma adaptação solo com 360 PV e Defesa 34. O mestre aplica a corrente no fim do turno, movendo cada criatura em corredor ativo um quadrado se o destino estiver livre e transitável. A primeira rodada aponta para o poço, a segunda inverte o sentido e a terceira tem calmaria. A vitória revela o fragmento e encerra a inversão. A missão em destaque é A Última Marca da Água.

### Avançadas (28 e 29)

#### Iceberg

O Iceberg é uma releitura das Uivantes no novo formato das ilhas avançadas. Os oito setores têm dois combates sorteáveis e rerroláveis de ND 8 e um teste estendido cada. As dezesseis plantas incluem paredões de gelo, desfiladeiros e o lago congelado. Os quatro primeiros setores aplicam penalidades, e os quatro últimos removem bônus do guardião. No Centro, a arena Esquife da Dragoa-Rainha guarda o fragmento e pode ter um de três guardiões de ND 10: o Verme do Gelo, a Obra-Prima de Nor ou os Escolhidos de Beluhga. O Verme do Gelo deixa gelo fino nas casas que desocupa ao emergir. Na missão em destaque, O Sono da Dragoa-Rainha, o grupo percorre os setores, vence o guardião e recupera o fragmento que mantém o frio.

#### Sal e Ossos

A Ilha de Sal e Ossos é uma releitura do Cemitério dos Beemotes (Atlas de Arton, p. 263), com o pântano trocado por salinas. Segue o formato do Iceberg: oito setores com dois combates sorteáveis e rerroláveis de ND 8 e um teste estendido cada, com dezesseis plantas que incluem recifes sobre costelas, crostas de sal, ossos grandes e a espinha atravessada por uma ponte de vértebras. Os quatro primeiros setores aplicam penalidades e os quatro últimos removem bônus do guardião. No Centro, a arena Gaiola das Costelas tem uma lagoa funda com o esterno no meio e bancos de sal até ele. O guardião de ND 10 é um de três: O Devorador da Carcaça, o Colosso de Salmoura ou O que Matou o Colosso. Na missão em destaque, O Esterno do Colosso, o grupo percorre os setores, vence o guardião e recolhe o fragmento cravado no esterno.

#### Ilha Elemental

A Ilha Elemental é uma releitura de Ubani, a Grande Savana (Atlas de Arton, p. 363), de antes do acordo dos ubaneri com os elementais. Segue o formato do Iceberg e de Sal e Ossos: oito setores com dois combates sorteáveis e rerroláveis de ND 8 e um teste estendido cada, com dezesseis plantas que reúnem vento, fogo, pedra e gelo. Os quatro primeiros setores aplicam penalidades e os quatro últimos removem bônus do guardião. No Centro, a arena Rosa dos Elementos tem uma praça dividida entre os quatro mundos com o fragmento no pedestal central. O guardião de ND 10 é um de três: Fogo contra Maré (Ber-baram e Corgann, com vapor entre eles), A Brasa que Renasce (Fênix) ou Pedra contra Vento (Ancião das Rochas e Daitengu). Na missão em destaque, Os Quatro Mundos, o grupo percorre os setores, vence o guardião e recolhe o fragmento que prende os quatro mundos.

#### Ilha Viva

A Ilha Viva é o dorso de um Peixe-Recife colossal (Ameaças de Arton, p. 321) que engoliu o fragmento e adoeceu com a Tormenta. Segue o formato das avançadas: oito setores com dois combates sorteáveis e rerroláveis de ND 8 e um teste estendido cada, com dezesseis plantas que reúnem praia de escamas, respiradouro, aldeia de devotos, floresta de coral, ferida rubra, barbatana dorsal, grutas das guelras e fenda. Os quatro primeiros setores aplicam penalidades e os quatro últimos removem bônus do guardião. No Centro, o grupo é engolido até o Ventre do Peixe-Recife, onde a regra de cena Digestão alterna calmaria, contração das paredes e subida das poças de suco gástrico (2d6 de ácido). O guardião de ND 10 é um de três: A Muda no Escuro (Morgadrel Jovem), O Aspecto que Devora (Aspecto de Aharadak) ou A Cavalaria do Ventre (Hurobakk e dois Geraktril). Na missão em destaque, O Peixe que Engoliu a Tormenta, o grupo percorre os setores, vence o guardião e arranca o fragmento engolido pelo peixe.

#### Ilha Flutuante

A Ilha Flutuante tem oito setores, cada um com dois combates sorteáveis de ND 8 com plantas próprias e um teste estendido de três sucessos antes de duas falhas. A Ilhota de Chegada, a Ponte Quebrada, o Mirante dos Ninhos e a Queda-d’Água aplicam penalidades ao guardião em caso de sucesso. O Moinho dos Ventos, as Pedras em Órbita, o Jardim das Raízes e o Farol Suspenso removem quatro bônus iniciais distintos, sorteados entre as proteções elegíveis. Os combates compartilham um elenco de 16 fichas (Grifo, Pteros Ceifador, Pteros do Céu Infinito, Serpe, Hipogrifo, Grifilho, Quimera, Gárgula do Livro Básico e de Ameaças de Arton, Gárgula Assassina, Harpia Saqueadora, Abelha-grifo, Mantícora do Livro Básico e de Ameaças de Arton, Ancião das Rochas e Defensor Rochoso). Os mapas usam plataformas suspensas separadas pelo vazio, pontes, vento forte, pedra molhada e raízes; quem cai no vazio é apanhado pelas correntes de ar que sustentam a ilha, volta à borda mais próxima, caído, e sofre 2d6 de dano de impacto (criaturas que voam não caem). O Cume das Nuvens abre com oito resultados e sorteia um encontro ND 10: Dragão Celestial Jovem, Dragão Feral ou o Vigia dos Arcos (Serpe Anciã com Grifo Celestial, exclusivos do guardião e fora do elenco dos setores). A vitória concede um fragmento.

#### Tempestades Eternas

A Ilha de Tempestades Eternas tem oito setores, cada um com dois combates sorteáveis de ND 8 com plantas próprias e um teste estendido de três sucessos antes de duas falhas. A Praia dos Destroços, a Garganta das Rajadas, a Várzea da Enxurrada e o Mirante da Chuva aplicam penalidades ao guardião em caso de sucesso. As Agulhas de Cobre, a Comporta do Dilúvio, o Santuário do Trovão e o Farol da Tormenta removem quatro bônus iniciais distintos, sorteados entre as proteções elegíveis. Os combates compartilham um elenco de 15 fichas (Lagarto-Elétrico, Tempestade de Lagartos, Hipogrifo Abissal, Lacedon, Serpe Anciã, Ancião das Rochas, Grifo Celestial, Água-viva Gigante, Harpia Saqueadora, Coruja-gigante, Rarvnaak, Agelfeld, Tengu Bandoleiro, Afogado e Imediato). Os mapas usam pedra encharcada, vento forte, enxurrada, chuva grossa (camuflagem leve) e desníveis; além disso, pela regra do raio que repete, em todo combate de setor, no início da 3ª rodada, um raio cai no ponto mais alto do mapa (marco ou casa de elevação mais alta, à escolha do mestre) e causa 4d6 de dano de eletricidade em quem estiver a até 3 m (Reflexos CD 20 reduz à metade). O Olho da Tormenta abre com oito resultados e sorteia um guardião ND 10: Capitão Afogado, Coruja Druida ou Golem de Ferro. A vitória concede um fragmento.

### Ilha dos Dinossauros (30)

A Ilha dos Dinossauros abre com nove fragmentos. O Centro fica disponível assim que o grupo desembarca. O confronto acontece no Vale da Ossada, com um riacho raso, terreno difícil e cobertura de costelas e rochedos. O Rei Tirano ND 11 é uma adaptação de campanha com 550 PV, Defesa 40, RD 5 e versões recalibradas da mordida, cauda, agarrão e Engolir. A expedição preserva o confronto iniciado e bloqueia o descanso até o mestre registrar vitória ou derrota. A vitória conclui a faixa. Os dentes da criatura constam na ficha como tesouro.

A Trilha da Manada, os Ninhos da Escarpa, a Baixada do Riacho e a Mata dos Fetos têm combates ND 10. Cada vitória remove a proteção associada ao setor. A Trilha da Manada remove Pisão +31 (4d8+15 de impacto), e os Ninhos da Escarpa removem +5 em Fortitude, Reflexos e Vontade. A Baixada do Riacho remove o Rugido Ensurdecedor. Uma vez por cena, como ação padrão, o rugido deixa todas as outras criaturas em alcance médio confusas até o fim da cena (Vontade CD 27 anula), seguindo as regras normais da condição. A Mata dos Fetos remove dois Deinonicos individuais do combate final. Quando o grupo volta ao barco, os quatro resultados se perdem e os bônus retornam. A visita seguinte troca as quatro composições. Cada setor tem quatro composições curadas de ND 10, rerroláveis até ajustar o encontro ou registrar um resultado. As composições da Mata dos Fetos sempre incluem Deinonicos. A recompensa de cada setor é registrada uma única vez por expedição.

A primeira visita tem 1% de chance de esconder um tesouro ND 11 em um dos quatro setores. O grupo precisa vencer o combate daquele setor para receber o tesouro. A ilha guarda o sorteio e a recompensa, inclusive quando os encontros voltam a ficar pendentes.

## Missões

As missões das ilhas 21 a 29 são cenas próprias de cada ilha. `src/missions/archipelagoMissionThemes.js` guarda, para cada tema ativo, as listas de alvos, uma missão em destaque escrita à mão e os marcadores e o ponto de referência do mapa tático. Um teste de cobertura falha se algum tema ativo ficar sem pacote. O gerador oferece de 1 a 8 missões, no máximo uma por ilha, e a missão em destaque aparece em cerca de um terço das ofertas. A missão não depende dos setores. O texto da missão cita só "Ilha N". O destino mostra "Ilha N - <nome>", e só "Ilha N" quando Caminhos desconhecidos está ligado. No rodapé da ficha, o acesso é o botão "Missão: <título>", no centro, entre o contador de setores e "Retornar ao barco". No celular, ele ocupa uma linha própria. Os alvos vêm das listas do tema e das listas genéricas neutras. A caçada especial tem um alvo marcado e acompanhantes do elenco da ilha. Em cerca de um quarto das caçadas, o alvo vem do ecossistema de outro tema, e os acompanhantes vêm da origem dele, nunca da fauna local. O encontro tem exatamente um alvo e ND até o ND do andar mais 1. O mapa tático usa o terreno da ilha. O extermínio não entra no arquipélago. A CD da missão segue a coluna "Efeito Padrão (CD)" da Tabela 2-3 A do Ameaças de Arton (p. 382), com o ND do encontro mais 1: CD 28 nas ilhas de ND 8, 30 nas de ND 9 e 31 nas de ND 10. A mesma regra vale para as missões das outras faixas.

## Persistência e compatibilidade

- A expedição guarda a identidade das ilhas, os temas, os setores com objetivo, resultado e recompensas, os encontros sorteados, a exploração ativa, o combate do Centro, a emboscada, os fragmentos, o tempo e o log recente. Depois de começada, a seed deixa de ser a única fonte.
- O dano nas criaturas volta ao recarregar o app, no meio do combate.
- Visitas registradas em versões anteriores preservam o fluxo e o guardião originais. Ilhas que mudaram de formato só adotam o novo se a expedição ainda não as visitou.
- Ao restaurar um salvamento, o app conta só os fragmentos das ilhas concluídas. Uma exploração ativa em ilha que voltou a ficar bloqueada é encerrada.

## Apresentação

- Tema marítimo escuro, com silhuetas distintas por ilha e estados legíveis no tablet.
- A ficha da ilha mostra a arte com as zonas dos setores em cores suaves sorteadas pela seed, sinais de sucesso e falha e o Centro em vermelho. Os encontros abrem em outra modal de tela inteira, com as fichas abertas e o botão do mapa no rodapé.

## Em aberto

- **Validação da campanha em mesa.** Use como referência o grupo chegando no nível 7 e teste os marcos de nível 8, 9 e 10 aos 4, 7 e 9 fragmentos. Confira a duração das sessões, os recursos que sobram para o guardião, o XP, os tesouros, as reaberturas e as emboscadas. Inclua alguns dos oito guardiões trocados na revisão de 29/11. Teste o Rei Tirano com todos os bônus e com todos removidos, com atenção à CD 27 do Rugido Ensurdecedor e ao impacto de dois Deinonicos. Os ajustes que saírem da mesa devem ser pequenos.
