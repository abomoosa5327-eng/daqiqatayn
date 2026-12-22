/* يبني مجلد dist للرفع المباشر على Cloudflare Pages (وضع _worker.js) */
import { readFileSync, writeFileSync, mkdirSync, cpSync, rmSync, readdirSync } from 'node:fs';

const root = new URL('..', import.meta.url).pathname;
const strip = (f) => readFileSync(root + f, 'utf8').replace(/^export /gm, '');

/* بطاقات الكتب مقسومة على data/p*.js: نجمعها كلها في ملف واحد للعامل */
const parts = readdirSync(root + 'data')
  .filter((f) => /^p\d+\.js$/.test(f))
  .sort((a, b) => parseInt(a.slice(1), 10) - parseInt(b.slice(1), 10))
  .map((f) => strip('data/' + f))
  .join('\n');

/* data.js بعد حذف سطور الاستيراد والتصدير يبقى فيه تعريف CARDS فقط */
const data = strip('data.js')
  .replace(/^import[^\n]*\n/gm, '')
  .replace(/^\{[^\n]*\};\s*$/gm, '')
  .trim();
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
writeFileSync(root + 'dist/_worker.js', parts + '\n' + data + '\n' + core + '\n' + api + '\n' + router);
console.log('dist built');
