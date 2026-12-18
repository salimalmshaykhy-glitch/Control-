// أدوات عامة: أرقام، تواريخ، عناصر واجهة
import { t } from './i18n.js';

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

export const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/** تحويل أي قيمة إلى رقم (يقبل الأرقام العربية والفاصلة) */
export function num(v) {
  if (typeof v === 'number') return isFinite(v) ? v : 0;
  if (v == null || v === '') return 0;
  const s = String(v)
    .replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d))
    .replace(/[٫,]/g, (c) => (c === '٫' ? '.' : ''))
    .trim();
  const n = parseFloat(s);
  return isFinite(n) ? n : 0;
}

/** تقريب إلى 3 خانات عشرية (البيسة) */
export function r3(v) {
  const n = num(v);
  return (Math.sign(n) * Math.round(Math.abs(n) * 1000 + 1e-7)) / 1000;
}

/** تنسيق مبلغ بثلاث خانات عشرية */
export function money(v) {
  return r3(v).toLocaleString('en-US', { minimumFractionDigits: 3, maximumFractionDigits: 3 });
}

export function qtyFmt(v) {
  const n = num(v);
  return n.toLocaleString('en-US', { maximumFractionDigits: 3 });
}

export function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

export function today() {
  const d = new Date();
  return isoDate(d);
}

export function isoDate(d) {
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export function monthStart() {
  const d = new Date();
  return isoDate(new Date(d.getFullYear(), d.getMonth(), 1));
}

export function monthEnd() {
  const d = new Date();
  return isoDate(new Date(d.getFullYear(), d.getMonth() + 1, 0));
}

/** dd/mm/yyyy */
export function fmtDate(iso) {
  if (!iso) return '';
  const [y, m, d] = String(iso).slice(0, 10).split('-');
  return d ? `${d}/${m}/${y}` : iso;
}

export function inRange(date, from, to) {
  if (from && date < from) return false;
  if (to && date > to) return false;
  return true;
}

export function debounce(fn, ms = 250) {
  let t;
  return (...a) => {
    clearTimeout(t);
    t = setTimeout(() => fn(...a), ms);
  };
}

export function html(strings, ...vals) {
  return strings.reduce((acc, s, i) => acc + s + (i < vals.length ? vals[i] ?? '' : ''), '');
}

// ---------- إشعارات ونوافذ ----------

let toastTimer;
export function toast(msg, kind = 'ok') {
  const el = $('#toast');
  el.textContent = msg;
  el.className = `toast show ${kind}`;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (el.className = 'toast'), 2600);
}

/** فتح نافذة منبثقة. يعيد عنصر النافذة. */
export function openModal(title, bodyHtml, { wide = false } = {}) {
  closeModal();
  const root = $('#modal-root');
  root.innerHTML = `
    <div class="modal-backdrop" data-close></div>
    <div class="modal ${wide ? 'wide' : ''}" role="dialog" aria-modal="true">
      <div class="modal-head"><h3>${esc(title)}</h3><button class="icon-btn" data-close aria-label="${t('إغلاق')}">✕</button></div>
      <div class="modal-body">${bodyHtml}</div>
    </div>`;
  root.classList.add('open');
  $$('[data-close]', root).forEach((b) => b.addEventListener('click', closeModal));
  const first = $('input,select,textarea', root);
  if (first && window.matchMedia('(min-width: 700px)').matches) first.focus();
  return $('.modal', root);
}

export function closeModal() {
  const root = $('#modal-root');
  if (!root) return;
  root.classList.remove('open');
  root.innerHTML = '';
}

export function confirmBox(message, okLabel = t('تأكيد')) {
  return new Promise((resolve) => {
    const m = openModal(t('تأكيد'), `
      <p class="confirm-msg">${esc(message)}</p>
      <div class="actions"><button class="btn danger" data-ok>${esc(okLabel)}</button><button class="btn ghost" data-cancel>${t('إلغاء')}</button></div>`);
    $('[data-ok]', m).onclick = () => { closeModal(); resolve(true); };
    $('[data-cancel]', m).onclick = () => { closeModal(); resolve(false); };
  });
}

/** قراءة قيم نموذج إلى كائن حسب name */
export function formData(form) {
  const o = {};
  $$('[name]', form).forEach((el) => {
    if (el.type === 'checkbox') o[el.name] = el.checked;
    else if (el.type === 'radio') { if (el.checked) o[el.name] = el.value; }
    else o[el.name] = el.value;
  });
  return o;
}

export function options(list, selected) {
  return list
    .map(([v, label]) => `<option value="${esc(v)}" ${String(v) === String(selected) ? 'selected' : ''}>${esc(label)}</option>`)
    .join('');
}
