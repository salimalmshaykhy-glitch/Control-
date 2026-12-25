// مكوّنات مشتركة بين الشاشات
import * as store from '../store.js';
import { TYPES, STATUS, PAY_METHODS, partyLabel } from '../schema.js';
import { t, lang, setLang } from '../i18n.js';
import { $, $$, esc, money, fmtDate, today, monthStart, monthEnd, isoDate, num, r3, openModal, closeModal, options, toast } from '../util.js';

export const typeBadge = (type) => `<span class="badge type-badge ${TYPES[type].cls}">${TYPES[type].label}</span>`;
export const statusBadge = (st) => (STATUS[st] ? `<span class="badge ${STATUS[st].cls}">${STATUS[st].label}</span>` : '');

export function invoiceCard(inv) {
  const T = TYPES[inv.type];
  return `<a class="inv-card ${T.cls}" href="#/invoice/${inv.id}">
    <div class="l1"><span class="no">${esc(inv.number)}</span>${typeBadge(inv.type)}${statusBadge(inv.status)}</div>
    <div class="amt money">${money(inv.total)}</div>
    <div class="party">${esc(partyLabel(store.getParty(inv.partyId)) || inv.partyName || '—')}</div>
    <div class="meta money">${inv.type !== 'quote' && inv.balance > 0.0005 ? t('متبقٍ') + ' ' + money(inv.balance) : ''}</div>
    <div class="meta">${fmtDate(inv.date)}</div>
  </a>`;
}

/** رأس المنشأة للمستندات المطبوعة */
export function docHeader(lang = 'ar', compact = false) {
  const s = store.settings();
  const arLines = [
    s.addressAr,
    [s.poBox && `ص.ب: ${s.poBox}`, s.postalCode && `الرمز البريدي: ${s.postalCode}`].filter(Boolean).join(' — '),
    s.phone && `هاتف: <span class="num">${esc(s.phone)}</span>`,
    s.crNo && `السجل التجاري: <span class="num">${esc(s.crNo)}</span>`,
    s.vatNo && `الرقم الضريبي: <span class="num">${esc(s.vatNo)}</span>`,
  ].filter(Boolean);
  const enLines = [
    s.addressEn,
    [s.poBox && `P.O. Box: ${s.poBox}`, s.postalCode && `P.C.: ${s.postalCode}`].filter(Boolean).join(' — '),
    s.phone && `Tel: ${esc(s.phone)}`,
    s.crNo && `C.R. No: ${esc(s.crNo)}`,
    s.vatNo && `VATIN: ${esc(s.vatNo)}`,
  ].filter(Boolean);
  const ar = `<div class="ar" dir="rtl"><h1>${esc(s.nameAr || 'اسم المنشأة')}</h1><div class="lines">${arLines.map((l) => `<div>${l.includes('<span') ? l : esc(l)}</div>`).join('')}</div></div>`;
  const en = `<div class="en" dir="ltr"><h1>${esc(s.nameEn || '')}</h1><div class="lines">${enLines.map((l) => `<div>${esc(l)}</div>`).join('')}</div></div>`;
  const logo = `<div class="d-logo">${s.logo ? `<img src="${s.logo}" alt="">` : ''}</div>`;
  if (compact) {
    // مثل النموذج الورقي: التفاصيل على الجانبين، والاسمان في الوسط بعرض الصفحة
    const arL = `<div class="ar lines" dir="rtl">${arLines.map((l) => `<div>${l.includes('<span') ? l : esc(l)}</div>`).join('')}</div>`;
    const enL = `<div class="en lines" dir="ltr">${enLines.map((l) => `<div>${esc(l)}</div>`).join('')}</div>`;
    const nAr = `<h1 dir="rtl">${esc(s.nameAr || 'اسم المنشأة')}</h1>`;
    const nEn = s.nameEn ? `<h2 dir="ltr">${esc(s.nameEn)}</h2>` : '';
    return `<div class="d-head compact">${lang === 'en' ? enL + logo + arL : arL + logo + enL}</div>
      <div class="d-names">${lang === 'en' ? nEn.replace('h2', 'h1').replace('/h2', '/h1') + nAr.replace('h1', 'h2').replace('/h1', '/h2') : nAr + nEn}</div>`;
  }
  // في الفاتورة الإنجليزية (ltr) يكون العمود الأول على اليسار، فنضع الإنجليزي أولًا
  return `<div class="d-head">${lang === 'en' ? en + logo + ar : ar + logo + en}</div>`;
}

