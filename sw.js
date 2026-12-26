// StepLens service worker: cache-first so the app opens without internet.
const CACHE = 'steplens-v1';
const PRECACHE = ['./', './index.html', './manifest.webmanifest', './icon.svg', './icon-192.png', './icon-512.png', './benchmark/benchmark.json'];

// The build gives JS and CSS files random names (hashes). Read index.html at
// install time and cache every local file it points to, so an offline reload
// has the whole app even though the service worker controls the page only
// after the first load.
async function precache(cache) {
  for (const u of PRECACHE) {
    try {
      await cache.add(new Request(u, { cache: 'reload' }));
    } catch {
      /* keep going: one missing file must not stop the install */
    }
  }
  try {
    const res = await fetch('./index.html', { cache: 'reload' });
    const html = await res.text();
    const urls = new Set();
    for (const m of html.matchAll(/(?:src|href)="\.\/([^"]+)"/g)) {
      const u = m[1];
      if (u.endsWith('.js') || u.endsWith('.css') || u.endsWith('.png') || u.endsWith('.svg') || u.endsWith('.webmanifest')) {
        urls.add('./' + u);
      }
    }
    await Promise.all([...urls].map((u) => cache.add(new Request(u, { cache: 'reload' })).catch(() => null)));
  } catch {
    /* the app still works online */
  }
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => precache(cache))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  event.respondWith(
    // ignoreVary: preview servers add "Vary: Origin"; a cached copy must still
    // match module-script and stylesheet requests that carry crossorigin.
    caches.match(req, { ignoreSearch: true, ignoreVary: true }).then((cached) => {
      if (cached) return cached;
      return fetch(req)
        .then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE).then((cache) => cache.put(req, copy));
          }
          return res;
        })
        .catch(() => {
          if (req.mode === 'navigate') return caches.match('./index.html', { ignoreVary: true });
          return new Response('Offline', { status: 503, statusText: 'Offline' });
        });
    }),
  );
});
