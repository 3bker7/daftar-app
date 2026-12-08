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
  const leftTotal = (p) => (p.dues || []).reduce((n, d) => n + Math.max(0, (Number(d.amount) || 0) - (Number(d.paid) || 0)), 0);

  /* a late due carries a penalty only after the grace days he set */
  const lateInfo = (p, today) => {
    const t = today || U.todayISO();
    const grace = Number(p.graceDays) || 0;
    const late = unpaidOf(p).filter((d) => d.due < t);
    const penalized = late.filter((d) => U.dayDiff(d.due, t) > grace);
    const penalty = penalized.reduce((n, d) => {
      const left = Math.max(0, (Number(d.amount) || 0) - (Number(d.paid) || 0));
      return n + (left * (Number(p.penaltyPct) || 0)) / 100;
    }, 0);
    return { count: late.length, penalty: Math.round(penalty * 100) / 100, oldest: late.length ? late[0].due : '' };
  };

  /* paying part of a due is allowed: the money goes to the oldest unpaid first */
  const pay = (p, amount, date) => {
    const left = Math.max(0, Number(amount) || 0);
    if (!left) return p;
    const next = Object.assign({}, p, { dues: (p.dues || []).map((d) => Object.assign({}, d)) });
    let rest = left;
    const t = date || U.todayISO();
    next.dues.forEach((d) => {
      if (rest <= 0 || d.status === 'paid') return;
      const need = Math.max(0, (Number(d.amount) || 0) - (Number(d.paid) || 0));
      const take = Math.min(need, rest);
      d.paid = Math.round(((Number(d.paid) || 0) + take) * 100) / 100;
      rest = Math.round((rest - take) * 100) / 100;
      if (d.paid >= (Number(d.amount) || 0) - 0.005) { d.status = 'paid'; d.paidAt = t; }
    });
    if (!unpaidOf(next).length) next.active = false;
    next.updatedAt = new Date().toISOString();
    return next;
  };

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
      unpaidOf(p).forEach((d) => { if (String(d.due).slice(0, 7) === t.slice(0, 7)) monthDue += Math.max(0, d.amount - (d.paid || 0)); });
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

  return { state, load, newCode, addCustomer, addPlan, checkPlan, buildDues, plansOf, customer, plan, unpaidOf, paidOf, paidTotal, leftTotal, lateInfo, pay, nextDue, totals, customerSummary };
})();
