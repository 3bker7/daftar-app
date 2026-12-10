/* ============ helpers ============ */
const U = (() => {
  const nf = new Intl.NumberFormat('ar-EG-u-nu-latn', { maximumFractionDigits: 2 });
  const dLong = new Intl.DateTimeFormat('ar-EG-u-nu-latn', { day: 'numeric', month: 'long', year: 'numeric' });
  const dShort = new Intl.DateTimeFormat('ar-EG-u-nu-latn', { day: 'numeric', month: 'short' });
  const dMonth = new Intl.DateTimeFormat('ar-EG-u-nu-latn', { month: 'long', year: 'numeric' });
  const dWeek = new Intl.DateTimeFormat('ar-EG-u-nu-latn', { weekday: 'long', day: 'numeric', month: 'long' });

  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  /* العرض بالجنيه الصح: الكسور بتتقرب لأقرب جنيه، والقيمة الأصلية زي ما هي في التخزين */
  const money = (n) => (n == null || isNaN(n) ? '—' : nf.format(Math.round(Number(n))) + ' ج.م');
  const moneyNum = (n) => (n == null || isNaN(n) ? '—' : nf.format(Math.round(Number(n))));
  /* الرقم زي ما هو، من غير فواصل: اللي بيتحط في خانة type=number لازم يكون كده،
     لأن الخانة بترفض «1,500» وتفضل فاضية والسجل بيتحفظ بصفر */
  const plainNum = (n) => (n == null || n === '' || isNaN(Number(n)) ? '' : String(Number(n)));
  /* الأرقام العربية-الهندية والفارسية بقت أرقام */
  const digits = (v) => String(v == null ? '' : v)
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)));

  /* التاريخ لازم يكون بصيغة 2026-12-09. أي حاجة تانية بترجع تاريخ النهاردة،
     لأن Intl بترمي على تاريخ غلط والشاشة تفضل فاضية */
  const parseISO = (iso) => {
    const m = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(String(iso == null ? '' : iso).trim());
    if (!m) {
      const now = new Date();
      return new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12, 0, 0);
    }
    return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 12, 0, 0);
  };
  const toISO = (dt) => {
    const y = dt.getFullYear();
    const m = String(dt.getMonth() + 1).padStart(2, '0');
    const d = String(dt.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  };
  const todayISO = () => toISO(new Date());
  const fmtDate = (iso) => (iso ? dLong.format(parseISO(iso)) : '—');
  const fmtShort = (iso) => (iso ? dShort.format(parseISO(iso)) : '—');
  const fmtMonth = (iso) => (iso ? dMonth.format(parseISO(iso)) : '—');
  const fmtWeek = (iso) => (iso ? dWeek.format(parseISO(iso)) : '—');
  const dayDiff = (a, b) => Math.round((parseISO(b) - parseISO(a)) / 86400000);
  const addDays = (iso, n) => { const d = parseISO(iso); d.setDate(d.getDate() + n); return toISO(d); };
  const addMonths = (iso, n) => {
    const d = parseISO(iso);
    const day = d.getDate();
    d.setDate(1);
    d.setMonth(d.getMonth() + n);
    const last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
    d.setDate(Math.min(day, last));
    return toISO(d);
  };
  const addYears = (iso, n) => addMonths(iso, n * 12);
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

  const dayWord = (n) => (n === 1 ? 'يوم' : n === 2 ? 'يومين' : n <= 10 ? `${n} أيام` : `${n} يوم`);
  const dueText = (iso) => {
    const d = dayDiff(todayISO(), iso);
    if (d === 0) return 'النهاردة';
    if (d === 1) return 'بكرة';
    if (d === 2) return 'بعد بكرة';
    if (d > 0) return `فاضل ${dayWord(d)} على الميعاد`;
    return `متأخر ${dayWord(Math.abs(d))} عن الميعاد`;
  };

  const download = (blob, filename) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  };

  /* one line that answers: is my data safe, and since when?
     the manual export and the weekly automatic copy both count. */
  const backupState = (manual, auto, today) => {
    const now = today || todayISO();
    const ok = (x) => /^\d{4}-\d{2}-\d{2}$/.test(String(x || ''));
    const dates = [manual, auto && auto.lastAuto].filter(ok).sort();
    if (!dates.length) return { latest: null, days: null, stale: true, never: true, text: 'لسه مفيش نسخة احتياطية' };
    const latest = dates[dates.length - 1];
    const days = Math.max(0, dayDiff(latest, now));
    return {
      latest, days, stale: days >= 7, never: false,
      text: days === 0 ? 'آخر نسخة النهاردة' : `آخر نسخة ${fmtShort(latest)} · بقالها ${dayWord(days)}`
    };
  };

  return { esc, money, moneyNum, plainNum, digits, dayWord, parseISO, toISO, todayISO, fmtDate, fmtShort, fmtMonth, fmtWeek, dayDiff, addDays, addMonths, addYears, uid, dueText, download, backupState };
})();

