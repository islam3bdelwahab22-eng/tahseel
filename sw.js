// تحصيل المنطقة — service worker: يفتح الأبلكيشن من غير نت، ويجيب آخر نسخة أول ما النت يرجع
const V = 'tahseel-v1';
const SHELL = ['./', './index.html', './config.js', './manifest.webmanifest', './icon-192.png', './icon-512.png', './icon-maskable.png'];
const LIBS = 'https://www.gstatic.com/firebasejs/';

self.addEventListener('install', e => {
  e.waitUntil(caches.open(V).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET') return;
  const u = new URL(r.url);
  // مكتبات Firebase: من الكاش الأول
  if (r.url.startsWith(LIBS)) {
    e.respondWith(caches.match(r).then(hit => hit || fetch(r).then(res => { const cp = res.clone(); caches.open(V).then(c => c.put(r, cp)); return res; })));
    return;
  }
  if (u.origin !== location.origin) return; // Firestore و ntfy مش بيعدّوا من هنا
  // ملفات الأبلكيشن: من النت الأول عشان التحديثات، ولو مفيش نت من الكاش
  e.respondWith(fetch(r).then(res => { if (res.ok) { const cp = res.clone(); caches.open(V).then(c => c.put(r, cp)); } return res; })
    .catch(() => caches.match(r).then(hit => hit || caches.match('./index.html'))));
});
