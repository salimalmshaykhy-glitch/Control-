import * as C from './core.js?v=7';
import { load, save } from './db.js?v=7';
import { AiError, chat, readReceipt, testKey } from './ai.js?v=7';
import * as X from './smart.js?v=7';
import { canonical, lookup, startScan, validCode } from './scan.js?v=7';

const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const view = $('#view'), sheet = $('#sheet'), toastEl = $('#toast');

let st = C.emptyState();
const freshForm = () => ({ productId: null, price: '', size: '1', unit: 'pc', qty: '1', offer: false });
const ui = { page: 'check', q: '', form: freshForm(), seg: 'products', logQ: '', busy: null, thinking: false, picked: null, cat: '' };

/* ---------- أدوات عرض ---------- */

const PATHS = {
  tag: '<path d="M3 12V4h8l10 10-7 7z"/><circle cx="7.5" cy="8" r="1.2"/>',
  list: '<path d="M9 6h11M9 12h11M9 18h11M4 6l.5.5L6 5M4 12l.5.5L6 11M4 18l.5.5L6 17"/>',
  cam: '<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>',
  log: '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6"/>',
  chat: '<path d="M4 5h16v11H10l-5 4v-4H4zM8.5 10.5h.01M12 10.5h.01M15.5 10.5h.01"/>',
  gear: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>', check: '<path d="M5 12l5 5 9-10"/>', plus: '<path d="M12 5v14M5 12h14"/>', minus: '<path d="M5 12h14"/>',
  pin: '<path d="M12 21s7-6.5 7-11a7 7 0 0 0-14 0c0 4.500 7 11 7 11z"/><circle cx="12" cy="10" r="2"/>',
  bar: '<path d="M4 5v14M8 5v14M11 5v14M15 5v14M18 5v14M20.500 5v14"/>', scale: '<path d="M12 4v16M7 20h10M5 7h14M5 7l-2.500 6h5zM19 7l-2.500 6h5z"/>', share: '<path d="M12 15V4M8 7.500L12 4l4 3.500M5 12v8h14v-8"/>', sum: '<path d="M5 20V11M12 20V5M19 20v-6"/>',
  send: '<path d="M20 4L4 11l6 3 3 6z"/>', trash: '<path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13"/>', down: '<path d="M6 9l6 6 6-6"/>',
};
const icon = (n) => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${PATHS[n]}</svg>`;
const cur = () => C.CURRENCIES[st.settings.currency] || C.CURRENCIES.OMR;
const fix = (n) => Number(n).toFixed(cur()[1]);
const money = (n) => `<span class="n">${fix(n)}</span> ${cur()[0]}`;
const moneyT = (n) => `${fix(n)} ${cur()[0]}`;
const short = (n) => String(Math.round(n * 1000) / 1000);
const pack = (p) => (p.size === 1 ? C.UNITS[p.unit].label : `${short(p.size)} ${C.UNITS[p.unit].label}`);
const pname = (id) => C.byId(st.products, id)?.name || 'منتج محذوف';
const sname = (id) => C.storeName(st, id);
function count(n, one, two, few, many) {
  if (n === 1) return one; if (n === 2) return two;
  const r = n % 100;
  return `${n} ${r >= 3 && r <= 10 ? few : many}`;
}
function when(date) {
  const d = C.daysAgo(date);
  if (d <= 0) return 'اليوم'; if (d === 1) return 'أمس';
  if (d < 30) return 'قبل ' + count(d, '', 'يومين', 'أيام', 'يومًا');
  const m = Math.round(d / 30.4);
  return m < 12 ? 'قبل ' + count(m, 'شهر', 'شهرين', 'أشهر', 'شهرًا') : 'قبل أكثر من سنة';
}
const unitSelect = (val, attrs) => `<select ${attrs}>${Object.entries(C.UNITS).map(([k, u]) => `<option value="${k}"${k === val ? ' selected' : ''}>${u.label}</option>`).join('')}</select>`;

let toastT;
function toast(msg, undo) {
  toastEl.innerHTML = `<span>${esc(msg)}</span>${undo ? '<button data-act="undo">تراجع</button>' : ''}`;
  // النافذة المنبثقة فوق كل شيء، فنضع الإشعار داخلها ما دامت مفتوحة
  (sheet.open ? sheet : document.body).append(toastEl);
  toastEl.hidden = false;
  toastEl._undo = undo;
  clearTimeout(toastT);
  toastT = setTimeout(() => { toastEl.hidden = true; }, undo ? 7000 : 4000);
}
let readable = true; // إن فشلت القراءة فلا نكتب فوق بيانات موجودة
const persist = () => (readable ? save(st) : Promise.reject()).catch(() => toast('تعذّر الحفظ على الهاتف. تأكد من وجود مساحة ومن أنك لست في وضع التصفح الخفي.'));

/** تعديل ثم حفظ ثم رسم، مع تراجع اختياري. */
function mutate(fn, msg, undoable) {
  const before = undoable && structuredClone(st);
  const r = fn();
  persist(); render();
  if (msg) toast(msg, before && (() => { st = before; persist(); render(); }));
  return r;
}

/* ---------- النوافذ ---------- */

let onPick = null, onCancel = null, stay = null;
function openSheet(title, body, focus) {
  endScan(); onCancel = null; stay = null;
  if (sheet.contains(toastEl)) document.body.append(toastEl);
  sheet.innerHTML = `<div class="in"><div class="head"><h2>${esc(title)}</h2><button class="icon" data-act="close" aria-label="إغلاق">${icon('x')}</button></div>${body}</div>`;
  if (!sheet.open) sheet.showModal();
  sheet.scrollTop = 0;
  if (focus) $(focus, sheet)?.focus();
}
sheet.addEventListener('close', () => { endScan(); const c = onCancel; onCancel = null; c?.(); if (sheet.contains(toastEl)) document.body.append(toastEl); });
sheet.addEventListener('click', (e) => { if (e.target === sheet) sheet.close(); });

/** قائمة اختيار مع بحث وإضافة اسم جديد. */
function pick(title, hint, find, cb, value = '', multi = false) {
  openSheet(title, `<input id="pick-q" placeholder="${esc(hint)}" value="${esc(value)}" autocomplete="off" enterkeyhint="done"><ul class="items" id="pick-r"></ul>`, value ? null : '#pick-q');
  onPick = cb;
  const q = $('#pick-q'), out = $('#pick-r');
  const draw = () => {
    const t = q.value.trim(), hits = find(t).slice(0, 40);
    const exact = hits.some((h) => C.norm(h.name) === C.norm(t));
    const many = multi ? X.parseItems(t).length : 0;
    out.innerHTML = many > 1 ? `<li><button class="hit" data-act="pick" data-name="${esc(t)}"><span><b>أضف ${count(many, '', 'غرضين', 'أغراض', 'غرضًا')}</b><small>${esc(t)}</small></span>${icon('plus')}</button></li>` : (C.norm(t) && !exact ? `<li><button class="hit" data-act="pick" data-name="${esc(t)}"><span><b>أضف «${esc(t)}»</b><small>اسم جديد</small></span>${icon('plus')}</button></li>` : '')
      + hits.map((h) => `<li><button class="hit" data-act="pick" data-id="${esc(h.id)}"><span><b>${esc(h.name)}</b></span></button></li>`).join('');
  };
  q.addEventListener('input', draw);
  q.addEventListener('keydown', (e) => { if (e.key === 'Enter') $('button', out)?.click(); });
  draw();
  return draw;
}
const findStores = (q) => st.stores.filter((s) => C.norm(s.name).includes(C.norm(q)));
const pickStore = (cb) => pick('أي محل؟', 'ابحث أو اكتب اسم محل جديد', findStores, cb);

/* ---------- الشاشات ---------- */

const head = (title, extra = '') => `<header><div class="row"><h1>${title}</h1><button class="icon" data-act="go" data-to="settings" aria-label="الإعدادات">${icon('gear')}</button></div>${extra}</header>`;
const draftNote = () => (st.draft?.items.length ? `<div class="notice warn"><span><b>فاتورة غير محفوظة</b> فيها ${count(st.draft.items.length, 'غرض واحد', 'غرضان', 'أغراض', 'غرضًا')}.</span><button class="link" data-act="resume">أكملها واحفظ</button></div>` : '');
const backupDue = () => {
  const real = st.prices.filter((p) => !String(p.id).startsWith('demo-'));
  const last = [st.settings.lastBackup, st.settings.snooze].filter(Boolean).sort().at(-1);
  return real.length >= 20 && (!last || C.daysAgo(last) >= (last === st.settings.snooze ? 7 : 30));
};
const backupNote = () => (backupDue() ? '<div class="notice"><span>أسعارك على هذا الهاتف فقط. احفظ نسخة احتياطية.</span><button class="link" data-act="export">احفظ</button><button class="link" data-act="snooze">لاحقًا</button></div>' : '');
const budgetNote = () => {
  const b = st.settings.budget;
  if (!b) return '';
  const t = C.spending(st, monthStart()).total;
  return `<button class="budget" data-act="summary" aria-label="ملخص الشهر">${budgetBar(t, b)}</button>`;
};
const monthStart = () => C.today().slice(0, 8) + '01';
const budgetBar = (t, b) => `<span class="row"><span class="grow">${t > b ? `<b class="bad">تجاوزت الميزانية بـ ${moneyT(t - b)}</b>` : `باقٍ من ميزانية الشهر <b>${moneyT(b - t)}</b>`}</span><small>${Math.round((t / b) * 100)}%</small></span><span class="meter"><i class="${t > b ? 'over' : ''}" style="width:${Math.min(100, (t / b) * 100)}%"></i></span>`;
const demoNote = () => draftNote() + (C.hasDemo(st) ? '<div class="notice"><span>هذه أسعار مثال للتجربة.</span><button class="link" data-act="clear-demo">احذفها وابدأ</button></div>' : '');
const delBtn = (act, id, name) => `<button class="icon del" data-act="${act}" data-id="${esc(id)}" aria-label="حذف ${esc(name)}">${icon('trash')}</button>`;
/** سطر سعر مسجّل، يُفتح للتعديل. */
const entryRow = (p, sub) => `<li><button class="hit" data-act="entry" data-id="${esc(p.id)}"><span><b>${esc(pname(p.productId))}</b><small>${sub}${p.offer ? '، عرض' : ''}${p.bought ? '' : '، لم أشترِه'}</small></span><span class="price n">${fix(p.price * p.qty)}<small>${p.qty !== 1 ? `${short(p.qty)} × ` : ''}${pack(p)}</small></span></button>${delBtn('price-del', p.id, pname(p.productId))}</li>`;
const ART = '<svg class="art" viewBox="0 0 240 190" aria-hidden="true"><g transform="rotate(-8 80 90)"><rect x="14" y="40" width="120" height="112" rx="8" fill="#c8201f"/><circle cx="74" cy="56" r="6" fill="#fff"/><text x="74" y="115" text-anchor="middle" font-family="Lalezar" font-size="46" fill="#fff">3.2</text></g><path d="M74 58C70 20 100 8 120 4" fill="none" stroke="#8d7f70" stroke-width="3"/><g transform="rotate(7 160 110)"><rect x="98" y="52" width="130" height="122" rx="8" fill="#d9a900"/><rect x="98" y="46" width="130" height="122" rx="8" fill="#ffcf1a"/><circle cx="163" cy="63" r="6" fill="#fff"/><text x="163" y="128" text-anchor="middle" font-family="Lalezar" font-size="56" fill="#1d1712">2.9</text><path d="M122 144h82" stroke="#1d1712" stroke-width="4"/></g><path d="M170 58C172 30 150 10 120 4" fill="none" stroke="#8d7f70" stroke-width="3"/></svg>';

function productRow(p, act = 'choose') {
  const r = C.ranking(st, p.id), b = r[0];
  return `<li><button class="hit" data-act="${act}" data-id="${esc(p.id)}"><span><b>${esc(p.name)}</b><small>${b ? `الأرخص: ${esc(sname(b.storeId))}، ${when(b.date)}` : 'اضغط لكتابة سعره'}</small></span>${b ? `<span class="price n">${fix(b.price)}<small>${pack(b)}</small></span>` : ''}</button>${delBtn('product-ask', p.id, p.name)}</li>`;
}

function rankHtml(productId, dim) {
  const dims = dim ? [dim] : C.dimsOf(st, productId);
  return dims.map((d) => {
    const r = C.ranking(st, productId, d);
    if (!r.length) return '';
    return `<ol class="rank">${r.map((x, i) => `<li><span><b>${esc(sname(x.storeId))}</b><small>${pack(x)}، ${when(x.date)}${x.offer ? '، عرض' : ''}${i ? ` <span class="bad">أغلى ${Math.round((x.up / r[0].up - 1) * 100)}%</span>` : ''}</small></span><span class="price n">${fix(x.price)}${x.size * C.UNITS[x.unit].f !== 1 ? `<small>${fix(x.up)} ${C.DIM_LABEL[d]}</small>` : ''}</span></li>`).join('')}</ol>`;
  }).join('');
}

function verdictHtml() {
  const f = ui.form, price = C.num(f.price), size = C.num(f.size);
  if (!(price > 0) || !(size > 0)) return '';
  const v = C.verdict(st, { productId: f.productId, storeId: st.settings.currentStore, price, size, unit: f.unit });
  if (!v) return '';
  const t = X.trend(st, f.productId, C.dimOf(f.unit));
  const low = t && t.pts.length > 2 && v.mine <= t.low.up * 1.0005 ? '<p><b>أقل سعر سجّلته لهذا الغرض حتى الآن.</b></p>' : '';
  const old = low + (v.best?.offer ? '<p><small>السعر هناك كان عرضًا مؤقتًا، وقد يكون انتهى.</small></p>' : '') + (v.stale ? `<p><small>آخر سعر هناك مسجّل ${when(v.best.date)}، وقد يكون تغيّر.</small></p>` : '');
  const here = st.settings.currentStore ? sname(st.settings.currentStore) : 'هنا';
  const duel = () => `<div class="duel"><div class="${v.kind === 'buy' ? 'win' : ''}"><small>${esc(here)}، الآن</small><span class="n">${fix(price)}</span></div><div class="${v.kind === 'leave' ? 'win' : ''}"><small>${esc(sname(v.best.storeId))}، ${when(v.best.date)}</small><span class="n">${fix(v.there)}</span></div></div>`;
  const sizeNote = v.best && (v.best.size !== size || v.best.unit !== f.unit) ? `<p><small>محسوب لنفس الكمية؛ العبوة هناك ${pack(v.best)} بسعر ${moneyT(v.best.price)}.</small></p>` : '';
  if (v.kind === 'leave') return `<div class="verdict leave"><h2>اتركه، غيره أرخص</h2><p>توفّر ${moneyT(v.diff)} (${v.pct}%) إذا اشتريته من ${esc(sname(v.best.storeId))}.</p>${duel()}${sizeNote}${old}</div>`;
  if (v.kind === 'buy') return `<div class="verdict buy"><h2>اشترِ من هنا</h2><p>أرخص من كل المحلات السابقة بفارق ${moneyT(-v.diff)} (${v.pct}%).</p>${duel()}${sizeNote}${old}</div>`;
  if (v.kind === 'same') return `<div class="verdict"><h2>السعر نفسه</h2><p>يباع في ${esc(sname(v.best.storeId))} بالسعر نفسه، فلا داعي للتنقل.</p>${old}</div>`;
  if (v.kind === 'only') {
    const d = price - v.prevPrice;
    return `<div class="verdict"><h2>لا محل آخر للمقارنة</h2><p>${Math.abs(d) < 0.0005 ? 'السعر كما كان هنا' : `${d > 0 ? 'ارتفع' : 'انخفض'} ${moneyT(Math.abs(d))} عن سعره هنا`} ${when(v.prev.date)}.</p></div>`;
  }
  return `<div class="verdict"><h2>أول مرة تسجّله</h2><p>${C.history(st, f.productId).length ? 'أسعاره السابقة بوحدة قياس مختلفة، فلا يمكن مقارنتها.' : 'احفظ السعر، وسأقارن به في المرة القادمة.'}</p></div>`;
}

const V = {};

V.check = () => {
  const f = ui.form, s = C.byId(st.stores, st.settings.currentStore);
  const top = head('وين أرخص؟', `<button class="here" data-act="set-store">${icon('pin')}${s ? `أنت في ${esc(s.name)}` : 'حدد المحل الذي أنت فيه'}${icon('down')}</button>
    <div class="search"><input id="q" type="search" placeholder="اكتب اسم الغرض" aria-label="اكتب اسم الغرض" autocomplete="off" enterkeyhint="go" value="${esc(f.productId ? pname(f.productId) : ui.q)}">${f.productId ? `<button class="icon" data-act="clear-form" aria-label="غرض آخر">${icon('x')}</button>` : `<button class="icon" data-act="barcode" aria-label="امسح الباركود">${icon('bar')}</button>`}</div>${f.productId ? '' : `<button class="btn addcode" data-act="barcode">${icon('bar')}إضافة باركود</button>`}`);
  if (f.productId) {
    return top + `<div class="tagcard"><div class="card">
      <div class="big"><input id="f-price" data-f="price" inputmode="decimal" enterkeyhint="done" autocomplete="off" aria-label="السعر أمامك" placeholder="${fix(0)}" value="${esc(f.price)}"><span>${cur()[0]}</span></div>
      <div class="size"><label class="f">حجم العبوة<input id="f-size" data-f="size" inputmode="decimal" value="${esc(f.size)}"></label><label class="f">الوحدة${unitSelect(f.unit, 'id="f-unit" data-f="unit"')}</label><label class="f">كم عبوة؟<input id="f-qty" data-f="qty" inputmode="decimal" value="${esc(f.qty)}"></label></div>
      <div class="row opts"><label class="tick"><input type="checkbox" id="f-offer"${f.offer ? ' checked' : ''}>عرض مؤقت</label><button class="link" data-act="packs">أي عبوة أوفر؟</button></div>
      <button class="link codes" data-act="barcode" data-id="${esc(f.productId)}">${icon('bar')}${C.byId(st.products, f.productId)?.codes?.length ? 'إضافة باركود آخر' : 'إضافة باركود'}</button>
      <label class="row catrow"><span>القسم</span>${catSelect(prod(f.productId), 'f-cat')}</label>
    </div></div>
    <div id="verdict">${verdictHtml()}</div>
    <section><div class="row"><button class="btn" data-act="save-price" data-bought="1">اشتريته</button><button class="btn o" data-act="save-price" data-bought="">سجّل السعر فقط</button></div></section>
    ${st.prices.some((p) => p.productId === f.productId) ? `<section><h2>آخر سعر في كل محل</h2>${rankHtml(f.productId)}<button class="link" data-act="product" data-id="${esc(f.productId)}">السجل الكامل</button></section>` : ''}`;
  }
  if (!st.products.length) {
    return top + draftNote() + `<div id="results"><div class="empty">${ART}<h2>أدخل أول فاتورة</h2><p>صوّرها وسيقرأ الوكيل الأغراض والأسعار، أو اكتب اسم غرض في الأعلى.</p><button class="btn y" data-act="scan">${icon('cam')}صوّر فاتورة</button><button class="btn o" data-act="demo">جرّب بأسعار مثال</button></div></div>`;
  }
  return top + demoNote() + budgetNote() + (draftNote() || C.hasDemo(st) ? '' : backupNote()) + `<div id="results">${resultsHtml()}</div>`;
};
const swipeHint = () => (st.settings.swiped ? '' : '<p class="mute">اسحب الغرض إلى اليسار لحذفه.</p>');
const prod = (id) => C.byId(st.products, id);
/** شريط الأقسام: لا يظهر إلا قسم فيه أغراض. */
function chipsHtml() {
  const n = {};
  for (const p of st.products) { const c = X.catOf(p).id; n[c] = (n[c] || 0) + 1; }
  if (!n[ui.cat]) ui.cat = '';
  if (Object.keys(n).length < 2) return '';
  const chip = (id, name, k) => `<button data-act="cat" data-id="${id}" aria-pressed="${ui.cat === id}">${name} <small>${k}</small></button>`;
  return `<div class="cats" role="group" aria-label="الأقسام">${chip('', 'الكل', st.products.length)}${X.CATEGORIES.filter((c) => n[c.id]).map((c) => chip(c.id, c.name, n[c.id])).join('')}</div>`;
}
const inCat = (ps) => (ui.cat ? ps.filter((p) => X.catOf(p).id === ui.cat) : ps);
/** نتائج البحث بالاسم، ثم أغراض القسم إن كان المكتوب اسم قسم. */
function catHits(q, hits) {
  const seen = new Set(hits.map((p) => p.id));
  return X.matchCategories(q).map((c) => ({ c, ps: C.searchProducts(st, '').filter((p) => X.catOf(p) === c && !seen.has(p.id)) })).filter((g) => g.ps.length);
}
const catSelect = (p, id) => `<select id="${id}" data-cat-of="${esc(p.id)}" aria-label="القسم">${X.CATEGORIES.map((c) => `<option value="${c.id}"${c === X.catOf(p) ? ' selected' : ''}>${c.name}</option>`).join('')}</select>`;
function resultsHtml() {
  const q = ui.q.trim(), chips = q ? '' : chipsHtml(), all = C.searchProducts(st, q), hits = (q ? all : inCat(all)).slice(0, 60);
  const groupsHtml = (q ? catHits(q, all) : []).map((g) => `<section><h2>قسم ${g.c.name}</h2><ul class="items">${g.ps.slice(0, 60).map((p) => productRow(p)).join('')}</ul></section>`).join('');
  const add = C.norm(q) && !C.findProduct(st, q) ? `<li><button class="hit" data-act="choose-new"><span><b>أضف «${esc(q)}»</b><small>غرض جديد، ثم اكتب سعره</small></span>${icon('plus')}</button></li>` : '';
  const now = q || ui.cat ? [] : st.prices.filter((p) => p.date === C.today()).sort((a, b) => b.at - a.at);
  const sum = now.reduce((a, p) => a + (p.bought ? p.price * p.qty : 0), 0);
  return chips + (now.length ? `<section><div class="grp"><h2>سجّلته اليوم</h2><span>${money(sum)}</span></div><ul class="items">${now.slice(0, 10).map((p) => entryRow(p, esc(sname(p.storeId)))).join('')}</ul>${now.length > 10 ? `<button class="link" data-act="all-today">اعرض الكل (${now.length})</button>` : ''}</section>` : '')
    + (hits.length ? '' : groupsHtml) + `<section>${q ? '' : `<h2>${ui.cat ? X.CATEGORIES.find((c) => c.id === ui.cat).name : 'كل الأغراض'}</h2>` + swipeHint()}<ul class="items">${add}${hits.map((p) => productRow(p)).join('')}</ul></section>`
    + (hits.length ? groupsHtml : '');
}

function restockHtml() {
  const r = X.restock(st).slice(0, 6);
  return r.length ? `<section><div class="row"><h2 class="grow">حان وقت شرائها</h2>${r.length > 1 ? '<button class="link" data-act="restock-all">أضفها كلها</button>' : ''}</div><ul class="items">${r.map((x) => `<li><button class="hit" data-act="to-list" data-id="${esc(x.productId)}"><span><b>${esc(pname(x.productId))}</b><small>تشتريه كل ${count(x.every, 'يوم', 'يومين', 'أيام', 'يومًا')}، وآخر مرة ${when(C.today(new Date(Date.now() - x.since * 864e5)))}</small></span>${icon('plus')}</button></li>`).join('')}</ul></section>` : '';
}
const byAisle = (rows) => [...rows].sort((a, b) => X.catOf(prod(a.item.productId)).order - X.catOf(prod(b.item.productId)).order);

V.list = () => {
  const top = head('قائمة الشراء', `<div class="search"><button class="btn" style="position:static;width:100%;color:#fff;background:#1d1712" data-act="list-add">${icon('plus')}أضف أغراضًا</button></div>`);
  if (!st.list.length) return top + restockHtml() + `<div class="empty">${ART}<h2>القائمة فارغة</h2><p>أضف ما تحتاجه، وسأخبرك من أين تشتري كل غرض بأقل سعر.</p></div>`;
  const p = C.plan(st), done = st.list.filter((l) => l.done);
  const li = (i, cost) => `<li class="${i.done ? 'done' : ''}"><button class="check" data-act="tick" data-id="${esc(i.id)}" aria-pressed="${i.done}" aria-label="تم شراء ${esc(pname(i.productId))}"><i>${i.done ? icon('check') : ''}</i></button><button class="hit" data-act="choose" data-id="${esc(i.productId)}"><span><b>${esc(pname(i.productId))}</b>${i.done ? '' : `<small>${X.catOf(prod(i.productId)).name}${cost != null ? `، ${moneyT(cost)}` : ''}</small>`}</span></button>${i.done ? `<button class="icon" data-act="list-del" data-id="${esc(i.id)}" aria-label="حذف">${icon('x')}</button>` : `<span class="step"><button class="icon" data-act="qty" data-d="-1" data-id="${esc(i.id)}" aria-label="أقل">${icon(i.qty > 1 ? 'minus' : 'trash')}</button><b>${short(i.qty)}</b><button class="icon" data-act="qty" data-d="1" data-id="${esc(i.id)}" aria-label="أكثر">${icon('plus')}</button></span>`}</li>`;
  const full = p.stores.filter((s) => s.count === p.knownCount);
  const best1 = full[0];
  return top + demoNote() + restockHtml()
    + (p.unknown.length ? `<section><h2>بلا سعر سابق</h2><ul class="items">${byAisle(p.unknown).map((r) => li(r.item)).join('')}</ul></section>` : '')
    + (p.groups.length ? `<section><h2>اشترِ كل غرض من أرخص محل</h2>${p.groups.map((g) => `<div class="grp"><h3>${esc(sname(g.storeId))}</h3><span>${money(g.total)}</span></div><ul class="items">${byAisle(g.rows).map((r) => li(r.item, r.cost)).join('')}</ul>`).join('')}</section>` : '')
    + (p.stores.length > 1 ? `<section><h2>أو من محل واحد</h2><p class="mute">${p.groups.length === 1 ? `كل الأغراض أرخص في ${esc(sname(p.groups[0].storeId))}.` : best1 ? `التوزيع على المحلات يكلّف ${moneyT(p.total)}، ويوفّر ${moneyT(best1.total - p.total)} عن ${esc(sname(best1.storeId))} وحده.` : 'لا يوجد محل واحد فيه سعر لكل الأغراض.'}</p><ol class="rank">${p.stores.map((s) => `<li><span><b>${esc(sname(s.storeId))}</b><small>${s.count === p.knownCount ? 'فيه كل الأغراض' : `فيه سعر ${s.count} من ${p.knownCount}`}</small></span><span class="price n">${fix(s.total)}</span></li>`).join('')}</ol></section>` : '')
    + (st.list.length > done.length ? `<section><button class="btn o" style="width:100%" data-act="share-list">${icon('share')}أرسل القائمة</button></section>` : '')
    + (done.length ? `<section><div class="row"><h2 class="grow">اشتريته</h2><button class="link" data-act="list-clear">امسح المشترى</button></div><ul class="items">${done.map((i) => li(i)).join('')}</ul></section>` : '');
};

V.log = () => {
  const segs = [['products', 'الأغراض'], ['receipts', 'المشتريات'], ['stores', 'المحلات'], ['summary', 'الملخص']];
  const top = head('السجل', `<div class="seg">${segs.map(([k, n]) => `<button data-act="seg" data-k="${k}" aria-pressed="${ui.seg === k}">${n}</button>`).join('')}</div>${ui.seg === 'products' ? `<div class="search"><input id="log-q" type="search" placeholder="ابحث في الأغراض" aria-label="ابحث في الأغراض" value="${esc(ui.logQ)}"></div>` : ''}`);
  return top + demoNote() + `<div id="log-body">${logBody()}</div>`;
};
function logBody() {
  if (ui.seg === 'products') {
    const found = C.searchProducts(st, ui.logQ), chips = ui.logQ.trim() ? '' : chipsHtml();
    const h = ui.logQ.trim() ? [...found, ...catHits(ui.logQ, found).flatMap((g) => g.ps)] : inCat(found);
    const sel = ui.picked, shown = h.slice(0, 200);
    const bar = !h.length ? '' : sel
      ? `<div class="row"><button class="link" data-act="sel-all">${shown.every((p) => sel.has(p.id)) ? 'ألغِ تحديد الكل' : 'حدد الكل'}</button><span class="grow"></span><button class="link" data-act="sel-off">إلغاء</button></div>`
      : '<div class="row"><h2 class="grow">كل الأغراض</h2><button class="link" data-act="sel-on">تحديد عدة أغراض</button></div>' + swipeHint();
    const pickRow = (p) => `<li><button class="hit" data-act="sel" data-id="${esc(p.id)}" aria-pressed="${sel.has(p.id)}"><i class="box">${sel.has(p.id) ? icon('check') : ''}</i><span class="grow"><b>${esc(p.name)}</b></span></button></li>`;
    // في السجل تُعرض الأغراض تحت عناوين أقسامها
    const blocks = X.CATEGORIES.map((c) => ({ c, ps: shown.filter((p) => X.catOf(p) === c) })).filter((g) => g.ps.length);
    const rows = (ps) => `<ul class="items">${ps.map((p) => (sel ? pickRow(p) : productRow(p, 'product'))).join('')}</ul>`;
    return `${chips}<section>${bar}${h.length ? `${blocks.map((g) => `<div class="grp"><h3>${g.c.name}</h3><small>${count(g.ps.length, 'غرض واحد', 'غرضان', 'أغراض', 'غرضًا')}</small></div>${rows(g.ps)}`).join('')}${h.length > 200 ? '<small>اكتب في البحث لعرض البقية.</small>' : ''}` : `<p class="mute">${ui.logQ ? 'لا يوجد غرض بهذا الاسم.' : 'لا أغراض بعد. سجّل أول غرض من شاشة الأسعار.'}</p>`}</section>${sel ? `<div class="bar row"><button class="btn o" data-act="sel-cat"${sel.size ? '' : ' disabled'}>انقل إلى قسم</button><button class="btn danger" data-act="sel-del"${sel.size ? '' : ' disabled'}>${sel.size ? `احذف ${count(sel.size, 'غرضًا واحدًا', 'غرضين', 'أغراض', 'غرضًا')}` : 'احذف'}</button></div>` : ''}`;
  }
  if (ui.seg === 'receipts') {
    const from = C.today().slice(0, 8) + '01', m = C.spending(st, from);
    const rs = C.purchases(st);
    return `<section><small>مشترياتك هذا الشهر (${cur()[0]})</small><span class="n stat">${fix(m.total)}</span>${m.stores.map((s) => `<div class="row"><span class="grow">${esc(s.store)}</span><span class="n">${fix(s.sum)}</span></div>`).join('')}</section>
      <section><div class="row"><h2 class="grow">كل المشتريات</h2><button class="link" data-act="manual">أدخل فاتورة يدويًا</button></div>${rs.length ? `<ul class="items">${rs.slice(0, 200).map((r) => `<li><button class="hit" data-act="group" data-id="${esc(r.key)}"><span><b>${esc(sname(r.storeId))}</b><small><span class="n">${r.date}</span>، ${r.receipt ? 'فاتورة فيها ' : ''}${count(r.rows.length, 'غرض واحد', 'غرضان', 'أغراض', 'غرضًا')}</small></span><span class="price n">${fix(r.total)}</span></button></li>`).join('')}</ul>` : '<p class="mute">سيظهر هنا كل غرض تسجّله وكل فاتورة.</p>'}</section>`;
  }
  if (ui.seg === 'summary') return summaryHtml();
  const wins = {};
  for (const p of st.products) { const r = C.ranking(st, p.id); if (r.length > 1) wins[r[0].storeId] = (wins[r[0].storeId] || 0) + 1; }
  return `<section>${st.stores.length ? `<ul class="items">${[...st.stores].sort((a, b) => (wins[b.id] || 0) - (wins[a.id] || 0)).map((s) => `<li><button class="hit" data-act="store" data-id="${esc(s.id)}"><span><b>${esc(s.name)}</b><small>${wins[s.id] ? `الأرخص في ${count(wins[s.id], 'غرض واحد', 'غرضين', 'أغراض', 'غرضًا')}` : 'ليس الأرخص في أي غرض مقارَن'}</small></span></button></li>`).join('')}</ul>` : '<p class="mute">لا محلات بعد. تُضاف تلقائيًا مع أول فاتورة.</p>'}</section>`;
}

const MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
const monthName = (key) => MONTHS[+key.slice(5, 7) - 1];
function summaryHtml() {
  const from = monthStart(), sp = C.spending(st, from), sv = X.savings(st, from), b = st.settings.budget;
  const ms = X.months(st), max = Math.max(...ms.map((m) => m.total)), mv = X.movers(st), cats = X.byCategory(st, from);
  const up = mv.filter((m) => m.pct > 0).slice(0, 8), down = mv.filter((m) => m.pct < 0).reverse().slice(0, 8);
  const row = (m) => `<li><button class="hit" data-act="product" data-id="${esc(m.productId)}"><span><b>${esc(pname(m.productId))}</b><small>${esc(sname(m.now.storeId))}: من ${fix(m.old.price)}${m.old.size === m.now.size && m.old.unit === m.now.unit ? '' : ` (${pack(m.old)})`} إلى ${fix(m.now.price)}</small></span><b class="${m.pct > 0 ? 'bad' : 'good'}">${m.pct > 0 ? 'ارتفع' : 'انخفض'} ${Math.round(Math.abs(m.pct))}%</b></button></li>`;
  return `<section><small>صرفت في ${monthName(from)} (${cur()[0]})</small><span class="n stat">${fix(sp.total)}</span>${b ? budgetBar(sp.total, b) : ''}
      <form id="budget-form" class="row" style="margin-top:12px"><label class="f grow">ميزانية الشهر<input id="budget" inputmode="decimal" placeholder="بلا ميزانية" value="${b ? short(b) : ''}"></label><button class="btn o" style="flex:none;align-self:end">احفظ</button></form></section>
    <section><h2>التوفير هذا الشهر</h2><div class="pair"><div><small>وفّرت</small><span class="n stat good">${fix(sv.saved)}</span><small>مقارنة بمتوسط المحلات الأخرى</small></div><div><small>كان يمكن توفيره</small><span class="n stat">${fix(sv.missed)}</span><small>لو اشتريت كل غرض من أرخص محل</small></div></div></section>
    ${cats.length ? `<section><h2>أين ذهب المال؟</h2><ul class="bars">${cats.map((c) => `<li><span class="row"><span class="grow">${c.cat.name}</span><span class="n">${fix(c.total)}</span></span><i style="width:${Math.max(1, (c.total / cats[0].total) * 100)}%"></i></li>`).join('')}</ul></section>` : ''}
    ${max ? `<section><h2>آخر ستة أشهر</h2><div class="cols">${ms.map((m) => `<div><span class="n">${m.total ? (max >= 100 ? Math.round(m.total) : m.total.toFixed(1)) : ''}</span><i style="height:${Math.round((m.total / max) * 110)}px"></i><small>${monthName(m.key)}</small></div>`).join('')}</div></section>` : ''}
    ${up.length ? `<section><h2>ارتفع سعرها</h2><ul class="items">${up.map(row).join('')}</ul></section>` : ''}
    ${down.length ? `<section><h2>انخفض سعرها</h2><ul class="items">${down.map(row).join('')}</ul></section>` : ''}
    ${mv.length ? '' : '<section><h2>حركة الأسعار</h2><p class="mute">تظهر هنا عندما تسجّل سعر الغرض نفسه من المحل نفسه في يومين مختلفين.</p></section>'}`;
}

/* مراجعة الفاتورة */
const lineCmp = (i) => {
  const d = st.draft;
  if (!i.productId) return '<span class="mute">غرض جديد، سيُضاف إلى السجل</span>';
  const v = C.verdict(st, { productId: i.productId, storeId: d.storeId, price: i.price, size: i.size, unit: i.unit });
  if (!v) return '<span class="bad">أدخل السعر</span>';
  if (v.kind === 'leave') return `<span class="bad">أرخص في ${esc(sname(v.best.storeId))}: ${moneyT(v.there)} (${when(v.best.date)})</span>`;
  if (v.kind === 'buy') return `<span class="good">أرخص سعر عندك، ووفّرت ${moneyT(-v.diff * i.qty)}</span>`;
  if (v.kind === 'same') return `<span class="mute">السعر نفسه في ${esc(sname(v.best.storeId))}</span>`;
  if (v.kind === 'only') return '<span class="mute">مسجّل في هذا المحل فقط</span>';
  return '<span class="mute">لا سعر سابق للمقارنة</span>';
};
function reviewSummary() {
  const d = st.draft;
  const over = d.items.map((i) => i.productId && C.verdict(st, { ...i, storeId: d.storeId })).map((v, k) => (v?.kind === 'leave' ? v.diff * d.items[k].qty : 0)).filter(Boolean);
  const sum = C.draftTotal(d), gap = d.total ? d.total - sum : 0;
  const parts = [];
  if (over.length) parts.push(`<div class="verdict leave"><h2>${count(over.length, 'غرض واحد', 'غرضان', 'أغراض', 'غرضًا')} أرخص في محل آخر</h2><p>كنت ستوفّر ${moneyT(over.reduce((a, b) => a + b))} في هذه الفاتورة.</p></div>`);
  if (d.total && Math.abs(gap) > Math.max(0.01, d.total * 0.005)) parts.push(`<div class="notice"><span>مجموع الأغراض ${moneyT(sum)}، والمدفوع في الفاتورة ${moneyT(d.total)}. راجع الأسعار والكميات.</span></div>`);
  if (C.duplicateReceipt(st, d)) parts.push('<div class="notice"><span class="bad">توجد فاتورة محفوظة بالمحل والتاريخ والمبلغ نفسه. قد تكون مكررة.</span></div>');
  return parts.join('');
}
V.review = () => {
  const d = st.draft;
  if (!d) { ui.page = 'check'; return V.check(); }
  return `<header><div class="row"><h1>راجع الفاتورة</h1><button class="link" data-act="draft-cancel">إلغاء</button></div></header>
    <section><div class="row" style="align-items:end"><label class="f grow">المحل<button class="btn o" style="width:100%" data-act="draft-store">${esc(d.storeName || 'اختر المحل')}</button></label><label class="f">التاريخ<input id="d-date" type="date" max="${C.today()}" value="${esc(d.date)}"></label></div></section>
    <div id="rev-sum">${reviewSummary()}</div>
    <section style="border:0">${d.items.map((i) => `<div class="line" data-line="${esc(i.id)}"><div class="top"><button class="name" data-act="line-name" data-id="${esc(i.id)}">${esc(i.name || 'اختر الغرض')}</button><button class="icon" data-act="line-del" data-id="${esc(i.id)}" aria-label="حذف ${esc(i.name)}">${icon('trash')}</button></div>
      <div class="g">${[['price', 'السعر'], ['qty', 'العدد'], ['size', 'الحجم']].map(([k, n]) => `<label class="f">${n}<input data-l="${k}" id="${k}-${esc(i.id)}" inputmode="decimal" value="${i[k] ? (k === 'price' ? fix(i[k]) : short(i[k])) : ''}"></label>`).join('')}<label class="f">الوحدة${unitSelect(i.unit, `data-l="unit" id="unit-${esc(i.id)}"`)}</label></div><div class="cmp">${lineCmp(i)}</div></div>`).join('')}
      <button class="btn o" style="width:100%" data-act="line-add">${icon('plus')}أضف غرضًا</button></section>
    <div class="bar"><button class="btn y" style="width:100%" data-act="draft-save">احفظ الفاتورة، <span id="rev-total">${moneyT(C.draftTotal(d))}</span></button></div>`;
};

/* الوكيل */
const rich = (s) => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/^\s*[*-] /gm, '• ').replace(/^#+ /gm, '');
V.agent = () => {
  const top = head('الوكيل', st.chat.length ? '<button class="link" data-act="chat-clear">محادثة جديدة</button>' : '');
  if (!st.settings.key) return top + `<div class="empty"><h2>شغّل الوكيل مجانًا</h2><p>يقرأ الفواتير من صورتها ويجيبك من سجل أسعارك. يحتاج مفتاحًا مجانيًا من Google تضعه مرة واحدة.</p><button class="btn y" data-act="go" data-to="settings">أضف المفتاح</button></div>`;
  const ideas = ['ما أرخص محل لأغراض قائمتي؟', 'كم صرفت هذا الشهر؟', 'اشتريت خبزًا من بقالة الحي بـ 0.200'];
  return top + `<section class="chat" aria-live="polite">${st.chat.length ? '' : `<h2>اسأل عن أي سعر سابق</h2><div class="chips">${ideas.map((t) => `<button data-act="ask" data-q="${esc(t)}">${esc(t)}</button>`).join('')}</div>`}
    ${st.chat.map((m) => `<div class="msg ${m.role === 'user' ? 'user' : ''}">${rich(m.text)}${(m.changes || []).map((c) => `<span class="chg">${esc(c)}</span>`).join('')}</div>`).join('')}${ui.thinking ? '<div class="msg">يبحث في سجلك…</div>' : ''}</section>
    <form class="bar composer" id="ask"><button type="button" class="icon" data-act="scan" aria-label="صوّر فاتورة">${icon('cam')}</button><input id="ask-q" placeholder="اسأل الوكيل" aria-label="اسأل الوكيل" autocomplete="off" enterkeyhint="send" value="${esc(ui.askQ || '')}"><button class="icon btn y" style="padding:0" aria-label="إرسال"${ui.thinking ? ' disabled' : ''}>${icon('send')}</button></form>`;
};

V.settings = () => `<header><div class="row"><h1>الإعدادات</h1><button class="icon" data-act="go" data-to="check" aria-label="إغلاق">${icon('x')}</button></div></header>
  <section><h2>مفتاح الوكيل المجاني</h2>
    <ol class="steps"><li>افتح <a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener">Google AI Studio</a> بحساب Google.</li><li>اضغط Create API key وانسخ المفتاح.</li><li>الصقه هنا.</li></ol>
    <form id="key-form" style="display:grid;gap:10px;margin-top:12px"><input id="key" type="password" dir="ltr" autocomplete="off" aria-label="مفتاح Gemini" placeholder="API key" value="${esc(st.settings.key)}"><button class="btn y" id="key-btn">احفظ واختبر</button></form>
    <p class="mute" style="margin-top:10px">لا تربط بطاقة بنكية بالمشروع، فيبقى مجانيًا بحد يومي. المفتاح يُحفظ على هذا الجهاز فقط ولا يدخل في النسخة الاحتياطية. في الخطة المجانية قد تستخدم Google صور الفواتير وأسئلتك لتحسين خدماتها، فغطِّ أي بيانات شخصية قبل التصوير.</p></section>
  <section><h2>العملة</h2><select id="currency" aria-label="العملة">${Object.entries(C.CURRENCIES).map(([k, [s]]) => `<option value="${k}"${k === st.settings.currency ? ' selected' : ''}>${k}، ${s}</option>`).join('')}</select></section>
  <section><h2>نسخة احتياطية</h2><p class="mute" style="margin-bottom:10px">بياناتك على هذا الجهاز فقط. لفتحها في الكمبيوتر احفظ نسخة هنا ثم استوردها هناك. الاستيراد يضيف ولا يحذف.</p><div class="row"><button class="btn" data-act="export">احفظ نسخة</button><button class="btn o" data-act="import">استورد نسخة</button></div></section>
  <section><h2>البيانات</h2><div style="display:grid;gap:10px">${C.hasDemo(st) ? '<button class="btn o" data-act="clear-demo">احذف أسعار المثال</button>' : ''}<button class="btn r" data-act="wipe">احذف كل البيانات</button></div></section>`;

const scanning = () => '<div class="scan" role="status"><div class="paper">' + '<i></i>'.repeat(9) + `</div><h2>يقرأ الفاتورة</h2><p>${esc(ui.busy)}</p></div>`;

const TABS = [['check', 'tag', 'الأسعار'], ['list', 'list', 'القائمة'], ['scan', 'cam', 'فاتورة'], ['log', 'log', 'السجل'], ['agent', 'chat', 'الوكيل']];
let drawn;
function render() {
  const keep = drawn === ui.page ? view.scrollTop : 0;
  view.innerHTML = ui.busy ? scanning() : V[ui.page]();
  $('#tabs').innerHTML = TABS.map(([k, i, n]) => (k === 'scan'
    ? `<button class="cam" data-act="scan"><span>${icon(i)}</span>${n}</button>`
    : `<button data-act="go" data-to="${k}"${ui.page === k ? ' aria-current="page"' : ''}>${icon(i)}${n}</button>`)).join('');
  view.scrollTop = ui.page === 'agent' ? view.scrollHeight : keep;
  drawn = ui.page;
}
function go(page) {
  ui.page = page;
  const h = page === 'check' ? '' : '#' + page;
  if (location.hash !== h) history.pushState(null, '', location.pathname + h);
  render();
}
function route() {
  const h = location.hash.slice(1);
  if (h === 'scan') { history.replaceState(null, '', location.pathname); ui.page = 'check'; render(); scanSheet(); return; }
  if (h.startsWith('l=')) {
    const items = X.decodeList(h.slice(2));
    history.replaceState(null, '', location.pathname); ui.page = 'list'; render();
    if (items.length) receiveList(items); else toast('الرابط ناقص. اطلب إرسال القائمة مرة أخرى.');
    return;
  }
  ui.page = Object.hasOwn(V, h) ? h : 'check';
  render();
}
addEventListener('popstate', () => { if (sheet.open) sheet.close(); route(); });

/* ---------- الأفعال ---------- */

function choose(id) {
  const last = C.history(st, id)[0];
  ui.form = { ...freshForm(), productId: id, ...(last && { size: short(last.size), unit: last.unit }) };
  ui.q = '';
  go('check');
  view.scrollTop = 0;
  $('#f-price').focus();
}
function scanSheet() {
  openSheet('أدخل فاتورة', `${st.draft ? '<button class="btn y" data-act="resume">أكمل الفاتورة غير المحفوظة</button>' : ''}
    ${st.settings.key ? `<button class="btn ${st.draft ? 'o' : 'y'}" data-act="shoot">${icon('cam')}صوّر الآن</button><button class="btn o" data-act="gallery">اختر صورًا أو PDF</button><p class="mute">للفاتورة الطويلة صوّرها على أجزاء ثم اخترها معًا من الصور.</p>`
    : '<p>لقراءة الفاتورة من صورتها أضف مفتاح Gemini المجاني مرة واحدة.</p><button class="btn y" data-act="go" data-to="settings">أضف المفتاح</button>'}
    <button class="btn o" data-act="manual">أدخلها يدويًا</button>`);
}
async function scanFiles(files) {
  if (!files.length || ui.busy) return;
  ui.busy = 'تستغرق عادة أقل من دقيقة. أبقِ التطبيق مفتوحًا.';
  render();
  try {
    st.draft = await readReceipt(st, files);
    ui.busy = null;
    persist(); go('review');
  } catch (e) {
    ui.busy = null; render();
    if (!(e instanceof AiError)) console.error(e);
    openSheet('لم تُقرأ الفاتورة', `<p>${esc(e instanceof AiError ? e.message : 'حدث خطأ غير متوقع. حاول مرة أخرى.')}</p><button class="btn y" data-act="scan">حاول مرة أخرى</button><button class="btn o" data-act="manual">أدخلها يدويًا</button>`);
  }
}
const newLine = () => ({ id: C.uid(), raw: '', name: '', productId: null, qty: 1, size: 1, unit: 'pc', price: 0 });
const pickLine = (i) => pick('أي غرض؟', 'ابحث أو اكتب اسمًا جديدًا', (q) => C.searchProducts(st, q), (x) => {
  const p = x.id ? C.byId(st.products, x.id) : C.findProduct(st, x.name);
  i.productId = p?.id || null; i.name = p?.name || x.name;
  if (!p) delete i.cat;
  const last = p && C.history(st, p.id)[0];
  if (last && !i.price && !i.raw) { i.size = last.size; i.unit = last.unit; }
  if (!st.draft.items.includes(i)) st.draft.items.push(i);
  persist(); render();
  if (!i.price) $(`#price-${i.id}`)?.focus();
});

