/* ============ فهم الجملة اللي بيكتبها ============
   هو بيكتب «دفعت 100 جنيه أكل» وIngobia تحوّلها لحركة.
   ده قاموس وقواعد مكتوبة بالإيد، مش موديل: كل كلمة بتتطابق مع كلمة في القاموس،
   والأرقام اللي بتتكتب بالكلام بتتحول لأرقام، واللي مش مفهوم بيقول عليه بصراحة
   بدل ما يخمّن ويكتب سجل غلط. */
const Parse = (() => {
  /* ---------- التنظيف: الحروف اللي بتتكتب بأشكال مختلفة ---------- */
  /* أي حرف مش عربي ولا إنجليزي ولا رقم بيتشال: «مواصلات/» و«مواصلات.» و«مواصلات،»
     كلهم بيبقوا كلمة واحدة. والمحارف المخفية اللي الكيبورد بيحطها (علامة الاتجاه،
     المسافة غير الفاصلة، ZWSP) والتطويل والتشكيل بيتشالوا بدل ما يبوّظوا الكلمة. */
  const clean = (s) => U.digits(String(s || ''))
    .replace(/[\u0640\u064b-\u0652\u200b-\u200f\u00a0\ufeff]/g, '')
    .replace(/[^\u0621-\u064Aa-zA-Z0-9 ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const norm = (s) => Categories.norm(clean(s));
  /* الكلمات زي ما هو كتبها بعد شيل العلامات: الاسم اللي بيتعمل لازم يبقى هو اللي
     شافه على الشاشة، مش النسخة المنظفة بتاعة المطابقة */
  const words = (s) => clean(s).split(' ').filter(Boolean);
  const tokens = (s) => words(s).map((w) => Categories.norm(w)).filter(Boolean);

  /* القاموس بيتكتب بالعربي العادي وبيتخزن بعد التنظيف، عشان «مية» و«ميه» يبقوا حاجة واحدة */
  const keyed = (obj) => {
    const out = {};
    Object.keys(obj).forEach((k) => { out[norm(k)] = obj[k]; });
    return out;
  };

  /* ---------- الأرقام بالكلام ---------- */
  const UNITS = keyed({
    'واحد': 1, 'واحدة': 1, 'اتنين': 2, 'اثنين': 2, 'تلاتة': 3, 'تلاته': 3, 'ثلاثة': 3,
    'اربعة': 4, 'اربعه': 4, 'خمسة': 5, 'خمسه': 5, 'ستة': 6, 'سته': 6,
    'سبعة': 7, 'سبعه': 7, 'تمانية': 8, 'تمانيه': 8, 'ثمانية': 8,
    'تسعة': 9, 'تسعه': 9, 'عشرة': 10, 'عشره': 10
  });
  const TEENS = keyed({
    'حداشر': 11, 'اتناشر': 12, 'تلاتاشر': 13, 'اربعتاشر': 14, 'خمستاشر': 15,
    'ستاشر': 16, 'سبعتاشر': 17, 'تمنتاشر': 18, 'تسعتاشر': 19
  });
  const TENS = keyed({
    'عشرين': 20, 'تلاتين': 30, 'اربعين': 40, 'خمسين': 50,
    'ستين': 60, 'سبعين': 70, 'تمانين': 80, 'تسعين': 90
  });
  const HUNDREDS = keyed({
    'مية': 100, 'ميه': 100, 'ميتين': 200, 'تلتمية': 300, 'تلتميه': 300,
    'ربعمية': 400, 'ربعميه': 400, 'خمسمية': 500, 'خمسميه': 500,
    'ستمية': 600, 'ستميه': 600, 'سبعمية': 700, 'سبعميه': 700,
    'تمنمية': 800, 'تمنميه': 800, 'تسعمية': 900, 'تسعميه': 900
  });
  const THOUSANDS = keyed({
    'الف': 1000, 'ألف': 1000, 'الفين': 2000, 'ألفين': 2000, 'مليون': 1000000
  });
  /* «تلات الاف» = 3 × 1000، و«الاف» لوحدها مش رقم */
  const THOUSAND_PLURAL = keyed({ 'الاف': 1, 'آلاف': 1, 'الافا': 1 });
  const FRACTIONS = keyed({ 'نص': 0.5, 'نصين': 1, 'ربع': 0.25, 'تلات تربع': 0.75, 'تلاتتربع': 0.75 });

  /* ---------- المناسبات: نوع + وقت افتراضي ----------
     المناسبة مش فئة: «فرح» مش مصروف هدايا، دي مناسبة ليها تاريخ ووقت. */
  const OCCASIONS = keyed({
    'فرح': { type: 'wedding', time: '19:00', label: 'فرح' },
    'فرحه': { type: 'wedding', time: '19:00', label: 'فرح' },
    'جواز': { type: 'wedding', time: '19:00', label: 'فرح' },
    'حنة': { type: 'henna', time: '19:00', label: 'حنة' },
    'حنه': { type: 'henna', time: '19:00', label: 'حنة' },
    'خطوبة': { type: 'engagement', time: '19:00', label: 'خطوبة' },
    'خطوبه': { type: 'engagement', time: '19:00', label: 'خطوبة' },
    'غدا': { type: 'lunch', time: '14:00', label: 'غدا' },
    'غداء': { type: 'lunch', time: '14:00', label: 'غدا' },
    'عزومة': { type: 'lunch', time: '14:00', label: 'عزومة' },
    'فطار': { type: 'breakfast', time: '10:00', label: 'فطار' },
    'افطار': { type: 'breakfast', time: '10:00', label: 'فطار' },
    'دكتور': { type: 'doctor', time: '10:00', label: 'دكتور' },
    'تحاليل': { type: 'doctor', time: '10:00', label: 'تحاليل' },
    'اشعة': { type: 'doctor', time: '10:00', label: 'أشعة' },
    'مدرسة': { type: 'school', time: '08:00', label: 'مدرسة' },
    'مدرسه': { type: 'school', time: '08:00', label: 'مدرسة' },
    'امتحان': { type: 'school', time: '08:00', label: 'امتحان' },
    'شغل': { type: 'work', time: '09:00', label: 'شغل' },
    'انترفيو': { type: 'work', time: '09:00', label: 'انترفيو' },
    'مقابلة': { type: 'work', time: '09:00', label: 'مقابلة' },
    'سفر': { type: 'travel', time: '07:00', label: 'سفر' },
    'رحلة': { type: 'travel', time: '07:00', label: 'رحلة' },
    'قسط': { type: 'due', time: '10:00', label: 'قسط' },
    'فاتورة': { type: 'due', time: '10:00', label: 'فاتورة' },
    'فاتوره': { type: 'due', time: '10:00', label: 'فاتورة' },
    'تسليم': { type: 'due', time: '10:00', label: 'تسليم' }
  });

  /* أفعال النية: «هجيب/هشتري/عايز/محتاج/ناوي» دي نية، مش فلوس اتصرفت */
  const INTENT_VERBS = keyed({
    'هجيب': 1, 'هشتري': 1, 'هحجز': 1, 'هطلب': 1, 'هسدد': 1, 'هصرف': 1, 'هخرج': 1,
    'عايز': 1, 'عاوز': 1, 'محتاج': 1, 'ناوي': 1, 'نفسي': 1, 'لازم': 1, 'مفروض': 1
  });

  /* وحدات الكمية: «2 كيلو» مش مبلغ، ده عدد */
  const QTY_UNIT = keyed({
    'كيلو': 1, 'كيلوجرام': 1, 'كجم': 1, 'جرام': 1, 'لتر': 1, 'علبة': 1, 'علبه': 1,
    'كيس': 1, 'كرتونة': 1, 'كرتونه': 1, 'متر': 1, 'عبوة': 1, 'عبوه': 1, 'زجاجة': 1,
    'زجاجه': 1, 'شيكارة': 1, 'شكارة': 1, 'قطعة': 1, 'قطعه': 1, 'رغيف': 1, 'دستة': 1, 'دسته': 1
  });

  /* الكلمات اللي بتقول إن الرقم ده فلوس */
  const MONEY = keyed({
    'جنيه': 1, 'جنيهات': 1, 'جنية': 1, 'ج': 1, 'م': 1, 'ريال': 1, 'دولار': 1, 'يورو': 1, 'قرش': 1
  });

  /* ---------- الكلمات اللي معناها فئة ---------- */
  /* القاموس مبني على فئات البرنامج نفسها + الكلام اللي بيتقال في الشارع.
     اللي مش هنا بيتقال عليه «فئة غير مضافة» ومش بيتخمّن. */
  const SYNONYMS = {
    food: ['اكل', 'أكل', 'غدا', 'غداء', 'فطار', 'فطور', 'عشا', 'عشاء', 'مطعم', 'كشري', 'فول', 'طعمية', 'ساندوتش', 'سندوتش', 'برجر', 'شاورما', 'فراخ', 'لحمة', 'لحمه', 'سمك', 'رز', 'مكرونة', 'حلويات', 'حلو', 'جاتوه', 'اكل بره', 'طلبات', 'دليفري', 'فاست فود'],
    groceries: ['بقالة', 'بقاله', 'سوبر ماركت', 'سوبرماركت', 'خضار', 'خضرة', 'فاكهة', 'فاكهه', 'لحمة', 'بقالة البيت', 'سوق'],
    coffee: ['قهوة', 'قهوه', 'كافيه', 'كوفي', 'كوفي شوب', 'شاي', 'نسكافيه', 'اسبريسو', 'لاتيه'],
    drinks: ['مشروبات', 'عصير', 'بيبسي', 'كولا', 'مياه', 'ميه غازية', 'ريد بُل', 'ريدبول'],
    transport: ['مواصلات', 'مواصله', 'نقل', 'اتوبيس', 'أتوبيس', 'ميكروباص', 'مشروع', 'مترو', 'تاكسي', 'تاكسى', 'اوبر', 'أوبر', 'كريم', 'توكتوك', 'توك توك', 'سواق', 'بنزين العربية'],
    fuel: ['بنزين', 'وقود', 'سولار', 'غاز العربية', 'محطة بنزين'],
    electricity: ['كهربا', 'كهرباء', 'فاتورة الكهربا', 'عداد الكهربا'],
    water: ['ميه البيت', 'مياه البيت', 'فاتورة الميه', 'فاتورة المياه', 'عداد الميه'],
    gas: ['غاز', 'انبوبة', 'أنبوبة', 'انبوبه', 'اسطوانة غاز'],
    internet: ['نت', 'انترنت', 'إنترنت', 'واي فاي', 'راوتر', 'باقة النت'],
    phone: ['موبايل', 'تليفون', 'شحن', 'شحن رصيد', 'خط', 'باقة', 'فودافون', 'اورنج', 'اتصالات', 'وي'],
    rent: ['ايجار', 'إيجار', 'ايجار الشقة', 'سكن', 'شقة', 'شقتي'],
    house: ['بيت', 'مصاريف البيت', 'مستلزمات البيت', 'منظفات', 'صابون', 'ادوات البيت', 'أدوات البيت', 'فرش', 'مواسير', 'سباك', 'كهربائي', 'نجار'],
    health: ['صحة', 'صحه', 'دكتور', 'دوا', 'دواء', 'علاج', 'مستشفى', 'صيدلية', 'صيدليه', 'تحليل', 'اشعة', 'أشعة', 'سنان', 'دكتور اسنان', 'عيادة', 'عياده', 'كشف'],
    education: ['تعليم', 'مدرسة', 'مدرسه', 'دروس', 'درس', 'كورس', 'جامعة', 'جامعه', 'كتب', 'كتاب', 'مصاريف مدرسة', 'سنتريشن'],
    clothes: ['لبس', 'ملابس', 'هدوم', 'هدومي', 'جزمة', 'جزوه', 'تيشيرت', 'بنطلون', 'قميص', 'فستان', 'كوتشي', 'شوز'],
    fun: ['ترفيه', 'خروجة', 'خرجة', 'خروجات', 'سينما', 'لعبة', 'العاب', 'ألعاب', 'بلايستيشن', 'ملاهي', 'فسحة', 'رحلة'],
    gifts: ['هدية', 'هديه', 'هدايا', 'مناسبة', 'سبوع'],
    gameya: ['جمعية', 'جمعيه', 'جمعيات', 'قسط الجمعية'],
    installment: ['قسط', 'اقساط', 'أقساط', 'قسط الشهر', 'دفعة قسط'],
    repairs: ['اصلاح', 'إصلاح', 'صيانة', 'صيانه', 'تصليح', 'تصلح'],
    car: ['عربية', 'عربيه', 'سيارة', 'سياره', 'ميكانيكي', 'زيت عربية', 'غسيل عربية', 'رخصة'],
    travel: ['سفر', 'سفرة', 'تذاكر', 'تذكرة', 'طيران', 'فندق', 'حجز فندق', 'عمرة', 'مصيف'],
    sport: ['رياضة', 'رياضه', 'جيم', 'نادي', 'نادى', 'سباحة', 'كورة'],
    electronics: ['الكترونيات', 'إلكترونيات', 'لابتوب', 'كمبيوتر', 'شاشة', 'شاشه', 'موبايل جديد', 'تلفزيون', 'سماعة', 'شارجر'],
    kids: ['ولاد', 'اولاد', 'أولاد', 'اطفال', 'أطفال', 'بيبي', 'حفاضات', 'لبس الولاد', 'مصاريف الولاد'],
    pets: ['حيوانات', 'قطة', 'قطه', 'كلب', 'اكل القطط', 'بيطري'],
    charity: ['تبرع', 'تبرعات', 'صدقة', 'صدقه', 'زكاة', 'زكاه'],
    cigarettes: ['سجاير', 'سجائر', 'دخان', 'فيب', 'معسل'],
    /* الدخل */
    salary: ['مرتب', 'راتب', 'المرتب', 'قبض', 'قبضت'],
    parttime: ['شغل حر', 'فريلانس', 'دوام جزئي', 'بارت تايم', 'شغلانة', 'شغل'],
    invest: ['استثمار', 'ارباح', 'أرباح', 'اسهم', 'أسهم', 'توزيعات'],
    bonus: ['مكافاة', 'مكافأة', 'بونس', 'حافز'],
    income_gift: ['هدية جاتلي', 'فلوس هدية'],
    sales: ['مبيعات', 'بيعة', 'فاتورة بيع'],
    sold: ['بعت', 'بيع', 'بعت حاجة'],
    debt_back: ['دين رجعلي', 'سلفة رجعت', 'رجّعلي فلوس', 'رجعلي فلوس']
  };

  /* الفعل اللي بيقول نوع الحركة */
  const OUT_VERBS = keyed({
    'دفعت': 1, 'صرفت': 1, 'اشتريت': 1, 'شريت': 1, 'حجزت': 1, 'طلبت': 1, 'سددت': 1, 'خرج': 1, 'خرجت': 1, 'دفع': 1, 'صرف': 1
  });
  const IN_VERBS = keyed({
    'قبضت': 1, 'استلمت': 1, 'جالي': 1, 'جاتلي': 1, 'دخل': 1, 'دخلت': 1, 'كسبت': 1, 'اخدت': 1, 'أخدت': 1, 'وصلني': 1
  });

  /* ---------- التواريخ ---------- */
  /* تاريخ مكتوب بالأرقام: 5/12 أو 12-5 أو 2026/12/5 (يوم/شهر/سنة، والسنة لوحدها في الأول) */
  const numDate = (text, today) => {
    const m = String(text || '').match(/(\d{1,4})\s*[\/\-.]\s*(\d{1,2})(?:\s*[\/\-.]\s*(\d{1,4}))?/);
    if (!m) return null;
    let y; let mo; let dd;
    if (m[1].length === 4) { y = Number(m[1]); mo = Number(m[2]); dd = m[3] ? Number(m[3]) : 1; }
    else { dd = Number(m[1]); mo = Number(m[2]); y = m[3] ? Number(m[3]) : Number(today.slice(0, 4)); }
    if (y < 100) y += 2000;
    if (mo < 1 || mo > 12 || dd < 1 || dd > 31) return null;
    const pad = (n) => (n < 10 ? '0' + n : '' + n);
    const iso = y + '-' + pad(mo) + '-' + pad(dd);
    return { date: iso, label: pad(dd) + '/' + pad(mo), matched: m[0] };
  };

  /* أسماء الشهور بالعربي اللي بتتكتب في مصر: «12 ديسمبر» */
  const MONTHS = keyed({
    'يناير': 1, 'فبراير': 2, 'مارس': 3, 'ابريل': 4, 'أبريل': 4, 'مايو': 5, 'ماي': 5,
    'يونيو': 6, 'يونيه': 6, 'يوليو': 7, 'يوليه': 7, 'اغسطس': 8, 'أغسطس': 8,
    'سبتمبر': 9, 'اكتوبر': 10, 'أكتوبر': 10, 'نوفمبر': 11, 'ديسمبر': 12
  });
  const lastDay = (y, m) => new Date(y, m, 0).getDate();

  /* «12 ديسمبر» أو «ديسمبر 12» أو «12 ديسمبر 2026». اليوم اللي جنب الشهر هو اليوم،
     والسنة اللي جنبه 4 أرقام هي السنة. من غير سنة: بناخد السنة الحالية، ولو التاريخ
     بقى قديم أكتر من شهرين بنفترض إنه السنة الجاية («فرح محمود 12 يناير» في ديسمبر). */
  const monthDate = (text, today) => {
    const ws = words(text);
    const t = ws.map((w) => Categories.norm(w));
    for (let i = 0; i < t.length; i += 1) {
      const mo = MONTHS[t[i]] || MONTHS[t[i].replace(/^ال/, '')];
      if (!mo) continue;
      let dayIdx = null;
      let day = 1;
      if (i > 0 && /^\d{1,2}$/.test(t[i - 1]) && Number(t[i - 1]) >= 1 && Number(t[i - 1]) <= 31) { dayIdx = i - 1; day = Number(t[i - 1]); }
      else if (i + 1 < t.length && /^\d{1,2}$/.test(t[i + 1]) && Number(t[i + 1]) >= 1 && Number(t[i + 1]) <= 31) { dayIdx = i + 1; day = Number(t[i + 1]); }
      let yearIdx = null;
      let year = Number(today.slice(0, 4));
      const cands = [i - 1, i + 1, i + 2, i - 2];
      for (const k of cands) {
        if (k >= 0 && k < t.length && /^\d{4}$/.test(t[k]) && k !== dayIdx) { yearIdx = k; year = Number(t[k]); break; }
      }
      if (day > lastDay(year, mo)) day = lastDay(year, mo);
      const pad = (n) => (n < 10 ? '0' + n : '' + n);
      let iso = year + '-' + pad(mo) + '-' + pad(day);
      if (yearIdx == null && iso < today) {
        const diff = (U.parseISO(today) - U.parseISO(iso)) / 86400000;
        if (diff > 60) { year += 1; iso = year + '-' + pad(mo) + '-' + pad(day); }
      }
      const matched = [dayIdx, i, yearIdx].filter((k) => k != null).map((k) => ws[k]).join(' ');
      return { date: iso, label: pad(day) + ' ' + ws[i], matched, dayIdx, monthIdx: i, yearIdx };
    }
    return null;
  };

  /* فترات مش يوم محدد: «الأسبوع الجاي» و«الشهر الجاي» — دول مش تاريخ،
     وبنعملهم سؤال بدل ما نخمن يوم */
  const periodIn = (text) => {
    const joined = ' ' + norm(text) + ' ';
    const has = (w) => joined.indexOf(' ' + norm(w) + ' ') > -1;
    const nextish = has('الجاي') || has('الجاى') || has('الجاية') || has('القادم') || has('القادمة') || has('اللى جاي');
    if (has('اسبوع') || has('الاسبوع')) {
      if (nextish) return { kind: 'week', label: 'الأسبوع الجاي' };
      if (has('ده') || has('الحالي') || has('دا')) return { kind: 'week', label: 'الأسبوع ده' };
    }
    if (has('شهر') || has('الشهر')) {
      if (nextish) return { kind: 'month', label: 'الشهر الجاي' };
      if (has('ده') || has('الحالي') || has('دا')) return { kind: 'month', label: 'الشهر ده' };
    }
    return null;
  };

  const dateWords = (text, today) => {
    /* المقارنة على الجملة كلها مش على كلمة واحدة، عشان «اول الشهر» كلمتين */
    const joined = ' ' + norm(text) + ' ';
    const has = (w) => joined.indexOf(' ' + norm(w) + ' ') > -1;
    const iso = (d) => d;
    if (has('اول امبارح') || has('أول امبارح')) return { date: U.addDays(today, -2), label: 'أول امبارح' };
    if (has('امبارح') || has('امبارحه')) return { date: U.addDays(today, -1), label: 'امبارح' };
    if (has('قبل يومين')) return { date: U.addDays(today, -2), label: 'قبل يومين' };
    if (has('اول الشهر') || has('أول الشهر')) return { date: today.slice(0, 8) + '01', label: 'أول الشهر' };
    if (has('اخر الشهر') || has('آخر الشهر') || has('اخر الشهر ده')) {
      const y = Number(today.slice(0, 4));
      const m = Number(today.slice(5, 7));
      const pad = (n) => (n < 10 ? '0' + n : '' + n);
      return { date: y + '-' + pad(m) + '-' + pad(lastDay(y, m)), label: 'آخر الشهر' };
    }
    if (has('النهاردة') || has('النهارده') || has('اليوم')) return { date: iso(today), label: 'النهاردة' };
    return { date: iso(today), label: 'النهاردة' };
  };

  /* ---------- الأرقام: تحويل كلمة لكلمة ---------- */
  const isDigit = (w) => /^[0-9]+([.,][0-9]+)?$/.test(w);
  const numOf = (w) => {
    if (isDigit(w)) return Number(w.replace(',', '.'));
    if (UNITS[w] != null) return UNITS[w];
    if (TEENS[w] != null) return TEENS[w];
    if (TENS[w] != null) return TENS[w];
    if (HUNDREDS[w] != null) return HUNDREDS[w];
    if (THOUSANDS[w] != null) return THOUSANDS[w];
    if (FRACTIONS[w] != null) return FRACTIONS[w];
    return null;
  };
  const isNumberWord = (w) => numOf(w) != null || THOUSAND_PLURAL[w] != null;

  /* كلمة بتبدأ بـ«و» زي «وتلاتين» أو «والباقي»: بنشيل الواو ونبص على الباقي */
  const bare = (w) => {
    if (w.length > 2 && w[0] === 'و' && numOf(w) == null) return w.slice(1);
    return w;
  };

  /* مجموع الأرقام المتتابعة: خمسة وتلاتين = 35، مية وخمسين = 150، الفين وخمسمية = 2500 */
  const sumRun = (run) => {
    let total = 0;
    let saw = false;
    run.forEach((w) => {
      if (THOUSAND_PLURAL[w]) { total = (total || 1) * 1000; saw = true; return; }
      const v = numOf(w);
      if (v == null) return;
      saw = true;
      if (v === 1000000) { total = (total || 1) * 1000000; return; }
      total += v;
    });
    return saw ? Math.round(total * 100) / 100 : null;
  };

  /* ---------- قراءة الجملة ---------- */
  const STOP = keyed({
    'دفعت': 1, 'صرفت': 1, 'اشتريت': 1, 'شريت': 1, 'حجزت': 1, 'طلبت': 1, 'سددت': 1, 'دفع': 1, 'صرف': 1,
    'قبضت': 1, 'استلمت': 1, 'جالي': 1, 'جاتلي': 1, 'دخل': 1, 'دخلت': 1, 'كسبت': 1, 'اخدت': 1,
    'من': 1, 'على': 1, 'في': 1, 'عشان': 1, 'بـ': 1, 'ب': 1, 'النهاردة': 1, 'النهارده': 1, 'امبارح': 1,
    'اول': 1, 'الشهر': 1, 'جنيه': 1, 'جنية': 1, 'ج': 1, 'م': 1, 'و': 1, 'ده': 1, 'دي': 1, 'كان': 1
  });

  /* كل الفئات اللي في الجملة بترتيب مكانها، والأطول بيكسب:
     «فاتورة الكهربا» قبل «فاتورة»، و«شغل حر» قبل «شغل». */
  /* «مواصلات» و«المواصلات» نفس الكلمة: الكلمة اللي بتتقال في الشارع معرّفة بأل
     أو من غيرها، والاتنين لازم يوصلوا لنفس الفئة. */
  const bareAl = (w) => (w.length > 3 && w.indexOf('ال') === 0 ? w.slice(2) : w);

  const findCats = (words) => {
    const hits = [];
    let i = 0;
    while (i < words.length) {
      let best = null;
      Object.keys(SYNONYMS).forEach((catId) => {
        SYNONYMS[catId].forEach((word) => {
          const w = norm(word);
          if (!w) return;
          const parts = w.split(' ');
          let ok = true;
          for (let k = 0; k < parts.length; k += 1) {
            const a = bareAl(words[i + k] || '');
            if (!a || a !== bareAl(parts[k])) { ok = false; break; }
          }
          if (ok && (!best || parts.length > best.len)) best = { catId, at: i, len: parts.length };
        });
      });
      if (best) { hits.push(best); i += best.len; } else { i += 1; }
    }
    return hits;
  };

  const findCat = (words) => {
    const hits = findCats(words);
    return hits.length ? { catId: hits[0].catId, word: '' } : null;
  };

  const catName = (catId) => {
    const c = Categories.byId(catId);
    return c ? c.name : '';
  };

  /* الجملة كلها: مبلغ أو أكتر، وكل مبلغ بيلفّ حواليه كلماته */
  const parse = (text, today0) => {
    const today = today0 || U.todayISO();
    const raw = String(text || '');
    const nd = numDate(raw, today) || monthDate(raw, today);
    const d = nd ? { date: nd.date, label: nd.label } : dateWords(raw, today);
    /* التاريخ بالأرقام بيتشال قبل قراءة المبالغ، عشان 5/12 مايبقوش مبلغين */
    const amountText = nd ? raw.split(nd.matched).join(' ') : raw;
    const ws = words(amountText);
    const t = ws.map((w) => Categories.norm(w));
    if (!t.length) return { ok: false, reason: 'اكتب الجملة الأول. مثال: دفعت 100 جنيه أكل' };
    const kind = (() => {
      const any = (tbl) => t.some((w) => tbl[w] || tbl[bare(w)]);
      if (any(IN_VERBS)) return 'income';
      if (any(OUT_VERBS)) return 'expense';
      /* من غير فعل: كلمة دخل زي «مرتب» بتبقى دخل */
      if (findCat(t) && Categories.byId(findCat(t).catId) && Categories.byId(findCat(t).catId).kind === 'income') return 'income';
      return 'expense';
    })();

    /* بنجمع الأرقام المتتابعة في مجموعات، وكل مجموعة = مبلغ = حركة لوحدها */
    const runs = [];
    let cur = [];
    const flush = (i) => {
      if (!cur.length) return;
      runs.push({ at: i - cur.length, words: cur.slice() });
      cur = [];
    };
    t.forEach((w0, i) => {
      const w = bare(w0);
      /* «ب60» ملزوقة = السعر («2 كيلو بـ60») */
      const glued = /^ب\d/.test(w0) ? w0.slice(1) : '';
      if (glued && isDigit(glued)) { flush(i); cur.push(glued); return; }
      /* «و200» بعد رقم = مبلغ تاني، مش تكملة للرقم اللي قبله.
         «وتلاتين» بعد «خمسة» = تكملة (خمسة وتلاتين = 35). */
      if (w0 !== w && isDigit(w)) { flush(i); cur.push(w); return; }
      if (isNumberWord(w)) { cur.push(w); return; }
      flush(i);
    });
    flush(t.length);

    if (!runs.length) {
      return { ok: false, reason: 'مش لاقي مبلغ في الجملة. اكتب مثلاً: دفعت 100 جنيه أكل' };
    }

    let amounts = runs.map((r) => ({
      amount: sumRun(r.words),
      at: r.at,
      len: r.words.length,
      /* «2 كيلو» = عدد، و«بـ60» = السعر */
      qty: !!QTY_UNIT[t[r.at + r.words.length] || ''],
      price: t[r.at - 1] === 'ب' || t[r.at - 1] === 'بـ' || /^ب\d/.test(ws[r.at] || '')
    })).filter((x) => x.amount > 0);
    /* لو فيه رقم بيقول السعر صريح، الباقي أعداد؛ ولو فيه وحدات كمية، بنشيلها
       ما دام فيه مبلغ تاني في الجملة */
    if (amounts.length > 1) {
      const priced = amounts.filter((x) => x.price);
      if (priced.length) amounts = priced;
      else {
        const kept = amounts.filter((x) => !x.qty);
        if (kept.length) amounts = kept;
      }
    }
    if (!amounts.length) {
      return { ok: false, reason: 'مش لاقي مبلغ صالح في الجملة. اكتب مثلاً: دفعت 100 جنيه أكل' };
    }

    /* القاعدة اللي هو طلبها: كل مبلغ حركة، والفئات بتتقري بالترتيب.
       فئة واحدة مع كذا مبلغ = كلهم بنفس الفئة. */
    const cats = findCats(t);
    const catFor = (idx) => {
      if (!cats.length) return null;
      if (cats.length === 1) return cats[0];
      if (idx < cats.length) return cats[idx];
      return cats[cats.length - 1];
    };

    const items = amounts.map((a, idx) => {
      const c = catFor(idx);
      const catId = c ? c.catId : '';
      const cat = catId ? Categories.byId(catId) : null;
      return {
        amount: a.amount,
        catId,
        catName: cat ? cat.name : '',
        unknownWord: '',
        kind: cat && cat.kind === 'income' ? 'income' : kind
      };
    });

    /* اللي مالوش فئة: بنقترح أول كلمة في الجملة مش مفهومة، ونسأله مرة واحدة بس */
    const missing = items.filter((it) => !it.catId);
    let word = '';
    if (missing.length) {
      const used = new Set();
      runs.forEach((r) => { for (let i = r.at; i < r.at + r.words.length; i += 1) used.add(i); });
      cats.forEach((c) => { for (let i = c.at; i < c.at + c.len; i += 1) used.add(i); });
      for (let i = 0; i < t.length; i += 1) {
        if (used.has(i)) continue;
        const w = t[i];
        if (STOP[w] || MONEY[w] || QTY_UNIT[w] || numOf(w) != null || w.length < 2) continue;
        word = ws[i] || w;
        break;
      }
      missing.forEach((it) => { it.unknownWord = word; });
    }

    const unknown = word ? [word] : [];
    if (!items.length) return { ok: false, reason: 'مش لاقي مبلغ صالح في الجملة. اكتب مثلاً: دفعت 100 جنيه أكل' };

    return {
      ok: true,
      items,
      date: d.date,
      dateLabel: d.label,
      kind,
      unknown: unknown.slice(0, 3),
      intent: t.some((w) => INTENT_VERBS[w] || INTENT_VERBS[bare(w)]),
      missing: missing.length > 0,
      text: raw.trim()
    };
  };

  /* ---------- المهام: «اشتري خبز بكرة 9 الصبح» ---------- */
  const pad2 = (n) => (n < 10 ? '0' + n : '' + n);
  const PERIOD = keyed({
    'الصبح': 'am', 'الصباح': 'am', 'صباحا': 'am', 'بدرى': 'am', 'الفجر': 'am', 'فجرا': 'am',
    'الظهر': 'noon', 'الضهر': 'noon', 'ظهرا': 'noon',
    'العصر': 'pm', 'المغرب': 'pm', 'المسا': 'pm', 'مساء': 'pm', 'مساءا': 'pm',
    'بالليل': 'pm', 'الليل': 'pm', 'العشا': 'pm', 'ليلا': 'pm'
  });
  const WEEK = keyed({
    'الاحد': 0, 'الحد': 0, 'الاتنين': 1, 'الاثنين': 1, 'الثلاث': 2, 'الثلاثاء': 2,
    'الاربع': 3, 'الاربعاء': 3, 'الخميس': 4, 'الجمعة': 5, 'الجمعه': 5, 'السبت': 6
  });
  const CLOCK = keyed({ 'الساعة': 1, 'الساعه': 1 });
  const HALF = keyed({ 'ونص': 1, 'والنص': 1, 'ونصف': 1 });
  const TASK_STOP = keyed({
    'في': 1, 'على': 1, 'من': 1, 'الساعة': 1, 'الساعه': 1, 'بكرة': 1, 'بكره': 1, 'غدا': 1,
    'النهاردة': 1, 'النهارده': 1, 'اليوم': 1, 'بعد': 1, 'امبارح': 1
  });

  /* التاريخ والوقت من جملة واحدة. الوقت اللي مش واضح بيبقى زي ما هو مكتوب
     (5 لوحدها = 5:00)، والسطر اللي بيتقال له قبل الحفظ بيوريه النتيجة عشان يصلّحها. */
  const when = (text, today0) => {
    const today = today0 || U.todayISO();
    const raw = String(text || '');
    const ws = words(raw);
    const t = ws.map((w) => Categories.norm(w));
    if (!t.length) return { ok: false, reason: 'اكتب المهمة الأول. مثال: اشتري خبز بكرة 9 الصبح' };
    const used = new Set();
    const joined = ' ' + t.join(' ') + ' ';
    const has = (w) => joined.indexOf(' ' + Categories.norm(w) + ' ') > -1;
    const use = (w) => { const n = Categories.norm(w); t.forEach((x, i) => { if (x === n) used.add(i); }); };
    let date = today;
    let dateLabel = 'النهاردة';
    const md = monthDate(raw, today);
    if (md) {
      date = md.date;
      dateLabel = md.label;
      [md.dayIdx, md.monthIdx, md.yearIdx].forEach((k) => { if (k != null) used.add(k); });
    } else if (has('اخر الشهر') || has('آخر الشهر')) {
      const y0 = Number(today.slice(0, 4));
      const m0 = Number(today.slice(5, 7));
      date = y0 + '-' + pad2(m0) + '-' + pad2(lastDay(y0, m0));
      dateLabel = 'آخر الشهر';
      use('اخر');
      use('الشهر');
    } else if (has('بعد بكرة') || has('بعد بكره')) { date = U.addDays(today, 2); dateLabel = 'بعد بكرة'; use('بعد'); use('بكرة'); use('بكره'); }
    else if (has('بكرة') || has('بكره') || has('غدا')) { date = U.addDays(today, 1); dateLabel = 'بكرة'; use('بكرة'); use('بكره'); use('غدا'); }
    else if (has('النهاردة') || has('النهارده') || has('اليوم')) { dateLabel = 'النهاردة'; use('النهاردة'); use('النهارده'); use('اليوم'); }
    else {
      let hit = '';
      Object.keys(WEEK).forEach((w) => { if (has(w)) hit = w; });
      if (hit) {
        const dow = new Date(today + 'T12:00:00').getDay();
        let delta = (WEEK[hit] - dow + 7) % 7;
        /* «السبت الجاي» يوم السبت = السبت اللي بعده، مش النهاردة */
        const nextish = has('الجاي') || has('الجاى') || has('الجاية') || has('القادم') || has('القادمة') || has('اللى جاي');
        if (delta === 0 && nextish) delta = 7;
        date = U.addDays(today, delta);
        dateLabel = delta === 0 ? 'النهاردة' : 'يوم ' + hit.replace(/^ال/, '');
        use(hit);
      }
    }
    let time = '';
    let found = false;
    for (let i = 0; i < t.length && !found; i += 1) {
      if (used.has(i)) continue;                 /* رقم اليوم مش ساعة */
      const v = numOf(bare(t[i]));
      if (v == null || v > 24) continue;
      const near = t.slice(Math.max(0, i - 2), Math.min(t.length, i + 3));
      const period = near.map((w) => PERIOD[w]).filter(Boolean)[0] || '';
      const clock = near.some((w) => CLOCK[w]);
      const others = t.filter((w, k) => k !== i && numOf(bare(w)) != null && !(k === i + 1 && /^[0-5][0-9]$/.test(w))).length;
      if (!period && !clock && others > 0) continue;
      let mm = 0;
      let span = 1;
      if (i + 1 < t.length && /^[0-5][0-9]$/.test(t[i + 1]) && (period || clock)) { mm = Number(t[i + 1]); span = 2; }
      if (i + span < t.length && HALF[t[i + span]]) { mm = 30; span += 1; }
      let hh = v;
      if (period === 'am') hh = v === 12 ? 0 : v;
      else if (period === 'noon') hh = v === 12 ? 12 : (v + 12);
      else if (period === 'pm') hh = v < 12 ? v + 12 : v;
      if (hh > 23) continue;
      time = pad2(hh) + ':' + pad2(mm);
      found = true;
      for (let k = i; k < i + span; k += 1) used.add(k);
    }
    const title = ws.filter((w, i) => !used.has(i) && !TASK_STOP[t[i]] && !PERIOD[t[i]] && !CLOCK[t[i]] && !HALF[t[i]] && !WEEK[t[i]]).join(' ').trim();
    const label = found ? dateLabel + ' · ' + time : dateLabel + ' · من غير وقت';
    return { ok: true, title, date, time, hasTime: found, label };
  };

  /* ---------- المخزن: «دخل 500 قمح» و«طلع 200 سكر» ---------- */
  const STOCK_IN = keyed({ 'دخل': 1, 'دخلت': 1, 'وارد': 1, 'جبت': 1, 'اشتريت': 1, 'شريت': 1, 'شراء': 1, 'وصلني': 1, 'استلمت': 1, 'ضفت': 1, 'اضفت': 1 });
  const STOCK_OUT = keyed({ 'طلع': 1, 'طلعت': 1, 'خرج': 1, 'خرجت': 1, 'بعت': 1, 'بيعة': 1, 'صرفت': 1, 'سلمت': 1 });
  const UNIT_W = keyed({
    'كرتونة': 1, 'كرتونه': 1, 'كراتين': 1, 'شيكارة': 1, 'شيكاره': 1, 'شوال': 1, 'جوال': 1, 'اجولة': 1,
    'كيس': 1, 'اكياس': 1, 'علبة': 1, 'علبه': 1, 'كيلو': 1, 'لتر': 1, 'متر': 1, 'عبوة': 1,
    'باكيت': 1, 'دستة': 1, 'قطعة': 1, 'قطعه': 1, 'حبة': 1, 'حبه': 1
  });
  const STOCK_STOP = keyed({ 'من': 1, 'في': 1, 'على': 1, 'المخزن': 1, 'مخزن': 1, 'النهاردة': 1, 'النهارده': 1, 'امبارح': 1, 'ب': 1, 'بمبلغ': 1 });

  /* حركة مخزن من جملة: اتجاه + صنف + كمية أو مبلغ. مش بيسجل حاجة بنفسه،
     بيملا شيت المخزن وبيسيبه هو يدوس «داخل» أو «خارج». */
  const stockLine = (text) => {
    const raw = String(text || '');
    const ws = words(raw);
    const t = ws.map((w) => Categories.norm(w));
    if (!t.length) return { ok: false, reason: 'اكتب الحركة الأول. مثال: دخل 500 قمح' };
    const anyIn = t.some((w) => STOCK_IN[w] || STOCK_IN[bare(w)]);
    const anyOut = t.some((w) => STOCK_OUT[w] || STOCK_OUT[bare(w)]);
    if (!anyIn && !anyOut) return { ok: false, reason: 'قول «دخل» ولا «طلع» الأول. مثال: دخل 500 قمح' };
    const kind = anyOut ? 'out' : 'in';
    const runs = [];
    let cur = [];
    t.forEach((w0, i) => {
      const w = bare(w0);
      if (isNumberWord(w)) { cur.push({ w, i }); return; }
      if (cur.length) { runs.push(cur); cur = []; }
    });
    if (cur.length) runs.push(cur);
    if (!runs.length) return { ok: false, reason: 'مش لاقي رقم في الجملة. مثال: دخل 500 قمح' };
    const val = (r) => sumRun(r.map((x) => x.w));
    const first = val(runs[0]);
    const before = runs[0][0].i > 0 ? t[runs[0][0].i - 1] : '';
    const money = t.some((w) => MONEY[w]) || before === 'ب' || before === 'بمبلغ';
    const second = runs[1] ? val(runs[1]) : null;
    const usedIdx = new Set();
    runs.forEach((r) => r.forEach((x) => usedIdx.add(x.i)));
    const name = ws.filter((w, i) => !usedIdx.has(i) && !STOCK_IN[t[i]] && !STOCK_OUT[t[i]] && !MONEY[t[i]]
      && !UNIT_W[t[i]] && !STOCK_STOP[t[i]] && numOf(t[i]) == null).join(' ').trim();
    if (!name) return { ok: false, reason: 'مش لاقي اسم الصنف. مثال: دخل 500 قمح' };
    let qty = null;
    let amount = null;
    let unitPrice = null;
    if (second != null) { qty = first; unitPrice = second; amount = Math.round(qty * unitPrice * 100) / 100; }
    else if (money) amount = first;
    else qty = first;
    const dir = kind === 'out' ? 'خارج من المخزن' : 'داخل المخزن';
    const bits = [dir, name];
    if (qty != null) bits.push(U.moneyNum(qty));
    if (unitPrice != null) bits.push('× ' + U.moneyNum(unitPrice));
    if (amount != null) bits.push('= ' + U.money(amount));
    return { ok: true, kind, name, qty, amount, unitPrice, text: raw.trim(), label: bits.join(' · ') };
  };

  /* سطر واحد بيتقال له قبل أي حفظ */
  const line = (item, dateLabel) => `${U.money(item.amount)} · ${item.catName || (item.unknownWord ? '«' + item.unknownWord + '»' : 'بدون فئة')} · ${dateLabel || 'النهاردة'}`;

  const occasionOf = (word) => OCCASIONS[norm(word)] || null;
  const occasionIn = (text) => {
    const tt = tokens(text);
    const ww = words(text);
    for (let i = 0; i < tt.length; i += 1) {
      const o = OCCASIONS[tt[i]];
      if (o) return Object.assign({ word: ww[i] || tt[i] }, o);
    }
    return null;
  };
  const isIntent = (text) => tokens(text).some((w) => INTENT_VERBS[w] || INTENT_VERBS[bare(w)]);

  return { norm, parse, line, when, stockLine, findCats, words, SYNONYMS, sumRun, numOf, numDate, monthDate, periodIn, occasionOf, occasionIn, isIntent, OCCASIONS, INTENT_VERBS, MONTHS };
})();
