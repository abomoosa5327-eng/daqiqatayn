/* رسم البطاقة صورةً: ما يظهر على الشاشة هو نفسه ما يُحفظ ويُشارك.
   المقاس الأصلي ١٠٨٠×١٣٥٠، وتطول البطاقة إن كان النص أطول من أن يُقرأ في هذا المقاس. */
import { cardKind, qaSegments, splitTitle } from './card-text.js';
import * as S from './card-style.js';
import { last } from './util.js';

const W = 1080, H = 1350, SIDE = 100, LINE = 1.8, GAP = 0.42;
const SIZES = [56, 52, 48, 44, 40, 36, 33, 30, 27, 25, 23];
const QUOTE = "'Scheherazade New',Almarai,serif";           // الأرقام ليست في الأول فتؤخذ من الثاني
const UI = 'Tajawal, sans-serif', DISPLAY = 'Lalezar, Tajawal, sans-serif';
const GOLD = '#C49A52';

/* ---------- الصور والخطوط ---------- */
const images = new Map();
function image(src) {
  if (!images.has(src)) {
    const im = new Image();
    const job = new Promise((done) => { im.onload = () => done(im); im.onerror = () => { images.delete(src); done(null); }; });
    im.src = src;
    images.set(src, job);
  }
  return images.get(src);
}

const fontFor = (spec, sample) => document.fonts?.load(spec, sample).catch(() => {});

/* كل ما تحتاجه البطاقة قبل رسمها؛ ولا ننتظر الخطوط أكثر من ثانيتين على الشبكة البطيئة */
export async function prepareCard(card) {
  const f = S.font(), text = card.text;
  const fonts = Promise.all([
    fontFor(`${f.weight} 40px ${f.css}`, text), fontFor(`700 40px ${QUOTE}`, text), fontFor(`800 40px Almarai`, text),
    fontFor(`400 54px ${DISPLAY}`, 'دقيقتين'), fontFor(`700 24px ${UI}`, `${card.src} 12`)
  ]);
  const [logo, qr, photo, pattern] = await Promise.all([
    image('assets/img/logo.webp'), image('assets/img/qr.png'),
    S.photo() && image(S.photo().src), S.pattern() && image(S.pattern().src),
    Promise.race([fonts, new Promise((done) => setTimeout(done, 2000))])
  ]);
  return { logo, qr, photo, pattern };
}

/* ---------- تقسيم النص إلى أسطر ---------- */
const TAKHRIJ = /^([\s.،]*)((?:رواه|رواة|أخرجه|اخرجه|صححه|حسنه|متفق عليه|أبو داود|النسائي|ابن ماجه|البخاري|مسلم|الترمذي)[\s\S]*)$/;

/* q: ‏0 نص، 1 اقتباس بين ﴿﴾ أو «»، 2 تخريج الحديث بعد الاقتباس */
function runs(text) {
  const out = [];
  let from = 0;
  for (const m of text.matchAll(/﴿[^﴾]{0,400}﴾|«[^»]{0,300}»/g)) {
    out.push({ t: text.slice(from, m.index), q: 0 }, { t: m[0], q: 1 });
    from = m.index + m[0].length;
  }
  const tail = text.slice(from), t = TAKHRIJ.exec(tail);
  if (from && t) out.push({ t: t[1], q: 0 }, { t: t[2], q: 2 });
  else out.push({ t: tail, q: 0 });
  return out;
}

/* تُقاس كل كلمة مرة واحدة، ثم يُحسب التقسيم لأي حجم بالضرب فقط.
   وقد تكون الكلمة قطعًا مختلفة الخط متلاصقة، مثل: «العلم»، فلا تُفصل النقطة عن القوس */
function measure(ctx, text, f) {
  const fonts = [`${f.weight} 100px ${f.css}`, `700 102px ${QUOTE}`, `${f.weight} 100px ${f.css}`];
  const width = (s, q) => { ctx.font = fonts[q]; return ctx.measureText(s).width / 100; };
  const space = [0, 1, 2].map((q) => width(' ', q));
  return text.split('\n').map((p) => {
    const words = [];
    let glued = false;                                       // انتهت القطعة السابقة بلا مسافة
    for (const { t, q } of runs(p)) {
      for (const piece of t.split(/(\s+)/)) {
        if (!piece) continue;
        if (!piece.trim()) { glued = false; continue; }
        const part = { t: piece, q, w: width(piece, q) };
        if (glued) { last(words).parts.push(part); last(words).w += part.w; }
        else words.push({ parts: [part], w: part.w, s: space[q] });
        glued = true;
      }
    }
    return words;
  }).filter((p) => p.length);
}