/* ============ platform ============ */
const Native = (typeof window !== 'undefined' && window.Android && typeof window.Android.dataLoad === 'function') ? window.Android : null;

/* ============ limits (one place) ============ */
const Lim = (() => {
  let l = null;
  try { if (Native && typeof Native.limits === 'function') l = JSON.parse(Native.limits()); } catch (e) { l = null; }
  return l || { maxBytes: 30 * 1024 * 1024, maxMB: 30, formats: ['jpg', 'jpeg', 'png', 'webp', 'gif', 'bmp', 'heic', 'heif', 'pdf', 'xls', 'xlsx', 'xlsm', 'xlsb'] };
})();

/* ============ storage ============ */
const LocalDB = (() => {
  /* --- inside the Android app: files owned by the app, through the bridge --- */
  if (Native) {
    const mem = { entries: [], folders: [], plans: [], meta: [], customers: [], companyPlans: [], items: [], stockMoves: [], returns: [], priceHistory: [], imports: [], tasks: [], trash: [], notes: [] };
    let ready = null;
    const keyOf = (store) => (store === 'meta' ? 'k' : 'id');
    /* One rule, and it is the one that keeps his money safe: the app never writes
       over a store it could not read. A failed read used to look like an empty app,
       and the next save then put that emptiness on the phone. Now a failed read
       stops every write until it is read properly. */
    const guard = { state: 'new' };
    /* what the phone already has, per store: a save that would write the same
       bytes is not a save at all (no file write, no backup copy, no fsync) */
    const lastJson = {};
    const loadAll = () => {
      if (!ready) {
        ready = new Promise((res) => {
          let data = null;
          for (let attempt = 0; attempt < 3 && !data; attempt++) {
            try {
              const raw = Native.dataLoad();
              data = JSON.parse(raw || '{}');
              if (!data || typeof data !== 'object') data = null;
            } catch (e) { data = null; }
          }
          if (!data) { guard.state = 'failed'; res(); return; }
          const bad = Array.isArray(data._bad) ? data._bad.filter((k) => typeof k === 'string') : [];
          /* Java بترجّع نص كل ملف زي ما هو، والفك بيحصل هنا مرة واحدة */
          Object.keys(mem).forEach((k) => {
            const v = data[k];
            if (typeof v === 'string') {
              try {
                const arr = JSON.parse(v);
                if (Array.isArray(arr)) { mem[k] = arr; lastJson[k] = v; } else bad.push(k);
              } catch (e) { bad.push(k); }
            } else if (Array.isArray(v)) { mem[k] = v; }
          });
          guard.state = bad.length ? 'failed' : 'ok';
          guard.bad = bad;
          guard.restored = Array.isArray(data._restored) ? data._restored : [];
          res();
        });
      }
      return ready;
    };
    const persist = (store) => {
      if (guard.state !== 'ok') {
        if (typeof window !== 'undefined' && window.daftarSaveFailed) window.daftarSaveFailed();
        return false;
      }
      let json = '';
      try { json = JSON.stringify(mem[store] || []); } catch (e) { json = ''; }
      if (json && lastJson[store] === json) return true;
      let ok = false;
      try { ok = Native.dataSave(store, json) !== false; } catch (e) { ok = false; }
      if (ok) lastJson[store] = json;
      else if (typeof window !== 'undefined' && window.daftarSaveFailed) window.daftarSaveFailed();
      return ok;
    };
    const retry = () => { ready = null; guard.state = 'new'; guard.bad = []; guard.restored = []; Object.keys(lastJson).forEach((k) => { delete lastJson[k]; }); };
    return {
      native: true,
      guard,
      retry,
      async getAll(s) { await loadAll(); return (mem[s] || []).slice(); },
      async get(s, k) { await loadAll(); return (mem[s] || []).find((x) => x[keyOf(s)] === k); },
      async put(s, v) {
        await loadAll();
        const key = keyOf(s);
        const list = mem[s] || (mem[s] = []);
        const i = list.findIndex((x) => x[key] === v[key]);
        const before = i >= 0 ? list[i] : null;
        if (i >= 0) list[i] = v; else list.push(v);
        const ok = persist(s);
        /* the write is reported honestly: a failed save leaves memory matching what is on the phone */
        if (!ok) { if (i >= 0) list[i] = before; else list.pop(); }
        return ok;
      },
      async del(s, k) {
        await loadAll();
        const key = keyOf(s);
        const list = mem[s] || [];
        const i = list.findIndex((x) => x[key] === k);
        if (i < 0) return true;
        const before = list[i];
        mem[s] = list.filter((x) => x[key] !== k);
        const ok = persist(s);
        if (!ok) mem[s].splice(i, 0, before);
        return ok;
      },
      async clear(s) { await loadAll(); const before = mem[s] || []; mem[s] = []; const ok = persist(s); if (!ok) mem[s] = before; return ok; }
    };
  }

  /* --- in a browser: IndexedDB on the device --- */
  let dbp = null;
  const open = () => {
    if (dbp) return dbp;
    dbp = new Promise((res, rej) => {
      const req = indexedDB.open('daftar', 10);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains('entries')) db.createObjectStore('entries', { keyPath: 'id' });
        if (!db.objectStoreNames.contains('folders')) db.createObjectStore('folders', { keyPath: 'id' });
        if (!db.objectStoreNames.contains('photos')) db.createObjectStore('photos', { keyPath: 'id' });
        if (!db.objectStoreNames.contains('plans')) db.createObjectStore('plans', { keyPath: 'id' });
        if (!db.objectStoreNames.contains('meta')) db.createObjectStore('meta', { keyPath: 'k' });
        if (!db.objectStoreNames.contains('customers')) db.createObjectStore('customers', { keyPath: 'id' });
        if (!db.objectStoreNames.contains('companyPlans')) db.createObjectStore('companyPlans', { keyPath: 'id' });
        if (!db.objectStoreNames.contains('items')) db.createObjectStore('items', { keyPath: 'id' });
        if (!db.objectStoreNames.contains('returns')) db.createObjectStore('returns', { keyPath: 'id' });
        if (!db.objectStoreNames.contains('priceHistory')) db.createObjectStore('priceHistory', { keyPath: 'id' });
        if (!db.objectStoreNames.contains('stockMoves')) db.createObjectStore('stockMoves', { keyPath: 'id' });
        if (!db.objectStoreNames.contains('imports')) db.createObjectStore('imports', { keyPath: 'id' });
        if (!db.objectStoreNames.contains('files')) db.createObjectStore('files', { keyPath: 'id' });
        if (!db.objectStoreNames.contains('books')) db.createObjectStore('books', { keyPath: 'id' });
        if (!db.objectStoreNames.contains('storeInvoices')) db.createObjectStore('storeInvoices', { keyPath: 'id' });
        if (!db.objectStoreNames.contains('recurring')) db.createObjectStore('recurring', { keyPath: 'id' });
        if (!db.objectStoreNames.contains('invoices')) db.createObjectStore('invoices', { keyPath: 'id' });
        if (!db.objectStoreNames.contains('tasks')) db.createObjectStore('tasks', { keyPath: 'id' });
        if (!db.objectStoreNames.contains('trash')) db.createObjectStore('trash', { keyPath: 'id' });
        if (!db.objectStoreNames.contains('notes')) db.createObjectStore('notes', { keyPath: 'id' });
      };
      req.onsuccess = () => res(req.result);
      req.onerror = () => rej(req.error);
    });
    return dbp;
  };
  const run = async (store, mode, fn) => {
    const db = await open();
    return new Promise((res, rej) => {
      const tx = db.transaction(store, mode);
      const st = tx.objectStore(store);
      let req;
      try { req = fn(st); } catch (e) { rej(e); return; }
      tx.oncomplete = () => res(req ? req.result : undefined);
      tx.onerror = () => rej(tx.error);
      tx.onabort = () => rej(tx.error);
    });
  };
  return {
    native: false,
    /* a browser read that throws is reported by the caller; there is no
       half-empty memory here, so the guard stays open */
    guard: { state: 'ok', bad: [], restored: [] },
    retry: () => {},
    getAll: (s) => run(s, 'readonly', (st) => st.getAll()),
    get: (s, k) => run(s, 'readonly', (st) => st.get(k)),
    put: (s, v) => run(s, 'readwrite', (st) => st.put(v)),
    del: (s, k) => run(s, 'readwrite', (st) => st.delete(k)),
    clear: (s) => run(s, 'readwrite', (st) => st.clear())
  };
})();

