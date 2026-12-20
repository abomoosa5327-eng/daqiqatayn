/* منطق توزيع البطاقات — يعمل في Cloudflare Pages Functions و Worker.
   الحجز يتم بجملة SQL واحدة ذرّية على D1 حتى لا تُسلَّم البطاقة نفسها لجلسة أخرى في الوقت نفسه. */

export const TTL_MS = 10 * 60 * 1000;

export function makeDealer(CARDS, BOOKS, COUNTS) {
  const BOOK_IDS = BOOKS.map(function () { return []; });
  for (let i = 0; i < CARDS.length; i++) BOOK_IDS[CARDS[i][2]].push(i);

  /* مجموعة المرشحين: الكتب المختارة، أو كل الكتب لو مفيش تخصيص */
  function poolFor(books) {
    if (!books || !books.length || books.length >= BOOKS.length) return null;
    const out = [];
    for (let i = 0; i < books.length; i++) {
      const ids = BOOK_IDS[books[i]];
      for (let j = 0; j < ids.length; j++) out.push(ids[j]);
    }
    return out;
  }

  let schemaReady = null;
  function ensureSchema(env) {
    if (!env || !env.DB) return Promise.reject(new Error('binding DB missing'));
    if (!schemaReady) {
      schemaReady = env.DB
        .prepare('CREATE TABLE IF NOT EXISTS locks (card_id INTEGER PRIMARY KEY, sid TEXT NOT NULL, exp INTEGER NOT NULL)')
        .run()
        .catch(function (e) { schemaReady = null; throw e; });
    }
    return schemaReady;
  }

  function sample(poolIds, k, poolSize) {
    const out = [];
    const seen = new Set();
    const limit = Math.min(k, poolSize);
    let guard = 0;
    while (out.length < limit && guard < limit * 30) {
      guard++;
      const id = poolIds
        ? poolIds[Math.floor(Math.random() * poolIds.length)]
        : Math.floor(Math.random() * poolSize);
      if (seen.has(id)) continue;
      seen.add(id);
      out.push(id);
    }
    return out;
  }

  /* الحجز: جملة واحدة ذرّية. القيد الوحيد أن الصف المنتهي يمنع إعادة الحجز بـINSERT OR IGNORE،
     فلو ضاعت أول محاولة نمسح المنتهي مرة واحدة ثم نعيد المحاولة. */
  function claim(env, sid, books) {
    const now = Date.now();
    const poolIds = poolFor(books);
    const poolSize = poolIds ? poolIds.length : CARDS.length;
    const sizes = [24, 64, 96, 96, 96, 96, 96];
    let step = 0;
    let swept = false;

    function attempt() {
      if (step >= sizes.length) return Promise.resolve(null);
      const cands = sample(poolIds, sizes[step], poolSize);
      step++;
      if (!cands.length) return Promise.resolve(null);
      const values = cands.map(function () { return '(?)'; }).join(',');
      const sql =
        'WITH c(id) AS (VALUES ' + values + ') ' +
        'INSERT OR IGNORE INTO locks (card_id, sid, exp) ' +
        'SELECT id, ?, ? FROM c ' +
        'WHERE id NOT IN (SELECT card_id FROM locks WHERE exp > ?) ' +
        'ORDER BY RANDOM() LIMIT 1 ' +
        'RETURNING card_id';
      const params = cands.concat([sid, now + TTL_MS, now]);
      const stmt = env.DB.prepare(sql);
      return stmt.bind.apply(stmt, params).all().then(function (res) {
        const rows = (res && res.results) || [];
        if (rows.length) return rows[0].card_id;
        if (swept) return attempt();
        swept = true;
        return cleanup(env).then(attempt);
      });
    }
    return attempt();
  }

  function cleanup(env) {
    return env.DB.prepare('DELETE FROM locks WHERE exp < ?1').bind(Date.now()).run()
      .catch(function () {});
  }

  function release(env, sid) {
    if (!sid) return Promise.resolve(0);
    return env.DB.prepare('DELETE FROM locks WHERE sid = ?1').bind(String(sid).slice(0, 64)).run()
      .then(function (r) { return (r && r.meta && r.meta.changes) || 0; })
      .catch(function () { return 0; });
  }

  function cardPayload(idx, pos) {
    const c = CARDS[idx];
    const book = BOOKS[c[2]] || {};
    return {
      ok: true, pos: pos, id: idx, text: c[0], src: c[1] || '',
      book: book.title || '', section: c[3] || '', page: c[4] || ''
    };
  }

  /* كل بطاقات المجموعة المختارة كقائمة [رقم، النص، المصدر] — للاستوديو الذي يعرضها كلها كصور.
     لا يمسّ الحجز: الاستوديو عرض لا توزيع. */
  function poolCards(books) {
    const pool = poolFor(books);
    const idxs = pool || CARDS.map(function (_, i) { return i; });
    return idxs.map(function (i) {
      const c = CARDS[i];
      return [i, c[0], c[1] || ''];
    });
  }

  function metaPayload() {
    return {
      total: CARDS.length,
      ttl: TTL_MS,
      books: BOOKS.map(function (b, i) { return { title: b.title, meta: b.meta, count: COUNTS[i] }; })
    };
  }

  return {
    claim: claim, cleanup: cleanup, release: release, ensureSchema: ensureSchema,
    cardPayload: cardPayload, metaPayload: metaPayload, bookIds: BOOK_IDS, poolCards: poolCards
  };
}
