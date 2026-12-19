// Keeps a copy of the app's own files so it opens without a signal.
// Network first: you always get the newest version when online. NOAA data is saved separately, in js/store.js.
const CACHE = 'tidaldash-v28';
const FILES = [
  './',
  'index.html',
  'css/base.css',
  'css/layout.css',
  'css/widgets.css',
  'js/actions.js',
  'js/alerts.js',
  'js/api.js',
  'js/app.js',
  'js/chart.js',
  'js/format.js',
  'js/freshness.js',
  'js/html.js',
  'js/icons.js',
  'js/lib.js',
  'js/load.js',
  'js/rearrange.js',
  'js/render.js',
  'js/settings.js',
  'js/state.js',
  'js/stations.js',
  'js/store.js',
  'js/widgets/best.js',
  'js/widgets/clock.js',
  'js/widgets/index.js',
  'js/widgets/moon.js',
  'js/widgets/numbers.js',
  'js/widgets/table.js',
  'js/widgets/tide.js',
  'js/widgets/time-of-day.js',
  'js/widgets/weather.js',
  'js/widgets/week.js',
  'vendor/astronomy.min.js',
  'icons/icon.svg',
  'manifest.webmanifest',
];
self.addEventListener('install', (e) =>
  e.waitUntil(
    caches
      .open(CACHE)
      .then((c) => c.addAll(FILES))
      .then(() => self.skipWaiting()),
  ),
);
self.addEventListener('activate', (e) =>
  e.waitUntil(
    caches
      .keys()
      .then((ks) =>
        Promise.all(ks.filter((k) => k.startsWith('tidaldash-') && k !== CACHE).map((k) => caches.delete(k))),
      )
      .then(() => self.clients.claim()),
  ),
);
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(
    fetch(e.request)
      .then((r) => {
        if (r.ok) {
          const copy = r.clone();
          e.waitUntil(caches.open(CACHE).then((c) => c.put(e.request, copy)));
        }
        return r;
      })
      .catch(() => caches.match(e.request, { ignoreSearch: true }).then((r) => r || Response.error())),
  );
});
