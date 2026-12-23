/**
 * Mantém a tela acesa. Sem suporte ou com a bateria baixa, fica como o aparelho quiser. Com `idleMinutes`, ela pode
 * apagar depois desse tempo sem toque nem tecla. Devolve a função que solta a tela.
 */
export function keepScreenOn({ idleMinutes = Infinity } = {}) {
  let lock = null;
  let ended = false;
  let isRequesting = false;
  let idleTimer = 0;

  async function request() {
    if (ended || isRequesting || document.visibilityState !== "visible" || (lock && !lock.released)) return;
    isRequesting = true;
    try {
      const next = await navigator.wakeLock?.request("screen");
      if (ended) void next?.release();
      else lock = next ?? null;
    } catch {
      // O sistema pode negar; o app continua funcionando.
    } finally {
      isRequesting = false;
    }
  }

  function sleep() {
    void lock?.release();
    lock = null;
  }

  function wake() {
    if (Number.isFinite(idleMinutes)) {
      clearTimeout(idleTimer);
      idleTimer = setTimeout(sleep, idleMinutes * 60000);
    }
    void request();
  }

  document.addEventListener("visibilitychange", wake);
  for (const type of ["pointerdown", "keydown"]) document.addEventListener(type, wake, true);
  wake();
  return () => {
    ended = true;
    clearTimeout(idleTimer);
    document.removeEventListener("visibilitychange", wake);
    for (const type of ["pointerdown", "keydown"]) document.removeEventListener(type, wake, true);
    sleep();
  };
}
