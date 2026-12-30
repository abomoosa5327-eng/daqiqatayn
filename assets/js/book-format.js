/* قراءة ملف الكتاب (books/NNN.txt).
   ملف واحد يستعمله الموقع وأداة البناء والإشعارات، فلا يختلف الفهم بينها.

   شكل الملف:
     العنوان: اسم الكتاب كما يظهر للزائر
     التعريف: سطر صغير تحت العنوان (اختياري)
     اللون: #1E5B3A
     القسم: عام            ← أو: مواسم
     المصدر: اسم الكتاب، ص {ص}

     ### ص 12 | اسم الباب
     نص الفائدة في سطر أو أكثر

   سطر البطاقة: ### الصفحة | الباب | مصدر خاص بهذه البطاقة  (وكلها اختيارية)
   ولتغيير المصدر لما بعده من البطاقات: سطر مستقل يبدأ بـ «@المصدر:». */

const KEYS = { 'العنوان': 'title', 'التعريف': 'meta', 'اللون': 'color', 'القسم': 'section', 'المصدر': 'source' };

export function parseBook(raw) {
  const book = { title: '', meta: '', color: '', section: '', source: '', cards: [] };
  let source = '', card = null, body = [];

  const flush = () => {
    if (!card) return;
    card.text = body.join('\n').trim();
    if (card.text) book.cards.push(card);
    card = null; body = [];
  };

  for (const line of String(raw).replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').split('\n')) {
    if (line.startsWith('###')) {
      flush();
      const [page = '', section = '', own = ''] = line.slice(3).split('|').map((s) => s.trim());
      const p = page.replace(/^ص\s*/, '');
      card = { page: p, section, src: own || fillSource(source, p) };
    } else if (line.startsWith('@المصدر:')) {
      flush();
      source = line.slice(8).trim();
    } else if (card) {
      body.push(line);
    } else {
      const at = line.indexOf(':');
      const key = at > 0 && KEYS[line.slice(0, at).trim()];
      if (key) {
        book[key] = line.slice(at + 1).trim();
        if (key === 'source') source = book.source;
      }
    }
  }
  flush();
  return book;
}

/* «المصدر» قالب فيه {ص}؛ وإن كانت البطاقة بلا صفحة حُذف ذكر الصفحة كله */
function fillSource(template, page) {
  if (page) return template.replace('{ص}', page);
  return template.replace(/[،,]?\s*(ص|صفحة)?\s*\{ص\}/, '').trim();
}