async function ask(text) {
  text = text.trim();
  if (!text || ui.thinking) return;
  ui.askQ = '';
  st.chat.push({ role: 'user', text }); ui.thinking = true;
  render(); persist();
  const log = st.chat;
  let m;
  try { const r = await chat(st, log); m = { role: 'agent', ...r }; } catch (e) {
    if (!(e instanceof AiError)) console.error(e);
    log.pop(); ui.askQ = text; // يبقى السؤال في الخانة ليعيد إرساله
    toast(e instanceof AiError ? e.message : 'حدث خطأ غير متوقع.');
  }
  if (m) st.chat = [...log, m].slice(-40);
  ui.thinking = false;
  persist(); if (ui.page === 'agent') render();
}

async function exportBackup() {
  const done = () => mutate(() => { st.settings.lastBackup = C.today(); });
  const name = `wain-arkhas-${C.today()}.json`;
  const file = new File([JSON.stringify(C.exportData(st))], name, { type: 'application/json' });
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file], title: name }); done(); return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(file); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  done(); toast('حُفظت النسخة في التنزيلات');
}

function productSheet(id) {
  const p = C.byId(st.products, id), h = C.history(st, id);
  openSheet(p.name, `<div class="row"><button class="btn y" data-act="choose" data-id="${esc(id)}">قارن سعرًا</button><button class="btn o" data-act="to-list" data-id="${esc(id)}">أضف للقائمة</button></div>
    ${h.length ? `<div><h2>آخر سعر في كل محل</h2>${rankHtml(id)}</div>${trendHtml(id)}<div><h2>كل ما سُجّل</h2><small>اضغط أي سعر لتعديله أو حذفه.</small><ul class="items">${h.slice(0, 100).map((x) => `<li><button class="hit" data-act="entry" data-id="${esc(x.id)}"><span><b>${esc(sname(x.storeId))}</b><small><span class="n">${x.date}</span>، ${pack(x)}${x.bought ? '' : '، لم أشترِه'}</small></span><span class="price n">${fix(x.price)}</span></button></li>`).join('')}</ul></div>` : '<p class="mute">لا أسعار بعد.</p>'}
    <label class="f">القسم${catSelect(p, 's-cat')}</label>
    <div><h2>الباركود</h2>${p.codes?.length ? `<ul class="items">${p.codes.map((c) => `<li><span class="grow n" style="text-align:end">${esc(c)}</span><button class="icon del" data-act="code-del" data-id="${esc(id)}" data-code="${esc(c)}" aria-label="حذف الباركود ${esc(c)}">${icon('trash')}</button></li>`).join('')}</ul>` : '<p class="mute">اربط باركود المنتج بهذا الغرض لتجده بالمسح.</p>'}<button class="btn o" style="width:100%;margin-top:8px" data-act="barcode" data-id="${esc(id)}">${icon('bar')}إضافة باركود</button></div>
    <form data-rename="product" data-id="${esc(id)}" class="row"><label class="f grow">الاسم<input id="rename" value="${esc(p.name)}"></label><button class="btn o" style="flex:none;align-self:end">غيّر</button></form><small>إذا كتبت اسم غرض آخر مسجّل فسيُدمج السجلان.</small>
    <button class="btn r" data-act="product-del" data-id="${esc(id)}">احذف الغرض وأسعاره</button>`);
  drawTrend(id);
}

