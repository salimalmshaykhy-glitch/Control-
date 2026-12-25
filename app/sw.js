// يعمل التطبيق دون إنترنت: الشبكة أولًا ثم النسخة المخزّنة.
// طلبات Google Apps Script لا تُخزَّن أبدًا (المزامنة يديرها التطبيق نفسه).
const CACHE = 'fawater-app-v4';
const SHELL = [
  './', './index.html', './manifest.webmanifest', './icons/icon-192.png',
  '../css/style.css', '../js/app.js', '../js/util.js', '../js/schema.js', '../js/store.js', '../js/calc.js', '../js/excel.js',
  '../js/views/shared.js', '../js/views/dashboard.js', '../js/views/invoices.js', '../js/views/invoice-form.js',
  '../js/views/invoice-view.js', '../js/views/items.js', '../js/views/parties.js', '../js/views/reports.js',
  '../js/views/settings.js', '../js/views/mobile.js', '../js/i18n.js', '../js/i18n-en.js',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const sameOrigin = url.origin === self.location.origin;
  const isFont = /fonts\.(googleapis|gstatic)\.com$/.test(url.hostname);
  if (!sameOrigin && !isFont) return; // Apps Script وغيره: بدون تدخل
  e.respondWith(
    fetch(req)
      .then((res) => {
        if (res.ok || res.type === 'opaque') {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy));
        }
        return res;
      })
      .catch(() => caches.match(req, { ignoreSearch: sameOrigin }).then((r) => r || caches.match('./index.html')))
  );
});
