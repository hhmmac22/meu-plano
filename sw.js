const V = 'mp-16', A = ['./', 'index.html', 'base.js', 'manifest.webmanifest', 'icone-192.png', 'icone-512.png'];
addEventListener('install', e => { skipWaiting(); e.waitUntil(caches.open(V).then(c => c.addAll(A))) });
addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== V).map(x => caches.delete(x)))).then(() => clients.claim())));
addEventListener('fetch', e => { const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith(fetch(e.request.url, { cache: 'no-cache' }).then(r => { if (r.ok) { const c = r.clone(); e.waitUntil(caches.open(V).then(x => x.put(e.request, c))) } return r }).catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || caches.match('index.html')))) });
