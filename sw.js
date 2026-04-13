/* Moje Knihy – Service Worker
   Strategie: cache-first pro shell, network-first pro ostatní */

const CACHE = 'knihy-v1';
const SHELL = [
  './index.html',
  './manifest.json',
  'https://fonts.googleapis.com/css2?family=Playfair+Display:wght@400;600;700&family=DM+Sans:wght@300;400;500&display=swap'
];

/* Instalace – nacachuj shell */
self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())
  );
});

/* Aktivace – smaž staré cache */
self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

/* Fetch – cache-first pro shell, stale-while-revalidate pro fonty, síť pro zbytek */
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);

  /* Ignoruj non-GET a chrome-extension */
  if (e.request.method !== 'GET') return;
  if (url.protocol === 'chrome-extension:') return;

  /* Fonty Google – cache-first s fallbackem */
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    e.respondWith(
      caches.match(e.request).then(cached => {
        if (cached) return cached;
        return fetch(e.request).then(res => {
          const clone = res.clone();
          caches.open(CACHE).then(c => c.put(e.request, clone));
          return res;
        }).catch(() => cached); // offline – vrať co máme
      })
    );
    return;
  }

  /* App shell (index.html, manifest.json) – network-first, fallback na cache */
  if (SHELL.includes(url.pathname) || url.pathname === '/' || url.pathname.endsWith('/')) {
    e.respondWith(
      fetch(e.request)
        .then(res => {
          const clone = res.clone();
          caches.open(CACHE).then(c => c.put(e.request, clone));
          return res;
        })
        .catch(() => caches.match('./index.html'))
    );
    return;
  }

  /* Vše ostatní – cache-first */
  e.respondWith(
    caches.match(e.request).then(cached => cached || fetch(e.request))
  );
});
