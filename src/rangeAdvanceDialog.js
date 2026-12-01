// Janela de avanço de faixa: mostra a chave "Caminhos desconhecidos" antes de começar a próxima faixa
// (decisão do PO em 30/11/2026: na masmorra a chave fica escondida e era herdada sem ninguém ver).
function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

export function openRangeAdvanceDialog({ nextName, hint, unknownPaths, onStart }) {
  const dialog = element("dialog", "range-advance-dialog");
  dialog.setAttribute("aria-labelledby", "rangeAdvanceTitle");
  const panel = element("div", "range-advance-panel");
  const title = element("h2", null, `Avançar para ${nextName}`);
  title.id = "rangeAdvanceTitle";

  const field = element("label", "range-advance-toggle");
  const input = document.createElement("input");
  input.type = "checkbox";
  input.checked = Boolean(unknownPaths);
  const text = element("span");
  text.append(element("strong", null, "Caminhos desconhecidos"), element("small", null, hint));
  field.append(input, text);

  const actions = element("div", "range-advance-actions");
  const cancel = element("button", "range-end-finish", "Cancelar");
  cancel.type = "button";
  const start = element("button", "generate-button", `Começar ${nextName}`);
  start.type = "button";
  actions.append(cancel, start);

  cancel.addEventListener("click", () => dialog.close());
  start.addEventListener("click", () => {
    const chosen = input.checked;
    dialog.close();
    onStart(chosen);
  });
  dialog.addEventListener("close", () => dialog.remove());

  panel.append(title, field, actions);
  dialog.appendChild(panel);
  document.body.appendChild(dialog);
  dialog.showModal();
  start.focus();
}
