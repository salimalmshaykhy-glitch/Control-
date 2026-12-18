// سجل الفواتير: بحث وفلترة وتصدير
import { t } from '../i18n.js';
import * as store from '../store.js';
import { TYPES, TYPE_KEYS, STATUS, PARTY_KINDS, partyLabel } from '../schema.js';
import { $, $$, esc, money, fmtDate, options, r3, debounce } from '../util.js';
import { invoiceCard } from './shared.js';
import { exportExcel } from '../excel.js';

export function renderInvoices(el, { query }) {
  const saved = JSON.parse(sessionStorage.getItem('inv-filter') || '{}');
  const hasQuery = Object.keys(query).length > 0;
  const f = { q: '', type: '', status: '', party: '', from: '', to: '', ...(hasQuery ? {} : saved), ...query };
  const parties = store.parties();

  el.innerHTML = `
    <div class="page-head">
      <h2>${t('سجل الفواتير')}</h2>
      <div class="row"><button class="btn ghost sm" id="reset">${t('مسح الفلاتر')}</button><button class="btn soft sm desktop-only" id="xls">⬇︎ Excel</button></div>
    </div>
    <div class="card">
      <div class="filters">
        <input type="search" name="q" placeholder="${t('🔍 رقم الفاتورة، الطرف، ملاحظة…')}" value="${esc(f.q)}" class="wide">
        <select name="type"><option value="">${t('كل الأنواع')}</option>${options(TYPE_KEYS.map((t) => [t, TYPES[t].label]), f.type)}</select>
        <select name="status"><option value="">${t('كل الحالات')}</option>${options([['due', t('عليها متبقٍ (غير مسدّدة + جزئية)')], ...Object.entries(STATUS).map(([k, v]) => [k, v.label])], f.status)}</select>
        <select name="party"><option value="">${t('كل الأطراف')}</option>
          ${['customer', 'supplier'].map((k) => `<optgroup label="${PARTY_KINDS[k].plural}">${options(parties.filter((p) => p.kind === k).map((p) => [p.id, partyLabel(p)]), f.party)}</optgroup>`).join('')}
        </select>
        <input type="date" name="from" value="${esc(f.from)}" title="${t('من تاريخ')}">
        <input type="date" name="to" value="${esc(f.to)}" title="${t('إلى تاريخ')}">
      </div>
    </div>
    <div id="sum"></div>
    <div id="list" class="inv-list"></div>`;

  const read = () => {
    $$('.filters [name]', el).forEach((i) => (f[i.name] = i.value.trim()));
    sessionStorage.setItem('inv-filter', JSON.stringify(f));
  };

  const filtered = () => store.invoices()
    .filter((inv) =>
      (!f.type || inv.type === f.type) &&
      (!f.status || inv.status === f.status || (f.status === 'due' && (inv.status === 'unpaid' || inv.status === 'partial'))) &&
      (!f.party || inv.partyId === f.party) &&
      (!f.from || inv.date >= f.from) &&
      (!f.to || inv.date <= f.to) &&
      (!f.q || `${inv.number} ${inv.partyName} ${inv.notes} ${inv.partyVat}`.toLowerCase().includes(f.q.toLowerCase())))
    .sort((a, b) => (b.date + b.createdAt).localeCompare(a.date + a.createdAt));

  let limit = 60;
  const draw = () => {
    const list = filtered();
    const tot = list.reduce((a, i) => ({ total: a.total + i.total, paid: a.paid + i.paid, balance: a.balance + i.balance, vat: a.vat + i.vat }), { total: 0, paid: 0, balance: 0, vat: 0 });
    $('#sum', el).innerHTML = `<div class="sumbar">
      <span>${t('العدد')}: <b>${list.length}</b></span>
      <span>${t('الإجمالي')}: <b class="money">${money(tot.total)}</b></span>
      <span>${t('الضريبة')}: <b class="money">${money(tot.vat)}</b></span>
      <span>${t('المدفوع')}: <b class="money">${money(tot.paid)}</b></span>
      <span>${t('المتبقي')}: <b class="money">${money(tot.balance)}</b></span>
      ${f.type ? '' : t('<span class="muted">(مجموع أنواع مختلفة)</span>')}
    </div>`;
    $('#list', el).innerHTML = list.length
      ? list.slice(0, limit).map(invoiceCard).join('') + (list.length > limit ? t('<button class="btn ghost block" id="more">عرض المزيد</button>') : '')
      : t('<div class="card empty">لا توجد فواتير مطابقة.</div>');
    $('#more', el)?.addEventListener('click', () => { limit += 100; draw(); });
  };

  $('.filters', el).addEventListener('input', debounce(() => { read(); draw(); }, 200));
  $('.filters', el).addEventListener('change', () => { read(); draw(); });
  $('#reset', el).onclick = () => { sessionStorage.removeItem('inv-filter'); location.hash = '#/invoices?'; };
  $('#xls', el).onclick = () => {
    const list = filtered();
    const rows = [[t('الرقم'), t('النوع'), t('التاريخ'), t('الطرف'), t('الرقم الضريبي'), t('المجموع'), t('الخصم'), t('قبل الضريبة'), t('الضريبة'), t('الإجمالي'), t('المدفوع'), t('المتبقي'), t('الحالة'), t('ملاحظات')]];
    list.forEach((i) => rows.push([i.number, TYPES[i.type].label, i.date, i.partyName, i.partyVat, i.gross, i.discount, i.net, i.vat, i.total, i.paid, i.balance, STATUS[i.status]?.label || '', i.notes]));
    const lines = [[t('رقم الفاتورة'), t('النوع'), t('التاريخ'), t('الطرف'), t('الصنف'), t('الحجم'), t('الوحدة'), t('الكمية'), t('السعر'), t('المبلغ'), t('الخصم'), t('الضريبة'), t('الإجمالي')]];
    list.forEach((i) => i.lines.forEach((l) => lines.push([i.number, TYPES[i.type].label, i.date, i.partyName, l.name, l.size, l.unit, l.qty, l.price, l.gross, l.discount, l.vat, l.total])));
    exportExcel(`${t('سجل-الفواتير')}-${new Date().toISOString().slice(0, 10)}`, [
      { name: t('الفواتير'), rows },
      { name: t('تفاصيل الأصناف'), rows: lines, cols: { 7: 'int' } },
    ]);
  };
  draw();
}
