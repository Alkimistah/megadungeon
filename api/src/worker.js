import { DurableObject } from "cloudflare:workers";
import { MAX_MESSAGE_CHARS, sanitizeAreaRequest, sanitizeMove, sanitizePoint, sanitizeRequestIds, sanitizeScene } from "./protocol.js";

// Sem 0/O, 1/I/L, para o código poder ser lido em voz alta.
const CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const CODE_LENGTH = 10;
const HOUR = 60 * 60 * 1000;
const IDLE_LIMIT = 12 * HOUR;
const MAX_PLAYERS = 12;
const MAX_SOCKETS = 32;
const MESSAGES_PER_SECOND = 40;
const MESSAGE_BURST = 80;

// Códigos de fechamento que a página entende como "não tente de novo".
const CLOSE = { ended: 4000, replaced: 4001, badKey: 4003, noRoom: 4004, full: 4005, tooFast: 4008 };

function randomCode() {
  let code = "";
  while (code.length < CODE_LENGTH) {
    for (const byte of crypto.getRandomValues(new Uint8Array(CODE_LENGTH))) {
      // Descarta a sobra para todas as letras terem a mesma chance.
      if (byte < 248 && code.length < CODE_LENGTH) code += CODE_ALPHABET[byte % CODE_ALPHABET.length];
    }
  }
  return code;
}

function isAllowedOrigin(request, env) {
  return env.ALLOWED_ORIGINS.split(",").includes(request.headers.get("Origin"));
}

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    if (!isAllowedOrigin(request, env)) return new Response("Origem não permitida.", { status: 403 });
    const cors = {
      "Access-Control-Allow-Origin": request.headers.get("Origin"),
      "Cache-Control": "no-store",
      Vary: "Origin"
    };

    if (pathname === "/rooms" && request.method === "POST") {
      const code = randomCode();
      const key = crypto.randomUUID();
      await env.ROOMS.getByName(code).create(key);
      return Response.json({ code, key }, { headers: cors });
    }

    const code = /^\/rooms\/([A-Z2-9]{10})\/socket$/.exec(pathname)?.[1];
    if (code && request.headers.get("Upgrade") === "websocket") {
      return env.ROOMS.getByName(code).fetch(request);
    }
    return new Response("Não encontrado.", { status: 404, headers: cors });
  }
};

