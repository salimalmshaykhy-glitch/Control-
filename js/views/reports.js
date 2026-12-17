// التقارير: كشف الحساب، المخزون، التقرير الضريبي
import * as store from '../store.js';
import { statement, stockReport, taxReport } from '../calc.js';
import { TYPES, PARTY_KINDS } from '../schema.js';
import { $, esc, money, qtyFmt, fmtDate, today, options } from '../util.js';
import { periodPicker, periodLabel, docHeader } from './shared.js';
import { exportExcel } from '../excel.js';

export function renderReports(el) {
  el.innerHTML = `
    <div class="page-head"><h2>التقارير</h2></div>
    <div class="menu-list">
      <a href="#/invoices"><span class="ic">🧾</span><div>سجل الفواتير<small>بحث وفلترة حسب النوع والطرف والتاريخ والحالة</small></div></a>
      <a href="#/statement"><span class="ic">📒</span><div>كشف حساب<small>لكل زبون ولكل مورد مع الرصيد الجاري</small></div></a>
      <a href="#/stock"><span class="ic">📦</span><div>رصيد المخزون<small>المشتريات − المبيعات ± المرتجعات لكل صنف</small></div></a>
      <a href="#/tax"><span class="ic">🧮</span><div>التقرير الضريبي<small>ضريبة المخرجات والمدخلات والصافي المستحق</small></div></a>
    </div>`;
}

const reportShell = (title, sub, inner) => `<div class="doc-scroll"><div class="doc report">${docHeader()}<h2>${title}</h2><div class="period-line">${sub}</div>${inner}</div></div>`;

// ---------- كشف الحساب ----------
export function renderStatement(el, { query }) {
  let partyId = query.party || sessionStorage.getItem('stmt-party') || '';
  const parties = store.parties();
  el.innerHTML = `
    <div class="page-head no-print"><h2>كشف حساب</h2>
      <div class="row"><button class="btn ghost sm" id="xls">⬇︎ Excel</button><button class="btn sm" id="print">🖨️ طباعة</button></div></div>
    <div class="card no-print">
      <label class="field">الزبون / المورد
        <select id="party"><option value="">— اختر —</option>
        ${['customer', 'supplier'].map((k) => `<optgroup label="${PARTY_KINDS[k].plural}">${options(parties.filter((p) => p.kind === k).map((p) => [p.id, p.name]), partyId)}</optgroup>`).join('')}
        </select></label>
    </div>
    <div id="period"></div>
    <div id="out"></div>`;

  let range = { from: '', to: '' };
  let data = null;
  const draw = () => {
    const p = store.getParty(partyId);
    if (!p) { $('#out', el).innerHTML = '<div class="card empty">اختر زبونًا أو موردًا لعرض كشف الحساب.</div>'; data = null; return; }
    data = statement(p, store.invoices(), range.from, range.to);
    const isC = p.kind === 'customer';
    const balWord = (b) => (Math.abs(b) < 0.0005 ? 'متوازن' : isC ? (b > 0 ? 'مستحق على الزبون' : 'رصيد دائن للزبون') : b > 0 ? 'مستحق للمورد' : 'رصيد مدين على المورد');
    $('#out', el).innerHTML = reportShell(`كشف حساب ${PARTY_KINDS[p.kind].label}: ${esc(p.name)}`,
      `${periodLabel(range)}${p.vatNo ? ` — الرقم الضريبي: ${esc(p.vatNo)}` : ''}`, `
      <table class="d-tbl">
        <thead><tr><th>التاريخ</th><th>البيان</th><th>المرجع</th><th>مدين</th><th>دائن</th><th>الرصيد</th></tr></thead>
        <tbody>
          <tr class="sub"><td></td><td colspan="4">رصيد أول المدة</td><td class="n">${money(data.opening)}</td></tr>
          ${data.rows.map((r) => `<tr><td class="c num">${fmtDate(r.date)}</td><td>${esc(r.desc)}</td>
            <td class="c num"><a href="#/invoice/${r.invId}">${esc(r.ref)}</a></td>
            <td class="n">${r.debit ? money(r.debit) : ''}</td><td class="n">${r.credit ? money(r.credit) : ''}</td><td class="n">${money(r.balance)}</td></tr>`).join('')}
        </tbody>
        <tfoot><tr class="sub"><td></td><td colspan="2">المجموع / الرصيد الختامي</td><td class="n">${money(data.debit)}</td><td class="n">${money(data.credit)}</td><td class="n">${money(data.closing)}</td></tr></tfoot>
      </table>
      <p style="margin-top:4mm;font-weight:700">الرصيد الختامي: <span class="num">${money(Math.abs(data.closing))}</span> ${esc(store.settings().currency)} — ${balWord(data.closing)}</p>
      <div class="d-sign" style="grid-template-columns:1fr 1fr;padding-top:6mm"><div>المحاسب</div><div>توقيع ${PARTY_KINDS[p.kind].label}</div></div>`);
  };
  $('#party', el).onchange = (e) => { partyId = e.target.value; sessionStorage.setItem('stmt-party', partyId); draw(); };
  periodPicker($('#period', el), 'stmt', (r) => { range = r; draw(); }, { defaultMode: 'year', allowAll: true });
  $('#print', el).onclick = () => window.print();
  $('#xls', el).onclick = () => {
    if (!data) return;
    const p = store.getParty(partyId);
    exportExcel(`كشف-حساب-${p.name}`, [{ name: 'كشف حساب', rows: [
      ['التاريخ', 'البيان', 'المرجع', 'مدين', 'دائن', 'الرصيد'],
      ['', 'رصيد أول المدة', '', '', '', data.opening],
      ...data.rows.map((r) => [r.date, r.desc, r.ref, r.debit || '', r.credit || '', r.balance]),
      ['', 'المجموع', '', data.debit, data.credit, data.closing],
    ] }]);
  };
}

