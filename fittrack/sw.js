// Offline support: serve the app from cache, refresh the cache in the background.
const CACHE = 'liftstreak-v38';
const FILES = ['./', 'index.html', 'styles.css', 'app.js', 'anim.js', 'anim-poses.js', 'posture.js', 'muscles.js', 'exercises.js', 'coach.js', 'creator.js', 'heatmap.js', 'aicheck.js', 'heart.js', 'lifts.js', 'report.js', 'reminder.ics', 'manifest.webmanifest', 'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png'];
self.addEventListener('install', (e) => {
  // cache: 'reload' skips the browser's HTTP cache, so a new version never gets stored with old files
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  e.respondWith(
    caches.match(e.request, { ignoreSearch: true }).then((hit) => {
      const same = new URL(e.request.url).origin === location.origin;
      const net = fetch(e.request, same ? { cache: 'no-cache' } : undefined).then((res) => {
        if (res.ok && new URL(e.request.url).origin === location.origin) caches.open(CACHE).then((c) => c.put(e.request, res.clone()));
        return res;
      }).catch(() => hit);
      return hit || net;
    })
  );
});
