// Trail Scanner service worker: precaches the whole app so it runs with no signal.
const BASE = new URL("./", self.location).pathname;
const PREFIX = "trail-scanner-";

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const res = await fetch(BASE + "precache-manifest.json", { cache: "no-store" });
      const { version, files } = await res.json();
      const cache = await caches.open(PREFIX + version);
      await cache.addAll(files.map((file) => BASE + file));
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const res = await caches.match(BASE + "precache-manifest.json");
      const current = res ? PREFIX + (await res.json()).version : null;
      for (const key of await caches.keys()) {
        if (key.startsWith(PREFIX) && key !== current) await caches.delete(key);
      }
      await self.clients.claim();
    })(),
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.mode === "navigate") {
    // Network first with a short timeout so weak signal never blocks the app.
    event.respondWith(
      (async () => {
        try {
          const network = await Promise.race([
            fetch(request),
            new Promise((_, reject) => setTimeout(() => reject(new Error("timeout")), 2500)),
          ]);
          return network;
        } catch {
          return (await caches.match(BASE + "index.html")) || Response.error();
        }
      })(),
    );
    return;
  }

  event.respondWith(
    (async () => {
      const cached = await caches.match(request);
      if (cached) return cached;
      const response = await fetch(request);
      if (response.ok) {
        const keys = await caches.keys();
        const name = keys.find((key) => key.startsWith(PREFIX));
        if (name) (await caches.open(name)).put(request, response.clone());
      }
      return response;
    })(),
  );
});
