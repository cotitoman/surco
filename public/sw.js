// Permite abrir Surco sin conexión. Solo guarda archivos de la app, nunca datos de la cuenta.
const CACHE = 'surco-v1';
const HOME = new URL('./', self.location).href;
const FILES = /\/(_expo\/static|assets)\//;

self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.add(HOME)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(self.clients.claim()); });

self.addEventListener('fetch', e => {
  const { request } = e;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;
  // Cualquier pantalla carga la misma página: primero la más nueva, y sin conexión la guardada.
  if (request.mode === 'navigate') {
    e.respondWith(caches.open(CACHE).then(async c => {
      try {
        const res = await fetch(HOME, { cache: 'no-cache' });
        if (!res.ok) throw new Error(String(res.status));
        await c.put(HOME, res.clone());
        return res;
      } catch { return (await c.match(HOME)) ?? Response.error(); }
    }));
  } else if (FILES.test(url.pathname)) { // Su nombre cambia con cada versión.
    e.respondWith(caches.open(CACHE).then(async c => {
      const hit = await c.match(request);
      if (hit) return hit;
      const res = await fetch(request);
      if (res.ok) await c.put(request, res.clone());
      return res;
    }));
  }
});
