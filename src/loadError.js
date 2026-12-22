// Aviso passageiro no pé da tela quando um módulo sob demanda não carrega.
export function showLoadError(id, message) {
  document.getElementById(id)?.remove();
  const notice = document.createElement("p");
  notice.id = id;
  notice.setAttribute("role", "alert");
  notice.textContent = message;
  notice.style.cssText = "position:fixed;left:50%;bottom:16px;transform:translateX(-50%);z-index:1000;margin:0;padding:10px 14px;max-width:90vw;border-radius:8px;background:var(--surface-alt,#222);color:var(--text,#fff);border:1px solid currentColor;";
  document.body.append(notice);
  setTimeout(() => notice.remove(), 6000);
}
