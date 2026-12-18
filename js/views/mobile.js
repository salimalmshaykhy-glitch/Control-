// شاشات تطبيق الهاتف (إدخال البيانات فقط)
import * as store from '../store.js';
import { dashboard } from '../calc.js';
import { TYPES } from '../schema.js';
import { $, esc, money, today, toast } from '../util.js';
import { invoiceCard } from './shared.js';
import { sync as syncTab } from './settings.js';

// حدث التثبيت في أندرويد/كروم يُحفظ لإظهار زر "تثبيت"
let installEvent = null;
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installEvent = e; });

const isStandalone = () => window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent);

export function renderMobileHome(el) {
  const conn = store.getConn();
  const invs = store.invoices();
  const t = today();
  const d = dashboard(invs, t, t);
  const todays = invs.filter((i) => i.date === t).sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
  const unpaidSales = invs.filter((i) => i.type === 'sale' && (i.status === 'unpaid' || i.status === 'partial')).length;
  const tile = (type, sub, wide = false) =>
    `<a href="#/new/${type}" class="${TYPES[type].cls} ${wide ? 'wide' : ''}"><span>＋ ${TYPES[type].label}</span><small>${sub}</small></a>`;

  el.innerHTML = `
    ${!conn.url ? `<div class="card help">
      ⚠️ التطبيق غير مربوط بعد، والبيانات تُحفظ على هذا الهاتف فقط.<br>
      افتح <b>رابط تطبيق الهاتف</b> من الموقع (الإدارة ← الربط مع Google Sheets) أو <a href="#/settings">أدخل الاتصال يدويًا</a>.
    </div>` : ''}
    ${!isStandalone() ? `<div class="card install-tip" id="install">
      <span style="font-size:1.6rem">📲</span>
      <div class="small" style="flex:1">${isIOS()
        ? 'لتثبيت التطبيق: اضغط زر المشاركة <b>⎋</b> ثم <b>"إضافة إلى الشاشة الرئيسية"</b>.'
        : 'ثبّت التطبيق على الشاشة الرئيسية ليفتح مثل أي تطبيق ويعمل دون إنترنت.'}</div>
      ${!isIOS() ? '<button class="btn sm" id="install-btn">تثبيت</button>' : ''}
    </div>` : ''}

    <div class="quick-grid">
      ${tile('sale', 'بضاعة خارجة للزبون', true)}
      ${tile('sale_return', 'بضاعة عادت من الزبون')}
      ${tile('quote', 'لا يؤثر على المخزون')}
      ${tile('purchase', 'بضاعة داخلة من المورد')}
      ${tile('purchase_return', 'بضاعة أُعيدت للمورد')}
      <a href="#/invoices?type=sale&status=due" class="t-pret wide"><span>💰 تحصيل دفعة</span><small>${unpaidSales} فاتورة بيع غير مسدّدة بالكامل</small></a>
    </div>

    <div class="kpis" style="grid-template-columns:1fr 1fr">
      <div class="kpi t-sale"><div class="k-label">مبيعات اليوم</div><div class="k-val money">${money(d.byType.sale.total)}</div><div class="k-sub">${d.byType.sale.count} فاتورة</div></div>
      <div class="kpi t-purchase"><div class="k-label">المحصّل اليوم</div><div class="k-val money">${money(d.collected)}</div><div class="k-sub">${store.sync.pending ? `⏳ ${store.sync.pending} بانتظار الإرسال` : conn.url ? '✓ متزامن' : 'غير مربوط'}</div></div>
    </div>

    <div class="card">
      <h3>فواتير اليوم <a class="small" href="#/invoices">كل الفواتير</a></h3>
      <div class="inv-list">${todays.slice(0, 15).map(invoiceCard).join('') || '<div class="empty">لم تُسجّل فواتير اليوم بعد.</div>'}</div>
    </div>`;

  $('#install-btn', el)?.addEventListener('click', async () => {
    if (!installEvent) { toast('من قائمة المتصفح اختر "تثبيت التطبيق" أو "إضافة إلى الشاشة الرئيسية"'); return; }
    installEvent.prompt();
    await installEvent.userChoice;
    installEvent = null;
    $('#install', el)?.remove();
  });
}

/** #/setup?u=...&t=... : ضبط الاتصال تلقائيًا من الرابط الذي يولّده الموقع */
export function renderSetup(el, { query }) {
  el.innerHTML = `<div class="card empty" id="msg">⏳ جارٍ ربط التطبيق…</div>`;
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
      msg(`✅ تم ربط التطبيق${s.nameAr ? ` بـ <b>${esc(s.nameAr)}</b>` : ''}.<br>تم تحميل ${store.items(true).length} صنف و${store.parties().length} زبون/مورد.
        <div class="actions" style="justify-content:center"><a class="btn" href="#/">ابدأ الإدخال</a></div>`);
    } catch (e) {
      msg(`❌ تعذر الاتصال: ${esc(e.message)}<div class="actions" style="justify-content:center"><a class="btn ghost" href="#/settings">ضبط الاتصال يدويًا</a></div>`);
    }
  })();
}

export function renderMobileSettings(el) {
  el.innerHTML = `<div class="page-head"><h2>الاتصال والمزامنة</h2></div><div id="tab"></div>
    <p class="muted small">الأصناف والأسعار وبيانات المنشأة تُدار من الموقع، وتصل إلى هذا التطبيق تلقائيًا.</p>`;
  syncTab($('#tab', el));
}
