// نموذج إنشاء/تعديل فاتورة
import * as store from '../store.js';
import { computeInvoice, stockReport } from '../calc.js';
import { TYPES, TAX_STATUS, PRICE_MODES, PAY_METHODS, PARTY_KINDS, sizeRank } from '../schema.js';
import { $, $$, esc, money, num, r3, fmtDate, toast, options, confirmBox } from '../util.js';
import { typeBadge, paymentModal } from './shared.js';
import { partyModal } from './parties.js';

export function renderInvoiceForm(el, { name, args }) {
  let draft;
  if (name === 'edit') {
    const inv = store.getInvoice(args[0]);
    if (!inv) { el.innerHTML = '<div class="card empty">الفاتورة غير موجودة</div>'; return; }
    draft = JSON.parse(JSON.stringify(inv));
  } else if (name === 'convert') {
    const q = store.getInvoice(args[0]);
    if (!q || q.type !== 'quote') { el.innerHTML = '<div class="card empty">عرض السعر غير موجود</div>'; return; }
    if (q.convertedTo) { location.hash = '#/invoice/' + q.convertedTo; return; }
    draft = store.draftFromQuote(q.id);
  } else {
    draft = store.newInvoice(TYPES[args[0]] ? args[0] : 'sale');
  }

  const T = TYPES[draft.type];
  const isQuote = draft.type === 'quote';
  const isBuy = T.party === 'supplier';
  const kind = T.party;

  // صفوف الأصناف: الأصناف النشطة + أي صنف في الفاتورة لم يعد نشطًا
  const lineByItem = new Map(draft.lines.map((l) => [l.itemId, l]));
  const activeItems = store.items(true);
  const rows = activeItems.map((it) => {
    const l = lineByItem.get(it.id);
    return {
      id: l?.id || '', itemId: it.id, name: it.name, size: it.size, unit: l?.unit || it.unit,
      taxStatus: l ? l.taxStatus : it.taxStatus,
      price: l ? l.price : isBuy ? it.buyPrice : it.sellPrice,
      qty: l ? l.qty : '',
    };
  });
  draft.lines.forEach((l) => { if (!activeItems.some((i) => i.id === l.itemId)) rows.push({ ...l }); });

  const stock = new Map(stockReport(store.items(), store.invoices().filter((i) => i.id !== draft.id)).map((r) => [r.item.id, r.balance]));
  const showStock = draft.type === 'sale' || draft.type === 'purchase_return';

  const groups = [...new Set(rows.map((r) => r.size || 'أخرى'))].sort((a, b) => sizeRank(a) - sizeRank(b));
  const title = name === 'edit' ? `تعديل ${draft.number}` : name === 'convert' ? 'تحويل عرض سعر إلى فاتورة بيع' : `${T.label} جديدة`;
  const numberPreview = draft.number || store.nextNumber(draft.type).number + ' (تلقائي)';

  el.innerHTML = `
    <div class="page-head">
      <h2>${typeBadge(draft.type)} ${esc(title)}</h2>
      <a class="btn ghost sm" href="${draft.id ? '#/invoice/' + draft.id : '#/invoices'}">إلغاء</a>
    </div>

    <div class="card">
      <div class="form-head">
        <label class="field">الرقم <input value="${esc(numberPreview)}" disabled class="num-in"></label>
        <label class="field">التاريخ <input type="date" id="f-date" value="${esc(draft.date)}"></label>
        <label class="field wide">${PARTY_KINDS[kind].label}
          <div class="party-row">
            <select id="f-party"></select>
            <button type="button" class="btn soft" id="add-party" title="إضافة ${PARTY_KINDS[kind].label}">＋</button>
          </div>
        </label>
      </div>
      <div class="muted small" id="party-info" style="margin-top:.4rem"></div>
      <details id="tax-box" style="margin-top:.7rem">
        <summary class="small" style="cursor:pointer">⚙️ خيارات الضريبة لهذه الفاتورة: <b id="tax-sum"></b></summary>
        <div class="grid" style="margin-top:.6rem">
          <label class="check"><input type="checkbox" id="f-vat" ${draft.vatEnabled ? 'checked' : ''}> تطبيق ضريبة القيمة المضافة</label>
          <div class="grid two">
            <label class="field">النسبة % <input id="f-rate" inputmode="decimal" class="num-in" value="${num(draft.vatRate)}"></label>
            <label class="field">طريقة التسعير <select id="f-mode">${options(Object.entries(PRICE_MODES).map(([k, v]) => [k, v.replace(/ \(.+\)/, '')]), draft.priceMode)}</select></label>
          </div>
          <p class="muted small" style="margin:0">هذا التغيير يخص هذه الفاتورة فقط ولا يغيّر الإعداد العام.</p>
        </div>
      </details>
    </div>

    <div class="row" style="margin-bottom:.6rem">
      <input type="search" id="f-search" placeholder="🔍 بحث عن صنف…" style="flex:1;min-width:160px">
      <label class="check small"><input type="checkbox" id="f-only"> المختارة فقط</label>
    </div>
    <div class="col-heads"><span>الصنف</span><span class="c">السعر</span><span class="c">الكمية</span><span class="desk-only" style="text-align:left">القيمة</span></div>
    <div id="groups">
      ${groups.map((g) => `
        <details class="size-group" data-g="${esc(g)}" open>
          <summary><span>عبوة ${esc(g)}</span><span class="g-sum"></span></summary>
          ${rows.map((r, i) => (r.size || 'أخرى') !== g ? '' : `
            <div class="item-row" data-i="${i}">
              <div>
                <div class="nm">${esc(r.name)}</div>
                <div class="sub">${esc(r.unit)} ${r.taxStatus !== 'standard' ? `<span class="tax-tag">${TAX_STATUS[r.taxStatus]}</span>` : ''}
                  ${showStock && stock.has(r.itemId) ? `<span class="stk">المتوفر: <span class="num">${stock.get(r.itemId)}</span></span>` : ''}</div>
              </div>
              <input class="price" inputmode="decimal" value="${num(r.price).toFixed(3)}" aria-label="السعر">
              <input class="qty" inputmode="decimal" value="${r.qty === '' ? '' : num(r.qty)}" placeholder="0" aria-label="الكمية">
              <div class="ln-total"><span class="mob-only">القيمة</span><span class="v money"></span></div>
            </div>`).join('')}
        </details>`).join('')}
    </div>

    <div class="card">
      <h3>الخصم والإجمالي</h3>
      <div class="grid two">
        <label class="field">نوع الخصم <select id="f-dtype">${options([['none', 'بدون خصم'], ['percent', 'نسبة %'], ['amount', 'مبلغ']], draft.discountType)}</select></label>
        <label class="field">قيمة الخصم <input id="f-dval" inputmode="decimal" class="num-in" value="${num(draft.discountValue) || ''}" ${draft.discountType === 'none' ? 'disabled' : ''}></label>
      </div>
      <div class="totals" id="totals" style="margin-top:.8rem"></div>
    </div>

    ${isQuote ? '' : `
    <div class="card">
      <h3>الدفعات <button type="button" class="btn soft sm" id="add-pay">＋ دفعة</button></h3>
      <div id="pays"></div>
    </div>`}

    <div class="card">
      <label class="field">ملاحظات <textarea id="f-notes">${esc(draft.notes)}</textarea></label>
    </div>

    <div class="sticky-total">
      <div><div class="st-lbl">الإجمالي</div><div class="st-amt money" id="st-total">0.000</div></div>
      <div class="row">
        <button class="btn ghost sm" id="save-print">حفظ وطباعة</button>
        <button class="btn sm" id="save">حفظ</button>
      </div>
    </div>`;

  // ----- الأطراف -----
  const partySel = $('#f-party', el);
  const fillParties = () => {
    const list = store.parties(kind);
    partySel.innerHTML = `<option value="">— اختر ${PARTY_KINDS[kind].label} —</option>` +
      options(list.map((p) => [p.id, p.name]), draft.partyId);
    showParty();
  };
  const showParty = () => {
    const p = store.getParty(partySel.value);
    $('#party-info', el).innerHTML = p
      ? [p.vatNo && `الرقم الضريبي: <span class="num">${esc(p.vatNo)}</span>`, p.phone && `هاتف: <span class="num">${esc(p.phone)}</span>`, p.address && esc(p.address)].filter(Boolean).join(' · ')
      : '';
  };
  fillParties();
  partySel.onchange = () => { draft.partyId = partySel.value; showParty(); };
  $('#add-party', el).onclick = () =>
    partyModal(kind, null, (p) => { draft.partyId = p.id; fillParties(); });

  // ----- الضريبة -----
  const taxSum = () => {
    $('#tax-sum', el).textContent = draft.vatEnabled
      ? `${num(draft.vatRate)}% — ${draft.priceMode === 'inclusive' ? 'شاملة' : 'غير شاملة'}`
      : 'بدون ضريبة';
  };
  $('#f-vat', el).onchange = (e) => { draft.vatEnabled = e.target.checked; recalc(); };
  $('#f-rate', el).oninput = (e) => { draft.vatRate = num(e.target.value); recalc(); };
  $('#f-mode', el).onchange = (e) => { draft.priceMode = e.target.value; recalc(); };
  $('#f-date', el).onchange = (e) => (draft.date = e.target.value);
  $('#f-notes', el).oninput = (e) => (draft.notes = e.target.value);

  // ----- الأصناف -----
  $('#groups', el).addEventListener('input', (e) => {
    const rowEl = e.target.closest('.item-row');
    if (!rowEl) return;
    const r = rows[+rowEl.dataset.i];
    if (e.target.classList.contains('qty')) r.qty = e.target.value;
    if (e.target.classList.contains('price')) r.price = num(e.target.value);
    recalc();
  });
  $('#groups', el).addEventListener('focusin', (e) => { if (e.target.tagName === 'INPUT') e.target.select(); });
  $('#groups', el).addEventListener('change', (e) => {
    if (e.target.classList.contains('price')) e.target.value = num(e.target.value).toFixed(3);
  });
  const filter = () => {
    const q = $('#f-search', el).value.trim();
    const only = $('#f-only', el).checked;
    $$('.item-row', el).forEach((rowEl) => {
      const r = rows[+rowEl.dataset.i];
      const show = (!q || (r.name + ' ' + r.size).includes(q)) && (!only || num(r.qty) !== 0);
      rowEl.classList.toggle('hidden', !show);
    });
    $$('.size-group', el).forEach((g) => {
      const any = $$('.item-row:not(.hidden)', g).length;
      g.classList.toggle('hidden', !any);
      if (q || only) g.open = true;
    });
  };
  $('#f-search', el).oninput = filter;
  $('#f-only', el).onchange = filter;

  // ----- الخصم -----
  $('#f-dtype', el).onchange = (e) => {
    draft.discountType = e.target.value;
    $('#f-dval', el).disabled = draft.discountType === 'none';
    recalc();
  };
  $('#f-dval', el).oninput = (e) => { draft.discountValue = num(e.target.value); recalc(); };

  // ----- الدفعات -----
  const drawPays = () => {
    const box = $('#pays', el);
    if (!box) return;
    box.innerHTML = draft.payments.length
      ? draft.payments.map((p, i) => `
        <div class="pay-row">
          <div><b class="money">${money(p.amount)}</b> · ${PAY_METHODS[p.method] || ''} ${p.ref ? `· <span class="num">${esc(p.ref)}</span>` : ''}
            <div class="muted small">${fmtDate(p.date)} ${esc(p.notes || '')}</div></div>
          <div class="row"><button type="button" class="icon-btn" data-edit="${i}" title="تعديل">✎</button><button type="button" class="icon-btn" data-del="${i}" title="حذف">🗑</button></div>
        </div>`).join('')
      : '<p class="muted small" style="margin:0">لا توجد دفعات — الفاتورة غير مسدّدة.</p>';
    $$('[data-del]', box).forEach((b) => (b.onclick = () => { draft.payments.splice(+b.dataset.del, 1); recalc(); drawPays(); }));
    $$('[data-edit]', box).forEach((b) => (b.onclick = () => {
      const i = +b.dataset.edit;
      paymentModal(current(), draft.payments[i], (p) => { draft.payments[i] = p; recalc(); drawPays(); });
    }));
  };
  $('#add-pay', el)?.addEventListener('click', () =>
    paymentModal(current(), null, (p) => { draft.payments.push(p); recalc(); drawPays(); }));

  // ----- الحساب -----
  function buildLines() {
    return rows.filter((r) => num(r.qty) !== 0).map((r) => ({
      id: r.id, itemId: r.itemId, name: r.name, size: r.size, unit: r.unit,
      qty: num(r.qty), price: num(r.price), taxStatus: r.taxStatus,
    }));
  }
  function current() {
    return computeInvoice({ ...draft, lines: buildLines(), payments: draft.payments });
  }

  function recalc() {
    const inv = current();
    taxSum();
    // الأسطر والمجاميع الفرعية لكل حجم
    const gsum = {};
    $$('.item-row', el).forEach((rowEl) => {
      const r = rows[+rowEl.dataset.i];
      const q = num(r.qty);
      const g = r3(q * num(r.price));
      rowEl.classList.toggle('has-qty', q !== 0);
      $('.v', rowEl).textContent = q ? money(g) : '';
      const k = r.size || 'أخرى';
      gsum[k] ||= { q: 0, g: 0 };
      gsum[k].q += q;
      gsum[k].g += g;
    });
    $$('.size-group', el).forEach((d) => {
      const s = gsum[d.dataset.g];
      $('.g-sum', d).innerHTML = s && s.q ? `<span class="num">${r3(s.q)}</span> · <span class="money">${money(s.g)}</span>` : '';
    });
    const rate = num(inv.vatRate);
    $('#totals', el).innerHTML = `
      <div class="tr"><span>مجموع الأصناف${inv.vatEnabled && inv.priceMode === 'inclusive' ? ' (شامل الضريبة)' : ''}</span><b class="money">${money(inv.gross)}</b></div>
      ${inv.discount ? `<div class="tr"><span>الخصم</span><b class="money neg">-${money(inv.discount)}</b></div>` : ''}
      ${inv.vatEnabled ? `
        <div class="tr"><span>المجموع قبل الضريبة</span><b class="money">${money(inv.net)}</b></div>
        <div class="tr"><span>ضريبة القيمة المضافة ${rate}%</span><b class="money">${money(inv.vat)}</b></div>` : ''}
      <div class="tr big"><span>الإجمالي</span><span class="money">${money(inv.total)}</span></div>
      ${isQuote ? '' : `
        <div class="tr"><span>المدفوع</span><b class="money">${money(inv.paid)}</b></div>
        <div class="tr"><span>المتبقي</span><b class="money ${inv.balance > 0.0005 ? 'neg' : ''}">${money(inv.balance)}</b></div>`}`;
    $('#st-total', el).textContent = money(inv.total);
  }

  // ----- الحفظ -----
  async function save(andPrint) {
    draft.partyId = partySel.value;
    draft.date = $('#f-date', el).value;
    const inv = current();
    if (!draft.partyId) { toast(`اختر ${PARTY_KINDS[kind].label}`, 'err'); partySel.focus(); return; }
    if (!draft.date) { toast('أدخل التاريخ', 'err'); return; }
    if (!inv.lines.length) { toast('أدخل كمية لصنف واحد على الأقل', 'err'); return; }
    if (inv.paid > inv.total + 0.0005 && !(await confirmBox('مجموع الدفعات أكبر من إجمالي الفاتورة. هل تريد الحفظ؟', 'حفظ'))) return;
    const saved = store.saveInvoice({ ...draft, lines: buildLines() });
    toast(`تم حفظ ${TYPES[saved.type].label} ${saved.number}`);
    location.hash = `#/invoice/${saved.id}${andPrint ? '?print=1' : ''}`;
  }
  $('#save', el).onclick = () => save(false);
  $('#save-print', el).onclick = () => save(true);

  drawPays();
  recalc();
}
