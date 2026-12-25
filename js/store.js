// قاعدة البيانات المحلية + المزامنة مع Google Apps Script
import { t } from './i18n.js';
import { num, r3, uid, today } from './util.js';
import { SCHEMA, NUMERIC, BOOLEAN, DEFAULT_SETTINGS, TYPES, FLAVOR_EN, defaultItems } from './schema.js';
import { computeInvoice } from './calc.js';

const DB_KEY = 'fawater_db_v1';
const Q_KEY = 'fawater_queue_v1';
const CONN_KEY = 'fawater_conn_v1';
const META_KEY = 'fawater_meta_v1';

let db = null;
let queue = [];
let conn = { url: '', token: '' };
const listeners = new Set();

export const sync = { busy: false, error: '', lastSync: '', pending: 0 };
let lastRev = ''; // رقم آخر نسخة من الشيت وصلت لهذا الجهاز
const POLL_MS = 20_000;

// ---------- التهيئة والحفظ ----------

export function init() {
  try { db = JSON.parse(localStorage.getItem(DB_KEY)); } catch { db = null; }
  if (!db || !db.settings) {
    db = { settings: { ...DEFAULT_SETTINGS }, items: defaultItems(), parties: [], invoices: [] };
    persist();
  }
  const existed = db.invoices.length > 0 || db.parties.length > 0 || !!db.settings.nameAr;
  db.settings = { ...DEFAULT_SETTINGS, ...db.settings };
  try { queue = JSON.parse(localStorage.getItem(Q_KEY)) || []; } catch { queue = []; }
  try { conn = { ...conn, ...JSON.parse(localStorage.getItem(CONN_KEY)) }; } catch { /* */ }
  try {
    const meta = JSON.parse(localStorage.getItem(META_KEY)) || {};
    sync.lastSync = meta.lastSync || '';
    lastRev = meta.rev || '';
  } catch { /* */ }
  sync.pending = queue.length;
  fillEnglishNames();
  // مرة واحدة على جهاز فيه بيانات سابقة: الضريبة "للعلم فقط" ولا تُضاف إلى المجموع
  if (existed && !db.settings.vatNoticeSet) {
    saveSettings(db.settings.priceMode === 'exclusive' ? { priceMode: 'notice', vatNoticeSet: true } : { vatNoticeSet: true });
  }

  window.addEventListener('online', () => syncNow());
  // مزامنة تلقائية: فحص سريع لرقم النسخة كل 20 ثانية، وسحب البيانات فقط عند وجود تغيير من جهاز آخر
  setInterval(() => { if (document.visibilityState === 'visible') syncNow({ quiet: true }); }, POLL_MS);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') syncNow({ quiet: true }); });
}

/** إضافة الاسم الإنجليزي للأصناف المعروفة التي حُفظت قبل إضافة هذا الحقل */
function fillEnglishNames() {
  db.items.forEach((it) => {
    if (!it.nameEn && FLAVOR_EN[it.name]) {
      it.nameEn = FLAVOR_EN[it.name];
      enqueue({ key: 'Items:' + it.id, op: 'upsert', sheet: 'Items', row: pick('Items', it) });
    }
  });
  persist();
}

function persist() {
  localStorage.setItem(DB_KEY, JSON.stringify(db));
}
function persistQueue() {
  localStorage.setItem(Q_KEY, JSON.stringify(queue));
  sync.pending = queue.length;
}

