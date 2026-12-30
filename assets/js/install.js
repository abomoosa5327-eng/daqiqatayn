/* تثبيت الموقع تطبيقًا: زر دائم أسفل الرئيسية، وشريط يظهر ثلاث مرات على الأكثر.
   حدث التثبيت يصل قبل اكتمال الصفحة أحيانًا، فيلتقطه سطر في رأس index.html */
import { $, load, save } from './util.js';
import * as nav from './nav.js';
import { tap } from './sound.js';

const bar = $('installBar'), btn = $('installBtn'), note = $('installNote');
const ios = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const installed = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
let asked = false;

async function install() {
  tap();
  bar.hidden = true;
  if (window.dqInstall) {
    window.dqInstall.prompt();
    await window.dqInstall.userChoice?.catch(() => {});
    window.dqInstall = null;
    return;
  }
  note.textContent = ios
    ? 'في سفاري: اضغط زر المشاركة، ثم «إضافة إلى الشاشة الرئيسية».'
    : 'من قائمة المتصفح اختر «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية».';
  note.hidden = false;
  note.scrollIntoView({ block: 'nearest' });
}

function offer() {
  const shows = load('dq-install-shows', 0);
  if (asked || installed || shows >= 3 || nav.top() !== 'home' || !(window.dqInstall || ios)) return;
  asked = true;
  save('dq-install-shows', shows + 1);
  bar.hidden = false;
}

btn.hidden = installed;
btn.onclick = install;
$('installNow').onclick = install;
$('installLater').onclick = $('installClose').onclick = () => { tap(); bar.hidden = true; };
nav.onChange((top) => { if (top !== 'home') bar.hidden = true; });
addEventListener('appinstalled', () => { bar.hidden = btn.hidden = note.hidden = true; save('dq-install-shows', 3); });
setTimeout(offer, 4000);
addEventListener('dq-install', () => setTimeout(offer, 4000));
