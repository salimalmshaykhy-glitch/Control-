// الزبائن والموردون
import * as store from '../store.js';
import { partyBalance } from '../calc.js';
import { PARTY_KINDS } from '../schema.js';
import { $, $$, esc, money, openModal, closeModal, toast, confirmBox } from '../util.js';

/** نافذة إضافة/تعديل طرف. onSaved(party) */
export function partyModal(kind, party, onSaved) {
  const p = party || { kind, name: '', nameEn: '', vatNo: '', crNo: '', phone: '', address: '', addressEn: '', notes: '' };
  const m = openModal(`${party ? 'تعديل' : 'إضافة'} ${PARTY_KINDS[p.kind].label}`, `
    <form class="grid" id="party-form">
      <label class="field">الاسم * <input name="name" value="${esc(p.name)}" required></label>
      <label class="field">الاسم بالإنجليزية (للفاتورة الإنجليزية) <input name="nameEn" value="${esc(p.nameEn || '')}" dir="ltr"></label>
      <div class="grid two">
        <label class="field">الرقم الضريبي <input name="vatNo" value="${esc(p.vatNo)}" class="num-in"></label>
        <label class="field">السجل التجاري <input name="crNo" value="${esc(p.crNo)}" class="num-in"></label>
      </div>
      <label class="field">الهاتف <input name="phone" value="${esc(p.phone)}" inputmode="tel" class="num-in"></label>
      <div class="grid two">
        <label class="field">العنوان <input name="address" value="${esc(p.address)}"></label>
        <label class="field">العنوان بالإنجليزية <input name="addressEn" value="${esc(p.addressEn || '')}" dir="ltr"></label>
      </div>
      <label class="field">ملاحظات <input name="notes" value="${esc(p.notes)}"></label>
      <div class="actions"><button class="btn">حفظ</button><button type="button" class="btn ghost" data-close>إلغاء</button></div>
    </form>`);
  $('[data-close]', m).onclick = closeModal;
  $('#party-form', m).onsubmit = (e) => {
    e.preventDefault();
    const f = e.target;
    const name = f.name.value.trim();
    if (!name) return;
    const dup = store.parties(p.kind).find((x) => x.name === name && x.id !== p.id);
    if (dup) return toast('يوجد طرف بنفس الاسم', 'err');
    const saved = store.saveParty({
      ...p, name, nameEn: f.nameEn.value.trim(), addressEn: f.addressEn.value.trim(), vatNo: f.vatNo.value.trim(), crNo: f.crNo.value.trim(), phone: f.phone.value.trim(),
      address: f.address.value.trim(), notes: f.notes.value.trim(),
    });
    closeModal();
    toast('تم الحفظ');
    onSaved && onSaved(saved);
  };
}

export function renderParties(el, { query }) {
  const kind = query.kind === 'supplier' ? 'supplier' : 'customer';
  const invs = store.invoices();
  const list = store.parties(kind);
  el.innerHTML = `
    <div class="page-head">
      <h2>الزبائن والموردون</h2>
      <button class="btn sm" id="add">＋ ${PARTY_KINDS[kind].label} جديد</button>
    </div>
    <div class="seg" style="margin-bottom:.8rem">
      <a href="#/parties?kind=customer" class="${kind === 'customer' ? 'on' : ''}">الزبائن</a>
      <a href="#/parties?kind=supplier" class="${kind === 'supplier' ? 'on' : ''}">الموردون</a>
    </div>
    <input type="search" id="q" placeholder="🔍 بحث بالاسم أو الهاتف أو الرقم الضريبي" style="margin-bottom:.6rem">
    <div class="card" style="padding:.3rem 1rem">
      ${list.length ? `<div class="table-wrap"><table class="tbl">
        <thead><tr><th>الاسم</th><th>الهاتف</th><th>الرقم الضريبي</th><th class="n">${kind === 'customer' ? 'الرصيد المستحق عليه' : 'الرصيد المستحق له'}</th><th></th></tr></thead>
        <tbody>${list.map((p) => {
          const b = partyBalance(p.id, invs);
          return `<tr data-id="${p.id}" data-s="${esc(p.name + ' ' + p.phone + ' ' + p.vatNo)}">
            <td><b>${esc(p.name)}</b>${p.address ? `<div class="muted small">${esc(p.address)}</div>` : ''}</td>
            <td class="num">${esc(p.phone)}</td><td class="num">${esc(p.vatNo)}</td>
            <td class="n ${b > 0 ? 'neg' : ''}">${money(b)}</td>
            <td class="nowrap">
              <a class="btn soft sm desktop-only" href="#/statement?party=${p.id}">كشف</a>
              <button class="icon-btn" data-edit="${p.id}" title="تعديل">✎</button>
              <button class="icon-btn" data-del="${p.id}" title="حذف">🗑</button>
            </td></tr>`;
        }).join('')}</tbody></table></div>`
        : `<div class="empty">لا يوجد ${PARTY_KINDS[kind].plural} بعد.</div>`}
    </div>`;

  $('#add', el).onclick = () => partyModal(kind, null);
  $('#q', el).oninput = (e) => {
    const q = e.target.value.trim();
    $$('tbody tr', el).forEach((tr) => tr.classList.toggle('hidden', !!q && !tr.dataset.s.includes(q)));
  };
  $$('[data-edit]', el).forEach((b) => (b.onclick = () => partyModal(kind, store.getParty(b.dataset.edit))));
  $$('[data-del]', el).forEach((b) => (b.onclick = async () => {
    const p = store.getParty(b.dataset.del);
    if (!(await confirmBox(`حذف "${p.name}"؟`, 'حذف'))) return;
    if (store.deleteParty(p.id)) toast('تم الحذف');
    else toast('لا يمكن حذف طرف مرتبط بفواتير', 'err');
  }));
}
