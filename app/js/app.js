/* ============ app ============ */
const S = { entries: [], folders: [], plans: [], files: [], recurring: [], invoices: [], planQ: '', custQ: '', auto: {}, tab: 'home', folder: null, q: '', storage: 0, lastBackup: null, salary: null, daily: { on: true, time: '21:00' }, cycles: [], reportKey: null, movesKey: 'all', movesKind: 'all', movesFolder: '' };
let draftPhotos = [];
let draftDocs = [];
let pendingUpload = null;
/* العقد اللي بيتحدد له القسط قبل ما يفتح ملفات الموبايل */
let pendingContract = null;
let sheetCtx = null;

const $ = (sel) => document.querySelector(sel);
const view = $('#view');
const sheet = $('#sheet');
const sheetBody = $('#sheetBody');
const sheetTitle = $('#sheetTitle');
const backdrop = $('#backdrop');
const toastEl = $('#toast');

let toastTimer = null;
let lastDeleted = null;
let undoPurgeTimer = 0;

function toastUndo(msg) {
  toastEl.innerHTML = U.esc(msg) + ' <button class="toast-undo" type="button" data-act="undoDelete">تراجع</button>';
  toastEl.hidden = false;
  requestAnimationFrame(() => toastEl.classList.add('show'));
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toastEl.classList.remove('show');
    setTimeout(() => { toastEl.hidden = true; toastEl.innerHTML = ''; }, 220);
  }, 7000);
}

async function purgeDeleted() {
  const d = lastDeleted;
  lastDeleted = null;
  if (!d) return;
  const e = d.entry;
  /* لو الحركة في السلة، صورها وملفاتها بتفضل معاها لحد ما الـ3 أيام تخلص */
  if (Trash.has('entries', e.id)) return;
  for (const pid of e.photos || []) await Photos.remove(pid);
  if (Native) {
    for (const doc of e.docs || []) {
      try { Native.docDelete(doc.id, doc.ext); } catch (x) { /* الملف بيفضل، السجل مشي */ }
    }
  }
}

async function undoDelete() {
  const d = lastDeleted;
  if (!d) return;
  lastDeleted = null;
  clearTimeout(undoPurgeTimer);
  if (await DB.put('entries', d.entry) === false) { toast('مقدرتش أرجّع الحركة'); return; }
  await Trash.forget('entries', d.entry.id);
  await load();
  render();
  toast('رجعت زي ما كانت');
}

/* ---------- سلة المهملات: التنضيف والملفات ---------- */
/* اللي عدّى عليه 3 أيام بيتشل من السلة، وملفاته وصوره بتتشال معاه من على التليفون */
async function purgeTrashFiles() {
  let gone = [];
  try { gone = (await Trash.purge()) || []; } catch (e) { gone = []; }
  for (const row of gone) {
    if (!row || row.store !== 'entries' || !row.item) continue;
    for (const pid of row.item.photos || []) { try { await Photos.remove(pid); } catch (e) { /* الصورة مش موجودة */ } }
    if (Native) {
      for (const doc of row.item.docs || []) { try { Native.docDelete(doc.id, doc.ext); } catch (e) { /* الملف مش موجود */ } }
    }
  }
  return gone.length;
}

/* 1.93: السلة بتتنضف وهي مفتوحة كمان، مش أول ما يفتح البرنامج بس */
let trashTimer = 0;
function startTrashTimer() {
  if (trashTimer) return;
  trashTimer = setInterval(() => { purgeTrashFiles().catch(() => {}); }, 30 * 60 * 1000);
  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) purgeTrashFiles().catch(() => {});
    });
  }
}

/* ---------- «اكتبها بكلامك» في المخزن ---------- */
function findStockByName(name) {
  const n = Categories.norm(name);
  if (!n) return null;
  const items = Stock.state.items || [];
  return items.filter((x) => Categories.norm(x.name) === n)[0]
    || items.filter((x) => { const xn = Categories.norm(x.name); return xn && (xn.indexOf(n) > -1 || n.indexOf(xn) > -1); })[0]
    || null;
}

async function stockSayParse() {
  const inp = document.getElementById('stockSay');
  const res = Parse.stockLine(inp ? inp.value : '');
  if (!res.ok) { toast(res.reason); return; }
  const form = document.getElementById('stockAddForm');
  if (!form) return;
  const it = findStockByName(res.name);
  if (!it) {
    openSheet('الصنف مش موجود', `<p class="hint" style="margin-top:0">مفيش صنف اسمه «${U.esc(res.name)}» في المخزن. تحب تضيفه الأول؟</p>
      <div class="rows"><div class="row" style="cursor:default"><span class="row-body"><span class="row-title">${U.esc(res.name)}</span><span class="row-sub">${U.esc(res.label)}</span></span></div></div>
      <button class="btn btn-primary btn-block" type="button" data-act="stockSayAddItem" data-name="${U.esc(res.name)}" style="margin-top:12px">ضيف «${U.esc(res.name)}» للمخزن</button>
      <button class="btn btn-ghost btn-block" type="button" data-act="closeSheet" style="margin-top:8px">سيبها</button>`, 'المخزن');
    return;
  }
  const kind = res.kind === 'out' ? 'out' : 'in';
  const unit = Number(kind === 'in' ? it.cost : it.price) || 0;
  let qty = res.qty;
  let price = res.unitPrice != null ? res.unitPrice : (unit || '');
  if (res.amount != null) {
    if (unit > 0) qty = Math.round((res.amount / unit) * 100) / 100;
    else { qty = res.amount; price = ''; }
  }
  form.elements.itemId.value = it.id;
  form.elements.kind.value = kind;
  if (qty != null) form.elements.qty.value = String(qty);
  form.elements.unitPrice.value = price === '' ? '' : String(price);
  document.querySelectorAll('[data-act="stockAddGo"]').forEach((b) => {
    const on = b.dataset.kind === kind;
    b.classList.toggle('btn-primary', on);
    b.classList.toggle('btn', !on);
  });
  const total = (Number(qty) || 0) * (Number(price) || 0);
  const line = document.getElementById('stockSayLine');
  if (line) {
    line.hidden = false;
    line.textContent = 'فهمتها كده: ' + res.label + (total > 0 ? ' = ' + U.money(total) : '') + '. راجع الخانات، وبعدين دوس «' + (kind === 'out' ? 'خارج من المخزن' : 'داخل المخزن') + '».';
  }
}

/* ---------- «اكتبها بكلامك» في المهام ---------- */
async function taskSayParse() {
  const inp = document.getElementById('taskSay');
  const res = Parse.when(inp ? inp.value : '');
  if (!res.ok) { toast(res.reason); return; }
  const ti = document.getElementById('t-title');
  const da = document.getElementById('t-date');
  const tm = document.getElementById('t-time');
  if (ti && res.title) ti.value = res.title;
  if (da && res.date) da.value = res.date;
  if (tm && res.time) tm.value = res.time;
  /* الخانات بتتغير من الكود، فالسطر العربي اللي تحتها لازم يتحدّث معاها */
  [da, tm].forEach((el) => { if (el) el.dispatchEvent(new Event('input', { bubbles: true })); });
  const line = document.getElementById('taskSayLine');
  if (line) {
    line.hidden = false;
    line.textContent = 'فهمتها كده: ' + res.label + (res.title ? ' · ' + res.title : '') + '. عدّل أي حاجة، وبعدين احفظ.';
  }
}

async function saveTaskForm(form) {
  const fd = new FormData(form);
  const id = String(fd.get('id') || '');
  const payload = {
    title: String(fd.get('title') || '').trim(),
    at: Tasks.stamp(String(fd.get('date') || ''), String(fd.get('time') || '') || '09:00'),
    notes: String(fd.get('notes') || ''),
    sound: String(fd.get('sound') || ''),
    soundName: String(fd.get('soundName') || '')
  };
  try {
    if (id) await Tasks.save(id, payload); else await Tasks.add(payload);
  } catch (e) {
    toast(String((e && e.message) || 'مقدرتش أحفظ المهمة'));
    return;
  }
  closeSheet();
  await load();
  render();
  syncReminders();
  toast(id ? 'اتحفظت' : 'اتضافت المهمة');
}

function toast(msg) {
  toastEl.textContent = msg;
  toastEl.hidden = false;
  requestAnimationFrame(() => toastEl.classList.add('show'));
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toastEl.classList.remove('show');
    setTimeout(() => { toastEl.hidden = true; }, 220);
  }, 2400);
}

/* ---------- load ---------- */
/* الشرح الصغير اللي جوه كل ميزة: سطر بالعربي + «؟» يفتحه تاني، وبيتقفل لوحده
   بعد أول استخدام ومابيتكررش. النصوص هنا، والحالة في S.hints. */
const HINT_TEXT = {
  invoice: 'لو معاك فاتورة، ارفعها هنا وهتتحفظ مع الحركة وتظهر في «فواتيري وملفاتي». سيبها فاضية عادي، مش لازم.',
  share: 'بتفتح مشاركة الموبايل، وانت تختار تبعت لمين وعلى أي تطبيق.',
  salary: 'اكتب مبلغ الشهر، والبرنامج يحسب اللي صرفه ويوريك فاضل كام.',
  backup: 'نسخة كاملة على جهازك: السجلات والصور والملفات نفسها.',
  proof: 'صورة الفاتورة أو الإيصال بتتحفظ مع الحركة، وتفتحها من السجل في أي وقت.',
  recurring: 'الإيجار والنت والاشتراك الشهري: سجّلها مرة واحدة، وهي هتتسجل لوحدها في نفس اليوم كل شهر. وتقدر توقفها في أي وقت.',
  planAudit: 'الفحص بيعيد حساب كل قسط من الدفعات اللي سجلتها، ويوريك الفرق قبل ما تغيّر أي حاجة.',
  friendFile: 'الملف اللي صاحبك بعته من البرنامج بينزل على تليفونك (لو جالك على واتساب، نزّله الأول)، وبعدين افتحه من هنا. هيتضاف للعرض بس — مابيدخلش في حساباتك.',
  folderBudget: 'ميزانية الفولدر للفولدر نفسه في الشهر: لو صرفت منه أكتر بتبقى حمرا. مفيش ميزانية واحدة للشهر كله، الشهر هو مجموع اللي صرفته.',
  invPick: 'تقدر تختار العميل من عملاء الشركة، والصنف من أصناف المخزن، وتكتب بنفسك زي الأول عادي.',
  invWallet: 'الفاتورة ليها مكان في فواتيري زي أي ملف. لو اخترت «داخلة» أو «خارجة» بيتسجل معاها حركة في المحفظة بنفس المبلغ والتاريخ والفولدر، وأي تعديل في الفاتورة بيتعدل في الحركة. ولو خليتها «فاتورة بس» مش بتتحسب في أي إجمالي.'
};
function hintSeen(k) { return !!(S.hints && S.hints[k]); }
async function hintDone(k) {
  S.hints = S.hints || {};
  S.hints[k] = 1;
  try { await DB.put('meta', { k: 'hints', v: S.hints }); } catch (e) { /* الحالة في الذاكرة كفاية */ }
  const box = document.getElementById('hint-' + k);
  if (box) {
    /* مكان الشرح بيقعد زرار «؟» صغير، فالشرح يرجع بنقرة في أي وقت */
    const q = document.createElement('button');
    q.className = 'chip hint-q';
    q.type = 'button';
    q.setAttribute('data-act', 'hintAgain');
    q.setAttribute('data-id', k);
    q.textContent = '؟';
    if (box.getAttribute('data-text')) q.setAttribute('data-text', box.getAttribute('data-text'));
    box.replaceWith(q);
  }
}
function hintBox(k, text) {
  const body = text || HINT_TEXT[k] || '';
  if (hintSeen(k)) return `<button class="chip hint-q" type="button" data-act="hintAgain" data-id="${k}" aria-label="شرح">؟</button>`;
  return `<div class="hintbox" id="hint-${k}" data-text="${U.esc(body)}"><span>${U.esc(body)}</span><button class="hint-x" type="button" data-act="hintDone" data-id="${k}" aria-label="تمام">×</button></div>`;
}

/* الشرح بيتكلم عن اللي هو بيعمله دلوقتي: مصروف ولا دخل */
function invoiceHintFor(type) {
  return type === 'income'
    ? 'الفاتورة بتتحفظ مع الحركة اللي بتسجلها دلوقتي (دخل لمحفظتك)، وبتظهر في «فواتيري وملفاتي».'
    : 'الفاتورة بتتحفظ مع الحركة اللي بتسجلها دلوقتي (مصروف من محفظتك)، وبتظهر في «فواتيري وملفاتي».';
}

async function load() {
  try { const h = await DB.get('meta', 'hints'); S.hints = (h && h.v) || {}; } catch (e) { S.hints = {}; }
  try {
    const sm = await DB.get('meta', 'storageMode');
    DB.setWanted(sm ? sm.v : 'local');
  } catch (e) { DB.setWanted('local'); }
  const [entries, folders, plans, files] = await Promise.all([DB.getAll('entries'), DB.getAll('folders'), DB.getAll('plans'), DB.getAll('files')]);
  S.entries = entries;
  S.files = files || [];
  try { S.recurring = (await DB.getAll('recurring')) || []; } catch (e) { S.recurring = []; }
  try { S.invoices = (await DB.getAll('invoices')) || []; } catch (e) { S.invoices = []; }
  try { const sh = await DB.get('meta', 'shop'); S.shop = (sh && sh.v) || {}; } catch (e) { S.shop = {}; }
  await runRecurring();
  S.folders = folders.sort((a, b) => String(a.name).localeCompare(String(b.name), 'ar'));
  S.plans = plans.map((p) => Plans.migrate(p));
  await Company.load();
  await Stock.load();
  await Tasks.load();
  await Trash.load();
  try { await Notes.ensure(); repinNotes(); } catch (e) { /* المفكرة تفضل تشتغل من غيرها */ }
  await purgeTrashFiles();
  startTrashTimer();
  await Profile.load();
  S.onboard = Profile.state.firstRun || !Profile.any();
  /* 1.90: قسم المهام جديد. اللي كان مستخدم التطبيق قبل 10 ديسمبر بيتفتح له مرة
     واحدة لوحده (هو اللي طلبه)، وبعدها لو قفله بنفسه مابيتفتحش تاني. الاختيار
     اللي بيتعمل النهاردة أو بعده مش بيتلمس. */
  try {
    const TASKS_SINCE = '2026-12-10';
    const seen = await DB.get('meta', 'tasksOnboarded');
    const row = await DB.get('meta', 'purposes');
    const madeAt = String((row && row.v && row.v.at) || '').slice(0, 10);
    if (!seen && !S.onboard && Profile.state.chosen.indexOf('tasks') < 0 && madeAt && madeAt < TASKS_SINCE) {
      const added = await Profile.save(Profile.state.chosen.concat(['tasks']));
      if (added) Profile.state.chosen = added;
    }
    if (!seen && !S.onboard) await DB.put('meta', { k: 'tasksOnboarded', v: true });
  } catch (e) { /* القسم بيفضل زي ما هو */ }
  /* 2.07: قسم النوت جديد. اللي كان مستخدم التطبيق قبله بيتفتح له مرة واحدة،
     وبعدها لو قفله بنفسه مابيتفتحش تاني. */
  try {
    const NOTES_SINCE = '2026-12-10';
    const seen = await DB.get('meta', 'notesOnboarded');
    const row = await DB.get('meta', 'purposes');
    const madeAt = String((row && row.v && row.v.at) || '').slice(0, 10);
    if (!seen && !S.onboard && Profile.state.chosen.indexOf('notes') < 0 && madeAt && madeAt < NOTES_SINCE) {
      const added = await Profile.save(Profile.state.chosen.concat(['notes']));
      if (added) Profile.state.chosen = added;
    }
    if (!seen && !S.onboard) await DB.put('meta', { k: 'notesOnboarded', v: true });
  } catch (e) { /* القسم بيفضل زي ما هو */ }
  /* first run starts from a suggestion he can change with one tap */
  /* 1.92: أربع صفحات تعريف أول تشغيل بس. بعد كده بقت موجودة في الإعدادات. */
  try {
    const introSeen = await DB.get('meta', 'introSeen');
    S.introSeen = !!introSeen;
  } catch (e) { S.introSeen = true; }
  if (S.intro === undefined) S.intro = (!S.introSeen && S.onboard) ? 0 : null;
  try {
    const tourSeen = await DB.get('meta', 'tourSeen');
    S.tourSeen = !!tourSeen;
  } catch (e) { S.tourSeen = true; }
  S.purposeDraft = Profile.state.chosen.length ? Profile.state.chosen.slice() : (S.onboard ? Profile.SUGGESTED.slice() : []);
  try {
    const est = await Promise.race([
      navigator.storage.estimate(),
      new Promise((r) => setTimeout(() => r({ usage: 0 }), 400))
    ]);
    S.storage = est && est.usage ? est.usage : 0;
  } catch (e) { /* not supported */ }
  try {
    const lb = await DB.get('meta', 'lastBackup');
    S.lastBackup = lb ? lb.v : null;
  } catch (e) { /* ignore */ }
  /* the weekly copy is written by the phone itself, so its date lives there */
  try {
    S.auto = Native && typeof Native.backupInfo === 'function' ? JSON.parse(Native.backupInfo() || '{}') : {};
  } catch (e) { S.auto = {}; }
  try {
    const sal = await DB.get('meta', 'salary');
    S.salary = Salary.norm(sal ? sal.v : null);
  } catch (e) { S.salary = Salary.norm(null); }
  try {
    const cs = await DB.get('meta', 'cycles');
    S.cycles = Array.isArray(cs && cs.v) ? cs.v : [];
  } catch (e) { S.cycles = []; }
  try {
    const fs = await DB.get('meta', 'fontScale');
    S.fontScale = Number(fs && fs.v) || 1;
  } catch (e) { S.fontScale = 1; }
  applyFont();
  try {
    const dl = await DB.get('meta', 'daily');
    S.daily = Object.assign({ on: true, time: '21:00' }, dl ? dl.v : {});
  } catch (e) { /* keep default */ }
  /* if the phone's data could not be read, say it and write nothing */
  try {
    const g = LocalDB.guard || { state: 'ok' };
    S.dataBroken = g.state === 'failed' ? { bad: g.bad || [], restored: g.restored || [] } : null;
    S.restored = (g.restored || []).slice();
  } catch (e) { S.dataBroken = null; }
  refreshPerm();
  syncReminders();
}

/* keep the phone's alarms lined up with the plans */
const localStamp = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;

function syncReminders() {
  if (!Native) return;
  try {
    const todayIso = U.todayISO();
    const plans = [];
    S.plans.filter((p) => p.active !== false).forEach((p) => {
      const nd = Plans.nextDue(p);
      if (nd) plans.push({ id: p.id, title: p.title, amount: p.amount, due: nd, reminderDays: p.reminderDays || 0, repeat: p.repeat || 'monthly', active: true });
      /* a debt warns before its grace window closes, which is the day a penalty can land */
      const g = Plans.graceEnd(p);
      if (g && g >= todayIso) plans.push({ id: p.id + '-grace', title: 'آخر يوم سماح: ' + p.title, amount: p.amount, due: g, reminderDays: Math.max(7, Number(p.reminderDays) || 0), repeat: 'once', active: true });
      /* anything already late gets a reminder for today */
      if (Plans.late(p, todayIso).length) plans.push({ id: p.id + '-late', title: 'متأخر: ' + p.title, amount: p.amount, due: todayIso, reminderDays: 0, repeat: 'once', active: true });
    });
    let salary = null;
    const sal = Salary.norm(S.salary);
    if (Number(sal.amount) > 0) {
      const cyc = Salary.cycle(sal, new Date());
      salary = {
        next: localStamp(cyc.next),
        resetDay: sal.resetDay,
        resetTime: sal.resetTime,
        amount: sal.amount
      };
    }
    const today = U.todayISO();
    const daily = { on: S.daily.on !== false, time: S.daily.time || '21:00', loggedDate: S.entries.some((e) => e.date === today) ? today : '' };
    Native.scheduleReminders(JSON.stringify({ plans, salary, daily, tasks: Tasks.reminders().concat(Notes.reminders()) }));
  } catch (e) { /* the app still works without alarms */ }
}

/* ---------- phone permissions ---------- */
S.perm = { notif: true, exact: true };
function refreshPerm() {
  if (!Native) return;
  try {
    S.perm = {
      notif: typeof Native.notificationsAllowed === 'function' ? !!Native.notificationsAllowed() : true,
      exact: typeof Native.exactAlarmsAllowed === 'function' ? !!Native.exactAlarmsAllowed() : true
    };
  } catch (e) { /* keep last */ }
}

/* ---------- text size ---------- */
/* حجم الخط: مقياس على :root بيتضرب في كل مقاس خط، مش zoom على الصفحة.
   الزوم كان بيزحزح الشريط الثابت لتحت ويقصّه، فبقى التكبير في الخط نفسه. */
function applyFont() {
  const s = Number(S.fontScale) || 1;
  document.documentElement.style.setProperty('--fs', String(s));
}

/* ---------- render ---------- */
const HEAD = {
  home: ['إنجوبيا', 'اعرف فلوسك رايحة فين'],
  notes: ['النوت', 'كل اللي في دماغك مكتوب ومترتب.'],
  archive: ['فواتيري وملفاتي', 'كل دفعة بصورتها وتاريخها.'],
  friends: ['أصدقائي', 'فلوس حد تاني، للعرض بس'],
  plans: ['الأقساط', 'مواعيدها قدامك على طول.'],
  settings: ['الإعدادات', 'نسخة احتياطية وتثبيت وتنبيهات.'],
  company: ['أقساط الشركة', 'أقساط العملاء اللي عليهم فلوس.'],
  store: ['المخزن', 'اللي داخل واللي خارج.'],
  tasks: ['مهامي', 'كل مهمة ووقتها، والتليفون ينبهك.']
};

/* 1.92: السحب بين الصفحات هو اللي بيحرّك النقط والزرار، مش العكس */
function wireIntro() {
  const track = document.getElementById('introTrack');
  if (!track) return;
  const pages = track.querySelectorAll('.intro-page');
  const sync = () => {
    /* الشريط ممكن يكون اتشال (خلص أو تخطى) والمؤقت لسه شغال — مينفعش يرجّع الصفحات */
    if (!document.body.contains(track)) return;
    const w = track.clientWidth || 1;
    const i = Math.max(0, Math.min(pages.length - 1, Math.round(Math.abs(track.scrollLeft) / w)));
    S.intro = i;
    document.querySelectorAll('.intro-dot').forEach((d, k) => d.classList.toggle('on', k === i));
    const btn = document.getElementById('introNext');
    if (btn) btn.textContent = i === pages.length - 1 ? 'يلا نبدأ' : 'التالي';
    const hint = document.getElementById('introAfter');
    if (hint) hint.hidden = i !== pages.length - 1;
    const cnt = document.getElementById('introCount');
    if (cnt) cnt.textContent = (i + 1) + ' من ' + pages.length;
  };
  if (!track.dataset.wired) {
    track.dataset.wired = '1';
    track.addEventListener('scroll', () => {
      clearTimeout(wireIntro.t);
      wireIntro.t = setTimeout(sync, 70);
    }, { passive: true });
  }
  const i = Math.max(0, Math.min(pages.length - 1, Number(S.intro) || 0));
  if (i > 0) introShow(i, false);
  sync();
}

/* بينقل الشريط لصفحة معيّنة من غير ما يعتمد على scrollIntoView (سحب المندرويد
   بيتعامل مع RTL بالسالب، فبنحسب الاتجاه من الشريط نفسه) */
function introShow(i, smooth) {
  const track = document.getElementById('introTrack');
  if (!track) return;
  const pages = track.querySelectorAll('.intro-page');
  const k = Math.max(0, Math.min(pages.length - 1, Number(i) || 0));
  const w = track.clientWidth || 1;
  const dir = track.scrollLeft <= 0 ? -1 : 1;
  const left = dir * w * k;
  if (typeof track.scrollTo === 'function') track.scrollTo({ left, behavior: smooth === false ? 'auto' : 'smooth' });
  else track.scrollLeft = left;
  S.intro = k;
  document.querySelectorAll('.intro-dot').forEach((d, n) => d.classList.toggle('on', n === k));
  const btn = document.getElementById('introNext');
  if (btn) btn.textContent = k === pages.length - 1 ? 'يلا نبدأ' : 'التالي';
  const hint = document.getElementById('introAfter');
  if (hint) hint.hidden = k !== pages.length - 1;
  const cnt = document.getElementById('introCount');
  if (cnt) cnt.textContent = (k + 1) + ' من ' + pages.length;
}

/* خلص أو تخطى: بيتقفل ويتحفظ إنه شافه، فمش هيرجع لوحده تاني */
async function finishIntro() {
  clearTimeout(wireIntro.t);
  S.intro = null;
  S.introSeen = true;
  try { await DB.put('meta', { k: 'introSeen', v: true }); } catch (e) { /* مش مشكلة، هييجي تاني */ }
  render();
}

function introStep(delta) {
  const track = document.getElementById('introTrack');
  if (!track) return;
  const pages = track.querySelectorAll('.intro-page');
  const i = Math.max(0, Math.min(pages.length - 1, (Number(S.intro) || 0) + delta));
  introShow(i);
}

/* 1.92: خطوات الجولة — بس اللي ظاهر فعلًا من الأقسام اللي اختارها */
function tourSteps() {
  const vis = (sel) => {
    const el = document.querySelector(sel);
    if (!el) return false;
    if (el.hidden) return false;
    const st = window.getComputedStyle(el);
    return st.display !== 'none' && st.visibility !== 'hidden' && el.getBoundingClientRect().width > 0;
  };
  const all = [
    { sel: '.tab[data-tab="home"]', title: 'الرئيسية', text: 'أول ما تفتح بتلاقي ملخص الشهر، واللي عليك، وآخر الحركات. من هنا تعرف فلوسك رايحة فين.' },
    { sel: '.tab-add', title: 'سجّل حركة', text: 'الزرار اللي في النص: تكتب اللي دخل واللي خرج في ثانية، وتقدر تكتبها بكلامك زي «دفعت 20 مواصلات».' },
    { sel: '.tab[data-tab="archive"]', title: 'فواتيري', text: 'كل حركة في فولدرها، والفاتورة ببنودها، وصور الإيصالات بتبقى مع الحركة.' },
    { sel: '.tab[data-tab="plans"]', title: 'الأقساط', text: 'أقساطك ومواعيدها، والتنبيه يجيلك قبل الميعاد. اللي فات بيفضل ظاهر إنه متأخر.' },
    { sel: '.tab[data-tab="store"]', title: 'المخزن', text: 'إيه اللي دخل المخزن وإيه اللي خرج، والكمية الفاضلة، والصنف اللي قرّب يخلص.' },
    { sel: '.tab[data-tab="tasks"]', title: 'مهامي', text: 'مهمة بوقت، والتنبيه بيرن حتى لو البرنامج مقفول.' },
    { sel: '#menuBtn', title: 'القائمة والإعدادات', text: 'الأقساط والمخزن وباقي الأقسام كلهم هنا لو مش لاقيهم تحت. ومن الإعدادات تختار الأقسام اللي تظهرلك وحجم الخط والنسخة الاحتياطية.' }
  ];
  return all.filter((st) => vis(st.sel));
}

/* الفقاعة بتتحط جنب العنصر نفسه، والضوء حواليه هو اللي بيشاور عليه */
function placeTour() {
  const tour = document.getElementById('tour');
  if (!tour) return;
  const steps = S.tourSteps || [];
  const st = steps[Math.max(0, Math.min(steps.length - 1, Number(S.tour) || 0))];
  const hole = document.getElementById('tourHole');
  const bubble = document.getElementById('tourBubble');
  const el = st ? document.querySelector(st.sel) : null;
  if (!hole || !bubble || !el) return;
  const r = el.getBoundingClientRect();
  const pad = 6;
  hole.style.top = Math.max(0, r.top - pad) + 'px';
  hole.style.left = Math.max(0, r.left - pad) + 'px';
  hole.style.width = (r.width + pad * 2) + 'px';
  hole.style.height = (r.height + pad * 2) + 'px';
  const below = r.top < window.innerHeight / 2;
  bubble.style.top = below ? (r.bottom + 16) + 'px' : 'auto';
  bubble.style.bottom = below ? 'auto' : (window.innerHeight - r.top + 16) + 'px';
}

/* الشيت المفتوح فوق كل حاجة: التجربة بتقف وما بترسمش فوقه، وبترجع بعد ما يتقفل */
let sheetOpen = false;
function renderTour() {
  const have = document.getElementById('tour');
  if (sheetOpen) { if (have) have.remove(); return; }
  if (S.tour == null) {
    if (have) have.remove();
    return;
  }
  S.tourSteps = tourSteps();
  if (!S.tourSteps.length) { S.tour = null; if (have) have.remove(); return; }
  if (Number(S.tour) > S.tourSteps.length - 1) S.tour = S.tourSteps.length - 1;
  const html = V.tour(S);
  if (have) have.outerHTML = html;
  else document.body.insertAdjacentHTML('beforeend', html);
  placeTour();
}

/* بداية الجولة: بتظهر لوحده أول تشغيل بعد اختيار الأقسام، وبكلمته من الإعدادات */
async function startTour() {
  S.tour = 0;
  if (S.tab !== 'home' && Profile.tabs().indexOf('home') > -1) S.tab = 'home';
  render();
}

async function finishTour() {
  S.tour = null;
  S.tourSeen = true;
  try { await DB.put('meta', { k: 'tourSeen', v: true }); } catch (e) { /* هييجي تاني، مش مشكلة */ }
  render();
}

function render(opts = {}) {
  const bar = document.querySelector('.tabbar');
  if (S.dataBroken) {
    $('#screenTitle').textContent = 'إنجوبيا';
    $('#screenSub').textContent = 'اعرف فلوسك رايحة فين';
    view.innerHTML = V.dataBroken(S);
    if (bar) bar.hidden = true;
    window.scrollTo({ top: 0 });
    return;
  }
  if (S.intro != null) {
    $('#screenTitle').textContent = 'إنجوبيا';
    $('#screenSub').textContent = 'اعرف فلوسك رايحة فين';
    view.innerHTML = V.intro(S);
    if (bar) bar.hidden = true;
    window.scrollTo({ top: 0 });
    wireIntro();
    return;
  }
  if (S.onboard) {
    $('#screenTitle').textContent = 'إنجوبيا';
    $('#screenSub').textContent = 'اعرف فلوسك رايحة فين';
    view.innerHTML = V.onboarding(S);
    if (bar) bar.hidden = true;
    window.scrollTo({ top: 0 });
    return;
  }
  if (bar) bar.hidden = false;
  const allowed = Profile.tabs();
  if (allowed.indexOf(S.tab) < 0) S.tab = 'home';
  /* صفحة جديدة لكل (تاب + بحث + فولدر): أي تغيير بيرجّع القائمة لأول ٥٠ */
  const listKey = S.tab + '|' + (S.q || '') + '|' + (S.folder || '') + '|' + (S.monthFilter || '');
  if (S.listKey !== listKey) { S.listKey = listKey; S.limit = 50; }
  const [title, sub] = HEAD[S.tab] || HEAD.home;
  $('#screenTitle').textContent = title;
  $('#screenSub').textContent = sub;
  view.innerHTML = V[S.tab](S);
  view.dataset.section = S.tab;
  renderTour();
  {
    const AD = { wallet: ['حركة', '#241f21'], archive: ['فاتورة', '#3f5f8a'], plans: ['قسط', '#8a5f1e'], company: ['عميل', '#1f6f66'], store: ['مخزن', '#6a4c93'], tasks: ['مهمة', '#4f8e7e'], friends: ['مشاركة', '#241f21'] };
    const a = AD[Profile.addFor(S.tab)] || AD[S.tab] || AD.wallet;
    const btn = document.querySelector('.tab-add');
    if (btn) {
      const circ = btn.querySelector('.tab-add-circle');
      if (circ) circ.style.background = a[1];
      btn.setAttribute('aria-label', 'ضيف ' + a[0]);
      let lab = btn.querySelector('.tab-add-label');
      if (!lab) { lab = document.createElement('span'); lab.className = 'tab-add-label'; btn.appendChild(lab); }
      lab.textContent = a[0];
    }
  }
  if (bar) bar.classList.toggle('many', allowed.length >= 6);
  const slots = Profile.bar(S.tab);
  document.querySelectorAll('.tab[data-tab]').forEach((b) => {
    b.hidden = slots.show.indexOf(b.dataset.tab) < 0;
    b.classList.toggle('on', b.dataset.tab === S.tab);
  });
  const moreBtn = document.querySelector('[data-act="openMore"]');
  if (moreBtn) {
    moreBtn.hidden = slots.more.length === 0;
    moreBtn.classList.toggle('on', slots.more.indexOf(S.tab) > -1);
  }
  Photos.hydrate();
  dateHints(view);
  syncNavHeight();
  /* الخط ممكن يخلص تحميله بعد الرسم، فبنعيد القياس مرتين بعد الرسم */
  clearTimeout(navTimer1); clearTimeout(navTimer2);
  navTimer1 = setTimeout(syncNavHeight, 80);
  navTimer2 = setTimeout(syncNavHeight, 400);
  if (opts.focusSearch) {
    const q = $('#q');
    if (q) { q.focus(); q.setSelectionRange(q.value.length, q.value.length); }
  }
  window.scrollTo({ top: 0 });
}

/* ارتفاع الشريط بيتقاس من الشريط نفسه، مش رقم ثابت. لما الخط يكبر (زوم الموبايل)
   الشريط بيطول، ومساحة آخر الصفحة والتنبيه لازم يتبعوه، وإلا آخر كارت والتنبيه
   يعدّوا تحته. */
let navMeasuring = false;
let navObserver = null;
let navTimer1 = 0;
let navTimer2 = 0;

function syncNavHeight() {
  const bar = document.querySelector('.tabbar');
  if (!bar) return;
  navMeasuring = true;
  /* الشريط بياخد ارتفاعه من محتواه (مش من --nav-h)، فبنقيسه ونحط المقاس للمساحة
     والتنبيه. الشريط بياخد ارتفاعه من محتواه، والمقاس بيتقاس من الشريط نفسه. */
  const root = document.documentElement;
  const h = Math.round(bar.getBoundingClientRect().height);
  const val = (h > 0 ? h : 66) + 'px';
  root.style.setProperty('--nav-h', val);
  /* شريط «سجل حركة جديدة» عايم فوق آخر كارت، فمساحته بتتحسب وتتضاف لآخر الصفحة */
  const nb = document.querySelector('.newbar');
  const nbH = nb ? Math.round(nb.getBoundingClientRect().height) : 0;
  root.style.setProperty('--bar-h', (nbH > 0 ? nbH : 0) + 'px');
  navMeasuring = false;
  observeNav();
}

/* الشريط بيتغير طوله لوحده (لافتة بتلف، أقسام بتزيد)، فبنراقبه ونعيد القياس */
function observeNav() {
  const bar = document.querySelector('.tabbar');
  if (!bar || navObserver || typeof ResizeObserver === 'undefined') return;
  navObserver = new ResizeObserver(() => { if (!navMeasuring) syncNavHeight(); });
  navObserver.observe(bar);
}
if (typeof window !== 'undefined') {
  window.addEventListener('resize', syncNavHeight);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(syncNavHeight).catch(() => {});
  observeNav();
}

/* ---------- القائمة الجانبية ---------- */
function openDrawer() {
  const d = document.getElementById('drawer');
  const list = document.getElementById('drawerList');
  if (!d || !list) return;
  list.innerHTML = V.drawerList(S);
  d.hidden = false;
  requestAnimationFrame(() => d.classList.add('open'));
  const btn = document.getElementById('menuBtn');
  if (btn) btn.setAttribute('aria-expanded', 'true');
  document.body.classList.add('drawer-open');
}

function closeDrawer() {
  const d = document.getElementById('drawer');
  if (!d || d.hidden) return;
  d.classList.remove('open');
  const btn = document.getElementById('menuBtn');
  if (btn) btn.setAttribute('aria-expanded', 'false');
  document.body.classList.remove('drawer-open');
  setTimeout(() => { if (!d.classList.contains('open')) d.hidden = true; }, 200);
}

const drawerOpen = () => {
  const d = document.getElementById('drawer');
  return !!d && !d.hidden;
};

/* ---------- sheet ---------- */
let sheetCloseTimer = 0;

async function openShareSheet() {
  /* الـID بيتحمّل قبل الشاشة، وإلا السطر بتاعه يطلع «—» وهو موجود أصلًا */
  await Sharing.load();
  openSheet('شارك', Sharing.shareSheet(S, shareSel, { mode: shareMode, range: shareRange }), 'أصدقائي');
}

/* The + button belongs to the section he is standing in. Inside المخزن it never
   opens the money sheet: stock and money are two different worlds, and mixing them
   on one screen is how «مخزن بايظ» happens. */