/* ============ where data lives: device, cloud, or both ============
   Every read and write in the app goes through DB. DB hands it to the stores that
   are switched on. Adding a cloud store means filling in CloudStore and flipping
   ready to true; no screen changes. */
const CloudStore = {
  name: 'cloud',
  ready: false,           /* stays false until a provider is chosen and signed in */
  async getAll() { throw new Error('cloud not configured'); },
  async get() { throw new Error('cloud not configured'); },
  async put() { throw new Error('cloud not configured'); },
  async del() { throw new Error('cloud not configured'); },
  async clear() { throw new Error('cloud not configured'); }
  /* later: putFile(kind, id, ext), getFile(kind, id, ext), delFile(kind, id, ext) for photos and documents */
};

const Router = (() => {
  const state = { wanted: 'local' };   /* what he picked: local | cloud | both */
  const effective = () => (CloudStore.ready ? state.wanted : 'local');
  const LOCAL_ONLY_META = ['storageMode'];   /* the setting itself always lives on the device */
  const useCloud = (s, k) => CloudStore.ready && state.wanted !== 'local' && !(s === 'meta' && LOCAL_ONLY_META.includes(k));
  const readFrom = (s, k) => (CloudStore.ready && state.wanted === 'cloud' && !(s === 'meta' && LOCAL_ONLY_META.includes(k)) ? CloudStore : LocalDB);
  const writeLocal = () => !CloudStore.ready || state.wanted !== 'cloud';
  return {
    native: LocalDB.native,
    state, effective,
    setWanted(m) { state.wanted = ['local', 'cloud', 'both'].includes(m) ? m : 'local'; },
    getAll(s) { return readFrom(s).getAll(s); },
    get(s, k) { return readFrom(s, k).get(s, k); },
    /* every write reports whether the device took it, so a caller can undo its own work */
    async put(s, v) {
      const key = s === 'meta' ? v.k : null;
      let ok = true;
      if (writeLocal() || (s === 'meta' && LOCAL_ONLY_META.includes(key))) { const r = await LocalDB.put(s, v); if (r === false) ok = false; }
      if (useCloud(s, key)) await CloudStore.put(s, v);
      if (!ok && typeof window !== 'undefined' && typeof window.daftarSaveFailed === 'function') window.daftarSaveFailed();
      return ok;
    },
    async del(s, k) {
      let ok = true;
      if (writeLocal() || (s === 'meta' && LOCAL_ONLY_META.includes(k))) { const r = await LocalDB.del(s, k); if (r === false) ok = false; }
      if (useCloud(s, k)) await CloudStore.del(s, k);
      return ok;
    },
    async clear(s) {
      let ok = true;
      if (writeLocal()) { const r = await LocalDB.clear(s); if (r === false) ok = false; }
      if (useCloud(s)) await CloudStore.clear(s);
      return ok;
    }
  };
})();
const DB = Router;