/* رسم حركة السعر: سلسلة واحدة لسعر الوحدة */
function trendHtml(id) {
  const t = X.trend(st, id);
  if (!t || t.days < 2) return '';
  return `<div><h2>حركة السعر</h2><p class="mute">أقل سعر ${moneyT(t.low.up)} ${C.DIM_LABEL[t.dim]} في ${esc(sname(t.low.storeId))}، والمتوسط ${moneyT(t.avg)}.</p><svg id="trend" height="150" role="img" aria-label="حركة السعر عبر الزمن"></svg><p id="trend-tip" role="status"></p></div>`;
}
function drawTrend(id) {
  const el = $('#trend');
  if (!el) return;
  const t = X.trend(st, id), W = el.clientWidth, H = 150, day = (d) => -C.daysAgo(d);
  const x0 = day(t.pts[0].date), x1 = day(t.pts.at(-1).date), ups = t.pts.map((p) => p.up);
  const hi = Math.max(...ups), lo = Math.min(...ups), pad = (hi - lo || hi * 0.1) * 0.15, L = 48, R = 12, T = 10, B = 24;
  const X_ = (p) => L + ((day(p.date) - x0) / (x1 - x0)) * (W - L - R - 10) + 10, Y = (v) => T + ((hi + pad - v) / (hi - lo + 2 * pad)) * (H - T - B);
  const xy = t.pts.map((p) => [X_(p), Y(p.up)]);
  el.innerHTML = [...new Set([hi, lo])].map((v) => `<path class="grid" d="M${L} ${Y(v)}H${W - R}"/><text x="${L - 6}" y="${Y(v) + 4}" text-anchor="end">${fix(v)}</text>`).join('')
    + `<path class="ln" d="M${xy.map((q) => q.join(' ')).join('L')}"/>` + xy.map((q, i) => `<circle cx="${q[0]}" cy="${q[1]}" r="4.5"${t.pts[i] === t.low ? ' class="low"' : ''}/>`).join('')
    + `<text x="${L}" y="${H - 4}">${t.pts[0].date}</text><text x="${W - R}" y="${H - 4}" text-anchor="end">${t.pts.at(-1).date}</text>`;
  const show = (i) => {
    const p = t.pts[i];
    el.querySelectorAll('circle').forEach((c, k) => c.classList.toggle('on', k === i));
    $('#trend-tip').textContent = `${moneyT(p.up)} ${C.DIM_LABEL[t.dim]}، ${sname(p.storeId)}، ${when(p.date)}${p.offer ? '، عرض' : ''}`;
  };
  const near = (e) => { const r = el.getBoundingClientRect(), x = e.clientX - r.left; show(xy.reduce((a, q, i) => (Math.abs(q[0] - x) <= Math.abs(xy[a][0] - x) ? i : a), 0)); };
  el.addEventListener('pointermove', near); el.addEventListener('pointerdown', near);
  show(t.pts.length - 1);
}

