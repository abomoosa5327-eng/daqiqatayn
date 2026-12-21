/* بطاقات في فضل العلم ونشره — كارت متغيّر أعلى الرئيسية.
   النصوص منقولة حرفيًا من ملف «بطاقات في فضل العلم ونشره» بلا زيادة ولا حذف. */
(function () {
  'use strict';

  var SECTIONS = [
    "بلّغ ولو آية من القرآن الكريم",
    "من كلام النبي ﷺ",
    "العلم في البيوت والمجالس",
    "من كلام السلف والعلماء"
  ];

  var CARDS = [
    { s: 0, t: "﴿وَمَنْ أَحْسَنُ قَوْلًا مِمَّنْ دَعَا إِلَى اللَّهِ وَعَمِلَ صَالِحًا﴾", r: "سورة فصلت: 33" },
    { s: 0, t: "﴿وَلْتَكُنْ مِنْكُمْ أُمَّةٌ يَدْعُونَ إِلَى الْخَيْرِ﴾", r: "سورة آل عمران: 104" },
    { s: 0, t: "﴿كُنْتُمْ خَيْرَ أُمَّةٍ أُخْرِجَتْ لِلنَّاسِ تَأْمُرُونَ بِالْمَعْرُوفِ وَتَنْهَوْنَ عَنِ الْمُنْكَرِ﴾", r: "سورة آل عمران: 110" },
    { s: 0, t: "﴿وَذَكِّرْ فَإِنَّ الذِّكْرَى تَنْفَعُ الْمُؤْمِنِينَ﴾", r: "سورة الذاريات: 55" },
    { s: 0, t: "﴿وَالْعَصْرِ ۝ إِنَّ الْإِنْسَانَ لَفِي خُسْرٍ ۝ إِلَّا الَّذِينَ آمَنُوا وَعَمِلُوا الصَّالِحَاتِ وَتَوَاصَوْا بِالْحَقِّ وَتَوَاصَوْا بِالصَّبْرِ﴾", r: "سورة العصر" },
    { s: 1, t: "«بلّغوا عني ولو آية»", r: "النبي ﷺ" },
    { s: 1, t: "«فليبلّغ الشاهد الغائب، فرُبّ مبلَّغ أوعى من سامع»", r: "النبي ﷺ" },
    { s: 1, t: "«نضّر الله امرأً سمع منا حديثًا فحفظه حتى يبلّغه»", r: "النبي ﷺ" },
    { s: 1, t: "«من دلّ على خير فله مثل أجر فاعله»", r: "النبي ﷺ" },
    { s: 1, t: "«من دعا إلى هدى كان له من الأجر مثل أجور من تبعه، لا ينقص ذلك من أجورهم شيئًا»", r: "النبي ﷺ" },
    { s: 1, t: "«لأن يهدي الله بك رجلًا واحدًا خير لك من حمر النعم»", r: "النبي ﷺ" },
    { s: 1, t: "«من سنّ في الإسلام سنة حسنة فله أجرها، وأجر من عمل بها بعده، من غير أن ينقص من أجورهم شيء»", r: "النبي ﷺ" },
    { s: 1, t: "«إذا مات الإنسان انقطع عنه عمله إلا من ثلاثة: إلا من صدقة جارية، أو علم ينتفع به، أو ولد صالح يدعو له»", r: "النبي ﷺ" },
    { s: 1, t: "«خيركم من تعلّم القرآن وعلّمه»", r: "النبي ﷺ" },
    { s: 1, t: "«إن الله وملائكته وأهل السماوات والأرض، حتى النملة في جحرها، وحتى الحوت، ليصلّون على معلّم الناس الخير»", r: "النبي ﷺ" },
    { s: 1, t: "«لا تحقرنّ من المعروف شيئًا»", r: "النبي ﷺ" },
    { s: 1, t: "«الكلمة الطيبة صدقة»", r: "النبي ﷺ" },
    { s: 1, t: "«وأمرُك بالمعروف ونهيُك عن المنكر صدقة، وإرشادُك الرجلَ في أرض الضلال لك صدقة»", r: "النبي ﷺ" },
    { s: 2, t: "﴿يَا أَيُّهَا الَّذِينَ آمَنُوا قُوا أَنْفُسَكُمْ وَأَهْلِيكُمْ نَارًا﴾", r: "سورة التحريم: 6" },
    { s: 2, t: "في قوله تعالى: ﴿قُوا أَنْفُسَكُمْ وَأَهْلِيكُمْ نَارًا﴾ قال: «علّموهم وأدّبوهم»", r: "علي بن أبي طالب رضي الله عنه" },
    { s: 2, t: "﴿وَأْمُرْ أَهْلَكَ بِالصَّلَاةِ وَاصْطَبِرْ عَلَيْهَا﴾", r: "سورة طه: 132" },
    { s: 2, t: "«ارجعوا إلى أهليكم، فأقيموا فيهم، وعلّموهم، ومروهم»", r: "النبي ﷺ" },
    { s: 2, t: "«مروا أولادكم بالصلاة وهم أبناء سبع سنين»", r: "النبي ﷺ" },
    { s: 2, t: "«ما اجتمع قوم في بيت من بيوت الله، يتلون كتاب الله ويتدارسونه بينهم، إلا نزلت عليهم السكينة، وغشيتهم الرحمة، وحفّتهم الملائكة، وذكرهم الله فيمن عنده»", r: "النبي ﷺ" },
    { s: 2, t: "«ما جلس قوم مجلسًا لم يذكروا الله فيه، ولم يصلّوا على نبيهم، إلا كان عليهم تِرة»", r: "النبي ﷺ" },
    { s: 2, t: "«كان النبي ﷺ يتخوّلنا بالموعظة في الأيام، كراهة السآمة علينا»", r: "عبد الله بن مسعود رضي الله عنه" },
    { s: 2, t: "«عليكم أن تبلّغوا ما سمعتم لمن وراءكم من أهل وأولاد وإخوان وجيران، في السفر، في السيارة، في الطائرة، في أي مكان»", r: "الشيخ عبد العزيز بن باز رحمه الله" },
    { s: 2, t: "«إن حضرتم مجلس علم واستفدتم منه علومًا وأحكامًا تنفعكم في الدنيا والآخرة، فبلّغوها إلى أناس ما يعرفونها»", r: "الشيخ عبد العزيز بن باز رحمه الله" },
    { s: 3, t: "«العالم والمتعلم شريكان في الأجر»", r: "أبو الدرداء رضي الله عنه" },
    { s: 3, t: "«وتعليمه لمن لا يعلمه صدقة»", r: "يُروى عن معاذ بن جبل رضي الله عنه" },
    { s: 3, t: "«ولتُفشوا العلم، ولتجلسوا حتى يُعلَّم من لا يعلم، فإن العلم لا يهلك حتى يكون سرًّا»", r: "عمر بن عبد العزيز رحمه الله" },
    { s: 3, t: "سُئل: هل «بلّغوا عني ولو آية» خاصة بطالب العلم؟ فقال: «لا، حتى غيره، كل مؤمن يستطيع يبلّغ ولو آية، طالب العلم وكل مؤمن»", r: "الشيخ عبد العزيز بن باز رحمه الله" },
    { s: 3, t: "«الواجب التبليغ عن الله، ولو آية، ولو حديث واحد»", r: "الشيخ عبد العزيز بن باز رحمه الله" },
    { s: 3, t: "«تعليم القرآن متيسّر ولو ما كان عنده علم... يعلّمهم الفاتحة، يعلّمهم المفصّل، جزاه الله خيرًا»", r: "الشيخ عبد العزيز بن باز رحمه الله" },
    { s: 3, t: "«تعلّمنا على ناس لا يعرفون شيئًا من العلم، لكن أخذنا عنهم القرآن ونحن صغار، فيهم خير وفيهم بركة، غفر الله لهم»", r: "الشيخ عبد العزيز بن باز رحمه الله" },
    { s: 3, t: "«يجب أن تحرص على نشر العلم بكل نشاط وقوة، وألا يكون أهل الباطل أنشط في باطلهم»", r: "الشيخ عبد العزيز بن باز رحمه الله" },
    { s: 3, t: "«لا يبلّغ إلا شيئًا حفظه وعلمه يقينًا، يبلّغه لغيره حتى يستفيد غيره من ذلك»", r: "الشيخ عبد العزيز بن باز رحمه الله" },
    { s: 3, t: "«يقول بعض الناس: أنا أبلّغ ولكن لا فائدة! ... الأجيال التي عندك الآن قد لا تنتفع، لكن الأجيال المستقبلة ربما تنتفع»", r: "الشيخ محمد بن صالح العثيمين رحمه الله" }
  ];

  var KEY = 'dq_ilm_last';
  var PERIOD = 120000;            /* كل دقيقتين، مثل كارت «لطائف وتدبرات» */
  var card, badgeEl, textEl, refEl, nextBtn;
  var timer = null, busy = false;

  /* بطاقة عشوائية، وبنتجنّب تكرار آخر بطاقة ظهرت */
  function pick() {
    var n = CARDS.length, last = -1;
    try { last = parseInt(localStorage.getItem(KEY), 10); } catch (e) { last = -1; }
    var i = Math.floor(Math.random() * n);
    if (n > 1 && i === last) i = (i + 1 + Math.floor(Math.random() * (n - 1))) % n;
    try { localStorage.setItem(KEY, String(i)); } catch (e) { /* التخزين مقفول */ }
    return i;
  }

  function fill(i) {
    var c = CARDS[i];
    if (!c) return false;
    badgeEl.textContent = SECTIONS[c.s] || '';
    textEl.textContent = c.t;
    refEl.textContent = c.r;
    card.classList.toggle('is-long', c.t.length > 120);
    return true;
  }

  function show(animate) {
    if (!card || busy) return;
    if (!animate) { fill(pick()); return; }
    busy = true;
    card.classList.add('is-out');
    nextBtn.classList.remove('is-spin');
    void nextBtn.offsetWidth;
    nextBtn.classList.add('is-spin');
    setTimeout(function () {
      fill(pick());
      card.classList.remove('is-out');
      setTimeout(function () { busy = false; }, 240);
    }, 200);
  }

  function stopTimer() { if (timer) { clearInterval(timer); timer = null; } }
  function startTimer() {
    stopTimer();
    timer = setInterval(function () {
      if (!document.body.contains(card)) { stopTimer(); return; }
      if (document.hidden) return;
      show(true);
    }, PERIOD);
  }

  /* تثبيت التطبيق (PWA): الزر ظاهر دايمًا — برومبت لو المتصفح سمح، وتعليمات قصيرة لو ما سمحش */
  function initInstall() {
    var btn = document.getElementById('ilmInstall');
    var note = document.getElementById('ilmNote');
    if (!btn) return;
    var deferred = null;
    if (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) { btn.hidden = true; return; }
    window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); deferred = e; });
    window.addEventListener('appinstalled', function () { btn.hidden = true; if (note) note.hidden = true; });
    btn.addEventListener('click', function () {
      if (deferred) {
        deferred.prompt();
        if (deferred.userChoice) deferred.userChoice.then(function () { deferred = null; });
        return;
      }
      if (note) note.hidden = !note.hidden;
    });
    if ('serviceWorker' in navigator) {
      try { navigator.serviceWorker.register('/sw.js').catch(function () {}); } catch (e) {}
    }
  }

  /* ---------- عدّاد الدقيقتين: ضغطة تبدأ العدّ، وضغطة تانية ترجّعه ---------- */
  var TIMER_MS = 120000;
  function initTimer() {
    var btn = document.getElementById('ilmTimer');
    var txt = document.getElementById('ilmTimerText');
    if (!btn || !txt) return;
    var endAt = 0, tick = null;
    function fmt(ms) {
      var s = Math.max(0, Math.ceil(ms / 1000));
      var m = Math.floor(s / 60), r = s % 60;
      return arD(m) + ':' + (r < 10 ? '٠' : '') + arD(r);
    }
    function stop(done) {
      if (tick) { clearInterval(tick); tick = null; }
      endAt = 0;
      btn.classList.remove('is-run');
      if (done) { btn.classList.add('is-done'); txt.textContent = 'انتهى الوقت'; }
      else { btn.classList.remove('is-done'); txt.textContent = fmt(TIMER_MS); }
    }
    function paint() {
      var left = endAt - Date.now();
      if (left <= 0) { stop(true); return; }
      txt.textContent = fmt(left);
    }
    btn.addEventListener('click', function () {
      if (tick) { stop(false); return; }
      btn.classList.remove('is-done');
      btn.classList.add('is-run');
      endAt = Date.now() + TIMER_MS;
      paint();
      tick = setInterval(paint, 250);
    });
    txt.textContent = fmt(TIMER_MS);
  }

  /* ---------- عدّاد رمضان: نفس منطق كارت ختمتين، بألوان دقيقتين ---------- */
  /* ١ رمضان و١ شوال بتقويم أم القرى، بمنتصف ليل القاهرة */
  var RM_TABLE = [
    [1448, '2027-02-08T00:00:00+02:00', '2027-03-09T00:00:00+02:00'],
    [1449, '2028-01-28T00:00:00+02:00', '2028-02-26T00:00:00+02:00'],
    [1450, '2029-01-16T00:00:00+02:00', '2029-02-14T00:00:00+02:00'],
    [1451, '2030-01-05T00:00:00+02:00', '2030-02-04T00:00:00+02:00'],
    [1452, '2030-12-26T00:00:00+02:00', '2031-01-24T00:00:00+02:00'],
    [1453, '2031-12-16T00:00:00+02:00', '2032-01-14T00:00:00+02:00'],
    [1454, '2032-12-04T00:00:00+02:00', '2033-01-03T00:00:00+02:00'],
    [1455, '2033-11-23T00:00:00+02:00', '2033-12-23T00:00:00+02:00'],
    [1456, '2034-11-12T00:00:00+02:00', '2034-12-12T00:00:00+02:00'],
    [1457, '2035-11-01T00:00:00+02:00', '2035-12-01T00:00:00+02:00'],
    [1458, '2036-10-21T00:00:00+03:00', '2036-11-19T00:00:00+02:00'],
    [1459, '2037-10-10T00:00:00+03:00', '2037-11-09T00:00:00+02:00'],
    [1460, '2038-09-30T00:00:00+03:00', '2038-10-29T00:00:00+02:00'],
    [1461, '2039-09-19T00:00:00+03:00', '2039-10-19T00:00:00+03:00'],
    [1462, '2040-09-08T00:00:00+03:00', '2040-10-07T00:00:00+03:00'],
    [1463, '2041-08-28T00:00:00+03:00', '2041-09-27T00:00:00+03:00'],
    [1464, '2042-08-17T00:00:00+03:00', '2042-09-16T00:00:00+03:00'],
    [1465, '2043-08-06T00:00:00+03:00', '2043-09-05T00:00:00+03:00'],
    [1466, '2044-07-26T00:00:00+03:00', '2044-08-24T00:00:00+03:00'],
    [1467, '2045-07-16T00:00:00+03:00', '2045-08-14T00:00:00+03:00'],
    [1468, '2046-07-05T00:00:00+03:00', '2046-08-04T00:00:00+03:00'],
    [1469, '2047-06-25T00:00:00+03:00', '2047-07-24T00:00:00+03:00'],
    [1470, '2048-06-13T00:00:00+03:00', '2048-07-13T00:00:00+03:00'],
    [1471, '2049-06-02T00:00:00+03:00', '2049-07-02T00:00:00+03:00'],
    [1472, '2050-05-22T00:00:00+03:00', '2050-06-21T00:00:00+03:00']
  ];

  function arD(v) { return String(v).replace(/[0-9]/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'[Number(d)]; }); }

  function rmState(now) {
    for (var i = 0; i < RM_TABLE.length; i++) {
      var hy = RM_TABLE[i][0], st = Date.parse(RM_TABLE[i][1]), en = Date.parse(RM_TABLE[i][2]);
      if (now < st) return { mode: 'before', hy: hy, start: st, end: en };
      if (now < en) return { mode: 'during', hy: hy, start: st, end: en };
    }
    return null;
  }

  function rmTick() {
    var el = document.getElementById('rmD');
    if (!el) return false;
    var st = rmState(Date.now());
    if (!st || st.mode !== 'before') return false;
    var left = st.start - Date.now();
    if (left <= 0) return false;
    function pad(n) { var s = String(n); return arD(s.length < 2 ? '0' + s : s); }
    el.textContent = pad(Math.floor(left / 86400000));
    document.getElementById('rmH').textContent = pad(Math.floor(left / 3600000) % 24);
    document.getElementById('rmM').textContent = pad(Math.floor(left / 60000) % 60);
    document.getElementById('rmS').textContent = pad(Math.floor(left / 1000) % 60);
    var days = Math.floor(left / 86400000);
    var line = document.getElementById('rmLine');
    if (line) {
      line.textContent = days >= 2
        ? 'باقٍ على رمضان المبارك ' + arD(days) + ' يومًا بإذن الله'
        : (days === 1 ? 'باقٍ على رمضان المبارك يوم واحد بإذن الله'
          : 'باقٍ على رمضان المبارك ساعات بإذن الله');
    }
    return true;
  }

  function initRamadan() {
    var card = document.getElementById('rmCard');
    if (!card) return;
    var st = rmState(Date.now());
    if (!st) { card.hidden = true; return; }
    var yearEl = document.getElementById('rmYear');
    if (yearEl) yearEl.textContent = arD(st.hy);
    if (st.mode === 'during') {
      card.classList.add('is-now');
      var h = document.getElementById('rmHead');
      var line = document.getElementById('rmLine');
      if (h) h.innerHTML = 'رمضان المبارك <span class="rm-y">' + arD(st.hy) + '</span> هـ';
      if (line) line.textContent = 'بلغنا الله رمضان، وتقبّل منّا ومنكم صالح العمل.';
      return;
    }
    if (!rmTick()) return;
    setInterval(rmTick, 1000);
  }



  /* ---------- «كل البطاقات»: عارض بتكبير وسحب وتدوير + عدّاد ---------- */
  function initStudioZoom() {
    var view = document.getElementById('studioView');
    if (!view) return;
    var stage = view.querySelector('.sview-stage');
    var img = document.getElementById('studioViewImg');
    var scroll = document.getElementById('studioScroll');
    if (!stage || !img) return;

    var S = { s: 1, r: 0, x: 0, y: 0 };
    var idx = -1, total = 0;

    function apply() {
      img.style.transformOrigin = '50% 50%';
      img.style.transform = 'translate(' + S.x + 'px,' + S.y + 'px) rotate(' + S.r + 'deg) scale(' + S.s + ')';
    }
    function reset() { S.s = 1; S.r = 0; S.x = 0; S.y = 0; apply(); }

    var rot = document.createElement('button');
    rot.type = 'button';
    rot.className = 'sview-rot';
    rot.setAttribute('aria-label', 'تدوير البطاقة');
    rot.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 11a8 8 0 1 0-2.3 5.7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path d="M20 4v6h-6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    rot.addEventListener('click', function (e) { e.stopPropagation(); S.r = (S.r + 90) % 360; apply(); });
    stage.appendChild(rot);

    if (scroll) {
      scroll.addEventListener('click', function (e) {
        var it = e.target && e.target.closest ? e.target.closest('.studio-item') : null;
        if (!it) return;
        idx = Number(it.getAttribute('data-i'));
        total = scroll.querySelectorAll('.studio-item').length;
        reset();
      }, true);
    }
    ['studioPrev', 'studioNext'].forEach(function (bid) {
      var b = document.getElementById(bid);
      if (!b) return;
      b.addEventListener('click', function () {
        if (idx >= 0) {
          idx = bid === 'studioNext' ? Math.min(total - 1, idx + 1) : Math.max(0, idx - 1);
        }
        reset();
      });
    });
    var closeBtn = document.getElementById('studioViewClose');
    if (closeBtn) closeBtn.addEventListener('click', reset);
    var back = document.getElementById('studioViewBack');
    if (back) back.addEventListener('click', reset);

    /* الإيماءة: إصبعين = تكبير/تحريك، إصبع واحد مكبّر = تحريك، إصبع واحد ١× = سابق/تالي */
    var mode = '', d0 = 0, s0 = 1, x0 = 0, y0 = 0, cx0 = 0, cy0 = 0, lastTap = 0;
    function dist(a, b) { var dx = a.clientX - b.clientX, dy = a.clientY - b.clientY; return Math.sqrt(dx * dx + dy * dy) || 1; }

    stage.addEventListener('touchstart', function (e) {
      var t = e.touches;
      if (t.length === 2) {
        mode = 'pinch'; d0 = dist(t[0], t[1]); s0 = S.s;
        cx0 = (t[0].clientX + t[1].clientX) / 2; cy0 = (t[0].clientY + t[1].clientY) / 2;
        x0 = S.x; y0 = S.y;
      } else if (t.length === 1) {
        mode = 'drag'; x0 = t[0].clientX; y0 = t[0].clientY; cx0 = S.x; cy0 = S.y;
        var now = Date.now();
        if (now - lastTap < 300) {
          if (S.s > 1.05) reset(); else { S.s = 2.6; apply(); }
          lastTap = 0; mode = '';
        } else { lastTap = now; }
      }
    }, { passive: true });

    stage.addEventListener('touchmove', function (e) {
      var t = e.touches;
      if (mode === 'pinch' && t.length === 2) {
        e.preventDefault();
        S.s = Math.min(8, Math.max(0.4, s0 * (dist(t[0], t[1]) / d0)));
        S.x = x0 + ((t[0].clientX + t[1].clientX) / 2 - cx0);
        S.y = y0 + ((t[0].clientY + t[1].clientY) / 2 - cy0);
        apply();
      } else if (mode === 'drag' && t.length === 1 && S.s > 1.02) {
        e.preventDefault();
        S.x = cx0 + (t[0].clientX - x0);
        S.y = cy0 + (t[0].clientY - y0);
        apply();
      }
    }, { passive: false });

    stage.addEventListener('touchend', function (e) {
      if (mode === 'drag' && S.s <= 1.02 && e.changedTouches && e.changedTouches.length) {
        var dx = e.changedTouches[0].clientX - x0;
        var dy = e.changedTouches[0].clientY - y0;
        if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.4) {
          var b = document.getElementById(dx < 0 ? 'studioNext' : 'studioPrev');
          if (b && !b.disabled) b.click();
        }
      }
      if (mode === 'pinch' && S.s < 0.55) { S.s = 1; apply(); }
      mode = '';
    }, { passive: true });
    stage.addEventListener('touchcancel', function () { mode = ''; }, { passive: true });

    var mo = new MutationObserver(function () { if (view.hidden) reset(); });
    mo.observe(view, { attributes: true, attributeFilter: ['hidden'] });
  }

  function init() {
    initInstall();
    initTimer();
    initRamadan();
    initStudioZoom();
    card = document.getElementById('ilmCard');
    if (!card) return;
    badgeEl = document.getElementById('ilmBadge');
    textEl = document.getElementById('ilmText');
    refEl = document.getElementById('ilmRef');
    nextBtn = document.getElementById('ilmNext');
    if (!badgeEl || !textEl || !refEl || !nextBtn || !CARDS.length) return;

    function change(e) {
      if (e) { e.preventDefault(); e.stopPropagation(); }
      show(true);
    }
    nextBtn.addEventListener('click', change);
    card.addEventListener('click', change);

    show(false);
    startTimer();
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) stopTimer(); else startTimer();
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