async function openAddFor(tab0) {
  /* القسم اللي على الشاشة هو اللي بيحدد الشيت. لو الحالة اختلفت لأي سبب، بنقرا
     القسم من الصفحة نفسها، عشان زرار الإضافة مايفتحش شيت قسم تاني */
  const shown = (view && view.dataset && view.dataset.section) || '';
  const tab0b = (tab0 && tab0 !== 'home') ? tab0 : (shown || tab0);
  const tab = Profile.addFor(tab0b);
  if (tab === 'store') { openSheet('حركة مخزن', V.stockMoveStart(S), 'المخزن'); return; }
  if (tab === 'tasks') { openSheet('مهمة جديدة', V.taskForm(S), 'مهامي'); return; }
  if (tab === 'company') { openSheet('شركة', V.companyAdd(S), 'شركة'); return; }
  if (tab === 'plans') { openPlanForm(); return; }
  if (tab === 'archive') { openInvoiceForm(); return; }
  if (tab === 'friends') { shareSel = new Set(); shareMode = 'expenses'; shareRange = 'month'; await openShareSheet(); return; }
  openEntryForm();
}

/* التواريخ: خانة التاريخ بيرسمها المتصفح بترتيب الجهاز، فاللي بيقرا 12/09 بيفهمها
   سبتمبر. فبنكتب تحت كل خانة تاريخ التاريخ بالعربي (9 ديسمبر 2026)، وبنحدّثها مع
   أي تغيير. التخزين زي ما هو (سنة-شهر-يوم)، فالتواريخ القديمة مبتتأثرش. */
function dateHints(root) {
  const scope = root || document;
  const list = scope.querySelectorAll ? scope.querySelectorAll('input[type="date"]') : [];
  for (let i = 0; i < list.length; i += 1) {
    const inp = list[i];
    if (inp.dataset.hinted === '1') continue;
    inp.dataset.hinted = '1';
    const p = document.createElement('p');
    p.className = 'hint date-hint';
    const sync = () => {
      const v = String(inp.value || '').slice(0, 10);
      p.textContent = v ? U.fmtDate(v) : 'اختار التاريخ';
    };
    sync();
    inp.addEventListener('input', sync);
    inp.addEventListener('change', sync);
    if (inp.parentNode) inp.parentNode.insertBefore(p, inp.nextSibling);
  }
}

/* ---------- النوت: الحفظ تلقائي ---------- */
let noteDraft = null;
let noteTimer = 0;
function noteFocus() {
  setTimeout(() => { const t = document.getElementById('noteTitle'); if (t) t.focus(); }, 120);
}
function noteTouch() {
  if (!noteDraft) return;
  const t = document.getElementById('noteTitle');
  const b = document.getElementById('noteBody');
  if (t) noteDraft.title = t.value;
  if (b) noteDraft.body = b.value;
  document.querySelectorAll('[data-noteitem]').forEach((el) => {
    const i = Number(el.getAttribute('data-noteitem'));
    if (noteDraft.items && noteDraft.items[i]) noteDraft.items[i].t = el.value;
  });
  clearTimeout(noteTimer);
  noteTimer = setTimeout(() => { const d = noteDraft; if (d) Notes.save(d).catch(() => {}); }, 350);
}
async function noteFlush() {
  clearTimeout(noteTimer);
  if (!noteDraft) return true;
  const ok = await Notes.save(noteDraft);
  if (ok === false) toast('النوتة ماحفظتش، جرّب تاني');
  return ok;
}
/* النوت المثبتة: إشعار ثابت ما بيتشالش، وبيتنضف لما التذكير يتشال أو النوتة تتمسح */
function pinNote(n) {
  if (!n || !hasNative('notePin')) return false;
  try { return Native.notePin(n.id, Notes.showTitle(n), Notes.itemsOf(n).length ? Notes.itemsOf(n).map((i) => (i.done ? '✓ ' : '• ') + i.t).join('\n') : String(n.body || '').slice(0, 300)) === true; } catch (e) { return false; }
}
function unpinNote(n) {
  if (!n || !hasNative('noteUnpin')) return false;
  try { return Native.noteUnpin(n.id) === true; } catch (e) { return false; }
}
function repinNotes() {
  if (!hasNative('notePin')) return;
  try { if (hasNative('noteUnpinAll')) Native.noteUnpinAll(); } catch (e) { /* مش مشكلة */ }
  Notes.pinned().forEach((n) => pinNote(n));
}

async function shareNoteText(text) {
  if (hasNative('shareText')) { try { Native.shareText(text); return; } catch (e) { /* نجرب المتصفح */ } }
  if (typeof navigator !== 'undefined' && navigator.share) { try { await navigator.share({ text }); return; } catch (e) { /* المستخدم قفل */ } }
  const ok = await Sharing.copyText(text);
  toast(ok ? 'النص اتنسخ' : 'مقدرتش أشارك النص');
}

/* ---------- اقتراحات النوتة ----------
   كل اقتراح واقف لوحده: دوسة «أضف» بتفتح تأكيد باللي هيتعمل بالظبط،
   وبعد الموافقة بس بيتعمل. مفيش حاجة بتتعمل وهي مخبية. */
let suggCtx = null;   /* {key, card} */

function suggCard(key) {
  if (!noteDraft) return null;
  return Notes.suggest(noteDraft).cards.filter((c) => c.key === key)[0] || null;
}

function suggWhat(c) {
  if (!c) return '';
  if (c.kind === 'expense') {
    return U.money(c.amount) + ' · ' + (c.catName || 'من غير فئة') + ' · ' + Notes.dayText(c.date);
  }
  return c.title + ' · ' + Notes.dayText(c.date) + ' · ' + Notes.timeText(c.time || '09:00');
}

async function suggMake(c) {
  if (!c) return false;
  if (c.kind === 'expense') {
    const folderId = c.catName ? await resolveFolder(c.catName) : null;
    const now = new Date().toISOString();
    const entry = {
      id: U.uid(), title: c.catName || Notes.showTitle(noteDraft), amount: c.amount, date: c.date,
      folderId, fromFolderId: null, toFolderId: null, ref: '',
      notes: 'من نوتة «' + Notes.showTitle(noteDraft) + '»: ' + c.line,
      photos: [], docs: [], type: 'payment', planId: null, invoiceId: null, src: 'wallet',
      createdAt: now, updatedAt: now, opId: U.uid()
    };
    return (await DB.put('entries', entry)) !== false;
  }
  try {
    await Tasks.add({ title: c.title, at: Tasks.stamp(c.date, c.time || '09:00') });
  } catch (e) { return false; }
  syncReminders();
  return true;
}

async function suggDone(c) {
  if (!noteDraft || !c) return;
  Notes.decide(noteDraft, c.key, 'added');
  await noteFlush();
  await load();
  render();
  openSheet('نوتة', Notes.editor(noteDraft), 'النوت');
  toast(c.kind === 'expense' ? 'اتسجلت الحركة' : 'اتعمل المنبه في المهام');
}

/* ---------- استيراد ColorNote ----------
   الملف بيتقري على الجهاز: مفيش أي نداء شبكة من لحظة اختيار الملف للحفظ.
   المقفولة بتتخطى افتراضيًا وبتتعدّ بس، والمكرر بالـuuid بيتخطى.
   المستورد بيدخل بـsuggestions مقفولة، وبيتعلم «تجربة استيراد» لحد ما يقرر. */
let cnCtx = null;      /* {rows: [...], report: {...}} */

function cnReport(res) {
  const bits = ['اتقرأ ' + res.read + ' ملاحظة', 'هيتستورد ' + res.notes.length];
  if (res.locked) bits.push('اتخطى ' + res.locked + ' مقفولة');
  if (res.dup) bits.push(res.dup + ' موجودين قبل كده');
  if (res.bad) bits.push(res.bad + ' فيهم خطأ');
  return bits.join(' · ');
}

function cnRow(n) {
  const kind = n.type === 'check' ? 'تشيك ليست · ' + n.items.length + ' بند' : 'نص';
  const extra = [kind, n.inTrash ? 'في السلة' : '', n.locked ? 'مقفولة' : ''].filter(Boolean).join(' · ');
  return `<div class="card" style="padding:11px 13px;margin-top:8px"><b>${U.esc(n.title || 'بدون عنوان')}</b><p class="tiny" style="margin:4px 0 0">${U.esc(extra)}</p></div>`;
}

async function cnImport(rows, trial) {
  const take = trial ? rows.slice(0, 5) : rows;
  let made = 0;
  for (const r of take) {
    const n = Object.assign(Notes.blank(), {
      title: r.title,
      body: r.body,
      type: r.type,
      items: r.items.map((i) => ({ t: i.t, done: !!i.done })),
      color: r.color,
      created: r.created ? r.created + 'T09:00:00.000Z' : new Date().toISOString(),
      inTrash: !!r.inTrash,
      trashedAt: r.inTrash ? new Date().toISOString() : '',
      reminder: r.reminder || null,
      cnUuid: r.cnUuid || '',
      imported: true,
      sync: false,
      trial: !!trial,
      active: false                        /* المستورد بيدخل مقفول: مفيش اقتراحات غير بتفعيل صريح */
    });
    if (await Notes.save(n) !== false) made += 1;
  }
  cnCtx = null;
  await load();
  render();
  closeSheet();
  toast(trial ? 'اتستورد ' + made + ' ملاحظة تجربة' : 'اتستورد ' + made + ' ملاحظة');
}

/* الملف نفسه: بيتفك ويتحول ويتعرض التقرير. منفصل عن المنتقي عشان يتجرّب لوحده */
async function cnHandleBuffer(buf, password) {
  const opened = await ColorNote.open(buf, password);
  if (!opened.ok) { toast(opened.reason); return null; }
  const have = {};
  Notes.state.list.forEach((n) => { if (n.cnUuid) have[n.cnUuid] = true; });
  const res = ColorNote.convert(opened.records, { have });
  if (!res.notes.length) {
    toast(res.read ? 'مفيش ملاحظات جديدة: ' + cnReport(res) : 'الملف مفيهوش ملاحظات');
    return res;
  }
  cnCtx = { rows: res.notes, report: res };
  const preview = res.notes.slice(0, 5).map(cnRow).join('');
  openSheet('استيراد من ColorNote', `<p class="hint" style="margin-top:0">${U.esc(cnReport(res))}</p>
    <p class="tiny">أول ٥ ملاحظات بتتستورد الأول وتتعلم «تجربة استيراد» عشان تشوفها قبل الباقي. المستورد بيدخل من غير اقتراحات.</p>
    ${preview}
    <button class="btn btn-primary btn-block" type="button" data-act="cnTrial" style="margin-top:14px">جرّب ٥ الأول</button>
    <button class="btn btn-quiet btn-block" type="button" data-act="cnAll" style="margin-top:8px">استورد الكل (${res.notes.length})</button>`, 'النوت');
  return res;
}

/* ---------- استيراد من إنجوبيا AI ----------
   الملف اللي التطبيق التاني بيكتبه بيتقري على التليفون، والحركات بتدخل في قسمها زي أي حركة.
   الشكل هو العقد بين التطبيقين (format/version)، والمعرّف مشتق من معرّف الحركة في الملف،
   فالاستيراد التاني بيكتب فوق الأول بدل ما يكرر. */
let aiCtx = null;

function aiRow(e) {
  const bits = [e.section, U.money(e.amount), e.date].filter(Boolean).join(' · ');
  return `<div class="card" style="padding:11px 13px;margin-top:8px"><b>${U.esc(e.title)}</b><p class="tiny" style="margin:4px 0 0">${U.esc(bits)}</p></div>`;
}

async function aiImport(keep) {
  if (!aiCtx) return;
  /* دمج مش كتابة فوق: ImportAI.decide هي اللي بتقرر لكل صف، والمرفقات بتتضم دايمًا.
     اللي بيتكتب فعلاً بيتعدّ، واللي مافيش بيتقال بالاسم بدل ما يبان كأنه اتكتب. */
  const out = await ImportAI.apply(aiCtx.rows, async (row) => {
    /* الفولدر بيتحل بنفس دالة الحفظ اليدوي: كلمته هي اسم الفئة، ولو مفيش فئة بالاسم ده بتتعمل */
    let folderId = row.folderId;
    if (!folderId && row.category) {
      try { folderId = await resolveFolder(row.category); } catch (err) { folderId = null; }
    }
    const saved = Object.assign({}, row, { folderId: folderId || null, aiImportedAt: new Date().toISOString() });
    return await DB.put('entries', saved) !== false;
  }, { keep: keep || {} });
  aiCtx = null;
  await load();
  render();
  if (out.failed.length) {
    /* في حاجة ماتكتبتش: الشاشة تفضل مفتوحة وبتقول إيه اللي حصل بالظبط */
    openSheet('الاستيراد ماكملش', `<p class="hint" style="margin-top:0">${U.esc(ImportAI.report(out))}</p>
      <p class="tiny">اللي مكتوب فوق اتكتب فعلًا. جرّب تاني للباقي، ومفيش حاجة اتكتبت مرتين.</p>
      <button class="btn btn-primary btn-block" type="button" data-act="aiRetry" style="margin-top:14px">اقفل</button>`, 'المحفظة');
    return out;
  }
  closeSheet();
  toast(ImportAI.report(out));
  return out;
}

/* الملف نفسه: يتقري ويتحول ويتعرض قبل أي كتابة. منفصل عن المنتقي عشان يتجرّب لوحده */
async function aiHandleText(text) {
  const parsed = ImportAI.parse(text);
  if (!parsed.ok) { toast(parsed.error); return null; }
  const res = ImportAI.toEntries(parsed.doc);
  if (!res.entries.length) { toast(ImportAI.summary(res)); return res; }
  /* المعاينة بتحسب الأول: إيه الجديد، وإيه اللي موجود، وإيه اللي هو عدّله فيتعارض */
  const existing = {};
  for (const e of res.entries) {
    try { const old = await DB.get('entries', e.id); if (old) existing[e.id] = old; } catch (err) { }
  }
  const planned = ImportAI.plan(res.entries, existing);
  aiCtx = { entries: res.entries, rows: planned.rows, res };
  const preview = res.entries.slice(0, 5).map(aiRow).join('');
  const why = res.problems.length
    ? '<p class="tiny">' + res.problems.map((p) => U.esc(p.why)).slice(0, 5).join(' · ') + '</p>' : '';
  const conflicts = planned.conflicts.length
    ? `<p class="tiny" style="margin-top:12px"><b>${planned.conflicts.length}</b> حركة انت عدّلتها هنا. اللي عليه علامة هيفضل بتاعك، وشيل العلامة لو عايز نسخة الملف — والإيصالات والمستندات بتفضل في الحالتين.</p>`
      + planned.conflicts.slice(0, 20).map((c) => `<label class="card" style="display:flex;gap:9px;align-items:center;padding:10px 12px;margin-top:8px">
          <input type="checkbox" data-ai-keep="${U.esc(c.id)}" checked>
          <span class="tiny" style="margin:0"><b>${U.esc(c.title)}</b> — عندك ${U.money(c.existing.amount)} · الملف بيقول ${U.money(c.amount)}</span>
        </label>`).join('')
    : '';
  const repeats = planned.rows.filter((r) => r.action === 'same').length;
  const note = repeats
    ? `<p class="tiny">${repeats} حركة موجودة زي ما هي، مش هتتغير.</p>` : '';
  openSheet('استيراد من إنجوبيا AI', `<p class="hint" style="margin-top:0">${U.esc(ImportAI.summary(res))}</p>
    <p class="tiny">الملف بيتقري على تليفونك، ومفيش حاجة بتطلع منه على النت. الحركات اللي موجودة قبل كده بتتدمج: تعديلك والإيصالات اللي عندك ماب يتشالش.</p>
    ${preview}${why}${conflicts}${note}
    <button class="btn btn-primary btn-block" type="button" data-act="aiAll" style="margin-top:14px">استورد (${res.entries.length})</button>`, 'المحفظة');
  return res;
}

function pickAiFile() {
  const inp = document.createElement('input');
  inp.type = 'file';
  inp.accept = '.json,application/json';
  inp.style.display = 'none';
  document.body.appendChild(inp);
  inp.addEventListener('change', async () => {
    const f = inp.files && inp.files[0];
    if (!f) { inp.remove(); return; }
    if (f.size > 5 * 1024 * 1024) { toast('الملف كبير أوي (أكبر من ٥ ميجا)'); inp.remove(); return; }
    const text = await new Promise((res) => {
      const fr = new FileReader();
      fr.onload = () => res(String(fr.result || ''));
      fr.onerror = () => res('');
      fr.readAsText(f);
    });
    inp.remove();
    await aiHandleText(text);
  });
  inp.click();
}

function pickColorNoteFile() {
  const inp = document.createElement('input');
  inp.type = 'file';
  inp.accept = '.doc,.backup,application/msword,application/octet-stream';
  inp.style.display = 'none';
  document.body.appendChild(inp);
  inp.addEventListener('change', async () => {
    const f = inp.files && inp.files[0];
    if (!f) { inp.remove(); return; }
    if (f.size > 20 * 1024 * 1024) { toast('الملف كبير أوي (أكبر من ٢٠ ميجا)'); inp.remove(); return; }
    const buf = await new Promise((res) => {
      const fr = new FileReader();
      fr.onload = () => res(fr.result);
      fr.onerror = () => res(null);
      fr.readAsArrayBuffer(f);
    });
    inp.remove();
    if (!buf) { toast('مش قادر أقرا الملف'); return; }
    const password = (document.getElementById('cnPassword') || {}).value || '';
    await cnHandleBuffer(buf, password);
  });
  inp.click();
}

function openSheet(title, html, world) {
  if (sheetCloseTimer) { clearTimeout(sheetCloseTimer); sheetCloseTimer = 0; }
  sheetTitle.textContent = title;
  const w = document.getElementById('sheetWorld');
  if (w) { w.textContent = world || ''; w.hidden = !world; }
  sheetBody.innerHTML = html;
  sheetBody.scrollTop = 0;
  backdrop.hidden = false;
  sheet.hidden = false;
  requestAnimationFrame(() => {
    backdrop.classList.add('open');
    sheet.classList.add('open');
  });
  Photos.hydrate();
  dateHints(sheetBody);
  fitSheetBottom();
  sheetOpen = true;
  const tourNow = document.getElementById('tour');
  if (tourNow) tourNow.remove();
  /* ولا رسالة عايمة تعدّي فوق الشيت */
  if (toastEl) { clearTimeout(toastTimer); toastEl.classList.remove('show'); toastEl.hidden = true; }
}

/* الزرار الثابت تحت الشيت بيغطي آخر عنصر لو مفيش مساحة بقدّه:
   بنقيس طوله ونحط نفس المساحة تحت المحتوى، في أي مقاس شاشة وحجم خط */
function fitSheetBottom() {
  if (!sheetBody) return;
  const bar = sheetBody.querySelector('.savebar');
  const h = bar ? Math.round(bar.getBoundingClientRect().height) : 0;
  sheetBody.style.paddingBottom = (h ? h + 18 : 34) + 'px';
}

function closeSheet() {
  backdrop.classList.remove('open');
  sheet.classList.remove('open');
  sheetCloseTimer = setTimeout(() => {
    sheetCloseTimer = 0;
    if (!sheet.classList.contains('open')) {
      sheet.hidden = true;
      backdrop.hidden = true;
      sheetBody.innerHTML = '';
      sheetCtx = null;
      draftPhotos = [];
      draftDocs = [];
      pendingUpload = null;
      if (noteDraft) { const d = noteDraft; noteDraft = null; clearTimeout(noteTimer); Notes.save(d).catch(() => {}); }
      sheetOpen = false;
      if (S.tour != null) renderTour();
    }
  }, 260);
}

/* ---------- folders ---------- */
/* ---------- wallets ----------
   A wallet is a place money sits: cash, bank, a pocket he names himself.
   Spending folders (أكل، مواصلات) are never wallets, so they never show on a transfer. */
const isWallet = (f, entries) => {
  if (!f) return false;
  if (f.wallet === true) return true;
  if (/محفظ/.test(String(f.name || ''))) return true;
  return (entries || S.entries || []).some((e) => e.fromFolderId === f.id || e.toFolderId === f.id);
};
const walletFolders = () => S.folders.filter((f) => isWallet(f, S.entries));

async function resolveWallet(name) {
  const clean = String(name || '').trim();
  if (!clean) return null;
  const hit = S.folders.find((f) => f.name.trim() === clean);
  if (hit) {
    if (hit.wallet !== true) { hit.wallet = true; await DB.put('folders', hit); }
    return hit.id;
  }
  const f = { id: U.uid(), name: clean, wallet: true, createdAt: new Date().toISOString() };
  await DB.put('folders', f);
  S.folders.push(f);
  S.folders.sort((a, b) => a.name.localeCompare(b.name, 'ar'));
  return f.id;
}

async function resolveFolder(name) {
  const clean = String(name || '').trim();
  if (!clean) return null;
  const hit = S.folders.find((f) => f.name.trim() === clean);
  if (hit) return hit.id;
  /* «أكل» و«اكل» و«المواصلات» و«مواصلات» فولدر واحد: قبل كده كان بيتعمل فولدر
     تاني بنفس المعنى، والفولدرين بيقسموا نفس الحركات */
  const bare = (x) => Categories.norm(x).replace(/^ال/, '');
  const same = S.folders.find((f) => bare(f.name) === bare(clean));
  if (same) return same.id;
  const f = { id: U.uid(), name: clean, createdAt: new Date().toISOString() };
  /* الفئة متتحطش في الذاكرة لو مااتحفظتش: فئة ظاهرة وضايعة أسوأ من رسالة فشل */
  if (await DB.put('folders', f) === false) return null;
  S.folders.push(f);
  S.folders.sort((a, b) => a.name.localeCompare(b.name, 'ar'));
  return f.id;
}

const folderOptions = (sel) => S.folders.map((f) => `<option value="${U.esc(f.name)}"${f.id === sel ? ' selected' : ''}>${U.esc(f.name)}</option>`).join('');

/* ---------- entry form ---------- */
const fmtSize = (n) => (n >= 1048576 ? (n / 1048576).toFixed(1) + ' ميجا' : Math.max(1, Math.round(n / 1024)) + ' كيلو');
function docTiles() {
  return draftDocs.map((d) => `<div class="doctile docfile" data-doc="${U.esc(d.id)}">
      <div class="docfile-top">
        <span class="doc-ext">${/xls|csv/.test(String(d.ext || '').toLowerCase()) ? 'جدول' : /pdf|doc/.test(String(d.ext || '').toLowerCase()) ? 'ملف' : 'صورة'}</span>
        <span class="doc-name">${U.esc(d.name)}</span>
        <button class="rm" type="button" data-act="rmDoc" data-id="${U.esc(d.id)}" aria-label="شيل الملف">
          <svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg>
        </button>
        <span class="tiny">${fmtSize(d.size || 0)}</span>
        <button class="chip doc-tidy" type="button" data-act="docTidy" data-id="${U.esc(d.id)}">رتّبها</button>
      </div>
      <div class="docfile-fields" hidden>
      <label class="tiny" for="dn-${U.esc(d.id)}">اسم الفاتورة</label>
      <input class="input" id="dn-${U.esc(d.id)}" data-doc-name value="${U.esc(d.name)}">
      <div class="docfile-row">
        <div style="flex:1">
          <label class="tiny" for="df-${U.esc(d.id)}">تتحفظ في</label>
          <select class="input" id="df-${U.esc(d.id)}" data-doc-folder>
            <option value="">بدون فولدر</option>
            ${S.folders.map((f) => `<option value="${U.esc(f.id)}"${f.id === d.folderId ? ' selected' : ''}>${U.esc(f.name)}</option>`).join('')}
          </select>
        </div>
        <div style="flex:1">
          <label class="tiny" for="dd-${U.esc(d.id)}">تاريخ الفاتورة</label>
          <input class="input num" id="dd-${U.esc(d.id)}" data-doc-date type="date" value="${U.esc(d.date || U.todayISO())}">
        </div>
      </div>
      <button class="chip" type="button" data-act="docNewFolder" data-id="${U.esc(d.id)}">+ مجلد جديد</button>
      </div>
    </div>`).join('');
}

/* اللي بيكتبه في اسم الفاتورة وفولدرها وتاريخها بيتقرا قبل الحفظ */
function syncDocFields() {
  document.querySelectorAll('[data-doc]').forEach((row) => {
    const id = row.getAttribute('data-doc');
    const d = draftDocs.find((x) => x.id === id);
    if (!d) return;
    const nm = row.querySelector('[data-doc-name]');
    const fd = row.querySelector('[data-doc-folder]');
    const dt = row.querySelector('[data-doc-date]');
    if (nm) d.name = nm.value.trim() || d.name;
    if (fd) d.folderId = fd.value || null;
    if (dt) d.date = dt.value || d.date;
  });
}

function photoTiles() {
  const tiles = draftPhotos.map((id) => `<div class="phototile">
      <img data-photo="${U.esc(id)}" alt="">
      <button class="rm" type="button" data-act="rmPhoto" data-id="${U.esc(id)}" aria-label="شيل الصورة">
        <svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg>
      </button>
    </div>`).join('');
  const docs = docTiles();
  /* مفيش حاجة مرفوعة؟ مفيش مربعات فاضية: زرار «ارفع» هو اللي بيفتح الاختيارات */
  if (!tiles && !docs) return '';
  return `${tiles}${docs}
    <button class="photoadd" type="button" data-act="shoot">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8.5A1.5 1.5 0 0 1 5.5 7h2L9 5h6l1.5 2h2A1.5 1.5 0 0 1 20 8.5v9A1.5 1.5 0 0 1 18.5 19h-13A1.5 1.5 0 0 1 4 17.5v-9Z"/><circle cx="12" cy="12.6" r="3.1"/></svg>
      صوّر الفاتورة
    </button>
    <button class="photoadd" type="button" data-act="gallery">
      <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="5" width="16" height="14" rx="2"/><path d="M4 15.5 9 11l4 3.5 2.5-2L20 16"/><circle cx="9" cy="9" r="1.2"/></svg>
      من المعرض
    </button>${Native && Native.pickDocuments ? `<button class="photoadd" type="button" data-act="pickDocs">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 3.5h7l4 4V20a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V4.5a1 1 0 0 1 1-1Z"/><path d="M14 3.5V8h4"/></svg>
      ملف PDF أو إكسل
    </button>` : ''}`;
}

/* ---------- الحركات المتكررة (إيجار، نت، اشتراك) ---------- */
function recurAdd(iso, every) {
  if (every === 'week') return U.addDays(iso, 7);
  const d = new Date(iso + 'T00:00:00');
  const day = d.getDate();
  d.setDate(1);
  d.setMonth(d.getMonth() + 1);
  const last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  d.setDate(Math.min(day, last));
  return U.toISO(d);
}

function recurFirstDue(r) {
  const start = r.start || U.todayISO();
  if (r.every === 'week') return start;
  const d = new Date(start + 'T00:00:00');
  const day = Number(r.day) || d.getDate();
  const last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  d.setDate(Math.min(day, last));
  return U.toISO(d);
}

/* كل ما يفتح التطبيق: أي ميعاد عدّ ولسه متسجلش بيتسجل لوحده، مرة واحدة بس */
async function runRecurring() {
  const today = U.todayISO();
  let made = 0;
  for (const r of (S.recurring || [])) {
    if (r.active === false) continue;
    if (!r.nextDue) {
      r.nextDue = recurFirstDue(r);
      await DB.put('recurring', r);
    }
    let guard = 0;
    while (r.nextDue && r.nextDue <= today && guard++ < 24) {
      const key = r.id + ':' + r.nextDue;
      if (!S.entries.some((e) => e.recurringKey === key)) {
        const entry = {
          id: U.uid(),
          title: r.title || 'حركة متكررة',
          amount: Number(r.amount) || 0,
          date: r.nextDue,
          folderId: r.folderId || null,
          fromFolderId: null,
          toFolderId: null,
          ref: '',
          notes: '',
          photos: [],
          docs: [],
          type: r.type === 'income' ? 'income' : 'payment',
          planId: null,
          recurringId: r.id,
          recurringKey: key,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          opId: U.uid()
        };
        if (await DB.put('entries', entry) !== false) { S.entries.push(entry); made++; }
      }
      r.nextDue = recurAdd(r.nextDue, r.every);
      await DB.put('recurring', r);
    }
  }
  return made;
}

function recurringSheetHTML() {
  const list = S.recurring || [];
  const folOpts = (S.folders || []).map((f) => `<option value="${U.esc(f.id)}">${U.esc(f.name)}</option>`).join('');
  return `<div class="section-head"><h2>حركات متكررة</h2><span class="tiny">${list.length || ''}</span></div>
    ${list.length ? `<div class="card" style="padding:6px 14px"><div class="rows">${list.map((r) => `<div class="row" style="display:flex;align-items:center;gap:8px">
      <span class="row-main" style="flex:1;min-width:0">
        <span class="row-title">${U.esc(r.title || 'حركة')}</span>
        <span class="row-sub">${U.money(r.amount)} · ${r.every === 'week' ? 'كل أسبوع' : 'كل شهر'} · ${r.active === false ? 'موقوفة' : 'الجاية ' + U.fmtDate(r.nextDue || U.todayISO())}</span>
      </span>
      <button class="chip" type="button" data-act="recurToggle" data-id="${U.esc(r.id)}">${r.active === false ? 'شغّلها' : 'وقّفها'}</button>
      <button class="iconbtn" type="button" data-act="recurDel" data-id="${U.esc(r.id)}" aria-label="امسح"><svg viewBox="0 0 24 24"><path d="M5 7h14M9 7V5h6v2M8 7l1 13h6l1-13"/></svg></button>
    </div>`).join('')}</div></div>` : `<p class="hint">مفيش حركة متكررة. ضيف الإيجار أو النت مرة واحدة وهيتسجل لوحده كل شهر.</p>`}
    <form id="recurForm" class="newentry" autocomplete="off" style="margin-top:16px">
      <div class="field">
        <label for="rc-title">إيه اللي بيتكرر؟</label>
        <input class="input" id="rc-title" placeholder="مثال: إيجار الشقة">
      </div>
      <div class="field">
        <label for="rc-amount">المبلغ</label>
        <input class="input num" id="rc-amount" inputmode="decimal" placeholder="0">
      </div>
      <div class="field">
        <label for="rc-type">النوع</label>
        <select class="input" id="rc-type">
          <option value="expense">مصروف (بيخرج من المحفظة)</option>
          <option value="income">دخل (بيدخل المحفظة)</option>
        </select>
      </div>
      ${folOpts ? `<div class="field">
        <label for="rc-cat">الفولدر</label>
        <select class="input" id="rc-cat"><option value="">بدون فولدر</option>${folOpts}</select>
      </div>` : ''}
      <div class="field">
        <label for="rc-every">كل قد إيه؟</label>
        <select class="input" id="rc-every">
          <option value="month">كل شهر</option>
          <option value="week">كل أسبوع</option>
        </select>
      </div>
      <div class="field">
        <label for="rc-day">يوم الشهر</label>
        <input class="input num" id="rc-day" type="number" min="1" max="31" value="${new Date().getDate()}">
      </div>
      <div class="field">
        <label for="rc-start">يبدأ من</label>
        <input class="input num" id="rc-start" type="date" value="${U.todayISO()}">
      </div>
      <p class="hint">هيتسجل لوحده في نفس اليوم كل شهر، وتقدر توقفه أو تعدله من هنا.</p>
      <div class="savebar"><button class="btn btn-primary btn-save" type="submit">ضيف الحركة المتكررة</button></div>
    </form>`;
}

function openRecurring() {
  sheetCtx = { kind: 'recurring' };
  openSheet('حركات متكررة', recurringSheetHTML(), 'محفظتي');
}

async function saveRecurring() {
  const titleEl = document.getElementById('rc-title');
  const amountEl = document.getElementById('rc-amount');
  const typeEl = document.getElementById('rc-type');
  const catEl = document.getElementById('rc-cat');
  const everyEl = document.getElementById('rc-every');
  const dayEl = document.getElementById('rc-day');
  const startEl = document.getElementById('rc-start');
  const title = titleEl ? titleEl.value.trim() : '';
  const amount = amountEl ? Number(String(amountEl.value).replace(/,/g, '')) : NaN;
  if (!title) { toast('اكتب اسم الحركة'); if (titleEl) titleEl.focus(); return; }
  if (!(amount > 0)) { toast('اكتب المبلغ'); if (amountEl) amountEl.focus(); return; }
  const start = startEl && startEl.value ? startEl.value : U.todayISO();
  const rule = {
    id: U.uid(),
    title,
    amount,
    type: typeEl && typeEl.value === 'income' ? 'income' : 'expense',
    folderId: catEl && catEl.value ? catEl.value : null,
    every: everyEl && everyEl.value === 'week' ? 'week' : 'month',
    day: dayEl ? Number(dayEl.value) || null : null,
    start,
    active: true,
    createdAt: new Date().toISOString()
  };
  rule.nextDue = recurFirstDue(rule);
  if (await DB.put('recurring', rule) === false) { toast('الحركة ماحفظتش، جرّب تاني'); return; }
  S.recurring = (S.recurring || []).concat([rule]);
  await load();
  openRecurring();
  render();
  toast('اتضافت، وهتتسجل لوحدها');
}

let invKind = '';

function invoiceFormHTML() {
  const today = U.todayISO();
  const folderOpts = S.folders.map((f) => `<option value="${U.esc(f.id)}">${U.esc(f.name)}</option>`).join('');
  return `<form id="invForm" class="newentry" autocomplete="off">
    <div class="field">
      <div class="inv-line">
        <span class="inv-label">الملف <span class="tiny">(اختياري)</span></span>
        <button class="chip" type="button" data-act="proofMenu">${draftDocs.length ? 'زوّد' : 'ارفع'}</button>
      </div>
      <div class="photogrid" id="photoGrid">${photoTiles()}</div>
      <div class="proofpick" id="proofPick" hidden>
        <button class="btn btn-sm" type="button" data-act="shoot">صوّر الفاتورة</button>
        <button class="btn btn-sm" type="button" data-act="gallery">من المعرض</button>
        ${Native && Native.pickDocuments ? '<button class="btn btn-sm" type="button" data-act="pickDocs">ملف من الموبايل</button>' : ''}
      </div>
      <p class="hint">تقدر تحفظها من غير ملف كمان.</p>
    </div>
    <div class="field">
      <label for="iv-name">اسم الفاتورة <span style="font-weight:400;color:var(--ink-3)">(اختياري)</span></label>
      <input class="input" id="iv-name" placeholder="مثال: فاتورة الكهرباء" value="">
      <p class="hint">لو سيبته فاضي، بتتسمى بتاريخها لوحدها.</p>
    </div>
    <div class="field">
      <label for="iv-folder">تتحفظ في</label>
      <select class="input" id="iv-folder"><option value="">بدون فولدر</option>${folderOpts}</select>
      <button class="chip" type="button" data-act="invNewFolder" style="margin-top:8px">+ مجلد جديد</button>
    </div>
    <div class="field">
      <label for="iv-date">التاريخ</label>
      <input class="input num" id="iv-date" type="date" value="${today}">
    </div>
    <div class="field">
      <label>داخلة المحفظة ولا خارجة؟ <span style="font-weight:400;color:var(--ink-3)">(اختياري)</span></label>
      <div class="chiprow" id="iv-kind">
        <button class="chip on" type="button" data-act="invKind" data-id="">فاتورة بس</button>
        <button class="chip" type="button" data-act="invKind" data-id="out">خارجة من المحفظة</button>
        <button class="chip" type="button" data-act="invKind" data-id="in">داخلة المحفظة</button>
      </div>
      <div id="iv-amountWrap" hidden style="margin-top:10px">
        <label for="iv-amount">المبلغ</label>
        <input class="input num" id="iv-amount" inputmode="decimal" placeholder="0">
      </div>
      <p class="hint" id="iv-hint">بتتحفظ في الملفات ومتتحسبش في أي إجمالي.</p>
    </div>
    <div class="savebar"><button class="btn btn-primary btn-save" type="submit">احفظ الفاتورة</button></div>
  </form>`;
}

function openInvoiceForm() {
  draftDocs = [];
  invKind = '';
  sheetCtx = { kind: 'invoice' };
  openSheet('فاتورة جديدة', invoiceFormHTML(), 'فواتيري');
}

async function saveInvoice() {
  const nameEl = document.getElementById('iv-name');
  const folderEl = document.getElementById('iv-folder');
  const dateEl = document.getElementById('iv-date');
  const amountEl = document.getElementById('iv-amount');
  const date = dateEl && dateEl.value ? dateEl.value : U.todayISO();
  const typed = nameEl ? nameEl.value.trim() : '';
  const folderId = folderEl && folderEl.value ? folderEl.value : null;
  const first = draftDocs[0] || null;
  const ext = first ? (first.ext || '') : '';
  const name = typed || (first && first.name ? first.name : U.fmtDate(date));
  const doc = { id: first ? first.id : U.uid(), name, ext, size: first ? first.size : 0, folderId, date };
  if (invKind === '') {
    if (await DB.put('files', doc) === false) { toast('الفاتورة ماحفظتش، جرّب تاني'); return; }
    S.files = [doc].concat(S.files || []);
    closeSheet();
    render();
    toast('اتحفظت في فواتيري');
    return;
  }
  const amount = amountEl ? Number(String(amountEl.value).replace(/,/g, '')) : NaN;
  if (!(amount > 0)) {
    toast('اكتب مبلغ الفاتورة');
    if (amountEl) amountEl.focus();
    return;
  }
  const entry = {
    id: U.uid(),
    title: name,
    amount,
    date,
    folderId,
    fromFolderId: null,
    toFolderId: null,
    ref: '',
    notes: '',
    photos: [],
    docs: [doc],
    type: invKind === 'in' ? 'income' : 'payment',
    planId: null,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    opId: U.uid()
  };
  if (await DB.put('entries', entry) === false) { toast('الحركة ماحفظتش، جرّب تاني'); return; }
  S.entries.push(entry);
  closeSheet();
  render();
  toast(invKind === 'in' ? 'اتحفظت، ودخلت المحفظة' : 'اتحفظت، وخرجت من المحفظة');
}

