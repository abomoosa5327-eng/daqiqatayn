/* مظهر البطاقة: القوائم المتاحة، وما اختاره الزائر، وحساب لون النص الواضح على كل خلفية */
import { clamp, load, save } from './util.js';

export const FONT_GROUPS = [['naskh', 'نسخ كلاسيكي'], ['fan', 'خطوط فنية'], ['kufi', 'كوفي'], ['asri', 'عصرية']];

/* الرمز، الاسم، المجموعة، عائلة الخط، الوزن، الملف (الخطوط التي بلا ملف معرّفة في style.css) */
export const FONTS = [
  ['sch', 'شهرزاد', 'naskh', "'Scheherazade New','Amiri',serif", 700],
  ['amiri', 'أميري', 'naskh', "'Amiri','Scheherazade New',serif", 700, 'amiri-arabic-700'],
  ['notonaskh', 'نسخ عربي', 'naskh', "'Noto Naskh Arabic','Amiri',serif", 700, 'notonaskh-arabic-700'],
  ['lateef', 'لطيف', 'naskh', "'Lateef','Amiri',serif", 700, 'lateef-arabic-700'],
  ['markazi', 'مركزي', 'naskh', "'Markazi Text','Amiri',serif", 700, 'markazi-arabic-700'],
  ['amiriquran', 'أميري قرآن', 'naskh', "'Amiri Quran','Amiri',serif", 400, 'amiriquran-arabic-400'],
  ['harmattan', 'هارمتان', 'naskh', "'Harmattan','Amiri',serif", 700, 'harmattan-arabic-700'],
  ['messiri', 'المصري', 'fan', "'El Messiri','Tajawal',sans-serif", 700, 'elmessiri-arabic-700'],
  ['aref', 'رقعة', 'fan', "'Aref Ruqaa','Tajawal',serif", 700, 'arefruqaa-700-arabic'],
  ['nastaliq', 'نستعليق', 'fan', "'Noto Nastaliq Urdu','Amiri',serif", 700, 'nastaliq-arabic-700'],
  ['katibeh', 'كتيبة', 'fan', "'Katibeh','Aref Ruqaa',serif", 400, 'katibeh-arabic-400'],
  ['rakkas', 'ركاز', 'fan', "'Rakkas','Aref Ruqaa',serif", 400, 'rakkas-arabic-400'],
  ['gulzar', 'گلزار', 'fan', "'Gulzar','Amiri',serif", 400, 'gulzar-arabic-400'],
  ['notokufi', 'نوتو كوفي', 'kufi', "'Noto Kufi Arabic','Kufam',sans-serif", 700, 'notokufi-arabic-700'],
  ['kufam', 'كوفام', 'kufi', "'Kufam','Noto Kufi Arabic',sans-serif", 700, 'kufam-arabic-700'],
  ['reemkufi', 'رم كوفي', 'kufi', "'Reem Kufi','Kufam',sans-serif", 700, 'reemkufi-arabic-700'],
  ['tajawal', 'تجوال', 'asri', "'Tajawal','Almarai',sans-serif", 700],
  ['cairo', 'القاهرة', 'asri', "'Cairo','Tajawal',sans-serif", 700, 'cairo-arabic-700'],
  ['plex', 'IBM Plex', 'asri', "'IBM Plex Sans Arabic','Tajawal',sans-serif", 700, 'plexarabic-arabic-700'],
  ['lalezar', 'لالهزار', 'asri', "'Lalezar','Tajawal',sans-serif", 400],
  ['marhey', 'مرحى', 'asri', "'Marhey','Tajawal',sans-serif", 700, 'marhey-arabic-700'],
  ['almarai', 'المراعي', 'asri', "'Almarai','Tajawal',sans-serif", 800],
  ['changa', 'شنجا', 'asri', "'Changa','Tajawal',sans-serif", 700, 'changa-arabic-700'],
  ['alexandria', 'الإسكندرية', 'asri', "'Alexandria','Tajawal',sans-serif", 700, 'alexandria-arabic-700'],
  ['notosans', 'نوتو سنس', 'asri', "'Noto Sans Arabic','Tajawal',sans-serif", 700, 'notosansarabic-arabic-700'],
  ['readex', 'ريدكس', 'asri', "'Readex Pro','Tajawal',sans-serif", 700, 'readex-arabic-700'],
  ['baloo', 'بالو بهيجان', 'asri', "'Baloo Bhaijaan 2','Tajawal',sans-serif", 700, 'baloo-arabic-700'],
  ['lemonada', 'ليموندا', 'asri', "'Lemonada','Tajawal',sans-serif", 700, 'lemonada-arabic-700'],
  ['rubik', 'روبيك', 'asri', "'Rubik','Tajawal',sans-serif", 700, 'rubik-arabic-700']
].map(([id, name, group, css, weight, file]) => ({ id, name, group, css, weight, file }));

