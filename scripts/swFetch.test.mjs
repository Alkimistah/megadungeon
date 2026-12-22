import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";

const SOURCE = readFileSync(new URL("../public/sw.js", import.meta.url), "utf8");
const ORIGIN = "https://exemplo.test";
const PAGE = `${ORIGIN}/megadungeon/`;

function createWorker(respond) {
  const stored = new Map();
  const listeners = {};
  const cache = { put: async (request, response) => { stored.set(request.url, response); } };
  vm.runInNewContext(SOURCE, {
    URL,
    Request,
    fetch: async (request) => respond(request),
    caches: { open: async () => cache, match: async (request) => stored.get(request.url)?.clone() },
    self: {
      registration: { scope: PAGE },
      location: { origin: ORIGIN },
      addEventListener: (type, listener) => { listeners[type] = listener; }
    }
  });
  return async (url) => {
    const pending = [];
    let answer = null;
    listeners.fetch({ request: new Request(url), respondWith: (value) => { answer = value; }, waitUntil: (value) => pending.push(value) });
    const response = await answer;
    await Promise.all(pending);
    return response && { status: response.status, text: await response.text() };
  };
}

test("um erro do servidor não substitui a cópia offline", async () => {
  let reply = () => new Response("app");
  const request = createWorker(() => reply());
  assert.deepEqual(await request(PAGE), { status: 200, text: "app" });

  reply = () => new Response("erro", { status: 500 });
  assert.deepEqual(await request(PAGE), { status: 200, text: "app" });

  reply = () => { throw new TypeError("sem rede"); };
  assert.deepEqual(await request(PAGE), { status: 200, text: "app" });
});

test("sem cópia guardada, a resposta de erro chega como veio", async () => {
  const request = createWorker(() => new Response("não encontrado", { status: 404 }));
  assert.deepEqual(await request(`${PAGE}assets/a.js`), { status: 404, text: "não encontrado" });
});

test("pedidos a outros endereços não passam pelo cache", async () => {
  const request = createWorker(() => new Response("externo"));
  assert.equal(await request("https://outro.test/x"), null);
});
