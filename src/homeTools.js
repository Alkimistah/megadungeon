import { showLoadError } from "./loadError.js";
import { readLiveCode } from "./tacticalLiveClient.js";

const STORAGE_KEY = "mega-dungeon-home-tools";

/** Menu das ferramentas rápidas: aberto, com os nomes; fechado, uma coluna de ícones. O aparelho lembra a escolha. */
export function setupHomeTools({ layout, toggle, toolButtons }) {
  let open = true;
  try {
    open = localStorage.getItem(STORAGE_KEY) !== "closed";
  } catch {
    // Sem armazenamento, o menu abre sempre com os nomes.
  }

  function sync() {
    layout.classList.toggle("is-tools-closed", !open);
    toggle.setAttribute("aria-expanded", String(open));
    toggle.setAttribute("aria-label", open ? "Mostrar só os ícones das ferramentas" : "Mostrar os nomes das ferramentas");
    for (const button of toolButtons) button.title = open ? "" : button.textContent.trim();
  }

  toggle.addEventListener("click", () => {
    open = !open;
    try {
      localStorage.setItem(STORAGE_KEY, open ? "open" : "closed");
    } catch {
      // Vale até a página recarregar.
    }
    sync();
  });
  sync();
}

/** Campo "Entrar no mapa ao vivo". A tela inicial é um formulário: Enter aqui não pode iniciar uma expedição. */
export function setupLiveJoin({ input, button, status }) {
  async function join() {
    const code = readLiveCode(input.value);
    if (!code) {
      status.textContent = "Confira o código com o mestre.";
      input.setAttribute("aria-invalid", "true");
      input.focus();
      return;
    }
    button.disabled = true;
    try {
      (await import("./tacticalLivePlayer.js")).openLivePlayer(code);
      input.value = "";
    } catch (error) {
      console.error("Falha ao abrir o mapa ao vivo", error);
      showLoadError("playerMapLoadError", "Não foi possível abrir o mapa ao vivo. Recarregue a página.");
    } finally {
      button.disabled = false;
    }
  }

  button.addEventListener("click", () => void join());
  input.addEventListener("keydown", (event) => {
    if (event.key !== "Enter") return;
    event.preventDefault();
    void join();
  });
  input.addEventListener("input", () => {
    status.textContent = "";
    input.removeAttribute("aria-invalid");
  });
}
