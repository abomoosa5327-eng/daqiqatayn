/* شاشة «اختر رقمًا»: لا يُبنى في الصفحة إلا ما يظهر منها، فتبقى سريعة مهما زاد عدد الفوائد */
import { $, COLORS, FAIDA, ar, counted } from './util.js';
import * as nav from './nav.js';
import { anyCard, pool } from './data.js';
import { showCard } from './card.js';

const view = $('grid'), deck = $('deck');
const rows = new Map();
let cols = 0, rowHeight = 0, count = 0, frame = 0;

export function openDeck() {
  count = pool.total;
  $('count').textContent = counted(count, FAIDA);
  nav.open('grid');
  view.scrollTop = 0;
  layout();
}

function layout() {
  if (view.hidden) return;
  const css = getComputedStyle(deck), gap = parseFloat(css.getPropertyValue('--gap')), min = parseFloat(css.getPropertyValue('--tile'));
  const width = deck.clientWidth;
  cols = Math.max(3, Math.floor((width + gap) / (min + gap)));
  rowHeight = ((width - (cols - 1) * gap) / cols) * (4 / 3) + gap;
  deck.style.setProperty('--cols', cols);
  deck.style.height = `${Math.ceil(count / cols) * rowHeight}px`;
  rows.forEach((el) => el.remove());
  rows.clear();
  draw();
}

function draw() {
  const from = Math.max(0, Math.floor((view.scrollTop - deck.offsetTop) / rowHeight) - 4);
  const to = Math.min(Math.ceil(count / cols), from + Math.ceil(view.clientHeight / rowHeight) + 9);
  for (const [r, el] of rows) if (r < from || r >= to) { el.remove(); rows.delete(r); }
  for (let r = from; r < to; r++) {
    if (rows.has(r)) continue;
    const el = document.createElement('div');
    el.className = 'deck-row';
    el.style.top = `${r * rowHeight}px`;
    for (let i = r * cols + 1; i <= Math.min(count, (r + 1) * cols); i++) {
      el.insertAdjacentHTML('beforeend', `<button type="button" class="tile" aria-label="البطاقة رقم ${ar(i)}"><b style="color:${COLORS[(i * 3 + Math.floor(i / 7)) % COLORS.length]}">${ar(i)}</b></button>`);
    }
    rows.set(r, el);
    const after = [...rows.entries()].filter(([k]) => k > r).sort((a, b) => a[0] - b[0])[0];
    deck.insertBefore(el, after ? after[1] : null);          // الترتيب في الصفحة كترتيب الأرقام، لمفتاح Tab
  }
}

view.addEventListener('scroll', () => { frame ||= requestAnimationFrame(() => { frame = 0; draw(); }); }, { passive: true });
new ResizeObserver(layout).observe(view);
deck.addEventListener('click', (e) => { if (e.target.closest('.tile')) showCard(anyCard); });
