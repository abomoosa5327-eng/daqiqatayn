/* شاشة «كل البطاقات»: القائمة مقسومة إلى دفعات، ولا يُحمَّل نص الدفعة ولا يُبنى إلا حين يقترب منها الزائر */
import { $, ar, debounce, esc, last } from './util.js';
import * as nav from './nav.js';
import { tap } from './sound.js';
import { Pool, readSelection } from './data.js';
import { cardKind, qaSegments, splitTitle } from './card-text.js';
import { browseCards } from './card.js';
import { openBooks } from './books.js';

const PER = 60;                // يقبل القسمة على ٢ و٣ و٤ و٥ و٦ أعمدة، فلا يبقى صف ناقص بين دفعتين
const list = $('studioScroll');
let pool = null, chunks = [], cols = 2, frame = 0;

export function openStudio() {
  nav.open('studio');
  if (!pool) build(readSelection('dq-books-studio'));
  else count();
}

function build(books) {
  watcher.disconnect();
  pool = new Pool(books);
  chunks = [];
  list.textContent = '';
  list.scrollTop = 0;
  for (let from = 0; from < pool.total; from += PER) {
    const el = document.createElement('div');
    el.className = 'studio-part';
    const part = { el, from, size: Math.min(PER, pool.total - from), full: false, near: false, height: 0 };
    el.chunk = part;
    chunks.push(part);
    list.append(el);
  }
  layout();
  chunks.forEach((p) => watcher.observe(p.el));
  count();
}

/* ارتفاع تقديري للدفعة قبل بنائها، من متوسط طول بطاقات كتابها */
function layout() {
  if (!pool || !list.clientWidth) return;
  cols = parseInt(getComputedStyle(list).getPropertyValue('--cols'), 10) || 2;
  const letters = (list.clientWidth / cols - 34) / 6.4;
  for (const p of chunks) {
    p.height = 0;
    if (p.full) continue;
    const rows = Math.ceil(p.size / cols), lines = Math.ceil((pool.locate(p.from)[0].a * 1.35) / letters);
    p.el.style.height = `${rows * (52 + lines * 19 + 10)}px`;
  }
}

const watcher = new IntersectionObserver((entries) => {
  for (const { target, isIntersecting } of entries) {
    const p = target.chunk;
    p.near = isIntersecting;
    if (isIntersecting) fill(p);
    else if (p.full) {                                       // ابتعد عنها الزائر: نفرّغها ونحفظ ارتفاعها
      p.height = p.el.offsetHeight;
      p.el.style.height = `${p.height}px`;
      p.el.textContent = '';
      p.full = false;
    }
  }
}, { root: list, rootMargin: '1400px 0px' });

async function fill(p) {
  if (p.full) return;
  try {
    const cards = await Promise.all(Array.from({ length: p.size }, (_, i) => pool.card(p.from + i)));
    if (!p.near || p.full || !p.el.isConnected) return;
    const above = p.el.offsetTop + p.el.offsetHeight <= list.scrollTop, was = p.el.offsetHeight;
    p.el.innerHTML = cards.map((c, i) => face(c, p.from + i)).join('');
    p.el.style.height = '';
    p.full = true;
    if (above) list.scrollTop += p.el.offsetHeight - was;    // حتى لا يقفز ما يقرؤه الزائر
  } catch {
    if (!p.near) return;
    p.el.innerHTML = '<div class="studio-msg"><p>تعذّر تحميل البطاقات.</p><button type="button" class="btn btn-go">أعد المحاولة</button></div>';
    p.el.querySelector('button').onclick = (e) => { e.stopPropagation(); tap(); p.el.textContent = ''; fill(p); };
  }
}

function face(c, i) {
  const { title, body } = splitTitle(c.text), kind = cardKind(c.text, title);
  return `<article class="studio-item ${kind && `kind-${kind}`}" data-i="${i}">
    <div class="studio-head"><span class="studio-no">${ar(i + 1)}</span>
    <button type="button" class="studio-pen" aria-label="تخصيص البطاقة رقم ${ar(i + 1)}"></button></div>
    <button type="button" class="studio-face" aria-label="افتح البطاقة رقم ${ar(i + 1)}">
    ${title && `<b>${esc(title)}</b>`}${qaSegments(body).map((s) => `<span class="${s.k && `sf-${s.k}`}">${esc(s.t)}</span>`).join('')}</button></article>`;
}

/* رقم أول بطاقة ظاهرة */
function count() {
  if (!pool) return;
  const edge = list.scrollTop + 12;
  const p = last(chunks.filter((x) => x.el.offsetTop <= edge)) || chunks[0];
  let i = p.from;
  if (p.full) i += Math.max(0, [...p.el.children].findIndex((el) => p.el.offsetTop + el.offsetTop + el.offsetHeight > edge));
  $('studioCount').textContent = `${ar(i + 1)} / ${ar(pool.total)}`;
}

/* بعد التنقل بين البطاقات مكبرةً نعود إلى موضع آخر بطاقة */
function moved(i) {
  const p = chunks[Math.floor(i / PER)], el = p.el.querySelector(`[data-i="${i}"]`);
  if (el) el.scrollIntoView({ block: 'nearest' });
  else list.scrollTop = p.el.offsetTop + (p.el.offsetHeight * (i - p.from)) / p.size;
}

list.addEventListener('click', (e) => {
  const item = e.target.closest('.studio-item');
  if (!item) return;
  tap();
  browseCards(pool, +item.dataset.i, moved, !!e.target.closest('.studio-pen'));
});
list.addEventListener('scroll', () => { frame ||= requestAnimationFrame(() => { frame = 0; count(); }); }, { passive: true });
new ResizeObserver(debounce(() => { layout(); count(); }, 120)).observe(list);
$('studioCustom').onclick = () => { tap(); openBooks('studio', build); };