/* الباركود */
let stopScan = null, target = null; // target: غرض مسجّل نربط به الباركود
const endScan = () => { stopScan?.(); stopScan = null; };
async function barcodeSheet(id = null) {
  target = id;
  openSheet('إضافة باركود', `${id ? `<p>للغرض: <b>${esc(pname(id))}</b></p>` : ''}<div class="cam-box"><video id="cam" playsinline muted></video><i></i></div><p id="cam-msg" class="mute" role="status">وجّه الكاميرا إلى الباركود.</p><form id="code-form" class="row"><label class="f grow">أو اكتب الرقم<input id="code" inputmode="numeric" dir="ltr" autocomplete="off"></label><button class="btn o" style="flex:none;align-self:end">ابحث</button></form>`);
  const video = $('#cam');
  try {
    if (!navigator.mediaDevices?.getUserMedia) throw new Error('no camera');
    const stop = await startScan(video, (c) => { stopScan = null; onCode(c); });
    if (sheet.open && video.isConnected) stopScan = stop; else stop();
  } catch (e) {
    if (!video.isConnected) return;
    $('.cam-box').hidden = true;
    $('#cam-msg').textContent = e.name === 'NotAllowedError' ? 'لم يُسمح باستخدام الكاميرا. اسمح بها من إعدادات المتصفح، أو اكتب الرقم.' : 'الكاميرا غير متاحة هنا. اكتب الرقم المطبوع تحت الباركود.';
  }
}
function linkCode(id, code) {
  mutate(() => {
    for (const p of st.products) if (p.codes) p.codes = p.codes.filter((c) => c !== code);
    const p = C.byId(st.products, id);
    p.codes = [...(p.codes || []), code];
  }, `أُضيف الباركود إلى ${pname(id)}`, true);
}
async function onCode(code) {
  const known = C.findCode(st, code);
  if (target) {
    if (known && known.id !== target) {
      openSheet('الباركود مسجّل لغرض آخر', `<p>هذا الباركود مربوط بـ «${esc(known.name)}».</p><button class="btn y" data-act="code-link" data-code="${esc(code)}">انقله إلى «${esc(pname(target))}»</button><button class="btn o" data-act="close">اتركه كما هو</button>`);
    } else { sheet.close(); if (known) toast('هذا الباركود مضاف لهذا الغرض من قبل'); else linkCode(target, code); }
    return;
  }
  if (known) { sheet.close(); choose(known.id); return; }
  openSheet('منتج جديد', '<p role="status">يبحث عن اسم المنتج…</p>');
  const mark = $('.in', sheet), f = await lookup(code);
  if (!mark.isConnected || !sheet.open) return;
  pick('ما اسم هذا المنتج؟', 'اكتب الاسم أو اختر غرضًا مسجّلًا', (q) => C.searchProducts(st, q), (x) => {
    const p = x.id ? C.byId(st.products, x.id) : C.ensureProduct(st, x.name);
    p.codes = [...new Set([...(p.codes || []), code])];
    persist(); choose(p.id);
    if (f?.size && !C.history(st, p.id).length) { ui.form.size = short(f.size); ui.form.unit = f.unit; render(); $('#f-price').focus(); }
    toast('حُفظ الباركود، وسأعرف المنتج في المرة القادمة');
  }, f?.name || '');
  $('#pick-r').insertAdjacentHTML('beforebegin', `<p class="mute">${f ? 'هذا الاسم من Open Food Facts، ويمكنك تعديله.' : 'لم أجد اسمه. اكتبه مرة واحدة فقط.'}</p>`);
}

