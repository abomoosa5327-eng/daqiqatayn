// data.js — بيانات فوائد الكتب (14 كتابًا).
// البنية: BOOKS (الكتب) وCARDS [النص، سطر المصدر، رقم الكتاب، الباب/القسم، الصفحة].
// البطاقات مقسومة على data/p1..p9.js لأن حد التحرير في واجهة GitHub ٢٥٦ كيلوبايت للملف الواحد.
import { BOOKS, COUNTS, P1 } from './data/p1.js';
import { P2 } from './data/p2.js';
import { P3 } from './data/p3.js';
import { P4 } from './data/p4.js';
import { P5 } from './data/p5.js';
import { P6 } from './data/p6.js';
import { P7 } from './data/p7.js';
import { P8 } from './data/p8.js';
import { P9 } from './data/p9.js';

export const CARDS = [].concat(P1, P2, P3, P4, P5, P6, P7, P8, P9);
export { BOOKS, COUNTS };
