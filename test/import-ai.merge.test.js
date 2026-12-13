/* إعادة الاستيراد: المرفقات وتعديله هو ماب يتشالش. الاختبار بيمشي على المسار الحقيقي:
   ملف التصدير -> toEntries -> plan -> apply -> الصف اللي في المخزن. */
const ImportAI = require('../app/js/import-ai.js');

let pass = 0, fail = 0;
const ok = (what, b) => { if (b) { pass++; return; } fail++; console.log('FAIL ' + what); };

const doc = (records) => ({
  format: 'ingobia-records', version: 1, from: 'ingobia-ai',
  exported_at: 1765584000000, count: records.length, skipped: 0, records
});

const rec = (id, piastres, cat, savedAt) => ({
  id, section: 'محفظتي', kind: 'EXPENSE', amount_piastres: piastres, category: cat,
  when: '', edited: false, source: 'انا دفعت ' + (piastres / 100), saved_at: savedAt
});

/* مخزن وهمي بنفس شكل IndexedDB عندنا: مفتاح id، والصف كامل */
const store = {};
const put = (row) => { store[row.id] = JSON.parse(JSON.stringify(row)); return true; };
const byId = () => { const o = {}; for (const k of Object.keys(store)) o[k] = store[k]; return o; };

/* استيراد أول زي ما بيحصل بالظبط: الحركة بتتكتب ومعاها وقت الاستيراد */
const importAll = async (text, opts) => {
  const parsed = ImportAI.parse(text);
  if (!parsed.ok) throw new Error(parsed.error);
  const res = ImportAI.toEntries(parsed.doc);
  const p = ImportAI.plan(res.entries, byId());
  return ImportAI.apply(p.rows, async (row, r) => put(Object.assign({}, row, {
    aiImportedAt: new Date().toISOString()
  })), opts);
};

(async () => {
  const exportText = JSON.stringify(doc([
    rec('aaa', 2000, 'مواصلات', 1765500000000),
    rec('bbb', 4500, 'أكل', 1765500000000)
  ]));

  /* ١) أول استيراد: حركتين جداد */
  let out = await importAll(exportText);
  ok('first import writes both', out.written.length === 2 && out.failed.length === 0);
  const id = 'ai-aaa';
  ok('the row is there', !!store[id]);

  /* ٢) هو عدّل المبلغ والتاريخ، وحط إيصال مصوّر، جوه إنجوبيا */
  store[id].amount = 25;
  store[id].date = '2026-12-01';
  store[id].photos = ['receipt-1.jpg'];
  store[id].updatedAt = new Date(Date.now() + 60000).toISOString();

  /* ٣) إعادة استيراد نفس الملف القديم: تعديله والإيصال لازم يفضلوا */
  out = await importAll(exportText);
  ok('his amount survives a re-import', store[id].amount === 25);
  ok('his date survives a re-import', store[id].date === '2026-12-01');
  ok('his receipt is never dropped', Array.isArray(store[id].photos) && store[id].photos.includes('receipt-1.jpg'));
  ok('the untouched row is untouched', store['ai-bbb'].amount === 45);
  ok('the report does not claim a failure', out.failed.length === 0);

  /* ٤) نفس الملف تاني من غير أي تعديل: مفيش حاجة بتتغير، ومفيش كتابة أصلًا */
  const before = JSON.stringify(store[id]);
  const beforeB = JSON.stringify(store['ai-bbb']);
  out = await importAll(exportText);
  ok('a third import changes nothing', JSON.stringify(store[id]) === before && JSON.stringify(store['ai-bbb']) === beforeB);
  ok('a third import writes nothing at all', out.written.length === 0 && out.skipped.length === 2);

  /* ٥) حركة الملف أحدث من تعديله: الحقول بتتاخد من الملف، والإيصال بيفضل */
  const newer = JSON.stringify(doc([rec('aaa', 9900, 'مواصلات', Date.now() + 3600000)]));
  const parsedNew = ImportAI.parse(newer);
  const fresh = ImportAI.toEntries(parsedNew.doc);
  const planNew = ImportAI.plan(fresh.entries, byId());
  ok('a genuinely newer record is an update, not a silent keep', planNew.rows[0].action === 'updated');
  ok('and it is still shown as a conflict to him', planNew.conflicts.length === 1);
  await ImportAI.apply(planNew.rows, async (row) => put(Object.assign({}, row, { aiImportedAt: new Date().toISOString() })));
  ok('the newer amount lands', store[id].amount === 99);
  ok('the receipt survives the newer record too', store[id].photos.includes('receipt-1.jpg'));

  /* ٦) اختار بنفسه «خلي تعديلي»: الحقول بتفضل بتاعته، والمرفقات بتتضم */
  store[id].amount = 11;
  store[id].updatedAt = new Date(Date.now() + 7200000).toISOString();
  const planKeep = ImportAI.plan(fresh.entries, byId());
  await ImportAI.apply(planKeep.rows, async (row) => put(row), { keep: { [id]: true } });
  ok('his choice keeps his amount', store[id].amount === 11);
  ok('and still keeps the receipt', store[id].photos.includes('receipt-1.jpg'));

  /* ٧) فشل جزئي: اللي اتكتب بيتقال، واللي مااتكتبش بيتقال بالاسم */
  const three = JSON.stringify(doc([
    rec('c1', 1000, 'مواصلات', 1765500000000),
    rec('c2', 2000, 'أكل', 1765500000000),
    rec('c3', 3000, 'كهربا', 1765500000000)
  ]));
  const p3 = ImportAI.plan(ImportAI.toEntries(ImportAI.parse(three).doc).entries, byId());
  const out3 = await ImportAI.apply(p3.rows, async (row) => {
    if (row.id === 'ai-c2') return false;
    return put(row);
  });
  ok('the two that worked are reported as written', out3.written.length === 2);
  ok('the one that failed is named', out3.failed.length === 1 && out3.failed[0].id === 'ai-c2');
  ok('and it is not in the store looking written', !store['ai-c2']);
  ok('the sentence names the failure', ImportAI.report(out3).includes('ماتكتبتش'));

  /* ٨) المرفقات القديمة + الجديدة: اتحاد مش استبدال */
  ok('photos union', JSON.stringify(ImportAI.union(['a.jpg'], ['a.jpg', 'b.jpg'])) === JSON.stringify(['a.jpg', 'b.jpg']));
  ok('docs union keeps both', ImportAI.union(['x.pdf'], ['y.pdf']).length === 2);

  console.log('import-ai merge: ' + pass + ' checks passed');
  if (fail > 0) { console.log(fail + ' FAILED'); process.exit(1); }
})();
