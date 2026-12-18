// لغة الواجهة (عربي / English) — تُحفظ لكل جهاز على حدة
// t('نص عربي', {متغيرات}) يعيد النص بالعربية أو ترجمته الإنجليزية من القاموس.
import { EN } from './i18n-en.js';

const KEY = 'fawater_ui_lang';

export const lang = () => (localStorage.getItem(KEY) === 'en' ? 'en' : 'ar');
export const isEn = () => lang() === 'en';
export const locale = () => (isEn() ? 'en-GB' : 'ar-OM');

/** تغيير لغة الواجهة وإعادة تحميل الصفحة */
export function setLang(l) {
  localStorage.setItem(KEY, l === 'en' ? 'en' : 'ar');
  location.reload();
}

/** ضبط اتجاه الصفحة ولغتها حسب الاختيار */
export function applyLang() {
  const el = document.documentElement;
  el.lang = lang();
  el.dir = isEn() ? 'ltr' : 'rtl';
  document.querySelectorAll('[data-t]').forEach((n) => (n.textContent = t(n.dataset.t)));
  document.querySelectorAll('[data-t-title]').forEach((n) => (n.title = t(n.dataset.tTitle)));
  document.querySelectorAll('[data-t-aria]').forEach((n) => n.setAttribute('aria-label', t(n.dataset.tAria)));
}

const missing = new Set();
export function t(ar, vars) {
  let s = ar;
  if (isEn()) {
    if (EN[ar] !== undefined) s = EN[ar];
    else if (!missing.has(ar)) { missing.add(ar); console.warn('[i18n] missing:', ar); }
  }
  if (vars) s = s.replace(/\{(\w+)\}/g, (m, k) => (vars[k] ?? ''));
  return s;
}
