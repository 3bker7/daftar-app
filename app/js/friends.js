/* ============ أصدقائي: what other people shared with him ============
   Nothing here is his money. A friend's wallet is read-only and is never
   added to his totals, his reports or his home screen. */
const Friends = (() => {
  const list = [];
  let loaded = false;

  const load = async () => {
    if (loaded) return list;
    try {
      const row = await DB.get('meta', 'friends');
      const arr = row && row.v && Array.isArray(row.v.list) ? row.v.list : [];
      list.length = 0;
      arr.forEach((f) => list.push(f));
    } catch (e) { /* nothing received yet */ }
    loaded = true;
    return list;
  };

  const save = async () => {
    await DB.put('meta', { k: 'friends', v: { list } });
  };

  /* after a wipe nothing stays in memory to be saved back later */
  const reset = () => { list.length = 0; loaded = false; };

  /* one friend, one wallet: everything he sent, kept together and separate */
  /* نفس الملف لو وصل مرتين مابيتضاعفش: كل سجل وكل ملف ليه مفتاح، وبنشوفه قبل
     ما نضيف. لو السجل جه من غير مفتاح، بنعمل له مفتاح ثابت من محتواه. */
  const keyOfEntry = (e) => String((e && (e.id || e.opId)) || '') ||
    ['e', e && e.date, e && e.title, e && e.amount, e && e.type, e && e.folderId].map((x) => String(x == null ? '' : x)).join('|');
  const keyOfFile = (x) => String((x && (x.id || x.hash || x.name)) || '');

  const receive = async (share) => {
    await load();
    const key = String(share.from || '').trim() || 'صديق';
    let f = list.filter((x) => x.from === key)[0];
    if (!f) {
      f = { id: 'fr-' + U.uid().slice(0, 8), from: key, at: share.at || new Date().toISOString(), entries: [], files: [], months: [] };
      list.push(f);
    }
    const seenE = new Set((f.entries || []).map(keyOfEntry));
    const seenF = new Set((f.files || []).map(keyOfFile));
    let addedE = 0;
    let addedF = 0;
    (share.entries || []).filter((e) => e && typeof e === 'object').forEach((e) => {
      const k = keyOfEntry(e);
      if (seenE.has(k)) return;
      seenE.add(k);
      f.entries.push(Object.assign({}, e, { id: (e && e.id) || k }));
      addedE++;
    });
    (share.files || []).filter((x) => x && typeof x === 'object').forEach((x) => {
      const k = keyOfFile(x);
      if (seenF.has(k)) return;
      seenF.add(k);
      f.files.push(x);
      addedF++;
    });
    (share.months || []).forEach((m) => { if (f.months.indexOf(m) < 0) f.months.push(m); });
    f.at = share.at || f.at;
    f.lastAdded = { entries: addedE, files: addedF };
    await save();
    return f;
  };

  const byId = (id) => list.filter((f) => f.id === id)[0] || null;

  const walletName = (f) => 'محفظة ' + (f.from || 'صديق');

  /* المصاريف = expense بس، والدخل = income بس. النقل بين محافظه مش مصروف
     ومش دخل، فمابيدخلش في الاتنين ومكتوب لوحده. */
  const summary = (f) => {
    const sum = (arr) => arr.reduce((s, e) => s + (Number(e.amount) || 0), 0);
    const kind = (e) => (typeof Reports !== 'undefined' && Reports.kindOf ? Reports.kindOf(e)
      : String((e && e.type) || '').toLowerCase() === 'income' ? 'income'
        : String((e && e.type) || '').toLowerCase() === 'transfer' ? 'transfer' : 'expense');
    const out = sum((f.entries || []).filter((e) => kind(e) === 'expense'));
    const income = sum((f.entries || []).filter((e) => kind(e) === 'income'));
    const moved = sum((f.entries || []).filter((e) => kind(e) === 'transfer'));
    return { count: (f.entries || []).length, out, income, moved, files: (f.files || []).length };
  };

  return { list, load, save, reset, receive, byId, walletName, summary };
})();