export function onChange(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
function emit(what) {
  listeners.forEach((fn) => fn(what));
}

// ---------- القراءة ----------

export const settings = () => db.settings;
export const items = (activeOnly = false) =>
  db.items.filter((i) => !activeOnly || i.active).sort((a, b) => num(a.sort) - num(b.sort));
export const getItem = (id) => db.items.find((i) => i.id === id);
export const parties = (kind) =>
  db.parties.filter((p) => !kind || p.kind === kind).sort((a, b) => a.name.localeCompare(b.name, 'ar'));
export const getParty = (id) => db.parties.find((p) => p.id === id);
export const invoices = () => db.invoices;
export const getInvoice = (id) => db.invoices.find((i) => i.id === id);
export const getConn = () => ({ ...conn });

// ---------- الكتابة ----------

export function saveSettings(patch) {
  db.settings = { ...db.settings, ...patch };
  persist();
  enqueue({ key: 'settings', op: 'settings', rows: settingsRows() });
  emit('settings');
}

export function saveItem(item) {
  const it = { ...item };
  if (!it.id) {
    it.id = 'itm' + uid();
    it.sort = Math.max(0, ...db.items.map((i) => num(i.sort))) + 1;
  }
  upsert(db.items, it);
  persist();
  enqueue({ key: 'Items:' + it.id, op: 'upsert', sheet: 'Items', row: pick('Items', it) });
  emit('items');
  return it;
}

/** حذف صنف: إن كان مستخدمًا في فواتير يُعطَّل فقط */
export function deleteItem(id) {
  const used = db.invoices.some((inv) => inv.lines.some((l) => l.itemId === id));
  if (used) {
    const it = getItem(id);
    saveItem({ ...it, active: false });
    return 'deactivated';
  }
  db.items = db.items.filter((i) => i.id !== id);
  persist();
  enqueue({ key: 'Items:' + id, op: 'delete', sheet: 'Items', id });
  emit('items');
  return 'deleted';
}

export function saveParty(party) {
  const p = { ...party };
  if (!p.id) p.id = (p.kind === 'supplier' ? 'sup' : 'cus') + uid();
  upsert(db.parties, p);
  persist();
  enqueue({ key: 'Parties:' + p.id, op: 'upsert', sheet: 'Parties', row: pick('Parties', p) });
  emit('parties');
  return p;
}

export function deleteParty(id) {
  if (db.invoices.some((i) => i.partyId === id)) return false;
  db.parties = db.parties.filter((p) => p.id !== id);
  persist();
  enqueue({ key: 'Parties:' + id, op: 'delete', sheet: 'Parties', id });
  emit('parties');
  return true;
}

export function formatNumber(type, seq) {
  const s = db.settings;
  return (s[`prefix_${type}`] ?? TYPES[type].prefix) + String(seq).padStart(num(s.numberPad) || 4, '0');
}

export function nextNumber(type) {
  const start = num(db.settings[`start_${type}`]) || 1;
  const max = Math.max(start - 1, ...db.invoices.filter((i) => i.type === type).map((i) => num(i.seq)));
  const seq = max + 1;
  return { seq, number: formatNumber(type, seq) };
}

/** فاتورة جديدة بقيم الإعدادات العامة */
export function newInvoice(type) {
  const s = db.settings;
  return {
    id: '', type, number: '', seq: 0, date: today(), partyId: '', partyName: '', partyVat: '',
    vatEnabled: !!s.vatEnabled, vatRate: num(s.vatRate), priceMode: s.priceMode,
    discountType: 'none', discountValue: 0, notes: '', sourceId: '', convertedTo: '',
    lines: [], payments: [],
  };
}

export function saveInvoice(draft) {
  const inv = JSON.parse(JSON.stringify(draft));
  const isNew = !inv.id;
  const now = new Date().toISOString();
  if (isNew) {
    inv.id = 'inv' + uid();
    inv.createdAt = now;
  }
  if (!inv.number) Object.assign(inv, nextNumber(inv.type));
  const party = getParty(inv.partyId);
  if (party) {
    inv.partyName = party.name;
    inv.partyVat = party.vatNo || '';
  }
  inv.lines.forEach((l, i) => { if (!l.id) l.id = 'ln' + uid(); l.sort = i + 1; });
  inv.payments.forEach((p) => { if (!p.id) p.id = 'pay' + uid(); });
  computeInvoice(inv);
  inv.updatedAt = now;
  upsert(db.invoices, inv);

  // ربط عرض السعر بالفاتورة المحوّلة منه
  if (isNew && inv.sourceId) {
    const q = getInvoice(inv.sourceId);
    if (q && q.type === 'quote') {
      q.convertedTo = inv.id;
      computeInvoice(q);
      enqueueInvoice(q);
    }
  }
  persist();
  enqueueInvoice(inv);
  emit('invoices');
  return inv;
}

export function deleteInvoice(id) {
  const inv = getInvoice(id);
  if (!inv) return;
  db.invoices = db.invoices.filter((i) => i.id !== id);
  // فك الربط مع عرض السعر
  db.invoices.forEach((q) => {
    if (q.convertedTo === id) {
      q.convertedTo = '';
      computeInvoice(q);
      enqueueInvoice(q);
    }
  });
  persist();
  enqueue({ key: 'inv:' + id, op: 'deleteInvoice', id });
  emit('invoices');
}

/** نسخة مسودة لفاتورة بيع من عرض سعر */
export function draftFromQuote(quoteId) {
  const q = getInvoice(quoteId);
  const inv = newInvoice('sale');
  Object.assign(inv, {
    partyId: q.partyId, vatEnabled: q.vatEnabled, vatRate: q.vatRate, priceMode: q.priceMode,
    discountType: q.discountType, discountValue: q.discountValue, notes: q.notes, sourceId: q.id,
    lines: q.lines.map((l) => ({ ...l, id: '' })),
  });
  return inv;
}

function upsert(list, obj) {
  const i = list.findIndex((x) => x.id === obj.id);
  if (i === -1) list.push(obj);
  else list[i] = obj;
}

function pick(sheet, obj) {
  const o = {};
  SCHEMA[sheet].forEach((k) => (o[k] = obj[k] ?? ''));
  return o;
}

function settingsRows() {
  return Object.entries(db.settings).map(([key, value]) => ({ key, value: typeof value === 'string' ? value : JSON.stringify(value) }));
}

function invoicePayload(inv) {
  return {
    invoice: pick('Invoices', inv),
    lines: inv.lines.map((l) => pick('Lines', { ...l, invoiceId: inv.id })),
    payments: inv.payments.map((p) => pick('Payments', { ...p, invoiceId: inv.id })),
  };
}

function enqueueInvoice(inv) {
  enqueue({ key: 'inv:' + inv.id, op: 'saveInvoice', ...invoicePayload(inv) });
}

// ---------- طابور المزامنة ----------

function enqueue(op) {
  queue = queue.filter((q) => q.key !== op.key);
  queue.push(op);
  persistQueue();
  scheduleSync();
}

let syncTimer;
function scheduleSync() {
  clearTimeout(syncTimer);
  if (conn.url) syncTimer = setTimeout(() => syncNow({ quiet: true }), 800);
  emit('sync');
}

export function setConn(url, token) {
  const changed = url.trim() !== conn.url;
  conn = { url: url.trim(), token: token.trim() };
  if (changed) { lastRev = ''; saveMeta(); }
  localStorage.setItem(CONN_KEY, JSON.stringify(conn));
  emit('sync');
}

async function api(method, payload) {
  if (!conn.url) throw new Error(t('لم يتم ضبط رابط Google Apps Script'));
  let res;
  if (method === 'GET') {
    const u = new URL(conn.url);
    Object.entries({ token: conn.token, ...payload }).forEach(([k, v]) => u.searchParams.set(k, v));
    res = await fetch(u.toString());
  } else {
    // text/plain لتفادي طلب preflight (CORS) مع Apps Script
    res = await fetch(conn.url, { method: 'POST', body: JSON.stringify({ token: conn.token, ...payload }) });
  }
  const text = await res.text();
  let data;
  try { data = JSON.parse(text); } catch { throw new Error(t('استجابة غير متوقعة من السكربت — تأكد من النشر كـ Web App بصلاحية "Anyone"')); }
  if (!data.ok) throw new Error(data.error || t('خطأ من الخادم'));
  return data;
}

export async function testConnection() {
  const d = await api('GET', { action: 'ping' });
  return d;
}

function saveMeta() {
  localStorage.setItem(META_KEY, JSON.stringify({ lastSync: sync.lastSync, rev: lastRev }));
}

/**
 * إرسال العمليات المعلّقة ثم سحب أحدث البيانات إن تغيّرت.
 * force: سحب كامل حتى لو لم يتغير رقم النسخة.
 */
let running = null;
export function syncNow(opts = {}) {
  if (!conn.url) return Promise.resolve();
  // مزامنة جارية: الطلب الصامت يكتفي بها، والطلب الصريح ينتظرها ثم يعمل من جديد
  if (running) return opts.quiet ? running : running.then(() => syncNow(opts));
  running = doSync(opts).finally(() => { running = null; });
  return running;
}

async function doSync({ quiet = false, pull = true, force = false } = {}) {
  if (!navigator.onLine) { sync.error = t('لا يوجد اتصال بالإنترنت'); emit('sync'); return; }
  sync.busy = true;
  sync.error = '';
  // الفحص الدوري الصامت لا يغيّر مؤشر الحالة إلا إذا كان هناك ما يُرسل
  const visible = !quiet || queue.length > 0;
  if (visible) emit('sync');
  try {
    // أول ربط لهذا الجهاز بهذا الشيت: إن كان الشيت فارغًا تُرفع كل البيانات المحلية،
    // وإلا ينضم الجهاز للبيانات الموجودة (تُرسل تعديلاته المعلّقة ثم يسحب الشيت)
    if (!lastRev && pull) {
      const first = await api('GET', { action: 'all' });
      if (!(first.data?.Items || []).length) await pushAll();
    }
    while (queue.length) {
      const batch = queue.slice(0, 40);
      const res = await api('POST', { action: 'ops', ops: batch });
      const sent = new Set(batch);
      queue = queue.filter((q) => !sent.has(q));
      persistQueue();
      applyRenumber(res.renumbered || []);
      // إن لم يكتب أحد غيرنا منذ آخر سحب، فنسختنا مطابقة للشيت ولا داعي لسحبها
      if (res.rev && res.revBefore === lastRev && !res.renumbered?.length) lastRev = res.rev;
    }
    if (pull) {
      let changed = force || !lastRev;
      if (!changed) {
        const r = await api('GET', { action: 'rev' });
        changed = r.rev !== lastRev;
      }
      if (changed) await pullAll();
    }
    sync.lastSync = new Date().toISOString();
    saveMeta();
  } catch (e) {
    sync.error = e.message || String(e);
    if (!quiet) throw e;
  } finally {
    sync.busy = false;
    emit('sync');
  }
}

function applyRenumber(list) {
  if (!list.length) return;
  list.forEach((r) => {
    const inv = getInvoice(r.id);
    if (inv) { inv.number = r.number; inv.seq = num(r.seq); }
  });
  persist();
  emit('invoices');
}

async function pullAll() {
  const res = await api('GET', { action: 'all' });
  const d = res.data || {};
  if (!(d.Items || []).length) {
    // الشيت بلا أصناف (أُفرغ أو لم يُهيّأ): لا نستبدل البيانات المحلية بقائمة فارغة
    await pushAll();
    return;
  }
  if (queue.length) return; // تغييرات جديدة حدثت أثناء السحب
  lastRev = res.rev || '';
  db = fromServer(d);
  fillEnglishNames();
  persist();
  emit('all');
}

/** رفع كل البيانات المحلية (يستبدل محتوى الشيت) */
export async function pushAll() {
  const data = {
    Settings: settingsRows(),
    Items: db.items.map((i) => pick('Items', i)),
    Parties: db.parties.map((p) => pick('Parties', p)),
    Invoices: [], Lines: [], Payments: [],
  };
  db.invoices.forEach((inv) => {
    const p = invoicePayload(inv);
    data.Invoices.push(p.invoice);
    data.Lines.push(...p.lines);
    data.Payments.push(...p.payments);
  });
  const res = await api('POST', { action: 'importAll', data });
  lastRev = res.rev || '';
  queue = [];
  persistQueue();
  saveMeta();
}

function normRow(sheet, row) {
  const o = {};
  SCHEMA[sheet].forEach((k) => {
    let v = row[k];
    if (NUMERIC.has(k)) v = num(v);
    else if (BOOLEAN.has(k)) v = v === true || v === 'true' || v === 'TRUE' || v === 1 || v === '1';
    else v = v == null ? '' : String(v);
    o[k] = v;
  });
  return o;
}

function fromServer(d) {
  const s = { ...DEFAULT_SETTINGS };
  (d.Settings || []).forEach(({ key, value }) => {
    if (!key) return;
    const def = DEFAULT_SETTINGS[key];
    let v = value;
    if (typeof def === 'number') v = num(value);
    else if (typeof def === 'boolean') v = value === true || value === 'true' || value === 'TRUE';
    else v = value == null ? '' : String(value);
    s[key] = v;
  });
  const lines = (d.Lines || []).map((r) => normRow('Lines', r));
  const pays = (d.Payments || []).map((r) => normRow('Payments', r));
  const byInv = (list) => list.reduce((m, x) => ((m[x.invoiceId] ||= []).push(x), m), {});
  const L = byInv(lines), P = byInv(pays);
  const invs = (d.Invoices || []).map((r) => {
    const inv = normRow('Invoices', r);
    inv.lines = (L[inv.id] || []).sort((a, b) => a.sort - b.sort);
    inv.payments = P[inv.id] || [];
    return inv;
  });
  return {
    settings: s,
    items: (d.Items || []).map((r) => normRow('Items', r)),
    parties: (d.Parties || []).map((r) => normRow('Parties', r)),
    invoices: invs,
  };
}

// ---------- نسخ احتياطي ----------

export function exportBackup() {
  return JSON.stringify({ app: 'fawater', version: 1, exportedAt: new Date().toISOString(), db }, null, 1);
}

export function importBackup(text) {
  const o = JSON.parse(text);
  if (!o.db || !o.db.settings || !Array.isArray(o.db.items)) throw new Error(t('ملف غير صالح'));
  db = o.db;
  db.settings = { ...DEFAULT_SETTINGS, ...db.settings };
  db.invoices.forEach((inv) => computeInvoice(inv));
  persist();
  emit('all');
}

export function resetItemsToDefault() {
  const existing = new Set(db.items.map((i) => i.name + '|' + i.size));
  defaultItems().forEach((it) => {
    if (!existing.has(it.name + '|' + it.size)) saveItem({ ...it, id: '' });
  });
}

export { r3 };
