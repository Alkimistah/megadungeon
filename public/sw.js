const BUILD_ID = "dev";
const PRECACHE = [];
// O endereço do app é dividido com outros projetos: só os caches com este prefixo são dele.
const CACHE_PREFIX = "mega-dungeon-";
const CACHE_NAME = `${CACHE_PREFIX}${BUILD_ID}`;
const BASE_URL = new URL(self.registration.scope).pathname;
const ASSETS = [BASE_URL, BASE_URL + "index.html", BASE_URL + "manifest.webmanifest"];

// O hosting/preview envia Vary: Origin; o pré-cache guarda sem Origin, então a busca precisa ignorar o Vary.
async function matchCache(request) {
  const current = await matchIn(CACHE_NAME, request);
  if (current || !isAsset(request)) return current;
  for (const cacheName of (await getOldCaches()).reverse()) {
    const old = await matchIn(cacheName, request);
    if (old) return old;
  }
}

async function matchIn(cacheName, request) {
  const cache = await caches.open(cacheName);
  return cache.match(request, { ignoreVary: true });
}

// Uma página aberta antes da publicação ainda pede os arquivos da versão dela, que o site não tem mais.
const KEPT_VERSIONS = 2;
const isAsset = (request) => new URL(request.url).pathname.startsWith(BASE_URL + "assets/");

/** Caches das versões anteriores do app, da mais antiga para a mais nova. */
async function getOldCaches() {
  return (await caches.keys()).filter((cacheName) => cacheName.startsWith(CACHE_PREFIX) && cacheName !== CACHE_NAME);
}

self.addEventListener("install", (event) => {
  self.skipWaiting();

  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll([...ASSETS, ...PRECACHE.map((p) => BASE_URL + p)].map((u) => new Request(u, { cache: "reload" }))))
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    getOldCaches()
      .then((cacheNames) => Promise.all(cacheNames.slice(0, -KEPT_VERSIONS).map((cacheName) => caches.delete(cacheName))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET" || new URL(event.request.url).origin !== self.location.origin) {
    return;
  }

  // Rede primeiro. Só uma resposta válida entra no cache: um erro do servidor não pode tomar o lugar da cópia boa.
  // Ao abrir a página, confere com o site: o navegador pode ter guardado a versão anterior por alguns minutos.
  const options = event.request.mode === "navigate" ? { cache: "no-cache" } : undefined;
  event.respondWith(
    fetch(event.request, options)
      .then(async (networkResponse) => {
        if (networkResponse.ok) {
          const responseToCache = networkResponse.clone();

          event.waitUntil(
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, responseToCache)).catch(() => {})
          );
          return networkResponse;
        }

        const canUseCopy = networkResponse.status >= 500 || (networkResponse.status === 404 && isAsset(event.request));
        return (canUseCopy && await matchCache(event.request)) || networkResponse;
      })
      .catch(() => matchCache(event.request))
  );
});
