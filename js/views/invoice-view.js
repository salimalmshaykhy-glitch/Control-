// عرض الفاتورة وطباعتها A4
import * as store from '../store.js';
import { groupBySize } from '../calc.js';
import { TYPES, TAX_STATUS_AR, PAY_METHODS_AR, STATUS, PARTY_KINDS, FLAVOR_EN, UNIT_EN, TAX_STATUS_EN, PAY_METHODS_EN, STATUS_EN, PARTY_EN, sizeEn } from '../schema.js';
import { $, $$, esc, money, qtyFmt, fmtDate, toast, confirmBox, openModal, closeModal } from '../util.js';
import { t, isEn } from '../i18n.js';
import { typeBadge, statusBadge, docHeader, paymentModal } from './shared.js';

function docTitle(inv) {
  const T = TYPES[inv.type];
  if (inv.type === 'sale' && inv.vatEnabled) return ['فاتورة ضريبية', 'Tax Invoice'];
  if (inv.type === 'sale_return' && inv.vatEnabled) return ['إشعار دائن — مرتجع مبيعات', 'Credit Note — Sales Return'];
  if (inv.type === 'purchase_return' && inv.vatEnabled) return ['إشعار مدين — مرتجع مشتريات', 'Debit Note — Purchase Return'];
  return [T.labelAr, T.en];
}

const SIGNS = {
  sale: [['توقيع المستلم', 'Receiver'], ['المحاسب', 'Accountant'], ['الختم والتوقيع', 'Stamp & Signature']],
  quote: [['قبول الزبون', 'Customer Acceptance'], ['المبيعات', 'Sales'], ['الختم والتوقيع', 'Stamp & Signature']],
  purchase: [['المورد', 'Supplier'], ['أمين المخزن', 'Storekeeper'], ['المدير', 'Manager']],
  sale_return: [['الزبون', 'Customer'], ['أمين المخزن', 'Storekeeper'], ['المحاسب', 'Accountant']],
  purchase_return: [['المورد', 'Supplier'], ['أمين المخزن', 'Storekeeper'], ['المحاسب', 'Accountant']],
};

/** اسم الصنف بالإنجليزية: من قائمة الأصناف، ثم القاموس، ثم الاسم العربي */
function itemNameEn(l) {
  const it = store.getItem(l.itemId);
  return (it && it.nameEn) || FLAVOR_EN[l.name] || l.name;
}

/**
 * مستند الفاتورة. lang = 'ar' (عربي مع عناوين إنجليزية صغيرة) أو 'en' (إنجليزي بالكامل، من اليسار لليمين)
 */
