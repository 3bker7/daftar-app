/* ============ what he uses the app for ============
   The choice decides which sections exist. Turning one off hides it and never
   deletes anything: every record stays where it is and comes back when the
   section is turned on again. */
const Profile = (() => {
  const PURPOSES = [
    { id: 'daily', label: 'تتبع مصاريف اليومية والشهرية', icon: 'wallet', note: 'تسجّل اللي بتصرفه كل يوم، وتعرف فلوسك راحت فين آخر الشهر.', example: 'مثال: ٤٥٠ ج.م فاتورة الكهربا، و٦٠ ج.م مواصلات' },
    { id: 'installments', label: 'تتبع الأقساط والديون', icon: 'cal', note: 'تعرف القسط الجاي امتى، وفاضل كام، وتاخد تنبيه قبل الميعاد.', example: 'مثال: قسط التلاجة ١٢٠٠ ج.م كل شهر، فاضل ٤ أقساط' },
    { id: 'invoices', label: 'حفظ الفواتير وتاريخها', icon: 'receipt', note: 'صوّر الفاتورة وتلاقيها بعدين باسمها وتاريخها وإثباتها.', example: 'مثال: صورة فاتورة المياه لشهر نوفمبر' },
    { id: 'company', label: 'إدارة أقساط شركة', icon: 'card', note: 'تتابع أقساط العملاء اللي عليهم فلوس للشركة.', example: 'مثال: عميل ٦ شهور، دفع شهرين، فاضل ٤' },
    { id: 'store', label: 'إدارة مخزن', icon: 'folder', note: 'تعرف اللي دخل المخزن واللي طلع منه، وفاضل إيه فيه.', example: 'مثال: ٢٠ كرتونة دخلوا المخزن النهاردة' },
    { id: 'tasks', label: 'إدارة المهام', icon: 'bell', note: 'تكتب المهمة ووقتها، والتليفون ينبهك بنغمة تختارها حتى والتطبيق مقفول.', example: 'مثال: اشتري خبز بكرة ٩ الصبح' },
    { id: 'notes', label: 'مفكرة نوت', icon: 'note', note: 'تكتب نوتة بعنوان وألوان، وتشيك ليست، وتذكير ينبهك في وقته.', example: 'مثال: «هدية فرح محمود» بلون أحمر وتذكير السبت ٧ مساءً' },
    { id: 'all', label: 'كل ما سبق', icon: 'star', note: 'يفتح كل الأقسام مرة واحدة، وتقدر تقفل اللي مش محتاجه بعدين.', example: 'كل الأقسام الستة مرة واحدة' }
  ];

  /* what a first-time user most likely wants: bills and installments.
     He can change it with one tap; it is only a starting point. */
  const SUGGESTED = ['daily', 'installments'];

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

  /* Returns the saved list, or null when the phone did not take it. The caller
     must be able to tell: a press that saves nothing and says nothing is how
     «تمام، ابدأ» looked dead. */
  const save = async (chosen) => {
    let list = Array.from(new Set((chosen || []).filter((id) => PURPOSES.some((p) => p.id === id))));
    if (list.indexOf('all') > -1) list = PURPOSES.filter((p) => p.id !== 'all').map((p) => p.id);
    if (!list.length) return null;
    let ok = false;
    try {
      ok = await DB.put('meta', { k: 'purposes', v: { chosen: list, at: new Date().toISOString() } });
    } catch (e) {
      ok = false;
    }
    if (ok === false) return null;
    /* read it back: the write reported success only if the row is really there */
    try {
      const row = await DB.get('meta', 'purposes');
      const back = row && row.v && Array.isArray(row.v.chosen) ? row.v.chosen : null;
      if (!back || back.slice().sort().join(',') !== list.slice().sort().join(',')) return null;
    } catch (e) {
      return null;
    }
    state.chosen = list;
    state.firstRun = false;
    return list;
  };

  const has = (id) => state.chosen.indexOf(id) > -1;
  const any = () => state.chosen.length > 0;

  /* which bottom-bar sections exist for this person */
  const tabsFor = (list) => {
    const on = (id) => (list || []).indexOf(id) > -1;
    const out = ['home'];
    if (on('daily') || on('invoices')) out.push('archive');
    out.push('friends');
    if (on('installments')) out.push('plans');
    if (on('company')) out.push('company');
    if (on('store')) out.push('store');
    if (on('tasks')) out.push('tasks');
    if (on('notes')) out.push('notes');
    out.push('settings');
    return out;
  };
  const tabs = () => tabsFor(state.chosen);

  /* The bottom bar holds at most four sections next to the add button. The rest
     sit under «المزيد» so the bar stays usable whichever options he picks. */
  const BAR_ORDER = ['home', 'notes', 'tasks', 'archive', 'plans', 'friends', 'settings', 'company', 'store'];
  /* He must never lose his place: the section he is standing in stays in the bar,
     even when it lives under «المزيد», so the bar always shows where he is. */
  const bar = (current) => {
    const all = tabs();
    const ordered = BAR_ORDER.filter((t) => all.indexOf(t) > -1);
    if (ordered.length <= 4) return { show: ordered, more: [] };
    const show = ordered.slice(0, 3);
    if (current && ordered.indexOf(current) > -1 && show.indexOf(current) < 0) show.push(current);
    return { show, more: ordered.filter((t) => show.indexOf(t) < 0) };
  };

  /* which home cards exist */
  const cards = () => ({
    wallet: has('daily'),
    summary: has('daily') || has('invoices'),
    went: has('daily'),
    nextDue: has('installments') || has('company'),
    recent: has('daily') || has('invoices') || has('installments')
  });

  /* Purposes decide which sections exist, and nothing else. They never decide which
     categories the add sheet shows: in 1.10 a category used only by a section he had
     turned off disappeared from the add screen, and he could not record an expense.
     Every category stays available. */

  /* الزرار الكبير في الرئيسية والـ+ بيفتحوا شيت أول عالم مفعّل عنده، مش المحفظة دايمًا */
  const addFor = (tab) => {
    if (tab && tab !== 'home' && tab !== 'settings') return tab;
    if (has('daily')) return 'wallet';
    if (has('store')) return 'store';
    if (has('tasks')) return 'tasks';
    if (has('installments')) return 'plans';
    if (has('company')) return 'company';
    if (has('invoices')) return 'archive';
    return 'wallet';
  };
  const ADD_LABEL = { wallet: 'حركة محفظتي جديدة', store: 'حركة مخزن جديدة', plans: 'قسط أو دين جديد', company: 'عميل جديد', archive: 'فاتورة جديدة', tasks: 'مهمة جديدة', notes: 'نوتة جديدة' };

  return { addFor, ADD_LABEL, PURPOSES, SUGGESTED, state, load, save, has, any, tabs, tabsFor, bar, cards };
})();
