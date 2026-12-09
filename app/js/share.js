/* ============ sharing with another person ============
   الطريق الحقيقي: مشاركة الموبايل نفسها. مفيش سيرفر، مفيش حساب، ومفيش حاجة
   تتوصل. الشاشة بتجهّز الرسالة (أو بتسلّم الملف نفسه)، والموبايل بيعرض كل
   التطبيقات اللي ينفع يبعت منها. ومفيش كلمة «اتبعت» قبل ما الشيت يفتح فعلًا. */
const Sharing = (() => {
  const store = { id: '', name: '', outbox: [] };
  let loaded = false;

  /* ---------- الطريق للخارج ---------- */
  const route = () => {
    if (typeof Native !== 'undefined' && Native && typeof Native.shareText === 'function') return 'phone';
    if (typeof navigator !== 'undefined' && navigator && typeof navigator.share === 'function') return 'browser';
    return '';
  };

  /* الموبايل بيرد لما الشيت يفتح فعلًا: window.daftarShared(true|false) */
  let shareWaiter = null;
  const waitShared = (ms) => new Promise((resolve) => {
    let done = false;
    const finish = (ok) => {
      if (done) return;
      done = true;
      shareWaiter = null;
      resolve(ok === true);
    };
    shareWaiter = finish;
    setTimeout(() => finish(false), ms || 20000);
  });
  if (typeof window !== 'undefined') {
    window.daftarShared = (ok) => { if (shareWaiter) shareWaiter(ok === true); };
  }

  const shareViaPhone = (payload) => new Promise((resolve) => {
    const settled = waitShared(20000);
    try {
      if (payload.file && typeof Native.shareFile === 'function') {
        Native.shareFile(payload.file.name, payload.file.mime, payload.file.base64, payload.text || '');
      } else {
        Native.shareText(payload.text || '');
      }
    } catch (e) {
      if (shareWaiter) shareWaiter(false);
    }
    settled.then(resolve);
  });

  const shareViaBrowser = async (payload) => {
    try {
      if (payload.file && navigator.canShare) {
        const bin = atob(payload.file.base64);
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        const f = new File([bytes], payload.file.name, { type: payload.file.mime });
        if (navigator.canShare({ files: [f] })) {
          await navigator.share({ files: [f], text: payload.text || '' });
          return true;
        }
      }
      await navigator.share({ text: payload.text || '' });
      return true;
    } catch (e) {
      return false;
    }
  };

  /* بيرجع {opened:true} بس لما الشيت يفتح فعلًا. غير كده بيرمي، ومفيش حاجة بتتسجل */
  const send = async (payload) => {
    const how = route();
    if (!how) throw new Error('no-share');
    const ok = how === 'phone' ? await shareViaPhone(payload) : await shareViaBrowser(payload);
    if (!ok) throw new Error('share-failed');
    return { opened: true, how };
  };

  const backend = {
    get ready() { return !!route(); },
    get provider() { return route(); },
    send,
    sendShare: send
  };

  const makeId = () => {
    const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let out = '';
    const rnd = (window.crypto && window.crypto.getRandomValues)
      ? Array.from(window.crypto.getRandomValues(new Uint8Array(8)))
      : Array.from({ length: 8 }, () => Math.floor(Math.random() * 256));
    rnd.forEach((n) => { out += alphabet[n % alphabet.length]; });
    return 'ing-' + out.slice(0, 8);
  };

  const load = async () => {
    if (loaded) return store;
    try {
      const acc = await DB.get('meta', 'account');
      if (acc && acc.v && acc.v.id) { store.id = acc.v.id; store.name = acc.v.name || ''; }
      else {
        store.id = makeId();
        await DB.put('meta', { k: 'account', v: { id: store.id, name: store.name, at: new Date().toISOString() } });
      }
      const sh = await DB.get('meta', 'share');
      if (sh && sh.v) {
        store.outbox = Array.isArray(sh.v.outbox) ? sh.v.outbox : [];
      }
    } catch (e) { /* a browser with no storage still shows the ID */ }
    loaded = true;
    return store;
  };

  const save = async () => {
    await DB.put('meta', { k: 'share', v: { outbox: store.outbox } });
  };

  /* wiping the device clears what this store held in memory too, so an old
     outbox can never be written back after the wipe */
  const reset = () => {
    store.id = '';
    store.name = '';
    store.outbox = [];
    loaded = false;
  };

  /* النسخ بيتقال عليه «اتنسخ» بس لما النسخ ينجح فعلاً. قبل كده كان بيرجع
     نجاح بمجرد ما النداء اتبعت، ولو المتصفح رفض كان الكلام غلط */
  const copyText = async (text) => {
    try {
      if (Native && typeof Native.copyText === 'function') { Native.copyText(text); return true; }
    } catch (e) { /* fall through */ }
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) { await navigator.clipboard.writeText(text); return true; }
    } catch (e) { /* fall through */ }
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(ta);
      return !!ok;
    } catch (e) { return false; }
  };

  /* every file and folder that lives inside the app, ready to be picked */
  const pickable = (S) => {
    const folders = (S.folders || []).map((f) => ({
      key: 'folder:' + f.id,
      kind: 'folder',
      name: f.name,
      meta: recs((S.entries || []).filter((e) => e.folderId === f.id).length)
    }));
    const files = [];
    (S.entries || []).forEach((e) => {
      (e.docs || []).forEach((d) => files.push({ key: 'doc:' + d.id, kind: 'file', name: d.name, meta: (d.ext || '').toUpperCase() + ' · ' + (e.title || '') }));
      (e.photos || []).forEach((p, i) => files.push({ key: 'photo:' + p, kind: 'file', name: (e.title || 'صورة') + ' — صورة ' + (i + 1), meta: 'صورة · ' + U.fmtDate(e.date) }));
    });
    return { folders, files };
  };

  /* ---------- اللي بيتبعت فعلًا ---------- */

  const MIME = {
    pdf: 'application/pdf',
    xls: 'application/vnd.ms-excel',
    xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    xlsm: 'application/vnd.ms-excel.sheet.macroEnabled.12',
    xlsb: 'application/vnd.ms-excel.sheet.binary.macroEnabled.12'
  };
  /* فوق كده الرسالة بتتقّل على الموبايل، فبنسيب الملف ونبعت الكلام عنه */
  const MAX_SHARE_B64 = 14000000;

  const idLine = () => (store.id ? 'من Ingobia — الـID بتاعي: ' + store.id : 'من Ingobia');
  /* العدّ بالمصري: واحد، اتنين، من ٣ لـ١٠، وأكتر من كده */
  const recs = (n) => (n === 1 ? 'سجل واحد' : n === 2 ? 'سجلين' : n <= 10 ? n + ' سجلات' : n + ' سجل');
  const things = (n) => (n === 1 ? 'حاجة واحدة' : n === 2 ? 'حاجتين' : n <= 10 ? n + ' حاجات' : n + ' حاجة');

  /* ملف واحد بعينه: بيتسلّم نفسه، مش وصفه */
  const singleFile = (S, key) => {
    const parts = String(key || '').split(':');
    const kind = parts[0];
    const id = parts.slice(1).join(':');
    try {
      if (kind === 'doc') {
        let doc = null;
        (S.entries || []).forEach((e) => (e.docs || []).forEach((d) => { if (d.id === id) doc = d; }));
        if (!doc) return null;
        if (!Native || typeof Native.docBase64 !== 'function') return null;
        const b64 = Native.docBase64(id, doc.ext || '') || '';
        if (!b64 || b64.length > MAX_SHARE_B64) return null;
        return {
          name: doc.name || (id + '.' + (doc.ext || '')),
          mime: MIME[String(doc.ext || '').toLowerCase()] || 'application/octet-stream',
          base64: b64
        };
      }
      if (kind === 'photo') {
        if (!Native || typeof Native.photoBase64 !== 'function') return null;
        const b64 = Native.photoBase64(id) || '';
        if (!b64 || b64.length > MAX_SHARE_B64) return null;
        let title = 'صورة';
        (S.entries || []).forEach((e) => { if ((e.photos || []).indexOf(id) > -1) title = e.title || title; });
        return { name: String(title).replace(/[\\/:*?"<>|]/g, ' ') + '.jpg', mime: 'image/jpeg', base64: b64 };
      }
    } catch (e) { return null; }
    return null;
  };

  /* مصاريف فترة: الإجمالي وسطر لكل سجل، نص عربي يتقرا في أي تطبيق */
  const expensesPayload = (S, range) => {
    const keys = rangeKeys(S, range);
    const rows = (S.entries || [])
      .filter((e) => keys.indexOf(String(e.date || '').slice(0, 7)) > -1)
      .sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
    const rl = (RANGES.filter((r) => r.id === range)[0] || {}).label || '';
    const total = Math.round(rows.reduce((s, e) => s + (Number(e.amount) || 0), 0) * 100) / 100;
    const lines = [];
    lines.push('مصاريف ' + (range === 'all' ? 'كل الشهور' : rl) + ' — ' + recs(rows.length));
    lines.push('الإجمالي: ' + U.moneyNum(total) + ' ج.م');
    lines.push('');
    rows.forEach((e) => {
      const f = (S.folders || []).filter((x) => x.id === e.folderId)[0];
      lines.push(U.fmtShort(e.date) + ' · ' + (e.title || 'بدون اسم') + ' · ' + U.moneyNum(Number(e.amount) || 0) + ' ج.م' + (f ? ' · ' + f.name : ''));
    });
    lines.push('');
    lines.push(idLine());
    return { text: lines.join('\n'), file: null, count: rows.length, total };
  };

  /* ملفات وفولدرات: الملف الواحد بيتبعت نفسه، وأكتر من واحد بيتبعتوا في رسالة */
  const filesPayload = (S, keys) => {
    const list = Array.isArray(keys) ? keys : Array.from(keys || []);
    const one = list.length === 1 ? singleFile(S, list[0]) : null;
    if (one) return { text: idLine(), file: one, count: 1 };
    const { folders, files } = pickable(S);
    const all = folders.concat(files).filter((it) => list.indexOf(it.key) > -1);
    const lines = ['من Ingobia — ' + things(all.length)];
    all.forEach((it) => {
      if (it.kind === 'folder') {
        const f = (S.folders || []).filter((x) => 'folder:' + x.id === it.key)[0];
        const inside = (S.entries || []).filter((e) => e.folderId === (f || {}).id);
        lines.push('فولدر «' + it.name + '» — ' + recs(inside.length));
        inside.slice(0, 30).forEach((e) => {
          lines.push('   ' + U.fmtShort(e.date) + ' · ' + (e.title || 'بدون اسم') + ' · ' + U.moneyNum(Number(e.amount) || 0) + ' ج.م');
        });
        if (inside.length > 30) lines.push('   و' + (inside.length - 30) + ' كمان');
      } else {
        lines.push('• ' + it.name + ' — ' + it.meta);
      }
    });
    lines.push('');
    lines.push(idLine());
    return { text: lines.join('\n'), file: null, count: all.length };
  };

  /* ---------- the panels ---------- */
  const esc = (v) => U.esc(v);
  const when = (iso) => { try { return U.fmtDate(String(iso).slice(0, 10)); } catch (e) { return ''; } };

  const accountSheet = (S) => {
    const id = store.id || '—';
    const outbox = store.outbox.slice().reverse();
    return `<div class="acct">
      <div class="acct-head">
        <div class="acct-avatar">${esc((store.name || 'أ').slice(0, 1))}</div>
        <div>
          <div class="acct-name">${esc(store.name || 'حسابك')}</div>
          <div class="acct-id num" dir="ltr">${esc(id)}</div>
        </div>
      </div>
      <button class="btn btn-sm btn-block" type="button" data-act="copyId">انسخ الـID</button>
      <p class="hint">الـID بتاعك. اكتبه مع اللي بتبعته، واللي يستلمه يعرف إنه منك.</p>
    </div>
    <div class="section-head" style="margin-top:16px"><h2>اللي بعتّه</h2><span class="tiny">${outbox.length ? outbox.length + ' حاجة' : ''}</span></div>
    ${outbox.length ? `<div class="card" style="padding:6px 16px"><div class="rows">${outbox.map((it) => `<div class="row"><span class="row-main"><span class="row-title">${esc(it.name)}</span><span class="row-sub">${it.to ? 'لـ ' + esc(it.to) + ' · ' : ''}${esc(when(it.at))} · ${it.status === 'opened' ? 'فتحت مشاركة الموبايل' : 'لسه ما اتبعتش'}</span></span></div>`).join('')}</div></div>`
      : `<div class="card" style="padding:16px 17px"><p class="tiny">لسه مبعتّش حاجة من هنا.</p></div>`}
    <p class="hint" style="margin-top:14px">الإرسال بيمشي بمشاركة الموبايل اللي في تليفونك: انت اللي بتختار التطبيق واللي هتبعته. والملفات اللي حد يبعتهالك بتفتحها من واتساب أو أي تطبيق، وتشاركها على Ingobia عشان تتحفظ مع سجلاتك.</p>`;
  };

  const RANGES = [
    { id: 'month', label: 'الشهر ده' },
    { id: '2', label: 'آخر شهرين' },
    { id: '3', label: 'آخر تلاتة' },
    { id: 'all', label: 'كل الشهور' }
  ];

  /* the months a range covers, newest first */
  const rangeKeys = (S, range) => {
    const keys = Array.from(new Set((S.entries || []).map((e) => String(e.date || '').slice(0, 7)))).filter(Boolean).sort().reverse();
    if (range === 'all') return keys;
    if (range === 'month') return keys.slice(0, 1);
    return keys.slice(0, Number(range) || 1);
  };

  const shareSheet = (S, sel, opts) => {
    const o = opts || {};
    const mode = o.mode === 'files' ? 'files' : 'expenses';
    const range = o.range || 'month';
    const keys = rangeKeys(S, range);
    const picked = (S.entries || []).filter((e) => keys.indexOf(String(e.date || '').slice(0, 7)) > -1);
    const { folders, files } = pickable(S);
    const chosen = (k) => (sel && sel.has(k) ? ' on' : '');
    const item = (it) => `<button class="shareitem${chosen(it.key)}" type="button" data-act="sharePick" data-id="${esc(it.key)}">
        <span class="share-ico">${it.kind === 'folder' ? V.icon.folder : V.icon.receipt}</span>
        <span class="share-main"><span class="share-name">${esc(it.name)}</span><span class="share-meta">${esc(it.meta)}</span></span>
        <span class="share-check">${chosen(it.key) ? '✓' : ''}</span>
      </button>`;
    const count = mode === 'files' ? (sel ? sel.size : 0) : picked.length;
    const label = mode === 'files'
      ? (count ? 'ابعت ' + things(count) : 'اختار حاجة')
      : (count ? 'ابعت مصاريف ' + recs(count) : 'مفيش مصاريف في الفترة دي');
    const myId = store.id || '';
    const ready = backend.ready;
    return `<div class="field" style="margin-top:0">
      <label for="s-to">تبعت لمين؟ (لو حبيت)</label>
      <input class="input" id="s-to" name="to" placeholder="اسمه أو الـID بتاعه" autocomplete="off">
      <div class="idline">
        <span class="tiny">الـID بتاعك:</span>
        <span class="acct-id num" dir="ltr" id="myIdShare">${esc(myId || '—')}</span>
        ${myId ? `<button class="btn btn-sm" type="button" data-act="copyId">انسخه</button>` : ''}
      </div>
      <p class="hint">هتفتح مشاركة الموبايل وانت تختار التطبيق واللي هتبعته. الاسم اللي تكتبه هنا هيتكتب جوه الرسالة.</p>
    </div>
    <div class="field"><label>تبعت إيه؟</label>
      <div class="segmented">
        <button class="seg${mode === 'expenses' ? ' on' : ''}" type="button" data-act="shareMode" data-id="expenses">مصاريف</button>
        <button class="seg${mode === 'files' ? ' on' : ''}" type="button" data-act="shareMode" data-id="files">ملفات وفولدرات</button>
      </div>
    </div>
    ${mode === 'expenses' ? `<div class="field"><label>أنهي فترة؟</label>
      <div class="chips" style="flex-wrap:wrap">${RANGES.map((r) => `<button class="chip${range === r.id ? ' on' : ''}" type="button" data-act="shareRange" data-id="${r.id}">${r.label}</button>`).join('')}</div>
      <p class="hint">${keys.length ? keys.map((k) => esc(Reports.label(k))).join(' · ') + ' — ' + recs(picked.length) : 'مفيش سجلات في الفترة دي.'}</p>
    </div>` : `<div class="field"><label>اختار من اللي جوه التطبيق</label>
      ${folders.length ? `<div class="sharegroup"><span class="tiny">فولدرات</span>${folders.map(item).join('')}</div>` : ''}
      ${files.length ? `<div class="sharegroup"><span class="tiny">ملفات</span>${files.map(item).join('')}</div>` : ''}
      ${!folders.length && !files.length ? `<p class="hint">لسه مفيش ملفات ولا فولدرات. سجّل فاتورة وصوّرها الأول.</p>` : ''}
    </div>`}
    <div class="savebar"><button class="btn btn-primary btn-save" type="button" data-act="shareSend" ${(count && ready) ? '' : 'disabled'}>${ready ? label : 'المشاركة مش شغالة هنا'}</button></div>
    <p class="hint">${ready ? 'دوس، وهتفتح مشاركة الموبايل. التطبيق مش بيبعت حاجة لوحده.' : 'المشاركة محتاجة تفتح التطبيق على الموبايل.'}</p>`;
  };

  return { store, backend, load, save, reset, copyText, pickable, makeId, accountSheet, shareSheet, rangeKeys, RANGES, expensesPayload, filesPayload, singleFile, route, send };
})();
