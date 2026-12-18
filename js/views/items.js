// قائمة الأصناف
import { t, isEn } from '../i18n.js';
import * as store from '../store.js';
import { TAX_STATUS, UNITS, sizeRank, unitLabel, sizeLabel, itemLabel } from '../schema.js';
import { $, $$, esc, money, num, r3, openModal, closeModal, toast, options, confirmBox } from '../util.js';
import { exportExcel } from '../excel.js';

function itemModal(item) {
  const it = item || { name: '', size: '', unit: 'كرتون', sellPrice: 0, buyPrice: 0, taxStatus: 'standard', openingQty: 0, active: true };
  const sizes = [...new Set(store.items().map((i) => i.size))].sort((a, b) => sizeRank(a) - sizeRank(b));
  const m = openModal(item ? t('تعديل صنف') : t('صنف جديد'), `
    <form class="grid" id="item-form">
      <div class="grid two">
        <label class="field">${t('اسم الصنف *')} <input name="name" value="${esc(it.name)}" required></label>
        <label class="field">${t('الاسم بالإنجليزية')} <input name="nameEn" value="${esc(it.nameEn || '')}" dir="ltr" placeholder="Cola"></label>
      </div>
      <div class="grid two">
        <label class="field">${t('حجم العبوة *')} <input name="size" list="sizes" value="${esc(it.size)}" placeholder="${t('مثال: 250 مل')}" required>
          <datalist id="sizes">${sizes.map((s) => `<option value="${esc(s)}">`).join('')}</datalist></label>
        <label class="field">${t('الوحدة')} <select name="unit">${options([...new Set([...UNITS, it.unit])].map((u) => [u, unitLabel(u)]), it.unit)}</select></label>
      </div>
      <div class="grid two">
        <label class="field">${t('سعر البيع')} <input name="sellPrice" inputmode="decimal" class="num-in" value="${num(it.sellPrice).toFixed(3)}"></label>
        <label class="field">${t('سعر الشراء')} <input name="buyPrice" inputmode="decimal" class="num-in" value="${num(it.buyPrice).toFixed(3)}"></label>
      </div>
      <div class="grid two">
        <label class="field">${t('الحالة الضريبية')} <select name="taxStatus">${options(Object.entries(TAX_STATUS), it.taxStatus)}</select></label>
        <label class="field">${t('الرصيد الافتتاحي')} <input name="openingQty" inputmode="decimal" class="num-in" value="${num(it.openingQty)}"></label>
      </div>
      <label class="check"><input type="checkbox" name="active" ${it.active ? 'checked' : ''}> ${t('صنف نشط (يظهر في الفواتير)')}</label>
      <div class="actions"><button class="btn">${t('حفظ')}</button><button type="button" class="btn ghost" data-close>${t('إلغاء')}</button></div>
    </form>`);
  $('[data-close]', m).onclick = closeModal;
  $('#item-form', m).onsubmit = (e) => {
    e.preventDefault();
    const f = e.target;
    store.saveItem({
      ...it, name: f.name.value.trim(), nameEn: f.nameEn.value.trim(), size: f.size.value.trim(), unit: f.unit.value,
      sellPrice: r3(num(f.sellPrice.value)), buyPrice: r3(num(f.buyPrice.value)), taxStatus: f.taxStatus.value,
      openingQty: num(f.openingQty.value), active: f.active.checked,
    });
    closeModal();
    toast(t('تم حفظ الصنف'));
  };
}

