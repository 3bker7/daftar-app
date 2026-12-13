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
        /* وقت حفظ الحركة في التطبيق التاني، عشان نقدر نقول أي نسخة أحدث بجد وقت إعادة الاستيراد */
        aiSavedAt: Number(r.saved_at) || 0,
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

  /* ---------- إعادة الاستيراد: دمج، مش كتابة فوق ----------
     الاستيراد التاني لنفس الملف مش لازم يمسح حاجة هو مش شايفها. اللي بيتحفظ في إنجوبيا فيه حاجات
     المستورد مابيعرفهاش أصلًا: إيصال مصوّر، مستند، تعديل عمله هو بنفسه. فالقاعدة هنا:
     - المرفقات بتتضم (اتحاد) وماب تتشالش أبدًا.
     - حقول الحركة بتفضل اللي في إنجوبيا لو هو عدّلها بعد آخر استيراد، إلا لو حركة الملف اتسجلت
       بعد تعديله هو — ساعتها الملف أحدث بجد، وبيتاخد معاه سطر التعديل في المعاينة.
     - أي تعارض بيتعرض في المعاينة سطر سطر، والافتراضي إن تعديله هو اللي يفضل.
     عشان نعرف «هو عدّل بعد الاستيراد» بنسجّل وقت الاستيراد في الصف نفسه (aiImportedAt). */
  const FIELDS = ['title', 'amount', 'date', 'category', 'type'];

  const ms = (v) => {
    if (typeof v === 'number') return v;
    const t = Date.parse(String(v || ''));
    return isNaN(t) ? 0 : t;
  };

  const sameFields = (a, b) => FIELDS.every((f) => String(a && a[f] != null ? a[f] : '') === String(b && b[f] != null ? b[f] : ''));

  const union = (a, b) => {
    const out = [];
    const seen = {};
    for (const list of [a, b]) {
      for (const x of (Array.isArray(list) ? list : [])) {
        const k = typeof x === 'string' ? x : JSON.stringify(x);
        if (seen[k]) continue;
        seen[k] = 1;
        out.push(x);
      }
    }
    return out;
  };

  /* صف واحد: إيه اللي هيحصل له. مفيش كتابة هنا، ده قرار بيتعرض قبل أي كتابة */
  const decide = (incoming, existing) => {
    if (!existing) return { action: 'new', conflict: false, row: incoming };
    const photos = union(existing.photos, incoming.photos);
    const docs = union(existing.docs, incoming.docs);
    const updatedAt = ms(existing.updatedAt);
    /* الملف مسموح يغيّر الحقول بس لو الحركة اتسجلت هناك بعد آخر تغيير هنا. غير كده الافتراضي إن
       اللي في إنجوبيا يفضل — والتعديل اللي عمله هو بنفسه ماب يتدهسش أبدًا. */
    const incomingNewer = ms(incoming.aiSavedAt) > updatedAt;
    const base = incomingNewer
      ? Object.assign({}, existing, {
          title: incoming.title,
          amount: incoming.amount,
          date: incoming.date,
          category: incoming.category,
          type: incoming.type,
          photos,
          docs,
          updatedAt: new Date().toISOString()
        })
      : Object.assign({}, existing, { photos, docs });
    const sameRow = JSON.stringify(base) === JSON.stringify(existing);
    return {
      action: sameRow ? 'same' : (incomingNewer ? 'updated' : 'kept'),
      conflict: !sameRow,
      row: base
    };
  };

  /* كل الحركات: قرار لكل واحدة، والتعارضات لوحدها عشان المعاينة توريها */
  const plan = (entries, existingById) => {
    const rows = [];
    const conflicts = [];
    for (const e of (entries || [])) {
      const existing = (existingById && existingById[e.id]) || null;
      const d = decide(e, existing);
      rows.push(Object.assign({ entry: e, existing }, d));
      if (d.conflict) conflicts.push({ id: e.id, title: d.row.title, amount: d.row.amount, date: d.row.date, existing });
    }
    return { rows, conflicts };
  };

  /* الكتابة نفسها: كل صف بضغطة واحدة، واللي مااتكتبش بيتقال بالاسم بدل ما يبان كأنه اتكتب.
     put دالة بترجع false لو الكتابة فشلت. مفيش أي كتابة هنا غير عن طريقها. */
  const apply = async (rows, put, opts) => {
    const keep = (opts && opts.keep) || {};
    const written = [];
    const failed = [];
    const skipped = [];
    for (const r of rows) {
      /* اللي زي ما هو ماب يتكتبش خالص: إعادة استيراد ملف قديم مش المفروض تلمس صف مافيش فيه حاجة جديدة،
         ولا تغيّر وقت آخر استيراد فيه */
      if (r.action === 'same') { skipped.push({ id: r.entry.id, title: r.row.title, why: 'زي ما هو' }); continue; }
      const keepThis = keep[r.entry.id] === true;
      if (keepThis && r.action !== 'same') {
        /* اختار إن تعديله يفضل: الحقول بتفضل، والمرفقات بتتضم برضه — الإيصال مايتشالش أبدًا */
        const merged = Object.assign({}, r.row, {
          title: r.existing.title, amount: r.existing.amount, date: r.existing.date,
          category: r.existing.category, type: r.existing.type
        });
        try {
          const ok = await put(merged, r);
          if (ok === false) { failed.push({ id: r.entry.id, title: merged.title, why: 'الكتابة فشلت' }); continue; }
          written.push({ id: r.entry.id, title: merged.title, kept: true });
        } catch (err) {
          failed.push({ id: r.entry.id, title: merged.title, why: 'الكتابة فشلت' });
        }
        continue;
      }
      try {
        const ok = await put(r.row, r);
        if (ok === false) { failed.push({ id: r.entry.id, title: r.row.title, why: 'الكتابة فشلت' }); continue; }
        written.push({ id: r.entry.id, title: r.row.title, kept: false });
      } catch (err) {
        failed.push({ id: r.entry.id, title: r.row.title, why: 'الكتابة فشلت' });
      }
    }
    return { written, failed, skipped };
  };

  /* جملة النهاية: مكتوب كام، وفشل كام وبأي أسماء. ماب تقول «اتضافت N» وهي مش متأكدة */
  const report = (out) => {
    const w = out.written.length;
    const f = out.failed.length;
    const u = (out.skipped || []).length;
    let s = w === 0 ? 'مفيش حركة اتكتبت' : (w === 1 ? 'اتكتبت حركة واحدة' : 'اتكتبت ' + w + ' حركات');
    if (u > 0) s += '، و' + u + (u === 1 ? ' حركة موجودة زي ما هي' : ' حركات موجودة زي ما هي');
    if (f > 0) s += '، و' + f + (f === 1 ? ' حركة ماتكتبتش: ' : ' حركات ماتكتبتش: ')
      + out.failed.map((x) => x.title).slice(0, 5).join(' · ');
    return s;
  };

  return { FORMAT, VERSION, parse, toEntries, summary, iso, decide, plan, apply, report, union };

})();
if (typeof module !== 'undefined' && module.exports) module.exports = ImportAI;
