/* دقيقتين — فائدة في دقيقتين */
(function () {
  'use strict';

  window.__DQ_BUILD = '13';   /* رقم النسخة: يظهر في التصحيح ويُستخدم لمقارنة الملفات */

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
  function navPush() {
    saveScroll();
    navDepth++;
    try { history.pushState({ dq: 1 }, ''); } catch (e) {}
  }

  /* رجوع للرئيسية: بنرجع في التاريخ لو فيه مدخلات، وإلا بنعرض الرئيسية على طول */
  function navHome() {
    if (navDepth > 0) {
      try { history.go(-navDepth); return; } catch (e) { navDepth = 0; }
    }
    goHomeView();
  }

  /* الشاشة الرئيسية = الافتتاحية (الاستوديو / العجلة / اختر رقمًا / تخصيص) */
  function goHomeView() {
    restoreScroll();
    if (!sheet.hidden) closeSheet();
    if (!studioView.hidden) closeStudioView(true);
    if (!studioEl.hidden) closeStudio(true);
    if (gamesEl && !gamesEl.hidden) closeGames();
    if (lettersEl && !lettersEl.hidden) closeLetters();
    if (!stage.hidden) closeStage(true);
    if (!startEl.hidden && !wheelScreen.hidden) backToChoices();
    showStart();
  }

  window.addEventListener('popstate', function () {
    navDepth = 0;
    goHomeView();
    try { history.pushState({ dq: 'home' }, ''); } catch (e) {}
  });

  function closeStage(restoreStart) {
    openToken++;                  // أي رد متأخر بعد الإغلاق لا يرسم على الشاشة
    current = null;
    stage.classList.add('closing');
    stage.classList.remove('on');
    document.body.classList.remove('lock');
    setTimeout(function () {
      stage.hidden = true;
      stage.classList.remove('closing');
      if (lastCardEl && document.contains(lastCardEl)) { try { lastCardEl.focus({ preventScroll: true }); } catch (e) {} }
      // الإغلاق (بالزر أو بزر الرجوع) يرجّع دايمًا للشاشة الرئيسية، سواء اتفتحت البطاقة من العجلة أو من الشبكة
      if (restoreStart) showStart();
    }, 240);
  }

  /* ---------- عرض البطاقة ---------- */
  function faidaHTML(text) {
    var out = esc(text);
    out = out.replace(/﴿([^﴾]{0,400})﴾/g, '<span class="q">﴿$1﴾</span>');
    out = out.replace(/«([^»]{0,300})»/g, '<span class="q">«$1»</span>');
    return out;
  }

  function renderCard(d) {
    card.className = 'card';
    var srcLine = d.src ? '<div class="src"><span>' + esc(d.src) + '</span></div>' : '';
    var sectLine = d.section ? '<div class="sect">' + esc(d.section) + '</div>' : '';
    var numHTML = d.pos
      ? '<span class="card-no" style="color:' + COLORS[(d.pos * 3 + Math.floor(d.pos / 7)) % COLORS.length] + '">' + ar(d.pos) + '</span>'
      : '';
    card.innerHTML =
      '<div class="card-top">' +
        numHTML +
        '<img src="assets/img/logo.webp" alt="" width="44" height="44">' +
        '<div><div class="nm">دقيقتين</div><span class="sm">فائدة في دقيقتين</span></div>' +
      '</div>' +
      '<div class="rule"></div>' +
      '<p class="faida">' + faidaHTML(d.text) + '</p>' +
      sectLine +
      srcLine +
      '<div class="qrbox">' +
        '<img src="assets/img/qr.png" alt="رمز الاستجابة السريعة لموقع دقيقتين">' +
        '<small>امسح الرمز لبطاقات أكثر</small>' +
        '<strong>دقيقتين — فائدة في دقيقتين</strong>' +
      '</div>';
    var faidaEl = card.querySelector('.faida');
    if (faidaEl) faidaEl.scrollTop = 0;
    actions.hidden = false;
    sfxCard();
    fitFaida();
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

  /* حجم خط الفائدة تلقائيًا: القصير يكبر والطويل يصغر، والنص نفسه هو الذي يمرّر لو زاد */
  function fitFaida() {
    var p = card.querySelector('.faida');
    if (!p) return;
    var len = (p.textContent || '').length;
    // سقف الحجم حسب طول النص: القصير مضبوط مش مكبّر
    var cap = len <= 70 ? 26 : len <= 160 ? 24 : len <= 320 ? 21 : len <= 650 ? 18 : len <= 1200 ? 16 : 15;
    var MIN = 15, size = cap, guard = 0;
    p.style.fontSize = cap + 'px';
    while (size > MIN && guard++ < 40 && p.scrollHeight > p.clientHeight + 1) {
      size -= 1;
      p.style.fontSize = size + 'px';
    }
    card.classList.toggle('scrolls', p.scrollHeight > p.clientHeight + 2);
    p.scrollTop = 0;
    // نتأكد من علامة التمرير بعد استقرار التخطيط (شريط الأزرار يظهر بعد الرسم)
    setTimeout(function () {
      if (document.contains(p)) card.classList.toggle('scrolls', p.scrollHeight > p.clientHeight + 2);
    }, 90);
  }

  window.addEventListener('resize', function () {
    if (!stage.hidden && current) fitFaida();
    if (!startEl.hidden) fitLanding();
  });

  /* ---------- صورة المشاركة ---------- */
  var logoImg = new Image(); logoImg.src = 'assets/img/logo.webp';
  var qrImg = new Image(); qrImg.src = 'assets/img/qr.png';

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

  function paintCard(cv, d, W) {
    var s = W / CARD_W;
    var ctx = cv.getContext('2d');
    var maxW = W - 200 * s;
    var TOP = 430 * s;              // بداية منطقة النص
    var BOT = 350 * s;              // ارتفاع التذييل: المصدر + الكيو آر + السطر
    var LH = 1.8;

    // المصدر: اسم الكتاب وصفحته كاملين، في سطر أو سطرين حسب الطول.
    // نحسبه قبل تخطيط النص عشان نحجز له مكانه ولا يتلاصق مع الكيو آر.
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
      if (sLines.length > 1) BOT = 404 * s;   // سطرين: مساحة أكبر للتذييل
    }
    var sizes = [56, 52, 48, 44, 40, 36, 33, 30, 27, 25, 23];
    var baseH = CARD_H * s;
    var maxTextH = baseH - TOP - BOT;

    ctx.font = '800 ' + (40 * s) + 'px Almarai, Tajawal, sans-serif';
    var chosen = null;
    for (var i = 0; i < sizes.length; i++) {
      ctx.font = '800 ' + (sizes[i] * s) + 'px Almarai, Tajawal, sans-serif';
      var lines = wrapText(ctx, d.text, maxW);
      if (lines.length * sizes[i] * s * LH <= maxTextH) { chosen = { size: sizes[i] * s, lines: lines }; break; }
    }
    var H = baseH;
    if (!chosen) {
      var fs = 26 * s;
      ctx.font = '800 ' + fs + 'px Almarai, Tajawal, sans-serif';
      var ls = wrapText(ctx, d.text, maxW);
      var need = ls.length * fs * LH;
      H = Math.ceil(TOP + need + BOT + 60 * s);
      chosen = { size: fs, lines: ls };
    }
    H = Math.round(H);

    if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
    ctx = cv.getContext('2d');
    ctx.clearRect(0, 0, W, H);
    ctx.direction = 'rtl';
    ctx.textAlign = 'center';

    var g = ctx.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, '#FFFDF7'); g.addColorStop(.5, '#FBF3DF'); g.addColorStop(1, '#F5E8C9');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);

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
    ctx.fillStyle = '#0B3A6C';
    ctx.font = '400 ' + (54 * s) + 'px Lalezar, Tajawal, sans-serif';
    ctx.fillText('دقيقتين', W / 2, 372 * s);
    ctx.fillStyle = '#C49A52';
    ctx.font = '700 ' + (24 * s) + 'px Tajawal, sans-serif';
    ctx.fillText('فائدة في دقيقتين', W / 2, 408 * s);

    // نص الفائدة — Almarai ExtraBold، وحجم تلقائي بلا قص
    var lh = chosen.size * LH;
    var blockH = chosen.lines.length * lh;
    var areaH = H - TOP - BOT;
    var y = TOP + Math.max(0, (areaH - blockH) / 2) + chosen.size;
    ctx.fillStyle = '#1E1B2E';
    ctx.font = '800 ' + chosen.size + 'px Almarai, Tajawal, sans-serif';
    for (var k = 0; k < chosen.lines.length; k++) {
      ctx.fillText(chosen.lines[k], W / 2, y + k * lh);
    }

    // المصدر
    if (sLines) {
      ctx.fillStyle = '#C49A52';
      ctx.font = '700 ' + sSize + 'px Tajawal, sans-serif';
      var sBase = sLines.length > 1 ? H - 364 * s : H - 306 * s;
      for (var sj = 0; sj < sLines.length; sj++) ctx.fillText(sLines[sj], W / 2, sBase + sj * 30 * s);
    }

    // الكيو آر والسطر تحته، بمسافة ثابتة عن الإطار السفلي
    if (qrImg.complete && qrImg.naturalWidth) {
      var qs = 150 * s;
      ctx.fillStyle = '#FFFCF4';
      roundRect(ctx, W / 2 - qs / 2 - 10 * s, H - 288 * s, qs + 20 * s, qs + 20 * s, 16 * s); ctx.fill();
      ctx.drawImage(qrImg, W / 2 - qs / 2, H - 278 * s, qs, qs);
    }
    ctx.fillStyle = '#6A6478';
    ctx.font = '700 ' + (22 * s) + 'px Tajawal, sans-serif';
    ctx.fillText('امسح الرمز لبطاقات أكثر', W / 2, H - 74 * s);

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
    ensureFonts().then(function () { drawShare(current); return makeBlob(); }).then(function (blob) {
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
    ensureFonts().then(function () { drawShare(current); return makeBlob(); }).then(function (blob) {
      shareBlob(blob, current);
    });
  });

  /* إغلاق البطاقة: يرجع للرئيسية زي زر الرجوع، ولو الرجوع ما اشتغلش لأي سبب نقفلها على طول */
  function requestCloseCard() {
    if (stage.hidden) return;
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
  function isAll(list) { return !!meta && list.length >= meta.books.length; }
  function countOf(list) {
    if (!meta) return 0;
    var n = 0;
    for (var i = 0; i < list.length; i++) { var b = meta.books[list[i]]; if (b) n += b.count; }
    return n;
  }
  function loadSel(key) {
    var all = allBooks();
    var raw = null;
    try { raw = localStorage.getItem(key); } catch (e) { return all; }
    if (!raw) return all;
    var arr;
    try { arr = JSON.parse(raw); } catch (e) { return all; }
    if (!Array.isArray(arr)) return all;
    var out = [];
    for (var i = 0; i < arr.length; i++) {
      var v = arr[i];
      if (typeof v === 'number' && v >= 0 && v < all.length && out.indexOf(v) < 0) out.push(v);
    }
    out.sort(function (a, b) { return a - b; });
    return out.length ? out : all;
  }
  function saveSel(key, list) { try { localStorage.setItem(key, JSON.stringify(list)); } catch (e) {} }

  /* لو الميتا لسه ما وصلتش: نفتح الورقة أول ما توصل، بدل ضغطة تروح على الفاضي */
  var pendingSheet = null;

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
    draft = (sheetMode === 'studio' ? studioSel : selected).slice();
    sheet.hidden = false;
    document.body.classList.add('lock');
    var t = $('sheetTitle'), h = $('sheetHint'), a = $('sheetApply'), r = $('sheetReset');
    if (t) t.textContent = 'اختر الكتب';
    if (h) h.textContent = sheetMode === 'studio'
      ? 'البطاقات اللي بتظهر في «كل البطاقات» من الكتب المختارة بس. الاختيار محفوظ على جهازك، ومستقل عن اختيار الصفحة الرئيسية.'
      : 'الكتب المختارة هي اللي تفتح في «اختر رقم» و«أدر العجلة» و«اختر حرفًا»، وتفضل محفوظة على جهازك لحد ما تغيّرها.';
    if (r) r.hidden = sheetMode !== 'studio';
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
    for (var i = 0; i < meta.books.length; i++) {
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
    sheetList.innerHTML = html;
    var apply = $('sheetApply');
    var n = countOf(draft);
    if (apply) {
      apply.disabled = !draft.length;
      apply.textContent = draft.length ? ('حفظ · ' + ar(n) + ' فائدة') : 'اختر كتابًا واحدًا على الأقل';
    }
    if (selAll) selAll.disabled = draft.length >= meta.books.length;
    if (selNone) selNone.disabled = !draft.length;
  }

  /* «حدد الكل» و«إلغاء التحديد»: على القايمة كلها */
  function setDraft(on) {
    if (!meta) return;
    draft = on ? allBooks() : [];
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
      if (draft.length === 1) { toast('يجب اختيار كتاب واحد على الأقل'); return; }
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

  /* «كل الكتب» في ورقة الاستوديو: ترجيع سريع لكل الكتب وحفظ فوري */
  var sheetResetBtn = $('sheetReset');
  if (sheetResetBtn) sheetResetBtn.addEventListener('click', function () { sfxTap(); setDraft(true); applySelection(); });

  /* ---------- تحرير الحجوزات عند الخروج ---------- */
  window.addEventListener('pagehide', function () {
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
      sfxStop();
      setTimeout(function () {
        /* لو المستخدم خرج من شاشة العجلة قبل ما توقف، ما نفتحش بطاقة من وراه */
        if (wheelScreen.hidden) return;
        openPos(pos, null);
        setTimeout(hideStart, 320);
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
    installShown = true;
    installBump();
    setTimeout(function () { installBar.hidden = false; }, 1400);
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
    if (studioKey === studioBooksParam() && studioData) { updateStudioCount(); return; }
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

  function buildStudio() {
    var frag = document.createDocumentFragment();
    for (var i = 0; i < studioData.length; i++) {
      var fig = document.createElement('figure');
      fig.className = 'studio-item';
      fig.setAttribute('data-i', i);
      fig.setAttribute('tabindex', '0');
      fig.setAttribute('role', 'button');
      fig.setAttribute('aria-label', 'افتح البطاقة رقم ' + ar(i + 1));
      var im = document.createElement('img');
      im.alt = '';                      // الرقم ظاهر في الشارة؛ نص بديل هنا بيلخبط لما الصورة تتأخر
      im.setAttribute('data-i', i);
      im.decoding = 'async';
      var no = document.createElement('span');
      no.className = 'studio-no';
      no.textContent = ar(i + 1);
      fig.appendChild(im);
      fig.appendChild(no);
      frag.appendChild(fig);
    }
    studioScroll.innerHTML = '';
    studioScroll.appendChild(frag);
    studioScroll.scrollTop = 0;
    observeStudio();
    updateStudioCount();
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

  function observeStudio() {
    var items = studioScroll.querySelectorAll('.studio-item');
    thumbQueue = [];
    thumbVisible = [];
    if (!('IntersectionObserver' in window)) {
      for (var i = 0; i < items.length; i++) paintThumb(items[i].querySelector('img'));
      return;
    }
    if (studioIO) studioIO.disconnect();
    studioIO = new IntersectionObserver(function (entries) {
      for (var e = 0; e < entries.length; e++) {
        var fig = entries[e].target;
        var im = fig.querySelector('img');
        if (!im) continue;
        if (entries[e].isIntersecting) {
          if (thumbVisible.indexOf(im) < 0) thumbVisible.push(im);
          paintThumb(im);
        } else if (entries[e].intersectionRatio === 0) {
          var at = thumbVisible.indexOf(im);
          if (at >= 0) thumbVisible.splice(at, 1);
          if (im.dataset.state !== 'done') releaseThumb(im);
        }
      }
    }, { root: studioScroll, rootMargin: '700px 0px' });
    for (var j = 0; j < items.length; j++) studioIO.observe(items[j]);
  }

  /* بعد ما السكرول يهدى: أي مصغّر ظاهر ولسه بلا صورة يترسم فورًا */
  function sweepThumbs() {
    if (studioEl.hidden || !studioData) return;
    var items = studioScroll.querySelectorAll('.studio-item');
    var box = studioScroll.getBoundingClientRect();
    for (var i = 0; i < items.length; i++) {
      var r = items[i].getBoundingClientRect();
      if (r.bottom < box.top - 240 || r.top > box.bottom + 240) continue;
      var im = items[i].querySelector('img');
      if (im && im.dataset.state !== 'done') paintThumb(im);
    }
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
    closeStudioView(true);
    studioEl.hidden = true;
    if (studioIO) { studioIO.disconnect(); studioIO = null; }
    if (stage.hidden && sheet.hidden && startEl.hidden) document.body.classList.remove('lock');
  }

  /* ---------- عارض بطاقة من الاستوديو: مشاركة وحفظ ---------- */
  function openStudioView(i) {
    if (!studioData || !studioData.length) return;
    if (i < 0 || i >= studioData.length) return;
    if (studioView.hidden) navPush();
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
  try { history.pushState({ dq: 'home' }, ''); } catch (e) {}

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