/** نافذة إضافة/تعديل دفعة. onSave(payment) */
export function paymentModal(inv, payment, onSave) {
  const p = payment || { date: today(), method: 'cash', amount: r3(Math.max(0, inv.balance ?? 0)), ref: '', notes: '' };
  const isIn = inv.type === 'sale' || inv.type === 'purchase_return';
  const m = openModal(t(payment ? 'تعديل دفعة' : isIn ? 'تسجيل تحصيل' : 'تسجيل دفعة'), `
    <form class="grid" id="pay-form">
      <div class="grid two">
        <label class="field">${t('المبلغ')} <input name="amount" inputmode="decimal" class="num-in" value="${p.amount ? money(p.amount).replace(/,/g, '') : ''}" required></label>
        <label class="field">${t('التاريخ')} <input type="date" name="date" value="${esc(p.date)}" required></label>
      </div>
      <label class="field">${t('طريقة الدفع')} <select name="method">${options(Object.entries(PAY_METHODS), p.method)}</select></label>
      <label class="field">${t('المرجع (رقم الشيك / التحويل)')} <input name="ref" value="${esc(p.ref)}"></label>
      <label class="field">${t('ملاحظات')} <input name="notes" value="${esc(p.notes)}"></label>
      <p class="muted small">${t('المتبقي على الفاتورة:')} <b class="money">${money(inv.balance)}</b></p>
      <div class="actions"><button class="btn">${t('حفظ الدفعة')}</button><button type="button" class="btn ghost" data-close>${t('إلغاء')}</button></div>
    </form>`);
  $('[data-close]', m).onclick = closeModal;
  $('#pay-form', m).onsubmit = (e) => {
    e.preventDefault();
    const f = e.target;
    const amount = r3(num(f.amount.value));
    if (amount <= 0) return toast(t('أدخل مبلغًا صحيحًا'), 'err');
    closeModal();
    onSave({ ...p, date: f.date.value || today(), method: f.method.value, amount, ref: f.ref.value.trim(), notes: f.notes.value.trim() });
  };
}

/** أداة اختيار الفترة. onChange({from,to}) */
export function periodPicker(el, key, onChange, { defaultMode = 'month', allowAll = false } = {}) {
  const saved = JSON.parse(sessionStorage.getItem('period:' + key) || 'null');
  let st = saved || { mode: defaultMode, from: monthStart(), to: monthEnd() };
  const compute = () => {
    const d = new Date();
    if (st.mode === 'today') return { from: today(), to: today() };
    if (st.mode === 'month') return { from: monthStart(), to: monthEnd() };
    if (st.mode === 'year') return { from: `${d.getFullYear()}-01-01`, to: `${d.getFullYear()}-12-31` };
    if (st.mode === 'all') return { from: '', to: '' };
    return { from: st.from, to: st.to };
  };
  const modes = [['today', t('اليوم')], ['month', t('هذا الشهر')], ['year', t('هذه السنة')], ...(allowAll ? [['all', t('الكل')]] : []), ['custom', t('فترة')]];
  const draw = () => {
    const r = compute();
    el.innerHTML = `<div class="period no-print">
      <div class="seg">${modes.map(([m, l]) => `<button data-m="${m}" class="${st.mode === m ? 'on' : ''}">${l}</button>`).join('')}</div>
      <div class="dates ${st.mode === 'custom' ? '' : 'hidden'}">
        <input type="date" data-d="from" value="${esc(st.from)}"><span>${t('إلى')}</span><input type="date" data-d="to" value="${esc(st.to)}">
      </div>
    </div>`;
    $$('[data-m]', el).forEach((b) => (b.onclick = () => {
      st.mode = b.dataset.m;
      if (st.mode === 'custom' && !st.from) { st.from = monthStart(); st.to = monthEnd(); }
      save(); draw();
    }));
    $$('[data-d]', el).forEach((i) => (i.onchange = () => { st[i.dataset.d] = i.value; save(); onChange(compute()); }));
    onChange(r);
  };
  const save = () => sessionStorage.setItem('period:' + key, JSON.stringify(st));
  draw();
}

export function periodLabel({ from, to }) {
  if (!from && !to) return t('كل الفترات');
  if (from === to) return fmtDate(from);
  return t('من {from} إلى {to}', { from: fmtDate(from) || t('البداية'), to: fmtDate(to) || t('اليوم') });
}

export { isoDate };

/** بطاقة اختيار لغة الواجهة (تُحفظ على هذا الجهاز فقط) */
export function langCard() {
  const cur = lang();
  return `<div class="card lang-card">
    <div class="row" style="justify-content:space-between;align-items:center;gap:.6rem;flex-wrap:wrap">
      <div><b>🌐 ${t('لغة الواجهة')}</b><div class="muted small">${t('تُطبَّق على الموقع وتطبيق الهاتف في هذا الجهاز.')}</div></div>
      <div class="seg" id="ui-lang"><button type="button" data-ui-lang="ar" class="${cur === 'ar' ? 'on' : ''}">العربية</button><button type="button" data-ui-lang="en" class="${cur === 'en' ? 'on' : ''}">English</button></div>
    </div></div>`;
}
export function bindLangCard(root) {
  $$('[data-ui-lang]', root).forEach((b) => (b.onclick = () => { if (b.dataset.uiLang !== lang()) setLang(b.dataset.uiLang); }));
}
