/* لوحة تخصيص البطاقة: كل تغيير يظهر على البطاقة فورًا، و«تم» يثبته، والرجوع يلغيه */
import { $, ar, esc, toast } from './util.js';
import * as nav from './nav.js';
import { tap } from './sound.js';
import * as S from './card-style.js';
import { repaint } from './card.js';

const stage = $('stage');
let before = null, group = '';

export function openStylePanel() {
  before = { ...S.style };
  group = S.font().group;
  render();
  stage.classList.add('styling');
  nav.open('styleSheet', {
    onClose() {
      if (before) S.setStyle(before);
      before = null;
      stage.classList.remove('styling');
      repaint();
    }
  });
  repaint(720);
}

function change(o) {
  S.setStyle(o);
  render();
  repaint(720);
}

/* مجموعة أزرار: القيمة في data-v، والمختار عليه on */
const button = (cls, value, on, label, css = '', text = '') =>
  `<button type="button" class="${cls}${on ? ' on' : ''}" data-v="${value}" aria-pressed="${on}" aria-label="${esc(label)}" style="${esc(css)}">${text}</button>`;
const none = (on, label) => button('st-none', '', on, label, '', 'بدون');

function fill(id, html) { if ($(id).dataset.html !== html) { $(id).innerHTML = html; $(id).dataset.html = html; } }

function render() {
  const s = S.style, ground = S.ground().color;
  fill('stBg', S.BACKGROUNDS.map((c, i) => button('st-sw', c, s.bg === c, `لون ${ar(i + 1)}`, `--sw:${c}`)).join(''));
  $('stBgPick').value = s.bg || '#FBF3DF';
  fill('stPhotos', none(!s.img, 'بدون صورة') + S.PHOTOS.map((p) => button('st-photo', p.id, s.img === p.id, p.name, `background-image:url(${p.src})`)).join(''));
  fill('stPatterns', S.PATTERNS.map((p) => (p.id ? button('st-pat', p.id, s.pat === p.id, p.name, `background-image:url("${p.src}")`) : none(!s.pat, 'بدون نقشة'))).join(''));
  fill('stFontTabs', S.FONT_GROUPS.map(([id, name]) => button('st-tab', id, id === group, name, '', name)).join(''));
  fill('stFonts', S.FONTS.filter((f) => f.group === group).map((f) =>
    button('st-chip', f.id, S.font() === f, f.name, `font-family:${f.css};font-weight:${f.weight}`, f.name)).join(''));

  $('stBlur').value = s.blur; $('stBlurVal').textContent = ar(s.blur);
  $('stShade').value = s.shade; $('stShadeVal').textContent = ar(s.shade) + '٪';
  $('stSize').value = s.size;
  $('stSizeVal').textContent = s.size ? `${s.size > 0 ? 'أكبر' : 'أصغر'} ${ar(Math.abs(s.size))}` : 'عادي';

  /* لا نعرض من ألوان النص إلا الواضح على الخلفية الحالية */
  const clear = S.INKS.map((c) => [c, S.contrast(S.rgb(c), ground)]).filter(([, r]) => r >= 4.5).sort((a, b) => b[1] - a[1]).slice(0, 6);
  $('stTextAuto').classList.toggle('on', !s.text);
  $('stTextPick').value = s.text || S.hex(S.ink());
  fill('stInks', clear.map(([c], i) => button('st-sw', c, s.text === c, `لون نص ${ar(i + 1)}`, `--sw:${c}`)).join(''));
  const ratio = s.text ? S.contrast(S.rgb(s.text), ground) : 21;
  $('stNote').hidden = ratio >= 4.5;
  $('stNote').textContent = `اللون الذي اخترته لا يظهر بوضوح على هذه الخلفية، فجعلنا النص ${S.isLight(S.ink()) ? 'أبيض' : 'أسود'} ليبقى مقروءًا.`;

  fill('stStroke', none(!s.stroke, 'بدون حدود') + S.STROKES.map((c, i) => button('st-sw', c, s.stroke === c, `لون حدود ${ar(i + 1)}`, `--sw:${c}`)).join(''));
  $('stStrokeW').value = s.strokeW;
  $('stStrokeVal').textContent = s.stroke && s.strokeW ? ar(s.strokeW) : 'بدون';

  fill('stPresets', S.presets.map((p, i) => `<span class="st-preset"><i style="--sw:${p.style.bg || '#FBF3DF'}"></i>
    <button type="button" data-use="${i}">${esc(p.name)}</button><button type="button" class="st-x" data-del="${i}" aria-label="حذف ${esc(p.name)}">×</button></span>`).join('') ||
    '<span class="st-hint">لا توجد أنماط محفوظة بعد: اضبط الشكل ثم اضغط «حفظ هذا النمط».</span>');
  $('stName').placeholder = `نمط ${ar(S.presets.length + 1)}`;
}

/* ---------- الربط ---------- */
const picks = {
  stBg: (v) => change({ bg: v, img: '' }),
  stPhotos: (v) => change({ img: v }),
  stPatterns: (v) => change({ pat: v }),
  stFontTabs: (v) => { group = v; render(); },
  stFonts: (v) => change({ font: v }),
  stInks: (v) => change({ text: v }),
  stStroke: (v) => change({ stroke: v, strokeW: v ? S.style.strokeW || 2 : 0 })
};
for (const [id, use] of Object.entries(picks)) {
  $(id).addEventListener('click', (e) => { const b = e.target.closest('[data-v]'); if (b) { tap(); use(b.dataset.v); } });
}
const inputs = {
  stBgPick: (v) => ({ bg: v, img: '' }), stTextPick: (v) => ({ text: v }),
  stBlur: (v) => ({ blur: v }), stShade: (v) => ({ shade: v }), stSize: (v) => ({ size: v }),
  stStrokeW: (v) => ({ strokeW: v, stroke: S.style.stroke || (+v ? '#FFFDF7' : '') })
};
for (const [id, use] of Object.entries(inputs)) $(id).addEventListener('input', (e) => change(use(e.target.value)));

$('stTextAuto').onclick = () => { tap(); change({ text: '' }); };
$('stReset').onclick = () => { tap(); S.resetStyle(); group = S.font().group; change({}); toast('عادت البطاقة إلى شكلها الأصلي'); };
$('stDone').onclick = () => { tap(); before = null; nav.close(); };
$('stSave').onclick = () => {
  tap();
  const name = $('stName').value.trim() || $('stName').placeholder;
  S.addPreset(name);
  $('stName').value = '';
  render();
  toast(`حُفظ «${name}»`);
};
$('stPresets').addEventListener('click', (e) => {
  const use = e.target.closest('[data-use]'), del = e.target.closest('[data-del]');
  if (del) { tap(); S.removePreset(+del.dataset.del); render(); }
  if (use) { tap(); group = ''; change(S.presets[+use.dataset.use].style); group = S.font().group; render(); }
});
