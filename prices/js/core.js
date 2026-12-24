// منطق التطبيق الخالص: لا يلمس الواجهة ولا التخزين، لذلك يمكن اختباره بـ Node.

export const UNITS = {
  pc: { dim: 'n', f: 1, label: 'حبة' },
  kg: { dim: 'w', f: 1, label: 'كجم' },
  g: { dim: 'w', f: 0.001, label: 'جم' },
  l: { dim: 'v', f: 1, label: 'لتر' },
  ml: { dim: 'v', f: 0.001, label: 'مل' },
};
export const DIM_LABEL = { n: 'للحبة', w: 'للكيلو', v: 'للتر' };
export const CURRENCIES = {
  OMR: ['ر.ع', 3], SAR: ['ر.س', 2], AED: ['د.إ', 2], KWD: ['د.ك', 3], BHD: ['د.ب', 3], QAR: ['ر.ق', 2], EGP: ['ج.م', 2], USD: ['$', 2],
};
export const STALE_DAYS = 90;
export const OFFER_DAYS = 14; // بعدها نفترض أن العرض المؤقت انتهى

export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

export function emptyState() {
  return {
    v: 1, rev: 0, stores: [], products: [], prices: [], receipts: [], list: [], chat: [], draft: null,
    settings: { currency: 'OMR', key: '', currentStore: null, budget: 0, lastBackup: '', snooze: '' },
  };
}

/* ---------- نص وأرقام وتواريخ ---------- */

export const latinDigits = (s) => String(s ?? '')
  .replace(/[٠-٩]/g, (d) => d.charCodeAt(0) - 0x660)
  .replace(/[۰-۹]/g, (d) => d.charCodeAt(0) - 0x6f0);

/** يقرأ الرقم بالأرقام العربية أو اللاتينية، والفاصلة تعني الكسر العشري. */
export function num(x) {
  if (typeof x === 'number') return Number.isFinite(x) ? x : 0;
  let s = latinDigits(x).replace(/٫/g, '.').replace(/[٬\s]/g, '');
  s = s.includes('.') ? s.replace(/,/g, '') : s.replace(/,/g, '.');
  const n = parseFloat(s.replace(/[^\d.]/g, ''));
  return Number.isFinite(n) ? n : 0;
}

/** توحيد الكتابة العربية حتى تتطابق «الأرز» و«ارز». */
export function norm(s) {
  return latinDigits(s).toLowerCase()
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
    .replace(/[أإآٱ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي')
    .replace(/[^\p{L}\p{N}]+/gu, ' ').trim()
    .split(' ').map((w) => (w.length > 4 && w.startsWith('ال') ? w.slice(2) : w)).join(' ');
}

export function today(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
export function validDate(s) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s || '')) return false;
  const [y, m, d] = s.split('-').map(Number);
  const t = new Date(y, m - 1, d);
  return t.getMonth() === m - 1 && t.getDate() === d;
}
export function daysAgo(date, now = today()) {
  const p = (s) => { const [y, m, d] = s.split('-').map(Number); return Date.UTC(y, m - 1, d); };
  return Math.round((p(now) - p(date)) / 864e5);
}

/* ---------- الوصول للبيانات ---------- */

export const byId = (arr, id) => arr.find((x) => x.id === id);
export const storeName = (st, id) => byId(st.stores, id)?.name || 'محل محذوف';
export const dimOf = (unit) => UNITS[unit]?.dim || 'n';
/** سعر الوحدة الأساسية (كيلو / لتر / حبة) حتى تصح المقارنة بين الأحجام. */
export const unitPrice = (p) => p.price / (p.size * UNITS[p.unit].f);

export function findStore(st, name) {
  const n = norm(name);
  return n ? st.stores.find((s) => norm(s.name) === n) : undefined;
}
export function ensureStore(st, name) {
  let s = findStore(st, name);
  if (!s) { s = { id: uid(), name: name.trim() }; st.stores.push(s); }
  return s;
}
export function findProduct(st, name) {
  const n = norm(name);
  if (!n) return undefined;
  return st.products.find((p) => norm(p.name) === n) || st.products.find((p) => p.aliases.some((a) => norm(a) === n));
}
export function ensureProduct(st, name) {
  let p = findProduct(st, name);
  if (!p) { p = { id: uid(), name: name.trim(), aliases: [], at: Date.now() }; st.products.push(p); }
  return p;
}
export const findCode = (st, code) => st.products.find((p) => p.codes?.includes(code));
export function searchProducts(st, q) {
  const words = norm(q).split(' ').filter(Boolean);
  const last = {}; // الأحدث أولًا، والغرض الجديد يظهر حتى قبل تسجيل سعره
  for (const p of st.products) last[p.id] = p.at || 0;
  for (const p of st.prices) if (!last[p.productId] || p.at > last[p.productId]) last[p.productId] = p.at;
  return st.products
    .map((p) => ({ p, hay: norm([p.name, ...p.aliases].join(' ')), name: norm(p.name) }))
    .filter((x) => words.every((w) => x.hay.includes(w)))
    .sort((a, b) => (words.length ? b.name.startsWith(words[0]) - a.name.startsWith(words[0]) : 0)
      || (last[b.p.id] || 0) - (last[a.p.id] || 0))
    .map((x) => x.p);
}