/* الرمز (اسم الملف في assets/bg)، الاسم، متوسط اللون، أغمق المواضع وأفتحها (إضاءة نسبية) */
export const PHOTOS = [
  ['sahabi', 'سحابي', '#DDEBF4', 0.753, 0.859],
  ['janibi', 'جانبي', '#E0CABC', 0.079, 0.891],
  ['ibtisam', 'ابتسام', '#F9F4E8', 0.058, 0.959],
  ['mutadarrij', 'متدرج', '#F2E0BE', 0.692, 0.812],
  ['burtuqali', 'برتقالي', '#B26032', 0.089, 0.26],
  ['dakin', 'داكن', '#251911', 0.005, 0.025],
  ['makhtuta', 'مخطوطة', '#C9BA9E', 0.399, 0.615],
  ['alama', 'علامة مائية', '#F5DFE3', 0.744, 0.81],
  ['sahara', 'صحراء', '#A76C48', 0.03, 0.457],
  ['fajr', 'فجر', '#A57D8E', 0.092, 0.45],
  ['layli', 'ليلي', '#1F2745', 0.012, 0.029],
  ['unnabi', 'عنابي', '#580D24', 0.013, 0.046],
  ['waha', 'واحة', '#C26F81', 0.108, 0.428],
  ['jibal', 'جبال', '#D9E5EF', 0.545, 0.854],
  ['idaa', 'إضاءة', '#381E5C', 0.014, 0.039],
  ['bahr', 'بحر', '#092F48', 0.014, 0.041],
  ['mirqat', 'مرقاة', '#AD7247', 0.089, 0.405],
  ['ishraq', 'إشراق', '#AE7570', 0.04, 0.41],
  ['shuruq', 'شروق', '#C79560', 0.155, 0.566],
  ['rabi', 'ربيع', '#F7DDE6', 0.748, 0.799],
  ['dabab_fatih', 'ضباب فاتح', '#E1ECE5', 0.66, 0.865],
  ['sahab_fatih', 'سحاب فاتح', '#F8EBDD', 0.819, 0.878],
  ['shuruq_fatih', 'شروق فاتح', '#F2DDB8', 0.643, 0.787],
  ['kuthban', 'كثبان', '#B17E57', 0.112, 0.428],
  ['lakhil', 'لخيل', '#242A43', 0.012, 0.031],
  ['shams', 'شمس', '#903F21', 0.022, 0.213],
  ['masayil', 'مسايل', '#554759', 0.022, 0.147],
  ['masjid', 'مسجد', '#B07555', 0.089, 0.407],
  ['dabab', 'ضباب', '#C8D8CC', 0.466, 0.753],
  ['adwaa', 'أضواء', '#0A2438', 0.006, 0.037],
  ['sahab', 'سحاب', '#F5D6BA', 0.656, 0.767],
  ['zanbaq', 'زنبق', '#27473A', 0.016, 0.688],
  ['sadila', 'سديلة', '#985472', 0.053, 0.254],
  ['sahil', 'ساحل', '#7FA1AE', 0.12, 0.556]
].map(([id, name, avg, dark, light]) => ({ id, name, avg, dark, light, src: `assets/bg/${id}.webp` }));

export const BACKGROUNDS = ['#FBF3DF', '#FFFDF7', '#F1E4C3', '#E8F2EA', '#E6EEF8', '#F6E8EC', '#EFE7F6', '#123A2B', '#0B3A6C', '#1E1B2E'];
export const INKS = ['#1E1B2E', '#FFFDF7', '#0B3A6C', '#14502F', '#7A1F2B', '#4A2A12', '#3B2A5A', '#FBF3DF'];
export const STROKES = ['#FFFDF7', '#141220', '#C49A52', '#0B3A6C', '#14502F'];

const svg = (inner) => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(
  `<svg xmlns='http://www.w3.org/2000/svg' width='120' height='120' viewBox='0 0 120 120'><g fill='none' ${inner}</g></svg>`);
export const PATTERNS = [
  { id: '', name: 'بدون' },
  { id: 'star', name: 'نجوم', src: svg("stroke='#C49A52' stroke-width='1.6'><rect x='22' y='22' width='76' height='76'/><rect x='22' y='22' width='76' height='76' transform='rotate(45 60 60)'/><circle cx='60' cy='60' r='11'/>") },
  { id: 'arch', name: 'أقواس', src: svg("stroke='#B98A2E' stroke-width='1.7'><path d='M20 110V54a40 40 0 0 1 80 0v56'/><path d='M38 110V58a22 22 0 0 1 44 0v52'/><path d='M0 110V54a40 40 0 0 1 40-40'/><path d='M120 110V54a40 40 0 0 0-40-40'/>") },
  { id: 'arab', name: 'أرابيسك', src: svg("stroke='#C49A52' stroke-width='1.5'><circle cx='30' cy='30' r='26'/><circle cx='90' cy='30' r='26'/><circle cx='30' cy='90' r='26'/><circle cx='90' cy='90' r='26'/><path d='M60 8v104M8 60h104'/>") },
  { id: 'lattice', name: 'شبكة', src: svg("stroke='#8A6D3B' stroke-width='1.4'><path d='M0 60 60 0l60 60-60 60z'/><path d='M0 0l120 120M120 0 0 120'/>") }
];

