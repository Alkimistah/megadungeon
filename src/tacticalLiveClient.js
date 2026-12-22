// Conexão com a sala do mapa ao vivo (API em `api/`): entra, mantém viva e reconecta sozinha. Não conhece a tela.
const PING_EVERY = 15000;
const PONG_LIMIT = 6000;
const RETRY_FIRST = 500;
const RETRY_MAX = 8000;

// Fechamentos definitivos, enviados pela API. Qualquer outro é queda de rede.
const FINAL_CLOSE = {
  4000: "A sala foi encerrada.",
  4001: "O mestre abriu esta sala em outra tela.",
  4003: "A chave do mestre não confere.",
  4004: "Esta sala não existe mais. Peça o QR novo ao mestre.",
  4005: "A sala está cheia."
};

// `import.meta.env` só existe no Vite; os testes de regras rodam no Node.
export const LIVE_API = import.meta.env?.VITE_LIVE_API ?? "https://megadungeon-ao-vivo.mesa-praxis.workers.dev";

export async function createRoom() {
  const response = await fetch(`${LIVE_API}/rooms`, { method: "POST", signal: AbortSignal.timeout(10000) });
  if (!response.ok) throw new Error(`A API respondeu ${response.status}.`);
  return response.json();
}

/** `key` só na tela do mestre. `onStatus` recebe "connecting", "online", "offline" ou "closed" (com o motivo). */
export function createLiveClient({ code, key, onMessage, onStatus }) {
  const url = `${LIVE_API.replace(/^http/, "ws")}/rooms/${code}/socket`;
  let socket = null;
  let joined = false;
  let stopped = false;
  let retryDelay = RETRY_FIRST;
  let retryTimer = 0;
  let pongTimer = 0;

  function drop() {
    clearTimeout(pongTimer);
    pongTimer = 0;
    joined = false;
    if (!socket) return;
    const old = socket;
    socket = null;
    old.onopen = old.onmessage = old.onclose = null;
    old.close();
  }

  function retry() {
    drop();
    if (stopped) return;
    onStatus("offline");
    clearTimeout(retryTimer);
    retryTimer = setTimeout(connect, retryDelay);
    retryDelay = Math.min(RETRY_MAX, retryDelay * 2);
  }

  function connect() {
    clearTimeout(retryTimer);
    drop();
    onStatus("connecting");
    const current = new WebSocket(url);
    socket = current;
    // Também limita a espera da abertura, que numa rede ruim pode levar minutos.
    pongTimer = setTimeout(retry, PONG_LIMIT);
    current.onopen = () => current.send(JSON.stringify({ type: "join", ...(key ? { key } : {}) }));
    current.onmessage = ({ data }) => {
      clearTimeout(pongTimer);
      pongTimer = 0;
      if (data === "pong") return;
      const message = JSON.parse(data);
      if (message.type === "joined") {
        joined = true;
        retryDelay = RETRY_FIRST;
        onStatus("online");
      }
      onMessage(message);
    };
    current.onclose = ({ code: closeCode }) => {
      if (!FINAL_CLOSE[closeCode]) return retry();
      stop();
      onStatus("closed", FINAL_CLOSE[closeCode], closeCode);
    };
  }

  function ping() {
    if (!joined || pongTimer) return;
    socket.send("ping");
    pongTimer = setTimeout(retry, PONG_LIMIT);
  }

  // Ao desbloquear a tela ou recuperar a rede, confere na hora em vez de esperar o próximo sinal.
  function wake() {
    if (stopped || document.visibilityState === "hidden") return;
    if (joined) ping();
    else if (!socket) {
      retryDelay = RETRY_FIRST;
      connect();
    }
  }

  const pingTimer = setInterval(ping, PING_EVERY);
  document.addEventListener("visibilitychange", wake);
  window.addEventListener("online", wake);
  window.addEventListener("offline", retry);

  function stop() {
    stopped = true;
    clearTimeout(retryTimer);
    clearInterval(pingTimer);
    document.removeEventListener("visibilitychange", wake);
    window.removeEventListener("online", wake);
    window.removeEventListener("offline", retry);
    drop();
  }

  connect();
  return {
    stop,
    /** false quando não há conexão: quem chamou decide o que fazer. */
    send(message) {
      if (!joined || socket.readyState !== WebSocket.OPEN) return false;
      socket.send(JSON.stringify(message));
      return true;
    }
  };
}

export const buildLiveLink = (code, location) => `${location.origin}${location.pathname}#aovivo=${code}`;

/** Código da sala num link, no hash da página ou digitado à mão. */
export function readLiveCode(text) {
  const value = String(text ?? "").trim();
  const code = value.includes("#aovivo=") ? value.split("#aovivo=")[1] : value;
  return /^[A-Z2-9]{10}$/i.test(code) ? code.toUpperCase() : null;
}
