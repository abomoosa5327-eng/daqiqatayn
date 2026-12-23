/* منطق توزيع البطاقات — يعمل في Cloudflare Pages Functions و Worker.
   الحجز يتم بجملة SQL واحدة ذرّية على D1 حتى لا تُسلَّم البطاقة نفسها لجلسة أخرى في الوقت نفسه. */

export const TTL_MS = 10 * 60 * 1000;

export function makeDealer(CARDS, BOOKS, COUNTS) {
  const BOOK_IDS = BOOKS.map(function () { return []; });
  for (let i = 0; i < CARDS.length; i++) BOOK_IDS[CARDS[i][2]].push(i);

  /* ---------- فهرس أوائل الحروف من أجوبة البطاقات (لـ«اختر حرفًا») ----------
     الحرف المطلوب هو أول حرف من الجواب (اللي بعد «ج:»)، مش من السؤال. */
  const LETTERS = ['أ', 'ا', 'ب', 'ت', 'ث', 'ج', 'ح', 'خ', 'د', 'ذ', 'ر', 'ز', 'س', 'ش', 'ص', 'ض', 'ط', 'ظ', 'ع', 'غ', 'ف', 'ق', 'ك', 'ل', 'م', 'ن', 'ه', 'و', 'ي'];
  const LETTER_NORM = {
    'أ': 'أ', 'إ': 'أ', 'آ': 'أ', 'ؤ': 'أ', 'ئ': 'أ',
    'ا': 'ا', 'ٱ': 'ا',
    'ة': 'ه', 'ه': 'ه',
    'ى': 'ي', 'ي': 'ي'
  };
  const BY_LETTER = {};
  for (let li = 0; li < LETTERS.length; li++) BY_LETTER[LETTERS[li]] = [];

  function answerFirstLetter(text) {
    let s = String(text || '');
    const gi = s.indexOf('ج:');
    if (gi >= 0) s = s.slice(gi + 2);
    const m = s.match(/[\u0621-\u064A]/);
    if (!m) return null;
    return LETTER_NORM[m[0]] || m[0];
  }
  for (let ci = 0; ci < CARDS.length; ci++) {
    const L = answerFirstLetter(CARDS[ci][0]);
    if (L && BY_LETTER[L]) BY_LETTER[L].push(ci);
  }

  /* اختيار بطاقة حرف: نفضّل بطاقة مش مقفولة، ومن غير ما نقفلها —
     الحرف مش توزيع حصري، فمينفعش يرد «مشغولة» ولا يستهلك البطاقات. */
  function pickFree(env, ids, notId) {
    const pool = (ids.length > 1 && notId !== null && notId !== undefined)
      ? ids.filter(function (id) { return String(id) !== String(notId); })
      : ids.slice();
    function choose(free) {
      const pick = free.length ? free : pool;
      return pick[Math.floor(Math.random() * pick.length)];
    }
    if (!env || !env.DB) return Promise.resolve(choose(pool));
    return env.DB.prepare('SELECT card_id FROM locks WHERE exp > ?1').bind(Date.now()).all()
      .then(function (res) {
        const locked = Object.create(null);
        ((res && res.results) || []).forEach(function (r) { locked[r.card_id] = 1; });
        return choose(pool.filter(function (id) { return !locked[id]; }));
      })
      .catch(function () { return choose(pool); });
  }

  function normLetter(raw) {
    const s = String(raw || '').trim();
    if (!s) return null;
    const ch = s.charAt(0);
    const L = LETTER_NORM[ch] || ch;
    return BY_LETTER[L] ? L : null;
  }

  /* كل بطاقات الموقع — للاختيار العشوائي لما الحرف مفيهوش بطاقات */
  const ALL_IDS = CARDS.map(function (_, i) { return i; });

  /* بطاقة عشوائية من الكتب المختارة (أو من الكل) */
  function pickAny(env, books, notId) {
    const pool = poolFor(books);
    return pickFree(env, pool || ALL_IDS, notId);
  }

  /* بطاقات الحرف داخل الكتب المختارة فقط */
  function letterIds(letter, books) {
    const ids = BY_LETTER[letter] || [];
    const pool = poolFor(books);
    if (!pool) return ids.slice();
    const keep = {};
    for (let i = 0; i < pool.length; i++) keep[pool[i]] = 1;
    return ids.filter(function (id) { return keep[id]; });
  }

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
  function claim(env, sid, books, onlyIds) {
    const now = Date.now();
    const poolIds = (onlyIds && onlyIds.length) ? onlyIds : poolFor(books);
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
      books: BOOKS.map(function (b, i) { return { title: b.title, meta: b.meta, count: COUNTS[i], c: b.c || '', g: b.g || '' }; })
    };
  }

  return {
    claim: claim, cleanup: cleanup, release: release, ensureSchema: ensureSchema,
    normLetter: normLetter, letterIds: letterIds, letters: LETTERS, pickFree: pickFree, pickAny: pickAny,
    cardPayload: cardPayload, metaPayload: metaPayload, bookIds: BOOK_IDS, poolCards: poolCards
  };
}
