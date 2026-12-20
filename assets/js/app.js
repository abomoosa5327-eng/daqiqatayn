/* دقيقتين — فائدة في دقيقتين */
(function () {
  'use strict';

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
  var histOpen = false;         // هل أضفنا مدخل تاريخ للبطاقة المفتوحة؟
  var histGuard = 0;            // يبطل مؤقت الأمان لو الرجوع وصل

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
    var books = selected.length >= (meta ? meta.books.length : 0) ? 'all' : selected.join(',');
    var q = '?pos=' + pos + '&sid=' + encodeURIComponent(sid) + '&books=' + books;
    return fetch('/api/deal' + q, { cache: 'no-store' }).then(function (r) { return r.json(); });
  }

  function openPos(pos, tile) {
    var token = ++openToken;
    lastPos = pos;
    pushCardHistory();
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
        if (histOpen) { histOpen = false; histGuard++; try { history.back(); } catch (e) {} }
        toast(res && res.error === 'busy' ? 'جميع البطاقات مشغولة الآن، حاول بعد قليل.' : 'تعذّر فتح البطاقة، حاول مرة أخرى.');
      }, function (err) {
        if (tile) tile.classList.remove('loading');
        if (token !== openToken) return;
        closeStage(false);
        if (histOpen) { histOpen = false; histGuard++; try { history.back(); } catch (e) {} }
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
     فتح البطاقة يضيف مدخل تاريخ، فالرجوع يقفلها ويفضل المستخدم في مكانه بنفس موضع السكرول.
     الرجوع التاني (والبطاقة مقفولة) يخرج من الموقع عادي. زر «إغلاق» يعمل history.back()
     عشان التاريخ يفضل متوازي وما يحتاجش المستخدم دوسة زيادة. */
  function pushCardHistory() {
    if (histOpen) return;
    histOpen = true;
    try { history.pushState({ dqCard: lastPos }, ''); } catch (e) {}
  }

  function requestCloseCard() {
    if (stage.hidden) return;
    if (!histOpen) { closeStage(true); return; }
    var guard = ++histGuard;
    try { history.back(); } catch (e) { histOpen = false; closeStage(true); return; }
    // لو الرجوع ما وصلش لأي سبب، نقفل البطاقة على طول بدل ما تفضل مفتوحة
    setTimeout(function () {
      if (guard === histGuard && histOpen && !stage.hidden) {
        histOpen = false;
        closeStage(true);
      }
    }, 400);
  }

  window.addEventListener('popstate', function () {
    if (!histOpen) return;          // مدخل مش بتاع البطاقة: سيب المتصفح يتصرف عادي
    histOpen = false;
    histGuard++;
    if (!stage.hidden) closeStage(true);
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

  function drawShare(d) {
    var W = 1080, ctx = canvas.getContext('2d');
    var maxW = W - 200;
    var TOP = 430;              // بداية منطقة النص
    var BOT = 350;              // ارتفاع التذييل: المصدر + الكيو آر + السطر
    var LH = 1.8;

    // المصدر: اسم الكتاب وصفحته كاملين، في سطر أو سطرين حسب الطول.
    // نحسبه قبل تخطيط النص عشان نحجز له مكانه ولا يتلاصق مع الكيو آر.
    var sLines = null, sSize = 26;
    if (d.src) {
      var srcFonts = [26, 24, 22, 20], sWrap = null;
      for (var si = 0; si < srcFonts.length; si++) {
        sSize = srcFonts[si];
        ctx.font = '700 ' + sSize + 'px Tajawal, sans-serif';
        sWrap = wrapText(ctx, d.src, maxW);
        if (sWrap.length <= 2) { sLines = sWrap; break; }
      }
      if (!sLines) sLines = [sWrap[0], sWrap.slice(1).join(' ')];
      if (sLines.length > 1) BOT = 404;   // سطرين: مساحة أكبر للتذييل
    }
    var sizes = [56, 52, 48, 44, 40, 36, 33, 30, 27, 25, 23];
    var baseH = 1350;
    var maxTextH = baseH - TOP - BOT;

    ctx.font = '800 40px Almarai, Tajawal, sans-serif';
    var chosen = null;
    for (var i = 0; i < sizes.length; i++) {
      ctx.font = '800 ' + sizes[i] + 'px Almarai, Tajawal, sans-serif';
      var lines = wrapText(ctx, d.text, maxW);
      if (lines.length * sizes[i] * LH <= maxTextH) { chosen = { size: sizes[i], lines: lines }; break; }
    }
    var H = baseH;
    if (!chosen) {
      var fs = 26;
      ctx.font = '800 ' + fs + 'px Almarai, Tajawal, sans-serif';
      var ls = wrapText(ctx, d.text, maxW);
      var need = ls.length * fs * LH;
      H = Math.ceil(TOP + need + BOT + 60);
      chosen = { size: fs, lines: ls };
    }

    if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
    ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, W, H);
    ctx.direction = 'rtl';
    ctx.textAlign = 'center';

    var g = ctx.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, '#FFFDF7'); g.addColorStop(.5, '#FBF3DF'); g.addColorStop(1, '#F5E8C9');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);

    // إطار ذهبي مزدوج
    ctx.strokeStyle = '#C49A52'; ctx.lineWidth = 6;
    roundRect(ctx, 34, 34, W - 68, H - 68, 42); ctx.stroke();
    ctx.strokeStyle = 'rgba(196,154,82,.45)'; ctx.lineWidth = 2;
    roundRect(ctx, 56, 56, W - 112, H - 112, 32); ctx.stroke();

    // اللوجو
    if (logoImg.complete && logoImg.naturalWidth) {
      ctx.save();
      ctx.beginPath(); ctx.arc(W / 2, 210, 104, 0, Math.PI * 2); ctx.clip();
      ctx.drawImage(logoImg, W / 2 - 104, 106, 208, 208);
      ctx.restore();
    }
    ctx.fillStyle = '#0B3A6C';
    ctx.font = '400 54px Lalezar, Tajawal, sans-serif';
    ctx.fillText('دقيقتين', W / 2, 372);
    ctx.fillStyle = '#C49A52';
    ctx.font = '700 24px Tajawal, sans-serif';
    ctx.fillText('فائدة في دقيقتين', W / 2, 408);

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
      var sBase = sLines.length > 1 ? H - 364 : H - 306;
      for (var sj = 0; sj < sLines.length; sj++) ctx.fillText(sLines[sj], W / 2, sBase + sj * 30);
    }

    // الكيو آر والسطر تحته، بمسافة ثابتة عن الإطار السفلي
    if (qrImg.complete && qrImg.naturalWidth) {
      var qs = 150;
      ctx.fillStyle = '#FFFCF4';
      roundRect(ctx, W / 2 - qs / 2 - 10, H - 288, qs + 20, qs + 20, 16); ctx.fill();
      ctx.drawImage(qrImg, W / 2 - qs / 2, H - 278, qs, qs);
    }
    ctx.fillStyle = '#6A6478';
    ctx.font = '700 22px Tajawal, sans-serif';
    ctx.fillText('امسح الرمز لبطاقات أكثر', W / 2, H - 74);
  }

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

  shareBtn.addEventListener('click', function () {
    if (!current) return;
    ensureFonts().then(function () { drawShare(current); return makeBlob(); }).then(function (blob) {
      var file = blob ? new File([blob], 'daqiqatayn-' + current.pos + '.png', { type: 'image/png' }) : null;
      var shareData = file && navigator.canShare && navigator.canShare({ files: [file] })
        ? { files: [file], text: current.src + '\n' + SITE }
        : { title: 'دقيقتين — ' + current.src.replace(/^من كتاب:\s*/, '').replace(/،\s*ص\s*[0-9٠-٩]+\s*$/, ''), text: current.text + '\n' + current.src + '\n' + SITE, url: SITE };
      if (navigator.share) {
        navigator.share(shareData).catch(function () {});
      } else if (blob) {
        download(blob, 'daqiqatayn-' + current.pos + '.png');
        toast('حُفظت البطاقة، شاركها من معرض الصور');
      } else {
        toast('المشاركة غير متاحة على هذا المتصفح');
      }
    });
  });

  closeBtn.addEventListener('click', requestCloseCard);
  stageBack.addEventListener('click', requestCloseCard);
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') { if (!sheet.hidden) closeSheet(); else if (!stage.hidden) requestCloseCard(); }
  });

  /* ---------- تخصيص: اختيار الكتب ---------- */
  function openSheet() {
    sheet.hidden = false;
    secBtn.setAttribute('aria-expanded', 'true');
    document.body.classList.add('lock');
    renderBooks();
  }
  function closeSheet() {
    sheet.hidden = true;
    secBtn.setAttribute('aria-expanded', 'false');
    if (stage.hidden) document.body.classList.remove('lock');
  }
  secBtn.addEventListener('click', openSheet);
  sheetBack.addEventListener('click', closeSheet);

  function selectedTotal() {
    var n = 0;
    for (var i = 0; i < selected.length; i++) n += meta.books[selected[i]].count;
    return n;
  }

  /* صيغة عدد الكتب بالعربية: كتاب واحد، كتابين، ٣ كتب… */
  function booksWord(n) {
    if (n === 1) return 'كتاب واحد';
    if (n === 2) return 'كتابين';
    if (n <= 10) return ar(n) + ' كتب';
    return ar(n) + ' كتابًا';
  }

  function selectionLabel() {
    if (!meta) return 'تخصيص';
    if (selected.length >= meta.books.length) return 'جميع الكتب';
    if (selected.length === 1) return meta.books[selected[0]].title;
    return 'تخصيص · ' + booksWord(selected.length);
  }

  function renderBooks() {
    if (!meta) return;
    var html = '';
    meta.books.forEach(function (b, i) {
      var on = selected.indexOf(i) >= 0;
      html += '<button type="button" class="bk' + (on ? ' on' : '') + '" data-book="' + i + '" role="checkbox" aria-checked="' + (on ? 'true' : 'false') + '">' +
        '<span class="bk-box" aria-hidden="true"></span>' +
        '<span class="bk-text">' +
          '<span class="bk-title">' + esc(b.title) + '</span>' +
          '<span class="bk-meta">' + ar(b.count) + ' فائدة' + (b.meta ? ' · ' + esc(b.meta) : '') + '</span>' +
        '</span>' +
      '</button>';
    });
    sheetList.innerHTML = html;
    var apply = $('sheetApply');
    if (apply) apply.textContent = 'التالي (' + ar(selectedTotal()) + ' فائدة)';
  }

  sheetList.addEventListener('click', function (e) {
    var b = e.target.closest('.bk');
    if (!b || !meta) return;
    var i = +b.getAttribute('data-book');
    var at = selected.indexOf(i);
    if (at >= 0) {
      if (selected.length === 1) { toast('يجب اختيار كتاب واحد على الأقل'); return; }
      selected.splice(at, 1);
    } else {
      selected.push(i);
      selected.sort(function (a, c) { return a - c; });
    }
    renderBooks();
  });

  function applySelection() {
    total = selectedTotal();
    countEl.textContent = ar(total) + ' فائدة';
    secLabel.textContent = selectionLabel();
    secLabel.title = secLabel.textContent;
    closeSheet();
    resetSeen();
    buildDeck();
    if (!startEl.hidden) pickWheelNumbers();
    window.scrollTo({ top: 0, behavior: 'smooth' });
    toast('النتيجة من ' + (selected.length >= meta.books.length ? 'جميع الكتب' : booksWord(selected.length)) + ' · ' + ar(total) + ' فائدة', 2600);
  }
  var sheetApplyBtn = $('sheetApply');
  if (sheetApplyBtn) sheetApplyBtn.addEventListener('click', applySelection);

  var optCustom = $('optCustom');
  if (optCustom) optCustom.addEventListener('click', function () { sfxTap(); openSheet(); });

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

  function poolSize() { return total; }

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
  function fitLanding() {
    var L = document.querySelector('.start-panel.landing');
    if (!L) return;
    var F = document.getElementById('frame');
    var over = function () {
      if (L.scrollHeight > L.clientHeight + 1) return true;
      return !!(F && !F.hidden && F.scrollHeight > F.clientHeight + 1);
    };
    try {
      L.style.setProperty('--ls', '1');
      var s = 1, guard = 0;
      while (guard++ < 10 && over()) {
        s -= 0.05;
        if (s < 0.8) break;
        L.style.setProperty('--ls', String(s));
      }
    } catch (e) { /* القياس فشل: نعرض الافتتاحية بمقاسها الأصلي بدل شاشة فاضية */ }
  }

  function hideStart() {
    startEl.hidden = true;
    if (stage.hidden) document.body.classList.remove('lock');
  }

  function openWheel() {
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
        openPos(pos, null);
        setTimeout(hideStart, 320);
      }, 900);
    }, 4400);
  }

  optWheel.addEventListener('click', function () { sfxTap(); openWheel(); });
  optGrid.addEventListener('click', function () {
    sfxTap();
    if (pageEl) pageEl.hidden = false;
    hideStart();
  });
  function backToChoices() {
    sfxTap();
    wheelScreen.hidden = true;
    if (frameEl) frameEl.hidden = false;
    if (landingTop) landingTop.hidden = false;
    choicesEl.hidden = false;
  }
  backBtn.addEventListener('click', backToChoices);
  spinBtn.addEventListener('click', spinWheel);
  if (wheelBtn) wheelBtn.addEventListener('click', function () { sfxTap(); showStart(); });
  startBack.addEventListener('click', function () {
    // الضغط على الجانب ما بينقلش للشبكة: لو العجلة مفتوحة نرجع للاختيار، وإلا نفضل في الرئيسية
    if (!wheelScreen.hidden) backToChoices();
  });

  /* ---------- مشاركة الموقع: نسخ الوصف والرابط ---------- */
  var SHARE_TITLE = 'المجالس العامرة — فائدة في دقيقتين';
  var SHARE_BODY = 'اجعل لمجلسك نصيبًا من الذكر: اختر رقمًا تُفتح لك بطاقة فيها فائدة تُقرأ في دقيقتين، ولكل زيارة توزيع جديد.';
  var SHARE_TEXT = SHARE_TITLE + '\n' + SHARE_BODY + '\n' + SITE;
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

  /* النسخ هو الخطة البديلة: بيشتغل لما الجهاز ما يدعمش المشاركة الأصلية أو المشاركة تفشل */
  function copyAndConfirm() {
    copyText(SHARE_TEXT).then(function (ok) {
      toast(ok ? 'تم نسخ الوصف والرابط، ألصقه في واتساب أو تليجرام' : 'تعذّر النسخ، حاول مرة أخرى', 3200);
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
      selected = m.books.map(function (_, i) { return i; });   // افتراضيًا كل الكتب
      total = m.total;
      countEl.textContent = ar(total) + ' فائدة';
      secLabel.textContent = selectionLabel();
      secLabel.title = secLabel.textContent;
      renderBooks();
      buildDeck();
      whenReady().then(function () { booting = false; showStart(); });
    }).catch(function () {
      booting = false;
      showBootError();
    });
  }

  boot();
})();
