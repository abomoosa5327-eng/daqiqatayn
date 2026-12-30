/* الكتب والبطاقات: القائمة ملف صغير واحد، ونص كل كتاب يُحمَّل عند الحاجة إليه فقط */
import { load, save } from './util.js';
import { parseBook } from './book-format.js';

export let books = [];         // { n رقم, t عنوان, m تعريف, k لون, g قسم, c عدد, a متوسط الطول, f أجزاء الملف }
const byNumber = new Map();
const parts = new Map();       // ملف ← وعد ببطاقاته
let indexJob = null, lettersJob = null;

async function get(url, as) {
  for (let attempt = 0; ; attempt++) {
    const stop = new AbortController();
    const timer = setTimeout(() => stop.abort(), 15000);
    try {
      const res = await fetch(url, { signal: stop.signal });
      if (!res.ok) throw new Error(`${url} ${res.status}`);
      return await res[as]();
    } catch (err) {
      if (attempt) throw err;
    } finally { clearTimeout(timer); }
  }
}

/* قائمة الكتب: تُطلب مرة، وإن فشلت أُعيد طلبها عند أول ضغطة تالية */
export function ready() {
  indexJob ||= get('data/books.json', 'json').then((list) => {
    books = list.map((b) => ({ ...b, c: b.f.reduce((sum, p) => sum + p[1], 0) }));
    books.forEach((b) => byNumber.set(b.n, b));
  }).catch((err) => { indexJob = null; throw err; });
  return indexJob;
}

const letters = () => (lettersJob ||= get('data/letters.json', 'json').catch((err) => { lettersJob = null; throw err; }));

function loadPart([file, , hash]) {
  if (!parts.has(file)) {
    const job = get(`books/${file}.txt?v=${hash}`, 'text').then((raw) => parseBook(raw).cards);
    job.catch(() => parts.delete(file));
    parts.set(file, job);
  }
  return parts.get(file);
}

/* بطاقة واحدة من كتاب، بترتيبها فيه ابتداءً من صفر */
export async function card(n, i) {
  let at = i;
  for (const part of byNumber.get(n).f) {
    if (at < part[1]) {
      const c = (await loadPart(part))[at];
      return { ...c, id: `${n}-${i + 1}` };
    }
    at -= part[1];
  }
  throw new Error('no card');
}

/* ---------- الكتب المختارة ---------- */
export const SEASONS = 'm';                                  // المواسم والمناسبات: لا تُختار من تلقاء نفسها
const isMain = (b) => b.g !== SEASONS;
export const booksOf = (seasons) => books.filter((b) => isMain(b) !== seasons);

/* يُحفظ «كل الكتب» بهذا المعنى لا بقائمة أرقام، فالكتاب الجديد يدخل وحده لمن اختار الكل */
export function readSelection(key) {
  const saved = load(key);
  let main = 'all', extra = [];
  if (Array.isArray(saved)) {                                // صيغة الموقع القديمة: ترتيب الكتاب من صفر
    const list = saved.map((i) => i + 1);
    const oldMain = books.filter((b) => isMain(b) && b.n <= 60);
    main = oldMain.every((b) => list.includes(b.n)) ? 'all' : list;
    extra = list;
  } else if (saved?.v === 2) ({ main, extra } = saved);
  const chosen = books.filter((b) => (isMain(b) ? main === 'all' || main.includes(b.n) : extra.includes(b.n)));
  return (chosen.length ? chosen : booksOf(false)).map((b) => b.n);
}

export function saveSelection(key, list) {
  const main = booksOf(false);
  save(key, {
    v: 2,
    main: main.every((b) => list.includes(b.n)) ? 'all' : main.filter((b) => list.includes(b.n)).map((b) => b.n),
    extra: booksOf(true).filter((b) => list.includes(b.n)).map((b) => b.n)
  });
}

/* بطاقات مجموعة من الكتب كأنها صف واحد مرقم من صفر */
export class Pool {
  constructor(list) {
    this.books = books.filter((b) => list.includes(b.n));
    this.starts = [];
    this.total = 0;
    for (const b of this.books) { this.starts.push(this.total); this.total += b.c; }
  }
  locate(index) {
    let lo = 0, hi = this.books.length - 1;
    while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (this.starts[mid] <= index) lo = mid; else hi = mid - 1; }
    return [this.books[lo], index - this.starts[lo]];
  }
  card(index) { const [b, i] = this.locate(index); return card(b.n, i); }
}

/* ---------- السحب العشوائي ---------- */
export let pool = null;
const seen = new Set();        // لا تتكرر فائدة في الزيارة حتى تنتهي كلها
let next = null;               // بطاقة مسحوبة سلفًا ليُفتح الرقم فورًا
let byLetter = new Map(), lastByLetter = -1;

export function usePool(list) {
  pool = new Pool(list);
  seen.clear();
  next = null;
  byLetter = new Map();
}

function draw() {
  if (seen.size >= pool.total) seen.clear();
  let i = Math.floor(Math.random() * pool.total);
  while (seen.has(i)) i = (i + 1) % pool.total;
  return i;
}

export function prepare() {
  if (!pool || next) return;
  const i = draw();
  const job = pool.card(i);
  const mine = next = { i, job };
  job.catch(() => { if (next === mine) next = null; });
}

export async function anyCard() {
  prepare();
  const { i, job } = next;
  next = null;
  const c = await job;
  seen.add(i);
  prepare();
  return c;
}

/* مواضع البطاقات التي يبدأ جوابها بكل حرف، في الكتب المختارة */
export async function letterMap() {
  const all = await letters();
  if (!byLetter.size) {
    pool.books.forEach((b, k) => [...(all[b.n] || '')].forEach((ch, i) => {
      if (ch === '-') return;
      if (!byLetter.has(ch)) byLetter.set(ch, []);
      byLetter.get(ch).push(pool.starts[k] + i);
    }));
  }
  return byLetter;
}

export async function letterCard(letter) {
  const all = (await letterMap()).get(letter);
  let fresh = all.filter((i) => !seen.has(i));
  if (!fresh.length) {                                       // انتهى الحرف: دورة جديدة لا تبدأ بآخر بطاقة
    all.forEach((i) => seen.delete(i));
    fresh = all.length > 1 ? all.filter((i) => i !== lastByLetter) : all;
  }
  const i = fresh[Math.floor(Math.random() * fresh.length)];
  const c = await pool.card(i);
  seen.add(i);
  lastByLetter = i;
  return c;
}
