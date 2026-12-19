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

  async function handleDeal(request, env) {
    const url = new URL(request.url);
    const pos = parseInt(url.searchParams.get('pos') || '0', 10);
    const secRaw = url.searchParams.get('sec');
    const sid = String(url.searchParams.get('sid') || 'anon').slice(0, 64);

    let sec = null;
    if (secRaw !== null && secRaw !== '' && secRaw !== 'all') {
      sec = parseInt(secRaw, 10);
      if (!(sec >= 0 && sec < META.sections.length)) return json({ ok: false, error: 'bad_section' }, 400);
    }
    const poolSize = sec === null ? META.total : META.sections[sec].count;
    if (!(pos >= 1 && pos <= poolSize)) return json({ ok: false, error: 'bad_pos' }, 400);

    try {
      await dealer.ensureSchema(env);
      const idx = await dealer.claim(env, sid, sec);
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

  return { handleMeta: handleMeta, handleDeal: handleDeal, handleRelease: handleRelease };
}
