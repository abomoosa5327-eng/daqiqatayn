/* تثبيت الموقع تطبيقًا: زر دائم أسفل الرئيسية بحالة «مثبت»، وشريط يظهر ثلاث مرات على الأكثر.
   حدث التثبيت يصل قبل اكتمال الصفحة أحيانًا، فيلتقطه سطر في رأس index.html */
import { $, load, save } from './util.js';
import * as nav from './nav.js';
import { tap } from './sound.js';

const bar = $('installBar'), btn = $('installBtn'), note = $('installNote'), label = $('installLabel');
const ios = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const mq = matchMedia('(display-mode: standalone)');
let installed = mq.matches || navigator.standalone === true;
let asked = false;

/* الحالة واحدة في مكان واحد: الزر يفضل ظاهر دائمًا، وبعد التثبيت يبقى «مثبت» بعلامة صح */
function setInstalled(on) {
  installed = !!on;
  if (btn) {
    btn.classList.toggle('is-done', installed);
    btn.setAttribute('aria-disabled', installed ? 'true' : 'false');
  }
  if (label) label.textContent = installed ? 'مثبت' : 'تثبيت التطبيق';
  if (installed) {
    if (bar) bar.hidden = true;
    if (note) note.hidden = true;
  }
}
setInstalled(installed);

async function install() {
  tap();
  if (installed) return;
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

btn.onclick = install;
$('installNow').onclick = install;
$('installLater').onclick = $('installClose').onclick = () => { tap(); bar.hidden = true; };
nav.onChange((top) => { if (top !== 'home') bar.hidden = true; });
addEventListener('appinstalled', () => { setInstalled(true); save('dq-install-shows', 3); });
/* لو اتثبت التطبيق أو اتقفل من غير إعادة تحميل، الحالة تتحدّث فورًا */
if (mq.addEventListener) mq.addEventListener('change', (e) => setInstalled(e.matches));
else if (mq.addListener) mq.addListener((e) => setInstalled(e.matches));
setTimeout(offer, 4000);
addEventListener('dq-install', () => setTimeout(offer, 4000));
