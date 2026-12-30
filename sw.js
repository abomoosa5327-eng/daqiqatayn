/* عامل الخدمة: يفتح الموقع فورًا من الجهاز ويعمل بلا اتصال، ويستقبل الإشعارات.
   رقم النسخة يكتبه tools/build.mjs، وقائمة الملفات في sw-files.js */
const VERSION = '9fc32e0f9f';
importScripts('sw-files.js');

const CORE = `dq-core-${VERSION}`, BOOKS = 'dq-books';
const ROOT = new URL('./', self.location).href;

/* النسخة تُحفظ كاملة أو لا تُحفظ، فلا يختلط ملف جديد بملف قديم */
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CORE).then((c) => c.addAll(self.DQ_CORE.map((f) => new Request(ROOT + f, { cache: 'reload' })))));
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    for (const key of await caches.keys()) if (key.startsWith('dq-') && key !== CORE && key !== BOOKS) await caches.delete(key);
    const wanted = new Set(self.DQ_BOOKS.map((f) => ROOT + f)), store = await caches.open(BOOKS);
    for (const req of await store.keys()) if (!wanted.has(req.url)) await store.delete(req);
    await self.clients.claim();
  })());
});

/* الكتب تُحفظ واحدًا بعد آخر، وما حُفظ لا يُطلب مرة أخرى إلا إن تغيّر */
let saving = false;
async function saveBooks() {
  if (saving) return;
  saving = true;
  try {
    const store = await caches.open(BOOKS);
    for (const f of self.DQ_BOOKS) if (!await store.match(ROOT + f)) await store.add(ROOT + f);
  } catch { /* انقطع الاتصال: يُكمل في الزيارة التالية */ }
  saving = false;
}

self.addEventListener('message', (e) => {
  if (e.data === 'activate') self.skipWaiting();
  if (e.data === 'version') e.ports[0].postMessage(VERSION);
  if (e.data === 'books') e.waitUntil(saveBooks());
});

self.addEventListener('fetch', (e) => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || !req.url.startsWith(ROOT) || url.pathname.includes('/api/')) return;
  if (req.mode === 'navigate') {
    if (url.origin + url.pathname === ROOT) e.respondWith(caches.match(ROOT, { cacheName: CORE }).then((hit) => hit || fetch(req)));
    return;
  }
  const book = req.url.startsWith(`${ROOT}books/`);
  e.respondWith((async () => {
    const hit = await caches.match(req, { cacheName: book ? BOOKS : CORE, ignoreSearch: !book });
    if (hit) return hit;
    const res = await fetch(req);
    if (res.ok && res.status === 200 && (book ? url.search : url.pathname.includes('/assets/'))) {
      const copy = res.clone();
      e.waitUntil(caches.open(book ? BOOKS : CORE).then((c) => c.put(req, copy)).catch(() => {}));
    }
    return res;
  })());
});

/* ---------- الإشعارات ---------- */
self.addEventListener('push', (e) => {
  let data = {};
  try { data = e.data.json(); } catch { data = { body: e.data?.text() }; }
  e.waitUntil(self.registration.showNotification(data.title || 'دقيقتين', {
    body: data.body || 'فائدة جديدة في دقيقتين',
    icon: `${ROOT}assets/img/logo-192.png`,
    badge: `${ROOT}assets/img/logo-192.png`,
    dir: 'rtl', lang: 'ar', tag: 'dq-faida'
  }));
});

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true })
    .then((list) => (list[0] ? list[0].focus() : self.clients.openWindow(ROOT))));
});
