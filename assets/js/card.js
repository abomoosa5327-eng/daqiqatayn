/* شاشة البطاقة: عرضها، وتكبيرها، وحفظها، ومشاركتها، وتخصيصها.
   تُفتح لبطاقة واحدة (من العجلة أو الأرقام أو الحروف)، أو لصف بطاقات يُتنقل فيه (كل البطاقات). */
import { $, SITE, ar, clamp, download, esc, toast } from './util.js';
import * as nav from './nav.js';
import { cardSound, tap } from './sound.js';
import { paintCard, prepareCard, toBlob } from './card-paint.js';

const stage = $('stage'), box = $('cardBox'), canvas = $('card'), wait = $('cardWait');
let source = null;             // { get(), pool?, index?, moved? } من أين تأتي البطاقة
let current = null, job = 0;   // رقم الطلب: رد متأخر لبطاقة أُغلقت لا يُرسم

/* get: دالة تعيد وعدًا ببطاقة */
export function showCard(get) { show({ get }); }

export function browseCards(pool, index, moved, customize = false) {
  show({ get: () => pool.card(source.index), pool, index, moved }).then(() => { if (customize && current) openStyle(); });
}

function show(from) {
  source = from;
  const many = !!source.pool;
  stage.classList.toggle('many', many);
  /* «تخصيص» مع الأزرار الأولى حين يشغل «السابق» و«التالي» الصف الثاني */
  if (many) $('actions').append($('styleBtn')); else $('footRow').prepend($('styleBtn'));
  nav.open('stage', { onClose: () => { job++; current = null; source = null; } });
  stage.scrollTop = 0;
  return next();
}

async function next() {
  const mine = ++job, from = source;
  resetZoom();
  current = null;
  stage.classList.add('loading');
  wait.innerHTML = '<span class="ring"></span>';
  if (from.pool) {
    $('cardNo').textContent = `${ar(from.index + 1)} من ${ar(from.pool.total)}`;
    $('prevBtn').disabled = from.index === 0;
    $('nextBtn').disabled = from.index === from.pool.total - 1;
  }
  try {
    const card = await from.get();
    const art = await prepareCard(card);
    if (mine !== job) return;
    current = card;
    paintCard(canvas, card, art);
    $('cardText').textContent = `${card.text}\n${card.src}`;
    stage.classList.remove('loading');
    if (!from.pool) { box.classList.remove('flip'); void box.offsetWidth; box.classList.add('flip'); cardSound(); }
  } catch {
    if (mine !== job) return;
    wait.innerHTML = `<p>${esc(navigator.onLine ? 'تعذّر فتح البطاقة.' : 'لا يوجد اتصال بالإنترنت، وهذه البطاقة لم تُحفظ على جهازك بعد.')}</p>
      <button type="button" class="btn btn-go" id="cardRetry">أعد المحاولة</button>`;
    $('cardRetry').onclick = () => { tap(); next(); };
  }
}

/* إعادة الرسم بعد تغيير المظهر؛ أثناء السحب نرسم أصغر ليبقى سريعًا */
let frame = 0;
export function repaint(width) {
  cancelAnimationFrame(frame);
  frame = requestAnimationFrame(async () => {
    const mine = job, card = current;
    if (!card) return;
    const art = await prepareCard(card);
    if (mine === job) paintCard(canvas, card, art, width);
  });
}

function step(by) {
  if (!source?.pool) return;
  const to = source.index + by;
  if (to < 0 || to >= source.pool.total) return;
  source.index = to;
  source.moved?.(to);
  next();
}

/* ---------- الأزرار ---------- */
async function withImage(use) {
  if (!current) return;
  try { await use(await toBlob(canvas), current); } catch { toast('تعذّر تجهيز الصورة، حاول مرة أخرى'); }
}
const fileName = (card) => `daqiqatayn-${card.id}.png`;

$('saveBtn').onclick = () => withImage((blob, card) => {
  download(blob, fileName(card));
  toast('تم حفظ البطاقة على جهازك');
});