export function renderItems(el) {
  const list = store.items();
  const sizes = [...new Set(list.map((i) => i.size))].sort((a, b) => sizeRank(a) - sizeRank(b));
  el.innerHTML = `
    <div class="page-head">
      <h2>${t('الأصناف')}</h2>
      <div class="row">
        <button class="btn ghost sm" id="xls">⬇︎ Excel</button>
        <button class="btn sm" id="add">${t('＋ صنف')}</button>
      </div>
    </div>
    <p class="muted small">${t('الأسعار تُقترح تلقائيًا في الفواتير ويمكن تعديلها داخل كل فاتورة. فاتورة الشراء تستخدم سعر الشراء.')}</p>
    ${sizes.map((s) => `
      <div class="card" style="padding:.4rem 1rem .8rem">
        <h3 style="margin:.5rem 0">${t('عبوة')} ${esc(s)} <button class="btn ghost sm" data-bulk="${esc(s)}">${t('تعديل الأسعار')}</button></h3>
        <div class="table-wrap"><table class="tbl">
          <thead><tr><th>${t('الصنف')}</th><th>${t('الوحدة')}</th><th class="n">${t('سعر البيع')}</th><th class="n">${t('سعر الشراء')}</th><th>${t('الضريبة')}</th><th></th></tr></thead>
          <tbody>${list.filter((i) => i.size === s).map((i) => `
            <tr class="${i.active ? '' : 'muted'}">
              <td><b>${esc(itemLabel(i))}</b>${(isEn() ? i.name : i.nameEn) && itemLabel(i) !== (isEn() ? i.name : i.nameEn) ? ` <span class="muted small" dir="${isEn() ? 'rtl' : 'ltr'}">${esc(isEn() ? i.name : i.nameEn)}</span>` : ''}${i.active ? '' : t(' <span class="badge s-converted">موقوف</span>')}</td>
              <td>${esc(i.unit)}</td>
              <td class="n">${money(i.sellPrice)}</td>
              <td class="n">${i.buyPrice ? money(i.buyPrice) : '<span class="neg">—</span>'}</td>
              <td><span class="tax-tag">${TAX_STATUS[i.taxStatus] || ''}</span></td>
              <td class="nowrap"><button class="icon-btn" data-edit="${i.id}">✎</button><button class="icon-btn" data-del="${i.id}">🗑</button></td>
            </tr>`).join('')}</tbody>
        </table></div>
      </div>`).join('') || t('<div class="card empty">لا توجد أصناف.</div>')}
    <button class="btn ghost sm" id="defaults">${t('استعادة الأصناف الافتراضية الناقصة')}</button>`;

  $('#add', el).onclick = () => itemModal(null);
  $$('[data-edit]', el).forEach((b) => (b.onclick = () => itemModal(store.getItem(b.dataset.edit))));
  $$('[data-del]', el).forEach((b) => (b.onclick = async () => {
    const it = store.getItem(b.dataset.del);
    if (!(await confirmBox(`${t('حذف الصنف')} "${it.name} ${it.size}"${t('؟')}`, t('حذف')))) return;
    const r = store.deleteItem(it.id);
    toast(r === 'deactivated' ? t('الصنف مستخدم في فواتير، تم إيقافه بدل حذفه') : t('تم الحذف'));
  }));
  $$('[data-bulk]', el).forEach((b) => (b.onclick = () => bulkModal(b.dataset.bulk)));
  $('#defaults', el).onclick = () => { store.resetItemsToDefault(); toast(t('تمت إضافة الأصناف الناقصة')); };
  $('#xls', el).onclick = () => exportExcel(t('الأصناف'), [{
    name: t('الأصناف'),
    rows: [[t('الصنف'), 'Item (EN)', t('الحجم'), t('الوحدة'), t('سعر البيع'), t('سعر الشراء'), t('الحالة الضريبية'), t('الرصيد الافتتاحي'), t('نشط')],
      ...list.map((i) => [i.name, i.nameEn || '', i.size, i.unit, i.sellPrice, i.buyPrice, TAX_STATUS[i.taxStatus], i.openingQty, i.active ? t('نعم') : t('لا')])],
    cols: { 7: 'int' },
  }]);
}

/** تعديل أسعار كل أصناف حجم معيّن دفعة واحدة */
function bulkModal(size) {
  const list = store.items().filter((i) => i.size === size);
  const m = openModal(`${t('أسعار عبوة')} ${size}`, `
    <form id="bulk">
      <div class="table-wrap"><table class="tbl">
        <thead><tr><th>${t('الصنف')}</th><th>${t('سعر البيع')}</th><th>${t('سعر الشراء')}</th></tr></thead>
        <tbody>${list.map((i) => `<tr data-id="${i.id}"><td>${esc(i.name)}</td>
          <td><input class="num-in" inputmode="decimal" name="s" value="${num(i.sellPrice).toFixed(3)}"></td>
          <td><input class="num-in" inputmode="decimal" name="b" value="${num(i.buyPrice).toFixed(3)}"></td></tr>`).join('')}</tbody>
      </table></div>
      <div class="actions"><button class="btn">${t('حفظ الأسعار')}</button><button type="button" class="btn ghost" data-close>${t('إلغاء')}</button></div>
    </form>`, { wide: true });
  $('[data-close]', m).onclick = closeModal;
  $('#bulk', m).onsubmit = (e) => {
    e.preventDefault();
    $$('tr[data-id]', m).forEach((tr) => {
      const it = store.getItem(tr.dataset.id);
      const sp = r3(num($('[name=s]', tr).value)), bp = r3(num($('[name=b]', tr).value));
      if (sp !== it.sellPrice || bp !== it.buyPrice) store.saveItem({ ...it, sellPrice: sp, buyPrice: bp });
    });
    closeModal();
    toast(t('تم تحديث الأسعار'));
  };
}
