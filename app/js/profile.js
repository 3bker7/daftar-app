/* ============ what he uses the app for ============
   The choice decides which sections exist. Turning one off hides it and never
   deletes anything: every record stays where it is and comes back when the
   section is turned on again. */
const Profile = (() => {
  const PURPOSES = [
    { id: 'daily', label: 'تتبع مصاريف اليومية والشهرية', note: 'تسجّل اللي بتصرفه كل يوم، وتعرف فلوسك راحت فين آخر الشهر.' },
    { id: 'installments', label: 'تتبع الأقساط والديون', note: 'تعرف القسط الجاي امتى، وفاضل كام، وتاخد تنبيه قبل الميعاد.' },
    { id: 'invoices', label: 'حفظ الفواتير وتاريخها', note: 'صوّر الفاتورة وتلاقيها بعدين باسمها وتاريخها وإثباتها.' },
    { id: 'company', label: 'إدارة أقساط شركة', note: 'تتابع أقساط العملاء اللي عليهم فلوس للشركة.' },
    { id: 'store', label: 'إدارة مخزن', note: 'تعرف اللي دخل المخزن واللي طلع منه، وفاضل إيه فيه.' },
    { id: 'all', label: 'كل ما سبق', note: 'يفتح كل الأقسام مرة واحدة، وتقدر تقفل اللي مش محتاجه بعدين.' }
  ];

  const state = { chosen: [], loaded: false, firstRun: false };

  const load = async () => {
    if (state.loaded) return state;
    try {
      const row = await DB.get('meta', 'purposes');
      if (row && row.v && Array.isArray(row.v.chosen)) state.chosen = row.v.chosen.slice();
      else state.firstRun = true;
    } catch (e) { state.firstRun = true; }
    state.loaded = true;
    if (state.chosen.indexOf('all') > -1) state.chosen = PURPOSES.filter((p) => p.id !== 'all').map((p) => p.id);
    return state;
  };

  const save = async (chosen) => {
    let list = Array.from(new Set((chosen || []).filter((id) => PURPOSES.some((p) => p.id === id))));
    if (list.indexOf('all') > -1) list = PURPOSES.filter((p) => p.id !== 'all').map((p) => p.id);
    state.chosen = list;
    state.firstRun = false;
    await DB.put('meta', { k: 'purposes', v: { chosen: list, at: new Date().toISOString() } });
    return list;
  };

  const has = (id) => state.chosen.indexOf(id) > -1;
  const any = () => state.chosen.length > 0;

  /* which bottom-bar sections exist for this person */
  const tabs = () => {
    const list = ['home'];
    if (has('daily') || has('invoices')) list.push('archive');
    list.push('friends');
    if (has('installments')) list.push('plans');
    if (has('company')) list.push('company');
    if (has('store')) list.push('store');
    list.push('settings');
    return list;
  };

  /* The bottom bar holds at most four sections next to the add button. The rest
     sit under «المزيد» so the bar stays usable whichever options he picks. */
  const BAR_ORDER = ['home', 'archive', 'plans', 'friends', 'settings', 'company', 'store'];
  const bar = () => {
    const all = tabs();
    const ordered = BAR_ORDER.filter((t) => all.indexOf(t) > -1);
    if (ordered.length <= 4) return { show: ordered, more: [] };
    return { show: ordered.slice(0, 3), more: ordered.slice(3) };
  };

  /* which home cards exist */
  const cards = () => ({
    summary: has('daily') || has('invoices'),
    went: has('daily'),
    nextDue: has('installments') || has('company'),
    recent: has('daily') || has('invoices') || has('installments')
  });

  /* a category he never needs stays out of the add screen */
  const CATEGORY_USE = {
    food: 'daily', groceries: 'daily', coffee: 'daily', drinks: 'daily', transport: 'daily', fuel: 'daily',
    clothes: 'daily', fun: 'daily', sport: 'daily', house: 'daily', kids: 'daily', pets: 'daily',
    cigarettes: 'daily', charity: 'daily', gifts: 'daily', electronics: 'daily', travel: 'daily',
    bills: 'invoices', electricity: 'invoices', water: 'invoices', gas: 'invoices', internet: 'invoices', phone: 'invoices',
    installment: 'installments', car: 'installments', gameya: 'installments', repairs: 'installments',
    salary: 'daily', parttime: 'daily', invest: 'daily', bonus: 'daily', income_gift: 'daily', sold: 'daily', debt_back: 'daily'
  };

  const categoryAllowed = (cat) => {
    const use = CATEGORY_USE[cat && cat.id];
    if (!use) return true;
    return has(use) || (use === 'installments' && has('company'));
  };

  return { PURPOSES, state, load, save, has, any, tabs, bar, cards, categoryAllowed };
})();
