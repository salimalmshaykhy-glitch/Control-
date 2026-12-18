// لوحة الأرقام
import { t } from '../i18n.js';
import * as store from '../store.js';
import { dashboard, openBalances, taxReport } from '../calc.js';
import { TYPES, TYPE_KEYS, STATUS, PAY_STATUS_KEYS } from '../schema.js';
import { $, esc, money } from '../util.js';
import { periodPicker, periodLabel, invoiceCard } from './shared.js';

export function renderDashboard(el) {
  const s = store.settings();
  el.innerHTML = `
    ${!s.nameAr ? `<div class="card help">${t('👋 أهلًا! ابدأ بإدخال')} <a href="#/settings">${t('بيانات المنشأة')}</a> ${t('لتظهر في رأس الفواتير، ثم أضف')} <a href="#/parties">${t('الزبائن والموردين')}</a>.</div>` : ''}
    <div class="page-head"><h2>${t('لوحة الأرقام')}</h2></div>
    <div id="period"></div>
    <div id="dash"></div>`;

  periodPicker($('#period', el), 'dash', (range) => draw(range), { defaultMode: 'month', allowAll: true });

  function draw(range) {
    const invs = store.invoices();
    const d = dashboard(invs, range.from, range.to);
    const ob = openBalances(invs);
    const tax = taxReport(invs, range.from, range.to);
    const T = d.byType;
    const link = (type, status) => `#/invoices?type=${type}${status ? '&status=' + status : ''}&from=${range.from}&to=${range.to}`;
    const kpi = (label, val, sub, cls = '', href = '') =>
      `<${href ? `a href="${href}"` : 'div'} class="kpi ${cls}" style="color:inherit"><div class="k-label">${label}</div><div class="k-val money">${val}</div>${sub ? `<div class="k-sub">${sub}</div>` : ''}</${href ? 'a' : 'div'}>`;

    $('#dash', el).innerHTML = `
      <p class="muted small" style="margin:-.3rem 0 .6rem">${periodLabel(range)}</p>
      <div class="kpis">
        ${kpi(t('المبيعات'), money(T.sale.total), `${T.sale.count} ${t('فاتورة · صافي بعد المرتجع')} ${money(d.netSales)}`, 't-sale', link('sale'))}
        ${kpi(t('المشتريات'), money(T.purchase.total), `${T.purchase.count} ${t('فاتورة · صافي')} ${money(d.netPurchases)}`, 't-purchase', link('purchase'))}
        ${kpi(t('مرتجع المبيعات'), money(T.sale_return.total), `${T.sale_return.count} ${t('مرتجع')}`, 't-sret', link('sale_return'))}
        ${kpi(t('مرتجع المشتريات'), money(T.purchase_return.total), `${T.purchase_return.count} ${t('مرتجع')}`, 't-pret', link('purchase_return'))}
        ${kpi(t('المحصّل من الزبائن'), money(d.collected), t('دفعات مسجّلة خلال الفترة'), 't-sale')}
        ${kpi(t('المتبقي على مبيعات الفترة'), money(T.sale.balance), `${t('إجمالي الذمم المفتوحة')}: ${money(ob.receivable)}`, 't-sret', link('sale', 'unpaid'))}
        ${kpi(t('المدفوع للموردين'), money(d.paidOut), t('دفعات مسجّلة خلال الفترة'), 't-purchase')}
        ${kpi(t('المتبقي للموردين'), money(T.purchase.balance), `${t('إجمالي المستحق للموردين')}: ${money(ob.payable)}`, 't-pret', link('purchase', 'unpaid'))}
      </div>
      ${s.vatEnabled || tax.output || tax.input ? `
      <a class="card" href="#/tax" style="display:flex;justify-content:space-between;gap:.5rem;flex-wrap:wrap;color:inherit">
        <span>${t('🧮 ضريبة المخرجات')} <b class="money">${money(tax.output)}</b></span>
        <span>${t('ضريبة المدخلات')} <b class="money">${money(tax.input)}</b></span>
        <span>${t('الصافي المستحق')} <b class="money">${money(tax.net)}</b></span>
      </a>` : ''}

      <div class="card">
        <h3>${t('عدد الفواتير حسب النوع والحالة')}</h3>
        <div class="table-wrap"><table class="tbl">
          <thead><tr><th>${t('النوع')}</th>${PAY_STATUS_KEYS.map((k) => `<th class="c">${STATUS[k].label}</th>`).join('')}<th class="c">${t('المجموع')}</th><th class="n">${t('القيمة')}</th></tr></thead>
          <tbody>${TYPE_KEYS.map((ty) => {
            const b = T[ty];
            const cells = ty === 'quote'
              ? `<td class="c" colspan="3"><a href="${link(ty, 'open')}">${t('مفتوح')} ${b.status.open || 0}</a> · <a href="${link(ty, 'converted')}">${t('محوّل')} ${b.status.converted || 0}</a></td>`
              : PAY_STATUS_KEYS.map((k) => `<td class="c"><a href="${link(ty, k)}">${b.status[k] || 0}</a></td>`).join('');
            return `<tr><td><a href="${link(ty)}">${TYPES[ty].label}</a></td>${cells}<td class="c"><b>${b.count}</b></td><td class="n">${money(b.total)}</td></tr>`;
          }).join('')}</tbody>
        </table></div>
      </div>

      <div class="card">
        <h3>${t('أحدث الفواتير')} <a class="small" href="#/invoices">${t('عرض الكل')}</a></h3>
        <div class="inv-list">${[...invs].sort((a, b) => (b.date + b.createdAt).localeCompare(a.date + a.createdAt)).slice(0, 6).map(invoiceCard).join('') || t('<div class="empty">لا توجد فواتير بعد — اضغط ＋ لإنشاء أول فاتورة.</div>')}</div>
      </div>`;
  }
}
