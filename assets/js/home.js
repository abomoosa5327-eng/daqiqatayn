/* الصفحة الرئيسية: بطاقة العلم، عدّاد الدقيقتين، رمضان، الوضع الليلي، مشاركة الموقع */
import { $, SITE, ar, counted, load, save, toast } from './util.js';
import * as nav from './nav.js';
import { tap } from './sound.js';
import { CARDS, RAMADAN, SECTIONS, SHARE_TEXT, SHARE_TITLE } from './home-data.js';

/* ---------- بطاقة في فضل العلم، تتغير كل دقيقتين ---------- */
const TWO_MINUTES = 120000;
const ilm = $('ilmCard');
let changedAt = Date.now(), changing = false;

function fillIlm() {
  const last = load('dq_ilm_last', -1);
  let i = Math.floor(Math.random() * (CARDS.length - 1));
  if (i >= last && last >= 0) i++;                           // لا تتكرر البطاقة نفسها
  save('dq_ilm_last', i);
  const c = CARDS[i];
  $('ilmBadge').textContent = SECTIONS[c.s];
  $('ilmText').textContent = c.t;
  $('ilmRef').textContent = c.r;
  ilm.classList.toggle('is-long', c.t.length > 120);
  changedAt = Date.now();
}
function changeIlm() {
  if (changing) return;
  changing = true;
  ilm.classList.add('is-out');
  setTimeout(() => { fillIlm(); ilm.classList.remove('is-out'); changing = false; }, 200);
}
fillIlm();
ilm.classList.remove('is-out');
ilm.addEventListener('click', () => { tap(); changeIlm(); });

/* ---------- عدّاد دقيقتين ---------- */
const timer = $('ilmTimer');
let endAt = 0, clock = 0;
function showTimer() {
  const left = Math.max(0, Math.ceil((endAt ? endAt - Date.now() : TWO_MINUTES) / 1000));
  if (endAt && !left) {
    endAt = 0;
    clearInterval(clock);
    timer.className = 'ilm-timer is-done';
    $('ilmTimerText').textContent = 'انتهى الوقت';
    return;
  }
  $('ilmTimerText').textContent = `${ar(Math.floor(left / 60))}:${ar(String(left % 60).padStart(2, '0'))}`;
}
timer.onclick = () => {
  tap();
  endAt = endAt ? 0 : Date.now() + TWO_MINUTES;
  clearInterval(clock);
  if (endAt) clock = setInterval(showTimer, 250);
  timer.className = `ilm-timer${endAt ? ' is-run' : ''}`;
  showTimer();
};

/* ---------- رمضان ---------- */
const DAY = 86400000, pad = (n) => ar(String(n).padStart(2, '0'));
function showRamadan(now) {
  const next = RAMADAN.map(([year, from, to]) => [year, Date.parse(from), Date.parse(to)]).find(([, , to]) => now < to);
  $('rmCard').hidden = !next;
  if (!next) return;
  const [year, from] = next, during = now >= from, left = from - now, days = Math.floor(left / DAY);
  $('rmCard').classList.toggle('is-now', during);
  $('rmHead').textContent = during ? `رمضان المبارك ${ar(year)} هـ` : `اقترب رمضان ${ar(year)} هـ، اللهم بلّغنا رمضان!`;
  if (during) {
    $('rmLine').textContent = 'بلغنا الله رمضان، وتقبّل منّا ومنكم صالح العمل.';
    return;
  }
  $('rmLine').textContent = `باقٍ على رمضان المبارك ${days ? counted(days, ['يوم واحد', 'يومان', 'أيام', 'يومًا', 'يوم']) : 'أقل من يوم'} بإذن الله`;
  $('rmD').textContent = pad(days);
  $('rmH').textContent = pad(Math.floor(left / 3600000) % 24);
  $('rmM').textContent = pad(Math.floor(left / 60000) % 60);
  $('rmS').textContent = pad(Math.floor(left / 1000) % 60);
}

/* ساعة واحدة تحرّك ما في الصفحة، وتتوقف حين لا يراها أحد */
function tick() {
  if (document.hidden || nav.top() !== 'home') return;
  showRamadan(Date.now());
  if (Date.now() - changedAt >= TWO_MINUTES) changeIlm();
}
showTimer();
showRamadan(Date.now());
setInterval(tick, 1000);
document.addEventListener('visibilitychange', tick);
nav.onChange(tick);

/* ---------- الوضع الليلي ---------- */
const root = document.documentElement;
function theme(dark) {
  root.classList.toggle('dark', dark);
  $('themeBtn').setAttribute('aria-label', dark ? 'التبديل إلى الوضع الفاتح' : 'التبديل إلى الوضع الليلي');
  document.querySelector('meta[name=theme-color]').content = dark ? '#12141A' : '#FBF3DF';
}
theme(root.classList.contains('dark'));
$('themeBtn').onclick = () => {
  tap();
  const dark = !root.classList.contains('dark');
  theme(dark);
  try { localStorage.setItem('dq-theme', dark ? 'dark' : 'light'); } catch { /* التخزين مغلق */ }
};

/* ---------- مشاركة الموقع ---------- */
$('shareSiteBtn').onclick = async () => {
  tap();
  const data = { title: SHARE_TITLE, text: SHARE_TEXT, url: SITE };
  if (navigator.share && (navigator.canShare?.(data) ?? true)) {
    try { await navigator.share(data); return; } catch (err) { if (err.name === 'AbortError') return; }
  }
  const text = `${SHARE_TEXT}\n\n${SITE}`;
  try {
    await navigator.clipboard.writeText(text);
    toast('تم نسخ الوصف والرابط، ألصقه في واتساب أو تليجرام', 3200);
  } catch {
    $('shareText').value = text;
    nav.open('shareBox', { focus: $('shareText') });
    $('shareText').select();
  }
};
