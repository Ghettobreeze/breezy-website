/* Newest version first. The saved copy is used when offline, when the server has a problem, or when it takes over 3 seconds. */
const C = 'breezy-app-2', FILES = ['/app/', '/app/app.css', '/app/words.js', '/app/app.js', '/app/inter.woff2', '/app/archivo.woff2', '/app/manifest.webmanifest', '/app/favicon.svg', '/app/apple-touch-icon.png', '/app/icon-192.png', '/app/icon-512.png', '/app/icon-mask.png'];
addEventListener('install', (e) => { e.waitUntil(caches.open(C).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' }))))); skipWaiting(); });
addEventListener('activate', (e) => e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((n) => n.startsWith('breezy-app-') && n !== C).map((n) => caches.delete(n)))).then(() => clients.claim())));
addEventListener('fetch', (e) => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin || !FILES.includes(u.pathname)) return;
  const kept = () => caches.match(u.pathname);
  const fresh = fetch(e.request, { cache: 'no-cache' }).then(async (r) => { if (r.ok) { const k = r.clone(); e.waitUntil(caches.open(C).then((c) => c.put(u.pathname, k))); return r; } return (await kept()) || r; });
  const slow = new Promise((ok) => setTimeout(ok, 3000)).then(kept).then((r) => r || fresh);
  e.respondWith(Promise.race([fresh, slow]).catch(async () => (await kept()) || Response.error()));
});
