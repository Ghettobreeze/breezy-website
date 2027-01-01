/* Newest version first; the saved copy only when offline. Only the app's own files are kept. */
const C = 'breezy-app-1', FILES = ['/app/', '/app/app.css', '/app/app.js', '/app/manifest.webmanifest', '/favicon.svg'];
addEventListener('install', (e) => { e.waitUntil(caches.open(C).then((c) => c.addAll(FILES))); skipWaiting(); });
addEventListener('activate', (e) => e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((n) => n.startsWith('breezy-app-') && n !== C).map((n) => caches.delete(n)))).then(() => clients.claim())));
addEventListener('fetch', (e) => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin || !FILES.includes(u.pathname)) return;
  e.respondWith(fetch(e.request).then((r) => { if (r.ok) { const k = r.clone(); e.waitUntil(caches.open(C).then((c) => c.put(u.pathname, k))); } return r; }).catch(() => caches.match(u.pathname)));
});
