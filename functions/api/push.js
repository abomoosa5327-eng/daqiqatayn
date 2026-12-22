import { CARDS } from '../../data.js';

const enc = new TextEncoder();
const dec = new TextDecoder();
const DEFAULT_SUBJECT = 'https://daqiqatayn.pages.dev';

export function b64u(buf) {
  const b = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  let s = '';
  for (let i = 0; i < b.length; i++) s += String.fromCharCode(b[i]);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function unb64u(str) {
  const s = String(str).replace(/-/g, '+').replace(/_/g, '/');
  const pad = s.length % 4 ? '='.repeat(4 - (s.length % 4)) : '';
  const bin = atob(s + pad);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function concat() {
  const parts = Array.prototype.slice.call(arguments);
  let n = 0;
  parts.forEach(function (p) { n += p.length; });
  const out = new Uint8Array(n);
  let off = 0;
  parts.forEach(function (p) { out.set(p, off); off += p.length; });
  return out;
}

let schemaReady = false;

export async function ensureSchema(env) {
  if (schemaReady) return;
  await env.DB.batch([
    env.DB.prepare('CREATE TABLE IF NOT EXISTS push_settings (k TEXT PRIMARY KEY, v TEXT NOT NULL)'),
    env.DB.prepare('CREATE TABLE IF NOT EXISTS push_subs (endpoint TEXT PRIMARY KEY, sub TEXT NOT NULL, ua TEXT, created_at TEXT NOT NULL)')
  ]);
  schemaReady = true;
}

export async function getSetting(env, k) {
  const row = await env.DB.prepare('SELECT v FROM push_settings WHERE k = ?').bind(k).first();
  return row ? row.v : null;
}

export async function setSetting(env, k, v) {
  await env.DB.prepare('INSERT OR REPLACE INTO push_settings (k, v) VALUES (?, ?)').bind(k, v).run();
}

/* توليد المفاتيح مرة واحدة: أول نداء يولّدها ويخزّنها، وكل نداء بعده يقرأها. */
export async function getOrCreateKeys(env) {
  await ensureSchema(env);
  let pub = await getSetting(env, 'vapid_public');
  let priv = await getSetting(env, 'vapid_private');
  let subject = await getSetting(env, 'subject');
  if (pub && priv) {
    return { publicKey: pub, privateJwk: JSON.parse(priv), subject: subject || DEFAULT_SUBJECT };
  }
  const kp = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
  const jwkPriv = await crypto.subtle.exportKey('jwk', kp.privateKey);
  const jwkPub = await crypto.subtle.exportKey('jwk', kp.publicKey);
  const rawPub = concat(new Uint8Array([4]), unb64u(jwkPub.x), unb64u(jwkPub.y));
  const newPub = b64u(rawPub);
  const newPriv = JSON.stringify({ kty: 'EC', crv: 'P-256', x: jwkPriv.x, y: jwkPriv.y, d: jwkPriv.d });
  /* INSERT OR IGNORE: لو نداءان سبقا في نفس اللحظة، أول واحد يفوز ويُقرأ في السطر التالي. */
  await env.DB.batch([
    env.DB.prepare('INSERT OR IGNORE INTO push_settings (k, v) VALUES (?, ?)').bind('vapid_public', newPub),
    env.DB.prepare('INSERT OR IGNORE INTO push_settings (k, v) VALUES (?, ?)').bind('vapid_private', newPriv),
    env.DB.prepare('INSERT OR IGNORE INTO push_settings (k, v) VALUES (?, ?)').bind('subject', DEFAULT_SUBJECT)
  ]);
  pub = await getSetting(env, 'vapid_public');
  priv = await getSetting(env, 'vapid_private');
  subject = await getSetting(env, 'subject');
  return { publicKey: pub, privateJwk: JSON.parse(priv), subject: subject || DEFAULT_SUBJECT };
}

/* ترويسة VAPID: JWT موقّع ES256 على أصل نقطة النهاية. */
export async function vapidHeader(endpoint, keys) {
  const aud = new URL(endpoint).origin;
  const head = b64u(enc.encode(JSON.stringify({ typ: 'JWT', alg: 'ES256' })));
  const body = b64u(enc.encode(JSON.stringify({
    aud: aud,
    exp: Math.floor(Date.now() / 1000) + 12 * 3600,
    sub: keys.subject || DEFAULT_SUBJECT
  })));
  const input = head + '.' + body;
  const key = await crypto.subtle.importKey('jwk', keys.privateJwk, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, enc.encode(input));
  return 'vapid t=' + input + '.' + b64u(sig) + ',k=' + keys.publicKey;
}

/* تشفير الحمولة: aes128gcm كما في RFC 8291. */
export async function encryptPayload(subscription, text) {
  const uaPub = unb64u(subscription.keys.p256dh);
  const authSecret = unb64u(subscription.keys.auth);
  const asKeys = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
  const asPub = new Uint8Array(await crypto.subtle.exportKey('raw', asKeys.publicKey));
  const uaKey = await crypto.subtle.importKey('raw', uaPub, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
  const ecdh = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: uaKey }, asKeys.privateKey, 256));
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const keyInfo = concat(enc.encode('WebPush: info'), new Uint8Array([0]), uaPub, asPub);
  const ikm = await crypto.subtle.importKey('raw', ecdh, 'HKDF', false, ['deriveBits']);
  const prk = new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt: authSecret, info: keyInfo }, ikm, 256));
  const prkKey = await crypto.subtle.importKey('raw', prk, 'HKDF', false, ['deriveBits']);
  const cek = new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt: salt, info: concat(enc.encode('Content-Encoding: aes128gcm'), new Uint8Array([0])) }, prkKey, 128));
  const nonce = new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt: salt, info: concat(enc.encode('Content-Encoding: nonce'), new Uint8Array([0])) }, prkKey, 96));
  const plain = concat(enc.encode(text), new Uint8Array([2]));
  const cekKey = await crypto.subtle.importKey('raw', cek, { name: 'AES-GCM' }, false, ['encrypt']);
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce, tagLength: 128 }, cekKey, plain));
  const rs = new Uint8Array(4);
  new DataView(rs.buffer).setUint32(0, 4096);
  return concat(salt, rs, new Uint8Array([asPub.length]), asPub, ct);
}

