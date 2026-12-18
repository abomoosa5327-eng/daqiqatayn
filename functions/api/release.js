import { CARDS, SECTIONS, COUNTS } from '../../data.js';
import { makeDealer, json } from '../../lib/core.js';

const dealer = makeDealer(CARDS, SECTIONS, COUNTS);

export async function onRequestPost(context) {
  const { request, env } = context;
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