/* أي عبوة أوفر؟ */
function packsSheet() {
  const f = ui.form;
  const box = (k, n, v) => `<fieldset data-pack="${k}"><legend>${n}</legend><label class="f">السعر<input data-p="price" id="p-price-${k}" inputmode="decimal" value="${esc(v.price || '')}"></label><label class="f">الحجم<input data-p="size" id="p-size-${k}" inputmode="decimal" value="${esc(v.size || '')}"></label><label class="f">الوحدة${unitSelect(v.unit || 'kg', `data-p="unit" id="p-unit-${k}"`)}</label></fieldset>`;
  openSheet('أي عبوة أوفر؟', `<div class="two" id="packs">${box('a', 'العبوة الأولى', f.productId ? f : {})}${box('b', 'العبوة الثانية', { unit: f.unit })}</div><div id="packs-out" role="status"><p class="mute">اكتب سعر العبوتين وحجمهما.</p></div>`);
}
function packsResult() {
  const [a, b] = ['a', 'b'].map((k) => { const g = (x) => $(`#p-${x}-${k}`).value; return { price: C.num(g('price')), size: C.num(g('size')), unit: g('unit') }; });
  if (![a, b].every((p) => p.price > 0 && p.size > 0)) return '<p class="mute">اكتب سعر العبوتين وحجمهما.</p>';
  if (C.dimOf(a.unit) !== C.dimOf(b.unit)) return '<p class="bad">لا يمكن مقارنة وزن بحجم. اختر وحدتين من النوع نفسه.</p>';
  const x = C.unitPrice(a), y = C.unitPrice(b), l = C.DIM_LABEL[C.dimOf(a.unit)];
  const line = `<p>${fix(x)} مقابل ${fix(y)} ${l}</p>`;
  if (Math.abs(x - y) / Math.max(x, y) < 0.005) return `<div class="verdict"><h2>متساويتان</h2>${line}</div>`;
  return `<div class="verdict buy"><h2>${x < y ? 'الأولى' : 'الثانية'} أوفر بـ ${Math.round((1 - Math.min(x, y) / Math.max(x, y)) * 100)}%</h2>${line}</div>`;
}

