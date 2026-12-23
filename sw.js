/* دكتووور — service worker: الصفحة والبيانات أوفلاين.
   الصوتيات ملفات منفصلة audio/<key>.mp3 لكل سؤال/رسالة؛ تُخزّن
   في الكاش عند أول تشغيل (runtime cache) حتى تعمل أوفلاين بعدها،
   دون تثقيل التثبيت الأول بكل الملفات. */
const CACHE = 'doctooor-v19';
const ASSETS = [
  './', './index.html', './manifest.webmanifest',
  './hases.css', './hases.js',
  './vendor/leaflet.css', './vendor/MarkerCluster.css',
  './vendor/leaflet.js', './vendor/leaflet.markercluster.js',
  './icons/icon-192.png', './icons/icon-512.png',
  './icons/icon-maskable-512.png', './icons/apple-touch-icon.png'
];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  if (url.origin !== location.origin) return; /* خطوط خارجية: شبكة فقط */
  e.respondWith(
    caches.match(e.request, { ignoreSearch: true }).then(hit => {
      const net = fetch(e.request).then(res => {
        if (res && res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); }
        return res;
      }).catch(() => hit);
      return hit || net; /* كاش أولًا للسرعة والأوفلاين، وتحديث في الخلفية؛
                            وملفات audio/*.mp3 تدخل الكاش عند أول تشغيل */
    })
  );
});
