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
  const receive = async (share) => {
    await load();
    const key = String(share.from || '').trim() || 'صديق';
    let f = list.filter((x) => x.from === key)[0];
    if (!f) {
      f = { id: 'fr-' + U.uid().slice(0, 8), from: key, at: share.at || new Date().toISOString(), entries: [], files: [], months: [] };
      list.push(f);
    }
    (share.entries || []).forEach((e) => f.entries.push(e));
    (share.files || []).forEach((x) => f.files.push(x));
    (share.months || []).forEach((m) => { if (f.months.indexOf(m) < 0) f.months.push(m); });
    f.at = share.at || f.at;
    await save();
    return f;
  };

  const byId = (id) => list.filter((f) => f.id === id)[0] || null;

  const walletName = (f) => 'محفظة ' + (f.from || 'صديق');

  const summary = (f) => {
    const sum = (arr) => arr.reduce((s, e) => s + (Number(e.amount) || 0), 0);
    const out = sum((f.entries || []).filter((e) => Reports.kindOf(e) !== 'income'));
    const income = sum((f.entries || []).filter((e) => Reports.kindOf(e) === 'income'));
    return { count: (f.entries || []).length, out, income, files: (f.files || []).length };
  };

  return { list, load, save, reset, receive, byId, walletName, summary };
})();