/* مشاركة القائمة */
async function shareList() {
  const best = {};
  for (const g of C.plan(st).groups) for (const r of g.rows) best[r.item.productId] = sname(g.storeId);
  const items = st.list.filter((l) => !l.done).map((l) => ({ name: pname(l.productId), qty: l.qty, store: best[l.productId] }));
  const text = `قائمة الشراء:\n${items.map((i) => `• ${i.name}${i.qty > 1 ? ` ×${short(i.qty)}` : ''}${i.store ? ` (${i.store})` : ''}`).join('\n')}\n\nلإضافتها إلى «وين أرخص»:\n${location.origin}${location.pathname}#l=${X.encodeList(items)}`;
  if (matchMedia('(pointer: coarse)').matches && navigator.share) {
    try { await navigator.share({ text }); return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  openSheet('أرسل القائمة', `<a class="btn y" href="https://wa.me/?text=${encodeURIComponent(text)}" target="_blank" rel="noopener">افتح واتساب</a><button class="btn o" data-act="copy-list">انسخ النص</button><label class="f">النص<textarea id="share-text" rows="7" readonly>${esc(text)}</textarea></label>`);
}
let incoming = [];
function receiveList(items) {
  incoming = items;
  openSheet('قائمة وصلتك', `<ul class="items">${items.map((i) => `<li><span class="hit"><span><b>${esc(i.name)}</b></span>${i.qty > 1 ? `×${short(i.qty)}` : ''}</span></li>`).join('')}</ul><button class="btn y" data-act="incoming-add">أضفها إلى قائمتي</button><button class="btn o" data-act="close">تجاهل</button>`);
}
const addNames = (items) => items.forEach((i) => C.addToList(st, C.ensureProduct(st, i.name).id, i.qty));

/* حذف الأغراض: ما له أسعار سابقة يحتاج تأكيدًا، وكل حذف يمكن التراجع عنه */
let pending = [];
function removeProducts(ids) {
  if (sheet.open) sheet.close();
  if (ids.includes(ui.form.productId)) ui.form = freshForm();
  ui.picked = null;
  mutate(() => ids.forEach((id) => C.deleteProduct(st, id)), ids.length === 1 ? `حُذف ${pname(ids[0])}` : `حُذف ${count(ids.length, '', 'غرضان', 'أغراض', 'غرضًا')}`, true);
}
function askRemove(ids) {
  const n = st.prices.filter((p) => ids.includes(p.productId)).length;
  if (!n && ids.length === 1) return removeProducts(ids);
  pending = ids;
  const what = ids.length === 1 ? `«${pname(ids[0])}»` : count(ids.length, '', 'غرضين', 'أغراض', 'غرضًا');
  openSheet(`حذف ${what}؟`, `<p>${n ? `سيُحذف معه ${count(n, 'سعر واحد مسجّل', 'سعران مسجّلان', 'أسعار مسجّلة', 'سعرًا مسجّلًا')}، فلن تظهر في المقارنة ولا في المشتريات.` : 'لا أسعار مسجّلة لها.'}</p><div class="row"><button class="btn danger" data-act="remove-yes">احذف</button><button class="btn o" data-act="close">إلغاء</button></div>`);
}

const A = {
  go: (d) => { if (sheet.open) sheet.close(); toastEl.hidden = true; ui.picked = null; go(d.to); },
  close: () => sheet.close(),
  undo: () => { const u = toastEl._undo; toastEl.hidden = true; if (sheet.open) sheet.close(); u?.(); },
  pick: (d) => {
    const cb = onPick, x = d.id ? { id: d.id, name: '' } : { name: d.name };
    if (stay) { cb(x); const q = $('#pick-q'); q.value = ''; stay(); q.focus(); return; }
    onCancel = null; sheet.close(); cb(x);
  },
  scan: () => scanSheet(),
  shoot: () => { sheet.close(); $('#photo').click(); },
  gallery: () => { sheet.close(); $('#files').click(); },
  resume: () => { if (sheet.open) sheet.close(); go('review'); },
  manual: () => {
    if (sheet.open) sheet.close();
    const s = C.byId(st.stores, st.settings.currentStore);
    if (!st.draft || st.draft.source === 'ai') st.draft = { source: 'manual', storeId: s?.id || null, storeName: s?.name || '', date: C.today(), total: 0, items: [] };
    persist(); go('review');
  },

  'set-store': () => pickStore((x) => mutate(() => { st.settings.currentStore = x.id || C.ensureStore(st, x.name).id; })),
  choose: (d) => { if (sheet.open) sheet.close(); choose(d.id); },
  'choose-new': () => { const p = C.ensureProduct(st, ui.q); persist(); choose(p.id); },
  'clear-form': () => { ui.form = freshForm(); ui.q = ''; render(); $('#q').focus(); },
  'save-price': (d) => {
    const f = ui.form, price = C.num(f.price), size = C.num(f.size), qty = C.num(f.qty) || 1;
    if (!(price > 0)) { toast('اكتب السعر أولًا'); $('#f-price').focus(); return; }
    if (!(size > 0)) { toast('اكتب حجم العبوة'); $('#f-size').focus(); return; }
    const done = () => {
      const bought = !!d.bought;
      ui.form = freshForm();
      mutate(() => {
        C.addPrice(st, { productId: f.productId, storeId: st.settings.currentStore, price, size, unit: f.unit, qty, bought, offer: f.offer });
        if (bought) for (const l of st.list) if (l.productId === f.productId) l.done = true;
      }, `حُفظ سعر ${pname(f.productId)} في ${sname(st.settings.currentStore)}`, true);
      view.scrollTop = 0;
    };
    if (st.settings.currentStore) done();
    else {
      pickStore((x) => { st.settings.currentStore = x.id || C.ensureStore(st, x.name).id; done(); });
      onCancel = () => toast('لم يُحفظ السعر بعد. اختر المحل ليُحفظ.');
    }
  },

  barcode: (d) => barcodeSheet(d.id),
  'code-link': (d) => { sheet.close(); linkCode(target, d.code); },
  'code-del': (d) => {
    sheet.close();
    mutate(() => { const p = C.byId(st.products, d.id); p.codes = p.codes.filter((c) => c !== d.code); }, 'حُذف الباركود', true);
  },
  packs: () => packsSheet(),
  summary: () => { ui.seg = 'summary'; go('log'); view.scrollTop = 0; },
  snooze: () => mutate(() => { st.settings.snooze = C.today(); }),
  'share-list': () => shareList(),
  'copy-list': async () => {
    const t = $('#share-text');
    try { await navigator.clipboard.writeText(t.value); toast('نُسخ النص'); } catch { t.select(); toast('النص محدد، انسخه من القائمة'); }
  },
  'incoming-add': () => { const n = incoming.length; sheet.close(); mutate(() => addNames(incoming), `أُضيف إلى القائمة: ${count(n, 'غرض واحد', 'غرضان', 'أغراض', 'غرضًا')}`, true); },
  'restock-all': () => mutate(() => X.restock(st).slice(0, 6).forEach((r) => C.addToList(st, r.productId)), 'أُضيفت إلى القائمة', true),

  'list-add': () => { // تبقى مفتوحة لإضافة عدة أغراض متتالية
    const draw = pick('أضف للقائمة', 'مثال: حليب، خبز، 2 بيض', (q) => C.searchProducts(st, q), (x) => {
      mutate(() => (x.id ? C.addToList(st, x.id) : addNames(X.parseItems(x.name))));
      $('#pick-done').textContent = `في القائمة الآن: ${st.list.filter((l) => !l.done).map((l) => pname(l.productId)).reverse().join('، ')}`;
    }, '', true);
    // الصق قائمة من واتساب: خانة السطر الواحد تحذف الأسطر، فنحوّلها إلى فواصل
    $('#pick-q').addEventListener('paste', (e) => {
      const t = e.clipboardData?.getData('text') || '';
      if (!t.includes('\n')) return;
      e.preventDefault();
      e.target.value = X.parseItems(t).map((i) => (i.qty > 1 ? `${i.qty} ${i.name}` : i.name)).join('، ');
      draw();
    });
    $('#pick-q').insertAdjacentHTML('afterend', '<p id="pick-done" class="good" role="status"></p>');
    stay = draw;
  },
  'to-list': (d) => { if (sheet.open) sheet.close(); mutate(() => C.addToList(st, d.id), 'أُضيف إلى القائمة'); },
  tick: (d) => mutate(() => { const l = C.byId(st.list, d.id); l.done = !l.done; }),
  qty: (d) => {
    const l = C.byId(st.list, d.id);
    if (l.qty + +d.d < 1) mutate(() => { st.list = st.list.filter((x) => x !== l); }, 'حُذف من القائمة', true);
    else mutate(() => { l.qty += +d.d; });
  },
  'list-del': (d) => mutate(() => { st.list = st.list.filter((l) => l.id !== d.id); }, 'حُذف من القائمة', true),
  'list-clear': () => mutate(() => { st.list = st.list.filter((l) => !l.done); }, 'مُسح ما اشتريته', true),

  seg: (d) => { ui.picked = null; ui.seg = d.k; render(); view.scrollTop = 0; },
  product: (d) => productSheet(d.id),
  'price-del': (d) => { if (sheet.open) sheet.close(); mutate(() => C.deletePrice(st, d.id), 'حُذف السعر', true); },
  entry: (d) => {
    const p = C.byId(st.prices, d.id), field = (k, n, v) => `<label class="f">${n}<input id="e-${k}" inputmode="decimal" value="${v}"></label>`;
    openSheet(pname(p.productId), `<form id="edit" data-id="${esc(p.id)}" style="display:grid;gap:14px"><div class="two">${field('price', `سعر العبوة (${cur()[0]})`, fix(p.price))}${field('qty', 'كم عبوة؟', short(p.qty))}${field('size', 'حجم العبوة', short(p.size))}<label class="f">الوحدة${unitSelect(p.unit, 'id="e-unit"')}</label>
      ${p.receiptId ? '' : `<label class="f">المحل<select id="e-store">${st.stores.map((s) => `<option value="${esc(s.id)}"${s.id === p.storeId ? ' selected' : ''}>${esc(s.name)}</option>`).join('')}</select></label><label class="f">التاريخ<input id="e-date" type="date" max="${C.today()}" value="${esc(p.date)}"></label>`}</div>
      <label class="tick"><input type="checkbox" id="e-offer"${p.offer ? ' checked' : ''}>عرض مؤقت</label>
      <button class="btn y">احفظ التعديل</button></form>
      <div class="row"><button class="btn o" data-act="product" data-id="${esc(p.productId)}">السجل الكامل</button><button class="btn r" data-act="price-del" data-id="${esc(p.id)}">احذف</button></div>`);
  },
  'all-today': () => { ui.seg = 'receipts'; go('log'); view.scrollTop = 0; },
  'product-del': (d) => removeProducts([d.id]),
  'product-ask': (d) => askRemove([d.id]),
  'group-del': (d) => {
    const g = C.purchases(st).find((x) => x.key === d.id);
    sheet.close();
    mutate(() => g.rows.forEach((p) => C.deletePrice(st, p.id)), 'حُذفت الأغراض من السجل', true);
  },
  'sel-on': () => { ui.picked = new Set(); render(); },
  'sel-off': () => { ui.picked = null; render(); },
  sel: (d) => { if (!ui.picked.delete(d.id)) ui.picked.add(d.id); render(); },
  'sel-all': () => {
    const ids = [...document.querySelectorAll('#log-body [data-act=sel]')].map((b) => b.dataset.id), all = ids.every((id) => ui.picked.has(id));
    ids.forEach((id) => (all ? ui.picked.delete(id) : ui.picked.add(id)));
    render();
  },
  cat: (d) => { ui.cat = d.id; render(); $('.cats [aria-pressed=true]')?.scrollIntoView({ inline: 'center', block: 'nearest' }); },
  'sel-cat': () => openSheet('انقل إلى أي قسم؟', `<ul class="items">${X.CATEGORIES.map((c) => `<li><button class="hit" data-act="sel-cat-to" data-id="${c.id}"><span><b>${c.name}</b></span></button></li>`).join('')}</ul>`),
  'sel-cat-to': (d) => {
    const ids = [...ui.picked];
    sheet.close(); ui.picked = null; ui.cat = '';
    mutate(() => ids.forEach((id) => { prod(id).cat = d.id; }), `نُقل إلى ${X.CATEGORIES.find((c) => c.id === d.id).name}: ${count(ids.length, 'غرض واحد', 'غرضان', 'أغراض', 'غرضًا')}`, true);
  },
  'sel-del': () => askRemove([...ui.picked]),
  'remove-yes': () => removeProducts(pending),
  group: (d) => {
    const r = C.purchases(st).find((g) => g.key === d.id);
    openSheet(sname(r.storeId), `<p><span class="n">${r.date}</span>، ${moneyT(r.total)}</p><ul class="items">${r.rows.map((p) => entryRow(p, 'اضغط للتعديل')).join('')}</ul>${r.receipt ? `<button class="btn r" data-act="receipt-del" data-id="${esc(r.key)}">احذف الفاتورة وأسعارها</button>` : `<button class="btn r" data-act="group-del" data-id="${esc(r.key)}">احذف كل هذه الأغراض</button>`}`);
  },
  'receipt-del': (d) => { sheet.close(); mutate(() => C.deleteReceipt(st, d.id), 'حُذفت الفاتورة', true); },
  store: (d) => {
    const s = C.byId(st.stores, d.id);
    openSheet(s.name, `<p class="mute">${count(st.prices.filter((p) => p.storeId === s.id).length || 0, 'سعر واحد', 'سعران', 'أسعار', 'سعرًا')} في السجل</p><form data-rename="store" data-id="${esc(s.id)}" class="row"><label class="f grow">الاسم<input id="rename" value="${esc(s.name)}"></label><button class="btn o" style="flex:none;align-self:end">غيّر</button></form><small>إذا كتبت اسم محل آخر مسجّل فسيُدمج السجلان.</small><button class="btn r" data-act="store-del" data-id="${esc(s.id)}">احذف المحل وأسعاره</button>`);
  },
  'store-del': (d) => { sheet.close(); mutate(() => C.deleteStore(st, d.id), 'حُذف المحل وأسعاره', true); },

  'draft-store': () => pickStore((x) => {
    const s = x.id ? C.byId(st.stores, x.id) : C.findStore(st, x.name);
    mutate(() => { st.draft.storeId = s?.id || null; st.draft.storeName = s?.name || x.name; });
  }),
  'draft-cancel': () => { ui.page = 'check'; mutate(() => { st.draft = null; }, 'أُلغيت الفاتورة', true); go('check'); },
  'line-name': (d) => pickLine(C.byId(st.draft.items, d.id)),
  'line-del': (d) => mutate(() => { st.draft.items = st.draft.items.filter((i) => i.id !== d.id); }, 'حُذف السطر', true),
  'line-add': () => pickLine(newLine()),
  'draft-save': () => {
    const d = st.draft;
    if (!d.items.length) return toast('أضف غرضًا واحدًا على الأقل');
    const bad = d.items.find((i) => !(i.price > 0) || !(i.qty > 0) || !(i.size > 0));
    if (bad) { toast(`أكمل السعر والعدد والحجم لـ ${bad.name}`); $(`[data-line="${CSS.escape(bad.id)}"]`).scrollIntoView({ block: 'center' }); return; }
    if (!d.storeId && !d.storeName.trim()) { toast('اختر المحل أولًا'); return A['draft-store'](); }
    const n = d.items.length;
    ui.seg = 'receipts'; ui.page = 'log'; ui.form = freshForm();
    mutate(() => C.commitDraft(st, d), `حُفظت الفاتورة: ${count(n, 'غرض واحد', 'غرضان', 'أغراض', 'غرضًا')}`, true);
    go('log');
  },

  ask: (d) => ask(d.q),
  'chat-clear': () => mutate(() => { st.chat = []; }),
  demo: () => mutate(() => C.loadDemo(st)),
  'clear-demo': () => { ui.form = freshForm(); mutate(() => C.clearDemo(st), 'حُذفت أسعار المثال', true); },
  export: exportBackup,
  import: () => $('#backup').click(),
  wipe: () => openSheet('حذف كل البيانات؟', '<p>ستُحذف كل المحلات والأسعار والفواتير من هذا الجهاز. احفظ نسخة احتياطية أولًا إن كنت قد تحتاجها.</p><button class="btn r" data-act="wipe-yes">احذف كل شيء</button><button class="btn" data-act="close">إلغاء</button>'),
  'wipe-yes': () => {
    sheet.close(); ui.form = freshForm(); ui.page = 'check';
    mutate(() => { const s = st.settings; st = C.emptyState(); Object.assign(st.settings, { key: s.key, currency: s.currency, budget: s.budget }); }, 'حُذفت البيانات', true);
    go('check');
  },
};

document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-act]');
  if (b) { e.preventDefault(); A[b.dataset.act](b.dataset); }
});

