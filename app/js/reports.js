/* ============ monthly reports, budgets, cycle history, CSV ============ */
const Reports = (() => {
  /* money out, money in, or money moved: old records said payment or installment, both money out */
  const kindOf = (e) => (typeof Categories !== 'undefined' ? Categories.kindOf(e)
    : (String((e && e.type) || '').toLowerCase() === 'income' ? 'income'
      : String((e && e.type) || '').toLowerCase() === 'transfer' ? 'transfer' : 'expense'));
  const kindLabel = (k) => (typeof Categories !== 'undefined' ? Categories.kindLabel(k) : (k === 'income' ? 'هيدخل محفظتي' : 'هيخرج من محفظتي'));

  const keyOf = (iso) => String(iso || '').slice(0, 7);
  const monthIso = (key) => key + '-01';
  const label = (key) => (key ? U.fmtMonth(monthIso(key)) : '—');
  const thisKey = () => U.todayISO().slice(0, 7);

  const shift = (key, n) => {
    const parts = String(key).split('-');
    const d = new Date(Number(parts[0]), Number(parts[1]) - 1 + n, 1);
    return U.toISO(d).slice(0, 7);
  };

  const inMonth = (entries, key) => (entries || []).filter((e) => e.date && keyOf(e.date) === key);

  const folderName = (folders, id) => {
    const f = (folders || []).find((x) => x.id === id);
    return f ? f.name : 'بدون فولدر';
  };

  const budgetOf = (folders, id) => {
    const f = (folders || []).find((x) => x.id === id);
    return f && Number(f.budget) > 0 ? Number(f.budget) : 0;
  };

  /* What went where in one month: the total, and each folder's part of it. */
  const byFolder = (entries, folders, key) => {
    const month = inMonth(entries, key);
    const list = month.filter((e) => kindOf(e) === 'expense');
    const incomeList = month.filter((e) => kindOf(e) === 'income');
    const transferList = month.filter((e) => kindOf(e) === 'transfer');
    const map = new Map();
    list.forEach((e) => {
      const k = e.folderId || '';
      const cur = map.get(k) || { folderId: e.folderId || null, total: 0, count: 0 };
      cur.total += Number(e.amount) || 0;
      cur.count += 1;
      map.set(k, cur);
    });
    const total = list.reduce((s, e) => s + (Number(e.amount) || 0), 0);
    const rows = Array.from(map.values()).map((r) => Object.assign({}, r, {
      name: folderName(folders, r.folderId),
      share: total > 0 ? Math.round((r.total / total) * 100) : 0,
      budget: budgetOf(folders, r.folderId)
    })).sort((a, b) => b.total - a.total);
    const incomeTotal = incomeList.reduce((s, e) => s + (Number(e.amount) || 0), 0);
    const transferTotal = transferList.reduce((s, e) => s + (Number(e.amount) || 0), 0);
    return {
      key, month, list, rows, total, count: list.length,
      incomeList, incomeTotal, incomeCount: incomeList.length,
      transferList, transferTotal, transferCount: transferList.length,
      net: incomeTotal - total
    };
  };

  /* One plain sentence for someone who will not read a chart. */
  const sentence = (rep) => {
    const cameIn = rep.incomeTotal > 0 ? ` ودخل محفظتك ${U.moneyNum(rep.incomeTotal)} ج.م.` : '';
    if (!rep.count) return rep.incomeTotal > 0 ? `مفيش حاجة خرجت من محفظتك في ${label(rep.key)}، بس دخل محفظتك ${U.moneyNum(rep.incomeTotal)} ج.م.` : `مفيش حاجة متسجلة في ${label(rep.key)}.`;
    const top = rep.rows[0];
    const others = rep.rows.length - 1;
    const rest = others === 1 ? ' والباقي كان في فولدر واحد.' : others === 2 ? ' والباقي اتقسم على فولدرين.' : others > 2 ? ` والباقي اتقسم على ${others} فولدرات.` : '.';
    return `صرفت ${U.moneyNum(rep.total)} ج.م في ${label(rep.key)} على ${rep.count} ${rep.count === 1 ? 'دفعة' : 'دفعات'}.${cameIn} أكتر حاجة كانت «${top.name}» بـ${U.moneyNum(top.total)} ج.م، يعني ${top.share}٪ من الشهر${rest}`;
  };

  const cycleTotal = (entries, startIso, endIso) => {
    const from = keyOf(startIso) + '-' + String(startIso).slice(8, 10);
    const inRange = (entries || []).filter((e) => e.date && e.date >= from && (!endIso || e.date <= endIso));
    const list = inRange.filter((e) => kindOf(e) === 'expense');
    const incomeTotal = inRange.filter((e) => kindOf(e) === 'income').reduce((s, e) => s + (Number(e.amount) || 0), 0);
    return { list, total: list.reduce((s, e) => s + (Number(e.amount) || 0), 0), incomeTotal };
  };

  /* Every month he has something in, newest first, with this month always on top. */
  const months = (entries) => {
    const set = new Set([thisKey()]);
    (entries || []).forEach((e) => { if (e.date) set.add(keyOf(e.date)); });
    return Array.from(set).sort().reverse();
  };

  /* One place for every movement: a month or all of them, out or in, one folder or all.
     Transfers are listed but kept out of both totals. */
  const moves = (entries, folders, opts) => {
    const o = opts || {};
    const kind = o.kind || 'all';
    const list = (entries || []).filter((e) => {
      if (o.key && o.key !== 'all' && (!e.date || keyOf(e.date) !== o.key)) return false;
      if (o.from && (!e.date || e.date < o.from)) return false;
      if (o.to && (!e.date || e.date > o.to)) return false;
      if (kind !== 'all' && kindOf(e) !== kind) return false;
      if (o.folderId && String(e.folderId || '') !== String(o.folderId)) return false;
      if (o.query) {
        const q = String(o.query).trim();
        if (q && String(e.title || '').indexOf(q) < 0 && String(e.notes || '').indexOf(q) < 0) return false;
      }
      return true;
    }).sort((a, b) => String(b.date || '').localeCompare(String(a.date || ''))
      || String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
    const sum = (arr) => arr.reduce((s, e) => s + (Number(e.amount) || 0), 0);
    const out = sum(list.filter((e) => kindOf(e) === 'expense'));
    const income = sum(list.filter((e) => kindOf(e) === 'income'));
    const moved = sum(list.filter((e) => kindOf(e) === 'transfer'));
    return { key: o.key || 'all', kind, folderId: o.folderId || '', list, out, income, moved, net: income - out, count: list.length };
  };

  const csvCell = (v) => {
    const s = v == null ? '' : String(v);
    return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  };

  /* Every record as one row: opens in Excel with the Arabic intact. */
  const csv = (entries, folders) => {
    const head = ['التاريخ', 'الاسم', 'المبلغ', 'الفولدر', 'النوع', 'رقم المرجع', 'ملاحظات', 'ملفات'];
    const lines = [head.join(',')];
    const sorted = (entries || []).slice().sort((a, b) => String(b.date).localeCompare(String(a.date)));
    sorted.forEach((e) => {
      lines.push([
        e.date || '',
        e.title || '',
        Number(e.amount) || 0,
        folderName(folders, e.folderId),
        kindLabel(kindOf(e)),
        e.ref || '',
        e.notes || '',
        (e.docs || []).map((d) => d.name).join(' | ')
      ].map(csvCell).join(','));
    });
    return '\ufeff' + lines.join('\r\n') + '\r\n';
  };

  return { kindOf, kindLabel, keyOf, label, thisKey, shift, inMonth, byFolder, sentence, cycleTotal, months, moves, csv, budgetOf, folderName };
})();
