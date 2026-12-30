/* أداة البناء: تقرأ كتب مجلد books وتتحقق منها، ثم تكتب ما يحتاجه الموقع.
   التشغيل: node tools/build.mjs        (ومع --check: فحص بلا كتابة)

   تكتب:
     data/books.json        قائمة الكتب وأعداد فوائدها
     data/letters.json      أول حرف من كل جواب، لشاشة «اختر حرفًا»
     sw-files.js            الملفات التي تُحفظ للعمل بلا اتصال
     رقم النسخة             في sw.js و assets/js/version.js
   لا تعتمد على أي حزمة خارجية. */
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parseBook } from '../assets/js/book-format.js';
import { firstLetter } from '../assets/js/card-text.js';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const CHECK = process.argv.includes('--check');
const SECTIONS = { '': '', 'عام': '', 'مواسم': 'm' };
const COLORS = ['#1E5B3A', '#0B3A6C', '#8A6D3B', '#7A2E3A', '#2E7D52', '#6C4BA6', '#B5762A', '#2A5C7A'];
const errors = [], warnings = [];
const read = (file) => readFileSync(ROOT + file, 'utf8');
const hash = (data) => createHash('sha256').update(data).digest('hex').slice(0, 10);
const list = (dir) => readdirSync(ROOT + dir).filter((f) => !f.startsWith('.')).sort();

/* ---------- الكتب: ‏061.txt كتاب، و061-2.txt تتمته إن كان كبيرًا ---------- */
const parts = new Map();
for (const file of list('books')) {
  const m = /^(\d{3})(?:-(\d+))?\.txt$/.exec(file);
  if (!m) { errors.push(`books/${file}: اسم الملف يجب أن يكون ثلاثة أرقام ثم .txt، مثل 061.txt (وتتمته 061-2.txt)`); continue; }
  const n = Number(m[1]);
  if (!parts.has(n)) parts.set(n, []);
  parts.get(n).push({ name: file.slice(0, -4), order: Number(m[2] || 1) });
}

