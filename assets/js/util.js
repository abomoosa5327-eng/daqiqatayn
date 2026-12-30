/* أدوات صغيرة مشتركة بين كل الشاشات */
export const SITE = 'https://daqiqatayn.pages.dev';
export const COLORS = ['#0B3A6C', '#0F7A4A', '#B82828', '#A9761B', '#2D7FB8', '#7A3E8F', '#B5541F', '#0E6B6B', '#8A2F4E', '#3B5A1F'];

export const $ = (id) => document.getElementById(id);
export const ar = (n) => String(n).replace(/[0-9]/g, (d) => '٠١٢٣٤٥٦٧٨٩'[d]);
export const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
export const last = (list) => list[list.length - 1];         // ‏at(-1) غير موجودة في الهواتف الأقدم
export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/* العدد مع معدوده: ١ كتاب واحد، ٢ كتابان، ٣ كتب، ١١ كتابًا، ١٠٠ كتاب */
export function counted(n, [one, two, few, many, plain]) {
  if (n === 1) return one;
  if (n === 2) return two;
  const r = n % 100;
  return `${ar(n)} ${r >= 3 && r <= 10 ? few : r >= 11 ? many : plain}`;
}
export const BOOK = ['كتاب واحد', 'كتابان', 'كتب', 'كتابًا', 'كتاب'];
export const FAIDA = ['فائدة واحدة', 'فائدتان', 'فوائد', 'فائدة', 'فائدة'];
export const CARD = ['بطاقة واحدة', 'بطاقتان', 'بطاقات', 'بطاقة', 'بطاقة'];

/* التخزين قد يكون مغلقًا في المتصفح، فلا يتعطل الموقع بسببه */
export function load(key, fallback = null) {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; }
}
export function save(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* التخزين مغلق */ }
}

let toastTimer = 0;
export function toast(text, ms = 2600) {
  const el = $('toast');
  el.textContent = text;
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.hidden = true; }, ms);
}

export function download(blob, name) {
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement('a'), { href: url, download: name });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

export function debounce(fn, ms) {
  let t = 0;
  return () => { clearTimeout(t); t = setTimeout(fn, ms); };
}
