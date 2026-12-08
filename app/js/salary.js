/* ============ monthly salary cycle ============ */
const Salary = (() => {
  const DEFAULT = { amount: 0, resetDay: 1, resetTime: '09:00', cycleStart: null };

  const norm = (s) => Object.assign({}, DEFAULT, s || {});

  const at = (y, m, day, hh, mm) => {
    const lastDay = new Date(y, m + 1, 0).getDate();
    const dd = Math.min(day === 'last' ? lastDay : Number(day) || 1, lastDay);
    return new Date(y, m, dd, hh, mm, 0, 0);
  };

  /* the scheduled reset at or before now (or the next one when forward) */
  const scheduled = (now, day, time, forward) => {
    const parts = String(time || '09:00').split(':');
    const hh = Number(parts[0]) || 0;
    const mm = Number(parts[1]) || 0;
    let c = at(now.getFullYear(), now.getMonth(), day, hh, mm);
    if (forward) {
      if (c <= now) c = at(now.getFullYear(), now.getMonth() + 1, day, hh, mm);
    } else if (c > now) {
      c = at(now.getFullYear(), now.getMonth() - 1, day, hh, mm);
    }
    return c;
  };

  /* Where this cycle starts, when the next reset is, and whether it is waiting on his OK.
     The cycle never moves by itself: it only starts over when he confirms. */
  const cycle = (salary, now) => {
    const s = norm(salary);
    const today = now || new Date();
    let start = s.cycleStart ? new Date(s.cycleStart) : null;
    if (!start || isNaN(start.getTime())) start = scheduled(today, s.resetDay, s.resetTime, false);
    const next = scheduled(start, s.resetDay, s.resetTime, true);
    return { start, next, due: today >= next };
  };

  /* Counts what was spent inside the cycle: on or after its start (by the moment
     it was logged when it falls on the start day), and not dated in the future. */
  const spentIn = (entries, start, now) => {
    const from = U.toISO(start);
    const today = U.toISO(now || new Date());
    return (entries || []).filter((e) => {
      if (typeof Categories !== 'undefined' && Categories.kindOf(e) !== 'expense') return false;
      if (!e.date || e.date < from || e.date > today) return false;
      if (e.date === from && e.createdAt) {
        const c = new Date(e.createdAt);
        if (!isNaN(c.getTime()) && c < start) return false;
      }
      return true;
    });
  };

  const breakdown = (entries, start) => {
    const list = spentIn(entries, start);
    const map = new Map();
    list.forEach((e) => {
      const key = e.folderId || '';
      const cur = map.get(key) || { folderId: e.folderId, total: 0, count: 0 };
      cur.total += Number(e.amount) || 0;
      cur.count += 1;
      map.set(key, cur);
    });
    const rows = Array.from(map.values()).sort((a, b) => b.total - a.total);
    const total = rows.reduce((s, r) => s + r.total, 0);
    return { list, rows, total };
  };

  const remaining = (salary, entries, start) => {
    const s = norm(salary);
    const b = breakdown(entries, start);
    return { spent: b.total, left: (Number(s.amount) || 0) - b.total, rows: b.rows, list: b.list };
  };

  return { DEFAULT, norm, cycle, spentIn, breakdown, remaining };
})();
