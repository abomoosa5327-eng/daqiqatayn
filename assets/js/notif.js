/* notif.js — إشعارات اختيارية.
   لا يُطلب إذن المتصفح إلا بضغط المستخدم على الزر (مفيش طلب تلقائي عند التحميل)،
   والاشتراك يتخزن في D1 عبر /api/push?action=sub. */
(function () {
  var card = document.getElementById('notifCard');
  if (!card) return;
  var btn = document.getElementById('notifBtn');
  var title = document.getElementById('notifTitle');
  var desc = document.getElementById('notifDesc');
  var fine = document.getElementById('notifFine');

  /* نافذة صغيرة تُفتح من زر «إشعارات الفوائد» تحت — مفيش أي طلب إذن قبل ضغط زر التفعيل */
  var sheet = document.getElementById('notifSheet');
  var openBtn = document.getElementById('notifOpen');
  var closeBtn = document.getElementById('notifSheetClose');
  var sheetBack = document.getElementById('notifSheetBack');
  function openSheet() { if (sheet) sheet.hidden = false; }
  function closeSheet() { if (sheet) sheet.hidden = true; }
  if (openBtn) openBtn.addEventListener('click', openSheet);
  if (closeBtn) closeBtn.addEventListener('click', closeSheet);
  if (sheetBack) sheetBack.addEventListener('click', closeSheet);
  /* إغلاق بمفتاح Esc زي باقي النوافذ */
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && sheet && !sheet.hidden) closeSheet();
  });

  var isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  var standalone = (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;
  var supported = ('serviceWorker' in navigator) && ('PushManager' in window) && ('Notification' in window);

  function b64ToBytes(s) {
    var pad = '='.repeat((4 - (s.length % 4)) % 4);
    var b = atob((s + pad).replace(/-/g, '+').replace(/_/g, '/'));
    var out = new Uint8Array(b.length);
    for (var i = 0; i < b.length; i++) out[i] = b.charCodeAt(i);
    return out;
  }

  function post(path, body) {
    return fetch(path, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body || {})
    }).then(function (r) { return r.json().catch(function () { return {}; }); });
  }

  function showEnabled(on) {
    card.hidden = false;
    if (on) {
      title.textContent = 'الإشعارات مفعّلة';
      desc.textContent = 'تصلك فائدة قصيرة كل ست ساعات تقريبًا، ولا شيء غيرها.';
      btn.textContent = 'إيقاف';
      btn.setAttribute('data-on', '1');
      fine.textContent = 'إشعارات «دقيقتين» تصلك بين حين وآخر، ولك أن توقفها متى شئت.';
    } else {
      title.textContent = 'فعّل الإشعارات';
      desc.textContent = 'فائدة قصيرة تصلك كل ست ساعات تقريبًا، ولا شيء غيرها.';
      btn.textContent = 'تفعيل';
      btn.setAttribute('data-on', '0');
      fine.textContent = 'فعّل الإشعارات ليصلك من هذا الموقع فائدة قصيرة بين حين وآخر، تذكّرك بما ينفعك في دقيقتين.';
    }
    btn.disabled = false;
  }

  /* الآيفون: إشعارات الويب للتطبيق المثبّت فقط */
  if (!supported) {
    if (isIOS && !standalone) {
      card.hidden = false;
      title.textContent = 'الإشعارات على الآيفون';
      desc.textContent = 'أضف الموقع إلى الشاشة الرئيسية، ثم افتحه من الأيقونة وفعّل الإشعارات من هناك.';
      btn.hidden = true;
      fine.textContent = 'سفاري لا يسمح بإشعارات الويب إلا للتطبيق المثبّت على الشاشة الرئيسية (iOS 16.4 فأحدث).';
    }
    return;
  }

  function currentSub() {
    return navigator.serviceWorker.ready.then(function (reg) {
      return reg.pushManager.getSubscription();
    }).catch(function () { return null; });
  }

  function enable() {
    btn.disabled = true;
    btn.textContent = 'جارٍ التفعيل…';
    Notification.requestPermission().then(function (perm) {
      if (perm !== 'granted') {
        showEnabled(false);
        title.textContent = 'الإشعارات غير مسموحة';
        desc.textContent = 'المتصفح رفض الإشعارات. تسمح بها من إعدادات الموقع في المتصفح ثم تعود.';
        fine.textContent = 'لم يُطلب منك أي شيء غير ما اخترته، ويمكنك المحاولة في أي وقت.';
        return;
      }
      return fetch('/api/push?action=key').then(function (r) { return r.json(); }).then(function (k) {
        if (!k || !k.key) throw new Error('no_key');
        return navigator.serviceWorker.ready.then(function (reg) {
          return reg.pushManager.getSubscription().then(function (old) {
            if (old) return old;
            return reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToBytes(k.key) });
          });
        });
      }).then(function (sub) {
        var raw = sub.toJSON ? sub.toJSON() : { endpoint: sub.endpoint, keys: { p256dh: '', auth: '' } };
        return post('/api/push?action=sub', { subscription: raw }).then(function (res) {
          if (!res || !res.ok) throw new Error('store_failed');
          showEnabled(true);
        });
      });
    }).catch(function () {
      showEnabled(false);
      title.textContent = 'تعذّر تفعيل الإشعارات';
      desc.textContent = 'حاول مرة أخرى بعد إعادة تحميل الصفحة.';
    }).then(function () {
      if (btn.getAttribute('data-on') !== '1') btn.disabled = false;
    });
  }

  function disable() {
    btn.disabled = true;
    btn.textContent = 'جارٍ الإيقاف…';
    currentSub().then(function (sub) {
      if (!sub) return null;
      var endpoint = sub.endpoint;
      return sub.unsubscribe().then(function () {
        return post('/api/push?action=unsub', { endpoint: endpoint });
      });
    }).then(function () { showEnabled(false); }).catch(function () { showEnabled(false); });
  }

  btn.addEventListener('click', function () {
    if (btn.getAttribute('data-on') === '1') disable(); else enable();
  });

  /* الحالة الأولية: نعرض البطاقة فقط لو الإشعارات مدعومة، وبنقرأ الاشتراك بلا أي طلب إذن. */
  currentSub().then(function (sub) {
    showEnabled(!!sub);
  }).catch(function () { showEnabled(false); });
})();
