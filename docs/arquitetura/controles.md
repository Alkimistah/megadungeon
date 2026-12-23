# Botões, listas e campos

Todas as janelas usam o mesmo desenho, com as cores do tema da faixa (`src/controls.css`). Uma tela nova não precisa de estilo próprio: ela cria `<select>`, `<input>` e `<button>` como sempre.

- **Escolha.** `setupControls` (`src/controls.js`), chamado uma vez em `src/main.js`, redesenha todo `<select>`, inclusive os que surgem depois. Até quatro opções curtas viram botões lado a lado; mais que isso, uma lista, com campo de busca a partir de oito opções. A busca ignora acento e maiúscula.
- **O `<select>` continua na página**, invisível. É ele que guarda o valor, dispara `change`, recebe o foco e atende o leitor de tela; o desenho ao lado tem `aria-hidden`. Ler e escrever `value` funciona como antes, e trocar as opções redesenha a escolha.
- **`data-choice="list"` ou `"buttons"`** no `<select>` fixa a forma. Use quando o número de opções muda durante o uso, ou quando os botões não cabem na linha.
- **Quantidade.** `data-stepper` num `<input type="number">` põe os botões − e +, que respeitam `min`, `max` e `step`.
- **Botões.** Cada janela tem um botão cheio, o da ação principal (`is-primary`); os outros são contornados. Vermelho (`is-danger`) fica para o que apaga ou registra derrota.
- **Toque.** Botões e campos têm 44px de altura. Os cartões estreitos do mapa tático ficam em 40px.
- **Celular.** Abrir a lista não abre o teclado: ele só sobe quando a pessoa toca na busca.
- **QA.** `npm run test:controls` testa as regras, e `npm run qa:controls` testa toque, mouse, teclado e busca, e confere que nenhum `<select>` ficou fora do padrão.
