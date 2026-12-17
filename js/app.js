// الموجّه والتنقل
import * as store from './store.js';
import { $, $$, esc, openModal, closeModal, toast } from './util.js';
import { TYPES, TYPE_KEYS } from './schema.js';
import { renderDashboard } from './views/dashboard.js';
import { renderInvoices } from './views/invoices.js';
import { renderInvoiceForm } from './views/invoice-form.js';
import { renderInvoiceView } from './views/invoice-view.js';
import { renderItems } from './views/items.js';
import { renderParties } from './views/parties.js';
import { renderReports, renderStatement, renderStock, renderTax } from './views/reports.js';
import { renderSettings, renderMore } from './views/settings.js';
import { renderMobileHome, renderSetup, renderMobileSettings } from './views/mobile.js';

/** وضع تطبيق الهاتف (app/index.html): إدخال البيانات فقط */
const MOBILE = document.body.dataset.mode === 'mobile';

const routes = {
  '': { view: renderDashboard, nav: 'home', title: 'الرئيسية' },
  invoices: { view: renderInvoices, nav: 'invoices', title: 'سجل الفواتير' },
  new: { view: renderInvoiceForm, nav: '', title: 'فاتورة جديدة', form: true },
  edit: { view: renderInvoiceForm, nav: '', title: 'تعديل فاتورة', form: true },
  convert: { view: renderInvoiceForm, nav: '', title: 'تحويل عرض سعر', form: true },
  invoice: { view: renderInvoiceView, nav: 'invoices', title: 'فاتورة' },
  items: { view: renderItems, nav: 'more', title: 'الأصناف' },
  parties: { view: renderParties, nav: 'more', title: 'الزبائن والموردون' },
  reports: { view: renderReports, nav: 'reports', title: 'التقارير' },
  statement: { view: renderStatement, nav: 'reports', title: 'كشف حساب' },
  stock: { view: renderStock, nav: 'reports', title: 'المخزون' },
  tax: { view: renderTax, nav: 'reports', title: 'التقرير الضريبي' },
  settings: { view: renderSettings, nav: 'more', title: 'الإعدادات' },
  more: { view: renderMore, nav: 'more', title: 'الإدارة' },
};

// شاشات تطبيق الهاتف: إنشاء الفواتير وتسجيل الدفعات وإضافة الزبائن والموردين
const mobileRoutes = {
  '': { view: renderMobileHome, nav: 'home', title: 'إدخال سريع' },
  invoices: { ...routes.invoices, title: 'الفواتير' },
  new: routes.new, edit: routes.edit, convert: routes.convert, invoice: routes.invoice,
  parties: { ...routes.parties, nav: 'parties' },
  settings: { view: renderMobileSettings, nav: 'settings', title: 'الاتصال' },
  setup: { view: renderSetup, nav: 'settings', title: 'إعداد التطبيق', form: true },
};
const table = MOBILE ? mobileRoutes : routes;

let current = null;

function parseHash() {
  const h = location.hash.replace(/^#\/?/, '');
  const [path, qs] = h.split('?');
  const parts = path.split('/').filter(Boolean).map(decodeURIComponent);
  const query = Object.fromEntries(new URLSearchParams(qs || ''));
  return { name: parts[0] || '', args: parts.slice(1), query };
}

function render() {
  const r = parseHash();
  const route = table[r.name] || table[''];
  current = { ...r, route };
  closeModal();
  $$('.tabbar [data-nav]').forEach((a) => a.classList.toggle('active', a.dataset.nav === route.nav));
  document.title = `${route.title} — ${store.settings().nameAr || (MOBILE ? 'إدخال الفواتير' : 'نظام الفواتير')}`;
  const el = $('#view');
  el.innerHTML = '';
  el.scrollTop = 0;
  window.scrollTo(0, 0);
  try {
    route.view(el, r);
  } catch (e) {
    console.error(e);
    el.innerHTML = `<div class="card empty">حدث خطأ أثناء عرض الصفحة: ${esc(e.message)}</div>`;
  }
}

/** إعادة رسم الصفحة الحالية عند تغيّر البيانات (ما عدا نماذج الإدخال) */
function refresh() {
  if (!current || current.route.form) return;
  const y = window.scrollY;
  const active = document.activeElement;
  if (active && active.closest('#view') && /INPUT|SELECT|TEXTAREA/.test(active.tagName)) return;
  render();
  window.scrollTo(0, y);
}

function updateBrand() {
  const s = store.settings();
  $('#brand-name').textContent = s.nameAr || 'نظام الفواتير';
  const img = $('#brand-logo');
  if (s.logo) { img.src = s.logo; img.hidden = false; } else img.hidden = true;
}

function updateSync() {
  const { sync } = store;
  const btn = $('#sync-btn');
  const conn = store.getConn();
  let state = 'local', label = 'محلي';
  if (conn.url) {
    if (sync.busy) { state = 'busy'; label = 'مزامنة…'; }
    else if (sync.error) { state = 'error'; label = 'غير متزامن'; }
    else if (sync.pending) { state = 'pending'; label = `معلّق ${sync.pending}`; }
    else { state = 'ok'; label = 'متزامن'; }
  }
  btn.dataset.state = state;
  $('.sync-label', btn).textContent = label;
  btn.title = sync.error || (sync.lastSync ? `آخر مزامنة: ${new Date(sync.lastSync).toLocaleString('ar-OM')}` : 'المزامنة مع Google Sheets');
}

function newInvoiceMenu() {
  const m = openModal('إنشاء جديد', `
    <div class="type-grid">
      ${TYPE_KEYS.map((t) => `<a class="type-tile ${TYPES[t].cls}" href="#/new/${t}"><b>${TYPES[t].label}</b><small>${TYPES[t].en}</small></a>`).join('')}
    </div>`);
  $$('a', m).forEach((a) => a.addEventListener('click', closeModal));
}

store.init();
updateBrand();
updateSync();
store.onChange((what) => {
  if (what === 'sync') return updateSync();
  updateSync();
  if (what === 'settings' || what === 'all') updateBrand();
  refresh();
});
window.addEventListener('hashchange', render);
$('#new-btn').addEventListener('click', newInvoiceMenu);
$('#sync-btn').addEventListener('click', async () => {
  if (!store.getConn().url) { location.hash = MOBILE ? '#/settings' : '#/settings?tab=sync'; return; }
  try { await store.syncNow(); toast('تمت المزامنة مع Google Sheets'); }
  catch (e) { toast(e.message, 'err'); }
});
render();
store.syncNow({ quiet: true });

// العمل دون إنترنت + التثبيت على الشاشة الرئيسية
if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  const sw = document.body.dataset.sw;
  if (sw) navigator.serviceWorker.register(sw).catch(() => {});
}