const newer = (a, b) => (a.date === b.date ? b.at - a.at : a.date < b.date ? 1 : -1);
export const history = (st, productId) => st.prices.filter((p) => p.productId === productId).sort(newer);

/** أنواع القياس المسجّلة لمنتج، الأحدث أولًا. */
export const dimsOf = (st, productId) => [...new Set(history(st, productId).map((p) => dimOf(p.unit)))];

/** آخر سعر في كل محل، من الأرخص إلى الأغلى. */
export function ranking(st, productId, dim) {
  const h = history(st, productId);
  const d = dim || (h[0] && dimOf(h[0].unit));
  const seen = new Map();
  const expired = (p) => p.offer && daysAgo(p.date) > OFFER_DAYS;
  for (const p of h) {
    if (dimOf(p.unit) !== d) continue;
    const cur = seen.get(p.storeId);
    // عرض انتهى لا يمثل سعر المحل: نرجع إلى آخر سعر عادي إن وُجد
    if (!cur || (expired(cur) && !p.offer)) seen.set(p.storeId, p);
  }
  return [...seen.values()].map((p) => ({ ...p, up: unitPrice(p) })).sort((a, b) => a.up - b.up);
}

/**
 * الحكم على سعر أمامك: هل تشتري هنا أم تذهب لمحل سابق؟
 * kind: first لا سجل | only سجل في نفس المحل فقط | leave يوجد أرخص | buy هنا الأرخص | same متساوٍ
 */
export function verdict(st, { productId, storeId, price, size, unit }, ignoreReceipt) {
  if (!(price > 0) || !(size > 0) || !productId) return null;
  const base = ignoreReceipt ? { ...st, prices: st.prices.filter((p) => p.receiptId !== ignoreReceipt) } : st;
  const rank = ranking(base, productId, dimOf(unit));
  const mine = unitPrice({ price, size, unit });
  const scale = size * UNITS[unit].f;
  const best = rank.find((r) => r.storeId !== storeId);
  const prev = rank.find((r) => r.storeId === storeId);
  const out = { best, prev, mine, prevPrice: prev && prev.up * scale };
  if (!best) return { ...out, kind: prev ? 'only' : 'first' };
  out.there = best.up * scale; // ما ستدفعه هناك لنفس الكمية
  out.diff = price - out.there;
  out.pct = Math.round((Math.abs(out.diff) / Math.max(price, out.there)) * 100);
  out.stale = daysAgo(best.date) > STALE_DAYS;
  out.kind = Math.abs(mine - best.up) / best.up < 0.005 ? 'same' : mine > best.up ? 'leave' : 'buy';
  return out;
}

/* ---------- قائمة الشراء ---------- */

export function plan(st) {
  const items = st.list.filter((i) => !i.done);
  const rows = items.map((i) => {
    const r = ranking(st, i.productId);
    const ref = history(st, i.productId)[0];
    const scale = ref ? ref.size * UNITS[ref.unit].f * i.qty : 0;
    return { item: i, ref, costs: r.map((x) => ({ storeId: x.storeId, cost: x.up * scale })) };
  });
  const known = rows.filter((r) => r.costs.length);
  const groups = new Map();
  for (const r of known) {
    const b = r.costs[0];
    const g = groups.get(b.storeId) || { storeId: b.storeId, rows: [], total: 0 };
    g.rows.push({ ...r, cost: b.cost });
    g.total += b.cost;
    groups.set(b.storeId, g);
  }
  const stores = st.stores.map((s) => {
    const c = known.map((r) => r.costs.find((x) => x.storeId === s.id)).filter(Boolean);
    return { storeId: s.id, count: c.length, total: c.reduce((a, x) => a + x.cost, 0) };
  }).filter((s) => s.count).sort((a, b) => b.count - a.count || a.total - b.total);
  return {
    groups: [...groups.values()].sort((a, b) => b.rows.length - a.rows.length),
    unknown: rows.filter((r) => !r.costs.length),
    stores, knownCount: known.length,
    total: known.reduce((a, r) => a + r.costs[0].cost, 0),
  };
}

