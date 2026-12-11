const CACHE_NAME = 'biophoriast-v1';

self.addEventListener('install', (event) => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(clients.claim());
});

self.addEventListener('fetch', (event) => {
  // Lewatkan request langsung ke jaringan agar data Supabase & SSR selalu terbaru
  event.respondWith(
    fetch(event.request).catch(() => caches.match(event.request))
  );
});
