/* إشعارات الفوائد (Web Push) بلا أي سر في الملفات: المفاتيح تُولَّد مرة واحدة وتُحفظ في قاعدة البيانات.

   GET  ?action=key      المفتاح العام
   GET  ?action=status   عدد المشتركين
   POST ?action=sub      { subscription }  تخزين اشتراك
   POST ?action=unsub    { endpoint }      حذف اشتراك
   POST ?action=send     إرسال فائدة قصيرة: دفعة من ٤٠ مشتركًا، وفي الرد next لطلب الدفعة التالية.
                         لا يُقبل إلا من GitHub Actions لهذا المستودع، أو برمز محفوظ في قاعدة البيانات. */
import { parseBook } from '../../assets/js/book-format.js';

const REPO = 'abomoosa5327-eng/daqiqatayn';
const AUDIENCE = 'daqiqatayn';
const SUBJECT = 'https://daqiqatayn.pages.dev';
const GITHUB = 'https://token.actions.githubusercontent.com';
const BATCH = 40;              // حد الطلبات الخارجية في الخطة المجانية ٥٠ لكل نداء
const SERVICES = /(^|\.)(googleapis\.com|push\.services\.mozilla\.com|push\.apple\.com|notify\.windows\.com)$/;

const encoder = new TextEncoder();
const utf8 = (text) => encoder.encode(text);
const P256 = { name: 'ECDSA', namedCurve: 'P-256' };

const json = (body, status = 200) => new Response(JSON.stringify(body), {
  status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }
});
const fail = (error, status) => json({ ok: false, error }, status);

function toB64(buffer) {
  return btoa(String.fromCharCode(...new Uint8Array(buffer))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function fromB64(text) {
  return Uint8Array.from(atob(String(text).replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
}
function concat(...parts) {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) { out.set(p, at); at += p.length; }
  return out;
}

/* ---------- قاعدة البيانات ---------- */
let schemaReady = false;
async function prepareDb(db) {
  if (schemaReady) return;
  await db.batch([
    db.prepare('CREATE TABLE IF NOT EXISTS push_settings (k TEXT PRIMARY KEY, v TEXT NOT NULL)'),
    db.prepare('CREATE TABLE IF NOT EXISTS push_subs (endpoint TEXT PRIMARY KEY, sub TEXT NOT NULL, ua TEXT, created_at TEXT NOT NULL)')
  ]);
  schemaReady = true;
}

async function settings(db) {
  const { results } = await db.prepare('SELECT k, v FROM push_settings').all();
  return Object.fromEntries(results.map((r) => [r.k, r.v]));
}

/* أول نداء يولّد المفاتيح، وINSERT OR IGNORE يجعل الأول هو الباقي لو سبق نداءان معًا */
async function vapidKeys(db) {
  let saved = await settings(db);
  if (!saved.vapid_public || !saved.vapid_private) {
    const pair = await crypto.subtle.generateKey(P256, true, ['sign', 'verify']);
    const { x, y, d } = await crypto.subtle.exportKey('jwk', pair.privateKey);
    const add = db.prepare('INSERT OR IGNORE INTO push_settings (k, v) VALUES (?, ?)');
    await db.batch([
      add.bind('vapid_public', toB64(await crypto.subtle.exportKey('raw', pair.publicKey))),
      add.bind('vapid_private', JSON.stringify({ kty: 'EC', crv: 'P-256', x, y, d })),
      add.bind('subject', SUBJECT)
    ]);
    saved = await settings(db);
  }
  return { publicKey: saved.vapid_public, privateJwk: JSON.parse(saved.vapid_private), subject: saved.subject || SUBJECT };
}

/* ---------- الإرسال ---------- */
/* ترويسة VAPID واحدة لكل خدمة إشعارات، لا لكل مشترك */
async function vapidHeader(origin, keys) {
  const part = (o) => toB64(utf8(JSON.stringify(o)));
  const input = `${part({ typ: 'JWT', alg: 'ES256' })}.${part({ aud: origin, exp: Math.floor(Date.now() / 1000) + 43200, sub: keys.subject })}`;
  const key = await crypto.subtle.importKey('jwk', keys.privateJwk, P256, false, ['sign']);
  const sig = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, utf8(input));
  return `vapid t=${input}.${toB64(sig)},k=${keys.publicKey}`;
}

async function hkdf(secret, salt, info, bytes) {
  const key = await crypto.subtle.importKey('raw', secret, 'HKDF', false, ['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, key, bytes * 8));
}

/* تشفير aes128gcm كما في RFC 8291 */
async function encrypt({ keys }, text) {
  const theirs = fromB64(keys.p256dh), curve = { name: 'ECDH', namedCurve: 'P-256' };
  const pair = await crypto.subtle.generateKey(curve, true, ['deriveBits']);
  const ours = new Uint8Array(await crypto.subtle.exportKey('raw', pair.publicKey));
  const peer = await crypto.subtle.importKey('raw', theirs, curve, false, []);
  const shared = await crypto.subtle.deriveBits({ name: 'ECDH', public: peer }, pair.privateKey, 256);
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const secret = await hkdf(shared, fromB64(keys.auth), concat(utf8('WebPush: info\0'), theirs, ours), 32);
  const key = await crypto.subtle.importKey('raw', await hkdf(secret, salt, utf8('Content-Encoding: aes128gcm\0'), 16), 'AES-GCM', false, ['encrypt']);
  const iv = await hkdf(secret, salt, utf8('Content-Encoding: nonce\0'), 12);
  const body = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, concat(utf8(text), new Uint8Array([2]))));
  return concat(salt, new Uint8Array([0, 0, 16, 0, ours.length]), ours, body);
}

async function deliver(row, payload, headerFor) {
  try {
    const sub = JSON.parse(row.sub), url = new URL(sub.endpoint);
    if (!SERVICES.test(url.hostname)) return 410;            // عنوان ليس لخدمة إشعارات: يُحذف
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        Authorization: await headerFor(url.origin), 'Content-Encoding': 'aes128gcm',
        'Content-Type': 'application/octet-stream', TTL: '43200', Urgency: 'normal'
      },
      body: await encrypt(sub, payload),
      signal: AbortSignal.timeout(10000)
    });
    await res.body?.cancel();
    return res.status;
  } catch { return 0; }
}

