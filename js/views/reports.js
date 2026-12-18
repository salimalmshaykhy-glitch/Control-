// التقارير: كشف الحساب، المخزون، التقرير الضريبي
import { t, lang, isEn } from '../i18n.js';
import * as store from '../store.js';
import { statement, stockReport, taxReport } from '../calc.js';
import { TYPES, PARTY_KINDS, itemLabel, sizeLabel, unitLabel, partyLabel } from '../schema.js';
import { $, esc, money, qtyFmt, fmtDate, today, options } from '../util.js';
import { periodPicker, periodLabel, docHeader } from './shared.js';
import { exportExcel } from '../excel.js';

export function renderReports(el) {
  el.innerHTML = `
    <div class="page-head"><h2>${t('التقارير')}</h2></div>
    <div class="menu-list">
      <a href="#/invoices"><span class="ic">🧾</span><div>${t('سجل الفواتير')}<small>${t('بحث وفلترة حسب النوع والطرف والتاريخ والحالة')}</small></div></a>
      <a href="#/statement"><span class="ic">📒</span><div>${t('كشف حساب')}<small>${t('لكل زبون ولكل مورد مع الرصيد الجاري')}</small></div></a>
      <a href="#/stock"><span class="ic">📦</span><div>${t('رصيد المخزون')}<small>${t('المشتريات − المبيعات ± المرتجعات لكل صنف')}</small></div></a>
      <a href="#/tax"><span class="ic">🧮</span><div>${t('التقرير الضريبي')}<small>${t('ضريبة المخرجات والمدخلات والصافي المستحق')}</small></div></a>
    </div>`;
}

const reportShell = (title, sub, inner) => `<div class="doc-scroll"><div class="doc report ${lang() === 'en' ? 'doc-en' : ''}" dir="${lang() === 'en' ? 'ltr' : 'rtl'}">${docHeader(lang())}<h2>${title}</h2><div class="period-line">${sub}</div>${inner}</div></div>`;

// ---------- كشف الحساب ----------
export function renderStatement(el, { query }) {
  let partyId = query.party || sessionStorage.getItem('stmt-party') || '';
  const parties = store.parties();
  el.innerHTML = `
    <div class="page-head no-print"><h2>${t('كشف حساب')}</h2>
      <div class="row"><button class="btn ghost sm" id="xls">⬇︎ Excel</button><button class="btn sm" id="print">${t('🖨️ طباعة')}</button></div></div>
    <div class="card no-print">
      <label class="field">${t('الزبون / المورد')}
        <select id="party"><option value="">— ${t('اختر')} —</option>
        ${['customer', 'supplier'].map((k) => `<optgroup label="${PARTY_KINDS[k].plural}">${options(parties.filter((p) => p.kind === k).map((p) => [p.id, partyLabel(p)]), partyId)}</optgroup>`).join('')}
        </select></label>
    </div>
    <div id="period"></div>
    <div id="out"></div>`;

  let range = { from: '', to: '' };
  let data = null;
  const draw = () => {
    const p = store.getParty(partyId);
    if (!p) { $('#out', el).innerHTML = t('<div class="card empty">اختر زبونًا أو موردًا لعرض كشف الحساب.</div>'); data = null; return; }
    data = statement(p, store.invoices(), range.from, range.to);
    const isC = p.kind === 'customer';
    const balWord = (b) => (Math.abs(b) < 0.0005 ? t('متوازن') : isC ? (b > 0 ? t('مستحق على الزبون') : t('رصيد دائن للزبون')) : b > 0 ? t('مستحق للمورد') : t('رصيد مدين على المورد'));
    $('#out', el).innerHTML = reportShell(`${t('كشف حساب')} ${PARTY_KINDS[p.kind].label}: ${esc(partyLabel(p))}`,
      `${periodLabel(range)}${p.vatNo ? ` — ${t('الرقم الضريبي')}: ${esc(p.vatNo)}` : ''}`, `
      <table class="d-tbl">
        <thead><tr><th>${t('التاريخ')}</th><th>${t('البيان')}</th><th>${t('المرجع')}</th><th>${t('مدين')}</th><th>${t('دائن')}</th><th>${t('الرصيد')}</th></tr></thead>
        <tbody>
          <tr class="sub"><td></td><td colspan="4">${t('رصيد أول المدة')}</td><td class="n">${money(data.opening)}</td></tr>
          ${data.rows.map((r) => `<tr><td class="c num">${fmtDate(r.date)}</td><td>${esc(r.desc)}</td>
            <td class="c num"><a href="#/invoice/${r.invId}">${esc(r.ref)}</a></td>
            <td class="n">${r.debit ? money(r.debit) : ''}</td><td class="n">${r.credit ? money(r.credit) : ''}</td><td class="n">${money(r.balance)}</td></tr>`).join('')}
        </tbody>
        <tfoot><tr class="sub"><td></td><td colspan="2">${t('المجموع / الرصيد الختامي')}</td><td class="n">${money(data.debit)}</td><td class="n">${money(data.credit)}</td><td class="n">${money(data.closing)}</td></tr></tfoot>
      </table>
      <p style="margin-top:4mm;font-weight:700">${t('الرصيد الختامي')}: <span class="num">${money(Math.abs(data.closing))}</span> ${esc(store.settings().currency)} — ${balWord(data.closing)}</p>
      <div class="d-sign" style="grid-template-columns:1fr 1fr;padding-top:6mm"><div>${t('المحاسب')}</div><div>${t('توقيع')} ${PARTY_KINDS[p.kind].label}</div></div>`);
  };
  $('#party', el).onchange = (e) => { partyId = e.target.value; sessionStorage.setItem('stmt-party', partyId); draw(); };
  periodPicker($('#period', el), 'stmt', (r) => { range = r; draw(); }, { defaultMode: 'year', allowAll: true });
  $('#print', el).onclick = () => window.print();
  $('#xls', el).onclick = () => {
    if (!data) return;
    const p = store.getParty(partyId);
    exportExcel(`${t('كشف-حساب')}-${p.name}`, [{ name: t('كشف حساب'), rows: [
      [t('التاريخ'), t('البيان'), t('المرجع'), t('مدين'), t('دائن'), t('الرصيد')],
      ['', t('رصيد أول المدة'), '', '', '', data.opening],
      ...data.rows.map((r) => [r.date, r.desc, r.ref, r.debit || '', r.credit || '', r.balance]),
      ['', t('المجموع'), '', data.debit, data.credit, data.closing],
    ] }]);
  };
}

