/* نقاط النهاية — مصدر واحد يخدم Pages Functions (functions/api/*.js) و _worker.js في وضع dist.
   كل المنطق هنا مرة واحدة، فلا يتفرّع سلوك الإنتاج عن سلوك البناء المحلي. */

export function json(obj, status, extra) {
  const headers = Object.assign({
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store'
  }, extra || {});
  return new Response(JSON.stringify(obj), { status: status || 200, headers: headers });
}

export function makeApi(dealer, META) {
  function handleMeta() {
    return json(META, 200, { 'cache-control': 'public, max-age=300' });
  }

  /* «books=0,2» — التخصيص: كتاب أو أكثر. غيابها يعني كل الكتب. */
  function parseBooks(raw) {
    if (raw === null || raw === '' || raw === 'all') return null;
    const seen = {};
    const books = [];
    raw.split(',').forEach(function (x) {
      const b = parseInt(x, 10);
      if (b >= 0 && b < META.books.length && !seen[b]) { seen[b] = 1; books.push(b); }
    });
    if (!books.length) return false;
    if (books.length >= META.books.length) return null;
    return books;
  }

  async function handleDeal(request, env) {
    const url = new URL(request.url);
    const pos = parseInt(url.searchParams.get('pos') || '0', 10);
    const sid = String(url.searchParams.get('sid') || 'anon').slice(0, 64);
    const books = parseBooks(url.searchParams.get('books'));
    if (books === false) return json({ ok: false, error: 'bad_books' }, 400);

    /* «اختر حرفًا»: بطاقة تبدأ بحرفه لو موجودة، وإلا بطاقة عشوائية.
       مش توزيع حصري: مفيش حجز، فالحرف بيفتح دايمًا حتى لو بطاقاته قليلة أو اتقرت قبل كده. */
    const letterRaw = url.searchParams.get('letter');
    if (letterRaw !== null && letterRaw !== '') {
      const key = dealer.normLetter(letterRaw);
      if (!key) return json({ ok: false, error: 'bad_letter' }, 400);
      const ids = dealer.letterIds(key, books);
      const notRaw = parseInt(url.searchParams.get('not') || '', 10);
      try {
        /* لو الحرف مفيش له بطاقة تبدأ بيه، بنفتح بطاقة عشوائية — الحرف تنويع مش شرط */
        const idx = ids.length
          ? await dealer.pickFree(env, ids, isNaN(notRaw) ? null : notRaw)
          : await dealer.pickAny(env, books, isNaN(notRaw) ? null : notRaw);
        return json(dealer.cardPayload(idx, 0));
      } catch (err) {
        return json({ ok: false, error: 'server', detail: String((err && err.message) || err) }, 500);
      }
    }

    const poolSize = books === null ? META.total
      : books.reduce(function (a, b) { return a + META.books[b].count; }, 0);
    if (!(pos >= 1 && pos <= poolSize)) return json({ ok: false, error: 'bad_pos' }, 400);

    try {
      await dealer.ensureSchema(env);
      const idx = await dealer.claim(env, sid, books);
      if (idx === null) return json({ ok: false, error: 'busy' }, 409);
      return json(dealer.cardPayload(idx, pos));
    } catch (err) {
      return json({ ok: false, error: 'server', detail: String((err && err.message) || err) }, 500);
    }
  }

  async function handleRelease(request, env) {
    try {
      let sid = '';
      const ct = request.headers.get('content-type') || '';
      if (ct.indexOf('application/json') >= 0) {
        const body = await request.json().catch(function () { return {}; });
        sid = (body && body.sid) || '';
      } else {
        sid = new URL(request.url).searchParams.get('sid') || '';
      }
      await dealer.ensureSchema(env);
      const n = await dealer.release(env, sid);
      return json({ ok: true, released: n });
    } catch (err) {
      return json({ ok: false, error: 'server' }, 500);
    }
  }

  /* الاستوديو: كل بطاقات المجموعة المختارة مرة واحدة (بلا حجز ولا توزيع). */
  function handleCards(request) {
    const url = new URL(request.url);
    const books = parseBooks(url.searchParams.get('books'));
    if (books === false) return json({ ok: false, error: 'bad_books' }, 400);
    const cards = dealer.poolCards(books);
    return json({ ok: true, total: cards.length, cards: cards }, 200, { 'cache-control': 'public, max-age=300' });
  }

  return { handleMeta: handleMeta, handleDeal: handleDeal, handleRelease: handleRelease, handleCards: handleCards };
}
