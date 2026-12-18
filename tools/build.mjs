/* يبني مجلد dist للرفع المباشر على Cloudflare Pages (وضع _worker.js) */
import { readFileSync, writeFileSync, mkdirSync, cpSync, rmSync } from 'node:fs';

const root = new URL('..', import.meta.url).pathname;
const data = readFileSync(root + 'data.js', 'utf8').replace(/^export /gm, '');
const core = readFileSync(root + 'lib/core.js', 'utf8').replace(/^export /gm, '');

const router = `
const dealer = makeDealer(CARDS, SECTIONS, COUNTS);
const META = dealer.metaPayload();

async function handleDeal(request, env) {
  const url = new URL(request.url);
  const pos = parseInt(url.searchParams.get('pos') || '0', 10);
  const secRaw = url.searchParams.get('sec');
  const sid = (url.searchParams.get('sid') || 'anon').slice(0, 64);
  let sec = null;
  if (secRaw !== null && secRaw !== '' && secRaw !== 'all') {
    sec = parseInt(secRaw, 10);
    if (!(sec >= 0 && sec < META.sections.length)) return json({ ok: false, error: 'bad_section' }, 400);
  }
  const poolSize = sec === null ? META.total : META.sections[sec].count;
  if (!(pos >= 1 && pos <= poolSize)) return json({ ok: false, error: 'bad_pos' }, 400);
  try {
    await dealer.ensureSchema(env);
    if (Math.random() < 0.25) dealer.cleanup(env);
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

export default {
  async fetch(request, env) {
    const p = new URL(request.url).pathname;
    if (p === '/api/meta') return json(META, 200, { 'cache-control': 'public, max-age=300' });
    if (p === '/api/deal') return handleDeal(request, env);
    if (p === '/api/release') return handleRelease(request, env);
    if (env.ASSETS) return env.ASSETS.fetch(request);
    return new Response('Not found', { status: 404 });
  }
};
`;

mkdirSync(root + 'dist', { recursive: true });
rmSync(root + 'dist/assets', { recursive: true, force: true });
cpSync(root + 'index.html', root + 'dist/index.html');
cpSync(root + 'assets', root + 'dist/assets', { recursive: true });
writeFileSync(root + 'dist/_worker.js', data + '\n' + core + '\n' + router);
console.log('dist built');
