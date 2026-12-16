/* عامل الخدمة: يجعل الموقع قابلاً للتثبيت كتطبيق ويفتح دون إنترنت.
 * ملفات الموقع: الشبكة أولاً (لتصل التحديثات فوراً)، ثم النسخة المحفوظة عند انقطاع الاتصال.
 * طلبات الخادم (Google Apps Script) لا تمر من هنا إطلاقاً. */
const CACHE = 'control-v76';
const CORE = [
  './', './index.html', './manifest.webmanifest',
  './assets/css/app.css',
  './assets/js/config.js', './assets/js/util.js', './assets/js/model.js', './assets/js/engine.js',
  './assets/js/ui.js', './assets/js/api.js', './assets/js/guard.js', './assets/js/views.js', './assets/js/schedule.js', './assets/js/grid.js',
  './assets/js/reports.js', './assets/js/a3.js', './assets/js/screens.js', './assets/js/rules.js', './assets/js/app.js', './assets/js/mobile.js',
  './assets/icons/icon-192.png', './assets/icons/apple-touch-icon.png',
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // الخادم والخطوط والمكتبات: مباشرة
  e.respondWith(
    fetch(req).then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
      return res;
    }).catch(() => caches.match(req, { ignoreSearch: true }).then(r => r || caches.match('./index.html')))
  );
});
