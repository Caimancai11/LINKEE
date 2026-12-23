// Responde desde la caché al instante y la actualiza por detrás para la próxima visita.
const CACHE = 'vinculo-v3';
const SHELL = [
  './', 'styles.css', 'cards.js', 'game.js', 'confetti.js', 'app.js',
  'manifest.webmanifest', 'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png',
];
const FONTS = 'https://fonts.googleapis.com/css2?family=Bowlby+One&family=Rubik:wght@400..800&display=swap';

// Las fuentes son opcionales: si fallan, el juego se instala igual.
async function cacheFonts(cache) {
  try {
    const res = await fetch(FONTS);
    if (!res.ok) return;
    await cache.put(FONTS, res.clone());
    const urls = [...(await res.text()).matchAll(/url\((https:[^)]+)\)/g)].map((m) => m[1]);
    await cache.addAll([...new Set(urls)]);
  } catch {
    /* sin conexión con Google Fonts */
  }
}

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE).then(async (cache) => {
      await cache.addAll(SHELL.map((url) => new Request(url, { cache: 'reload' })));
      await cacheFonts(cache);
      await self.skipWaiting();
    })
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('vinculo-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const { request } = e;
  if (request.method !== 'GET' || !request.url.startsWith('http')) return;
  const key = request.mode === 'navigate' ? './' : request;
  e.respondWith(
    caches.open(CACHE).then(async (cache) => {
      const cached = await cache.match(key, { ignoreVary: true });
      const fresh = fetch(request).then(async (res) => {
        if (res.ok) await cache.put(key, res.clone());
        return res;
      });
      if (!cached) return fresh;
      e.waitUntil(fresh.catch(() => {}));
      return cached;
    })
  );
});
