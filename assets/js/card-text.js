/* فهم نص البطاقة: العنوان، ونوعها، والسؤال والجواب، وأول حرف من الجواب.
   النص نفسه لا يتغير، وإنما يُقسَّم للعرض فقط. */

/* أول سطر قصير بلا علامة نهاية عنوان، مثل «فائدة» أو «قالوا» */
export function splitTitle(text) {
  const t = String(text || '');
  const at = t.indexOf('\n');
  if (at <= 0) return { title: '', body: t };
  const first = t.slice(0, at).trim();
  const body = t.slice(at + 1).trimStart();
  const isTitle = first && first.length <= 42 && first.split(/\s+/).length <= 5 &&
    !/[.؟!،:؛]$/.test(first) && body.length >= 12;
  return isTitle ? { title: first, body } : { title: '', body: t };
}

const HADITH = /رسول الله|ﷺ|صلى الله عليه وسلم|عن النبي|قال النبي|رواه\s|أخرجه|صححه|حسنه|متفق عليه|الترمذي|أبو\s*داود|النسائي|ابن ماجه|البخاري|الألباني/;
const AYAH = /﴿|\[[^\]\n]{0,40}[:،]\s*[٠-٩0-9]+\s*\]|\([^)\n]{0,40}[:،]\s*[٠-٩0-9]+\s*\)/;

/* نوع البطاقة يحدد لون الاقتباس: hadith ذهبي، ayah أخضر */
export function cardKind(text, title = '') {
  if (/^حديث/.test(title)) return 'hadith';
  if (/^(آية|تدبر)/.test(title)) return 'ayah';
  if (HADITH.test(text)) return 'hadith';
  if (AYAH.test(text)) return 'ayah';
  return '';
}

/* «س:» و«ج:» في أول السطر ← كتل منفصلة: q سؤال، a جواب، '' ما عداهما */
export function qaSegments(text) {
  const t = String(text || '');
  const marks = [...t.matchAll(/(^|\n)[ \t]*([سج])[ \t]*[:：/][ \t]*/g)]
    .map((m) => ({ at: m.index + m[1].length, k: m[2] === 'س' ? 'q' : 'a' }));
  if (marks.length < 2 || marks[0].k !== 'q') return [{ k: '', t }];
  const out = [];
  const before = t.slice(0, marks[0].at).trimEnd();
  if (before) out.push({ k: '', t: before });
  marks.forEach((m, i) => {
    const piece = t.slice(m.at, i + 1 < marks.length ? marks[i + 1].at : t.length).trimEnd();
    if (piece) out.push({ k: m.k, t: piece });
  });
  return out;
}

/* حروف شاشة «اختر حرفًا» */
export const LETTERS = ['أ', 'ا', 'ب', 'ت', 'ث', 'ج', 'ح', 'خ', 'د', 'ذ', 'ر', 'ز', 'س', 'ش', 'ص', 'ض', 'ط', 'ظ', 'ع', 'غ', 'ف', 'ق', 'ك', 'ل', 'م', 'ن', 'ه', 'و', 'ي'];
const SAME = { 'إ': 'أ', 'آ': 'أ', 'ؤ': 'أ', 'ئ': 'أ', 'ٱ': 'ا', 'ة': 'ه', 'ى': 'ي' };

/* أول حرف من الجواب، أو من النص بعد عنوانه إن لم يكن سؤالًا وجوابًا */
export function firstLetter(text) {
  const { body } = splitTitle(text);
  const answer = qaSegments(body).find((s) => s.k === 'a');
  const m = (answer ? answer.t.replace(/^\s*ج\s*[:：/]/, '') : body).match(/[\u0621-\u064A]/);
  if (!m) return '';
  const ch = SAME[m[0]] || m[0];
  return LETTERS.includes(ch) ? ch : '';
}