/* ---------- التعديل ---------- */

export function addPrice(st, { productId, storeId, price, size = 1, unit = 'pc', qty = 1, date = today(), bought = true, offer = false, receiptId = null }) {
  const p = { id: uid(), productId, storeId, price, size, unit, qty, date, bought, offer, receiptId, at: Date.now() };
  st.prices.push(p);
  return p;
}

/** يحفظ الفاتورة بعد مراجعتها. */
export function commitDraft(st, d) {
  const items = d.items.filter((i) => i.name.trim() && i.price > 0 && i.size > 0 && i.qty > 0);
  const store = byId(st.stores, d.storeId) || ensureStore(st, d.storeName);
  const rec = { id: uid(), storeId: store.id, date: d.date, total: d.total || draftTotal(d), at: Date.now() };
  st.receipts.push(rec);
  for (const i of items) {
    const old = byId(st.products, i.productId) || findProduct(st, i.name), p = old || ensureProduct(st, i.name);
    if (!old && i.cat) p.cat = i.cat;
    // نص الفاتورة يصبح اسمًا بديلًا، فيُعرف المنتج تلقائيًا في المرة القادمة
    if (i.raw && !findProduct(st, i.raw)) p.aliases.push(i.raw);
    addPrice(st, { productId: p.id, storeId: store.id, price: i.price, size: i.size, unit: i.unit, qty: i.qty, date: d.date, receiptId: rec.id });
    for (const l of st.list) if (l.productId === p.id) l.done = true;
  }
  st.settings.currentStore = store.id;
  st.draft = null;
  return rec;
}
/**
 * كل ما سُجّل مجمّعًا: الفواتير، والأغراض المفردة حسب اليوم والمحل.
 * هكذا يظهر كل غرض في السجل مهما كانت طريقة تسجيله.
 */
export function purchases(st) {
  const groups = new Map(st.receipts.map((r) => [r.id, { key: r.id, receipt: r, storeId: r.storeId, date: r.date, at: r.at, total: r.total, rows: [] }]));
  for (const p of st.prices) {
    let g = groups.get(p.receiptId);
    if (!g) {
      const key = `${p.date}|${p.storeId}`;
      g = groups.get(key) || { key, receipt: null, storeId: p.storeId, date: p.date, at: 0, total: 0, rows: [] };
      groups.set(key, g);
      if (p.bought) g.total += p.price * p.qty;
      g.at = Math.max(g.at, p.at);
    }
    g.rows.push(p);
  }
  return [...groups.values()].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : b.at - a.at));
}

/** ينفّذ تعديلًا على سعر، ويحدّث مجموع فاتورته إن كان مساويًا لمجموع أغراضها. */
function keepTotal(st, price, change) {
  const r = byId(st.receipts, price.receiptId);
  const sum = () => st.prices.filter((p) => p.receiptId === r.id).reduce((a, p) => a + p.price * p.qty, 0);
  const matched = r && Math.abs(r.total - sum()) < 0.005;
  change();
  if (matched) r.total = sum();
}
export const editPrice = (st, id, patch) => { const p = byId(st.prices, id); keepTotal(st, p, () => Object.assign(p, patch)); };
export function deletePrice(st, id) {
  const { receiptId } = byId(st.prices, id);
  keepTotal(st, byId(st.prices, id), () => { st.prices = st.prices.filter((p) => p.id !== id); });
  // فاتورة لم يبقَ فيها شيء لا معنى لبقائها
  if (receiptId && !st.prices.some((p) => p.receiptId === receiptId)) st.receipts = st.receipts.filter((r) => r.id !== receiptId);
}

export const draftTotal = (d) => d.items.reduce((a, i) => a + i.price * i.qty, 0);
export const duplicateReceipt = (st, d) => st.receipts.find((r) => r.storeId === d.storeId && r.date === d.date
  && Math.abs(r.total - (d.total || draftTotal(d))) < 0.002);

