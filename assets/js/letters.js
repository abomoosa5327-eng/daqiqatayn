/* شاشة «اختر حرفًا»: الحرف الذي لا جواب يبدأ به في الكتب المختارة يظهر باهتًا ولا يُضغط */
import { $, esc, toast } from './util.js';
import * as nav from './nav.js';
import { tap } from './sound.js';
import { letterCard, letterMap } from './data.js';
import { LETTERS } from './card-text.js';
import { showCard } from './card.js';

const grid = $('lettersGrid');
grid.innerHTML = LETTERS.map((l) => `<button type="button" class="lt" data-l="${esc(l)}">${l === 'ه' ? 'هـ' : l}</button>`).join('');

export async function openLetters() {
  nav.open('lettersScreen');
  try {
    const map = await letterMap();
    for (const b of grid.children) b.disabled = !map.has(b.dataset.l);
  } catch { toast('تعذّر تحميل الحروف، تحقق من الاتصال'); }
}

grid.addEventListener('click', (e) => {
  const b = e.target.closest('.lt');
  if (b) { tap(); showCard(() => letterCard(b.dataset.l)); }
});
