/* دكتووور — service worker: الصفحة والبيانات أوفلاين.
   الصوتيات كلها في ملف واحد audio-sprite.mp3 يُخزّن في الكاش المسبق
   حتى يعمل «حاسس بإيه؟» بصوته كاملًا دون نت بعد أول زيارة. */
const CACHE = 'doctooor-v8';
const ASSETS = [
  './', './index.html', './manifest.webmanifest',
  './hases.css', './hases.js', './audio-sprite.mp3',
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
  /* طلبات المدى (Range) لقفزات مقاطع الصوت داخل الملف الواحد:
     نرد بجزء 206 من النسخة المخزنة حتى يعمل القفز أوفلاين */
  const range = e.request.headers.get('range');
  if (range) {
    e.respondWith(caches.match('./audio-sprite.mp3').then(hit => {
      if (!hit) return fetch(e.request);
      return hit.arrayBuffer().then(buf => {
        const m = /bytes=(\d+)-(\d*)/.exec(range);
        if (!m) return new Response(buf, { status: 200, headers: { 'Content-Type': 'audio/mpeg' } });
        const start = parseInt(m[1], 10);
        const end = m[2] ? Math.min(parseInt(m[2], 10), buf.byteLength - 1) : buf.byteLength - 1;
        return new Response(buf.slice(start, end + 1), {
          status: 206,
          headers: {
            'Content-Type': 'audio/mpeg',
            'Content-Range': 'bytes ' + start + '-' + end + '/' + buf.byteLength,
            'Content-Length': String(end - start + 1),
            'Accept-Ranges': 'bytes'
          }
        });
      });
    }));
    return;
  }
  e.respondWith(
    caches.match(e.request, { ignoreSearch: true }).then(hit => {
      const net = fetch(e.request).then(res => {
        if (res && res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); }
        return res;
      }).catch(() => hit);
      return hit || net; /* كاش أولًا للسرعة والأوفلاين، وتحديث في الخلفية */
    })
  );
});