const lineWidth = (line) => line.reduce((sum, word, i) => sum + word.w + (i ? word.s : 0), 0);

function wrap(paragraphs, max) {
  return paragraphs.flatMap((words) => {
    const lines = [[]];
    let used = 0;
    for (const word of words) {
      const add = word.w + (last(lines).length ? word.s : 0);
      if (used + add > max && last(lines).length) { lines.push([word]); used = word.w; }
      else { last(lines).push(word); used += add; }
    }
    /* لا نترك كلمة وحيدة في آخر سطر من الفقرة */
    const end = last(lines), before = lines[lines.length - 2];
    if (before && end.length === 1 && before.length > 2 && lineWidth([last(before), ...end]) <= max) end.unshift(before.pop());
    return lines;
  });
}

function fit(blocks, max, room) {
  const sizes = SIZES.map((v) => Math.round(v * S.scale()));
  let out;
  for (const size of sizes) {
    const laid = blocks.map((b) => ({ ...b, lines: wrap(b.words, max / size) }));
    const count = laid.reduce((sum, b) => sum + b.lines.length, 0);
    out = { size, blocks: laid, height: (count + (laid.length - 1) * GAP) * size * LINE };
    if (out.height <= room) break;
  }
  return out;
}

function plainWrap(ctx, text, max) {
  const lines = [];
  for (const word of text.split(/\s+/)) {
    const longer = lines.length ? `${last(lines)} ${word}` : word;
    if (lines.length && ctx.measureText(longer).width <= max) lines[lines.length - 1] = longer;
    else lines.push(word);
  }
  return lines;
}

/* المصدر كاملًا في سطر أو سطرين */
function sourceLines(ctx, src) {
  if (!src) return null;
  let lines, size;
  for (size of [26, 24, 22, 20, 18, 16]) {
    ctx.font = `700 ${size}px ${UI}`;
    lines = plainWrap(ctx, src, W - 2 * SIDE);
    if (lines.length <= 2) break;
  }
  return { size, lines };
}

/* ---------- الخلفية ---------- */
/* الضباب: خاصية المتصفح إن وُجدت، وإلا تصغير ثم تكبير (سفاري القديم) */
function blurred(ctx, height, amount, draw) {
  if (!amount) { draw(ctx); return; }
  if ('filter' in ctx) {
    ctx.save();
    ctx.filter = `blur(${amount}px)`;
    draw(ctx);
    ctx.restore();
    return;
  }
  const k = 1 / (1 + amount * 0.7);
  const small = Object.assign(document.createElement('canvas'), { width: Math.ceil(W * k), height: Math.ceil(height * k) });
  const c = small.getContext('2d');
  c.scale(k, k);
  draw(c);
  ctx.save();
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(small, 0, 0, W, height);
  ctx.restore();
}

function background(ctx, height, { photo, pattern }) {
  if (S.style.bg) ctx.fillStyle = S.style.bg;
  else {
    const g = ctx.createLinearGradient(0, 0, W, height);
    g.addColorStop(0, '#FFFDF7'); g.addColorStop(0.5, '#FBF3DF'); g.addColorStop(1, '#F5E8C9');
    ctx.fillStyle = g;
  }
  ctx.fillRect(0, 0, W, height);
  const { shade, veil } = S.ground(), blur = S.style.blur;
  if (photo) {
    const k = Math.max((W + 4 * blur) / photo.naturalWidth, (height + 4 * blur) / photo.naturalHeight);
    const w = photo.naturalWidth * k, h = photo.naturalHeight * k;
    blurred(ctx, height, blur, (c) => c.drawImage(photo, (W - w) / 2, (height - h) / 2, w, h));
  }
  if (veil) { ctx.fillStyle = `rgba(255,255,255,${veil})`; ctx.fillRect(0, 0, W, height); }
  if (pattern) {
    blurred(ctx, height, blur, (c) => {
      c.globalAlpha = 0.55;
      for (let x = -260; x < W + 260; x += 260) for (let y = -260; y < height + 260; y += 260) c.drawImage(pattern, x, y, 260, 260);
      c.globalAlpha = 1;
    });
  }
  if (shade) { ctx.fillStyle = `rgba(0,0,0,${shade})`; ctx.fillRect(0, 0, W, height); }
}