/* ============ photos ============ */
const Photos = (() => {
  const cache = new Map();

  /* الصورة بتتقفل دايمًا، حتى لو الرسم على الكانفس فشل: من غير كده كل صورة
     بتسيب صورة مفتوحة في الذاكرة، ومع كام صورة ورا بعض التطبيق بيتقل. */
  const compress = async (file, maxDim = 1700, quality = 0.82) => {
    let bmp = null;
    try {
      bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
      const scale = Math.min(1, maxDim / Math.max(bmp.width, bmp.height));
      const w = Math.max(1, Math.round(bmp.width * scale));
      const h = Math.max(1, Math.round(bmp.height * scale));
      const cv = document.createElement('canvas');
      cv.width = w; cv.height = h;
      cv.getContext('2d').drawImage(bmp, 0, 0, w, h);
      const blob = await new Promise((r) => cv.toBlob(r, 'image/jpeg', quality));
      return blob || file;
    } catch (e) {
      return file;
    } finally {
      if (bmp && bmp.close) { try { bmp.close(); } catch (e) { /* already closed */ } }
    }
  };

  /* الجسر ممكن يكون موجود وقت التشغيل (تطبيق أندرويد) أو لأ (متصفح). لو
     photoSave رجّع مسار فاضي، الصورة مكتوبتش: بنرمي خطأ بدل ما نرجّع رقم
     لصورة مش موجودة، عشان السجل مايشاورش على حاجة مالهاش ملف. */
  const bridge = () => {
    if (Native) return Native;
    if (typeof window !== 'undefined' && window.Android && typeof window.Android.photoSave === 'function') return window.Android;
    return null;
  };

  const saveNative = (id, b64) => {
    const nb = bridge();
    if (!nb) throw new Error('noBridge');
    let path = '';
    try { path = nb.photoSave(id, b64); } catch (e) { path = ''; }
    if (!path) throw new Error('photo');
    cache.set(id, path);
    return id;
  };

  const toDataURL = (blob) => new Promise((res) => {
    const fr = new FileReader();
    fr.onload = () => res(fr.result);
    fr.readAsDataURL(blob);
  });

  if (Native) {
    return {
      async add(file) {
        const blob = await compress(file);
        const dataUrl = await toDataURL(blob);
        return saveNative(U.uid(), String(dataUrl).split(',')[1] || '');
      },
      url(id) { return id ? (cache.get(id) || Native.photoPath(id)) : ''; },
      remove(id) {
        if (!id) return;
        cache.delete(id);
        try { Native.photoDelete(id); } catch (e) { /* ignore */ }
      },
      hydrate() {
        document.querySelectorAll('[data-photo]').forEach((el) => {
          const id = el.getAttribute('data-photo');
          if (!id) return;
          el.src = cache.get(id) || Native.photoPath(id);
        });
      },
      async toBase64(id) { return id ? Native.photoBase64(id) : ''; },
      async fromBase64(id, b64) { return saveNative(id, b64); }
    };
  }

  const add = async (file) => {
    const blob = await compress(file);
    const id = U.uid();
    const nb = bridge();
    if (nb) return saveNative(id, String(await toDataURL(blob)).split(',')[1] || '');
    if (await DB.put('photos', { id, blob, size: blob.size, type: blob.type }) === false) throw new Error('photo');
    return id;
  };

  const url = (id) => (id ? (cache.get(id) || '') : '');

  const remove = async (id) => {
    if (!id) return;
    if (cache.has(id)) { URL.revokeObjectURL(cache.get(id)); cache.delete(id); }
    await DB.del('photos', id);
  };

  const fromDataURL = async (dataUrl) => {
    const r = await fetch(dataUrl);
    return r.blob();
  };

  /* رابط واحد لكل صورة: لو صورتين طلبوا نفس الرقم في نفس اللحظة، واحد بس
     بيتخزن والتاني بيترجع رابطه، وإلا كل فتح كان بيسيب رابط شغال في الذاكرة */
  const loading = new Map();
  const hydrate = () => {
    document.querySelectorAll('[data-photo]').forEach((el) => {
      const id = el.getAttribute('data-photo');
      if (!id) return;
      if (cache.has(id)) { el.src = cache.get(id); return; }
      if (!loading.has(id)) {
        const p = DB.get('photos', id).then((rec) => {
          loading.delete(id);
          if (!rec) return '';
          const u = URL.createObjectURL(rec.blob);
          if (cache.has(id)) { URL.revokeObjectURL(u); return cache.get(id); }
          cache.set(id, u);
          return u;
        }, () => { loading.delete(id); return ''; });
        loading.set(id, p);
      }
      loading.get(id).then((u) => { if (u && el.isConnected !== false) el.src = u; });
    });
  };

  return {
    add, url, remove, hydrate, toDataURL, fromDataURL,
    async toBase64(id) {
      const rec = await DB.get('photos', id);
      if (!rec) return '';
      const dataUrl = await toDataURL(rec.blob);
      return String(dataUrl).split(',')[1] || '';
    },
    /* نوع الصورة الحقيقي بيتحفظ زي ما هو: قبل كده كل صورة مسترجعة كانت
       بتتسجل jpeg حتى لو png، والملف المشارك يطلع بنوع غلط */
    async fromBase64(id, b64, mime) {
      const nb = bridge();
      if (nb) return saveNative(id, b64);
      const blob = await fromDataURL('data:' + (mime || 'image/jpeg') + ';base64,' + b64);
      if (await DB.put('photos', { id, blob, size: blob.size, type: blob.type }) === false) throw new Error('photo');
      return id;
    }
  };
})();