function fileSheetHTML(entry, doc) {
  const when = doc.date || (entry && entry.date) || U.todayISO();
  const linked = entry
    ? `<p class="hint">الملف ده مربوط بحركة: ${U.esc((entry.title || U.fmtDate(entry.date || '')) + ' · ' + U.money(entry.amount))}. أي تعديل هنا بيبان عليها.</p>`
      : `<p class="hint">فاتورة بس، مش مربوطة بحركة، ومش محسوبة في أي إجمالي.</p>`;
  const openBtn = entry
    ? `<button class="btn btn-quiet btn-block" type="button" data-act="openLinkedEntry" data-id="${U.esc(entry.id)}">افتح الحركة المرتبطة</button>`
    : '';
  return `<form id="fileForm" class="newentry" autocomplete="off">
    <div class="field">
      <label for="fd-name">اسم الملف</label>
      <input class="input" id="fd-name" value="${U.esc(doc.name || '')}">
    </div>
    <div class="field">
      <label for="fd-folder">يتحفظ في</label>
      <select class="input" id="fd-folder"><option value="">بدون فولدر</option>${S.folders.map((f) => `<option value="${U.esc(f.id)}"${f.id === doc.folderId ? ' selected' : ''}>${U.esc(f.name)}</option>`).join('')}</select>
    </div>
    <div class="field">
      <label for="fd-date">تاريخ الفاتورة</label>
      <input class="input num" id="fd-date" type="date" value="${U.esc(when)}">
    </div>
    ${linked}
    ${openBtn}
    <div class="savebar">
      <button class="btn btn-primary btn-save" type="submit">احفظ الملف</button>
    </div>
  </form>`;
}

function openFileSheet(id) {
  const parts = String(id).split('|');
  if (parts[0] === 'f') {
    const file = (S.files || []).filter((x) => x.id === parts[1])[0];
    if (!file) { toast('الملف مش موجود'); return; }
    sheetCtx = { kind: 'file', fileId: file.id };
    openSheet('الملف', fileSheetHTML(null, file), 'فواتيري');
    return;
  }
  const entry = S.entries.filter((e) => e.id === parts[0])[0];
  const doc = entry ? (entry.docs || []).filter((d) => d.id === parts[1])[0] : null;
  if (!entry || !doc) { toast('الملف مش موجود'); return; }
  sheetCtx = { kind: 'file', entryId: entry.id, docId: doc.id };
  openSheet('الملف', fileSheetHTML(entry, doc), 'فواتيري');
}

async function saveFile(form) {
  const ctx = sheetCtx || {};
  if (ctx.fileId) {
    const file = (S.files || []).filter((x) => x.id === ctx.fileId)[0];
    if (!file) return;
    const nm2 = document.getElementById('fd-name');
    const fd2 = document.getElementById('fd-folder');
    const dt2 = document.getElementById('fd-date');
    const upd = {
      ...file,
      name: nm2 && nm2.value.trim() ? nm2.value.trim() : file.name,
      folderId: fd2 ? (fd2.value || null) : file.folderId,
      date: dt2 && dt2.value ? dt2.value : file.date,
    };
    await DB.put('files', upd);
    S.files = (S.files || []).map((x) => (x.id === upd.id ? upd : x));
    closeSheet();
    render();
    toast('اتحفط الملف');
    return;
  }
  const entry = S.entries.filter((e) => e.id === ctx.entryId)[0];
  if (!entry) return;
  const doc = (entry.docs || []).filter((d) => d.id === ctx.docId)[0];
  if (!doc) return;
  const nm = document.getElementById('fd-name');
  const fd = document.getElementById('fd-folder');
  const dt = document.getElementById('fd-date');
  const name = nm && nm.value.trim() ? nm.value.trim() : doc.name;
  const folderId = fd ? (fd.value || null) : doc.folderId;
  const date = dt && dt.value ? dt.value : doc.date;
  entry.docs = (entry.docs || []).map((d) => (d.id === doc.id ? { ...d, name, folderId, date } : d));
  await DB.put('entries', entry);
  S.entries = S.entries.map((e) => (e.id === entry.id ? entry : e));
  closeSheet();
  render();
  toast('اتحفط الملف، والحركة اتغيرت معاه');
}

function entryFormHTML(pre, entry) {
  const today = U.todayISO();
  const d = entry ? entry.date : (pre.date || today);
  const title = entry ? entry.title : (pre.title || '');
  const amount = entry && entry.amount != null ? entry.amount : (pre.amount != null ? pre.amount : '');
  const type = entry ? (Reports.kindOf(entry) === 'income' ? 'income' : 'expense')
    : (pre.type || 'expense');
  /* the folder became the category: his own folders are categories too, so nothing is lost */
  const catOf = (folderId) => {
    if (!folderId) return '';
    const f = V.folderOf(S, folderId);
    if (!f) return '';
    const hit = Categories.LIST.filter((c) => Categories.norm(c.name) === Categories.norm(f.name))[0];
    return hit ? hit.id : 'folder:' + f.id;
  };
  const currentCat = catOf(entry ? entry.folderId : (pre.folderId || null)) || (pre.lockCat ? (pre.catId || 'installment') : '');
  /* his own folders show up as categories, but only in the grid that fits them */
  const extraFolders = type !== 'expense' ? [] : S.folders.filter((f) => !Categories.LIST.some((c) => Categories.norm(c.name) === Categories.norm(f.name)));
  /* every category of this kind stays on screen. Turning a section off hides the
     section, never a category: a category he cannot see is a record he cannot make. */
  const cats = Categories.forKind(type);
  const catTile = (id, name, icon) => `<button class="cattile${currentCat === id ? ' on' : ''}" type="button" data-act="pickCat" data-id="${U.esc(id)}">
      <span class="cat-ico">${V.catIcon(icon)}</span>
      <span class="cat-name">${U.esc(name)}</span>
    </button>`;
  const typeBtn = (id, label, sub) => `<button class="typebtn${type === id ? ' on' : ''}" type="button" data-act="pickType" data-id="${id}">${U.esc(label)}<span class="typebtn-sub">${U.esc(sub)}</span></button>`;
  const fromName = entry && entry.fromFolderId ? ((V.folderOf(S, entry.fromFolderId) || {}).name || '') : (pre.fromName || '');
  const toName = entry && entry.toFolderId ? ((V.folderOf(S, entry.toFolderId) || {}).name || '') : (pre.toName || '');
  return `<form id="entryForm" class="newentry" autocomplete="off">
    ${entry ? '' : `<div class="saybox">
      <label class="say-label" for="sayText">اكتبها بكلامك</label>
      <div class="say-line">
        <input class="input" id="sayText" type="text" placeholder="دفعت 100 جنيه أكل" autocomplete="off">
        <button class="btn btn-primary btn-sm" type="button" data-act="sayParse">افهمها</button>
      </div>
      <p class="hint">اكتب المبلغ والفئة في جملة واحدة، والتاريخ لو مش النهاردة. مش هيتسجل حاجة غير لما تدوس حفظ.</p>
    </div>`}
    ${pre.say ? `<p class="sayline" style="margin:0 0 12px">فهمتها كده: ${U.esc(pre.say)}. عدّل أي حاجة، وبعدين احفظ.</p>` : ''}
    <div class="typerow">
      ${typeBtn('expense', 'مصروف', 'بيخرج من المحفظة')}
      ${typeBtn('income', 'دخل', 'بيدخل المحفظة')}
    </div>

    <div class="amountbox">
      <label class="amount-label" for="f-amount">المبلغ</label>
      <div class="amount-line">
        <input class="amount-input num" id="f-amount" name="amount" type="text" inputmode="decimal" autocomplete="off" placeholder="0" value="${amount === '' ? '' : U.esc(amount)}">
        <span class="amount-cur">ج.م</span>
      </div>
      ${pre.owed ? `<button class="chip owed-chip" type="button" data-act="fillOwed" data-id="${U.esc(pre.owed)}">المبلغ المستحق ${U.money(pre.owed)}</button>` : ''}
    </div>

    <div class="field">
      <label>${type === 'income' ? 'مصدر الدخل' : 'الفئة'}</label>
      ${pre.lockCat ? `<input type="hidden" name="category" value="${U.esc(currentCat)}">
      <div class="catgrid locked">${(() => {
        const hit = Categories.byId(currentCat);
        const nm = hit ? hit.name : (pre.folderName || 'قسط');
        const ic = (hit && hit.icon) || 'card';
        return `<span class="cattile on"><span class="cat-ico">${V.catIcon(ic)}</span><span class="cat-name">${U.esc(nm)}</span></span>`;
      })()}</div>
      <p class="hint">${pre.catId === 'sales' ? 'الفئة «مبيعات» محسوبة من الفاتورة، مش محتاج تختار.' : 'الفئة والمحفظة محسوبين على القسط ده، مش محتاج تختارهم تاني.'}</p>`
      : `${cats.length + extraFolders.length > 8 ? `<input class="search" id="catQ" type="search" placeholder="دوّر على فئة" autocomplete="off" style="margin-bottom:8px">` : ''}
      <div class="catgrid compact" id="catAll">
        ${cats.map((c) => catTile(c.id, c.name, c.icon)).join('')}
        ${extraFolders.map((f) => catTile('folder:' + f.id, f.name, 'folder')).join('')}
        ${type === 'income' ? '' : catTile('', 'بدون فئة', 'dots')}
      </div>
      <button class="chip cats-more" type="button" data-act="toggleAllCats">كل الفئات (${cats.length + extraFolders.length + (type === 'income' ? 0 : 1)})</button>`}
    </div>

    <div class="field">
      <label for="f-title">الاسم <span style="font-weight:400;color:var(--ink-3)">(اختياري)</span></label>
      <input class="input" id="f-title" name="title" placeholder="مثال: فاتورة الكهرباء" value="${U.esc(title)}">
      <p class="hint">لو سيبته فاضي، السجل هيتسمى بتاريخه لوحده.</p>
    </div>

    <button class="details-toggle" type="button" data-act="toggleDetails" aria-expanded="false">تفاصيل إضافية (التاريخ، رقم الإيصال، ملاحظات)</button>
    <div class="details-body" id="detailsBody" hidden>
      <div class="field">
        <label for="f-date">التاريخ</label>
        <input class="input num" id="f-date" name="date" type="date" value="${U.esc(d)}">
        <div class="quickdates">
          <button class="chip" type="button" data-act="dateQuick" data-id="0">النهاردة</button>
          <button class="chip" type="button" data-act="dateQuick" data-id="-1">امبارح</button>
          <button class="chip" type="button" data-act="dateQuick" data-id="-2">قبل يومين</button>
        </div>
      </div>

      <div class="field">
        <label for="f-ref">رقم المرجع أو الإيصال <span style="font-weight:400;color:var(--ink-3)">(اختياري)</span></label>
        <input class="input" id="f-ref" name="ref" placeholder="رقم العملية أو كود الإيصال" value="${U.esc(entry ? entry.ref || '' : '')}">
      </div>
      <div class="field">
        <label for="f-notes">ملاحظات <span style="font-weight:400;color:var(--ink-3)">(اختياري)</span></label>
        <textarea class="input" id="f-notes" name="notes" placeholder="أي تفصيلة تحب تفتكرها بعدين">${U.esc(entry ? entry.notes || '' : '')}</textarea>
      </div>
    </div>

    <button class="details-toggle" type="button" data-act="invToggle" aria-expanded="false">فاتورة؟ (اختياري)</button>
    <div class="field" id="invBox" hidden>
      <div class="inv-line">
        <span class="inv-label">فاتورة؟ <span class="tiny">(اختياري)</span></span>
        <button class="chip" type="button" data-act="proofMenu">${draftDocs.length ? 'زوّد' : 'ارفع'}</button>
      </div>
      ${hintBox('invoice', invoiceHintFor(type))}

      <div class="photogrid" id="photoGrid">${photoTiles()}</div>
      ${hintBox('proof')}

      <div class="proofpick" id="proofPick" hidden>
        <button class="btn btn-sm" type="button" data-act="shoot">صوّر الفاتورة</button>
        <button class="btn btn-sm" type="button" data-act="gallery">من المعرض</button>
        ${Native && Native.pickDocuments ? '<button class="btn btn-sm" type="button" data-act="pickDocs">ملف من الموبايل</button>' : ''}
      </div>
    </div>

    <datalist id="folderList">${folderOptions(null)}</datalist>
    <datalist id="walletList">${walletFolders().map((f) => `<option value="${U.esc(f.name)}"></option>`).join('')}</datalist>
    <input type="hidden" name="type" value="${U.esc(type)}">
    <input type="hidden" name="category" value="${U.esc(currentCat)}">

    <div class="savebar">
      <button class="btn btn-primary btn-save" type="submit">${entry ? 'احفظ التعديل' : 'حفظ الحركة'}</button>
    </div>
  </form>`;
}

function openEntryForm(pre = {}, entry = null) {
  /* payCount بييجي من «بتدفع كام قسط؟» وبيتنقل مع الفورم، وإلا كان بيرجع ١ دايمًا */
  sheetCtx = { kind: 'entry', pre, entry, opId: U.uid(), payCount: pre && pre.payCount != null ? pre.payCount : null };
  draftPhotos = entry ? (entry.photos || []).slice() : [];
  draftDocs = entry ? (entry.docs || []).map((d) => ({ ...d })) : [];
  openSheet(entry ? 'تعديل الحركة' : (pre.planId ? 'تسجيل القسط' : 'حركة جديدة'), entryFormHTML(pre, entry), 'محفظتي');
  setTimeout(() => {
    const t = $('#f-amount');
    if (t && !entry && !pre.amount) t.focus();
  }, 320);
}

/* ---------- الجملة اللي بيكتبها ---------- */
/* كل حاجة هنا بتحوّل جملة لشكل الشيت العادي، ومفيش أي كتابة على الموبايل قبل ما يدوس حفظ.
   لو الجملة فيها أكتر من مبلغ، بيتعرض ملخص بكل الحركات وبزرار واحد بس بعد ما يتأكد. */
let sayCtx = null;

const sayMoney = (it) => U.money(it.amount);
const sayRow = (it, dateLabel) => `<div class="row" style="display:flex;align-items:center;gap:8px">
    <span class="row-main" style="flex:1;min-width:0">
      <span class="row-title">${U.esc(it.catName || it.unknownWord || 'بدون فئة')}</span>
      <span class="row-sub">${U.esc(dateLabel || 'النهاردة')}${it.kind === 'income' ? ' · دخل' : ''}</span>
    </span>
    <span class="row-amount num">${sayMoney(it)}</span>
  </div>`;

async function openParsedOne(it, res) {
  const folderId = it.catName ? await resolveFolder(it.catName) : (it.folderId || null);
  openEntryForm({
    amount: it.amount,
    date: res.date,
    title: it.catName || it.unknownWord || '',
    folderId,
    type: it.kind === 'income' ? 'income' : 'expense',
    say: Parse.line(it, res.dateLabel)
  });
}

function openSayConfirm(res) {
  openSheet('تمام كده؟', `<p class="hint" style="margin-top:0">فهمت ${res.items.length} حركات من الجملة. راجعهم، ومفيش حاجة بتتسجل غير لما تدوس «سجّل الكل».</p>
    <div class="rows">${res.items.map((it) => sayRow(it, res.dateLabel)).join('')}</div>
    <p class="hint">الجملة: «${U.esc(res.text)}»</p>
    <button class="btn btn-primary btn-block" type="button" data-act="saySaveAll" style="margin-top:12px">سجّل الكل (${res.items.length})</button>
    <button class="btn btn-ghost btn-block" type="button" data-act="sayBack" style="margin-top:8px">رجّع اكتب تاني</button>`, 'محفظتي');
}

function openSayUnknown(res) {
  const word = (res.unknown || [])[0] || '';
  const missCount = res.items.filter((x) => !x.catId).length;
  const rows = res.items.map((it) => sayRow(it, res.dateLabel)).join('');
  if (!word) {
    openSheet('فئة غير مضافة', `<p class="hint" style="margin-top:0">مش لاقي فئة في الجملة. تحب تكمّل من غير فئة، ولا تكتبها تاني؟</p>
      <div class="rows">${rows}</div>
      <button class="btn btn-primary btn-block" type="button" data-act="saySkipCat" style="margin-top:12px">كمّل من غير فئة</button>
      <button class="btn btn-ghost btn-block" type="button" data-act="sayBack" style="margin-top:8px">رجّع اكتب تاني</button>`, 'محفظتي');
    return;
  }
  openSheet('فئة غير مضافة', `<p class="hint" style="margin-top:0">فئة غير مضافة، تحب أنشئ فئة «${U.esc(word)}»؟</p>
    <div class="rows">${rows}</div>
    ${missCount > 1 ? `<p class="hint">الحركات اللي من غير فئة هتاخد الفئة دي كلها.</p>` : ''}
    <button class="btn btn-primary btn-block" type="button" data-act="sayCreateCat" style="margin-top:12px">أنشئ فئة «${U.esc(word)}» وكمّل</button>
    <button class="btn btn-quiet btn-block" type="button" data-act="saySkipCat" style="margin-top:8px">كمّل من غير فئة</button>
    <button class="btn btn-ghost btn-block" type="button" data-act="sayBack" style="margin-top:8px">سيبها، هكتبها بنفسي</button>`, 'محفظتي');
}

/* فولدر موجود بنفس الاسم بعد التنظيف، لو فيه */
function folderByBare(name) {
  const bare = (x) => Categories.norm(x).replace(/^ال/, '');
  const n = bare(name);
  if (!n) return null;
  return S.folders.filter((f) => bare(f.name) === n)[0] || null;
}

async function sayParse() {
  const inp = $('#sayText');
  const res = Parse.parse(inp ? inp.value : '');
  if (!res.ok) { toast(res.reason); return; }
  /* الكلمة اللي مش في القاموس لو هي فولدر عنده خلاص، بنستخدمه ومش بنسأله
     يعمل فئة هو عنده أصلًا */
  res.items.forEach((it) => {
    if (it.catId || !it.unknownWord) return;
    const f = folderByBare(it.unknownWord);
    if (!f) return;
    it.catId = 'folder:' + f.id;
    it.catName = f.name;
    it.folderId = f.id;
    it.unknownWord = '';
  });
  res.missing = res.items.some((it) => !it.catId);
  res.unknown = res.items.map((it) => it.unknownWord).filter(Boolean).slice(0, 3);
  sayCtx = res;
  if (res.items.some((it) => !it.catId)) { openSayUnknown(res); return; }
  if (res.items.length > 1) { openSayConfirm(res); return; }
  await openParsedOne(res.items[0], res);
}

async function sayCreateCat() {
  const res = sayCtx;
  if (!res) return;
  const word = (res.unknown || [])[0] || '';
  if (!word) { toast('مش عارف اسم الفئة من الجملة. اكتبها بنفسك'); return; }
  /* الفئة بتتعمل من كلمة هو كتبها بنفسه، بالحروف اللي شافها. لو الكلمة مش موجودة
     في الجملة (شيت قديم اتفتح بعد ما الجملة اتغيرت) مفيش فئة بتتعمل */
  const typed = Parse.words(res.text || '').filter((w) => Categories.norm(w) === Categories.norm(word));
  if (!typed.length) { toast('الكلمة دي مش في الجملة. اكتب الجملة تاني'); return; }
  res.unknown = [typed[0]];
  /* سؤال واحد للجملة كلها: الفئة الجديدة بتتحط على كل حركة من غير فئة */
  const name = typed[0];
  const folderId = await resolveFolder(name);
  if (!folderId) { toast('مقدرتش أعمل الفئة، جرّب تاني'); return; }
  res.items.forEach((it) => {
    if (it.catId) return;
    it.catId = 'folder:' + folderId;
    it.catName = name;
    it.folderId = folderId;
  });
  await finishSayOne(res, name);
}

/* حركة واحدة فهمها كاملة: بتتسجل على طول. لو المبلغ ناقص، ساعتها بس بنفتح التفاصيل
   عشان هو اللي يكتبه — مش عشان الفئة تضيع. */
async function finishSayOne(res, catName) {
  if (!res) return;
  if (res.items.length > 1) { openSayConfirm(res); return; }
  const one = res.items[0];
  if (!one || !one.amount) { await openParsedOne(one || {}, res); return; }
  const ok = await saveSayOne(one, res);
  sayCtx = null;
  closeSheet();
  if (!ok) { toast('الحركة ماحفظتش. جرّب تاني'); return; }
  await load();
  render();
  toast(catName ? 'اتسجلت على فئة «' + catName + '»' : 'اتسجلت الحركة');
}

async function saySkipCat() {
  const res = sayCtx;
  if (!res) return;
  await finishSayOne(res, '');
}

/* حركة واحدة من الجملة: نفس الشكل ونفس القواعد في كل المسارات */
async function saveSayOne(it, res) {
  const folderId = it.folderId || (it.catName ? await resolveFolder(it.catName) : null);
  const entry = {
      id: U.uid(),
      title: it.catName || it.unknownWord || U.fmtDate(res.date),
      amount: it.amount,
      date: res.date,
      folderId,
      fromFolderId: null,
      toFolderId: null,
      ref: '',
      notes: 'اتسجلت من جملة: ' + res.text,
      photos: [],
      docs: [],
      type: it.kind === 'income' ? 'income' : 'payment',
      planId: null,
      invoiceId: null,
      src: 'wallet',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      opId: U.uid()
  };
  return (await DB.put('entries', entry)) !== false;
}

async function saySaveAll() {
  const res = sayCtx;
  if (!res) return;
  let n = 0;
  for (const it of res.items) {
    if (await saveSayOne(it, res)) n += 1;
  }
  const total = res.items.length;
  sayCtx = null;
  closeSheet();
  await load();
  render();
  toast(n === total ? (total === 1 ? 'اتسجلت الحركة' : 'اتسجلت ' + total + ' حركات') : 'اتسجل ' + n + ' من ' + total + '، والباقي ماحفظش. جرّب تاني');
}

let savingEntry = false;
let shareSel = new Set();
let shareMode = 'expenses';
let shareSending = false;   /* مشاركة واحدة في المرة */
let shareRange = 'month';

/* things a browser tab cannot do: say so in words, never fail silently */
const NEED_APP = 'دي بتحتاج تطبيق الموبايل';
const needApp = () => toast(NEED_APP);
const hasNative = (fn) => !!Native && (typeof fn !== 'string' || typeof Native[fn] === 'function');

async function saveEntry(form) {
  if (savingEntry) return;                 /* the same press can never land twice */
  savingEntry = true;
  const submit = form.querySelector('button[type="submit"]');
  if (submit) { submit.disabled = true; submit.dataset.label = submit.textContent; submit.textContent = 'بيسجل…'; }
  try {
    syncDocFields();
    const fd = new FormData(form);
    const date = (fd.get('date') || '').toString() || U.todayISO();
    const titleRaw = (fd.get('title') || '').toString().trim();
    /* الأرقام اللي بتتكتب عربي (٥٠٠) أو فارسي لازم تتحول قبل الحساب، وإلا Number بترجع NaN
       والسجل بيتكتب بمبلغ فاضي */
    const amountTyped = U.digits((fd.get('amount') || '').toString()).replace(/[,\s]/g, '').replace('٫', '.').trim();
    const amount = amountTyped === '' ? null : Number(amountTyped);
    if (amountTyped !== '' && !isFinite(amount)) { toast('المبلغ اللي كتبته مش رقم. اكتبه أرقام بس، مثال: 250'); return; }
    if (amountTyped !== '' && amount <= 0) { toast('المبلغ لازم يكون أكبر من صفر'); return; }
    const ctx = sheetCtx || {};
    const typeIn = (fd.get('type') || 'expense').toString();
    const catId = (fd.get('category') || '').toString();
    let folderId = null, fromFolderId = null, toFolderId = null, catName = '';
    if (catId) {
      if (catId.indexOf('folder:') === 0) {
        folderId = catId.slice(7);
        catName = (V.folderOf(S, folderId) || {}).name || '';
      } else {
        const c = Categories.byId(catId);
        catName = c ? c.name : '';
        folderId = await resolveFolder(catName);
      }
    }
    const title = titleRaw || catName || U.fmtDate(date);
    const base = ctx.entry || {};
    /* رقم صورة ملفها مش موجود مايتحفظش مع السجل: قبل كده السجل كان بيتسجل برقم
       صورة مالهاش ملف، والرسالة تقول اتسجلت */
    const goodPhotos = [];
    let ghostPhotos = 0;
    for (const pid of draftPhotos.slice()) {
      let ok = false;
      try { ok = !!(await Photos.toBase64(pid)); } catch (e) { ok = false; }
      if (ok) goodPhotos.push(pid); else ghostPhotos++;
    }
    const entry = {
      id: base.id || U.uid(),
      title,
      amount: isNaN(amount) ? null : amount,
      date,
      folderId,
      fromFolderId: null,
      toFolderId: null,
      ref: (fd.get('ref') || '').toString().trim(),
      notes: (fd.get('notes') || '').toString().trim(),
      photos: goodPhotos,
      docs: draftDocs.map((d) => ({ ...d, folderId: d.folderId || folderId || null, date: d.date || date })),
      type: base.type && base.id ? base.type : (typeIn === 'income' ? 'income' : (ctx.pre && ctx.pre.planId ? 'installment' : 'payment')),
      planId: typeIn === 'expense' ? (base.planId || (ctx.pre && ctx.pre.planId) || null) : null,
      invoiceId: base.invoiceId || (typeIn === 'income' && ctx.pre && ctx.pre.invoiceId) || null,
      createdAt: base.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      opId: base.opId || (ctx.pre && ctx.pre.opId) || U.uid()
    };
    /* من فين اتسجل: حركة محفظة ولا فاتورة/قسط. فواتيري بيستخدم العلامة دي
       عشان مايعرضش حركات المحفظة لما عالم المحفظة يبقى مقفول */
    if (!entry.src) {
      const bare = !entry.docs.length && !entry.photos.length && !entry.planId && !entry.invoiceId;
      entry.src = (ctx.pre && ctx.pre.src) || (bare ? 'wallet' : null);
    }
    if (!base.id && S.entries.some((x) => x.opId && x.opId === entry.opId)) return;
    /* الدفع على قسط: الفلوس بتتحسب على أقدم قسط مفتوح، والجزء الباقي بيفضل مفتوح ومتأخر.
       بنرفض بس لو المبلغ أكبر من اللي عليه، أو لو العدد اللي اختاره المبلغ مش مغطيه. */
    let payAmt = null;
    let payCountMax = null;
    if (!base.id && entry.planId) {
      const plan = S.plans.find((x) => x.id === entry.planId);
      const amt = entry.amount == null ? null : Number(entry.amount);
      const chosenRaw = ctx.payCount != null ? ctx.payCount : (ctx.pre ? ctx.pre.payCount : null);
      const chosen = chosenRaw == null || chosenRaw === '' ? null : Number(chosenRaw);
      const nWord = (n) => (n === 1 ? 'قسط واحد' : (n === 2 ? 'قسطين' : n + ' أقساط'));
      if (chosen != null && (!isFinite(chosen) || Math.round(chosen) !== chosen || chosen < 1)) {
        toast('عدد الأقساط لازم يكون رقم صحيح أكبر من صفر');
        return;
      }
      if (!plan) {
        payCountMax = chosen == null ? 1 : chosen;
      } else if (amt == null || !(amt > 0)) {
        toast('اكتب المبلغ. القسط ' + U.money(plan.amount));
        return;
      } else {
        const owed = Plans.totalLeft(plan);
        if (amt > owed + 0.005) {
          toast('المبلغ أكبر من اللي عليه. عليه ' + U.money(owed) + ' بس');
          return;
        }
        if (chosen != null && chosen >= 2) {
          let need = 0, k = 0;
          for (const d of Plans.unpaid(plan)) { if (k >= chosen) break; need += Math.max(0, Plans.dueLeft(plan, d)); k++; }
          if (amt + 0.005 < Math.round(need * 100) / 100) {
            toast(nWord(chosen) + ' محتاجين ' + U.money(Math.round(need * 100) / 100) + '، واللي كتبته ' + U.money(amt));
            return;
          }
          payCountMax = chosen;
        }
        payAmt = amt;
      }
    }
    closeSheet();
    const okEntry = await DB.put('entries', entry);
    if (okEntry === false) { toast('مقدرتش أحفظ الدفعة، مجاش حاجة. جرّب تاني'); await load(); render(); return; }
    if (!base.id && entry.invoiceId) {
      const iv = (S.invoices || []).find((x) => x.id === entry.invoiceId);
      if (iv) { const nv = Object.assign({}, iv, { walletEntryId: entry.id }); if (await DB.put('invoices', nv) !== false) S.invoices = S.invoices.map((x) => (x.id === nv.id ? nv : x)); }
    }
    if (!base.id && entry.planId) {
      const plan = S.plans.find((x) => x.id === entry.planId);
      if (plan) {
        const before = JSON.parse(JSON.stringify(plan));
        let paidPlan = null;
        try {
          paidPlan = payAmt != null
            ? Plans.apply(plan, payAmt, entry.id, U.todayISO(), payCountMax).plan
            : Plans.pay(plan, payCountMax || 1, entry.id);
        } catch (e) { paidPlan = null; }
        const okPlan = paidPlan ? await DB.put('plans', paidPlan) : false;
        if (okPlan === false) {
          /* the payment and the plan move together or not at all */
          await DB.del('entries', entry.id);
          await DB.put('plans', before);
          toast('مقدرتش أسجل الدفعة، مجاش حاجة. جرّب تاني');
          await load(); render(); return;
        }
        /* غرامة التأخير بتتسجل مصروف لما القسط يتقفل فعلًا، مرة واحدة لكل قسط */
        try {
          const closed = (paidPlan.dues || []).filter((d) => d.status === 'paid' && (before.dues || []).some((o) => o.id === d.id && o.status !== 'paid'));
          for (const d of closed) {
            const fee = Plans.lateFeeOf(before, (before.dues || []).find((o) => o.id === d.id), U.todayISO());
            if (!(fee > 0)) continue;
            if ((S.entries || []).some((x) => x.feeOfPlan === plan.id && x.feeDue === d.id)) continue;
            await DB.put('entries', {
              id: U.uid(), title: 'غرامة تأخير · ' + plan.title, amount: fee, date: U.todayISO(),
              folderId: plan.folderId || null, fromFolderId: null, toFolderId: null, ref: '', notes: 'غرامة القسط ' + (d.n || '') + ' اتسجلت لما اتدفع',
              photos: [], docs: [], type: 'payment', planId: null, feeOfPlan: plan.id, feeDue: d.id,
              createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(), opId: U.uid()
            });
          }
        } catch (e) { /* الغرامة مش بتوقّف الدفعة */ }
      }
    }
    /* تعديل دفعة مربوطة بقسط: القسط بيتحسب من جديد من الحركات، زي المسح بالظبط */
    if (base.id) {
      const ids = new Set([base.planId, entry.planId].filter(Boolean));
      for (const pid of ids) {
        const pl = S.plans.find((x) => x.id === pid);
        if (!pl) continue;
        const list = (S.entries || []).filter((x) => x.id !== entry.id && x.planId === pid);
        if (entry.planId === pid) list.push(entry);
        const nx = Plans.recompute(pl, list);
        if (nx.active === false && Plans.unpaid(nx).length) nx.active = true;
        if (await DB.put('plans', nx) === false) toast('الدفعة اتعدلت، بس القسط لسه زي ما هو. جرّب تاني');
      }
    }
    await load();
    render();
    toast((base.id ? 'اتحفظ التعديل' : 'اتسجلت الدفعة') + (ghostPhotos ? ` · ${ghostPhotos} صورة مش موجودة اتشالت` : ''));
  } finally {
    savingEntry = false;
    if (submit) { submit.disabled = false; submit.textContent = submit.dataset.label || 'حفظ الحركة'; }
  }
}

/* ---------- printing one record ---------- */
function entryPrintable(e, folderName) {
  const rows = [
    ['النوع', Categories.kindLabel(Reports.kindOf(e))],
    ['الفئة', folderName || 'بدون فئة'],
    ['التاريخ', U.fmtDate(e.date)],
    e.ref ? ['رقم المرجع', e.ref] : null,
    e.notes ? ['ملاحظات', e.notes] : null
  ].filter(Boolean).map(function (r) { return '<tr><th>' + U.esc(r[0]) + '</th><td>' + U.esc(r[1]) + '</td></tr>'; }).join('');
  return '<!doctype html><html dir="rtl" lang="ar"><head><meta charset="utf-8">'
    + '<style>body{font-family:sans-serif;padding:24px;color:#111}h1{font-size:22px;margin:0 0 4px}'
    + '.amount{font-size:30px;font-weight:800;margin:10px 0 18px}'
    + 'table{width:100%;border-collapse:collapse;font-size:14px}'
    + 'th{text-align:start;width:35%;color:#555;font-weight:600;padding:6px 0}td{padding:6px 0}'
    + '.brand{font-size:12px;color:#777;margin-top:22px}</style></head><body>'
    + '<h1>' + U.esc(e.title || 'حركة') + '</h1>'
    + '<div class="amount">' + U.money(e.amount) + '</div>'
    + '<table>' + rows + '</table>'
    + '<div class="brand">Ingobia — ' + U.esc(U.fmtDate(U.todayISO())) + '</div></body></html>';
}

/* ---------- entry detail ---------- */
/* ---------- فاتورة ببنود ---------- */
let invDraft = null;

function shopInfo() {
  const sh = S.shop || {};
  return { name: sh.name || '', phone: sh.phone || '', address: sh.address || '' };
}

function nextInvoiceNo() {
  const nums = (S.invoices || []).map((i) => Number(i.no) || 0);
  return (nums.length ? Math.max.apply(null, nums) : 0) + 1;
}

function invLineTotal(it) {
  return Math.round((Number(it.qty) || 0) * (Number(it.price) || 0) * 100) / 100;
}

function invDraftTotals() {
  const d = invDraft || { items: [], discount: 0 };
  const sub = (d.items || []).reduce((n, it) => n + invLineTotal(it), 0);
  const disc = Number(d.discount) || 0;
  return { sub: Math.round(sub * 100) / 100, disc: Math.round(disc * 100) / 100, total: Math.round((sub - disc) * 100) / 100 };
}

function invItemsHTML() {
  const items = (invDraft && invDraft.items) || [];
  return items.map((it, i) => `<div class="inv-item" data-i="${i}" style="display:flex;gap:6px;align-items:flex-end;margin-bottom:8px">
      <div class="field" style="margin:0;flex:1.6">
        ${i === 0 ? '<label>الصنف</label>' : ''}
        <input class="input" data-inv="name" data-pick="item" data-i="${i}" list="invItemList" value="${U.esc(it.name || '')}" placeholder="اسم الصنف">
      </div>
      <div class="field" style="margin:0;flex:0.7">
        ${i === 0 ? '<label>الكمية</label>' : ''}
        <input class="input num" data-inv="qty" data-i="${i}" inputmode="decimal" value="${U.esc(it.qty == null ? '' : it.qty)}" placeholder="1">
      </div>
      <div class="field" style="margin:0;flex:0.9">
        ${i === 0 ? '<label>السعر</label>' : ''}
        <input class="input num" data-inv="price" data-i="${i}" inputmode="decimal" value="${U.esc(it.price == null ? '' : it.price)}" placeholder="0">
      </div>
      <div class="field" style="margin:0;flex:0.9">
        ${i === 0 ? '<label>الإجمالي</label>' : ''}
        <div class="num" style="padding:10px 0;font-weight:600" id="inv-line-${i}">${U.moneyNum(invLineTotal(it))}</div>
      </div>
      <button class="iconbtn" type="button" data-act="invDelItem" data-id="${i}" aria-label="امسح البند">${V.icon.trash}</button>
    </div>`).join('');
}

function invTotalsHTML() {
  const t = invDraftTotals();
  return `<div class="card" style="padding:12px 14px;margin-top:10px">
      <div style="display:flex;justify-content:space-between"><span class="tiny">المجموع</span><span class="num" id="inv-sub">${U.money(t.sub)}</span></div>
      <div style="display:flex;justify-content:space-between;margin-top:6px"><span class="tiny">الخصم</span><span class="num" id="inv-disc">${U.money(t.disc)}</span></div>
      <div style="display:flex;justify-content:space-between;margin-top:8px;font-weight:700"><span>الإجمالي</span><span class="num" id="inv-total">${U.money(t.total)}</span></div>
    </div>`;
}

