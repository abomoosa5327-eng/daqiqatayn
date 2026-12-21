// data.js — بيانات فوائد الكتب (10 كتابًا).
// البنية: BOOKS (الكتب) وCARDS [النص، سطر «من كتاب: …، ص …»، رقم الكتاب، الباب/القسم، الصفحة].
// البطاقات مقسومة على data/p1..p6.js لأن حد التحرير في واجهة GitHub ٢٥٦ كيلوبايت للملف الواحد.
import { BOOKS, COUNTS, P1 } from './data/p1.js';
import { P2 } from './data/p2.js';
import { P3 } from './data/p3.js';
import { P4 } from './data/p4.js';
import { P5 } from './data/p5.js';
import { P6 } from './data/p6.js';

export const CARDS = [].concat(P1, P2, P3, P4, P5, P6);
export { BOOKS, COUNTS };
