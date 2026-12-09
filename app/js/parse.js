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
    gifts: ['هدية', 'هديه', 'هدايا', 'مناسبة', 'سبوع', 'فرح'],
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
  const dateWords = (text, today) => {
    /* المقارنة على الجملة كلها مش على كلمة واحدة، عشان «اول الشهر» كلمتين */
    const joined = ' ' + norm(text) + ' ';
    const has = (w) => joined.indexOf(' ' + norm(w) + ' ') > -1;
    const iso = (d) => d;
    if (has('اول امبارح') || has('أول امبارح')) return { date: U.addDays(today, -2), label: 'أول امبارح' };
    if (has('امبارح') || has('امبارحه')) return { date: U.addDays(today, -1), label: 'امبارح' };
    if (has('قبل يومين')) return { date: U.addDays(today, -2), label: 'قبل يومين' };
    if (has('اول الشهر') || has('أول الشهر')) return { date: today.slice(0, 8) + '01', label: 'أول الشهر' };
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
    const ws = words(raw);
    const t = ws.map((w) => Categories.norm(w));
    if (!t.length) return { ok: false, reason: 'اكتب الجملة الأول. مثال: دفعت 100 جنيه أكل' };

    const d = dateWords(raw, today);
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

    const amounts = runs.map((r) => ({ amount: sumRun(r.words), at: r.at, len: r.words.length })).filter((x) => x.amount > 0);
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
        if (STOP[w] || MONEY[w] || numOf(w) != null || w.length < 2) continue;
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
      missing: missing.length > 0,
      text: raw.trim()
    };
  };

  /* سطر واحد بيتقال له قبل أي حفظ */
  const line = (item, dateLabel) => `${U.money(item.amount)} · ${item.catName || (item.unknownWord ? '«' + item.unknownWord + '»' : 'بدون فئة')} · ${dateLabel || 'النهاردة'}`;

  return { norm, parse, line, findCats, words, SYNONYMS, sumRun, numOf };
})();