function invoiceDocFormHTML(inv) {
  const sh = shopInfo();
  const no = inv ? inv.no : nextInvoiceNo();
  return `<form id="invDocForm" autocomplete="off">
    <div class="field-row">
      <div class="field" style="margin-top:0">
        <label for="id-no">رقم الفاتورة</label>
        <input class="input num" id="id-no" value="${U.esc(no)}" readonly>
      </div>
      <div class="field" style="margin-top:0">
        <label for="id-date">التاريخ</label>
        <input class="input num" id="id-date" name="date" type="date" value="${U.esc(inv ? inv.date : U.todayISO())}">
      </div>
    </div>
    <div class="field-row">
      <div class="field" style="margin-top:0">
        <label for="id-cust">اسم العميل <span style="font-weight:400;color:var(--ink-3)">(اختياري)</span></label>
        <input class="input" id="id-cust" name="customer" list="invCustList" value="${U.esc(inv ? inv.customer || '' : '')}" placeholder="اسم العميل">
      </div>
      <div class="field" style="margin-top:0">
        <label for="id-phone">تليفونه <span style="font-weight:400;color:var(--ink-3)">(اختياري)</span></label>
        <input class="input num" id="id-phone" name="phone" type="tel" inputmode="tel" value="${U.esc(inv ? inv.phone || '' : '')}" placeholder="01xxxxxxxxx">
      </div>
    </div>
    <datalist id="invCustList">${(Company.state.customers || []).map((c) => `<option value="${U.esc(c.name)}">${U.esc(c.phone || '')}</option>`).join('')}</datalist>
    <datalist id="invItemList">${(Stock.state.items || []).map((it) => `<option value="${U.esc(it.name)}">${U.esc(String(it.price == null ? '' : it.price))}</option>`).join('')}</datalist>
    <div class="section-head" style="margin-top:6px"><h2>البنود</h2><button class="linkbtn" type="button" data-act="invAddItem">ضيف بند</button></div>
    <div id="invItems">${invItemsHTML()}</div>
    ${((Company.state.customers || []).length || (Stock.state.items || []).length) ? hintBox('invPick') : ''}
    <div class="field">
      <label for="id-disc">خصم <span style="font-weight:400;color:var(--ink-3)">(اختياري)</span></label>
      <input class="input num" id="id-disc" name="discount" inputmode="decimal" value="${U.esc(inv && inv.discount ? inv.discount : '')}" placeholder="0">
    </div>
    <div id="invTotals">${invTotalsHTML()}</div>
    <div class="field">
      <label for="id-pay">الدفع</label>
      <select class="select" id="id-pay" name="payment">
        <option value="cash"${!inv || inv.payment !== 'credit' ? ' selected' : ''}>نقدي</option>
        <option value="credit"${inv && inv.payment === 'credit' ? ' selected' : ''}>آجل (لسه ماتحصّلش)</option>
      </select>
    </div>
    <div class="field">
      <label for="id-folder">الفولدر <span style="font-weight:400;color:var(--ink-3)">(اختياري)</span></label>
      <input class="input" id="id-folder" name="folder" list="invFolderList" value="${U.esc(inv && inv.folderId ? ((S.folders.filter((f) => f.id === inv.folderId)[0] || {}).name || '') : '')}" placeholder="اسم فولدر موجود أو فولدر جديد">
      <datalist id="invFolderList">${(S.folders || []).map((f) => `<option value="${U.esc(f.name)}"></option>`).join('')}</datalist>
    </div>
    <div class="field">
      <label for="id-wallet">الفلوس</label>
      <select class="select" id="id-wallet" name="wallet">
        <option value=""${invWalletDir(inv) === '' ? ' selected' : ''}>فاتورة بس — مش محسوبة</option>
        <option value="in"${invWalletDir(inv) === 'in' ? ' selected' : ''}>داخلة للمحفظة</option>
        <option value="out"${invWalletDir(inv) === 'out' ? ' selected' : ''}>خارجة من المحفظة</option>
      </select>
      ${inv && inv.payment === 'credit' ? '<p class="hint" style="margin-top:6px">الآجلة مش بتتحسب دلوقتي. لما تدوس «اتحصّلت» بيتسجل المبلغ في المحفظة على الاتجاه اللي اخترته هنا.</p>' : ''}
      ${hintBox('invWallet')}
    </div>
    <div class="field">
      <label for="id-note">ملاحظة <span style="font-weight:400;color:var(--ink-3)">(اختياري)</span></label>
      <input class="input" id="id-note" name="note" value="${U.esc(inv ? inv.note || '' : '')}" placeholder="مثال: البضاعة مستردة خلال 14 يوم">
    </div>
    <div class="field">
      <label>بيانات المحل</label>
      <input class="input" id="sh-name" value="${U.esc(sh.name)}" placeholder="اسم المحل">
      <input class="input" id="sh-phone" style="margin-top:6px" value="${U.esc(sh.phone)}" placeholder="تليفون المحل">
      <input class="input" id="sh-address" style="margin-top:6px" value="${U.esc(sh.address)}" placeholder="العنوان">
      <p class="hint" style="margin-top:6px">بتتحفظ مرة واحدة، وبتظهر على كل فاتورة.</p>
    </div>
    <div class="formfoot">
      <button class="btn btn-primary" type="submit">${inv ? 'احفظ' : 'احفظ الفاتورة'}</button>
      <button class="btn btn-ghost" type="button" data-act="closeSheet">إلغاء</button>
    </div>
    ${inv ? `<button class="btn btn-danger btn-block" type="button" data-act="delInvoice" data-id="${U.esc(inv.id)}" style="margin-top:10px">${V.icon.trash} امسح الفاتورة</button>` : ''}
  </form>`;
}

function openInvoiceDoc(inv) {
  invDraft = {
    id: inv ? inv.id : null,
    no: inv ? inv.no : nextInvoiceNo(),
    items: inv && inv.items && inv.items.length ? inv.items.map((x) => Object.assign({}, x)) : [{ name: '', qty: 1, price: '' }],
    discount: inv ? Number(inv.discount) || 0 : 0
  };
  sheetCtx = { kind: 'invoiceDoc', inv: inv || null };
  openSheet(inv ? 'فاتورة رقم ' + inv.no : 'فاتورة جديدة', invoiceDocFormHTML(inv || null), 'فواتيري');
}

function refreshInvoiceTotals() {
  const box = document.getElementById('invItems');
  if (box) box.innerHTML = invItemsHTML();
  const t = document.getElementById('invTotals');
  if (t) t.innerHTML = invTotalsHTML();
}

async function saveInvoiceDoc(form) {
  const fd = new FormData(form);
  const items = (invDraft.items || [])
    .map((it) => ({ name: String(it.name || '').trim(), qty: Number(it.qty) || 0, price: Number(it.price) || 0 }))
    .filter((it) => it.name || it.qty || it.price);
  if (!items.length) { toast('ضيف بند واحد على الأقل'); return; }
  if (items.some((it) => !it.name)) { toast('كل بند لازم يكون له اسم'); return; }
  const t = invDraftTotals();
  if (t.total < 0) { toast('الخصم أكبر من المجموع'); return; }
  const shop = {
    name: (document.getElementById('sh-name') || {}).value || '',
    phone: (document.getElementById('sh-phone') || {}).value || '',
    address: (document.getElementById('sh-address') || {}).value || ''
  };
  S.shop = shop;
  await DB.put('meta', { k: 'shop', v: shop });
  const ctx = sheetCtx || {};
  const base = ctx.inv || {};
  const prev = base.id ? (S.invoices || []).filter((x) => x.id === base.id)[0] : null;
  /* الفولدر بيتعمل لو مش موجود، والفاتورة بتبقى جواه زي أي ملف */
  const folderName = (fd.get('folder') || '').toString().trim();
  const folderId = folderName ? await resolveFolder(folderName) : null;
  const walletRaw = (fd.get('wallet') || '').toString();
  const dir = walletRaw === 'in' || walletRaw === 'out' ? walletRaw : '';
  const inv = {
    id: base.id || U.uid(),
    no: base.id ? base.no : nextInvoiceNo(),
    date: (fd.get('date') || '').toString() || U.todayISO(),
    customer: (fd.get('customer') || '').toString().trim(),
    phone: (fd.get('phone') || '').toString().trim(),
    items,
    discount: t.disc,
    sub: t.sub,
    total: t.total,
    note: (fd.get('note') || '').toString().trim(),
    payment: (fd.get('payment') || '').toString() === 'credit' ? 'credit' : 'cash',
    folderId,
    walletDir: dir || null,
    collectedAt: base.collectedAt || null,
    walletEntryId: base.walletEntryId || null,
    createdAt: base.createdAt || new Date().toISOString()
  };
  if (await DB.put('invoices', inv) === false) { toast('الفاتورة ماحفظتش، جرّب تاني'); return; }
  S.invoices = (S.invoices || []).filter((x) => x.id !== inv.id).concat([inv]);

  /* الفلوس: النقدية بتتسجل مع الفاتورة على طول، والآجلة بتستنى «اتحصّلت» */
  const linked = invoiceEntryOf(inv);
  const cash = inv.payment === 'cash';
  if (dir && !linked && cash) {
    if (!(await invoiceEntryWrite(inv, dir))) {
      /* الحركة ماتكتبتش: الفاتورة ترجع زي ما كانت، مفيش نص حاجة */
      if (prev) { await DB.put('invoices', prev); S.invoices = S.invoices.map((x) => (x.id === prev.id ? prev : x)); }
      else { await DB.del('invoices', inv.id); S.invoices = S.invoices.filter((x) => x.id !== inv.id); }
      toast('الفاتورة ماحفظتش مع الحركة، فمفيش حاجة اتسجلت. جرّب تاني');
      return;
    }
  } else if (dir && linked && cash) {
    if (!(await invoiceEntrySync(inv, linked, dir))) { toast('الفاتورة اتحفظت، والحركة ماتعدلتش. جرّب تاني'); closeSheet(); render(); return; }
  } else if (!dir && linked) {
    if (!(await invoiceEntryDrop(inv, linked))) { toast('الفاتورة اتحفظت، والحركة ماتشالتش. جرّب تاني'); closeSheet(); render(); return; }
  }
  closeSheet();
  render();
  toast(base.id ? 'اتحفظت' : (dir && cash ? 'الفاتورة اتحفظت واتسجلت في المحفظة' : 'الفاتورة اتحفظت'));
}

/* ---------- الفلوس اللي جوه الفاتورة ----------
   الفاتورة ليها حركة واحدة بس في المحفظة، ومربوطة بيها بمعرّفها. أي تعديل في
   الفاتورة (المبلغ، التاريخ، الاسم، الفولدر) بيبان في الحركة، وأي اتجاه
   (داخلة/خارجة) بيتخزن على الفاتورة نفسها. */
function invWalletDir(inv) {
  if (!inv) return '';
  if (inv.walletDir === 'in' || inv.walletDir === 'out') return inv.walletDir;
  if (inv.walletEntryId) {
    const e = (S.entries || []).filter((x) => x.id === inv.walletEntryId)[0];
    if (e) return e.type === 'income' ? 'in' : 'out';
  }
  return '';
}

function invoiceEntryOf(inv) {
  if (!inv || !inv.walletEntryId) return null;
  return (S.entries || []).filter((e) => e.id === inv.walletEntryId)[0] || null;
}

function invoiceEntryFields(inv, dir, prev) {
  const base = prev || {};
  return {
    id: base.id || U.uid(),
    title: 'فاتورة رقم ' + inv.no + (inv.customer ? ' · ' + inv.customer : ''),
    amount: invNet(inv) || Number(inv.total) || 0,
    date: inv.date || U.todayISO(),
    folderId: inv.folderId || base.folderId || null,
    fromFolderId: null,
    toFolderId: null,
    ref: '',
    notes: '',
    photos: [],
    docs: [],
    type: dir === 'in' ? 'income' : 'payment',
    planId: null,
    invoiceId: inv.id,
    createdAt: base.createdAt || new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    opId: base.opId || U.uid()
  };
}

async function invoiceEntryWrite(inv, dir) {
  const ent = invoiceEntryFields(inv, dir, null);
  if (await DB.put('entries', ent) === false) return false;
  S.entries = (S.entries || []).filter((e) => e.id !== ent.id).concat([ent]);
  const nx = Object.assign({}, inv, { walletEntryId: ent.id, walletDir: dir });
  if (await DB.put('invoices', nx) === false) {
    await DB.del('entries', ent.id);
    S.entries = S.entries.filter((e) => e.id !== ent.id);
    return false;
  }
  S.invoices = (S.invoices || []).map((x) => (x.id === nx.id ? nx : x));
  return true;
}

async function invoiceEntrySync(inv, ent, dir) {
  const nx = invoiceEntryFields(inv, dir, ent);
  if (await DB.put('entries', nx) === false) return false;
  S.entries = (S.entries || []).map((e) => (e.id === nx.id ? nx : e));
  const iv = Object.assign({}, inv, { walletDir: dir });
  await DB.put('invoices', iv);
  S.invoices = (S.invoices || []).map((x) => (x.id === iv.id ? iv : x));
  return true;
}

async function invoiceEntryDrop(inv, ent) {
  if (await DB.del('entries', ent.id) === false) return false;
  S.entries = (S.entries || []).filter((e) => e.id !== ent.id);
  const iv = Object.assign({}, inv, { walletEntryId: null, walletDir: null });
  await DB.put('invoices', iv);
  S.invoices = (S.invoices || []).map((x) => (x.id === iv.id ? iv : x));
  return true;
}

function invoicePrintable(inv) {
  const sh = shopInfo();
  const rows = (inv.items || []).map((it, i) => `<tr>
      <td>${i + 1}</td>
      <td>${U.esc(it.name)}</td>
      <td>${U.esc(it.qty)}</td>
      <td>${U.moneyNum(it.price)}</td>
      <td>${U.moneyNum(Math.round((Number(it.qty) || 0) * (Number(it.price) || 0) * 100) / 100)}</td>
    </tr>`).join('');
  return `<!doctype html><html dir="rtl" lang="ar"><head><meta charset="utf-8">
    <style>
      body{font-family:sans-serif;padding:18px;color:#111}
      h1{font-size:20px;margin:0 0 4px}
      .muted{color:#555;font-size:12px}
      table{width:100%;border-collapse:collapse;margin-top:14px;font-size:13px}
      th,td{border:1px solid #999;padding:6px;text-align:right}
      th{background:#eee}
      .tot{margin-top:12px;font-size:14px}
      .tot b{font-size:16px}
    </style></head><body>
    <h1>${U.esc(sh.name || 'فاتورة')}</h1>
    <div class="muted">${U.esc(sh.phone || '')}${sh.address ? ' · ' + U.esc(sh.address) : ''}</div>
    <hr>
    <div>فاتورة رقم <b>${U.esc(inv.no)}</b> · ${U.esc(U.fmtDate(inv.date))}</div>
    ${inv.customer ? `<div>العميل: ${U.esc(inv.customer)}${inv.phone ? ' · ' + U.esc(inv.phone) : ''}</div>` : ''}
    <table><tr><th>#</th><th>الصنف</th><th>الكمية</th><th>السعر</th><th>الإجمالي</th></tr>${rows}</table>
    <div class="tot">المجموع: ${U.moneyNum(inv.sub || 0)} ج.م<br>
      ${inv.discount ? 'الخصم: ' + U.moneyNum(inv.discount) + ' ج.م<br>' : ''}
      <b>الإجمالي: ${U.moneyNum(inv.total || 0)} ج.م</b>
      ${invReturned(inv) ? '<br>مرتجع: ' + U.moneyNum(invReturned(inv)) + ' ج.م<br><b>الصافي: ' + U.moneyNum(invNet(inv)) + ' ج.م</b>' : ''}</div>
    ${inv.note ? `<p class="muted">${U.esc(inv.note)}</p>` : ''}
    </body></html>`;
}

function invoiceSheetHTML(inv) {
  const rows = (inv.items || []).map((it, i) => `<div class="row" style="display:flex;gap:8px;align-items:center">
      <span class="row-main" style="flex:1;min-width:0">
        <span class="row-title">${U.esc(it.name)}</span>
        <span class="row-sub">${U.esc(it.qty)} × ${U.money(it.price)}</span>
      </span>
      <span class="row-amount num">${U.money(Math.round((Number(it.qty) || 0) * (Number(it.price) || 0) * 100) / 100)}</span>
    </div>`).join('');
  return `<div class="card" style="padding:14px 16px">
      <div class="tiny">فاتورة رقم ${U.esc(inv.no)} · ${U.esc(U.fmtDate(inv.date))}${inv.folderId ? ' · ' + U.esc((S.folders.filter((f) => f.id === inv.folderId)[0] || {}).name || '') : ''}</div>
      ${inv.customer ? `<div style="margin-top:6px">العميل: <b>${U.esc(inv.customer)}</b>${inv.phone ? ' · ' + U.esc(inv.phone) : ''}</div>` : ''}
      <div class="rows" style="margin-top:10px">${rows}</div>
      <div style="display:flex;justify-content:space-between;margin-top:10px" class="tiny"><span>المجموع</span><span class="num">${U.money(inv.sub || 0)}</span></div>
      ${inv.discount ? `<div style="display:flex;justify-content:space-between" class="tiny"><span>الخصم</span><span class="num">${U.money(inv.discount)}</span></div>` : ''}
      <div style="display:flex;justify-content:space-between;margin-top:6px;font-weight:700"><span>الإجمالي</span><span class="num">${U.money(inv.total || 0)}</span></div>
    </div>
    ${invReturnsHTML(inv)}
    ${invoiceMoneyHTML(inv)}
    <div class="actiongrid" style="margin-top:12px">
      <button class="btn btn-sm btn-primary" style="grid-column:1/-1" type="button" data-act="printInvoice" data-id="${U.esc(inv.id)}">${V.icon.down || ''} طباعة أو حفظ PDF</button>
      <button class="btn btn-sm" type="button" data-act="editInvoice" data-id="${U.esc(inv.id)}">تعديل</button>
      <button class="btn btn-sm" type="button" data-act="invReturn" data-id="${U.esc(inv.id)}">مرتجع</button>
    </div>
    <p class="hint">من شاشة الطباعة تقدر تحفظها PDF أو تطبعها أو تبعتها واتساب.</p>`;
}

/* الفلوس بتاعة الفاتورة: آجل لحد ما تتحصّل، وبعدها زرار صريح للمحفظة (مش بيتسجل لوحده) */
/* مرتجع فاتورة (إشعار دائن): بيتحسب من البنود، ومابيلمسش المحفظة غير بزرار صريح */
function invReturned(inv) { return Math.round((inv.returns || []).reduce((n, r) => n + (Number(r.total) || 0), 0) * 100) / 100; }
function invNet(inv) { return Math.round(((Number(inv.total) || 0) - invReturned(inv)) * 100) / 100; }
function invRetQty(inv, idx) { return (inv.returns || []).reduce((n, r) => n + ((r.items || []).filter((x) => x.idx === idx)[0] || { qty: 0 }).qty, 0); }
function invReturnsHTML(inv) {
  const rs = inv.returns || [];
  if (!rs.length) return '';
  const walletOn = Profile.has('daily');
  return `<div class="card" style="padding:12px 16px;margin-top:10px">
    <div style="font-weight:600">مرتجع</div>
    ${rs.map((r) => `<div class="row" style="display:flex;gap:8px;align-items:center;padding:8px 0">
      <span class="row-main" style="flex:1;min-width:0"><span class="row-title">${U.esc(U.fmtDate(r.date))}</span>
        <span class="row-sub">${(r.items || []).map((x) => U.esc(x.name) + ' × ' + U.esc(x.qty)).join('، ')}</span></span>
      <span class="row-amount num">−${U.money(r.total)}</span></div>
      ${walletOn && inv.walletEntryId && !r.walletEntryId ? `<button class="btn btn-sm btn-block" type="button" data-act="invReturnWallet" data-id="${U.esc(inv.id)}" data-rid="${U.esc(r.id)}">سجّل المرتجع كمصروف في المحفظة</button>` : ''}
      ${r.walletEntryId ? '<p class="tiny">اتسجل في المحفظة.</p>' : ''}`).join('')}
    <div style="display:flex;justify-content:space-between;margin-top:8px;font-weight:700"><span>الصافي بعد المرتجع</span><span class="num">${U.money(invNet(inv))}</span></div>
  </div>`;
}
function invReturnFormHTML(inv) {
  const rows = (inv.items || []).map((it, i) => {
    const left = Math.max(0, (Number(it.qty) || 0) - invRetQty(inv, i));
    return `<div class="field-row" style="align-items:center">
      <div style="flex:1"><div class="row-title">${U.esc(it.name)}</div><div class="tiny">اتباع ${U.esc(it.qty)} · متاح يرجع ${left}</div></div>
      <input class="input num ret-qty" data-idx="${i}" type="number" inputmode="decimal" min="0" max="${left}" step="any" placeholder="0" ${left ? '' : 'disabled'} style="width:90px">
    </div>`;
  }).join('');
  return `<p class="hint" style="margin-top:0">اكتب الكمية اللي رجعت من كل بند. المبلغ بيتحسب بسعر الفاتورة${inv.discount ? ' والخصم متوزع' : ''}.</p>
    <div id="invReturnBox" data-id="${U.esc(inv.id)}">${rows}</div>
    <div class="formfoot"><button class="btn btn-primary" type="button" data-act="invReturnGo" data-id="${U.esc(inv.id)}">سجّل المرتجع</button>
    <button class="btn btn-ghost" type="button" data-act="closeSheet">إلغاء</button></div>`;
}

function invoiceMoneyHTML(inv) {
  const walletOn = Profile.has('daily');
  const credit = inv.payment === 'credit' && !inv.collectedAt;
  let html = '';
  if (credit) {
    html += `<div class="notice notice-info" style="margin-top:12px"><div>آجل: ${U.money(inv.total || 0)} لسه ماتحصّلتش.</div></div>
      <button class="btn btn-sm btn-block" type="button" data-act="invCollected" data-id="${U.esc(inv.id)}" style="margin-top:8px">اتحصّلت</button>`;
  } else if (inv.walletEntryId && (S.entries || []).some((e) => e.id === inv.walletEntryId)) {
    if (walletOn) html += `<p class="tiny" style="margin-top:12px">اتسجلت في المحفظة.</p>`;
  } else {
    /* فاتورة بس: مكتوب عليها بالنص إنها مش محسوبة، عشان محدش يفتكر إنه صرفها ونسي */
    html += `<div class="notice notice-info" style="margin-top:12px"><div>فاتورة بس — مش محسوبة في المحفظة ولا في مصاريف الشهر.</div></div>`;
    if (walletOn) {
      if (inv.collectedAt) html += `<div class="notice notice-warn" style="margin-top:8px">${V.icon.alert || ''}<div>الفاتورة اتحصّلت ولسه ماتسجلتش في المحفظة.</div></div>`;
      html += `<button class="btn btn-sm btn-block" type="button" data-act="invToWallet" data-id="${U.esc(inv.id)}" style="margin-top:${inv.collectedAt ? '8px' : '12px'}">سجّل الفلوس في المحفظة</button>`;
    }
  }
  return html;
}

function openInvoiceView(id) {
  const inv = (S.invoices || []).filter((x) => x.id === id)[0];
  if (!inv) return;
  sheetCtx = { kind: 'invoiceView', inv };
  openSheet('فاتورة رقم ' + inv.no, invoiceSheetHTML(inv), 'فواتيري');
}

/* ---------- مواعيد قسط الشركة ---------- */
function companyPlanDuesHTML(p) {
  const today = U.todayISO();
  const left = Company.leftTotal(p);
  const paid = Company.paidTotal(p);
  const c = Company.customer(p.customerId);
  const rows = Company.duesOf(p).map((d, i) => {
    const rest = Company.dueLeft(d);
    const isPaid = d.status === 'paid' || rest <= 0.005;
    const late = !isPaid && d.due < today;
    const pill = isPaid ? 'pill-teal' : late ? 'pill-red' : 'pill-amber';
    const word = isPaid ? 'مدفوع' : late ? 'متأخر' : 'فاضل';
    const bits = [];
    if (Number(d.paid) > 0.005 && !isPaid) bits.push(`دفع ${U.money(d.paid)} · فاضل ${U.money(rest)}`);
    if (Number(d.fine) > 0.005) bits.push(`غرامة ${U.money(d.fine)}`);
    return `<div class="row" style="display:flex;align-items:center;gap:8px">
      <span class="row-main" style="flex:1;min-width:0">
        <span class="row-title">القسط ${d.n || i + 1}</span>
        <span class="row-sub">${U.fmtDate(d.due)}${bits.length ? ' · ' + bits.join(' · ') : ''}</span>
      </span>
      <span class="pill ${pill}">${word}</span>
      <span class="row-amount num">${U.money(d.amount)}</span>
    </div>`;
  }).join('');
  return `<div class="card" style="padding:14px 16px;margin-bottom:10px">
      ${c ? `<div class="tiny" style="margin-bottom:8px">العميل: <b>${U.esc(c.name)}</b>${c.phone ? ' · ' + U.esc(c.phone) : ''}</div>` : ''}
      <div style="display:flex;justify-content:space-between;gap:10px">
        <div><div class="tiny">فاضل عليه</div><div class="num" style="font-size:20px;font-weight:700">${U.money(left)}</div></div>
        <div style="text-align:left"><div class="tiny">دفع لحد دلوقتي</div><div class="num" style="font-size:20px;font-weight:700">${U.money(paid)}</div></div>
      </div>
      ${p.downPayment ? `<div class="tiny" style="margin-top:8px">منها مقدم ${U.money(p.downPayment)}</div>` : ''}
    </div>
    <div class="section-head"><h2>كل المواعيد</h2><span class="tiny">${Company.duesOf(p).length}</span></div>
    <div class="card" style="padding:4px 16px"><div class="rows">${rows || '<p class="hint" style="padding:12px 0">مفيش مواعيد.</p>'}</div></div>
    <p class="hint">الميعاد اللي فات ولسه متدفعش بيتحسب متأخر، والفاضل منه هو اللي بيتحسب مش المبلغ كامل.</p>`;
}

/* ---------- كشف حساب العميل جوه التطبيق ---------- */
function companyStatementHTML(p) {
  const st = Company.statement(p);
  const word = { paid: 'مدفوع', late: 'متأخر', due: 'فاضل' };
  const pill = { paid: 'pill-teal', late: 'pill-red', due: 'pill-amber' };
  const rows = st.rows.map((r) => `<div class="row">
      <span class="row-main"><span class="row-title">قسط ${r.n} · ${U.money(r.amount)}${r.fine ? ' + غرامة ' + U.moneyNum(r.fine) : ''}</span><span class="row-sub">${U.fmtDate(r.due)}${r.paid ? ' · دفع ' + U.moneyNum(r.paid) : ''}${r.left > 0.005 ? ' · فاضل ' + U.moneyNum(r.left) : ''}</span></span>
      <span class="pill ${pill[r.status]}">${word[r.status]}</span>
    </div>`).join('');
  return `<div class="card" style="padding:14px 16px;margin-bottom:10px">
      <div class="tiny">العميل</div>
      <div style="font-weight:700;font-size:17px">${U.esc(st.customer.name)}</div>
      ${st.customer.phone ? `<div class="tiny">${U.esc(st.customer.phone)}</div>` : ''}
      <div class="tiny" style="margin-top:8px">تاريخ الكشف ${U.fmtDate(st.at)}</div>
    </div>
    <div class="factlist" style="margin-bottom:10px">
      <div class="fact"><span class="k">إجمالي القسط</span><span class="v num">${U.money(st.total)}</span></div>
      ${st.down ? `<div class="fact"><span class="k">المقدم</span><span class="v num">${U.money(st.down)}</span></div>` : ''}
      <div class="fact"><span class="k">المدفوع</span><span class="v num">${U.money(st.paid)}</span></div>
      <div class="fact"><span class="k">الغرامات</span><span class="v num">${U.money(st.fines)}</span></div>
      <div class="fact"><span class="k">الفاضل</span><span class="v num">${U.money(st.left)}</span></div>
    </div>
    ${Math.abs(st.gap) > 0.005 ? `<div class="notice notice-warn" style="margin-bottom:10px">${V.icon.alert || ''}<div>فيه ${U.money(Math.abs(st.gap))} مش متطابقة بين المبلغ الكلي والأقساط. اضغط «تعديل» على القسط واحفظه عشان يتظبط.</div></div>` : ''}
    <div class="section-head"><h2>الأقساط</h2><span class="tiny">${st.rows.length}</span></div>
    <div class="card" style="padding:4px 16px"><div class="rows">${rows || '<p class="hint" style="padding:12px 0">مفيش أقساط.</p>'}</div></div>
    <div class="actiongrid" style="margin-top:12px">
      <button class="btn btn-sm btn-primary" type="button" data-act="companyPrintStatement" data-id="${U.esc(p.id)}">طباعة أو حفظ PDF</button>
      ${Company.waNumber(st.customer.phone) ? `<button class="btn btn-sm" type="button" data-act="companyWaStatement" data-id="${U.esc(p.id)}">ابعتها واتساب</button>` : ''}
    </div>
    <p class="hint">الكشف بيطلع من بيانات الأقساط نفسها. لو حبيت تبعته للعميل على واتساب، الرسالة بتتكتب لوحدها.</p>`;
}

function openCompanyStatement(id) {
  const p = Company.plan(id);
  if (!p) return;
  sheetCtx = { kind: 'companyStatement', planId: id };
  openSheet('كشف حساب', companyStatementHTML(p), 'الشركة');
}

/* ---------- تقرير التحصيل الشهري ---------- */
function companyCollectHTML(key) {
  const r = Company.collections(key);
  const months = Company.collectionMonths();
  const rows = r.list.map((x) => `<div class="fact"><span class="k">${U.esc(x.name)}${x.count ? ' · ' + x.count + (x.count === 1 ? ' قسط' : ' أقساط') : ''}</span><span class="v num">${U.money(x.total)}</span></div>`).join('');
  return `<div class="summary">
      <div class="eyebrow">تحصيل ${U.fmtMonth(r.month + '-01')}</div>
      <div class="summary-net"><b>${U.moneyNum(r.total)}</b><span>ج.م اتحصلوا الشهر ده</span></div>
      <div class="summary-grid">
        <div class="sum-cell"><span>عدد الأقساط</span><b>${r.dues}</b></div>
        <div class="sum-cell"><span>غرامات</span><b>${U.moneyNum(r.fines)}</b></div>
      </div>
      ${r.down ? `<p class="tiny" style="margin-top:8px">منها مقدمات ${U.money(r.down)}</p>` : ''}
    </div>
    <div class="section-head" style="margin-top:16px"><h2>مين دفع</h2><span class="tiny">${r.list.length}</span></div>
    <div class="factlist">${rows || '<p class="hint">مفيش تحصيل في الشهر ده.</p>'}</div>
    ${months.length > 1 ? `<div class="chiprow" style="margin-top:14px">${months.slice(0, 6).map((m) => `<button class="chip${m === r.month ? ' on' : ''}" type="button" data-act="companyCollectMonth" data-id="${U.esc(m)}">${U.esc(U.fmtMonth(m + '-01'))}</button>`).join('')}</div>` : ''}
    <p class="hint">التقرير بيتحسب لوحده من الدفعات اللي بتسجلها، مفيش حاجة تظبطها.</p>`;
}

function openCompanyCollect(key) {
  sheetCtx = { kind: 'companyCollect', key: key || U.todayISO().slice(0, 7) };
  openSheet('تحصيل الشهر', companyCollectHTML(key || U.todayISO().slice(0, 7)), 'الشركة');
}

function openCompanyPlanDues(id) {
  const p = Company.plan(id);
  if (!p) return;
  sheetCtx = { kind: 'companyPlanDues', planId: id };
  openSheet('مواعيد القسط', companyPlanDuesHTML(p), 'الشركة');
}

