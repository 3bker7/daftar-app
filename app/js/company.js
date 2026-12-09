/* ============ أقساط الشركة ============
   Separate from his own installments on purpose: a customer's money is the
   company's money, so nothing here touches his personal entries or totals.
   - customer: name, phone, and a code the app makes for him
   - plan: a total split over a fixed number of months, with an optional down payment
   - due: one month's share, paid fully or partially
   - late: after the grace days he sets, a penalty percentage he sets is added */
const Company = (() => {
  const state = { customers: [], plans: [], loaded: false };

  const load = async () => {
    const [customers, plans] = await Promise.all([DB.getAll('customers'), DB.getAll('companyPlans')]);
    state.customers = (customers || []).slice();
    state.plans = (plans || []).slice();
    state.loaded = true;
    return state;
  };

  /* a code he can read to the customer on the phone */
  const newCode = () => {
    const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let out = '';
    for (let i = 0; i < 6; i++) out += alphabet[Math.floor(Math.random() * alphabet.length)];
    return 'C-' + out;
  };

  const addCustomer = async ({ name, phone, note }) => {
    const c = {
      id: U.uid(),
      name: String(name || '').trim(),
      phone: String(phone || '').trim(),
      code: newCode(),
      note: String(note || '').trim(),
      createdAt: new Date().toISOString()
    };
    if (!c.name) throw new Error('name');
    if (await DB.put('customers', c) === false) throw new Error('save');
    state.customers.push(c);
    return c;
  };

  /* the money is split over the months; the last month carries the rounding */
  const buildDues = (plan) => {
    const months = Math.max(1, Math.round(Number(plan.months) || 1));
    const remaining = Math.max(0, (Number(plan.total) || 0) - (Number(plan.downPayment) || 0));
    const per = Math.floor((remaining / months) * 100) / 100;
    const dues = [];
    for (let i = 0; i < months; i++) {
      const amount = i === months - 1 ? Math.round((remaining - per * (months - 1)) * 100) / 100 : per;
      const due = U.addMonths(plan.start, i);
      dues.push({ id: 'cd@' + due, n: i + 1, due, amount, paid: 0, status: 'due', paidAt: null });
    }
    return dues;
  };

  /* القسط بيتحفظ لو الأرقام سليمة بس: مبلغ موجب، شهور عدد صحيح، مقدم مش أكبر من
     المبلغ، ومفيش سالب في أي خانة. والعميل لازم يكون موجود فعلًا. */
  const checkPlan = (customerId, form) => {
    const total = Number(form.total);
    const months = Number(form.months);
    const down = form.downPayment == null || form.downPayment === '' ? 0 : Number(form.downPayment);
    const grace = form.graceDays == null || form.graceDays === '' ? 0 : Number(form.graceDays);
    const penalty = form.penaltyPct == null || form.penaltyPct === '' ? 0 : Number(form.penaltyPct);
    if (!customer(customerId)) return 'customer';
    if (!isFinite(total) || !(total > 0)) return 'total';
    if (!isFinite(months) || !(months >= 1) || Math.round(months) !== months) return 'months';
    if (!isFinite(down) || down < 0) return 'down';
    /* المقدم لازم يسيب حاجة تتقسم، فالمقدم اللي يساوي الكلي مرفوض زي الأكبر منه */
    if (down >= total) return 'downOver';
    if (!isFinite(grace) || grace < 0) return 'grace';
    if (!isFinite(penalty) || penalty < 0) return 'penalty';
    return '';
  };

  const addPlan = async (customerId, form) => {
    const bad = checkPlan(customerId, form);
    if (bad) throw new Error(bad);
    const plan = {
      id: U.uid(),
      customerId,
      total: Number(form.total) || 0,
      months: Math.round(Number(form.months)),
      downPayment: Number(form.downPayment) || 0,
      start: form.start || U.todayISO(),
      graceDays: Math.max(0, Number(form.graceDays) || 0),
      penaltyPct: Math.max(0, Number(form.penaltyPct) || 0),
      note: String(form.note || '').trim(),
      active: true,
      createdAt: new Date().toISOString()
    };
    plan.dues = buildDues(plan);
    if (await DB.put('companyPlans', plan) === false) throw new Error('save');
    state.plans.push(plan);
    return plan;
  };

  const plansOf = (customerId) => state.plans.filter((p) => p.customerId === customerId);
  const customer = (id) => state.customers.filter((c) => c.id === id)[0] || null;
  const plan = (id) => state.plans.filter((p) => p.id === id)[0] || null;

  const unpaidOf = (p) => (p.dues || []).filter((d) => d.status !== 'paid');
  const paidOf = (p) => (p.dues || []).filter((d) => d.status === 'paid');
  /* the down payment is money already paid, so it counts in what he collected */
  const paidTotal = (p) => (Number(p.downPayment) || 0) + (p.dues || []).reduce((n, d) => n + (Number(d.paid) || 0), 0);
  /* الغرامة بتتخزن على القسط نفسه (مبلغ وتاريخ)، وبتتحسب ضمن اللي عليه */
  const dueLeft = (d) => Math.max(0, (Number(d.amount) || 0) + (Number(d.fine) || 0) - (Number(d.paid) || 0));
  const leftTotal = (p) => (p.dues || []).reduce((n, d) => n + dueLeft(d), 0);

  /* المتأخر والغرامة لازم يتفقوا: القسط اللي جوه أيام السماح ومش عليه غرامة
     بيتقال عليه «داخل السماح» ومش بيتحسب متأخر. والغرامة اللي بتتحسب هي اللي
     متخزنة بس — مفيش غرامة بتتحط لوحدها. */
  const lateInfo = (p, today) => {
    const t = today || U.todayISO();
    const grace = Number(p.graceDays) || 0;
    const past = unpaidOf(p).filter((d) => d.due < t);
    const inGrace = past.filter((d) => U.dayDiff(d.due, t) <= grace && !(Number(d.fine) > 0));
    const late = past.filter((d) => inGrace.indexOf(d) < 0);
    const stored = late.reduce((n, d) => n + (Number(d.fine) || 0), 0);
    const suggested = late.filter((d) => !(Number(d.fine) > 0)).reduce((n, d) => {
      const left = Math.max(0, (Number(d.amount) || 0) - (Number(d.paid) || 0));
      return n + (left * (Number(p.penaltyPct) || 0)) / 100;
    }, 0);
    const principal = late.reduce((n, d) => n + Math.max(0, (Number(d.amount) || 0) - (Number(d.paid) || 0)), 0);
    const leftAll = late.reduce((n, d) => n + Math.max(0, (Number(d.amount) || 0) + (Number(d.fine) || 0) - (Number(d.paid) || 0)), 0);
    return {
      count: late.length,
      /* إجمالي المتأخر = أصل القسط + الغرامة اللي عليه، مش مبلغ القسط لوحده */
      principal: Math.round(principal * 100) / 100,
      left: Math.round(leftAll * 100) / 100,
      penalty: Math.round(stored * 100) / 100,
      suggested: Math.round(suggested * 100) / 100,
      inGrace: inGrace.length,
      oldest: late.length ? late[0].due : ''
    };
  };

  /* اللي محتاج غرامة تتضاف: قسط متأخر بعد السماح ومفيش عليه غرامة متخزنة */
  const finesNeeded = (p, today) => {
    const t = today || U.todayISO();
    const grace = Number(p.graceDays) || 0;
    return unpaidOf(p)
      .filter((d) => d.due < t && U.dayDiff(d.due, t) > grace && !(Number(d.fine) > 0))
      .map((d) => {
        const left = Math.max(0, (Number(d.amount) || 0) - (Number(d.paid) || 0));
        return { dueId: d.id, due: d.due, amount: Math.round(((left * (Number(p.penaltyPct) || 0)) / 100) * 100) / 100 };
      })
      .filter((x) => x.amount > 0);
  };

  /* سبب رفض الغرامة على قسط معين، أو '' لو ينفع تتحط */
  const fineWhy = (p, d, at) => {
    if (!d) return 'due';
    if (d.status === 'paid') return 'paid';
    if (Number(d.fine) > 0) return 'has';
    if (!(Number(p.penaltyPct) > 0)) return 'pct';
    if (!(d.due < at)) return 'notlate';
    const left = Math.max(0, (Number(d.amount) || 0) - (Number(d.paid) || 0));
    const amount = Math.round(((left * (Number(p.penaltyPct) || 0)) / 100) * 100) / 100;
    if (!(amount > 0)) return 'zero';
    return '';
  };

  const fineAmount = (p, d) => {
    const left = Math.max(0, (Number(d.amount) || 0) - (Number(d.paid) || 0));
    return Math.round(((left * (Number(p.penaltyPct) || 0)) / 100) * 100) / 100;
  };

  /* الغرامة بتتحط على الخطة من غير كتابة، عشان تتحسب مع الدفعة في كتابة واحدة.
     بيرجع الخطة الجديدة، والغرامات اللي اتحطت، واللي اترفضت وليه. */
  const withFines = (p, dueIds, date) => {
    const at = date || U.todayISO();
    const ids = (dueIds || []).slice();
    const dues = (p.dues || []).map((d) => Object.assign({}, d));
    const added = [];
    const skipped = [];
    ids.forEach((dueId) => {
      const d = dues.filter((x) => x.id === dueId)[0];
      const why = fineWhy(p, d, at);
      if (why) { skipped.push({ dueId, why }); return; }
      const amount = fineAmount(p, d);
      d.fine = amount;
      d.fineAt = at;
      added.push({ dueId, due: d.due, amount });
    });
    const next = Object.assign({}, p, { dues, updatedAt: new Date().toISOString() });
    return { plan: next, added, skipped };
  };

  /* «ضيف الغرامة» لوحده: نفس الحساب، وبيكتب على الموبايل */
  const addFine = async (planId, dueId, date) => {
    const p = plan(planId);
    if (!p) throw new Error('plan');
    const res = withFines(p, [dueId], date);
    const first = res.skipped[0];
    if (first) throw new Error(first.why);
    const next = res.plan;
    if (await DB.put('companyPlans', next) === false) throw new Error('save');
    const i = state.plans.findIndex((x) => x.id === p.id);
    if (i > -1) state.plans[i] = next;
    const d = (next.dues || []).filter((x) => x.id === dueId)[0];
    return { plan: next, due: d, amount: res.added[0].amount };
  };

  /* paying part of a due is allowed: the money goes to the oldest unpaid first.
     بيرجع كمان المتبقي اللي مالوش مكان في الأقساط، عشان مايتسكتش عليه. */
  const payInfo = (p, amount, date) => {
    const left = Math.max(0, Number(amount) || 0);
    if (!left) return { plan: p, applied: 0, leftover: 0 };
    const next = Object.assign({}, p, { dues: (p.dues || []).map((d) => Object.assign({}, d)) });
    let rest = left;
    const t = date || U.todayISO();
    next.dues.forEach((d) => {
      if (rest <= 0 || d.status === 'paid') return;
      /* الغرامة جزء من حق القسط، فبتتدفع معاه */
      const need = Math.max(0, (Number(d.amount) || 0) + (Number(d.fine) || 0) - (Number(d.paid) || 0));
      const take = Math.min(need, rest);
      d.paid = Math.round(((Number(d.paid) || 0) + take) * 100) / 100;
      rest = Math.round((rest - take) * 100) / 100;
      if (d.paid >= (Number(d.amount) || 0) + (Number(d.fine) || 0) - 0.005) { d.status = 'paid'; d.paidAt = t; }
    });
    if (!unpaidOf(next).length) next.active = false;
    next.updatedAt = new Date().toISOString();
    const applied = Math.round((left - Math.max(0, rest)) * 100) / 100;
    return { plan: next, applied, leftover: Math.max(0, Math.round(rest * 100) / 100) };
  };

  const pay = (p, amount, date) => payInfo(p, amount, date).plan;

  const nextDue = (p) => {
    const u = unpaidOf(p);
    return u.length ? u[0].due : '';
  };

  /* what the company screen shows at the top */
  const totals = (today) => {
    const t = today || U.todayISO();
    let left = 0;
    let lateCount = 0;
    let latePenalty = 0;
    let monthDue = 0;
    state.plans.forEach((p) => {
      left += leftTotal(p);
      const li = lateInfo(p, t);
      lateCount += li.count;
      latePenalty += li.penalty;
      /* نفس حساب الفاضل بتاع القسط: بالمبلغ والغرامة، ومش بالسالب */
      unpaidOf(p).forEach((d) => { if (String(d.due).slice(0, 7) === t.slice(0, 7)) monthDue += dueLeft(d); });
    });
    return {
      customers: state.customers.length,
      plans: state.plans.length,
      left: Math.round(left * 100) / 100,
      lateCount,
      latePenalty: Math.round(latePenalty * 100) / 100,
      monthDue: Math.round(monthDue * 100) / 100
    };
  };

  const customerSummary = (customerId, today) => {
    const t = today || U.todayISO();
    let left = 0;
    let late = 0;
    let next = '';
    plansOf(customerId).forEach((p) => {
      left += leftTotal(p);
      late += lateInfo(p, t).count;
      const nd = nextDue(p);
      if (nd && (!next || nd < next)) next = nd;
    });
    return { left: Math.round(left * 100) / 100, late, next };
  };

  return { state, load, newCode, addCustomer, addPlan, checkPlan, addFine, withFines, fineWhy, fineAmount, finesNeeded, payInfo, dueLeft, buildDues, plansOf, customer, plan, unpaidOf, paidOf, paidTotal, leftTotal, lateInfo, pay, nextDue, totals, customerSummary };
})();
