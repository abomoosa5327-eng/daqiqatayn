/* دقيقتين — فائدة في دقيقتين */
(function () {
  'use strict';

  window.__DQ_BUILD = '13';   /* رقم النسخة: يظهر في التصحيح ويُستخدم لمقارنة الملفات */

  /* التمرير بيتحكم فيه التطبيق بنفسه: مع الوضع التلقائي المتصفح بيرجّع موضع التمرير
     المحفوظ مع مدخل التاريخ، فالصفحة كانت تقفز لأعلى لحظة قفل البطاقة أو الرجوع. */
  try { if ('scrollRestoration' in history) history.scrollRestoration = 'manual'; } catch (e) {}

  var AR = '٠١٢٣٤٥٦٧٨٩';
  var COLORS = ['#0B3A6C', '#0F7A4A', '#B82828', '#A9761B', '#2D7FB8', '#7A3E8F', '#B5541F', '#0E6B6B', '#8A2F4E', '#3B5A1F'];
  var SITE = 'https://daqiqatayn.pages.dev';

  var $ = function (id) { return document.getElementById(id); };
  var deck = $('deck'), sentinel = $('sentinel'), stage = $('stage'), card = $('card');
  var actions = $('actions'), saveBtn = $('saveBtn'), shareBtn = $('shareBtn'), closeBtn = $('closeBtn');
  var secBtn = $('secBtn'), secLabel = $('secLabel'), countEl = $('count');
  var sheet = $('sheet'), sheetList = $('sheetList'), sheetBack = $('sheetBack'), stageBack = $('stageBack');
  var toastEl = $('toast'), canvas = $('canvas');
  var startEl = $('start'), startBack = $('startBack'), wheelCv = $('wheel');
  var spinBtn = $('spinBtn'), wheelBtn = $('wheelBtn');
  var choicesEl = $('choices'), wheelScreen = $('wheelScreen'), wheelThumb = $('wheelThumb');
  var optWheel = $('optWheel'), optGrid = $('optGrid'), backBtn = $('backBtn');
  var landingTop = $('landingTop'), frameEl = $('frame'), pageEl = $('page');
  var homeBtn = $('homeBtn'), selAll = $('selAll'), selNone = $('selNone');
  var studioEl = $('studio'), studioScroll = $('studioScroll'), studioCount = $('studioCount');
  var studioBackBtn = $('studioBack');
  var studioView = $('studioView'), studioViewImg = $('studioViewImg'), studioViewNo = $('studioViewNo');
  var studioSaveBtn = $('studioSave'), studioShareBtn = $('studioShare');
  var studioPrev = $('studioPrev'), studioNext = $('studioNext');
  var studioViewClose = $('studioViewClose'), studioViewBack = $('studioViewBack');

  var sid = 's' + Math.random().toString(36).slice(2) + Date.now().toString(36);
  var meta = null;
  var selected = [];            // الكتب المختارة (كلها افتراضيًا)
  var total = 0;
  var rendered = 0;
  /* البطاقات اللي اتفرج عليها في الزيارة دي: نفس الرقم ما يرجّعش نفس الفائدة،
     ومفيش تكرار غير لما تلف كل الفوائد المتاحة. */
  var seen = Object.create(null);
  var seenCount = 0;
  var busy = {};
  var current = null;
  var lastCardEl = null;
  var lastPos = 0;
  var openToken = 0;            // كل فتح بطاقة يأخذ رقمًا، وردود الطلبات القديمة تُهمَل
  var REQ_TIMEOUT = 12000;      // لا نترك هيكل التحميل معلّقًا للأبد على شبكة بطيئة
  var navDepth = 0;             // كام شاشة فرعية فوق الرئيسية اتفتحت في التاريخ

  function ar(n) { return String(n).replace(/[0-9]/g, function (d) { return AR[+d]; }); }
  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }

  /* مهلة على أي طلب: الشبكة البطيئة أو المقطوعة لا تترك البطاقة هيكلًا بلا نهاية */
  function withTimeout(promise, ms) {
    return new Promise(function (resolve, reject) {
      var t = setTimeout(function () { var e = new Error('timeout'); e.name = 'timeout'; reject(e); }, ms);
      promise.then(function (v) { clearTimeout(t); resolve(v); }, function (e) { clearTimeout(t); reject(e); });
    });
  }

  function toast(msg, ms) {
    toastEl.textContent = msg;
    toastEl.hidden = false;
    clearTimeout(toast._t);
    toast._t = setTimeout(function () { toastEl.hidden = true; }, ms || 2600);
  }

  /* ---------- الشبكة ---------- */
  function buildDeck() {
    deck.innerHTML = '';
    rendered = 0;
    resetSeen();
    renderMore(360);
  }

  function renderMore(n) {
    if (rendered >= total) return;
    var frag = document.createDocumentFragment();
    var end = Math.min(total, rendered + n);
    for (var i = rendered + 1; i <= end; i++) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'tile';
      b.setAttribute('data-pos', i);
      b.setAttribute('aria-label', 'البطاقة رقم ' + ar(i));
      var s = document.createElement('b');
      s.textContent = ar(i);
      s.style.color = COLORS[(i * 3 + Math.floor(i / 7)) % COLORS.length];
      b.appendChild(s);
      frag.appendChild(b);
    }
    deck.appendChild(frag);
    rendered = end;
  }

  deck.addEventListener('click', function (e) {
    var t = e.target.closest('.tile');
    if (!t) return;
    var pos = +t.getAttribute('data-pos');
    openPos(pos, t);
  });

  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (entries) {
      if (entries[0].isIntersecting) renderMore(420);
    }, { rootMargin: '1200px' }).observe(sentinel);
  } else {
    window.addEventListener('scroll', function () {
      if (window.innerHeight + window.scrollY > document.body.offsetHeight - 1400) renderMore(420);
    });
  }

  /* ---------- البطاقات المشاهدة في الزيارة ---------- */
  function resetSeen() { seen = Object.create(null); seenCount = 0; }
  function markSeen(d) {
    if (d && d.id !== undefined && d.id !== null && !seen[d.id]) { seen[d.id] = 1; seenCount++; }
  }
  function isRepeat(d) {
    if (!d || d.id === undefined || d.id === null) return false;
    return !!seen[d.id];
  }

  /* ---------- جلب بطاقة من السيرفر ---------- */
  function fetchCard(pos) {
    var books = sourceBook !== null ? String(sourceBook) : booksParam();
    var q = '?pos=' + pos + '&sid=' + encodeURIComponent(sid) + '&books=' + books;
    return fetch('/api/deal' + q, { cache: 'no-store' }).then(function (r) { return r.json(); });
  }

  function openPos(pos, tile) {
    var token = ++openToken;
    lastPos = pos;
    if (stage.hidden) navPush();
    lastCardEl = tile || null;
    clearTimeout(stageHideT);
    stage.hidden = false;
    actions.hidden = true;
    card.className = 'card skeleton';
    card.innerHTML = '<div class="skel-inner"><span class="skel-ring"></span></div>';
    document.body.classList.add('lock');
    requestAnimationFrame(function () {
      stage.classList.add('on');
      try { closeBtn.focus({ preventScroll: true }); } catch (e) {}
    });

    var done = function (d) {
      if (token !== openToken) return;
      cardFonts(d.text).then(function () {
        if (token !== openToken) return;
        current = d;
        try {
          renderCard(d);
        } catch (err) {
          renderCardError('تعذّر عرض هذه البطاقة.');
        }
      });
    };

    /* كل ضغطة = طلب جديد: الرقم مجرد واجهة، والفائدة عشوائية كل مرة.
       طلب واحد لكل رقم في الوقت نفسه (الضغطة المزدوجة ما تفتحش بطاقتين). */
    function ask(tries) {
      var pending = busy[pos];
      if (!pending) {
        pending = busy[pos] = withTimeout(fetchCard(pos), REQ_TIMEOUT);
        pending.catch(function () {}).then(function () { if (busy[pos] === pending) delete busy[pos]; });
      }
      if (tile) tile.classList.add('loading');

      pending.then(function (res) {
        if (tile) tile.classList.remove('loading');
        if (token !== openToken) return;               // فُتحت بطاقة أخرى في الأثناء
        if (res && res.ok && typeof res.text === 'string' && res.text) {
          if (isRepeat(res) && tries < 3) { ask(tries + 1); return; }
          if (isRepeat(res)) resetSeen();              // لفّينا كل الفوائد: دورة جديدة
          markSeen(res);
          done(res);
          return;
        }
        if (res && res.ok) {
          renderCardError('وصلت بيانات البطاقة ناقصة.');
          return;
        }
        closeStage(false);
        navHome();
        toast(res && res.error === 'busy' ? 'جميع البطاقات مشغولة الآن، حاول بعد قليل.' : 'تعذّر فتح البطاقة، حاول مرة أخرى.');
      }, function (err) {
        if (tile) tile.classList.remove('loading');
        if (token !== openToken) return;
        closeStage(false);
        navHome();
        toast(err && err.name === 'timeout' ? 'الاتصال بطيء، حاول مرة أخرى.' : 'لا يوجد اتصال، حاول مرة أخرى.');
      });
    }
    ask(0);
  }

  /* حالة خطأ داخل البطاقة نفسها، بدل شاشة عالقة أو صفحة فاضية */
  function renderCardError(msg) {
    card.className = 'card card-error';
    card.innerHTML = '<div class="card-err">' +
      '<p>' + esc(msg) + '</p>' +
      '<button type="button" class="btn btn-go" id="cardRetry">أعد المحاولة</button>' +
      '</div>';
    actions.hidden = true;
    var rb = document.getElementById('cardRetry');
    if (rb) rb.addEventListener('click', function () { openPos(lastPos, lastCardEl); });
  }

  /* ---------- زر الرجوع في الهاتف ----------
     كل شاشة فرعية (الشبكة، العجلة، الاستوديو، البطاقة) بتضيف مدخل في تاريخ المتصفح،
     والرجوع بيرجّع للشاشة الرئيسية. والرجوع في الشاشة الرئيسية نفسها ما يخرجش من الموقع:
     بنضيف مدخل جديد مكان اللي اترجع عنه، فالصفحة تفضل زي ما هي. */
  /* عمق التنقّل الحقيقي بيتقرأ من history.state مش من عدّاد في الذاكرة:
     كده زر الرجوع بيرجع بالعدد الصح مهما اتفتح/اتقفل من شاشات. */
  function navDepthNow() {
    try { return (history.state && typeof history.state.dq === 'number') ? history.state.dq : 0; } catch (e) { return 0; }
  }
  function navPush() {
    saveScroll();
    var d = navDepthNow() + 1;
    try { history.pushState({ dq: d }, ''); } catch (e) {}
    navDepth = d;
  }

  /* رجوع للرئيسية: بنرجع في التاريخ لو إحنا جوّه مدخلات بتاعتنا، وإلا بنعرض الرئيسية على طول */
  function navHome() {
    var d = navDepthNow();
    navDepth = d;
    if (d > 0) {
      try { history.go(-d); return; } catch (e) { navDepth = 0; }
    }
    goHomeView();
  }

  /* الشاشة الرئيسية = الافتتاحية (الاستوديو / العجلة / اختر رقمًا / تخصيص) */
  /* مصدر واحد لقفل تمرير الصفحة: مقفولة طول ما فيه أي شاشة أو نافذة مفتوحة فوقها.
     قبل كده كان القفل بيتشال من أماكن كتير، فأول ما يقفل العارض كان الجسم بيرجع
     يتمرّر من ورا الافتتاحية، وموضع التمرير بيتلخبط. */
  var LOCK_IDS = ['start', 'stage', 'sheet', 'styleSheet', 'studio', 'studioView', 'games', 'lettersScreen', 'srcBook', 'shareFb', 'notifSheet'];
  function lockWanted() {
    for (var i = 0; i < LOCK_IDS.length; i++) {
      var el = document.getElementById(LOCK_IDS[i]);
      if (el && !el.hidden) return true;
    }
    return false;
  }
  function syncLock() {
    if (lockWanted()) document.body.classList.add('lock'); else document.body.classList.remove('lock');
  }
  if (typeof MutationObserver === 'function') {
    var lockMO = new MutationObserver(syncLock);
    for (var lk = 0; lk < LOCK_IDS.length; lk++) {
      var lockEl = document.getElementById(LOCK_IDS[lk]);
      if (lockEl) lockMO.observe(lockEl, { attributes: true, attributeFilter: ['hidden'] });
    }
  }

  function goHomeView() {
    /* أي حالة تنقّل مؤقتة بتتصفّر هنا: وإلا تفضل معلّقة وتقلب شاشة الرئيسية لشاشة تانية */
    backToStudio = false; studioReturn = null; letterCardOpen = false;
    if (styleSheet && !styleSheet.hidden) closeStyleSheet();   /* ممنوع شيت تخصيص يفضل معلّق */
    if (!sheet.hidden) closeSheet();
    if (!studioView.hidden) closeStudioView(true);
    if (!studioEl.hidden) closeStudio(true);
    if (gamesEl && !gamesEl.hidden) closeGames();
    if (lettersEl && !lettersEl.hidden) closeLetters();
    if (!stage.hidden) closeStage(true);
    if (!startEl.hidden && !wheelScreen.hidden) backToChoices();
    showStart();
    restoreScroll();          /* بعد ما القفل يتظبط، عشان موضع التمرير ما يقفزش لأعلى */
    syncLock();
  }

  window.addEventListener('popstate', function () {
    var st = null;
    try { st = history.state; } catch (e) {}
    var ours = !!(st && typeof st.dq === 'number');
    navDepth = ours ? st.dq : 0;
    goHomeView();
    /* بنضيف مدخل «الرئيسية» بس لو رجعنا لمدخل مش بتاعنا (رجوع من برّه الموقع).
       لو رجعنا لمدخلنا نفسه، مفيش داعي لمدخل جديد — وإلا التاريخ بيكبر مع كل فتحة بطاقة. */
    if (!ours) { try { history.pushState({ dq: 0 }, ''); } catch (e) {} }
    navDepth = 0;
  });

  var stageHideT = 0;             // مؤقّت إخفاء العارض: بيتلغي لو اتفتحت بطاقة تانية قبله
  function closeStage(restoreStart) {
    openToken++;                  // أي رد متأخر بعد الإغلاق لا يرسم على الشاشة
    current = null;
    letterCardOpen = false;       // ما ترجعش شاشة الحروف تظهر لوحدها بعد الرجوع
    stage.classList.add('closing');
    stage.classList.remove('on');
    document.body.classList.remove('lock');
    clearTimeout(stageHideT);
    stageHideT = setTimeout(function () {
      stage.hidden = true;
      stage.classList.remove('closing');
      if (lastCardEl && document.contains(lastCardEl)) { try { lastCardEl.focus({ preventScroll: true }); } catch (e) {} }
      // الإغلاق (بالزر أو بزر الرجوع) يرجّع دايمًا للشاشة الرئيسية، سواء اتفتحت البطاقة من العجلة أو من الشبكة
      if (restoreStart) showStart();
      syncLock();
    }, 240);
  }

  /* ---------- عرض البطاقة ---------- */
  /* عنوان البطاقة: أول سطر لو كان قصير ومفيهوش علامة نهاية (زي «فائدة» أو «هكذا كانوا») */
  function splitTitle(text) {
    var t = String(text || '');
    var i = t.indexOf('\n');
    if (i <= 0) return { title: '', body: t };
    var first = t.slice(0, i).trim();
    if (!first || first.length > 42) return { title: '', body: t };
    if (/[.؟!،:؛]$/.test(first)) return { title: '', body: t };
    if (first.split(/\s+/).length > 5) return { title: '', body: t };
    var body = t.slice(i + 1).replace(/^\s+/, '');
    if (body.length < 12) return { title: '', body: t };
    return { title: first, body: body };
  }
  /* نوع البطاقة: آية / حديث / عادي — عشان يتلوّنوا بلونين مختلفين */
  /* نوع البطاقة: بنلف على نص البطاقة كله، مش أول سطر بس —
     أي إشارة للنبي ﷺ أو «قال رسول الله» في أي مكان = حديث (ذهبي)،
     وأي ﴿…﴾ في أي مكان = آية (أخضر). الحديث بيكسب لو الاتنين موجودين. */
  function cardKind(text, title) {
    var t = String(text || '').trim(), h = String(title || '').trim();
    if (/^حديث/.test(h)) return 'hadith';
    if (/^(آية|تدبر)/.test(h)) return 'ayah';
    // حديث: ذكر النبي ﷺ، أو أي تخريج (رواه/أخرجه/صححه/متفق عليه/أسماء المخرّجين)
    if (/رسول الله|ﷺ|صلى الله عليه وسلم|عن النبي|قال النبي|رواه\s|أخرجه|صححه|حسنه|متفق عليه|الترمذي|أبو\s*داود|النسائي|ابن ماجه|البخاري|رواه مسلم|الألباني/.test(t)) return 'hadith';
    // آية: ﴿…﴾ أو مرجع سورة زي [النساء: 147] أو (البقرة: 255) — «قال الله تعالى» لوحدها مش دليل
    if (/﴿/.test(t) || /\[[^\]\n]{0,40}[:\u060C]\s*[٠-٩0-9]+\s*\]/.test(t) || /\([^)\n]{0,40}[:\u060C]\s*[٠-٩0-9]+\s*\)/.test(t)) return 'ayah';
    return '';
  }
  /* كشف بنية السؤال/الجواب: «س:» و«ج:» بأشكالها (س :، س/، س：) في أول السطر.
     بنفصل وننسّق بس — النص نفسه ما بيتغيرش ولا كلمة، والعلامات بتفضل مكانها. */
  function qaSegments(text) {
    var t = String(text || '');
    var re = /(^|\n)[ \t]*([سج])[ \t]*[:：\/][ \t]*/g, m, marks = [];
    while ((m = re.exec(t))) {
      marks.push({ idx: m.index + m[1].length, k: m[2] === 'س' ? 'q' : 'a' });
    }
    if (marks.length < 2 || marks[0].k !== 'q') return [{ k: '', t: t }];
    var segs = [], i;
    if (marks[0].idx > 0) {
      var pre = t.slice(0, marks[0].idx).replace(/\s+$/, '');
      if (pre) segs.push({ k: '', t: pre });
    }
    for (i = 0; i < marks.length; i++) {
      var a = marks[i].idx, b = (i + 1 < marks.length) ? marks[i + 1].idx : t.length;
      var piece = t.slice(a, b).replace(/\s+$/, '');
      if (piece) segs.push({ k: marks[i].k, t: piece });
    }
    return segs.length > 1 ? segs : [{ k: '', t: t }];
  }

  function faidaHTML(text) {
    var segs = qaSegments(text);
    if (segs.length < 2) return faidaInline(segs[0].t);
    return segs.map(function (sg) {
      var cls = sg.k === 'q' ? 'qa-q' : (sg.k === 'a' ? 'qa-a' : 'qa-pre');
      return '<span class="' + cls + '">' + faidaInline(sg.t) + '</span>';
    }).join(' ');   /* مسافة بين الكتل عشان النص يفضل حرفي لو اتنقل */
  }

  function faidaInline(text) {
    var out = esc(text);
    out = out.replace(/﴿([^﴾]{0,400})﴾/g, '<span class="q">﴿$1﴾</span>');
    out = out.replace(/«([^»]{0,300})»/g, '<span class="q">«$1»</span>');
    return out;
  }

  /* ================= تخصيص البطاقة =================
     لون الخلفية، خلفيات إسلامية، ضباب، سواد، نوع الخط، حجم الخط، لون النص.
     التخصيص محفوظ على الجهاز، وبيتطبّق على البطاقة اللي على الشاشة وعلى صورة
     الحفظ/المشاركة (الكانفس) بنفس القيم. قاعدة التباين إجبارية:
     أي لون نص أقل من 4.5:1 مع الخلفية بيتغيّر تلقائيًا للأسود أو الأبيض. */
  var STYLE_KEY = 'dq-card-style';
  var QR_SRC = 'assets/img/qr.png?v=18';   /* ?v لضمان إن الكيو آر الجديد يوصل فورًا مهما كان الكاش */

  /* إضافة خط عربي جديد = ٣ خطوات بس:
     ١) حطّ ملف الخط .woff2 في assets/fonts/
     ٢) ضيف @font-face في assets/css/fonts.css بنفس اسم العائلة
     ٣) زوّد سطر هنا (الاسم اللي يظهر للمستخدم + عائلة الخط + الوزن + اسم الملف)
     كل الخطوط محلية على الموقع (مش CDN) عشان يشتغل أوفلاين ويكون خفيف. */
  var FONT_GROUPS = [
    { id: 'naskh', name: 'نسخ كلاسيكي' },
    { id: 'fan', name: 'خطوط فنية' },
    { id: 'kufi', name: 'كوفي' },
    { id: 'asri', name: 'عصرية' }
  ];
  var DEFAULT_FONT = 'almarai';
  var CARD_FONTS = [
    /* نسخ كلاسيكي */
    { id: 'sch', name: 'شهرزاد', g: 'naskh', css: "'Scheherazade New','Amiri',serif", w: 700, file: 'scheherazadenew-4UaerFhTvxVnHDvUkUiHg8jprP4DM79DLlQI-bKn.woff2' },
    { id: 'amiri', name: 'أميري', g: 'naskh', css: "'Amiri','Scheherazade New',serif", w: 700, file: 'amiri-arabic-700.woff2' },
    { id: 'notonaskh', name: 'نسخ عربي', g: 'naskh', css: "'Noto Naskh Arabic','Amiri',serif", w: 700, file: 'notonaskh-arabic-700.woff2' },
    { id: 'lateef', name: 'لطيف', g: 'naskh', css: "'Lateef','Amiri',serif", w: 700, file: 'lateef-arabic-700.woff2' },
    { id: 'markazi', name: 'مركزي', g: 'naskh', css: "'Markazi Text','Amiri',serif", w: 700, file: 'markazi-arabic-700.woff2' },
    { id: 'amiriquran', name: 'أميري قرآن', g: 'naskh', css: "'Amiri Quran','Amiri',serif", w: 400, file: 'amiriquran-arabic-400.woff2' },
    { id: 'harmattan', name: 'هارمتان', g: 'naskh', css: "'Harmattan','Amiri',serif", w: 700, file: 'harmattan-arabic-700.woff2' },
    /* خطوط فنية */
    { id: 'messiri', name: 'المصري', g: 'fan', css: "'El Messiri','Tajawal',sans-serif", w: 700, file: 'elmessiri-arabic-700.woff2' },
    { id: 'aref', name: 'رقعة', g: 'fan', css: "'Aref Ruqaa','Tajawal',serif", w: 700, file: 'arefruqaa-700-arabic.woff2' },
    { id: 'nastaliq', name: 'نستعليق', g: 'fan', css: "'Noto Nastaliq Urdu','Amiri',serif", w: 700, file: 'nastaliq-arabic-700.woff2' },
    { id: 'katibeh', name: 'كتيبة', g: 'fan', css: "'Katibeh','Aref Ruqaa',serif", w: 400, file: 'katibeh-arabic-400.woff2' },
    { id: 'rakkas', name: 'ركاز', g: 'fan', css: "'Rakkas','Aref Ruqaa',serif", w: 400, file: 'rakkas-arabic-400.woff2' },
    { id: 'gulzar', name: 'گلزار', g: 'fan', css: "'Gulzar','Amiri',serif", w: 400, file: 'gulzar-arabic-400.woff2' },
    /* كوفي */
    { id: 'notokufi', name: 'نوتو كوفي', g: 'kufi', css: "'Noto Kufi Arabic','Kufam',sans-serif", w: 700, file: 'notokufi-arabic-700.woff2' },
    { id: 'kufam', name: 'كوفام', g: 'kufi', css: "'Kufam','Noto Kufi Arabic',sans-serif", w: 700, file: 'kufam-arabic-700.woff2' },
    { id: 'reemkufi', name: 'رم كوفي', g: 'kufi', css: "'Reem Kufi','Kufam',sans-serif", w: 700, file: 'reemkufi-arabic-700.woff2' },
    /* عصرية */
    { id: 'tajawal', name: 'تجوال', g: 'asri', css: "'Tajawal','Almarai',sans-serif", w: 700, file: 'tajawal-Iurf6YBj_oCad4k1l4qkHrRpiYlJ.woff2' },
    { id: 'cairo', name: 'القاهرة', g: 'asri', css: "'Cairo','Tajawal',sans-serif", w: 700, file: 'cairo-arabic-700.woff2' },
    { id: 'plex', name: 'IBM Plex', g: 'asri', css: "'IBM Plex Sans Arabic','Tajawal',sans-serif", w: 700, file: 'plexarabic-arabic-700.woff2' },
    { id: 'lalezar', name: 'لالهزار', g: 'asri', css: "'Lalezar','Tajawal',sans-serif", w: 400, file: 'lalezar-zrfl0HLVx-HwTP82YaL4IxL0.woff2' },
    { id: 'marhey', name: 'مرحى', g: 'asri', css: "'Marhey','Tajawal',sans-serif", w: 700, file: 'marhey-arabic-700.woff2' },
    { id: 'almarai', name: 'المراعي', g: 'asri', css: "'Almarai','Tajawal',sans-serif", w: 800, file: 'almarai-arabic-800.woff2' },
    { id: 'changa', name: 'شنجا', g: 'asri', css: "'Changa','Tajawal',sans-serif", w: 700, file: 'changa-arabic-700.woff2' },
    { id: 'alexandria', name: 'الإسكندرية', g: 'asri', css: "'Alexandria','Tajawal',sans-serif", w: 700, file: 'alexandria-arabic-700.woff2' },
    { id: 'notosans', name: 'نوتو سنس', g: 'asri', css: "'Noto Sans Arabic','Tajawal',sans-serif", w: 700, file: 'notosansarabic-arabic-700.woff2' },
    { id: 'readex', name: 'ريدكس', g: 'asri', css: "'Readex Pro','Tajawal',sans-serif", w: 700, file: 'readex-arabic-700.woff2' },
    { id: 'baloo', name: 'بالو بهيجان', g: 'asri', css: "'Baloo Bhaijaan 2','Tajawal',sans-serif", w: 700, file: 'baloo-arabic-700.woff2' },
    { id: 'lemonada', name: 'ليموندا', g: 'asri', css: "'Lemonada','Tajawal',sans-serif", w: 700, file: 'lemonada-arabic-700.woff2' },
    { id: 'rubik', name: 'روبيك', g: 'asri', css: "'Rubik','Tajawal',sans-serif", w: 700, file: 'rubik-arabic-700.woff2' }
  ];
  /* خلفيات جاهزة: إضافة خلفية = ملف webp في assets/bg/ + سطر هنا */
  var CARD_BGS = [
    { id: 'sahabi', name: 'سحابي', avg: '#DDEBF4', p5: 0.753, p95: 0.859 },
    { id: 'janibi', name: 'جانبي', avg: '#E0CABC', p5: 0.079, p95: 0.891 },
    { id: 'ibtisam', name: 'ابتسام', avg: '#F9F4E8', p5: 0.058, p95: 0.959 },
    { id: 'mutadarrij', name: 'متدرج', avg: '#F2E0BE', p5: 0.692, p95: 0.812 },
    { id: 'burtuqali', name: 'برتقالي', avg: '#B26032', p5: 0.089, p95: 0.26 },
    { id: 'dakin', name: 'داكن', avg: '#251911', p5: 0.005, p95: 0.025 },
    { id: 'makhtuta', name: 'مخطوطة', avg: '#C9BA9E', p5: 0.399, p95: 0.615 },
    { id: 'alama', name: 'علامة مائية', avg: '#F5DFE3', p5: 0.744, p95: 0.81 },
    { id: 'sahara', name: 'صحراء', avg: '#A76C48', p5: 0.03, p95: 0.457 },
    { id: 'fajr', name: 'فجر', avg: '#A57D8E', p5: 0.092, p95: 0.45 },
    { id: 'layli', name: 'ليلي', avg: '#1F2745', p5: 0.012, p95: 0.029 },
    { id: 'unnabi', name: 'عنابي', avg: '#580D24', p5: 0.013, p95: 0.046 },
    { id: 'waha', name: 'واحة', avg: '#C26F81', p5: 0.108, p95: 0.428 },
    { id: 'jibal', name: 'جبال', avg: '#D9E5EF', p5: 0.545, p95: 0.854 },
    { id: 'idaa', name: 'إضاءة', avg: '#381E5C', p5: 0.014, p95: 0.039 },
    { id: 'bahr', name: 'بحر', avg: '#092F48', p5: 0.014, p95: 0.041 },
    { id: 'mirqat', name: 'مرقاة', avg: '#AD7247', p5: 0.089, p95: 0.405 },
    { id: 'ishraq', name: 'إشراق', avg: '#AE7570', p5: 0.04, p95: 0.41 },
    { id: 'shuruq', name: 'شروق', avg: '#C79560', p5: 0.155, p95: 0.566 },
    { id: 'rabi', name: 'ربيع', avg: '#F7DDE6', p5: 0.748, p95: 0.799 },
    { id: 'dabab_fatih', name: 'ضباب فاتح', avg: '#E1ECE5', p5: 0.66, p95: 0.865 },
    { id: 'sahab_fatih', name: 'سحاب فاتح', avg: '#F8EBDD', p5: 0.819, p95: 0.878 },
    { id: 'shuruq_fatih', name: 'شروق فاتح', avg: '#F2DDB8', p5: 0.643, p95: 0.787 },
    { id: 'kuthban', name: 'كثبان', avg: '#B17E57', p5: 0.112, p95: 0.428 },
    { id: 'lakhil', name: 'لخيل', avg: '#242A43', p5: 0.012, p95: 0.031 },
    { id: 'shams', name: 'شمس', avg: '#903F21', p5: 0.022, p95: 0.213 },
    { id: 'masayil', name: 'مسايل', avg: '#554759', p5: 0.022, p95: 0.147 },
    { id: 'masjid', name: 'مسجد', avg: '#B07555', p5: 0.089, p95: 0.407 },
    { id: 'dabab', name: 'ضباب', avg: '#C8D8CC', p5: 0.466, p95: 0.753 },
    { id: 'adwaa', name: 'أضواء', avg: '#0A2438', p5: 0.006, p95: 0.037 },
    { id: 'sahab', name: 'سحاب', avg: '#F5D6BA', p5: 0.656, p95: 0.767 },
    { id: 'zanbaq', name: 'زنبق', avg: '#27473A', p5: 0.016, p95: 0.688 },
    { id: 'sadila', name: 'سديلة', avg: '#985472', p5: 0.053, p95: 0.254 },
    { id: 'sahil', name: 'ساحل', avg: '#7FA1AE', p5: 0.12, p95: 0.556 }
  ];
  var BG_BY_ID = {};
  (function () { for (var i = 0; i < CARD_BGS.length; i++) BG_BY_ID[CARD_BGS[i].id] = CARD_BGS[i]; })();
  var BG_IMG = {};
  var CARD_BG = ['#FBF3DF', '#FFFDF7', '#F1E4C3', '#E8F2EA', '#E6EEF8', '#F6E8EC', '#EFE7F6', '#123A2B', '#0B3A6C', '#1E1B2E'];

  function patSvg(inner, size) {
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(
      "<svg xmlns='http://www.w3.org/2000/svg' width='" + size + "' height='" + size + "' viewBox='0 0 " + size + " " + size + "'>" + inner + '</svg>');
  }
  var PAT_URI = {
    star: patSvg("<g fill='none' stroke='#C49A52' stroke-width='1.6'><rect x='22' y='22' width='76' height='76'/><rect x='22' y='22' width='76' height='76' transform='rotate(45 60 60)'/><circle cx='60' cy='60' r='11'/></g>", 120),
    arch: patSvg("<g fill='none' stroke='#B98A2E' stroke-width='1.7'><path d='M20 110V54a40 40 0 0 1 80 0v56'/><path d='M38 110V58a22 22 0 0 1 44 0v52'/><path d='M0 110V54a40 40 0 0 1 40-40'/><path d='M120 110V54a40 40 0 0 0-40-40'/></g>", 120),
    arab: patSvg("<g fill='none' stroke='#C49A52' stroke-width='1.5'><circle cx='30' cy='30' r='26'/><circle cx='90' cy='30' r='26'/><circle cx='30' cy='90' r='26'/><circle cx='90' cy='90' r='26'/><path d='M60 8v104M8 60h104'/></g>", 120),
    lattice: patSvg("<g fill='none' stroke='#8A6D3B' stroke-width='1.4'><path d='M0 60 60 0l60 60-60 60z'/><path d='M0 0l120 120M120 0 0 120'/></g>", 120)
  };
  var PATTERNS = [
    { id: '', name: 'بدون' },
    { id: 'star', name: 'نجوم' },
    { id: 'arch', name: 'أقواس' },
    { id: 'arab', name: 'أرابيسك' },
    { id: 'lattice', name: 'شبكة' }
  ];
  var PAT_IMG = {};
  (function () {
    for (var k in PAT_URI) {
      if (!Object.prototype.hasOwnProperty.call(PAT_URI, k)) continue;
      var im = new Image(); im.src = PAT_URI[k]; PAT_IMG[k] = im;
    }
  })();

  /* تعديل نص البطاقة من المستخدم — محفوظ على الجهاز لكل بطاقة */
  var TEXT_KEY = 'dq-text-edits';
  var textEdit = {};
  try { var _te = localStorage.getItem(TEXT_KEY); if (_te) textEdit = JSON.parse(_te) || {}; } catch (e) { textEdit = {}; }
  function cardKey(d) {
    if (!d) return '';
    if (typeof d.id === 'number') return 'i' + d.id;
    if (d.pos) return 'p' + d.pos + '-' + (d.book || 0);
    return '';
  }
  function cardText(d) {
    var k = cardKey(d);
    var v = k && textEdit[k];
    return (typeof v === 'string' && v.trim()) ? v : (d && d.text) || '';
  }
  function saveTextEdit() { try { localStorage.setItem(TEXT_KEY, JSON.stringify(textEdit)); } catch (e) {} }

  var cardStyle = { bg: '', text: '', font: '', pat: '', img: '', blur: 0, shade: 0, size: 0, stroke: '', strokeW: 0 };
  loadCardStyle();

  function fontById(id) {
    for (var i = 0; i < CARD_FONTS.length; i++) { if (CARD_FONTS[i].id === id) return CARD_FONTS[i]; }
    for (var j = 0; j < CARD_FONTS.length; j++) { if (CARD_FONTS[j].id === DEFAULT_FONT) return CARD_FONTS[j]; }
    return CARD_FONTS[0];
  }
  function isHex(v) { return /^#[0-9a-fA-F]{6}$/.test(String(v || '')); }

  function loadCardStyle() {
    try {
      var raw = localStorage.getItem(STYLE_KEY);
      if (!raw) return;
      var o = JSON.parse(raw);
      if (!o || typeof o !== 'object') return;
      cardStyle.bg = isHex(o.bg) ? String(o.bg) : '';
      cardStyle.text = isHex(o.text) ? String(o.text) : '';
      cardStyle.font = fontById(o.font).id;
      cardStyle.pat = PAT_URI[o.pat] ? String(o.pat) : '';
      cardStyle.img = BG_BY_ID[o.img] ? String(o.img) : '';
      cardStyle.blur = Math.max(0, Math.min(14, parseInt(o.blur, 10) || 0));
      cardStyle.shade = Math.max(0, Math.min(70, parseInt(o.shade, 10) || 0));
      cardStyle.size = Math.max(-3, Math.min(3, parseInt(o.size, 10) || 0));
      cardStyle.stroke = isHex(o.stroke) ? String(o.stroke) : '';
      cardStyle.strokeW = Math.max(0, Math.min(6, parseInt(o.strokeW, 10) || 0));
    } catch (e) {}
  }
  function saveCardStyle() {
    try { localStorage.setItem(STYLE_KEY, JSON.stringify(cardStyle)); } catch (e) {}
  }

  function hexRgb(h) {
    var s = String(h || '').trim();
    if (s.charAt(0) === '#') s = s.slice(1);
    if (s.length === 3) s = s.charAt(0) + s.charAt(0) + s.charAt(1) + s.charAt(1) + s.charAt(2) + s.charAt(2);
    if (s.length !== 6) return null;
    var n = parseInt(s, 16);
    if (isNaN(n)) return null;
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function lumOf(rgb) {
    var a = [rgb[0] / 255, rgb[1] / 255, rgb[2] / 255].map(function (v) {
      return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * a[0] + 0.7152 * a[1] + 0.0722 * a[2];
  }
  function ratioOf(a, b) {
    var l1 = lumOf(a), l2 = lumOf(b);
    return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
  }
  /* خطة صورة الخلفية: تختار لون النص وتضبط السواد/الغلالة عشان التباين يفضل ٤.٥:١
     في كل حتة من الصورة (مش المتوسط بس)، لأن الصور فيها فاتح وغامق. */
  function photoPlan() {
    var b = cardStyle.img && BG_BY_ID[cardStyle.img];
    if (!b || b.p5 === undefined) return null;
    var userShade = Math.max(0, Math.min(0.7, (cardStyle.shade || 0) / 100));
    var p5 = b.p5, p95 = b.p95;
    /* مسار النص الأبيض: نظلّم لحد ما أفتح حتة تبقى <= 0.1833 */
    var kMax = Math.min(1, Math.pow(0.1833 / Math.max(p95, 0.0001), 1 / 2.2));
    var whiteShade = Math.max(userShade, 1 - kMax);
    /* مسار النص الغامق: نفتّح بغلالة بيضا لحد ما أغمق حتة تبقى >= 0.2947 */
    var p5eff = p5 * Math.pow(1 - userShade, 2.2);
    var veil = p5eff < 0.2947 ? Math.min(0.72, (0.2947 - p5eff) / (1 - p5eff)) : 0;
    var ink, shade;
    if (veil <= whiteShade) { ink = [30, 27, 46]; shade = userShade; }
    else { ink = [255, 253, 247]; shade = whiteShade; veil = 0; }
    var base = hexRgb(b.avg) || [200, 200, 200];
    var k = 1 - shade;
    var eff = [0, 1, 2].map(function (i) { return Math.round(base[i] * k * (1 - veil) + 255 * veil); });
    return { ink: ink, shade: shade, veil: veil, effBg: eff };
  }

  /* لون الخلفية الفعلي بعد السواد */
  function bgRgb() {
    if (cardStyle.img) { var pl = photoPlan(); if (pl) return pl.effBg; }
    var base = cardStyle.img && BG_BY_ID[cardStyle.img] ? BG_BY_ID[cardStyle.img].avg
      : (cardStyle.bg || (document.documentElement.classList.contains('dark') ? '#12141A' : '#FBF3DF'));
    var rgb = hexRgb(base) || [251, 243, 223];
    var k = 1 - (cardStyle.shade || 0) / 100;
    return [Math.round(rgb[0] * k), Math.round(rgb[1] * k), Math.round(rgb[2] * k)];
  }
  /* لون النص النهائي: لون المستخدم لو تباينه كفاية، وإلا الأسود/الأبيض الأنسب */
  function resolvedInk() {
    var plan = cardStyle.img ? photoPlan() : null;
    if (plan) {
      if (cardStyle.text) {
        var pt = hexRgb(cardStyle.text);
        if (pt && ratioOf(pt, plan.effBg) >= 4.5) return pt;
      }
      return plan.ink;
    }
    var bg = bgRgb();
    if (cardStyle.text) {
      var t = hexRgb(cardStyle.text);
      if (t && ratioOf(t, bg) >= 4.5) return t;
    }
    var dark = [30, 27, 46], light = [255, 253, 247];
    return ratioOf(dark, bg) >= ratioOf(light, bg) ? dark : light;
  }
  function bgUrl(id) { try { return new URL('assets/bg/' + id + '.webp', document.baseURI).href; } catch (e) { return 'assets/bg/' + id + '.webp'; } }
  function isLightInk(rgb) { return (rgb[0] + rgb[1] + rgb[2]) > 380; }
  /* لون الحدود: لو قريب من لون النص بنستبدله بالأبيض أو الأسود الأنسب */
  function strokeRgb() {
    if (!cardStyle.stroke || !cardStyle.strokeW) return null;
    var c = hexRgb(cardStyle.stroke);
    if (!c) return null;
    var ink = resolvedInk();
    if (ratioOf(c, ink) < 2) {
      var dark = [20, 18, 30], light = [255, 253, 247];
      return ratioOf(dark, ink) >= ratioOf(light, ink) ? dark : light;
    }
    return c;
  }
  function rgbCss(rgb) { return 'rgb(' + rgb[0] + ',' + rgb[1] + ',' + rgb[2] + ')'; }
  function sizeMult() { return [0.7, 0.8, 0.9, 1, 1.12, 1.28, 1.45][cardStyle.size + 3] || 1; }

  function applyCardStyle() {
    if (!card) return;
    var ink = resolvedInk();
    var light = isLightInk(ink);
    var f = fontById(cardStyle.font);
    if (cardStyle.bg) card.style.setProperty('--card', cardStyle.bg);
    else card.style.removeProperty('--card');
    card.style.setProperty('--ink', rgbCss(ink));
    card.style.setProperty('--navy', light ? '#FFFDF7' : '#0B3A6C');
    card.style.setProperty('--ink-soft', light ? 'rgba(255,253,247,.82)' : '#4A4556');
    card.style.setProperty('--green-deep', light ? '#E7C97A' : '#14502F');
    card.style.setProperty('--q-ayah', light ? '#9FE0BC' : '#14502F');
    card.style.setProperty('--q-hadith', light ? '#F0D49A' : '#7A4E0C');
    card.style.setProperty('--f-faida', f.css);
    card.style.setProperty('--f-weight', String(f.w));
    var srgb = strokeRgb();
    card.style.setProperty('--st-w', (srgb ? cardStyle.strokeW : 0) + 'px');
    card.style.setProperty('--st-c', srgb ? rgbCss(srgb) : 'transparent');
    card.style.setProperty('--c-img', cardStyle.img ? 'url("' + bgUrl(cardStyle.img) + '")' : 'none');
    card.style.setProperty('--c-pattern', cardStyle.pat && PAT_URI[cardStyle.pat] ? 'url("' + PAT_URI[cardStyle.pat] + '")' : 'none');
    card.style.setProperty('--c-blur', (cardStyle.blur || 0) + 'px');
    var plan = cardStyle.img ? photoPlan() : null;
    card.style.setProperty('--c-shade', (plan ? plan.shade : (cardStyle.shade || 0) / 100).toFixed(2));
    card.style.setProperty('--c-veil', (plan ? plan.veil : 0).toFixed(2));
  }

  /* صورة الخلفية على الكانفس (نفس اللي على الشاشة) */
  function drawCardPhoto(ctx, W, H, s) {
    var id = cardStyle.img;
    if (!id || !BG_BY_ID[id]) return;
    var im = BG_IMG[id];
    if (!im || !im.complete || !im.naturalWidth) return;
    var iw = im.naturalWidth, ih = im.naturalHeight;
    var sc = Math.max(W / iw, H / ih);
    var dw = iw * sc, dh = ih * sc;
    ctx.save();
    if (cardStyle.blur) ctx.filter = 'blur(' + (cardStyle.blur * s) + 'px)';
    ctx.drawImage(im, (W - dw) / 2, (H - dh) / 2, dw, dh);
    ctx.restore();
  }

  /* نقش الخلفية على الكانفس (نفس نقش الشاشة) */
  function drawCardPattern(ctx, W, H, s) {
    var im = PAT_IMG[cardStyle.pat];
    if (!im || !im.complete || !im.naturalWidth) return;
    var tile = 260 * s;
    ctx.save();
    if (cardStyle.blur) ctx.filter = 'blur(' + (cardStyle.blur * s) + 'px)';
    ctx.globalAlpha = 0.55;
    for (var x = -tile; x < W + tile; x += tile) {
      for (var y = -tile; y < H + tile; y += tile) ctx.drawImage(im, x, y, tile, tile);
    }
    ctx.restore();
  }

  /* ---------- ستايلات محفوظة ---------- */
  var PRESET_KEY = 'dq-card-presets';
  var presets = [];
  try { var _pp = localStorage.getItem(PRESET_KEY); if (_pp) presets = JSON.parse(_pp) || []; } catch (e) { presets = []; }
  function savePresets() { try { localStorage.setItem(PRESET_KEY, JSON.stringify(presets)); } catch (e) {} }
  function applyPreset(p) {
    if (!p || !p.style) return;
    var st = p.style;
    cardStyle = {
      bg: isHex(st.bg) ? st.bg : '', text: isHex(st.text) ? st.text : '', font: fontById(st.font).id,
      pat: PAT_URI[st.pat] ? st.pat : '', img: BG_BY_ID[st.img] ? st.img : '',
      blur: Math.max(0, Math.min(14, parseInt(st.blur, 10) || 0)),
      shade: Math.max(0, Math.min(70, parseInt(st.shade, 10) || 0)),
      size: Math.max(-3, Math.min(3, parseInt(st.size, 10) || 0)),
      stroke: isHex(st.stroke) ? st.stroke : '',
      strokeW: Math.max(0, Math.min(6, parseInt(st.strokeW, 10) || 0))
    };
    ensureCardBg();
    refreshCardStyle();
    renderStyleUI();
  }
  function renderPresets() {
    if (!stPresets) return;
    var html = '';
    for (var i = 0; i < presets.length; i++) {
      var p = presets[i];
      var sw = (p.style && (p.style.bg || '#FBF3DF')) || '#FBF3DF';
      html += '<span class="st-preset"><span class="st-preset-dot" style="--sw:' + sw + '"></span>' +
        '<button type="button" class="st-preset-apply" data-preset="' + i + '" style="border:0;background:transparent;font:inherit;color:inherit">' + esc(p.name) + '</button>' +
        '<button type="button" class="st-preset-x" data-del="' + i + '" aria-label="حذف">×</button></span>';
    }
    if (!html) html = '<span class="st-hint-mini">مفيش ستايلات محفوظة لسه — ظبط الشكل ودوس «حفظ هذا الستايل».</span>';
    stPresets.innerHTML = html;
  }

  /* ---------- لوحة التخصيص ---------- */
  var styleSheet = $('styleSheet'), styleBack = $('styleBack');
  var stBg = $('stBg'), stBgPick = $('stBgPick'), stPatterns = $('stPatterns');
  var stBgs = $('stBgs'), stFontTabs = $('stFontTabs');
  var stPalette = $('stPalette'), stStroke = $('stStroke'), stStrokeW = $('stStrokeW'), stStrokeVal = $('stStrokeVal');
  var cardPreview = $('cardPreview');
  var stText = $('stText'), stTextReset = $('stTextReset'), stPresets = $('stPresets'), stSavePreset = $('stSavePreset');
  var STROKE_COLORS = ['#FFFDF7', '#141220', '#C49A52', '#0B3A6C', '#14502F'];
  var PALETTE = ['#1E1B2E', '#FFFDF7', '#0B3A6C', '#14502F', '#7A1F2B', '#4A2A12', '#3B2A5A', '#FBF3DF'];
  var stBlur = $('stBlur'), stBlurVal = $('stBlurVal');
  var stShade = $('stShade'), stShadeVal = $('stShadeVal');
  var stFonts = $('stFonts'), stSize = $('stSize'), stSizeVal = $('stSizeVal');
  var stTextPick = $('stTextPick'), stTextAuto = $('stTextAuto'), stNote = $('stNote');
  var stReset = $('stReset'), stDone = $('stDone'), cardStyleBtn = $('cardStyleBtn');

  function contrastNote() {
    if (!stNote) return;
    var bg = bgRgb();
    var wanted = cardStyle.text ? hexRgb(cardStyle.text) : null;
    var bad = wanted && ratioOf(wanted, bg) < 4.5;
    if (bad) {
      var ink = resolvedInk();
      stNote.textContent = 'اللون اللي اخترته للنص تباينه ' + ratioOf(wanted, bg).toFixed(1) + ':1 وده أقل من 4.5:1، فخليناه ' +
        (isLightInk(ink) ? 'أبيض' : 'أسود') + ' تلقائيًا لحد ما النص يبان واضح.';
      stNote.hidden = false;
    } else {
      stNote.hidden = true;
    }
  }

  function renderStyleUI() {
    if (!stBg) return;
    var i;
    var cf = fontById(cardStyle.font);
    if (cf.g) fontGroup = cf.g;
    var html = '';
    for (i = 0; i < CARD_BG.length; i++) {
      html += '<button type="button" class="st-sw' + (cardStyle.bg === CARD_BG[i] ? ' on' : '') + '" data-bg="' + CARD_BG[i] + '" style="--sw:' + CARD_BG[i] + '" aria-label="خلفية ' + CARD_BG[i] + '"></button>';
    }
    stBg.innerHTML = html;
    stBgPick.value = cardStyle.bg || '#FBF3DF';

    if (stBgs) {
      html = '<button type="button" class="st-bgx st-bgx-none' + (cardStyle.img ? '' : ' on') + '" data-img="" aria-label="بدون صورة">بدون</button>';
      for (i = 0; i < CARD_BGS.length; i++) {
        var b = CARD_BGS[i];
        html += '<button type="button" class="st-bgx' + (cardStyle.img === b.id ? ' on' : '') + '" data-img="' + b.id + '" title="' + b.name + '" aria-label="' + b.name + '" style="background-image:url(&quot;assets/bg/' + b.id + '.webp&quot;)"></button>';
      }
      stBgs.innerHTML = html;
    }

    if (stFontTabs) {
      html = '';
      for (i = 0; i < FONT_GROUPS.length; i++) {
        var gp = FONT_GROUPS[i];
        html += '<button type="button" class="st-ftab' + (fontGroup === gp.id ? ' on' : '') + '" data-fg="' + gp.id + '">' + gp.name + '</button>';
      }
      stFontTabs.innerHTML = html;
    }

    html = '';
    for (i = 0; i < PATTERNS.length; i++) {
      var p = PATTERNS[i];
      if (!p.id) html += '<button type="button" class="st-pat st-pat-none' + (cardStyle.pat === '' ? ' on' : '') + '" data-pat="" aria-label="بدون خلفية">بدون</button>';
      else html += '<button type="button" class="st-pat' + (cardStyle.pat === p.id ? ' on' : '') + '" data-pat="' + p.id + '" style="background-image:url(&quot;' + PAT_URI[p.id] + '&quot;)" aria-label="' + p.name + '"></button>';
    }
    stPatterns.innerHTML = html;

    renderFontChips();

    stBlur.value = cardStyle.blur; stBlurVal.textContent = ar(cardStyle.blur);
    stShade.value = cardStyle.shade; stShadeVal.textContent = ar(cardStyle.shade) + '٪';
    stSize.value = cardStyle.size;
    stSizeVal.textContent = cardStyle.size === 0 ? 'عادي' : (cardStyle.size > 0 ? 'أكبر ' + ar(cardStyle.size) : 'أصغر ' + ar(-cardStyle.size));
    stTextAuto.className = 'st-chip' + (cardStyle.text ? '' : ' on');
    stTextPick.value = cardStyle.text || rgbHex(resolvedInk());
    /* ألوان نص مسموحة مع الخلفية الحالية (٤.٥:١ أو أكتر) */
    if (stPalette) {
      var bgNow = bgRgb(), ok = [], seen = {};
      for (var pi = 0; pi < PALETTE.length; pi++) {
        var pc = hexRgb(PALETTE[pi]);
        if (!pc) continue;
        var rt = ratioOf(pc, bgNow);
        if (rt >= 4.5) ok.push({ hex: PALETTE[pi], r: rt });
      }
      ok.sort(function (a, b2) { return b2.r - a.r; });
      var ph = '';
      for (var pj = 0; pj < ok.length && pj < 6; pj++) {
        ph += '<button type="button" class="st-pcol' + (cardStyle.text && cardStyle.text.toLowerCase() === ok[pj].hex.toLowerCase() ? ' on' : '') + '" data-col="' + ok[pj].hex + '" style="--sw:' + ok[pj].hex + '" aria-label="نص ' + ok[pj].hex + ' · تباين ' + ok[pj].r.toFixed(1) + ':1"></button>';
      }
      if (!ph) ph = '<span class="st-hint-mini">الخلفية دي فاتحة جدًا — الأبيض والأسود بس اللي بيعدّوا الحد.</span>';
      stPalette.innerHTML = ph;
    }
    /* حدود النص */
    if (stStroke) {
      var sh = '<button type="button" class="st-pat st-pat-none' + (cardStyle.stroke ? '' : ' on') + '" data-stroke="" aria-label="بدون حدود">بدون</button>';
      for (var si2 = 0; si2 < STROKE_COLORS.length; si2++) {
        var sc = STROKE_COLORS[si2];
        sh += '<button type="button" class="st-scol' + (cardStyle.stroke && cardStyle.stroke.toLowerCase() === sc.toLowerCase() ? ' on' : '') + '" data-stroke="' + sc + '" style="--sw:' + sc + '" aria-label="حدود ' + sc + '"></button>';
      }
      stStroke.innerHTML = sh;
    }
    if (stText) { stText.value = current ? cardText(current) : ''; if (window.__growText) window.__growText(); }
    renderPresets();
    if (stStrokeW) stStrokeW.value = cardStyle.strokeW;
    if (stStrokeVal) stStrokeVal.textContent = cardStyle.stroke && cardStyle.strokeW ? (ar(cardStyle.strokeW) + 'px') : 'بدون';
    contrastNote();
  }
  /* شرائح الخطوط: بتتعرض مجموعة واحدة بس عشان الموقع يفضل خفيف */
  var fontGroup = 'naskh';
  function renderFontChips() {
    if (!stFonts) return;
    var cur = fontById(cardStyle.font);
    var html = '';
    for (var i = 0; i < CARD_FONTS.length; i++) {
      var f = CARD_FONTS[i];
      if (f.g !== fontGroup) continue;
      html += '<button type="button" class="st-fchip' + (cur.id === f.id ? ' on' : '') + '" data-font="' + f.id + '" style="font-family:' + f.css.replace(/"/g, "'") + ';font-weight:' + f.w + '">' + f.name + '</button>';
    }
    stFonts.innerHTML = html;
    if (stFontTabs) {
      var tb = stFontTabs.querySelectorAll('.st-ftab');
      for (var k = 0; k < tb.length; k++) tb[k].classList.toggle('on', tb[k].getAttribute('data-fg') === fontGroup);
    }
  }

  function rgbHex(rgb) {
    function h(v) { var s = v.toString(16); return s.length === 1 ? '0' + s : s; }
    return '#' + h(rgb[0]) + h(rgb[1]) + h(rgb[2]);
  }

  function ensureCardFont() {
    var f = fontById(cardStyle.font);
    if (!document.fonts || !document.fonts.load) return Promise.resolve();
    return document.fonts.load(f.w + ' 24px ' + f.css, 'فائدة دقيقتين').catch(function () {});
  }

  /* صورة الخلفية: تحميل مرة واحدة وذاكرتها محفوظة */
  function ensureCardBg() {
    var id = cardStyle.img;
    if (!id || !BG_BY_ID[id]) return Promise.resolve();
    var im = BG_IMG[id];
    if (im && im.complete && im.naturalWidth) return Promise.resolve();
    if (im && im.dqWait) return im.dqWait;
    im = new Image();
    BG_IMG[id] = im;
    im.dqWait = new Promise(function (res) {
      im.onload = function () { res(); afterBgLoad(); };
      im.onerror = function () { res(); };
    });
    im.src = 'assets/bg/' + id + '.webp';
    return im.dqWait;
  }
  function afterBgLoad() {
    applyCardStyle();
    if (typeof renderStudioView === 'function' && studioView && !studioView.hidden) renderStudioView();
  }

  /* مقياس معاينة التخصيص: البطاقة تفضل كاملة والنص كامل، وبنصغّرها عشان تبان فوق اللوحة */
  function fitPreview() {
    if (!stage || !card) return;
    if (!stage.classList.contains('styling')) { card.style.transform = ''; card.style.marginBottom = ''; return; }
    card.style.transform = 'none'; card.style.marginBottom = '';
    var pnl = document.querySelector('.style-panel');
    if (!pnl) { return; }
    var pt = pnl.getBoundingClientRect().top;
    var ct = card.getBoundingClientRect().top;
    var h = card.getBoundingClientRect().height || 1;
    var avail = Math.max(160, Math.round(pt - ct - 10));
    var k = Math.max(0.30, Math.min(1, avail / h));
    card.style.transform = 'scale(' + k.toFixed(3) + ')';
    card.style.marginBottom = '-' + Math.round(h * (1 - k)) + 'px';
    /* تصحيح: لو البطاقة لسه داخلة تحت اللوحة (خطوط/صور بتحمّل بعد القياس) */
    for (var i = 0; i < 8; i++) {
      var cb = card.getBoundingClientRect();
      var limit = pnl.getBoundingClientRect().top - 6;
      if (cb.bottom <= limit) break;
      k = Math.max(0.30, k - 0.025);
      card.style.transform = 'scale(' + k.toFixed(3) + ')';
      card.style.marginBottom = '-' + Math.round(h * (1 - k)) + 'px';
    }
  }
  window.addEventListener('resize', fitPreview);
  window.__fitPreview = fitPreview;
  /* لو محتوى البطاقة اتغيّر بعد القياس (خط/صورة بتحمّل) نعيد الضبط */
  if (window.ResizeObserver && card) {
    var roBusy = false;
    var ro = new ResizeObserver(function () {
      if (roBusy) return;
      if (!stage || stage.hidden || !stage.classList.contains('styling')) return;
      roBusy = true;
      requestAnimationFrame(function () { fitPreview(); roBusy = false; });
    });
    ro.observe(card);
    var pnlObs = document.querySelector('.style-panel');
    if (pnlObs) ro.observe(pnlObs);
  }

  if (card) card.addEventListener('transitionend', function (e) {
    if (e && e.propertyName === 'max-height' && !stage.hidden) fitFaida();
  });

  var styleSaveT = 0, liveRaf = 0;
  function refreshCardStyle() {
    ensureCardFont();
    ensureCardBg();
    applyCardStyle();
    /* كتابة واحدة بعد ما السلايدر يهدى، ورسم واحد في الفریم الواحد */
    clearTimeout(styleSaveT);
    styleSaveT = setTimeout(saveCardStyle, 400);
    if (!stage.hidden) {
      fitFaida();
      if (!liveRaf) liveRaf = requestAnimationFrame(function () { liveRaf = 0; if (!stage.hidden) paintLive(current); });
    }
    if (stage && stage.classList.contains('styling')) paintPreview();
  }

  /* لقطة من الشكل الحالي وقت فتح اللوحة: «إلغاء/رجوع» بيرجّعها زي ما كانت */
  var styleSnapshot = null;
  function snapStyle() {
    var o = {};
    for (var k in cardStyle) if (Object.prototype.hasOwnProperty.call(cardStyle, k)) o[k] = cardStyle[k];
    return o;
  }
  function openStyleSheet() {
    if (!styleSheet) return;
    styleSnapshot = snapStyle();
    renderStyleUI();
    styleSheet.hidden = false;
    if (stage) { stage.classList.add('styling'); stage.classList.remove('showing-live'); }
    paintPreview();
    document.body.classList.add('lock');
    /* المعاينة: البطاقة بتاخد طولها الطبيعي (فالنص بيتوزّع زي الحقيقة) وبنصغّرها بصريًا */
    [0, 120, 260, 420, 700].forEach(function (ms) {
      setTimeout(function () { if (!stage.hidden && styleSheet && !styleSheet.hidden) { fitFaida(); fitPreview(); if (window.__growText) window.__growText(); } }, ms);
    });
    /* متابعة قصيرة لحد ما حركة اللوحة والخطوط تستقر */
    var ticks = 0, iv = setInterval(function () {
      if (!styleSheet || styleSheet.hidden || stage.hidden || ++ticks > 12) { clearInterval(iv); return; }
      fitPreview();
    }, 120);
  }
  if (styleSheet) styleSheet.addEventListener('transitionend', function () {
    if (stage && !stage.hidden && stage.classList.contains('styling')) fitPreview();
  });
  function closeStyleSheet(revert) {
    if (revert && styleSnapshot) {
      var snap = styleSnapshot;
      styleSnapshot = null;
      for (var sk in snap) if (Object.prototype.hasOwnProperty.call(snap, sk)) cardStyle[sk] = snap[sk];
      try { refreshCardStyle(); renderStyleUI(); } catch (e) {}
    } else {
      styleSnapshot = null;
    }
    if (cardPreview) cardPreview.hidden = true;
    if (card) { card.style.transform = ''; card.style.marginBottom = ''; }
    if (!styleSheet) return;
    styleSheet.hidden = true;
    if (stage) stage.classList.remove('styling');
    paintLive(current);
    if (stage && stage.hidden) document.body.classList.remove('lock');
    if (!stage.hidden) { fitFaida(); setTimeout(function () { if (!stage.hidden) fitFaida(); }, 320); }
  }

  if (cardStyleBtn) cardStyleBtn.addEventListener('click', function () { sfxTap(); openStyleSheet(); });
  if (styleBack) styleBack.addEventListener('click', function () { closeStyleSheet(true); });
  if (stDone) stDone.addEventListener('click', function () { sfxTap(); closeStyleSheet(false); });
  if (stReset) stReset.addEventListener('click', function () {
    sfxTap();
    cardStyle = { bg: '', text: '', font: '', pat: '', img: '', blur: 0, shade: 0, size: 0, stroke: '', strokeW: 0 };
    refreshCardStyle(); renderStyleUI();
    toast('رجعت البطاقة للشكل الأصلي');
  });

  if (stBg) stBg.addEventListener('click', function (e) {
    var b = e.target.closest('.st-sw');
    if (!b) return;
    cardStyle.bg = b.getAttribute('data-bg');
    sfxTap(); refreshCardStyle(); renderStyleUI();
  });
  function markSwatches() {
    if (!stBg) return;
    var els = stBg.querySelectorAll('.st-sw');
    for (var i = 0; i < els.length; i++) {
      els[i].classList.toggle('on', els[i].getAttribute('data-bg') === cardStyle.bg);
    }
  }
  if (stBgPick) stBgPick.addEventListener('input', function () {
    cardStyle.bg = this.value;
    refreshCardStyle(); markSwatches();
  });
  if (stBgs) stBgs.addEventListener('click', function (e) {
    var b = e.target.closest('.st-bgx');
    if (!b) return;
    cardStyle.img = b.getAttribute('data-img') || '';
    sfxTap(); ensureCardBg(); refreshCardStyle(); renderStyleUI();
  });
  if (stFontTabs) stFontTabs.addEventListener('click', function (e) {
    var b = e.target.closest('.st-ftab');
    if (!b) return;
    fontGroup = b.getAttribute('data-fg');
    sfxTap(); renderFontChips();
  });
  if (stPatterns) stPatterns.addEventListener('click', function (e) {
    var b = e.target.closest('.st-pat');
    if (!b) return;
    cardStyle.pat = b.getAttribute('data-pat') || '';
    sfxTap(); refreshCardStyle(); renderStyleUI();
  });
  if (stFonts) stFonts.addEventListener('click', function (e) {
    var b = e.target.closest('.st-fchip');
    if (!b) return;
    cardStyle.font = b.getAttribute('data-font');
    sfxTap(); refreshCardStyle(); renderStyleUI();
  });
  if (stPalette) stPalette.addEventListener('click', function (e) {
    var b = e.target.closest('.st-pcol');
    if (!b) return;
    cardStyle.text = b.getAttribute('data-col');
    sfxTap(); refreshCardStyle(); renderStyleUI();
  });
  if (stStroke) stStroke.addEventListener('click', function (e) {
    var b = e.target.closest('[data-stroke]');
    if (!b) return;
    cardStyle.stroke = b.getAttribute('data-stroke') || '';
    if (cardStyle.stroke && !cardStyle.strokeW) cardStyle.strokeW = 2;
    if (!cardStyle.stroke) cardStyle.strokeW = 0;
    sfxTap(); refreshCardStyle(); renderStyleUI();
  });
  if (stStrokeW) stStrokeW.addEventListener('input', function () {
    cardStyle.strokeW = parseInt(this.value, 10) || 0;
    if (cardStyle.strokeW && !cardStyle.stroke) cardStyle.stroke = '#FFFDF7';
    refreshCardStyle(); renderStyleUI();
  });
  var textT = 0;
  function growText() {
    if (!stText) return;
    stText.style.height = 'auto';
    var max = Math.round(window.innerHeight * 0.34);
    stText.style.height = Math.min(stText.scrollHeight + 4, max) + 'px';
  }
  window.__growText = growText;
  if (stText) stText.addEventListener('input', function () {
    if (stage && stage.classList.contains('styling')) setTimeout(paintPreview, 30);
    if (!current) return;
    var k = cardKey(current), v = this.value;
    clearTimeout(textT);
    textT = setTimeout(function () {
      if (v.trim()) textEdit[k] = v; else delete textEdit[k];
      saveTextEdit();
      try { renderCard(current); } catch (e) {}
    }, 320);
  });
  if (stTextReset) stTextReset.addEventListener('click', function () {
    if (!current) return;
    delete textEdit[cardKey(current)];
    saveTextEdit();
    if (stText) { stText.value = current.text; if (window.__growText) window.__growText(); }
    try { renderCard(current); } catch (e) {}
    toast('رجع النص الأصلي', 1800);
  });
  if (stPresets) stPresets.addEventListener('click', function (e) {
    var del = e.target.closest('[data-del]');
    if (del) {
      var di = +del.getAttribute('data-del');
      presets.splice(di, 1); savePresets(); renderPresets();
      return;
    }
    var ap = e.target.closest('[data-preset]');
    if (ap) {
      var ai = +ap.getAttribute('data-preset');
      applyPreset(presets[ai]);
      toast('اتطبّق الستايل «' + presets[ai].name + '»', 2000);
    }
  });
  if (stSavePreset) stSavePreset.addEventListener('click', function () {
    var name = '';
    try { name = window.prompt('اسم الستايل؟', 'ستايل ' + ar(presets.length + 1)); } catch (e) { name = ''; }
    if (name === null) return;
    name = (name || '').trim() || ('ستايل ' + ar(presets.length + 1));
    presets.push({ name: name.slice(0, 24), style: JSON.parse(JSON.stringify(cardStyle)) });
    if (presets.length > 12) presets.shift();
    savePresets(); renderPresets();
    toast('اتحفظ الستايل «' + name + '»', 2200);
  });
  if (stBlur) stBlur.addEventListener('input', function () {
    cardStyle.blur = parseInt(this.value, 10) || 0;
    stBlurVal.textContent = ar(cardStyle.blur);
    refreshCardStyle();
  });
  if (stShade) stShade.addEventListener('input', function () {
    cardStyle.shade = parseInt(this.value, 10) || 0;
    stShadeVal.textContent = ar(cardStyle.shade) + '٪';
    refreshCardStyle(); contrastNote();
    if (!cardStyle.text) { stTextPick.value = rgbHex(resolvedInk()); stTextAuto.className = 'st-chip on'; }
  });
  if (stSize) stSize.addEventListener('input', function () {
    cardStyle.size = parseInt(this.value, 10) || 0;
    stSizeVal.textContent = cardStyle.size === 0 ? 'عادي' : (cardStyle.size > 0 ? 'أكبر ' + ar(cardStyle.size) : 'أصغر ' + ar(-cardStyle.size));
    refreshCardStyle();
  });
  if (stTextAuto) stTextAuto.addEventListener('click', function () {
    cardStyle.text = '';
    sfxTap(); refreshCardStyle(); renderStyleUI();
  });
  if (stTextPick) stTextPick.addEventListener('input', function () {
    cardStyle.text = this.value;
    refreshCardStyle();
    stTextAuto.className = 'st-chip' + (cardStyle.text ? '' : ' on');
    contrastNote();
  });

  function renderCard(d) {
    var fullText = cardText(d);
    var sp = splitTitle(fullText);
    var bodyText = sp.body;
    var kind = cardKind(fullText, sp.title);
    var titleHTML = sp.title ? '<p class="ftitle">' + esc(sp.title) + '</p>' : '';
    card.className = 'card' + (kind ? ' kind-' + kind : '');
    var srcLine = d.src ? '<div class="src"><span>' + esc(d.src) + '</span></div>' : '';
    var sectLine = d.section ? '<div class="sect">' + esc(d.section) + '</div>' : '';
    var numHTML = d.pos
      ? '<span class="card-no" style="color:' + COLORS[(d.pos * 3 + Math.floor(d.pos / 7)) % COLORS.length] + '">' + ar(d.pos) + '</span>'
      : '';
    card.innerHTML =
      '<div class="card-bg" aria-hidden="true"><i class="card-photo"></i><i class="card-veil"></i><i class="card-pattern"></i><i class="card-shade"></i></div>' +
      '<div class="card-top">' +
        numHTML +
        '<img src="assets/img/logo.webp" alt="" width="44" height="44">' +
        '<div><div class="nm">دقيقتين</div><span class="sm">فائدة في دقيقتين</span></div>' +
      '</div>' +
      '<div class="rule"></div>' +
      titleHTML +
      '<p class="faida">' + faidaHTML(bodyText) + '</p>' +
      sectLine +
      srcLine +
      '<div class="qrbox">' +
        '<img src="' + QR_SRC + '" alt="رمز الاستجابة السريعة لموقع دقيقتين">' +
        '<small>امسح الرمز لبطاقات أكثر</small>' +
        '<strong>دقيقتين — فائدة في دقيقتين</strong>' +
      '</div>';
    applyCardStyle();
    var faidaEl = card.querySelector('.faida');
    if (faidaEl) faidaEl.scrollTop = 0;
    actions.hidden = false;
    sfxCard();
    fitFaida();
    paintLive(d);
    setTimeout(function () { if (!stage.hidden) { fitFaida(); paintLive(current); } }, 140);
  }

  /* البطاقة اللي على الشاشة = نفس كانفس الصورة المحفوظة (نفس النقاط والألوان) */
  function paintLive(d) {
    var cv = $('cardLive');
    if (!cv || !stage || stage.hidden || !d) return;
    if (stage.classList.contains('styling')) { stage.classList.remove('showing-live'); return; }
    try { paintCard(cv, d, CARD_W); } catch (e) { stage.classList.remove('showing-live'); return; }
    stage.classList.add('showing-live');
  }

  /* خطوط البطاقة تتجهز قبل الرسم عشان النص ما يتغيرش شكله بعد ما يبان */
  function cardFonts(sample) {
    if (!document.fonts || !document.fonts.load) return Promise.resolve();
    var t = String(sample || 'فائدة').slice(0, 40);
    return Promise.race([
      Promise.all([
        document.fonts.load('800 20px Almarai', t),
        document.fonts.load('400 22px Lalezar', 'دقيقتين'),
        document.fonts.load('700 13px Tajawal', 'مصدر')
      ]).catch(function () {}),
      new Promise(function (res) { setTimeout(res, 900); })
    ]);
  }

  /* حجم خط الفائدة تلقائيًا: القصير يكبر والطويل يصغر لحد أدنى ١٣px،
     وبعد كده البطاقة نفسها تطول — النص ما يتقصّش أبدًا */
  /* معاينة التخصيص = نفس كانفس صورة الحفظ، مصغّر بالكامل — فالنسب مطابقة للصورة */
  function paintPreview() {
    if (!cardPreview || !current) return;
    paintCard(cardPreview, current, 720);
    cardPreview.hidden = false;
  }

  function fitFaida() {
    var p = card.querySelector('.faida');
    if (!p) return;
    if (stage && stage.classList.contains('styling')) { card.classList.remove('scrolls'); return; }
    var len = (p.textContent || '').length;
    var cap = len <= 70 ? 26 : len <= 160 ? 24 : len <= 320 ? 21 : len <= 650 ? 18 : len <= 1200 ? 16 : 15;
    var MIN = 13, size = cap, guard = 0;
    /* نسيب مكان شريط الأزرار الثابت تحت، عشان مفيش زرار يغطي آخر البطاقة */
    var styling = stage && stage.classList.contains('styling');
    var foot = document.getElementById('stageFoot');
    /* في وضع التخصيص: البطاقة تتظبط على المساحة اللي فوق اللوحة بالظبط،
       فالمعاينة تبان بحجمها الحقيقي من غير تصغير (مقروءة) */
    var avail;
    if (styling) {
      var pnl = document.querySelector('.style-panel');
      var pTop = pnl ? pnl.getBoundingClientRect().top : Math.round(window.innerHeight * 0.5);
      avail = Math.max(260, Math.round(pTop - 20));
    } else {
      var reserve = (foot && foot.offsetHeight) ? foot.offsetHeight + 8 : 150;
      avail = Math.max(300, window.innerHeight - 30 - reserve);
    }
    p.style.lineHeight = '';
    p.style.fontSize = cap + 'px';
    /* نصغّر لحد ما البطاقة تدخل في الشاشة، وبنقف عند ١٣px */
    while (size > MIN && guard++ < 60 && card.scrollHeight > avail) {
      size -= 1;
      p.style.fontSize = size + 'px';
    }
    /* لو لسه أطول من الشاشة: البطاقة هي اللي تطول (الصفحة بتمرّر)، مش النص يتقص */
    var want = Math.round(size * sizeMult());
    var userSize = Math.max(MIN, Math.min(Math.round(size * 1.35), want));
    if (userSize !== size) p.style.fontSize = userSize + 'px';
    card.classList.remove('scrolls');
    if (stNote) { stNote.hidden = true; stNote.dataset.sizeHint = ''; }
    p.scrollTop = 0;
  }

  window.addEventListener('resize', function () {
    if (!stage.hidden && current) fitFaida();
    if (!startEl.hidden) fitLanding();
  });

  /* ---------- صورة المشاركة ---------- */
  var logoImg = new Image(); logoImg.src = 'assets/img/logo.webp';
  var qrImg = new Image(); qrImg.src = QR_SRC;   /* تبديل الكيو آر = تبديل ملف واحد: assets/img/qr.png */

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function wrapText(ctx, text, maxW) {
    var words = text.split(/\s+/), lines = [], line = '';
    for (var i = 0; i < words.length; i++) {
      var t = line ? line + ' ' + words[i] : words[i];
      if (ctx.measureText(t).width <= maxW || !line) { line = t; }
      else { lines.push(line); line = words[i]; }
    }
    if (line) lines.push(line);
    return lines;
  }

  /* رسم البطاقة كصورة: نفس التصميم النهائي، بأي عرض (1080 للحفظ والمشاركة، 540 لمصغّرات الاستوديو).
     كل المقاسات تتناسب مع العرض، فالصورة على 1080 تفضل بالحجم اللي كانت عليه بالظبط. */
  var CARD_W = 1080, CARD_H = 1350;

  /* تقسيم نص البطاقة لقطع ملوّنة زي الشاشة بالظبط:
     الآيات ﴿…﴾ والأقوال «…» بتاخد لون نوع البطاقة، والباقي لون النص */
  /* q: 0 = نص عادي، 1 = نص مقتبس (خط القرآن/الحديث)، 2 = تخريج بعد القوس
     (رواه/أخرجه/صححه...) — التخريج جزء من الجواب: نفس لون المقتبس بخط النص العادي */
  var TAKHRIJ_RE = /^([\s.،]*)((?:رواه|أخرجه|اخرجه|صححه|حسنه|متفق عليه|رواة|أخرجه|رواه مسلم|رواه البخاري|رواه الترمذي|أبو داود|النسائي|ابن ماجه|البخاري|مسلم|الترمذي)[\s\S]*)$/;
  function quoteRuns(text, quoteColor, quoteFont) {
    var re = /﴿[^﴾]{0,400}﴾|«[^»]{0,300}»/g;
    var out = [], last = 0, m;
    while ((m = re.exec(text))) {
      if (m.index > last) out.push({ t: text.slice(last, m.index), q: 0 });
      out.push({ t: m[0], q: 1 });
      last = m.index + m[0].length;
    }
    if (last < text.length) {
      var tail = text.slice(last);
      var tm = tail.match(TAKHRIJ_RE);
      if (tm && tm[2]) {
        if (tm[1]) out.push({ t: tm[1], q: 0 });
        out.push({ t: tm[2], q: 2 });
      } else {
        out.push({ t: tail, q: 0 });
      }
    }
    return out;
  }

  /* تخطيط السطور: كل سطر قائمة كلمات {t,q} — المسافة بين الكلمات بتتحسب وقت
     القياس وبتترسم وقت الرسم بنفس القيمة، فمستحيل كلمتين يتلزقوا في بعض */
  function buildLines(ctx, text, maxW, colorFn, fontFn) {
    var lines = [], cur = [], curW = 0;
    function spaceW(q) { ctx.font = fontFn(q); return ctx.measureText(' ').width; }
    function flush() { if (cur.length) { lines.push(cur); cur = []; curW = 0; } }
    String(text).split('\n').forEach(function (par) {
      quoteRuns(par, null, null).forEach(function (r) {
        r.t.split(/\s+/).filter(Boolean).forEach(function (word) {
          ctx.font = fontFn(r.q);
          var w = ctx.measureText(word).width + (cur.length ? spaceW(r.q) : 0);
          if (curW + w > maxW && cur.length) { flush(); ctx.font = fontFn(r.q); w = ctx.measureText(word).width; }
          cur.push({ t: word, q: r.q });
          curW += w;
        });
      });
      flush();
    });
    function lineW(line) {
      var w = 0;
      for (var i = 0; i < line.length; i++) {
        ctx.font = fontFn(line[i].q);
        w += ctx.measureText(line[i].t).width;
        if (i) w += spaceW(line[i].q);
      }
      return w;
    }
    /* تصحيح أخير: أي سطر أوسع من المسموح بننزّل آخر كلمة منه للسطر اللي بعده */
    for (var li = 0; li < lines.length; li++) {
      var guard = 0;
      while (lines[li] && lines[li].length > 1 && lineW(lines[li]) > maxW && guard++ < 60) {
        var moved = lines[li].pop();
        if (!lines[li + 1]) lines[li + 1] = [];
        lines[li + 1].unshift(moved);
      }
    }
    /* ممنوع كلمة تفضل لوحدها في آخر سطر: بننزّل كلمة كاملة من السطر اللي قبله */
    for (var oi = 0; oi < lines.length - 1; oi++) {
      var g2 = 0;
      while (lines[oi + 1] && lines[oi + 1].length < 2 && lines[oi] && lines[oi].length > 1 && g2++ < 40) {
        lines[oi + 1].unshift(lines[oi].pop());
      }
    }
    return lines;
  }

  function drawRuns(ctx, lines, W, y0, lh, colorFn, fontFn, strokeStyle, strokeW) {
    ctx.textAlign = 'left';
    lines.forEach(function (line, idx) {
      var i, total = 0;
      function spaceW(q) { ctx.font = fontFn(q); return ctx.measureText(' ').width; }
      for (i = 0; i < line.length; i++) {
        ctx.font = fontFn(line[i].q);
        total += ctx.measureText(line[i].t).width;
        if (i) total += spaceW(line[i].q);
      }
      var x = W / 2 + total / 2;
      var margin = W * 0.055;
      if (x - total < margin) x = margin + total;
      var y = y0 + idx * lh;
      for (i = 0; i < line.length; i++) {
        ctx.font = fontFn(line[i].q);
        var w = ctx.measureText(line[i].t).width;
        x -= w;
        ctx.fillStyle = colorFn(line[i].q);
        if (strokeStyle) { ctx.strokeStyle = strokeStyle; ctx.lineWidth = strokeW; ctx.strokeText(line[i].t, x, y); }
        ctx.fillText(line[i].t, x, y);
        x -= spaceW(line[i].q);
      }
    });
    ctx.textAlign = 'center';
  }

  function paintCard(cv, d, W) {
    var s = W / CARD_W;
    var ctx = cv.getContext('2d');
    var maxW = W - 200 * s;
    var TOP = 430 * s;              // بداية منطقة النص
    var BOT = 400 * s;              // ارتفاع التذييل: المصدر + الكيو آر + السطرين
    var LH = 1.8;

    // المصدر: اسم الكتاب وصفحه كاملين، في سطر أو سطرين حسب الطول.
    var sLines = null, sSize = 26 * s;
    if (d.src) {
      var srcFonts = [26, 24, 22, 20], sWrap = null;
      for (var si = 0; si < srcFonts.length; si++) {
        sSize = srcFonts[si] * s;
        ctx.font = '700 ' + sSize + 'px Tajawal, sans-serif';
        sWrap = wrapText(ctx, d.src, maxW);
        if (sWrap.length <= 2) { sLines = sWrap; break; }
      }
      if (!sLines) sLines = [sWrap[0], sWrap.slice(1).join(' ')];
      if (sLines.length > 1) BOT = 430 * s;
    }
    var fullC = cardText(d);
    var spC = splitTitle(fullC);
    var bodyC = spC.body;
    var kindC = cardKind(fullC, spC.title);
    if (spC.title) TOP += 62 * s;
    var fnt = fontById(cardStyle.font);
    var qFam = (getComputedStyle(document.documentElement).getPropertyValue('--f-q') || "'Scheherazade New','Amiri',serif").trim();
    var inkNow = resolvedInk();
    var lightInk = isLightInk(inkNow);
    var quoteCol = kindC === 'ayah' ? (lightInk ? '#9FE0BC' : '#14502F')
      : kindC === 'hadith' ? (lightInk ? '#F0D49A' : '#7A4E0C')
      : (lightInk ? '#8FD3AE' : '#0A5A36');
    var mult = sizeMult();
    var sizes = [56, 52, 48, 44, 40, 36, 33, 30, 27, 25, 23].map(function (v) { return Math.round(v * mult); });
    var baseH = CARD_H * s;
    var maxTextH = baseH - TOP - BOT;

    ctx.font = fnt.w + ' ' + (40 * s) + 'px ' + fnt.css;
  /* س/ج: بنقسم النص لكتل (سؤال/جواب) وبنحسب ارتفاعهم مع المسافة بينهم */
    var qaSegs = qaSegments(bodyC);
    var QGAP = 0.42;
    function layoutQa(sz) {
      var blocks = [], total = 0;
      for (var bi = 0; bi < qaSegs.length; bi++) {
        var sg = qaSegs[bi];
        ctx.font = fnt.w + ' ' + sz + 'px ' + fnt.css;
        var ls = buildLines(ctx, sg.t, maxW, null, function (isQ) {
          return isQ === 1 ? ('700 ' + (sz * 1.02) + 'px ' + qFam) : (fnt.w + ' ' + sz + 'px ' + fnt.css);
        });
        blocks.push({ k: sg.k, lines: ls });
        total += ls.length;
      }
      return { blocks: blocks, lines: total };
    }
    var chosen = null;
    for (var i = 0; i < sizes.length; i++) {
      var sz = sizes[i] * s;
      var lay = layoutQa(sz);
      var need = lay.lines * sz * LH + (lay.blocks.length - 1) * sz * LH * QGAP;
      if (need <= maxTextH) { chosen = { size: sz, blocks: lay.blocks, lines: lay.lines }; break; }
    }
    var H = baseH;
    if (!chosen) {
      var fs = sizes[sizes.length - 1] * s;
      var lay2 = layoutQa(fs);
      var need2 = lay2.lines * fs * LH + (lay2.blocks.length - 1) * fs * LH * QGAP;
      H = Math.ceil(TOP + need2 + BOT + 60 * s);
      chosen = { size: fs, blocks: lay2.blocks, lines: lay2.lines };
    }
    H = Math.round(H);

    if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
    ctx = cv.getContext('2d');
    ctx.clearRect(0, 0, W, H);
    ctx.direction = 'rtl';
    ctx.textAlign = 'center';

    if (cardStyle.bg) { ctx.fillStyle = cardStyle.bg; ctx.fillRect(0, 0, W, H); }
    else {
      var g = ctx.createLinearGradient(0, 0, W, H);
      g.addColorStop(0, '#FFFDF7'); g.addColorStop(.5, '#FBF3DF'); g.addColorStop(1, '#F5E8C9');
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    }
    drawCardPhoto(ctx, W, H, s);
    var pl = cardStyle.img ? photoPlan() : null;
    if (pl && pl.veil) { ctx.fillStyle = 'rgba(255,255,255,' + pl.veil + ')'; ctx.fillRect(0, 0, W, H); }
    drawCardPattern(ctx, W, H, s);
    if ((pl ? pl.shade : cardStyle.shade)) {
      ctx.fillStyle = 'rgba(0,0,0,' + (pl ? pl.shade : (cardStyle.shade / 100)) + ')';
      ctx.fillRect(0, 0, W, H);
    }

    // إطار ذهبي مزدوج
    ctx.strokeStyle = '#C49A52'; ctx.lineWidth = 6 * s;
    roundRect(ctx, 34 * s, 34 * s, W - 68 * s, H - 68 * s, 42 * s); ctx.stroke();
    ctx.strokeStyle = 'rgba(196,154,82,.45)'; ctx.lineWidth = 2 * s;
    roundRect(ctx, 56 * s, 56 * s, W - 112 * s, H - 112 * s, 32 * s); ctx.stroke();

    // اللوجو
    if (logoImg.complete && logoImg.naturalWidth) {
      ctx.save();
      ctx.beginPath(); ctx.arc(W / 2, 210 * s, 104 * s, 0, Math.PI * 2); ctx.clip();
      ctx.drawImage(logoImg, W / 2 - 104 * s, 106 * s, 208 * s, 208 * s);
      ctx.restore();
    }
    var ink = resolvedInk();
    ctx.fillStyle = isLightInk(ink) ? '#FFFDF7' : '#0B3A6C';
    ctx.font = '400 ' + (54 * s) + 'px Lalezar, Tajawal, sans-serif';
    ctx.fillText('دقيقتين', W / 2, 372 * s);
    ctx.fillStyle = '#C49A52';
    ctx.font = '700 ' + (24 * s) + 'px Tajawal, sans-serif';
    ctx.fillText('فائدة في دقيقتين', W / 2, 408 * s);

    // عنوان البطاقة (لو موجود) بلون نوعها
    if (spC.title) {
      var titleColor = kindC === 'ayah' ? (isLightInk(ink) ? '#9FE0BC' : '#14502F')
        : kindC === 'hadith' ? (isLightInk(ink) ? '#F0D49A' : '#7A4E0C')
        : (isLightInk(ink) ? '#E7C97A' : '#6A6478');
      ctx.fillStyle = titleColor;
      ctx.font = '800 ' + (34 * s) + 'px ' + fnt.css;
      ctx.fillText(spC.title, W / 2, 470 * s);
    }

    // نص الفائدة — Almarai ExtraBold، وحجم تلقائي بلا قص
    var lh = chosen.size * LH;
    var gapPx = chosen.size * LH * QGAP;
    var blockH = chosen.lines * lh + (chosen.blocks.length - 1) * gapPx;
    var areaH = H - TOP - BOT;
    var y = TOP + Math.max(0, (areaH - blockH) / 2) + chosen.size;
    var inkCss = rgbCss(ink);
    var qInk = isLightInk(ink) ? '#FFFDF7' : '#0B3A6C';
    var srgb2 = strokeRgb();
    ctx.lineJoin = 'round';
    for (var bj = 0; bj < chosen.blocks.length; bj++) {
      var blk = chosen.blocks[bj];
      var blkCol = blk.k === 'q' ? qInk : inkCss;
      var blkW = blk.k === 'q' ? '800' : '700';
      drawRuns(ctx, blk.lines, W, y, lh,
        (function (col) { return function (isQ) { return isQ ? quoteCol : col; }; })(blkCol),
        (function (wt) { return function (isQ) { return isQ === 1 ? ('700 ' + (chosen.size * 1.02) + 'px ' + qFam) : (wt + ' ' + chosen.size + 'px ' + fnt.css); }; })(blkW),
        srgb2 ? rgbCss(srgb2) : null,
        Math.max(1, cardStyle.strokeW * s * 1.6));
      y += blk.lines.length * lh + gapPx;
    }

    // المصدر
    if (sLines) {
      ctx.fillStyle = '#C49A52';
      ctx.font = '700 ' + sSize + 'px Tajawal, sans-serif';
      var sBase = sLines.length > 1 ? H - 396 * s : H - 366 * s;
      for (var sj = 0; sj < sLines.length; sj++) ctx.fillText(sLines[sj], W / 2, sBase + sj * 30 * s);
    }

    // الكيو آر والسطران تحته (زي كارت الشاشة بالحرف)، بمسافة ثابتة عن الإطار السفلي
    if (qrImg.complete && qrImg.naturalWidth) {
      var qs = 140 * s;
      ctx.fillStyle = '#FFFCF4';
      roundRect(ctx, W / 2 - qs / 2 - 10 * s, H - 336 * s, qs + 20 * s, qs + 20 * s, 16 * s); ctx.fill();
      ctx.drawImage(qrImg, W / 2 - qs / 2, H - 326 * s, qs, qs);
    }
    ctx.fillStyle = isLightInk(ink) ? 'rgba(255,253,247,.78)' : '#6A6478';
    ctx.font = '700 ' + (22 * s) + 'px Tajawal, sans-serif';
    ctx.fillText('امسح الرمز لبطاقات أكثر', W / 2, H - 146 * s);
    ctx.fillStyle = isLightInk(ink) ? '#FFFDF7' : '#0B3A6C';
    ctx.font = '400 ' + (26 * s) + 'px Lalezar, Tajawal, sans-serif';
    ctx.fillText('دقيقتين — فائدة في دقيقتين', W / 2, H - 88 * s);

    return H;
  }
  function drawShare(d) { return paintCard(canvas, d, CARD_W); }

  function makeBlob() {
    return new Promise(function (resolve) {
      if (canvas.toBlob) canvas.toBlob(resolve, 'image/png', 0.95);
      else resolve(null);
    });
  }

  function download(blob, name) {
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url; a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
  }

  function ensureFonts() {
    if (!document.fonts || !document.fonts.load) return Promise.resolve();
    return Promise.all([
      document.fonts.load('800 40px Almarai', 'دقيقتين فائدة'),
      document.fonts.load('400 54px Lalezar', 'دقيقتين'),
      document.fonts.load('700 26px Tajawal', 'فائدة في دقيقتين')
    ]).catch(function () {});
  }

  saveBtn.addEventListener('click', function () {
    if (!current) return;
    Promise.all([ensureFonts(), ensureCardFont(), ensureCardBg()]).then(function () { drawShare(current); return makeBlob(); }).then(function (blob) {
      if (!blob) return;
      download(blob, 'daqiqatayn-' + current.pos + '.png');
      toast('تم حفظ البطاقة على جهازك');
    });
  });

  /* مشاركة صورة البطاقة: قائمة المشاركة الأصلية في الجهاز، وإلا حفظ الصورة نفسها */
  function shareBlob(blob, d) {
    var name = 'daqiqatayn-' + ((d && (d.pos || (d.id !== undefined ? d.id + 1 : 1))) || 1) + '.png';
    var src = (d && d.src) || '';
    var file = blob ? new File([blob], name, { type: 'image/png' }) : null;
    var shareData = file && navigator.canShare && navigator.canShare({ files: [file] })
      ? { files: [file], text: src + '\n' + SITE }
      : { title: 'دقيقتين — ' + src.replace(/^من كتاب:\s*/, '').replace(/،\s*ص\s*[0-9٠-٩]+\s*$/, ''), text: ((d && d.text) || '') + '\n' + src + '\n' + SITE, url: SITE };
    if (navigator.share) {
      navigator.share(shareData).catch(function () {});
    } else if (blob) {
      download(blob, name);
      toast('حُفظت البطاقة، شاركها من معرض الصور');
    } else {
      toast('المشاركة غير متاحة على هذا المتصفح');
    }
  }

  shareBtn.addEventListener('click', function () {
    if (!current) return;
    Promise.all([ensureFonts(), ensureCardFont(), ensureCardBg()]).then(function () { drawShare(current); return makeBlob(); }).then(function (blob) {
      shareBlob(blob, current);
    });
  });

  /* إغلاق البطاقة: يرجع للرئيسية زي زر الرجوع، ولو الرجوع ما اشتغلش لأي سبب نقفلها على طول */
  function requestCloseCard() {
    if (stage.hidden) return;
    if (styleSheet && !styleSheet.hidden) { closeStyleSheet(); return; }   /* خطوة واحدة: اقفل الشيت الأول */
    if (backToStudio) {
      backToStudio = false;
      var r = studioReturn; studioReturn = null;
      stage.classList.remove('on');
      stage.classList.add('closing');
      clearTimeout(stageHideT);
      stageHideT = setTimeout(function () {
        stage.hidden = true;
        stage.classList.remove('closing');
        actions.hidden = false;
        studioEl.hidden = false;
        if (r) {
          openStudioView(r.i, true);
          requestAnimationFrame(function () { studioScroll.scrollTop = r.top; });
          setTimeout(function () { studioScroll.scrollTop = r.top; }, 80);
        }
        syncLock();
      }, 240);
      return;
    }
    navHome();
    setTimeout(function () {
      if (!stage.hidden && navDepth === 0) closeStage(true);
    }, 420);
  }

  closeBtn.addEventListener('click', requestCloseCard);
  stageBack.addEventListener('click', requestCloseCard);
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape') return;
    if (!studioView.hidden) { closeStudioView(); return; }
    if (!studioEl.hidden) { navHome(); return; }
    if (!sheet.hidden) { closeSheet(); return; }
    if (!stage.hidden) requestCloseCard();
  });

  /* ---------- تخصيص: اختيار الكتب ---------- */
  var savedScroll = 0;
  function saveScroll() { try { savedScroll = window.scrollY || window.pageYOffset || 0; } catch (e) { savedScroll = 0; } }
  function restoreScroll() {
    try { window.scrollTo(0, savedScroll); } catch (e) {}
    setTimeout(function () { try { window.scrollTo(0, savedScroll); } catch (e) {} }, 60);
  }
  /* مجموعتان محفوظتان على جهاز المستخدم ومستقلتان:
     dq-books        → «اختر رقم» و«أدر العجلة» و«اختر حرفًا»
     dq-books-studio → البطاقات الظاهرة في «كل البطاقات»
     أول زيارة قبل أي حفظ = كل الكتب. */
  var SEL_KEY = 'dq-books', STUDIO_KEY = 'dq-books-studio';
  var studioSel = [];
  var sheetMode = 'home';
  var draft = [];

  function allBooks() { return meta ? meta.books.map(function (_, i) { return i; }) : []; }

  /* قسم «المواسم والمناسبات»: كتب المواسم (37–54). مش متحدد افتراضيًا،
     و«حدد الكل» ما بيشملهوش — المستخدم يحدده بنفسه. */
  var SEASON_FROM = 37;
  function isSeason(i) {
    if (!meta || !meta.books[i]) return false;
    var b = meta.books[i];
    if (b.g) return b.g === 'm';
    return i >= SEASON_FROM;
  }
  function seasonBooks() {
    var out = [];
    if (!meta) return out;
    for (var i = 0; i < meta.books.length; i++) { if (isSeason(i)) out.push(i); }
    return out;
  }
  function mainBooks() {
    var out = [];
    if (!meta) return out;
    for (var i = 0; i < meta.books.length; i++) { if (!isSeason(i)) out.push(i); }
    return out;
  }
  function isAll(list) { return !!meta && list.length >= meta.books.length; }
  function countOf(list) {
    if (!meta) return 0;
    var n = 0;
    for (var i = 0; i < list.length; i++) { var b = meta.books[list[i]]; if (b) n += b.count; }
    return n;
  }
  function loadSel(key) {
    var all = allBooks();          // للتحقق من صحة الأرقام المحفوظة (بما فيها كتب المواسم)
    var dflt = mainBooks();        // أول زيارة قبل أي حفظ = كل الكتب ما عدا المواسم والمناسبات
    var raw = null;
    try { raw = localStorage.getItem(key); } catch (e) { return dflt; }
    if (!raw) return dflt;
    var arr;
    try { arr = JSON.parse(raw); } catch (e) { return dflt; }
    if (!Array.isArray(arr)) return dflt;
    var out = [];
    for (var i = 0; i < arr.length; i++) {
      var v = arr[i];
      if (typeof v === 'number' && v >= 0 && v < all.length && out.indexOf(v) < 0) out.push(v);
    }
    out.sort(function (a, b) { return a - b; });
    return out.length ? out : dflt;
  }
  function saveSel(key, list) { try { localStorage.setItem(key, JSON.stringify(list)); } catch (e) {} }

  /* لو الميتا لسه ما وصلتش: نفتح الورقة أول ما توصل، بدل ضغطة تروح على الفاضي */
  var pendingSheet = null;
  /* 'main' = الكتب العادية، 'season' = شاشة المواسم والمناسبات لوحدها */
  var sheetPart = 'main';

  function openSheet(mode) {
    if (!meta) {
      pendingSheet = mode === 'studio' ? 'studio' : 'home';
      toast('جارٍ تحميل الكتب…', 2000);
      try { if (!booting) boot(); } catch (e) {}
      return;
    }
    if (!sheet.hidden) return;
    try { if (typeof installHide === 'function') installHide(); } catch (e) {}
    sheetMode = mode === 'studio' ? 'studio' : 'home';
    sheetPart = 'main';
    draft = (sheetMode === 'studio' ? studioSel : selected).slice();
    sheet.hidden = false;
    document.body.classList.add('lock');
    var t = $('sheetTitle'), h = $('sheetHint'), a = $('sheetApply'), r = $('sheetReset');
    if (t) t.textContent = 'اختر الكتب';
    if (h) h.textContent = sheetMode === 'studio'
      ? 'البطاقات اللي بتظهر في «كل البطاقات» من الكتب المختارة بس. الاختيار محفوظ على جهازك، ومستقل عن اختيار الصفحة الرئيسية.'
      : 'الكتب المختارة هي اللي تفتح في «اختر رقم» و«أدر العجلة» و«اختر حرفًا»، وتفضل محفوظة على جهازك لحد ما تغيّرها.';
    if (r) { r.hidden = false; r.textContent = 'المواسم والمناسبات ›'; r.classList.add('tool-btn-go'); }
    renderBooks();
  }
  function closeSheet() {
    sheet.hidden = true;
    if (secBtn) secBtn.setAttribute('aria-expanded', 'false');
    if (stage.hidden) document.body.classList.remove('lock');
  }
  if (secBtn) secBtn.addEventListener('click', function () { openSheet('home'); });
  sheetBack.addEventListener('click', closeSheet);

  function selectedTotal() { return countOf(selected); }

  /* صيغة عدد الكتب بالعربية: كتاب واحد، كتابين، ٣ كتب… */
  function booksWord(n) {
    if (n === 1) return 'كتاب واحد';
    if (n === 2) return 'كتابين';
    if (n <= 10) return ar(n) + ' كتب';
    return ar(n) + ' كتابًا';
  }

  /* سطر كارت «اختر الكتب» ثابت: (الكتب العامة وكتب المواسم).
     عدد الفوائد المختارة يظهر جوه الورقة على زرار الحفظ، مش على الكارت. */
  var BOOKS_DESC = '(الكتب العامة وكتب المواسم)';
  function syncBooksDesc() {
    var el = document.getElementById('choiceBooksDesc');
    if (el) el.textContent = BOOKS_DESC;
  }

  function selectionLabel() {
    if (!meta) return 'جميع الكتب';
    if (isAll(selected)) return 'جميع الكتب';
    if (selected.length === 1) return meta.books[selected[0]].title;
    return booksWord(selected.length);
  }

  function renderBooks() {
    if (!meta) return;
    var html = '';
    var seasonPart = sheetPart === 'season';
    var tEl = $('sheetTitle'), hEl = $('sheetHint'), rEl = $('sheetReset');
    if (tEl) tEl.textContent = seasonPart ? 'المواسم والمناسبات' : (sheetMode === 'studio' ? 'كتب «كل البطاقات»' : 'اختر الكتب');
    if (hEl) hEl.textContent = seasonPart
      ? 'كتب المواسم والمناسبات لوحدها (المحرم، رمضان، الحج، الأضحية…). اختيارها هنا مستقل، وبيرجع للكتب العادية من «رجوع للكتب».'
      : (sheetMode === 'studio'
        ? 'البطاقات اللي بتظهر في «كل البطاقات» من الكتب المختارة بس. الاختيار محفوظ على جهازك، ومستقل عن اختيار الصفحة الرئيسية.'
        : 'الكتب المختارة هي اللي تفتح في «اختر رقم» و«أدر العجلة» و«اختر حرفًا»، وتفضل محفوظة على جهازك لحد ما تغيّرها.');
    if (rEl) {
      rEl.hidden = false;
      rEl.textContent = seasonPart ? '‹ رجوع للكتب' : 'المواسم والمناسبات ›';
      if (seasonPart) rEl.classList.add('tool-btn-go'); else rEl.classList.remove('tool-btn-go');
    }
    for (var i = 0; i < meta.books.length; i++) {
      if (isSeason(i) !== seasonPart) continue;
      var b = meta.books[i], on = draft.indexOf(i) >= 0;
      html += '<button type="button" class="bk' + (on ? ' on' : '') + '" data-book="' + i + '" role="checkbox" aria-checked="' + (on ? 'true' : 'false') + '"' +
        ' style="--bk:' + (b.c || '#1E5B3A') + '">' +
        '<span class="bk-box" aria-hidden="true"></span>' +
        '<span class="bk-text">' +
          '<span class="bk-title">' + esc(b.title) + '</span>' +
          '<span class="bk-meta">' + ar(b.count) + ' فائدة' + (b.meta ? ' · ' + esc(b.meta) : '') + '</span>' +
        '</span>' +
      '</button>';
    }
    if (!draft.length) {
      html = '<p class="bk-empty">مفيش كتب محددة — اختار كتاب من القايمة، أو من «المواسم والمناسبات».</p>' + html;
    }
    sheetList.innerHTML = html;
    var apply = $('sheetApply');
    var n = countOf(draft);
    if (apply) {
      apply.disabled = !draft.length;
      apply.textContent = draft.length ? ('حفظ · ' + ar(n) + ' فائدة') : 'اختر كتابًا واحدًا على الأقل';
    }
    var grp = seasonPart ? seasonBooks() : mainBooks(), allOn = grp.length > 0;
    for (var k = 0; k < grp.length; k++) { if (draft.indexOf(grp[k]) < 0) { allOn = false; break; } }
    if (selAll) selAll.disabled = allOn;
    if (selNone) selNone.disabled = !draft.length;
  }

  /* «حدد الكل» و«إلغاء التحديد»: على القايمة كلها */
  function setDraft(on) {
    if (!meta) return;
    var grp = sheetPart === 'season' ? seasonBooks() : mainBooks();
    if (on) {
      for (var i = 0; i < grp.length; i++) { if (draft.indexOf(grp[i]) < 0) draft.push(grp[i]); }
      draft.sort(function (a, c) { return a - c; });
    } else {
      draft = draft.filter(function (x) { return grp.indexOf(x) < 0; });
      /* صفر كتب مسموح: المستخدم يقدر يلغي كل التحديد ويختار من «المواسم والمناسبات» */
    }
    renderBooks();
  }
  if (selAll) selAll.addEventListener('click', function () { sfxTap(); setDraft(true); });
  if (selNone) selNone.addEventListener('click', function () { sfxTap(); setDraft(false); });

  sheetList.addEventListener('click', function (e) {
    var b = e.target && e.target.closest ? e.target.closest('.bk') : null;
    if (!b || !meta) return;
    var i = +b.getAttribute('data-book');
    var at = draft.indexOf(i);
    if (at >= 0) {
      draft.splice(at, 1);
    } else {
      draft.push(i);
      draft.sort(function (a, c) { return a - c; });
    }
    sfxTap();
    renderBooks();
  });

  function applySelection() {
    if (!draft.length) { toast('اختر كتابًا واحدًا على الأقل'); return; }
    if (sheetMode === 'studio') {
      studioSel = draft.slice();
      saveSel(STUDIO_KEY, studioSel);
      closeSheet();
      loadStudio();
      toast((isAll(studioSel) ? '«كل البطاقات» بقت على جميع الكتب' : '«كل البطاقات» بقت على ' + booksWord(studioSel.length)) + ' · ' + ar(countOf(studioSel)) + ' بطاقة', 3000);
      return;
    }
    selected = draft.slice();
    saveSel(SEL_KEY, selected);
    total = selectedTotal();
    countEl.textContent = ar(total) + ' فائدة';
    if (secLabel) { secLabel.textContent = selectionLabel(); secLabel.title = secLabel.textContent; }
    syncBooksDesc();
    closeSheet();
    resetSeen();
    buildDeck();
    if (!startEl.hidden) pickWheelNumbers();
    toast('تم الحفظ · ' + selectionLabel() + ' · ' + ar(total) + ' فائدة', 2800);
  }
  var sheetApplyBtn = $('sheetApply');
  if (sheetApplyBtn) sheetApplyBtn.addEventListener('click', applySelection);

  /* «المواسم والمناسبات»: مدخل قسم كتب المواسم (37–54) جوه «اختر الكتب».
     بيضيف كتب القسم للاختيار، ولو كلها متحددة بيرجّعها فاضية. */
  var sheetResetBtn = $('sheetReset');
  if (sheetResetBtn) sheetResetBtn.addEventListener('click', function () {
    sfxTap();
    sheetPart = sheetPart === 'season' ? 'main' : 'season';
    if (sheetList) sheetList.scrollTop = 0;
    renderBooks();
  });

  /* ---------- تخصيص البطاقة من داخل «كل البطاقات» ---------- */
  var backToStudio = false, studioReturn = null;
  function customizeStudioCard() {
    var idx = (typeof studioViewIndex === 'number' && studioData && studioData.length) ? studioViewIndex : 0;
    var d = studioCard(idx);
    if (!d) return;
    backToStudio = true;
    d.pos = idx + 1;
    studioReturn = { i: idx, top: studioScroll.scrollTop };
    if (!studioView.hidden) closeStudioView();
    studioEl.hidden = true;
    if (stage && stage.parentElement !== document.body) document.body.appendChild(stage);
    clearTimeout(stageHideT);
    stage.hidden = false;
    actions.hidden = true;
    card.className = 'card skeleton';
    card.innerHTML = '<div class="skel-inner"><span class="skel-ring"></span></div>';
    document.body.classList.add('lock');
    requestAnimationFrame(function () { stage.classList.add('on'); });
    cardFonts(d.text).then(function () {
      current = d;
      try { renderCard(d); } catch (err) { renderCardError('تعذّر عرض هذه البطاقة.'); }
      setTimeout(openStyleSheet, 280);
    });
  }
  var studioStyleBtn = $('studioStyle');
  if (studioStyleBtn) studioStyleBtn.addEventListener('click', function () { sfxTap(); customizeStudioCard(); });

  /* ---------- تحرير الحجوزات عند الخروج ---------- */
  window.addEventListener('pagehide', function () {
    try { saveCardStyle(); } catch (e) {}
    try {
      if (navigator.sendBeacon) {
        navigator.sendBeacon('/api/release', new Blob([JSON.stringify({ sid: sid })], { type: 'application/json' }));
      }
    } catch (err) {}
  });

  /* ---------- مؤثرات صوتية هادئة (نغمات قصيرة، من غير موسيقى) ---------- */
  var AC = null;
  function audioCtx() {
    if (AC) return AC;
    try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { AC = null; }
    return AC;
  }
  function resumeAudio() {
    var a = audioCtx();
    if (a && a.state === 'suspended' && a.resume) a.resume().catch(function () {});
  }
  function tone(freq, when, dur, gain, type) {
    var a = audioCtx(); if (!a) return;
    var o = a.createOscillator(), g = a.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(freq, when);
    g.gain.setValueAtTime(0.0001, when);
    g.gain.linearRampToValueAtTime(gain, when + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
    o.connect(g); g.connect(a.destination);
    o.start(when); o.stop(when + dur + 0.03);
  }
  function sfxTap() {
    var a = audioCtx(); if (!a) return; resumeAudio();
    var t = a.currentTime;
    tone(540, t, 0.09, 0.05, 'sine');
    tone(810, t + 0.03, 0.08, 0.022, 'sine');
  }
  function sfxCard() {
    var a = audioCtx(); if (!a) return; resumeAudio();
    var t = a.currentTime;
    tone(587, t, 0.42, 0.045, 'sine');
    tone(880, t + 0.07, 0.45, 0.028, 'sine');
  }
  function sfxSpin(durSec) {
    var a = audioCtx(); if (!a) return; resumeAudio();
    var t = a.currentTime + 0.02, dt = 0.055, end = a.currentTime + durSec;
    while (t < end) {
      tone(1150, t, 0.045, 0.018, 'triangle');
      dt *= 1.155;
      t += dt;
    }
  }
  function sfxStop() {
    var a = audioCtx(); if (!a) return; resumeAudio();
    var t = a.currentTime;
    tone(784, t, 0.30, 0.05, 'sine');
    tone(1175, t + 0.05, 0.32, 0.025, 'sine');
  }

  /* ---------- عجلة الفوائد ---------- */
  var WHEEL_N = 12;
  var wheelNums = [];
  var wheelRot = 0;
  var spinning = false;

  function poolSize() { return (sourceBook !== null && meta) ? meta.books[sourceBook].count : total; }

  function pickWheelNumbers() {
    if (!meta) return;
    var n = poolSize();
    var count = Math.min(WHEEL_N, n);
    var out = [], seen = {};
    while (out.length < count) {
      var v = 1 + Math.floor(Math.random() * n);
      if (seen[v]) continue;
      seen[v] = 1; out.push(v);
    }
    wheelNums = out;
    drawWheel();
  }

  function wheelSegments(ctx, R, r, S, withNums) {
    var seg = Math.PI * 2 / WHEEL_N;
    for (var i = 0; i < WHEEL_N; i++) {
      var a0 = i * seg - Math.PI / 2 - seg / 2;
      ctx.beginPath(); ctx.moveTo(R, R); ctx.arc(R, R, r, a0, a0 + seg); ctx.closePath();
      ctx.fillStyle = COLORS[i % COLORS.length]; ctx.fill();
      ctx.strokeStyle = 'rgba(255,252,244,.9)'; ctx.lineWidth = Math.max(2, S * 0.005); ctx.stroke();
    }
    if (!withNums) return;
    for (var j = 0; j < WHEEL_N; j++) {
      var mid = j * seg;
      ctx.save();
      ctx.translate(R, R);
      ctx.rotate(mid);
      ctx.translate(0, -r * 0.70);
      ctx.rotate(-mid);
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillStyle = '#FFFCF4';
      ctx.font = '800 ' + Math.round(S * 0.072) + 'px Almarai, Tajawal, sans-serif';
      ctx.fillText(ar(wheelNums[j] || 1), 0, 0);
      ctx.restore();
    }
  }

  function drawWheel() {
    var cv = wheelCv, ctx = cv.getContext('2d');
    var S = cv.width, R = S / 2, r = R - 10;
    ctx.clearRect(0, 0, S, S);
    wheelSegments(ctx, R, r, S, true);
    ctx.beginPath(); ctx.arc(R, R, R * 0.235, 0, Math.PI * 2);
    ctx.fillStyle = '#FFFCF4'; ctx.fill();
    ctx.strokeStyle = '#C49A52'; ctx.lineWidth = 5; ctx.stroke();
    ctx.fillStyle = '#0B3A6C';
    ctx.font = '400 ' + Math.round(S * 0.06) + 'px Lalezar, Tajawal, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('دقيقتين', R, R);
  }

  function drawThumb() {
    var cv = wheelThumb, ctx = cv.getContext('2d');
    var S = cv.width, R = S / 2, r = R - 4;
    ctx.clearRect(0, 0, S, S);
    wheelSegments(ctx, R, r, S, false);
    ctx.beginPath(); ctx.arc(R, R, R * 0.26, 0, Math.PI * 2);
    ctx.fillStyle = '#FFFCF4'; ctx.fill();
  }

  function showStart() {
    if (!meta) return;
    // الصفحة تظهر وراء الافتتاحية كخلفية ضبابية، ومش بتتفتح للاختيار غير من «اختر رقمًا بنفسك»
    if (pageEl) pageEl.hidden = false;
    if (landingTop) landingTop.hidden = false;
    if (frameEl) frameEl.hidden = false;
    choicesEl.hidden = false;
    wheelScreen.hidden = true;
    startEl.hidden = false;
    document.body.classList.add('lock');
    drawThumb();
    // نقيس ونظبط المقاسات والافتتاحية مخفية، وبعدين نعرضها مرة واحدة كاملة
    startEl.style.visibility = 'hidden';
    try { fitLanding(); } finally { startEl.style.visibility = ''; }
  }

  /* الافتتاحية تفضل في شاشة واحدة: لو المحتوى أطول من المتاح بنصغّر المقاسات شوية بالتدريج */
  /* الرئيسية بقت بسكرول طبيعي (كارت فوق وأزرار تحت)، فمفيش تصغير تلقائي للمقاسات */
  function fitLanding() {
    var L = document.querySelector('.start-panel.landing');
    if (L) L.style.setProperty('--ls', '1');
  }

  function hideStart() {
    startEl.hidden = true;
    if (stage.hidden) document.body.classList.remove('lock');
  }

  function openWheel() {
    try { if (typeof installHide === 'function') installHide(); } catch (e) {}
    if (landingTop) landingTop.hidden = true;
    choicesEl.hidden = true;
    wheelScreen.hidden = false;
    pickWheelNumbers();
    setTimeout(spinWheel, 420);
  }

  function spinWheel() {
    if (spinning || !wheelNums.length) return;
    spinning = true;
    spinBtn.disabled = true;
    spinBtn.textContent = 'العجلة تدور…';
    sfxSpin(4.2);
    var k = Math.floor(Math.random() * WHEEL_N);
    var per = 360 / WHEEL_N;
    var base = Math.ceil(wheelRot / 360) * 360;
    var target = base + 360 * (4 + Math.floor(Math.random() * 2)) + ((360 - k * per) % 360 + 360) % 360;
    wheelRot = target;
    wheelCv.style.transform = 'rotate(' + target + 'deg)';
    setTimeout(function () {
      spinning = false;
      spinBtn.disabled = false;
      spinBtn.textContent = 'أدِر العجلة';
      var pos = wheelNums[k];
      startEl.setAttribute('data-landed', String(pos));
      if (!wheelScreen.hidden) sfxStop();
      setTimeout(function () {
        /* لو المستخدم خرج من شاشة العجلة قبل ما توقف، ما نفتحش بطاقة من وراه */
        if (wheelScreen.hidden) return;
        openPos(pos, null);
        /* إخفاء الافتتاحية مربوط بإن البطاقة فعلًا مفتوحة — وإلا لو رجع للرئيسية
           في نفس اللحظة، الافتتاحية كانت بتختفي ويقعد على الشبكة لوحدها */
        setTimeout(function () { if (!stage.hidden) hideStart(); }, 320);
      }, 900);
    }, 4400);
  }

  /* ---------- خطوة اختيار كتاب الفأل: الفائدة تُسحب من كتاب واحد فقط ---------- */
  var sourceBook = null;
  var srcBookEl = document.getElementById('srcBook');
  var srcBookList = document.getElementById('srcBookList');
  var srcBookCancel = document.getElementById('srcBookCancel');
  var srcBookBack = document.getElementById('srcBookBack');
  var afterSource = null;

  function closeSrcBook() {
    if (!srcBookEl) return;
    srcBookEl.hidden = true;
    if (stage.hidden && sheet.hidden) document.body.classList.remove('lock');
  }
  function openSourcePicker(after) {
    if (!srcBookEl || !meta) return;
    afterSource = typeof after === 'function' ? after : null;
    var html = '';
    for (var i = 0; i < selected.length; i++) {
      var b = meta.books[selected[i]];
      if (!b) continue;
      html += '<button type="button" class="bk src-pick" data-book="' + selected[i] + '" style="--bk:' + (b.c || '#1E5B3A') + '">' +
        '<span class="bk-box" aria-hidden="true"></span>' +
        '<span class="bk-text"><span class="bk-title">' + esc(b.title) + '</span>' +
        '<span class="bk-meta">' + ar(b.count) + ' فائدة</span></span></button>';
    }
    srcBookList.innerHTML = html;
    srcBookEl.hidden = false;
    document.body.classList.add('lock');
  }
  if (srcBookList) srcBookList.addEventListener('click', function (e) {
    var b = e.target && e.target.closest ? e.target.closest('.src-pick') : null;
    if (!b) return;
    var idx = parseInt(b.getAttribute('data-book'), 10);
    if (isNaN(idx)) return;
    sfxTap();
    sourceBook = idx;
    total = meta.books[idx].count;
    closeSrcBook();
    var next = afterSource; afterSource = null;
    if (next) next();
  });
  if (srcBookCancel) srcBookCancel.addEventListener('click', function () { sfxTap(); closeSrcBook(); });
  if (srcBookBack) srcBookBack.addEventListener('click', function () { closeSrcBook(); });

  /* «أدِر العجلة» و«اختر رقم» بيمشوا على الكتب المحفوظة في «اختر الكتب»،
     من غير ما يختار كل مرة. الأرقام تبدأ من ١ جوّه المجموعة المختارة. */
  optWheel.addEventListener('click', function () {
    sfxTap(); navPush();
    sourceBook = null;
    openWheel();
  });
  optGrid.addEventListener('click', function () {
    sfxTap();
    navPush();
    sourceBook = null;
    if (pageEl) pageEl.hidden = false;
    hideStart();
    try { window.scrollTo(0, 0); } catch (e) {}
  });
  /* أزرار الشاشة الرئيسية: مستمِع واحد على الصفحة كلها (event delegation)،
     فيشتغل الزر حتى لو اتغيّر ترتيب العناصر أو اتبدّل جزء من الماركب.
     «اختر الكتب» و«تخصيص» بيفتحوا نفس الورقة، والأخيرة على وضع الاستوديو. */
  document.addEventListener('click', function (e) {
    var t = e.target;
    if (!t || !t.closest) return;
    if (t.closest('#optBooks')) { sfxTap(); openSheet('home'); return; }
    if (t.closest('#studioCustom')) { sfxTap(); openSheet('studio'); return; }
    if (t.closest('#optStudio')) { sfxTap(); navPush(); openStudio(); return; }
  });
  /* ---------- الوضع المظلم ---------- */
  var themeBtn = document.getElementById('themeBtn');
  function themeIsDark() { return document.documentElement.classList.contains('dark'); }
  function setTheme(dark, remember) {
    document.documentElement.classList.toggle('dark', !!dark);
    if (themeBtn) themeBtn.setAttribute('aria-label', dark ? 'التبديل إلى الوضع الفاتح' : 'التبديل إلى الوضع المظلم');
    if (remember) { try { localStorage.setItem('dq-theme', dark ? 'dark' : 'light'); } catch (e) {} }
  }
  if (themeBtn) {
    setTheme(themeIsDark(), false);
    themeBtn.addEventListener('click', function () { sfxTap(); setTheme(!themeIsDark(), true); });
  }

  /* ---------- بانر تثبيت التطبيق (٣ مرات كحد أقصى) ---------- */
  var installBar = document.getElementById('installBar');
  var installNow = document.getElementById('installNow');
  var installLater = document.getElementById('installLater');
  var installClose = document.getElementById('installClose');
  var installPrompt = null, installShown = false;

  function installCount() { try { return parseInt(localStorage.getItem('dq-install-shows') || '0', 10) || 0; } catch (e) { return 3; } }
  function installBump() { try { localStorage.setItem('dq-install-shows', String(installCount() + 1)); } catch (e) {} }
  function installHide() { if (installBar) installBar.hidden = true; }
  function isStandalone() {
    return (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || window.navigator.standalone === true;
  }
  function isIOS() { return /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1); }
  function maybeShowInstall() {
    if (!installBar || installShown) return;
    if (isStandalone()) return;
    if (installCount() >= 3) return;
    if (!installPrompt && !isIOS()) return;
    /* البانر ما يظهرش فوق شاشة تانية (استوديو/عارض/شيت): لو إحنا مش في الرئيسية بنستنى */
    if (!installHomeReady()) { if (installWait++ < 40) setTimeout(maybeShowInstall, 2500); return; }
    installShown = true;
    setTimeout(function () {
      if (!installHomeReady()) { installShown = false; return; }
      installBump();
      installBar.hidden = false;
    }, 1400);
  }
  var installWait = 0;
  function installHomeReady() {
    if (!startEl || startEl.hidden) return false;
    if (wheelScreen && !wheelScreen.hidden) return false;
    for (var i = 0; i < LOCK_IDS.length; i++) {
      if (LOCK_IDS[i] === 'start') continue;
      var el = document.getElementById(LOCK_IDS[i]);
      if (el && !el.hidden) return false;
    }
    return true;
  }
  window.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault(); installPrompt = e; maybeShowInstall();
  });
  window.addEventListener('appinstalled', function () {
    installHide();
    try { localStorage.setItem('dq-install-shows', '3'); } catch (e) {}
  });
  if (installNow) installNow.addEventListener('click', function () {
    sfxTap();
    if (installPrompt) { installPrompt.prompt(); if (installPrompt.userChoice) installPrompt.userChoice.then(function () { installPrompt = null; installHide(); }); return; }
    var note = document.getElementById('ilmNote');
    if (note) { note.hidden = false; }
    installHide();
  });
  if (installLater) installLater.addEventListener('click', function () { sfxTap(); installHide(); });
  if (installClose) installClose.addEventListener('click', function () { sfxTap(); installHide(); });
  setTimeout(maybeShowInstall, 2200);


  /* ---------- شاشة «اختر حرفًا»: بطاقة يبدأ جوابها بالحرف المختار ---------- */
  var LETTERS = ['أ','ا','ب','ت','ث','ج','ح','خ','د','ذ','ر','ز','س','ش','ص','ض','ط','ظ','ع','غ','ف','ق','ك','ل','م','ن','هـ','و','ي'];
  var lettersEl = $('lettersScreen'), lettersGrid = $('lettersGrid'), letterNote = $('letterNote');
  var topActionsEl = document.querySelector('.top-actions');
  var lettersBusy = false;
  var lastLetterId = -1;

  function buildLetters() {
    if (!lettersGrid || lettersGrid.childElementCount) return;
    var html = '';
    for (var i = 0; i < LETTERS.length; i++) {
      html += '<button type="button" class="lt" data-l="' + LETTERS[i] + '">' + LETTERS[i] + '</button>';
    }
    lettersGrid.innerHTML = html;
  }

  /* عناصر الرئيسية العائمة (شريط التوقيت/الكارت/الصف الاجتماعي) كانت بتغطي شاشة الحروف
     وتمنع اللمس — بنخفيها كلها طول ما إحنا في شاشة الحروف. */
  function homeChrome(hide) {
    var sel = ['.ilm-timer-row', '.ilm-card', '.social-row', '.ilm-install-row'];
    for (var i = 0; i < sel.length; i++) {
      var el = document.querySelector(sel[i]);
      if (el) el.style.display = hide ? 'none' : '';
    }
  }

  function openLetters() {
    try { if (typeof installHide === 'function') installHide(); } catch (e) {}
    buildLetters();
    lettersBusy = false;
    if (letterNote) letterNote.hidden = true;
    if (topActionsEl) topActionsEl.hidden = true;
    if (landingTop) landingTop.hidden = true;
    choicesEl.hidden = true;
    wheelScreen.hidden = true;
    homeChrome(true);
    document.body.classList.add('letters-open');
    if (lettersEl) lettersEl.hidden = false;
  }

  function closeLetters() {
    lettersBusy = false;
    if (lettersEl) lettersEl.hidden = true;
    if (topActionsEl) topActionsEl.hidden = false;
    homeChrome(false);
    document.body.classList.remove('letters-open');
  }

  function fetchLetterCard(letter) {
    var q = '?letter=' + encodeURIComponent(letter) + '&not=' + lastLetterId + '&sid=' + encodeURIComponent(sid) + '&books=' + booksParam();
    return fetch('/api/deal' + q, { cache: 'no-store' }).then(function (r) { return r.json(); });
  }

  /* البطاقة كانت بتفتح *وراء* شاشة الحروف فمتبانش — بنخفي الشاشة وقتها ونرجّعها لما البطاقة تقفل. */
  var letterCardOpen = false;
  if (stage && typeof MutationObserver !== 'undefined') {
    new MutationObserver(function () {
      if (stage.hidden && letterCardOpen) {
        letterCardOpen = false;
        if (lettersEl) lettersEl.hidden = false;
      }
    }).observe(stage, { attributes: true, attributeFilter: ['hidden'] });
  }

  /* البطاقة تفتح فوق شاشة الحروف، فالرجوع منها يرجّع للاختيار */
  function showLetterCard(d) {
    if (d && typeof d.id === 'number') lastLetterId = d.id;
    var token = ++openToken;
    lastPos = 0;
    letterCardOpen = true;
    /* البطاقة كانت بتترسم جوه حاوية الصفحة فمتغطيش الشاشة — بننقلها لجسم الصفحة نفسه. */
    if (stage && stage.parentElement !== document.body) document.body.appendChild(stage);
    clearTimeout(stageHideT);
    stage.hidden = false;
    actions.hidden = true;
    card.className = 'card skeleton';
    card.innerHTML = '<div class="skel-inner"><span class="skel-ring"></span></div>';
    document.body.classList.add('lock');
    requestAnimationFrame(function () {
      stage.classList.add('on');
      try { closeBtn.focus({ preventScroll: true }); } catch (e) {}
    });
    cardFonts(d.text).then(function () {
      if (token !== openToken) return;
      current = d;
      try { renderCard(d); } catch (err) { renderCardError('تعذّر عرض هذه البطاقة.'); }
    });
  }


  /* إغلاق بطاقة الحرف: نرجّع لشاشة الحروف، من غير أي تنقّل في شاشات الموقع. */
  function closeLetterCard(e) {
    if (!letterCardOpen) return;
    if (e) { e.preventDefault(); e.stopImmediatePropagation(); }
    letterCardOpen = false;
    if (stage) { stage.classList.remove('on'); stage.hidden = true; }
    if (document.body.classList.contains('lock')) document.body.classList.remove('lock');
    if (lettersEl) lettersEl.hidden = false;
    homeChrome(true);
    try { window.scrollTo(0, 0); } catch (err) {}
  }
  if (closeBtn) closeBtn.addEventListener('click', closeLetterCard, true);
  var backEl = stage ? stage.querySelector('.stage-back') : null;
  if (backEl) backEl.addEventListener('click', closeLetterCard, true);

  function pickLetter(letter, btn) {
    if (lettersBusy) return;
    lettersBusy = true;
    if (letterNote) letterNote.hidden = true;
    if (btn) btn.classList.add('busy');
    withTimeout(fetchLetterCard(letter), REQ_TIMEOUT).then(function (res) {
      lettersBusy = false;
      if (btn) btn.classList.remove('busy');
      if (res && res.ok && typeof res.text === 'string' && res.text) { showLetterCard(res); return; }
      if (res && res.error === 'empty_letter') {
        if (letterNote) letterNote.hidden = false;
        return;
      }
      toast(res && res.error === 'busy' ? 'جميع البطاقات مشغولة الآن، حاول بعد قليل.' : 'تعذّر فتح البطاقة، حاول مرة أخرى.');
    }, function (err) {
      lettersBusy = false;
      if (btn) btn.classList.remove('busy');
      toast(err && err.name === 'timeout' ? 'الاتصال بطيء، حاول مرة أخرى.' : 'لا يوجد اتصال، حاول مرة أخرى.');
    });
  }

  /* ---------- فاصل تنشيطي: إكس-أو ٣×٣ وأربعة في خط ٦×٧ (لاعبان على نفس الجهاز) ---------- */
  var gamesEl = $('games'), gamesBoard = $('gamesBoard'), gamesStatus = $('gamesStatus');
  var gameXo = $('gameXo'), gameFour = $('gameFour'), gamesReset = $('gamesReset'), gamesBack = $('gamesBack');
  var G = { mode: 'xo', turn: 1, cells: [], over: null, cols: 3, need: 3 };

  function gamesSetup(mode) {
    G.mode = mode;
    G.turn = 1;
    G.over = null;
    G.cols = mode === 'xo' ? 3 : 7;
    G.need = mode === 'xo' ? 3 : 4;
    G.cells = [];
    var n = mode === 'xo' ? 9 : 42;
    for (var i = 0; i < n; i++) G.cells.push(0);
    if (gamesBoard) {
      gamesBoard.className = 'gboard ' + (mode === 'xo' ? 'g-xo' : 'g-four');
      gamesBoard.style.setProperty('--cols', String(G.cols));
    }
    if (gameXo) { gameXo.classList.toggle('on', mode === 'xo'); gameXo.setAttribute('aria-selected', mode === 'xo' ? 'true' : 'false'); }
    if (gameFour) { gameFour.classList.toggle('on', mode === 'four'); gameFour.setAttribute('aria-selected', mode === 'four' ? 'true' : 'false'); }
    renderGames();
  }

  function renderGames() {
    if (!gamesBoard) return;
    var html = '';
    for (var i = 0; i < G.cells.length; i++) {
      var v = G.cells[i];
      html += '<button type="button" class="gcell' + (v === 1 ? ' p1' : v === 2 ? ' p2' : '') + '" data-i="' + i + '"'
        + (v || G.over ? ' disabled' : '') + '>' + (v === 1 ? '✕' : v === 2 ? '◯' : '') + '</button>';
    }
    gamesBoard.innerHTML = html;
    if (gamesStatus) {
      gamesStatus.textContent = G.over === 'draw' ? 'تعادل' : G.over ? ('فاز ' + (G.over === 1 ? 'اللاعب الأول' : 'اللاعب الثاني')) : ('دور اللاعب ' + ar(G.turn));
      gamesStatus.className = 'games-status' + (G.over ? ' done' : '') + ' turn' + (G.over === 2 ? 2 : G.over === 1 ? 1 : G.turn);
    }
    /* لون الشاشة بيتغيّر مع دور اللاعب */
    var gEl = document.getElementById('games');
    if (gEl) {
      gEl.classList.toggle('turn1', !G.over && G.turn === 1);
      gEl.classList.toggle('turn2', !G.over && G.turn === 2);
      gEl.classList.toggle('won1', G.over === 1);
      gEl.classList.toggle('won2', G.over === 2);
      gEl.classList.toggle('draw', G.over === 'draw');
    }
    if (G.over === 'draw' && lastOver !== 'draw') sfxDraw();
    /* احتفال عند الفوز: كونفيتي بصري فقط (بدون موسيقى) + اسم الفايز */
    if (G.over && G.over !== 'draw') {
      if (lastOver !== G.over) celebrateWin();
    }
    lastOver = G.over;
  }

  var lastOver = null;

  /* صوت فوز: نغمة صاعدة قصيرة (مؤثر صوتي، مش موسيقى) — تتناسب مع «لا موسيقى» */
  function sfxWin() {
    var a = audioCtx(); if (!a) return; resumeAudio();
    var t = a.currentTime + 0.02;
    var notes = [523.25, 659.25, 783.99, 1046.5];
    for (var i = 0; i < notes.length; i++) {
      tone(notes[i], t + i * 0.095, 0.42, 0.075, 'triangle');
      tone(notes[i] * 2, t + i * 0.095, 0.30, 0.022, 'sine');
    }
    /* رشّة بريق خفيفة في النهاية */
    for (var j = 0; j < 5; j++) tone(1568 + j * 180, t + 0.42 + j * 0.045, 0.22, 0.014, 'sine');
  }


  /* صوت التعادل: نغمتان متساويتان هاديتان (مؤثر صوتي، مش موسيقى) */
  function sfxDraw() {
    var a = audioCtx(); if (!a) return; resumeAudio();
    var t = a.currentTime + 0.02;
    tone(523.25, t, 0.28, 0.05, 'sine');
    tone(523.25, t + 0.26, 0.34, 0.045, 'sine');
  }

  function celebrateWin() {
    var host = document.getElementById('games') || document.querySelector('#games .games-body');
    if (!host) return;
    var old = host.querySelector('.gcelebrate');
    if (old) old.parentNode.removeChild(old);
    var box = document.createElement('div');
    box.className = 'gcelebrate';
    box.setAttribute('aria-hidden', 'true');
    var colors = ['#C9A45C', '#1E5B3A', '#E4C77B', '#0B3B5A', '#F0DFB4', '#2E7D52', '#D4573B', '#6C4BA6'];
    var n = 90, html = '';
    for (var i = 0; i < n; i++) {
      var left = Math.round(Math.random() * 100);
      var delay = (Math.random() * 0.9).toFixed(2);
      var dur = (1.8 + Math.random() * 1.3).toFixed(2);
      var col = colors[i % colors.length];
      var w = 9 + Math.round(Math.random() * 9);
      var rot = Math.round(Math.random() * 360);
      var round = i % 5 === 0 ? 'border-radius:50%;' : '';
      html += '<i style="left:' + left + '%;background:' + col + ';width:' + w + 'px;height:' + (w + 5) + 'px;' + round
        + 'animation-delay:' + delay + 's;animation-duration:' + dur + 's;transform:rotate(' + rot + 'deg)"></i>';
    }
    box.innerHTML = html;
    host.appendChild(box);

    /* اسم الفايز في شريط بارز فوق اللوحة */
    var badge = document.createElement('div');
    badge.className = 'gwin-badge';
    badge.textContent = (gamesStatus ? gamesStatus.textContent : '') || '';
    host.appendChild(badge);
    setTimeout(function () { badge.classList.add('out'); }, 2100);

    sfxWin();
    setTimeout(function () {
      if (box.parentNode) box.parentNode.removeChild(box);
      if (badge.parentNode) badge.parentNode.removeChild(badge);
    }, 3400);
  }

  function gamesWin(at) {
    var v = G.cells[at], cols = G.cols, rows = Math.round(G.cells.length / cols);
    var r = Math.floor(at / cols), c = at % cols;
    var dirs = [[0, 1], [1, 0], [1, 1], [1, -1]];
    for (var d = 0; d < dirs.length; d++) {
      var dr = dirs[d][0], dc = dirs[d][1], count = 1, s, rr, cc;
      for (s = 1; s < G.need; s++) {
        rr = r + dr * s; cc = c + dc * s;
        if (rr < 0 || rr >= rows || cc < 0 || cc >= cols) break;
        if (G.cells[rr * cols + cc] === v) count++; else break;
      }
      for (s = 1; s < G.need; s++) {
        rr = r - dr * s; cc = c - dc * s;
        if (rr < 0 || rr >= rows || cc < 0 || cc >= cols) break;
        if (G.cells[rr * cols + cc] === v) count++; else break;
      }
      if (count >= G.need) return true;
    }
    return false;
  }

  function openGames() {
    try { if (typeof installHide === 'function') installHide(); } catch (e) {}
    if (!gamesEl) return;
    gamesEl.hidden = false;
    document.body.classList.add('lock');
    gamesSetup('xo');
  }
  function closeGames() {
    if (!gamesEl || gamesEl.hidden) return;
    gamesEl.hidden = true;
    if (stage.hidden && sheet.hidden && startEl.hidden && (!lettersEl || lettersEl.hidden)) document.body.classList.remove('lock');
  }

  if (gamesBoard) {
    gamesBoard.addEventListener('click', function (e) {
      var b = e.target && e.target.closest ? e.target.closest('.gcell') : null;
      if (!b || G.over) return;
      var i = Number(b.getAttribute('data-i'));
      if (G.cells[i]) return;
      G.cells[i] = G.turn;
      sfxTap();
      if (gamesWin(i)) G.over = G.turn;
      else if (G.cells.every(function (x) { return !!x; })) G.over = 'draw';
      else G.turn = G.turn === 1 ? 2 : 1;
      renderGames();
    });
  }
  if (gameXo) gameXo.addEventListener('click', function () { sfxTap(); gamesSetup('xo'); });
  if (gameFour) gameFour.addEventListener('click', function () { sfxTap(); gamesSetup('four'); });
  if (gamesReset) gamesReset.addEventListener('click', function () { sfxTap(); gamesSetup(G.mode); });
  if (gamesBack) gamesBack.addEventListener('click', function () { sfxTap(); navHome(); });

  var optLetter = $('optLetter');
  if (optLetter) optLetter.addEventListener('click', function () { sfxTap(); navPush(); openLetters(); });
  var optGames = $('optGames');
  if (optGames) optGames.addEventListener('click', function () { sfxTap(); navPush(); openGames(); });

  if (lettersGrid) {
    lettersGrid.addEventListener('click', function (e) {
      var b = e.target && e.target.closest ? e.target.closest('.lt') : null;
      if (!b) return;
      pickLetter(b.getAttribute('data-l'), b);
    });
  }
  if (lettersEl) {
    var lettersBackBtn = $('lettersBack');
    if (lettersBackBtn) lettersBackBtn.addEventListener('click', function () { sfxTap(); navHome(); });
    var letterAgainBtn = $('letterAgain');
    if (letterAgainBtn) letterAgainBtn.addEventListener('click', function () { if (letterNote) letterNote.hidden = true; });
  }

  if (homeBtn) homeBtn.addEventListener('click', function () { sfxTap(); navHome(); });
  function backToChoices() {
    sfxTap();
    wheelScreen.hidden = true;
    if (frameEl) frameEl.hidden = false;
    if (landingTop) landingTop.hidden = false;
    choicesEl.hidden = false;
  }
  backBtn.addEventListener('click', function () { sfxTap(); navHome(); });
  spinBtn.addEventListener('click', spinWheel);
  if (wheelBtn) wheelBtn.addEventListener('click', function () { sfxTap(); showStart(); });
  startBack.addEventListener('click', function () {
    // الضغط على الجانب ما بينقلش للشبكة: لو العجلة مفتوحة نرجع للرئيسية، وإلا نفضل في الرئيسية
    if (!wheelScreen.hidden) navHome();
  });

  /* ---------- مشاركة الموقع: نسخ الوصف والرابط ---------- */
  var SHARE_TITLE = 'المجالس العامرة — فائدة في دقيقتين';
  /* نص «شارك الموقع» كما أرسله حسام حرفيًا — بلا تعديل ولا إضافة */
  var SHARE_BODY = 'شاركنا لنحيي جذوة العلم في بيوتنا ومجالسنا، في وقت قصير، وأسلوب يسير، ولقاء نافع مثير.\n'
    + 'فائدة في دقيقتين مناسبة لـ:\n'
    + '\n'
    + '-الأهل والأبناء في البيوت\n'
    + '-الأصدقاء والجيران في اللقاءات\n'
    + '-الموظفين والزملاء في العمل\n'
    + '-الأصحاب والشباب في الطلعات\n'
    + '-المعلمين والمعلمات في المدارس\n'
    + '-المربين والمرشدين في الحلقات\n'
    + 'شارك بالنشر واحتسب عظيم الأجر';
  var SHARE_URL_LINE = ' https://daqiqatayn.pages.dev';
  var SHARE_TEXT = SHARE_BODY + '\n\n' + SHARE_URL_LINE;
  var shareSiteBtn = $('shareSiteBtn');

  function legacyCopy(t) {
    try {
      var ta = document.createElement('textarea');
      ta.value = t;
      ta.setAttribute('readonly', '');
      ta.style.cssText = 'position:fixed;top:0;left:-9999px;opacity:0';
      document.body.appendChild(ta);
      ta.select();
      ta.setSelectionRange(0, t.length);
      var ok = document.execCommand('copy');
      ta.remove();
      return ok;
    } catch (e) { return false; }
  }

  function copyText(t) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(t).then(function () { return true; }, function () { return legacyCopy(t); });
    }
    return Promise.resolve(legacyCopy(t));
  }


  /* لو النسخ فشل (متصفح بلا صلاحية حافظة) نعرض النص في صندوق قابل للتحديد */
  var shareFb = document.getElementById('shareFb');
  var shareFbText = document.getElementById('shareFbText');
  function showShareFallback(t) {
    if (!shareFb || !shareFbText) return false;
    shareFbText.value = t;
    shareFb.hidden = false;
    try { shareFbText.focus(); shareFbText.select(); } catch (e) {}
    return true;
  }
  (function () {
    var closeBtn2 = document.getElementById('shareFbClose');
    var back2 = document.getElementById('shareFbBack');
    function hide() { if (shareFb) shareFb.hidden = true; }
    if (closeBtn2) closeBtn2.addEventListener('click', hide);
    if (back2) back2.addEventListener('click', hide);
  })();

  /* النسخ هو الخطة البديلة: بيشتغل لما الجهاز ما يدعمش المشاركة الأصلية أو المشاركة تفشل */
  function copyAndConfirm() {
    copyText(SHARE_TEXT).then(function (ok) {
      if (ok) { toast('تم نسخ الوصف والرابط، ألصقه في واتساب أو تليجرام', 3200); return; }
      if (!showShareFallback(SHARE_TEXT)) toast('تعذّر النسخ، حاول مرة أخرى', 3200);
    });
  }

  if (shareSiteBtn) {
    shareSiteBtn.addEventListener('click', function () {
      // الأولوية لقائمة المشاركة الأصلية في الجهاز (واتساب/تليجرام/رسائل…)
      var data = { title: SHARE_TITLE, text: SHARE_BODY, url: SITE };
      var canShare = false;
      try {
        canShare = !!(navigator.share && (!navigator.canShare || navigator.canShare(data)));
      } catch (e) { canShare = false; }
      if (!canShare) { copyAndConfirm(); return; }
      navigator.share(data).then(function () {
        // الجهاز فتح قائمته والمستخدم اختار — مفيش رسالة زيادة
      }, function (err) {
        // لو المستخدم قفل القائمة بنفسه مش خطأ، وما ننسخشش من وراه
        if (err && err.name === 'AbortError') return;
        copyAndConfirm();
      });
    });
  }

  /* ---------- الاستوديو: كل البطاقات كصور جاهزة ----------
     البطاقة هنا هي نفس صورة المشاركة/الحفظ (نفس دالة الرسم)، فما فيش فرق بين
     اللي تشوفه في الاستوديو واللي تحفظه. المصغّرات تُرسم عند الحاجة فقط (نصف المقاس)،
     والصورة الكاملة (1080×1350) تُرسم للبطاقة المفتوحة عند المشاركة أو الحفظ. */
  var THUMB_W = 360;            // عرض المصغّر (يكفي لعرض ~١٢٠ بكسل بأعلى كثافة شاشة)
  var THUMB_BLANK = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
  var THUMB_MAX_LIVE = 100;     // أقصى عدد صور محفوظة في الذاكرة في وقت واحد
  var studioData = null;        // [[رقم البطاقة، النص، المصدر], …]
  var studioKey = '';           // الكتب المختارة وقت التحميل
  var studioIO = null;
  var studioThumbTok = 0;
  var studioViewIndex = 0;
  var studioViewBlob = null;
  var studioViewToken = 0;

  function booksParam() {
    return selected.length >= (meta ? meta.books.length : 0) ? 'all' : selected.join(',');
  }
  /* «كل البطاقات» عدادها على الكتب المخصصة لها بس */
  function studioBooksParam() {
    return studioSel.length >= (meta ? meta.books.length : 0) ? 'all' : studioSel.join(',');
  }

  function openStudio() {
    try { if (typeof installHide === 'function') installHide(); } catch (e) {}
    if (!meta) return;
    studioEl.hidden = false;
    document.body.classList.add('lock');
    setTimeout(fillStudioFacesNear, 60);
    if (studioKey === studioBooksParam() && studioData) { updateStudioCount(); fillStudioFacesNear(); return; }
    loadStudio();
  }

  function loadStudio() {
    /* بطاقات الاستوديو = الكتب المختارة من زرار «تخصيص» بس */
    var key = studioBooksParam();
    studioKey = key;
    studioData = null;
    thumbQueue = [];
    if (studioIO) { studioIO.disconnect(); studioIO = null; }
    studioScroll.innerHTML = '<div class="studio-msg">جارٍ تجهيز البطاقات…</div>';
    studioCount.textContent = '—';
    fetch('/api/cards?books=' + encodeURIComponent(key), { cache: 'no-store' })
      .then(function (r) { return r.json(); })
      .then(function (res) {
        if (studioKey !== key) return;                 // اتغيّر التخصيص في الأثناء
        if (!res || !res.ok || !res.cards || !res.cards.length) throw new Error('empty');
        studioData = res.cards;
        return ensureFonts().then(buildStudio);
      })
      .catch(function () {
        if (studioKey !== key) return;
        studioScroll.innerHTML = '<div class="studio-msg"><p>تعذّر تجهيز البطاقات.</p>' +
          '<button type="button" class="btn btn-go" id="studioRetry">أعد المحاولة</button></div>';
        var rb = document.getElementById('studioRetry');
        if (rb) rb.addEventListener('click', function () { loadStudio(); });
      });
  }

  function studioCard(i) {
    var c = (studioData && studioData[i]) || [];
    return { id: c[0], text: c[1] || '', src: c[2] || '' };
  }

  function makeStudioItem(i) {
    var c0 = studioData[i] || [];
    var txt0 = String(c0[1] || '');
    var kind0 = cardKind(txt0, '');
    var fig = document.createElement('figure');
    fig.className = 'studio-item' + (kind0 ? ' kind-' + kind0 : '');
    fig.setAttribute('data-i', i);
    fig.setAttribute('tabindex', '0');
    fig.setAttribute('role', 'button');
    fig.setAttribute('aria-label', 'افتح البطاقة رقم ' + ar(i + 1));
    /* تقدير الارتفاع من طول النص عشان الكارت ما يقفزش لما النص يتحمّل */
    var est = 52 + Math.ceil(txt0.replace(/\s+/g, ' ').length / 21) * 18.6;
    fig.style.minHeight = Math.max(120, Math.min(760, Math.round(est))) + 'px';
    var face = document.createElement('div');
    face.className = 'studio-face';
    var head = document.createElement('div');
    head.className = 'studio-head';
    var no = document.createElement('span');
    no.className = 'studio-no';
    no.textContent = ar(i + 1);
    var pen = document.createElement('button');
    pen.type = 'button';
    pen.className = 'studio-pen';
    pen.setAttribute('data-pen', String(i));
    pen.setAttribute('aria-label', 'تخصيص البطاقة رقم ' + ar(i + 1));
    pen.innerHTML = '&#9998;';
    head.appendChild(no);
    head.appendChild(pen);
    fig.appendChild(head);
    fig.appendChild(face);
    return fig;
  }

  /* البناء على دفعات: ١١١٩٧ بطاقة مرة واحدة كانت بتجمّد الشاشة (~٧٧٠ مللي).
     الدفعات بتطلع نفس الـDOM بالحرف، لكن الصفحة تفضل مستجيبة وبتستقبل اللمس. */
  var studioBuildTok = 0;
  function buildStudio() {
    var tok = ++studioBuildTok;
    stopFillRest();
    studioScroll.innerHTML = '';
    studioScroll.scrollTop = 0;
    var i = 0, BATCH = 240, first = true;
    function step() {
      if (tok !== studioBuildTok) return;
      var frag = document.createDocumentFragment();
      var end = Math.min(studioData.length, i + BATCH);
      for (; i < end; i++) frag.appendChild(makeStudioItem(i));
      studioScroll.appendChild(frag);
      if (first) { first = false; fillStudioFacesNear(); updateStudioCount(); }
      if (i < studioData.length) setTimeout(step, 0);
      else { fillStudioFacesNear(); updateStudioCount(); }
    }
    step();
  }

  /* المصغّرات بتترسم بـ toDataURL مباشرة (متزامن، ما بيرجعش رد ضايع) وبطابور هادي
     عشان ما يتجمّدش السكرول. المشكلة القديمة: عشرات الرسمات بـ toBlob مرة واحدة
     كانت ردودها بتضيع على بعض الموبايلات فتظهر مربعات صورة مكسورة. */
  var thumbQueue = [], thumbVisible = [], thumbLive = [], thumbDrainT = 0;

  function paintThumb(im) {
    if (!im || !studioData || !im.isConnected) return;
    if (im.dataset.state === 'done' || im.dataset.state === 'queued') return;
    im.dataset.state = 'queued';
    thumbQueue.push(im);
    if (!thumbDrainT) thumbDrainT = setTimeout(drainThumbs, 16);
  }

  function drainThumbs() {
    thumbDrainT = 0;
    var n = 0;
    while (thumbQueue.length && n < 3) {
      var im = thumbQueue.shift();
      n++;
      if (!im || !im.isConnected) continue;
      if (im.dataset.state === 'done') continue;
      renderThumb(im);
    }
    if (thumbQueue.length) thumbDrainT = setTimeout(drainThumbs, 16);
  }

  function renderThumb(im) {
    var idx = +im.getAttribute('data-i');
    im.dataset.state = 'work';
    var cv = document.createElement('canvas');
    var H = 0;
    try { H = paintCard(cv, studioCard(idx), THUMB_W); }
    catch (e) { im.dataset.state = ''; return; }
    var url = null;
    try { url = cv.toDataURL('image/jpeg', 0.82); } catch (e) { url = null; }
    if (!url) { im.dataset.state = ''; retryThumb(im, 1500); return; }
    setThumbUrl(im, url, H);
  }

  function retryThumb(im, ms) {
    setTimeout(function () {
      if (im && im.isConnected && im.dataset.state !== 'done') paintThumb(im);
    }, ms || 900);
  }

  function setThumbUrl(im, url, H) {
    if (im.dataset.url && im.dataset.url.indexOf('blob:') === 0) {
      try { URL.revokeObjectURL(im.dataset.url); } catch (e) {}
    }
    im.src = url;
    im.dataset.url = url;
    im.dataset.state = 'done';
    var fig = im.parentNode;
    if (fig) {
      fig.classList.add('done');
      if (H) fig.style.aspectRatio = THUMB_W + ' / ' + H;   // البطاقة الطويلة تاخد ارتفاعها
    }
    thumbLive.push(im);
    evictThumbs();
  }

  /* تحرير صورة بعيدة عن الشاشة: بنحط صورة شفافة بدل ما نشيل src،
     لأن شيل src بيعرض أيقونة صورة مكسورة. */
  function releaseThumb(im) {
    if (!im) return;
    if (im.dataset.url && im.dataset.url.indexOf('blob:') === 0) {
      try { URL.revokeObjectURL(im.dataset.url); } catch (e) {}
    }
    delete im.dataset.url;
    im.dataset.state = '';
    im.dataset.tok = '';
    im.src = THUMB_BLANK;
    var fig = im.parentNode;
    if (fig) { fig.classList.remove('done'); fig.style.aspectRatio = ''; }
  }

  function evictThumbs() {
    thumbLive = thumbLive.filter(function (x) { return x && x.isConnected; });
    var i = 0;
    while (thumbLive.length > THUMB_MAX_LIVE && i < thumbLive.length) {
      var im = thumbLive[i];
      if (thumbVisible.indexOf(im) >= 0) { i++; continue; }
      thumbLive.splice(i, 1);
      releaseThumb(im);
    }
  }

  /* كروت «كل البطاقات» نص حقيقي (DOM) بيتحط لما الكارت يبان — مقروء وسريع */
  function fillStudioFace(fig) {
    if (!fig || fig.dataset.filled === '1') return;
    var face = fig.querySelector('.studio-face');
    if (!face) return;
    var idx = +fig.getAttribute('data-i');
    var c = (studioData && studioData[idx]) || [];
    var full = String(c[1] || '');
    var sp = splitTitle(full);
    face.textContent = '';
    if (sp.title) {
      var t = document.createElement('b');
      t.className = 'sf-t';
      t.textContent = sp.title;
      face.appendChild(t);
    }
    var segs = qaSegments(sp.body || full);
    segs.forEach(function (sg) {
      var el = document.createElement('span');
      el.className = sg.k === 'q' ? 'sf-q' : (sg.k === 'a' ? 'sf-a' : 'sf-b');
      el.textContent = sg.t;
      face.appendChild(el);
    });
    fig.dataset.filled = '1';
  }

  /* يملأ الكروت الظاهرة (واللي قريبة) نص حقيقي — من غير صور ولا رسم كانفس.
     قبل كده كان بيقرأ offsetTop لكل ١١١٩٧ بطاقة في كل نداء (~١.٥ ثانية تجميد عند كل فتحة
     للاستوديو). دلوقتي: بحث ثنائي على أول بطاقة في الشاشة + تعبئة النافذة القريبة،
     والباقي بيتعبّى في الخلفية على دفعات هادية — نفس النتيجة النهائية بالحرف. */
  function fillStudioFacesNear() {
    if (!studioData) return;
    var items = studioScroll.querySelectorAll('.studio-item');
    if (!items.length) return;
    var rootTop = studioScroll.getBoundingClientRect().top;
    var lo = 0, hi = items.length - 1, first = 0;
    while (lo <= hi) {
      var mid = (lo + hi) >> 1;
      if (items[mid].getBoundingClientRect().bottom > rootTop) { first = mid; hi = mid - 1; }
      else { lo = mid + 1; }
    }
    var from = Math.max(0, first - 24), to = Math.min(items.length, first + 48);
    for (var i = from; i < to; i++) {
      if (items[i].dataset.filled !== '1') fillStudioFace(items[i]);
    }
    fillRestSoon();
  }

  var fillRestT = 0;
  function fillRestSoon() {
    if (fillRestT) return;
    fillRestT = setTimeout(function () {
      fillRestT = 0;
      if (!studioData || studioEl.hidden) return;
      var items = studioScroll.querySelectorAll('.studio-item');
      var n = 0;
      for (var i = 0; i < items.length; i++) {
        if (items[i].dataset.filled === '1') continue;
        fillStudioFace(items[i]);
        if (++n >= 120) { fillRestSoon(); return; }
      }
    }, 60);
  }
  function stopFillRest() { if (fillRestT) { clearTimeout(fillRestT); fillRestT = 0; } }
  var studioScrollT = 0;
  studioScroll.addEventListener('scroll', function () {
    if (studioScrollT) return;
    studioScrollT = setTimeout(function () { studioScrollT = 0; fillStudioFacesNear(); }, 80);
  }, { passive: true });

  /* بعد ما السكرول يهدى: أي مصغّر ظاهر ولسه بلا صورة يترسم فورًا */
  function sweepThumbs() {
    if (studioEl.hidden || !studioData) return;
    fillStudioFacesNear();
  }

  /* عدّاد «١٢ / ١٤٠٤»: أول بطاقة ظاهرة في الشاشة */
  function updateStudioCount() {
    if (!studioData) return;
    var items = studioScroll.querySelectorAll('.studio-item');
    if (!items.length) return;
    var rootTop = studioScroll.getBoundingClientRect().top;
    var lo = 0, hi = items.length - 1, best = 0;
    while (lo <= hi) {                            // بحث ثنائي على أول بطاقة تحت حدّ الشاشة
      var mid = (lo + hi) >> 1;
      if (items[mid].getBoundingClientRect().bottom > rootTop + 8) { best = mid; hi = mid - 1; }
      else { lo = mid + 1; }
    }
    studioCount.textContent = ar(best + 1) + ' / ' + ar(studioData.length);
  }

  var studioScrollRaf = 0, studioSweepT = 0;
  studioScroll.addEventListener('scroll', function () {
    if (studioScrollRaf) return;
    studioScrollRaf = requestAnimationFrame(function () {
      studioScrollRaf = 0;
      updateStudioCount();
    });
    clearTimeout(studioSweepT);
    studioSweepT = setTimeout(sweepThumbs, 450);
  }, { passive: true });
  document.addEventListener('visibilitychange', function () { if (!document.hidden) sweepThumbs(); });

  studioScroll.addEventListener('click', function (e) {
    var pen = e.target.closest('[data-pen]');
    if (pen && studioData) {
      e.preventDefault(); e.stopPropagation();
      studioViewIndex = +pen.getAttribute('data-pen');
      if (!studioView.hidden) closeStudioView(true);
      customizeStudioCard();
      return;
    }
    var fig = e.target.closest('.studio-item');
    if (!fig || !studioData) return;
    sfxTap();
    openStudioView(+fig.getAttribute('data-i'));
  });
  studioScroll.addEventListener('keydown', function (e) {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    var fig = e.target.closest('.studio-item');
    if (!fig || !studioData) return;
    e.preventDefault();
    openStudioView(+fig.getAttribute('data-i'));
  });

  function closeStudio(instant) {
    if (studioEl.hidden) return;
    stopFillRest();
    closeStudioView(true);
    studioEl.hidden = true;
    if (studioIO) { studioIO.disconnect(); studioIO = null; }
    if (stage.hidden && sheet.hidden && startEl.hidden) document.body.classList.remove('lock');
  }

  /* ---------- عارض بطاقة من الاستوديو: مشاركة وحفظ ---------- */
  function openStudioView(i, noPush) {
    if (!studioData || !studioData.length) return;
    if (i < 0 || i >= studioData.length) return;
    if (studioView.hidden && !noPush) navPush();
    studioViewIndex = i;
    studioView.hidden = false;
    document.body.classList.add('lock');
    studioPrev.disabled = i === 0;
    studioNext.disabled = i === studioData.length - 1;
    renderStudioView();
  }

  function renderStudioView() {
    var tok = ++studioViewToken;
    var d = studioCard(studioViewIndex);
    studioViewNo.textContent = ar(studioViewIndex + 1) + ' من ' + ar(studioData.length);
    var cv = document.createElement('canvas');
    try { paintCard(cv, d, CARD_W); } catch (e) { return; }
    /* الصورة بتتحط فورًا (dataURL) قبل أي انتظار، فمفيش إطار فاضي أو صورة قديمة */
    try { studioViewImg.src = cv.toDataURL('image/png'); } catch (e) {}
    cv.toBlob(function (blob) {
      if (tok !== studioViewToken || !blob) return;
      studioViewBlob = blob;
      var url = URL.createObjectURL(blob);
      if (studioViewImg.dataset.url) {
        try { URL.revokeObjectURL(studioViewImg.dataset.url); } catch (e) {}
      }
      studioViewImg.dataset.url = url;
      studioViewImg.src = url;
    }, 'image/png');
  }

  function closeStudioView(instant) {
    if (studioView.hidden) return;
    studioView.hidden = true;
    studioViewToken++;
    studioViewBlob = null;
    if (studioViewImg.dataset.url) {
      try { URL.revokeObjectURL(studioViewImg.dataset.url); } catch (e) {}
      delete studioViewImg.dataset.url;
    }
    studioViewImg.removeAttribute('src');
    if (studioEl.hidden && stage.hidden && sheet.hidden && startEl.hidden) document.body.classList.remove('lock');
  }

  function studioStep(delta) {
    var next = studioViewIndex + delta;
    if (!studioData || next < 0 || next >= studioData.length) return;
    studioViewIndex = next;
    studioPrev.disabled = next === 0;
    studioNext.disabled = next === studioData.length - 1;
    renderStudioView();
  }

  if (studioPrev) studioPrev.addEventListener('click', function () { sfxTap(); studioStep(-1); });
  if (studioNext) studioNext.addEventListener('click', function () { sfxTap(); studioStep(1); });
  if (studioViewClose) studioViewClose.addEventListener('click', function () { closeStudioView(); });
  if (studioViewBack) studioViewBack.addEventListener('click', function () { closeStudioView(); });
  if (studioBackBtn) studioBackBtn.addEventListener('click', function () { sfxTap(); navHome(); });
  if (studioSaveBtn) studioSaveBtn.addEventListener('click', function () {
    if (!studioViewBlob) return;
    var d = studioCard(studioViewIndex);
    download(studioViewBlob, 'daqiqatayn-' + (d.id !== undefined ? d.id + 1 : studioViewIndex + 1) + '.png');
    toast('تم حفظ البطاقة على جهازك');
  });
  if (studioShareBtn) studioShareBtn.addEventListener('click', function () {
    if (!studioViewBlob) return;
    shareBlob(studioViewBlob, studioCard(studioViewIndex));
  });

  /* ---------- تجهيز الخطوط والصور قبل أول عرض ---------- */
  function whenReady() {
    var tasks = [];
    if (document.fonts && document.fonts.ready) tasks.push(document.fonts.ready.catch(function () {}));
    var imgs = [].slice.call(document.querySelectorAll('.landing-mark, .brand-logo'));
    imgs.forEach(function (im) {
      if (im.complete && im.naturalWidth) return;
      tasks.push(new Promise(function (res) {
        im.addEventListener('load', res);
        im.addEventListener('error', res);
      }));
    });
    var cap = new Promise(function (res) { setTimeout(res, 1200); });
    return Promise.race([Promise.all(tasks), cap]);
  }

  /* ---------- الإقلاع ---------- */
  var booting = false;

  function fetchMeta() {
    return withTimeout(fetch('/api/meta', { cache: 'no-store' }).then(function (r) {
      if (!r.ok) throw new Error('meta ' + r.status);
      return r.json();
    }), REQ_TIMEOUT);
  }

  /* فشل الإقلاع يعرض رسالة وإعادة محاولة، بدل شبكة فاضية بلا أي بطاقة */
  function showBootError() {
    if (pageEl) pageEl.hidden = false;
    if (startEl) startEl.hidden = true;
    document.body.classList.remove('lock');
    countEl.textContent = 'تعذّر التحميل';
    deck.innerHTML = '<div class="deck-error">' +
      '<p>تعذّر الاتصال بالموقع.</p>' +
      '<button type="button" class="btn btn-go" id="retryBtn">أعد المحاولة</button>' +
      '</div>';
    var rb = document.getElementById('retryBtn');
    if (rb) rb.addEventListener('click', function () { deck.innerHTML = ''; boot(); });
  }

  function boot() {
    if (booting) return;
    booting = true;
    fetchMeta().then(function (m) {
      if (!m || !m.total || !m.books || !m.books.length) throw new Error('meta shape');
      meta = m;
      selected = loadSel(SEL_KEY);          // المحفوظ على الجهاز، وأول زيارة = كل الكتب
      studioSel = loadSel(STUDIO_KEY);      // «كل البطاقات»: اختيار مستقل
      total = selectedTotal();
      countEl.textContent = ar(total) + ' فائدة';
      if (secLabel) { secLabel.textContent = selectionLabel(); secLabel.title = secLabel.textContent; }
      syncBooksDesc();
      renderBooks();
      buildDeck();
      whenReady().then(function () {
        booting = false;
        showStart();
        if (pendingSheet) { var m = pendingSheet; pendingSheet = null; openSheet(m); }
      });
    }).catch(function () {
      booting = false;
      showBootError();
    });
  }

  // مدخل تاريخ إضافي فوق تحميل الصفحة: أول رجوع يفضل في الرئيسية بدل ما يخرج من الموقع
  try { history.pushState({ dq: 0 }, ''); } catch (e) {}

  boot();

  /* ---------- تحديث فوري للنسخة الجديدة ----------
     نسخة جديدة من sw.js تاخد مكانها على طول (skipWaiting)،
     والصفحة تعيد تحميل نفسها مرة واحدة بعد ما تتسلّم عشان ما تفضلش
     نسخة قديمة من app.js شغالة مع صفحة جديدة. */
  var hadController = false;
  try { hadController = !!(navigator.serviceWorker && navigator.serviceWorker.controller); } catch (e) {}

  function swSkipWaiting(reg) {
    try { reg.update(); } catch (e) {}
    if (reg.waiting) { try { reg.waiting.postMessage({ type: 'SKIP_WAITING' }); } catch (e) {} }
    reg.addEventListener('updatefound', function () {
      var w = reg.installing;
      if (!w) return;
      w.addEventListener('statechange', function () {
        if (w.state === 'installed' && navigator.serviceWorker.controller) {
          try { w.postMessage({ type: 'SKIP_WAITING' }); } catch (e) {}
        }
      });
    });
  }

  if ('serviceWorker' in navigator) {
    try {
      navigator.serviceWorker.register('/sw.js').then(function (reg) {
        swSkipWaiting(reg);
        document.addEventListener('visibilitychange', function () {
          if (document.visibilityState === 'visible') { try { reg.update(); } catch (e) {} }
        });
      }).catch(function () {});
    } catch (e) {}

    try {
      navigator.serviceWorker.addEventListener('controllerchange', function () {
        if (!hadController) { hadController = true; return; }
        var last = 0;
        try { last = parseInt(sessionStorage.getItem('dq-sw-reload') || '0', 10) || 0; } catch (e) {}
        if (Date.now() - last < 20000) return;
        try { sessionStorage.setItem('dq-sw-reload', String(Date.now())); } catch (e) {}
        location.reload();
      });
    } catch (e) {}
  }

  /* علامة إن الملف ده اشتغل فعلًا: حارس التحديث في index.html بيعتمد عليها */
  window.__dqReady = true;
  try { sessionStorage.removeItem('dq-heal'); } catch (e) {}
})();
