/* نافذة «اختر الكتب»: للرئيسية، ولشاشة «كل البطاقات» باختيار مستقل عنها.
   القائمة كلها من ملفات books، فالكتاب الجديد يظهر هنا وحده. */
import { $, BOOK, FAIDA, ar, counted, esc, toast } from './util.js';
import * as nav from './nav.js';
import { tap } from './sound.js';
import { booksOf, readSelection, saveSelection } from './data.js';

const HINTS = {
  home: 'الكتب المختارة هي التي تُفتح في «اختر رقمًا» و«أدِر العجلة» و«اختر حرفًا»، وتبقى محفوظة على جهازك إلى أن تغيّرها.',
  studio: 'تعرض «كل البطاقات» بطاقات الكتب المختارة هنا فقط. الاختيار محفوظ على جهازك، ومستقل عن اختيار الصفحة الرئيسية.',
  seasons: 'كتب المواسم والمناسبات (المحرم، رمضان، الحج، الأضحية…). حدّد منها ما يناسب وقتك، ثم ارجع إلى بقية الكتب.'
};
const KEYS = { home: 'dq-books', studio: 'dq-books-studio' };
let mode = 'home', seasons = false, chosen = new Set(), done = null;

export function openBooks(which, onSave) {
  mode = which;
  done = onSave;
  seasons = false;
  chosen = new Set(readSelection(KEYS[mode]));
  render();
  nav.open('sheet');
  $('sheetList').scrollTop = 0;
}

const total = () => [...booksOf(false), ...booksOf(true)].reduce((sum, b) => sum + (chosen.has(b.n) ? b.c : 0), 0);

function render() {
  $('sheetTitle').textContent = seasons ? 'المواسم والمناسبات' : mode === 'studio' ? 'كتب «كل البطاقات»' : 'اختر الكتب';
  $('sheetHint').textContent = HINTS[seasons ? 'seasons' : mode];
  $('sheetSeasons').textContent = seasons ? '‹ بقية الكتب' : 'المواسم والمناسبات ›';
  $('sheetSeasons').hidden = !booksOf(true).length;
  $('sheetList').innerHTML = booksOf(seasons).map((b) => `
    <button type="button" class="bk" data-n="${b.n}" role="checkbox" style="--bk:${b.k}">
      <span class="bk-box" aria-hidden="true"></span>
      <span class="bk-text"><span class="bk-title">${esc(b.t)}</span>
      <span class="bk-meta">${counted(b.c, FAIDA)}${b.m ? ` · ${esc(b.m)}` : ''}</span></span>
    </button>`).join('');
  mark();
}

function mark() {
  const list = booksOf(seasons), n = total();
  for (const el of $('sheetList').children) {
    const on = chosen.has(+el.dataset.n);
    el.classList.toggle('on', on);
    el.setAttribute('aria-checked', on);
  }
  $('selAll').disabled = list.every((b) => chosen.has(b.n));
  $('selNone').disabled = !list.some((b) => chosen.has(b.n));
  $('sheetApply').disabled = !n;
  $('sheetApply').textContent = n ? `حفظ · ${counted(n, FAIDA)}` : 'اختر كتابًا واحدًا على الأقل';
}

$('sheetList').addEventListener('click', (e) => {
  const el = e.target.closest('.bk');
  if (!el) return;
  tap();
  const n = +el.dataset.n;
  if (!chosen.delete(n)) chosen.add(n);
  mark();
});
const all = (on) => () => { tap(); for (const b of booksOf(seasons)) on ? chosen.add(b.n) : chosen.delete(b.n); mark(); };
$('selAll').onclick = all(true);
$('selNone').onclick = all(false);
$('sheetSeasons').onclick = () => { tap(); seasons = !seasons; render(); $('sheetList').scrollTop = 0; };
$('sheetApply').onclick = () => {
  tap();
  const list = [...chosen], n = total();
  saveSelection(KEYS[mode], list);
  nav.close();
  done?.(list);
  toast(`تم الحفظ · ${counted(list.length, BOOK)} · ${counted(n, FAIDA)}`, 2800);
};
