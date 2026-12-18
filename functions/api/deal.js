import { CARDS, SECTIONS, COUNTS } from '../../data.js';
import { makeDealer, json } from '../../lib/core.js';

const dealer = makeDealer(CARDS, SECTIONS, COUNTS);
const meta = dealer.metaPayload();

export async function onRequestGet(context) {
  const { request, env } = context;
  const url = new URL(request.url);
  const pos = parseInt(url.searchParams.get('pos') || '0', 10);
  const secRaw = url.searchParams.get('sec');
  const sid = (url.searchParams.get('sid') || 'anon').slice(0, 64);

  let sec = null;
  if (secRaw !== null && secRaw !== '' && secRaw !== 'all') {
    sec = parseInt(secRaw, 10);
    if (!(sec >= 0 && sec < meta.sections.length)) return json({ ok: false, error: 'bad_section' }, 400);
  }
  const poolSize = sec === null ? meta.total : meta.sections[sec].count;
  if (!(pos >= 1 && pos <= poolSize)) return json({ ok: false, error: 'bad_pos' }, 400);

  try {
    await dealer.ensureSchema(env);
    if (Math.random() < 0.25) dealer.cleanup(env);
    const idx = await dealer.claim(env, sid, sec);
    if (idx === null) return json({ ok: false, error: 'busy' }, 409);
    return json(dealer.cardPayload(idx, pos), 200, { 'cache-control': 'no-store' });
  } catch (err) {
    return json({ ok: false, error: 'server', detail: String(err && err.message || err) }, 500);
  }
}
