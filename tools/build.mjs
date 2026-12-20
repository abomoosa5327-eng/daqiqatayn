/* يبني مجلد dist للرفع المباشر على Cloudflare Pages (وضع _worker.js) */
import { readFileSync, writeFileSync, mkdirSync, cpSync, rmSync } from 'node:fs';

const root = new URL('..', import.meta.url).pathname;
const strip = (f) => readFileSync(root + f, 'utf8').replace(/^export /gm, '');
const data = strip('data.js');
const core = strip('lib/core.js');
const api = strip('lib/api.js');

const router = `
const dealer = makeDealer(CARDS, BOOKS, COUNTS);
const META = dealer.metaPayload();
const api = makeApi(dealer, META);

export default {
  async fetch(request, env) {
    const p = new URL(request.url).pathname;
    if (p === '/api/meta') return api.handleMeta();
    if (p === '/api/deal') return api.handleDeal(request, env);
    if (p === '/api/cards') return api.handleCards(request);
    if (p === '/api/release') return api.handleRelease(request, env);
    if (env.ASSETS) return env.ASSETS.fetch(request);
    return new Response('Not found', { status: 404 });
  }
};
`;

mkdirSync(root + 'dist', { recursive: true });
rmSync(root + 'dist/assets', { recursive: true, force: true });
cpSync(root + 'index.html', root + 'dist/index.html');
cpSync(root + 'assets', root + 'dist/assets', { recursive: true });
writeFileSync(root + 'dist/_worker.js', data + '\n' + core + '\n' + api + '\n' + router);
console.log('dist built');