/* فائدة من كتب القسم العام في سطر واحد لا يزيد على ١٤٠ حرفًا */
async function shortCard(env, origin) {
  const get = (path) => env.ASSETS.fetch(new URL(path, origin));
  const files = (await (await get('/data/books.json')).json()).filter((b) => !b.g).flatMap((b) => b.f);
  for (let attempt = 0; attempt < 3; attempt++) {
    let at = Math.random() * files.reduce((sum, f) => sum + f[1], 0);
    const [name] = files.find((f) => (at -= f[1]) < 0) || files[0];
    const short = parseBook(await (await get(`/books/${name}.txt`)).text()).cards.filter((c) => c.text.length <= 140 && !c.text.includes('\n'));
    if (short.length) return short[Math.floor(Math.random() * short.length)].text;
  }
  return 'فائدة جديدة في دقيقتين';
}

/* ---------- من يحق له الإرسال ---------- */
async function fromGithub(token) {
  try {
    const [head, body, signature] = token.split('.');
    const read = (part) => JSON.parse(new TextDecoder().decode(fromB64(part)));
    const { alg, kid } = read(head), claims = read(body), now = Date.now() / 1000;
    if (alg !== 'RS256' || claims.iss !== GITHUB || claims.aud !== AUDIENCE) return false;
    if (claims.repository !== REPO || claims.ref !== 'refs/heads/main') return false;
    if (!(claims.exp > now - 60) || claims.nbf > now + 60) return false;
    const { keys } = await (await fetch(`${GITHUB}/.well-known/jwks`)).json();
    const jwk = keys.find((k) => k.kid === kid);
    if (!jwk) return false;
    const rsa = { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' };
    const key = await crypto.subtle.importKey('jwk', { kty: jwk.kty, n: jwk.n, e: jwk.e }, rsa, false, ['verify']);
    return await crypto.subtle.verify(rsa, key, fromB64(signature), utf8(`${head}.${body}`));
  } catch { return false; }
}

async function allowed(request, db) {
  const token = request.headers.get('x-push-token');
  if (token) return token === (await settings(db)).send_token;
  const bearer = (request.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  return !!bearer && fromGithub(bearer);
}

/* ---------- المسارات ---------- */
const GET = {
  key: async ({ env }) => json({ ok: true, key: (await vapidKeys(env.DB)).publicKey }),
  status: async ({ env }) => json({
    ok: true, keys: !!(await settings(env.DB)).vapid_public,
    subs: await env.DB.prepare('SELECT COUNT(*) AS n FROM push_subs').first('n')
  })
};

const POST = {
  async sub({ env, request }, { subscription: s }) {
    let host = '';
    try { const url = new URL(s.endpoint); host = url.protocol === 'https:' ? url.hostname : ''; } catch { /* عنوان غير صحيح */ }
    if (!SERVICES.test(host) || s.endpoint.length > 800) return fail('bad_endpoint', 400);
    try { if (fromB64(s.keys.p256dh).length !== 65 || fromB64(s.keys.auth).length !== 16) throw 0; } catch { return fail('bad_keys', 400); }
    const { endpoint, keys: { p256dh, auth } } = s;
    await env.DB.prepare('INSERT OR REPLACE INTO push_subs (endpoint, sub, ua, created_at) VALUES (?, ?, ?, ?)')
      .bind(endpoint, JSON.stringify({ endpoint, keys: { p256dh, auth } }), (request.headers.get('user-agent') || '').slice(0, 120), new Date().toISOString()).run();
    return json({ ok: true });
  },

  async unsub({ env }, { endpoint }) {
    if (!endpoint || typeof endpoint !== 'string') return fail('bad_endpoint', 400);
    await env.DB.prepare('DELETE FROM push_subs WHERE endpoint = ?').bind(endpoint).run();
    return json({ ok: true });
  },

  async send({ env, request }, body) {
    if (!(await allowed(request, env.DB))) return fail('unauthorised', 401);
    const { results: rows } = await env.DB.prepare('SELECT rowid AS id, endpoint, sub FROM push_subs WHERE rowid > ? ORDER BY rowid LIMIT ?')
      .bind(Number(body.next) || 0, BATCH).all();
    const text = typeof body.text === 'string' && body.text.length <= 200 && body.text || await shortCard(env, request.url);
    const keys = await vapidKeys(env.DB), headers = new Map();
    const headerFor = (origin) => headers.get(origin) || headers.set(origin, vapidHeader(origin, keys)).get(origin);
    const payload = JSON.stringify({ title: 'دقيقتين', body: text });
    const codes = await Promise.all(rows.map((row) => deliver(row, payload, headerFor)));
    const gone = rows.filter((_, i) => codes[i] === 404 || codes[i] === 410);
    if (gone.length) await env.DB.batch(gone.map((r) => env.DB.prepare('DELETE FROM push_subs WHERE endpoint = ?').bind(r.endpoint)));
    const sent = codes.filter((c) => c >= 200 && c < 300).length;
    return json({
      ok: true, total: rows.length, sent, failed: rows.length - sent, removed: gone.length, codes: [...new Set(codes)], text,
      next: rows.length === BATCH ? rows[rows.length - 1].id : null
    });
  }
};

async function run(context, routes, readBody) {
  if (!context.env.DB) return fail('no_db', 500);
  try {
    const body = readBody ? await context.request.json().catch(() => null) || {} : {};
    const action = new URL(context.request.url).searchParams.get('action') || body.action;
    if (!Object.hasOwn(routes, action)) return fail('not_found', 404);
    await prepareDb(context.env.DB);
    return await routes[action](context, body);
  } catch (err) {
    console.error(err);
    return fail('failed', 500);
  }
}

export const onRequestGet = (context) => run(context, GET, false);
export const onRequestPost = (context) => run(context, POST, true);
