/* العمل بلا اتصال، وتحديث الموقع: النسخة الجديدة تنتظر حتى يكون الزائر في الرئيسية، فلا تُغلق عليه بطاقة يقرؤها */
import * as nav from './nav.js';
import { VERSION } from './version.js';

let waiting = null;

function apply() {
  if (waiting && nav.top() === 'home') { waiting.postMessage('activate'); waiting = null; }
}

export async function startUpdates() {
  if (!('serviceWorker' in navigator)) return;
  try {
    const sw = navigator.serviceWorker;
    let had = !!sw.controller;
    sw.addEventListener('controllerchange', () => {
      if (!had) { had = true; return; }
      const { port1, port2 } = new MessageChannel();
      port1.onmessage = (e) => { if (e.data !== VERSION) location.reload(); };
      sw.controller?.postMessage('version', [port2]);
    });
    const reg = await sw.register('sw.js', { updateViaCache: 'none' });
    const found = (worker) => { if (sw.controller) { waiting = worker; apply(); } };
    if (reg.waiting) found(reg.waiting);
    reg.addEventListener('updatefound', () => {
      const worker = reg.installing;
      worker.addEventListener('statechange', () => { if (worker.state === 'installed') found(worker); });
    });
    nav.onChange(apply);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) reg.update().catch(() => {}); });
    /* الكتب تُحفظ على الجهاز بهدوء بعد استقرار الصفحة، إلا لمن طلب توفير البيانات */
    if (!navigator.connection?.saveData) {
      const ready = await sw.ready;
      setTimeout(() => ready.active?.postMessage('books'), 8000);
    }
  } catch { /* المتصفح لا يسمح به: الموقع يعمل من الشبكة */ }
}
