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

  var sid = 's' + Math.random().toString(36).slice(2) + Date.now().toString(36);
  var meta = null;
  var section = null;           // index or null = all
  var total = 0;
  var rendered = 0;
  var cache = {};               // pos -> card data
  var busy = {};
  var current = null;
  var lastCardEl = null;

  function ar(n) { return String(n).replace(/[0-9]/g, function (d) { return AR[+d]; }); }
  function esc(s) { return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }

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
    cache = {};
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

  /* ---------- جلب بطاقة من السيرفر ---------- */
  function fetchCard(pos) {
    var q = '?pos=' + pos + '&sid=' + encodeURIComponent(sid) + (section === null ? '' : '&sec=' + section);
    return fetch('/api/deal' + q, { cache: 'no-store' }).then(function (r) { return r.json(); });
  }

  function openPos(pos, tile) {
    lastCardEl = tile;
    stage.hidden = false;
    actions.hidden = true;
    card.className = 'card skeleton';
    card.innerHTML = '<div class="skel-inner"><span class="skel-ring"></span></div>';
    document.body.classList.add('lock');
    requestAnimationFrame(function () { stage.classList.add('on'); });

    var done = function (d) {
      current = d;
      renderCard(d);
      if (tile) tile.classList.add('done');
    };

    if (cache[pos]) { setTimeout(function () { done(cache[pos]); }, 120); return; }
    if (busy[pos]) return;

    busy[pos] = true;
    if (tile) tile.classList.add('loading');
    fetchCard(pos).then(function (res) {
      busy[pos] = false;
      if (tile) tile.classList.remove('loading');
      if (res && res.ok) {
        cache[pos] = res;
        done(res);
      } else {
        closeStage();
        toast(res && res.error === 'busy' ? 'البطاقات كلها مشغولة الآن، جرّب بعد قليل.' : 'تعذّر فتح البطاقة، جرّب مرة أخرى.');
      }
    }).catch(function () {
      busy[pos] = false;
      if (tile) tile.classList.remove('loading');
      closeStage();
      toast('لا يوجد اتصال، جرّب مرة أخرى.');
    });
  }

  function closeStage() {
    stage.classList.remove('on');
    document.body.classList.remove('lock');
    setTimeout(function () { stage.hidden = true; }, 240);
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
    card.innerHTML =
      '<div class="card-top">' +
        '<img src="assets/img/logo.webp" alt="" width="44" height="44">' +
        '<div><div class="nm">دقيقتين</div><span class="sm">فائدة في دقيقتين</span></div>' +
      '</div>' +
      '<div class="rule"></div>' +
      '<p class="faida">' + faidaHTML(d.text) + '</p>' +
      srcLine +
      '<div class="qrbox">' +
        '<img src="assets/img/qr.png" alt="رمز الاستجابة السريعة لموقع دقيقتين">' +
        '<small>امسح الرمز لبطاقات أكثر</small>' +
        '<strong>دقيقتين — فائدة في دقيقتين</strong>' +
      '</div>';
    card.scrollTop = 0;
    actions.hidden = false;
  }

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
    var W = 1080, H = 1350, ctx = canvas.getContext('2d');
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

    var y0 = 432, y1 = 1032, maxW = W - 220;
    var text = d.text;
    var sizes = [52, 48, 44, 40, 36, 33, 30, 27];
    var chosen = null;
    for (var i = 0; i < sizes.length; i++) {
      ctx.font = '500 ' + sizes[i] + 'px Tajawal, sans-serif';
      var lines = wrapText(ctx, text, maxW);
      if (lines.length * sizes[i] * 1.72 <= (y1 - y0)) { chosen = { size: sizes[i], lines: lines }; break; }
    }
    if (!chosen) {
      var fs = 27;
      ctx.font = '500 ' + fs + 'px Tajawal, sans-serif';
      var ls = wrapText(ctx, text, maxW);
      var maxLines = Math.floor((y1 - y0) / (fs * 1.72));
      if (ls.length > maxLines) {
        ls = ls.slice(0, maxLines);
        ls[maxLines - 1] = ls[maxLines - 1].replace(/\s+\S*$/, '') + ' …';
      }
      chosen = { size: fs, lines: ls };
    }

    var lh = chosen.size * 1.72;
    var blockH = chosen.lines.length * lh;
    var y = y0 + Math.max(0, ((y1 - y0) - blockH) / 2) + chosen.size;
    ctx.fillStyle = '#1E1B2E';
    ctx.font = '500 ' + chosen.size + 'px Tajawal, sans-serif';
    for (var k = 0; k < chosen.lines.length; k++) {
      ctx.fillText(chosen.lines[k], W / 2, y + k * lh);
    }

    // المصدر
    if (d.src) {
      ctx.fillStyle = '#C49A52';
      ctx.font = '700 26px Tajawal, sans-serif';
      ctx.fillText(d.src.length > 60 ? d.src.slice(0, 58) + '…' : d.src, W / 2, 1076);
    }

    // الكيو آر
    if (qrImg.complete && qrImg.naturalWidth) {
      var qs = 168;
      ctx.fillStyle = '#FFFCF4';
      roundRect(ctx, W / 2 - qs / 2 - 10, 1100, qs + 20, qs + 20, 16); ctx.fill();
      ctx.drawImage(qrImg, W / 2 - qs / 2, 1110, qs, qs);
    }
    ctx.fillStyle = '#6A6478';
    ctx.font = '700 22px Tajawal, sans-serif';
    ctx.fillText('امسح الرمز لبطاقات أكثر', W / 2, 1300);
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

  saveBtn.addEventListener('click', function () {
    if (!current) return;
    drawShare(current);
    makeBlob().then(function (blob) {
      if (!blob) return;
      download(blob, 'daqiqatayn-' + current.pos + '.png');
      toast('تم حفظ البطاقة على جهازك');
    });
  });

  shareBtn.addEventListener('click', function () {
    if (!current) return;
    drawShare(current);
    makeBlob().then(function (blob) {
      var file = blob ? new File([blob], 'daqiqatayn-' + current.pos + '.png', { type: 'image/png' }) : null;
      var shareData = file && navigator.canShare && navigator.canShare({ files: [file] })
        ? { files: [file], text: 'فائدة في دقيقتين — ' + SITE }
        : { title: 'دقيقتين', text: current.text + '\n' + SITE, url: SITE };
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

  closeBtn.addEventListener('click', closeStage);
  stageBack.addEventListener('click', closeStage);
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') { if (!sheet.hidden) closeSheet(); else if (!stage.hidden) closeStage(); }
  });

  /* ---------- الأقسام ---------- */
  function openSheet() {
    sheet.hidden = false;
    document.body.classList.add('lock');
  }
  function closeSheet() {
    sheet.hidden = true;
    if (stage.hidden) document.body.classList.remove('lock');
  }
  secBtn.addEventListener('click', openSheet);
  sheetBack.addEventListener('click', closeSheet);

  function renderSections() {
    var html = '<button type="button" class="sec-item' + (section === null ? ' on' : '') + '" data-sec="all">' +
      'كل الفوائد <span class="n">' + ar(meta.total) + '</span></button>';
    meta.sections.forEach(function (s, i) {
      html += '<button type="button" class="sec-item' + (section === i ? ' on' : '') + '" data-sec="' + i + '">' +
        esc(s.name) + ' <span class="n">' + ar(s.count) + '</span></button>';
    });
    sheetList.innerHTML = html;
  }

  sheetList.addEventListener('click', function (e) {
    var b = e.target.closest('.sec-item');
    if (!b) return;
    var v = b.getAttribute('data-sec');
    section = v === 'all' ? null : +v;
    secLabel.textContent = section === null ? 'كل الفوائد' : meta.sections[section].name;
    total = section === null ? meta.total : meta.sections[section].count;
    countEl.textContent = ar(total) + ' فائدة';
    renderSections();
    closeSheet();
    buildDeck();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });

  /* ---------- تحرير الحجوزات عند الخروج ---------- */
  window.addEventListener('pagehide', function () {
    try {
      if (navigator.sendBeacon) {
        navigator.sendBeacon('/api/release', new Blob([JSON.stringify({ sid: sid })], { type: 'application/json' }));
      }
    } catch (err) {}
  });

  /* ---------- الإقلاع ---------- */
  fetch('/api/meta', { cache: 'no-store' })
    .then(function (r) { return r.json(); })
    .then(function (m) {
      meta = m;
      total = m.total;
      countEl.textContent = ar(total) + ' فائدة';
      renderSections();
      buildDeck();
    })
    .catch(function () {
      countEl.textContent = 'تعذّر التحميل';
      deck.innerHTML = '';
      toast('تعذّر الاتصال بالموقع، أعد تحميل الصفحة.');
    });
})();
