// عرض الفاتورة وطباعتها A4
import * as store from '../store.js';
import { groupBySize } from '../calc.js';
import { TYPES, TAX_STATUS, PAY_METHODS, STATUS, PARTY_KINDS } from '../schema.js';
import { $, esc, money, qtyFmt, fmtDate, toast, confirmBox } from '../util.js';
import { typeBadge, statusBadge, docHeader, paymentModal } from './shared.js';

function docTitle(inv) {
  const T = TYPES[inv.type];
  if (inv.type === 'sale' && inv.vatEnabled) return ['فاتورة ضريبية', 'Tax Invoice'];
  if (inv.type === 'sale_return' && inv.vatEnabled) return ['إشعار دائن — مرتجع مبيعات', 'Credit Note'];
  if (inv.type === 'purchase_return' && inv.vatEnabled) return ['إشعار مدين — مرتجع مشتريات', 'Debit Note'];
  return [T.label, T.en];
}

const SIGNS = {
  sale: [['توقيع المستلم', 'Receiver'], ['المحاسب', 'Accountant'], ['الختم والتوقيع', 'Stamp & Signature']],
  quote: [['قبول الزبون', 'Customer Acceptance'], ['المبيعات', 'Sales'], ['الختم والتوقيع', 'Stamp & Signature']],
  purchase: [['المورد', 'Supplier'], ['أمين المخزن', 'Storekeeper'], ['المدير', 'Manager']],
  sale_return: [['الزبون', 'Customer'], ['أمين المخزن', 'Storekeeper'], ['المحاسب', 'Accountant']],
  purchase_return: [['المورد', 'Supplier'], ['أمين المخزن', 'Storekeeper'], ['المحاسب', 'Accountant']],
};

export function invoiceDoc(inv) {
  const s = store.settings();
  const T = TYPES[inv.type];
  const party = store.getParty(inv.partyId) || {};
  const [tAr, tEn] = docTitle(inv);
  const vat = !!inv.vatEnabled;
  const cur = s.currency || 'ر.ع.';
  const groups = groupBySize(inv.lines);
  const src = inv.sourceId ? store.getInvoice(inv.sourceId) : null;
  const hasDisc = inv.discount > 0;
  const cols = 6 + (hasDisc ? 1 : 0) + (vat ? 2 : 0);
  let n = 0;
  const sum = (ls, k) => ls.reduce((a, l) => a + (+l[k] || 0), 0);
  // الأعمدة الرقمية: المبلغ، [الخصم]، [الضريبة، الإجمالي]
  const numCells = (o) => `<td class="n">${money(o.gross)}</td>${hasDisc ? `<td class="n">${money(o.discount)}</td>` : ''}${vat ? `<td class="n">${money(o.vat)}</td><td class="n">${money(o.total)}</td>` : ''}`;
  const agg = (ls) => ({ gross: sum(ls, 'gross'), discount: sum(ls, 'discount'), vat: sum(ls, 'vat'), total: sum(ls, 'total') });

  const body = groups.map((g) => `
    <tr class="grp"><td colspan="${cols}">عبوة ${esc(g.size)}</td></tr>
    ${g.lines.map((l) => `<tr>
      <td class="c">${++n}</td>
      <td>${esc(l.name)} ${esc(l.size)}${vat && l.taxStatus !== 'standard' ? ` <small>(${TAX_STATUS[l.taxStatus]})</small>` : ''}</td>
      <td class="c">${esc(l.unit)}</td>
      <td class="c">${qtyFmt(l.qty)}</td>
      <td class="n">${money(l.price)}</td>
      ${numCells(l)}
    </tr>`).join('')}
    ${groups.length > 1 ? `<tr class="sub"><td></td><td colspan="2">مجموع ${esc(g.size)}</td><td class="c">${qtyFmt(g.qty)}</td><td></td>${numCells(agg(g.lines))}</tr>` : ''}
  `).join('');

  const totalQty = groups.reduce((a, g) => a + g.qty, 0);
  const tr = (ar, en, v, cls = '') => `<div class="tr ${cls}"><span>${ar}<span class="en">${en}</span></span><b class="num">${v}</b></div>`;

  // الفاتورة الطويلة تمتد على أكثر من صفحة؛ القصيرة تُثبّت على صفحة A4 واحدة
  const rowsCount = inv.lines.length + groups.length * 2 + inv.payments.length + (inv.notes ? 3 : 0);
  return `<div class="doc ${rowsCount > 26 ? 'long' : ''}">
    ${docHeader()}
    <div class="d-title">
      <div class="t">${tAr}<small>${tEn}</small></div>
      <div style="text-align:left;font-size:10pt">${inv.vatEnabled ? (inv.priceMode === 'inclusive' ? 'الأسعار شاملة للضريبة' : 'الأسعار غير شاملة للضريبة') : ''}</div>
    </div>
    ${inv.type !== 'quote' ? `<div class="stamp ${STATUS[inv.status].cls}">${STATUS[inv.status].label}</div>` : ''}
    <div class="d-info">
      <div class="box">
        <div class="kv"><b>${PARTY_KINDS[T.party].label}:</b><span>${esc(inv.partyName)}</span></div>
        ${inv.partyVat || party.vatNo ? `<div class="kv"><b>الرقم الضريبي:</b><span class="num">${esc(inv.partyVat || party.vatNo)}</span></div>` : ''}
        ${party.crNo ? `<div class="kv"><b>السجل التجاري:</b><span class="num">${esc(party.crNo)}</span></div>` : ''}
        ${party.phone ? `<div class="kv"><b>الهاتف:</b><span class="num">${esc(party.phone)}</span></div>` : ''}
        ${party.address ? `<div class="kv"><b>العنوان:</b><span>${esc(party.address)}</span></div>` : ''}
      </div>
      <div class="box">
        <div class="kv"><b>الرقم:</b><span class="num"><b>${esc(inv.number)}</b></span></div>
        <div class="kv"><b>التاريخ:</b><span class="num">${fmtDate(inv.date)}</span></div>
        ${src ? `<div class="kv"><b>مرجع عرض السعر:</b><span class="num">${esc(src.number)}</span></div>` : ''}
        ${inv.type !== 'quote' ? `<div class="kv"><b>حالة الدفع:</b><span>${STATUS[inv.status].label}</span></div>` : ''}
        ${s.vatNo && vat ? `<div class="kv"><b>رقمنا الضريبي:</b><span class="num">${esc(s.vatNo)}</span></div>` : ''}
      </div>
    </div>

    <table class="d-tbl">
      <thead><tr>
        <th style="width:8mm">م</th><th>الصنف</th><th style="width:16mm">الوحدة</th><th style="width:16mm">الكمية</th>
        <th style="width:20mm">السعر</th><th style="width:24mm">المبلغ</th>
        ${hasDisc ? '<th style="width:20mm">الخصم</th>' : ''}
        ${vat ? `<th style="width:20mm">الضريبة</th><th style="width:24mm">الإجمالي</th>` : ''}
      </tr></thead>
      <tbody>${body}</tbody>
      <tfoot><tr class="sub"><td></td><td colspan="2">المجموع</td><td class="c">${qtyFmt(totalQty)}</td><td></td>${numCells(inv)}</tr></tfoot>
    </table>

    <div class="d-bottom">
      <div class="d-notes">
        ${inv.notes ? `<h4>ملاحظات</h4><p style="margin:0 0 3mm;white-space:pre-wrap">${esc(inv.notes)}</p>` : ''}
        ${inv.payments.length ? `<h4>الدفعات</h4>
          <table class="d-tbl"><thead><tr><th>التاريخ</th><th>الطريقة</th><th>المرجع</th><th>المبلغ</th></tr></thead>
          <tbody>${inv.payments.map((p) => `<tr><td class="c num">${fmtDate(p.date)}</td><td class="c">${PAY_METHODS[p.method] || ''}</td><td class="c num">${esc(p.ref)}</td><td class="n">${money(p.amount)}</td></tr>`).join('')}</tbody></table>` : ''}
        <p class="muted" style="font-size:9pt;margin-top:3mm">جميع المبالغ بالريال العُماني (${esc(cur)})</p>
      </div>
      <div class="d-totals">
        ${tr('المجموع', 'Subtotal', money(inv.gross))}
        ${inv.discount ? tr('الخصم', 'Discount', '-' + money(inv.discount)) : ''}
        ${vat ? tr('المجموع قبل الضريبة', 'Taxable Amount', money(inv.net)) : ''}
        ${vat ? tr(`ضريبة القيمة المضافة ${inv.vatRate}%`, 'VAT', money(inv.vat)) : ''}
        ${tr(vat ? 'الإجمالي شامل الضريبة' : 'الإجمالي', 'Total', money(inv.total), 'big')}
        ${inv.type !== 'quote' ? tr('المدفوع', 'Paid', money(inv.paid)) + tr('المتبقي', 'Balance', money(inv.balance)) : ''}
      </div>
    </div>

    <div class="d-sign">${(SIGNS[inv.type] || SIGNS.sale).map(([a, e]) => `<div>${a}<small>${e}</small></div>`).join('')}</div>
    <div class="d-foot">${esc(s.footerNote || '')}</div>
  </div>`;
}

