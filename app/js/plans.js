/* ============ plans, dues and debts ============
   Three separate things, kept apart on purpose:
   - the plan: what he agreed to (amount, count, repeat, first date)
   - the schedule: one row per due date, each with its own state
   - the payments: entries he actually recorded, each pointing at the dues it paid
   A due is never skipped or deleted. A missed one stays متأخر until it is paid. */
const Plans = (() => {
  const KINDS = {
    installment: 'قسط',
    debt: 'دين'
  };

  const step = (iso, repeat) => {
    if (repeat === 'weekly') return U.addDays(iso, 7);
    if (repeat === 'yearly') return U.addYears(iso, 1);
    if (repeat === 'once') return null;
    return U.addMonths(iso, 1);
  };

  const back = (iso, repeat, n) => {
    let d = iso;
    for (let i = 0; i < n; i++) {
      const prev = repeat === 'weekly' ? U.addDays(d, -7) : repeat === 'yearly' ? U.addYears(d, -1) : U.addMonths(d, -1);
      if (!prev) break;
      d = prev;
    }
    return d;
  };

  /* The schedule itself. A plan with no count gets two years of dues, enough to show
     what is coming without inventing an end date he never gave. */
  const build = (p) => {
    const repeat = p.repeat || 'monthly';
    const start = p.start || p.nextDue || U.todayISO();
    const end = p.end || '';
    const wanted = Number(p.count) || 0;
    const cap = wanted || 24;
    const dues = [];
    let d = start;
    for (let i = 0; i < cap && d; i++) {
      if (end && d > end) break;
      /* a due is known by its date, not by its place in the list: rebuilding the
         schedule can never move a payment onto a different due */
      dues.push({ id: 'd@' + d, n: i + 1, due: d, status: 'due', paidAt: null, entryId: null });
      d = step(d, repeat);
    }
    return dues;
  };

  /* Older records only had a next date and a paid counter, so the schedule is
     rebuilt backwards from the next date and the paid ones are marked as already paid. */
  const migrate = (p) => {
    const plan = Object.assign({}, p);
    /* قرض and دين are the same thing to him: old loans keep their numbers and read as دين */
    if (plan.kind === 'loan') plan.kind = 'debt';
    if (Array.isArray(plan.dues) && plan.dues.length) return plan;
    const repeat = plan.repeat || 'monthly';
    const paid = Number(plan.paidCount) || 0;
    const hasStart = !!plan.start;
    const anchor = hasStart ? plan.start : (plan.nextDue || U.todayISO());
    /* an old record has no start: its next date minus what he already paid is where it began */
    plan.start = (!hasStart && paid > 0) ? back(anchor, repeat, paid) : anchor;
    plan.dues = build(plan);
    for (let i = 0; i < paid && i < plan.dues.length; i++) {
      plan.dues[i].status = 'paid';
      plan.dues[i].paidAt = null;
    }
    return plan;
  };

  /* Everything that shapes the schedule. Change any of it and the dues are rebuilt;
     a payment always follows its own due, never a position in the list. */
  const sameShape = (a, b) => {
    const num = (x) => Number(x) || 0;
    return a.start === b.start && a.count === b.count && a.repeat === b.repeat
      && num(a.amount) === num(b.amount) && num(a.graceDays) === num(b.graceDays)
      && (a.end || '') === (b.end || '');
  };

  const reshape = (base, next) => {
    const before = Array.isArray(base && base.dues) ? base.dues : [];
    if (before.length && sameShape(base, next)) return before.map((d) => Object.assign({}, d));
    const dues = build(next);
    const byId = {};
    const byDate = {};
    const used = {};
    /* الخريطة من كل قسط ليه مدفوع، مش من المدفوع بالكامل بس: القسط اللي اتدفع جزء منه
       لسه 'due'، وكان بيتوه ومعاه اللي اتدفع فيه. */
    before.filter((d) => d.status === 'paid' || Number(d.paidSoFar) > 0).forEach((d) => {
      byId[d.id] = d;
      if (!byDate[d.due]) byDate[d.due] = d;
    });
    dues.forEach((d) => {
      const old = byId[d.id] || byDate[d.due];
      if (!old || used[old.id]) return;
      used[old.id] = true;
      d.paidAt = old.paidAt;
      d.entryId = old.entryId;
      d.paidSoFar = Number(old.paidSoFar) || 0;
      const dueAmt = Number(d.amount) || Number(next.amount) || 0;
      /* المدفوع بالكامل بيفضل مدفوع؛ والمدفوع جزئيًا بيفضل مفتوح ومعه اللي اتدفع فيه */
      d.status = (old.status === 'paid' || (dueAmt > 0 && d.paidSoFar >= dueAmt - 0.005)) ? 'paid' : 'due';
    });
    /* a payment whose due is no longer in the schedule is still money he paid:
       it stays as a paid row so the record is never silently dropped */
    before.forEach((d) => {
      if (d.status !== 'paid' || used[d.id]) return;
      dues.push({ id: d.id, n: 0, due: d.due, status: 'paid', paidAt: d.paidAt, entryId: d.entryId, carried: true });
    });
    dues.sort((a, b) => (a.due < b.due ? -1 : a.due > b.due ? 1 : 0));
    dues.forEach((d, i) => { d.n = i + 1; });
    return dues;
  };

  /* every public helper works on a migrated copy, so an old record can never read as empty */
  const unpaid = (p) => (migrate(p).dues || []).filter((d) => d.status !== 'paid');
  const paidList = (p) => (migrate(p).dues || []).filter((d) => d.status === 'paid');
  const paidCount = (p) => paidList(p).length;
  const nextDue = (p) => {
    const u = unpaid(p);
    return u.length ? u[0].due : null;
  };
  const late = (p, today) => unpaid(p).filter((d) => d.due < (today || U.todayISO()));

  /* القسط الواحد ممكن يتدفع على مرتين: بنحتفظ بالمدفوع منه، والفاضل هو اللي بيتحسب.
     الدفع الجزئي بيفضل مفتوح ومتأخر زي ما هو، وبيتقفل لما الفاضل يخلص. */
  const dueAmount = (p, d) => Number(d && d.amount != null ? d.amount : (p && p.amount)) || 0;
  const duePaid = (d) => Number(d && d.paidSoFar) || 0;
  const dueLeft = (p, d) => Math.round((dueAmount(p, d) - duePaid(d)) * 100) / 100;
  const totalLeft = (p) => Math.round(unpaid(p).reduce((n, d) => n + Math.max(0, dueLeft(p, d)), 0) * 100) / 100;

  /* الفلوس بتتحسب على أقدم قسط مفتوح، جزء جزء. maxDues بيحدد أقصى عدد أقساط تلمسها
     الدفعة (اللي اختاره من «بتدفع كام قسط؟»)، والباقي بيرجع في left. */
  const apply = (p, amount, entryId, today, maxDues) => {
    const src = migrate(p);
    const plan = Object.assign({}, src, { dues: (src.dues || []).map((d) => Object.assign({}, d)) });
    const t = today || U.todayISO();
    let left = Math.round((Number(amount) || 0) * 100) / 100;
    let touched = 0;
    (plan.dues || []).forEach((d) => {
      if (left <= 0.005) return;
      if (d.status === 'paid') return;
      if (maxDues != null && touched >= maxDues) return;
      const need = Math.max(0, dueLeft(plan, d));
      if (need <= 0.005) { d.status = 'paid'; return; }
      const take = Math.min(need, left);
      d.paidSoFar = Math.round((duePaid(d) + take) * 100) / 100;
      left = Math.round((left - take) * 100) / 100;
      if (dueLeft(plan, d) <= 0.005) { d.status = 'paid'; d.paidAt = t; d.entryId = entryId || null; }
      touched++;
    });
    plan.paidCount = paidCount(plan);
    if (plan.count && plan.paidCount >= Number(plan.count)) plan.active = false;
    if (!unpaid(plan).length) plan.active = false;
    plan.nextDue = nextDue(plan);
    plan.updatedAt = new Date().toISOString();
    return { plan, left };
  };

  /* إعادة بناء المدفوع من الحركات نفسها: لو حركة اتمسحت أو اتعدلت، الأقساط بتتحسب
     من جديد على الحركات اللي فاضلة، فمفيش أثر لدفعة اتشالت. */
  const recompute = (p, entries, today) => {
    const src = migrate(p);
    const t = today || U.todayISO();
    const plan = Object.assign({}, src, {
      dues: (src.dues || []).map((d) => Object.assign({}, d, { status: 'due', paidAt: null, entryId: null, paidSoFar: 0 }))
    });
    const list = (entries || []).slice().sort((a, b) => {
      const ka = String(a.date || '') + String(a.createdAt || '');
      const kb = String(b.date || '') + String(b.createdAt || '');
      return ka < kb ? -1 : ka > kb ? 1 : 0;
    });
    list.forEach((e) => {
      let left = Math.round((Number(e.amount) || 0) * 100) / 100;
      if (!(left > 0)) return;
      (plan.dues || []).forEach((d) => {
        if (left <= 0.005) return;
        if (d.status === 'paid') return;
        const need = Math.max(0, dueLeft(plan, d));
        if (need <= 0.005) { d.status = 'paid'; return; }
        const take = Math.min(need, left);
        d.paidSoFar = Math.round((duePaid(d) + take) * 100) / 100;
        left = Math.round((left - take) * 100) / 100;
        if (dueLeft(plan, d) <= 0.005) { d.status = 'paid'; d.paidAt = String(e.date || t); d.entryId = e.id || null; }
      });
    });
    plan.paidCount = paidCount(plan);
    if (plan.count && plan.paidCount >= Number(plan.count)) plan.active = false;
    if (!unpaid(plan).length) plan.active = false;
    plan.nextDue = nextDue(plan) || plan.start;
    plan.updatedAt = new Date().toISOString();
    return plan;
  };

  /* إصلاح الأقساط: بيعيد بناء الجدول من بيانات القسط نفسها (المبلغ والعدد والموعد)،
     وبعدين بيوزّع اللي اتدفع على الأقساط من الأقدم. اللي اتدفع = الأكبر بين اللي
     متخزن واللي الدفعات المسجلة بتقوله، فمستحيل الفحص يقلل اللي اتدفع.
     مابيكتبش أي حاجة: بيرجّع النسخة المصلحة، والقرار للمستخدم. */
  const repair = (p, entries, today) => {
    const base = migrate(p);
    const amt = Number(base.amount) || 0;
    const dues = build(base).map((d) => Object.assign({}, d));
    const old = base.dues || [];
    const byId = {};
    const byDate = {};
    old.forEach((d) => { byId[d.id] = d; if (!byDate[d.due]) byDate[d.due] = d; });
    const storedPaid = old.reduce((n, d) => n + (d.status === 'paid' ? (Number(d.amount) || amt) : (Number(d.paidSoFar) || 0)), 0);
    const entPaid = (entries || []).reduce((n, e) => n + (Number(e.amount) || 0), 0);
    let left = Math.round(Math.max(storedPaid, entPaid) * 100) / 100;
    dues.forEach((d) => {
      if (left <= 0.005) return;
      const need = Math.max(0, Number(d.amount) || amt);
      if (need <= 0.005) { d.status = 'paid'; return; }
      const take = Math.min(need, left);
      d.paidSoFar = Math.round(take * 100) / 100;
      left = Math.round((left - take) * 100) / 100;
      const o = byId[d.id] || byDate[d.due];
      if (o) { d.paidAt = o.paidAt || null; d.entryId = o.entryId || null; }
      if (take >= need - 0.005) d.status = 'paid';
    });
    const fixed = Object.assign({}, base, { dues, updatedAt: new Date().toISOString() });
    fixed.paidCount = paidCount(fixed);
    fixed.nextDue = nextDue(fixed) || fixed.start;
    if (!unpaid(fixed).length) fixed.active = false;
    else if (fixed.count && fixed.paidCount >= Number(fixed.count)) fixed.active = false;
    else fixed.active = base.active !== false;
    return fixed;
  };

  /* السماح بيتحسب على القسط نفسه، مش على آخر قسط في الخطة:
     آخر يوم قبل ما الغرامة تبدأ = ميعاد القسط + أيام السماح.
     فلو أقدم قسط فات ميعاده وخلص سماحه، الغرامة بدأت خلاص مهما كان آخر قسط بعيد. */
  const graceDueOf = (p, today) => {
    const grace = Number(p.graceDays) || 0;
    if (!(grace > 0)) return null;
    const t = today || U.todayISO();
    const past = unpaid(p).filter((d) => d.due < t).sort((a, b) => (a.due < b.due ? -1 : a.due > b.due ? 1 : 0));
    if (!past.length) return null;
    const d = past[0];
    const end = U.addDays(d.due, grace);
    return { dueId: d.id, due: d.due, end, days: U.dayDiff(t, end) };
  };
  const graceEnd = (p, today) => {
    const g = graceDueOf(p, today);
    return g ? g.end : '';
  };
  const daysToGraceEnd = (p, today) => {
    const g = graceDueOf(p, today);
    return g ? g.days : null;
  };

  const status = (p, today) => {
    const t = today || U.todayISO();
    if (!unpaid(p).length) return { id: 'done', text: 'خلص' };
    if (p.active === false) return { id: 'done', text: 'وقف' };
    const l = late(p, t);
    if (l.length) return { id: 'late', text: l.length + (l.length === 1 ? ' قسط متأخر' : ' أقساط متأخرة') };
    return { id: 'ok', text: 'ماشي' };
  };

  /* Paying n dues marks exactly n of them, oldest first. Nothing is skipped. */
  const pay = (p, n, entryId, today) => {
    /* عدد الأقساط لازم يكون رقم صحيح أكبر من صفر: ١٫٥ و٠ كانوا بيتحولوا لقسط أو
       قسطين من غير ما حد يقصد */
    const n0 = Number(n);
    if (!isFinite(n0) || Math.round(n0) !== n0 || n0 < 1) throw new Error('count');
    const src = migrate(p);
    const plan = Object.assign({}, src, { dues: (src.dues || []).map((d) => Object.assign({}, d)) });
    const t = today || U.todayISO();
    let left = n0;
    plan.dues.forEach((d) => {
      if (left > 0 && d.status !== 'paid') {
        d.status = 'paid';
        d.paidAt = t;
        d.entryId = entryId || null;
        left--;
      }
    });
    plan.paidCount = paidCount(plan);
    if (plan.count && plan.paidCount >= Number(plan.count)) plan.active = false;
    if (!unpaid(plan).length) plan.active = false;
    plan.nextDue = nextDue(plan);
    plan.updatedAt = new Date().toISOString();
    return plan;
  };

  /* How many dues are already past their date, and what paying them all would cost. */
  /* مجموع الفاضل من أول n مواعيد مفتوحة (مش المبلغ الكامل لكل قسط) */
  const remainderOf = (p, n) => {
    const open = unpaid(p).slice(0, Math.max(1, Number(n) || 1));
    const t = open.reduce((s2, d) => s2 + Math.max(0, dueLeft(p, d)), 0);
    return Math.round(t * 100) / 100;
  };
  const offer = (p, today) => {
    const l = late(p, today);
    let run = 0;
    return {
      lateCount: l.length,
      choices: l.length > 1 ? l.map((d, i) => { run += Math.max(0, dueLeft(p, d)); return { n: i + 1, total: Math.round(run * 100) / 100, last: d.due }; }) : [],
      total: remainderOf(p, 1)
    };
  };

  /* One row per obligation for the list, with what is due next and what is late. */
  /* غرامة التأخير: مبلغ ثابت على كل قسط عدّى أيام السماح ولسه متدفعش */
  const daysBetween = (a, b) => Math.round((U.parseISO(b) - U.parseISO(a)) / 86400000);
  const lateFeeOf = (p, d, today) => {
    const fee = Number(p.lateFee) || 0;
    if (!fee) return 0;
    const t = today || U.todayISO();
    if (!d || d.status === 'paid') return 0;
    if (d.due >= t) return 0;
    const grace = Number(p.graceDays) || 0;
    if (grace && daysBetween(d.due, t) <= grace) return 0;
    return fee;
  };
  const lateFees = (p, today) => (unpaid(p) || []).reduce((n, d) => n + lateFeeOf(p, d, today), 0);

  const summary = (p, today) => {
    const t = today || U.todayISO();
    const s = status(p, t);
    const l = late(p, t);
    const nd = nextDue(p);
    const total = Number(p.amount) || 0;
    return {
      id: p.id,
      title: p.title,
      kind: p.kind || 'installment',
      kindText: KINDS[p.kind || 'installment'] || KINDS.installment,
      amount: total,
      nextDue: nd,
      daysToNext: nd ? U.dayDiff(t, nd) : null,
      lateCount: l.length,
      /* المتأخر = الفاضل في كل قسط متأخر، مش مبلغ القسط كامل (كان بيقرا 2000 وفاضل 1700) */
      lateTotal: Math.round(l.reduce((s2, d) => s2 + Math.max(0, dueLeft(p, d)), 0) * 100) / 100,
      lateFees: Math.round(lateFees(p, t) * 100) / 100,
      left: unpaid(p).length,
      paid: paidCount(p),
      status: s.id,
      statusText: s.text,
      graceDue: graceDueOf(p, t),
      graceEnd: graceEnd(p, t),
      daysToGraceEnd: daysToGraceEnd(p, t)
    };
  };

  return { KINDS, step, back, build, reshape, sameShape, migrate, unpaid, paidList, paidCount, nextDue, late, graceDueOf, graceEnd, daysToGraceEnd, status, pay, offer, remainderOf, summary, dueAmount, duePaid, dueLeft, totalLeft, apply, recompute, repair, lateFeeOf, lateFees };
})();