document.addEventListener('keydown', (e) => {
  if (e.key !== 'Enter' || e.isComposing) return;
  if (e.target.id === 'f-price') { e.preventDefault(); A['save-price']({ bought: '1' }); }
  else if (e.target.id === 'q' && !ui.form.productId && C.norm(ui.q)) {
    e.preventDefault();
    const p = C.findProduct(st, ui.q);
    if (p) choose(p.id);
    else if (!C.searchProducts(st, ui.q).length && !catHits(ui.q, []).length) A['choose-new']();
    else e.target.blur(); // نخفي لوحة المفاتيح ليختار من النتائج
  }
});

/* السحب إلى اليسار للحذف: يحمرّ الغرض مع الإصبع، ولا يُحذف إلا إذا تجاوز الحد عند رفعه */
let sw = null, swallowClick = false;
function swipeDelete(li) {
  const del = $('.del', li), hit = $('.hit', li);
  if (del?.dataset.act === 'price-del') return () => A['price-del'](del.dataset);
  if (del) return () => removeProducts([del.dataset.id]);
  if (hit?.dataset.act === 'group') return () => A[C.byId(st.receipts, hit.dataset.id) ? 'receipt-del' : 'group-del'](hit.dataset);
  return null;
}
view.addEventListener('pointerdown', (e) => {
  swallowClick = false;
  if (sw || !e.isPrimary || e.button) return;
  const li = e.target.closest('#results li, #log-body .items li'), run = li && swipeDelete(li);
  if (run) sw = { li, run, id: e.pointerId, x: e.clientX, y: e.clientY, on: false, p: 0 };
});
view.addEventListener('pointermove', (e) => {
  if (!sw || e.pointerId !== sw.id || sw.out) return;
  const dx = e.clientX - sw.x, dy = e.clientY - sw.y;
  if (!sw.on) {
    if (Math.abs(dy) > 10 && Math.abs(dy) >= Math.abs(dx)) { sw = null; return; } // تمرير عادي
    if (dx > -10) return;
    sw.on = true;
    sw.li.classList.add('swipe');
    sw.li.setPointerCapture(sw.id);
  }
  const x = Math.min(0, dx + 10), p = Math.min(1, -x / (sw.li.offsetWidth * 0.4));
  if (p === 1 && sw.p < 1) navigator.vibrate?.(12);
  sw.p = p;
  sw.li.style.setProperty('--x', `${x}px`);
  sw.li.style.setProperty('--p', `${Math.round(p * 100)}%`);
  sw.li.classList.toggle('half', p > 0.45);
  sw.li.classList.toggle('ready', p === 1);
});
function swipeEnd(e) {
  if (!sw || e.pointerId !== sw.id || sw.out) return;
  const s = sw;
  if (!s.on) { sw = null; return; }
  swallowClick = true;
  s.li.classList.add('settle');
  if (e.type === 'pointerup' && s.p === 1) {
    s.out = true;
    s.li.style.setProperty('--x', '-110%');
    setTimeout(() => { sw = null; st.settings.swiped = true; s.run(); }, 180);
  } else {
    sw = null;
    s.li.style.setProperty('--x', '0px'); s.li.style.setProperty('--p', '0%');
    s.li.classList.remove('half', 'ready');
    setTimeout(() => s.li.classList.remove('swipe', 'settle'), 180);
  }
}
view.addEventListener('pointerup', swipeEnd);
view.addEventListener('pointercancel', swipeEnd);
view.addEventListener('click', (e) => { if (swallowClick) { swallowClick = false; e.stopPropagation(); e.preventDefault(); } }, true);

