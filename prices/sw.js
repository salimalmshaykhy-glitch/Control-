// يعمل التطبيق دون إنترنت: الشبكة أولًا ثم النسخة المخزّنة. طلبات Gemini لا تُعترض ولا تُخزّن.
const PREFIX = 'arkhas-';
const CACHE = PREFIX + 'v7';
const SHELL = ['./', './style.css?v=7', './manifest.webmanifest', './js/app.js?v=7', './js/core.js?v=7', './js/db.js?v=7', './js/ai.js?v=7', './js/smart.js?v=7', './js/scan.js?v=7', './vendor/zxing-0.23.0.min.js', './icons/icon-192.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  // نحذف نسخ هذا التطبيق القديمة فقط؛ تطبيق الفواتير يشاركنا النطاق نفسه
  e.waitUntil(caches.keys()
    .then((ks) => Promise.all(ks.filter((k) => k.startsWith(PREFIX) && k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const { request: req } = e;
  const url = new URL(req.url);
  const own = url.origin === location.origin;
  if (req.method !== 'GET' || !(own || /^fonts\.(googleapis|gstatic)\.com$/.test(url.hostname))) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      const res = await (own ? fetch(req, { cache: 'no-cache' }) : fetch(req)); // حتى يصل التحديث فورًا
      if (res.ok || res.type === 'opaque') e.waitUntil(cache.put(req, res.clone()));
      return res;
    } catch {
      return (await cache.match(req, { ignoreSearch: own })) || (req.mode === 'navigate' && await cache.match('./')) || Response.error();
    }
  })());
});