// ---------- المخزون ----------
export function renderStock(el) {
  el.innerHTML = `
    <div class="page-head no-print"><h2>رصيد المخزون</h2>
      <div class="row"><button class="btn ghost sm" id="xls">⬇︎ Excel</button><button class="btn sm" id="print">🖨️ طباعة</button></div></div>
    <div class="card no-print row">
      <label class="field" style="flex:1">حتى تاريخ <input type="date" id="to" value="${today()}"></label>
      <label class="check" style="margin-top:1.2rem"><input type="checkbox" id="nz"> إخفاء الأصناف بدون حركة</label>
    </div>
    <div id="out"></div>`;
  let rows = [];
  const draw = () => {
    const to = $('#to', el).value;
    rows = stockReport(store.items(), store.invoices(), to);
    if ($('#nz', el).checked) rows = rows.filter((r) => r.opening || r.purchase || r.sale || r.sale_return || r.purchase_return);
    let lastSize = null;
    const body = rows.map((r) => {
      const head = r.item.size !== lastSize ? `<tr class="grp"><td colspan="8">عبوة ${esc(r.item.size)}</td></tr>` : '';
      lastSize = r.item.size;
      return `${head}<tr><td>${esc(r.item.name)}</td><td class="c">${esc(r.item.unit)}</td>
        <td class="c">${qtyFmt(r.opening)}</td><td class="c">${qtyFmt(r.purchase)}</td><td class="c">${qtyFmt(r.sale)}</td>
        <td class="c">${qtyFmt(r.sale_return)}</td><td class="c">${qtyFmt(r.purchase_return)}</td>
        <td class="c" style="font-weight:800;${r.balance < 0 ? 'color:#c53030' : ''}">${qtyFmt(r.balance)}</td></tr>`;
    }).join('');
    $('#out', el).innerHTML = reportShell('رصيد المخزون', `حتى ${fmtDate(to)} — الرصيد = الافتتاحي + المشتريات − المبيعات + مرتجع المبيعات − مرتجع المشتريات`, `
      <table class="d-tbl"><thead><tr><th>الصنف</th><th>الوحدة</th><th>افتتاحي</th><th>مشتريات</th><th>مبيعات</th><th>مرتجع مبيعات</th><th>مرتجع مشتريات</th><th>الرصيد</th></tr></thead>
      <tbody>${body || '<tr><td colspan="8" class="c">لا توجد بيانات</td></tr>'}</tbody></table>`);
  };
  $('#to', el).onchange = draw;
  $('#nz', el).onchange = draw;
  $('#print', el).onclick = () => window.print();
  $('#xls', el).onclick = () => exportExcel('رصيد-المخزون', [{ name: 'المخزون', cols: { 3: 'int', 4: 'int', 5: 'int', 6: 'int', 7: 'int', 8: 'int' }, rows: [
    ['الصنف', 'الحجم', 'الوحدة', 'افتتاحي', 'مشتريات', 'مبيعات', 'مرتجع مبيعات', 'مرتجع مشتريات', 'الرصيد'],
    ...rows.map((r) => [r.item.name, r.item.size, r.item.unit, r.opening, r.purchase, r.sale, r.sale_return, r.purchase_return, r.balance]),
  ] }]);
  draw();
}

