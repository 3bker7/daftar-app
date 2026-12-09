/* ============ sharing files with another person ============
   The UI is finished here; the way files travel is one seam: Sharing.backend.
   Nothing is sent anywhere until a provider is plugged in, and the app says so
   in words instead of pretending a file went out. */
const Sharing = (() => {
  const store = { id: '', name: '', outbox: [], inbox: [] };
  let loaded = false;

  /* the seam: replace send() when the service exists. Nothing else changes. */
  const backend = {
    ready: false,
    provider: '',
    async send() { throw new Error('not-connected'); },
    /* one seam for every kind of share: expenses over a range, or files and folders */
    async sendShare() { throw new Error('not-connected'); }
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
        store.inbox = Array.isArray(sh.v.inbox) ? sh.v.inbox : [];
      }
    } catch (e) { /* a browser with no storage still shows the ID */ }
    loaded = true;
    return store;
  };

  const save = async () => {
    await DB.put('meta', { k: 'share', v: { outbox: store.outbox, inbox: store.inbox } });
  };

  /* wiping the device clears what this store held in memory too, so an old
     outbox can never be written back after the wipe */
  const reset = () => {
    store.id = '';
    store.name = '';
    store.outbox = [];
    store.inbox = [];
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
      meta: (S.entries || []).filter((e) => e.folderId === f.id).length + ' سجل'
    }));
    const files = [];
    (S.entries || []).forEach((e) => {
      (e.docs || []).forEach((d) => files.push({ key: 'doc:' + d.id, kind: 'file', name: d.name, meta: (d.ext || '').toUpperCase() + ' · ' + (e.title || '') }));
      (e.photos || []).forEach((p, i) => files.push({ key: 'photo:' + p, kind: 'file', name: (e.title || 'صورة') + ' — صورة ' + (i + 1), meta: 'صورة · ' + U.fmtDate(e.date) }));
    });
    return { folders, files };
  };

  const recipientOk = (v) => {
    const t = String(v || '').trim();
    if (!t) return false;
    if (/^ing-[A-Z0-9]{6,10}$/i.test(t)) return true;
    return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(t);
  };

  /* ---------- the panels ---------- */
  const esc = (v) => U.esc(v);
  const when = (iso) => { try { return U.fmtDate(String(iso).slice(0, 10)); } catch (e) { return ''; } };

  const accountSheet = (S) => {
    const id = store.id || '—';
    const inbox = store.inbox.slice().reverse();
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
      <p class="hint">ده الـID اللي بتديه لأي حد عشان يبعتلك ملف. اللي يكتبه، أو يكتب إيميلك، بيوصلك هنا.</p>
    </div>
    <div class="section-head" style="margin-top:16px"><h2>وصلني</h2><span class="tiny">${inbox.length ? inbox.length + ' ملف' : ''}</span></div>
    ${inbox.length ? `<div class="card" style="padding:6px 16px"><div class="rows">${inbox.map((it) => `<div class="row"><span class="row-main"><span class="row-title">${esc(it.name)}</span><span class="row-sub">${esc(it.from || '')} · ${esc(when(it.at))}</span></span></div>`).join('')}</div></div>`
      : `<div class="card" style="padding:16px 17px"><p class="tiny">لسه مفيش حاجة وصلت. أول ما حد يبعتلك ملف، هتلاقيه هنا.</p></div>`}
    <div class="section-head" style="margin-top:16px"><h2>اللي بعتّه</h2><span class="tiny">${outbox.length ? outbox.length + ' ملف' : ''}</span></div>
    ${outbox.length ? `<div class="card" style="padding:6px 16px"><div class="rows">${outbox.map((it) => `<div class="row"><span class="row-main"><span class="row-title">${esc(it.name)}</span><span class="row-sub">لـ ${esc(it.to)} · ${it.status === 'sent' ? 'اتبعت' : 'لسه ما اتبعتش'}</span></span></div>`).join('')}</div></div>`
      : `<div class="card" style="padding:16px 17px"><p class="tiny">لسه مبعتّش حاجة.</p></div>`}
    <p class="hint" style="margin-top:14px">${backend.ready ? 'المشاركة شغالة.' : 'المشاركة لسه مش شغالة: الملفات بتتسجل هنا، وبتتبعت أول ما تشتغل، ومش بتوصل لحد دلوقتي.'}</p>`;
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
      ? (count ? 'ابعت ' + count + (count === 1 ? ' حاجة' : ' حاجات') : 'اختار حاجة')
      : (count ? 'ابعت مصاريف ' + count + (count === 1 ? ' سجل' : ' سجلات') : 'مفيش مصاريف في الفترة دي');
    const myId = store.id || '';
    return `<div class="field" style="margin-top:0">
      <label for="s-to">تبعت لمين؟</label>
      <input class="input" id="s-to" name="to" placeholder="الـID بتاعه، أو إيميله" autocomplete="off" dir="ltr">
      <div class="idline">
        <span class="tiny">الـID بتاعك:</span>
        <span class="acct-id num" dir="ltr" id="myIdShare">${esc(myId || '—')}</span>
        ${myId ? `<button class="btn btn-sm" type="button" data-act="copyId">انسخه</button>` : ''}
      </div>
      <p class="hint">اكتب الـID اللي وصلك منه (زي ing-…) أو إيميله.</p>
    </div>
    <div class="field"><label>تبعت إيه؟</label>
      <div class="segmented">
        <button class="seg${mode === 'expenses' ? ' on' : ''}" type="button" data-act="shareMode" data-id="expenses">مصاريف</button>
        <button class="seg${mode === 'files' ? ' on' : ''}" type="button" data-act="shareMode" data-id="files">ملفات وفولدرات</button>
      </div>
    </div>
    ${mode === 'expenses' ? `<div class="field"><label>أنهي فترة؟</label>
      <div class="chips" style="flex-wrap:wrap">${RANGES.map((r) => `<button class="chip${range === r.id ? ' on' : ''}" type="button" data-act="shareRange" data-id="${r.id}">${r.label}</button>`).join('')}</div>
      <p class="hint">${keys.length ? keys.map((k) => esc(Reports.label(k))).join(' · ') + ' — ' + picked.length + ' سجل' : 'مفيش سجلات في الفترة دي.'}</p>
    </div>` : `<div class="field"><label>اختار من اللي جوه التطبيق</label>
      ${folders.length ? `<div class="sharegroup"><span class="tiny">فولدرات</span>${folders.map(item).join('')}</div>` : ''}
      ${files.length ? `<div class="sharegroup"><span class="tiny">ملفات</span>${files.map(item).join('')}</div>` : ''}
      ${!folders.length && !files.length ? `<p class="hint">لسه مفيش ملفات ولا فولدرات. سجّل فاتورة وصوّرها الأول.</p>` : ''}
    </div>`}
    <div class="savebar"><button class="btn btn-primary btn-save" type="button" data-act="shareSend" ${(count && backend.ready) ? '' : 'disabled'}>${backend.ready ? label : 'المشاركة مش شغالة لسه'}</button></div>
    <p class="hint">${backend.ready ? '' : 'المشاركة لسه مش شغالة، فالبعثة بتتسجل عندك ومش بتوصل لحد.'}</p>`;
  };

  return { store, backend, load, save, reset, copyText, pickable, recipientOk, makeId, accountSheet, shareSheet, rangeKeys, RANGES };
})();