/** إعادة تسمية، وإن كان الاسم موجودًا يُدمج السجلان. */
export function renameProduct(st, id, name) {
  const p = byId(st.products, id);
  const other = findProduct(st, name);
  if (!other || other === p) { p.name = name.trim(); return p; }
  other.aliases = [...new Set([...other.aliases, p.name, ...p.aliases])];
  other.codes = [...new Set([...(other.codes || []), ...(p.codes || [])])];
  other.cat ||= p.cat;
  for (const x of st.prices) if (x.productId === id) x.productId = other.id;
  const had = st.list.some((l) => l.productId === other.id);
  st.list = had ? st.list.filter((l) => l.productId !== id) : st.list.map((l) => (l.productId === id ? { ...l, productId: other.id } : l));
  st.products = st.products.filter((x) => x.id !== id);
  return other;
}
export function deleteProduct(st, id) {
  for (const p of history(st, id)) deletePrice(st, p.id);
  st.products = st.products.filter((p) => p.id !== id);
  st.list = st.list.filter((l) => l.productId !== id);
}
export function renameStore(st, id, name) {
  const s = byId(st.stores, id);
  const other = findStore(st, name);
  if (!other || other === s) { s.name = name.trim(); return s; }
  for (const x of [...st.prices, ...st.receipts]) if (x.storeId === id) x.storeId = other.id;
  if (st.settings.currentStore === id) st.settings.currentStore = other.id;
  st.stores = st.stores.filter((x) => x.id !== id);
  return other;
}
export function deleteStore(st, id) {
  st.stores = st.stores.filter((s) => s.id !== id);
  st.prices = st.prices.filter((p) => p.storeId !== id);
  st.receipts = st.receipts.filter((r) => r.storeId !== id);
  if (st.settings.currentStore === id) st.settings.currentStore = null;
}
export function deleteReceipt(st, id) {
  st.receipts = st.receipts.filter((r) => r.id !== id);
  st.prices = st.prices.filter((p) => p.receiptId !== id);
}
export function addToList(st, productId, qty = 1) {
  const l = st.list.find((x) => x.productId === productId);
  if (l) { l.qty = l.done ? qty : l.qty + qty; l.done = false; } else st.list.push({ id: uid(), productId, qty, done: false });
}

export function spending(st, from, to) {
  const rows = st.prices.filter((p) => p.bought && (!from || p.date >= from) && (!to || p.date <= to));
  const stores = {};
  let total = 0;
  for (const p of rows) { const c = p.price * p.qty; total += c; stores[p.storeId] = (stores[p.storeId] || 0) + c; }
  return { total, count: rows.length, stores: Object.entries(stores).map(([id, sum]) => ({ store: storeName(st, id), sum })).sort((a, b) => b.sum - a.sum) };
}

/* ---------- نسخة احتياطية ---------- */

export function exportData(st) {
  const { stores, products, prices, receipts, list } = st;
  return { app: 'arkhas', v: 1, exported: today(), currency: st.settings.currency, stores, products, prices, receipts, list };
}

/** يدمج نسخة احتياطية دون حذف شيء ودون تكرار، ويتجاهل السجلات غير السليمة. */
export function importData(st, data) {
  if (data?.app !== 'arkhas' || !Array.isArray(data.prices)) throw new Error('هذا الملف ليس نسخة احتياطية من التطبيق');
  const arr = (x) => (Array.isArray(x) ? x.filter((y) => y && typeof y === 'object') : []);
  const named = (x) => typeof x.name === 'string' && x.name.trim();
  const S = {}, P = {};
  if (!st.prices.length && CURRENCIES[data.currency]) st.settings.currency = data.currency;
  for (const s of arr(data.stores)) if (named(s)) {
    if (byId(st.stores, s.id)) S[s.id] = s.id;
    else { let x = findStore(st, s.name); if (!x) { x = { id: String(s.id), name: s.name }; st.stores.push(x); } S[s.id] = x.id; }
  }
  for (const p of arr(data.products)) if (named(p)) {
    let x = byId(st.products, p.id) || findProduct(st, p.name);
    if (!x) { x = { id: String(p.id), name: p.name, aliases: [], at: num(p.at) }; st.products.push(x); }
    x.aliases = [...new Set([...x.aliases, ...(Array.isArray(p.aliases) ? p.aliases.map(String) : [])])];
    x.codes = [...new Set([...(x.codes || []), ...(Array.isArray(p.codes) ? p.codes.map(String).filter((c) => /^\d{8,14}$/.test(c)) : [])])];
    if (!x.cat && /^[a-z]{2,10}$/.test(p.cat || '')) x.cat = p.cat;
    P[p.id] = x.id;
  }
  const recIds = new Set(st.receipts.map((r) => r.id));
  for (const r of arr(data.receipts)) if (!recIds.has(r.id) && S[r.storeId] && validDate(r.date)) {
    st.receipts.push({ id: String(r.id), storeId: S[r.storeId], date: r.date, total: num(r.total), at: num(r.at) });
  }
  const ids = new Set(st.prices.map((p) => p.id));
  let added = 0;
  for (const p of arr(data.prices)) {
    if (ids.has(p.id) || !P[p.productId] || !S[p.storeId] || !UNITS[p.unit] || !(num(p.price) > 0) || !(num(p.size) > 0) || !validDate(p.date)) continue;
    st.prices.push({
      id: String(p.id), productId: P[p.productId], storeId: S[p.storeId], price: num(p.price), size: num(p.size), unit: p.unit,
      qty: num(p.qty) || 1, date: p.date, bought: !!p.bought, offer: !!p.offer, receiptId: p.receiptId ? String(p.receiptId) : null, at: num(p.at),
    });
    added++;
  }
  for (const l of arr(data.list)) if (P[l.productId] && !st.list.some((x) => x.productId === P[l.productId])) {
    st.list.push({ id: String(l.id), productId: P[l.productId], qty: num(l.qty) || 1, done: !!l.done });
  }
  return added;
}

