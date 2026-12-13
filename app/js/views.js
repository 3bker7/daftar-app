/* ============ views ============ */
const V = (() => {
  const { esc, money, moneyNum, fmtDate, fmtShort, fmtMonth, fmtWeek, todayISO, dueText, dayDiff } = U;

  /* one simple shape per category, always paired with its word */
  const catShapes = {
    food: '<circle cx="12" cy="12" r="7.5"/><path d="M9 8.5v7M15 8.5v7"/>',
    cart: '<path d="M4 5h2l2.5 9h8L19 8H7"/><circle cx="9.5" cy="18" r="1.4"/><circle cx="16.5" cy="18" r="1.4"/>',
    cup: '<path d="M5 7h10v6a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4V7Z"/><path d="M15 9h2.5a2 2 0 0 1 0 4H15"/>',
    bottle: '<path d="M10 3.5h4v3l1.5 2.5v10a1.5 1.5 0 0 1-1.5 1.5h-4a1.5 1.5 0 0 1-1.5-1.5v-10L10 6.5v-3Z"/>',
    bus: '<rect x="5" y="4.5" width="14" height="12" rx="2"/><path d="M5 11h14"/><circle cx="8.5" cy="18" r="1.3"/><circle cx="15.5" cy="18" r="1.3"/>',
    fuel: '<path d="M6 20V5.5A1.5 1.5 0 0 1 7.5 4h5A1.5 1.5 0 0 1 14 5.5V20"/><path d="M4.5 20h11"/><path d="M14 9h2.5a2 2 0 0 1 2 2v4a1.5 1.5 0 0 0 3 0V9l-2.5-3"/>',
    bolt: '<path d="M13 3 6.5 13.5H11L10 21l7-11h-4.5L13 3Z"/>',
    drop: '<path d="M12 3.5c3.5 4.2 6 7.1 6 10a6 6 0 0 1-12 0c0-2.9 2.5-5.8 6-10Z"/>',
    flame: '<path d="M12 3.5c3 3.4 5.5 6 5.5 9.2A5.5 5.5 0 0 1 12 18.5a5.5 5.5 0 0 1-5.5-5.8C6.5 9.5 9 6.9 12 3.5Z"/>',
    wifi: '<path d="M4 9.5a12 12 0 0 1 16 0"/><path d="M7 13a8 8 0 0 1 10 0"/><circle cx="12" cy="17" r="1.4"/>',
    phone: '<rect x="7" y="3" width="10" height="18" rx="2.5"/><path d="M10.5 18.5h3"/>',
    home: '<path d="M4 10.5 12 4l8 6.5V19a1 1 0 0 1-1 1h-4v-5H9v5H5a1 1 0 0 1-1-1v-8.5Z"/>',
    sofa: '<path d="M4 12V8.5A1.5 1.5 0 0 1 5.5 7h13A1.5 1.5 0 0 1 20 8.5V12"/><path d="M3 12h18v5H3z"/>',
    heart: '<path d="M12 20s-7-4.3-7-9a4 4 0 0 1 7-2.6A4 4 0 0 1 19 11c0 4.7-7 9-7 9Z"/>',
    book: '<path d="M5 4.5h6.5A2.5 2.5 0 0 1 14 7v13H7.5A2.5 2.5 0 0 0 5 22V4.5Z"/><path d="M14 7a2.5 2.5 0 0 1 2.5-2.5H19V20h-5"/>',
    shirt: '<path d="M8 4.5 5 6.5 3.5 10l3 1.5V20h11v-8.5l3-1.5L19 6.5l-3-2a3.5 3.5 0 0 1-8 0Z"/>',
    gamepad: '<rect x="3.5" y="8" width="17" height="8.5" rx="4"/><path d="M8 11v2.5M6.7 12.2h2.6M15.5 11.8h.1M17.4 13.4h.1"/>',
    gift: '<rect x="4" y="9" width="16" height="11" rx="1.5"/><path d="M4 13h16M12 9v11"/><path d="M12 9C9 9 7.5 7.8 7.5 6.2A2.2 2.2 0 0 1 12 5.5 2.2 2.2 0 0 1 16.5 6.2C16.5 7.8 15 9 12 9Z"/>',
    users: '<circle cx="9" cy="9" r="3"/><path d="M3.5 19a5.5 5.5 0 0 1 11 0"/><path d="M15 6.5a3 3 0 0 1 0 5.8M16.5 19a5.4 5.4 0 0 0-1.2-3.4"/>',
    card: '<rect x="3.5" y="6" width="17" height="12" rx="2"/><path d="M3.5 10h17M7 14.5h3"/>',
    wrench: '<path d="M14.5 4a4.5 4.5 0 0 1 5.5 5.5l-9 9a3 3 0 1 1-4.2-4.2l9-9A4.5 4.5 0 0 1 14.5 4Z"/>',
    car: '<path d="M5 15.5v2h2.5v-2M16.5 15.5v2H19v-2"/><path d="M4 15.5h16v-3l-2-4.5H6L4 12.5v3Z"/><circle cx="8" cy="17.5" r="1.2"/><circle cx="16" cy="17.5" r="1.2"/>',
    plane: '<path d="M3 13.5 21 4l-6 9.5 6 6-4 .5-3.5-4-3 2v3l-1.5 1.5-1-5.5L3 13.5Z"/>',
    dumbbell: '<path d="M4 9.5v5M7 7.5v9M17 7.5v9M20 9.5v5M7 12h10"/>',
    monitor: '<rect x="3.5" y="5" width="17" height="11" rx="2"/><path d="M9 20h6M12 16v4"/>',
    baby: '<circle cx="12" cy="10" r="5"/><path d="M6 20c1.5-3 3.5-4.5 6-4.5S16.5 17 18 20"/>',
    paw: '<circle cx="8" cy="9" r="1.8"/><circle cx="12" cy="7" r="1.8"/><circle cx="16" cy="9" r="1.8"/><path d="M12 12c2.5 0 4.5 2 4.5 4a3 3 0 0 1-3 3c-1 0-1.5-.5-1.5-.5s-.5.5-1.5.5a3 3 0 0 1-3-3c0-2 2-4 4.5-4Z"/>',
    'hand-heart': '<path d="M12 15s-4-2.4-4-5a2.3 2.3 0 0 1 4-1.5A2.3 2.3 0 0 1 16 10c0 2.6-4 5-4 5Z"/><path d="M4 14v6h16v-6"/>',
    cigarette: '<path d="M3 16h13v3H3z"/><path d="M18 16h3v3h-3z"/><path d="M16 12c1.5-1.5 0-3 1.5-4.5"/>',
    dots: '<circle cx="6" cy="12" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="18" cy="12" r="1.5"/>',
    wallet: '<rect x="3.5" y="6.5" width="17" height="11" rx="2.5"/><path d="M15 12h3"/><path d="M3.5 10h17"/>',
    laptop: '<rect x="5" y="5.5" width="14" height="9" rx="1.5"/><path d="M3 17.5h18"/>',
    tag: '<path d="M12.5 3.5H20V11l-8.5 8.5L3.5 11.5 12.5 3.5Z"/><circle cx="16.5" cy="7" r="1.2"/>',
    star: '<path d="m12 4 2.4 5 5.6.7-4 3.9 1 5.4L12 16.4 6.9 19l1-5.4-4-3.9 5.6-.7L12 4Z"/>',
    swap: '<path d="M4 8h13l-3-3M20 16H7l3 3"/>',
    cal: '<rect x="4" y="5.5" width="16" height="15" rx="2.5"/><path d="M4 10h16M9 3.5v4M15 3.5v4"/>',
    bell: '<path d="M18 15.5V11a6 6 0 1 0-12 0v4.5L4.5 18h15L18 15.5Z"/><path d="M10 21h4"/>',
    receipt: '<path d="M6 3.5h9.5a2 2 0 0 1 2 2V21l-3-1.6-2.6 1.6L9 19.4 6 21V3.5Z"/><path d="M9 8.5h5M9 12h5"/>',
    folder: '<path d="M3.5 7.5A1.5 1.5 0 0 1 5 6h4l2 2.5h8a1.5 1.5 0 0 1 1.5 1.5v8A1.5 1.5 0 0 1 19 19.5H5A1.5 1.5 0 0 1 3.5 18V7.5Z"/>'
  };
  const catIcon = (name) => `<svg viewBox="0 0 24 24" aria-hidden="true">${catShapes[name] || catShapes.dots}</svg>`;

  const icon = {
    receipt: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3.5h9.5a2 2 0 0 1 2 2V21l-3-1.6-2.6 1.6L9 19.4 6 21V3.5Z"/><path d="M9 8.5h5M9 12h5"/></svg>',
    plus: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',
    search: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4 4"/></svg>',
    bell: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18 15.5V11a6 6 0 1 0-12 0v4.5L4.5 18h15L18 15.5Z"/><path d="M10 21h4"/></svg>',
    folder: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3.5 7.5A1.5 1.5 0 0 1 5 6h4l2 2.5h8a1.5 1.5 0 0 1 1.5 1.5v8A1.5 1.5 0 0 1 19 19.5H5A1.5 1.5 0 0 1 3.5 18V7.5Z"/></svg>',
    check: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7"/></svg>',
    alert: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4.5 21 20H3L12 4.5Z"/><path d="M12 10v4.5M12 17.4v.2"/></svg>',
    cal: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="5.5" width="16" height="15" rx="2.5"/><path d="M4 10h16M9 3.5v4M15 3.5v4"/></svg>',
    down: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v11M7.5 11.5 12 16l4.5-4.5"/><path d="M5 19.5h14"/></svg>',
    up: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20V9M7.5 12.5 12 8l4.5 4.5"/><path d="M5 4.5h14"/></svg>',
    share: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15V4M8 7.5 12 3.5l4 4"/><path d="M6 12.5V19a1.5 1.5 0 0 0 1.5 1.5h9A1.5 1.5 0 0 0 18 19v-6.5"/></svg>',
    trash: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4.5 7h15M9.5 7V4.5h5V7M6.5 7l1 12.5h9L17.5 7"/></svg>',
    edit: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4.5 19.5h4L20 8l-4-4L4.5 15.5v4Z"/><path d="M14.5 5.5 18.5 9.5"/></svg>',
    copy: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M15 9V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h3"/></svg>',
    scan: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2"/><path d="M4 12h16"/></svg>',
    move: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7.5A1.5 1.5 0 0 1 5.5 6H9l2 2.5h7.5A1.5 1.5 0 0 1 20 10v8a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 18V7.5Z"/><path d="M12 16.5v-5M9.5 13.5 12 11l2.5 2.5"/></svg>'
  };

  const folderOf = (S, id) => S.folders.find((f) => f.id === id) || null;
  const sortedEntries = (list) => list.slice().sort((a, b) => (a.date === b.date ? (b.createdAt || '').localeCompare(a.createdAt || '') : b.date.localeCompare(a.date)));

  const matchQ = (e, q, S) => {
    if (!q) return true;
    const f = folderOf(S, e.folderId);
    const hay = [e.title, e.notes, e.ref, f ? f.name : '', e.amount != null ? String(e.amount) : '', e.date].join(' ').toLowerCase();
    const qq = q.toLowerCase().trim();
    if (hay.includes(qq)) return true;
    /* المبلغ: 1,200 و1200 و١٢٠٠ كلهم يوصلوا لنفس الحركة */
    const digitsOf = (t) => String(t).replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d))).replace(/[^0-9.]/g, '');
    const qd = digitsOf(qq);
    if (qd.length >= 2 && e.amount != null && digitsOf(e.amount).includes(qd)) return true;
    return false;
  };

  /* المحفظة مقفولة = عالمها مقفول: فواتيري مابيعرضش حركاتها ولا فولدرات فئاتها.
     إخفاء بس، مفيش سجل بيتمسح، وأول ما المحفظة ترجع كل حاجة تبان تاني */
  const CAT_NAMES = (Categories.LIST || []).map((c) => String(c.name || '').trim());
  const walletOff = () => !Profile.has('daily');
  const isWalletMove = (e) => {
    if (!e) return false;
    if (e.src === 'wallet') return true;
    if (e.planId || e.invoiceId) return false;
    if ((e.docs || []).length || (e.photos || []).length) return false;
    const f = e.folderId ? S.folders.filter((x) => x.id === e.folderId)[0] : null;
    if (!f) return true;
    return CAT_NAMES.indexOf(String(f.name || '').trim()) > -1;
  };
  const shownEntries = (list) => (walletOff() ? (list || []).filter((e) => !isWalletMove(e)) : (list || []));
  const shownFolders = (S) => (S.folders || []).filter((f) => {
    if (!walletOff()) return true;
    if (CAT_NAMES.indexOf(String(f.name || '').trim()) < 0) return true;
    const inside = (S.entries || []).filter((e) => e.folderId === f.id);
    return inside.some((e) => !isWalletMove(e));
  });

  const visibleEntries = (S) => {
    let list = shownEntries(S.entries);
    if (S.folder) list = list.filter((e) => e.folderId === S.folder);
    if (S.monthFilter) list = list.filter((e) => String(e.date || '').slice(0, 7) === S.monthFilter);
    if (S.q) list = list.filter((e) => matchQ(e, S.q, S));
    return sortedEntries(list);
  };

  const thumb = (e) => {
    const pid = e.photos && e.photos[0];
    if (pid) return `<span class="thumb"><img data-photo="${esc(pid)}" alt=""></span>`;
    return `<span class="thumb">${icon.receipt}</span>`;
  };

  const entryRow = (e, S) => {
    const f = folderOf(S, e.folderId);
    /* مفيش «قسط · قسط»: لو الفولدر اسمه قسط، الكلمة مابتتكررش */
    const parts = [f ? f.name : 'بدون فولدر'];
    if (e.type === 'installment' && String(parts[0]).trim() !== 'قسط') parts.push('قسط');
    const sub = parts.join(' · ');
    return `<button class="row" type="button" data-act="openEntry" data-id="${esc(e.id)}">
      ${thumb(e)}
      <span class="row-body">
        <span class="row-title">${esc(e.title)}</span>
        <span class="row-sub">${esc(sub)}${e.photos && e.photos.length ? (e.photos.length === 1 ? ' · مُثبت بصورة' : ' · مُثبت بـ' + e.photos.length + ' صور') : ''}${e.docs && e.docs.length ? ' · ' + esc((e.docs[0].ext || '').toUpperCase()) + (e.docs.length > 1 ? ' +' + (e.docs.length - 1) : '') : ''}</span>
      </span>
      <span class="row-end">
        <span class="row-amount num">${money(e.amount)}</span>
        <span class="row-date">${esc(fmtShort(e.date))}</span>
      </span>
    </button>`;
  };

  const grouped = (list, S) => {
    if (!list.length) return '';
    let out = '';
    let month = '';
    list.forEach((e) => {
      const m = e.date.slice(0, 7);
      if (m !== month) { month = m; out += `<div class="monthlabel">${esc(fmtMonth(e.date))}</div>`; }
      out += entryRow(e, S);
    });
    return out;
  };

  const emptyBlock = (title, text, action) => `<div class="empty">
      <div class="glyph">${icon.receipt}</div>
      <h3>${esc(title)}</h3>
      <p>${esc(text)}</p>
      ${action || ''}
    </div>`;

  /* ---------------- salary ---------------- */
  const salaryBlock = (S) => {
    const sal = Salary.norm(S.salary);
    const cyc = Salary.cycle(sal);
    const run = Salary.remaining(sal, S.entries, cyc.start);
    const daysLeft = Math.max(0, Math.ceil((cyc.next - new Date()) / 86400000));
    const whenPill = cyc.due
      ? 'وقت التصفير'
      : (daysLeft === 0 ? 'التصفير النهاردة' : (daysLeft === 1 ? 'فاضل يوم' : 'فاضل ' + daysLeft + ' يوم'));

    if (!Number(sal.amount)) {
      return `<button class="salarycard" type="button" data-act="editSalary">
        <span class="salarycard-top"><span class="eyebrow">مصاريف الشهر</span></span>
        <span class="salarycard-amount">حدّد مبلغ الشهر</span>
        <span class="salarycard-foot"><span>وتعرف فلوسك راحت فين، وتفضل عارف فاضل كام</span></span>
      </button>`;
    }

    const pct = sal.amount > 0 ? Math.min(100, Math.round((run.spent / sal.amount) * 100)) : 0;
    const over = run.left < 0;
    return `<button class="salarycard" type="button" data-act="openSalary">
      <span class="salarycard-top">
        <span class="eyebrow">مصاريف الشهر</span>
        <span class="pill ${over || cyc.due ? 'pill-red' : 'pill-teal'}">${over ? 'زيادة ' + esc(U.moneyNum(Math.abs(run.left))) : whenPill}</span>
      </span>
      <span class="salarycard-amount num">${U.moneyNum(run.left)}<small>ج.م فاضل من مبلغ الشهر</small></span>
      <span class="salarybar"><i style="width:${pct}%;${over ? 'background:var(--red)' : ''}"></i></span>
      <span class="salarycard-foot">
        <span>سجلت <b class="num">${U.moneyNum(run.spent)}</b></span>
        <span>من <b class="num">${U.moneyNum(sal.amount)}</b></span>
      </span>
    </button>
    <div class="tiny" style="margin-top:8px;text-align:center">الدورة من ${esc(U.fmtDate(U.toISO(cyc.start)))} لـ ${esc(U.fmtDate(U.toISO(cyc.next)))} · ${daysLeft === 0 ? 'التصفير النهاردة' : 'فاضل ' + daysLeft + ' يوم'}</div>` + hintBox('salary');
  };

  const permNotice = (S) => {
    const p = S.perm || {};
    let h = '';
    if (p.notif === false) h += `<div class="notice notice-warn">${icon.alert}<div><b>التنبيهات مقفولة.</b> مش هتوصلك تذكيرات الأقساط ولا الراتب.<div style="margin-top:8px"><button class="btn btn-sm btn-primary" type="button" data-act="fixNotif">افتح إعدادات التنبيهات</button></div></div></div>`;
    if (p.exact === false) h += `<div class="notice notice-warn">${icon.alert}<div><b>التنبيهات بالدقيقة مش مفعّلة.</b> التذكير ممكن يتأخر كام دقيقة.<div style="margin-top:8px"><button class="btn btn-sm" type="button" data-act="fixExact">فعّلها</button></div></div></div>`;
    return h;
  };

  /* When the phone's data cannot be read, the app stops and says so. It never
     shows an empty app, because an empty app looks like lost money. */
  const dataBroken = (S) => {
    const bad = (S.dataBroken && S.dataBroken.bad) || [];
    return `<div class="onboard">
      <h1 class="onboard-title">مش قادر أقرا بياناتك</h1>
      <p class="onboard-sub">حاولت أقرا اللي على الموبايل تلات مرات ومقدرتش. عشان كده مش هكتب أي حاجة دلوقتي: مفيش حاجة بتتكتب فوق بياناتك.</p>
      <div class="notice notice-warn">${icon.alert}<div><b>البيانات اللي على الموبايل زي ما هي.</b> المشكلة في القراءة مش في الحفظ. جرّب تاني، ولو فضلت زي ما هي اقفل التطبيق من خلفية الموبايل وافتحه.</div></div>
      ${bad.length ? `<p class="hint">الملفات اللي مقدرتش أقراها: ${esc(bad.join(' · '))}</p>` : ''}
      <div class="savebar" style="background:var(--paper)">
        <button class="btn btn-primary btn-save" type="button" data-act="retryData">جرّب تاني</button>
      </div>
    </div>`;
  };

  /* the side menu: every world he chose, with the one he stands in marked */
  const drawerList = (S) => {
    const tabs = Profile.tabs();
    const counts = {
      plans: S.plans.length,
      company: Company.state.customers.length,
      store: Stock.state.items.length,
      archive: shownEntries(S.entries).length,
      friends: (Friends.list || []).length
    };
    const current = S.tab;
    const row = (tab, name, note, iconName) => {
      const on = tab === current;
      const n = counts[tab];
      return `<button class="drawer-item${on ? ' on' : ''}" type="button" data-tab="${tab}"${on ? ' aria-current="page"' : ''}>
        <span class="drawer-ico">${catIcon(iconName)}</span>
        <span class="drawer-body"><span class="drawer-name">${esc(name)}</span><span class="drawer-note">${esc(note)}</span></span>
        ${n != null ? `<span class="drawer-count num">${esc(n)}</span>` : ''}
      </button>`;
    };
    let html = row('home', 'كل العوالم', 'رئيسية العوالم: كارت لكل قسم', 'star');
    html += tabs.filter((t) => t !== 'home').map((t) => row(t, (SECTIONS[t] || {}).name || t, (SECTIONS[t] || {}).note || '', (SECTIONS[t] || {}).icon || 'folder')).join('');
    return html;
  };

  /* what each section is called and does, in one line, for the preview */
  const SECTIONS = {
    home: { name: 'الرئيسية', note: 'ملخص الشهر، مصاريف الشهر، وأقرب قسط.', icon: 'home' },
    archive: { name: 'فواتيري وملفاتي', note: 'كل دفعة بصورة إثباتها، وتقدر تدوّر فيها.', icon: 'receipt' },
    friends: { name: 'أصدقائي', note: 'فلوس حد تاني، للعرض بس من غير ما تدخل في حسابك.', icon: 'users' },
    plans: { name: 'الأقساط', note: 'مواعيد الأقساط، فاضل كام، والغرامة لو اتأخرت.', icon: 'cal' },
    company: { name: 'أقساط الشركة', note: 'أقساط العملاء اللي عليهم فلوس للشركة.', icon: 'card' },
    store: { name: 'المخزن', note: 'اللي دخل واللي خرج، والجرد، وقوالب إكسل.', icon: 'folder' },
    settings: { name: 'الإعدادات', note: 'النسخة الاحتياطية، الخط، والتنبيهات.', icon: 'wrench' }
  };

  const sectionPreview = (list) => {
    const ids = Profile.tabsFor(list);
    return `<p class="hint">دي الأقسام اللي هتظهر بالاختيار ده. تقدر تغيّرها في أي وقت من الإعدادات.</p>
      ${ids.map((id) => `<div class="card" style="padding:12px 15px;margin-bottom:8px">
        <div style="font-weight:600;font-size:15px">${esc((SECTIONS[id] || {}).name || id)}</div>
        <div class="tiny" style="margin-top:4px">${esc((SECTIONS[id] || {}).note || '')}</div>
      </div>`).join('')}
      <p class="hint">${ids.length} أقسام، ومفيش حاجة بتتمسح لو قفلت قسم بعدين.</p>`;
  };

  /* One card per world he chose. The home is the map of his sections, not one
     section pretending to be everything. */
  const worldCards = (S) => {
    const tabs = Profile.tabs();
    const has = (t) => tabs.indexOf(t) > -1;
    const cards = [];
    if (has('plans') && S.plans.length) {
      /* الفاضل = عدد الأقساط اللي لسه = مبلغ القسط × العدد */
      let left = 0; let late = 0; let open = 0;
      S.plans.forEach((p) => {
        const sum = Plans.summary(p);
        const n = Plans.unpaid(p).length;
        open += n;
        left += Plans.totalLeft(p);
        late += sum.lateCount || 0;
      });
      cards.push({ tab: 'plans', name: 'الأقساط', icon: 'cal', tag: 'عليه', big: moneyNum(left), unit: 'ج.م فاضل في الأقساط', line: `${open} ${open === 1 ? 'قسط' : 'أقساط'}${late ? ' · ' + late + (late === 1 ? ' قسط متأخر' : ' أقساط متأخرة') : ''}`, bad: late > 0 });
    }
    if (has('company')) {
      const t = Company.totals();
      cards.push({ tab: 'company', name: 'أقساط الشركة', icon: 'card', tag: 'ليه', big: moneyNum(t.left), unit: 'ج.م فاضل عند العملاء', line: `${clients(t.customers)}${t.lateCount ? ' · ' + t.lateCount + (t.lateCount === 1 ? ' قسط متأخر' : ' أقساط متأخرة') : ''}`, bad: t.lateCount > 0 });
    }
    if (has('store')) {
      const t = Stock.totals();
      cards.push({ tab: 'store', name: 'المخزن', icon: 'folder', tag: 'ليه', big: moneyNum(t.value), unit: 'ج.م قيمة المخزن', line: `${t.items} صنف${t.low ? ' · ' + t.low + ' تحت الحد' : ''}`, bad: t.low > 0 });
    }
    if (has('archive')) {
      const photos = S.entries.reduce((n, e) => n + ((e.photos || []).length), 0);
      const docs = S.entries.reduce((n, e) => n + ((e.docs || []).length), 0);
      cards.push({ tab: 'archive', name: 'فواتيري وملفاتي', icon: 'receipt', big: `${shownEntries(S.entries).length}`, unit: S.entries.length === 1 ? 'سجل' : 'سجل', line: `${photos} صورة · ${docs} ملف`, bad: false });
    }
    if (has('friends')) {
      const list = Friends.list || [];
      cards.push({ tab: 'friends', name: 'أصدقائي', icon: 'users', big: `${list.length}`, unit: list.length === 1 ? 'صديق' : 'صديق', line: list.length ? 'محافظ للعرض بس' : 'لسه مفيش حد', bad: false });
    }
    if (!cards.length) return '';
    return `<div class="section">
      <div class="section-head"><h2>عوالمك</h2><span class="tiny">${cards.length} عوالم</span></div>
      <div class="worlds">${cards.map((c) => `<button class="world" type="button" data-tab="${c.tab}">
        <span class="world-top"><span class="world-ico">${catIcon(c.icon)}</span><span class="world-name">${esc(c.name)}</span>${c.tag ? `<span class="world-tag${c.tag === 'عليه' ? ' mine' : ''}">${esc(c.tag)}</span>` : ''}</span>
        <span class="world-big num" dir="ltr">${esc(c.big)}<small>${esc(c.unit)}</small></span>
        <span class="world-line${c.bad ? ' bad' : ''}">${esc(c.line)}</span>
      </button>`).join('')}</div>
    </div>`;
  };

  /* the one thing that protects him when the phone is gone */
  const backupNotice = (S) => {
    if (!S.entries.length) return '';
    const st = U.backupState(S.lastBackup, S.auto, todayISO());
    if (!st.stale) return '';
    const head = st.never ? 'مفيش نسخة احتياطية لسه.' : `نسختك الاحتياطية بقالها ${U.dayWord(st.days)}.`;
    return `<div class="notice notice-warn">${icon.alert}<div><b>${head}</b> كل اللي سجلته على الموبايل بس. لو ضاع أو اتمسح، مفيش حاجة ترجع.
      <div style="margin-top:8px"><button class="btn btn-sm btn-primary" type="button" data-act="export">${icon.down} صدّر نسخة دلوقتي</button></div></div></div>`;
  };

  const salaryNotice = (S) => {
    const sal = Salary.norm(S.salary);
    if (!Number(sal.amount)) return '';
    const cyc = Salary.cycle(sal);
    if (!cyc.due) return '';
    return `<div class="notice notice-warn">${icon.alert}<div><b>ميعاد التصفير جاي.</b> تحب تصفّر مصاريف الشهر وتبدأ دورة جديدة؟<div style="margin-top:8px"><button class="btn btn-sm btn-primary" type="button" data-act="resetSalary">صفّر وابدأ دورة جديدة</button></div></div></div>`;
  };

  const salarySheet = (S) => {
    const sal = Salary.norm(S.salary);
    const cyc = Salary.cycle(sal);
    const run = Salary.remaining(sal, S.entries, cyc.start);
    const pct = sal.amount > 0 ? Math.min(100, Math.round((run.spent / sal.amount) * 100)) : 0;
    const over = run.left < 0;
    const rows = run.rows.map((r) => {
      const f = folderOf(S, r.folderId);
      const share = run.spent > 0 ? Math.round((r.total / run.spent) * 100) : 0;
      return `<div class="spendrow">
        <div class="spendrow-top">
          <span>${esc(f ? f.name : 'بدون فولدر')}</span>
          <span class="num">${U.money(r.total)}</span>
        </div>
        <div class="spendbar"><i style="width:${share}%"></i></div>
        <div class="tiny">${r.count} ${r.count === 1 ? 'دفعة' : 'دفعات'} · ${share}%</div>
      </div>`;
    }).join('');

    return `<div class="sheet-hero">
        <div class="sheet-hero-top">
          <span class="eyebrow">فاضل من مبلغ الشهر</span>
          <button class="iconbtn" type="button" data-act="resetSalary" aria-label="تصفير المصاريف">${icon.trash}</button>
        </div>
        <div class="sheet-hero-amount num ${over ? 'over' : ''}">${U.moneyNum(run.left)}<small>ج.م</small></div>
        <div class="salarybar"><i style="width:${pct}%;${over ? 'background:var(--red)' : ''}"></i></div>
        <div class="sheet-hero-foot">
          <span>صرفت <b class="num">${U.moneyNum(run.spent)}</b> من <b class="num">${U.moneyNum(sal.amount)}</b></span>
          <span>${esc(U.fmtShort(U.toISO(cyc.start)))} — ${esc(U.fmtShort(U.toISO(cyc.next)))}</span>
        </div>
      </div>

      ${cyc.due ? `<div class="notice notice-warn">${icon.alert}<div><b>ميعاد التصفير جاي.</b> صفّر لما تكون جاهز، ومش هيتصفّر لوحده.</div></div>` : ''}

      <div class="section" style="margin-top:20px">
        <div class="section-head"><h2>راح فين</h2><span class="tiny">اللي سجلته · ${run.rows.length} ${run.rows.length === 1 ? 'جهة' : 'جهات'}</span></div>
        ${rows || `<p class="tiny">لسه مفيش مصاريف في الدورة دي.</p>`}
      </div>

      <div class="actiongrid" style="margin-top:22px">
        <button class="btn btn-sm" type="button" data-act="editSalary">${icon.edit} تعديل مبلغ الشهر</button>
        <button class="btn btn-sm btn-danger" type="button" data-act="resetSalary">${icon.trash} تصفير المصاريف</button>
      </div>
      <p class="hint">التصفير بيبدأ دورة جديدة من دلوقتي. الدفعات القديمة بتفضل في فواتيري وملفاتي زي ما هي.</p>`;
  };

  const salaryForm = (S) => {
    const sal = Salary.norm(S.salary);
    const days = [];
    for (let d = 1; d <= 28; d++) days.push(`<option value="${d}"${Number(sal.resetDay) === d ? ' selected' : ''}>${d}</option>`);
    days.push(`<option value="last"${sal.resetDay === 'last' ? ' selected' : ''}>آخر يوم في الشهر</option>`);
    return `<form id="salaryForm" autocomplete="off">
      <div class="field">
        <label for="s-amount">مبلغ الشهر</label>
        <input class="input num" id="s-amount" name="amount" type="number" inputmode="decimal" step="0.01" min="0" placeholder="0" value="${Number(sal.amount) ? U.esc(sal.amount) : ''}">
      </div>
      <div class="field-row">
        <div class="field" style="margin-top:0">
          <label for="s-day">يوم التصفير</label>
          <select class="select" id="s-day" name="resetDay">${days.join('')}</select>
        </div>
        <div class="field" style="margin-top:0">
          <label for="s-time">الساعة</label>
          <input class="input num" id="s-time" name="resetTime" type="time" value="${U.esc(sal.resetTime || '09:00')}">
        </div>
      </div>
      <p class="hint">لما الميعاد يجي، Ingobia يسألك قبل ما يصفّر. مش بيصفّر لوحده.</p>
      <div class="formfoot">
        <button class="btn btn-primary" type="submit">احفظ</button>
        <button class="btn btn-ghost" type="button" data-act="closeSheet">إلغاء</button>
      </div>
    </form>`;
  };

  /* ---------------- home ---------------- */
  /* الرئيسية بتبدأ بالسؤال اللي بيفتح عشانه: مين عليه فلوس. الملخص بعده. */
  const owedNow = (S, nextOne) => {
    const lateMine = S.plans.filter((p) => p.active !== false)
      .map((p) => ({ p, sum: Plans.summary(p) }))
      .filter((x) => x.sum.lateCount > 0);
    const lateCountMine = lateMine.reduce((n, x) => n + x.sum.lateCount, 0);
    const lateMoneyMine = Math.round(lateMine.reduce((n, x) => n + x.sum.lateTotal, 0) * 100) / 100;
    let lateCountCo = 0;
    let lateFineCo = 0;
    let lateLeftCo = 0;
    let customersCo = 0;
    try {
      const t = Company.totals();
      lateCountCo = t.lateCount;
      lateFineCo = t.latePenalty;
      customersCo = t.customers;
      Company.state.plans.forEach((p) => { lateLeftCo += Company.lateInfo(p).left || 0; });
      lateLeftCo = Math.round(lateLeftCo * 100) / 100;
    } catch (e) { lateCountCo = 0; }
    const rows = [];
    if (lateCountMine) {
      rows.push(`<button class="row" type="button" data-act="gotoPlans">
        <span class="row-body"><span class="row-title">أقساطك اللي فاتت مواعيدها</span>
        <span class="row-sub">${lateCountMine === 1 ? 'قسط واحد' : lateCountMine + ' أقساط'} · إجمالي المتأخر ${U.money(lateMoneyMine)}</span></span>
        <span class="row-end"><span class="pill pill-red">عليه · متأخر</span></span>
      </button>`);
    }
    if (lateCountCo) {
      rows.push(`<button class="row" type="button" data-act="gotoCompany">
        <span class="row-body"><span class="row-title">عملاء الشركة اللي عليهم متأخر</span>
        <span class="row-sub">${lateCountCo === 1 ? 'قسط واحد' : lateCountCo + ' أقساط'} عند ${clients(customersCo)} · فاضل عليهم ${U.money(lateLeftCo)}${lateFineCo ? ' · غرامات ' + U.money(lateFineCo) : ''}</span></span>
        <span class="row-end"><span class="pill pill-red">لهم · متأخر</span></span>
      </button>`);
    }
    const head = `<div class="section-head"><h2>اللي عليه فلوس</h2>${rows.length ? `<span class="tiny">${rows.length === 1 ? 'حاجة واحدة' : rows.length + ' حاجات'}</span>` : ''}</div>`;
    let body = '';
    if (rows.length) body = `<div class="card" style="padding:6px 16px"><div class="rows">${rows.join('')}</div></div>`;
    else body = `<div class="card" style="padding:16px 17px"><p class="tiny">مفيش حاجة متأخرة عليك، ومفيش عميل متأخر.</p></div>`;
    const nextLabel = nextOne ? '<p class="tiny" style="margin:14px 2px 6px">أقرب قسط جاي</p>' : '';
    const nextCard = nextOne ? (() => {
      const { p, sum } = nextOne;
      const late = false;
      const days = Math.round((U.parseISO(nextOne.due) - U.parseISO(todayISO())) / 86400000);
      const dayText = days === 0 ? 'النهاردة' : days === 1 ? 'بكرة' : 'كمان ' + days + ' يوم';
      return `<button class="next" type="button" data-act="payPlan" data-id="${esc(p.id)}" style="margin-top:10px">
          <span class="next-top">
            <span class="next-name">${esc(p.title)}</span>
            <span class="next-amount num" dir="ltr">${moneyNum(nextOne.left || p.amount)} <small>ج.م</small></span>
          </span>
          <span class="next-meta">
            <span class="pill ${late ? 'pill-red' : sum.daysToNext != null && sum.daysToNext <= (Number(p.reminderDays) || 0) ? 'pill-amber' : 'pill-teal'}">${esc(dayText)}</span>
            <span class="tiny">${esc(fmtWeek(nextOne.due))}</span>
          </span>
        </button>`;
    })() : '';
    if (!rows.length && !nextCard) return '';
    return `<div class="section" style="margin-top:12px">${head}${body}${nextLabel}${nextCard}</div>`;
  };

  const home = (S) => {
    const monthKey = todayISO().slice(0, 7);
    const mv = Reports.moves(S.entries, S.folders, { key: monthKey });
    const rep = Reports.byFolder(S.entries, S.folders, monthKey);
    /* «أقرب قسط جاي» = أقرب ميعاد لسه ماجاش. المتأخر ليه كارته فوق، فمايتكررش هنا */
    const todayD = todayISO();
    const nextOne = S.plans.filter((p) => p.active !== false && !Plans.late(p, todayD).length)
      .map((p) => { const d = Plans.unpaid(p).find((x) => x.due >= todayD); return d ? { p, sum: Plans.summary(p), due: d.due, left: Plans.dueLeft(p, d) } : null; })
      .filter(Boolean)
      .sort((a, b) => String(a.due).localeCompare(String(b.due)))[0];
    const recent = shownEntries(sortedEntries(S.entries)).slice(0, 2);
    const cats = rep.rows.slice(0, 4);

    const cards = Profile.cards();
    /* the backup line comes first: it is the one thing that cannot wait a scroll */
    /* أول حاجة: مين عليه فلوس. تنبيه النسخة الاحتياطية بعده، مش فوقه */
    /* خانة الكتابة السريعة على الرئيسية: نفس الخانة اللي في شيت الحركة بالحرف */
    let html = `<div class="section" style="margin-top:0">
      <label class="say-label" for="sayText">اكتبها بكلامك</label>
      <div class="say-line">
        <input class="input" id="sayText" type="text" placeholder="دفعت 100 جنيه أكل" autocomplete="off">
        <button class="btn btn-primary btn-sm" type="button" data-act="sayParse">افهمها</button>
      </div>
      <p class="hint">المبلغ والفئة في جملة واحدة، والتاريخ لو مش النهاردة («امبارح»). مش هيتسجل حاجة غير لما تدوس حفظ.</p>
    </div>`;
    html += cards.nextDue ? owedNow(S, nextOne) : '';
    html += backupNotice(S);
    html += cards.summary ? `<section class="summary">
      <p class="eyebrow">ملخص فلوسك · ${esc(Reports.label(monthKey))}</p>
      <div class="summary-net">
        <span>الفرق · ${esc(Reports.label(monthKey))}</span>
        <b class="num" dir="ltr">${moneyNum(mv.net)} <small>ج.م</small></b>
      </div>
      <div class="summary-grid">
        <div class="sum-cell"><span>المصاريف</span><b class="num mv-out" dir="ltr">${moneyNum(mv.out)}</b></div>
        <div class="sum-cell"><span>الدخل</span><b class="num mv-in" dir="ltr">${moneyNum(mv.income)}</b></div>
      </div>
    </section>` : '';
    if (cards.wallet) html += `<div class="section" style="margin-top:12px">${salaryBlock(S)}</div>`;
    html += worldCards(S);

    if (cards.went) html += `<div class="section">
      <div class="section-head"><h2>راح فين؟</h2><span class="tiny">${esc(Reports.label(monthKey))}</span></div>
      <div class="card wentcard">
        <div class="went-total"><span>مصاريف الشهر</span><b class="num" dir="ltr">${moneyNum(rep.total)} <small>ج.م</small></b></div>
        ${cats.length ? `<div class="went-list">${cats.map((r) => `<div class="went-row">
            <span class="went-name">${esc(r.name)}</span>
            <span class="went-amt num" dir="ltr">${moneyNum(r.total)}</span>
            <span class="went-share">${r.share}٪</span>
          </div>`).join('')}</div>` : `<p class="hint">لسه مفيش مصاريف الشهر ده.</p>`}
        <div class="btnrow">
          <button class="btn btn-quiet" type="button" data-act="openReports">عرض تقرير المصاريف</button>
          <button class="btn btn-quiet" type="button" data-act="openMoves">كل الحركات</button>
        </div>
      </div>
    </div>`;

    if (!nextOne && !S.plans.length && cards.nextDue) {
      html += `<div class="section"><div class="card" style="padding:16px 17px">
        <h2 style="font-size:16px;font-weight:600">عندك قسط أو دين؟</h2>
        <p class="tiny" style="margin-top:6px">سجّله مرة واحدة، وIngobia يفضل يوريك فاضل كام يوم، وينبهك قبل الميعاد وقبل ما الغرامة تبدأ.</p>
        <button class="btn btn-quiet btn-block" type="button" data-act="newPlan" style="margin-top:12px">ضيف قسط أو دين</button>
      </div></div>`;
    }

    const recList = S.recurring || [];
    if (cards.wallet) html += `<div class="section">
      <div class="section-head"><h2>حركات متكررة</h2>${recList.length ? '<button class="linkbtn" type="button" data-act="openRecurring">إدارة</button>' : ''}</div>
      ${recList.length
        ? `<div class="card" style="padding:4px 16px"><div class="rows">${recList.map((r) => `<button class="row" type="button" data-act="openRecurring">
            <span class="row-main"><span class="row-title">${U.esc(r.title || 'حركة')}</span><span class="row-sub">${U.money(r.amount)} · ${r.every === 'week' ? 'كل أسبوع' : 'كل شهر'} · ${r.active === false ? 'موقوفة' : 'الجاية ' + U.fmtDate(r.nextDue || U.todayISO())}</span></span>
          </button>`).join('')}</div></div>`
        : `<div class="card" style="padding:16px 17px"><p class="tiny">الإيجار والنت والاشتراك الشهري: سجّلها مرة واحدة وهتتسجل لوحدها في نفس اليوم كل شهر.</p><button class="btn btn-quiet btn-block" type="button" data-act="openRecurring" style="margin-top:12px">ضيف حركة متكررة</button></div>`}
      ${hintBox('recurring')}
    </div>`;

    if (cards.recent) html += `<div class="section">
      <div class="section-head"><h2>آخر حاجة سجلتها</h2>${S.entries.length > 2 ? '<button class="linkbtn" type="button" data-act="gotoArchive">فواتيري وملفاتي</button>' : ''}</div>
      ${recent.length
        ? `<div class="card" style="padding:4px 16px"><div class="rows">${recent.map((e) => entryRow(e, S)).join('')}</div></div>`
        : `<div class="card" style="padding:16px 17px"><p class="tiny">لسه مفيش حاجة متسجلة. أول حركة تسجلها هتلاقيها هنا.</p></div>`}
    </div>`;

    if ((S.restored || []).length) html += `<div class="notice notice-soft">${icon.check}<div><b>رجعت نسخة سابقة من الموبايل.</b> الملف الأخير مكانش مقروء، فالتطبيق قرا اللي قبله.</div></div>`;
    html += permNotice(S);
    if (cards.wallet) html += salaryNotice(S);

    const homeTarget = Profile.addFor('home');
    html += `<div class="newbar"><button class="btn btn-primary btn-save" type="button" data-act="${homeTarget === 'wallet' ? 'newEntry' : 'addHere'}">${esc(Profile.ADD_LABEL[homeTarget] || 'جديد')}</button><p class="tiny" style="text-align:center;margin-top:8px">الإصدار ${esc(window.APP_VERSION || '')}</p></div>`;

    return html;
  };

  /* ---------------- first run: what is this app for ---------------- */
  const onboarding = (S) => {
    const chosen = (S.purposeDraft || []).slice();
    const on = (id) => chosen.indexOf(id) > -1;
    const sections = Profile.tabsFor(chosen);
    return `<div class="onboard">
      <h1 class="onboard-title">انت هتستخدم البرنامج في إيه؟</h1>
      <p class="onboard-sub">اختار حاجة أو أكتر. الأقسام اللي مش هتختارها مش هتظهر، وتقدر تغيّر رأيك في أي وقت من الإعدادات.</p>
      <div class="purposes">
        ${Profile.PURPOSES.map((p) => `<button class="purpose${on(p.id) ? ' on' : ''}" type="button" data-act="onboardToggle" data-id="${esc(p.id)}">
            <span class="purpose-check">${on(p.id) ? '✓' : ''}</span>
            <span class="purpose-ico">${catIcon(p.icon)}</span>
            <span class="purpose-main">
              <span class="purpose-name">${esc(p.label)}${Profile.SUGGESTED.indexOf(p.id) > -1 ? '<span class="purpose-tag">مقترح</span>' : ''}</span>
              <span class="purpose-note">${esc(p.note)}</span>
              <span class="purpose-ex">${esc(p.example || '')}</span>
            </span>
          </button>`).join('')}
      </div>
      <p class="onboard-after">بعد «تمام، ابدأ» الشريط اللي تحت هيبقى فيه ${sections.length} أقسام: ${esc(sections.map((id) => (SECTIONS[id] || {}).name || '').filter(Boolean).join(' · '))}. ومفيش حاجة بتتمسح لما تقفل قسم.</p>
      <button class="btn btn-sm btn-quiet btn-block" type="button" data-act="previewSections">شوف الأقسام قبل ما تبدأ</button>
      <div class="savebar">
        <p class="tiny onboard-say${S.onboardMsg ? ' bad' : ''}" id="onboardSay">${esc(S.onboardMsg || (chosen.length ? 'مختار: ' + chosen.map((id) => (Profile.PURPOSES.filter((x) => x.id === id)[0] || {}).label || '').filter(Boolean).join(' · ') : 'اختار قسم واحد على الأقل عشان تكمّل'))}</p>
        <button class="btn btn-primary btn-save" type="button" data-act="onboardSave"${S.onboardBusy ? ' aria-busy="true"' : ''}>${S.onboardBusy ? 'بحفظ…' : 'تمام، ابدأ'}</button>
      </div>
    </div>`;
  };

  /* the two sections that come after this: shell now, contents once he answers */
  /* ---------------- أقساط الشركة: the company's money, apart from his own ---------------- */
  const companyEmpty = () => `<div class="section"><div class="card" style="padding:18px 17px">
      <h2 style="font-size:16px;font-weight:600">لسه مفيش عملاء</h2>
      <p class="tiny" style="margin-top:6px">ضيف عميل، وبعدها اعملله قسط: المبلغ، عدد الشهور، ومقدم لو فيه.</p>
      <div style="margin-top:12px"><button class="btn btn-primary btn-sm" type="button" data-act="newCompanyCustomer">${icon.plus} عميل جديد</button></div>
    </div></div>`;

  /* العدّ بالمصري للعملاء: واحد، اتنين، من ٣ لـ١٠، وأكتر */
  const clients = (n) => (n === 1 ? 'عميل واحد' : n === 2 ? 'عميلين' : n <= 10 ? n + ' عملاء' : n + ' عميل');

  const companyRow = (c) => {
    const sum = Company.customerSummary(c.id);
    const bits = [sum.left ? 'فاضل عليه ' + U.money(sum.left) : 'خلص', sum.late ? sum.late + (sum.late === 1 ? ' قسط متأخر' : ' أقساط متأخرة') : ''].filter(Boolean).join(' · ');
    return `<button class="row" type="button" data-act="openCustomer" data-id="${U.esc(c.id)}">
      <span class="row-body"><span class="row-title">${U.esc(c.name)}</span><span class="row-sub">${U.esc(c.code)}${bits ? ' · ' + bits : ''}</span></span>
      ${sum.late ? `<span class="pill pill-red">متأخر</span>` : sum.next ? `<span class="tiny">${U.fmtShort(sum.next)}</span>` : ''}
    </button>`;
  };

  const company = (S) => {
    const t = Company.totals();
    const cq = String(S.custQ || '').trim();
    const list = Company.state.customers
      .filter((c) => !cq || String(c.name || '').indexOf(cq) > -1 || String(c.code || '').indexOf(cq) > -1 || String(c.phone || '').indexOf(cq) > -1)
      .sort((a, b) => a.name.localeCompare(b.name, 'ar'));
    return `<div class="section">
      <div class="summary">
        <div class="eyebrow">${U.fmtMonth(U.todayISO())}</div>
        <div class="summary-net"><b>${U.moneyNum(t.left)}</b><span>فاضل عند العملاء</span></div>
        <div class="summary-grid">
          <div class="sum-cell"><span>مستحق الشهر</span><b>${U.moneyNum(t.monthDue)}</b></div>
          <div class="sum-cell"><span>غرامات متأخرة</span><b>${U.moneyNum(t.latePenalty)}</b></div>
        </div>
        ${t.lateCount ? `<p class="tiny" style="margin-top:8px">${t.lateCount === 1 ? 'قسط واحد متأخر' : t.lateCount + ' أقساط متأخرة'} عند ${clients(t.customers)}</p>` : `<p class="tiny" style="margin-top:8px">مفيش أقساط متأخرة</p>`}
      </div>
      ${Company.state.customers.length ? `<div class="searchbar" style="margin-top:12px"><input class="search" id="custQ" type="search" placeholder="دوّر باسم العميل أو الكود أو التليفون" value="${U.esc(S.custQ || '')}" autocomplete="off"></div>` : ''}
      <div class="section-head" style="margin-top:18px"><h2>العملاء</h2><span class="tiny">${list.length ? clients(list.length) : ''}</span></div>
      ${list.length ? `<div class="card" style="padding:6px 16px"><div class="rows">${list.map(companyRow).join('')}</div></div>` : (cq ? `<p class="hint">مفيش عميل بالاسم أو الكود ده.</p>` : companyEmpty())}
      ${list.length ? `<div class="actiongrid" style="margin-top:12px"><button class="btn btn-primary btn-sm" type="button" data-act="newCompanyCustomer">${icon.plus} عميل جديد</button><button class="btn btn-sm" type="button" data-act="companyCollect">تحصيل الشهر</button></div>` : ''}
      <p class="hint" style="margin-top:14px">فلوس الشركة هنا لوحدها، مش داخلة في مصاريفك ولا في حسابك الشخصي.</p>
    </div>`;
  };

  const companyPlanCard = (p) => {
    const left = Company.leftTotal(p);
    const li = Company.lateInfo(p);
    const fines = Company.finesNeeded(p);
    const nd = Company.nextDue(p);
    const paid = Company.paidTotal(p);
    const cust = Company.customer(p.customerId) || {};
    const nextOpen = Company.unpaidOf(p)[0] || null;
    const pct = p.total ? Math.min(100, Math.round((paid / p.total) * 100)) : 0;
    return `<div class="card" style="padding:14px 15px;margin-top:10px">
      <div class="row-body">
        <span class="row-title">${U.money(p.total)} على ${p.months || p.count || '—'} شهر${p.downPayment ? ' · مقدم ' + U.moneyNum(p.downPayment) : ''}</span>
        <span class="row-sub">${paid ? 'دفع ' + U.moneyNum(paid) : 'لسه مدفعش'} · فاضل عليه ${U.moneyNum(left)}${nd ? ' · الجاي ' + U.fmtShort(nd) : ''}</span>
      </div>
      <div class="progress" style="margin-top:10px"><i style="width:${pct}%"></i></div>
      ${li.count ? `<p class="tiny" style="color:#b3453c;margin-top:8px">${li.count === 1 ? 'قسط واحد متأخر' : li.count + ' أقساط متأخرة'}${p.graceDays ? ' · سماح ' + p.graceDays + ' يوم' : ''}</p>
      <p class="tiny" style="color:#b3453c;margin-top:4px">إجمالي المتأخر <b>${U.money(li.left)}</b> — منها أصل القسط ${U.money(li.principal)}${li.penalty ? '، وغرامة متسجلة ' + U.money(li.penalty) : ''}${li.suggested ? '، وغرامة لسه ماتضافتش ' + U.money(li.suggested) : ''}</p>` : ''}
      ${li.inGrace ? `<p class="tiny" style="color:#8a5f1e;margin-top:6px">${icon.clock || ''} ${li.inGrace === 1 ? 'قسط واحد داخل أيام السماح' : li.inGrace + ' أقساط داخل أيام السماح'} · متأخر بس مفيش غرامة لسه، الغرامة بتبدأ بعد السماح</p>` : ''}
      ${fines.length ? `<div class="rows" style="margin-top:10px">${fines.map((f) => `<div class="row">
        <span class="row-body"><span class="row-title">قسط ${U.fmtShort(f.due)} · غرامة ${U.money(f.amount)}</span><span class="row-sub">ماتضافتش، لازم تضيفها بنفسك</span></span>
        <button class="btn btn-sm" type="button" data-act="companyFine" data-id="${U.esc(p.id)}" data-due="${U.esc(f.dueId)}">ضيف الغرامة</button>
      </div>`).join('')}</div>` : ''}
      <div class="actiongrid" style="margin-top:10px">
        <button class="btn btn-sm btn-primary" type="button" data-act="companyPay" data-id="${U.esc(p.id)}">${icon.check} سجّل دفعة</button>
        <button class="btn btn-sm" type="button" data-act="companyPlanDues" data-id="${U.esc(p.id)}">المواعيد</button>
        <button class="btn btn-sm" type="button" data-act="companyStatement" data-id="${U.esc(p.id)}">كشف حساب</button>
        ${nextOpen && Company.waNumber(cust.phone) ? `<button class="btn btn-sm" type="button" data-act="companyRemind" data-id="${U.esc(p.id)}" data-due="${U.esc(nextOpen.id)}">تذكير واتساب</button>` : ''}
        <button class="btn btn-sm" type="button" data-act="companyContract" data-id="${U.esc(p.id)}">${(p.docs || []).length ? 'العقد (' + (p.docs || []).length + ')' : 'ارفع العقد'}</button>
        <button class="btn btn-sm" type="button" data-act="companyEditPlan" data-id="${U.esc(p.id)}">تعديل</button>
        <button class="btn btn-sm" type="button" data-act="companyDeletePlan" data-id="${U.esc(p.id)}">مسح</button>
      </div>
      ${(p.docs || []).length ? `<div class="rows" style="margin-top:10px">${(p.docs || []).map((d) => `<div class="row"><span class="row-main"><span class="row-title">${U.esc(d.name || 'عقد')}</span><span class="row-sub">${U.esc(String(d.ext || '').toUpperCase())}</span></span><button class="btn btn-sm" type="button" data-act="companyOpenContract" data-id="${U.esc(p.id)}" data-doc="${U.esc(d.id)}" data-ext="${U.esc(d.ext || 'pdf')}">افتح</button></div>`).join('')}</div>` : ''}
    </div>`;
  };

  const customerSheet = (S, c) => {
    const plans = Company.plansOf(c.id);
    const sum = Company.customerSummary(c.id);
    return `<div class="section">
      <div class="card" style="padding:16px">
        <div class="row-body">
          <span class="row-title">${U.esc(c.name)}</span>
          <span class="row-sub">${U.esc(c.phone || 'من غير رقم')}</span>
        </div>
        <div class="actiongrid" style="margin-top:12px">
          <button class="btn btn-sm" type="button" data-act="copyCustomerCode" data-id="${U.esc(c.id)}">${icon.copy} ${U.esc(c.code)}</button>
        </div>
        <p class="hint" style="margin-top:8px">الكود ده تقدر تقوله للعميل على التليفون.</p>
      </div>
      <div class="section-head" style="margin-top:16px"><h2>الأقساط</h2><span class="tiny">${sum.left ? 'فاضل عليه ' + U.moneyNum(sum.left) : 'خلص'}</span></div>
      ${plans.length ? plans.map(companyPlanCard).join('') : `<p class="hint">لسه مفيش أقساط للعميل ده.</p>`}
      <div style="margin-top:14px"><button class="btn btn-primary btn-block" type="button" data-act="newCompanyPlan" data-id="${U.esc(c.id)}">${icon.plus} قسط جديد</button></div>
    </div>`;
  };

  const companyCustomerForm = () => `<form id="companyCustomerForm" autocomplete="off">
    <div class="field">
      <label for="cc-name">اسم العميل</label>
      <input class="input" id="cc-name" name="name" placeholder="مثال: محمود السيد">
    </div>
    <div class="field">
      <label for="cc-phone">رقم التليفون <span style="font-weight:400;color:var(--ink-3)">(اختياري)</span></label>
      <input class="input num" id="cc-phone" name="phone" type="tel" inputmode="tel" placeholder="01xxxxxxxxx">
    </div>
    <div class="field">
      <label for="cc-note">ملاحظات <span style="font-weight:400;color:var(--ink-3)">(اختياري)</span></label>
      <input class="input" id="cc-note" name="note" placeholder="مثال: جاره">
    </div>
    <p class="hint">Ingobia هيعمل للعميل كود من نفسه تقدر تقوله له.</p>
    <div class="formfoot">
      <button class="btn btn-primary" type="submit">ضيف العميل</button>
      <button class="btn btn-ghost" type="button" data-act="closeSheet">إلغاء</button>
    </div>
  </form>`;

  const companyPlanForm = (c, p) => `<form id="companyPlanForm" autocomplete="off">
    <input type="hidden" name="customerId" value="${U.esc(c.id)}">
    <p class="hint" style="margin-top:0">العميل: <b>${U.esc(c.name)}</b></p>
    ${p ? '<p class="hint">لو غيّرت المبلغ أو الشهور، الدفعات اللي اتسجلت بتفضل زي ما هي وبتتوزّع على المواعيد الجديدة من الأقدم.</p>' : ''}
    <div class="field">
      <label for="cp-total">المبلغ الكلي</label>
      <input class="input num" id="cp-total" name="total" type="number" inputmode="decimal" step="0.01" min="0" placeholder="0" value="${p ? Number(p.total) || '' : ''}">
    </div>
    <div class="field-row">
      <div class="field" style="margin-top:0">
        <label for="cp-months">عدد الشهور</label>
        <input class="input num" id="cp-months" name="months" type="number" inputmode="numeric" step="1" min="1" placeholder="6" value="${p ? Number(p.months) || '' : ''}">
      </div>
      <div class="field" style="margin-top:0">
        <label for="cp-down">مقدم <span style="font-weight:400;color:var(--ink-3)">(اختياري)</span></label>
        <input class="input num" id="cp-down" name="downPayment" type="number" inputmode="decimal" step="0.01" min="0" placeholder="0" value="${p && Number(p.downPayment) ? Number(p.downPayment) : ''}">
      </div>
    </div>
    <div class="field">
      <label for="cp-start">أول قسط</label>
      <input class="input num" id="cp-start" name="start" type="date" value="${p && p.start ? U.esc(p.start) : U.todayISO()}">
    </div>
    <div class="field-row">
      <div class="field" style="margin-top:0">
        <label for="cp-grace">أيام السماح</label>
        <input class="input num" id="cp-grace" name="graceDays" type="number" inputmode="numeric" min="0" placeholder="0" value="${p && Number(p.graceDays) ? Number(p.graceDays) : ''}">
      </div>
      <div class="field" style="margin-top:0">
        <label for="cp-penalty">غرامة التأخير %</label>
        <input class="input num" id="cp-penalty" name="penaltyPct" type="number" inputmode="decimal" step="0.5" min="0" placeholder="0" value="${p && Number(p.penaltyPct) ? Number(p.penaltyPct) : ''}">
      </div>
    </div>
    <p class="hint" style="margin-top:-4px">الغرامة بتتحسب على اللي فاضل من القسط بعد أيام السماح.</p>
    <div class="field">
      <label for="cp-note">ملاحظات <span style="font-weight:400;color:var(--ink-3)">(اختياري)</span></label>
      <input class="input" id="cp-note" name="note" placeholder="مثال: بيدفع أول الشهر" value="${p ? U.esc(p.note || '') : ''}">
    </div>
    <div class="formfoot">
      <button class="btn btn-primary" type="submit">${p ? 'احفظ التعديل' : 'اعمل القسط'}</button>
      <button class="btn btn-ghost" type="button" data-act="closeSheet">إلغاء</button>
    </div>
  </form>`;

  /* لو فيه أقساط متأخرة عليها غرامة لسه ماتضافتش، بتتعرض هنا مع الدفعة نفسها.
     الغرامة بتتحط قبل الدفعة، فمش بتضيع لو سجل الدفع الأول. */
  const companyPayForm = (p) => {
    const left = Company.leftTotal(p);
    const nd = Company.nextDue(p);
    const fines = Company.finesNeeded(p);
    const finesSum = Math.round(fines.reduce((n, f) => n + (Number(f.amount) || 0), 0) * 100) / 100;
    const total = Math.round((left + finesSum) * 100) / 100;
    const fineBlock = fines.length ? `
      <div class="field" style="margin-top:14px">
        <label>غرامة المتأخر</label>
        <div class="card" style="padding:4px 12px;margin-top:2px">
          <div class="rows">
            ${fines.map((f) => `<label class="row" style="cursor:pointer;gap:10px">
              <input class="fine-check" type="checkbox" name="fine" value="${U.esc(f.dueId)}" data-amount="${f.amount}" checked style="width:20px;height:20px;flex:none;accent-color:var(--ink)">
              <span class="row-body"><span class="row-title">قسط ${U.fmtShort(f.due)} · غرامة ${U.money(f.amount)}</span><span class="row-sub">هتتحسب مع الدفعة قبل ما تتسجل</span></span>
            </label>`).join('')}
          </div>
        </div>
      </div>
      <p class="hint" id="payFineHint" style="margin-top:8px">الفاضل ${U.money(left)} + غرامة ${U.money(finesSum)} = <b>${U.money(total)}</b>. شيل العلامة لو مش هتحسبها.</p>` : '';
    return `<form id="companyPayForm" autocomplete="off" data-left="${left}">
      <input type="hidden" name="planId" value="${U.esc(p.id)}">
      <p class="hint" style="margin-top:0">فاضل على العميل <b>${U.money(left)}</b>${nd ? ' · أقرب قسط ' + U.fmtDate(nd) : ''}</p>
      ${fineBlock}
      <div class="field">
        <label for="cy-amount">المبلغ اللي دفعه</label>
        <input class="input num" id="cy-amount" name="amount" type="number" inputmode="decimal" step="0.01" min="0" max="${U.esc(fines.length ? total : left)}" placeholder="0" value="${U.esc(fines.length ? total : left)}">
        <button class="chip owed-chip" type="button" data-act="fillOwed" data-id="${U.esc(fines.length ? total : left)}">المبلغ المستحق ${U.money(fines.length ? total : left)}</button>
      </div>
      <div class="field">
        <label for="cy-date">تاريخ الدفع</label>
        <input class="input num" id="cy-date" name="date" type="date" value="${U.todayISO()}">
      </div>
      <p class="hint">الدفع الجزئي مقبول: الفلوس بتتحسب على أقدم قسط فاضل. أقصى حاجة ${U.money(fines.length ? total : left)} — مفيش دفع أكبر من اللي عليه.</p>
      <div class="formfoot">
        <button class="btn btn-primary" type="submit">سجّل الدفعة</button>
        <button class="btn btn-ghost" type="button" data-act="closeSheet">إلغاء</button>
      </div>
    </form>`;
  };

  /* ---------------- المخزن: goods he buys and sells, apart from his own money ---------------- */
  const storeEmpty = () => `<div class="section"><div class="card" style="padding:18px 17px">
      <h2 style="font-size:16px;font-weight:600">لسه مفيش أصناف</h2>
      <p class="tiny" style="margin-top:6px">ضيف صنف: اسمه، الكمية اللي عندك، سعر الشراء، سعر البيع، والرقم اللي لما توصله يبقى قليل. ولو عنده باركود امسحه بالكاميرا واتسجل لوحده.</p>
      <div style="margin-top:12px"><button class="btn btn-primary btn-sm" type="button" data-act="newStockItem">${icon.plus} صنف جديد</button></div>
    </div></div>`;

  /* العهدة على السطر: المتاح هو الرقم اللي بيبيع بيه، والباقي مكتوب جنبه */
  const custodyLine = (it) => {
    const bits = [];
    Stock.BUCKETS.forEach((k) => {
      const n = Number(it[k]) || 0;
      if (k === 'available' || n > 0) bits.push(`${U.moneyNum(n)} ${Stock.BUCKET_LABEL[k]}`);
    });
    return bits.join(' · ');
  };

  const stockRow = (it) => {
    const low = Number(it.minQty) > 0 && (Number(it.available) || 0) <= Number(it.minQty);
    const worth = (Number(it.available) || 0) * (Number(it.cost) || 0);
    const bits = [];
    if (it.code) bits.push(U.esc(it.code));
    bits.push(`${U.moneyNum(it.available)} ${U.esc(it.unit || 'قطعة')}`);
    if (worth) bits.push(U.money(worth));
    const hidden = Stock.BUCKETS.filter((k) => k !== 'available' && (Number(it[k]) || 0) > 0).length;
    return `<button class="row" type="button" data-act="openStockItem" data-id="${U.esc(it.id)}">
      <span class="row-body"><span class="row-title">${U.esc(it.name)}</span><span class="row-sub">${bits.join(' · ')}${hidden ? ' · و' + hidden + ' حاجة في العهدة' : ''}</span></span>
      ${low ? `<span class="pill pill-amber">قليل</span>` : ''}
    </button>`;
  };

  const store = (S) => {
    const t = Stock.totals();
    const list = Stock.state.items.slice().sort((a, b) => String(a.name).localeCompare(String(b.name), 'ar'));
    const low = Stock.lowList();
    const open = Stock.openReturns();
    return `<div class="section">
      <div class="summary">
        <div class="eyebrow">${U.fmtMonth(U.todayISO())}</div>
        <div class="summary-net"><b>${U.moneyNum(t.value)}</b><span>قيمة اللي في المخزن</span></div>
        <div class="summary-grid">
          <div class="sum-cell"><span>مبيعات الشهر</span><b>${U.moneyNum(t.sales)}</b></div>
          <div class="sum-cell"><span>أصناف قليلة</span><b>${U.moneyNum(t.low)}</b></div>
        </div>
        ${t.damaged ? `<p class="tiny" style="margin-top:8px;color:#8a5f1e">تالف عندك بقيمة ${U.money(t.damaged)}، مش محسوب في قيمة المخزن.</p>` : ''}
      </div>
      <div class="actiongrid" style="margin-top:12px">
        <button class="btn btn-sm" type="button" data-act="stockScan">${icon.scan} امسح باركود</button>
        <button class="btn btn-sm" type="button" data-act="stockSheets">${icon.folder} قوالب واستيراد</button>
        <button class="btn btn-sm" type="button" data-act="stockExport">${icon.share} صدّر Excel</button>
      </div>
      ${low.length ? `<div class="card" style="padding:12px 15px;margin-top:12px">
        <p class="tiny" style="color:#8a5f1e">${icon.alert} ${low.length === 1 ? 'صنف وصل للرقم اللي حددته: ' + U.esc(low[0].name) : low.length + ' أصناف وصلت للرقم اللي حددته'}</p>
      </div>` : ''}
      ${open.length ? `<div class="card" style="padding:12px 15px;margin-top:12px">
        <p class="tiny">${icon.receipt} ${open.length === 1 ? 'مرتجع واحد لسه مفتوح' : open.length + ' مرتجعات لسه مفتوحين'} · افتح الصنف وشوف المرحلة الجاية</p>
        <div class="rows" style="margin-top:6px">${open.slice(0, 3).map((r) => `<button class="row" type="button" data-act="openStockItem" data-id="${U.esc(r.itemId)}">
          <span class="row-body"><span class="row-title">${U.esc((Stock.item(r.itemId) || {}).name || 'صنف')} · ${U.moneyNum(r.qty)}</span><span class="row-sub">${U.esc(Stock.RETURN_STAGE[r.status] || '')}</span></span>
        </button>`).join('')}</div>
      </div>` : ''}
      <div class="section-head" style="margin-top:18px"><h2>الأصناف</h2><span class="tiny">${list.length ? list.length + ' صنف' : ''}</span></div>
      ${list.length ? `<div class="card" style="padding:6px 16px"><div class="rows">${list.map(stockRow).join('')}</div></div>` : storeEmpty()}
      ${list.length ? `<div style="margin-top:12px"><button class="btn btn-primary btn-sm" type="button" data-act="newStockItem">${icon.plus} صنف جديد</button></div>` : ''}
      <p class="hint" style="margin-top:14px">قيمة المخزن ومبيعاته هنا لوحدها، مش داخلة في مصاريفك ولا في حسابك الشخصي. والمتاح للبيع هو اللي بيبيع بيه، مش مجموع اللي في العهدة.</p>
      <p class="hint" style="margin-top:8px">التكلفة بطريقة المتوسط المرجح: قيمة المخزن = المتاح × متوسط سعر الشراء، وتكلفة اللي اتباع = الكمية × المتوسط وقت الخروج. آخر سعر شراء بيتعرض بس، مش هو اللي بيتحسب.</p>
    </div>`;
  };

  const stockMoveRow = (m) => {
    const kindText = Stock.KIND_LABEL[m.kind] || 'حركة';
    const bits = [`${kindText} ${U.moneyNum(m.qty)}`];
    if (m.party) bits.push(m.party);
    if (m.invoice) bits.push('فاتورة ' + m.invoice);
    if (m.amount) bits.push(U.money(m.amount));
    const sub = [U.fmtDate(m.date)];
    if (m.kind === 'count' && m.expectedQty != null) {
      const diff = (Number(m.qty) || 0) - (Number(m.expectedQty) || 0);
      sub.push(diff === 0 ? 'مطابق للمتوقع' : `المتوقع كان ${U.moneyNum(m.expectedQty)} · الفرق ${diff > 0 ? '+' : ''}${U.moneyNum(diff)}`);
    }
    if (m.kind === 'return' && m.note) sub.push(m.note);
    else if (m.reason) sub.push(m.reason);
    if (m.note && m.kind !== 'return') sub.push(m.note);
    return `<div class="row">
      <span class="row-body"><span class="row-title">${U.esc(bits.join(' · '))}</span><span class="row-sub">${U.esc(sub.join(' · '))}</span></span>
    </div>`;
  };

  const returnRow = (r) => {
    const open = r.status !== 'closed';
    const nextTo = r.status === 'received_at_warehouse' || r.status === 'under_inspection' ? '' : 'received_at_warehouse';
    const label = r.returnType === 'supplier' ? 'رجع للمورد' : (Stock.RETURN_STAGE[r.status] || '');
    const bits = [`${U.moneyNum(r.qty)} مرتجع`];
    if (r.party) bits.push(r.party);
    if (r.reason) bits.push(r.reason);
    return `<div class="row" style="align-items:flex-start">
      <span class="row-body"><span class="row-title">${U.esc(bits.join(' · '))}</span><span class="row-sub">${U.esc(label)}${r.outcome ? ' · ' + U.esc(Stock.OUTCOME_LABEL[r.outcome] || '') : ''} · ${U.fmtDate(r.date)}</span></span>
      ${open ? `<span style="display:flex;flex-direction:column;gap:6px">
        ${nextTo ? `<button class="btn btn-sm" type="button" data-act="stockReturnAdvance" data-id="${U.esc(r.id)}" data-to="${nextTo}">وصل المخزن</button>` : ''}
        <button class="btn btn-sm" type="button" data-act="stockReturnInspect" data-id="${U.esc(r.id)}" data-outcome="restockable">سليم</button>
        <button class="btn btn-sm" type="button" data-act="stockReturnInspect" data-id="${U.esc(r.id)}" data-outcome="damaged">تالف</button>
        <button class="btn btn-ghost btn-sm" type="button" data-act="stockReturnInspect" data-id="${U.esc(r.id)}" data-outcome="missing">مفقود</button>
      </span>` : ''}
    </div>`;
  };

  const priceRow = (p) => {
    const up = p.changeType === 'increase';
    const field = p.field === 'cost' ? 'سعر الشراء' : 'سعر البيع';
    return `<div class="row">
      <span class="row-body"><span class="row-title">${field}: ${U.moneyNum(p.previousPrice)} ← ${U.moneyNum(p.newPrice)}</span>
      <span class="row-sub">${up ? 'زوّد' : 'قلّل'} ${U.moneyNum(Math.abs(p.percentageDiff))}٪${p.reason ? ' · ' + U.esc(p.reason) : ''} · ${U.fmtDate(String(p.at).slice(0, 10))}</span></span>
    </div>`;
  };

  const stockItemSheet = (S, it) => {
    const moves = Stock.movesOf(it.id).slice(0, 8);
    const rets = Stock.returnsOf(it.id).slice(0, 6);
    const prices = Stock.pricesOf(it.id).slice(0, 4);
    const worth = (Number(it.available) || 0) * (Number(it.cost) || 0);
    const ids = [];
    if (it.code) ids.push('كود ' + U.esc(it.code));
    if (it.barcode) ids.push('باركود ' + U.esc(it.barcode));
    const custody = Stock.BUCKETS.filter((k) => k !== 'available' && (Number(it[k]) || 0) > 0);
    return `<div class="section">
      <div class="card" style="padding:16px">
        <div class="row-body">
          <span class="row-title">${U.esc(it.name)}</span>
          <span class="row-sub">متاح للبيع ${U.moneyNum(it.available)} ${U.esc(it.unit || 'قطعة')} · قيمة ${U.money(worth)}</span>
        </div>
        ${ids.length ? `<p class="tiny" style="margin-top:6px">${ids.join(' · ')}</p>` : ''}
        ${custody.length ? `<p class="tiny" style="margin-top:4px">${custody.map((k) => `${Stock.BUCKET_LABEL[k]} ${U.moneyNum(it[k])}`).join(' · ')}</p>` : ''}
        <p class="tiny" style="margin-top:4px">العدد الفعلي ${U.moneyNum(Stock.physicalOf(it))}</p>
        <div class="actiongrid" style="margin-top:12px">
          <button class="btn btn-sm" type="button" data-act="stockIn" data-id="${U.esc(it.id)}">${icon.down} داخل</button>
          <button class="btn btn-sm" type="button" data-act="stockOut" data-id="${U.esc(it.id)}">${icon.up} خارج</button>
          <button class="btn btn-sm" type="button" data-act="stockCount" data-id="${U.esc(it.id)}">${icon.check} جرد</button>
          <button class="btn btn-sm" type="button" data-act="stockReturn" data-id="${U.esc(it.id)}">${icon.receipt} مرتجع</button>
        </div>
        <div style="display:flex;gap:8px;margin-top:10px;flex-wrap:wrap">
          <button class="btn btn-ghost btn-sm" type="button" data-act="stockEdit" data-id="${U.esc(it.id)}">${icon.edit} تعديل الصنف</button>
          <button class="btn btn-ghost btn-sm" type="button" data-act="stockReserve" data-id="${U.esc(it.id)}">حجز</button>
          ${Number(it.reserved) ? `<button class="btn btn-ghost btn-sm" type="button" data-act="stockRelease" data-id="${U.esc(it.id)}">تحرير حجز</button>` : ''}
          ${it.barcode ? `<button class="btn btn-ghost btn-sm" type="button" data-act="copyBarcode" data-id="${U.esc(it.id)}">${icon.copy} انسخ الباركود</button>` : ''}
        </div>
        <p class="hint" style="margin-top:10px">سعر الشراء ${U.money(it.cost)} · متوسط التكلفة ${U.money(Stock.costOf(it))} · سعر البيع ${U.money(it.price)}${it.minQty ? ' · ينبهك عند ' + U.moneyNum(it.minQty) : ''}</p>
      </div>
      ${rets.length ? `<div class="section-head" style="margin-top:16px"><h2>المرتجعات</h2><span class="tiny">${Stock.returnsOf(it.id).filter((r) => r.status !== 'closed').length ? 'فيه مفتوح' : ''}</span></div>
      <div class="card" style="padding:6px 16px"><div class="rows">${rets.map(returnRow).join('')}</div></div>` : ''}
      <div class="section-head" style="margin-top:16px"><h2>الحركات</h2><span class="tiny">${moves.length ? '' : 'لسه مفيش'}</span></div>
      ${moves.length ? `<div class="card" style="padding:6px 16px"><div class="rows">${moves.map(stockMoveRow).join('')}</div></div>` : `<p class="hint">أول حركة تظهر هنا.</p>`}
      ${prices.length ? `<div class="section-head" style="margin-top:16px"><h2>تغيّر السعر</h2></div>
      <div class="card" style="padding:6px 16px"><div class="rows">${prices.map(priceRow).join('')}</div></div>` : ''}
    </div>`;
  };

  const stockItemForm = (it) => {
    const edit = !!it;
    const v = it || {};
    return `<form id="stockItemForm" autocomplete="off" data-id="${edit ? U.esc(it.id) : ''}">
      <div class="field">
        <label for="si-name">اسم الصنف</label>
        <input class="input" id="si-name" name="name" placeholder="مثال: كرتونة شاي" value="${U.esc(v.name || '')}">
      </div>
      <div class="field-row">
        <div class="field" style="margin-top:0">
          <label for="si-code">كود الصنف</label>
          <input class="input" id="si-code" name="code" placeholder="${U.esc(Stock.newCode())}" value="${U.esc(v.code || '')}">
        </div>
        <div class="field" style="margin-top:0">
          <label for="si-unit">الوحدة</label>
          <input class="input" id="si-unit" name="unit" list="stockUnitList" placeholder="قطعة" value="${U.esc(v.unit || '')}">
          <datalist id="stockUnitList">${Stock.UNITS.map((u) => `<option value="${U.esc(u)}"></option>`).join('')}</datalist>
        </div>
      </div>
      <div class="field">
        <label for="si-barcode">الباركود <span style="font-weight:400;color:var(--ink-3)">(اختياري)</span></label>
        <div style="display:flex;gap:8px">
          <input class="input" id="si-barcode" name="barcode" inputmode="numeric" placeholder="امسحه أو اكتبه" value="${U.esc(v.barcode || '')}" style="flex:1">
          <button class="btn btn-sm" type="button" data-act="scanBarcode">${icon.scan} امسح</button>
        </div>
      </div>
      <div class="field-row">
        ${edit ? '' : `<div class="field" style="margin-top:0">
          <label for="si-qty">الكمية اللي عندك</label>
          <input class="input num" id="si-qty" name="qty" type="number" inputmode="decimal" step="1" min="0" placeholder="0">
        </div>`}
        <div class="field" style="margin-top:0">
          <label for="si-min">ينبهك عند</label>
          <input class="input num" id="si-min" name="minQty" type="number" inputmode="decimal" step="1" min="0" placeholder="اختياري" value="${U.plainNum(v.minQty)}">
          <span class="tiny">صفر معناها إن التطبيق مش هينبهك لما الصنف يقل</span>
        </div>
      </div>
      <div class="field-row">
        <div class="field" style="margin-top:0">
          <label for="si-cost">سعر الشراء</label>
          <input class="input num" id="si-cost" name="cost" type="number" inputmode="decimal" step="0.01" min="0" placeholder="0" value="${U.plainNum(v.cost)}">
        </div>
        <div class="field" style="margin-top:0">
          <label for="si-price">سعر البيع</label>
          <input class="input num" id="si-price" name="price" type="number" inputmode="decimal" step="0.01" min="0" placeholder="0" value="${U.plainNum(v.price)}">
        </div>
      </div>
      ${edit ? `<div class="field">
        <label for="si-reason">سبب تغيير السعر <span style="font-weight:400;color:var(--ink-3)">(اختياري)</span></label>
        <input class="input" id="si-reason" name="reason" placeholder="مثال: غلاوة من المورد">
      </div>
      <p class="hint" style="margin-top:0">الكمية مش بتتعدل من هنا. لو العدد اتغير، سجّل حركة أو جرد.</p>` : ''}
      <div class="field">
        <label for="si-note">ملاحظات <span style="font-weight:400;color:var(--ink-3)">(اختياري)</span></label>
        <input class="input" id="si-note" name="note" placeholder="مثال: من تاجر الجملة" value="${U.esc(v.note || '')}">
      </div>
      <div class="formfoot">
        <button class="btn btn-primary" type="submit">${edit ? 'حفظ التعديل' : 'ضيف الصنف'}</button>
        <button class="btn btn-ghost" type="button" data-act="closeSheet">إلغاء</button>
      </div>
    </form>`;
  };

  /* one form for the movements: what came in, what went out, what the count says */
  const stockMoveForm = (it, kind) => {
    const titles = { in: 'داخل للمخزن', out: 'خارج من المخزن', count: 'جرد', reserve: 'حجز', release: 'تحرير حجز' };
    const others = Stock.BUCKETS.filter((k) => k !== 'available').reduce((n, k) => n + (Number(it[k]) || 0), 0);
    const qtyLabel = kind === 'count' ? 'العدد الفعلي اللي عدّيته'
      : kind === 'in' ? 'الكمية اللي دخلت'
        : kind === 'out' ? 'الكمية اللي خرجت'
          : kind === 'reserve' ? 'الكمية اللي بتحجزها' : 'الكمية اللي بتفكها';
    return `<form id="stockMoveForm" autocomplete="off">
      <input type="hidden" name="itemId" value="${U.esc(it.id)}">
      <input type="hidden" name="kind" value="${kind}">
      <p class="hint" style="margin-top:0">${U.esc(it.name)} · متاح للبيع <b>${U.moneyNum(it.available)}</b> ${U.esc(it.unit || '')}${kind === 'release' ? ' · محجوز ' + U.moneyNum(it.reserved) : ''}</p>
      <div class="field">
        <label for="sm-qty">${qtyLabel}</label>
        <input class="input num" id="sm-qty" name="qty" type="number" inputmode="decimal" step="1" min="0" placeholder="0">
        ${kind === 'count' ? `<p class="hint" style="margin-top:6px">اكتب كل اللي قدامك في المكان: المحجوز والتالف واللي مع المندوب داخلين في العدد. المتاح للبيع بيتحسب لوحده.</p>` : ''}
      </div>
      ${kind === 'count' && others > 0 ? `<label class="checkline" style="display:flex;gap:8px;align-items:flex-start;margin-top:10px">
        <input type="checkbox" name="confirmOthers" value="1">
        <span class="tiny">عندك ${U.moneyNum(others)} ${U.esc(it.unit || '')} بره المتاح (محجوز أو بانتظار فحص أو تالف أو مع المندوب)، وأنا بعدّهم جوه العدد ده.</span>
      </label>` : ''}
      ${kind === 'in' ? `<div class="field">
        <label for="sm-price">سعر الشراء للوحدة</label>
        <input class="input num" id="sm-price" name="unitPrice" type="number" inputmode="decimal" step="0.01" min="0" value="${U.plainNum(it.cost)}" placeholder="0">
      </div>` : ''}
      ${kind === 'out' ? `<div class="field">
        <label for="sm-price">سعر البيع للوحدة</label>
        <input class="input num" id="sm-price" name="unitPrice" type="number" inputmode="decimal" step="0.01" min="0" value="${U.plainNum(it.price)}" placeholder="0">
      </div>` : ''}
      ${kind === 'in' || kind === 'out' ? `<div class="field">
        <label for="sm-party">${kind === 'in' ? 'المورد' : 'العميل'} <span style="font-weight:400;color:var(--ink-3)">(اختياري)</span></label>
        <input class="input" id="sm-party" name="party" list="stockPartyList" placeholder="${kind === 'in' ? 'المورد' : 'العميل'}">
        <datalist id="stockPartyList">${Company.state.customers.map((c) => `<option value="${U.esc(c.name)}"></option>`).join('')}</datalist>
      </div>
      <button class="details-toggle" type="button" data-act="toggleDetails" aria-expanded="false">تفاصيل إضافية (رقم الفاتورة، التاريخ، ملاحظات)</button>
      <div class="details-body" id="detailsBody" hidden>
        <div class="field">
          <label for="sm-invoice">رقم الفاتورة <span style="font-weight:400;color:var(--ink-3)">(اختياري)</span></label>
          <input class="input" id="sm-invoice" name="invoice" placeholder="مثال: 1024">
        </div>
        <div class="field">
          <label for="sm-date">التاريخ</label>
          <input class="input num" id="sm-date" name="date" type="date" value="${U.todayISO()}">
        </div>
        <div class="field">
          <label for="sm-note">ملاحظات <span style="font-weight:400;color:var(--ink-3)">(اختياري)</span></label>
          <input class="input" id="sm-note" name="note" placeholder="">
        </div>
      </div>` : `<div class="field">
        <label for="sm-date">التاريخ</label>
        <input class="input num" id="sm-date" name="date" type="date" value="${U.todayISO()}">
      </div>
      <div class="field">
        <label for="sm-note">ملاحظات <span style="font-weight:400;color:var(--ink-3)">(اختياري)</span></label>
        <input class="input" id="sm-note" name="note" placeholder="">
      </div>`}
      <div class="formfoot">
        <button class="btn btn-primary" type="submit">${titles[kind]}</button>
        <button class="btn btn-ghost" type="button" data-act="closeSheet">إلغاء</button>
      </div>
    </form>`;
  };

  /* المرتجع: من عميل (بيرجع للمخزن بمراحله) أو لمورد (بيخرج ومش بيرجع) */
  const stockReturnForm = (it) => {
    const left = Stock.returnableQty(it.id);
    const sold = Stock.soldQty(it.id);
    return `<form id="stockReturnForm" autocomplete="off">
      <input type="hidden" name="itemId" value="${U.esc(it.id)}">
      <p class="hint" style="margin-top:0">${U.esc(it.name)} · اتباع ${U.moneyNum(sold)} · باقي يقدر يرجع ${U.moneyNum(left)}</p>
      <div class="field">
        <label for="sr-type">المرتجع من مين</label>
        <select class="input" id="sr-type" name="returnType">
          <option value="customer">من عميل (البضاعة بترجع)</option>
          <option value="supplier">لمورد (البضاعة بتخرج)</option>
        </select>
      </div>
      <div class="field">
        <label for="sr-qty">الكمية</label>
        <input class="input num" id="sr-qty" name="qty" type="number" inputmode="decimal" step="1" min="0" placeholder="0" value="">
        <span class="tiny">أقصى كمية تقدر ترجعها ${U.plainNum(left)}</span>
      </div>
      <div class="field">
        <label for="sr-stage">البضاعة فين دلوقتي</label>
        <select class="input" id="sr-stage" name="stage">
          <option value="closed_ok">رجعت سليمة، تتحسب في المتاح</option>
          <option value="closed_bad">رجعت تالفة، مش تتحسب في المتاح</option>
          <option value="open">لسه في الطريق</option>
        </select>
      </div>
      <div class="field">
        <label for="sr-party">العميل أو المورد <span style="font-weight:400;color:var(--ink-3)">(اختياري)</span></label>
        <input class="input" id="sr-party" name="party" list="stockPartyList" placeholder="الاسم">
        <datalist id="stockPartyList">${Company.state.customers.map((c) => `<option value="${U.esc(c.name)}"></option>`).join('')}</datalist>
      </div>
      <div class="field">
        <label for="sr-reason">السبب <span style="font-weight:400;color:var(--ink-3)">(اختياري)</span></label>
        <input class="input" id="sr-reason" name="reason" placeholder="مثال: مقاس غلط">
      </div>
      <div class="field">
        <label for="sr-invoice">رقم الفاتورة <span style="font-weight:400;color:var(--ink-3)">(اختياري)</span></label>
        <input class="input" id="sr-invoice" name="invoice" placeholder="">
      </div>
      <div class="field">
        <label for="sr-date">التاريخ</label>
        <input class="input num" id="sr-date" name="date" type="date" value="${U.todayISO()}">
      </div>
      <div class="formfoot">
        <button class="btn btn-primary" type="submit">سجّل المرتجع</button>
        <button class="btn btn-ghost" type="button" data-act="closeSheet">إلغاء</button>
      </div>
    </form>`;
  };

  /* the four templates: he downloads one, fills it, and brings it back */
  const TEMPLATE_NOTE = {
    count: 'كل الأصناف في الملف، اكتب العدد اللي عدّيته في عمود الكمية.',
    in: 'المورد ورقم فاتورة الشراء وسعر الشراء.',
    out: 'العميل ورقم الفاتورة وسعر البيع.',
    return: 'النوع، والسبب، والعميل أو المورد، وهل رجعت ولا تالفة.'
  };
  /* the + inside المخزن: a stock movement starts with the item, never with money */
  const STORE_CATS = ['بضاعة', 'تغليف', 'شحن', 'إيجار', 'كهرباء', 'مرتبات', 'صيانة', 'تالف', 'أدوات'];
  /* شيت المخزن: الصنف ثابت فوق، وزرارين داخل/خارج. مفيش حاجة من المحفظة هنا إلا بطلبه */
  const stockMoveStart = (S, pickId) => {
    const list = Stock.state.items.slice().sort((a, b) => String(a.name).localeCompare(String(b.name), 'ar'));
    if (!list.length) {
      return `<div class="section"><div class="card" style="padding:18px 17px">
        <h2 style="font-size:16px;font-weight:600">ضيف صنف الأول</h2>
        <p class="tiny" style="margin-top:6px">مفيش أصناف لسه. سجّل الصنف مرة واحدة، وبعدها تسجّل اللي دخل واللي خرج.</p>
        <div style="margin-top:12px"><button class="btn btn-primary btn-block" type="button" data-act="newStockItem">${icon.plus} صنف جديد</button></div>
      </div></div>`;
    }
    const cur = pickId && list.some((x) => x.id === pickId) ? pickId : list[0].id;
    return `<form id="stockAddForm" autocomplete="off">
      <input type="hidden" name="kind" value="in">
      <div class="saybox">
        <label class="say-label" for="stockSay">اكتبها بكلامك</label>
        <div class="say-line">
          <input class="input" id="stockSay" type="text" placeholder="دخل 500 قمح" autocomplete="off">
          <button class="btn btn-primary btn-sm" type="button" data-act="stockSayParse">افهمها</button>
        </div>
        <p class="hint">«دخل 500 قمح» حركة داخلة، و«طلع 200 سكر» حركة خارجة. بتتملا الخانات بس، ومفيش حاجة بتتسجل غير لما تدوس داخل أو خارج.</p>
      </div>
      <p class="sayline" id="stockSayLine" hidden></p>
      <div class="field">
        <label for="sa-item">الصنف</label>
        <select class="input" id="sa-item" name="itemId">${list.map((x) => `<option value="${U.esc(x.id)}" data-cost="${U.plainNum(x.cost)}" data-price="${U.plainNum(x.price)}"${x.id === cur ? ' selected' : ''}>${U.esc(x.name)} · متاح ${U.moneyNum(x.available)}</option>`).join('')}</select>
      </div>
      <div class="field-row">
        <div class="field" style="margin-top:0"><label for="sm-qty">الكمية</label>
          <input class="input num" id="sm-qty" name="qty" type="number" inputmode="decimal" step="1" min="0" placeholder="0"></div>
        <div class="field" style="margin-top:0"><label for="sm-price">السعر للوحدة</label>
          <input class="input num" id="sm-price" name="unitPrice" type="number" inputmode="decimal" step="0.01" min="0" placeholder="سعر الصنف"></div>
      </div>
      <div class="field"><label for="sm-party">المورد أو العميل <span style="font-weight:400;color:var(--ink-3)">(اختياري)</span></label>
        <input class="input" id="sm-party" name="party" list="stockPartyList" placeholder="">
        <datalist id="stockPartyList">${Company.state.customers.map((c) => `<option value="${U.esc(c.name)}"></option>`).join('')}</datalist></div>
      <button class="details-toggle" type="button" data-act="toggleDetails" aria-expanded="false">تفاصيل إضافية (رقم الفاتورة، التاريخ، ملاحظات)</button>
      <div class="details-body" id="detailsBody" hidden>
        <div class="field"><label for="sm-invoice">رقم الفاتورة</label><input class="input" id="sm-invoice" name="invoice" placeholder="مثال: 1024"></div>
        <div class="field"><label for="sm-date">التاريخ</label><input class="input num" id="sm-date" name="date" type="date" value="${U.todayISO()}"></div>
        <div class="field"><label for="sm-note">ملاحظات</label><input class="input" id="sm-note" name="note" placeholder=""></div>
      </div>
      ${Profile.has('daily') ? `<div class="field"><label for="sa-pay">الدفع</label>
        <select class="input" id="sa-pay" name="pay"><option value="">اختار</option><option value="cash">نقدي</option><option value="credit">آجل</option></select></div>` : ''}
      ${Profile.has('daily') ? `<label class="checkline" style="display:flex;gap:8px;align-items:flex-start;margin-top:10px">
        <input type="checkbox" id="sa-wallet" name="wallet" value="1" disabled>
        <span class="tiny">سجّل الفلوس كمان في مصاريف وإيراد الشهر <span id="sa-wallet-note">(مقفول: بيفتح لوحده في البيع النقدي)</span></span>
      </label>
      <div class="field" id="sa-catbox"><label for="sa-cat">فئة المخزن</label>
        <select class="input" id="sa-cat" name="storeCat" disabled>${STORE_CATS.map((c) => `<option value="${U.esc(c)}">${U.esc(c)}</option>`).join('')}</select></div>` : ''}
      <div class="formfoot">
        <button class="btn btn-primary" type="button" data-act="stockAddGo" data-kind="in">داخل المخزن</button>
        <button class="btn" type="button" data-act="stockAddGo" data-kind="out">خارج من المخزن</button>
      </div>
    </form>`;
  };

  /* the + inside شركة: a customer or a payment, never a wallet movement */
  const companyAdd = (S) => {
    const cs = Company.state.customers || [];
    return `<div class="section">
      <p class="hint">ده قسم الشركة، مش محفظتك. العميل اللي عليه فلوس للشركة.</p>
      <button class="btn btn-primary btn-block" type="button" data-act="newCompanyCustomer" style="margin:12px 0">${icon.plus} عميل جديد</button>
      ${cs.length ? `<div class="section-head"><h2>تسجيل دفعة</h2><span class="tiny">اختار العميل</span></div>
      <div class="card" style="padding:6px 16px"><div class="rows">${cs.map((c) => `<button class="row" type="button" data-act="openCustomer" data-id="${U.esc(c.id)}">
        <span class="row-body"><span class="row-title">${U.esc(c.name)}</span><span class="row-sub">${U.esc(c.code || '')}</span></span>
      </button>`).join('')}</div></div>` : '<p class="hint">لسه مفيش عملاء. ابدأ بعميل جديد.</p>'}
    </div>`;
  };

  const stockSheets = () => `<div class="section">
    <p class="hint" style="margin-top:0">نزّل القالب، املا فيه في Excel، وارجع استورده. الأعمدة هي هي في الأربع قوالب وفي التصدير، والاستيراد بيقراها بالاسم مش بالترتيب.</p>
    <div class="card" style="padding:6px 16px"><div class="rows">
      ${['count', 'in', 'out', 'return'].map((k) => `<div class="row" style="align-items:flex-start">
        <span class="row-body"><span class="row-title">${Stock.KIND_LABEL[k]}</span><span class="row-sub" style="white-space:normal;overflow:visible;text-overflow:clip;line-height:1.7">${TEMPLATE_NOTE[k]}</span></span>
        <span style="display:flex;flex-direction:column;gap:6px">
          <button class="btn btn-sm" type="button" data-act="stockTemplate" data-kind="${k}">${icon.down} القالب</button>
          <button class="btn btn-sm" type="button" data-act="stockImport" data-kind="${k}">${icon.up} استيراد</button>
        </span>
      </div>`).join('')}
    </div></div>
    <p class="hint" style="margin-top:12px">لو صف فيه مشكلة، الاستيراد بيقولك رقم السطر والسبب، ومش بيسجل ولا صف. زي النسخة الاحتياطية بالظبط.</p>
  </div>`;

  /* what came back from an import: either it all went in, or the lines that stopped it */
  const stockImportResult = (res) => {
    if (!res) return `<p class="hint">مفيش حاجة اتقرت.</p>`;
    if (res.ok) {
      return `<div class="section">
        <div class="card" style="padding:16px">
          <h2 style="font-size:16px;font-weight:600">اتسجل ${U.moneyNum(res.applied)} صف</h2>
          <p class="tiny" style="margin-top:6px">${res.kind ? Stock.KIND_LABEL[res.kind] + ' · ' : ''}${res.created ? res.created + ' صنف جديد اتضاف' : 'كله على أصناف موجودة'}</p>
          ${res.note ? `<p class="hint" style="margin-top:8px">${U.esc(res.note)}</p>` : ''}
        </div>
        <p class="hint" style="margin-top:12px">الحركات اتسجلت في المخزن، والكميات اتظبطت على اللي في الملف.</p>
      </div>`;
    }
    const lines = (res.errors || []).slice(0, 40);
    return `<div class="section">
      <div class="card" style="padding:16px">
        <h2 style="font-size:16px;font-weight:600;color:#a4341f">مفيش حاجة اتسجلت</h2>
        <p class="tiny" style="margin-top:6px">${U.esc(res.fatal || 'في صفوف مش مظبوطة، صحّحها واستورد تاني.')}</p>
        ${res.note ? `<p class="hint" style="margin-top:8px">${U.esc(res.note)}</p>` : ''}
      </div>
      ${lines.length ? `<div class="card" style="padding:6px 16px;margin-top:12px"><div class="rows">
        ${lines.map((e) => `<div class="row"><span class="row-body"><span class="row-title">سطر ${U.moneyNum(e.line)}</span><span class="row-sub">${U.esc(e.why)}</span></span></div>`).join('')}
      </div></div>` : ''}
      ${(res.errors || []).length > lines.length ? `<p class="hint">وفيه ${U.moneyNum(res.errors.length - lines.length)} سطر كمان فيهم نفس المشاكل.</p>` : ''}
    </div>`;
  };

  /* the sections that do not fit in the bottom bar */
  const TAB_LABEL = { home: 'الرئيسية', archive: 'فواتيري', friends: 'أصدقائي', plans: 'الأقساط', company: 'شركة', store: 'مخزن', settings: 'الإعدادات' };
  const moreSheet = (S) => {
    const rest = Profile.bar(S.tab).more;
    return `<div class="section">
      <p class="hint" style="margin-top:0">هنا الأقسام اللي مش على الشريط تحت. اضغط على أي قسم يفتح، وهتلاقيه بعد كده على الشريط طول ما انت جواه.</p>
      <div class="card" style="padding:6px 16px;margin-top:12px"><div class="rows">${rest.map((t) => `<button class="row" type="button" data-tab="${t}">
        <span class="row-body"><span class="row-title">${U.esc((SECTIONS[t] || {}).name || TAB_LABEL[t] || t)}</span><span class="row-sub">افتح القسم</span></span>
      </button>`).join('')}</div></div>
    </div>`;
  };

  /* ---------------- أصدقائي: their money, never his ---------------- */
  const friends = (S) => {
    if (S.friend) return friendWallet(S, S.friend);
    const list = Friends.list;
    let html = `<div class="notice notice-info"><div>اللي هنا فلوس حد تاني، مش فلوسك. مش بتتحسب في مصاريفك ولا في أقساطك.</div></div>`;
    if (!list.length) {
      return html + `<div class="section"><div class="card" style="padding:18px 17px">
        <h2 style="font-size:16px;font-weight:600">لسه مفيش حد بعتلك مصاريفه</h2>
        <p class="tiny" style="margin-top:6px">لما حد يبعتلك ملف مصاريفه من Ingobia وتفتحه، بيظهر هنا للعرض بس. مفيش حاجة بتوصلك لوحدها.</p>
        <button class="btn btn-primary btn-block" type="button" data-act="openFriendFile" style="margin-top:12px">${icon.folder || ''} افتح ملف صديق</button>
        <button class="btn btn-quiet btn-block" type="button" data-act="openShare" style="margin-top:8px">${icon.share} ابعت مصاريفك لحد</button>
        ${hintBox('friendFile')}
      </div></div>`;
    }
    html += `<div class="section" style="margin-top:12px">
      <button class="btn btn-quiet btn-block" type="button" data-act="openFriendFile">${icon.folder || ''} افتح ملف صديق تاني</button>
      ${hintBox('friendFile')}
    </div>
    <div class="section"><div class="section-head"><h2>محافظ الأصدقاء</h2><span class="tiny">${list.length}</span></div>
      <div class="friendlist">${list.map((f) => {
        const m = Friends.summary(f);
        return `<button class="friendcard" type="button" data-act="openFriend" data-id="${esc(f.id)}">
          <span class="friend-avatar">${esc((f.from || '؟').slice(0, 1))}</span>
          <span class="friend-main">
            <span class="friend-name">${esc(Friends.walletName(f))}</span>
            <span class="friend-meta">${m.count} سجل${m.files ? ' · ' + m.files + ' ملف' : ''} · قراءة بس</span>
          </span>
          <span class="friend-amount num" dir="ltr">${moneyNum(m.out)}</span>
        </button>`;
      }).join('')}</div></div>`;
    return html;
  };

  /* one friend's wallet, opened like the app inside the app: browse only */
  const friendWallet = (S, id) => {
    const f = Friends.byId(id);
    if (!f) return friends(S);
    const m = Friends.summary(f);
    const list = (f.entries || []).slice().sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
    const months = Array.from(new Set(list.map((e) => String(e.date || '').slice(0, 7)))).filter(Boolean).sort().reverse();
    const key = S.friendMonth || (months[0] || 'all');
    const shown = key === 'all' ? list : list.filter((e) => String(e.date || '').startsWith(key));
    /* المصاريف مصاريف بس، والدخل دخل بس، والنقل لوحده — مش بيتحسب في الاتنين */
    const out = shown.filter((e) => Reports.kindOf(e) === 'expense').reduce((s2, e) => s2 + (Number(e.amount) || 0), 0);
    const income = shown.filter((e) => Reports.kindOf(e) === 'income').reduce((s2, e) => s2 + (Number(e.amount) || 0), 0);
    const moved = shown.filter((e) => Reports.kindOf(e) === 'transfer').reduce((s2, e) => s2 + (Number(e.amount) || 0), 0);
    return `<div class="friendbar">
        <button class="btn btn-sm" type="button" data-act="backFriends">كل الأصدقاء</button>
        <span class="friendbadge">قراءة بس</span>
      </div>
      <section class="summary friend">
        <p class="eyebrow">${esc(Friends.walletName(f))}</p>
        <div class="summary-net"><span>الفرق · ${key === 'all' ? 'كل الشهور' : esc(Reports.label(key))}</span><b class="num" dir="ltr">${moneyNum(income - out)} <small>ج.م</small></b></div>
        <div class="summary-grid">
          <div class="sum-cell"><span>المصاريف</span><b class="num mv-out" dir="ltr">${moneyNum(out)}</b></div>
          <div class="sum-cell"><span>الدخل</span><b class="num mv-in" dir="ltr">${moneyNum(income)}</b></div>
        </div>
        ${moved > 0 ? `<p class="tiny" style="margin-top:8px">فيه ${U.money(moved)} نقل بين محافظه، مش محسوب في المصاريف ولا في الدخل.</p>` : ''}
      </section>
      <div class="section" style="margin-top:12px">
        <div class="chips" style="flex-wrap:wrap">
          <button class="chip${key === 'all' ? ' on' : ''}" type="button" data-act="friendMonth" data-id="all">كل الشهور</button>
          ${months.map((mk) => `<button class="chip${key === mk ? ' on' : ''}" type="button" data-act="friendMonth" data-id="${esc(mk)}">${esc(Reports.label(mk))}</button>`).join('')}
        </div>
      </div>
      <div class="section">
        <div class="card" style="padding:4px 16px"><div class="rows">
          ${shown.length ? shown.map((e) => `<div class="row"><span class="row-main">
              <span class="row-title">${esc(e.title || 'حركة')}</span>
              <span class="row-sub">${esc(U.fmtDate(e.date))} · ${esc(Categories.kindLabel(Reports.kindOf(e)))}</span>
            </span><span class="row-amount num" dir="ltr">${moneyNum(e.amount)}</span></div>`).join('')
            : '<div class="row"><span class="row-main"><span class="row-title">مفيش حركات في الشهر ده</span></span></div>'}
        </div></div>
      </div>
      ${(f.files || []).length ? `<div class="section"><div class="section-head"><h2>ملفات بعتها</h2><span class="tiny">${f.files.length}</span></div>
        <div class="card" style="padding:6px 16px"><div class="rows">${f.files.map((x) => `<div class="row"><span class="row-main"><span class="row-title">${esc(x.name)}</span><span class="row-sub">${esc(x.kind === 'folder' ? 'فولدر' : 'ملف')}</span></span></div>`).join('')}</div></div></div>` : ''}
      <p class="hint" style="text-align:center;margin-top:14px">محفظة صديق: للعرض بس. مفيش تعديل ولا مسح، ومش داخلة في حساباتك.</p>`;
  };

  /* ---------------- المهام ---------------- */
  const taskRow = (t) => {
    const late = Tasks.late(t);
    const sub = Tasks.whenLabel(t) + (t.notes ? ' · ' + t.notes : '');
    return `<div class="row" style="cursor:default">
      <button class="taskcheck${t.done ? ' on' : ''}" type="button" data-act="taskDone" data-id="${esc(t.id)}" aria-label="${t.done ? 'رجّعها' : 'خلصتها'}">${t.done ? '✓' : ''}</button>
      <button class="row-body" type="button" data-act="openTask" data-id="${esc(t.id)}" style="background:none;border:0;padding:0;text-align:start;cursor:pointer;font:inherit;color:inherit">
        <span class="row-title">${esc(t.title)}</span>
        <span class="row-sub">${esc(sub)}${late ? ' · <b style="color:var(--red)">فات ميعادها</b>' : ''}</span>
      </button>
      <span class="row-end tiny">${esc(Tasks.soundLabel(t))}</span>
    </div>`;
  };

  const tasks = (S) => {
    const open = Tasks.open();
    const now = Date.now();
    const today = todayISO();
    const tm = U.addDays(today, 1);
    const lateL = open.filter((t) => Tasks.late(t, now));
    const todayL = open.filter((t) => !Tasks.late(t, now) && Tasks.dateOf(t) === today);
    const tmwL = open.filter((t) => Tasks.dateOf(t) === tm);
    const laterL = open.filter((t) => { const d = Tasks.dateOf(t); return d !== today && d !== tm && !Tasks.late(t, now); });
    const doneL = Tasks.doneList().slice(0, 10);
    const block = (title, list) => `<div class="section">
      <div class="section-head"><h2>${esc(title)}</h2><span class="tiny">${list.length}</span></div>
      <div class="card" style="padding:4px 14px"><div class="rows">${list.map(taskRow).join('')}</div></div>
    </div>`;
    const empty = !open.length && !doneL.length;
    return `<div class="section">
      ${Native ? '' : `<div class="notice notice-info" style="margin-bottom:12px"><div>التنبيه بالصوت بيشتغل في نسخة الأندرويد. هنا في المتصفح المهمة بتتحفظ، بس مفيش نغمة والتطبيق مقفول.</div></div>`}
      <button class="btn btn-primary btn-block" type="button" data-act="newTask">${icon.plus} مهمة جديدة</button>
      ${empty ? emptyBlock('مفيش مهام لسه', 'اكتب مهمة ووقتها، والتليفون ينبهك بنغمة في معادها.', `<button class="btn btn-quiet" type="button" data-act="newTask">ضيف أول مهمة</button>`) : ''}
    </div>
    ${lateL.length ? block('فات ميعادها', lateL) : ''}
    ${todayL.length ? block('النهاردة', todayL) : ''}
    ${tmwL.length ? block('بكرة', tmwL) : ''}
    ${laterL.length ? block('بعد كده', laterL) : ''}
    ${doneL.length ? block('خلصت', doneL) : ''}
    ${Trash.count() ? `<div class="section"><button class="btn btn-quiet btn-block" type="button" data-act="openTrash">${icon.trash} سلة المهملات (${Trash.count()})</button></div>` : ''}`;
  };

  const taskForm = (S, t) => {
    const cur = t || {};
    const d = Tasks.dateOf(cur) || todayISO();
    const tm = Tasks.timeOf(cur) || '09:00';
    return `<form id="taskForm" class="newentry" autocomplete="off">
      ${t ? `<input type="hidden" name="id" value="${esc(t.id)}">` : ''}
      ${t ? '' : `<div class="saybox">
        <label class="say-label" for="taskSay">اكتبها بكلامك</label>
        <div class="say-line">
          <input class="input" id="taskSay" type="text" placeholder="اشتري خبز بكرة 9 الصبح" autocomplete="off">
          <button class="btn btn-primary btn-sm" type="button" data-act="taskSayParse">افهمها</button>
        </div>
        <p class="hint">المهمة ووقتها في جملة واحدة: «بكرة 9 الصبح»، «السبت 5 العصر».</p>
      </div>
      <p class="sayline" id="taskSayLine" hidden></p>`}
      <div class="field">
        <label for="t-title">المهمة</label>
        <input class="input" id="t-title" name="title" value="${esc(cur.title || '')}" placeholder="مثال: اشتري خبز">
      </div>
      <div class="field-row">
        <div class="field" style="margin-top:0"><label for="t-date">اليوم</label>
          <input class="input num" id="t-date" name="date" type="date" value="${esc(d)}"></div>
        <div class="field" style="margin-top:0"><label for="t-time">الساعة</label>
          <input class="input num" id="t-time" name="time" type="time" value="${esc(tm)}"></div>
      </div>
      <div class="field">
        <label for="t-notes">ملاحظات <span style="font-weight:400;color:var(--ink-3)">(اختياري)</span></label>
        <input class="input" id="t-notes" name="notes" value="${esc(cur.notes || '')}">
      </div>
      ${Native ? `<div class="field">
        <label>نغمة التنبيه</label>
        <div class="chips" style="flex-wrap:wrap">
          <button class="chip${cur.sound ? '' : ' on'}" type="button" data-act="taskSound" data-id="">نغمة التليفون</button>
          <button class="chip${cur.sound ? ' on' : ''}" type="button" data-act="taskSoundPick">${cur.sound ? esc(cur.soundName || 'نغمة مختارة') : 'اختار نغمة من جهازك'}</button>
        </div>
        <input type="hidden" id="t-sound" name="sound" value="${esc(cur.sound || '')}">
        <input type="hidden" id="t-soundname" name="soundName" value="${esc(cur.soundName || '')}">
        <button class="btn btn-sm btn-quiet" type="button" data-act="taskSoundTest" style="margin-top:8px">${icon.bell} جرّب النغمة</button>
        <p class="hint">التنبيه بيشتغل والتطبيق مقفول، بشرط الإشعارات والمنبهات بالدقيقة مفتوحة، والتطبيق مش متقيّد بتوفير البطارية.</p>
      </div>` : ''}
      <div class="formfoot">
        <button class="btn btn-primary" type="submit">${t ? 'احفظ' : 'ضيف المهمة'}</button>
        <button class="btn btn-ghost" type="button" data-act="closeSheet">إلغاء</button>
      </div>
      ${t ? `<button class="btn btn-sm btn-danger btn-block" type="button" data-act="delTask" data-id="${esc(t.id)}" style="margin-top:10px">${icon.trash} امسح المهمة</button>` : ''}
    </form>`;
  };

  /* ---------------- سلة المهملات ---------------- */
  const trashSheet = () => {
    const rows = Trash.alive();
    return `<div class="section">
      <p class="hint" style="margin-top:0">أي حاجة بتمسحها بتقعد هنا 3 أيام بالظبط، وتقدر ترجّعها في أي وقت قبل كده. بعد الـ3 أيام بتتمسح من على التليفون خلاص.</p>
      ${rows.length ? `<div class="card" style="padding:4px 14px"><div class="rows">${rows.map((r) => {
        const left = Trash.daysLeft(r);
        const when = left >= 1 ? `فاضل ${left} ${left === 1 ? 'يوم' : 'أيام'}` : 'هيتمسح خلال ساعات';
        return `<div class="row" style="cursor:default">
          <span class="row-body">
            <span class="row-title">${esc(r.label || r.kind)}</span>
            <span class="row-sub">${esc(r.kind)} · ${when}${r.extra ? ' · ' + esc(r.extra) : ''}</span>
          </span>
          <span class="row-end"><button class="btn btn-sm" type="button" data-act="trashRestore" data-id="${esc(r.id)}">رجّع</button></span>
        </div>`;
      }).join('')}</div></div>
      <button class="btn btn-sm btn-danger btn-block" type="button" data-act="trashEmpty" style="margin-top:12px">${icon.trash} امسح السلة كلها</button>`
      : emptyBlock('السلة فاضية', 'أي حاجة تمسحها هتلاقيها هنا 3 أيام قبل ما تتمسح خلاص.')}
    </div>`;
  };

  /* ---------------- archive ---------------- */
  /* الفولدر بيقول اللي جواه بنوعه: حركات (دفعات) وفواتير ببنود. الكلمة بتفرق،
     والفلوس بتتحسب من الحركات بس، لأن «فاتورة بس» مش محسوبة في المحفظة */
  const folderCounts = (S, f) => {
    const moves = (S.entries || []).filter((e) => e.folderId === f.id);
    const invs = (S.invoices || []).filter((i) => i.folderId === f.id);
    const word = (n, one, two, few, many) => (n === 1 ? one : n === 2 ? two : (n >= 3 && n <= 10 ? n + ' ' + few : n + ' ' + many));
    const bits = [];
    if (moves.length) bits.push(word(moves.length, 'حركة واحدة', 'حركتين', 'حركات', 'حركة'));
    if (invs.length) bits.push(word(invs.length, 'فاتورة ببنود', 'فاتورتين ببنود', 'فواتير ببنود', 'فاتورة ببنود'));
    const total = moves.reduce((s, e) => s + (Number(e.amount) || 0), 0);
    return { moves: moves.length, invs: invs.length, total, text: bits.join(' · ') || 'فاضي' };
  };

  const folderCard = (S, f) => {
    const list = S.entries.filter((e) => e.folderId === f.id);
    const fc = folderCounts(S, f);
    const budget = Number(f.budget) > 0 ? Number(f.budget) : 0;
    const monthKey = todayISO().slice(0, 7);
    const monthTotal = list.filter((e) => String(e.date || '').startsWith(monthKey)).reduce((s, e) => s + (Number(e.amount) || 0), 0);
    const budgetLine = budget
      ? `<span class="folder-budget ${monthTotal > budget ? 'over' : ''}">${monthTotal > budget ? 'زيادة ' + moneyNum(monthTotal - budget) : 'فاضل ' + moneyNum(budget - monthTotal)} من ${moneyNum(budget)}</span>`
      : '';
    return `<button class="folder-card" type="button" data-act="openFolder" data-id="${esc(f.id)}">
      <span class="folder-icon">${icon.folder}</span>
      <span class="folder-name">${esc(f.name)}</span>
      <span class="folder-meta">${fc.text}${fc.moves ? ' · ' + money(fc.total) : ''}</span>
      ${budgetLine}
    </button>`;
  };

  /* ---------------- month report ---------------- */
  const reportSheet = (S, key) => {
    const rep = Reports.byFolder(S.entries, S.folders, key);
    const isNow = key === Reports.thisKey();
    const rows = rep.rows.map((r) => {
      const budgetNote = r.budget
        ? (r.total > r.budget
            ? `<span class="over">زيادة ${moneyNum(r.total - r.budget)} عن الميزانية</span>`
            : `<span>فاضل من الميزانية ${moneyNum(r.budget - r.total)} من ${moneyNum(r.budget)}</span>`)
        : '';
      return `<div class="rep-row">
        <div class="rep-top">
          <span class="rep-name">${esc(r.name)}</span>
          <span class="rep-amt num">${moneyNum(r.total)} <small>ج.م</small></span>
        </div>
        <div class="rep-bar"><i style="width:${Math.max(2, r.share)}%"></i></div>
        <div class="rep-meta">
          <span>${r.share}٪ من الشهر</span>
          <span>${r.count} ${r.count === 1 ? 'دفعة' : 'دفعات'}</span>
          ${budgetNote}
        </div>
      </div>`;
    }).join('');

    return `<div class="rep-nav">
        <button class="btn btn-sm" type="button" data-act="repPrev">الشهر اللي فات</button>
        <b>${esc(Reports.label(key))}</b>
        <button class="btn btn-sm" type="button" data-act="repNext"${isNow ? ' disabled' : ''}>الشهر اللي جاي</button>
      </div>
      <div class="rep-total num">${moneyNum(rep.total)}<small>ج.م</small></div>
      <p class="rep-line">${esc(Reports.sentence(rep))}</p>
      <p class="hint">اللي تحت ده مجموع الشهر كله. الميزانية اللي جنب أي فولدر ميزانية الفولدر نفسه، مش ميزانية الشهر.</p>
      ${rows}
      <div class="formfoot">
        <button class="btn btn-sm" type="button" data-act="openMoves">كل الحركات</button>
        <button class="btn btn-sm" type="button" data-act="exportCsv">${icon.down} CSV</button>
        <button class="btn btn-ghost" type="button" data-act="closeSheet">اقفل</button>
      </div>`;
  };

  /* ---------------- every movement, one list ---------------- */
  const moveRow = (S, e) => {
    const kind = Reports.kindOf(e);
    const sign = kind === 'expense' ? '−' : kind === 'income' ? '+' : '';
    const cls = kind === 'expense' ? 'mv-out' : kind === 'income' ? 'mv-in' : '';
    const folderName = (fid) => (fid ? ((folderOf(S, fid) || {}).name || '') : '');
    const folder = folderName(e.folderId);
    const transferLine = kind === 'transfer'
      ? `من ${folderName(e.fromFolderId) || 'محفظة'} → ${folderName(e.toFolderId) || 'محفظة'}`
      : folder;
    const sub = [fmtShort(e.date), transferLine].filter(Boolean).join(' · ');
    return `<button class="row" type="button" data-act="openMove" data-id="${esc(e.id)}">
      <span class="row-body">
        <span class="row-title">${esc(e.title || 'بدون اسم')}</span>
        <span class="row-sub">${esc(sub)}</span>
      </span>
      <span class="row-end"><span class="row-amount num ${cls}" dir="ltr">${sign}${moneyNum(e.amount)} ج.م</span></span>
    </button>`;
  };

  const countWord = (n) => (n === 1 ? 'حركة واحدة' : n === 2 ? 'حركتين' : n >= 3 && n <= 10 ? n + ' حركات' : n + ' حركة');

  /* The whole picture: which month, what came out, what came in, then every movement itself. */
  const movesSheet = (S) => {
    const key = S.movesKey || 'all';
    const kind = S.movesKind || 'all';
    const folderId = S.movesFolder || '';
    const mv = Reports.moves(S.entries, S.folders, { key, kind, folderId });
    const monthChips = [`<button class="chip${key === 'all' ? ' on' : ''}" type="button" data-act="movesMonth" data-id="all">كل الشهور</button>`]
      .concat(Reports.months(S.entries).slice(0, 8).map((k) =>
        `<button class="chip${key === k ? ' on' : ''}" type="button" data-act="movesMonth" data-id="${esc(k)}">${esc(Reports.label(k))}</button>`)).join('');
    const kindChips = [`<button class="chip${kind === 'all' ? ' on' : ''}" type="button" data-act="movesKind" data-id="all">الكل</button>`]
      .concat(Categories.KINDS.filter((k) => !k.hidden).map((k) =>
        `<button class="chip${kind === k.id ? ' on' : ''}" type="button" data-act="movesKind" data-id="${k.id}">${esc(k.label)}</button>`)).join('');
    const folderChips = [`<button class="chip${!folderId ? ' on' : ''}" type="button" data-act="movesFolder" data-id="">كل الفولدرات</button>`]
      .concat(S.folders.map((f) =>
        `<button class="chip${folderId === f.id ? ' on' : ''}" type="button" data-act="movesFolder" data-id="${esc(f.id)}">${esc(f.name)}</button>`)).join('');
    const shown = mv.list.slice(0, 300);
    const rows = shown.map((e) => moveRow(S, e)).join('');
    const more = mv.list.length > shown.length ? `<p class="hint">فيه ${mv.list.length - shown.length} حركة أقدم مش ظاهرة هنا. ضيّق الشهر عشان تشوفها.</p>` : '';
    return `<div class="chips">${monthChips}</div>
      <div class="chips">${kindChips}</div>
      <div class="chips">${folderChips}</div>
      <div class="mv-totals">
        <div class="mv-cell"><span>خرج من محفظتك</span><b class="num mv-out" dir="ltr">${moneyNum(mv.out)} <small>ج.م</small></b></div>
        <div class="mv-cell"><span>دخل محفظتك</span><b class="num mv-in" dir="ltr">${moneyNum(mv.income)} <small>ج.م</small></b></div>
        <div class="mv-cell"><span>الفرق · ${key === 'all' ? 'كل الشهور' : esc(Reports.label(key))}</span><b class="num" dir="ltr">${moneyNum(mv.net)} <small>ج.م</small></b></div>
        ${mv.moved > 0 ? `<div class="mv-cell"><span>التحويلات</span><b class="num" dir="ltr">${moneyNum(mv.moved)} <small>ج.م</small></b></div>` : ''}
      </div>
      <p class="hint">${countWord(mv.count)}${key === 'all' ? ' في كل الشهور' : ' في ' + esc(Reports.label(key))}${folderId ? ' في فولدر واحد' : ''}.</p>
      ${rows ? `<div class="rows">${rows}</div>${more}` : '<p class="hint">مفيش حركات بالفلتر ده.</p>'}`;
  };

  /* ---------------- salary cycle history ---------------- */
  const cycleRow = (S, c, current) => {
    const total = Number(c.total) || 0;
    const title = current ? 'الدورة الحالية' : `${esc(fmtShort(c.start))} → ${esc(fmtShort(c.end))}`;
    const sub = current ? `${esc(fmtShort(c.start))} · ${(c.count || 0)} ${(c.count || 0) === 1 ? 'دفعة' : 'دفعات'}` : `${(c.count || 0)} ${(c.count || 0) === 1 ? 'دفعة' : 'دفعات'}`;
    return `<button class="row" type="button" data-act="openCycle" data-id="${esc(c.id || '')}">
      <span class="row-body">
        <span class="row-title">${title}</span>
        <span class="row-sub">${sub}</span>
      </span>
      <span class="row-end"><span class="row-amount num">${money(total)}</span></span>
    </button>`;
  };

  const cyclesSheet = (S) => {
    const sal = Salary.norm(S.salary);
    const cyc = Salary.cycle(sal);
    const run = Salary.remaining(sal, S.entries, cyc.start);
    const current = { id: 'current', start: U.toISO(cyc.start), end: U.todayISO(), total: run.spent, count: run.list.length };
    const past = (S.cycles || []).slice().sort((a, b) => String(b.start).localeCompare(String(a.start)));
    return `<p class="hint" style="margin-top:0">كل دورة راتب بتتحفظ لوحدها، عشان ترجع تشوف شهر معين صرفت فيه إيه.</p>
      <div class="card" style="padding:4px 16px"><div class="rows">${cycleRow(S, current, true)}${past.map((c) => cycleRow(S, c, false)).join('')}</div></div>
      ${past.length ? '' : '<p class="hint">لسه مفيش دورات قديمة. أول مرة تصفّر، الدورة الحالية هتتحفظ هنا.</p>'}`;
  };

  const cycleDetail = (S, c) => {
    const current = c.id === 'current';
    const start = c.start;
    const end = current ? U.todayISO() : c.end;
    const mvc = Reports.moves(S.entries, S.folders, { from: start, to: end });
    const list = mvc.list.filter((e) => Reports.kindOf(e) === 'expense');
    const total = mvc.out;
    const map = new Map();
    list.forEach((e) => {
      const k = e.folderId || '';
      const cur = map.get(k) || { folderId: e.folderId || null, total: 0, count: 0 };
      cur.total += Number(e.amount) || 0;
      cur.count += 1;
      map.set(k, cur);
    });
    const rows = Array.from(map.values()).sort((a, b) => b.total - a.total).map((r) => `<div class="fact"><span class="k">${esc(Reports.folderName(S.folders, r.folderId))}</span><span class="v num">${money(r.total)}</span></div>`).join('');
    return `<div class="rep-total num">${moneyNum(total)}<small>ج.م</small></div>
      <p class="rep-line">من ${esc(fmtDate(start))}${current ? ' لحد النهاردة' : ' لحد ' + esc(fmtDate(end))}، على ${list.length} ${list.length === 1 ? 'دفعة' : 'دفعات'}. الدخل في نفس الفترة ${moneyNum(mvc.income)} ج.م، فالفرق ${moneyNum(mvc.net)} ج.م.</p>
      <div class="factlist">${rows || '<p class="hint">مفيش دفعات في الدورة دي.</p>'}</div>
      <div class="formfoot"><button class="btn btn-ghost" type="button" data-act="openCycles">رجوع</button></div>`;
  };

  const budgetForm = (S, f) => `<p class="hint" style="margin-top:0">حدّد مبلغ شهري للفولدر. Ingobia هيوريك صرفت منه كام وفاضل كام، ويحذرك لو زوّدت.</p>
    <form id="budgetForm">
      <div class="field"><label for="f-budget">ميزانية «${esc(f.name)}» في الشهر (ج.م)</label>
        <input class="input num" id="f-budget" name="budget" inputmode="decimal" value="${Number(f.budget) > 0 ? Number(f.budget) : ''}" placeholder="مثال: 800">
        ${hintBox('folderBudget')}</div>
      <div class="formfoot">
        <button class="btn btn-primary" type="submit">احفظ الميزانية</button>
        ${Number(f.budget) > 0 ? '<button class="btn btn-ghost" type="button" data-act="clearBudget">شيل الميزانية</button>' : ''}
        <button class="btn btn-ghost" type="button" data-act="closeSheet">إلغاء</button>
      </div>
    </form>`;

  /* الأرشيف بيرسم أول PAGE_SIZE سجل بس. الإجماليات كلها بتتحسب من القائمة
     الكاملة، فاللي مكتوب على الشاشة صح حتى لو لسه مفتحش الكل */
  const PAGE_SIZE = 50;
  /* كل ملف في التطبيق، وهو عارف الحركة اللي جواه */
  const allDocs = (S) => {
    const out = [];
    sortedEntries(S.entries).forEach((e) => {
      (e.docs || []).forEach((d) => out.push({ doc: d, entry: e }));
    });
    (S.files || []).forEach((f) => out.push({ doc: f, entry: null }));
    return out.sort((a, b) => String((b.doc && b.doc.date) || '').localeCompare(String((a.doc && a.doc.date) || '')));
  };

  /* البحث بيشمل الفواتير ببنود: رقم، عميل، اسم بند، أو مبلغ */
  const invList = (S) => {
    const q = String(S.q || '').trim();
    let all = (S.invoices || []).slice();
    /* فولدر مفتوح = فواتيره بس، زي الملفات */
    if (S.folder) all = all.filter((inv) => inv.folderId === S.folder);
    if (!q) return all;
    const n = U.digits(q).replace(',', '.');
    return all.filter((inv) => String(inv.no).indexOf(n) > -1 || String(inv.customer || '').indexOf(q) > -1
      || (inv.items || []).some((it) => String(it.name || '').indexOf(q) > -1)
      || String(Number(inv.total) || 0).indexOf(n) > -1 || String(inv.note || '').indexOf(q) > -1);
  };

  const archive = (S) => {
    const list = visibleEntries(S);
    const limit = Math.max(PAGE_SIZE, Number(S.limit) || PAGE_SIZE);
    const shown = list.slice(0, limit);
    const more = list.length - shown.length;
    const f = S.folder ? folderOf(S, S.folder) : null;

    const months = (() => {
      const seen = [];
      sortedEntries(S.entries).forEach((e) => { const m = String(e.date || '').slice(0, 7); if (m && seen.indexOf(m) < 0) seen.push(m); });
      return seen.slice(0, 6);
    })();
    const folderChips = shownFolders(S).slice(0, 6).map((fo) => `<button class="chip${S.folder === fo.id ? ' on' : ''}" type="button" data-act="openFolder" data-id="${esc(fo.id)}">${esc(fo.name)}</button>`).join('');
    let html = `<div class="searchwrap">
      ${icon.search}
      <input class="search" id="q" type="search" placeholder="دوّر بالاسم أو بالمبلغ" value="${esc(S.q)}" autocomplete="off">
    </div>
    <div class="chiprow">
      <button class="chip${!S.monthFilter ? ' on' : ''}" type="button" data-act="pickMonth" data-id="">كل الشهور</button>
      ${months.map((m) => `<button class="chip${S.monthFilter === m ? ' on' : ''}" type="button" data-act="pickMonth" data-id="${esc(m)}">${esc(fmtMonth(m + '-01'))}</button>`).join('')}
    </div>
    <div class="chiprow">
      <button class="chip${!S.folder ? ' on' : ''}" type="button" data-act="clearFolder">كل الفولدرات</button>
      ${folderChips}
    </div>
    <div class="btnrow" style="margin-bottom:12px">
      <button class="btn btn-primary" type="button" data-act="newInvoice">${icon.plus} فاتورة جديدة</button>
      <button class="btn btn-quiet" type="button" data-act="newInvoiceDoc">${icon.receipt || icon.plus} فاتورة ببنود</button>
    </div>
    <div class="btnrow" style="margin-bottom:12px">
      <button class="btn btn-quiet btn-block" type="button" data-act="openShare">${icon.share} شارك ملف أو فولدر</button>
    </div>
    ${(() => {
      if (!Profile.has('daily')) return '';
      const pend = (S.invoices || []).filter((i) => i.collectedAt && !i.walletEntryId);
      if (!pend.length) return '';
      return `<div class="notice notice-warn" style="margin-bottom:12px">${icon.alert || ''}<div>${pend.length === 1 ? 'فاتورة آجلة اتحصّلت' : pend.length + ' فواتير آجلة اتحصّلت'} ولسه ماتسجلتش في المحفظة. <button class="linkbtn" type="button" data-act="openInvoiceView" data-id="${esc(pend[0].id)}">افتحها</button></div></div>`;
    })()}
    ${(S.invoices || []).length ? `<div class="section" style="margin-top:6px">
      <div class="section-head"><h2>فواتير ببنود</h2><span class="tiny">${invList(S).length}${invList(S).length !== S.invoices.length ? ' من ' + S.invoices.length : ''}</span></div>
      <div class="card" style="padding:4px 16px"><div class="rows">${invList(S).sort((a, b) => String(b.date || '').localeCompare(String(a.date || ''))).map((inv) => {
        const fname = (S.folders.filter((x) => x.id === inv.folderId)[0] || {}).name || '';
        const counted = !!(inv.walletEntryId && (S.entries || []).some((e) => e.id === inv.walletEntryId));
        const bits = [fmtDate(inv.date), (inv.items || []).length + ' ' + ((inv.items || []).length === 1 ? 'بند' : 'بنود')];
        if (fname) bits.push(fname);
        return `<button class="row" type="button" data-act="openInvoiceView" data-id="${esc(inv.id)}">
        <span class="row-main"><span class="row-title">فاتورة ${esc(inv.no)}${inv.customer ? ' · ' + esc(inv.customer) : ''}</span><span class="row-sub">${esc(bits.join(' · '))}</span></span>
        <span class="row-end"><span class="row-amount num">${money(inv.total || 0)}</span>${!counted ? '<span class="pill">مش محسوبة</span>' : ''}${inv.payment === 'credit' && !inv.collectedAt ? '<span class="pill pill-amber">آجل</span>' : ''}</span>
      </button>`;
      }).join('')}</div></div>
    </div>` : ''}`;

    if (f) {
      html += `<div class="section" style="margin-top:16px">
        <div class="card" style="padding:16px 17px">
          <div style="display:flex;align-items:center;gap:10px">
            <span class="folder-icon">${icon.folder}</span>
            <div style="flex:1;min-width:0">
              <div style="font-size:16px;font-weight:600">${esc(f.name)}</div>
              <div class="tiny">${(() => { const fc = folderCounts(S, f); return fc.text + (fc.moves ? ' · ' + money(fc.total) : ''); })()}</div>
            </div>
            <button class="iconbtn" type="button" data-act="renameFolder" data-id="${esc(f.id)}" aria-label="تغيير اسم الفولدر">${icon.edit}</button>
            <button class="iconbtn" type="button" data-act="delFolder" data-id="${esc(f.id)}" aria-label="مسح الفولدر">${icon.trash}</button>
          </div>
          <button class="btn btn-primary btn-sm btn-block" type="button" data-act="newEntryInFolder" data-id="${esc(f.id)}" style="margin-top:14px">${icon.plus} ضيف فاتورة هنا</button>
          <div style="display:flex;gap:8px;margin-top:8px">
            ${Native && Native.pickDocuments ? `<button class="btn btn-sm" type="button" data-act="uploadToFolder" data-id="${esc(f.id)}" style="flex:1">${icon.up} ارفع ملف PDF أو إكسل</button>` : ''}
            <button class="btn btn-sm" type="button" data-act="clearFolder" style="flex:1">كل الفولدرات</button>
          </div>
          ${(() => {
            const budget = Number(f.budget) > 0 ? Number(f.budget) : 0;
            const monthKey = todayISO().slice(0, 7);
            /* الميزانية من كل فواتير الفولدر في الشهر، مش من نتيجة البحث */
            const monthTotal = S.entries.filter((e) => e.folderId === f.id && String(e.date || '').startsWith(monthKey)).reduce((s, e) => s + (Number(e.amount) || 0), 0);
            const line = budget
              ? `<div class="budget-line ${monthTotal > budget ? 'over' : ''}">${monthTotal > budget ? 'زيادة ' + money(monthTotal - budget) + ' عن الميزانية' : 'فاضل ' + money(budget - monthTotal) + ' من ميزانية ' + money(budget)}</div>`
              : '';
            return `${line}<button class="btn btn-sm btn-block" type="button" data-act="openBudget" data-id="${esc(f.id)}" style="margin-top:8px">${budget ? 'تعديل الميزانية' : 'حدّد ميزانية شهرية للفولدر'}</button>`;
          })()}
        </div>
      </div>`;
    } else if (S.folders.length) {
      html += `<div class="section">
        <div class="section-head"><h2>الفولدرات</h2><button class="linkbtn" type="button" data-act="newFolder">فولدر جديد</button></div>
        <div class="foldergrid">${S.folders.map((x) => folderCard(S, x)).join('')}</div>
      </div>`;
    }

    const files = allDocs(S).filter((x) => !S.folder || x.doc.folderId === S.folder || (x.entry && x.entry.folderId === S.folder));
    if (files.length) {
      html += `<div class="section">
        <div class="section-head"><h2>الملفات</h2><span class="tiny">${files.length}</span></div>
        <div class="card" style="padding:6px 14px"><div class="rows">${files.slice(0, 40).map(({ doc, entry }) => {
          const fname = (S.folders.filter((x) => x.id === doc.folderId)[0] || {}).name || 'بدون فولدر';
          const when = doc.date || (entry && entry.date) || '';
          const link = entry ? esc(entry.title || fmtDate(entry.date || '')) : 'فاتورة بس · مش محسوبة';
          return `<button class="row" type="button" data-act="openFile" data-id="${esc((entry ? entry.id : 'f') + '|' + doc.id)}">
            <span class="row-main"><span class="row-title">${esc(doc.name || 'ملف')}</span>
            <span class="row-sub">${esc(fname)} · ${esc(fmtDate(when))}</span>
            <span class="row-end tiny">${link}</span>
          </button>`;
        }).join('')}</div></div>
      </div>`;
    }

    html += `<div class="section">
      <div class="section-head"><h2>${f ? 'اللي جوه الفولدر' : 'كل الدفعات'}</h2><span class="tiny">${list.length} ${list.length === 1 ? 'سجل' : 'سجلات'}</span></div>
      ${list.length
        ? `<div class="card" style="padding:4px 16px"><div class="rows">${grouped(shown, S)}</div></div>`
          + (more > 0 ? `<button class="btn btn-quiet btn-block" type="button" data-act="loadMore" style="margin-top:10px">حمّل أكتر · باقي ${moneyNum(more)}</button>` : '')
        : S.q ? emptyBlock('مفيش نتايج', 'جرّب كلمة تانية أو امسح البحث.')
        : emptyBlock(f ? 'الفولدر فاضي' : 'فواتيري وملفاتي فاضية', f ? 'ضيف أول فاتورة جوه الفولدر ده.' : 'كل دفعة تسجلها بتتحفظ هنا بصورتها وتاريخها.', `<button class="btn btn-primary" type="button" data-act="${f ? 'newEntryInFolder" data-id="' + esc(f.id) : 'newEntry'}">سجّل دفعة</button>`)}
    </div>`;

    if (!S.folders.length && !S.q) {
      html += `<div class="section"><div class="card" style="padding:16px 17px">
        <h2 style="font-size:14.5px;font-weight:600">نظّمها فولدرات</h2>
        <p class="tiny" style="margin-top:4px">اعمل فولدر «فواتير الكهرباء» وحط فيه كل فواتيرها. التاريخ بيتسجل لوحده، فمش محتاج تسمّي كل فاتورة.</p>
        <button class="btn btn-quiet btn-block" type="button" data-act="newFolder" style="margin-top:12px">اعمل فولدر</button>
      </div></div>`;
    }

    return html;
  };

  /* ---------------- plans ---------------- */
  const planCard = (p) => {
    const sum = Plans.summary(p);
    const late = sum.status === 'late';
    const soon = sum.daysToNext != null && sum.daysToNext >= 0 && sum.daysToNext <= (Number(p.reminderDays) || 0);
    const pill = late ? 'pill-red' : soon ? 'pill-amber' : 'pill-teal';
    const repeatText = p.repeat === 'weekly' ? 'كل أسبوع' : p.repeat === 'yearly' ? 'كل سنة' : p.repeat === 'once' ? 'مرة واحدة' : 'كل شهر';
    const paid = sum.paid;
    const prog = p.count ? Math.min(100, Math.round((paid / p.count) * 100)) : null;
    /* السماح بيتكتب عن القسط اللي فات ميعاده، بنفس التاريخ اللي الغرامة بتبدأ منه */
    const graceLine = sum.graceDue
      ? `<div class="plan-due"><span class="pill ${sum.graceDue.days >= 0 ? 'pill-amber' : 'pill-teal'}">${sum.graceDue.days >= 0 ? 'فاضل ' + U.dayWord(sum.graceDue.days) + ' قبل الغرامة' : 'خلص السماح'}</span><span class="tiny">${sum.graceDue.days >= 0 ? 'آخر يوم ' : 'آخر يوم كان '}${esc(fmtDate(sum.graceDue.end))}</span></div>`
      : '';
    return `<div class="plan${late ? ' late' : ''}">
      <div class="plan-top">
        <div style="min-width:0">
          <div class="plan-name">${esc(p.title)}${sum.kind !== 'installment' ? ` <span class="tiny">· ${esc(sum.kindText)}</span>` : ''}</div>
          <div class="plan-meta">${p.lender ? esc(p.lender) + ' · ' : ''}${repeatText}${p.count ? ' · ' + paid + ' من ' + p.count : paid ? (paid === 1 ? ' · دفعته مرة' : paid === 2 ? ' · دفعته مرتين' : ' · دفعته ' + paid + ' مرات') : ''}${late ? ' · ' + esc(sum.statusText) : ''}</div>
        </div>
        <div class="plan-amt num">${money(p.amount)}${
          (function () {
            /* القسط اللي اتدفع جزء منه: الفاضل بيتكتب تحته، مش مبلغ القسط كامل */
            const first = Plans.unpaid(p)[0];
            if (!first) return '';
            const left = Plans.dueLeft(p, first);
            return left > 0.005 && left < Number(p.amount) - 0.005 ? `<span class="tiny" style="display:block;font-weight:400">فاضل منه ${money(left)}</span>` : '';
          })()}</div>
      </div>
      ${prog != null ? `<div class="progress"><i style="width:${prog}%"></i></div>` : ''}
      ${sum.lateCount ? `<p class="tiny" style="color:#b3453c;margin:6px 0 0">إجمالي المتأخر <b>${money(sum.lateTotal)}</b> على ${sum.lateCount === 1 ? 'قسط واحد' : sum.lateCount + ' أقساط'}</p>` : ''}
      ${sum.lateFees > 0 ? `<p class="tiny" style="color:#b3453c;margin:4px 0 0">غرامات التأخير <b>${money(sum.lateFees)}</b></p>` : ''}
      <div class="plan-due">
        <span class="pill ${pill}">${sum.nextDue ? esc(dueText(sum.nextDue)) : 'خلص'}</span>
        ${sum.nextDue ? `<span class="tiny">${esc(fmtDate(sum.nextDue))}</span>` : ''}
        ${p.reminderDays ? `<span class="tiny">· تنبيه قبلها بـ ${U.dayWord(Number(p.reminderDays))}</span>` : ''}
      </div>
      ${graceLine}
      <div class="plan-actions">
        <button class="btn btn-primary btn-sm" type="button" data-act="payPlan" data-id="${esc(p.id)}">${icon.check} ادفع القسط</button>
        <button class="btn btn-sm" type="button" data-act="openPlanDues" data-id="${esc(p.id)}">المواعيد</button>
        <button class="btn btn-sm" type="button" data-act="editPlan" data-id="${esc(p.id)}">تعديل</button>
      </div>
    </div>`;
  };

  /* A late payer says how many dues this payment covers, so no due disappears. */
  const payCountSheet = (p, offer) => `<p class="hint" style="margin-top:0">«${esc(p.title)}» عليه ${offer.lateCount} أقساط فاتت مواعيدها. بتدفع كام قسط دلوقتي؟</p>
    <div class="rows">${offer.choices.map((c) => `<button class="row" type="button" data-act="payCountPick" data-id="${c.n}">
      <span class="row-body"><span class="row-title">${c.n === 1 ? 'قسط واحد' : c.n === 2 ? 'قسطين' : c.n + ' أقساط'}</span><span class="row-sub">آخر قسط منهم ${esc(fmtDate(c.last))}</span></span>
      <span class="row-end"><span class="row-amount num">${moneyNum(c.total)} ج.م</span></span>
    </button>`).join('')}</div>
    <p class="hint">اللي هتدفعه بيتسجل مرة واحدة بالمبلغ ده، وكل قسط منهم بيتعلّم مدفوع.</p>
    <div class="formfoot"><button class="btn btn-ghost" type="button" data-act="closeSheet">إلغاء</button></div>`;

  /* شاشة فحص الأقساط: قبل وبعد لكل قسط، والتغيير بس بعد التأكيد */
  const planAuditSheet = (rows) => {
    const changed = rows.filter((r) => r.changed);
    const same = rows.length - changed.length;
    const line = (label, b, a2, fmt) => {
      const same2 = String(fmt(b)) === String(fmt(a2));
      return `<div class="row" style="display:flex;justify-content:space-between;gap:8px;padding:6px 0">
        <span class="tiny">${esc(label)}</span>
        <span class="num" style="font-size:13px">${same2 ? esc(fmt(b)) : `<span style="opacity:.6">${esc(fmt(b))}</span> ← <b>${esc(fmt(a2))}</b>`}</span>
      </div>`;
    };
    const card = (r) => `<div class="card" style="padding:12px 16px;margin-bottom:8px">
      <div style="font-weight:600;font-size:14.5px">${esc(r.plan.title || 'قسط')}</div>
      ${r.changed ? `<div style="margin-top:4px">
        ${line('فاضل', r.before.left, r.after.left, (x) => money(x))}
        ${line('مدفوع', r.before.paid, r.after.paid, (x) => money(x))}
        ${line('أقساط مدفوعة', r.before.paidCount, r.after.paidCount, (x) => x + '')}
        ${line('أقرب ميعاد', r.before.next, r.after.next, (x) => (x ? fmtDate(x) : 'خلص'))}
        ${changed.length > 1 ? `<button class="btn btn-sm btn-block" type="button" data-act="planAuditOne" data-id="${esc(r.plan.id)}" style="margin-top:8px">صلّح ده لوحده</button>` : ''}
      </div>` : '<p class="tiny" style="margin-top:4px">مطابق للمدفوعات المسجلة.</p>'}
    </div>`;
    return `<div class="section">
      <p class="hint" style="margin-top:0">ده فحص بس. مفيش حاجة هتتغير غير لما تدوس «طبّق التصحيح». الأرقام اللي على الشمال اللي متخزن، واللي على اليمين بعد الحساب من الدفعات.</p>
      ${rows.length ? rows.map(card).join('') : '<p class="hint">مفيش أقساط تفحصها.</p>'}
      ${same ? `<p class="tiny">${same === 1 ? 'قسط واحد مطابق' : same + ' أقساط مطابقة'} مفيش فيهم حاجة تتصلح.</p>` : ''}
      <div class="formfoot" style="margin-top:12px">
        ${changed.length ? '<button class="btn btn-primary" type="button" data-act="planAuditApply">' + (changed.length === 1 ? 'طبّق التصحيح على قسط واحد' : 'طبّق التصحيح على الكل (' + changed.length + ' أقساط)') + '</button>' : ''}
        <button class="btn btn-ghost" type="button" data-act="closeSheet">${changed.length ? 'سيبها زي ما هي' : 'تمام'}</button>
      </div>
    </div>`;
  };

  const plans = (S) => {
    const q = String(S.planQ || '').trim();
    const match = (p) => !q || String(p.title || '').indexOf(q) > -1 || String(p.lender || '').indexOf(q) > -1;
    const active = S.plans.filter((p) => p.active !== false && match(p)).sort((a, b) => String(a.nextDue || '').localeCompare(String(b.nextDue || '')));
    const done = S.plans.filter((p) => p.active === false && match(p));

    const notice = Native
      ? `<div class="notice notice-soft">${icon.bell}<div>التنبيه بيوصلك على الموبايل حتى والتطبيق مقفول، قبل الميعاد اللي محدد لكل قسط. لو مفيش تنبيهات بتوصل، اسمح لـ Ingobia بالتنبيهات من إعدادات الموبايل.</div></div>`
      : `<div class="notice notice-soft">${icon.bell}<div>عشان يوصلك تنبيه والبرنامج مقفول، نزّل المواعيد على التقويم.</div></div>`;
    let html = `${notice}
      ${S.plans.length ? `<div class="searchbar" style="margin-top:12px"><input class="search" id="planQ" type="search" placeholder="دوّر باسم القسط أو جهة التمويل" value="${esc(S.planQ || '')}" autocomplete="off"></div>` : ''}
      <div style="display:flex;gap:8px;margin-top:12px">
        <button class="btn btn-primary btn-sm" type="button" data-act="newPlan" style="flex:1">${icon.plus} قسط جديد</button>
        ${Native ? '' : `<button class="btn btn-sm" type="button" data-act="ics" style="flex:1">${icon.cal} التقويم</button>`}
      </div>
      ${S.plans.length ? `<button class="btn btn-quiet btn-block" type="button" data-act="openPlanAudit" style="margin-top:8px">${icon.check || ''} افحص أقساطي</button>${hintBox('planAudit')}` : ''}`;

    if (active.length) {
      const allLeft = active.reduce((n, p) => n + Plans.totalLeft(p), 0);
      const allLate = active.reduce((n, p) => n + Plans.summary(p).lateTotal, 0);
      const nextOne = active.map((p) => Plans.nextDue(p)).filter(Boolean).sort()[0];
      html += `<div class="card" style="padding:14px 16px;margin-top:12px">
        <div style="display:flex;justify-content:space-between;gap:10px;text-align:center">
          <div style="flex:1"><div class="tiny">فاضل عليك</div><div class="num" style="font-size:19px;font-weight:700">${moneyNum(allLeft)} <span class="tiny">ج.م</span></div></div>
          <div style="flex:1"><div class="tiny">متأخر</div><div class="num" style="font-size:19px;font-weight:700;color:${allLate > 0 ? '#b3453c' : 'inherit'}">${moneyNum(allLate)} <span class="tiny">ج.م</span></div></div>
          <div style="flex:1"><div class="tiny">${nextOne && nextOne < todayISO() ? 'أقدم متأخر' : 'أقرب ميعاد'}</div><div style="font-size:13px;font-weight:600;margin-top:4px;${nextOne && nextOne < todayISO() ? 'color:#b3453c' : ''}">${nextOne ? esc(fmtShort(nextOne)) : '—'}</div></div>
        </div>
      </div>`;
    }

    html += `<div class="section">
      ${active.length ? active.map(planCard).join('') : emptyBlock('مفيش أقساط', 'ضيف قسط مرة واحدة بموعده، وIngobia هيحسبلك فاضل كام يوم كل مرة.', `<button class="btn btn-primary" type="button" data-act="newPlan">ضيف قسط</button>`)}
    </div>`;

    if (done.length) {
      html += `<div class="section"><div class="section-head"><h2>خلصوا</h2></div>
        ${done.map((p) => `<div class="card" style="padding:13px 16px;margin-bottom:8px;display:flex;justify-content:space-between;align-items:center;gap:12px">
          <div><div style="font-weight:600;font-size:14.5px">${esc(p.title)}</div><div class="tiny">${p.count ? p.paidCount + ' من ' + p.count + ' أقساط' : 'متوقف'}</div></div>
          <button class="iconbtn" type="button" data-act="editPlan" data-id="${esc(p.id)}" aria-label="تعديل">${icon.edit}</button>
        </div>`).join('')}
      </div>`;
    }
    return html;
  };

  /* ---------------- settings ---------------- */
  /* 1.92: شرح قصير لكل قسم — بيوصل من علامة «؟» اللي فوق */
  const HELP = {
    home: { title: 'الرئيسية', text: 'أول حاجة بتشوفها: فلوس الشهر، اللي عليك، وآخر الحركات. من هنا تعرف فلوسك رايحة فين من غير ما تدور.' },
    archive: { title: 'فواتيري وملفاتي', text: 'كل حركة في فولدرها، والفاتورة ببنودها، وصور الإيصالات وملفات PDF بتبقى مع الحركة نفسها.' },
    plans: { title: 'الأقساط', text: 'كل قسط بمعاده، والبرنامج بينبهك قبل الميعاد. ولو فات قسط، بيفضل ظاهر إنه متأخر لحد ما تدفعه.' },
    store: { title: 'المخزن', text: 'إيه اللي دخل المخزن وإيه اللي خرج، والكمية الفاضلة، والصنف اللي قرّب يخلص. وتقدر تكتب الحركة بكلامك.' },
    tasks: { title: 'مهامي', text: 'مهمة بوقت، والتنبيه بيرن حتى لو البرنامج مقفول. وتقدر تختار النغمة من جهازك.' },
    company: { title: 'الشركة', text: 'عملاء الشركة وأقساطهم ودفعاتهم. ده حساب الشركة، مش محفظتك.' },
    friends: { title: 'أصدقائي', text: 'محفظة صديق للعرض بس — بتشوف اللي عليه واللي ليه، ومابتتحسبش في حسابك.' },
    settings: { title: 'الإعدادات', text: 'الأقسام اللي تظهرلك، وحجم الخط، ومبلغ الشهر، والنسخة الاحتياطية، وسلة المهملات، وتعريف البرنامج.' },
    more: { title: 'القائمة', text: 'كل الأقسام اللي اختارتها في مكان واحد. دوس على أي قسم يوديك له.' }
  };
  const helpSheet = (key) => {
    const h = HELP[key] || { title: 'شرح', text: 'اختار قسم من الشريط اللي تحت، وكل قسم فيه شرحه تحت علامة «؟» اللي فوق.' };
    return `<div class="section">
      <h2 style="font-size:17px;font-weight:700;margin:0 0 6px">${esc(h.title)}</h2>
      <p class="hint" style="margin-top:0">${esc(h.text)}</p>
      <div class="rows" style="margin-top:12px">
        <div class="row" style="cursor:default"><span class="row-body"><span class="row-title">عايز تشوف البرنامج كله؟</span><span class="row-sub">من الإعدادات: «جولة تعريفية» بتمشي معاك خطوة خطوة.</span></span></div>
      </div>
      <button class="btn btn-primary btn-block" type="button" data-act="startTour" style="margin-top:12px">ابدأ الجولة</button>
      <button class="btn btn-ghost btn-block" type="button" data-act="closeSheet" style="margin-top:8px">تمام</button>
    </div>`;
  };

  /* 1.92: الجولة التعليمية — فقاعة شرح على العنصر نفسه، وزرار تخطي ظاهر في كل خطوة */
  const tour = (S) => {
    const steps = (S.tourSteps || []);
    const i = Math.max(0, Math.min(steps.length - 1, Number(S.tour) || 0));
    const st = steps[i] || { title: '', text: '' };
    const last = i >= steps.length - 1;
    return `<div class="tour" id="tour">
      <div class="tour-hole" id="tourHole"></div>
      <div class="tour-bubble" id="tourBubble" role="dialog" aria-live="polite">
        <p class="tour-step">خطوة ${i + 1} من ${steps.length}</p>
        <h2 class="tour-title">${esc(st.title)}</h2>
        <p class="tour-text">${esc(st.text)}</p>
        <div class="tour-btns">
          <button class="btn btn-primary btn-sm" type="button" data-act="tourNext">${last ? 'تمام، فهمت' : 'التالي'}</button>
          <button class="btn btn-ghost btn-sm" type="button" data-act="tourSkip">تخطي التجربة</button>
        </div>
      </div>
    </div>`;
  };

  /* 1.92: أربع صفحات تعريف في أول تشغيل. كل صفحة فكرة واحدة، وسحب يمين وشمال،
     وزرار «تخطي وابدأ» فوق على الجنب في كل الصفحات. */
  /* 1.94: صفحة لكل قسم، وعليها صورة شاشته الحقيقية وأسهم بتشاور على اللي يهمه.
     الكلام من غير مصطلحات، والسهم ملزوق على الحاجة نفسها. */
  const INTRO = [
    { tab: 'home', title: 'فاضل معاك كام؟', img: './assets/intro/home.webp', gain: 'أول ما تفتح، تلاقي فلوسك قدامك: فاضل كام، وراحت فين.',
      points: [{ x: 50.0, y: 67.8, d: 'r', t: 'فاضل كام' }, { x: 71.0, y: 52.7, d: 'l', t: 'راحت فين' }] },
    { tab: 'plans', title: 'قسطك جاي إمتى؟', img: './assets/intro/plans.webp', gain: 'تعرف فاضل عليك كام، وقسطك الجاي إمتى، وما تتفاجئش بغرامة.',
      points: [{ x: 78.2, y: 52.0, d: 'l', t: 'فاضل عليك' }, { x: 21.8, y: 52.0, d: 'r', t: 'اللي فات' }, { x: 77.9, y: 82.5, d: 'l', t: 'ادفع القسط' }] },
    { tab: 'archive', title: 'كل دفعة ومعاها إثباتها', img: './assets/intro/archive.webp', gain: 'لو حد قال «دفعت»، تلاقي الإيصال وتبعته.',
      points: [{ x: 50.0, y: 13.5, d: 'r', t: 'دوّر بالاسم' }, { x: 73.3, y: 30.3, d: 'l', t: 'صوّر الإيصال' }, { x: 87.9, y: 44.9, d: 'l', t: 'نظّمها فولدرات' }] },
    { tab: 'company', title: 'تعرف مين متأخر قبل ما يسألك', img: './assets/intro/company.webp', gain: 'حساب الشركة لوحده، وتعرف مين متأخر قبل ما يسألك.',
      points: [{ x: 21.8, y: 23.7, d: 'r', t: 'فاضل عند العملاء' }, { x: 14.6, y: 59.7, d: 'r', t: 'مين متأخر' }, { x: 73.3, y: 76.5, d: 'l', t: 'ضيف عميل' }] },
    { tab: 'store', title: 'بضاعتك فاضل منها كام؟', img: './assets/intro/store.webp', gain: 'تعرف اللي قرّب يخلص قبل ما يخلص، فتشتري في وقته.',
      points: [{ x: 29.0, y: 30.5, d: 'r', t: 'قرّب يخلص' }, { x: 73.3, y: 42.1, d: 'l', t: 'امسح الباركود' }, { x: 50.0, y: 62.7, d: 'l', t: 'كام باقي' }] },
    { tab: 'tasks', title: 'مش هتنسى شغلة', img: './assets/intro/tasks.webp', gain: 'تكتبها مرة، والتليفون يفكّرك في ميعادها.',
      points: [{ x: 50.0, y: 25.9, d: 'r', t: 'اكتب وخلاص' }, { x: 89.7, y: 33.3, d: 'l', t: 'مرتّبة باليوم' }, { x: 54.6, y: 42.2, d: 'l', t: 'ميعادها' }] },
    { tab: 'friends', title: 'حساب صاحبك جانبك', img: './assets/intro/friends.webp', gain: 'تعرف هو عليه كام من غير ما تسأله وتحرجه.',
      points: [{ x: 82.8, y: 41.6, d: 'l', t: 'كل صاحب لوحده' }, { x: 47.9, y: 50.4, d: 'r', t: 'قراءة بس' }] },
    { tab: 'settings', title: 'البرنامج على مقاسك', img: './assets/intro/settings.webp', gain: 'تختار اللي يظهرلك، وتاخد نسخة لو التليفون ضاع.',
      points: [{ x: 50.0, y: 26.1, d: 'r', t: 'اختار أقسامك' }, { x: 50.0, y: 61.4, d: 'r', t: 'كبّر الخط' }, { x: 50.0, y: 82.3, d: 'r', t: 'مبلغ الشهر' }] },
    /* آخر صفحة: أول 3 خطوات محددة عشان يسجل أول حركة */
    { start: true, title: 'ابدأ من هنا', steps: [
      'دوس الزرار اللي في النص تحت.',
      'اكتب الحركة زي ما بتتكلم: «دفعت 20 مواصلات».',
      'دوس حفظ، وهتلاقيها في الرئيسية.'
    ] }
  ];

  const intro = (S) => {
    const i = Math.max(0, Math.min(INTRO.length - 1, Number(S.intro) || 0));
    /* ترتيب واحد ثابت في كل الصفحات: عنوان ← الفايدة بخط كبير ← صورة الشاشة والأسهم ← التالي */
    const page = (p, k) => `<section class="intro-page" data-i="${k}">
      ${p.start
        ? `<h1 class="intro-title">${esc(p.title)}</h1>
           <ol class="intro-steps">${p.steps.map((t, n) => `<li><span class="step-n num">${n + 1}</span><span class="step-t">${esc(t)}</span></li>`).join('')}</ol>`
        : `<h1 class="intro-title">${esc(p.title)}</h1>
           <p class="intro-gain">${esc(p.gain)}</p>
           <div class="intro-shot">
             <img src="${p.img}" alt="" draggable="false">
             ${(p.points || []).map((q) => {
               /* النقطة على الحاجة، والكلمة بره الصورة على أقرب جنب، على نفس ارتفاع النقطة */
               const sd = q.x >= 50 ? 'r' : 'l';
               return `<i class="pin-dot" style="left:${q.x}%;top:${q.y}%"></i>
                 <b class="pin-lb ${sd}" style="top:${q.y}%">${esc(q.t)}</b>`;
             }).join('')}
           </div>`}
    </section>`;
    return `<div class="intro">
      <div class="intro-head">
        <button class="btn btn-sm btn-quiet" type="button" data-act="introSkip">تخطي</button>
        <span class="intro-count num" id="introCount">${i + 1} من ${INTRO.length}</span>
      </div>
      <div class="intro-track" id="introTrack">
        ${INTRO.map((p, k) => page(p, k)).join('')}
      </div>
      <div class="intro-foot">
        <div class="intro-dots">
          ${INTRO.map((p, k) => `<button class="intro-dot${k === i ? ' on' : ''}" type="button" data-act="introGo" data-id="${k}" aria-label="صفحة ${k + 1}"></button>`).join('')}
        </div>
        <button class="btn btn-primary btn-block" type="button" data-act="introNext" id="introNext">${i === INTRO.length - 1 ? 'يلا نبدأ' : 'التالي'}</button>
        <p class="intro-after" id="introAfter"${i === INTRO.length - 1 ? '' : ' hidden'}>أي حاجة تغيّرها بعدين من الإعدادات.</p>
      </div>
    </div>`;
  };

  const settings = (S) => {
    const photos = S.entries.reduce((n, e) => n + (e.photos ? e.photos.length : 0), 0);
    const size = S.storage ? `${(S.storage / 1048576).toFixed(1)} ميجا` : '—';
    const sal = Salary.norm(S.salary);
    const cyc = Salary.cycle(sal);
    const bst = U.backupState(S.lastBackup, S.auto, todayISO());
    return `<div class="setting">
        <h3>انت بتستخدم البرنامج في إيه</h3>
        <p>اختار الأقسام اللي تظهرلك. اللي تقفله بيتخبى بس، وبياناته تفضل زي ما هي.</p>
        <div class="setting-row">
          <button class="btn btn-sm" type="button" data-act="openPurposes">غيّر الأقسام</button>
        </div>
        <p class="hint">${(Profile.state.chosen || []).map((id) => (Profile.PURPOSES.filter((x) => x.id === id)[0] || {}).label || '').filter(Boolean).join(' · ') || 'لسه مختارتش'}</p>
      </div>

      <div class="setting">
        <h3>تعريف البرنامج</h3>
        <p>صفحة لكل قسم، بصورة شاشته وأسهم بتقول اللي يهمك فيه، وجولة خطوة خطوة على الأقسام المهمة.</p>
        <div class="setting-row">
          <button class="btn btn-sm" type="button" data-act="openIntro">شوف الصفحات</button>
          <button class="btn btn-sm" type="button" data-act="startTour">جولة على الأقسام</button>
        </div>
      </div>

      <div class="setting">
        <h3>استيراد من إنجوبيا AI</h3>
        <p>لو سجلت حركات في إنجوبيا AI على نفس التليفون، اختار ملف التصدير وهتدخل هنا في قسمها. الملف بيتقري على التليفون، ومفيش حاجة بتطلع على النت.</p>
        <div class="setting-row">
          <button class="btn btn-sm" type="button" data-act="importAi">اختار ملف الاستيراد</button>
        </div>
      </div>

      <div class="setting">
        <h3>حجم الخط</h3>
        <p>كبّر الخط لو الكتابة صغيرة عليك، أو صغّره لو كبيرة. الاختيار بيفضل محفوظ.</p>
        <div class="setting-row">
          ${[[0.9, 'أصغر'], [1, 'عادي'], [1.12, 'كبير'], [1.25, 'أكبر']].map(([v, t]) =>
            `<button class="btn btn-sm${Number(S.fontScale || 1) === v ? ' btn-primary' : ''}" type="button" data-act="setFont" data-id="${v}">${t}</button>`).join('')}
        </div>
      </div>

      ${Profile.has('daily') ? `<div class="setting">
        <h3>مصاريف الشهر</h3>
        <p>حدّد مبلغ الشهر ويوم التصفير، والبرنامج يحسب اللي صرفته ويسألك قبل ما يصفّر.</p>
        <div class="setting-row">
          <button class="btn btn-sm" type="button" data-act="editSalary">${icon.edit} ${Number(sal.amount) ? 'تعديل مبلغ الشهر' : 'حدّد مبلغ الشهر'}</button>
          <button class="btn btn-sm" type="button" data-act="resetSalary">${icon.trash} تصفير المصاريف</button>
          <button class="btn btn-sm" type="button" data-act="openCycles">${icon.cal} دورات الشهر</button>
        </div>
        ${Number(sal.amount) ? `<p class="hint">الدورة بدأت ${esc(U.fmtDate(U.toISO(cyc.start)))} · التصفير الجاي ${esc(U.fmtDate(U.toISO(cyc.next)))}</p>` : ''}
      </div>` : ''}

      <div class="setting">
        <h3>مكان حفظ البيانات</h3>
        <p>فين تتحفظ فلوسك: على الموبايل بس، أو في السحابة كمان.</p>
        <div class="chips" style="flex-wrap:wrap">
          ${[['local', 'على الموبايل'], ['cloud', 'سحابي · قريبًا'], ['both', 'الاتنين · قريبًا']].map(([m, label]) => `<button class="chip${DB.state.wanted === m ? ' on' : ''}" type="button"${m === 'local' ? ` data-act="setStorage" data-mode="${m}"` : ' disabled aria-disabled="true" style="opacity:.55"'}>${label}</button>`).join('')}
        </div>
        <p class="hint">${CloudStore.ready ? 'السحابة متوصلة.' : (DB.state.wanted === 'local' ? 'دلوقتي كل حاجة محفوظة على الموبايل بس.' : 'اخترت السحابة بس لسه مش متوصلة، فكل حاجة بتتحفظ على الموبايل لحد ما تتوصل.')}</p>
      </div>

      <div class="setting">
        <h3>تذكير المصاريف اليومي</h3>
        <p>Ingobia يفكّرك كل يوم الساعة ${esc((S.daily || {}).time || '21:00')} تسجّل اللي صرفته النهاردة، عشان تعرف فلوسك رايحة فين. لو سجّلت حاجة النهاردة قبلها، مش هيزعجك.</p>
        <div class="setting-row">
          <button class="btn btn-sm" type="button" data-act="dailyToggle">${icon.bell} ${(S.daily || {}).on === false ? 'شغّل التذكير' : 'اقفل التذكير'}</button>
        </div>
      </div>

      <div class="setting">
        <h3>سلة المهملات</h3>
        <p>أي حاجة بتمسحها بتقعد هنا 3 أيام وتقدر ترجّعها، وبعدها بتتمسح من على التليفون خلاص.</p>
        <div class="setting-row">
          <button class="btn btn-sm" type="button" data-act="openTrash">${icon.trash} افتح السلة${Trash.count() ? ' (' + Trash.count() + ')' : ''}</button>
        </div>
      </div>

      <div class="setting">
        <h3>النسخة الاحتياطية</h3>
        <p>نسخة كاملة على جهازك: السجلات والصور والملفات نفسها.</p>
        <div class="setting-row">
          <button class="btn btn-sm" type="button" data-act="export">${icon.down} صدّر نسخة</button>
          <button class="btn btn-sm" type="button" data-act="import">${icon.up} رجّع نسخة</button>
          <button class="btn btn-sm" type="button" data-act="exportCsv">${icon.down} نزّل جدول</button>
        </div>
        <p class="hint">${S.entries.length} سجل · ${photos} صورة · ${size} · ${esc(bst.text)}</p>
        ${Native ? `<p class="hint">النسخة الأوتوماتيك: كل سبت التطبيق بيعمل نسخة لوحده في مجلد التنزيلات/Ingobia، وبيحتفظ بآخر ٤ نسخ.${S.auto && S.auto.count ? ' عندك ' + S.auto.count + ' نسخة أوتوماتيك.' : ''}${S.auto && S.auto.fail ? ' آخر محاولة فشلت، جرّب تصدّر بإيدك.' : ''}</p>` : ''}
        ${bst.stale && S.entries.length ? `<div class="notice notice-warn">${icon.alert}<div><b>${bst.never ? 'مفيش نسخة احتياطية لسه.' : 'عدّت ' + U.dayWord(bst.days) + ' من غير نسخة.'}</b> لو الموبايل ضاع، مفيش حاجة ترجع.<div style="margin-top:8px"><button class="btn btn-sm btn-primary" type="button" data-act="export">${icon.down} صدّر نسخة دلوقتي</button></div></div></div>` : ''}
      </div>

      <div class="setting">
        <h3>مكان بياناتك</h3>
        <p>${Native
          ? 'انت دلوقتي في التطبيق المثبّت، وبياناته على الموبايل.'
          : 'انت دلوقتي في نسخة المتصفح، وبياناتها في المتصفح.'}
          الاتنين منفصلين: اللي تسجله في واحد مش هيبان في التاني.</p>
        <p class="hint">اللي على الموبايل في المكان ده دلوقتي: ${S.entries.length} سجل · ${S.plans.length} قسط · ${Stock.state.items.length} صنف · ${Company.state.customers.length} عميل</p>
        ${(S.restored || []).length ? `<p class="hint">رجعت نسخة سابقة من: ${esc(S.restored.join(' · '))}</p>` : ''}
        ${S.dataBroken ? `<p class="hint" style="color:var(--red)">فيه ملف مقدرتش أقراه، ومفيش حاجة بتتكتب لحد ما يتحل.</p>` : ''}
      </div>

      <div class="setting">
        <h3>ثبّت Ingobia على الشاشة</h3>
        <p>يفتح زي التطبيقات، من غير شريط المتصفح.</p>
        <ol class="steps">
          <li>أندرويد: من قائمة ⋮ فوق اختار «إضافة إلى الشاشة الرئيسية».</li>
          <li>آيفون: من زر المشاركة اختار «إضافة إلى الشاشة الرئيسية».</li>
        </ol>
      </div>

      <div class="setting">
        <h3>التنبيهات</h3>
        ${Native
          ? `<p>Ingobia بينبهك قبل ميعاد كل قسط، حتى والتطبيق مقفول. لازم تسمح بالإشعارات، ولو المنبهات بالوقت بالظبط مقفولة التنبيه ممكن يتأخر دقايق.</p>
             <p class="hint">الإشعارات: <b>${(S.perm || {}).notif === false ? 'مقفولة' : 'مفتوحة'}</b> · التنبيهات بالدقيقة: <b>${(S.perm || {}).exact === false ? 'مقفولة' : 'مفتوحة'}</b></p>
             <div class="setting-row">
               <button class="btn btn-sm${(S.perm || {}).notif === false ? ' btn-primary' : ' btn-quiet'}" type="button" data-act="fixNotif">${icon.bell} إعدادات الإشعارات</button>
               <button class="btn btn-sm${(S.perm || {}).exact === false ? ' btn-primary' : ' btn-quiet'}" type="button" data-act="fixExact">${icon.alert} إعدادات المنبهات بالظبط</button>
             </div>
             <p class="hint">ولو التنبيهات مش بتوصلك برضه، شيل Ingobia من توفير البطارية في إعدادات الموبايل.</p>`
          : `<p>Ingobia مش بيقدر يبعتلك إشعار وهو مقفول، لأن المتصفح بيمنع ده. الحل: نزّل مواعيد الأقساط على تقويم الموبايل، والتقويم هو اللي ينبهك.</p>
             <button class="btn btn-sm btn-quiet" type="button" data-act="ics">${icon.cal} نزّل مواعيد الأقساط</button>`}
      </div>

      <div class="setting">
        <h3>امسح كل البيانات</h3>
        <p>يمسح كل السجلات والصور والفولدرات من الجهاز. مفيش رجوع بعدها.</p>
        <button class="btn btn-sm btn-danger" type="button" data-act="wipe">${icon.trash} امسح الكل</button>
      </div>

      <p class="tiny" style="text-align:center;margin-top:18px">الإصدار ${esc(window.APP_VERSION || '')}${Native ? '' : ' · نسخة المتصفح'}</p>
      <p class="tiny" style="text-align:center">Ingobia — بياناتك على جهازك، بإثبات كل دفعة.</p>`;
  };

  return { notes: (S) => Notes.view(S), invList, planAuditSheet, catIcon, sectionPreview, SECTIONS, dataBroken, drawerList, home, onboarding, company, customerSheet, companyCustomerForm, companyPlanForm, companyPayForm, moreSheet, store, stockItemSheet, stockItemForm, stockMoveForm, stockReturnForm, stockSheets, stockMoveStart, STORE_CATS, companyAdd, stockImportResult, friends, friendWallet, archive, plans, settings, intro, tour, helpSheet, HELP, tasks, taskForm, trashSheet, folderOf, sortedEntries, visibleEntries, icon, salarySheet, salaryForm, reportSheet, movesSheet, cyclesSheet, cycleDetail, budgetForm, payCountSheet };
})();