function box(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/* ---------- الرسم ---------- */
export function paintCard(canvas, card, art, width = W) {
  let ctx = canvas.getContext('2d');
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  const f = S.font(), { title, body } = splitTitle(card.text), kind = cardKind(card.text, title);
  const source = sourceLines(ctx, card.src);
  const top = title ? 492 : 430, bottom = source?.lines.length > 1 ? 430 : 400;

  const blocks = qaSegments(body).map((s) => ({ k: s.k, words: measure(ctx, s.t, f) }));
  const text = fit(blocks, W - 2 * SIDE, H - top - bottom);
  const height = Math.round(Math.max(H, top + text.height + bottom + (text.height > H - top - bottom ? 60 : 0)));

  const k = width / W;
  canvas.width = width;
  canvas.height = Math.round(height * k);
  ctx = canvas.getContext('2d');
  ctx.scale(k, k);
  ctx.direction = 'rtl';
  ctx.textAlign = 'center';
  ctx.lineJoin = 'round';

  const ink = S.ink(), light = S.isLight(ink), navy = light ? '#FFFDF7' : '#0B3A6C';
  const byKind = { ayah: light ? '#9FE0BC' : '#14502F', hadith: light ? '#F0D49A' : '#7A4E0C' };

  background(ctx, height, art);
  ctx.strokeStyle = GOLD; ctx.lineWidth = 6;
  box(ctx, 34, 34, W - 68, height - 68, 42); ctx.stroke();
  ctx.strokeStyle = 'rgba(196,154,82,.45)'; ctx.lineWidth = 2;
  box(ctx, 56, 56, W - 112, height - 112, 32); ctx.stroke();

  if (art.logo) {
    ctx.save();
    ctx.beginPath(); ctx.arc(W / 2, 210, 104, 0, Math.PI * 2); ctx.clip();
    ctx.drawImage(art.logo, W / 2 - 104, 106, 208, 208);
    ctx.restore();
  }
  const say = (t, y, font, fill) => { ctx.font = font; ctx.fillStyle = fill; ctx.fillText(t, W / 2, y); };
  say('دقيقتين', 372, `400 54px ${DISPLAY}`, navy);
  say('فائدة في دقيقتين', 408, `700 24px ${UI}`, GOLD);
  if (title) say(title, 470, `${f.weight} 34px ${f.css}`, byKind[kind] || (light ? '#E7C97A' : '#6A6478'));

  /* نص الفائدة */
  const quote = byKind[kind] || (light ? '#8FD3AE' : '#0A5A36'), outline = S.stroke(), step = text.size * LINE;
  const fonts = [`${f.weight} ${text.size}px ${f.css}`, `700 ${text.size * 1.02}px ${QUOTE}`];
  let y = top + Math.max(0, (height - top - bottom - text.height) / 2) + text.size;
  ctx.textAlign = 'right';
  if (outline) { ctx.strokeStyle = S.css(outline); ctx.lineWidth = Math.max(1, S.style.strokeW * 1.6); }
  for (const block of text.blocks) {
    const plain = block.k === 'q' ? navy : S.css(ink);
    for (const line of block.lines) {
      let x = W / 2 + (lineWidth(line) * text.size) / 2;
      line.forEach((word, i) => {
        if (i) x -= word.s * text.size;
        for (const part of word.parts) {
          ctx.font = fonts[part.q === 1 ? 1 : 0];
          ctx.fillStyle = part.q ? quote : plain;
          if (outline) ctx.strokeText(part.t, x, y);
          ctx.fillText(part.t, x, y);
          x -= part.w * text.size;
        }
      });
      y += step;
    }
    y += step * GAP;
  }
  ctx.textAlign = 'center';

  if (source) {
    const at = height - (source.lines.length > 1 ? 396 : 366);
    source.lines.forEach((t, i) => say(t, at + i * 30, `700 ${source.size}px ${UI}`, light ? '#E7C97A' : '#8C6323'));
  }
  if (art.qr) {
    ctx.fillStyle = '#FFFCF4';
    box(ctx, W / 2 - 80, height - 336, 160, 160, 16); ctx.fill();
    ctx.drawImage(art.qr, W / 2 - 70, height - 326, 140, 140);
  }
  say('امسح الرمز لبطاقات أكثر', height - 146, `700 22px ${UI}`, light ? 'rgba(255,253,247,.78)' : '#6A6478');
  say('دقيقتين — فائدة في دقيقتين', height - 88, `400 26px ${DISPLAY}`, navy);
}

export const toBlob = (canvas) => new Promise((done, fail) => {
  canvas.toBlob((b) => (b ? done(b) : fail(new Error('no image'))), 'image/png');
});