// ---------- المخزون ----------
export function renderStock(el) {
  el.innerHTML = `
    <div class="page-head no-print"><h2>${t('رصيد المخزون')}</h2>
      <div class="row"><button class="btn ghost sm" id="xls">⬇︎ Excel</button><button class="btn sm" id="print">${t('🖨️ طباعة')}</button></div></div>
    <div class="card no-print row">
      <label class="field" style="flex:1">${t('حتى تاريخ')} <input type="date" id="to" value="${today()}"></label>
      <label class="check" style="margin-top:1.2rem"><input type="checkbox" id="nz"> ${t('إخفاء الأصناف بدون حركة')}</label>
    </div>
    <div id="out"></div>`;
  let rows = [];
  const draw = () => {
    const to = $('#to', el).value;
    rows = stockReport(store.items(), store.invoices(), to);
    if ($('#nz', el).checked) rows = rows.filter((r) => r.opening || r.purchase || r.sale || r.sale_return || r.purchase_return);
    let lastSize = null;
    const body = rows.map((r) => {
      const head = r.item.size !== lastSize ? `<tr class="grp"><td colspan="8">${t('عبوة')} ${esc(sizeLabel(r.item.size))}</td></tr>` : '';
      lastSize = r.item.size;
      return `${head}<tr><td>${esc(itemLabel(r.item))}</td><td class="c">${esc(unitLabel(r.item.unit))}</td>
        <td class="c">${qtyFmt(r.opening)}</td><td class="c">${qtyFmt(r.purchase)}</td><td class="c">${qtyFmt(r.sale)}</td>
        <td class="c">${qtyFmt(r.sale_return)}</td><td class="c">${qtyFmt(r.purchase_return)}</td>
        <td class="c" style="font-weight:800;${r.balance < 0 ? 'color:#c53030' : ''}">${qtyFmt(r.balance)}</td></tr>`;
    }).join('');
    $('#out', el).innerHTML = reportShell(t('رصيد المخزون'), `${t('حتى')} ${fmtDate(to)} — ${t('الرصيد')} = ${t('الافتتاحي + المشتريات − المبيعات + مرتجع المبيعات − مرتجع المشتريات')}`, `
      <table class="d-tbl"><thead><tr><th>${t('الصنف')}</th><th>${t('الوحدة')}</th><th>${t('افتتاحي')}</th><th>${t('مشتريات')}</th><th>${t('مبيعات')}</th><th>${t('مرتجع مبيعات')}</th><th>${t('مرتجع مشتريات')}</th><th>${t('الرصيد')}</th></tr></thead>
      <tbody>${body || t('<tr><td colspan="8" class="c">لا توجد بيانات</td></tr>')}</tbody></table>`);
  };
  $('#to', el).onchange = draw;
  $('#nz', el).onchange = draw;
  $('#print', el).onclick = () => window.print();
  $('#xls', el).onclick = () => exportExcel(t('رصيد-المخزون'), [{ name: t('المخزون'), cols: { 3: 'int', 4: 'int', 5: 'int', 6: 'int', 7: 'int', 8: 'int' }, rows: [
    [t('الصنف'), t('الحجم'), t('الوحدة'), t('افتتاحي'), t('مشتريات'), t('مبيعات'), t('مرتجع مبيعات'), t('مرتجع مشتريات'), t('الرصيد')],
    ...rows.map((r) => [itemLabel(r.item), sizeLabel(r.item.size), unitLabel(r.item.unit), r.opening, r.purchase, r.sale, r.sale_return, r.purchase_return, r.balance]),
  ] }]);
  draw();
}