// ---------- التقرير الضريبي ----------
export function renderTax(el) {
  el.innerHTML = `
    <div class="page-head no-print"><h2>التقرير الضريبي</h2>
      <div class="row"><button class="btn ghost sm" id="xls">⬇︎ Excel</button><button class="btn sm" id="print">🖨️ طباعة</button></div></div>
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
    $('#out', el).innerHTML = reportShell('التقرير الضريبي — ضريبة القيمة المضافة', `${periodLabel(range)}${s.vatNo ? ` — الرقم الضريبي: ${esc(s.vatNo)}` : ''}`, `
      <table class="d-tbl">
        <thead><tr><th>النوع</th><th>العدد</th><th>خاضع للضريبة</th><th>نسبة صفرية</th><th>معفى</th><th>بدون ضريبة</th><th>الضريبة</th><th>الإجمالي</th></tr></thead>
        <tbody>${types.map(row).join('')}</tbody>
      </table>
      <div class="d-totals" style="max-width:110mm;margin:6mm 0 0 auto">
        <div class="tr"><span>ضريبة المخرجات (المبيعات − مرتجعها)<span class="en">Output VAT</span></span><b class="num">${money(rep.output)}</b></div>
        <div class="tr"><span>ضريبة المدخلات (المشتريات − مرتجعها)<span class="en">Input VAT</span></span><b class="num">${money(rep.input)}</b></div>
        <div class="tr big"><span>${rep.net >= 0 ? 'صافي الضريبة المستحقة' : 'رصيد ضريبي قابل للاسترداد'}<span class="en">Net VAT</span></span><b class="num">${money(Math.abs(rep.net))}</b></div>
      </div>
      <p class="muted" style="font-size:9pt;margin-top:5mm">"بدون ضريبة" = فواتير أُلغي فيها تطبيق الضريبة يدويًا. المبالغ الخاضعة/الصفرية/المعفاة صافية بعد الخصم وقبل الضريبة.</p>`);
  };
  periodPicker($('#period', el), 'tax', (r) => { range = r; draw(); }, { defaultMode: 'month' });
  $('#print', el).onclick = () => window.print();
  $('#xls', el).onclick = () => exportExcel('التقرير-الضريبي', [{ name: 'التقرير الضريبي', rows: [
    ['النوع', 'العدد', 'خاضع للضريبة', 'نسبة صفرية', 'معفى', 'بدون ضريبة', 'الضريبة', 'الإجمالي'],
    ...types.map((t) => { const b = rep.by[t]; return [TYPES[t].label, b.count, b.netStandard, b.netZero, b.netExempt, b.netNoVat, b.vat, b.total]; }),
    [], ...[['ضريبة المخرجات', rep.output], ['ضريبة المدخلات', rep.input], ['الصافي المستحق', rep.net]].map(([l, v]) => [l, '', '', '', '', '', v]),
    [], ['الفترة: ' + periodLabel(range)],
  ], cols: { 1: 'int' } }]);
}