/* ---------- بيانات تجريبية (كل معرّفاتها تبدأ بـ demo) ---------- */

export function loadDemo(st) {
  const ago = (n) => { const d = new Date(); d.setDate(d.getDate() - n); return today(d); };
  const stores = ['هايبر الواحة', 'بقالة الحي', 'سوق الجملة'];
  const rows = [
    ['أرز بسمتي', 5, 'kg', [[0, 3.2, 12], [1, 3.65, 30], [2, 2.95, 41]]],
    ['زيت دوار الشمس', 1.5, 'l', [[0, 1.35, 12], [1, 1.5, 6]]],
    ['حليب طازج', 2, 'l', [[0, 0.95, 5], [1, 0.9, 3]]],
    ['سكر', 2, 'kg', [[0, 0.78, 12], [2, 0.65, 41]]],
    ['بيض', 30, 'pc', [[0, 1.6, 5], [1, 1.75, 3], [2, 1.45, 100]]],
    ['مسحوق غسيل', 3, 'kg', [[0, 2.8, 26], [2, 2.55, 41]]],
  ];
  stores.forEach((name, i) => st.stores.push({ id: 'demo-s' + i, name: name + ' (مثال)' }));
  rows.forEach(([name, size, unit, ps], i) => {
    st.products.push({ id: 'demo-p' + i, name, aliases: [] });
    ps.forEach(([s, price, d], j) => st.prices.push({
      id: `demo-r${i}-${j}`, productId: 'demo-p' + i, storeId: 'demo-s' + s, price, size, unit, qty: 1, date: ago(d), bought: true, receiptId: null, at: Date.now() - d * 864e5,
    }));
    // أسعار أقدم حتى تظهر حركة السعر في المثال
    const [s, price, d] = ps[0];
    [[33, 0.95], [66, 0.88]].forEach(([k, f]) => st.prices.push({
      id: `demo-h${i}-${k}`, productId: 'demo-p' + i, storeId: 'demo-s' + s, price: Math.round(price * f * 100) / 100, size, unit, qty: 1, date: ago(d + k), bought: true, receiptId: null, at: Date.now() - (d + k) * 864e5,
    }));
  });
  [0, 1, 3, 4].forEach((i) => st.list.push({ id: 'demo-l' + i, productId: 'demo-p' + i, qty: 1, done: false }));
  st.settings.currentStore = 'demo-s1';
}
const isDemo = (x) => String(x.id).startsWith('demo-');
export const hasDemo = (st) => st.prices.some(isDemo) || st.stores.some(isDemo);
/** يحذف الأمثلة ويُبقي أي سعر حقيقي سجّلته مع منتجه ومحله. */
export function clearDemo(st) {
  st.prices = st.prices.filter((p) => !isDemo(p));
  st.list = st.list.filter((l) => !isDemo(l));
  const keepP = new Set([...st.prices, ...st.list].map((p) => p.productId));
  const keepS = new Set([...st.prices, ...st.receipts].map((p) => p.storeId));
  st.products = st.products.filter((p) => !isDemo(p) || keepP.has(p.id));
  st.stores = st.stores.filter((s) => !isDemo(s) || keepS.has(s.id));
  // ما بقي منها أصبح حقيقيًا: معرّف جديد حتى لا يُعدّ مثالًا بعد الآن
  const swap = (arr, key) => arr.filter(isDemo).forEach((x) => {
    const id = uid();
    for (const r of [...st.prices, ...st.receipts, ...st.list]) if (r[key] === x.id) r[key] = id;
    if (st.settings.currentStore === x.id) st.settings.currentStore = id;
    x.id = id; x.name = x.name.replace(' (مثال)', '');
  });
  swap(st.products, 'productId'); swap(st.stores, 'storeId');
  if (!byId(st.stores, st.settings.currentStore)) st.settings.currentStore = null;
}