// ---------- التقرير الضريبي ----------
export function renderTax(el) {
  el.innerHTML = `
    <div class="page-head no-print"><h2>${t('التقرير الضريبي')}</h2>
      <div class="row"><button class="btn ghost sm" id="xls">⬇︎ Excel</button><button class="btn sm" id="print">${t('🖨️ طباعة')}</button></div></div>
    <div id="period"></div>
    <div id="out"></div>`;
  let rep, range;
  const types = ['sale', 'sale_return', 'purchase', 'purchase_return'];
  const draw = () => {
    rep = taxReport(store.invoices(), range.from, range.to);
    const s = store.settings();
    const row = (t) => {
      const b = rep.by[t];
      return `<tr><td>${TYPES[t].label}</td><td class="c">${b.count}</td><td class="n">${money(b.netStandard)}</td><td class="n">${money(b.netZero)}</td>
        <td class="n">${money(b.netExempt)}</td><td class="n">${money(b.netNoVat)}</td><td class="n"><b>${money(b.vat)}</b></td><td class="n">${money(b.total)}</td></tr>`;
    };
    $('#out', el).innerHTML = reportShell(t('التقرير الضريبي — ضريبة القيمة المضافة'), `${periodLabel(range)}${s.vatNo ? ` — ${t('الرقم الضريبي')}: ${esc(s.vatNo)}` : ''}`, `
      <table class="d-tbl">
        <thead><tr><th>${t('النوع')}</th><th>${t('العدد')}</th><th>${t('خاضع للضريبة')}</th><th>${t('نسبة صفرية')}</th><th>${t('معفى')}</th><th>${t('بدون ضريبة')}</th><th>${t('الضريبة')}</th><th>${t('الإجمالي')}</th></tr></thead>
        <tbody>${types.map(row).join('')}</tbody>
      </table>
      <div class="d-totals" style="max-width:110mm;margin:6mm 0 0 auto">
        <div class="tr"><span>${t('ضريبة المخرجات (المبيعات − مرتجعها)')}${isEn() ? "" : `<span class="en">Output VAT</span>`}</span><b class="num">${money(rep.output)}</b></div>
        <div class="tr"><span>${t('ضريبة المدخلات (المشتريات − مرتجعها)')}${isEn() ? "" : `<span class="en">Input VAT</span>`}</span><b class="num">${money(rep.input)}</b></div>
        <div class="tr big"><span>${rep.net >= 0 ? t('صافي الضريبة المستحقة') : t('رصيد ضريبي قابل للاسترداد')}${isEn() ? "" : `<span class="en">Net VAT</span>`}</span><b class="num">${money(Math.abs(rep.net))}</b></div>
      </div>
      <p class="muted" style="font-size:9pt;margin-top:5mm">"${t('بدون ضريبة')}" = ${t('فواتير أُلغي فيها تطبيق الضريبة يدويًا. المبالغ الخاضعة/الصفرية/المعفاة صافية بعد الخصم وقبل الضريبة.')}</p>`);
  };
  periodPicker($('#period', el), 'tax', (r) => { range = r; draw(); }, { defaultMode: 'month' });
  $('#print', el).onclick = () => window.print();
  $('#xls', el).onclick = () => exportExcel(t('التقرير-الضريبي'), [{ name: t('التقرير الضريبي'), rows: [
    [t('النوع'), t('العدد'), t('خاضع للضريبة'), t('نسبة صفرية'), t('معفى'), t('بدون ضريبة'), t('الضريبة'), t('الإجمالي')],
    ...types.map((t) => { const b = rep.by[t]; return [TYPES[t].label, b.count, b.netStandard, b.netZero, b.netExempt, b.netNoVat, b.vat, b.total]; }),
    [], ...[[t('ضريبة المخرجات'), rep.output], [t('ضريبة المدخلات'), rep.input], [t('الصافي المستحق'), rep.net]].map(([l, v]) => [l, '', '', '', '', '', v]),
    [], [t('الفترة: ') + periodLabel(range)],
  ], cols: { 1: 'int' } }]);
}
