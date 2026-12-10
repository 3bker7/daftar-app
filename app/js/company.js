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
    /* الصف الناقص بيتصلح في الموبايل مرة واحدة، مش على الشاشة بس: عشان الكارت
       والتقرير والكشف والدفع كلهم يقرأوا نفس الأرقام. لو الكتابة رجعت فشل بيفضل
       زي ما هو والقراءة بتحسبه صح برضه. */
    for (let i = 0; i < state.plans.length; i++) {
      const p = state.plans[i];
      if (!p || !(Number(p.total) > 0) || (Array.isArray(p.dues) && p.dues.length)) continue;
      const fixed = Object.assign({}, p, { start: p.start || U.todayISO() });
      if (!(Number(fixed.months) > 0)) fixed.months = Math.max(1, Math.round(Number(fixed.count) || 1));
      fixed.dues = buildDues(fixed);
      fixed.repairedAt = new Date().toISOString();
      if (await DB.put('companyPlans', fixed) !== false) state.plans[i] = fixed;
    }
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

  /* الأقساط هي مصدر الأرقام كلها، فصف من غير أقساط كان بيقرا «إجمالي 6,000 وفاضل
     صفر». الصف القديم أو اللي جاي من ملف مستورد بيتقرا هنا كأنه اتقسم عادي،
     والمبلغ الكلي مابيختفيش أبدًا. نفس فكرة Plans.migrate في الأقساط الشخصية. */
  const duesOf = (p) => {
    const rows = p && Array.isArray(p.dues) ? p.dues : [];
    if (rows.length) return rows;
    const total = Number(p && p.total) || 0;
    if (!(total > 0)) return [];
    return buildDues({
      total,
      months: Number((p && (p.months || p.count)) || 0) || 1,
      downPayment: Number(p && p.downPayment) || 0,
      start: (p && p.start) || U.todayISO()
    });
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
    /* دفتر الدفعات: كل دفعة بتاريخها، عشان تقرير التحصيل الشهري يتحسب لوحده */
    plan.payments = Number(plan.downPayment) > 0 ? [{ at: plan.start, amount: Number(plan.downPayment), kind: 'down' }] : [];
    if (await DB.put('companyPlans', plan) === false) throw new Error('save');
    state.plans.push(plan);
    return plan;
  };

  const plansOf = (customerId) => state.plans.filter((p) => p.customerId === customerId);
  const customer = (id) => state.customers.filter((c) => c.id === id)[0] || null;
  const plan = (id) => state.plans.filter((p) => p.id === id)[0] || null;

  const unpaidOf = (p) => duesOf(p).filter((d) => d.status !== 'paid');
  const paidOf = (p) => duesOf(p).filter((d) => d.status === 'paid');
  /* the down payment is money already paid, so it counts in what he collected */
  const paidTotal = (p) => (Number(p.downPayment) || 0) + duesOf(p).reduce((n, d) => n + (Number(d.paid) || 0), 0);
  /* الغرامة بتتخزن على القسط نفسه (مبلغ وتاريخ)، وبتتحسب ضمن اللي عليه */
  const dueLeft = (d) => Math.max(0, (Number(d.amount) || 0) + (Number(d.fine) || 0) - (Number(d.paid) || 0));
  const leftTotal = (p) => duesOf(p).reduce((n, d) => n + dueLeft(d), 0);

  /* «متأخر» = الميعاد فات، وأيام السماح بتأجّل الغرامة بس (قرار أحمد 9 ديسمبر 2026).
     فالقسط اللي جوه السماح بيتحسب متأخر في العدد والإجمالي، وماعليهوش غرامة لسه.
     والغرامة اللي بتتحسب هي اللي متخزنة بس — مفيش غرامة بتتحط لوحدها. */
  const lateInfo = (p, today) => {
    const t = today || U.todayISO();
    const grace = Number(p.graceDays) || 0;
    const past = unpaidOf(p).filter((d) => d.due < t);
    const inGrace = past.filter((d) => U.dayDiff(d.due, t) <= grace && !(Number(d.fine) > 0));
    const late = past;
    const stored = late.reduce((n, d) => n + (Number(d.fine) || 0), 0);
    const suggested = past.filter((d) => U.dayDiff(d.due, t) > grace && !(Number(d.fine) > 0)).reduce((n, d) => {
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
    /* جوه أيام السماح مفيش غرامة: نفس القاعدة اللي المتأخر والإجماليات بيمشوا عليها */
    if (U.dayDiff(d.due, at) <= (Number(p.graceDays) || 0)) return 'grace';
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
    const dues = duesOf(p).map((d) => Object.assign({}, d));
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
    const next = Object.assign({}, p, { dues: duesOf(p).map((d) => Object.assign({}, d)) });
    const payments = (p.payments || []).slice();
    let rest = left;
    const t = date || U.todayISO();
    next.dues.forEach((d) => {
      if (rest <= 0 || d.status === 'paid') return;
      /* الغرامة جزء من حق القسط، فبتتدفع معاه */
      const need = Math.max(0, (Number(d.amount) || 0) + (Number(d.fine) || 0) - (Number(d.paid) || 0));
      const take = Math.min(need, rest);
      d.paid = Math.round(((Number(d.paid) || 0) + take) * 100) / 100;
      rest = Math.round((rest - take) * 100) / 100;
      if (take > 0) payments.push({ at: t, amount: Math.round(take * 100) / 100, dueId: d.id, n: d.n });
      if (d.paid >= (Number(d.amount) || 0) + (Number(d.fine) || 0) - 0.005) { d.status = 'paid'; d.paidAt = t; }
    });
    next.payments = payments;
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

  /* ---------- دفتر الدفعات: قراءة موحّدة للقديم والجديد ----------
     الخطط اللي اتسجلت قبل دفتر الدفعات مالهاش payments، فبنقرا المدفوع من الأقساط نفسها. */
  const paymentsOf = (p) => {
    if (p && p.payments && p.payments.length) return p.payments;
    const out = [];
    if (Number(p && p.downPayment) > 0) out.push({ at: p.start, amount: Number(p.downPayment), kind: 'down' });
    duesOf(p).forEach((d) => {
      if (Number(d.paid) > 0) out.push({ at: d.paidAt || d.due, amount: Number(d.paid), n: d.n, dueId: d.id });
    });
    return out;
  };

  /* ---------- واتساب: رقم ورسالة جاهزة، من غير أي إعداد ---------- */
  const waNumber = (phone) => {
    let d = String(phone || '').replace(/[^0-9]/g, '');
    if (!d) return '';
    if (d.indexOf('00') === 0) d = d.slice(2);
    /* الرقم المصري 01xxxxxxxxx بيبقى 201xxxxxxxxx على واتساب */
    if (d.charAt(0) === '0') d = '20' + d.slice(1);
    return d;
  };

  const remindText = (c, p, due) => {
    const name = (c && c.name) || 'عميل';
    const d = due || unpaidOf(p)[0];
    if (!d) return '';
    const rest = dueLeft(d);
    const fine = Number(d.fine) || 0;
    const late = String(d.due) < U.todayISO();
    const lines = [
      'أهلاً ' + name + '،',
      'تذكير بالقسط ' + (d.n || '') + ' من ' + (p.months || '') + ' عندك.',
      'المبلغ: ' + U.moneyNum(rest) + ' ج.م' + (fine ? ' (منها غرامة ' + U.moneyNum(fine) + ' ج.م)' : ''),
      'الميعاد: ' + U.fmtDate(d.due) + (late ? '، ومتأخر عن ميعاده' : '') + '.'
    ];
    return lines.join('\n');
  };

  const waLink = (phone, text) => {
    const n = waNumber(phone);
    if (!n) return '';
    return 'https://wa.me/' + n + '?text=' + encodeURIComponent(text || '');
  };

  /* ---------- كشف حساب العميل ---------- */
  const statement = (p, today) => {
    const t = today || U.todayISO();
    const c = customer(p.customerId) || { name: 'عميل', phone: '' };
    const li = lateInfo(p, t);
    const rows = duesOf(p).map((d, i) => {
      const left = dueLeft(d);
      return {
        n: d.n || i + 1, due: d.due, amount: Number(d.amount) || 0,
        fine: Number(d.fine) || 0, paid: Number(d.paid) || 0, left,
        status: d.status === 'paid' || left <= 0.005 ? 'paid' : (String(d.due) < t ? 'late' : 'due')
      };
    });
    const fines = duesOf(p).reduce((n, d) => n + (Number(d.fine) || 0), 0);
    const paid = Math.round(paidTotal(p) * 100) / 100;
    const left = Math.round(leftTotal(p) * 100) / 100;
    return {
      customer: c, at: t, rows, total: Number(p.total) || 0, down: Number(p.downPayment) || 0,
      paid, left,
      fines: Math.round(fines * 100) / 100, late: li.count,
      /* الفاضل لازم يساوي الإجمالي + الغرامات − المدفوع. أي فرق معناه إن الأقساط
         نفسها مش مطابقة للمبلغ، وده بيتقال في الكشف بدل ما يعدّي ساكت. */
      gap: Math.round(((Number(p.total) || 0) + fines - paid - left) * 100) / 100
    };
  };

  const statementHtml = (p) => {
    const st = statement(p);
    const word = { paid: 'مدفوع', late: 'متأخر', due: 'فاضل' };
    const rows = st.rows.map((r) => '<tr><td>' + r.n + '</td><td>' + U.fmtDate(r.due) + '</td><td>' + U.moneyNum(r.amount) + '</td><td>' + (r.fine ? U.moneyNum(r.fine) : '—') + '</td><td>' + (r.paid ? U.moneyNum(r.paid) : '—') + '</td><td>' + U.moneyNum(r.left) + '</td><td>' + word[r.status] + '</td></tr>').join('');
    return '<!doctype html><html dir="rtl" lang="ar"><head><meta charset="utf-8"><style>'
      + "body{font-family:system-ui,'Segoe UI',Tahoma,sans-serif;padding:22px;color:#1c1a17}"
      + 'h1{font-size:19px;margin:0 0 4px}.sub{color:#6b635c;font-size:12px;margin-bottom:14px}'
      + 'table{width:100%;border-collapse:collapse;font-size:12px}'
      + 'th,td{border-bottom:1px solid #e6e1da;padding:6px 4px;text-align:right}th{background:#f7f4ef}'
      + '.tot{margin-top:14px;font-size:13px;line-height:1.9}.tot b{font-size:16px}'
      + '</style></head><body>'
      + '<h1>كشف حساب · ' + U.esc(st.customer.name) + '</h1>'
      + '<div class="sub">' + (st.customer.phone ? U.esc(st.customer.phone) + ' · ' : '') + 'تاريخ الكشف ' + U.fmtDate(st.at) + '</div>'
      + '<table><thead><tr><th>القسط</th><th>الميعاد</th><th>المبلغ</th><th>غرامة</th><th>مدفوع</th><th>فاضل</th><th>الحالة</th></tr></thead><tbody>' + rows + '</tbody></table>'
      + '<div class="tot">الإجمالي ' + U.money(st.total) + (st.down ? ' · مقدم ' + U.money(st.down) : '')
      + '<br>المدفوع ' + U.money(st.paid)
      + '<br>الغرامات ' + U.money(st.fines)
      + '<br><b>الفاضل ' + U.money(st.left) + '</b></div>'
      + '<div class="sub" style="margin-top:16px">Ingobia · اعرف فلوسك رايحة فين</div>'
      + '</body></html>';
  };

  const statementText = (p) => {
    const st = statement(p);
    const lines = ['كشف حساب · ' + st.customer.name, 'تاريخ الكشف: ' + U.fmtDate(st.at), ''];
    st.rows.forEach((r) => {
      lines.push('قسط ' + r.n + ' · ' + U.fmtDate(r.due) + ' · ' + U.moneyNum(r.amount) + (r.fine ? ' + غرامة ' + U.moneyNum(r.fine) : '') + ' · ' + (r.status === 'paid' ? 'مدفوع' : r.status === 'late' ? 'متأخر' : 'فاضل') + (r.left > 0.005 ? ' (' + U.moneyNum(r.left) + ' فاضل)' : ''));
    });
    lines.push('', 'المدفوع: ' + U.moneyNum(st.paid) + ' ج.م', 'الفاضل: ' + U.moneyNum(st.left) + ' ج.م');
    return lines.join('\n');
  };

  /* ---------- تقرير التحصيل: بيتحسب لوحده من دفتر الدفعات ---------- */
  const collections = (key) => {
    const mk = key || U.todayISO().slice(0, 7);
    let total = 0;
    let down = 0;
    let dues = 0;
    let fines = 0;
    const by = new Map();
    state.plans.forEach((p) => {
      const c = customer(p.customerId) || { name: 'عميل' };
      paymentsOf(p).forEach((pay) => {
        if (String((pay && pay.at) || '').slice(0, 7) !== mk) return;
        const amt = Math.round((Number(pay.amount) || 0) * 100) / 100;
        if (!amt) return;
        total += amt;
        if (pay.kind === 'down') down += amt; else dues += 1;
        const cur = by.get(p.customerId) || { name: c.name, total: 0, count: 0 };
        cur.total = Math.round((cur.total + amt) * 100) / 100;
        if (pay.kind !== 'down') cur.count += 1;
        by.set(p.customerId, cur);
      });
      (p.dues || []).forEach((d) => {
        if (Number(d.fine) > 0 && String(d.fineAt || '').slice(0, 7) === mk) fines += Number(d.fine);
      });
    });
    return {
      month: mk, total: Math.round(total * 100) / 100, down: Math.round(down * 100) / 100,
      dues, fines: Math.round(fines * 100) / 100,
      list: Array.from(by.values()).sort((a, b) => b.total - a.total)
    };
  };

  const collectionMonths = () => {
    const set = new Set();
    state.plans.forEach((p) => paymentsOf(p).forEach((pay) => {
      const m = String((pay && pay.at) || '').slice(0, 7);
      if (m) set.add(m);
    }));
    set.add(U.todayISO().slice(0, 7));
    return Array.from(set).sort().reverse();
  };

  /* ---------- تعديل خطة: الدفعات المسجلة بتفضل زي ما هي ---------- */
  const updatePlan = async (planId, form) => {
    const p = plan(planId);
    if (!p) throw new Error('plan');
    const bad = checkPlan(p.customerId, form);
    if (bad) throw new Error(bad);
    const payments = paymentsOf(p).map((x) => Object.assign({}, x));
    const paidCash = payments.filter((x) => x.kind !== 'down').reduce((n, x) => n + (Number(x.amount) || 0), 0);
    const total = Number(form.total) || 0;
    const down = Number(form.downPayment) || 0;
    /* لو المبلغ الجديد أقل من اللي اتدفع فعلًا، التعديل بيخسر فلوس مسجلة: بنرفضه */
    if (Math.round((paidCash + down) * 100) / 100 > Math.round(total * 100) / 100) throw new Error('belowPaid');
    const next = Object.assign({}, p, {
      total, months: Math.round(Number(form.months)),
      downPayment: down, start: form.start || p.start,
      graceDays: Math.max(0, Number(form.graceDays) || 0),
      penaltyPct: Math.max(0, Number(form.penaltyPct) || 0),
      note: String(form.note || '').trim(),
      updatedAt: new Date().toISOString()
    });
    next.dues = buildDues(next);
    /* الغرامات القديمة بتفضل على نفس رقم القسط، والمدفوع بيتوزّع من الأقدم */
    (p.dues || []).forEach((old, i) => {
      const d = next.dues[i];
      if (d && Number(old.fine) > 0) { d.fine = Number(old.fine); d.fineAt = old.fineAt || old.due; }
    });
    const cashPays = payments.filter((x) => x.kind !== 'down');
    const lastAt = cashPays.length ? cashPays[cashPays.length - 1].at : '';
    let rest = Math.round(paidCash * 100) / 100;
    next.dues.forEach((d) => {
      if (rest <= 0) return;
      const need = Math.max(0, (Number(d.amount) || 0) + (Number(d.fine) || 0));
      const take = Math.min(need, rest);
      d.paid = Math.round(take * 100) / 100;
      rest = Math.round((rest - take) * 100) / 100;
      if (d.paid >= (Number(d.amount) || 0) + (Number(d.fine) || 0) - 0.005) { d.status = 'paid'; d.paidAt = lastAt || d.due; }
    });
    next.payments = payments;
    if (!unpaidOf(next).length) next.active = false;
    if (await DB.put('companyPlans', next) === false) throw new Error('save');
    const i = state.plans.findIndex((x) => x.id === p.id);
    if (i > -1) state.plans[i] = next;
    return next;
  };

  const removePlan = async (planId) => {
    const p = plan(planId);
    if (!p) throw new Error('plan');
    if (!(await Trash.put('companyPlans', p))) throw new Error('trash');
    if (await DB.del('companyPlans', planId) === false) { await Trash.forget('companyPlans', planId); throw new Error('save'); }
    state.plans = state.plans.filter((x) => x.id !== planId);
    return p;
  };

  /* صورة العقد أو الـPDF بتتحفظ على الخطة نفسها */
  const addDoc = async (planId, doc) => {
    const p = plan(planId);
    if (!p) throw new Error('plan');
    const next = Object.assign({}, p, { docs: (p.docs || []).concat([doc]), updatedAt: new Date().toISOString() });
    if (await DB.put('companyPlans', next) === false) throw new Error('save');
    const i = state.plans.findIndex((x) => x.id === p.id);
    if (i > -1) state.plans[i] = next;
    return next;
  };

  const removeDoc = async (planId, docId) => {
    const p = plan(planId);
    if (!p) throw new Error('plan');
    const next = Object.assign({}, p, { docs: (p.docs || []).filter((d) => d.id !== docId), updatedAt: new Date().toISOString() });
    if (await DB.put('companyPlans', next) === false) throw new Error('save');
    const i = state.plans.findIndex((x) => x.id === p.id);
    if (i > -1) state.plans[i] = next;
    return next;
  };

  return { paymentsOf, waNumber, remindText, waLink, statement, statementHtml, statementText, collections, collectionMonths, updatePlan, removePlan, addDoc, removeDoc, state, load, newCode, addCustomer, addPlan, checkPlan, addFine, withFines, fineWhy, fineAmount, finesNeeded, payInfo, dueLeft, buildDues, duesOf, plansOf, customer, plan, unpaidOf, paidOf, paidTotal, leftTotal, lateInfo, pay, nextDue, totals, customerSummary };
})();
