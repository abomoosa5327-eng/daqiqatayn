/* service worker: يخلي الموقع يفتح أوفلاين، ويجيب أي تحديث من الشبكة أول ما تكون فيه شبكة.
   البطاقات نفسها دايمًا من الشبكة (/api) — مش بتتخزن هنا. */
var CACHE = 'dq-v8';
var SHELL = [
  '/', '/index.html',
  '/assets/css/style.css', '/assets/css/fonts.css',
  '/assets/js/app.js', '/assets/js/ilm.js',
  '/assets/img/logo.webp', '/assets/img/favicon.png', '/assets/img/qr.png',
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

  /* الصفحة والسكربتات: الشبكة أولًا، ولو مفيش شبكة نرجع للكاش */
  e.respondWith(
    fetch(req).then(function (res) { cachePut(req, res); return res; })
      .catch(function () {
        return caches.match(req).then(function (hit) {
          if (hit) return hit;
          if (req.mode === 'navigate') return caches.match('/index.html');
          return Response.error();
        });
      })
  );
});

/* ---------- إشعارات الويب: استقبال الفائدة القصيرة ---------- */
self.addEventListener('push', function (event) {
  var data = { title: 'دقيقتين', body: '', url: '/' };
  try { if (event.data) data = Object.assign(data, event.data.json()); } catch (e) {
    try { data.body = event.data ? event.data.text() : ''; } catch (e2) {}
  }
  event.waitUntil(self.registration.showNotification(data.title || 'دقيقتين', {
    body: data.body || '',
    icon: '/assets/img/logo-192.png',
    badge: '/assets/img/favicon.png',
    dir: 'rtl',
    lang: 'ar',
    tag: 'dq-benefit',
    data: { url: data.url || '/' }
  }));
});

self.addEventListener('notificationclick', function (event) {
  event.notification.close();
  var url = (event.notification.data && event.notification.data.url) || '/';
  event.waitUntil(clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (list) {
    for (var i = 0; i < list.length; i++) {
      if (list[i].url.indexOf(self.location.origin) === 0) {
        list[i].focus();
        if (list[i].navigate) { try { list[i].navigate(url); } catch (e) {} }
        return;
      }
    }
    return clients.openWindow(url);
  }));
});
