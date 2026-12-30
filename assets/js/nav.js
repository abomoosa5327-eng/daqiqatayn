/* التنقل: كل شاشة تُفتح فوق ما قبلها خطوةً في سجل المتصفح،
   فزر الرجوع (في الهاتف أو في الشاشة) يُغلق الأعلى فقط ويعيدك إلى ما كنت فيه. */
import { $, last, toast } from './util.js';

const stack = [];              // { el, onClose, opener }
const watchers = [];
let waiting = 0;               // مهلة انتظار رد المتصفح بعد طلب الرجوع

const depth = () => (typeof history.state?.dq === 'number' ? history.state.dq : 0);

export const top = () => last(stack)?.el.id || 'home';
export const isOpen = (id) => stack.some((s) => s.el.id === id);
export const onChange = (fn) => watchers.push(fn);

export function open(id, { onClose, focus } = {}) {
  if (isOpen(id)) return;
  const el = $(id);
  stack.push({ el, onClose, opener: document.activeElement });
  el.style.zIndex = 10 + stack.length;
  el.hidden = false;
  history.pushState({ dq: stack.length }, '');
  sync();
  (focus || el).focus({ preventScroll: true });
}

/* إغلاق أعلى شاشة، أو كل ما فتح حتى الرئيسية */
export const close = () => back(1);
export const home = () => back(stack.length);

function back(steps) {
  if (!steps || !stack.length || waiting) return;
  const want = stack.length - steps;
  waiting = setTimeout(() => { waiting = 0; closeTo(want); }, 500);
  history.go(-steps);
}

function closeTo(want) {
  while (stack.length > want) {
    const { el, onClose, opener } = stack.pop();
    el.hidden = true;
    onClose?.();
    sync();
    if (opener?.isConnected) opener.focus({ preventScroll: true });
  }
}

/* ما تحت الشاشة العليا لا يُضغط ولا يصل إليه مفتاح Tab */
function sync() {
  const current = last(stack)?.el;
  $('home').inert = !!current;
  for (const s of stack) s.el.inert = s.el !== current;
  for (const fn of watchers) fn(top());
}

addEventListener('popstate', () => {
  clearTimeout(waiting);
  waiting = 0;
  const now = depth();
  const had = stack.length;
  if (now > had) { history.replaceState({ dq: had }, ''); return; }
  closeTo(Math.max(0, now));
  if (now >= 0) return;
  /* وصلنا إلى ما قبل الرئيسية: نبقى فيها، والرجوع مرة ثانية يخرج */
  if (had) { history.pushState({ dq: 0 }, ''); return; }
  toast('اضغط زر الرجوع مرة أخرى للخروج', 2200);
  setTimeout(() => { if (depth() < 0) history.pushState({ dq: 0 }, ''); }, 2300);
});

addEventListener('keydown', (e) => { if (e.key === 'Escape' && stack.length) { e.preventDefault(); close(); } });
document.addEventListener('click', (e) => { if (e.target.closest('[data-close]')) close(); });

export function start() {
  if (depth() > 0) history.go(-depth());          // إعادة تحميل الصفحة وشاشةٌ مفتوحة
  else if (typeof history.state?.dq !== 'number') {
    history.replaceState({ dq: -1 }, '');
    history.pushState({ dq: 0 }, '');
  }
}
