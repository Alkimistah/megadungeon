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
  const cache = {
    put: async (request, response) => { stored.set(request.url, response); },
    match: async (request) => stored.get(request.url)?.clone()
  };
  vm.runInNewContext(SOURCE, {
    URL,
    Request,
    fetch: async (request) => respond(request),
    caches: { open: async () => cache },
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

test("a versão nova apaga só os caches antigos do próprio app, e lê só o seu", async () => {
  const names = new Set(["mega-dungeon-v1", "mega-dungeon-0a1b2c3d4e", "mega-dungeon-dev", "outro-projeto-v3"]);
  const listeners = {};
  let opened = [];
  vm.runInNewContext(SOURCE, {
    URL,
    Request,
    fetch: async () => { throw new TypeError("sem rede"); },
    caches: {
      keys: async () => [...names],
      delete: async (name) => names.delete(name),
      open: async (name) => { opened.push(name); return { match: async () => new Response(name) }; },
      match: async () => new Response("cache de outro projeto")
    },
    self: {
      registration: { scope: PAGE },
      location: { origin: ORIGIN },
      clients: { claim: async () => {} },
      addEventListener: (type, listener) => { listeners[type] = listener; }
    }
  });
  let done;
  listeners.activate({ waitUntil: (value) => { done = value; } });
  await done;
  assert.deepEqual([...names], ["mega-dungeon-dev", "outro-projeto-v3"]);

  opened = [];
  let answer;
  listeners.fetch({ request: new Request(PAGE), respondWith: (value) => { answer = value; }, waitUntil: () => {} });
  assert.equal(await (await answer).text(), "mega-dungeon-dev");
  assert.deepEqual(opened, ["mega-dungeon-dev"]);
});

test("pedidos a outros endereços não passam pelo cache", async () => {
  const request = createWorker(() => new Response("externo"));
  assert.equal(await request("https://outro.test/x"), null);
});
