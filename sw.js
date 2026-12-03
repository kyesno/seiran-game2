const CACHE_NAME = 'magic-academy-tactics-v12-8-complete';
const CORE_ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './css/styles.css',
  './js/data-sprites.js',
  './js/audio-settings.js',
  './js/data-world.js',
  './js/hex-engine.js',
  './js/battle-engine.js',
  './js/ui-init.js',
  './assets/icon-192.png',
  './assets/icon-512.png',
  './assets/bg_campus_loop.webp',
  './assets/bg_floor_loop.webp',
  './assets/scenes/base_hangar_bg.jpg',
  './assets/scenes/battle_stage_bg.jpg',
  './assets/bgm/ost_academy_tactics_map.mp3',
  './assets/bgm/ost_academy_battle_fury.mp3'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(CORE_ASSETS).catch(() => {}))
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const reqPath = (() => {
    try { return new URL(event.request.url).pathname.toLowerCase(); } catch (_) { return event.request.url.toLowerCase(); }
  })();
  const isAppShell =
    event.request.mode === 'navigate' ||
    reqPath.endsWith('/') ||
    reqPath.endsWith('.html') ||
    reqPath.endsWith('.js') ||
    reqPath.endsWith('.css') ||
    reqPath.endsWith('manifest.json');
  if (isAppShell) {
    event.respondWith(
      fetch(event.request).then((resp) => {
        if (resp && resp.status === 200) {
          const clone = resp.clone();
          caches.open(CACHE_NAME).then((c) => c.put(event.request, clone));
        }
        return resp;
      }).catch(() => caches.match(event.request))
    );
    return;
  }
  event.respondWith(
    caches.match(event.request).then((cached) => {
      if (cached) return cached;
      return fetch(event.request).then((resp) => {
        if (resp && resp.status === 200 && resp.type === 'basic') {
          const clone = resp.clone();
          caches.open(CACHE_NAME).then((c) => c.put(event.request, clone));
        }
        return resp;
      }).catch(() => cached);
    })
  );
});
