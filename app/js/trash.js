/* ============ سلة المهملات ============
   أي حاجة بتتمسح من البرنامج بتروح هنا 3 أيام بالظبط، وترجع بضغطة.
   بعد الـ3 أيام بتتمسح من على تليفونه خلاص. التنضيف بيحصل أول ما البرنامج يفتح،
   ومن غير ما يحتاج يفتح شاشة السلة.
   السلة نفسها على الجهاز: مفيش سيرفر ومفيش نسخة بره. */
const Trash = (() => {
  const DAY = 86400000;
  const KEEP = 3;
  const state = { list: [], loaded: false };

  /* اسم النوع زي ما هو مكتوب في الشاشة */
  const KINDS = {
    entries: 'حركة',
    folders: 'فولدر',
    invoices: 'فاتورة ببنود',
    tasks: 'مهمة',
    items: 'صنف مخزن',
    plans: 'قسط',
    customers: 'عميل',
    companyPlans: 'قسط شركة',
    recurring: 'حركة متكررة'
  };

  const labelOf = (store, item) => {
    const it = item || {};
    if (store === 'folders') return String(it.name || '');
    if (store === 'tasks') return String(it.title || '');
    if (store === 'invoices') return 'فاتورة ' + String(it.no || '') + (it.customer ? ' · ' + it.customer : '');
    if (store === 'entries') return String(it.title || '') + (it.amount != null ? ' · ' + U.money(it.amount) : '');
    if (store === 'items') return String(it.name || '');
    return String(it.title || it.name || '');
  };

  const load = async () => {
    try { state.list = (await DB.getAll('trash')) || []; } catch (e) { state.list = []; }
    state.loaded = true;
    return state;
  };

  const atOf = (row) => {
    const t = new Date(String((row && row.at) || '')).getTime();
    return isNaN(t) ? 0 : t;
  };
  const leftMs = (row, now) => (atOf(row) + KEEP * DAY) - (now || Date.now());
  const daysLeft = (row, now) => Math.max(0, Math.ceil(leftMs(row, now) / DAY));
  const alive = (now) => state.list.filter((r) => leftMs(r, now) > 0).sort((a, b) => atOf(b) - atOf(a));
  const count = () => alive().length;

  /* بتحط السجل في السلة. لو الكتابة فشلت بترجع false، وصاحبها بيقول للمستخدم */
  const put = async (store, item, extra) => {
    if (!store || !item || !item.id) return false;
    const row = {
      id: U.uid(),
      store,
      item,
      kind: KINDS[store] || 'سجل',
      label: labelOf(store, item),
      at: new Date().toISOString()
    };
    if (extra && typeof extra === 'object') Object.keys(extra).forEach((k) => { row[k] = extra[k]; });
    if (await DB.put('trash', row) === false) return false;
    state.list.push(row);
    return row;
  };

  /* المسح النهائي: اللي عدّى عليه 3 أيام بالظبط. بيرجّع الصفوف اللي اتشالت
     عشان اللي برّه ينضّف ملفاتها وصورها */
  const purge = async (now) => {
    const dead = state.list.filter((r) => leftMs(r, now) <= 0);
    const gone = [];
    for (let i = 0; i < dead.length; i += 1) {
      const r = dead[i];
      if (await DB.del('trash', r.id) !== false) {
        gone.push(r);
        state.list = state.list.filter((x) => x.id !== r.id);
      }
    }
    return gone;
  };

  /* تراجع فوري (7 ثواني): السجل رجع، فالسلة مالهاش لازمة */
  const has = (store, id) => state.list.some((r) => r.store === store && r.item && r.item.id === id);
  const forget = async (store, id) => {
    const rows = state.list.filter((r) => r.store === store && r.item && r.item.id === id);
    let n = 0;
    for (let i = 0; i < rows.length; i += 1) {
      if (await DB.del('trash', rows[i].id) !== false) {
        n += 1;
        state.list = state.list.filter((x) => x.id !== rows[i].id);
      }
    }
    return n;
  };

  const restore = async (rowId) => {
    const row = state.list.filter((r) => r.id === rowId)[0];
    if (!row) return { ok: false, reason: 'مش لاقيها في السلة' };
    if (leftMs(row) <= 0) return { ok: false, reason: 'عدّت الـ3 أيام، ومش هينفع ترجع' };
    let exists = null;
    try { exists = await DB.get(row.store, row.item.id); } catch (e) { exists = null; }
    if (exists) return { ok: false, reason: 'فيه حاجة بنفس المعرّف موجودة أصلًا' };
    if (await DB.put(row.store, row.item) === false) return { ok: false, reason: 'مقدرتش أرجّعها، جرّب تاني' };
    if (await DB.del('trash', row.id) === false) return { ok: false, reason: 'رجعت، بس ماقدرتش أشيلها من السلة' };
    state.list = state.list.filter((r) => r.id !== rowId);
    return { ok: true, row };
  };

  const drop = async (rowId) => {
    const row = state.list.filter((r) => r.id === rowId)[0] || null;
    if (await DB.del('trash', rowId) === false) return null;
    state.list = state.list.filter((r) => r.id !== rowId);
    return row;
  };

  const clearAll = async () => {
    let n = 0;
    const rows = state.list.slice();
    for (let i = 0; i < rows.length; i += 1) {
      if (await DB.del('trash', rows[i].id) !== false) {
        n += 1;
        state.list = state.list.filter((r) => r.id !== rows[i].id);
      }
    }
    return n;
  };

  return { state, load, put, purge, restore, drop, clearAll, alive, daysLeft, leftMs, count, has, forget, KINDS, KEEP };
})();
