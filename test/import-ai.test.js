/* اختبار مستورد إنجوبيا AI: الشكل، والتحويل، والمعرّف اللي مايكررش، والحركة اللي مفيهاش مبلغ.
   بيتشغل بـ: node test/import-ai.test.js */
const assert = require('assert');
const ImportAI = require('../app/js/import-ai.js');

let pass = 0;
const ok = (what, cond) => { if (cond) { pass++; return; } console.error('FAIL ' + what); process.exitCode = 1; };

const doc = {
  format: 'ingobia-records', version: 1, from: 'ingobia-ai', exported_at: 1765584000000,
  count: 4, skipped: 0,
  records: [
    { id: 'aaa', section: 'محفظتي', kind: 'EXPENSE', amount_piastres: 2000, category: 'مواصلات', when: '', edited: false, source: 'انا دفعت 20 مواصلات', saved_at: 1765584000000 },
    { id: 'bbb', section: 'فواتيري', kind: 'BILL', amount_piastres: 24050, category: 'كهربا', when: '٢٥/١٢', edited: false, source: 'فاتورة كهربا', saved_at: 1765584000000 },
    { id: 'ccc', section: 'أقساطي', kind: 'INSTALLMENT', amount_piastres: 50000, category: 'قسط', when: 'بكرة', edited: true, source: 'قسط العربية', saved_at: 1765584000000 },
    { id: 'ddd', section: 'محفظتي', kind: 'EXPENSE', amount_piastres: 0, category: 'اكل', when: '', edited: false, source: 'اكل', saved_at: 1765584000000 }
  ]
};

const parsed = ImportAI.parse(JSON.stringify(doc));
ok('the document parses', parsed.ok === true);
ok('a file that is not json is refused', ImportAI.parse('not json').ok === false);
ok('a file from another app is refused', ImportAI.parse(JSON.stringify({ format: 'x' })).ok === false);
ok('a newer version is refused whole', ImportAI.parse(JSON.stringify({ ...doc, version: 99 })).ok === false);

const res = ImportAI.toEntries(parsed.doc);
ok('three records become entries', res.entries.length === 3);
ok('the one with no amount is not written', res.problems.length === 1 && res.problems[0].why.indexOf('من غير مبلغ') >= 0);
ok('piastres become pounds', res.entries[0].amount === 20);
ok('a fractional amount keeps its piastres', res.entries[1].amount === 240.5);
ok('a movement is a payment', res.entries[0].type === 'payment');
ok('a bill is a payment too', res.entries[1].type === 'payment');
ok('an installment is an installment', res.entries[2].type === 'installment');
ok('the date comes from the moment it was saved', /^\d{4}-\d{2}-\d{2}$/.test(res.entries[0].date));
ok('the title is his word for it', res.entries[0].title === 'مواصلات');
ok('the sentence he said is kept in the notes', res.entries[0].notes.indexOf('انا دفعت 20 مواصلات') >= 0);
ok('a corrected record says so', res.entries[2].notes.indexOf('اتعدّلت') >= 0);
ok('each entry carries the section it belongs to', res.entries[1].section === 'فواتيري');
ok('the id is derived from the record, so a second import does not duplicate', res.entries[0].id === 'ai-aaa');

const again = ImportAI.toEntries(parsed.doc);
ok('importing twice gives the same ids', again.entries[0].id === res.entries[0].id);

ok('the summary counts what will be written', ImportAI.summary(res).indexOf('3') >= 0);
ok('and says how many will not', ImportAI.summary(res).indexOf('1') >= 0);
ok('an empty file says so plainly', ImportAI.summary({ entries: [], problems: [] }).indexOf('مفيش') >= 0);

console.log('import-ai: ' + pass + ' checks passed');