/* ---------- معاينة الملفات جوه التطبيق ---------- */
function b64ToBytes(b64) {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

/* صفحة فاضية = كل بكسلاتها لون واحد فاتح. بنعدّ عيّنة كل 16 بكسل عشان تبقى سريعة */
function canvasIsBlank(ctx2, cv) {
  try {
    const d = ctx2.getImageData(0, 0, cv.width, cv.height).data;
    for (let i = 0; i < d.length; i += 4 * 16) {
      if (d[i] < 245 || d[i + 1] < 245 || d[i + 2] < 245) return false;
    }
    return true;
  } catch (e) {
    return false;
  }
}

async function renderPdf(bytes) {
  const wrap = document.getElementById('pdfwrap');
  if (!wrap) return;
  if (!window.pdfjsLib) { wrap.innerHTML = '<p class="hint">المعاينة مش متاحة في النسخة دي. افتح الملف من برّه.</p>'; return; }
  try {
    pdfjsLib.GlobalWorkerOptions.workerSrc = './vendor/pdfjs/pdf.worker.min.js';
    /* الخرائط والخطوط الاحتياطية جوه التطبيق: من غيرها العربي في الـPDF بيطلع حروفه متقطعة */
    const doc = await pdfjsLib.getDocument({
      data: bytes,
      cMapUrl: './vendor/pdfjs/cmaps/',
      cMapPacked: true,
      standardFontDataUrl: './vendor/pdfjs/standard_fonts/',
      /* الخطوط اللي جوه الملف نفسه، مش خطوط النظام: خطوط النظام بتلخبط ترتيب حروف العربي */
      useSystemFonts: false
    }).promise;
    wrap.innerHTML = '';
    const total = Math.min(doc.numPages, 20);
    const dpr = window.devicePixelRatio || 1;
    let shown = 0;
    for (let n = 1; n <= total; n++) {
      const page = await doc.getPage(n);
      const base = page.getViewport({ scale: 1 });
      const width = Math.min(window.innerWidth - 44, 900);
      const vp = page.getViewport({ scale: (width / base.width) * dpr });
      const cv = document.createElement('canvas');
      cv.width = Math.round(vp.width);
      cv.height = Math.round(vp.height);
      const ctx2 = cv.getContext('2d');
      /* الكانفس لازم يكون LTR: التطبيق RTL، وكان بيقلب ترتيب الكلام العربي جوه الـPDF */
      ctx2.direction = 'ltr';
      ctx2.fillStyle = '#fff';
      ctx2.fillRect(0, 0, cv.width, cv.height);
      await page.render({ canvasContext: ctx2, viewport: vp }).promise;
      /* الصفحة البيضاء بتتشال من العرض: كتير من الملفات فيها صفحة فاضية في الأول */
      if (canvasIsBlank(ctx2, cv)) continue;
      cv.className = 'pdfpage';
      cv.style.width = '100%';
      cv.style.direction = 'ltr';
      wrap.appendChild(cv);
      shown++;
    }
    if (!shown) {
      wrap.innerHTML = '<p class="hint">الملف فاضي — مفيش أي صفحة فيها محتوى.</p>';
      return;
    }
    if (doc.numPages > total) {
      wrap.insertAdjacentHTML('beforeend', `<p class="hint">باقي ${doc.numPages - total} صفحة. افتح الملف من برّه لو محتاجهم.</p>`);
    }
  } catch (err) {
    wrap.innerHTML = '<p class="hint">الملف ده مش مقروء كـ PDF.</p>';
  }
}

async function openDocPreview(id, ext) {
  const e = String(ext || '').toLowerCase();
  if (!hasNative('docRead')) {
    if (hasNative('openDoc')) { Native.openDoc(id, ext); return; }
    needApp();
    return;
  }
  const b64 = Native.docRead(id, ext);
  if (!b64) { toast('مقدرتش أقرا الملف ده'); return; }
  const bytes = b64ToBytes(b64);
  if (e === 'pdf') {
    openSheet('معاينة الفاتورة', '<div id="pdfwrap"><p class="hint">بفتح الملف…</p></div>', 'الملف');
    renderPdf(bytes);
    return;
  }
  const mime = e === 'png' ? 'image/png' : (e === 'jpg' || e === 'jpeg') ? 'image/jpeg' : '';
  if (!mime) { if (hasNative('openDoc')) Native.openDoc(id, ext); return; }
  const url = URL.createObjectURL(new Blob([bytes], { type: mime }));
  openSheet('معاينة الفاتورة', `<div id="pdfwrap"><img class="docimg" src="${url}" alt=""></div>`, 'الملف');
}

function openEntryDetail(id) {
  const e = S.entries.find((x) => x.id === id);
  if (!e) return;
  const f = V.folderOf(S, e.folderId);
  const plan = e.planId ? S.plans.find((p) => p.id === e.planId) : null;
  const photos = (e.photos || []).map((pid) => `<img data-photo="${U.esc(pid)}" data-act="viewPhoto" data-id="${U.esc(pid)}" alt="">`).join('');
  const docs = (e.docs || []).map((d) => `<div class="docrow">
      <span class="doc-ext">${U.esc((d.ext || '').toUpperCase())}</span>
      <span class="doc-name">${U.esc(d.name)}<span class="tiny"> · ${d.missing ? 'الملف مش موجود على الموبايل' : fmtSize(d.size || 0)}</span></span>
      ${d.missing ? '' : `<button class="btn btn-sm" type="button" data-act="openDoc" data-id="${U.esc(d.id)}" data-ext="${U.esc(d.ext)}">افتح</button>
      <button class="btn btn-sm" type="button" data-act="printDoc" data-id="${U.esc(d.id)}" data-ext="${U.esc(d.ext)}">اطبع</button>
      ${d.ext === 'pdf' ? `<button class="btn btn-sm" type="button" data-act="docToImages" data-id="${U.esc(d.id)}" data-ext="pdf">صور من الـPDF</button>` : ''}
      <button class="btn btn-sm" type="button" data-act="saveDoc" data-id="${U.esc(d.id)}" data-ext="${U.esc(d.ext)}" data-name="${U.esc(d.name)}">نزّل</button>`}
    </div>`).join('');
  const facts = [
    ['التاريخ', U.fmtDate(e.date)],
    ['الفولدر', f ? f.name : 'بدون فولدر'],
    e.ref ? ['رقم المرجع', e.ref] : null,
    plan ? ['تابع لقسط', plan.title] : null,
    ['مُثبت بملف', (e.photos && e.photos.length) || (e.docs || []).some((d) => !d.missing) ? 'أيوه' : 'لأ']
  ].filter(Boolean).map(([k, v]) => `<div class="fact"><span class="k">${U.esc(k)}</span><span class="v">${U.esc(v)}</span></div>`).join('');

  openSheet('تفاصيل الدفعة', `
    <div class="detail-amount num">${U.money(e.amount)}</div>
    <div style="font-size:16px;font-weight:600;margin-top:2px">${U.esc(e.title)}</div>
    ${photos ? `<div class="detail-photos">${photos}</div>` : (docs ? '' : `<p class="hint">من غير صورة إثبات. ضيف صورة من «تعديل».</p>`)}
    ${docs ? `<div class="doclist">${docs}</div>` : ''}
    <div class="factlist">${facts}</div>
    ${e.notes ? `<div class="field"><label>ملاحظات</label><p class="tiny" style="white-space:pre-wrap">${U.esc(e.notes)}</p></div>` : ''}
    <div class="actiongrid">
      <button class="btn btn-sm" type="button" data-act="printEntry" data-id="${U.esc(e.id)}">${V.icon.copy} اطبع</button>
      ${e.photos && e.photos.length ? `<button class="btn btn-sm" type="button" data-act="entryToPdf" data-id="${U.esc(e.id)}">${V.icon.receipt} صوّرها PDF</button>` : ''}
      <button class="btn btn-sm" type="button" data-act="editEntry" data-id="${U.esc(e.id)}">${V.icon.edit} تعديل</button>
      <button class="btn btn-sm" type="button" data-act="moveEntry" data-id="${U.esc(e.id)}">${V.icon.move} نقل لفولدر</button>
      <button class="btn btn-sm" type="button" data-act="copyEntry" data-id="${U.esc(e.id)}">${V.icon.copy} نسخ لفولدر</button>
      ${e.photos && e.photos.length ? `<button class="btn btn-sm" type="button" data-act="shareEntry" data-id="${U.esc(e.id)}">${V.icon.share} ابعت الإثبات</button>` : ''}
      <button class="btn btn-sm btn-danger" type="button" data-act="delEntry" data-id="${U.esc(e.id)}">${V.icon.trash} امسح</button>
    </div>
  `);
}

/* ---------- move / copy ---------- */
function moveCopySheet(id, mode) {
  const e = S.entries.find((x) => x.id === id);
  if (!e) return;
  sheetCtx = { kind: 'move', id, mode };
  const list = S.folders.map((f) => `<button class="chip${e.folderId === f.id ? ' on' : ''}" type="button" data-act="pickFolder" data-id="${U.esc(f.id)}">${U.esc(f.name)}</button>`).join('');
  openSheet(mode === 'move' ? 'انقل الفاتورة' : 'انسخ الفاتورة', `
    <p class="tiny">${mode === 'move' ? 'اختار الفولدر اللي هتنقلها له.' : 'هتتعمل نسخة جديدة في الفولدر اللي تختاره، والأصل هيفضل مكانه.'}</p>
    <div class="chips" style="flex-wrap:wrap;padding-top:14px">
      <button class="chip${!e.folderId ? ' on' : ''}" type="button" data-act="pickFolder" data-id="">بدون فولدر</button>
      ${list}
    </div>
    <div class="field">
      <label for="f-newfolder">أو فولدر جديد</label>
      <div style="display:flex;gap:8px">
        <input class="input" id="f-newfolder" placeholder="اسم الفولدر">
        <button class="btn btn-sm" type="button" data-act="pickNewFolder">${mode === 'move' ? 'انقل' : 'انسخ'}</button>
      </div>
    </div>
  `);
}

async function doMoveCopy(entryId, folderId, mode) {
  const e = S.entries.find((x) => x.id === entryId);
  if (!e) return;
  closeSheet();
  if (mode === 'move') {
    e.folderId = folderId || null;
    e.updatedAt = new Date().toISOString();
    await DB.put('entries', e);
    toast('اتنقلت');
  } else {
    const photos = [];
    const docs = [];
    for (const pid of e.photos || []) {
      const nid = U.uid();
      if (Native) {
        if (Native.fileCopy('photo', pid, nid, '')) photos.push(nid);
        continue;
      }
      const rec = await DB.get('photos', pid);
      if (!rec) continue;
      await DB.put('photos', { id: nid, blob: rec.blob, size: rec.size, type: rec.type });
      photos.push(nid);
    }
    for (const d of e.docs || []) {
      const nid = U.uid();
      if (Native && Native.fileCopy('doc', d.id, nid, d.ext)) docs.push({ ...d, id: nid });
    }
    const copy = { ...e, id: U.uid(), folderId: folderId || null, photos, docs, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() };
    await DB.put('entries', copy);
    toast('اتعملت نسخة');
  }
  await load();
  render();
}

/* One payment for n dues. The amount is n times the due, and the record says how many it covers. */
function startPayment(p, n) {
  const f = V.folderOf(S, p.folderId);
  const count = Math.max(1, Number(n) || 1);
  const rem = Plans.remainderOf(p, count);
  const total = rem > 0 ? rem : (Number(p.amount) || 0) * count;
  openEntryForm({
    planId: p.id,
    title: p.title,
    amount: total,
    /* المبلغ المستحق: زرار واحد بيرجّع المبلغ للرقم الصح لو غيّره */
    owed: total,
    /* الفئة والمحفظة بيبدأوا مختارين من القسط نفسه */
    lockCat: true,
    folderId: p.folderId || null,
    date: U.todayISO(),
    folderName: f ? f.name : '',
    payCount: count,
    note: count === 1 ? '' : `بيدفع ${count} أقساط`
  });
}

/* ---------- كل مواعيد القسط ---------- */
function planDuesHTML(p) {
  const m = Plans.migrate(p);
  const dues = m.dues || [];
  const today = U.todayISO();
  const totalLeft = Plans.totalLeft(p);
  const paidAll = dues.reduce((n, d) => n + Plans.duePaid(d), 0);
  const rows = dues.map((d, i) => {
    const amt = Plans.dueAmount(p, d);
    const paid = Plans.duePaid(d);
    const left = Plans.dueLeft(p, d);
    const isPaid = d.status === 'paid' || left <= 0.005;
    const late = !isPaid && d.due < today;
    const pill = isPaid ? 'pill-teal' : late ? 'pill-red' : 'pill-amber';
    const word = isPaid ? 'مدفوع' : late ? 'متأخر' : 'فاضل';
    const fee = Plans.lateFeeOf(p, d, today);
    const extra = (paid > 0.005 && !isPaid ? `<span class="row-sub">دفعت ${U.money(paid)} · فاضل ${U.money(left)}</span>` : '')
      + (fee > 0 ? `<span class="row-sub" style="color:#b3453c">غرامة تأخير ${U.money(fee)}</span>` : '');
    return `<div class="row" style="display:flex;align-items:center;gap:8px">
      <span class="row-main" style="flex:1;min-width:0">
        <span class="row-title">القسط ${d.n || i + 1}</span>
        <span class="row-sub">${U.fmtDate(d.due)}</span>
        ${extra}
      </span>
      <span class="pill ${pill}">${word}</span>
      <span class="row-amount num">${U.money(amt)}</span>
    </div>`;
  }).join('');
  const fees = Plans.lateFees(p, today);
  const pays = (S.entries || []).filter((e) => e.planId === p.id).sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
  const paysHtml = pays.length
    ? `<div class="section-head" style="margin-top:14px"><h2>الدفعات</h2><span class="tiny">${pays.length}</span></div>
      <div class="card" style="padding:4px 16px"><div class="rows">${pays.map((e) => `<div class="row" style="display:flex;align-items:center;gap:8px">
        <span class="row-main" style="flex:1;min-width:0">
          <span class="row-title">${U.money(e.amount)}</span>
          <span class="row-sub">${U.fmtDate(e.date)}${e.note ? ' · ' + U.esc(e.note) : ''}</span>
        </span>
        <span class="pill pill-teal">مدفوع</span>
      </div>`).join('')}</div></div>`
    : '<p class="hint">لسه مفيش دفعات متسجلة على القسط ده.</p>';
  return `<div class="card" style="padding:14px 16px;margin-bottom:10px">
      <div style="display:flex;justify-content:space-between;gap:10px">
        <div><div class="tiny">فاضل عليك</div><div class="num" style="font-size:20px;font-weight:700">${U.money(totalLeft)}</div></div>
        <div style="text-align:left"><div class="tiny">دفعت لحد دلوقتي</div><div class="num" style="font-size:20px;font-weight:700">${U.money(paidAll)}</div></div>
      </div>
      ${fees > 0 ? `<div class="tiny" style="color:#b3453c;margin-top:8px">+ غرامات تأخير ${U.money(fees)}</div>` : ''}
      ${p.lender ? `<div class="tiny" style="margin-top:8px">جهة التمويل: ${U.esc(p.lender)}</div>` : ''}
    </div>
    <div class="section-head"><h2>كل المواعيد</h2><span class="tiny">${dues.length}</span></div>
    <div class="card" style="padding:4px 16px"><div class="rows">${rows || '<p class="hint" style="padding:12px 0">مفيش مواعيد لسه.</p>'}</div></div>
    <p class="hint">الميعاد اللي فات ولسه متدفعش بيتحسب متأخر، والفاضل منه هو اللي بيتحسب مش المبلغ كامل.</p>
    ${paysHtml}`;
}

function openPlanDues(id) {
  const p = S.plans.find((x) => x.id === id);
  if (!p) return;
  sheetCtx = { kind: 'planDues', planId: id };
  openSheet('مواعيد القسط', planDuesHTML(p), 'الأقساط');
}

/* ---------- plan form ---------- */
function planFormHTML(p) {
  const rep = p ? p.repeat : 'monthly';
  const rem = p ? Number(p.reminderDays) || 0 : 0;
  const folderName = p ? (V.folderOf(S, p.folderId) || {}).name || '' : '';
  const kind = p ? (p.kind || 'installment') : 'installment';
  return `<form id="planForm" autocomplete="off">
    <div class="field">
      <label for="p-kind">النوع</label>
      <select class="select" id="p-kind" name="kind">
        <option value="installment"${kind === 'installment' ? ' selected' : ''}>قسط</option>
        <option value="debt"${kind === 'debt' ? ' selected' : ''}>دين</option>
      </select>
      <p class="hint" style="margin-top:6px">القسط بيخلص بعدد دفعات، والدين ليه آخر ميعاد وفترة سماح.</p>
    </div>
    <div class="field">
      <label for="p-title">اسم القسط أو الدين</label>
      <input class="input" id="p-title" name="title" placeholder="مثال: قسط العربية" value="${U.esc(p ? p.title : '')}">
    </div>
    <div class="field">
      <label for="p-lender">جهة التمويل <span style="font-weight:400;color:var(--ink-3)">(اختياري)</span></label>
      <input class="input" id="p-lender" name="lender" placeholder="مثال: بنك أو محل أو شخص" value="${U.esc(p && p.lender ? p.lender : '')}">
    </div>
    <div class="field-row">
      <div class="field" style="margin-top:0">
        <label for="p-amount">قيمة القسط</label>
        <input class="input num" id="p-amount" name="amount" type="number" inputmode="decimal" step="0.01" min="0" placeholder="0" value="${p && p.amount != null ? U.esc(p.amount) : ''}">
      </div>
      <div class="field" style="margin-top:0">
        <label for="p-due">أول ميعاد</label>
        <input class="input num" id="p-due" name="due" type="date" value="${U.esc(p ? (Plans.migrate(p).start || p.nextDue) : U.todayISO())}">
      </div>
    </div>
    <div class="field">
      <label for="p-repeat">التكرار</label>
      <select class="select" id="p-repeat" name="repeat">
        <option value="monthly"${rep === 'monthly' ? ' selected' : ''}>كل شهر</option>
        <option value="weekly"${rep === 'weekly' ? ' selected' : ''}>كل أسبوع</option>
        <option value="yearly"${rep === 'yearly' ? ' selected' : ''}>كل سنة</option>
        <option value="once"${rep === 'once' ? ' selected' : ''}>مرة واحدة</option>
      </select>
    </div>
    <div class="field-row">
      <div class="field" style="margin-top:0">
        <label for="p-count">عدد الأقساط <span style="font-weight:400;color:var(--ink-3)">(اختياري)</span></label>
        <input class="input num" id="p-count" name="count" type="number" inputmode="numeric" min="1" placeholder="12" value="${p && p.count ? U.esc(p.count) : ''}">
      </div>
      <div class="field" style="margin-top:0">
        <label for="p-rem">تنبيه قبلها</label>
        <select class="select" id="p-rem" name="reminderDays">
          <option value="0"${rem === 0 ? ' selected' : ''}>يوم الميعاد</option>
          <option value="1"${rem === 1 ? ' selected' : ''}>يوم</option>
          <option value="3"${rem === 3 ? ' selected' : ''}>3 أيام</option>
          <option value="7"${rem === 7 ? ' selected' : ''}>أسبوع</option>
        </select>
      </div>
    </div>
    <div class="field">
      <label for="p-folder">الفولدر</label>
      <input class="input" id="p-folder" name="folder" list="folderList" placeholder="اختياري" value="${U.esc(folderName)}">
      <datalist id="folderList">${folderOptions(null)}</datalist>
    <datalist id="walletList">${walletFolders().map((f) => `<option value="${U.esc(f.name)}"></option>`).join('')}</datalist>
    </div>
    <div class="field-row">
      <div class="field" style="margin-top:0">
        <label for="p-end">آخر ميعاد <span style="font-weight:400;color:var(--ink-3)">(للدين)</span></label>
        <input class="input num" id="p-end" name="end" type="date" value="${U.esc(p && p.end ? p.end : '')}">
      </div>
      <div class="field" style="margin-top:0">
        <label for="p-grace">أيام السماح بعدها</label>
        <input class="input num" id="p-grace" name="graceDays" type="number" inputmode="numeric" min="0" placeholder="0" value="${p && p.graceDays ? U.esc(p.graceDays) : ''}">
      </div>
    </div>
    <p class="hint" style="margin-top:-4px">السماح هو المهلة اللي بعد آخر ميعاد قبل ما تبدأ الغرامة. والبرنامج ينبهك قبلها.</p>
    <div class="field">
      <label for="p-fee">غرامة التأخير <span style="font-weight:400;color:var(--ink-3)">(اختياري)</span></label>
      <input class="input num" id="p-fee" name="lateFee" type="number" inputmode="decimal" min="0" step="0.01" placeholder="0" value="${p && p.lateFee ? U.esc(p.lateFee) : ''}">
      <p class="hint" style="margin-top:6px">بتتحسب مرة واحدة على كل قسط عدّى أيام السماح ولسه متدفعش.</p>
    </div>
    <div class="field">
      <label for="p-notes">ملاحظات <span style="font-weight:400;color:var(--ink-3)">(اختياري)</span></label>
      <textarea class="input" id="p-notes" name="notes" placeholder="مثال: بيخصم آخر الشهر">${U.esc(p ? p.notes || '' : '')}</textarea>
    </div>
    <div class="formfoot">
      <button class="btn btn-primary" type="submit">${p ? 'احفظ' : 'ضيف القسط'}</button>
      <button class="btn btn-ghost" type="button" data-act="closeSheet">إلغاء</button>
    </div>
    ${p ? `<button class="btn btn-danger btn-block" type="button" data-act="delPlan" data-id="${U.esc(p.id)}" style="margin-top:10px">${V.icon.trash} امسح القسط</button>` : ''}
  </form>`;
}

function openPlanForm(p = null) {
  sheetCtx = { kind: 'plan', plan: p };
  openSheet(p ? 'تعديل القسط' : 'قسط جديد', planFormHTML(p), 'الأقساط');
  setTimeout(() => { const t = $('#p-title'); if (t && !p) t.focus(); }, 320);
}

async function savePlan(form) {
  const fd = new FormData(form);
  const title = (fd.get('title') || '').toString().trim();
  if (!title) { toast('اكتب اسم القسط'); return; }
  const amountRaw = U.digits((fd.get('amount') || '').toString()).replace(',', '.').trim();
  const amount = amountRaw === '' ? null : Number(amountRaw);
  if (amountRaw !== '' && !isFinite(amount)) { toast('المبلغ اللي كتبته مش رقم. اكتبه أرقام بس، مثال: 1200'); return; }
  if (amountRaw !== '' && amount <= 0) { toast('المبلغ لازم يكون أكبر من صفر'); return; }
  const ctx = sheetCtx || {};
  const base = ctx.plan || {};
  let startIso = (fd.get('due') || '').toString() || U.todayISO();
  const kind = (fd.get('kind') || 'installment').toString();
  /* دين بميعاد واحد: بيتسدد مرة واحدة في آخر ميعاد، مش أقساط شهرية لحد التاريخ ده */
  const endIso = kind === 'installment' ? '' : ((fd.get('end') || '').toString());
  if (kind === 'debt' && (fd.get('repeat') || '') === 'once' && endIso) startIso = endIso;
  const plan = {
    id: base.id || U.uid(),
    kind,
    title,
    amount: isNaN(amount) ? null : amount,
    start: startIso,
    end: endIso,
    graceDays: kind === 'installment' ? 0 : (Number((fd.get('graceDays') || '0').toString()) || 0),
    nextDue: startIso,
    repeat: (fd.get('repeat') || 'monthly').toString(),
    count: Number((fd.get('count') || '').toString()) || null,
    reminderDays: Number((fd.get('reminderDays') || '0').toString()) || 0,
    lender: (fd.get('lender') || '').toString().trim(),
    lateFee: Number((fd.get('lateFee') || '0').toString()) || 0,
    folderId: await resolveFolder(fd.get('folder')),
    notes: (fd.get('notes') || '').toString().trim(),
    paidCount: base.paidCount || 0,
    active: base.active === undefined ? true : base.active,
    createdAt: base.createdAt || new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };
  plan.dues = Plans.reshape(base, plan);
  plan.paidCount = Plans.paidCount(plan);
  plan.nextDue = Plans.nextDue(plan) || startIso;
  if (plan.count && plan.paidCount >= plan.count) plan.active = false;
  closeSheet();
  if (await DB.put('plans', plan) === false) {
    toast('مقدرتش أحفظ القسط، مجاش حاجة. جرّب تاني');
    await load();
    render();
    return;
  }
  await load();
  render();
  toast(base.id ? 'اتحفظ' : 'اتضاف القسط');
}

/* ---------- ملف صديق: فحص الملف قبل ما يتحفظ ----------
   بيرجّع {ok:true, share} أو {ok:false, reason} برسالة عربي تقول المشكلة بالظبط،
   عشان الملف الغلط مايرميش خطأ من غير كلام. */
function friendShareRead(text) {
  const t = String(text || '').trim();
  if (!t) return { ok: false, reason: 'الملف فاضي.' };
  let data;
  try { data = JSON.parse(t); } catch (e) { return { ok: false, reason: 'الملف مش مقروء — ممكن يكون متضرر أو مش ملف Ingobia.' }; }
  if (!data || typeof data !== 'object' || Array.isArray(data)) return { ok: false, reason: 'ده مش ملف مصاريف صديق.' };
  const rawE = data.entries;
  const rawF = data.files;
  if (rawE != null && !Array.isArray(rawE)) return { ok: false, reason: 'الملف شكله غلط: السجلات مش قايمة.' };
  if (rawF != null && !Array.isArray(rawF)) return { ok: false, reason: 'الملف شكله غلط: الملفات مش قايمة.' };
  const from = String(data.from || '').trim();
  if (!from) return { ok: false, reason: 'الملف ده مش ملف صديق (مفيش اسم اللي بعته). لو ده ملف نسخة احتياطية، استورده من الإعدادات.' };
  const entries = (rawE || []).filter((e) => e && typeof e === 'object');
  const files = (rawF || []).filter((x) => x && typeof x === 'object');
  if (!entries.length && !files.length) return { ok: false, reason: 'الملف مفيهوش سجلات ولا ملفات.' };
  return { ok: true, share: Object.assign({}, data, { from, entries, files, months: Array.isArray(data.months) ? data.months : [] }) };
}

/* اختيار الملف: input من المتصفح نفسه، وبيشتغل جوه التطبيق لأن الغلاف بيفتحه */
function pickFriendFile() {
  const inp = document.createElement('input');
  inp.id = 'friendFileInput';
  inp.type = 'file';
  inp.accept = '.json,application/json';
  inp.style.display = 'none';
  document.body.appendChild(inp);
  inp.addEventListener('change', async () => {
    const f = inp.files && inp.files[0];
    if (!f) { inp.remove(); return; }
    if (f.size > 20 * 1024 * 1024) { toast('الملف كبير أوي (أكبر من ٢٠ ميجا).'); inp.remove(); return; }
    const read = () => new Promise((res) => {
      const fr = new FileReader();
      fr.onload = () => res(String(fr.result || ''));
      fr.onerror = () => res('');
      fr.readAsText(f);
    });
    const text = await read();
    inp.remove();
    const out = friendShareRead(text);
    if (!out.ok) { toast(out.reason); return; }
    const got = await Friends.receive(out.share);
    if (!got || got.ok === false) { toast((got && got.reason) || 'مقدرتش أفتح الملف، جرّب تاني'); return; }
    await load();
    render();
    toast('اتفتح ملف ' + (got.from || 'صديق') + ' · ' + (got.entries || []).length + ' سجل');
  });
  inp.click();
}

/* ---------- فحص الأقساط ----------
   بيقارن اللي متخزن باللي الدفعات المسجلة بتقوله، ويوري الفرق قبل أي تغيير.
   مفيش أي حاجة بتتكتب هنا: الكتابة في planAuditApply بس. */
function planAuditRows() {
  const r2 = (x) => Math.round((Number(x) || 0) * 100) / 100;
  const paidTotalOf = (pl) => (pl.dues || []).reduce((n, d) => n + (d.status === 'paid' ? Plans.dueAmount(pl, d) : Plans.duePaid(d)), 0);
  return (S.plans || []).map((p) => {
    const before = Plans.migrate(p);
    const after = Plans.repair(p, (S.entries || []).filter((e) => e.planId === p.id));
    const b = { left: r2(Plans.totalLeft(before)), paid: r2(paidTotalOf(before)), paidCount: Plans.paidCount(before), next: Plans.nextDue(before) || '', active: before.active !== false };
    const f = { left: r2(Plans.totalLeft(after)), paid: r2(paidTotalOf(after)), paidCount: Plans.paidCount(after), next: Plans.nextDue(after) || '', active: after.active !== false };
    const changed = Math.abs(f.left - b.left) > 0.005 || Math.abs(f.paid - b.paid) > 0.005
      || f.paidCount !== b.paidCount || f.next !== b.next || f.active !== b.active;
    return { plan: p, before: b, after: f, changed, fixed: after };
  });
}

async function planAuditApply(onlyId) {
  const rows = planAuditRows().filter((r) => r.changed && (!onlyId || r.plan.id === onlyId));
  if (!rows.length) { closeSheet(); return; }
  let n = 0;
  for (const r of rows) {
    if (await DB.put('plans', r.fixed) !== false) n++;
  }
  await load();
  render();
  const rest = planAuditRows().filter((r) => r.changed);
  /* واحد واحد: الشاشة بتفضل مفتوحة باللي فاضل، والكل: بتتقفل */
  if (onlyId && rest.length) openSheet('افحص أقساطي', V.planAuditSheet(rest), 'الأقساط');
  else closeSheet();
  toast(n ? 'اتصلح ' + (n === 1 ? 'قسط واحد' : n + ' أقساط') : 'مقدرتش أصلح، جرّب تاني');
}

/* ---------- salary ---------- */
async function saveSalary(form) {
  const fd = new FormData(form);
  const amountRaw = (fd.get('amount') || '').toString().replace(',', '.').trim();
  const amount = amountRaw === '' ? 0 : Number(amountRaw);
  const dayRaw = (fd.get('resetDay') || '1').toString();
  const resetDay = dayRaw === 'last' ? 'last' : Number(dayRaw) || 1;
  const resetTime = (fd.get('resetTime') || '09:00').toString();
  const before = Salary.norm(S.salary);
  const next = Object.assign({}, before, {
    amount: isNaN(amount) ? 0 : amount,
    resetDay,
    resetTime
  });
  if (!before.cycleStart || !(Number(before.amount) > 0)) next.cycleStart = new Date().toISOString();
  S.salary = Salary.norm(next);
  closeSheet();
  /* الكتابة لو مارجعتش true يبقى ماحصلتش: مفيش رسالة نجاح كدابة */
  if (await DB.put('meta', { k: 'salary', v: S.salary }) === false) {
    toast('مقدرتش أحفظ مبلغ الشهر، جرّب تاني');
    await load();
    render();
    return;
  }
  await load();
  render();
  toast('اتحفظ مبلغ الشهر');
}

/* ---------- company installments ---------- */
async function saveCompanyCustomer(form) {
  const fd = new FormData(form);
  const name = (fd.get('name') || '').toString().trim();
  if (!name) { toast('اكتب اسم العميل'); return; }
  try {
    const c = await Company.addCustomer({ name, phone: fd.get('phone'), note: fd.get('note') });
    closeSheet();
    await load();
    render();
    toast(`اتضاف ${c.name} · كوده ${c.code}`);
  } catch (e) {
    toast('مقدرتش أضيف العميل، جرّب تاني');
  }
}

async function saveCompanyPlan(form) {
  const fd = new FormData(form);
  const c = Company.customer((fd.get('customerId') || '').toString());
  if (!c) { toast('مش لاقي العميل'); return; }
  /* السالب مرفوض: خانة الرقم مابتمنعش كتابة -5، والصنف كان بيتحفظ بسعر سالب */
  const num = (k) => Math.max(0, Number(U.digits((fd.get(k) || '').toString()).replace(',', '.').trim()) || 0);
  const total = num('total');
  const months = num('months');
  const down = num('downPayment');
  const grace = num('graceDays');
  const penalty = num('penaltyPct');
  const planWhy = {
    total: 'المبلغ الكلي لازم يكون أكبر من صفر',
    months: 'عدد الشهور لازم يكون رقم صحيح من 1 وطالع',
    down: 'المقدم مش ممكن يكون بالسالب',
    downOver: 'المقدم أكبر من المبلغ الكلي',
    grace: 'أيام السماح مش ممكن تكون بالسالب',
    penalty: 'غرامة التأخير مش ممكن تكون بالسالب',
    customer: 'مش لاقي العميل'
  };
  const badPlan = Company.checkPlan(c.id, { total, months, downPayment: down, graceDays: grace, penaltyPct: penalty });
  if (badPlan) { toast(planWhy[badPlan] || 'راجع الأرقام'); return; }
  if (Number((fd.get('months') || '').toString().trim()) % 1 !== 0) { toast(planWhy.months); return; }
  const editing = sheetCtx && sheetCtx.kind === 'companyPlanEdit' ? sheetCtx.planId : '';
  const form2 = {
    total, months: Math.round(months), downPayment: down,
    start: (fd.get('start') || '').toString() || U.todayISO(),
    graceDays: grace, penaltyPct: penalty, note: fd.get('note')
  };
  if (editing) {
    try {
      await Company.updatePlan(editing, form2);
      closeSheet();
      await load();
      render();
      toast('اتحفظ التعديل، والدفعات زي ما هي');
    } catch (e) {
      const why = e && e.message;
      if (why === 'belowPaid') toast('المبلغ الجديد أقل من اللي العميل دفعه فعلًا. قلّل الشهور أو كبّر المبلغ.');
      else if (planWhy[why]) toast(planWhy[why]);
      else toast('مقدرتش أحفظ التعديل، ومفيش حاجة اتغيرت');
    }
    return;
  }
  try {
    const plan = await Company.addPlan(c.id, {
      total,
      months: Math.round(months),
      downPayment: down,
      start: (fd.get('start') || '').toString() || U.todayISO(),
      graceDays: grace,
      penaltyPct: penalty,
      note: fd.get('note')
    });
    closeSheet();
    await load();
    render();
    toast(`اتعمل قسط ${U.money(plan.total)} على ${plan.months} شهر`);
  } catch (e) {
    const why = e && e.message;
    if (planWhy[why]) { toast(planWhy[why]); return; }
    toast('مقدرتش أعمل القسط، جرّب تاني');
  }
}

async function saveCompanyPayment(form) {
  const fd = new FormData(form);
  const p = Company.plan((fd.get('planId') || '').toString());
  if (!p) { toast('مش لاقي القسط'); return; }
  const amount = Number(U.digits((fd.get('amount') || '').toString()).replace(',', '.').trim()) || 0;
  if (!(amount > 0)) { toast('اكتب المبلغ اللي دفعه'); return; }
  const at = (fd.get('date') || '').toString() || U.todayISO();
  /* الغرامة بتتحط الأول على الخطة، والدفعة بعدها، والكتابة على الموبايل مرة واحدة.
     كده الغرامة مش بتضيع لو سجل الدفع قبل ما يدوس «ضيف الغرامة». */
  const fineIds = Array.from(form.querySelectorAll('.fine-check')).filter((i) => i.checked).map((i) => i.value);
  const fined = fineIds.length ? Company.withFines(p, fineIds, at) : { plan: p, added: [], skipped: [] };
  const fineSum = Math.round(fined.added.reduce((n, f) => n + (Number(f.amount) || 0), 0) * 100) / 100;
  /* سقف الدفع: اللي عليه بالظبط. الفلوس الزيادة مالهاش مكان في الأقساط، وكانت
     بتتكتب في الرسالة كأنها اتسجلت وهي مش مسجلة. بنرفضها ونقول الرقم الصح. */
  const owed = Company.leftTotal(fined.plan);
  if (amount > owed + 0.005) {
    toast(`المبلغ أكبر من اللي عليه. عليه ${U.money(owed)} بس، فمش هسجل ${U.money(amount)}`);
    const box = form.querySelector('#cy-amount');
    if (box) { box.value = String(owed); box.focus(); }
    return;
  }
  const paid = Company.payInfo(fined.plan, amount, at);
  if (paid.leftover > 0.005) {
    toast(`فضل ${U.money(paid.leftover)} مالهم مكان في الأقساط، فمفيش حاجة اتسجلت`);
    return;
  }
  const next = paid.plan;
  if (await DB.put('companyPlans', next) === false) { toast('مقدرتش أسجل الدفعة، جرّب تاني'); return; }
  closeSheet();
  await load();
  render();
  const shown = paid.applied;
  toast(fineSum > 0
    ? `اتسجلت دفعة ${U.money(shown)}، ومعاها غرامة ${U.money(fineSum)}`
    : `اتسجلت دفعة ${U.money(shown)}`);
}

/* ---------- stock ---------- */
const XLSX_MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
let stockSheetKind = 'count';

function needPhoneForScan() {
  toast('المسح بالكاميرا في تطبيق الموبايل. هنا اكتب الباركود بإيدك');
}

/* any xlsx goes to Downloads/Ingobia on the phone, and to the downloads folder in the browser */
function saveStockBytes(name, bytes) {
  if (Native && typeof Native.saveBytes === 'function') {
    try { return Native.saveBytes(name, XLSX_MIME, Xlsx.bytesToBase64(bytes)) !== false; } catch (e) { return false; }
  }
  try { U.download(new Blob([bytes], { type: XLSX_MIME }), name); return true; } catch (e) { return false; }
}

async function saveStockItem(form) {
  const fd = new FormData(form);
  const name = (fd.get('name') || '').toString().trim();
  if (!name) { toast('اكتب اسم الصنف'); return; }
  /* السالب مرفوض. والصفر في التكلفة أو السعر على صنف موجود مرفوض كمان:
     لو اتخزن صفر، الصنف يبقى ببلاش والربح عليه يطلع مالوش معنى */
  const rawNum = (k) => {
    const t = U.digits((fd.get(k) || '').toString()).replace(',', '.').trim();
    return t === '' ? null : Number(t);
  };
  const costRaw = rawNum('cost');
  const priceRaw = rawNum('price');
  const minRaw = rawNum('minQty');
  const qtyRaw = rawNum('qty');
  const bad = (v) => v != null && (!isFinite(v) || v < 0);
  if (bad(costRaw) || bad(priceRaw) || bad(minRaw) || bad(qtyRaw)) {
    toast('التكلفة والسعر والكمية مابياخدوش رقم بالسالب');
    return;
  }
  /* الخانة الفاضية مش صفر، دي ناقصة: بتترفض باسمها */
  const missing = [];
  if (costRaw == null) missing.push('التكلفة');
  if (priceRaw == null) missing.push('السعر');
  if (missing.length) {
    toast('اكتب ' + missing.join(' و') + '. الخانة الفاضية مش صفر');
    return;
  }
  const id = (form.dataset.id || '').toString();
  /* صفر في التكلفة أو السعر معناه صنف ببلاش وقيمة صفر في المخزن وربح مالوش معنى.
     مسموح بس لو قالها بنفسه: الضغطة التانية على الحفظ بتأكدها */
  if ((costRaw === 0 || priceRaw === 0) && form.dataset.zeroOk !== '1') {
    form.dataset.zeroOk = '1';
    toast('التكلفة أو السعر صفر: قيمة الصنف في المخزن هتتحسب صفر والربح عليه مش هيتحسب. اضغط حفظ تاني لو ده صح (هدية أو عينة)');
    return;
  }
  const fields = {
    name,
    code: (fd.get('code') || '').toString().trim(),
    barcode: (fd.get('barcode') || '').toString().trim(),
    unit: (fd.get('unit') || '').toString().trim(),
    minQty: Math.max(0, minRaw || 0),
    cost: Math.max(0, costRaw || 0),
    price: Math.max(0, priceRaw || 0),
    reason: fd.get('reason'),
    note: fd.get('note')
  };
  try {
    if (id) {
      const it = Stock.item(id);
      if (!it) { toast('مش لاقي الصنف'); return; }
      const next = Object.assign({}, it, fields, { updatedAt: new Date().toISOString() });
      if (!(await Stock.saveItem(next))) throw new Error('save');
      delete form.dataset.zeroOk;
      closeSheet();
      await load();
      render();
      toast('اتحفظ التعديل');
      return;
    }
    const it = await Stock.addItem(Object.assign({}, fields, { qty: Math.max(0, qtyRaw || 0) }));
    delete form.dataset.zeroOk;
    closeSheet();
    await load();
    render();
    toast(`اتضاف ${it.name}`);
  } catch (e) {
    toast('مقدرتش أحفظ الصنف، جرّب تاني');
  }
}

async function saveStockMove(form) {
  const fd = new FormData(form);
  const it = Stock.item((fd.get('itemId') || '').toString());
  if (!it) { toast('مش لاقي الصنف'); return; }
  const num = (k) => Number((fd.get(k) || '').toString().replace(',', '.').trim()) || 0;
  const kind = (fd.get('kind') || 'in').toString();
  const qty = num('qty');
  if (!qty && kind !== 'count') { toast('اكتب الكمية'); return; }
  if (kind === 'out') {
    const pRaw = U.digits((fd.get('unitPrice') || '').toString()).replace(',', '.').trim();
    if (pRaw === '') { toast('اكتب سعر البيع. الخانة الفاضية مش صفر'); return; }
    const pNum = Number(pRaw);
    if (!isFinite(pNum) || pNum < 0) { toast('سعر البيع مابياخدش رقم بالسالب'); return; }
    /* بيع بسعر صفر بيتسجل بصفر في الفاتورة، فلازم يقولها بنفسه */
    if (pNum === 0 && form.dataset.zeroOk !== '1') {
      form.dataset.zeroOk = '1';
      toast('بتسجل بيع بسعر صفر، والفاتورة هتتسجل بصفر. اضغط تاني لو ده صح (هدية أو عينة)');
      return;
    }
  }
  try {
    const res = await Stock.move(it.id, {
      kind,
      qty,
      unitPrice: fd.get('unitPrice'),
      party: fd.get('party'),
      invoice: fd.get('invoice'),
      reason: fd.get('reason'),
      restock: (fd.get('state') || 'back').toString() !== 'damaged',
      confirmOthers: !!fd.get('confirmOthers'),
      date: (fd.get('date') || '').toString() || U.todayISO(),
      note: fd.get('note')
    });
    delete form.dataset.zeroOk;
    let moneyMsg = '';
    if (fd.get('wallet') && (kind === 'in' || kind === 'out')) {
      const amt = Math.round(qty * (Number(fd.get('unitPrice')) || 0) * 100) / 100;
      if (amt > 0) {
        const cat = (fd.get('storeCat') || '').toString();
        const we = {
          id: U.uid(), title: 'مخزن · ' + it.name + ' ' + U.moneyNum(qty), amount: amt,
          date: (fd.get('date') || '').toString() || U.todayISO(), folderId: null, ref: '',
          notes: 'من المخزن' + (cat ? ' · ' + cat : ''), photos: [], docs: [],
          type: kind === 'out' ? 'income' : 'payment', planId: null, stockMove: true,
          createdAt: new Date().toISOString(), updatedAt: new Date().toISOString()
        };
        const moneyWord = kind === 'out' ? 'إيراد الشهر' : 'مصاريف الشهر';
        moneyMsg = (await DB.put('entries', we)) === false ? ' · الفلوس ماتسجلتش في ' + moneyWord : ' · اتسجلت ' + U.money(amt) + ' في ' + moneyWord;
      }
    }
    closeSheet();
    await load();
    render();
    const left = res.item.qty;
    const low = Number(res.item.minQty) > 0 && left <= Number(res.item.minQty);
    toast(`اتسجلت. باقي في المخزن ${U.moneyNum(left)}${low ? ' · الصنف بقى قليل' : ''}${moneyMsg}`);
  } catch (e) {
    if (e && e.message === 'over') { toast(`الكمية أكبر من المتاح (${U.moneyNum(it.available)})`); return; }
    if (e && e.message === 'overReserved') { toast(`المحجوز أقل من كده (${U.moneyNum(it.reserved)})`); return; }
    if (e && e.message === 'countLow') {
      const others = Stock.BUCKETS.filter((k) => k !== 'available').reduce((n, k) => n + (Number(it[k]) || 0), 0);
      toast(`العدد اللي عدّيته أقل من اللي في العهدة بره المتاح (${U.moneyNum(others)})`); return;
    }
    if (e && e.message === 'countConfirm') { toast('المحجوز أو التالف أو اللي مع المندوب داخلين في العدد، لازم تأكد'); return; }
    toast('مقدرتش أسجل الحركة، ومفيش حاجة اتغيرت');
  }
}

async function saveStockReturn(form) {
  const fd = new FormData(form);
  const it = Stock.item((fd.get('itemId') || '').toString());
  if (!it) { toast('مش لاقي الصنف'); return; }
  const qty = Math.floor(Number((fd.get('qty') || '').toString().replace(',', '.').trim()) || 0);
  if (!qty) { toast('اكتب الكمية'); return; }
  const type = (fd.get('returnType') || 'customer').toString();
  const stage = (fd.get('stage') || 'closed_ok').toString();
  const body = {
    qty,
    reason: fd.get('reason'),
    party: fd.get('party'),
    invoice: fd.get('invoice'),
    date: (fd.get('date') || '').toString() || U.todayISO()
  };
  try {
    if (type === 'supplier') {
      await Stock.supplierReturn(it.id, body);
      closeSheet();
      await load();
      render();
      toast('المرتجع للمورد اتسجل، والبضاعة خرجت من المخزن');
      return;
    }
    const ret = await Stock.openReturn(it.id, body);
    if (stage === 'open') {
      closeSheet();
      await load();
      render();
      toast('المرتجع اتفتح، ومستني يوصل');
      return;
    }
    await Stock.advanceReturn(ret.id, 'received_at_warehouse');
    await Stock.inspectReturn(ret.id, stage === 'closed_bad' ? 'damaged' : 'restockable');
    closeSheet();
    await load();
    render();
    toast(stage === 'closed_bad' ? 'المرتجع اتقفل: تالف، مش هيتحسب في المتاح' : 'المرتجع اتقفل: سليم ورجع للبيع');
  } catch (e) {
    if (e && e.message === 'over') { toast(`الكمية أكبر من اللي اتباع (باقي ${U.moneyNum(Stock.returnableQty(it.id))})`); return; }
    toast('مقدرتش أسجل المرتجع، ومفيش حاجة اتغيرت');
  }
}

async function advanceStockReturn(returnId, to) {
  try {
    await Stock.advanceReturn(returnId, to);
    await load();
    render();
    const it = (Stock.state.returns.filter((r) => r.id === returnId)[0] || {}).itemId;
    const back = Stock.item(it);
    if (back) openSheet(back.name, V.stockItemSheet(S, back), 'المخزن');
    toast('اتسجلت المرحلة: ' + (Stock.RETURN_STAGE[to] || ''));
  } catch (e) {
    if (e && e.message === 'busy') { toast('المرتجع ده بيتنقل دلوقتي، استنى لحظة'); return; }
    if (e && e.message === 'source') { toast('الكمية اللي في القسم أقل من كده، راجع العهدة'); return; }
    if (e && e.message === 'transition') { toast('مش مسموح بالقفزة دي في مراحل المرتجع'); return; }
    toast('مقدرتش أنقل المرتجع للمرحلة دي، ومفيش حاجة اتغيرت');
  }
}

async function inspectStockReturn(returnId, outcome) {
  try {
    await Stock.inspectReturn(returnId, outcome);
    await load();
    render();
    const it = (Stock.state.returns.filter((r) => r.id === returnId)[0] || {}).itemId;
    const back = Stock.item(it);
    if (back) openSheet(back.name, V.stockItemSheet(S, back), 'المخزن');
    toast('الفحص اتسجل: ' + (Stock.OUTCOME_LABEL[outcome] || ''));
  } catch (e) {
    if (e && e.message === 'outcome') { toast('حالة الفحص مش معروفة، اتأكد سليم ولا تالف ولا مفقود'); return; }
    if (e && e.message === 'busy') { toast('الفحص بيتسجل دلوقتي، استنى لحظة'); return; }
    if (e && e.message === 'source') { toast('الكمية اللي بانتظار الفحص أقل من كده، راجع العهدة'); return; }
    toast('مقدرتش أسجل الفحص، ومفيش حاجة اتغيرت');
  }
}

/* ---------- stock: Excel and the four templates ---------- */
async function stockExport() {
  try {
    const bytes = Xlsx.write(Stock.exportRows(), 'المخزن');
    const ok = saveStockBytes(`مخزني-${U.todayISO()}.xlsx`, bytes);
    toast(ok ? 'الملف نزل في مجلد التنزيلات، جوه فولدر Ingobia' : 'مقدرتش أنزّل الملف');
  } catch (e) {
    const m = String((e && e.message) || '');
    if (m.indexOf('heads:') === 0) { toast(m.replace('heads: ', '')); return; }
    toast('مقدرتش أجهز ملف إكسل');
  }
}

async function stockTemplate(kind) {
  const label = Stock.KIND_LABEL[kind] || 'مخزن';
  try {
    const bytes = Xlsx.write(Stock.templateRows(kind), label);
    const ok = saveStockBytes(`قالب-${label}-${U.todayISO()}.xlsx`, bytes);
    toast(ok ? 'القالب نزل في مجلد التنزيلات، جوه فولدر Ingobia' : 'مقدرتش أنزّل القالب');
  } catch (e) {
    const m = String((e && e.message) || '');
    if (m.indexOf('heads:') === 0) { toast(m.replace('heads: ', '')); return; }
    toast('مقدرتش أجهز القالب');
  }
}

async function stockImport(kind) {
  stockSheetKind = Stock.KIND_LABEL[kind] ? kind : 'count';
  if (Native && typeof Native.pickSheet === 'function') { Native.pickSheet(); return; }
  /* في المتصفح: نقرا الملف اللي على الجهاز */
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = '.xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
  input.onchange = () => {
    const f = input.files && input.files[0];
    if (!f) return;
    const r = new FileReader();
    r.onload = () => { runStockImport(r.result); };
    r.onerror = () => { toast('مش قادر أقرا الملف'); };
    r.readAsArrayBuffer(f);
  };
  input.click();
}

/* بصمة الاستيراد: من الصفوف اللي اتقرت، مش من بايتات الملف. لو نفس الملف اتحفظ
   تاني من Excel من غير أي تغيير، البايتات بتختلف (وقت الحفظ، ترتيب داخلي) لكن
   الصفوف زي ما هي، فالبصمة لازم تفضل زي ما هي وترفض الاستيراد التاني. */
function contentStamp(kind, rows) {
  const text = String(kind || '') + '|' + (rows || []).map((r) => (r || []).map((c) => (c == null ? '' : String(c))).join('\u0001')).join('\u0002');
  let a = 2166136261;
  let b = 5381;
  for (let i = 0; i < text.length; i++) {
    const ch = text.charCodeAt(i);
    a = Math.imul(a ^ (ch & 0xff), 16777619) >>> 0;
    a = Math.imul(a ^ (ch >> 8), 16777619) >>> 0;
    b = ((b * 33) + ch) >>> 0;
  }
  return ('0000000' + a.toString(16)).slice(-8) + ('0000000' + b.toString(16)).slice(-8) + '-' + (rows || []).length;
}

async function runStockImport(data) {
  let res;
  let stamp = '';
  try {
    const book = Xlsx.readBook(data);
    const picked = Stock.pickSheet(stockSheetKind, book);
    stamp = contentStamp(stockSheetKind, picked.rows);
    let seen = null;
    try { seen = await DB.get('imports', stamp); } catch (e) { seen = null; }
    if (seen) {
      openSheet('استيراد ' + (Stock.KIND_LABEL[stockSheetKind] || ''), `<div class="section">
        <div class="card" style="padding:16px">
          <h2 style="font-size:16px;font-weight:600;color:#a4341f">الملف ده اتستورد قبل كده</h2>
          <p class="tiny" style="margin-top:6px">اتستورد في ${U.esc(U.fmtDate(String(seen.at || '').slice(0, 10)))} · ${U.moneyNum(seen.rows || 0)} صف · ${U.esc(Stock.KIND_LABEL[seen.kind] || '')}</p>
          <p class="hint" style="margin-top:8px">نفس الصفوف بالظبط، حتى لو الملف اتحفظ تاني من غير تغيير. عشان المخزن مايتضاعفش، مش هستورده تاني. لو عدّلت صف، احفظه واستورده — النسخة المعدّلة بتبقى ملف تاني.</p>
        </div>
      </div>`, 'المخزن');
      return;
    }
    res = await Stock.importRows(stockSheetKind, picked.rows);
    if (picked.note) res.note = picked.note;
    else if (picked.sheet) res.sheet = picked.sheet;
  } catch (e) {
    res = { ok: false, fatal: 'مش قادر أقرا الملف. اتأكد إنه من القوالب اللي نزّلتها من التطبيق.', errors: [] };
  }
  if (res.ok) {
    try {
      await DB.put('imports', { id: stamp, at: new Date().toISOString(), kind: stockSheetKind, rows: res.applied || 0 });
    } catch (e) { /* the import itself already succeeded */ }
  }
  await load();
  render();
  openSheet('استيراد ' + (Stock.KIND_LABEL[stockSheetKind] || ''), V.stockImportResult(res), 'المخزن');
}

/* a barcode from the camera lands here */
async function handleScanned(text) {
  const code = String(text == null ? '' : text).trim();
  if (!code) { toast('مش قادر أقرا الباركود، قرّبه وجرّب تاني'); return; }
  const box = document.getElementById('si-barcode');
  if (box) { box.value = code; toast('اتقرا: ' + code); return; }
  const it = Stock.find(code);
  if (it) { openSheet(it.name, V.stockItemSheet(S, it), 'المخزن'); return; }
  openSheet('صنف جديد', V.stockItemForm(), 'المخزن');
  const nb = document.getElementById('si-barcode');
  if (nb) nb.value = code;
  toast('مفيش صنف بالباركود ده، ضيفه دلوقتي');
}

/* ---------- backup ---------- */
async function doExport() {
  toast('بجهز النسخة…');
  const out = {
    app: 'daftar', version: 2, exportedAt: new Date().toISOString(),
    folders: S.folders, plans: S.plans,
    /* الحركات المتكررة والفواتير ببنود: من غيرهم الاسترجاع بيرجّع المحفظة بدونهم */
    recurring: S.recurring || [], invoices: S.invoices || [],
    customers: Company.state.customers, companyPlans: Company.state.plans,
    items: Stock.state.items, stockMoves: Stock.state.moves, returns: Stock.state.returns, priceHistory: Stock.state.prices,
    /* إعداداته كلها بتروح مع النسخة: الراتب والدورات والخط والتذكير ووضع التخزين.
       من غيرها الاسترجاع بيرجّع البيانات وبيسيب الإعدادات على الصفر. */
    meta: await (async () => {
      try { return (await DB.getAll('meta')) || []; } catch (e) { return []; }
    })(),
    entries: []
  };
  let unreadable = 0;
  let missingPhotos = 0;
  for (const e of S.entries) {
    const photos = [];
    for (const pid of e.photos || []) {
      const b64 = await Photos.toBase64(pid);
      /* صورة مكتوب رقمها ومش موجودة: بنعدها، والنسخة بتترفض بدل ما تتكتب ناقصة */
      if (b64) photos.push({ id: pid, dataUrl: 'data:image/jpeg;base64,' + b64 });
      else if (!(e.missingPhotos || []).includes(pid)) missingPhotos++;
    }
    /* the documents travel with their own bytes, not just their names */
    const docs = [];
    for (const d of e.docs || []) {
      let data = '';
      try { data = Native && typeof Native.docBase64 === 'function' ? Native.docBase64(d.id, d.ext) : ''; } catch (err) { data = ''; }
      /* a file we cannot read is counted, so the backup is refused instead of
         being written without his PDFs */
      if (!data && !d.missing) unreadable++;
      docs.push({ id: d.id, name: d.name, ext: d.ext, size: d.size, data });
    }
    out.entries.push({ ...e, photosData: photos, docsData: docs });
  }
  if (missingPhotos) {
    toast(`مش هعمل نسخة ناقصة: ${missingPhotos} صورة مش موجودة على الموبايل. امسح الصورة من السجل أو رجّعها، وجرّب تاني.`);
    return;
  }
  if (unreadable) {
    toast(Native
      ? `مش هعمل نسخة ناقصة: ${unreadable} ملف مش قادر أقرا محتواه. جرّب تاني.`
      : `النسخة الكاملة بالملفات بتتعمل من التطبيق على الموبايل. المتصفح مش بيشيل محتوى ${unreadable} ملف، فمش هعمل نسخة ناقصة.`);
    return;
  }
  const json = JSON.stringify(out);
  const filename = `daftar-${U.todayISO()}.json`;
  if (Native) {
    const path = Native.saveBackup(json, filename);
    if (!path) { toast('مش قادر أحفظ النسخة'); return; }
  } else {
    U.download(new Blob([json], { type: 'application/json' }), filename);
  }
  await DB.put('meta', { k: 'lastBackup', v: U.todayISO() });
  try {
    S.auto = Native && typeof Native.backupInfo === 'function' ? JSON.parse(Native.backupInfo() || '{}') : (S.auto || {});
  } catch (e) { /* the line falls back to the manual date */ }
  await load();
  render();
  toast('النسخة اتحفظت');
}

async function doImport(file) {
  await doImportText(await file.text());
}

/* Restoring a backup is all or nothing: every file is written first, then every
   row, and anything that fails undoes what it already wrote. A half-restored
   phone is worse than a refused file. */
function backupLooksSane(data) {
  if (!data || data.app !== 'daftar' || !Array.isArray(data.entries)) return false;
  const okEntry = (e) => e && typeof e.id === 'string' && e.id && typeof e.date === 'string' && e.date;
  if (!data.entries.every(okEntry)) return false;
  const okRow = (x) => x && typeof x.id === 'string' && x.id;
  if ((data.folders || []).some((f) => !okRow(f))) return false;
  if ((data.plans || []).some((p) => !okRow(p))) return false;
  return true;
}

async function undoImportedFiles(photoIds, docs) {
  for (const id of photoIds) { try { await Photos.remove(id); } catch (e) { /* best effort */ } }
  if (Native && typeof Native.docDelete === 'function') {
    for (const d of docs) { try { Native.docDelete(d.id, d.ext); } catch (e) { /* best effort */ } }
  }
}

async function doImportText(text) {
  let data = null;
  try { data = JSON.parse(text); } catch (e) { data = null; }
  if (!backupLooksSane(data)) { toast('الملف مش نسخة Ingobia صحيحة'); return; }

  const newFolders = (data.folders || []).filter((f) => !S.folders.some((x) => x.id === f.id));
  const newRecurring = (data.recurring || []).filter((r) => r && r.id && !(S.recurring || []).some((x) => x.id === r.id));
  const newInvoices = (data.invoices || []).filter((v) => v && v.id && !(S.invoices || []).some((x) => x.id === v.id));
  const newPlans = (data.plans || []).filter((p) => !S.plans.some((x) => x.id === p.id));
  const newEntries = data.entries.filter((e) => !S.entries.some((x) => x.id === e.id));
  const newCustomers = (data.customers || []).filter((c) => c && c.id && !Company.state.customers.some((x) => x.id === c.id));
  const newCompanyPlans = (data.companyPlans || []).filter((p) => p && p.id && !Company.state.plans.some((x) => x.id === p.id));
  const newItems = (data.items || []).filter((i) => i && i.id && !Stock.state.items.some((x) => x.id === i.id));
  const newMoves = (data.stockMoves || []).filter((m) => m && m.id && !Stock.state.moves.some((x) => x.id === m.id));
  const newReturns = (data.returns || []).filter((r) => r && r.id && !Stock.state.returns.some((x) => x.id === r.id));
  const newPrices = (data.priceHistory || []).filter((p) => p && p.id && !Stock.state.prices.some((x) => x.id === p.id));
  /* إعداداته اللي جوه النسخة: الراتب والدورات والخط والتذكير. مابنكتبش تاريخ آخر نسخة
     ولا وضع التخزين، دول بتوع الجهاز ده. */
  const KEEP_LOCAL_META = ['lastBackup', 'storageMode'];
  const newMeta = (Array.isArray(data.meta) ? data.meta : [])
    .filter((m) => m && typeof m.k === 'string' && !KEEP_LOCAL_META.includes(m.k));

  /* stage 1: the files. Nothing in the database is touched until every one is in. */
  const madePhotos = [];
  const madeDocs = [];
  const rows = [];
  let lostDocs = 0;
  let lostPhotos = 0;
  try {
    for (const e of newEntries) {
      const photos = [];
      for (const ph of e.photosData || []) {
        const b64 = String((ph && ph.dataUrl) || '').split(',')[1] || '';
        if (!b64) continue;
        /* a fresh id every time: an old backup can never overwrite a photo already on the phone */
        const nid = U.uid();
        /* صورة النسخة اللي مكتوبتش: السجل بيتسجل من غيرها، والنتيجة بتقول كام واحدة ضاعت */
        const mime = (/^data:([^;,]+)/.exec(String((ph && ph.dataUrl) || '')) || [])[1] || '';
        try { await Photos.fromBase64(nid, b64, mime); madePhotos.push(nid); photos.push(nid); }
        catch (err) { lostPhotos++; }
      }
      const docs = [];
      let hasDocData = false;
      for (const dd of e.docsData || []) {
        if (!dd) continue;
        if (dd.data) hasDocData = true;
        const nid = U.uid();
        let okDoc = false;
        if (Native && typeof Native.docSave === 'function' && dd.data) {
          try { okDoc = Native.docSave(nid, dd.ext, dd.data) === true; } catch (x) { okDoc = false; }
        }
        if (okDoc) {
          madeDocs.push({ id: nid, ext: dd.ext });
          docs.push({ id: nid, name: dd.name, ext: dd.ext, size: dd.size });
        } else {
          docs.push({ id: dd.id || nid, name: dd.name, ext: dd.ext, size: dd.size, missing: true });
          lostDocs++;
        }
      }
      const rest = Object.assign({}, e);
      delete rest.photosData;
      delete rest.docsData;
      rows.push(Object.assign(rest, { photos, docs: hasDocData ? docs : (e.docs || []) }));
    }
  } catch (err) {
    await undoImportedFiles(madePhotos, madeDocs);
    toast('مقدرتش أقرا ملفات النسخة، ومفيش حاجة اتغيرت');
    return;
  }

  /* stage 2: the rows, in one go, with the whole batch undone on the first refusal */
  const made = [];
  let failed = false;
  try {
    for (const f of newFolders) { if (await DB.put('folders', f) === false) throw new Error('save'); made.push(['folders', f.id]); }
    for (const c of newCustomers) { if (await DB.put('customers', c) === false) throw new Error('save'); made.push(['customers', c.id]); }
    for (const cp of newCompanyPlans) { if (await DB.put('companyPlans', cp) === false) throw new Error('save'); made.push(['companyPlans', cp.id]); }
    for (const it of newItems) { if (await DB.put('items', it) === false) throw new Error('save'); made.push(['items', it.id]); }
    for (const mv of newMoves) { if (await DB.put('stockMoves', mv) === false) throw new Error('save'); made.push(['stockMoves', mv.id]); }
    for (const r of newReturns) { if (await DB.put('returns', r) === false) throw new Error('save'); made.push(['returns', r.id]); }
    for (const ph of newPrices) { if (await DB.put('priceHistory', ph) === false) throw new Error('save'); made.push(['priceHistory', ph.id]); }
    for (const p of newPlans) { if (await DB.put('plans', p) === false) throw new Error('save'); made.push(['plans', p.id]); }
    for (const r of newRecurring) { if (await DB.put('recurring', r) === false) throw new Error('save'); made.push(['recurring', r.id]); }
    for (const v of newInvoices) { if (await DB.put('invoices', v) === false) throw new Error('save'); made.push(['invoices', v.id]); }
    for (const r of rows) { if (await DB.put('entries', r) === false) throw new Error('save'); made.push(['entries', r.id]); }
    for (const m of newMeta) { if (await DB.put('meta', m) === false) throw new Error('save'); }
  } catch (err) {
    failed = true;
  }
  if (failed) {
    for (const [store, id] of made.reverse()) { try { await DB.del(store, id); } catch (e) { /* best effort */ } }
    await undoImportedFiles(madePhotos, madeDocs);
    await load();
    render();
    toast('النسخة مترجعتش. مفيش حاجة اتغيرت.');
    return;
  }

  await load();
  render();
  const docPart = madeDocs.length ? ` و${madeDocs.length} ملف` : '';
  const lostPart = lostDocs ? ` (${lostDocs} ملف قديم كان اسمه بس ومفيش محتواه)` : '';
  const lostPhotoPart = lostPhotos ? ` · ${lostPhotos} صورة ماحفظتش ومش مع السجلات` : '';
  toast(`اترجعت ${rows.length} سجل و${madePhotos.length} صورة${docPart}${lostPart}${lostPhotoPart}`);
}

/* ---------- photo viewer ---------- */
function viewPhoto(pid) {
  const idq = U.esc(pid);
  /* العنوان بيقول الصورة دي إيه بالظبط، مش «الفاتورة» لكل حاجة */
  const owner = (S.entries || []).find((e) => (e.photos || []).indexOf(pid) >= 0);
  const head = !owner ? 'صورة'
    : owner.type === 'income' ? 'إيصال دخل'
      : owner.planId ? 'إيصال دفعة'
        : 'الفاتورة';
  /* shown in a browser tab too, so a tap answers in words instead of doing nothing */
  const tools = `<div class="actiongrid" style="margin-top:14px">
        <button class="btn btn-sm" type="button" data-act="savePhoto" data-id="${idq}">${V.icon.down} نزّلها على الموبايل</button>
        <button class="btn btn-sm" type="button" data-act="printPhoto" data-id="${idq}">${V.icon.copy} اطبع</button>
        <button class="btn btn-sm" type="button" data-act="sharePhoto" data-id="${idq}">${V.icon.share} شارك</button>
      </div>`;
  openSheet(head, `<div class="viewer"><img data-photo="${idq}" alt=""></div>${tools}`);
}

/* ---------- files that arrive from the picker or the share sheet ---------- */
function refuseText(r) {
  const n = r.name || '';
  if (r.error === 'type') return `«${n}» نوعه مش مقبول. المقبول PDF والصور والإكسل بس.`;
  if (r.error === 'size') return `«${n}» أكبر من ${Lim.maxMB} ميجا.`;
  if (r.error === 'image') return `«${n}» مقدرتش أقرا الصورة.`;
  return `«${n}» مقدرتش أقراه.`;
}

async function handleFiles(results, fromShare) {
  const ok = (results || []).filter((r) => r && !r.error);
  const bad = (results || []).filter((r) => r && r.error);
  if (bad.length) toast(bad.length === 1 ? refuseText(bad[0]) : `${bad.length} ملفات اترفضت (نوع غلط أو أكبر من ${Lim.maxMB} ميجا).`);
  if (!ok.length) { pendingUpload = null; return; }

  /* ملف العقد بيروح على خطة العميل على طول، من غير أي خطوة زيادة */
  if (pendingContract) {
    const planId = pendingContract;
    pendingContract = null;
    const cp = Company.plan(planId);
    if (!cp) { toast('مش لاقي القسط'); return; }
    let saved = 0;
    for (const r of ok) {
      const doc = { id: r.id, name: r.name || 'عقد', ext: r.ext || 'pdf', size: r.size || 0, at: U.todayISO() };
      try { await Company.addDoc(planId, doc); saved++; } catch (e) { /* بيفضل في العدّ */ }
    }
    await load();
    render();
    const c = Company.customer(cp.customerId);
    if (c) openSheet(c.name, V.customerSheet(S, c), 'شركة');
    toast(saved ? 'العقد اتحفظ على القسط' : 'مقدرتش أحفظ العقد');
    return;
  }
  if (pendingUpload && !document.getElementById('entryForm')) {
    const folderId = pendingUpload.folderId || null;
    pendingUpload = null;
    let wrote = 0;
    const lost = [];
    for (const r of ok) {
      const base = String(r.name || '').replace(/\.[^.]+$/, '') || U.fmtDate(U.todayISO());
      const entry = {
        id: U.uid(), title: base, amount: null, date: U.todayISO(), folderId, ref: '', notes: '',
        photos: r.kind === 'photo' ? [r.id] : [],
        docs: r.kind === 'doc' ? [{ id: r.id, name: r.name, ext: r.ext, size: r.size }] : [],
        type: 'payment', planId: null, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString()
      };
      /* كل ملف بيتفحص لوحده: قبل كده كان بيقول «اترفع ٣ ملفات» ولو واحد مااتكتبش */
      if (await DB.put('entries', entry) === false) lost.push(r.name || ''); else wrote++;
    }
    await load();
    render();
    if (lost.length) {
      toast(`${wrote} ${wrote === 1 ? 'ملف اترفع' : 'ملفات اترفعوا'}، و${lost.length} ماحفظوش`);
    } else {
      toast(wrote === 1 ? 'اترفع الملف' : `اترفع ${wrote} ملفات`);
    }
    return;
  }
  pendingUpload = null;
  if (!document.getElementById('entryForm')) openEntryForm({});
  for (const r of ok) {
    if (r.kind === 'photo') draftPhotos.push(r.id);
    else draftDocs.push({ id: r.id, name: r.name, ext: r.ext, size: r.size });
  }
  const grid = $('#photoGrid');
  if (grid) { grid.innerHTML = photoTiles(); Photos.hydrate(); }
  toast(fromShare ? 'الملف جاهز، كمّل البيانات واحفظ' : 'الملف اتضاف');
}

async function takeShared() {
  if (!Native || typeof Native.takeShared !== 'function') return;
  let list = [];
  try { list = JSON.parse(Native.takeShared() || '[]'); } catch (e) { list = []; }
  if (!list.length) return;
  pendingUpload = null;
  await handleFiles(list, true);
}
window.daftarCheckShared = () => { takeShared(); };
window.daftarFiles = (results) => { handleFiles(results, false); };

/* ---------- where data lives ---------- */
async function setStorageMode(mode) {
  if (!['local', 'cloud', 'both'].includes(mode)) return;
  await DB.put('meta', { k: 'storageMode', v: mode });
  await load();
  render();
  toast(mode === 'local' || CloudStore.ready ? 'اتحفظ اختيارك' : 'اتسجل اختيارك، والسحابة لسه مش متوصلة');
}

/* ---------- budget + csv ---------- */
async function saveBudget(form) {
  const ctx = sheetCtx || {};
  const f = S.folders.find((x) => x.id === ctx.id);
  if (!f) return;
  const raw = ((new FormData(form)).get('budget') || '').toString().replace(',', '.').trim();
  const val = raw === '' ? 0 : Number(raw);
  if (isNaN(val) || val < 0) { toast('اكتب مبلغ صحيح'); return; }
  f.budget = val;
  f.updatedAt = new Date().toISOString();
  closeSheet();
  await DB.put('folders', f);
  await load();
  render();
  toast(val > 0 ? 'اتحفظت الميزانية' : 'اتشالت الميزانية');
}

async function exportCsv() {
  const text = Reports.csv(S.entries, S.folders);
  const name = `ingobia-${U.todayISO()}.csv`;
  if (Native && typeof Native.saveText === 'function') {
    const ok = Native.saveText(name, 'text/csv', text);
    toast(ok ? 'اتنزل في مجلد التنزيلات، جوه فولدر Ingobia' : 'مقدرتش أنزّل الملف');
    return;
  }
  try {
    U.download(new Blob([text], { type: 'text/csv;charset=utf-8' }), name);
    toast('اتنزل الملف');
  } catch (err) { needApp(); }
}

/* ---------- actions ---------- */
async function shareEntry(id) {
  const e = S.entries.find((x) => x.id === id);
  if (!e) return;
  const text = `${e.title} — ${U.money(e.amount)} — ${U.fmtDate(e.date)}`;
  if (Native) {
    const pid = e.photos && e.photos[0];
    const b64 = pid ? await Photos.toBase64(pid) : '';
    try { Native.shareProof(b64, text); } catch (err) { toast('المشاركة مش متاحة'); }
    return;
  }
  try {
    const pid = e.photos && e.photos[0];
    if (pid && navigator.canShare) {
      const rec = await DB.get('photos', pid);
      const file = new File([rec.blob], 'ithbat.jpg', { type: 'image/jpeg' });
      if (navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], text });
        return;
      }
    }
    if (navigator.share) { await navigator.share({ text }); return; }
    needApp();
  } catch (err) {
    if (err && err.name === 'AbortError') return;
    needApp();
  }
}

