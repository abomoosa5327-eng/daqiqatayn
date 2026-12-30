/* نافذة إشعارات الفوائد: لا يُطلب الإذن إلا بعد ضغط زر التفعيل */
import { $ } from './util.js';
import * as nav from './nav.js';
import { tap } from './sound.js';

const btn = $('notifBtn');
const ios = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const supported = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
const EVERY = 'فائدة قصيرة تصلك كل ست ساعات تقريبًا، ولا شيء غيرها.';

const STATES = {
  off: ['فعّل الإشعارات', EVERY, 'فعّل الإشعارات ليصلك من هذا الموقع فائدة قصيرة بين حين وآخر، تذكّرك بما ينفعك في دقيقتين.', 'تفعيل'],
  on: ['الإشعارات مفعّلة', EVERY, 'ولك أن توقفها متى شئت.', 'إيقاف'],
  denied: ['الإشعارات غير مسموحة', 'منع المتصفح إشعارات هذا الموقع.', 'اسمح بها من إعدادات الموقع في المتصفح، ثم ارجع إلى هنا.', 'أعد المحاولة'],
  failed: ['تعذّر تفعيل الإشعارات', 'تحقق من الاتصال بالإنترنت ثم حاول مرة أخرى.', '', 'أعد المحاولة'],
  ios: ['الإشعارات على الآيفون', 'أضف الموقع إلى الشاشة الرئيسية، ثم افتحه من أيقونته وفعّل الإشعارات من هناك.', 'لا يسمح سفاري بإشعارات المواقع إلا بعد إضافتها إلى الشاشة الرئيسية (‏iOS 16.4 فأحدث).', ''],
  none: ['الإشعارات غير متاحة هنا', 'هذا المتصفح لا يدعم إشعارات المواقع.', 'جرّب فتح الموقع من متصفح كروم أو إيدج أو فايرفوكس.', '']
};
let state = 'off';

function show(name) {
  state = name;
  const [title, text, fine, action] = STATES[name];
  $('notifTitle').textContent = title;
  $('notifDesc').textContent = text;
  $('notifFine').textContent = fine;
  $('notifFine').hidden = !fine;
  btn.textContent = action;
  btn.hidden = !action;
  btn.disabled = false;
}

export async function openNotif() {
  nav.open('notifSheet');
  if (!supported) { show(ios ? 'ios' : 'none'); return; }
  if (Notification.permission === 'denied') { show('denied'); return; }
  const reg = await navigator.serviceWorker.getRegistration();
  show(await reg?.pushManager.getSubscription() ? 'on' : 'off');
}

async function api(action, body) {
  const res = await fetch(`/api/push?action=${action}`, body && {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body)
  });
  const out = await res.json();
  if (!out.ok) throw new Error(out.error);
  return out;
}
const bytes = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));

/* عامل الخدمة يستقبل الإشعارات؛ وإن لم يجهز في عشر ثوان عددنا التفعيل متعذرًا */
const worker = () => Promise.race([
  navigator.serviceWorker.ready,
  new Promise((_, fail) => setTimeout(() => fail(new Error('no worker')), 10000))
]);

async function enable() {
  if (await Notification.requestPermission() !== 'granted') return 'denied';
  const { key } = await api('key');
  const reg = await worker();
  const sub = await reg.pushManager.getSubscription() ||
    await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(key) });
  await api('sub', { subscription: sub.toJSON() });
  return 'on';
}

async function disable() {
  const reg = await worker();
  const sub = await reg.pushManager.getSubscription();
  if (sub) {
    await sub.unsubscribe();
    await api('unsub', { endpoint: sub.endpoint }).catch(() => {});   // العنوان الملغى يُحذف من الخادم عند أول إرسال
  }
  return 'off';
}

btn.onclick = async () => {
  tap();
  const stop = state === 'on';
  btn.disabled = true;
  btn.textContent = stop ? 'جارٍ الإيقاف…' : 'جارٍ التفعيل…';
  try { show(await (stop ? disable() : enable())); } catch { show(stop ? 'on' : 'failed'); }
};