export function invoiceDoc(inv, lang = 'ar') {
  const en = lang === 'en';
  const L = (ar, e) => (en ? e : ar);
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
  const size = (x) => (en ? sizeEn(x) : x);
  const unit = (u) => (en ? UNIT_EN[u] || u : u);
  const status = en ? STATUS_EN[inv.status] : STATUS[inv.status].labelAr;
  const partyName = en ? party.nameEn || inv.partyName : inv.partyName;
  const partyAddr = en ? party.addressEn || party.address : party.address;
  let n = 0;
  const sum = (ls, k) => ls.reduce((a, l) => a + (+l[k] || 0), 0);
  // الأعمدة الرقمية: المبلغ، [الخصم]، [الضريبة، الإجمالي]
  const numCells = (o) => `<td class="n">${money(o.gross)}</td>${hasDisc ? `<td class="n">${money(o.discount)}</td>` : ''}${vat ? `<td class="n">${money(o.vat)}</td><td class="n">${money(o.total)}</td>` : ''}`;
  const agg = (ls) => ({ gross: sum(ls, 'gross'), discount: sum(ls, 'discount'), vat: sum(ls, 'vat'), total: sum(ls, 'total') });
  const taxNote = (l) => (vat && l.taxStatus !== 'standard' ? ` <small>(${en ? TAX_STATUS_EN[l.taxStatus] : TAX_STATUS_AR[l.taxStatus]})</small>` : '');

  const body = groups.map((g) => `
    <tr class="grp"><td colspan="${cols}">${L('عبوة', 'Pack size')} ${esc(size(g.size))}</td></tr>
    ${g.lines.map((l) => `<tr>
      <td class="c">${++n}</td>
      <td>${esc(en ? itemNameEn(l) : l.name)} ${esc(size(l.size))}${taxNote(l)}</td>
      <td class="c">${esc(unit(l.unit))}</td>
      <td class="c">${qtyFmt(l.qty)}</td>
      <td class="n">${money(l.price)}</td>
      ${numCells(l)}
    </tr>`).join('')}
    ${groups.length > 1 && g.lines.length > 1 ? `<tr class="sub"><td></td><td colspan="2">${L('مجموع', 'Subtotal')} ${esc(size(g.size))}</td><td class="c">${qtyFmt(g.qty)}</td><td></td>${numCells(agg(g.lines))}</tr>` : ''}
  `).join('');

  const totalQty = groups.reduce((a, g) => a + g.qty, 0);
  const tr = (ar, e, v, cls = '') => `<div class="tr ${cls}"><span>${en ? e : `${ar}<span class="en">${e}</span>`}</span><b class="num">${v}</b></div>`;
  const kv = (ar, e, v, num = false) => `<div class="kv"><b>${L(ar, e)}:</b><span${num ? ' class="num"' : ''}>${v}</span></div>`;
  const priceNote = vat ? (inv.priceMode === 'inclusive' ? L('الأسعار شاملة للضريبة', 'Prices include VAT') : L('الأسعار غير شاملة للضريبة', 'Prices exclude VAT')) : '';

  // الفاتورة الطويلة تمتد على أكثر من صفحة؛ القصيرة تُثبّت على صفحة A4 واحدة
  const rowsCount = inv.lines.length + groups.length * 2 + inv.payments.length + (inv.notes ? 3 : 0);
  return `<div class="doc ${en ? 'doc-en' : ''} ${rowsCount > 26 ? 'long' : ''}" dir="${en ? 'ltr' : 'rtl'}" lang="${lang}">
    ${docHeader(lang)}
    <div class="d-title">
      <div class="t">${en ? tEn : `${tAr}<small>${tEn}</small>`}</div>
      ${inv.type !== 'quote' ? `<div class="stamp ${STATUS[inv.status].cls}">${status}</div>` : ''}
      <div style="font-size:10pt">${priceNote}</div>
    </div>
    <div class="d-info">
      <div class="box">
        ${kv(PARTY_KINDS[T.party].labelAr, PARTY_EN[T.party], esc(partyName))}
        ${inv.partyVat || party.vatNo ? kv('الرقم الضريبي', 'VATIN', esc(inv.partyVat || party.vatNo), true) : ''}
        ${party.crNo ? kv('السجل التجاري', 'C.R. No', esc(party.crNo), true) : ''}
        ${party.phone ? kv('الهاتف', 'Tel', esc(party.phone), true) : ''}
        ${partyAddr ? kv('العنوان', 'Address', esc(partyAddr)) : ''}
      </div>
      <div class="box">
        ${kv('الرقم', 'No.', `<b>${esc(inv.number)}</b>`, true)}
        ${kv('التاريخ', 'Date', fmtDate(inv.date), true)}
        ${src ? kv('مرجع عرض السعر', 'Quotation Ref.', esc(src.number), true) : ''}
        ${inv.type !== 'quote' ? kv('حالة الدفع', 'Payment Status', status) : ''}
        ${s.vatNo && vat ? kv('رقمنا الضريبي', 'Our VATIN', esc(s.vatNo), true) : ''}
      </div>
    </div>

    <table class="d-tbl">
      <thead><tr>
        <th style="width:8mm">${L('م', '#')}</th><th>${L('الصنف', 'Item')}</th><th style="width:16mm">${L('الوحدة', 'Unit')}</th><th style="width:16mm">${L('الكمية', 'Qty')}</th>
        <th style="width:20mm">${L('السعر', 'Unit Price')}</th><th style="width:24mm">${L('المبلغ', 'Amount')}</th>
        ${hasDisc ? `<th style="width:20mm">${L('الخصم', 'Discount')}</th>` : ''}
        ${vat ? `<th style="width:20mm">${L('الضريبة', 'VAT')}</th><th style="width:24mm">${L('الإجمالي', 'Total')}</th>` : ''}
      </tr></thead>
      <tbody>${body}</tbody>
      <tfoot><tr class="sub"><td></td><td colspan="2">${L('المجموع', 'Total')}</td><td class="c">${qtyFmt(totalQty)}</td><td></td>${numCells(inv)}</tr></tfoot>
    </table>

    <div class="d-bottom">
      <div class="d-notes">
        ${inv.notes ? `<h4>${L('ملاحظات', 'Notes')}</h4><p style="margin:0 0 3mm;white-space:pre-wrap">${esc(inv.notes)}</p>` : ''}
        ${inv.payments.length ? `<h4>${L('الدفعات', 'Payments')}</h4>
          <table class="d-tbl"><thead><tr><th>${L('التاريخ', 'Date')}</th><th>${L('الطريقة', 'Method')}</th><th>${L('المرجع', 'Ref.')}</th><th>${L('المبلغ', 'Amount')}</th></tr></thead>
          <tbody>${inv.payments.map((p) => `<tr><td class="c num">${fmtDate(p.date)}</td><td class="c">${(en ? PAY_METHODS_EN : PAY_METHODS_AR)[p.method] || ''}</td><td class="c num">${esc(p.ref)}</td><td class="n">${money(p.amount)}</td></tr>`).join('')}</tbody></table>` : ''}
        <p class="muted" style="font-size:9pt;margin-top:3mm">${L(`جميع المبالغ بالريال العُماني (${esc(cur)})`, 'All amounts in Omani Rial (OMR)')}</p>
      </div>
      <div class="d-totals">
        ${tr('المجموع', 'Subtotal', money(inv.gross))}
        ${inv.discount ? tr('الخصم', 'Discount', '-' + money(inv.discount)) : ''}
        ${vat ? tr('المجموع قبل الضريبة', 'Taxable Amount', money(inv.net)) : ''}
        ${vat ? tr(`ضريبة القيمة المضافة ${inv.vatRate}%`, en ? `VAT ${inv.vatRate}%` : 'VAT', money(inv.vat)) : ''}
        ${tr(vat ? 'الإجمالي شامل الضريبة' : 'الإجمالي', en ? (vat ? 'Total incl. VAT (OMR)' : 'Total (OMR)') : 'Total', money(inv.total), 'big')}
        ${inv.type !== 'quote' ? tr('المدفوع', 'Paid', money(inv.paid)) + tr('المتبقي', 'Balance Due', money(inv.balance)) : ''}
      </div>
    </div>

    <div class="d-sign">${(SIGNS[inv.type] || SIGNS.sale).map(([a, e]) => (en ? `<div>${e}</div>` : `<div>${a}<small>${e}</small></div>`)).join('')}</div>
    <div class="d-foot">${esc(en ? s.footerNoteEn || '' : s.footerNote || '')}</div>
  </div>`;
}