let saveT;
document.addEventListener('input', (e) => {
  const t = e.target;
  if (t.id === 'q') {
    if (ui.form.productId) { // الكتابة فوق غرض مختار تبدأ بحثًا جديدًا
      ui.form = freshForm(); ui.q = t.value; render();
      const q = $('#q'); q.focus(); q.setSelectionRange(q.value.length, q.value.length);
    } else { ui.q = t.value; if (st.products.length || ui.q.trim()) $('#results').innerHTML = resultsHtml(); else render(), $('#q').focus(); }
  } else if (t.id === 'log-q') { ui.logQ = t.value; $('#log-body').innerHTML = logBody(); }
  else if (t.id === 'ask-q') ui.askQ = t.value;
  else if (t.id === 'f-offer') ui.form.offer = t.checked;
  else if (t.dataset.p) $('#packs-out').innerHTML = packsResult();
  else if (t.dataset.f) { ui.form[t.dataset.f] = t.value; $('#verdict').innerHTML = verdictHtml(); }
  else if (t.dataset.l || t.id === 'd-date') {
    if (t.dataset.l) {
      const box = t.closest('.line'), i = C.byId(st.draft.items, box.dataset.line);
      i[t.dataset.l] = t.dataset.l === 'unit' ? t.value : C.num(t.value);
      $('.cmp', box).innerHTML = lineCmp(i);
      $('#rev-total').textContent = moneyT(C.draftTotal(st.draft));
    } else if (C.validDate(t.value) && t.value <= C.today()) st.draft.date = t.value;
    $('#rev-sum').innerHTML = reviewSummary();
    clearTimeout(saveT); saveT = setTimeout(persist, 400);
  }
});

document.addEventListener('change', async (e) => {
  const t = e.target;
  if (t.id === 'photo' || t.id === 'files') { const f = [...t.files]; t.value = ''; scanFiles(f); }
  else if (t.dataset.catOf) { // التغيير لا يعيد رسم الشاشة حتى لا تُغلق النافذة أو يضيع التركيز
    const p = prod(t.dataset.catOf);
    p.cat = t.value; persist();
    if (sheet.open) render();
    toast(`${p.name} الآن في قسم ${X.catOf(p).name}`);
  } else if (t.id === 'currency') mutate(() => { st.settings.currency = t.value; });
  else if (t.id === 'backup' && t.files[0]) {
    const f = t.files[0]; t.value = '';
    try {
      const data = JSON.parse(await f.text());
      const next = structuredClone(st), n = C.importData(next, data);
      mutate(() => { st = next; }, n ? `أُضيف ${count(n, 'سعر واحد', 'سعران', 'أسعار', 'سعرًا')}` : 'كل ما في الملف موجود عندك');
    } catch (err) { toast(err instanceof SyntaxError ? 'الملف تالف أو ليس نسخة احتياطية' : err.message); }
  }
});

document.addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = e.target;
  if (f.id === 'ask') ask($('#ask-q').value);
  else if (f.id === 'budget-form') { const b = C.num($('#budget').value); mutate(() => { st.settings.budget = b; }, b ? 'حُفظت الميزانية' : 'أُزيلت الميزانية'); }
  else if (f.id === 'code-form') {
    const c = String(C.latinDigits($('#code').value)).replace(/\D/g, '');
    if (!validCode(c)) { toast('الرقم غير صحيح. تأكد من كل الأرقام تحت الباركود.'); return; }
    onCode(canonical(c));
  } else if (f.id === 'edit') {
    const patch = { price: C.num($('#e-price').value), qty: C.num($('#e-qty').value), size: C.num($('#e-size').value), unit: $('#e-unit').value, offer: $('#e-offer').checked };
    if (!(patch.price > 0 && patch.qty > 0 && patch.size > 0)) { toast('اكتب السعر والعدد والحجم'); return; }
    if ($('#e-store')) {
      patch.storeId = $('#e-store').value;
      const date = $('#e-date').value;
      if (!C.validDate(date) || date > C.today()) { toast('التاريخ غير صحيح'); return; }
      patch.date = date;
    }
    sheet.close();
    mutate(() => C.editPrice(st, f.dataset.id, patch), 'حُفظ التعديل', true);
  }
  else if (f.dataset.rename) {
    const name = $('#rename').value.trim();
    if (!C.norm(name)) return;
    sheet.close();
    if (f.dataset.rename === 'product' && ui.form.productId === f.dataset.id) ui.form = freshForm();
    mutate(() => (f.dataset.rename === 'product' ? C.renameProduct : C.renameStore)(st, f.dataset.id, name), 'تغيّر الاسم', true);
  } else if (f.id === 'key-form') {
    const key = $('#key').value.trim(), b = $('#key-btn');
    if (!key) { mutate(() => { st.settings.key = ''; }, 'أُزيل المفتاح'); return; }
    b.disabled = true; b.textContent = 'يختبر المفتاح…';
    try { await testKey(key); st.settings.key = key; persist(); toast('المفتاح يعمل. جرّب تصوير فاتورة.'); } catch (err) { toast(err instanceof AiError ? err.message : 'تعذّر اختبار المفتاح'); }
    b.disabled = false; b.textContent = 'احفظ واختبر';
  }
});

// لو عُدّلت البيانات من نافذة أخرى نأخذ الأحدث بدل الكتابة فوقها
document.addEventListener('visibilitychange', async () => {
  if (document.visibilityState !== 'visible') { if (stopScan) sheet.close(); return; }
  if (ui.busy || ui.thinking) return;
  try { const s = await load(); if (s.rev > st.rev) { st = s; if (!sheet.open) render(); } } catch { /* نكمل بما لدينا */ }
});

try { st = await load(); } catch { readable = false; setTimeout(() => toast('التخزين غير متاح في هذا المتصفح، ولن تُحفظ بياناتك.'), 300); }
route();
navigator.storage?.persist?.();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