export async function sendPush(subscription, payload, keys) {
  const body = await encryptPayload(subscription, JSON.stringify(payload));
  const auth = await vapidHeader(subscription.endpoint, keys);
  let res;
  try {
    res = await fetch(subscription.endpoint, {
      method: 'POST',
      headers: {
        'Authorization': auth,
        'Content-Encoding': 'aes128gcm',
        'Content-Type': 'application/octet-stream',
        'TTL': '43200',
        'Urgency': 'normal'
      },
      body: body
    });
  } catch (e) {
    return { status: 0, ok: false, error: String(e && e.message || e).slice(0, 120) };
  }
  let text = '';
  if (!res.ok) { try { text = (await res.text()).slice(0, 160); } catch (e) { text = ''; } }
  return { status: res.status, ok: res.ok, error: text };
}

/* التحقق من هوية GitHub Actions عبر OIDC — بلا أي سر مشترك. */
export async function verifyGithubOidc(token, repo, ref) {
  if (!token || token.split('.').length !== 3) return false;
  const parts = token.split('.');
  let header, claims;
  try {
    header = JSON.parse(dec.decode(unb64u(parts[0])));
    claims = JSON.parse(dec.decode(unb64u(parts[1])));
  } catch (e) { return false; }
  if (header.alg !== 'RS256') return false;
  const jwks = await (await fetch('https://token.actions.githubusercontent.com/.well-known/jwks')).json();
  const jwk = (jwks.keys || []).filter(function (k) { return k.kid === header.kid; })[0];
  if (!jwk) return false;
  const key = await crypto.subtle.importKey(
    'jwk',
    { kty: jwk.kty, n: jwk.n, e: jwk.e, alg: 'RS256', ext: true },
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
    false,
    ['verify']
  );
  const ok = await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, unb64u(parts[2]), enc.encode(parts[0] + '.' + parts[1]));
  if (!ok) return false;
  const now = Math.floor(Date.now() / 1000);
  if (!claims.exp || claims.exp < now - 60) return false;
  if (claims.iss !== 'https://token.actions.githubusercontent.com') return false;
  if (repo && claims.repository !== repo) return false;
  if (ref && claims.ref !== ref) return false;
  return true;
}


/* ================= المسارات =================
   GET  /api/push?action=key     المفتاح العام (ويولّد المفاتيح أول مرة)
   POST /api/push {action:sub}   تخزين اشتراك
   POST /api/push {action:unsub} حذف اشتراك
   GET  /api/push?action=status  عدّاد فقط
   POST /api/push {action:send}  إرسال بطاقة قصيرة (GitHub OIDC أو توكن في D1)     */


const REPO = 'abomoosa5327-eng/daqiqatayn';

function json(obj, status) {
  return new Response(JSON.stringify(obj), {
    status: status || 200,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }
  });
}

