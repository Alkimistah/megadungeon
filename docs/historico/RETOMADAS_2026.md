# Pontos de retomada encerrados (2026)

Notas de correções já entregues, retiradas do guia de arquitetura. Servem só de histórico.

## Tela inicial, modais e rodapé

**Ponto de recomeço.** O plano de tela inicial, modais e rodapé está concluído, com a revisão final do branch (`1c04d27..`) e uma rodada de correções. As correções foram:
- uma Masmorra nova volta a começar depois de “Encerrar expedição”, com o estado estendido reiniciado em `startNewExpedition`;
- Esc não fecha mais a tela inicial (`cancel` e `keydown` barrados), o que impedia sobrescrever a expedição salva sem aviso;
- `autosaveActive` fica desligado durante o Avançar;
- `#rangeConfirm` e `#importSessionFile` ficam desabilitados até a leitura do salvamento;
- o `aria-label` do contador é limpo fora da floresta;
- o rodapé de ferramentas, a pedido do PO, deixou de sobrar espaço: o `body` virou uma coluna de altura `100dvh` e o `main` ocupa todo o espaço entre o cabeçalho e o rodapé, sem o antigo `calc(100vh - 98px …)`. A faixa do rodapé é transparente e sem borda, e só os botões e o contador têm fundo. O `qa:layout` confere que não há espaço vazio entre o andar e o rodapé. Os botões e o contador também ficaram sem fundo, só com o contorno, que foi a versão A escolhida pelo PO;

## Grade tática

**Ao retomar, começar pela validação da grade no tablet**, comparando ficha, mapa e legenda em água rasa/profunda, submersão, ponte com armadilha e terreno elevado. Status dos casos reproduzíveis (30/11/2026):

1. **Corrigido (30/11/2026):** nos andares 11 a 20, na Floresta com "Personagens submersos", a submersão passou a ser um poço alagado local (`x` 4–8, `y` 10–13), preservando o grupo em `floor` e mantendo seca a clareira de "cinzas frias em uma clareira".
2. **Corrigido (30/11/2026):** em `placeTacticalEncounterUnits` (`src/tacticalScenePieces.js`), peças maiores que 1×1 passam a testar âncoras `(x − dx, y − dy)` que ainda cobrem a casa marcada antes de recuar para outros candidatos; nos andares 1 a 9 com **Cristais falsos**, o `lobo-das-cavernas` (2×2) voltou a ficar colado ao grupo em 300 de 300 sementes (antes 117 de 300).
3. Registrar os casos observados em uso real e ajustar as plantas e suas condições de seleção. Depois, avaliar variações para os andares 21 a 30. O mapa tático avulso continua como prioridade baixa.

## Pendências antigas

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
