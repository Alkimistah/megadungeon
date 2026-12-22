const BUILD_ID = "dev";
const PRECACHE = [];
// O endereço do app é dividido com outros projetos: só os caches com este prefixo são dele.
const CACHE_PREFIX = "mega-dungeon-";
const CACHE_NAME = `${CACHE_PREFIX}${BUILD_ID}`;
const BASE_URL = new URL(self.registration.scope).pathname;
const ASSETS = [BASE_URL, BASE_URL + "index.html", BASE_URL + "manifest.webmanifest"];

// O hosting/preview envia Vary: Origin; o pré-cache guarda sem Origin, então a busca precisa ignorar o Vary.
async function matchCache(request) {
  const cache = await caches.open(CACHE_NAME);
  return cache.match(request, { ignoreVary: true });
}

self.addEventListener("install", (event) => {
  self.skipWaiting();

  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll([...ASSETS, ...PRECACHE.map((p) => BASE_URL + p)].map((u) => new Request(u, { cache: "reload" }))))
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((cacheNames) =>
        Promise.all(
          cacheNames
            .filter((cacheName) => cacheName.startsWith(CACHE_PREFIX) && cacheName !== CACHE_NAME)
            .map((cacheName) => caches.delete(cacheName))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET" || new URL(event.request.url).origin !== self.location.origin) {
    return;
  }

  // Rede primeiro. Só uma resposta válida entra no cache: um erro do servidor não pode tomar o lugar da cópia boa.
  event.respondWith(
    fetch(event.request)
      .then(async (networkResponse) => {
        if (networkResponse.ok) {
          const responseToCache = networkResponse.clone();

          event.waitUntil(
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, responseToCache)).catch(() => {})
          );
          return networkResponse;
        }

        const isServerError = networkResponse.status >= 500;
        return (isServerError && await matchCache(event.request)) || networkResponse;
      })
      .catch(() => matchCache(event.request))
  );
});
