/* ============ استيراد ColorNote ============
   ملف النسخة الاحتياطية بتاع ColorNote (.doc) بيتفك على الجهاز: مفيش شبكة،
   ومفيش ملف بيطلع من التليفون. الهيدر 28 بايت بيتشال، والباقي AES-128-CBC
   بمفتاح MD5(الباسورد + الملح الثابت)، وبعده سجلات: طول + JSON.
   سجل الحساب بيتشال بالكامل: مش بيتخزن ولا بيتعرض ولا بيتكتب في أي لوج. */
const ColorNote = (() => {
  const SALT = 'ColorNote Fixed Salt';
  const enc = new TextEncoder();
  const dec = new TextDecoder('utf-8', { fatal: false });

  /* ---------- MD5: محتاجينه عشان المفتاح، ومش موجود في WebCrypto ---------- */
  const md5 = (bytes) => {
    const K = new Uint32Array(64);
    for (let i = 0; i < 64; i += 1) K[i] = Math.floor(Math.abs(Math.sin(i + 1)) * 4294967296) >>> 0;
    const R = [
      7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22,
      5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20,
      4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23,
      6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21
    ];
    const len = bytes.length;
    const withPad = new Uint8Array((((len + 8) >> 6) + 1) * 64);
    withPad.set(bytes);
    withPad[len] = 0x80;
    const bits = len * 8;
    const dv = new DataView(withPad.buffer);
    dv.setUint32(withPad.length - 8, bits >>> 0, true);
    dv.setUint32(withPad.length - 4, Math.floor(bits / 4294967296), true);
    let a0 = 0x67452301;
    let b0 = 0xefcdab89;
    let c0 = 0x98badcfe;
    let d0 = 0x10325476;
    const M = new Uint32Array(16);
    for (let off = 0; off < withPad.length; off += 64) {
      for (let j = 0; j < 16; j += 1) M[j] = dv.getUint32(off + j * 4, true);
      let A = a0;
      let B = b0;
      let C = c0;
      let D = d0;
      for (let i = 0; i < 64; i += 1) {
        let F;
        let g;
        if (i < 16) { F = (B & C) | (~B & D); g = i; }
        else if (i < 32) { F = (D & B) | (~D & C); g = (5 * i + 1) % 16; }
        else if (i < 48) { F = B ^ C ^ D; g = (3 * i + 5) % 16; }
        else { F = C ^ (B | ~D); g = (7 * i) % 16; }
        const sum = (A + F + K[i] + M[g]) >>> 0;
        const rot = ((sum << R[i]) | (sum >>> (32 - R[i]))) >>> 0;
        A = D;
        D = C;
        C = B;
        B = (B + rot) >>> 0;
      }
      a0 = (a0 + A) >>> 0;
      b0 = (b0 + B) >>> 0;
      c0 = (c0 + C) >>> 0;
      d0 = (d0 + D) >>> 0;
    }
    const out = new Uint8Array(16);
    const ov = new DataView(out.buffer);
    ov.setUint32(0, a0, true);
    ov.setUint32(4, b0, true);
    ov.setUint32(8, c0, true);
    ov.setUint32(12, d0, true);
    return out;
  };

  const hex = (u8) => Array.from(u8).map((b) => (b < 16 ? '0' : '') + b.toString(16)).join('');
  const cat = (a, b) => {
    const out = new Uint8Array(a.length + b.length);
    out.set(a);
    out.set(b, a.length);
    return out;
  };

  /* مفتاح و IV زي OpenSSL PBE: المفتاح MD5(باسورد + ملح)، والـIV MD5(مفتاح + باسورد + ملح).
     ColorNote بيستعمل نفس الشكل ده، وبنجرب IV أصفار كمان لو الأول مافتحش. */
  const keysFor = (password) => {
    const pw = enc.encode(String(password || ''));
    const salt = enc.encode(SALT);
    const key = md5(cat(pw, salt));
    const iv = md5(cat(cat(key, pw), salt));
    return { key, iv, zeroIv: new Uint8Array(16) };
  };

  const aesDecrypt = async (key, iv, data) => {
    const k = await crypto.subtle.importKey('raw', key, { name: 'AES-CBC' }, false, ['decrypt']);
    try {
      const buf = await crypto.subtle.decrypt({ name: 'AES-CBC', iv }, k, data);
      return new Uint8Array(buf);
    } catch (e) { return null; }
  };

  /* إصدار 9 بيبقى مضغوط zlib قبل التشفير */
  const inflate = async (u8) => {
    for (const fn of ['unzlibSync', 'gunzipSync', 'inflateSync']) {
      const f = (typeof window !== 'undefined' && window.fflate) ? window.fflate[fn] : null;
      if (typeof f !== 'function') continue;
      try { return f(u8); } catch (e) { /* جرّب اللي بعده */ }
    }
    return null;
  };

  const looksJson = (u8) => {
    for (let i = 0; i < u8.length; i += 1) {
      if (u8[i] === 0x20 || u8[i] === 0x0a || u8[i] === 0x0d) continue;
      return u8[i] === 0x7b;            /* { */
    }
    return false;
  };

  /* سجلات: طول u32 كبير + JSON. ولو الملف فيه سجلات بشكل kind + count
     بنقرا الشكلين ونرمي سجل الحساب (kind = 1) بدل ما نحفظه */
  const readChunks = (u8) => {
    const out = [];
    const dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
    let i = 0;
    while (i + 4 <= u8.length) {
      const n = dv.getUint32(i, false);
      if (n === 0 || i + 4 + n > u8.length) break;
      const body = u8.subarray(i + 4, i + 4 + n);
      if (!looksJson(body)) break;
      try {
        out.push(JSON.parse(dec.decode(body)));
      } catch (e) { break; }
      i += 4 + n;
    }
    return out;
  };

  const recordsOf = (u8) => {
    const chunks = readChunks(u8);
    if (chunks.length) return { records: chunks, kind: 'chunks' };
    /* الشكل التاني: kind u32 + count u32، وبعده لكل سجل طول + JSON */
    const dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
    const out = [];
    let i = 0;
    while (i + 8 <= u8.length) {
      const kind = dv.getUint32(i, false);
      const count = dv.getUint32(i + 4, false);
      if (count > 100000) break;
      i += 8;
      for (let c = 0; c < count; c += 1) {
        if (i + 4 > u8.length) break;
        const n = dv.getUint32(i, false);
        if (n === 0 || i + 4 + n > u8.length) { i = u8.length; break; }
        const body = u8.subarray(i + 4, i + 4 + n);
        i += 4 + n;
        if (kind === 1) continue;                 /* سجل الحساب: بيتشال بالكامل */
        if (!looksJson(body)) continue;
        try { out.push(JSON.parse(dec.decode(body))); } catch (e) { /* سجل مش مفهوم */ }
      }
    }
    return { records: out, kind: 'kinded' };
  };

  const HEADER = 28;

  /* يفك الملف ويرجّع السجلات الخام. مفيش حفظ هنا: التحويل لنوت بيحصل بعدين */
  const open = async (buffer, password) => {
    const bytes = new Uint8Array(buffer);
    if (bytes.length <= HEADER + 16) return { ok: false, reason: 'الملف صغير أو مقصوص.' };
    const body = bytes.subarray(HEADER);
    const { key, iv, zeroIv } = keysFor(password);
    let plain = await aesDecrypt(key, iv, body);
    if (!plain || !looksJson(plain.subarray(0, 16)) && !(plain && plain.length > 16)) plain = null;
    if (!plain) plain = await aesDecrypt(key, zeroIv, body);
    if (!plain) return { ok: false, reason: 'مش قادر أفتح الملف. اتأكد إن الباسورد صح.' };

    /* المضغوط: بنجرب نفك الضغط، ولو مانفعش نكمل باللي عندنا */
    let data = plain;
    const un = await inflate(plain);
    if (un && un.length) data = un;
    else {
      /* بعض النسخ بتبدأ بـ16 بايت زيادة قبل السجلات */
      const tail = plain.subarray(16);
      const un2 = await inflate(tail);
      if (un2 && un2.length) data = un2;
    }
    let { records } = recordsOf(data);
    if (!records.length && data !== plain) records = recordsOf(plain).records;
    if (!records.length && data.length > 16) records = recordsOf(data.subarray(16)).records;
    if (!records.length) return { ok: false, reason: 'الملف اتفك، بس مفيش فيه نوت مفهومة.' };
    return { ok: true, records };
  };

  /* ---------- تحويل سجل ColorNote لنوتة عندنا ---------- */
  const SPACE_TRASH = 16;
  const pad = (n) => (n < 10 ? '0' + n : '' + n);
  const isoOf = (ms) => {
    const d = new Date(Number(ms) || Date.now());
    if (isNaN(d.getTime())) return '';
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  };
  const toNote = (r) => {
    if (!r || typeof r !== 'object') return null;
    const uuid = String(r.uuid || '').trim();
    const title = String(r.title || '').trim();
    const note = String(r.note || '');
    if (!uuid && !title && !note) return null;
    const isCheck = Number(r.type) === 16 || Array.isArray(r.check_list);
    const items = [];
    if (isCheck) {
      String(note).split('\n').forEach((line) => {
        const t = line.replace(/^\s*(?:\[[xX ]?\]|☐|☑|✓)\s*/, '').trim();
        if (t) items.push({ t, done: /^\s*(?:\[[xX]\]|☑|✓)/.test(line) });
      });
    }
    return {
      cnUuid: uuid,
      title,
      body: isCheck ? '' : note,
      type: isCheck ? 'check' : 'text',
      items,
      color: Math.max(0, Math.min(7, Number(r.color_index) || 0)),
      created: isoOf(r.created_date),
      modified: isoOf(r.modified_date),
      inTrash: Number(r.space) === SPACE_TRASH,
      locked: Number(r.encrypted) === 1 || !!r.locked,
      reminder: (Number(r.reminder_type) > 0 && r.reminder_date)
        ? { at: isoOf(r.reminder_date), time: Number(r.reminder_type) === 2 ? '09:00' : '' }
        : null
    };
  };

  /* كل السجلات بقت نوت: اللي مقفول بيتخطى افتراضيًا وبيتعدّ بس،
     والمكرر (نفس الـuuid موجود عندنا) بيتخطى، واللي مش مفهوم بيتعدّ خطأ */
  const convert = (records, opts) => {
    const have = Object.assign({}, (opts && opts.have) || {});
    const allowLocked = !!(opts && opts.allowLocked);
    const notes = [];
    let locked = 0;
    let dup = 0;
    let bad = 0;
    (records || []).forEach((r) => {
      const n = toNote(r);
      if (!n) { bad += 1; return; }
      if (n.locked && !allowLocked) { locked += 1; return; }
      if (n.cnUuid && have[n.cnUuid]) { dup += 1; return; }
      if (n.cnUuid) have[n.cnUuid] = true;
      notes.push(n);
    });
    return { notes, locked, dup, bad, read: (records || []).length };
  };

  return { SALT, md5, hex, keysFor, open, toNote, convert, HEADER };
})();
