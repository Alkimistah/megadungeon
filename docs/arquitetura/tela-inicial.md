# Tela inicial, modais e rodapé

[Índice da arquitetura](../../ARCHITECTURE.md)

Design: `docs/superpowers/specs/2026-11-21-tela-inicial-e-modais-design.md`. Plano: `docs/superpowers/plans/2026-11-21-tela-inicial-e-modais.md`.

- **Tela inicial.**
  - Leva o título “Mega Dungeon de Práxis” e o subtítulo “Gerador de aventuras para Tormenta20”.
  - **Continuar expedição** só aparece com uma expedição salva e mostra a faixa e o andar.
  - **Entrar no mapa ao vivo** divide a linha com Continuar (65% e 35%) e a ocupa inteira sem expedição salva. O campo aceita o código da sala (`setupLiveJoin`, em `src/homeTools.js`).
  - **Nova expedição** usa três cartões de faixa (`button.range-card[data-range]`, com `aria-pressed`), montados a partir de `card: { icon, iconColor, name, tagline }` nos perfis. A máscara de `icon` aparece em cor neutra e assume `iconColor` na seleção. Em `?planos=1`, o quarto cartão usa os seis símbolos de `src/planes/planeSymbols.js`. Ao selecioná-lo, as cores de `PLANE_DOORS` pintam os símbolos e formam o gradiente do cartão e do botão **Iniciar**.
  - **Caminhos desconhecidos** virou um interruptor e só aparece nas faixas em mapa de nodos.
  - **Começar no andar** (`src/entryFloorPicker.js`) ocupa o mesmo lugar nas faixas com `entries: [{ floor, level, detail, cost: { group, extra }, notice }]` no perfil, hoje só os Planos (31, 36, 41 e 46). A primeira entrada vem marcada, e trocar de cartão volta a ela. Cada opção traz o custo, e a linha da legenda, o aviso da entrada marcada (`notice`). É só informação: o app não cobra nem impede. **Iniciar** põe o andar escolhido em `#floorInput`, onde a tela da faixa o lê ao gerar. Quem chega pelo **Avançar** começa sempre no primeiro andar.
  - **Importar arquivo de sessão** fica no rodapé da tela. O campo de colar o código de sessão foi removido, e o `.txt` cobre a recuperação.
  - **Ferramentas rápidas:** **Rolar tesouros** e **Encontro avulso** abrem por cima da tela inicial sem entrar numa faixa. Ao fechar, o foco volta ao botão. Elas não mexem no salvamento automático nem na faixa ativa. O encontro avulso usa `openStandalone(profile)` em `manualEncounterDialog.js`, com o perfil do cartão escolhido e sem missões.
  - **Menu das ferramentas:** a partir de 900 px de largura, elas ficam à direita, e o círculo ao lado do título alterna entre nomes e só ícones (`setupHomeTools`). A escolha fica no `localStorage` (`mega-dungeon-home-tools`).
  - **Disposição:** colunas, celular e tablet deitado ficam em `src/home.css`; cores e botões, em `src/styles.css`. Em 1180×820 e 1024×768, a tela cabe sem rolar.
  - **Cidade de Práxis:** terceira ferramenta rápida, com guia da cidade (mapa, áreas, serviços). Os dados ficam em `src/praxis/praxisCity.js` e a modal em `src/praxis/praxisDialog.js`, carregada por import dinâmico. O mapa fica sempre à vista e o painel mostra a lista de locais, o distrito ou o local tocado. Contorno dos distritos, placas e edifício de cada local ficam em `src/praxis/praxisMap.js`, em pixels da imagem. Trocar o mapa pede refazer esse arquivo. Os rumores dos locais não aparecem no guia: só a recompensa Informação da busca, no Tempo entre aventuras, os sorteia.
  - **Confirmação de substituição:** com uma expedição salva, “Iniciar” e “Importar arquivo de sessão” pedem confirmação: “A expedição em andamento (<Faixa>, Andar N) será substituída. Continuar?”. Cancelar não muda nada.
- **Modais em tela cheia.** Missões (seleção e acompanhamento), Encontro manual e a ilha do arquipélago seguem o padrão de Nodo e Tesouros: `100vw × 100vh`, sem cantos e com o conteúdo no topo, limitado a cerca de 1100 px.
- **Rodapé de ferramentas.**
  - `.floating-tools` agora é um rodapé fixo, com fundo e borda próprios, e a página reserva o espaço dele (`--toolbar-height`).
  - Os botões mostram o nome: Recarregar, Encontro, Missões e Tesouros. Abaixo de 640 px, só os ícones aparecem.
  - O tempo de exploração fica à direita. Na faixa 11–20, com o tempo total visível, os rótulos encurtam para “Desde descanso” e “Total”.
- **Onde mexer.** Continuar, importar e substituir expedição: `savedExpedition.js`. Ferramentas rápidas: `quickTools.js`. Rótulos, travas e missões de cada faixa: o modo dela, em `src/modes/`.
- **QA.** `npm run qa:home` testa a tela inicial, `npm run qa:screens` testa a disposição em tablet, computador e celular, com o mapa do andar, e `npm run qa:layout` testa o rodapé e as modais. Os roteiros escolhem a faixa pelos cartões e carregam sessões pelo arquivo (`#sessionFile`).
- **Fim de faixa.**
  - Ao fim de cada faixa, o bloco de conclusão oferece **Avançar para <próxima faixa>** (`getNextFloorRange`), que inicia a próxima faixa pela seleção de missões, sem confirmação de substituição, ou **Encerrar expedição**.
  - **Encerrar expedição** chama `clearAutosave`, zera `savedExpedition`, esconde o Continuar e volta à tela inicial.
  - A faixa 21–30 mostra só Encerrar.
  - Os botões ficam em `src/rangeEndActions.js`.
  - QA: `npm run qa:range-end` e `npm run test:ranges`.
- **"Sobre o app".** `#aboutButton` fica à esquerda do rodapé da tela inicial e abre `#aboutDialog` em tela cheia, com a paleta da tela inicial. O texto foi aprovado no spec.
- **Créditos.** Os ícones de terceiros e suas licenças estão em `CREDITOS.md`.
- O **Tesouros** e o Encontro avulso abertos pela tela inicial recebem a classe `is-home-tool` e usam a paleta bronze. Abertos de dentro de uma expedição, mantêm o tema da faixa.