const books = [], letters = {};
for (const [n, files] of [...parts].sort((a, b) => a[0] - b[0])) {
  files.sort((a, b) => a.order - b.order);
  if (files[0].order !== 1) { errors.push(`books/${files[0].name}.txt: تتمة لكتاب لا يوجد ملفه الأول`); continue; }
  const entry = { n, t: '', f: [] }, seen = new Map();
  let section = '', length = 0, count = 0, first = '';
  for (const { name, order } of files) {
    const where = `books/${name}.txt`, raw = read(where), book = parseBook(raw);
    if (order === 1) {
      if (!book.title) errors.push(`${where}: سطر «العنوان:» ناقص`);
      if (!(book.section in SECTIONS)) errors.push(`${where}: القسم «${book.section}» غير معروف، والمتاح: عام، مواسم`);
      if (book.color && !/^#[0-9a-fA-F]{6}$/.test(book.color)) errors.push(`${where}: اللون «${book.color}» غير صحيح، والصواب مثل #1E5B3A`);
      entry.t = book.title;
      if (book.meta) entry.m = book.meta;
      entry.k = book.color || COLORS[n % COLORS.length];
      section = SECTIONS[book.section];
    }
    if (!book.cards.length) errors.push(`${where}: لا توجد فيه بطاقات (كل بطاقة تبدأ بسطر ###)`);
    if (raw.includes('\uFFFD')) errors.push(`${where}: الملف ليس محفوظًا بترميز UTF-8`);
    if (Buffer.byteLength(raw) > 250 * 1024) warnings.push(`${where}: حجمه أكبر من 250 كيلوبايت، والأفضل نقل نصفه إلى ${String(n).padStart(3, '0')}-${order + 1}.txt`);

    for (const c of book.cards) {
      const at = `${where}، البطاقة ${++count} («${c.text.slice(0, 30).replace(/\n/g, ' ')}…»)`;
      if (!c.src) warnings.push(`${at}: بلا مصدر`);
      if (c.text.length > 700) warnings.push(`${at}: النص طويل (${c.text.length} حرفًا)، فسيصغر خطه`);
      for (const [a, b] of ['﴿﴾', '«»', '()', '[]']) {
        if (c.text.split(a).length !== c.text.split(b).length) warnings.push(`${at}: علامة ${a}${b} غير مغلقة`);
      }
      if (seen.has(c.text)) warnings.push(`${at}: مكررة مع البطاقة ${seen.get(c.text)} من الكتاب نفسه`);
      else seen.set(c.text, count);
      length += c.text.length;
      first += firstLetter(c.text) || '-';
    }
    entry.f.push([name, book.cards.length, hash(raw)]);
  }
  if (section) entry.g = section;
  entry.a = Math.round(length / (count || 1));
  books.push(entry);
  letters[n] = first;
}

const total = books.reduce((sum, b) => sum + b.f.reduce((s, p) => s + p[1], 0), 0);
if (!books.some((b) => !b.g)) errors.push('books: لا يوجد كتاب واحد في القسم العام');
warnings.forEach((w) => console.warn('تنبيه  ' + w));
errors.forEach((e) => console.error('خطأ    ' + e));
if (errors.length) { console.error(`\nلم يكتمل البناء: عدد الأخطاء ${errors.length}.`); process.exit(1); }
console.log(`الكتب: ${books.length}، الفوائد: ${total}، التنبيهات: ${warnings.length}`);
if (CHECK) process.exit(0);

mkdirSync(ROOT + 'data', { recursive: true });
writeFileSync(ROOT + 'data/books.json', JSON.stringify(books).replace(/\},\{/g, '},\n{') + '\n');
writeFileSync(ROOT + 'data/letters.json', JSON.stringify(letters).replace(/","/g, '",\n"') + '\n');

/* ---------- النسخة والملفات التي تُحفظ للعمل بلا اتصال ---------- */
/* الخط الكامل (full) لا يُحفظ سلفًا: لا يُطلب إلا لحرف نادر */
const fonts = [...read('assets/css/style.css').matchAll(/url\(\.\.\/fonts\/([^)]+\.woff2)\)/g)].map((m) => m[1]).filter((f) => !f.includes('-full'));
const core = [
  ...list('assets/css').map((f) => `assets/css/${f}`),
  ...list('assets/js').map((f) => `assets/js/${f}`),
  ...list('assets/img').filter((f) => /^(logo\.|logo-192|qr|site-|favicon)/.test(f)).map((f) => `assets/img/${f}`),
  ...fonts.map((f) => `assets/fonts/${f}`),
  'assets/site.webmanifest', 'data/books.json', 'data/letters.json'
];
const WORKER = /^const VERSION = '.*';$/m, PAGE = 'assets/js/version.js';
const worker = read('sw.js');
const version = hash([
  hash(read('index.html')), hash(worker.replace(WORKER, '')),
  ...core.filter((f) => f !== PAGE).map((f) => f + hash(readFileSync(ROOT + f)))
].join());
writeFileSync(ROOT + PAGE, `/* يكتبه tools/build.mjs، فلا تعدّله يدويًا */\nexport const VERSION = '${version}';\n`);
writeFileSync(ROOT + 'sw.js', worker.replace(WORKER, `const VERSION = '${version}';`));
writeFileSync(ROOT + 'sw-files.js', `/* يكتبه tools/build.mjs، فلا تعدّله يدويًا */
self.DQ_CORE = ${JSON.stringify(['', ...core], null, 1)};
self.DQ_BOOKS = ${JSON.stringify(books.flatMap((b) => b.f.map(([name, , h]) => `books/${name}.txt?v=${h}`)), null, 1)};
`);
const size = core.reduce((sum, f) => sum + statSync(ROOT + f).size, 0);
console.log(`النسخة: ${version}، ملفات الواجهة: ${core.length + 1} (${Math.round(size / 1024)} كيلوبايت)`);
