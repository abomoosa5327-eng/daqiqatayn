// data.js — بيانات فوائد الكتب (37 كتابًا).
// البنية: BOOKS (الكتب) وCARDS [النص، سطر المصدر، رقم الكتاب، الباب/القسم، الصفحة].
// البطاقات مقسومة على data/p1..p25.js لأن حد التحرير في واجهة GitHub ٢٥٦ كيلوبايت للملف الواحد.
import { BOOKS, COUNTS, P1 } from './data/p1.js';
import { P2 } from './data/p2.js';
import { P3 } from './data/p3.js';
import { P4 } from './data/p4.js';
import { P5 } from './data/p5.js';
import { P6 } from './data/p6.js';
import { P7 } from './data/p7.js';
import { P8 } from './data/p8.js';
import { P9 } from './data/p9.js';
import { P10 } from './data/p10.js';
import { P11 } from './data/p11.js';
import { P12 } from './data/p12.js';
import { P13 } from './data/p13.js';
import { P14 } from './data/p14.js';
import { P15 } from './data/p15.js';
import { P16 } from './data/p16.js';
import { P17 } from './data/p17.js';
import { P18 } from './data/p18.js';
import { P19 } from './data/p19.js';
import { P20 } from './data/p20.js';
import { P21 } from './data/p21.js';
import { P22 } from './data/p22.js';
import { P23 } from './data/p23.js';
import { P24 } from './data/p24.js';
import { P25 } from './data/p25.js';

export const CARDS = [].concat(P1, P2, P3, P4, P5, P6, P7, P8, P9, P10, P11, P12, P13, P14, P15, P16, P17, P18, P19, P20, P21, P22, P23, P24, P25);
export { BOOKS, COUNTS };
