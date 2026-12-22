// Instalação do app, registro do service worker e aviso de versão nova.
import { createActionButton, createElement } from "./dom.js";

export function setupInstallButton(button) {
  let deferredPrompt = null;

  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    deferredPrompt = event;
    button.hidden = false;
  });

  button.addEventListener("click", async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === "accepted") {
      button.hidden = true;
    }
    deferredPrompt = null;
  });

  window.addEventListener("appinstalled", () => {
    button.hidden = true;
    deferredPrompt = null;
  });
}

export function registerServiceWorker() {
  if (!("serviceWorker" in navigator)) return;

  window.addEventListener("load", () => {
    if (import.meta.env.PROD) {
      navigator.serviceWorker.register(import.meta.env.BASE_URL + "sw.js");
      return;
    }

    Promise.all([
      navigator.serviceWorker.getRegistrations().then((registrations) =>
        Promise.all(registrations.map((registration) => registration.unregister()))
      ),
      caches.keys().then((cacheNames) =>
        Promise.all(cacheNames.filter((cacheName) => cacheName.startsWith("mega-dungeon-")).map((cacheName) => caches.delete(cacheName)))
      )
    ]).then(() => {
      if (navigator.serviceWorker.controller && sessionStorage.getItem("dev-sw-cleared") !== "1") {
        sessionStorage.setItem("dev-sw-cleared", "1");
        window.location.reload();
      }
    });
  });
}

/** A página inicial do site já aponta para outro arquivo principal? */
async function hasNewVersion() {
  const script = document.querySelector('script[type="module"][src]');
  try {
    const response = await fetch(import.meta.env.BASE_URL, { cache: "no-store" });
    return response.ok && !(await response.text()).includes(new URL(script.src).pathname);
  } catch {
    return false;
  }
}

/**
 * Avisa quando um arquivo sob demanda falta porque o app mudou no site. Não recarrega sozinho: as peças movidas
 * no mapa ficam só na memória. Sem versão nova, valem as mensagens de cada tela.
 */
export function setupNewVersionNotice() {
  let checking = false;
  window.addEventListener("vite:preloadError", async () => {
    if (checking) return;
    checking = true;
    if (await hasNewVersion()) openNewVersionDialog(() => { checking = false; });
    else checking = false;
  });
}

function openNewVersionDialog(onClose) {
  const dialog = createElement("dialog", "tactical-share-dialog");
  const panel = createElement("div", "tactical-share-panel");
  const footer = createElement("div", "tactical-share-footer");
  footer.append(
    createActionButton("Recarregar", "extended-action", () => window.location.reload()),
    createActionButton("Agora não", "extended-action is-compact", () => dialog.close())
  );
  panel.append(
    createElement("h2", null, "Há uma versão nova do app"),
    createElement("p", "tactical-share-meta", "Recarregue a página para usar esta função. A expedição salva continua, mas as peças do mapa aberto voltam ao lugar inicial."),
    footer
  );
  dialog.appendChild(panel);
  dialog.addEventListener("close", () => {
    dialog.remove();
    onClose();
  });
  document.body.appendChild(dialog);
  dialog.showModal();
}