export function renderInvoiceView(el, { args, query }) {
  const inv = store.getInvoice(args[0]);
  if (!inv) { el.innerHTML = '<div class="card empty">الفاتورة غير موجودة. <a href="#/invoices">العودة للسجل</a></div>'; return; }
  const isQuote = inv.type === 'quote';
  const conv = inv.convertedTo ? store.getInvoice(inv.convertedTo) : null;

  el.innerHTML = `
    <div class="page-head no-print">
      <h2>${typeBadge(inv.type)} <span class="num">${esc(inv.number)}</span> ${statusBadge(inv.status)}</h2>
    </div>
    <div class="doc-actions">
      <button class="btn" id="print">🖨️ طباعة / PDF</button>
      <a class="btn ghost" href="#/edit/${inv.id}">✎ تعديل</a>
      ${!isQuote && inv.balance > 0.0005 ? '<button class="btn soft" id="pay">＋ دفعة</button>' : ''}
      ${isQuote && !conv ? `<a class="btn soft" href="#/convert/${inv.id}">↺ تحويل إلى فاتورة بيع</a>` : ''}
      ${conv ? `<a class="btn soft" href="#/invoice/${conv.id}">الفاتورة ${esc(conv.number)}</a>` : ''}
      <span class="spacer"></span>
      <button class="btn ghost danger" id="del">حذف</button>
    </div>
    <div class="doc-scroll">${invoiceDoc(inv)}</div>`;

  $('#print', el).onclick = () => window.print();
  $('#pay', el)?.addEventListener('click', () =>
    paymentModal(inv, null, (p) => {
      store.saveInvoice({ ...inv, payments: [...inv.payments, p] });
      toast('تم تسجيل الدفعة');
    }));
  $('#del', el).onclick = async () => {
    if (!(await confirmBox(`حذف ${TYPES[inv.type].label} ${inv.number} نهائيًا؟`, 'حذف'))) return;
    store.deleteInvoice(inv.id);
    toast('تم الحذف');
    location.hash = '#/invoices';
  };

  if (query.print) {
    history.replaceState(null, '', `#/invoice/${inv.id}`);
    setTimeout(() => window.print(), 350);
  }
}