function doIcs() {
  if (Native) { toast('التنبيهات شغالة جوه التطبيق'); return; }
  const active = S.plans.filter((p) => p.active !== false);
  if (!active.length) { toast('مفيش أقساط تضيفها'); return; }
  const ics = Ics.build(active);
  U.download(new Blob([ics], { type: 'text/calendar;charset=utf-8' }), 'daftar-installments.ics');
  toast('نزّل الملف، افتحه وضيفه للتقويم');
}

async function wipeAll() {
  /* كل مخزن بيتفحص لوحده: قبل كده ١١ مسح من غير أي فحص وبعدهم «اتمسح كله»،
     فلو واحد فشل الباقي بيتمسح واللي فاضل بيرجع تاني مع أول فتح. */
  const stores = ['entries', 'folders', 'plans', 'photos', 'meta', 'customers',
    'companyPlans', 'items', 'stockMoves', 'returns', 'priceHistory'];
  const stayed = [];
  for (const st of stores) {
    let ok = false;
    try { ok = await DB.clear(st) !== false; } catch (e) { ok = false; }
    if (!ok) stayed.push(st);
  }
  Sharing.reset();
  Friends.reset();
  let filesOk = true;
  if (Native && Native.wipeFiles) { try { filesOk = Native.wipeFiles() !== false; } catch (e) { filesOk = false; } }
  await load();
  S.tab = 'home';
  S.folder = null;
  render();
  if (stayed.length || !filesOk) {
    const what = stayed.length ? `${stayed.length} ${stayed.length === 1 ? 'جزء' : 'أجزاء'} من البيانات` : 'ملفات الصور';
    toast(`مش قادر أمسح ${what}. اللي اتمسح اتمسح، جرّب تاني`);
    return;
  }
  toast('اتمسح كله');
}

