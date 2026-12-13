/* العقد بين الريبوهات: الملف اللي إنجوبيا AI بتكتبه فعلًا، بايت بايت، بيدخل هنا.
   الفيكستشر مش مكتوب بإيد: اتولد من مصدّر التطبيق نفسه في ingobia-ai (test/ExportContractTest)،
   والاختبار هناك بيتأكد إن المصدّر لسه بيطلع نفس البايتات. فلو الشكل اتغير من أي ناحية، واحد من
   الاختبارين بيسقط. بيتشغل بـ: node test/import-ai.fixture.test.js */
const fs = require('fs');
const path = require('path');
const ImportAI = require('../app/js/import-ai.js');

let pass = 0;
const ok = (what, cond) => { if (cond) { pass++; return; } console.error('FAIL ' + what); process.exitCode = 1; };

const bytes = fs.readFileSync(path.join(__dirname, 'fixtures', 'records-export.json'), 'utf8');
const parsed = ImportAI.parse(bytes);
ok('the real exporter output parses', parsed.ok === true);
ok('it declares the version the importer knows', Number(parsed.doc.version) === ImportAI.VERSION);

const res = ImportAI.toEntries(parsed.doc);
ok('every record the exporter wrote becomes a movement', res.entries.length === 3);
ok('and nothing was skipped', res.problems.length === 0);

const move = res.entries[0], bill = res.entries[1], installment = res.entries[2];
ok('a movement keeps its piastres as pounds', move.amount === 20);
ok('a bill keeps its fraction', bill.amount === 240.5);
ok('an installment keeps its amount', installment.amount === 500);
ok('the movement is a wallet payment', move.type === 'payment');
ok('the bill is a payment', bill.type === 'payment');
ok('the installment is an installment', installment.type === 'installment');
ok('each lands in its own section', move.section === 'محفظتي' && bill.section === 'فواتيري' && installment.section === 'أقساطي');
ok('the date is a real date', /^\d{4}-\d{2}-\d{2}$/.test(move.date));
ok('the date is the one the exporter stamped', move.date === ImportAI.iso(parsed.doc.records[0].saved_at));
ok('his word is the title', move.title === 'مواصلات' && bill.title === 'كهربا');
ok('the sentence he said travels in the notes', move.notes.indexOf('انا دفعت 20 مواصلات') >= 0);
ok('a record he corrected says so', installment.notes.indexOf('اتعدّلت') >= 0);
ok('the folder name is his word, so the app files it like a manual movement', move.category === 'مواصلات');
ok('the ids are the exporter ids, so a second import overwrites', move.id === 'ai-' + parsed.doc.records[0].id);
ok('every movement is marked as imported', res.entries.every((e) => e.fromAi === true));

console.log('import-ai fixture: ' + pass + ' checks passed');