/** Uma sala por código. Guarda a última cena visível aos jogadores e repassa pedidos de movimento ao mestre. */
export class Room extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.buckets = new WeakMap();
    // Responde ao sinal de vida sem acordar a sala.
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair("ping", "pong"));
  }

  async create(key) {
    await this.ctx.storage.put("key", key);
    await this.ctx.storage.setAlarm(Date.now() + IDLE_LIMIT);
  }

  async fetch() {
    // Teto de segurança. A resposta normal de sala cheia vem no `join`, com o motivo.
    if (this.ctx.getWebSockets().length >= MAX_SOCKETS) return new Response("Sala cheia.", { status: 503 });
    const { 0: client, 1: server } = new WebSocketPair();
    this.ctx.acceptWebSocket(server);
    server.serializeAttachment({ role: null });
    return new Response(null, { status: 101, webSocket: client });
  }

  async webSocketMessage(ws, raw) {
    if (!this.takeToken(ws)) return ws.close(CLOSE.tooFast, "mensagens demais");
    if (typeof raw !== "string" || raw.length > MAX_MESSAGE_CHARS) return;
    let message;
    try {
      message = JSON.parse(raw);
    } catch {
      return;
    }
    const { role } = ws.deserializeAttachment();
    if (message?.type === "join" && !role) return this.join(ws, message);
    if (message?.type === "scene" && role === "gm") return this.publish(message);
    if (message?.type === "move" && role === "player") return this.forward(ws, message, sanitizeMove);
    if (message?.type === "area" && role === "player") return this.forward(ws, message, sanitizeAreaRequest);
    if (message?.type === "point" && (role === "gm" || role === "player")) return this.point(ws, message);
    if (message?.type === "end" && role === "gm") return this.end();
  }

  webSocketClose(ws) {
    // Responde à despedida. Sem isto, a conexão fica 10 segundos aberta e termina como queda.
    ws.close();
    this.sendPresence(ws);
  }

  webSocketError(ws) {
    this.sendPresence(ws);
  }

  async alarm() {
    await this.end();
  }

  async join(ws, message) {
    const key = await this.ctx.storage.get("key");
    if (!key) return ws.close(CLOSE.noRoom, "sala inexistente");
    if (message.key !== undefined) {
      if (message.key !== key) return ws.close(CLOSE.badKey, "chave errada");
      for (const other of this.sockets("gm")) {
        other.serializeAttachment({ role: "replaced" });
        other.close(CLOSE.replaced, "mestre abriu em outra tela");
      }
      ws.serializeAttachment({ role: "gm" });
      this.send(ws, { type: "joined", role: "gm" });
    } else {
      if (this.sockets("player").length >= MAX_PLAYERS) return ws.close(CLOSE.full, "sala cheia");
      const scene = await this.ctx.storage.get("scene");
      ws.serializeAttachment({ role: "player", id: crypto.randomUUID() });
      this.send(ws, { type: "joined", role: "player" });
      if (scene) this.send(ws, { type: "scene", scene, done: [] });
    }
    this.sendPresence();
  }

  async publish(message) {
    const scene = sanitizeScene(message.scene);
    if (!scene) return;
    await this.ctx.storage.put("scene", scene);
    // Adia o apagamento no máximo uma vez por hora, para não gastar escrita a cada movimento.
    const alarm = await this.ctx.storage.getAlarm();
    if (!alarm || alarm < Date.now() + IDLE_LIMIT - HOUR) await this.ctx.storage.setAlarm(Date.now() + IDLE_LIMIT);
    for (const player of this.sockets("player")) {
      this.send(player, { type: "scene", scene, done: sanitizeRequestIds(message.done) });
    }
  }

  /** Leva ao mestre o pedido de um jogador. */
  async forward(ws, message, sanitize) {
    const request = sanitize(message, await this.ctx.storage.get("scene"));
    const [gm] = this.sockets("gm");
    if (request && gm) this.send(gm, { type: message.type, ...request });
    else this.send(ws, { type: "rejected", requestId: String(message.requestId).slice(0, 40), reason: request ? "no-gm" : "invalid" });
  }

  /** Leva o ponto a todos os outros. Nada fica guardado: quem entra depois não o vê. */
  async point(ws, message) {
    const point = sanitizePoint(message, await this.ctx.storage.get("scene"));
    if (!point) return;
    const { role, id } = ws.deserializeAttachment();
    const signed = role === "gm" ? { ...point, from: "gm", who: "gm" } : { ...point, from: id };
    if (role === "player" && point.who === "gm") delete signed.who;
    for (const other of [...this.sockets("gm", ws), ...this.sockets("player", ws)]) this.send(other, { type: "point", ...signed });
  }

  async end() {
    for (const ws of this.ctx.getWebSockets()) ws.close(CLOSE.ended, "sala encerrada");
    await this.ctx.storage.deleteAlarm();
    await this.ctx.storage.deleteAll();
  }

  sockets(role, except) {
    return this.ctx.getWebSockets().filter((ws) => ws !== except
      && ws.readyState === WebSocket.OPEN && ws.deserializeAttachment()?.role === role);
  }

  sendPresence(leaving) {
    const gms = this.sockets("gm", leaving);
    const players = this.sockets("player", leaving);
    for (const ws of [...gms, ...players]) {
      this.send(ws, { type: "presence", gm: gms.length > 0, players: players.length });
    }
  }

  send(ws, message) {
    try {
      ws.send(JSON.stringify(message));
    } catch {
      // A conexão caiu neste instante; webSocketClose cuida da presença.
    }
  }

  takeToken(ws) {
    const now = Date.now();
    const bucket = this.buckets.get(ws) ?? { tokens: MESSAGE_BURST, at: now };
    bucket.tokens = Math.min(MESSAGE_BURST, bucket.tokens + (now - bucket.at) / 1000 * MESSAGES_PER_SECOND);
    bucket.at = now;
    this.buckets.set(ws, bucket);
    if (bucket.tokens < 1) return false;
    bucket.tokens -= 1;
    return true;
  }
}