/* ---------- events ---------- */
const clickAction = async (ev) => {
  const nav = ev.target.closest('[data-tab]');
  if (nav && (nav.classList.contains('tab') || nav.classList.contains('row') || nav.classList.contains('world') || nav.classList.contains('drawer-item'))) {
    S.tab = nav.dataset.tab;
    if (nav.classList.contains('drawer-item')) closeDrawer();
    if (S.tab !== 'archive') { S.folder = null; S.q = ''; }
    if (document.getElementById('sheet') && !document.getElementById('sheet').hidden) closeSheet();
    render();
    return;
  }
  const t = ev.target.closest('[data-act]');
  if (!t) return;
  const act = t.dataset.act;
  const id = t.dataset.id;
  const kind = t.dataset.kind;

  switch (act) {
    case 'addHere': await openAddFor(S.tab); break;
    case 'sayParse': await sayParse(); break;
    case 'sayCreateCat': await sayCreateCat(); break;
    case 'saySaveAll': await saySaveAll(); break;
    case 'saySkipCat': await saySkipCat(); break;
    case 'sayBack': sayCtx = null; openEntryForm(); break;
    case 'newTask': openSheet('مهمة جديدة', V.taskForm(S), 'مهامي'); break;
    case 'openTask': {
      const tk = Tasks.get(id);
      if (tk) openSheet(tk.title, V.taskForm(S, tk), 'مهامي');
      break;
    }
    case 'taskDone': {
      const tk = Tasks.get(id);
      if (!tk) break;
      if (await Tasks.setDone(id, !tk.done)) {
        await load();
        render();
        syncReminders();
        toast(tk.done ? 'رجعت للمهام' : 'خلصت');
      } else toast('مقدرتش أحفظ، جرّب تاني');
      break;
    }
    case 'delTask': {
      if (t.dataset.armed !== '1') { t.dataset.armed = '1'; t.innerHTML = `${V.icon.trash} متأكد؟ اضغط تاني`; break; }
      const tk = Tasks.get(id);
      if (!tk) break;
      if (!(await Trash.put('tasks', tk))) { toast('مقدرتش أمسحها، جرّب تاني'); break; }
      if (!(await Tasks.del(id))) { await Trash.forget('tasks', id); toast('مقدرتش أمسحها، جرّب تاني'); break; }
      closeSheet();
      await load();
      render();
      syncReminders();
      toast('اتمسحت · في السلة 3 أيام');
      break;
    }
    case 'taskSayParse': await taskSayParse(); break;
    case 'stockSayParse': await stockSayParse(); break;
    case 'stockSayAddItem': openSheet('صنف جديد', V.stockItemForm({ name: t.dataset.name || '' }), 'المخزن'); break;
    case 'taskSound': {
      const u = document.getElementById('t-sound');
      const n = document.getElementById('t-soundname');
      if (u) u.value = '';
      if (n) n.value = '';
      document.querySelectorAll('[data-act="taskSound"]').forEach((c) => c.classList.add('on'));
      document.querySelectorAll('[data-act="taskSoundPick"]').forEach((c) => { c.classList.remove('on'); c.textContent = 'اختار نغمة من جهازك'; });
      break;
    }
    case 'taskSoundPick':
      if (!hasNative('pickTaskSound')) { needApp(); break; }
      Native.pickTaskSound();
      break;
    case 'taskSoundTest': {
      if (!hasNative('testTaskSound')) { needApp(); break; }
      const u = document.getElementById('t-sound');
      Native.testTaskSound(u ? u.value : '');
      toast('بعتلك تنبيه تجربة بالنغمة دي');
      break;
    }
    case 'openTrash': openSheet('سلة المهملات', V.trashSheet(), 'السلة'); break;
    case 'trashRestore': {
      const res = await Trash.restore(id);
      if (!res.ok) { toast(res.reason || 'مقدرتش أرجّعها'); break; }
      await load();
      render();
      syncReminders();
      openSheet('سلة المهملات', V.trashSheet(), 'السلة');
      toast('رجعت زي ما كانت');
      break;
    }
    case 'trashEmpty': {
      if (t.dataset.armed !== '1') { t.dataset.armed = '1'; t.innerHTML = `${V.icon.trash} متأكد؟ ده مسح نهائي`; break; }
      const n = await Trash.clearAll();
      await load();
      render();
      openSheet('سلة المهملات', V.trashSheet(), 'السلة');
      toast('اتمسح ' + n + ' من السلة خلاص');
      break;
    }
    case 'newEntry':
      /* من جوه المخزن، «سجل حركة» بتاعة المحفظة مالهاش معنى: الشيت بيبقى شيت المخزن */
      if (S.tab === 'store') { openSheet('حركة مخزن', V.stockMoveStart(S), 'المخزن'); break; }
      openEntryForm();
      break;
    case 'newEntryInFolder': openEntryForm({ folderName: (V.folderOf(S, id) || {}).name || '' }); break;
    case 'openEntry': openEntryDetail(id); break;
    case 'openFile': openFileSheet(id); break;
    case 'newInvoice': openInvoiceForm(); break;
    case 'openRecurring': openRecurring(); break;
    case 'recurToggle': {
      const r = (S.recurring || []).filter((x) => x.id === id)[0];
      if (!r) break;
      r.active = r.active === false;
      if (r.active && !r.nextDue) r.nextDue = recurFirstDue(r);
      await DB.put('recurring', r);
      await load();
      openRecurring();
      render();
      toast(r.active ? 'شغّلتها' : 'وقفتها');
      break;
    }
    case 'recurDel': {
      const r = (S.recurring || []).filter((x) => x.id === id)[0];
      if (!r) break;
      if (!(await Trash.put('recurring', r))) { toast('مقدرتش أحطها في السلة، فمفيش حاجة اتمسحت'); break; }
      if (await DB.del('recurring', id) === false) { await Trash.forget('recurring', id); toast('مامسحتش، جرّب تاني'); break; }
      S.recurring = S.recurring.filter((x) => x.id !== id);
      openRecurring();
      render();
      toast('اتمسحت، والحركات اللي اتسجلت قبل كده فضلت');
      break;
    }
    case 'undoDelete': await undoDelete(); break;
    case 'invKind': {
      invKind = id || '';
      const hintEl = document.getElementById('iv-hint');
      if (hintEl) {
        hintEl.textContent = invKind === 'out' ? 'بتتسجل مصروف في المحفظة وتتحسب في مصاريف الشهر.'
          : invKind === 'in' ? 'بتتسجل دخل في المحفظة وتتحسب في دخل الشهر.'
          : 'بتتحفظ في الملفات ومتتحسبش في أي إجمالي.';
      }
      document.querySelectorAll('#iv-kind .chip').forEach((c) => c.classList.toggle('on', (c.getAttribute('data-id') || '') === invKind));
      const w = document.getElementById('iv-amountWrap');
      if (w) w.hidden = invKind === '';
      if (invKind !== '') { const a = document.getElementById('iv-amount'); if (a) setTimeout(() => a.focus(), 120); }
      break;
    }
    case 'invNewFolder': {
      const nm = prompt('اسم الفولدر الجديد');
      if (!nm || !nm.trim()) break;
      const fid = await resolveFolder(nm.trim());
      const sel = document.getElementById('iv-folder');
      if (sel && fid) sel.innerHTML = '<option value="">بدون فولدر</option>' + S.folders.map((f) => `<option value="${U.esc(f.id)}"${f.id === fid ? ' selected' : ''}>${U.esc(f.name)}</option>`).join('');
      break;
    }
    case 'openLinkedEntry': closeSheet(); setTimeout(() => openEntryDetail(id), 260); break;
    case 'closeSheet': closeSheet(); break;
    case 'shoot': $('#camInput').click(); break;
    case 'gallery': $('#galInput').click(); break;
    case 'rmPhoto': draftPhotos = draftPhotos.filter((p) => p !== id); $('#photoGrid').innerHTML = photoTiles(); Photos.hydrate(); break;
    case 'pickType': {
      const invBox = document.getElementById('hint-invoice');
      const invChip = document.querySelector('.hint-q[data-id="invoice"]');
      const nextHint = invoiceHintFor(id);
      if (invBox) { invBox.setAttribute('data-text', nextHint); const sp = invBox.querySelector('span'); if (sp) sp.textContent = nextHint; }
      if (invChip) invChip.setAttribute('data-text', nextHint);
      const form = document.getElementById('entryForm');
      if (!form) break;
      const ctx = sheetCtx || {};
      const keep = {
        amount: (document.getElementById('f-amount') || {}).value || '',
        date: (document.getElementById('f-date') || {}).value || '',
        title: (document.getElementById('f-title') || {}).value || '',
        notes: (document.getElementById('f-notes') || {}).value || '',
        ref: (document.getElementById('f-ref') || {}).value || '',
        from: (document.getElementById('f-from') || {}).value || '',
        to: (document.getElementById('f-to') || {}).value || ''
      };
      const pre = Object.assign({}, ctx.pre || {}, keep, { type: id });
      sheetCtx = { kind: 'entry', pre, entry: ctx.entry || null, opId: ctx.opId, payCount: ctx.payCount };
      openSheet(ctx.entry ? 'تعديل الحركة' : 'حركة جديدة', entryFormHTML(pre, ctx.entry || null), 'محفظتي');
      break;
    }
    case 'pickCat': {
      const form = document.getElementById('entryForm');
      if (!form) break;
      form.querySelectorAll('.cattile').forEach((b) => b.classList.toggle('on', b.dataset.id === id));
      const hidden = form.querySelector('input[name="category"]');
      if (hidden) hidden.value = id || '';
      break;
    }
    case 'toggleAllCats': {
      const grid = document.getElementById('catAll');
      if (!grid) break;
      const open = grid.classList.toggle('compact') === false;
      const b = document.querySelector('[data-act="toggleAllCats"]');
      if (b) b.textContent = open ? 'أقل' : 'كل الفئات (' + grid.querySelectorAll('.cattile').length + ')';
      break;
    }
    case 'toggleDetails': {
      const body = document.getElementById('detailsBody');
      if (!body) break;
      body.hidden = !body.hidden;
      t.setAttribute('aria-expanded', body.hidden ? 'false' : 'true');
      break;
    }
    case 'invToggle': {
      const box = document.getElementById('invBox');
      const btn = document.querySelector('[data-act="invToggle"]');
      if (!box) break;
      box.hidden = !box.hidden;
      if (btn) btn.setAttribute('aria-expanded', box.hidden ? 'false' : 'true');
      break;
    }
    case 'proofMenu': {
      const pick = document.getElementById('proofPick');
      if (pick) pick.hidden = !pick.hidden;
      break;
    }
    case 'dateQuick': { const d = $('#f-date'); if (d) { d.value = U.addDays(U.todayISO(), Number(id)); d.dispatchEvent(new Event('input', { bubbles: true })); } break; }
    case 'gotoPlans': S.tab = 'plans'; render(); break;
    case 'gotoArchive': S.tab = 'archive'; render(); break;
    case 'openFolder': S.tab = 'archive'; S.folder = id; S.q = ''; render(); break;
    case 'clearFolder': S.folder = null; render(); break;
    case 'pickMonth': S.monthFilter = id || null; S.limit = 50; render(); break;
    case 'editEntry': { const e = S.entries.find((x) => x.id === id); if (e) openEntryForm({}, e); break; }
    case 'moveEntry': moveCopySheet(id, 'move'); break;
    case 'copyEntry': moveCopySheet(id, 'copy'); break;
    case 'shareEntry': await shareEntry(id); break;
    case 'pickFolder': { const ctx = sheetCtx || {}; await doMoveCopy(ctx.id, id || null, ctx.mode); break; }
    case 'pickNewFolder': {
      const name = ($('#f-newfolder') || {}).value || '';
      if (!name.trim()) { toast('اكتب اسم الفولدر'); break; }
      const fid = await resolveFolder(name);
      const ctx = sheetCtx || {};
      await doMoveCopy(ctx.id, fid, ctx.mode);
      break;
    }
    case 'delEntry': {
      if (t.dataset.armed === '1') {
        const e = S.entries.find((x) => x.id === id);
        if (e) {
          let blocked = false;
          for (const d of e.docs || []) {
            if (!Native) continue;
            let gone = false;
            try { gone = Native.docDelete(d.id, d.ext) !== false; } catch (x) { gone = false; }
            if (!gone) blocked = true;
          }
          if (blocked) { toast('مقدرتش أمسح ملف من الموبايل، فسجلت الحركة زي ما هي'); t.dataset.armed = '0'; break; }
          if (!(await Trash.put('entries', e))) { toast('مقدرتش أحط الحركة في السلة، فمفيش حاجة اتمسحت'); t.dataset.armed = '0'; break; }
          if (await DB.del('entries', id) === false) {
            await Trash.forget('entries', id);
            toast('مقدرتش أمسح الحركة، جرّب تاني');
            t.dataset.armed = '0';
            break;
          }
          /* الصور والملفات بتفضل 7 ثواني: لو ضغط «تراجع» الحركة بترجع كاملة.
             لو ماضغطش، بننضفها بعد كده. */
          if (lastDeleted) await purgeDeleted();
          lastDeleted = { entry: JSON.parse(JSON.stringify(e)) };
          clearTimeout(undoPurgeTimer);
          undoPurgeTimer = setTimeout(() => { purgeDeleted(); }, 7000);
          /* a payment that is gone must not leave its due looking paid */
          if (e.planId) {
            const plan = S.plans.find((x) => x.id === e.planId);
            if (plan) {
              /* المدفوع بيتحسب من الحركات اللي فاضلة، فالدفعة اللي اتمسحت مابتسيبش أثرها */
              const rest = (S.entries || []).filter((x) => x.id !== e.id && x.planId === e.planId);
              const next = Plans.recompute(plan, rest);
              if (next.active === false && Plans.unpaid(next).length) next.active = true;
              if (await DB.put('plans', next) === false) toast('الحركة اتمسحت، بس القسط لسه زي ما هو. جرّب تاني');
            }
          }
        }
        await load();
        render();
        toastUndo('اتمسحت');
      } else {
        t.dataset.armed = '1';
        t.innerHTML = `${V.icon.trash} متأكد؟ اضغط تاني`;
      }
      break;
    }
    case 'hintDone': await hintDone(id); break;
    case 'hintAgain': {
      const q = document.querySelector('.hint-q[data-id="' + id + '"]');
      const box = document.createElement('div');
      box.className = 'hintbox';
      box.id = 'hint-' + id;
      const words = (q && q.getAttribute('data-text')) || HINT_TEXT[id] || '';
      box.setAttribute('data-text', words);
      box.innerHTML = '<span>' + U.esc(words) + '</span><button class="hint-x" type="button" data-act="hintDone" data-id="' + id + '" aria-label="تمام">×</button>';
      if (q && q.parentElement) q.replaceWith(box); else toast(words);
      break;
    }
    case 'docTidy': {
      const row = document.querySelector('[data-doc="' + id + '"]');
      if (!row) break;
      const box = row.querySelector('.docfile-fields');
      const btn = row.querySelector('.doc-tidy');
      if (!box) break;
      const open = box.hidden;
      box.hidden = !open;
      row.classList.toggle('open', open);
      if (btn) btn.textContent = open ? 'تم' : 'رتّبها';
      break;
    }
    case 'docNewFolder': {
      const nm = prompt('اسم الفولدر الجديد');
      if (!nm || !nm.trim()) break;
      const fid = await resolveFolder(nm.trim());
      const d = draftDocs.find((x) => x.id === id);
      const row = document.querySelector('[data-doc="' + id + '"]');
      if (!fid || !d) { toast('مقدرتش أعمل الفولدر'); break; }
      d.folderId = fid;
      if (row) {
        const sel = row.querySelector('[data-doc-folder]');
        if (sel) {
          if (!Array.from(sel.options).some((o) => o.value === fid)) {
            const o = document.createElement('option');
            o.value = fid; o.textContent = nm.trim(); sel.appendChild(o);
          }
          sel.value = fid;
        }
      }
      toast('اتعمل الفولدر والفاتورة هتتحفظ فيه');
      break;
    }
    case 'newFolder': {
      const name = prompt('اسم الفولدر');
      if (name && name.trim()) { await resolveFolder(name); await load(); render(); toast('اتعمل الفولدر'); }
      break;
    }
    case 'renameFolder': {
      const f = V.folderOf(S, id);
      if (!f) break;
      const name = prompt('الاسم الجديد', f.name);
      if (name && name.trim()) { f.name = name.trim(); await DB.put('folders', f); await load(); render(); toast('اتغير الاسم'); }
      break;
    }
    case 'delFolder': {
      const f = S.folders.find((x) => x.id === id);
      if (!f) break;
      if (t.dataset.armed !== '1') { t.dataset.armed = '1'; t.textContent = 'متأكد؟ الحركات هتنقل لـ«حاجة تانية»'; break; }
      let target = S.folders.find((x) => x.name === 'حاجة تانية' && x.id !== f.id);
      if (!target) {
        target = { id: U.uid(), name: 'حاجة تانية', budget: 0, createdAt: new Date().toISOString() };
        if (await DB.put('folders', target) === false) { toast('مقدرتش أعمل فولدر «حاجة تانية»، والفولدر زي ما هو'); break; }
      }
      /* the folder is only deleted once every record inside it has really moved */
      let moved = 0, stuck = 0;
      for (const e of S.entries.filter((x) => x.folderId === f.id)) {
        /* فواتير الحركة اللي كانت في الفولدر ده تتنقل معاها، وإلا تفضل معلقة على فولدر مش موجود */
        const docs = (e.docs || []).map((d) => (d.folderId === f.id ? Object.assign({}, d, { folderId: target.id }) : d));
        const copy = Object.assign({}, e, { folderId: target.id, docs, updatedAt: new Date().toISOString() });
        if (await DB.put('entries', copy) === false) stuck++; else moved++;
      }
      for (const pl of S.plans.filter((x) => x.folderId === f.id)) {
        const copy = Object.assign({}, pl, { folderId: target.id });
        if (await DB.put('plans', copy) === false) stuck++;
      }
      if (stuck) {
        await load();
        render();
        toast(`مقدرتش أنقل ${stuck} حاجة، فالفولدر زي ما هو ومفيش حاجة اتمسحت`);
        break;
      }
      if (!(await Trash.put('folders', f))) {
        await load();
        render();
        toast('مقدرتش أحط الفولدر في السلة، فمفيش حاجة اتمسحت');
        break;
      }
      if (await DB.del('folders', f.id) === false) {
        await Trash.forget('folders', f.id);
        await load();
        render();
        toast('مقدرتش أمسح الفولدر، جرّب تاني');
        break;
      }
      closeSheet();
      S.folder = null;
      await load();
      render();
      toast(moved ? `اتمسح الفولدر، و${moved} حركة اتنقلت لـ«حاجة تانية»` : 'اتمسح الفولدر');
      break;
    }
    /* ---------- النوت ---------- */
    case 'newNote': {
      await Notes.ensure();
      const n = Notes.blank();
      n.color = Notes.state.color == null ? 0 : Notes.state.color;
      noteDraft = n;
      openSheet('نوتة جديدة', Notes.editor(n), 'النوت');
      noteFocus();
      break;
    }
    case 'openNote': {
      await Notes.ensure();
      const n = Notes.byId(id);
      if (!n) { toast('النوتة دي مش موجودة'); break; }
      noteDraft = Object.assign({}, n, { items: Notes.itemsOf(n).map((i) => Object.assign({}, i)) });
      openSheet(n.inTrash ? 'نوتة في السلة' : 'نوتة', Notes.editor(noteDraft), 'النوت');
      break;
    }
    case 'noteType': {
      if (!noteDraft) break;
      await noteFlush();
      noteDraft.type = id === 'check' ? 'check' : 'text';
      if (noteDraft.type === 'check' && !Notes.itemsOf(noteDraft).length) noteDraft.items = [{ t: '', done: false }];
      await Notes.save(noteDraft);
      openSheet('نوتة', Notes.editor(noteDraft), 'النوت');
      break;
    }
    case 'noteItemAdd': {
      if (!noteDraft) break;
      noteDraft.items = Notes.itemsOf(noteDraft).concat([{ t: '', done: false }]);
      await Notes.save(noteDraft);
      openSheet('نوتة', Notes.editor(noteDraft), 'النوت');
      const rows = document.querySelectorAll('[data-noteitem]');
      const last = rows[rows.length - 1];
      if (last) last.focus();
      break;
    }
    case 'noteItemDel': {
      if (!noteDraft) break;
      await noteFlush();
      noteDraft.items = Notes.itemsOf(noteDraft).filter((x, i) => i !== Number(id));
      await Notes.save(noteDraft);
      openSheet('نوتة', Notes.editor(noteDraft), 'النوت');
      break;
    }
    case 'noteCheck': {
      if (!noteDraft) break;
      const it = Notes.itemsOf(noteDraft)[Number(id)];
      if (!it) break;
      it.done = !it.done;
      await Notes.save(noteDraft);
      openSheet('نوتة', Notes.editor(noteDraft), 'النوت');
      break;
    }
    case 'notePickColor': {
      if (!noteDraft) break;
      await noteFlush();
      noteDraft.color = Number(id) || 0;
      await Notes.save(noteDraft);
      openSheet('نوتة', Notes.editor(noteDraft), 'النوت');
      break;
    }
    case 'noteColorName': {
      if (!noteDraft) break;
      const cid = String(Number(noteDraft.color) || 0);
      const cur = Notes.state.names[cid] || Notes.colorOf(noteDraft).name;
      openSheet('اسم اللون', `<p class="hint" style="margin-top:0">الاسم ده بيظهر في الفلاتر وبيتحفظ على الجهاز.</p>
        <input class="input" id="colorNameInput" value="${U.esc(cur)}" placeholder="بيت، شغل، فلوس">
        <button class="btn btn-primary btn-block" type="button" data-act="noteColorNameSave" style="margin-top:12px">احفظ الاسم</button>`, 'النوت');
      const inp = document.getElementById('colorNameInput');
      if (inp) inp.focus();
      break;
    }
    case 'noteColorNameSave': {
      const inp = document.getElementById('colorNameInput');
      const val = inp ? String(inp.value || '').trim() : '';
      if (!noteDraft || !val) { toast('اكتب اسم للون الأول'); break; }
      const cid = String(Number(noteDraft.color) || 0);
      const names = Object.assign({}, Notes.state.names);
      names[cid] = val;
      await Notes.setNames(names);
      openSheet('نوتة', Notes.editor(noteDraft), 'النوت');
      await load(); render();
      toast('اسم اللون اتغير');
      break;
    }
    case 'noteReminder': {
      if (!noteDraft) break;
      const r = noteDraft.reminder || {};
      const day = String(r.at || '').slice(0, 10) || U.todayISO();
      openSheet('تذكير النوتة', `<p class="hint" style="margin-top:0">يوم كامل، أو وقت محدد. المنبه بيرن حتى والتطبيق مقفول.</p>
        <label class="tiny">اليوم</label>
        <input class="input" id="noteRemDay" type="date" value="${U.esc(day)}">
        <label class="tiny" style="margin-top:8px">الوقت (سيبه فاضي ليوم كامل)</label>
        <input class="input" id="noteRemTime" type="time" value="${U.esc(r.time || '')}">
        <button class="btn btn-primary btn-block" type="button" data-act="noteRemSave" style="margin-top:12px">احفظ التذكير</button>
        <button class="btn btn-quiet btn-block" type="button" data-act="noteRemPin" style="margin-top:8px">ثبّتها في شريط الحالة</button>
        ${r.at ? '<button class="btn btn-quiet btn-block" type="button" data-act="noteRemClear" style="margin-top:8px">شيل التذكير</button>' : ''}`, 'النوت');
      break;
    }
    case 'noteRemSave': {
      if (!noteDraft) break;
      const day = (document.getElementById('noteRemDay') || {}).value || '';
      const time = (document.getElementById('noteRemTime') || {}).value || '';
      if (!day) { toast('اختار اليوم'); break; }
      await noteFlush();
      noteDraft.reminder = { at: day, time: time || '' };
      await Notes.save(noteDraft);
      syncReminders();
      openSheet('نوتة', Notes.editor(noteDraft), 'النوت');
      toast(time ? 'التذكير اتظبط الساعة ' + time : 'التذكير اتظبط يوم ' + U.fmtDate(day));
      break;
    }
    case 'noteRemPin': {
      if (!noteDraft) break;
      await noteFlush();
      noteDraft.reminder = { type: 'pinned' };
      await Notes.save(noteDraft);
      pinNote(noteDraft);
      openSheet('نوتة', Notes.editor(noteDraft), 'النوت');
      toast('النوتة اتثبتت في شريط الحالة');
      break;
    }
    case 'noteRemClear': {
      if (!noteDraft) break;
      await noteFlush();
      noteDraft.reminder = null;
      await Notes.save(noteDraft);
      unpinNote(noteDraft);
      syncReminders();
      openSheet('نوتة', Notes.editor(noteDraft), 'النوت');
      break;
    }
    case 'noteImport': {
      await Notes.ensure();
      openSheet('استيراد من ColorNote', `<p class="hint" style="margin-top:0">اختار ملف النسخة الاحتياطية بتاع ColorNote والباسورد بتاعه. الملف بيتقري على تليفونك: مفيش أي حاجة بتطلع منه على النت.</p>
        <label class="tiny">باسورد النسخة الاحتياطية</label>
        <input class="input" id="cnPassword" type="text" inputmode="numeric" placeholder="0000" autocomplete="off">
        <p class="tiny">لو مسيبه فاضي، بنجرب 0000 اللي ColorNote بيحطها لوحده.</p>
        <button class="btn btn-primary btn-block" type="button" data-act="cnPick" style="margin-top:12px">اختار الملف</button>
        <p class="tiny" style="margin-top:10px">الملاحظات المقفولة بتتخطى، والتقرير بيقول عددها بس من غير أي محتوى.</p>`, 'النوت');
      break;
    }
    case 'cnPick': { pickColorNoteFile(); break; }
    case 'cnTrial': { if (cnCtx) await cnImport(cnCtx.rows, true); break; }
    case 'cnAll': { if (cnCtx) await cnImport(cnCtx.rows, false); break; }
    case 'cnClearTrial': {
      const trial = Notes.state.list.filter((n) => n.trial);
      for (const n of trial) await Notes.hardDelete(n.id);
      await load();
      render();
      toast(trial.length ? 'اتمسحت ' + trial.length + ' ملاحظة تجربة' : 'مفيش ملاحظات تجربة');
      break;
    }
    case 'noteActive': {
      if (!noteDraft) break;
      await noteFlush();
      noteDraft.active = !noteDraft.active;
      await Notes.save(noteDraft);
      openSheet('نوتة', Notes.editor(noteDraft), 'النوت');
      toast(noteDraft.active ? 'تمام، هقرا النوتة وأقترح' : 'الاقتراحات اتقفلت للنوتة دي');
      break;
    }
    case 'suggAdd': {
      const c = suggCard(id);
      if (!c) { toast('الاقتراح ده اتغير، شوف النوتة تاني'); break; }
      suggCtx = { key: c.key, card: c };
      openSheet(c.kind === 'expense' ? 'قبل ما تتسجل' : 'قبل ما يتعمل', `<p class="hint" style="margin-top:0">${c.kind === 'expense' ? 'دي حركة في الفلوس. مش هتتسجل غير لما توافق.' : 'ده منبه في المهام. مش هيتعمل غير لما توافق.'}</p>
        <div class="card" style="padding:14px 16px"><b>${U.esc(suggWhat(c))}</b></div>
        <button class="btn btn-primary btn-block" type="button" data-act="suggYes" style="margin-top:12px">${c.kind === 'expense' ? 'أيوه، سجّلها' : 'أيوه، اعمله'}</button>
        <button class="btn btn-quiet btn-block" type="button" data-act="suggEdit" data-id="${U.esc(c.key)}" style="margin-top:8px">عدّل الأول</button>
        <button class="btn btn-quiet btn-block" type="button" data-act="suggBack" style="margin-top:8px">رجوع للنوتة</button>`, 'النوت');
      break;
    }
    case 'suggYes': {
      const c = suggCtx && suggCtx.card;
      if (!c) { toast('مفيش اقتراح مفتوح'); break; }
      if (!await suggMake(c)) { toast('ماحصلش، جرّب تاني'); break; }
      await suggDone(c);
      break;
    }
    case 'suggBack': {
      if (!noteDraft) break;
      openSheet('نوتة', Notes.editor(noteDraft), 'النوت');
      break;
    }
    case 'suggIgnore': {
      const c = suggCard(id);
      if (!c) { toast('الاقتراح ده اتغير، شوف النوتة تاني'); break; }
      Notes.decide(noteDraft, c.key, 'ignored');
      await noteFlush();
      openSheet('نوتة', Notes.editor(noteDraft), 'النوت');
      toast(c.kind === 'ask' ? 'تمام' : 'الاقتراح اتشال');
      break;
    }
    case 'suggEdit': {
      const c = suggCard(id) || (suggCtx && suggCtx.card);
      if (!c) { toast('الاقتراح ده اتغير، شوف النوتة تاني'); break; }
      suggCtx = { key: c.key, card: c };
      if (c.kind === 'expense') {
        openSheet('عدّل الحركة', `<label class="tiny">المبلغ</label>
          <input class="input" id="suggAmount" type="number" inputmode="decimal" value="${U.esc(U.plainNum(c.amount))}">
          <label class="tiny" style="margin-top:8px">الفئة</label>
          <select class="input" id="suggCat"><option value="">من غير فئة</option>${S.folders.map((f) => `<option value="${U.esc(f.name)}"${f.name === c.catName ? ' selected' : ''}>${U.esc(f.name)}</option>`).join('')}</select>
          <label class="tiny" style="margin-top:8px">اليوم</label>
          <input class="input" id="suggDay" type="date" value="${U.esc(c.date)}">
          <button class="btn btn-primary btn-block" type="button" data-act="suggSave" style="margin-top:12px">سجّلها</button>
          <button class="btn btn-quiet btn-block" type="button" data-act="suggBack" style="margin-top:8px">رجوع</button>`, 'النوت');
      } else {
        openSheet('عدّل المنبه', `<label class="tiny">اسم المنبه</label>
          <input class="input" id="suggTitle" value="${U.esc(c.title || '')}">
          <label class="tiny" style="margin-top:8px">اليوم</label>
          <input class="input" id="suggDay" type="date" value="${U.esc(c.date)}">
          <label class="tiny" style="margin-top:8px">الوقت</label>
          <input class="input" id="suggTime" type="time" value="${U.esc(c.time || '09:00')}">
          <button class="btn btn-primary btn-block" type="button" data-act="suggSave" style="margin-top:12px">اعمل المنبه</button>
          <button class="btn btn-quiet btn-block" type="button" data-act="suggBack" style="margin-top:8px">رجوع</button>`, 'النوت');
      }
      break;
    }
    case 'suggSave': {
      const c = suggCtx && suggCtx.card;
      if (!c) { toast('مفيش اقتراح مفتوح'); break; }
      const day = (document.getElementById('suggDay') || {}).value || '';
      if (!day) { toast('اختار اليوم'); break; }
      const next = Object.assign({}, c, { date: day });
      if (c.kind === 'expense') {
        const amt = Number((document.getElementById('suggAmount') || {}).value);
        if (!amt || amt <= 0) { toast('اكتب المبلغ'); break; }
        next.amount = amt;
        const sel = document.getElementById('suggCat');
        next.catName = sel ? String(sel.value || '') : c.catName;
      } else {
        const ti = document.getElementById('suggTitle');
        const tm = document.getElementById('suggTime');
        next.title = String((ti && ti.value) || c.title || '').trim() || c.title;
        next.time = String((tm && tm.value) || c.time || '09:00');
      }
      suggCtx = { key: c.key, card: next };
      if (!await suggMake(next)) { toast('ماحصلش، جرّب تاني'); break; }
      await suggDone(c);
      break;
    }
    case 'noteArchive': {
      const n = Notes.byId(id) || noteDraft;
      if (!n) break;
      if (noteDraft && noteDraft.id === n.id) await noteFlush();
      const fresh = Notes.byId(n.id) || n;
      fresh.archived = !fresh.archived;
      await Notes.save(fresh);
      if (noteDraft && noteDraft.id === fresh.id) noteDraft.archived = fresh.archived;
      closeSheet();
      await load(); render();
      toast(fresh.archived ? 'النوتة راحت الأرشيف' : 'النوتة رجعت للقايمة');
      break;
    }
    case 'noteDelete': {
      const n = Notes.byId(id);
      if (!n) break;
      if (n.inTrash) {
        await Notes.hardDelete(n.id);
        closeSheet();
        await load(); render();
        toast('النوتة اتمسحت خلاص');
      } else {
        await Notes.toTrash(n.id);
        closeSheet();
        await load(); render();
        toast('النوتة راحت السلة، وهتتنضف بعد 3 أيام');
      }
      break;
    }
    case 'noteRestore': {
      await Notes.restore(id);
      await load(); render();
      toast('النوتة رجعت');
      break;
    }
    case 'noteShare': {
      const n = Notes.byId(id) || noteDraft;
      if (!n) break;
      try {
        await shareNoteText(Notes.asText(n));
      } catch (e) { toast('مقدرتش أفتح المشاركة، جرّب تاني'); }
      break;
    }
    case 'noteColor': {
      Notes.state.color = id === '' ? null : Number(id);
      render();
      break;
    }
    case 'noteSort': {
      const ids = Notes.SORTS.map((x) => x.id);
      Notes.state.sort = ids[(ids.indexOf(Notes.state.sort) + 1) % ids.length];
      await Notes.setPrefs();
      render();
      break;
    }
    case 'noteView': {
      const ids = Notes.VIEWS.map((x) => x.id);
      Notes.state.view = ids[(ids.indexOf(Notes.state.view) + 1) % ids.length];
      await Notes.setPrefs();
      render();
      break;
    }
    case 'noteTrash': {
      Notes.state.trash = !Notes.state.trash;
      render();
      break;
    }
    case 'newPlan': openPlanForm(); break;
    case 'editPlan': { const p = S.plans.find((x) => x.id === id); if (p) openPlanForm(p); break; }
    case 'payPlan': {
      const p = S.plans.find((x) => x.id === id);
      if (!p) break;
      const offer = Plans.offer(p, U.todayISO());
      if (offer.lateCount > 1) { sheetCtx = { kind: 'payCount', planId: p.id }; openSheet('بتدفع كام قسط؟', V.payCountSheet(p, offer)); break; }
      startPayment(p, 1);
      break;
    }
    case 'fillOwed': {
      const box = document.getElementById('f-amount') || document.getElementById('cy-amount');
      if (!box) break;
      const n = Number(id);
      box.value = isFinite(n) ? String(Math.round(n * 100) / 100) : '';
      box.dispatchEvent(new Event('input', { bubbles: true }));
      box.dispatchEvent(new Event('focusout', { bubbles: true }));
      toast('المبلغ المستحق اتحط');
      break;
    }
    case 'payCountPick': {
      const ctx = sheetCtx || {};
      const p = S.plans.find((x) => x.id === ctx.planId);
      if (p) startPayment(p, Math.max(1, Number(id) || 1));
      break;
    }
    case 'delPlan': {
      if (t.dataset.armed === '1') {
        const plDel = S.plans.filter((x) => x.id === id)[0];
        if (plDel && !(await Trash.put('plans', plDel))) { toast('مقدرتش أحطه في السلة، فمفيش حاجة اتمسحت'); break; }
        await DB.del('plans', id);
        closeSheet();
        await load();
        render();
        toast('اتمسح القسط');
      } else {
        t.dataset.armed = '1';
        t.innerHTML = `${V.icon.trash} متأكد؟ اضغط تاني`;
      }
      break;
    }
    case 'openPlanDues': openPlanDues(id); break;
    case 'newInvoiceDoc': openInvoiceDoc(null); break;
    case 'invReturn': {
      const inv = (S.invoices || []).find((x) => x.id === id);
      if (inv) openSheet('مرتجع فاتورة ' + inv.no, invReturnFormHTML(inv), 'فواتيري');
      break;
    }
    case 'invReturnGo': {
      const inv = (S.invoices || []).find((x) => x.id === id);
      if (!inv) break;
      const items = []; let sub = 0;
      document.querySelectorAll('#invReturnBox .ret-qty').forEach((el) => {
        const i = Number(el.dataset.idx); const it = inv.items[i];
        const q = Number(U.digits(String(el.value || '')).replace(',', '.')) || 0;
        const left = Math.max(0, (Number(it.qty) || 0) - invRetQty(inv, i));
        if (q > 0) { items.push({ idx: i, name: it.name, qty: Math.min(q, left), price: Number(it.price) || 0, over: q > left + 1e-9 }); }
      });
      if (!items.length) { toast('اكتب كمية على بند واحد على الأقل'); break; }
      if (items.some((x) => x.over)) { toast('الكمية أكبر من اللي اتباع'); break; }
      items.forEach((x) => { sub += x.qty * x.price; delete x.over; });
      const ratio = Number(inv.sub) > 0 ? (Number(inv.total) || 0) / Number(inv.sub) : 1;
      const total = Math.round(sub * ratio * 100) / 100;
      const nx = Object.assign({}, inv, { returns: (inv.returns || []).concat([{ id: U.uid(), date: U.todayISO(), items, total, walletEntryId: null }]) });
      if (await DB.put('invoices', nx) === false) { toast('المرتجع ماتسجلش، جرّب تاني'); break; }
      S.invoices = S.invoices.map((x) => (x.id === nx.id ? nx : x));
      render(); openInvoiceView(nx.id); toast('اتسجل المرتجع');
      break;
    }
    case 'invReturnWallet': {
      const inv = (S.invoices || []).find((x) => x.id === id);
      const r = inv && (inv.returns || []).find((x) => x.id === t.dataset.rid);
      if (!inv || !r || r.walletEntryId) break;
      const nid = U.uid();
      const ent = { id: nid, title: 'مرتجع فاتورة رقم ' + inv.no + (inv.customer ? ' · ' + inv.customer : ''), amount: r.total, date: U.todayISO(), folderId: null, fromFolderId: null, toFolderId: null, ref: '', notes: '', photos: [], docs: [], type: 'payment', planId: null, invoiceId: inv.id, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(), opId: U.uid() };
      if (await DB.put('entries', ent) === false) { toast('ماتسجلش، جرّب تاني'); break; }
      const nx = Object.assign({}, inv, { returns: inv.returns.map((x) => (x.id === r.id ? Object.assign({}, x, { walletEntryId: nid }) : x)) });
      await DB.put('invoices', nx);
      await load(); render(); openInvoiceView(nx.id); toast('اتسجل في المحفظة');
      break;
    }
    case 'invCollected': {
      const inv = (S.invoices || []).find((x) => x.id === id);
      if (!inv) break;
      const nx = Object.assign({}, inv, { collectedAt: U.todayISO() });
      if (await DB.put('invoices', nx) === false) { toast('مقدرتش أحفظ، جرّب تاني'); break; }
      S.invoices = S.invoices.map((x) => (x.id === nx.id ? nx : x));
      /* اختار اتجاه الفلوس وقت الإنشاء؟ يبقى التحصيل بيسجلها على طول */
      const dir = invWalletDir(nx);
      if (dir && !invoiceEntryOf(nx)) {
        if (!(await invoiceEntryWrite(nx, dir))) { toast('اتحصّلت، والفلوس ماتسجلتش في المحفظة. جرّب من جوه الفاتورة'); render(); openInvoiceView(nx.id); break; }
        render(); openInvoiceView(nx.id); toast('اتحصّلت واتسجلت في المحفظة');
        break;
      }
      render(); openInvoiceView(nx.id); toast('اتحصّلت');
      break;
    }
    case 'invToWallet': {
      const inv = (S.invoices || []).find((x) => x.id === id);
      if (!inv || (inv.walletEntryId && (S.entries || []).some((e) => e.id === inv.walletEntryId))) break;
      closeSheet();
      setTimeout(() => openEntryForm({ type: 'income', amount: invNet(inv) || 0, title: 'فاتورة رقم ' + inv.no + (inv.customer ? ' · ' + inv.customer : ''), invoiceId: inv.id, catId: 'sales', lockCat: true, date: (inv.payment === 'credit' ? inv.collectedAt : inv.date) || U.todayISO() }), 260);
      break;
    }
    case 'invAddItem': invDraft.items.push({ name: '', qty: 1, price: '' }); refreshInvoiceTotals(); break;
    case 'invDelItem': {
      const i = Number(id);
      if (invDraft && invDraft.items.length > 1) invDraft.items.splice(i, 1);
      else if (invDraft) invDraft.items = [{ name: '', qty: 1, price: '' }];
      refreshInvoiceTotals();
      break;
    }
    case 'openInvoiceView': openInvoiceView(id); break;
    case 'editInvoice': {
      const inv = (S.invoices || []).filter((x) => x.id === id)[0];
      if (inv) openInvoiceDoc(inv);
      break;
    }
    case 'printInvoice': {
      const inv = (S.invoices || []).filter((x) => x.id === id)[0];
      if (!inv) break;
      if (!hasNative('printHtml')) { needApp(); break; }
      try { Native.printHtml('فاتورة ' + inv.no, invoicePrintable(inv)); } catch (e) { needApp(); }
      break;
    }
    case 'delInvoice': {
      if (t.dataset.armed === '1') {
        const invDel = (S.invoices || []).filter((x) => x.id === id)[0];
        if (invDel && !(await Trash.put('invoices', invDel))) { toast('مقدرتش أحطها في السلة، فمفيش حاجة اتمسحت'); break; }
        if (await DB.del('invoices', id) === false) {
          await Trash.forget('invoices', id);
          toast('مقدرتش أمسح الفاتورة');
          break;
        }
        S.invoices = (S.invoices || []).filter((x) => x.id !== id);
        closeSheet();
        render();
        toast('اتمسحت');
      } else {
        t.dataset.armed = '1';
        t.innerHTML = `${V.icon.trash} متأكد؟ اضغط تاني`;
      }
      break;
    }
    case 'companyPlanDues': openCompanyPlanDues(id); break;
    case 'openPlanAudit': openSheet('افحص أقساطي', V.planAuditSheet(planAuditRows()), 'الأقساط'); break;
    case 'planAuditApply': await planAuditApply(null); break;
    case 'planAuditOne': await planAuditApply(id); break;
    case 'ics': doIcs(); break;
    case 'viewPhoto': viewPhoto(id); break;
    case 'pickDocs': pendingUpload = null; if (!hasNative('pickDocuments')) { needApp(); break; } Native.pickDocuments(); break;
    case 'uploadToFolder': pendingUpload = { folderId: id }; if (!hasNative('pickDocuments')) { needApp(); break; } Native.pickDocuments(); break;
    case 'rmDoc': {
      const d = draftDocs.find((x) => x.id === id);
      if (d && Native) {
        let gone = false;
        try { gone = Native.docDelete(d.id, d.ext) !== false; } catch (x) { gone = false; }
        if (!gone) { toast('مقدرتش أمسح الملف من الموبايل، سيبته في السجل'); break; }
      }
      draftDocs = draftDocs.filter((x) => x.id !== id);
      $('#photoGrid').innerHTML = photoTiles();
      Photos.hydrate();
      break;
    }
    case 'printEntry': {
      const e = S.entries.find((x) => x.id === id);
      if (!e) break;
      if (!hasNative('printHtml')) { needApp(); break; }
      try { Native.printHtml(e.title || 'حركة', entryPrintable(e, (V.folderOf(S, e.folderId) || {}).name || '')); } catch (err) { needApp(); }
      break;
    }
    case 'entryToPdf': {
      const e = S.entries.find((x) => x.id === id);
      if (!e) break;
      if (!hasNative('imagesToPdf')) { needApp(); break; }
      try {
        const name = Native.imagesToPdf(JSON.stringify(e.photos || []), (e.title || 'ingobia') + ' ' + e.date);
        toast(name ? 'اتحفظ: ' + name : 'مقدرتش أعمله PDF');
      } catch (err) { needApp(); }
      break;
    }
    case 'docToImages': {
      if (!hasNative('pdfToImages')) { needApp(); break; }
      try {
        const n = Native.pdfToImages(id, t.dataset.ext || 'pdf');
        toast(n > 0 ? 'اتحفظت ' + n + ' صور في التنزيلات' : 'مقدرتش أطلع صور من الملف');
      } catch (err) { needApp(); }
      break;
    }
    case 'printDoc': {
      if (!hasNative('printDoc')) { needApp(); break; }
      try { Native.printDoc(id, t.dataset.ext || 'pdf'); } catch (err) { needApp(); }
      break;
    }
    case 'openDoc': await openDocPreview(id, t.dataset.ext); break;
    case 'saveDoc': if (Native) { const ok = Native.saveDoc(id, t.dataset.ext, t.dataset.name || ''); toast(ok ? 'اتحفظ في مجلد التنزيلات، جوه فولدر Ingobia' : 'مقدرتش أحفظ الملف'); } break;
    case 'setStorage': await setStorageMode(t.dataset.mode); break;
    case 'savePhoto': if (!hasNative('savePhoto')) { needApp(); break; } { const ok = Native.savePhoto(id); toast(ok ? 'اتحفظت في معرض الصور (Pictures/Ingobia)' : NEED_APP); } break;
    case 'printPhoto': if (!hasNative('printPhoto')) { needApp(); break; } try { Native.printPhoto(id); } catch (e) { needApp(); } break;
    case 'sharePhoto': {
      /* الصورة اللي مش موجودة بتتقال باسمها، مش «دي بتحتاج تطبيق الموبايل» */
      const b = await Photos.toBase64(id);
      if (!b) { toast('الصورة دي مش موجودة على الموبايل، فمفيش حاجة تتبعت'); break; }
      if (!hasNative('shareProof')) { needApp(); break; }
      try { Native.shareProof(b, ''); } catch (e) { toast('مقدرتش أفتح المشاركة، جرّب تاني'); }
      break;
    }
    case 'dailyToggle': if (!hasNative('scheduleReminders')) { needApp(); break; } S.daily.on = !(S.daily.on !== false); await DB.put('meta', { k: 'daily', v: S.daily }); await load(); render(); toast(S.daily.on ? 'التذكير اليومي اشتغل' : 'التذكير اليومي اتقفل'); break;
    case 'fixNotif': if (!hasNative('openNotificationSettings')) { needApp(); break; } try { Native.openNotificationSettings(); } catch (e) { needApp(); } break;
    case 'fixExact': if (!hasNative('openExactAlarmSettings')) { needApp(); break; } try { Native.openExactAlarmSettings(); } catch (e) { needApp(); } break;
    case 'openAccount': {
      await Sharing.load();
      const ok = await Sharing.copyText(Sharing.store.id);
      openSheet('حسابك', Sharing.accountSheet(S));
      toast(ok ? 'اتنسخ الـID' : 'الـID قدامك، انسخه بإيدك');
      break;
    }
    case 'copyId': {
      await Sharing.load();
      const ok = Sharing.copyText(Sharing.store.id);
      toast(ok ? 'اتنسخ الـID' : 'مقدرتش أنسخه');
      break;
    }
    case 'openFriend': S.friend = id; S.friendMonth = 'all'; S.tab = 'friends'; render(); break;
    case 'backFriends': S.friend = null; S.friendMonth = 'all'; render(); break;
    case 'friendMonth': S.friendMonth = id || 'all'; render(); break;
    case 'openFriendFile': pickFriendFile(); break;
    case 'openShare': shareSel = new Set(); shareMode = 'expenses'; shareRange = 'month'; await openShareSheet(); break;
    case 'shareMode': shareMode = id === 'files' ? 'files' : 'expenses'; await openShareSheet(); break;
    case 'shareRange': shareRange = id || 'month'; await openShareSheet(); break;
    case 'sharePick': {
      if (shareSel.has(id)) shareSel.delete(id); else shareSel.add(id);
      openShareSheet();
      break;
    }
    case 'shareSend': {
      /* ضغطتين بسرعة: التانية بتتجاهل، وإلا المشاركة بتفتح مرتين وواحدة منهم بتضيع */
      if (shareSending) break;
      shareSending = true;
      try {
      await Sharing.load();
      const to = (($('#s-to') || {}).value || '').trim();
      const at = new Date().toISOString();
      let payload = null;
      let batch = [];
      if (shareMode === 'files') {
        if (!shareSel.size) { toast('اختار حاجة تبعتلها'); break; }
        payload = Sharing.filesPayload(S, Array.from(shareSel));
        const { folders, files } = Sharing.pickable(S);
        batch = folders.concat(files).filter((it) => shareSel.has(it.key))
          .map((it) => ({ name: it.name, key: it.key, kind: it.kind, to, at }));
      } else {
        const keys = Sharing.rangeKeys(S, shareRange);
        const rows = (S.entries || []).filter((e) => keys.indexOf(String(e.date || '').slice(0, 7)) > -1);
        if (!rows.length) { toast('مفيش مصاريف في الفترة دي'); break; }
        const rl = (Sharing.RANGES.filter((r) => r.id === shareRange)[0] || {}).label || '';
        payload = Sharing.expensesPayload(S, shareRange);
        batch = [{ name: 'مصاريف ' + rl, kind: 'expenses', to, at, months: keys, count: rows.length }];
      }
      /* الاسم اللي كتبه بيتكتب أول الرسالة، والموبايل هو اللي بيفتح شيت المشاركة */
      if (to) payload.text = 'لـ ' + to + '\n' + payload.text;
      /* مفيش سطر بيتسجل ومفيش كلمة «اتبعت» قبل ما الشيت يفتح فعلًا */
      let opened = false;
      let why = '';
      try {
        const r = await Sharing.send(payload);
        opened = !!(r && r.opened);
      } catch (err) { why = (err && err.message) || ''; }
      if (!opened) {
        toast(why === 'no-share' ? 'المشاركة مش شغالة هنا. افتح التطبيق على الموبايل' : 'مقدرتش أفتح المشاركة، جرّب تاني');
        break;
      }
      batch.forEach((b) => { b.status = 'opened'; });
      Sharing.store.outbox = Sharing.store.outbox.concat(batch);
      await Sharing.save();
      toast('فتحت مشاركة الموبايل. اختار التطبيق اللي هتبعته منه');
      shareSel = new Set();
      openSheet('حسابك', Sharing.accountSheet(S));
      } finally { shareSending = false; }
      break;
    }
    case 'onboardToggle': {
      const draft = (S.purposeDraft || []).slice();
      if (id === 'all') {
        S.purposeDraft = draft.length === Profile.PURPOSES.length ? [] : Profile.PURPOSES.map((p) => p.id);
      } else {
        const at = draft.indexOf(id);
        if (at > -1) draft.splice(at, 1); else draft.push(id);
        S.purposeDraft = draft.filter((x) => x !== 'all');
      }
      render();
      break;
    }
    case 'onboardSave': {
      const list = (S.purposeDraft || []).slice();
      if (!list.length) {
        S.onboardMsg = 'اختار قسم واحد على الأقل. مش هينفع أكمّل من غير قسم.';
        S.onboardBusy = false;
        render();
        break;
      }
      S.onboardBusy = true;
      S.onboardMsg = '';
      render();
      let saved = null;
      try { saved = await Profile.save(list); } catch (e) { saved = null; }
      S.onboardBusy = false;
      if (!saved) {
        S.onboardMsg = 'مش قادر أحفظ اختيارك. جرّب تاني، ولو فضل كده اقفل التطبيق وافتحه.';
        render();
        break;
      }
      S.onboard = false;
      S.onboardMsg = '';
      S.tab = S.onboardFrom || 'home';
      S.onboardFrom = null;
      if (Profile.tabs().indexOf(S.tab) < 0) S.tab = 'home';
      /* أول تشغيل: بعد ما يختار الأقسام، الجولة التعليمية بتبدأ لوحدها */
      if (!S.tourSeen) S.tour = 0;
      render();
      toast('تمام، الأقسام جاهزة');
      break;
    }
    case 'openDrawer': openDrawer(); break;
    case 'closeDrawer': closeDrawer(); break;
    case 'retryData': {
      LocalDB.retry();
      S.dataBroken = null;
      await load();
      render();
      toast(S.dataBroken ? 'لسه مش قادر أقرا البيانات. جرّب تقفل التطبيق وتفتحه' : 'البيانات اتقرت');
      break;
    }
    case 'tourNext': {
      const n = (S.tourSteps || tourSteps()).length;
      if ((Number(S.tour) || 0) >= n - 1) { await finishTour(); break; }
      S.tour = (Number(S.tour) || 0) + 1;
      render();
      break;
    }
    case 'tourSkip': await finishTour(); break;
    case 'startTour': closeSheet(); await new Promise((r) => setTimeout(r, 300)); await startTour(); break;
    case 'openHelp': openSheet('شرح', V.helpSheet(S.tab), 'مساعدة'); break;
    case 'introNext': {
      const track = document.getElementById('introTrack');
      const pages = track ? track.querySelectorAll('.intro-page') : [];
      if (!pages.length || (Number(S.intro) || 0) >= pages.length - 1) { await finishIntro(); break; }
      introStep(1);
      break;
    }
    case 'introGo': {
      const track = document.getElementById('introTrack');
      const pages = track ? track.querySelectorAll('.intro-page') : [];
      const k = Math.max(0, Math.min(pages.length - 1, Number(t.dataset.id) || 0));
      if (pages[k]) introShow(k);
      break;
    }
    case 'introSkip': await finishIntro(); break;
    case 'openIntro': S.intro = 0; render(); break;
    case 'previewSections':
      openSheet('الأقسام قبل ما تبدأ', V.sectionPreview(S.purposeDraft || []), 'الإعدادات');
      break;
    case 'openPurposes':
      S.purposeDraft = Profile.state.chosen.slice();
      S.onboardFrom = S.tab;
      S.onboardMsg = '';
      S.onboardBusy = false;
      S.onboard = true;
      render();
      break;
    case 'newStockItem': openSheet('صنف جديد', V.stockItemForm(), 'المخزن'); break;
    case 'openStockItem': {
      const it = Stock.item(id);
      if (it) openSheet(it.name, V.stockItemSheet(S, it), 'المخزن');
      break;
    }
    case 'stockIn': {
      const it = Stock.item(id);
      if (it) openSheet('دخل مخزن', V.stockMoveForm(it, 'in'), 'المخزن');
      break;
    }
    case 'stockOut': {
      const it = Stock.item(id);
      if (it) openSheet('بيعة / خروج', V.stockMoveForm(it, 'out'), 'المخزن');
      break;
    }
    case 'stockCount': {
      const it = Stock.item(id);
      if (it) openSheet('جرد', V.stockMoveForm(it, 'count'), 'المخزن');
      break;
    }
    case 'stockScan':
      if (Native && typeof Native.scanBarcode === 'function') Native.scanBarcode();
      else needPhoneForScan();
      break;
    case 'scanBarcode':
      if (Native && typeof Native.scanBarcode === 'function') Native.scanBarcode();
      else needPhoneForScan();
      break;
    case 'stockSheets': openSheet('قوالب المخزن', V.stockSheets(), 'المخزن'); break;
    case 'stockExport': await stockExport(); break;
    case 'stockTemplate': await stockTemplate(kind); break;
    case 'stockImport': await stockImport(kind); break;
    case 'stockEdit': {
      const it = Stock.item(id);
      if (it) openSheet('تعديل ' + it.name, V.stockItemForm(it), 'المخزن');
      break;
    }
    case 'stockReturn': {
      const it = Stock.item(id);
      if (it) openSheet('مرتجع · ' + it.name, V.stockReturnForm(it), 'المخزن');
      break;
    }
    case 'stockReserve': {
      const it = Stock.item(id);
      if (it) openSheet('حجز من ' + it.name, V.stockMoveForm(it, 'reserve'), 'المخزن');
      break;
    }
    case 'stockRelease': {
      const it = Stock.item(id);
      if (it) openSheet('تحرير حجز · ' + it.name, V.stockMoveForm(it, 'release'), 'المخزن');
      break;
    }
    case 'stockReturnAdvance': await advanceStockReturn(id, t.dataset.to || 'received_at_warehouse'); break;
    case 'stockReturnInspect': await inspectStockReturn(id, t.dataset.outcome || 'restockable'); break;
    case 'copyBarcode': {
      const it = Stock.item(id);
      if (!it || !it.barcode) break;
      if (await Sharing.copyText(it.barcode)) toast('اتنسخ: ' + it.barcode);
      else toast(it.barcode);
      break;
    }
    case 'newCompanyCustomer': openSheet('عميل جديد', V.companyCustomerForm(), 'شركة'); break;
    case 'openCustomer': {
      const c = Company.customer(id);
      if (c) openSheet(c.name, V.customerSheet(S, c), 'شركة');
      break;
    }
    case 'copyCustomerCode': {
      const c = Company.customer(id);
      if (!c) break;
      if (await Sharing.copyText(c.code)) toast('اتنسخ الكود: ' + c.code);
      else toast(c.code);
      break;
    }
    case 'newCompanyPlan': {
      const c = Company.customer(id);
      if (c) openSheet('قسط جديد لـ' + c.name, V.companyPlanForm(c), 'شركة');
      break;
    }
    case 'companyFine': {
      const dueId = t.dataset.due || '';
      try {
        const res = await Company.addFine(id, dueId);
        await load();
        render();
        const c = Company.customer((Company.plan(id) || {}).customerId);
        if (c) openSheet(c.name, V.customerSheet(S, c), 'شركة');
        toast('اتضافت غرامة ' + U.money(res.amount) + ' على قسط ' + U.fmtShort(res.due.due) + ' بتاريخ ' + U.fmtShort(res.due.fineAt));
      } catch (e) {
        const why = e && e.message;
        if (why === 'has') toast('القسط ده عليه غرامة متسجلة خلاص');
        else if (why === 'pct') toast('مفيش نسبة غرامة متحددة في القسط، حددها الأول');
        else if (why === 'notlate') toast('القسط لسه ماجاش معاده');
        else if (why === 'grace') toast('القسط ده لسه داخل أيام السماح، الغرامة تبدأ بعدها');
        else if (why === 'paid') toast('القسط ده مدفوع، مفيش غرامة عليه');
        else toast('مقدرتش أضيف الغرامة، ومفيش حاجة اتغيرت');
      }
      break;
    }
    case 'companyRemind': {
      const cp = Company.plan(id);
      if (!cp) break;
      const cust = Company.customer(cp.customerId) || {};
      const due = Company.duesOf(cp).filter((d) => d.id === (t.dataset.due || ''))[0] || Company.unpaidOf(cp)[0];
      const link = Company.waLink(cust.phone, Company.remindText(cust, cp, due));
      if (!link) { toast('مفيش رقم تليفون للعميل'); break; }
      /* الرابط بيفتح واتساب على رقم العميل والرسالة مكتوبة جاهزة */
      try { window.location.href = link; } catch (e) { toast('مقدرتش أفتح واتساب'); }
      break;
    }
    case 'companyStatement': openCompanyStatement(id); break;
    case 'companyPrintStatement': {
      const cp = Company.plan(id);
      if (!cp) break;
      if (!hasNative('printHtml')) { needApp(); break; }
      try { Native.printHtml('كشف حساب', Company.statementHtml(cp)); } catch (e) { needApp(); }
      break;
    }
    case 'companyWaStatement': {
      const cp = Company.plan(id);
      if (!cp) break;
      const cust = Company.customer(cp.customerId) || {};
      const link = Company.waLink(cust.phone, Company.statementText(cp));
      if (!link) { toast('مفيش رقم تليفون للعميل'); break; }
      try { window.location.href = link; } catch (e) { toast('مقدرتش أفتح واتساب'); }
      break;
    }
    case 'companyCollect': openCompanyCollect(); break;
    case 'companyCollectMonth': openCompanyCollect(id); break;
    case 'companyEditPlan': {
      const cp = Company.plan(id);
      const cust = cp ? Company.customer(cp.customerId) : null;
      if (!cp || !cust) break;
      sheetCtx = { kind: 'companyPlanEdit', planId: id };
      openSheet('تعديل القسط', V.companyPlanForm(cust, cp), 'شركة');
      break;
    }
    case 'companyDeletePlan': {
      const cp = Company.plan(id);
      if (!cp) break;
      if (t.dataset.armed !== '1') {
        /* تأكيد على مرحلتين: الضغطة الأولى بتقول إيه اللي هيتمسح، والتانية بتنفّذ */
        t.dataset.armed = '1';
        t.textContent = 'متأكد؟ امسح';
        t.style.background = '#f7e3df';
        break;
      }
      try {
        await Company.removePlan(id);
        closeSheet();
        await load();
        render();
        toast('اتمسح القسط');
      } catch (e) { toast('مامسحش، جرّب تاني'); }
      break;
    }
    case 'companyContract': {
      pendingContract = id;
      if (!hasNative('pickDocuments')) { pendingContract = null; needApp(); break; }
      Native.pickDocuments();
      break;
    }
    case 'companyOpenContract': await openDocPreview(t.dataset.doc || '', t.dataset.ext || 'pdf'); break;
    case 'stockAddGo': {
      const form = document.getElementById('stockAddForm');
      if (!form) break;
      const k = t.dataset.kind === 'out' ? 'out' : 'in';
      form.elements.kind.value = k;
      const sel = form.elements.itemId.selectedOptions[0];
      const pr = form.elements.unitPrice;
      /* السعر الفاضي بياخد سعر الصنف نفسه (شراء للداخل، بيع للخارج) */
      if (pr && pr.value === '' && sel) pr.value = k === 'in' ? sel.dataset.cost : sel.dataset.price;
      await saveStockMove(form);
      break;
    }
    case 'companyPay': {
      const cp = Company.plan(id);
      if (cp) openSheet('دفعة من العميل', V.companyPayForm(cp), 'شركة');
      break;
    }
    case 'openMore': openSheet('المزيد', V.moreSheet(S)); break;
    case 'openSalary': openSheet('مصاريف الشهر', V.salarySheet(S)); break;
    case 'openReports': S.reportKey = S.reportKey || Reports.thisKey(); openSheet('تقرير الشهر', V.reportSheet(S, S.reportKey)); break;
    case 'repPrev': S.reportKey = Reports.shift(S.reportKey || Reports.thisKey(), -1); openSheet('تقرير الشهر', V.reportSheet(S, S.reportKey)); break;
    case 'repNext': S.reportKey = Reports.shift(S.reportKey || Reports.thisKey(), 1); openSheet('تقرير الشهر', V.reportSheet(S, S.reportKey)); break;
    case 'openMoves': openSheet('كل الحركات', V.movesSheet(S)); break;
    case 'movesMonth': S.movesKey = id || 'all'; openSheet('كل الحركات', V.movesSheet(S)); break;
    case 'movesKind': S.movesKind = id || 'all'; openSheet('كل الحركات', V.movesSheet(S)); break;
    case 'movesFolder': S.movesFolder = id || ''; openSheet('كل الحركات', V.movesSheet(S)); break;
    case 'openMove': closeSheet(); openEntryDetail(id); break;
    case 'openCycles': openSheet('دورات الراتب', V.cyclesSheet(S)); break;
    case 'openCycle': {
      const c = id === 'current'
        ? { id: 'current', start: U.toISO(Salary.cycle(S.salary).start) }
        : (S.cycles || []).find((x) => x.id === id);
      if (c) openSheet('دورة راتب', V.cycleDetail(S, c));
      break;
    }
    case 'openBudget': {
      const f = S.folders.find((x) => x.id === id);
      if (f) { sheetCtx = { kind: 'budget', id }; openSheet('ميزانية الفولدر', V.budgetForm(S, f)); }
      break;
    }
    case 'clearBudget': {
      const f = S.folders.find((x) => x.id === id);
      if (f) { closeSheet(); f.budget = 0; await DB.put('folders', f); await load(); render(); toast('اتشالت الميزانية'); }
      break;
    }
    case 'loadMore': S.limit = (Number(S.limit) || 50) + 50; render(); break;
    case 'exportCsv': await exportCsv(); break;
    case 'editSalary': sheetCtx = { kind: 'salary' }; openSheet('الراتب والتصفير', V.salaryForm(S)); break;
    case 'resetSalary': {
      if (t.dataset.armed === '1') {
        closeSheet();
        const beforeSalary = Salary.norm(S.salary);
        const cyc0 = Salary.cycle(S.salary);
        const run0 = Salary.remaining(S.salary, S.entries, cyc0.start);
        const cyclesBefore = (S.cycles || []).slice();
        const nextCycles = cyclesBefore.concat([{
          id: U.uid(),
          start: U.toISO(cyc0.start),
          end: U.toISO(new Date()),
          total: run0.spent,
          count: run0.list.length
        }]);
        const nextSalary = Salary.norm(Object.assign({}, S.salary, { cycleStart: new Date().toISOString() }));
        /* سطر الدورة وبداية الدورة كتابة واحدة: لو واحدة فشلت التانية بترجع.
           قبل كده الفشل كان بيتسكت عليه، والصرف يتحسب مرتين. */
        S.cycles = nextCycles;
        if (await DB.put('meta', { k: 'cycles', v: nextCycles }) === false) {
          S.cycles = cyclesBefore;
          toast('مقدرتش أبدأ دورة جديدة، مجاش حاجة. جرّب تاني');
          await load(); render();
          break;
        }
        S.salary = nextSalary;
        if (await DB.put('meta', { k: 'salary', v: nextSalary }) === false) {
          S.salary = Salary.norm(Object.assign({}, nextSalary, { cycleStart: (Salary.norm(beforeSalary)).cycleStart }));
          await DB.put('meta', { k: 'cycles', v: cyclesBefore });
          S.cycles = cyclesBefore;
          toast('مقدرتش أبدأ دورة جديدة، رجّعت كل حاجة زي ما كانت. جرّب تاني');
          await load(); render();
          break;
        }
        await load();
        render();
        toast('بدأت دورة جديدة');
      } else {
        openSheet('تصفير المصاريف', `
          <p class="hint" style="margin-top:0">هتبدأ دورة جديدة من دلوقتي، والراتب يرجع كامل. الدفعات القديمة بتفضل في فواتيري وملفاتي زي ما هي.</p>
          <div class="formfoot">
            <button class="btn btn-primary" type="button" data-act="resetSalary" data-armed="1">أيوه، ابدأ دورة جديدة</button>
            <button class="btn btn-ghost" type="button" data-act="closeSheet">لأ، سيبها</button>
          </div>`);
      }
      break;
    }
    case 'allowAlarms': if (!hasNative('askExactAlarms')) { needApp(); break; } Native.askExactAlarms(); break;
    case 'setFont': {
      S.fontScale = Number(id) || 1;
      await DB.put('meta', { k: 'fontScale', v: S.fontScale });
      applyFont();
      render();
      toast(S.fontScale > 1 ? 'كبّرت الخط' : S.fontScale < 1 ? 'صغّرت الخط' : 'الخط زي الأصل');
      break;
    }
    case 'export': await doExport(); break;
    case 'importAi': pickAiFile(); break;
    case 'aiAll': {
      const keep = {};
      document.querySelectorAll('[data-ai-keep]').forEach((el) => {
        if (el.checked) keep[el.getAttribute('data-ai-keep')] = true;
      });
      await aiImport(keep);
      break;
    }
    case 'aiRetry': closeSheet(); break;
    case 'import': if (Native) Native.importBackup(); else $('#importInput').click(); break;
    case 'wipe': {
      if (t.dataset.armed === '1') { await wipeAll(); }
      else { t.dataset.armed = '1'; t.innerHTML = `${V.icon.trash} متأكد؟ كل حاجة هتتمسح`; }
      break;
    }
    default: break;
  }
};
/* an action that throws still answers him: silence reads as a dead button */
document.addEventListener('click', (ev) => {
  clickAction(ev).catch(() => toast('مش قادر أكمّل. جرّب تاني'));
});