$('shareBtn').onclick = () => withImage(async (blob, card) => {
  const file = new File([blob], fileName(card), { type: 'image/png' });
  const instead = () => {
    download(blob, fileName(card));
    toast('حُفظت البطاقة على جهازك، شاركها من هناك');
  };
  if (!navigator.share) { instead(); return; }
  const data = navigator.canShare?.({ files: [file] })
    ? { files: [file], text: `${card.src}\n${SITE}` }
    : { title: 'دقيقتين — فائدة في دقيقتين', text: `${card.text}\n${card.src}`, url: SITE };
  await navigator.share(data).catch((err) => { if (err.name !== 'AbortError') instead(); });   // ‏AbortError: أغلقها الزائر
});

async function openStyle() {
  tap();
  if (!current) return;
  resetZoom();
  try { (await import('./style-panel.js')).openStylePanel(); } catch { toast('تعذّر فتح التخصيص، تحقق من الاتصال'); }
}
$('styleBtn').onclick = openStyle;
$('prevBtn').onclick = () => { tap(); step(-1); };
$('nextBtn').onclick = () => { tap(); step(1); };
stage.addEventListener('click', (e) => { if (e.target === stage || e.target.classList.contains('stage-wrap')) nav.close(); });
stage.addEventListener('keydown', (e) => {
  if (e.key === 'ArrowLeft') step(1);
  if (e.key === 'ArrowRight') step(-1);
});

/* ---------- التكبير والسحب والتدوير ---------- */
const view = { k: 1, x: 0, y: 0, turn: 0 };
function place() {
  const side = view.turn % 180 ? canvas.offsetWidth / canvas.offsetHeight : 1;   // البطاقة المدارة تبقى داخل إطارها
  canvas.style.transform = `translate(${view.x}px,${view.y}px) rotate(${view.turn}deg) scale(${view.k * side})`;
  box.classList.toggle('zoomed', view.k > 1.02);
}
function resetZoom() { Object.assign(view, { k: 1, x: 0, y: 0, turn: 0 }); canvas.style.transform = ''; box.classList.remove('zoomed'); }
$('turnBtn').onclick = () => { tap(); view.turn = (view.turn + 90) % 360; place(); };

let touch = null, lastTap = 0;
const spread = (t) => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY) || 1;
const middle = (t) => (t.length > 1 ? [(t[0].clientX + t[1].clientX) / 2, (t[0].clientY + t[1].clientY) / 2] : [t[0].clientX, t[0].clientY]);

box.addEventListener('touchstart', (e) => {
  if (stage.classList.contains('styling')) return;
  const t = e.touches, now = Date.now();
  if (t.length === 1 && now - lastTap < 300) {
    lastTap = 0; touch = null;
    if (view.k > 1.02) resetZoom(); else { view.k = 2.4; place(); }
    return;
  }
  lastTap = t.length === 1 ? now : 0;
  touch = { fingers: t.length, at: middle(t), gap: t.length > 1 ? spread(t) : 0, ...view };
}, { passive: true });

box.addEventListener('touchmove', (e) => {
  const t = e.touches;
  if (!touch || t.length !== touch.fingers) return;
  const pinch = t.length > 1;
  if (!pinch && touch.k <= 1.02) return;                    // سحب عادي: تمرير الصفحة
  if (e.cancelable) e.preventDefault();
  const [x, y] = middle(t);
  if (pinch) view.k = clamp(touch.k * (spread(t) / touch.gap), 1, 6);
  view.x = touch.x + x - touch.at[0];
  view.y = touch.y + y - touch.at[1];
  place();
}, { passive: false });

box.addEventListener('touchend', (e) => {
  if (!touch) return;
  const [x, y] = middle(e.changedTouches), dx = x - touch.at[0], dy = y - touch.at[1];
  if (touch.fingers === 1 && touch.k <= 1.02 && Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.4) step(dx < 0 ? 1 : -1);
  if (view.k <= 1.02 && !view.turn) resetZoom();
  touch = null;
}, { passive: true });