/* ============ calendar file (browser build only) ============ */
const Ics = (() => {
  const pad = (n) => String(n).padStart(2, '0');
  const stamp = (dt) => `${dt.getUTCFullYear()}${pad(dt.getUTCMonth() + 1)}${pad(dt.getUTCDate())}T${pad(dt.getUTCHours())}${pad(dt.getUTCMinutes())}${pad(dt.getUTCSeconds())}Z`;
  const local = (iso, hour = 9) => {
    const d = U.parseISO(iso);
    return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}T${pad(hour)}0000`;
  };
  const esc = (s) => String(s || '').replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');

  const build = (plans) => {
    const now = stamp(new Date());
    const out = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Ingobia//Installments//AR', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'X-WR-CALNAME:أقساط Ingobia'];
    plans.filter((p) => p.active !== false).forEach((p) => {
      /* قسط من غير تاريخ جاي جاي مابيكتبش NaN في التقويم */
      let due = /^\d{4}-\d{1,2}-\d{1,2}/.test(String(p.nextDue || '')) ? p.nextDue : '';
      if (!due) {
        const first = (p.dues || []).map((d) => d && d.date).filter((d) => /^\d{4}-\d{1,2}-\d{1,2}/.test(String(d || '')))[0];
        due = first || '';
      }
      if (!due) return;
      for (let i = 0; i < 12; i++) {
        const alarm = Math.max(0, Number(p.reminderDays) || 0);
        out.push(
          'BEGIN:VEVENT',
          `UID:${p.id}-${i}@daftar`,
          `DTSTAMP:${now}`,
          `DTSTART:${local(due)}`,
          `DTEND:${local(due, 10)}`,
          `SUMMARY:${esc('قسط ' + p.title + (p.amount != null ? ' — ' + U.moneyNum(p.amount) + ' ج.م' : ''))}`,
          `DESCRIPTION:${esc((p.notes ? p.notes + '\n' : '') + 'من تطبيق Ingobia')}`,
          'BEGIN:VALARM',
          `TRIGGER:-P${alarm}D`,
          'ACTION:DISPLAY',
          `DESCRIPTION:${esc('قسط ' + p.title)}`,
          'END:VALARM',
          'END:VEVENT'
        );
        if (p.repeat === 'once') break;
        due = p.repeat === 'weekly' ? U.addDays(due, 7) : p.repeat === 'yearly' ? U.addYears(due, 1) : U.addMonths(due, 1);
      }
    });
    out.push('END:VCALENDAR');
    return out.join('\r\n');
  };

  return { build };
})();
