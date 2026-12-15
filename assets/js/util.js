/* أدوات عامة */
'use strict';

const DAY_NAMES = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
const ORD_ONES = ['', 'الأولى', 'الثانية', 'الثالثة', 'الرابعة', 'الخامسة', 'السادسة', 'السابعة', 'الثامنة', 'التاسعة', 'العاشرة'];
const ORD_TENS = { 2: 'العشرون', 3: 'الثلاثون', 4: 'الأربعون', 5: 'الخمسون', 6: 'الستون', 7: 'السبعون', 8: 'الثمانون', 9: 'التسعون' };

/** حقوق البرنامج: تظهر في الموقع وكل ما يُطبع أو يُنزَّل منه */
const COPYRIGHT = '© الحقوق محفوظة - سليم المشايخي';

const U = {
  uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 8); },

  esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  },

  /** توحيد النص العربي للمقارنة */
  norm(s) {
    return String(s || '').trim().replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/\s+/g, ' ');
  },

  /** مفتاح مطابقة للمادة أو الصف: «الرياضيات» = «رياضيات»، «الصف العاشر» = «العاشر» = «عاشر» */
  matchKey(s) {
    return U.norm(s).replace(/^(الصف|صف|ماده|مادة)\s+/, '').split(' ').map(w => w.replace(/^ال(?=..)/, '')).join(' ');
  },

  splitList(s) {
    if (Array.isArray(s)) return s.map(x => String(x).trim()).filter(Boolean);
    return String(s || '').split(/[,،;؛\n]+/).map(x => x.trim()).filter(Boolean);
  },

  pad(n) { return String(n).padStart(2, '0'); },
  parse(d) { const [y, m, dd] = d.split('-').map(Number); return new Date(Date.UTC(y, m - 1, dd)); },
  fmt(dt) { return dt.toISOString().slice(0, 10); },
  addDays(d, n) { const x = U.parse(d); x.setUTCDate(x.getUTCDate() + n); return U.fmt(x); },
  dow(d) { return U.parse(d).getUTCDay(); },
  isWeekend(d) { const w = U.dow(d); return w === 5 || w === 6; }, // الجمعة والسبت
  today() { const n = new Date(); return n.getFullYear() + '-' + U.pad(n.getMonth() + 1) + '-' + U.pad(n.getDate()); },
  dayName(d) { return DAY_NAMES[U.dow(d)]; },
  dateShort(d) { const p = d.split('-'); return p[2] + '/' + p[1]; },
  dateLabel(d) { if (!d) return ''; const p = d.split('-'); return U.dayName(d) + ' ' + p[2] + '/' + p[1] + '/' + p[0]; },
  isDate(d) { return /^\d{4}-\d{2}-\d{2}$/.test(d || ''); },

  /** أيام العمل بين تاريخين (تستثني الجمعة والسبت) */
  workDays(from, to) {
    const out = [];
    if (!U.isDate(from) || !U.isDate(to) || from > to) return out;
    for (let d = from; d <= to; d = U.addDays(d, 1)) if (!U.isWeekend(d)) out.push(d);
    return out;
  },

  ordinal(n) {
    n = Number(n);
    if (n >= 1 && n <= 10) return ORD_ONES[n];
    if (n === 11) return 'الحادية عشرة';
    if (n > 11 && n < 20) return ORD_ONES[n - 10] + ' عشرة';
    if (n >= 20 && n < 100) {
      const t = Math.floor(n / 10), u = n % 10;
      if (!u) return ORD_TENS[t];
      return (u === 1 ? 'الحادية' : ORD_ONES[u]) + ' و' + ORD_TENS[t];
    }
    return String(n);
  },
  committeeName(n) { return 'اللجنة ' + U.ordinal(n); },

  /** تحويل قيمة تاريخ من Excel إلى YYYY-MM-DD */
  excelDate(v) {
    if (v == null || v === '') return '';
    if (v instanceof Date) return v.getFullYear() + '-' + U.pad(v.getMonth() + 1) + '-' + U.pad(v.getDate());
    if (typeof v === 'number') { const d = new Date(Math.round((v - 25569) * 864e5)); return U.fmt(d); }
    const s = String(v).trim().replace(/[٠-٩]/g, c => '٠١٢٣٤٥٦٧٨٩'.indexOf(c));
    let m = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/);
    if (m) return m[1] + '-' + U.pad(m[2]) + '-' + U.pad(m[3]);
    m = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/);
    if (m) return m[3] + '-' + U.pad(m[2]) + '-' + U.pad(m[1]);
    return '';
  },

  download(name, content, type) {
    const blob = content instanceof Blob ? content : new Blob([content], { type: type || 'application/octet-stream' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  },

  clone(o) { return JSON.parse(JSON.stringify(o)); },

  shuffle(arr) {
    for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]]; }
    return arr;
  },

  debounce(fn, ms) { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; },

  /** أرقام عربية مشرقية: 2025 ← ٢٠٢٥ */
  arNum(v) { return String(v == null ? '' : v).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]); },

  /** مدة بالكلمات: 150 ← ساعتان ونصف */
  durationText(mins) {
    mins = Math.round(Number(mins) || 0);
    if (mins <= 0) return '';
    const h = Math.floor(mins / 60), m = mins % 60;
    const hw = { 1: 'ساعة', 2: 'ساعتان', 3: 'ثلاث ساعات', 4: 'أربع ساعات', 5: 'خمس ساعات' }[h] || (h ? U.arNum(h) + ' ساعات' : '');
    const mw = { 15: 'ربع', 30: 'نصف', 45: 'ثلاثة أرباع' }[m] || (m ? U.arNum(m) + ' دقيقة' : '');
    if (!h) return m === 30 ? 'نصف ساعة' : U.arNum(m) + ' دقيقة';
    if (!m) return h === 1 ? 'ساعة واحدة' : hw;
    return hw + ' و' + mw;
  },
  /** وقت من Excel (نص 8:00 أو 8:00 ص أو كسر يوم 0.333) ← "08:00" */
  excelTime(v) {
    if (v == null || v === '') return '';
    if (typeof v === 'number') { const m = Math.round((v % 1) * 1440); return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); }
    const s = String(v).replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).trim();
    const m = s.match(/(\d{1,2})[:.](\d{2})/); if (!m) return '';
    let h = Number(m[1]); if (/م|pm/i.test(s) && h < 12) h += 12; if (/ص|am/i.test(s) && h === 12) h = 0;
    return String(h).padStart(2, '0') + ':' + m[2];
  },
  /** "08:00" + 150 ← "10:30" */
  addMinutes(t, mins) {
    if (!/^\d{1,2}:\d{2}$/.test(t || '')) return '';
    const [h, m] = t.split(':').map(Number), x = (h * 60 + m + Number(mins || 0)) % 1440;
    return String(Math.floor(x / 60)).padStart(2, '0') + ':' + String(x % 60).padStart(2, '0');
  },
  minutesBetween(a, b) {
    if (!/^\d{1,2}:\d{2}$/.test(a || '') || !/^\d{1,2}:\d{2}$/.test(b || '')) return 0;
    const t = x => { const [h, m] = x.split(':').map(Number); return h * 60 + m; };
    return Math.max(0, t(b) - t(a));
  },

  /** التاريخ الهجري (أم القرى): ٦ جمادى الآخرة ١٤٤٨هـ */
  hijri(d) {
    try {
      const [y, m, dd] = d.split('-').map(Number);
      const f = new Intl.DateTimeFormat('ar-SA-u-ca-islamic-umalqura-nu-arab', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
      return f.format(new Date(Date.UTC(y, m - 1, dd))).replace(/\s*هـ$/, '') + 'هـ';
    } catch (e) { return ''; }
  },

  /** العام الدراسي الافتراضي من تاريخ: ١٤٤٧هـ – ٢٠٢٥/٢٠٢٦م */
  academicYear(d) {
    const dt = U.isDate(d) ? U.parse(d) : new Date();
    const y = dt.getUTCFullYear(), m = dt.getUTCMonth() + 1;
    const y1 = m >= 8 ? y : y - 1;
    let hijri = '';
    try {
      hijri = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', { year: 'numeric', timeZone: 'UTC' }).format(new Date(Date.UTC(y1, 8, 1))).replace(/\D/g, '');
    } catch (e) { hijri = ''; }
    return (hijri ? U.arNum(hijri) + 'هـ – ' : '') + U.arNum(y1 + '/' + (y1 + 1)) + 'م';
  },

  pct(a, b) { return b ? Math.round((a / b) * 100) : 0; },

  $(sel, root) { return (root || document).querySelector(sel); },
  $$(sel, root) { return Array.from((root || document).querySelectorAll(sel)); },
};

if (typeof module !== 'undefined') module.exports = { U };