const LANG_KEY = 'fawater_print_lang';
/** اللغة المعروضة: آخر اختيار على هذا الجهاز، وإلا الإعداد العام */
function currentLang() {
  return localStorage.getItem(LANG_KEY) || (isEn() || store.settings().printLang === 'en' ? 'en' : 'ar');
}

export function renderInvoiceView(el, { args, query }) {
  const inv = store.getInvoice(args[0]);
  if (!inv) { el.innerHTML = `<div class="card empty">${t('الفاتورة غير موجودة.')} <a href="#/invoices">${t('العودة للسجل')}</a></div>`; return; }
  const isQuote = inv.type === 'quote';
  const conv = inv.convertedTo ? store.getInvoice(inv.convertedTo) : null;

  el.innerHTML = `
    <div class="page-head no-print">
      <h2>${typeBadge(inv.type)} <span class="num">${esc(inv.number)}</span> ${statusBadge(inv.status)}</h2>
    </div>
    <div class="doc-actions">
      <div class="seg" id="lang" title="${t('لغة الفاتورة')}">
        <button data-l="ar">العربية</button><button data-l="en">English</button>
      </div>
      <button class="btn" id="print">🖨️ ${t('طباعة / PDF')}</button>
      <a class="btn ghost" href="#/edit/${inv.id}">✎ ${t('تعديل')}</a>
      ${!isQuote && inv.balance > 0.0005 ? `<button class="btn soft" id="pay">＋ ${t('دفعة')}</button>` : ''}
      ${isQuote && !conv ? `<a class="btn soft" href="#/convert/${inv.id}">↺ ${t('تحويل إلى فاتورة بيع')}</a>` : ''}
      ${conv ? `<a class="btn soft" href="#/invoice/${conv.id}">${t('الفاتورة')} ${esc(conv.number)}</a>` : ''}
      <span class="spacer"></span>
      <button class="btn ghost danger" id="del">${t('حذف')}</button>
    </div>
    <div class="doc-scroll" id="doc"></div>`;

  let lang = currentLang();
  const showDoc = () => {
    $('#doc', el).innerHTML = invoiceDoc(inv, lang);
    $$('#lang button', el).forEach((b) => b.classList.toggle('on', b.dataset.l === lang));
    $('#print', el).textContent = lang === 'en' ? `🖨️ ${t('طباعة / PDF')} (English)` : `🖨️ ${t('طباعة / PDF')} (${t('عربي')})`;
  };
  const setLang = (l) => { lang = l; localStorage.setItem(LANG_KEY, l); showDoc(); };
  $$('#lang button', el).forEach((b) => (b.onclick = () => setLang(b.dataset.l)));
  showDoc();

  /** نافذة اختيار لغة الطباعة */
  const askAndPrint = () => {
    const m = openModal(t('لغة الطباعة'), `
      <p class="muted" style="margin-top:0">${t('اختر نسخة الفاتورة التي تريد طباعتها أو حفظها PDF:')}</p>
      <div class="type-grid" style="grid-template-columns:1fr 1fr">
        <button class="type-tile t-sale" data-p="ar" style="font:inherit;cursor:pointer"><b>العربية</b><small>${t('من اليمين لليسار')}</small></button>
        <button class="type-tile t-quote" data-p="en" style="font:inherit;cursor:pointer" dir="ltr"><b>English</b><small>Left to right</small></button>
      </div>`);
    $$('[data-p]', m).forEach((b) => (b.onclick = () => {
      closeModal();
      setLang(b.dataset.p);
      setTimeout(() => window.print(), 150);
    }));
  };
  $('#print', el).onclick = () => window.print();
  $('#pay', el)?.addEventListener('click', () =>
    paymentModal(inv, null, (p) => {
      store.saveInvoice({ ...inv, payments: [...inv.payments, p] });
      toast(t('تم تسجيل الدفعة'));
    }));
  $('#del', el).onclick = async () => {
    if (!(await confirmBox(t('حذف {type} {no} نهائيًا؟', { type: TYPES[inv.type].label, no: inv.number }), t('حذف')))) return;
    store.deleteInvoice(inv.id);
    toast(t('تم الحذف'));
    location.hash = '#/invoices';
  };

  if (query.print) {
    history.replaceState(null, '', `#/invoice/${inv.id}`);
    setTimeout(askAndPrint, 250); // بعد "حفظ وطباعة": اختيار اللغة أولًا
  }
}
