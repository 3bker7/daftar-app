/* ============ النوت ============
   مفكرة على الجهاز: عنوان سطر واحد، ونص أو تشيك ليست، و8 ألوان كل واحد ليه اسم.
   الحفظ تلقائي: مفيش زرار حفظ، ومفيش سؤال «تحفظ التغييرات؟».
   مفيش سيرفر ومفيش حساب: كل نوتة على تليفونه. */
const Notes = (() => {
  const COLORS = [
    { id: 0, bg: '#fff8d6', ink: '#4a3f14', name: 'أصفر' },
    { id: 1, bg: '#ffe0e0', ink: '#5a2020', name: 'أحمر' },
    { id: 2, bg: '#ffe6c7', ink: '#5a3a12', name: 'برتقالي' },
    { id: 3, bg: '#e2f5d9', ink: '#22461c', name: 'أخضر' },
    { id: 4, bg: '#d9f0f5', ink: '#154049', name: 'سماوي' },
    { id: 5, bg: '#e0e6fb', ink: '#1e2b5c', name: 'أزرق' },
    { id: 6, bg: '#f0e0f7', ink: '#40204f', name: 'بنفسجي' },
    { id: 7, bg: '#ececec', ink: '#333333', name: 'رمادي' }
  ];
  const SORTS = [
    { id: 'updated', label: 'آخر تعديل' },
    { id: 'created', label: 'تاريخ الإنشاء' },
    { id: 'alpha', label: 'أبجدي' },
    { id: 'color', label: 'اللون' },
    { id: 'reminder', label: 'وقت التذكير' }
  ];
  const VIEWS = [
    { id: 'list', label: 'قايمة' },
    { id: 'details', label: 'تفاصيل' },
    { id: 'grid', label: 'شبكة' },
    { id: 'big', label: 'شبكة كبيرة' }
  ];
  const DAY = 86400000;
  const KEEP = 3;

  const state = { list: [], loaded: false, q: '', color: null, sort: 'updated', view: 'list', trash: false, names: {} };

  const colorOf = (n) => COLORS[Number(n && n.color) || 0] || COLORS[0];
  const colorName = (n) => state.names[String((n && n.color) || 0)] || colorOf(n).name;
  const titleOf = (n) => String((n && n.title) || '').trim();
  const showTitle = (n) => titleOf(n) || 'بدون عنوان';
  const bodyText = (n) => {
    if (!n) return '';
    if (n.type === 'check') return (n.items || []).map((i) => i.t).join('\n');
    return String(n.body || '');
  };
  const preview = (n) => bodyText(n).replace(/\s+/g, ' ').trim().slice(0, 90);
  const itemsOf = (n) => (Array.isArray(n.items) ? n.items : []);
  const doneCount = (n) => itemsOf(n).filter((i) => i.done).length;

  const ensure = async () => {
    if (state.loaded) return state;
    try {
      state.list = (await DB.getAll('notes')) || [];
    } catch (e) { state.list = []; }
    try {
      const row = await DB.get('meta', 'noteColors');
      state.names = (row && row.v) || {};
    } catch (e) { state.names = {}; }
    try {
      const row = await DB.get('meta', 'notePrefs');
      const v = (row && row.v) || {};
      if (v.sort) state.sort = v.sort;
      if (v.view) state.view = v.view;
    } catch (e) { /* defaults */ }
    state.loaded = true;
    await purge();
    return state;
  };

  const reload = async () => { state.loaded = false; return ensure(); };

  const save = async (note) => {
    const n = Object.assign({}, note);
    n.updated = new Date().toISOString();
    if (!n.created) n.created = n.updated;
    const ok = await DB.put('notes', n);
    if (ok === false) return false;
    const i = state.list.findIndex((x) => x.id === n.id);
    if (i >= 0) state.list[i] = n; else state.list.push(n);
    return true;
  };

  const blank = () => ({
    id: U.uid(),
    title: '',
    body: '',
    type: 'text',
    items: [],
    color: 0,
    created: new Date().toISOString(),
    updated: new Date().toISOString(),
    archived: false,
    inTrash: false,
    trashedAt: '',
    reminder: null,
    /* الأقسام: مقفولة افتراضيًا. وهي اللي بتشغّل قراءة النوتة والاقتراحات */
    active: false,
    sugg: {},
    suggSig: ''
  });

  /* السلة بتتنضف لوحدها بعد 3 أيام، زي باقي البرنامج */
  const purge = async () => {
    const now = Date.now();
    const gone = state.list.filter((n) => n.inTrash && n.trashedAt && (now - new Date(n.trashedAt).getTime()) > KEEP * DAY);
    for (const n of gone) {
      try { await DB.del('notes', n.id); } catch (e) { /* يتحاول تاني المرة الجاية */ }
    }
    if (gone.length) state.list = state.list.filter((n) => !gone.some((g) => g.id === n.id));
    return gone.length;
  };

  const toTrash = async (id) => {
    const n = state.list.find((x) => x.id === id);
    if (!n) return false;
    const copy = Object.assign({}, n, { inTrash: true, trashedAt: new Date().toISOString() });
    const ok = await DB.put('notes', copy);
    if (ok === false) return false;
    const i = state.list.findIndex((x) => x.id === id);
    if (i >= 0) state.list[i] = copy;
    return true;
  };

  const restore = async (id) => {
    const n = state.list.find((x) => x.id === id);
    if (!n) return false;
    const copy = Object.assign({}, n, { inTrash: false, trashedAt: '' });
    const ok = await DB.put('notes', copy);
    if (ok === false) return false;
    const i = state.list.findIndex((x) => x.id === id);
    if (i >= 0) state.list[i] = copy;
    return true;
  };

  const hardDelete = async (id) => {
    const ok = await DB.del('notes', id);
    if (ok === false) return false;
    state.list = state.list.filter((x) => x.id !== id);
    return true;
  };

  const byId = (id) => state.list.find((x) => x.id === id) || null;

  /* ---------- البحث: نفس تطبيع العربي اللي في المحلّل ---------- */
  const normText = (s) => String(s || '').split(/\s+/).map((w) => Categories.norm(w)).join(' ');
  const VARIANTS = { 'ا': '[اأإآ]', 'أ': '[اأإآ]', 'إ': '[اأإآ]', 'آ': '[اأإآ]', 'ى': '[ىي]', 'ي': '[ىي]', 'ة': '[ةه]', 'ه': '[ةه]' };
  const highlight = (text, q) => {
    const raw = String(text || '');
    if (!q) return U.esc(raw);
    const parts = normText(q).split(' ').filter(Boolean);
    if (!parts.length) return U.esc(raw);
    const pattern = parts.map((p) => p.split('').map((ch) => VARIANTS[ch] || ch.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('')).join('|');
    let re;
    try { re = new RegExp('(' + pattern + ')', 'gi'); } catch (e) { return U.esc(raw); }
    return raw.split(re).map((seg, i) => (i % 2 ? '<mark>' + U.esc(seg) + '</mark>' : U.esc(seg))).join('');
  };

  const matches = (n, q) => {
    const words = normText(q).split(' ').filter(Boolean);
    if (!words.length) return true;
    const hay = normText(titleOf(n) + ' ' + bodyText(n));
    return words.every((w) => hay.indexOf(w) > -1);
  };

  const active = () => state.list.filter((n) => !n.inTrash);
  const visible = () => {
    let list = state.list.filter((n) => (state.trash ? n.inTrash : (!n.inTrash && !n.archived)));
    if (state.color != null) list = list.filter((n) => (Number(n.color) || 0) === state.color);
    list = list.filter((n) => matches(n, state.q));
    const by = state.sort;
    list = list.slice().sort((a, b) => {
      if (by === 'alpha') return titleOf(a).localeCompare(titleOf(b), 'ar');
      if (by === 'created') return String(b.created || '').localeCompare(String(a.created || ''));
      if (by === 'color') return (Number(a.color) || 0) - (Number(b.color) || 0) || String(b.updated || '').localeCompare(String(a.updated || ''));
      if (by === 'reminder') {
        const at = (n) => (n.reminder && n.reminder.at ? n.reminder.at : '9999');
        return String(at(a)).localeCompare(String(at(b)));
      }
      return String(b.updated || '').localeCompare(String(a.updated || ''));
    });
    return list;
  };

  const countByColor = () => {
    const out = {};
    active().filter((n) => !n.archived).forEach((n) => {
      const c = String(Number(n.color) || 0);
      out[c] = (out[c] || 0) + 1;
    });
    return out;
  };

  /* ---------- الشاشة ---------- */
  const chips = () => {
    const counts = countByColor();
    const all = active().filter((n) => !n.archived).length;
    const chip = (id, label, num, bg, ink) => `<button class="chip notecolor${state.color === id ? ' on' : ''}" type="button" data-act="noteColor" data-id="${id == null ? '' : id}"${bg ? ` style="background:${bg};color:${ink}"` : ''}>${U.esc(label)}${num != null ? ` <b>${num}</b>` : ''}</button>`;
    return `<div class="notefilters">${chip(null, 'الكل', all)}${COLORS.map((c) => chip(c.id, state.names[String(c.id)] || c.name, counts[String(c.id)] || 0, c.bg, c.ink)).join('')}</div>`;
  };

  const card = (n) => {
    const c = colorOf(n);
    const checked = doneCount(n);
    const items = itemsOf(n).length;
    const sub = n.type === 'check'
      ? `${checked}/${items} خلص`
      : preview(n);
    const when = (n.reminder && n.reminder.type === 'pinned') ? '<span class="note-when">مثبتة</span>' : (n.reminder && n.reminder.at ? `<span class="note-when">${U.esc(U.fmtDate(String(n.reminder.at).slice(0, 10)))} ${n.reminder.time ? U.esc(n.reminder.time) : ''}</span>` : '');
    const title = highlight(showTitle(n), state.q);
    const body = state.view === 'details' ? `<p class="note-body">${highlight(preview(n), state.q)}</p>` : '';
    const sug = n.active ? suggest(n).cards.length : 0;
    return `<button class="notecard ${state.view}" type="button" data-act="openNote" data-id="${U.esc(n.id)}" style="background:${c.bg};color:${c.ink}">
      <span class="note-top"><b class="note-title">${title}</b>${when}${sug ? `<span class="note-when">${U.esc(sugWord(sug))}</span>` : ''}</span>
      ${body}
      <span class="note-sub">${highlight(sub, state.q)}</span>
      ${n.archived ? '<span class="note-sub">في الأرشيف</span>' : ''}
    </button>`;
  };

  /* ملاحظات التجربة: 5 اللي بيتستوردوا الأول، وبيتمسحوا بدوسة */
  const trialBar = () => {
    const n = state.list.filter((x) => x.trial && !x.inTrash).length;
    if (!n) return '';
    return `<div class="notetrial"><span>${n === 1 ? 'ملاحظة تجربة استيراد' : n + ' ملاحظات تجربة استيراد'}</span><button class="btn btn-quiet btn-sm" type="button" data-act="cnClearTrial">امسحهم</button></div>`;
  };
  const view = () => {
    const list = visible();
    const body = list.length
      ? `<div class="notelist ${state.view}">${list.map(card).join('')}</div>`
      : `<div class="card" style="padding:18px 17px"><p class="tiny">${state.trash ? 'السلة فاضية.' : (state.q ? 'مفيش نوتة فيها «' + U.esc(state.q) + '».' : 'مفيش نوت لسه. اضغط «نوتة جديدة» واكتب اللي في دماغك.')}</p></div>`;
    return `<div class="notes">
      <div class="notesearch">
        <input class="input" id="noteSearch" type="search" placeholder="دوّر في العنوان والنص والبنود" value="${U.esc(state.q)}" autocomplete="off">
      </div>
      ${state.trash ? '' : chips()}
      <div class="notebar">
        <button class="chip${state.trash ? ' on' : ''}" type="button" data-act="noteTrash">السلة</button>
        <button class="chip" type="button" data-act="noteSort">${U.esc((SORTS.find((s) => s.id === state.sort) || SORTS[0]).label)}</button>
        <button class="chip" type="button" data-act="noteView">${U.esc((VIEWS.find((v) => v.id === state.view) || VIEWS[0]).label)}</button>
        ${state.trash ? '' : '<button class="chip" type="button" data-act="noteImport">استيراد</button>'}
      </div>
      ${trialBar()}
      ${body}
      <div class="newbar"><button class="btn btn-primary btn-save" type="button" data-act="newNote">نوتة جديدة</button></div>
    </div>`;
  };

  /* ---------- المحرر ---------- */
  const reminderLine = (n) => {
    if (n && n.reminder && n.reminder.type === 'pinned') return 'متعلّق في شريط الحالة';
    if (!n.reminder || !n.reminder.at) return 'مفيش تذكير';
    const d = String(n.reminder.at).slice(0, 10);
    return U.fmtDate(d) + (n.reminder.time ? ' · ' + n.reminder.time : ' · يوم كامل');
  };

  const editor = (n) => {
    const isCheck = n.type === 'check';
    const rows = itemsOf(n).map((it, i) => `<div class="checkrow">
        <button class="checkdot${it.done ? ' on' : ''}" type="button" data-act="noteCheck" data-id="${i}" aria-label="خلاص">${it.done ? '✓' : ''}</button>
        <input class="input" data-noteitem="${i}" value="${U.esc(it.t || '')}" placeholder="بند جديد">
        <button class="iconbtn" type="button" data-act="noteItemDel" data-id="${i}" aria-label="امسح البند">✕</button>
      </div>`).join('');
    return `<div class="noteedit">
      <input class="input note-title-input" id="noteTitle" value="${U.esc(titleOf(n))}" placeholder="العنوان" autocomplete="off">
      <div class="notetypes">
        <button class="chip${isCheck ? '' : ' on'}" type="button" data-act="noteType" data-id="text">نص</button>
        <button class="chip${isCheck ? ' on' : ''}" type="button" data-act="noteType" data-id="check">تشيك ليست</button>
      </div>
      ${isCheck
        ? `<div class="checklist">${rows}<button class="btn btn-quiet btn-sm" type="button" data-act="noteItemAdd">+ بند</button></div>`
        : `<textarea class="input note-body-input" id="noteBody" rows="8" placeholder="اكتب هنا">${U.esc(String(n.body || ''))}</textarea>`}
      <div class="notecolors">${COLORS.map((c) => `<button class="swatch${(Number(n.color) || 0) === c.id ? ' on' : ''}" type="button" data-act="notePickColor" data-id="${c.id}" style="background:${c.bg};color:${c.ink}" aria-label="${U.esc(state.names[String(c.id)] || c.name)}">${(Number(n.color) || 0) === c.id ? '✓' : ''}</button>`).join('')}</div>
      <button class="btn btn-quiet btn-sm btn-block" type="button" data-act="noteColorName">اسم اللون: ${U.esc(colorName(n))}</button>
      <button class="btn btn-quiet btn-sm btn-block" type="button" data-act="noteReminder">${U.esc(reminderLine(n))}</button>
      ${suggestBox(n)}
      <div class="btnrow" style="margin-top:10px">
        <button class="btn btn-quiet btn-sm" type="button" data-act="noteShare" data-id="${U.esc(n.id)}">شارك كنص</button>
        <button class="btn btn-quiet btn-sm" type="button" data-act="noteArchive" data-id="${U.esc(n.id)}">${n.archived ? 'رجّع من الأرشيف' : 'أرشيف'}</button>
        <button class="btn btn-danger btn-sm" type="button" data-act="noteDelete" data-id="${U.esc(n.id)}">${n.inTrash ? 'امسح خلاص' : 'السلة'}</button>
      </div>
      <p class="tiny" style="text-align:center;margin-top:10px">الحفظ تلقائي — اخرج وقت ما تحب.</p>
    </div>`;
  };

  const asText = (n) => {
    const lines = [showTitle(n)];
    if (n.type === 'check') itemsOf(n).forEach((i) => lines.push((i.done ? '✓ ' : '• ') + i.t));
    else if (bodyText(n)) lines.push(bodyText(n));
    if (n.reminder && n.reminder.at) lines.push('تذكير: ' + reminderLine(n));
    return lines.join('\n');
  };

  /* التذكيرات بتمشي مع نفس منبّه المهام، فبترن حتى والتطبيق مقفول */
  const pinned = () => active().filter((n) => !n.archived && n.reminder && n.reminder.type === 'pinned');
  const reminders = (now) => active()
    .filter((n) => !n.archived && n.reminder && n.reminder.at && n.reminder.type !== 'pinned')
    .map((n) => ({ id: 'note:' + n.id, at: String(n.reminder.at).length > 10 ? String(n.reminder.at) : String(n.reminder.at) + 'T' + (n.reminder.time || '09:00') + ':00', title: showTitle(n), sound: '' }))
    .filter((r) => { const d = new Date(r.at); return !isNaN(d.getTime()) && d.getTime() > (now || Date.now()); });

  /* ---------- الاقتراحات: النوتة بتتقري سطر سطر ----------
     مفيش حاجة بتتعمل لوحدها. كل سطر بيطلع منه اقتراح واحد أو اتنين، والاقتراح
     واقف على دوسة «أضف» وبعدها تأكيد. اللي مش واضح بيتسأل عنه بدل ما يتخمن. */
  const H = (s) => {
    let h = 5381;
    const t = String(s || '');
    for (let i = 0; i < t.length; i += 1) h = ((h << 5) + h + t.charCodeAt(i)) >>> 0;
    return h.toString(36);
  };
  const sigOf = (n) => H(titleOf(n) + '|' + (n && n.type === 'check' ? itemsOf(n).map((i) => i.t).join('|') : String((n && n.body) || '')));
  const linesOf = (n) => {
    const raw = n && n.type === 'check'
      ? itemsOf(n).filter((i) => !i.done).map((i) => i.t)
      : String((n && n.body) || '').split('\n');
    return raw.map((t) => String(t || '').trim()).filter(Boolean);
  };
  const timeText = (t) => {
    const m = /^(\d{1,2}):(\d{2})$/.exec(String(t || ''));
    if (!m) return '';
    const h = Number(m[1]);
    const h12 = h % 12 === 0 ? 12 : h % 12;
    return h12 + (m[2] === '00' ? '' : ':' + m[2]) + ' ' + (h >= 12 ? 'مساءً' : 'صباحًا');
  };
  const dayText = (iso, today0) => {
    const today = today0 || U.todayISO();
    if (iso === today) return 'النهاردة';
    if (iso === U.addDays(today, 1)) return 'بكرة';
    return U.fmtWeek(iso).replace('،', '');
  };
  /* تاريخ السطر: الأرقام الأول (5/12)، وبعدها الكلام (بكرة، السبت الجاي) */
  const dateOfLine = (line, today) => {
    const nd = Parse.numDate(line, today);
    if (nd) {
      /* التاريخ بيتشال من اسم المنبه، وأيام الأسبوع كمان */
      const rest = line.split(nd.matched).join(' ').replace(/\s+/g, ' ').trim();
      const w2 = Parse.when(rest || line, today);
      return { date: nd.date, explicit: true, time: '', hasTime: false, title: (w2 && w2.title) || rest || line };
    }
    const w = Parse.when(line, today);
    /* when() بترجع label زي «بكرة · 9 الصبح»، والنهاردة معناها إن مفيش تاريخ مكتوب */
    const lab = String((w && w.label) || '').split(' · ')[0];
    const ex = !!(w && w.ok && (w.hasTime || (lab && lab !== 'النهاردة')));
    return { date: ex ? w.date : today, explicit: ex, time: ex ? (w.time || '') : '', hasTime: !!(ex && w.hasTime), title: (w && w.title) || line };
  };
  /* «الأسبوع الجاي» و«الشهر الجاي» بيتشالوا من اسم المنبه: مش اسم، ده وقت */
  const stripPeriod = (t) => String(t || '')
    .replace(/ال(?:أ|ا)سبوع\s*(?:الجاي|الجاى|الجاية|القادم|القادمة|ده|دا|الحالي)/g, ' ')
    .replace(/الشهر\s*(?:الجاي|الجاى|الجاية|القادم|القادمة|ده|دا|الحالي)/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const suggest = (n, today0) => {
    const today = today0 || U.todayISO();
    if (!n || !n.active) return { on: false, cards: [] };
    const sig = sigOf(n);
    const decided = (n.suggSig === sig && n.sugg) ? n.sugg : {};
    const seen = {};
    const cards = [];
    let decidedCount = 0;
    const name = showTitle(n);
    const push = (c) => {
      const base = c.kind + ':' + H(c.line);
      seen[base] = (seen[base] || 0) + 1;
      c.key = base + (seen[base] > 1 ? '#' + seen[base] : '');
      c.noteId = n.id;
      if (decided[c.key]) { decidedCount += 1; return; }
      cards.push(c);
    };

    /* كل سطر بيتقري لوحده الأول */
    const info = linesOf(n).map((line) => {
      const occ = Parse.occasionIn(line);
      const d = dateOfLine(line, today);
      const p = Parse.parse(line, today);
      const first = (p && p.ok && p.items && p.items.length) ? p.items[0] : null;
      const intent = Parse.isIntent(line);
      const period = Parse.periodIn(line);
      const date = d.explicit ? d.date : ((p && p.ok && p.date) || d.date);
      return { line, occ, d, p, first, intent, period, date, future: date > today, time: d.time || '' };
    });

    /* سطر من غير تاريخ بياخد تاريخ السطر اللي جنبه اللي فيه تاريخ ومفيهوش مبلغ:
       «فرح محمود السبت 5/12» / «هجيب هدية 800» = مهمة يوم الفرح */
    info.forEach((it, i) => {
      if (it.d.explicit || it.period) return;
      if (!it.first && !it.intent) return;
      const near = [info[i - 1], info[i + 1]].filter(Boolean);
      const donor = near.filter((x) => x.d.explicit && !x.first)[0] || near.filter((x) => x.d.explicit)[0];
      if (!donor) return;
      it.borrowed = true;
      it.date = donor.date;
      it.future = it.date > today;
      if (!it.time) it.time = donor.time || '';
    });

    info.forEach((it) => {
      const { line, occ, d, p, first, intent, period } = it;
      const date = it.date;
      const future = it.future || (period && !d.explicit);
      const title = stripPeriod(String(d.title || line).replace(/\s+/g, ' ')).slice(0, 70);
      const askPick = (why) => push({
        kind: 'ask', line, title: title || line, date, time: d.time || (occ ? occ.time : '') || '09:00', pick: true,
        text: '«' + line + '» ' + why
      });
      if (occ) {
        if (!d.explicit) {
          if (period) askPick(period.label + ' مش يوم محدد. اختار اليوم وأنا أعملك منبه.');
          else push({ kind: 'ask', line, text: '«' + line + '» مناسبة من غير تاريخ. اكتب يوم إيه في السطر، وأنا أعملك منبه.' });
        } else {
          const time = d.time || it.time || occ.time || '09:00';
          push({
            kind: 'reminder', line, occ: occ.type, title: title || occ.label, date, time,
            text: 'منبه · ' + dayText(date, today) + ' · ' + timeText(time) + ' · من نوتة «' + name + '»'
          });
        }
      }
      if (!first && !intent) {
        if (!occ && period) askPick(period.label + ' مش يوم محدد. اختار اليوم وأنا أفكّرك.');
        return;
      }
      /* نية شراء أو يوم لسه جاي: عمرها ما بتتسجل مصروف */
      if (intent || future) {
        if (occ) return;                       /* المنبه اللي فوق كفاية للسطر ده */
        if (!d.explicit && !it.borrowed) {
          if (period) askPick(period.label + ' مش يوم محدد. اختار اليوم وأنا أفكّرك بدل ما أسجّلها مصروف.');
          else push({ kind: 'ask', line, text: '«' + line + '» نية شراء من غير يوم. اكتب اليوم في السطر، وأنا أفكّرك بدل ما أسجّلها مصروف.' });
          return;
        }
        const time = d.time || it.time || '09:00';
        /* اسم المنبه من غير المبلغ: «هجيب هدية 800» تبقى «هجيب هدية» */
        const clean = String(title || line).replace(/\b\d+([.,]\d+)?\b/g, ' ').replace(/\s+/g, ' ').trim();
        push({
          kind: 'reminder', line, intent: true, title: clean || title || line, date, time,
          text: 'مهمة · ' + dayText(date, today) + ' · ' + timeText(time) + ' · من نوتة «' + name + '»'
        });
        return;
      }
      if (!first) return;
      push({
        kind: 'expense', line, amount: first.amount, catName: first.catName || '', date,
        text: 'حركة · ' + U.money(first.amount) + ' · ' + (first.catName || 'من غير فئة') + ' · ' + dayText(date, today) + ' · من نوتة «' + name + '»'
      });
    });
    return { on: true, cards, sig, decided: decidedCount };
  };
  /* القرار بيتخزن مع النوتة. لو النوتة اتغيرت، القرارات القديمة بتتشال
     عشان الاقتراح اللي اتغير يرجع يتشاف من جديد */
  const decide = (n, key, what) => {
    if (!n) return null;
    const sig = sigOf(n);
    const base = (n.suggSig === sig && n.sugg) ? n.sugg : {};
    n.sugg = Object.assign({}, base, { [key]: what === 'added' ? 'added' : 'ignored' });
    n.suggSig = sig;
    return n;
  };
  const sugWord = (k) => (k === 1 ? 'اقتراح' : k === 2 ? 'اقتراحين' : k + ' اقتراحات');
  const suggestBox = (n) => {
    const s = suggest(n);
    const cards = s.cards.map((c) => {
      const buttons = c.kind === 'ask'
        ? `${c.pick ? `<button class="btn btn-primary btn-sm" type="button" data-act="suggEdit" data-id="${U.esc(c.key)}">اختار اليوم</button>` : ''}<button class="btn btn-quiet btn-sm" type="button" data-act="suggIgnore" data-id="${U.esc(c.key)}">تمام</button>`
        : `<button class="btn btn-primary btn-sm" type="button" data-act="suggAdd" data-id="${U.esc(c.key)}">أضف</button><button class="btn btn-quiet btn-sm" type="button" data-act="suggEdit" data-id="${U.esc(c.key)}">عدّل</button><button class="btn btn-quiet btn-sm" type="button" data-act="suggIgnore" data-id="${U.esc(c.key)}">تجاهل</button>`;
      return `<div class="suggcard ${c.kind}"><div class="sugg-text">${U.esc(c.text)}</div><div class="btnrow">${buttons}</div></div>`;
    }).join('');
    const hint = n.active
      ? 'إنجوبيا بتقرا النوتة وتقترح منبه في المهام أو حركة في الفلوس. مفيش حاجة بتتعمل غير لما تدوس «أضف».'
      : 'لما تفتحها، إنجوبيا تقرا النوتة وتقترح منبه أو حركة — وإنت اللي توافق.';
    return `<div class="notesugg">
      <button class="notetoggle${n.active ? ' on' : ''}" type="button" data-act="noteActive" aria-pressed="${n.active ? 'true' : 'false'}"><span>فعّالة على الأقسام</span><span class="knob" aria-hidden="true"></span></button>
      <p class="tiny">${hint}</p>
      ${n.active ? (cards || `<p class="tiny">${s.decided ? 'تمام، كل الاقتراحات اتعملت أو اتشالت. لو عدّلت النوتة هرجع أشوفها من جديد.' : 'مفيش حاجة واضحة في النوتة دي. اكتب سطر فيه مناسبة أو مبلغ.'}</p>`) : ''}
    </div>`;
  };

  return {
    COLORS, SORTS, VIEWS, state, ensure, reload, save, blank, purge, toTrash, restore, hardDelete, byId,
    view, editor, asText, reminders, pinned, colorOf, colorName, showTitle, itemsOf, highlight, matches, visible,
    suggest, sigOf, linesOf, decide, timeText, dayText, suggestBox, sugWord,
    setPrefs: async () => { try { await DB.put('meta', { k: 'notePrefs', v: { sort: state.sort, view: state.view } }); } catch (e) { /* مش مشكلة */ } },
    setNames: async (names) => { state.names = names; try { await DB.put('meta', { k: 'noteColors', v: names }); } catch (e) { /* مش مشكلة */ } }
  };
})();
