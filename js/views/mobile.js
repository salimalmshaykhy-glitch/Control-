// شاشات تطبيق الهاتف (إدخال البيانات فقط)
import { t } from '../i18n.js';
import * as store from '../store.js';
import { dashboard } from '../calc.js';
import { TYPES } from '../schema.js';
import { $, esc, money, today, toast } from '../util.js';
import { invoiceCard, langCard, bindLangCard } from './shared.js';
import { sync as syncTab } from './settings.js';

// حدث التثبيت في أندرويد/كروم يُحفظ لإظهار زر "تثبيت"
let installEvent = null;
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installEvent = e; });

const isStandalone = () => window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent);

export function renderMobileHome(el) {
  const conn = store.getConn();
  const invs = store.invoices();
  const td = today();
  const d = dashboard(invs, td, td);
  const todays = invs.filter((i) => i.date === td).sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
  const unpaidSales = invs.filter((i) => i.type === 'sale' && (i.status === 'unpaid' || i.status === 'partial')).length;
  const tile = (type, sub, wide = false) =>
    `<a href="#/new/${type}" class="${TYPES[type].cls} ${wide ? 'wide' : ''}"><span>＋ ${TYPES[type].label}</span><small>${sub}</small></a>`;

  el.innerHTML = `
    ${!conn.url ? `<div class="card help">
      ${t('⚠️ التطبيق غير مربوط بعد، والبيانات تُحفظ على هذا الهاتف فقط.')}<br>
      ${t('افتح')} <b>${t('رابط تطبيق الهاتف')}</b> ${t('من الموقع (الإدارة ← الربط مع Google Sheets) أو')} <a href="#/settings">${t('أدخل الاتصال يدويًا')}</a>.
    </div>` : ''}
    ${!isStandalone() ? `<div class="card install-tip" id="install">
      <span style="font-size:1.6rem">📲</span>
      <div class="small" style="flex:1">${isIOS()
        ? t('لتثبيت التطبيق: اضغط زر المشاركة <b>⎋</b> ثم <b>"إضافة إلى الشاشة الرئيسية"</b>.')
        : t('ثبّت التطبيق على الشاشة الرئيسية ليفتح مثل أي تطبيق ويعمل دون إنترنت.')}</div>
      ${!isIOS() ? t('<button class="btn sm" id="install-btn">تثبيت</button>') : ''}
    </div>` : ''}

    <div class="quick-grid">
      ${tile('sale', t('بضاعة خارجة للزبون'), true)}
      ${tile('sale_return', t('بضاعة عادت من الزبون'))}
      ${tile('quote', t('لا يؤثر على المخزون'))}
      ${tile('purchase', t('بضاعة داخلة من المورد'))}
      ${tile('purchase_return', t('بضاعة أُعيدت للمورد'))}
      <a href="#/invoices?type=sale&status=due" class="t-pret wide"><span>${t('💰 تحصيل دفعة')}</span><small>${unpaidSales} ${t('فاتورة بيع غير مسدّدة بالكامل')}</small></a>
    </div>

    <div class="kpis" style="grid-template-columns:1fr 1fr">
      <div class="kpi t-sale"><div class="k-label">${t('مبيعات اليوم')}</div><div class="k-val money">${money(d.byType.sale.total)}</div><div class="k-sub">${d.byType.sale.count} ${t('فاتورة')}</div></div>
      <div class="kpi t-purchase"><div class="k-label">${t('المحصّل اليوم')}</div><div class="k-val money">${money(d.collected)}</div><div class="k-sub">${store.sync.pending ? `⏳ ${store.sync.pending} ${t('بانتظار الإرسال')}` : conn.url ? t('✓ متزامن') : t('غير مربوط')}</div></div>
    </div>

    <div class="card">
      <h3>${t('فواتير اليوم')} <a class="small" href="#/invoices">${t('كل الفواتير')}</a></h3>
      <div class="inv-list">${todays.slice(0, 15).map(invoiceCard).join('') || t('<div class="empty">لم تُسجّل فواتير اليوم بعد.</div>')}</div>
    </div>`;

  $('#install-btn', el)?.addEventListener('click', async () => {
    if (!installEvent) { toast(t('من قائمة المتصفح اختر "تثبيت التطبيق" أو "إضافة إلى الشاشة الرئيسية"')); return; }
    installEvent.prompt();
    await installEvent.userChoice;
    installEvent = null;
    $('#install', el)?.remove();
  });
}

/** #/setup?u=...&t=... : ضبط الاتصال تلقائيًا من الرابط الذي يولّده الموقع */
export function renderSetup(el, { query }) {
  el.innerHTML = `<div class="card empty" id="msg">${t('⏳ جارٍ ربط التطبيق…')}</div>`;
  const msg = (h) => ($('#msg', el).innerHTML = h);
  if (!query.u) { location.hash = '#/settings'; return; }
  // إزالة الرمز السري من شريط العنوان والسجل
  history.replaceState(null, '', location.pathname + '#/setup');
  store.setConn(query.u, query.t || '');
  (async () => {
    try {
      await store.testConnection();
      await store.syncNow({ force: true });
      const s = store.settings();
      msg(`${t('✅ تم ربط التطبيق')}${s.nameAr ? ` ${t('بـ')} <b>${esc(s.nameAr)}</b>` : ''}.<br>${t('تم تحميل')} ${store.items(true).length} ${t('صنف و')}${store.parties().length} ${t('زبون/مورد.')}
        <div class="actions" style="justify-content:center"><a class="btn" href="#/">${t('ابدأ الإدخال')}</a></div>`);
    } catch (e) {
      msg(`${t('❌ تعذر الاتصال')}: ${esc(e.message)}<div class="actions" style="justify-content:center"><a class="btn ghost" href="#/settings">${t('ضبط الاتصال يدويًا')}</a></div>`);
    }
  })();
}

export function renderMobileSettings(el) {
  el.innerHTML = `<div class="page-head"><h2>${t('الاتصال والمزامنة')}</h2></div>${langCard()}<div id="tab"></div>
    <p class="muted small">${t('الأصناف والأسعار وبيانات المنشأة تُدار من الموقع، وتصل إلى هذا التطبيق تلقائيًا.')}</p>`;
  bindLangCard(el);
  syncTab($('#tab', el));
}
