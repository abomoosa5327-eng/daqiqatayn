/* نقطة البداية: الرئيسية تعمل فورًا، وكل شاشة أخرى يُحمَّل ملفها عند أول حاجة إليه */
import { $, toast } from './util.js';
import * as nav from './nav.js';
import { tap } from './sound.js';
import * as data from './data.js';
import './home.js';
import './install.js';
import { startUpdates } from './updates.js';

async function openBooks() {
  const m = await import('./books.js');
  m.openBooks('home', data.usePool);
}
const SCREENS = {
  books: openBooks,
  grid: async () => (await import('./deck.js')).openDeck(),
  wheel: async () => (await import('./wheel.js')).openWheel(),
  letters: async () => (await import('./letters.js')).openLetters(),
  games: async () => (await import('./games.js')).openGames(),
  studio: async () => (await import('./studio.js')).openStudio(),
  notif: async () => (await import('./notif.js')).openNotif()
};
const ALONE = ['games', 'notif'];                            // لا تحتاج إلى قائمة الكتب

/* قائمة الكتب واختيار الزائر المحفوظ */
async function ready() {
  await data.ready();
  if (!data.pool) data.usePool(data.readSelection('dq-books'));
}

let opening = false;
async function go(name) {
  if (opening) return;
  opening = true;
  tap();
  try {
    if (!ALONE.includes(name)) await ready();
    await SCREENS[name]();
  } catch (err) {
    console.error(err);
    toast(navigator.onLine ? 'تعذّر فتح الشاشة، حاول مرة أخرى.' : 'لا يوجد اتصال بالإنترنت، حاول مرة أخرى.');
  } finally { opening = false; }
}

document.addEventListener('click', (e) => { const b = e.target.closest('[data-go]'); if (b) go(b.dataset.go); });
nav.start();
window.dqReady = true;
if (window.dqEarly) go(window.dqEarly);                      // ضغطة سبقت اكتمال التحميل

/* بعد ظهور الرئيسية: نجهّز بقية الشاشات وأول بطاقة، فتُفتح كلها بلا انتظار */
addEventListener('load', () => setTimeout(async () => {
  try {
    await ready();
    data.prepare();
    for (const file of ['card', 'deck', 'wheel', 'letters', 'books', 'studio', 'games']) await import(`./${file}.js`);
  } catch { /* نحاول مرة أخرى عند فتح الشاشة */ }
  startUpdates();
}, 300));