function pickShortCard() {
  const pool = CARDS.filter(function (c) {
    const t = String(c[0] || '');
    return t.length > 0 && t.length <= 140 && t.indexOf('\n') === -1;
  });
  if (!pool.length) return 'فائدة جديدة في دقيقتين';
  return String(pool[Math.floor(Math.random() * pool.length)][0]);
}

async function authorised(request, env) {
  const auth = request.headers.get('authorization') || '';
  const bearer = auth.replace(/^Bearer\s+/i, '');
  if (bearer && await verifyGithubOidc(bearer, REPO, 'refs/heads/main')) return true;
  const token = request.headers.get('x-push-token') || '';
  if (token) {
    const stored = await getSetting(env, 'send_token');
    if (stored && token === stored) return true;
  }
  return false;
}

export async function onRequestGet(context) {
  const env = context.env;
  if (!env || !env.DB) return json({ ok: false, error: 'no_db' }, 500);
  const seg = new URL(context.request.url).searchParams.get('action') || '';
  try {
    if (seg === 'key') {
      const keys = await getOrCreateKeys(env);
      return json({ ok: true, key: keys.publicKey });
    }
    if (seg === 'status') {
      await ensureSchema(env);
      const pub = await getSetting(env, 'vapid_public');
      const row = await env.DB.prepare('SELECT COUNT(*) AS n FROM push_subs').first();
      return json({ ok: true, keys: !!pub, subs: row ? row.n : 0 });
    }
    return json({ ok: false, error: 'not_found' }, 404);
  } catch (e) {
    return json({ ok: false, error: 'failed' }, 500);
  }
}

export async function onRequestPost(context) {
  const env = context.env;
  if (!env || !env.DB) return json({ ok: false, error: 'no_db' }, 500);
  const request = context.request;
  let body = null;
  try { body = await request.json(); } catch (e) { body = null; }
  const seg = (body && body.action) || new URL(request.url).searchParams.get('action') || '';
  try {
    if (seg === 'sub') {
      const sub = body && body.subscription;
      if (!sub || typeof sub.endpoint !== 'string' || !/^https:\/\//.test(sub.endpoint)) return json({ ok: false, error: 'bad_endpoint' }, 400);
      if (!sub.keys || typeof sub.keys.p256dh !== 'string' || typeof sub.keys.auth !== 'string') return json({ ok: false, error: 'bad_keys' }, 400);
      if (sub.endpoint.length > 800) return json({ ok: false, error: 'endpoint_too_long' }, 400);
      await ensureSchema(env);
      const ua = (request.headers.get('user-agent') || '').slice(0, 120);
      await env.DB.prepare('INSERT OR REPLACE INTO push_subs (endpoint, sub, ua, created_at) VALUES (?, ?, ?, ?)')
        .bind(sub.endpoint, JSON.stringify({ endpoint: sub.endpoint, keys: { p256dh: sub.keys.p256dh, auth: sub.keys.auth } }), ua, new Date().toISOString())
        .run();
      return json({ ok: true });
    }
    if (seg === 'unsub') {
      const endpoint = body && body.endpoint;
      if (typeof endpoint !== 'string' || !endpoint) return json({ ok: false, error: 'bad_endpoint' }, 400);
      await ensureSchema(env);
      await env.DB.prepare('DELETE FROM push_subs WHERE endpoint = ?').bind(endpoint).run();
      return json({ ok: true });
    }
    if (seg === 'send') {
      await ensureSchema(env);
      if (!(await authorised(request, env))) return json({ ok: false, error: 'unauthorised' }, 401);
      const keys = await getOrCreateKeys(env);
      const rows = await env.DB.prepare('SELECT endpoint, sub FROM push_subs').all();
      const subs = rows.results || [];
      const text = pickShortCard();
      const results = [];
      let sent = 0, failed = 0;
      for (const row of subs) {
        let sub;
        try { sub = JSON.parse(row.sub); } catch (e) { continue; }
        const r = await sendPush(sub, { title: 'دقيقتين', body: text, url: '/' }, keys);
        if (r.ok) sent++; else failed++;
        if (r.status === 404 || r.status === 410) {
          await env.DB.prepare('DELETE FROM push_subs WHERE endpoint = ?').bind(row.endpoint).run();
        }
        results.push({ host: new URL(row.endpoint).host, status: r.status, error: (r.error || '').slice(0, 80) });
      }
      return json({ ok: true, total: subs.length, sent: sent, failed: failed, results: results });
    }
    return json({ ok: false, error: 'not_found' }, 404);
  } catch (e) {
    return json({ ok: false, error: 'failed' }, 500);
  }
}
