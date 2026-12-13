/* استيراد من إنجوبيا AI: ملف التصدير اللي التطبيق التاني بيكتبه، يدخل هنا حركات في مكانها.
   الشكل هو العقد بين التطبيقين: format=ingobia-records وversion، وأي نسخة مش معروفة بتترفض كلها
   بدل ما تتقري نص قراية. المبلغ في الملف بالقرش وهنا بالجنيه، والتاريخ من وقت الحفظ. */
const ImportAI = (() => {
  const FORMAT = 'ingobia-records';
  const VERSION = 1;
  /* القسم اللي جوه إنجوبيا لكل نوع حركة. النوع هو اللي بيقرر، والقسم مجرد اسم للعرض والفلترة */
  const TYPE = { EXPENSE: 'payment', BILL: 'payment', INSTALLMENT: 'installment' };
  const SECTION = { EXPENSE: 'محفظتي', BILL: 'فواتيري', INSTALLMENT: 'أقساطي' };

  const iso = (ms) => {
    if (!(ms > 0)) return '';
    const d = new Date(Number(ms));
    const two = (n) => (n < 10 ? '0' + n : '' + n);
    return d.getFullYear() + '-' + two(d.getMonth() + 1) + '-' + two(d.getDate());
  };

  /* الملف كملف: JSON، وشكله هو الشكل اللي بنكتبه، ونسخته معروفة */
  const parse = (text) => {
    if (typeof text !== 'string' || !text.trim()) return { ok: false, error: 'الملف فاضي' };
    let doc;
    try { doc = JSON.parse(text); } catch (e) { return { ok: false, error: 'الملف مش مقروء كـJSON' }; }
    if (!doc || doc.format !== FORMAT) return { ok: false, error: 'الملف ده مش ملف إنجوبيا AI' };
    const v = Number(doc.version);
    if (!(v >= 1) || v > VERSION) return { ok: false, error: 'النسخة ' + doc.version + ' مش معروفة هنا' };
    if (!Array.isArray(doc.records)) return { ok: false, error: 'الملف مفيهوش حركات' };
    return { ok: true, doc };
  };

  /* الحركات كصفوف إنجوبيا. المعرّف مشتق من معرّف الحركة في الملف، فالاستيراد التاني بيكتب فوق
     الأول بدل ما يكرره */
  const toEntries = (doc) => {
    const entries = [];
    const problems = [];
    const records = (doc && Array.isArray(doc.records)) ? doc.records : [];
    for (let i = 0; i < records.length; i++) {
      const r = records[i] || {};
      const id = String(r.id || '');
      const kind = String(r.kind || '');
      const piastres = Number(r.amount_piastres);
      const type = TYPE[kind];
      if (!id) { problems.push({ at: i, why: 'حركة من غير معرّف' }); continue; }
      if (!type) { problems.push({ at: i, why: 'نوع مش معروف: ' + kind }); continue; }
      if (!(piastres > 0)) { problems.push({ at: i, why: 'حركة من غير مبلغ' }); continue; }
      const date = iso(r.saved_at);
      const title = String(r.category || '').trim() || 'حركة';
      const notes = [String(r.source || '').trim(), r.edited ? 'اتعدّلت قبل الحفظ' : '']
        .filter((x) => x).join(' · ');
      entries.push({
        id: 'ai-' + id,
        /* القرار: الحركة تتحط في فولدر اسمه كلمته هو («مواصلات»، «أكل»)، لأن ده اللي البرنامج بيعمله
           لما هو يسجل حركة بنفسه: resolveFolder بيدور على فولدر بنفس الاسم أو بنفس المعنى وبيعمل
           واحد جديد لو ملقاش. فالمستورد بيسيب الاسم هنا، واللي بيحفظ هو اللي بيحل الفولدر — مفيش
           فولدر «استيراد» ولا فولدر فاضي، والحركة بتقع مع أخواتها زي ما كانت هتقع بإيده. */
        category: title,
        title,
        amount: Math.round(piastres) / 100,
        date: date,
        folderId: null,
        fromFolderId: null,
        toFolderId: null,
        ref: '',
        notes,
        photos: [],
        docs: [],
        type,
        planId: null,
        invoiceId: null,
        section: SECTION[kind] || '',
        fromAi: true,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        opId: 'ai-' + id
      });
    }
    return { entries, problems };
  };

  /* جملة واحدة يقولها قبل ما يكتب: كام حركة، وكام واحد مش هيتكتب وليه */
  const summary = (res) => {
    const n = res.entries.length;
    const bad = res.problems.length;
    let s = n === 0 ? 'مفيش حركات تتحول في الملف' : (n === 1 ? 'حركة واحدة هتتضاف' : n + ' حركات هتتضاف');
    if (bad > 0) s += '، و' + bad + (bad === 1 ? ' حركة مش هتتضاف' : ' حركات مش هتتضاف');
    return s;
  };

  return { FORMAT, VERSION, parse, toEntries, summary, iso };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = ImportAI;
