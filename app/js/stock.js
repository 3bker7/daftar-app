/* ============ المخزن ============
   Goods he buys and sells, kept apart from his own money the same way the
   company installments are: nothing here is added to his personal totals.

   العهدة (custody): the number in the shop is not one number. Every item carries
   - متاح للبيع      available
   - محجوز           reserved      (kept for a customer)
   - بانتظار الفحص   awaiting      (came back, not checked yet)
   - تالف            damaged       (here, never sellable)
   - مع المندوب      outbound      (left the shop, not delivered yet)
   - راجع في الطريق  returnTransit (customer sending it back)
   والعدد الفعلي = مجموعهم. اللي بانتظار الفحص أو تالف أو في الطريق مش بيتحسب
   في المتاح للبيع، عشان مايبيعش حاجة مش قدامه.

   المرتجعات: state machine بنفس مراحل الأصل، بغير قفز مراحل، والكمية المرتجعة
   محدودة باللي اتباع فعلاً. */
const Stock = (() => {
  const state = { items: [], moves: [], returns: [], prices: [], loaded: false };

  const BUCKETS = ['available', 'reserved', 'awaiting', 'damaged', 'outbound', 'returnTransit'];
  const BUCKET_LABEL = {
    available: 'متاح للبيع',
    reserved: 'محجوز',
    awaiting: 'بانتظار الفحص',
    damaged: 'تالف',
    outbound: 'مع المندوب',
    returnTransit: 'راجع في الطريق'
  };
  const UNITS = ['قطعة', 'علبة', 'كرتونة', 'كيس', 'دستة', 'كيلو', 'لتر', 'متر', 'شكارة', 'طن'];
  const KIND_LABEL = {
    in: 'داخل للمخزن',
    out: 'خارج من المخزن',
    count: 'جرد',
    reserve: 'حجز',
    release: 'تحرير حجز',
    return: 'مرتجع'
  };

  /* مراحل المرتجع: نفس ترتيب الأصل، ومفيش قفز ولا رجوع لورا */
  const RETURN_FLOW = {
    return_initiated: ['pickup_pending', 'in_transit_back', 'received_at_warehouse'],
    pickup_pending: ['in_transit_back', 'received_at_warehouse'],
    in_transit_back: ['received_at_warehouse'],
    received_at_warehouse: ['under_inspection'],
    under_inspection: [],
    inspection_completed: [],
    closed: []
  };
  const RETURN_STAGE = {
    return_initiated: 'المرتجع اتفتح',
    pickup_pending: 'مستني المندوب',
    in_transit_back: 'راجع في الطريق',
    received_at_warehouse: 'وصل المخزن',
    under_inspection: 'تحت الفحص',
    inspection_completed: 'خلص الفحص',
    closed: 'مقفول'
  };
  const OUTCOME_LABEL = { restockable: 'سليم، رجع للبيع', damaged: 'تالف', missing: 'مفقود', supplier: 'رجع للمورد' };

  const COLS = [
    { key: 'code', head: 'كود الصنف', type: 'text' },
    { key: 'barcode', head: 'الباركود', type: 'text' },
    { key: 'name', head: 'اسم الصنف', type: 'text' },
    { key: 'unit', head: 'الوحدة', type: 'text' },
    { key: 'qty', head: 'الكمية', type: 'num' },
    { key: 'cost', head: 'سعر الشراء', type: 'num' },
    { key: 'price', head: 'سعر البيع', type: 'num' },
    { key: 'date', head: 'التاريخ', type: 'date' },
    { key: 'party', head: 'المورد أو العميل', type: 'text' },
    { key: 'invoice', head: 'رقم الفاتورة', type: 'text' },
    { key: 'note', head: 'ملاحظات', type: 'text' }
  ];
  const EXTRA = {
    return: [
      { key: 'returnType', head: 'نوع المرتجع', type: 'text' },
      { key: 'reason', head: 'سبب المرتجع', type: 'text' },
      { key: 'state', head: 'حالة البضاعة', type: 'text' }
    ]
  };

  const colsOf = (kind) => COLS.concat(EXTRA[kind] || []);
  const byName = (a, b) => String(a.name || '').localeCompare(String(b.name || ''), 'ar');

  const norm = (s) => String(s == null ? '' : s)
    .replace(/[\u064B-\u0652\u0670\u0640]/g, '')
    .replace(/[أإآٱ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي')
    .replace(/[\s\u00A0]+/g, '')
    .toLowerCase();

  const digits = (v) => String(v == null ? '' : v)
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)));

  const numOf = (v) => {
    if (v == null) return null;
    /* a sheet cell can arrive as {n: 12} when it was written by the exporter */
    if (typeof v === 'object') {
      if (v.n != null && v.n !== '') return isFinite(Number(v.n)) ? Number(v.n) : null;
      if (v.v != null) return numOf(v.v);
      return null;
    }
    const s = digits(v).replace(/[,\s\u00A0]/g, '').replace(/[٫،]/g, '.').replace(/[^\d.\-]/g, '').trim();
    if (!s || s === '-' || s === '.') return null;
    const n = Number(s);
    return isFinite(n) ? n : null;
  };

  const parseDate = (v) => {
    const s = digits(v).trim();
    if (!s) return U.todayISO();
    if (/^\d{4}-\d{1,2}-\d{1,2}$/.test(s)) {
      const parts = s.split('-').map(Number);
      return `${parts[0]}-${String(parts[1]).padStart(2, '0')}-${String(parts[2]).padStart(2, '0')}`;
    }
    const m = /^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{2,4})$/.exec(s);
    if (m) {
      let d = Number(m[1]); let mo = Number(m[2]); let y = Number(m[3]);
      if (y < 100) y += 2000;
      if (mo > 12 && d <= 12) { const t = d; d = mo; mo = t; }
      if (mo >= 1 && mo <= 12 && d >= 1 && d <= 31) return `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      return '';
    }
    if (/^\d+(\.\d+)?$/.test(s)) {
      const n = Number(s);
      if (n > 20000 && n < 80000) return new Date(Date.UTC(1899, 11, 30) + Math.round(n) * 86400000).toISOString().slice(0, 10);
    }
    return '';
  };

  /* ---------- عهدة الصنف ---------- */

  const physicalOf = (it) => BUCKETS.reduce((n, k) => n + (Number(it && it[k]) || 0), 0);

  /* an item saved before the custody split carries one number: it becomes available */
  const normalizeItem = (raw) => {
    const it = Object.assign({}, raw);
    let any = false;
    BUCKETS.forEach((k) => { if (it[k] != null) any = true; });
    if (!any) it.available = Number(it.qty) || 0;
    BUCKETS.forEach((k) => { it[k] = Math.max(0, Math.floor(Number(it[k]) || 0)); });
    it.qty = it.available;                    /* the old field keeps meaning what it did */
    /* التكلفة بطريقة المتوسط المرجح. الصنف القديم بيبدأ بسعر شرائه */
    if (!(Number(it.avgCost) > 0)) it.avgCost = Number(it.cost) || 0;
    return it;
  };

  const load = async () => {
    const got = await Promise.all([DB.getAll('items'), DB.getAll('stockMoves'), DB.getAll('returns'), DB.getAll('priceHistory')]);
    state.items = (got[0] || []).map(normalizeItem);
    state.moves = (got[1] || []).slice();
    state.returns = (got[2] || []).slice();
    state.prices = (got[3] || []).slice();
    state.loaded = true;
    return state;
  };

  const item = (id) => state.items.filter((i) => i.id === id)[0] || null;
  const movesOf = (id) => state.moves.filter((m) => m.itemId === id)
    .sort((a, b) => (a.date === b.date ? String(b.at || '').localeCompare(String(a.at || '')) : String(b.date).localeCompare(String(a.date))));
  const returnsOf = (id) => state.returns.filter((r) => r.itemId === id)
    .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
  const openReturns = () => state.returns.filter((r) => r.status !== 'closed');
  const pricesOf = (id) => state.prices.filter((p) => p.itemId === id)
    .sort((a, b) => String(b.at || '').localeCompare(String(a.at || '')));

  const findByBarcode = (code) => {
    const want = digits(code).replace(/\s+/g, '');
    if (!want) return null;
    return state.items.filter((i) => digits(i.barcode).replace(/\s+/g, '') === want)[0] || null;
  };
  const findByCode = (code) => {
    const want = norm(code);
    if (!want) return null;
    return state.items.filter((i) => norm(i.code) === want)[0] || null;
  };
  const findByName = (name) => {
    const want = norm(name);
    if (!want) return null;
    return state.items.filter((i) => norm(i.name) === want)[0] || null;
  };
  const find = (text) => findByBarcode(text) || findByCode(text) || findByName(text);

  const newCode = () => {
    let max = 0;
    state.items.forEach((i) => { const m = /^I-(\d+)$/.exec(String(i.code || '')); if (m) max = Math.max(max, Number(m[1])); });
    return 'I-' + String(max + 1).padStart(4, '0');
  };

  /* ---------- سجل الأسعار ---------- */

  const priceChange = (it, field, previousPrice, newPrice, reason) => {
    const prev = Number(previousPrice) || 0;
    const next = Number(newPrice) || 0;
    if (prev === next) return null;
    const diff = next - prev;
    return {
      id: U.uid(),
      itemId: it.id,
      code: it.code || '',
      name: it.name || '',
      field,
      previousPrice: prev,
      newPrice: next,
      percentageDiff: prev > 0 ? Math.round((diff / prev) * 10000) / 100 : 0,
      changeType: diff > 0 ? 'increase' : diff < 0 ? 'decrease' : 'no_change',
      reason: String(reason || '').trim(),
      changedBy: 'أنت',
      at: new Date().toISOString()
    };
  };

  const logPrice = async (row) => {
    if (!row) return true;
    if (await DB.put('priceHistory', row) === false) return false;
    state.prices.push(row);
    return true;
  };

  /* ---------- الصنف ---------- */

  const cleanItem = (form) => ({
    code: String(form.code || '').trim(),
    barcode: String(form.barcode || '').trim(),
    name: String(form.name || '').trim(),
    unit: String(form.unit || '').trim() || 'قطعة',
    cost: Math.max(0, Number(form.cost) || 0),
    price: Math.max(0, Number(form.price) || 0),
    minQty: Math.max(0, Number(form.minQty) || 0),
    note: String(form.note || '').trim()
  });

  const addItem = async (form) => {
    const base = cleanItem(form);
    if (!base.name) throw new Error('name');
    const opening = Math.max(0, Math.floor(Number(form.qty) || 0));
    const it = Object.assign({ id: U.uid(), createdAt: new Date().toISOString() }, base, {
      code: base.code || newCode(),
      available: opening, reserved: 0, awaiting: 0, damaged: 0, outbound: 0, returnTransit: 0,
      qty: opening
    });
    if (await DB.put('items', it) === false) throw new Error('save');
    state.items.push(it);
    /* what he already has in hand is recorded once, as the first movement */
    if (opening > 0) {
      const mv = {
        id: U.uid(), itemId: it.id, kind: 'in', qty: opening, amount: 0,
        unitPrice: it.cost, unitCostSnapshot: it.cost,
        party: '', partyKind: 'supplier', invoice: '', reason: '', restock: true,
        fromCustody: '', toCustody: 'available',
        previousPhysical: 0, newPhysical: opening, previousAvailable: 0, newAvailable: opening,
        date: U.todayISO(), note: 'الكمية اللي كانت موجودة', at: new Date().toISOString()
      };
      if (await DB.put('stockMoves', mv) === false) {
        await DB.del('items', it.id);
        state.items = state.items.filter((x) => x.id !== it.id);
        throw new Error('save');
      }
      state.moves.push(mv);
    }
    return it;
  };

  /* تعديل الصنف: السعر بيتسجل في سجل الأسعار، والكمية مش بتتعدل من هنا */
  /* تعديل الصنف بياخد نفس القفل، وبيعدّل الحقول المسموح بها بس: الأقسام
     (متاح/محجوز/تالف/مع المندوب/…) بتتغير من الحركة بس، مش من فورم التعديل. */
  const ITEM_EDITABLE = ['code', 'barcode', 'name', 'unit', 'cost', 'price', 'minQty', 'note'];
  const saveItem = async (next) => withReturnLock('item:' + (next && next.id), () => saveItemUnlocked(next));

  const saveItemUnlocked = async (next) => {
    const it = item(next.id);
    if (!it) return false;
    const clean = {};
    ITEM_EDITABLE.forEach((k) => { if (Object.prototype.hasOwnProperty.call(next, k)) clean[k] = next[k]; });
    const row = Object.assign({}, it, clean, { updatedAt: new Date().toISOString() });
    BUCKETS.forEach((k) => { row[k] = Math.max(0, Math.floor(Number(row[k]) || 0)); });
    /* الأسعار والحد الأدنى برضه مابياخدوش سالب، من أي مسار (شاشة أو استيراد) */
    ['cost', 'price', 'minQty'].forEach((k) => {
      if (row[k] != null) row[k] = Math.max(0, Number(row[k]) || 0);
    });
    row.qty = row.available;
    const history = [];
    const hCost = priceChange(it, 'cost', it.cost, row.cost, next.reason);
    const hPrice = priceChange(it, 'price', it.price, row.price, next.reason);
    if (hCost) history.push(hCost);
    if (hPrice) history.push(hPrice);
    /* السعر وسجله مع بعض: مفيش سعر بيتغير من غير ما يتسجل، ومفيش سطر في السجل
       لسعر ما اتغيرش. لو أي كتابة فشلت، اللي اتكتب بيترجع. */
    const written = [];
    for (const h of history) {
      if (await DB.put('priceHistory', h) === false) {
        for (const w of written) await DB.del('priceHistory', w.id);
        return false;
      }
      written.push(h);
    }
    if (await DB.put('items', row) === false) {
      for (const w of written) await DB.del('priceHistory', w.id);
      return false;
    }
    const at = state.items.findIndex((x) => x.id === row.id);
    if (at > -1) state.items[at] = row;
    written.forEach((h) => state.prices.push(h));
    return true;
  };

  /* ---------- الحركة ---------- */

  const applyBuckets = (it, kind, qty) => {
    const next = Object.assign({}, it);
    const before = { physical: physicalOf(it), available: Number(it.available) || 0 };
    let from = '';
    let to = '';
    if (kind === 'in') { next.available = (Number(it.available) || 0) + qty; from = ''; to = 'available'; }
    else if (kind === 'out') { next.available = (Number(it.available) || 0) - qty; from = 'available'; to = ''; }
    /* الجرد بيحدد العدد الفعلي، والمتاح هو الباقي بعد المحجوز والفحص والتالف والمندوب */
    else if (kind === 'count') { next.available = qty - (physicalOf(it) - (Number(it.available) || 0)); from = 'available'; to = 'available'; }
    else if (kind === 'reserve') { next.available = (Number(it.available) || 0) - qty; next.reserved = (Number(it.reserved) || 0) + qty; from = 'available'; to = 'reserved'; }
    else if (kind === 'release') { next.reserved = (Number(it.reserved) || 0) - qty; next.available = (Number(it.available) || 0) + qty; from = 'reserved'; to = 'available'; }
    BUCKETS.forEach((k) => { next[k] = Math.max(0, Math.floor(Number(next[k]) || 0)); });
    next.qty = next.available;
    return { next, from, to, before, after: { physical: physicalOf(next), available: next.available } };
  };

  /* الحركة بتتقفل على الصنف نفسه: دوس مرتين على «بيع» أو شيتين على نفس الصنف
     مابيعملوش حركتين ببعض. نفس القفل اللي المرتجع بيستخدمه. */
  const move = async (itemId, form) => withReturnLock('item:' + itemId, () => moveUnlocked(itemId, form));

  const moveUnlocked = async (itemId, form) => {
    const it = item(itemId);
    if (!it) throw new Error('item');
    const kind = KIND_LABEL[form.kind] ? form.kind : 'in';
    const qty = Math.max(0, Math.floor(Number(form.qty) || 0));
    if (!qty && kind !== 'count') throw new Error('qty');
    if (kind === 'out' && qty > (Number(it.available) || 0)) throw new Error('over');
    if (kind === 'reserve' && qty > (Number(it.available) || 0)) throw new Error('over');
    if (kind === 'release' && qty > (Number(it.reserved) || 0)) throw new Error('overReserved');
    const others = physicalOf(it) - (Number(it.available) || 0);
    if (kind === 'count') {
      /* الجرد بيعد البضاعة اللي في المكان، والمحجوز والتالف معاها */
      if (qty < others) throw new Error('countLow');
      if (others > 0 && !form.confirmOthers) throw new Error('countConfirm');
    }
    const fallbackPrice = kind === 'out' ? Number(it.price) || 0 : Number(it.cost) || 0;
    const unitPrice = form.unitPrice != null && form.unitPrice !== '' ? Math.max(0, Number(form.unitPrice) || 0) : fallbackPrice;
    const moneyKind = kind === 'in' || kind === 'out';
    const amount = form.amount != null && form.amount !== ''
      ? Math.max(0, Number(form.amount) || 0)
      : moneyKind ? Math.round(qty * unitPrice * 100) / 100 : 0;
    const rolled = applyBuckets(it, kind, qty);
    const mv = {
      id: U.uid(),
      itemId,
      kind,
      qty,
      amount,
      unitPrice,
      unitCostSnapshot: kind === 'out' ? (Number(it.avgCost) || Number(it.cost) || 0) : unitPrice,
      unitPriceSnapshot: kind === 'out' ? unitPrice : 0,
      party: String(form.party || form.customer || form.supplier || '').trim(),
      partyKind: kind === 'in' ? 'supplier' : kind === 'out' ? 'customer' : String(form.partyKind || ''),
      invoice: String(form.invoice || '').trim(),
      reason: String(form.reason || '').trim(),
      restock: form.restock == null ? true : !!form.restock,
      expectedQty: kind === 'count' ? rolled.before.physical : null,
      countedPhysical: kind === 'count' ? qty : null,
      fromCustody: rolled.from,
      toCustody: rolled.to,
      previousPhysical: rolled.before.physical,
      newPhysical: rolled.after.physical,
      previousAvailable: rolled.before.available,
      newAvailable: rolled.after.available,
      date: form.date || U.todayISO(),
      note: String(form.note || '').trim(),
      source: form.source || '',
      operator: 'أنت',
      at: new Date().toISOString()
    };
    const next = rolled.next;
    /* آخر سعر شراء بيتسجل للعرض، والتكلفة اللي بتتحسب هي المتوسط المرجح */
    if (kind === 'in' && unitPrice > 0) {
      next.cost = unitPrice;
      /* المتوسط بيتحسب على اللي في إيده فعلًا (المتاح + المحجوز + مع المندوب)،
         مش على المتاح بس: ١٠ متاح + ٥ محجوز وشراء ١٠ كان بيطلع ٧٥ بدل ٧٠ */
      const prevQty = physicalOf(it);
      const prevAvg = Number(it.avgCost) || Number(it.cost) || 0;
      next.avgCost = Math.round(((prevQty * prevAvg + qty * unitPrice) / (prevQty + qty)) * 10000) / 10000;
    }
    /* الحركة والسعر وسجل السعر بيتكتبوا مع بعض: لو أي واحدة فشلت، اللي اتكتب بيرجع.
       مفيش سعر بيتغير من غير سطره، ومفيش سطر لسعر ما اتغيرش. */
    const priceRow = kind === 'in' && unitPrice > 0 ? priceChange(it, 'cost', it.cost, unitPrice, 'شراء جديد') : null;
    const undo = [];
    if (priceRow) {
      if (await DB.put('priceHistory', priceRow) === false) throw new Error('save');
      undo.push(async () => { await DB.del('priceHistory', priceRow.id); state.prices = state.prices.filter((p) => p.id !== priceRow.id); });
    }
    if (await DB.put('stockMoves', mv) === false) {
      for (const step of undo.slice().reverse()) await step();
      throw new Error('save');
    }
    undo.push(async () => { await DB.del('stockMoves', mv.id); state.moves = state.moves.filter((m) => m.id !== mv.id); });
    if (await DB.put('items', next) === false) {
      for (const step of undo.slice().reverse()) await step();
      throw new Error('save');
    }
    state.moves.push(mv);
    const at = state.items.findIndex((x) => x.id === itemId);
    if (at > -1) state.items[at] = next;
    if (priceRow) state.prices.push(priceRow);
    return { move: mv, item: next, before: it };
  };

  /* ---------- المرتجعات: بالمراحل، ومحدودة باللي اتباع ---------- */

  const soldQty = (itemId) => state.moves.filter((m) => m.itemId === itemId && m.kind === 'out')
    .reduce((n, m) => n + (Number(m.qty) || 0), 0);
  const returnedQty = (itemId) => state.returns.filter((r) => r.itemId === itemId && r.returnType !== 'supplier')
    .reduce((n, r) => n + (Number(r.qty) || 0), 0);
  const returnableQty = (itemId) => Math.max(0, soldQty(itemId) - returnedQty(itemId));

  const canAdvance = (ret, to) => (RETURN_FLOW[ret.status] || []).indexOf(to) > -1;

  /* المرتجع بيتنقل مرة واحدة بس: لكل خطوة رقم عملية، ولو اتنفذت تاني مابيتحركش حاجة.
     والخصم بيتأكد إن القسم فيه الكمية فعلًا، مش Math.max(0, ...) على العمى. */
  const running = {};
  const withReturnLock = async (id, fn) => {
    if (running[id]) throw new Error('busy');
    running[id] = true;
    try { return await fn(); } finally { delete running[id]; }
  };

  const applyReturnCustody = (it, from, to, qty) => {
    const next = Object.assign({}, it);
    if (from) {
      const have = Number(it[from]) || 0;
      if (have < qty) throw new Error('source');
      next[from] = have - qty;
    }
    if (to) next[to] = (Number(it[to]) || 0) + qty;
    BUCKETS.forEach((k) => { next[k] = Math.max(0, Math.floor(Number(next[k]) || 0)); });
    next.qty = next.available;
    return next;
  };

  const transferOnce = async (ret, it, from, to, qty, note, opId) => {
    const done = state.moves.filter((m) => m.opId === opId)[0];
    if (done) return { item: it, move: done, already: true };
    const before = { physical: physicalOf(it), available: Number(it.available) || 0 };
    const next = applyReturnCustody(it, from, to, qty);
    const mv = {
      id: U.uid(), itemId: it.id, kind: 'return', qty, amount: 0,
      unitPrice: 0, unitCostSnapshot: 0, unitPriceSnapshot: 0,
      party: ret.party || '', partyKind: ret.returnType === 'supplier' ? 'supplier' : 'customer',
      invoice: ret.invoice || '', reason: ret.reason || '', restock: to === 'available',
      fromCustody: from, toCustody: to || 'writeoff',
      previousPhysical: before.physical, newPhysical: physicalOf(next),
      previousAvailable: before.available, newAvailable: next.available,
      date: ret.date || U.todayISO(), note: note || '',
      source: 'return', returnId: ret.id, opId, operator: 'أنت', at: new Date().toISOString()
    };
    if (await DB.put('stockMoves', mv) === false) throw new Error('save');
    if (await DB.put('items', next) === false) { await DB.del('stockMoves', mv.id); throw new Error('save'); }
    state.moves.push(mv);
    const at = state.items.findIndex((x) => x.id === it.id);
    if (at > -1) state.items[at] = next;
    return { item: next, move: mv };
  };

  /* لو المرحلة اتكتبتش، البضاعة بترجع مكانها: المرحلة والعهدة مايفضلوش مختلفين */
  const undoTransfer = async (opId, prevItem) => {
    const mv = state.moves.filter((m) => m.opId === opId)[0];
    if (mv) {
      await DB.del('stockMoves', mv.id);
      state.moves = state.moves.filter((m) => m.id !== mv.id);
    }
    await DB.put('items', prevItem);
    const at = state.items.findIndex((x) => x.id === prevItem.id);
    if (at > -1) state.items[at] = prevItem;
  };

  /* مرتجع من عميل: البضاعة تخرج من المتاح وتستنى ترجع، وبعدين تتفلتر في الفحص */
  const openReturn = async (itemId, form) => withReturnLock('item:' + itemId, async () => {
    const it = item(itemId);
    if (!it) throw new Error('item');
    const qty = Math.max(0, Math.floor(Number(form.qty) || 0));
    if (!qty) throw new Error('qty');
    const left = returnableQty(itemId);
    if (qty > left) throw new Error('over');
    /* البضاعة خرجت مع البيعة أصلاً، فالمتاح مابيتلمسش: بترجع في «راجع في الطريق» */

    const ret = {
      id: U.uid(),
      itemId,
      returnType: 'customer',
      qty,
      reason: String(form.reason || '').trim(),
      party: String(form.party || '').trim(),
      invoice: String(form.invoice || '').trim(),
      date: form.date || U.todayISO(),
      status: 'return_initiated',
      outcome: '',
      stockRestored: false,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      history: [{ at: new Date().toISOString(), from: '', to: 'return_initiated', note: 'المرتجع اتفتح' }]
    };
    if (await DB.put('returns', ret) === false) throw new Error('save');
    state.returns.push(ret);
    try {
      await transferOnce(ret, it, '', 'returnTransit', qty, 'راجع في الطريق، مستني يوصل', ret.id + ':open');
    } catch (e) {
      await DB.del('returns', ret.id);
      state.returns = state.returns.filter((r) => r.id !== ret.id);
      throw new Error('save');
    }
    return ret;
  });

  const saveReturn = async (ret) => {
    ret.updatedAt = new Date().toISOString();
    if (await DB.put('returns', ret) === false) return false;
    const at = state.returns.findIndex((r) => r.id === ret.id);
    if (at > -1) state.returns[at] = ret;
    return true;
  };

  /* خطوة واحدة للأمام في المراحل، وبترجّع البضاعة لمكانها الصح */
  const advanceReturn = async (returnId, to, note) => withReturnLock(returnId, async () => {
    const ret = state.returns.filter((r) => r.id === returnId)[0];
    if (!ret) throw new Error('return');
    if (ret.status === 'closed') throw new Error('closed');
    if (!canAdvance(ret, to)) throw new Error('transition');
    const it = item(ret.itemId);
    if (!it) throw new Error('item');
    const opId = ret.id + ':stage:' + to;
    let next = it;
    if (to === 'received_at_warehouse') {
      const moved = await transferOnce(ret, it, 'returnTransit', 'awaiting', ret.qty, 'وصل المخزن، بانتظار الفحص', opId);
      next = moved.item;
    }
    const row = Object.assign({}, ret, { status: to });
    row.history = (ret.history || []).concat([{ at: new Date().toISOString(), from: ret.status, to, note: note || RETURN_STAGE[to] }]);
    if (!(await saveReturn(row))) {
      if (next !== it) await undoTransfer(opId, it);
      throw new Error('save');
    }
    return { ret: row, item: next };
  });

  /* الفحص: سليم يرجّع للبيع، تالف يروح للتالف، مفقود بيتشطب.
     النتيجة لازم تكون واحدة من التلاتة، وأي حاجة تانية بتترفض قبل ما تلمس المخزن. */
  const OUTCOMES = ['restockable', 'damaged', 'missing'];
  const inspectReturn = async (returnId, outcome, note) => withReturnLock(returnId, async () => {
    const ret = state.returns.filter((r) => r.id === returnId)[0];
    if (!ret) throw new Error('return');
    if (OUTCOMES.indexOf(outcome) < 0) throw new Error('outcome');
    if (['received_at_warehouse', 'under_inspection'].indexOf(ret.status) < 0) throw new Error('stage');
    if (ret.stockRestored) throw new Error('done');
    const it = item(ret.itemId);
    if (!it) throw new Error('item');
    const to = outcome === 'restockable' ? 'available' : outcome === 'damaged' ? 'damaged' : null;
    const opId = ret.id + ':inspect';
    const moved = await transferOnce(ret, it, 'awaiting', to, ret.qty,
      outcome === 'restockable' ? 'سليم، رجع للبيع' : outcome === 'damaged' ? 'تالف، مش هيتحسب في المتاح' : 'مفقود، اتشطب', opId);
    const row = Object.assign({}, ret, {
      status: 'closed',
      outcome,
      stockRestored: outcome === 'restockable',
      closedAt: new Date().toISOString()
    });
    row.history = (ret.history || []).concat([
      { at: new Date().toISOString(), from: ret.status, to: 'under_inspection', note: 'الفحص بدأ' },
      { at: new Date().toISOString(), from: 'under_inspection', to: 'closed', note: note || OUTCOME_LABEL[outcome] }
    ]);
    if (!(await saveReturn(row))) {
      if (moved.item !== it) await undoTransfer(opId, it);
      throw new Error('save');
    }
    return { ret: row, item: moved.item };
  });

  /* مرتجع لمورد: بضاعة بتخرج من المخزن ومش هترجع */
  const supplierReturn = async (itemId, form) => withReturnLock('item:' + itemId, async () => {
    const it = item(itemId);
    if (!it) throw new Error('item');
    const qty = Math.max(0, Math.floor(Number(form.qty) || 0));
    if (!qty) throw new Error('qty');
    if (qty > (Number(it.available) || 0)) throw new Error('over');
    const ret = {
      id: U.uid(), itemId, returnType: 'supplier', qty,
      reason: String(form.reason || '').trim(),
      party: String(form.party || '').trim(),
      invoice: String(form.invoice || '').trim(),
      date: form.date || U.todayISO(),
      status: 'closed', outcome: 'supplier', stockRestored: false,
      createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
      history: [{ at: new Date().toISOString(), from: '', to: 'closed', note: 'مرتجع لمورد' }]
    };
    if (await DB.put('returns', ret) === false) throw new Error('save');
    state.returns.push(ret);
    try {
      await transferOnce(ret, it, 'available', null, qty, 'مرتجع لمورد', ret.id + ':supplier');
    } catch (e) {
      await DB.del('returns', ret.id);
      state.returns = state.returns.filter((r) => r.id !== ret.id);
      throw new Error('save');
    }
    return ret;
  });

  /* ---------- السيم بتاع المنصات (متوصلش، ومكانه محفوظ) ----------
     لو حب يبيع على منصات، المتاح هنا بيتقسم: جزء مركزي في المخزن وجزء محجوز
     لكل منصة. الشكل جاهز من دلوقتي ومحدش بيستخدمه، فلما يتوصل مايتكتبش
     المخزن من الأول. */
  const allocationsOf = (it) => (it && it.allocations) || {};
  const platformAvailable = (it) => Object.keys(allocationsOf(it))
    .reduce((n, k) => n + Math.max(0, Number((allocationsOf(it)[k] || {}).available) || 0), 0);
  const centralAvailable = (it) => Math.max(0, (Number(it && it.available) || 0) - platformAvailable(it));
  const listingsOf = (it) => (it && it.listings) || {};

  /* ---------- الأرقام ---------- */

  const costOf = (i) => Number(i.avgCost) || Number(i.cost) || 0;
  const stockValue = () => state.items.reduce((n, i) => n + (physicalOf(i) - (Number(i.damaged) || 0)) * costOf(i), 0);
  const retailValue = () => state.items.reduce((n, i) => n + (physicalOf(i) - (Number(i.damaged) || 0)) * (Number(i.price) || 0), 0);
  const damagedValue = () => state.items.reduce((n, i) => n + (Number(i.damaged) || 0) * costOf(i), 0);
  /* تكلفة اللي اتباع: الكمية × متوسط التكلفة وقت الخروج */
  const cogsOf = (m) => (m && m.kind === 'out' ? (Number(m.qty) || 0) * (Number(m.unitCostSnapshot) || 0) : 0);
  const monthCogs = (today) => {
    const key = String(today || U.todayISO()).slice(0, 7);
    return state.moves.filter((m) => m.kind === 'out' && String(m.date).slice(0, 7) === key)
      .reduce((n, m) => n + cogsOf(m), 0);
  };
  const lowList = () => state.items.filter((i) => Number(i.minQty) > 0 && (Number(i.available) || 0) <= Number(i.minQty));

  const monthSales = (today) => {
    const key = String(today || U.todayISO()).slice(0, 7);
    return state.moves.filter((m) => m.kind === 'out' && String(m.date).slice(0, 7) === key)
      .reduce((n, m) => n + (Number(m.amount) || 0), 0);
  };

  const totals = (today) => ({
    items: state.items.length,
    value: Math.round(stockValue() * 100) / 100,
    retail: Math.round(retailValue() * 100) / 100,
    damaged: Math.round(damagedValue() * 100) / 100,
    low: lowList().length,
    sales: Math.round(monthSales(today) * 100) / 100,
    cogs: Math.round(monthCogs(today) * 100) / 100,
    openReturns: openReturns().length
  });

  /* ---------- القوالب والتصدير ---------- */

  const templateRows = (kind) => {
    const heads = colsOf(kind).map((c) => c.head);
    const rows = [];
    if (kind === 'count') rows.push(['الكمية = العدد الفعلي اللي عدّيته، والمحجوز والتالف واللي مع المندوب داخلين فيه']);
    const badHead = headsError(heads, kind);
    if (badHead) throw new Error('heads: ' + badHead);
    rows.push(heads);
    if (kind === 'count') {
      state.items.slice().sort(byName).forEach((it) => {
        rows.push(colsOf(kind).map((c) => {
          if (c.key === 'code') return it.code || '';
          if (c.key === 'barcode') return it.barcode || '';
          if (c.key === 'name') return it.name || '';
          if (c.key === 'unit') return it.unit || '';
          if (c.key === 'date') return U.todayISO();
          return '';
        }));
      });
    } else {
      for (let i = 0; i < 3; i++) rows.push(colsOf(kind).map((c) => (c.key === 'date' ? U.todayISO() : '')));
    }
    return rows;
  };

  const exportRows = () => {
    const heads = COLS.map((c) => c.head);
    const bad = headsError(heads, 'in');
    if (bad) throw new Error('heads: ' + bad);
    const rows = [heads];
    state.items.slice().sort(byName).forEach((it) => {
      rows.push(COLS.map((c) => {
        if (c.key === 'code') return it.code || '';
        if (c.key === 'barcode') return it.barcode || '';
        if (c.key === 'name') return it.name || '';
        if (c.key === 'unit') return it.unit || '';
        if (c.key === 'qty') return { n: Number(it.available) || 0 };
        if (c.key === 'cost') return { n: Number(it.cost) || 0 };
        if (c.key === 'price') return { n: Number(it.price) || 0 };
        if (c.key === 'date') return String(it.updatedAt || it.createdAt || U.todayISO()).slice(0, 10);
        if (c.key === 'note') return it.note || '';
        return '';
      }));
    });
    return rows;
  };

  /* ---------- الاستيراد ---------- */

  const HEAD_ALIASES = {
    name: ['اسم الصنف', 'اسم المنتج', 'الصنف', 'الاسم'],
    qty: ['الكمية', 'الكمية المعدودة', 'العدد', 'المخزون الفعلي'],
    code: ['كود الصنف', 'الكود', 'كود المنتج'],
    barcode: ['الباركود', 'باركود'],
    unit: ['الوحدة', 'وحدة القياس'],
    cost: ['سعر الشراء', 'سعر التكلفة'],
    price: ['سعر البيع', 'السعر'],
    date: ['التاريخ'],
    party: ['المورد أو العميل', 'المورد', 'العميل'],
    invoice: ['رقم الفاتورة', 'الفاتورة'],
    note: ['ملاحظات', 'ملاحظة'],
    reason: ['سبب المرتجع', 'السبب'],
    state: ['حالة البضاعة'],
    returnType: ['نوع المرتجع']
  };

  /* الأعمدة الستة الأولى والأحد عشر كلها لازم تكون موجودة وبنفس ترتيب القالب.
     لو ناقص عمود أو مكانه غلط، بنقول اسمه بدل ما نقرا صفوف على العمى. */
  const headsError = (heads, kind) => {
    const want = colsOf(kind).map((c) => c.head);
    const got = (heads || []).map(norm);
    let lastAt = -1;
    for (const head of want) {
      const at = got.indexOf(norm(head));
      if (at < 0) return 'العمود «' + head + '» ناقص من الملف';
      if (at < lastAt) return 'العمود «' + head + '» مكانه غلط، لازم يكون بعد «' + want[want.indexOf(head) - 1] + '»';
      lastAt = at;
    }
    return '';
  };

  const findHead = (heads, key, head) => {
    const names = (HEAD_ALIASES[key] || []).concat([head]).map(norm);
    for (let i = 0; i < heads.length; i++) if (names.indexOf(heads[i]) > -1) return i;
    return -1;
  };

  const TEMPLATE_SHEET = { count: 'جرد', in: 'داخل للمخزن', out: 'خارج من المخزن', return: 'مرتجعات' };
  /* لو الملف فيه الشيت اللي القالب بيعمله، بنقراه هو. لو لأ، بنقرا الأول ونقول كده بالنص. */
  const pickSheet = (kind, book) => {
    const sheets = Array.isArray(book) ? book : [{ name: '', rows: book || [] }];
    const want = norm(TEMPLATE_SHEET[kind] || '');
    const named = sheets.filter((sh) => norm(sh.name) === want)[0];
    if (named) return { rows: named.rows || [], sheet: named.name, note: '' };
    const first = sheets[0] || { name: '', rows: [] };
    const note = sheets.length > 1
      ? 'الملف فيه ' + sheets.length + ' شيت. قريت الشيت الأول «' + (first.name || 'بدون اسم') + '» بس. لو البيانات في شيت تاني، سمّي الشيت «' + (TEMPLATE_SHEET[kind] || '') + '» أو انقلها للأول.'
      : '';
    return { rows: first.rows || [], sheet: first.name || '', note };
  };

  const importRows = async (kind, sheet) => {
    const cols = colsOf(kind);
    const rows = (sheet || []).filter((r) => Array.isArray(r));
    let headAt = -1;
    let map = null;
    for (let i = 0; i < rows.length && i < 20; i++) {
      const heads = rows[i].map(norm);
      if (findHead(heads, 'name', 'اسم الصنف') > -1) {
        headAt = i;
        map = {};
        cols.forEach((c) => { map[c.key] = findHead(heads, c.key, c.head); });
        break;
      }
    }
    if (headAt < 0) return { ok: false, fatal: 'الملف مش من قوالب المخزن: مالقيش عمود «اسم الصنف»', errors: [], applied: 0 };
    /* الأعمدة بتتفحص قبل ما يتقرا صف واحد */
    const headBad = headsError(rows[headAt], kind);
    if (headBad) return { ok: false, fatal: headBad, errors: [], applied: 0 };

    const cell = (row, key) => (map[key] > -1 ? row[map[key]] : '');
    const errors = [];
    const plan = [];
    const seen = {};
    let counted = 0;

    for (let i = headAt + 1; i < rows.length; i++) {
      const row = rows[i];
      const line = i + 1;
      const marks = ['name', 'barcode', 'code', 'qty'];
      if (!marks.some((k) => String(cell(row, k) == null ? '' : cell(row, k)).trim() !== '')) continue;
      counted++;

      const name = String(cell(row, 'name') || '').trim();
      const barcode = String(cell(row, 'barcode') || '').trim();
      const code = String(cell(row, 'code') || '').trim();
      const unit = String(cell(row, 'unit') || '').trim();
      const qty = numOf(cell(row, 'qty'));
      const cost = numOf(cell(row, 'cost'));
      const price = numOf(cell(row, 'price'));
      const date = parseDate(cell(row, 'date'));

      const found = findByBarcode(barcode) || findByCode(code) || findByName(name);
      let create = null;
      if (!found) {
        const canName = !!name && !!unit && ((cost != null && cost > 0) || (price != null && price > 0));
        if (!canName) { errors.push({ line, why: 'الصنف مش معروف، محتاج اسم ووحدة وسعر' }); continue; }
        create = { name, unit, cost: cost || 0, price: price || 0, code, barcode };
      }
      if (!date) { errors.push({ line, why: 'التاريخ مش مفهوم (اكتب 2026-12-08 أو 08/12/2026)' }); continue; }

      /* كود أو باركود متكرر في نفس الملف: بنرفض الصف ونقول السطرين */
      const idKeys = [];
      if (code) idKeys.push('code:' + norm(code));
      if (barcode) idKeys.push('barcode:' + norm(barcode));
      const dupKey = idKeys.filter((k) => seen[k])[0];
      if (dupKey) {
        errors.push({ line, why: (dupKey.indexOf('barcode') === 0 ? 'الباركود' : 'الكود') + ' متكرر، هو نفسه في سطر ' + seen[dupKey] });
        continue;
      }
      /* كود بيشاور على صنف، وباركود بيشاور على صنف تاني */
      const byB = barcode ? findByBarcode(barcode) : null;
      const byC = code ? findByCode(code) : null;
      if (byB && byC && byB.id !== byC.id) {
        errors.push({ line, why: 'الكود والباركود بتوع صنفين مختلفين في المخزن (' + byC.name + ' و' + byB.name + ')' });
        continue;
      }
      idKeys.forEach((k) => { seen[k] = line; });

      const key = found ? found.id : 'new:' + norm(name);
      if (seen[key] && (kind === 'count' || kind === 'in')) {
        errors.push({ line, why: 'الصنف متكرر في صف تاني (سطر ' + seen[key] + ')' });
        continue;
      }
      seen[key] = line;

      const available = found ? Number(found.available) || 0 : 0;
      const planRow = { line, found, create, move: null, ret: null };

      if (kind === 'return') {
        const rawType = norm(cell(row, 'returnType'));
        const isSupplier = rawType.indexOf('مورد') > -1;
        const rawState = norm(cell(row, 'state'));
        const qtyN = qty == null ? 0 : Math.floor(qty);
        if (!qtyN) { errors.push({ line, why: 'الكمية مش رقم أو صفر' }); continue; }
        if (isSupplier) {
          if (qtyN > available) { errors.push({ line, why: 'الكمية أكبر من الموجود في المخزن (' + U.moneyNum(available) + ')' }); continue; }
          planRow.ret = { type: 'supplier', qty: qtyN, reason: String(cell(row, 'reason') || '').trim(), party: String(cell(row, 'party') || '').trim(), invoice: String(cell(row, 'invoice') || '').trim(), date };
        } else {
          const outcome = (rawState.indexOf('تالف') > -1 || rawState.indexOf('باير') > -1) ? 'damaged'
            : (rawState.indexOf('رجع') > -1 || rawState.indexOf('مخزن') > -1 || rawState.indexOf('سليم') > -1) ? 'restockable' : '';
          if (!outcome) { errors.push({ line, why: 'حدّد حالة البضاعة: رجعت للمخزن ولا تالفة' }); continue; }
          const left = found ? returnableQty(found.id) : 0;
          if (!found || qtyN > left) {
            errors.push({ line, why: found ? 'الكمية أكبر من اللي اتباع (' + U.moneyNum(left) + ' باقي)' : 'مفيش بيعة مسجلة للصنف ده، سجّل البيعة الأول' });
            continue;
          }
          planRow.ret = { type: 'customer', qty: qtyN, outcome, reason: String(cell(row, 'reason') || '').trim(), party: String(cell(row, 'party') || '').trim(), invoice: String(cell(row, 'invoice') || '').trim(), date };
        }
      } else {
        if (qty == null || (qty <= 0 && kind !== 'count')) {
          errors.push({ line, why: kind === 'count' ? 'العدد اللي عدّيته مش رقم' : 'الكمية مش رقم أو صفر' });
          continue;
        }
        if (kind === 'out' && qty > available) {
          errors.push({ line, why: found ? 'الكمية أكبر من الموجود في المخزن (' + U.moneyNum(available) + ')' : 'الصنف مش موجود في المخزن، مفيش رصيد يخرج منه' });
          continue;
        }
        planRow.move = {
          kind,
          qty: Math.floor(qty),
          unitPrice: kind === 'in' ? (cost || 0) : (price || 0),
          amount: kind === 'in' ? Math.round(Math.floor(qty) * (cost || 0) * 100) / 100 : kind === 'out' ? Math.round(Math.floor(qty) * (price || 0) * 100) / 100 : 0,
          party: String(cell(row, 'party') || '').trim(),
          partyKind: kind === 'in' ? 'supplier' : kind === 'out' ? 'customer' : '',
          invoice: String(cell(row, 'invoice') || '').trim(),
          date,
          note: String(cell(row, 'note') || '').trim(),
          source: 'import'
        };
      }
      plan.push(planRow);
    }

    if (!counted) return { ok: false, fatal: 'الملف فاضي: مفيش صفوف فيها بيانات', errors: [], applied: 0 };
    if (errors.length) return { ok: false, errors, applied: 0, rows: counted, kind };

    const undo = [];
    let created = 0;
    try {
      for (const p of plan) {
        let itemId = p.found ? p.found.id : '';
        if (!itemId) {
          const it = await addItem(Object.assign({ qty: 0 }, p.create));
          itemId = it.id;
          created++;
          undo.push({ type: 'item', id: it.id });
        }
        if (p.move) {
          const res = await move(itemId, p.move);
          undo.push({ type: 'move', id: res.move.id, before: res.before });
        } else if (p.ret && p.ret.type === 'supplier') {
          const before = item(itemId);
          const seen = new Set(state.moves.map((m) => m.id));
          /* الخطوة بتتسجل للتراجع قبل ما تتنفذ، عشان لو فشلت في نصها تترجع برضه */
          const step = { type: 'returnOut', itemId, before, moveIds: [] };
          undo.push(step);
          try { await supplierReturn(itemId, p.ret); } finally {
            step.moveIds = state.moves.filter((m) => !seen.has(m.id)).map((m) => m.id);
          }
        } else if (p.ret) {
          const before = item(itemId);
          const seen = new Set(state.moves.map((m) => m.id));
          /* المرتجع بيكتب حركات هو كمان (وصل، وفحص)، فلازم يترجعوا معاه — حتى لو
             فشل في نص الطريق */
          const step = { type: 'return', id: '', itemId, before, moveIds: [] };
          undo.push(step);
          try {
            const ret = await openReturn(itemId, { qty: p.ret.qty, reason: p.ret.reason, party: p.ret.party, invoice: p.ret.invoice, date: p.ret.date });
            step.id = ret.id;
            await advanceReturn(ret.id, 'received_at_warehouse');
            await inspectReturn(ret.id, p.ret.outcome, p.ret.reason);
          } finally {
            step.moveIds = state.moves.filter((m) => !seen.has(m.id)).map((m) => m.id);
          }
        }
      }
    } catch (e) {
      for (let i = undo.length - 1; i >= 0; i--) {
        const u = undo[i];
        try {
          if (u.type === 'move') { await DB.del('stockMoves', u.id); await DB.put('items', u.before); }
          else if (u.type === 'item') { await DB.del('items', u.id); }
          else if (u.type === 'return') {
            for (const mid of u.moveIds || []) await DB.del('stockMoves', mid);
            if (u.id) await DB.del('returns', u.id);
            await DB.put('items', u.before);
          } else if (u.type === 'returnOut') {
            for (const mid of u.moveIds || []) await DB.del('stockMoves', mid);
            await DB.put('items', u.before);
          }
        } catch (err) { /* the reload below shows the truth either way */ }
      }
      await load();
      return { ok: false, fatal: 'مقدرتش أحفظ كل الصفوف، ومفيش حاجة اتسجلت', errors: [], applied: 0, rows: counted, kind };
    }

    await load();
    return { ok: true, applied: plan.length, created, rows: counted, kind, errors: [] };
  };

  return {
    state, load, item, movesOf, returnsOf, openReturns, pricesOf, cogsOf, costOf, OUTCOMES,
    addItem, saveItem, move, find, findByBarcode, findByCode, findByName, newCode,
    openReturn, advanceReturn, inspectReturn, supplierReturn, saveReturn,
    canAdvance, soldQty, returnedQty, returnableQty,
    physicalOf, stockValue, retailValue, damagedValue, lowList, monthSales, totals,
    allocationsOf, platformAvailable, centralAvailable, listingsOf,
    COLS, EXTRA, UNITS, KIND_LABEL, BUCKETS, BUCKET_LABEL, RETURN_STAGE, RETURN_FLOW, OUTCOME_LABEL,
    colsOf, templateRows, exportRows, importRows, headsError, pickSheet, TEMPLATE_SHEET, parseDate, numOf, norm
  };
})();
