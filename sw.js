// Makes the game installable, playable offline (solo), and always up to date:
// pages come from the network first; the big game files carry ?v=<version> and are kept until the version changes.
const PAGES = 'hafsaka-pages', GAME = 'hafsaka-game';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  const ours = url.origin === location.origin || url.href.startsWith('https://coolgrizlly.github.io/hafsaka/Build/');
  if (e.request.method !== 'GET' || !ours || url.pathname.includes('/download/')) return;
  const v = url.searchParams.get('v');
  if (v && url.pathname.includes('/Build/')) {
    e.respondWith((async () => {
      const c = await caches.open(GAME), hit = await c.match(e.request);
      if (hit) return hit;
      const res = await fetch(e.request);
      if (res.ok) {
        for (const k of await c.keys()) { const u = new URL(k.url); if (u.pathname === url.pathname && u.search !== url.search) await c.delete(k); }
        c.put(e.request, res.clone()).catch(() => {});
      }
      return res;
    })());
    return;
  }
  e.respondWith((async () => {
    const c = await caches.open(PAGES);
    try {
      const res = await fetch(e.request, {cache: 'no-cache'});
      if (res.ok) c.put(e.request, res.clone()).catch(() => {});
      return res;
    } catch (err) {
      const hit = await c.match(e.request, {ignoreSearch: true});
      if (hit) return hit;
      throw err;
    }
  })());
});
