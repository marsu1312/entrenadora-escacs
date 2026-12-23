// Desa l'app per fer-la servir sense connexió. Amb connexió, sempre es busca primer la versió nova.
const C = 'entrenadora-5', FILES = ['./', 'manifest.webmanifest', 'gambit-180.png', 'gambit-192.png', 'gambit-512.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(C).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('entrenadora-') && x !== C).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin || !u.href.startsWith(self.registration.scope)) return;
  if (e.request.mode !== 'navigate') { e.respondWith(caches.match(e.request).then(r => r || fetch(e.request))); return; }
  const net = fetch(e.request).then(async r => { if (r.ok) await (await caches.open(C)).put('./', r.clone()); return r; });
  const saved = async () => (await caches.match('./')) || net;
  e.waitUntil(net.catch(() => {}));
  e.respondWith(Promise.race([net.then(r => (r.ok ? r : saved())), new Promise(ok => setTimeout(ok, 5000)).then(saved)]).catch(saved));
});