/* الخطوط لا يُحمَّل ملفها إلا عند استعمالها */
for (const f of FONTS) {
  if (!f.file || !window.FontFace) continue;
  const family = /^'([^']+)'/.exec(f.css)[1];
  document.fonts.add(new FontFace(family, `url(assets/fonts/${f.file}.woff2) format('woff2')`, { weight: String(f.weight), display: 'swap' }));
}

/* ---------- الاختيار المحفوظ ---------- */
const PLAIN = { bg: '', text: '', font: '', pat: '', img: '', blur: 0, shade: 0, size: 0, stroke: '', strokeW: 0 };
const color = (v) => (/^#[0-9a-fA-F]{6}$/.test(v) ? v : '');
const known = (list, id) => (id && list.some((x) => x.id === id) ? id : '');
const number = (v, min, max) => clamp(parseInt(v, 10) || 0, min, max);

function clean(o) {
  return {
    bg: color(o.bg), text: color(o.text), font: known(FONTS, o.font), pat: known(PATTERNS, o.pat), img: known(PHOTOS, o.img),
    blur: number(o.blur, 0, 14), shade: number(o.shade, 0, 70), size: number(o.size, -3, 3),
    stroke: color(o.stroke), strokeW: number(o.strokeW, 0, 6)
  };
}

export let style = clean(load('dq-card-style') || PLAIN);
export function setStyle(change) {
  style = clean({ ...style, ...change });
  save('dq-card-style', style);
}
export const resetStyle = () => setStyle(PLAIN);

const saved = load('dq-card-presets');
export const presets = (Array.isArray(saved) ? saved : []).filter((p) => p?.style).map((p) => ({ name: String(p.name), style: clean(p.style) }));
export function addPreset(name) {
  presets.push({ name: name.slice(0, 24), style });
  if (presets.length > 12) presets.shift();
  save('dq-card-presets', presets);
}
export function removePreset(i) {
  presets.splice(i, 1);
  save('dq-card-presets', presets);
}

export const font = () => FONTS.find((f) => f.id === (style.font || 'almarai'));
export const photo = () => PHOTOS.find((p) => p.id === style.img);
export const pattern = () => PATTERNS.find((p) => p.id && p.id === style.pat);
export const scale = () => [0.7, 0.8, 0.9, 1, 1.12, 1.28, 1.45][style.size + 3];

/* ---------- وضوح النص ---------- */
const DARK = [30, 27, 46], LIGHT = [255, 253, 247];
export const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
export const css = (c) => `rgb(${c.join(',')})`;
export const hex = (c) => '#' + c.map((v) => v.toString(16).padStart(2, '0')).join('');
export const isLight = (c) => c[0] + c[1] + c[2] > 380;

const luminance = (c) => {
  const [r, g, b] = c.map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
export function contrast(a, b) {
  const x = luminance(a), y = luminance(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

/* الصورة قد يكون بعضها فاتحًا وبعضها غامقًا: نختار الأخف من تفتيحها (veil) لنص غامق
   أو تغميقها (shade) لنص فاتح، حتى يبقى النص واضحًا فوق كل موضع منها */
export function ground() {
  const p = photo(), asked = style.shade / 100;
  if (!p) {
    const base = rgb(style.bg || '#FBF3DF').map((v) => Math.round(v * (1 - asked)));
    return { shade: asked, veil: 0, color: base, ink: contrast(DARK, base) >= contrast(LIGHT, base) ? DARK : LIGHT };
  }
  const darken = Math.max(asked, 1 - Math.min(1, (0.1833 / Math.max(p.light, 0.0001)) ** (1 / 2.2)));
  const darkest = p.dark * (1 - asked) ** 2.2;
  const lighten = darkest < 0.2947 ? Math.min(0.72, (0.2947 - darkest) / (1 - darkest)) : 0;
  const useDark = lighten <= darken;
  const shade = useDark ? asked : darken, veil = useDark ? lighten : 0;
  return { shade, veil, ink: useDark ? DARK : LIGHT, color: rgb(p.avg).map((v) => Math.round(v * (1 - shade) * (1 - veil) + 255 * veil)) };
}

/* لون النص: اختيار الزائر إن كان واضحًا (4.5:1 فأكثر)، وإلا فالأوضح تلقائيًا */
export function ink() {
  const g = ground(), wanted = style.text && rgb(style.text);
  return wanted && contrast(wanted, g.color) >= 4.5 ? wanted : g.ink;
}

export function stroke() {
  if (!style.stroke || !style.strokeW) return null;
  const c = rgb(style.stroke), text = ink();
  if (contrast(c, text) >= 2) return c;
  return contrast(DARK, text) >= contrast(LIGHT, text) ? DARK : LIGHT;
}
