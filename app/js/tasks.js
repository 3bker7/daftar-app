/* ============ المهام ============
   مهمة = اسم + وقت. الوقت هو اللي بيشغّل التنبيه، والتنبيه بيطلع من أندرويد نفسه
   (AlarmManager + إشعار) عشان يشتغل والتطبيق مقفول. النغمة بتتختار من جهازه.
   مفيش سيرفر ومفيش حساب: كل حاجة على تليفونه هو. */
const Tasks = (() => {
  const state = { list: [], loaded: false };

  const pad = (n) => (n < 10 ? '0' + n : '' + n);
  const stampOf = (t) => String((t && t.at) || '');
  const dateOf = (t) => stampOf(t).slice(0, 10);
  const timeOf = (t) => stampOf(t).slice(11, 16);

  /* 'YYYY-MM-DDTHH:MM' محلي زي ما هو، من غير أي تحويل لتوقيت UTC */
  const atDate = (t) => {
    const s = stampOf(t);
    if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(s)) return null;
    const d = new Date(s.slice(0, 4), Number(s.slice(5, 7)) - 1, Number(s.slice(8, 10)), Number(s.slice(11, 13)), Number(s.slice(14, 16)), 0, 0);
    return isNaN(d.getTime()) ? null : d;
  };
  const stamp = (dateISO, time) => String(dateISO || '') + 'T' + (String(time || '09:00').slice(0, 5));

  const load = async () => {
    try { state.list = (await DB.getAll('tasks')) || []; } catch (e) { state.list = []; }
    state.loaded = true;
    return state;
  };

  const byAt = (a, b) => stampOf(a).localeCompare(stampOf(b));
  const open = () => state.list.filter((t) => t && !t.done && stampOf(t)).sort(byAt);
  const doneList = () => state.list.filter((t) => t && t.done).sort((a, b) => String(b.doneAt || '').localeCompare(String(a.doneAt || '')));
  const late = (t, now) => {
    const d = atDate(t);
    return !!(t && !t.done && d && d.getTime() < (now || Date.now()));
  };
  const get = (id) => state.list.filter((t) => t && t.id === id)[0] || null;

  const check = (form) => {
    const title = String((form && form.title) || '').trim();
    const at = String((form && form.at) || '').trim();
    if (!title) return { ok: false, reason: 'اكتب اسم المهمة' };
    if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(at)) return { ok: false, reason: 'اختار التاريخ والوقت' };
    return { ok: true, title, at };
  };

  const add = async (form) => {
    const c = check(form);
    if (!c.ok) throw new Error(c.reason);
    const now = new Date().toISOString();
    const t = {
      id: U.uid(),
      title: c.title,
      at: c.at,
      notes: String((form && form.notes) || ''),
      sound: String((form && form.sound) || ''),
      soundName: String((form && form.soundName) || ''),
      done: false,
      doneAt: null,
      createdAt: now,
      updatedAt: now
    };
    if (await DB.put('tasks', t) === false) throw new Error('save');
    state.list.push(t);
    return t;
  };

  const save = async (id, form) => {
    const cur = get(id);
    if (!cur) throw new Error('missing');
    const c = check(form);
    if (!c.ok) throw new Error(c.reason);
    const next = Object.assign({}, cur, {
      title: c.title,
      at: c.at,
      notes: String((form && form.notes) || ''),
      sound: String((form && form.sound) || ''),
      soundName: String((form && form.soundName) || ''),
      updatedAt: new Date().toISOString()
    });
    if (await DB.put('tasks', next) === false) throw new Error('save');
    state.list[state.list.findIndex((x) => x.id === id)] = next;
    return next;
  };

  const setDone = async (id, on) => {
    const cur = get(id);
    if (!cur) return false;
    const next = Object.assign({}, cur, { done: !!on, doneAt: on ? new Date().toISOString() : null, updatedAt: new Date().toISOString() });
    if (await DB.put('tasks', next) === false) return false;
    state.list[state.list.findIndex((x) => x.id === id)] = next;
    return true;
  };

  const del = async (id) => {
    const ok = await DB.del('tasks', id);
    if (ok !== false) state.list = state.list.filter((x) => x.id !== id);
    return ok !== false;
  };

  /* اللي هيتبعت لأندرويد: المهام اللي لسه مخلصتش ووقتها جاي */
  const reminders = (now) => open()
    .filter((t) => { const d = atDate(t); return d && d.getTime() > (now || Date.now()); })
    .map((t) => ({ id: t.id, at: stampOf(t), title: t.title, sound: t.sound || '' }));

  const soundLabel = (t) => (t && t.sound ? (t.soundName || 'نغمة مختارة') : 'نغمة التليفون');
  const dayName = (iso) => {
    const d = new Date(iso + 'T12:00:00');
    if (isNaN(d.getTime())) return '';
    return ['الأحد', 'الاتنين', 'الثلاث', 'الأربع', 'الخميس', 'الجمعة', 'السبت'][d.getDay()] || '';
  };
  const whenLabel = (t) => {
    const d = dateOf(t);
    if (!d) return '';
    const today = U.todayISO();
    const tm = U.addDays(today, 1);
    const day = d === today ? 'النهاردة' : (d === tm ? 'بكرة' : dayName(d) + ' ' + U.fmtDate(d));
    return day + ' · ' + timeOf(t);
  };

  return { state, load, add, save, setDone, del, get, open, doneList, late, reminders, atDate, dateOf, timeOf, stamp, soundLabel, whenLabel, dayName };
})();