document.addEventListener('input', (ev) => {
  const t = ev.target;
  if (!t) return;
  if (t.id === 'noteSearch') {
    Notes.state.q = t.value;
    render();
    const again = document.getElementById('noteSearch');
    if (again) { again.focus(); const n = again.value.length; try { again.setSelectionRange(n, n); } catch (e) { /* مش مشكلة */ } }
    return;
  }
  if (!noteDraft) return;
  if (t.id === 'noteTitle' || t.id === 'noteBody' || (t.hasAttribute && t.hasAttribute('data-noteitem'))) noteTouch();
});

document.addEventListener('submit', async (ev) => {
  const form = ev.target;
  if (form.id === 'entryForm') { ev.preventDefault(); await saveEntry(form); }
  else if (form.id === 'fileForm') { ev.preventDefault(); await saveFile(form); }
  else if (form.id === 'invForm') { ev.preventDefault(); await saveInvoice(); }
  else if (form.id === 'recurForm') { ev.preventDefault(); await saveRecurring(); }
  else if (form.id === 'invDocForm') { ev.preventDefault(); await saveInvoiceDoc(form); }
  else if (form.id === 'planForm') { ev.preventDefault(); await savePlan(form); }
  else if (form.id === 'salaryForm') { ev.preventDefault(); await saveSalary(form); }
  else if (form.id === 'companyCustomerForm') { ev.preventDefault(); await saveCompanyCustomer(form); }
  else if (form.id === 'companyPlanForm') { ev.preventDefault(); await saveCompanyPlan(form); }
  else if (form.id === 'companyPayForm') { ev.preventDefault(); await saveCompanyPayment(form); }
  else if (form.id === 'stockItemForm') { ev.preventDefault(); await saveStockItem(form); }
  else if (form.id === 'stockMoveForm') { ev.preventDefault(); await saveStockMove(form); }
  else if (form.id === 'stockReturnForm') { ev.preventDefault(); await saveStockReturn(form); }
  else if (form.id === 'budgetForm') { ev.preventDefault(); await saveBudget(form); }
  else if (form.id === 'taskForm') { ev.preventDefault(); await saveTaskForm(form); }
});

document.addEventListener('focusin', (ev) => {
  if (ev.target.id === 'f-amount') ev.target.value = String(ev.target.value || '').replace(/[,\s]/g, '');
});

document.addEventListener('focusout', (ev) => {
  if (ev.target.id === 'f-amount') {
    const raw = String(ev.target.value || '').replace(/[,\s]/g, '').replace('٫', '.');
    const n = Number(raw);
    ev.target.value = raw === '' || isNaN(n) ? raw : U.moneyNum(n);
  }
});

let qTimer = null;
/* اختيار من القوايم: عميل الشركة بيملا التليفون، وصنف المخزن بيملا السعر لو فاضي.
   الكتابة الحرة زي ما هي: القوايم اقتراحات مش شرط. */
document.addEventListener('change', (ev) => {
  const t2 = ev.target;
  if (!t2 || !t2.dataset) return;
  if (t2.id === 'id-cust') {
    const nm = String(t2.value || '').trim();
    const c = (Company.state.customers || []).filter((x) => String(x.name || '').trim() === nm)[0];
    const ph = document.getElementById('id-phone');
    if (c && ph && !String(ph.value || '').trim() && c.phone) ph.value = c.phone;
    return;
  }
  if (t2.dataset.inv === 'name' && invDraft) {
    const i = Number(t2.dataset.i);
    const it = invDraft.items[i];
    if (!it) return;
    const nm = String(t2.value || '').trim();
    const hit = (Stock.state.items || []).filter((x) => String(x.name || '').trim() === nm)[0];
    if (!hit || !(Number(hit.price) > 0)) return;
    const priceEl = document.querySelector('[data-inv="price"][data-i="' + i + '"]');
    if (priceEl && !String(priceEl.value || '').trim()) {
      priceEl.value = U.moneyNum(Number(hit.price));
      it.price = priceEl.value;
      const line = document.getElementById('inv-line-' + i);
      if (line) line.textContent = U.moneyNum(invLineTotal(it));
      const tt = document.getElementById('invTotals');
      if (tt) tt.innerHTML = invTotalsHTML();
    }
  }
});

document.addEventListener('input', (ev) => {
  if (ev.target.id === 'cy-amount' && ev.target.form) ev.target.form.dataset.amtTouched = '1';
  if (ev.target && ev.target.dataset && ev.target.dataset.inv && invDraft) {
    const i = Number(ev.target.dataset.i);
    const field = ev.target.dataset.inv;
    const it = invDraft.items[i];
    if (it) {
      it[field] = ev.target.value;
      const line = document.getElementById('inv-line-' + i);
      if (line) line.textContent = U.moneyNum(invLineTotal(it));
      const t = document.getElementById('invTotals');
      if (t) t.innerHTML = invTotalsHTML();
    }
    return;
  }
  if (ev.target.id === 'catQ') {
    const q = String(ev.target.value || '').trim();
    const grid = document.getElementById('catAll');
    if (!grid) return;
    if (q) grid.classList.remove('compact');
    grid.querySelectorAll('.cattile').forEach((el) => {
      el.style.display = !q || (el.textContent || '').indexOf(q) > -1 ? '' : 'none';
    });
    return;
  }
  if (ev.target.id === 'id-disc' && invDraft) {
    invDraft.discount = ev.target.value;
    const t = document.getElementById('invTotals');
    if (t) t.innerHTML = invTotalsHTML();
    return;
  }
  if (ev.target.id === 'custQ') {
    S.custQ = ev.target.value;
    if (qTimer) clearTimeout(qTimer);
    qTimer = setTimeout(() => { render({ focusSearch: true }); }, 150);
  }
  if (ev.target.id === 'planQ') {
    S.planQ = ev.target.value;
    if (qTimer) clearTimeout(qTimer);
    qTimer = setTimeout(() => { render({ focusSearch: true }); }, 150);
  }
  if (ev.target.id === 'q') {
    S.q = ev.target.value;
    /* البحث مابقاش بيعيد رسم الأرشيف مع كل حرف: 150 مللي ثانية بس */
    if (qTimer) clearTimeout(qTimer);
    qTimer = setTimeout(() => { render({ focusSearch: true }); }, 150);
  }
});

document.addEventListener('change', async (ev) => {
  const inp = ev.target;
  if (inp.classList && inp.classList.contains('fine-check')) {
    /* الغرامة المختارة بتتزود على المبلغ اللي مكتوب، لو هو لسه ماغيّرش الرقم بنفسه */
    const form = inp.form;
    if (form && form.id === 'companyPayForm') {
      const left = Number(form.dataset.left) || 0;
      const sum = Array.from(form.querySelectorAll('.fine-check')).filter((i) => i.checked)
        .reduce((n, i) => n + (Number(i.dataset.amount) || 0), 0);
      const total = Math.round((left + sum) * 100) / 100;
      const amt = form.querySelector('#cy-amount');
      if (amt && !form.dataset.amtTouched) amt.value = String(total);
      const hint = form.querySelector('#payFineHint');
      if (hint) hint.innerHTML = sum > 0
        ? `الفاضل ${U.money(left)} + غرامة ${U.money(sum)} = <b>${U.money(total)}</b>. شيل العلامة لو مش هتحسبها.`
        : `الغرامة اتشالت من الدفعة دي. الفاضل ${U.money(left)}، وهتفضل مسجلة على القسط.`;
    }
    return;
  }
  if (inp.id === 'camInput' || inp.id === 'galInput') {
    const files = Array.from(inp.files || []);
    inp.value = '';
    if (!files.length) return;
    toast('بجهز الصورة…');
    let lost = 0;
    let added = 0;
    for (const f of files) {
      if (f.size > Lim.maxBytes) { toast(`«${f.name || 'الصورة'}» أكبر من ${Lim.maxMB} ميجا.`); lost++; continue; }
      /* لو الصورة مكتوبتش على الموبايل، مابنحطش رقمها في السجل */
      try { const pid = await Photos.add(f); draftPhotos.push(pid); added++; }
      catch (e) { lost++; }
    }
    const grid = $('#photoGrid');
    if (grid) { grid.innerHTML = photoTiles(); Photos.hydrate(); }
    if (lost && added) toast(`${added} صورة اتضافت، و${lost} ماحفظوش. جرّب تاخدهم تاني`);
    else if (lost) toast('الصورة ماحفظتش على الموبايل. جرّب تاخدها تاني');
    else toast(files.length === 1 ? 'الصورة اتضافت' : 'الصور اتضافت');
  }
  if (inp.id === 'importInput') {
    const f = (inp.files || [])[0];
    inp.value = '';
    if (f) await doImport(f);
  }
});

backdrop.addEventListener('click', closeSheet);
document.addEventListener('keydown', (ev) => {
  if (ev.key !== 'Escape') return;
  if (sheet.classList.contains('open')) closeSheet();
  else if (drawerOpen()) closeDrawer();
});

window.addEventListener('scroll', () => {
  $('#topbar').classList.toggle('scrolled', window.scrollY > 4);
}, { passive: true });

window.closeSheet = closeSheet;
window.daftarImport = (text) => { doImportText(text); };
window.daftarSheet = (b64) => { runStockImport(b64); };
/* نغمة اختارها من جهازه: بترجع من منتقي النغمات بتاع أندرويد */
window.daftarTaskSound = (uri, name) => {
  const u = document.getElementById('t-sound');
  const n = document.getElementById('t-soundname');
  if (!u) return;
  u.value = String(uri || '');
  if (n) n.value = String(name || '');
  document.querySelectorAll('[data-act="taskSoundPick"]').forEach((c) => {
    c.textContent = uri ? (name || 'نغمة مختارة') : 'اختار نغمة من جهازك';
    c.classList.toggle('on', !!uri);
  });
  document.querySelectorAll('[data-act="taskSound"]').forEach((c) => c.classList.toggle('on', !uri));
  toast(uri ? 'النغمة اتاختارت' : 'رجعت لنغمة التليفون');
};
/* hooks for the test page: pick which template the import is for, then hand it bytes.
   الاسم هنا مختلف عن daftarImport عن قصد: دا اسم المسار الحقيقي اللي أندرويد بينده عليه
   لما «رجّع نسخة». التاني كان بياخده منه، فرجوع النسخة على موبايل جديد كان بيروح لمستورد المخزن. */
window.daftarImportSheet = (data) => runStockImport(data);
window.daftarImportKind = (k) => { stockSheetKind = Stock.KIND_LABEL[k] ? k : 'count'; };
window.daftarScan = (b64) => {
  Scan.decode(b64).then((text) => handleScanned(text)).catch(() => { toast('مش قادر أقرا الباركود، قرّبه وجرّب تاني'); });
};
window.daftarSaveFailed = () => { toast('مقدرتش أحفظ التغيير. جرّب تاني'); };
/* لو أندرويد أعاد بناء الشاشة وهو لسه بيختار صورة، الاختيار بيضيع: بنقوله بدل ما يستنى */
window.daftarPickLost = () => { toast('الاختيار اتقطع، جرّب تختار الصورة تاني'); };
window.daftarResume = () => { refreshPerm(); if (typeof render === 'function' && (S.tab === 'home' || S.tab === 'settings')) render(); };

/* ---------- boot ---------- */
(async function boot() {
  await load();
  render();
  observeNav();
  takeShared();
  /* مفيش service worker خلاص: مكانش بيتنشر مع صفحة المعاينة، ومسارات الكاش
     جواه كانت بتشاور على app.js في الجذر مش js/app.js فالتثبيت بيفشل. وأي كاش
     بيخلي المتصفح يقدم نسخة قديمة، وده عكس اللي بنعمله بـ?v=. بنشيل أي تسجيل
     قديم لو كان اتسجل عند حد من قبل */
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.getRegistrations()
      .then((rs) => rs.forEach((r) => { try { r.unregister(); } catch (e) { /* ignore */ } }))
      .catch(() => {});
    if (window.caches && caches.keys) {
      caches.keys().then((ks) => ks.forEach((k) => { try { caches.delete(k); } catch (e) { /* ignore */ } })).catch(() => {});
    }
  }
})();

/* شيت المخزن: مربع المحفظة بيفتح لوحده في البيع النقدي بس، وفئة المخزن بتتفعّل معاه */
document.addEventListener('change', (ev) => {
  const form = document.getElementById('stockAddForm');
  if (!form || !ev.target || !form.contains(ev.target)) return;
  if (!form.elements.pay) return;
  const pay = form.elements.pay.value;
  const w = form.elements.wallet;
  if (!w) return;
  const note = document.getElementById('sa-wallet-note');
  if (ev.target.name === 'pay') {
    w.disabled = pay !== 'cash';
    w.checked = pay === 'cash';
    if (note) note.textContent = pay === 'cash' ? '(بيسجّل المبلغ دخل لو بعت، ومصروف لو اشتريت)' : '(مقفول: بيفتح لوحده في البيع النقدي)';
  }
  form.elements.storeCat.disabled = !w.checked;
});

/* دين = دفعة واحدة افتراضيًا، قسط = كل شهر. لو غيّرت التكرار بنفسك مابنلمسوش */
document.addEventListener('change', (ev) => {
  const t = ev.target;
  if (!t || t.id !== 'p-kind') return;
  const form = t.form; const rep = form && form.elements.repeat;
  if (!rep) return;
  if (t.value === 'debt' && rep.value === 'monthly') rep.value = 'once';
  else if (t.value === 'installment' && rep.value === 'once') rep.value = 'monthly';
});
