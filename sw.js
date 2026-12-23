/* service worker: يخلي الموقع يفتح أوفلاين، ويجيب أي تحديث من الشبكة أول ما تكون فيه شبكة.
   البطاقات نفسها دايمًا من الشبكة (/api) — مش بتتخزن هنا.
   رقم الكاش: أي تعديل في الموقع لازم يرفع الرقم ده عشان الكاش القديم يتمسح. */
var CACHE = 'dq-v19';
var SHELL = [
  '/', '/index.html',
  '/assets/css/style.css', '/assets/css/fonts.css', '/assets/css/notif.css',
  '/assets/js/app.js', '/assets/js/ilm.js', '/assets/js/notif.js',
  '/assets/img/logo.webp', '/assets/img/favicon.png', '/assets/img/qr.png?v=18',
  '/assets/site.webmanifest'
];

self.addEventListener('install', function (e) {
  e.waitUntil(
    caches.open(CACHE)
      .then(function (c) { return Promise.all(SHELL.map(function (u) { return c.add(u).catch(function () {}); })); })
      .then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys()
      .then(function (keys) {
        return Promise.all(keys.map(function (k) { return k === CACHE ? null : caches.delete(k); }));
      })
      .then(function () { return self.clients.claim(); })
  );
});

/* الصفحة تطلب من النسخة الجديدة تاخد مكانها فورًا */
self.addEventListener('message', function (e) {
  if (e.data && (e.data.type === 'SKIP_WAITING' || e.data === 'SKIP_WAITING')) {
    self.skipWaiting();
  }
});

function cachePut(req, res) {
  if (!res || !res.ok || res.type === 'opaque') return;
  var copy = res.clone();
  caches.open(CACHE).then(function (c) { c.put(req, copy); }).catch(function () {});
}

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.indexOf('/api/') === 0) return;          /* البطاقات من الشبكة فقط */

  /* الخطوط والصور: من الكاش فورًا (نادرًا ما تتغير) */
  if (/\.(woff2?|png|webp|jpe?g|svg|ico|gif)$/i.test(url.pathname)) {
    e.respondWith(
      caches.match(req).then(function (hit) {
        return hit || fetch(req).then(function (res) { cachePut(req, res); return res; });
      })
    );
    return;
  }

  /* الصفحة والسكربتات والاستايل: الشبكة أولًا دايمًا وبلا كاش وسيط،
     ولو مفيش شبكة نرجع للكاش. كده أي تحديث بيوصل على طول ومفيش خلط
     بين index.html جديد وapp.js قديم. */
  e.respondWith(
    fetch(req.url, { cache: 'no-store', credentials: 'same-origin' })
      .then(function (res) { cachePut(req, res); return res; })
      .catch(function () {
        return caches.match(req, { ignoreSearch: true }).then(function (hit) {
          if (hit) return hit;
          if (req.mode === 'navigate') return caches.match('/index.html', { ignoreSearch: true });
          return Response.error();
        });
      })
  );
});

/* ---------- إشعارات الويب: استقبال الدفع وعرض الإشعار ---------- */
self.addEventListener('push', function (e) {
  var data = { title: 'دقيقتين', body: 'فائدة جديدة في دقيقتين', url: '/' };
  try { if (e.data) data = Object.assign(data, e.data.json()); } catch (err) {
    try { if (e.data) data.body = e.data.text(); } catch (err2) {}
  }
  e.waitUntil(self.registration.showNotification(data.title || 'دقيقتين', {
    body: data.body || '',
    icon: '/assets/img/logo-192.png',
    badge: '/assets/img/logo-192.png',
    dir: 'rtl',
    lang: 'ar',
    tag: 'dq-faida',
    renotify: false,
    data: { url: data.url || '/' }
  }));
});

self.addEventListener('notificationclick', function (e) {
  e.notification.close();
  var target = (e.notification.data && e.notification.data.url) || '/';
  e.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (list) {
      for (var i = 0; i < list.length; i++) {
        if (list[i].url.indexOf(self.location.origin) === 0) { list[i].focus(); return; }
      }
      return self.clients.openWindow(target);
    })
  );
});
