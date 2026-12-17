/* شاشة قواعد التصحيح: عرض متحرك لعبارات يختارها رئيس الكنترول (العبارة، الأيقونة، اللون، المدة، الظهور) */
'use strict';

const Rules = {
  TONES: [['blue', 'أزرق'], ['red', 'أحمر'], ['grn', 'أخضر'], ['amb', 'برتقالي'], ['vio', 'بنفسجي']],
  ICONS: ['📘', '📗', '📕', '📝', '✍️', '🖊', '🖋', '🖍', '✏️', '📏', '🔁', '🔍', '✅', '☑️', '❗', '⚠️', '⛔', '🚫',
    '🔒', '🤫', '📵', '🔕', '📣', '📢', '📦', '🗂', '📋', '📑', '🧾', '📤', '📥', '📌', '⏰', '⌛', '🕐', '👥',
    '🙋', '✋', '👀', '🧮', '💯', '🎯', '💡', '🧠', '🤝', '⭐', '🏆', '📜', '🧹', '🪑', '🔢', '🧑‍🏫', '🖨', '🗒'],

  defaults() {
    const r = (icon, tone, title, text) => ({ id: U.uid(), icon, tone, title, text, show: true });
    return {
      seconds: 2,
      header: 'غرفة التصحيح',
      logo: '', theme: 'dark', watermark: true, logoSlide: true,
      intro: true, introIcon: '📜', introTitle: 'قواعد واشتراطات التصحيح', introText: 'يُرجى الالتزام التام بالقواعد التالية قبل البدء وأثناء التصحيح',
      outro: true, outroIcon: '✅', outroTitle: 'شكراً لالتزامكم', outroText: 'دقتكم في التصحيح تصنع عدالة النتائج · رئيس الكنترول',
      showNum: true, showCounter: true, showBar: true, showHeader: true, showText: true,
      statSeconds: 8, statsPos: 'after', showAudit: true, showRecord: true,
      stats: ['overall', 'papers', 'board', 'deadlines', 'next', 'done'].map(t => Rules.newStat(t)),
      rules: [
        r('📘', 'blue', 'نموذج الإجابة المعتمد', 'الالتزام التام بنموذج الإجابة وتوزيع الدرجات المعتمد، دون اجتهاد شخصي.'),
        r('🖍', 'red', 'ألوان الأقلام', 'المصحح بالقلم الأحمر، والمدقق بالقلم الأخضر، ويُمنع قلم الرصاص والمصحح الأبيض.'),
        r('✍️', 'blue', 'الدرجات الجزئية', 'كتابة درجة كل سؤال بجانبه بوضوح، ثم نقلها إلى الخانة المخصصة وجمعها.'),
        r('🔁', 'grn', 'مراجعة الجمع', 'مراجعة جمع الدرجات ونقلها قبل تسليم الأوراق للتدقيق.'),
        r('🖊', 'blue', 'التوقيع', 'توقيع المصحح والمدقق على كل ورقة في الخانة المخصصة لكلٍّ منهما.'),
        r('❗', 'amb', 'لا سؤال بلا تصحيح', 'كل سؤال يحمل درجة أو إشارة، حتى لو كانت الإجابة متروكة.'),
        r('🔒', 'red', 'السرية', 'يُمنع إخراج الأوراق من الغرفة أو تصويرها أو الإفصاح عن أي درجة.'),
        r('📵', 'red', 'الهواتف', 'يُمنع استخدام الهاتف داخل غرفة التصحيح.'),
        r('📣', 'amb', 'الملاحظات', 'إبلاغ رئيس الكنترول فوراً عن أي حالة غش أو ورقة ناقصة أو ملاحظة.'),
        r('📦', 'grn', 'التسليم', 'إعادة الأوراق إلى مظاريفها مرتّبة حسب أرقام الجلوس ومكتملة العدد.'),
      ],
    };
  },

  /** أنواع الإحصاءات: [الاسم، الأيقونة، اللون، الوصف] */
  STAT_TYPES: {
    overall: ['نسبة الإنجاز', '📊', 'blue', 'نسبة ما انتهى من كل مرحلة (التصحيح، ومعه التدقيق والرصد إن اخترتهما)'],
    board: ['لوحة متابعة المواد', '📋', 'vio', 'بطاقة لكل مادة فيها حالة كل مرحلة وموعد انتهاء التصحيح'],
    deadlines: ['مواعيد انتهاء التصحيح', '⏰', 'amb', 'المواد التي لم ينتهِ تصحيحها مرتبة حسب الموعد'],
    next: ['الامتحانات القادمة', '📅', 'blue', 'مواد الأيام القادمة وفتراتها'],
    done: ['المواد المكتملة', '🏆', 'grn', 'المواد التي انتهت كل مراحلها الظاهرة، وعددها'],
    papers: ['عدد الأوراق المصححة', '📄', 'grn', 'يُحسب تلقائياً: عدد طلاب صف كل مادة انتهى تصحيحها'],
    custom: ['رقم مخصص', '🔢', 'grn', 'رقم كبير وعنوان تكتبه بنفسك (مثل عدد الأوراق المصححة)'],
    message: ['رسالة / تنبيه', '📢', 'red', 'نص تكتبه يظهر بخط كبير (تعميم، تذكير، تهنئة)'],
  },
  newStat(type) {
    const T = Rules.STAT_TYPES[type] || Rules.STAT_TYPES.custom;
    const x = { id: U.uid(), type, show: true, title: T[0], icon: T[1], tone: T[2] };
    if (type === 'custom') Object.assign(x, { value: '0', label: 'ورقة تم تصحيحها' });
    if (type === 'message') x.text = 'نص الرسالة';
    if (type === 'board') x.openOnly = true;
    if (type === 'next') x.days = 3;
    return x;
  },

  normalize(v) {
    const d = Rules.defaults();
    const out = Object.assign(d, v && typeof v === 'object' ? v : {});
    if (!Array.isArray(out.rules)) out.rules = d.rules;
    if (!Array.isArray(out.stats)) out.stats = d.stats;
    if (!out.papersAdded) { // ترحيل لمرة واحدة: إضافة «عدد الأوراق المصححة» لمن حفظ الإعدادات قبل وجودها
      out.papersAdded = true;
      if (!out.stats.some(x => x && x.type === 'papers')) { const i = out.stats.findIndex(x => x && x.type === 'overall'); out.stats.splice(i + 1, 0, Rules.newStat('papers')); }
    }
    out.rules.forEach(r => { if (!r.id) r.id = U.uid(); if (r.show == null) r.show = true; if (!r.tone) r.tone = 'blue'; });
    out.stats = out.stats.filter(x => x && Rules.STAT_TYPES[x.type]);
    out.stats.forEach(x => { if (!x.id) x.id = U.uid(); if (x.show == null) x.show = true; if (!x.tone) x.tone = 'blue'; });
    out.seconds = Math.min(60, Math.max(1, Number(out.seconds) || 2));
    out.statSeconds = Math.min(120, Math.max(2, Number(out.statSeconds) || 8));
    if (out.statsPos !== 'before') out.statsPos = 'after';
    if (out.theme !== 'light') out.theme = 'dark';
    if (typeof out.logo !== 'string' || !/^data:image\//.test(out.logo)) out.logo = '';
    out.watermark = out.watermark !== false; out.logoSlide = out.logoSlide !== false;
    out.showAudit = out.showAudit !== false; out.showRecord = out.showRecord !== false;
    delete out.snap; // كانت لرابط العرض المباشر (أُلغي)
    return out;
  },

  /** لقطة مختصرة من بيانات الإنجاز والجداول (مواد وصفوف وتواريخ فقط — بلا أسماء) تُحفظ مع الإعدادات لتصل لشاشة العرض */
  snapshot(st) {
    const per = {}; // عدد الطلاب لكل صف = مجموع طلاب لجانه
    st.committees.forEach(c => { const k = U.matchKey(c.grade); per[k] = (per[k] || 0) + (Number(c.students) || 0); });
    const items = Model.progressItems(st).slice(0, 150).map(it => ({
      s: it.subject, g: it.grade, x: it.date, n: per[U.matchKey(it.grade)] || 0,
      d: it.exams.map(correctionLastDay).filter(Boolean).sort().pop() || '',
      c: it.stages.correction, a: it.stages.audit, r: it.stages.record,
    }));
    const t = U.today();
    const exams = st.exams.filter(x => x.subject && x.date >= t).sort((a, b) => (a.date + a.period + a.grade).localeCompare(b.date + b.period + b.grade))
      .slice(0, 80).map(x => ({ d: x.date, p: Number(x.period) || 1, s: x.subject, g: x.grade, f: x.start || '', e: x.end || '' }));
    const pn = {};
    (st.settings.periods || []).forEach(p => { pn[p.id] = p.name; });
    return { items, exams, pn };
  },

  /* ---------- محتوى شرائح الإحصاءات ---------- */
  ST_L: { none: 'لم يبدأ', progress: 'جارٍ', done: 'منتهٍ' },
  daysTo(d) { return Math.round((new Date(d + 'T00:00:00') - new Date(U.today() + 'T00:00:00')) / 864e5); },
  dueTag(d) {
    if (!d) return '';
    const n = Rules.daysTo(d);
    if (n < 0) return '<em class="due late">متأخر ' + (-n) + ' ي</em>';
    if (n === 0) return '<em class="due warn">ينتهي اليوم</em>';
    if (n === 1) return '<em class="due warn">ينتهي غداً</em>';
    return '<em class="due ok">متبقٍ ' + n + ' أيام</em>';
  },
  statBody(x, data, page) {
    const e = U.esc, items = (data && data.items) || [];
    // المراحل الظاهرة: التصحيح دائماً، والتدقيق والرصد حسب الاختيار
    const SA = x._a !== false, SR = x._r !== false;
    const STG = [['c', 'التصحيح', '#4f7cff']].concat(SA ? [['a', 'التدقيق', '#14b8a6']] : [], SR ? [['r', 'الرصد', '#f59e0b']] : []);
    const full = it => STG.every(([k]) => it[k] === 'done');
    const none = msg => `<div class="s-none">${msg}</div>`;
    if (x.type === 'overall') {
      if (!items.length) return none('لا توجد مواد بعد');
      const ring = (lbl, n, color) => { const p = Math.round(n / items.length * 100), C = 339.3;
        return `<div class="ring"><svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="54" class="rb"/><circle cx="60" cy="60" r="54" class="rf" style="stroke:${color};stroke-dasharray:${(C * p / 100).toFixed(1)} ${C}"/></svg>
          <b>${p}%</b><small>${lbl}</small><span>${n} من ${items.length}</span></div>`; };
      const rs = STG.map(([k, l, col]) => ring(l, items.filter(i => i[k] === 'done').length, col));
      if (STG.length > 1) rs.push(ring('مكتملة بالكامل', items.filter(full).length, '#22c55e'));
      return `<div class="rings" style="grid-template-columns:repeat(${rs.length},1fr)">${rs.join('')}</div>`;
    }
    if (x.type === 'board') {
      const list = page || [];
      if (!list.length) return none(x.openOnly ? '✓ كل المواد مكتملة' : 'لا توجد مواد بعد');
      return `<div class="bd">${list.map(it => `<div class="sc ${full(it) ? 'full' : ''}"><div class="sc-h"><b>${e(it.s)}</b><span>${e(it.g)}</span></div>
        <div class="stg" style="grid-template-columns:repeat(${STG.length},1fr)">${STG.map(([k, l]) => `<i class="${it[k]}">${l}<small>${Rules.ST_L[it[k]]}</small></i>`).join('')}</div>
        ${it.c !== 'done' ? Rules.dueTag(it.d) : (full(it) ? '<em class="due ok">مكتملة ✓</em>' : '')}</div>`).join('')}</div>`;
    }
    if (x.type === 'deadlines') {
      const list = items.filter(i => i.c !== 'done' && i.d).sort((a, b) => a.d.localeCompare(b.d)).slice(0, 8);
      if (!list.length) return none('✓ لا توجد مواد متبقية في التصحيح');
      return `<div class="dl">${list.map(it => `<div class="dr"><b>${e(it.s)}</b><span>${e(it.g)}</span><span class="dd">${e(U.dateLabel(it.d))}</span>${Rules.dueTag(it.d)}</div>`).join('')}</div>`;
    }
    if (x.type === 'next') {
      const t = U.today(), ex = ((data && data.exams) || []).filter(z => z.d >= t);
      const dates = Array.from(new Set(ex.map(z => z.d))).slice(0, Math.min(5, Math.max(1, Number(x.days) || 3)));
      if (!dates.length) return none('لا توجد امتحانات قادمة');
      return `<div class="nx">${dates.map(d => `<div class="nd"><h4>${d === t ? 'اليوم' : e(U.dateLabel(d))}</h4>${ex.filter(z => z.d === d).slice(0, 7).map(z =>
        `<div class="ne"><b>${e(z.s)}</b><span>${e(z.g)} · ${e((data.pn || {})[z.p] || ('الفترة ' + z.p))}</span></div>`).join('')}</div>`).join('')}</div>`;
    }
    if (x.type === 'done') {
      const list = items.filter(full);
      if (!list.length) return none('لم تكتمل أي مادة بعد');
      return `<div class="dn"><div class="dn-n"><b>${list.length}</b><span>من ${items.length} مادة</span></div><div class="chips">${list.slice(0, 24).map(it => `<span>✓ ${e(it.s)} <small>${e(it.g)}</small></span>`).join('')}</div></div>`;
    }
    if (x.type === 'papers') {
      const tot = items.reduce((a, i) => a + (Number(i.n) || 0), 0);
      if (!tot) return none('أدخل عدد الطلاب في صفحة اللجان ليُحسب عدد الأوراق');
      const sum = k => items.filter(i => i[k] === 'done').reduce((a, i) => a + (Number(i.n) || 0), 0);
      const fmt = v => Number(v).toLocaleString('en-US'), c = sum('c'), pc = v => Math.round(v / tot * 100);
      const bar = (lbl, v, col) => `<div class="pp-r"><span>${lbl}</span><div class="pp-b"><i style="width:${pc(v)}%;background:${col}"></i></div><b>${fmt(v)}</b><em>${pc(v)}%</em></div>`;
      return `<div class="pp"><div class="pp-big"><b>${fmt(c)}</b><span>ورقة مصححة من ${fmt(tot)}</span><em>${pc(c)}%</em></div>
        <div class="pp-rows">${STG.map(([k, l, col]) => bar(l, sum(k), col)).join('')}</div>
        <small class="pp-n">يُحتسب عدد أوراق المادة كاملاً عند وضع مرحلتها «منتهٍ»</small></div>`;
    }
    if (x.type === 'custom') return `<div class="cu"><b>${e(x.value || '0')}</b><span>${e(x.label || '')}</span></div>`;
    if (x.type === 'message') return `<div class="ms">${e(x.text || '')}</div>`;
    return '';
  },

  /** يجعل الخلفية البيضاء للشعار شفافة ليظهر على أي لون، ويقصّ الهوامش الفارغة */
  clearWhite(src) {
    return new Promise(resolve => {
      const img = new Image();
      img.onload = () => {
        const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
        const g = c.getContext('2d'); g.drawImage(img, 0, 0);
        const d = g.getImageData(0, 0, c.width, c.height), p = d.data;
        let x0 = c.width, y0 = c.height, x1 = -1, y1 = -1;
        for (let i = 0; i < p.length; i += 4) {
          const m = Math.min(p[i], p[i + 1], p[i + 2]);
          if (m > 235) p[i + 3] = 0; else if (m > 200) p[i + 3] = Math.round(p[i + 3] * (235 - m) / 35); // حواف ناعمة
          if (p[i + 3] > 20) { const k = i / 4, x = k % c.width, y = (k / c.width) | 0; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
        }
        g.putImageData(d, 0, 0);
        if (x1 < 0) return resolve(src);
        const o = document.createElement('canvas'); o.width = x1 - x0 + 1; o.height = y1 - y0 + 1;
        o.getContext('2d').drawImage(c, x0, y0, o.width, o.height, 0, 0, o.width, o.height);
        resolve(o.toDataURL('image/png'));
      };
      img.onerror = () => resolve(src);
      img.src = src;
    });
  },
  /** الشرائح الظاهرة فعلاً بالترتيب */
  slides(cfg, data) {
    const shown = cfg.rules.filter(r => r.show && String(r.title || r.text || '').trim());
    const rules = shown.map((r, i) => ({ kind: 'rule', icon: r.icon, tone: r.tone, title: r.title, text: r.text, n: i + 1, of: shown.length, sec: cfg.seconds }));
    const stats = [];
    (cfg.stats || []).filter(x => x.show).forEach(x => {
      const xs = Object.assign({}, x, { _a: cfg.showAudit !== false, _r: cfg.showRecord !== false });
      const base = { kind: 'stat', icon: x.icon, tone: x.tone, title: x.title, x: xs, sec: cfg.statSeconds };
      if (x.type === 'board') {
        const fin = it => it.c === 'done' && (!xs._a || it.a === 'done') && (!xs._r || it.r === 'done');
        const all = ((data && data.items) || []).filter(it => !x.openOnly || !fin(it));
        const pages = Math.max(1, Math.ceil(all.length / 9));
        for (let i = 0; i < pages && i < 8; i++) stats.push(Object.assign({}, base, { page: all.slice(i * 9, i * 9 + 9), sub: pages > 1 ? `${i + 1} / ${pages}` : '' }));
      } else stats.push(base);
    });
    const out = [];
    if (cfg.logo && cfg.logoSlide) out.push({ kind: 'logo', sec: Math.max(4, cfg.seconds) });
    if (cfg.intro) out.push({ kind: 'intro', icon: cfg.introIcon, tone: 'amb', title: cfg.introTitle, text: cfg.introText, sec: cfg.seconds });
    if (cfg.statsPos === 'before') out.push(...stats, ...rules); else out.push(...rules, ...stats);
    if (cfg.outro) out.push({ kind: 'outro', icon: cfg.outroIcon, tone: 'grn', title: cfg.outroTitle, text: cfg.outroText, sec: cfg.seconds });
    return out;
  },


  /** مستند HTML مستقل يعرض الشرائح بالتتابع (للمعاينة، ولملف شاشة الغرفة) */
  doc(cfg, data) {
    const e = U.esc, list = Rules.slides(cfg, data), total = list.filter(s => s.kind === 'rule').length;
    const slides = list.map(s => s.kind === 'stat' ? `<div class="slide t-${e(s.tone)} k-stat" data-n="0" data-s="${s.sec}">
      <div class="sh"><div class="ic">${e(s.icon || '')}</div><h3>${e(s.title || '')}</h3>${s.sub ? `<span class="pg">${e(s.sub)}</span>` : ''}</div>
      <div class="sb"><div class="sbi">${Rules.statBody(s.x, data, s.page)}</div></div></div>` : `<div class="slide t-${e(s.tone)} k-${s.kind}" data-n="${s.n || 0}" data-s="${s.sec}">
      ${s.kind === 'logo' ? `<img class="full-logo" src="${cfg.logo}" alt="">` : cfg.logo && !cfg.logoSlide && (s.kind === 'intro' || s.kind === 'outro') ? `<img class="big-logo" src="${cfg.logo}" alt="">` : `<div class="ic">${e(s.icon || '')}</div>`}
      ${s.kind === 'rule' && cfg.showNum ? `<div class="num">القاعدة ${s.n} من ${s.of}</div>` : ''}
      <h2>${e(s.title || '')}</h2>${cfg.showText && s.text ? `<p>${e(s.text)}</p>` : ''}</div>`).join('');
    return `<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${e(cfg.introTitle || 'قواعد التصحيح')}</title>
<link href="https://fonts.googleapis.com/css2?family=Tajawal:wght@400;500;700;800&display=swap" rel="stylesheet">
<style>
*{box-sizing:border-box;margin:0}html,body{height:100%;overflow:hidden}
body{position:relative;font-family:Tajawal,Tahoma,Arial,sans-serif;color:#e8eefc;background:#0a1230;user-select:none;cursor:none;font-size:1vw}
#bgw{position:absolute;inset:0;overflow:hidden}#bg{position:absolute;inset:-12%;background:radial-gradient(60% 65% at 85% 0%,#1d3a8a 0,transparent 60%),radial-gradient(48% 55% at 5% 100%,#0d5f58 0,transparent 55%)}
.top{position:absolute;top:0;inset-inline:0;display:flex;align-items:center;gap:1.2em;padding:1.8em 3.1em}
.logo{width:3.6em;height:3.6em;border-radius:1em;background:linear-gradient(135deg,#4f7cff,#2443b8);display:grid;place-items:center;font-size:1em;font-weight:800;box-shadow:0 .5em 1.5em rgba(79,124,255,.4)}.logo b{font-size:1.9em}
.top h1{font-size:1.6em;font-weight:800}.top p{font-size:1.05em;color:#9fb2e0}.sp{flex:1}
.cnt{font-size:1.35em;font-weight:800;direction:ltr;background:rgba(255,255,255,.07);border:1px solid rgba(255,255,255,.12);border-radius:.7em;padding:.3em .9em;color:#c7d6ff}
.slide{position:absolute;inset:14% 8% 12%;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;opacity:0}
.ic{font-size:5.4em;width:1.83em;height:1.83em;border-radius:.5em;margin-bottom:.42em;display:grid;place-items:center;background:var(--c1);box-shadow:0 .28em .75em -.1em var(--c2)}
.num{font-size:1.45em;font-weight:800;color:var(--c3);margin-bottom:.4em}
.slide h2{font-size:4.8em;font-weight:800;line-height:1.15;margin-bottom:.28em}
.k-intro h2,.k-outro h2{font-size:5.6em}
.slide p{font-size:2.4em;line-height:1.6;color:#c9d6f5;max-width:30em;font-weight:500}
.t-blue{--c1:linear-gradient(135deg,#4f7cff,#2443b8);--c2:rgba(79,124,255,.55);--c3:#9db5ff}
.t-red{--c1:linear-gradient(135deg,#ef4444,#991b1b);--c2:rgba(239,68,68,.5);--c3:#fca5a5}
.t-grn{--c1:linear-gradient(135deg,#22c55e,#15803d);--c2:rgba(34,197,94,.5);--c3:#86efac}
.t-amb{--c1:linear-gradient(135deg,#f59e0b,#b45309);--c2:rgba(245,158,11,.5);--c3:#fcd34d}
.t-vio{--c1:linear-gradient(135deg,#a855f7,#6d28d9);--c2:rgba(168,85,247,.5);--c3:#d8b4fe}
.foot{position:absolute;bottom:0;inset-inline:0;padding:0 3.1em 2.4em}
.copy{position:absolute;bottom:.7em;inset-inline:0;text-align:center;font-size:1em;color:rgba(200,212,240,.55);pointer-events:none;z-index:5}
.bar{height:.62em;border-radius:99px;background:rgba(255,255,255,.1);overflow:hidden}.bar i{display:block;height:100%;width:0;border-radius:99px;background:linear-gradient(90deg,#4f7cff,#22c55e)}
.dots{display:flex;gap:.5em;justify-content:center;margin-bottom:.95em}.dots span{width:1.8em;height:.42em;border-radius:99px;background:rgba(255,255,255,.18)}
.dots span.on{background:#fff}.dots span.done{background:rgba(255,255,255,.5)}
.empty{position:absolute;inset:0;display:grid;place-items:center;font-size:2.4em;color:#9fb2e0}
.k-stat{inset:12% 4% 11%;justify-content:flex-start;gap:2.2em}
.sh{display:flex;align-items:center;gap:1em}.sh .ic{font-size:2.6em;margin:0;border-radius:.42em}.sh h3{font-size:3.2em;font-weight:800}
.pg{font-size:1.4em;font-weight:800;color:var(--c3);background:rgba(255,255,255,.08);border-radius:99px;padding:.2em .8em;direction:ltr}
.sb{width:100%;flex:1;min-height:0;display:flex;align-items:center;justify-content:center}
.sbi{width:100%;display:flex;justify-content:center;transform-origin:center center}
.s-none{font-size:3em;color:#9fb2e0;font-weight:700}
.rings{display:grid;grid-template-columns:repeat(4,1fr);gap:3em;width:100%}
.ring{position:relative;display:grid;justify-items:center;gap:.3em}.ring svg{width:15em;height:15em;transform:rotate(-90deg)}
.ring .rb{fill:none;stroke:rgba(255,255,255,.1);stroke-width:12}.ring .rf{fill:none;stroke-width:12;stroke-linecap:round}
.ring b{position:absolute;top:0;height:15em;display:grid;place-items:center;font-size:3.6em;font-weight:800;line-height:1;width:100%}
.ring b{font-size:3.6em;height:4.17em}
.ring small{font-size:2.1em;font-weight:800}.ring span{font-size:1.5em;color:#9fb2e0}
.bd{display:grid;grid-template-columns:repeat(3,1fr);gap:1.2em;width:100%}
.sc{background:linear-gradient(180deg,rgba(255,255,255,.09),rgba(255,255,255,.04));border:1px solid rgba(255,255,255,.12);border-radius:1.2em;padding:1em 1.2em;text-align:right;display:grid;gap:.7em}
.sc.full{border-color:rgba(34,197,94,.5);background:rgba(34,197,94,.1)}
.sc-h{display:flex;justify-content:space-between;align-items:baseline;gap:.5em}.sc-h b{font-size:1.9em;font-weight:800}.sc-h span{font-size:1.3em;color:#a9b9e3;white-space:nowrap}
.stg{display:grid;grid-template-columns:repeat(3,1fr);gap:.5em}
.stg i{font-style:normal;text-align:center;border-radius:.7em;padding:.35em .2em;font-size:1.2em;font-weight:700;background:rgba(255,255,255,.06);color:#8ea0c9}
.stg i small{display:block;font-size:1.1em;margin-top:.1em}
.stg i.done{background:rgba(34,197,94,.22);color:#86efac}.stg i.progress{background:rgba(245,158,11,.24);color:#fcd34d}
.due{font-style:normal;justify-self:start;font-weight:800;border-radius:99px;padding:.2em .8em;font-size:1.25em}
.due.ok{background:rgba(79,124,255,.25);color:#c7d6ff}.due.warn{background:rgba(245,158,11,.3);color:#fde68a}.due.late{background:rgba(239,68,68,.32);color:#fecaca}
.dl{display:grid;gap:.7em;width:min(100%,70em)}
.dr{display:grid;grid-template-columns:1.4fr 1fr 1.2fr auto;align-items:center;gap:1em;text-align:right;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.1);border-radius:1em;padding:.7em 1.3em}
.dr b{font-size:2em}.dr span{font-size:1.6em;color:#b6c4ea}.dr .due{font-size:1.5em;justify-self:end}
.nx{display:grid;grid-auto-flow:column;grid-auto-columns:1fr;gap:1.4em;width:100%;align-items:start}
.nd{background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.1);border-radius:1.2em;padding:1.1em;display:grid;gap:.6em}
.nd h4{font-size:1.9em;color:#ffd27a;margin-bottom:.2em}
.ne{background:rgba(255,255,255,.06);border-radius:.8em;padding:.5em .8em;text-align:right;display:grid}.ne b{font-size:1.7em}.ne span{font-size:1.25em;color:#a9b9e3}
.dn{display:grid;gap:1.6em;justify-items:center;width:100%}.dn-n{display:flex;align-items:baseline;gap:.5em}.dn-n b{font-size:7em;color:#4ade80;line-height:1}.dn-n span{font-size:2.2em;color:#b6c4ea}
.chips{display:flex;flex-wrap:wrap;gap:.7em;justify-content:center;max-width:90em}.chips span{background:rgba(34,197,94,.16);border:1px solid rgba(34,197,94,.35);border-radius:99px;padding:.35em 1em;font-size:1.6em}
.chips small{color:#a9b9e3;font-size:.8em}
.pp{display:grid;gap:2.4em;justify-items:center;width:min(100%,80em)}
.pp-big{display:flex;align-items:baseline;gap:.6em;flex-wrap:wrap;justify-content:center}.pp-big b{font-size:10em;line-height:1;font-weight:800;color:#4ade80}
.pp-big span{font-size:2.6em;font-weight:700}.pp-big em{font-style:normal;font-size:2.4em;font-weight:800;color:#c7d6ff;background:rgba(79,124,255,.25);border-radius:99px;padding:.1em .7em}
.pp-rows{display:grid;gap:1em;width:100%}.pp-r{display:grid;grid-template-columns:8em 1fr 7em 4em;align-items:center;gap:1.2em}
.pp-r span{font-size:2em;font-weight:800;text-align:right}.pp-r b{font-size:2em;text-align:left;direction:ltr}.pp-r em{font-style:normal;font-size:1.7em;color:#9fb2e0}
.pp-b{height:1.6em;border-radius:99px;background:rgba(255,255,255,.1);overflow:hidden}.pp-b i{display:block;height:100%;border-radius:99px}
.pp-n{font-size:1.4em;color:#8ea0c9}
.cu{display:grid;justify-items:center;gap:.3em}.cu b{font-size:12em;line-height:1;font-weight:800;background:var(--c1);-webkit-background-clip:text;background-clip:text;color:transparent}.cu span{font-size:3em;font-weight:700}
.ms{font-size:4em;font-weight:800;line-height:1.5;max-width:22em;white-space:pre-line}
/* الشعار */
.logo.img{background:#fff;padding:.3em;box-shadow:0 .3em 1em rgba(0,0,0,.25);width:auto;height:4.4em;min-width:3.6em}.logo.img img{height:3.8em;width:auto;max-width:6em;object-fit:contain;display:block}
/* شريحة الشعار: الصورة كاملة في منتصف الشاشة دون قص */
.k-logo{inset:0!important;justify-content:center}
.full-logo{display:block;height:78vh;width:auto;max-width:82vw;object-fit:contain}
body.has-top .full-logo{height:70vh;margin-top:4vh}
.big-logo{height:min(24em,44vh);max-width:40em;object-fit:contain;margin-bottom:1em}
body:not(.lt) .full-logo{background:#fbf6f0;border-radius:1.4em;padding:1.4em;box-shadow:0 .5em 1.5em rgba(0,0,0,.35)}
body:not(.lt) .big-logo{background:#fbf6f0;border-radius:1.4em;padding:1.2em;box-shadow:0 .5em 1.5em rgba(0,0,0,.35)}
.k-intro h2,.k-outro h2{margin-bottom:.15em}
body:not(.lt) .logo.img img,body:not(.lt) #wm img{filter:none}
#wm{position:absolute;inset:0;display:grid;place-items:center;pointer-events:none}#wm img{height:72%;opacity:.05}
/* الثيم العنابي الفاتح (يناسب شعار المعهد) */
body.lt{background:#fbf6f0;color:#3a0d14}
body.lt #bg{background:radial-gradient(60% 65% at 85% 0%,rgba(158,27,50,.13) 0,transparent 60%),radial-gradient(48% 55% at 5% 100%,rgba(176,137,72,.16) 0,transparent 55%)}
body.lt #wm img{opacity:.07}
body.lt .top p,body.lt .slide p,body.lt .s-none,body.lt .ring span,body.lt .empty{color:#6b4a4f}
body.lt .logo{background:linear-gradient(135deg,#9e1b32,#6b0f1f);color:#fff}body.lt .logo.img{background:#fff;border:1px solid #ead9cf}
body.lt .cnt{background:#fff;border-color:#ead9cf;color:#7a1427}
body.lt .num{color:#9e1b32}
body.lt .t-blue,body.lt .t-vio,body.lt .t-red{--c1:linear-gradient(135deg,#a8243b,#6b0f1f);--c2:rgba(158,27,50,.35);--c3:#9e1b32}
body.lt .t-amb{--c1:linear-gradient(135deg,#c9a25a,#8a6a2c);--c2:rgba(176,137,72,.4);--c3:#8a6a2c}
body.lt .t-grn{--c1:linear-gradient(135deg,#2f8f5b,#1d6b42);--c2:rgba(47,143,91,.35);--c3:#1d6b42}
body.lt .bar{background:rgba(122,20,39,.12)}body.lt .bar i{background:linear-gradient(90deg,#9e1b32,#c9a25a)}
body.lt .dots span{background:rgba(122,20,39,.18)}body.lt .dots span.on{background:#9e1b32}body.lt .dots span.done{background:rgba(158,27,50,.45)}
body.lt .copy{color:rgba(90,40,48,.6)}
body.lt .pg{background:#fff;color:#9e1b32}
body.lt .ring .rb{stroke:rgba(122,20,39,.1)}
body.lt .sc,body.lt .dr,body.lt .nd,body.lt .ne{background:#fff;border:1px solid #ead9cf;box-shadow:0 .3em 1em rgba(122,20,39,.06)}
body.lt .ne{background:#fbf3ec}
body.lt .sc-h span,body.lt .dr span,body.lt .ne span,body.lt .chips small,body.lt .pp-r em,body.lt .pp-n,body.lt .dn-n span{color:#7d6065}
body.lt .stg i{background:#f4ece6;color:#8b6f74}body.lt .stg i.done{background:#dcf2e4;color:#1d6b42}body.lt .stg i.progress{background:#f8ead0;color:#8a5a12}
body.lt .due.ok{background:#f3e3e6;color:#7a1427}body.lt .due.warn{background:#f8ead0;color:#8a5a12}body.lt .due.late{background:#f9d6d6;color:#9b1c1c}
body.lt .nd h4{color:#9e1b32}body.lt .dn-n b,body.lt .pp-big b{color:#1d6b42}
body.lt .chips span{background:#e7f5ec;border-color:#b7e0c6;color:#1d4d33}
body.lt .pp-big em{background:#f3e3e6;color:#7a1427}body.lt .pp-b{background:rgba(122,20,39,.1)}
body.lt .sc.full{border-color:#9bd3b0;background:#effaf3}
</style></head><body class="${cfg.theme === 'light' ? 'lt' : ''} ${cfg.showHeader ? 'has-top' : ''}">
<div id="bgw"><div id="bg"></div></div>
${cfg.logo && cfg.watermark ? `<div id="wm"><img src="${cfg.logo}" alt=""></div>` : ''}
${cfg.showHeader ? `<div class="top">${cfg.logo ? `<div class="logo img"><img src="${cfg.logo}" alt=""></div>` : '<div class="logo"><b>ك</b></div>'}<div><h1>${e(cfg.header || '')}</h1><p>${e(cfg.introTitle || '')}</p></div><div class="sp"></div>${cfg.showCounter ? '<div class="cnt" id="cnt"></div>' : ''}</div>` : ''}
${slides || '<div class="empty">لا توجد عبارات مختارة للعرض</div>'}
${cfg.showBar ? `<div class="foot"><div class="dots" id="dots">${'<span></span>'.repeat(total)}</div><div class="bar"><i id="bar"></i></div></div>` : ''}
<div class="copy">${e(COPYRIGHT)}</div>
<script>
(function(){
var S=[].slice.call(document.querySelectorAll('.slide')),D=[].slice.call(document.querySelectorAll('#dots span')),
 cnt=document.getElementById('cnt'),bar=document.getElementById('bar'),bg=document.getElementById('bg'),T=${total},N=S.length,off=0,t0=performance.now(),
 DU=S.map(function(s){return +s.getAttribute('data-s')||2}),ST=[],cyc=0;
DU.forEach(function(d){ST.push(cyc);cyc+=d});
function at(tt){var k=0;while(k<N-1&&tt>=ST[k+1])k++;return k}
function ease(x){x=Math.max(0,Math.min(1,x));return 1-Math.pow(1-x,3)}
function frame(){
 var now=performance.now();if(!N)return;var t=Math.max(0,(now-t0)/1000+off);
 var tt=t%cyc,k=at(tt),SEG=DU[k],lt=tt-ST[k],inn=ease(lt/.4),out=1-ease((lt-(SEG-.3))/.3),ie=ease(lt/.5);
 for(var i=0;i<N;i++){var el=S[i];if(i!==k){el.style.opacity=0;continue}
  el.style.opacity=Math.min(inn,out);el.style.transform='translateY('+((1-inn)*4-(1-out)*3)+'vh) scale('+(.96+.04*inn)+')';
  var ic=el.querySelector('.ic');if(ic)ic.style.transform='scale('+(.6+.4*ie)+') rotate('+((1-ie)*-12)+'deg)'}
 var wm=document.getElementById('wm');if(wm)wm.style.opacity=S[k].className.indexOf('k-logo')>=0?0:1;
 var n=+S[k].getAttribute('data-n'),last=S[k].className.indexOf('k-outro')>=0;
 for(var j=0;j<D.length;j++)D[j].className=(j===n-1)?'on':((n&&j<n-1)||last?'done':'');
 if(cnt)cnt.textContent=n?n+' / '+T:'${e(cfg.introIcon || '📜')}';
 if(bar)bar.style.width=(tt/cyc*100)+'%';
 bg.style.transform='translate('+Math.sin(t/4)*3+'%,'+Math.cos(t/5)*3+'%)';
 requestAnimationFrame(frame)}
requestAnimationFrame(frame);
/* تصغير محتوى الإحصائية تلقائياً حتى لا يتداخل مع العنوان أو الشريط السفلي */
function fitStats(){[].forEach.call(document.querySelectorAll('.sb'),function(sb){var i=sb.firstElementChild;if(!i)return;i.style.transform='';
 var r=Math.min(1,(sb.clientHeight-4)/Math.max(1,i.scrollHeight),sb.clientWidth/Math.max(1,i.scrollWidth));if(r<1)i.style.transform='scale('+r.toFixed(3)+')'})}
fitStats();window.addEventListener('resize',fitStats);if(document.fonts&&document.fonts.ready)document.fonts.ready.then(fitStats);setTimeout(fitStats,1500);
/* اللمس أو النقر: الانتقال للعبارة التالية فقط */
document.addEventListener('click',function(){if(!N)return;var t=Math.max(0,(performance.now()-t0)/1000+off),tt=t%cyc,k=at(tt);off+=ST[k]+DU[k]-tt});
document.addEventListener('dblclick',function(){if(!document.fullscreenElement&&document.documentElement.requestFullscreen)document.documentElement.requestFullscreen().catch(function(){})});
document.addEventListener('keydown',function(ev){if(ev.key==='f'||ev.key==='F')document.documentElement.requestFullscreen().catch(function(){})});
document.addEventListener('contextmenu',function(ev){ev.preventDefault()});
})();
</script></body></html>`;
  },

  /** عرض بملء الشاشة داخل الموقع */
  play(cfg) {
    const ov = document.createElement('div');
    ov.className = 'rs-play';
    ov.innerHTML = `<iframe title="عرض قواعد التصحيح"></iframe><button class="rs-x" aria-label="إغلاق">✕ إغلاق (Esc)</button>`;
    ov.querySelector('iframe').srcdoc = Rules.doc(cfg, Rules.snapshot(App.state));
    let closed = false;
    const close = () => {
      if (closed) return; closed = true;
      document.removeEventListener('keydown', key, true);
      document.removeEventListener('fullscreenchange', fs);
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
      ov.remove();
    };
    const key = e => { if (e.key === 'Escape') { e.preventDefault(); close(); } };
    // Esc في وضع ملء الشاشة يلتقطه المتصفح نفسه ويخرج من ملء الشاشة: عندها نغلق العرض أيضاً
    const fs = () => { if (!document.fullscreenElement) close(); };
    ov.querySelector('.rs-x').onclick = close;
    document.addEventListener('keydown', key, true);
    document.addEventListener('fullscreenchange', fs);
    // الضغط على Esc والتركيز داخل إطار العرض
    const fr = ov.querySelector('iframe');
    fr.addEventListener('load', () => { try { fr.contentDocument.addEventListener('keydown', key, true); } catch (e) {} });
    document.body.appendChild(ov);
    if (ov.requestFullscreen) ov.requestFullscreen().catch(() => {});
  },

  download(cfg) {
    U.download('شاشة-قواعد-التصحيح.html', Rules.doc(cfg, Rules.snapshot(App.state)), 'text/html;charset=utf-8');
    UI.toast('تم تنزيل ملف العرض — افتحه على حاسوب الشاشة', 'ok');
  },

  pickIcon(current) {
    return UI.modal({
      title: 'اختيار الأيقونة', icon: '🎨',
      body: `<div class="rs-icons">${Rules.ICONS.map(i => `<button type="button" class="${i === current ? 'on' : ''}" data-i="${i}">${i}</button>`).join('')}</div>
        <label class="field"><span>أو اكتب/الصق أي رمز تعبيري</span><input class="rs-own" maxlength="8" value="${val(current)}"></label>`,
      buttons: [{ id: null, label: 'إلغاء' }, { id: 'ok', label: 'اعتماد', cls: 'primary', collect: w => w.querySelector('.rs-own').value.trim() }],
      onOpen: (w, close) => w.querySelector('.rs-icons').addEventListener('click', e => {
        const b = e.target.closest('[data-i]'); if (b) close(b.dataset.i);
      }),
    });
  },
};

/* ======================= صفحة شاشة القواعد ======================= */
Views.rules = el => {
  const st = App.state, cfg = st.rulesShow;
  const shown = cfg.rules.filter(r => r.show).length;
  const allSlides = Rules.slides(cfg, Rules.snapshot(st)), secs = allSlides.reduce((a, x) => a + x.sec, 0);
  const nStats = cfg.stats.filter(x => x.show).length;
  const sw = (path, on, label) => `<label class="rs-sw"><input type="checkbox" data-path="rulesShow.${path}" data-label="${label}" ${on ? 'checked' : ''}><span></span><b>${label}</b></label>`;
  const tone = (path, v) => `<select class="rs-tone" data-path="${path}" data-label="لون العبارة">${Rules.TONES.map(([k, l]) => `<option value="${k}" ${k === v ? 'selected' : ''}>${l}</option>`).join('')}</select>`;

  el.innerHTML = `
  <div class="rs-hero">
    <div class="rs-prev"><iframe title="معاينة" tabindex="-1"></iframe></div>
    <div class="rs-side">
      <h2>📺 شاشة قواعد التصحيح</h2>
      <p class="muted">تُعرض العبارات المختارة واحدة تلو الأخرى بحركة هادئة، وتتكرر تلقائياً. لمس الشاشة ينقل إلى العبارة التالية فقط.</p>
      <div class="rs-stats"><span><b>${shown}</b> عبارة ظاهرة</span><span><b>${nStats}</b> إحصائية</span><span><b>${secs >= 60 ? Math.floor(secs / 60) + ':' + String(Math.round(secs % 60)).padStart(2, '0') : Math.round(secs)}</b> ${secs >= 60 ? 'دقيقة' : 'ث'} للدورة</span></div>
      <div class="row-btns">
        <button class="btn primary" data-act="play">▶ تشغيل بملء الشاشة</button>
        <button class="btn" data-act="dl">⬇ تنزيل ملف العرض للشاشة</button>
      </div>
      ${RulesScreen.card()}
    </div>
  </div>

  <div class="grid two">
    <div class="card"><h3>مدة العرض وما يظهر</h3>
      <label class="field"><span>مدة كل عبارة (بالثواني)</span>
        <div class="rs-secs">${[2, 3, 5, 8, 10].map(s => `<button class="btn sm ${Number(cfg.seconds) === s ? 'primary' : ''}" data-act="secs" data-s="${s}">${s} ث</button>`).join('')}
        <input type="number" min="1" max="60" step="0.5" data-type="number" data-path="rulesShow.seconds" data-label="مدة كل عبارة" value="${val(cfg.seconds)}"></div></label>
      <div class="rs-sws">
        ${sw('showHeader', cfg.showHeader, 'الشريط العلوي (العنوان)')}
        ${sw('showCounter', cfg.showCounter, 'عدّاد العبارات (3 / 10)')}
        ${sw('showNum', cfg.showNum, '«القاعدة 3 من 10» فوق العنوان')}
        ${sw('showText', cfg.showText, 'نص الشرح تحت العنوان')}
        ${sw('showBar', cfg.showBar, 'شريط التقدّم والنقاط')}
      </div>
      <label class="field"><span>عنوان الشريط العلوي</span><input data-path="rulesShow.header" data-label="عنوان الشاشة" value="${val(cfg.header)}"></label>
    </div>
    <div class="card"><h3>البداية والختام</h3>
      ${[['intro', 'عبارة البداية'], ['outro', 'عبارة الختام']].map(([k, l]) => `<div class="rs-io ${cfg[k] ? '' : 'off'}">
        <div class="rs-io-h">${sw(k, cfg[k], 'إظهار ' + l)}<button class="rs-icb" data-act="icon" data-k="${k}Icon" title="تغيير الأيقونة">${U.esc(cfg[k + 'Icon'])}</button></div>
        <input data-path="rulesShow.${k}Title" data-label="عنوان ${l}" value="${val(cfg[k + 'Title'])}" placeholder="العنوان">
        <textarea rows="2" data-path="rulesShow.${k}Text" data-label="نص ${l}" placeholder="النص">${val(cfg[k + 'Text'])}</textarea></div>`).join('')}
    </div>
  </div>

  <div class="card"><h3>الشعار والمظهر</h3>
    <div class="rs-look">
      <div class="rs-logo">${cfg.logo ? `<img src="${cfg.logo}" alt="الشعار">` : '<span class="muted">لا يوجد شعار</span>'}</div>
      <div class="rs-look-b">
        <div class="row-btns"><label class="btn">رفع شعار للشاشة<input type="file" accept="image/*" id="rs-logo-in" hidden></label>
          ${st.header && st.header.logo ? '<button class="btn ghost" data-act="logoHdr">استخدام شعار الترويسة</button>' : ''}
          ${cfg.logo ? '<button class="btn ghost" style="color:#b91c1c" data-act="logoDel">🗑 حذف الشعار</button>' : ''}</div>
        <p class="muted small">${cfg.logoSlide ? 'يظهر الشعار كاملاً في منتصف الشاشة في أول شريحة' : 'يظهر الشعار كبيراً في عبارتي البداية والختام'}، وصغيراً في الشريط العلوي${cfg.watermark ? '، وخفيفاً جداً في خلفية كل الشرائح' : ''}. الصورة تظهر كاملة دون قص. ويُطبَّق هذا كله أيضاً على «شاشة العرض» الخاصة بالكنترول.</p>
        <div class="rs-themes">
          <button class="rs-theme dk ${cfg.theme !== 'light' ? 'on' : ''}" data-act="theme" data-v="dark"><i></i>داكن أزرق</button>
          <button class="rs-theme lt ${cfg.theme === 'light' ? 'on' : ''}" data-act="theme" data-v="light"><i></i>فاتح عنابي (يناسب شعار المعهد)</button>
        </div>
        <div class="rs-sws">${sw('logoSlide', cfg.logoSlide, 'شريحة للشعار وحده كاملاً في منتصف الشاشة (أول العرض)')}${sw('watermark', cfg.watermark, 'الشعار خفيفاً في خلفية الشرائح')}</div>
      </div>
    </div>
  </div>

  <div class="card"><h3>الإحصاءات المعروضة (${cfg.stats.length})</h3>
    <p class="muted">تُحسب تلقائياً من «إنجاز المواد» و«جداول الامتحانات» وتتحدّث على الشاشة بعد كل حفظ. لا تظهر فيها أي أسماء.</p>
    <div class="rs-sopt">
      <label class="field"><span>مدة كل إحصائية (بالثواني)</span><div class="rs-secs">${[5, 8, 10, 15].map(x => `<button class="btn sm ${Number(cfg.statSeconds) === x ? 'primary' : ''}" data-act="ssecs" data-s="${x}">${x} ث</button>`).join('')}
        <input type="number" min="2" max="120" step="1" data-type="number" data-path="rulesShow.statSeconds" data-label="مدة كل إحصائية" value="${val(cfg.statSeconds)}"></div></label>
      <label class="field"><span>مكانها في العرض</span><select data-path="rulesShow.statsPos" data-label="مكان الإحصاءات">
        <option value="after" ${cfg.statsPos !== 'before' ? 'selected' : ''}>بعد القواعد</option><option value="before" ${cfg.statsPos === 'before' ? 'selected' : ''}>قبل القواعد</option></select></label>
    </div>
    <div class="rs-stages"><b>المراحل التي تظهر في الإحصاءات:</b>
      <span class="rs-stage on">✓ التصحيح <small>(دائماً)</small></span>
      <label class="rs-stage ${cfg.showAudit ? 'on' : ''}"><input type="checkbox" data-path="rulesShow.showAudit" data-label="إظهار التدقيق في الإحصاءات" ${cfg.showAudit ? 'checked' : ''}> التدقيق</label>
      <label class="rs-stage ${cfg.showRecord ? 'on' : ''}"><input type="checkbox" data-path="rulesShow.showRecord" data-label="إظهار الرصد في الإحصاءات" ${cfg.showRecord ? 'checked' : ''}> الرصد</label>
      <small class="muted">إذا ألغيت مرحلة تختفي من «نسبة الإنجاز» و«عدد الأوراق» و«لوحة المتابعة»، وتُعدّ المادة مكتملة بانتهاء المراحل الظاهرة فقط.</small></div>
    <div class="rs-list">${cfg.stats.map((x, i) => { const T = Rules.STAT_TYPES[x.type]; const P = `rulesShow.stats#${x.id}`; return `<div class="rs-item t-${U.esc(x.tone)} ${x.show ? '' : 'off'}">
      <div class="rs-ord"><button class="icon-btn" data-act="sup" data-id="${x.id}" ${i ? '' : 'disabled'} title="أعلى">▲</button><b>${i + 1}</b>
        <button class="icon-btn" data-act="sdown" data-id="${x.id}" ${i < cfg.stats.length - 1 ? '' : 'disabled'} title="أسفل">▼</button></div>
      <button class="rs-icb" data-act="sicon" data-id="${x.id}" title="تغيير الأيقونة">${U.esc(x.icon)}</button>
      <div class="rs-txt"><div class="rs-th"><input class="rs-ttl" data-path="${P}.title" data-label="عنوان الإحصائية" value="${val(x.title)}" placeholder="العنوان"><span class="rs-type">${T[0]}</span></div>
        ${x.type === 'custom' ? `<div class="rs-cu"><input data-path="${P}.value" data-label="الرقم" value="${val(x.value)}" placeholder="الرقم"><input data-path="${P}.label" data-label="وصف الرقم" value="${val(x.label)}" placeholder="الوصف"></div>`
        : x.type === 'message' ? `<textarea rows="2" data-path="${P}.text" data-label="نص الرسالة" placeholder="نص الرسالة">${val(x.text)}</textarea>`
        : x.type === 'board' ? `<label class="rs-sw"><input type="checkbox" data-path="${P}.openOnly" data-label="غير المكتملة فقط" ${x.openOnly ? 'checked' : ''}><span></span><b>المواد غير المكتملة فقط</b></label>`
        : x.type === 'next' ? `<label class="rs-inl">عدد الأيام <select data-type="number" data-path="${P}.days" data-label="عدد الأيام">${[1, 2, 3, 4, 5].map(d => `<option ${Number(x.days) === d ? 'selected' : ''}>${d}</option>`).join('')}</select></label>`
        : `<small class="muted">${T[3]}</small>`}</div>
      <div class="rs-ctl">
        <label class="rs-sw" title="إظهار في الشاشة"><input type="checkbox" data-path="${P}.show" data-label="إظهار الإحصائية" ${x.show ? 'checked' : ''}><span></span><b>${x.show ? 'تظهر' : 'مخفية'}</b></label>
        ${tone(`${P}.tone`, x.tone)}
        <button class="icon-btn rs-del" data-act="sdel" data-id="${x.id}" title="حذف">🗑</button></div>
    </div>`; }).join('') || emptyState('لا توجد إحصاءات — أضف واحدة.')}</div>
    <div class="row-btns"><button class="btn primary" data-act="sadd">＋ إضافة إحصائية</button></div>
  </div>

  <div class="card"><h3>العبارات المعروضة (${cfg.rules.length})</h3>
    <p class="muted">أطفئ مفتاح العبارة لإخفائها من الشاشة دون حذفها. اضغط الأيقونة لتغييرها، واستخدم الأسهم لتغيير الترتيب.</p>
    <div class="rs-list">${cfg.rules.map((r, i) => `<div class="rs-item t-${U.esc(r.tone)} ${r.show ? '' : 'off'}">
      <div class="rs-ord"><button class="icon-btn" data-act="up" data-id="${r.id}" ${i ? '' : 'disabled'} title="أعلى">▲</button><b>${i + 1}</b>
        <button class="icon-btn" data-act="down" data-id="${r.id}" ${i < cfg.rules.length - 1 ? '' : 'disabled'} title="أسفل">▼</button></div>
      <button class="rs-icb" data-act="icon" data-id="${r.id}" title="تغيير الأيقونة">${U.esc(r.icon)}</button>
      <div class="rs-txt"><input class="rs-ttl" data-path="rulesShow.rules#${r.id}.title" data-label="عنوان العبارة" value="${val(r.title)}" placeholder="عنوان العبارة">
        <textarea rows="2" data-path="rulesShow.rules#${r.id}.text" data-label="نص العبارة" placeholder="الشرح (اختياري)">${val(r.text)}</textarea></div>
      <div class="rs-ctl">
        <label class="rs-sw" title="إظهار في الشاشة"><input type="checkbox" data-path="rulesShow.rules#${r.id}.show" data-label="إظهار العبارة" ${r.show ? 'checked' : ''}><span></span><b>${r.show ? 'تظهر' : 'مخفية'}</b></label>
        ${tone(`rulesShow.rules#${r.id}.tone`, r.tone)}
        <button class="icon-btn rs-del" data-act="del" data-id="${r.id}" title="حذف">🗑</button></div>
    </div>`).join('') || emptyState('لا توجد عبارات بعد.')}</div>
    <div class="row-btns"><button class="btn primary" data-act="add">＋ إضافة عبارة</button>
      <button class="btn" data-act="all" data-v="1">إظهار الكل</button><button class="btn" data-act="all" data-v="">إخفاء الكل</button>
      <button class="btn" data-act="reset">↺ استعادة العبارات المقترحة</button></div>
  </div>`;

  el.querySelector('.rs-prev iframe').srcdoc = Rules.doc(cfg, Rules.snapshot(st));
  bindPaths(el);
  const R = (st, id) => st.rulesShow.rules.find(r => r.id === id);
  const move = (id, d) => App.mutate('تغيير ترتيب العبارات', st => {
    const a = st.rulesShow.rules, i = a.findIndex(r => r.id === id), j = i + d;
    if (i < 0 || j < 0 || j >= a.length) return false;
    [a[i], a[j]] = [a[j], a[i]];
  });
  const X = (st, id) => st.rulesShow.stats.find(x => x.id === id);
  const smove = (id, d) => App.mutate('تغيير ترتيب الإحصاءات', st => {
    const a = st.rulesShow.stats, i = a.findIndex(x => x.id === id), j = i + d;
    if (i < 0 || j < 0 || j >= a.length) return false;
    [a[i], a[j]] = [a[j], a[i]];
  });
  const lin = U.$('#rs-logo-in', el);
  if (lin) lin.onchange = async e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    const data = await Rules.clearWhite(await resizeImage(f, 700)); App.mutate('شعار شاشة قواعد التصحيح', st => { st.rulesShow.logo = data; }); };
  onAct(el, Object.assign({}, RulesScreen.acts, {
    logoHdr: async () => { const data = await Rules.clearWhite(App.state.header.logo); App.mutate('شعار شاشة قواعد التصحيح', st => { st.rulesShow.logo = data; }); },
    logoDel: () => App.mutate('حذف شعار شاشة القواعد', st => { st.rulesShow.logo = ''; }),
    theme: d => App.mutate('مظهر شاشة قواعد التصحيح', st => { if (st.rulesShow.theme === d.v) return false; st.rulesShow.theme = d.v; }),
    ssecs: d => App.mutate('مدة كل إحصائية', st => { if (st.rulesShow.statSeconds === Number(d.s)) return false; st.rulesShow.statSeconds = Number(d.s); }),
    sup: d => smove(d.id, -1),
    sdown: d => smove(d.id, 1),
    sicon: async d => {
      const cur = X(App.state, d.id).icon, v = await Rules.pickIcon(cur);
      if (v && v !== cur) App.mutate('تغيير أيقونة الإحصائية', st => { X(st, d.id).icon = v; });
    },
    sdel: async d => {
      const x = X(App.state, d.id);
      if (!(await UI.confirm(`حذف الإحصائية «${x.title}»؟ (لإخفائها مؤقتاً أطفئ مفتاحها بدل الحذف)`, 'حذف إحصائية', 'حذف', true))) return;
      App.mutate('حذف إحصائية', st => { st.rulesShow.stats = st.rulesShow.stats.filter(z => z.id !== d.id); });
    },
    sadd: async () => {
      const type = await UI.modal({ title: 'إضافة إحصائية', icon: '📊', wide: true,
        body: `<div class="rs-types">${Object.entries(Rules.STAT_TYPES).map(([k, T]) => `<button type="button" data-t="${k}" class="t-${T[2]}"><i>${T[1]}</i><b>${T[0]}</b><small>${T[3]}</small></button>`).join('')}</div>`,
        buttons: [{ id: null, label: 'إلغاء' }],
        onOpen: (w, close) => w.querySelector('.rs-types').addEventListener('click', e => { const b = e.target.closest('[data-t]'); if (b) close(b.dataset.t); }),
      });
      if (!type) return;
      App.mutate('إضافة إحصائية: ' + Rules.STAT_TYPES[type][0], st => { st.rulesShow.stats.push(Rules.newStat(type)); });
    },
    play: () => Rules.play(App.state.rulesShow),
    dl: () => Rules.download(App.state.rulesShow),
    secs: d => App.mutate('مدة كل عبارة', st => { if (st.rulesShow.seconds === Number(d.s)) return false; st.rulesShow.seconds = Number(d.s); }),
    up: d => move(d.id, -1),
    down: d => move(d.id, 1),
    icon: async d => {
      const cur = d.id ? R(App.state, d.id).icon : App.state.rulesShow[d.k];
      const v = await Rules.pickIcon(cur);
      if (!v || v === cur) return;
      App.mutate('تغيير الأيقونة', st => { if (d.id) R(st, d.id).icon = v; else st.rulesShow[d.k] = v; });
    },
    del: async d => {
      const r = R(App.state, d.id);
      if (!(await UI.confirm(`حذف العبارة «${r.title || 'بلا عنوان'}»؟ (لإخفائها مؤقتاً أطفئ مفتاحها بدل الحذف)`, 'حذف عبارة', 'حذف', true))) return;
      App.mutate('حذف عبارة', st => { st.rulesShow.rules = st.rulesShow.rules.filter(x => x.id !== d.id); });
    },
    add: () => App.mutate('إضافة عبارة', st => { st.rulesShow.rules.push({ id: U.uid(), icon: '📌', tone: 'blue', title: 'عبارة جديدة', text: '', show: true }); })
      .then(ok => { if (ok) setTimeout(() => { const x = U.$$('.rs-ttl', el).pop(); if (x) { x.focus(); x.select(); } }, 60); }),
    all: d => App.mutate(d.v ? 'إظهار كل العبارات' : 'إخفاء كل العبارات', st => { st.rulesShow.rules.forEach(r => { r.show = !!d.v; }); }),
    reset: async () => {
      if (!(await UI.confirm('ستُضاف العبارات العشر المقترحة بدل العبارات الحالية. هل تريد المتابعة؟', 'استعادة العبارات المقترحة', 'استعادة', true))) return;
      App.mutate('استعادة العبارات المقترحة', st => { st.rulesShow.rules = Rules.defaults().rules; });
    },
  }));
};

/* ======================= رابط شاشة غرفة التصحيح ======================= */
/* ‎?screen=rules&server=رابط-الخادم‎ — يعمل مع السكربت الحالي دون أي تحديث:
   يُسجَّل الدخول مرة واحدة على حاسوب الشاشة، ثم تُعرض الشاشة وحدها وتتحدّث كل دقيقة.
   مفاتيح التخزين منفصلة عن الموقع، فلا يتأثر الموقع لو فُتح على الحاسوب نفسه. */
const RulesScreen = {
  rev: null, day: null, server: '', timer: null,
  K: { token: 'scr_token', cache: 'scr_cache', dev: 'scr_device' },
  devId() { let id = LS.get(RulesScreen.K.dev, ''); if (!id) { id = 'scr-' + U.uid() + U.uid(); LS.set(RulesScreen.K.dev, id); } return id; },
  async call(action, data) {
    const body = Object.assign({ action, token: LS.get(RulesScreen.K.token, ''), deviceId: RulesScreen.devId(), deviceName: 'شاشة غرفة التصحيح', version: APP_VERSION }, data || {});
    if (RulesScreen.server === 'demo') return Mock.handle(body);
    const r = await fetch(RulesScreen.server, { method: 'POST', body: JSON.stringify(body), headers: { 'Content-Type': 'text/plain;charset=utf-8' }, redirect: 'follow' });
    return r.json();
  },
  msg(html) {
    RulesScreen.rev = null;
    document.body.innerHTML = `<div class="dsp-msg"><div class="logo-dot">ك</div>${html}</div>`;
  },
  login(err) {
    RulesScreen.msg(`<h2>شاشة قواعد التصحيح</h2><p class="dsp-sub">سجّل الدخول مرة واحدة على هذا الحاسوب ببريد الكنترول وكلمة مروره، وبعدها تفتح الشاشة مباشرة في كل مرة.</p>
      <form class="dsp-form" onsubmit="return false"><input id="s-email" type="email" dir="ltr" placeholder="إيميل الكنترول" autocomplete="username">
      <input id="s-pw" type="password" dir="ltr" placeholder="كلمة المرور" autocomplete="current-password">
      <button class="btn primary" id="s-go">دخول وعرض الشاشة</button><p class="dsp-err">${U.esc(err || '')}</p></form><small class="dsp-copy">${U.esc(COPYRIGHT)}</small>`);
    const go = async () => {
      const e = document.querySelector('.dsp-err'); e.textContent = 'جارٍ الدخول…';
      try {
        const r = await RulesScreen.call('login', { email: U.$('#s-email').value.trim(), password: U.$('#s-pw').value });
        if (!r.ok) { e.textContent = r.error || 'تعذّر الدخول'; return; }
        LS.set(RulesScreen.K.token, r.token); RulesScreen.tick();
      } catch (x) { e.textContent = 'تعذّر الاتصال بالخادم. تأكد من الإنترنت.'; }
    };
    U.$('#s-go').onclick = go;
    U.$('#s-pw').onkeydown = ev => { if (ev.key === 'Enter') go(); };
  },
  show(state) {
    const st = Model.normalize(state);
    let fr = document.getElementById('dsp');
    if (!fr) { document.body.innerHTML = '<iframe id="dsp" title="شاشة قواعد التصحيح"></iframe>'; fr = document.getElementById('dsp'); }
    RulesScreen.day = U.today();
    fr.srcdoc = Rules.doc(st.rulesShow, Rules.snapshot(st));
  },
  async tick() {
    if (!LS.get(RulesScreen.K.token, '')) return RulesScreen.login();
    const cache = LS.get(RulesScreen.K.cache, null);
    try {
      const res = await RulesScreen.call('getState', { rev: RulesScreen.rev == null ? -1 : RulesScreen.rev });
      if (res && res.auth === false) { LS.del(RulesScreen.K.token); LS.del(RulesScreen.K.cache); return RulesScreen.login('توقف هذا الرابط لأن الجهاز الذي نُسخ منه سجّل الخروج. انسخ الرابط من جديد من صفحة «شاشة قواعد التصحيح» في الموقع وافتحه هنا.'); }
      if (res && res.ok) {
        if (res.state) { LS.set(RulesScreen.K.cache, { rev: res.rev, state: res.state }); RulesScreen.rev = res.rev; RulesScreen.show(res.state); }
        else if (RulesScreen.day !== U.today() && cache) RulesScreen.show(cache.state); // يوم جديد: تُعاد الإحصاءات والمواعيد
      }
    } catch (e) {
      if (RulesScreen.rev == null && !cache) RulesScreen.msg('<p>جارٍ الاتصال بالخادم… سيُعاد المحاولة تلقائياً كل دقيقة.</p>');
    }
  },
  run(server, k) {
    document.title = 'شاشة قواعد التصحيح';
    document.body.className = 'dsp-mode';
    RulesScreen.server = server === 'demo' ? 'demo' : App.normServer(server);
    if (!(RulesScreen.server === 'demo' || App.INVITE_RE.test(RulesScreen.server))) return RulesScreen.msg('<p>رابط الشاشة ناقص أو غير صحيح — انسخه من جديد من صفحة «شاشة قواعد التصحيح» في الموقع.</p>');
    if (LS.get('scr_server', '') !== RulesScreen.server) { LS.del(RulesScreen.K.token); LS.del(RulesScreen.K.cache); LS.set('scr_server', RulesScreen.server); }
    // الرابط يحمل مفتاح الدخول: تفتح الشاشة مباشرة دون بريد أو كلمة مرور، ثم يُخفى المفتاح من شريط العنوان
    if (k) {
      if (LS.get(RulesScreen.K.token, '') !== k) { LS.set(RulesScreen.K.token, k); LS.del(RulesScreen.K.cache); }
      RulesScreen.fromLink = true;
      history.replaceState(null, '', location.pathname + '?screen=rules&server=' + (RulesScreen.server === 'demo' ? 'demo' : encodeURIComponent(RulesScreen.server)));
    }
    const c = LS.get(RulesScreen.K.cache, null);
    if (c && LS.get(RulesScreen.K.token, '')) { RulesScreen.rev = c.rev; RulesScreen.show(c.state); } // آخر نسخة فوراً حتى دون إنترنت
    RulesScreen.tick();
    RulesScreen.timer = setInterval(RulesScreen.tick, 60000);
    // Ctrl+Shift+L: تسجيل خروج الشاشة
    document.addEventListener('keydown', e => { if (e.ctrlKey && e.shiftKey && (e.key === 'L' || e.key === 'l')) { RulesScreen.call('logout').catch(() => {}); LS.del(RulesScreen.K.token); LS.del(RulesScreen.K.cache); RulesScreen.login(); } });
    const wake = () => { if (navigator.wakeLock) navigator.wakeLock.request('screen').catch(() => {}); };
    wake(); document.addEventListener('visibilitychange', () => { if (!document.hidden) wake(); });
  },
  url() { return location.origin + location.pathname + '?screen=rules&server=' + (Api.url === 'demo' ? 'demo' : encodeURIComponent(Api.url)) + '&k=' + encodeURIComponent(Api.token || ''); },
  card() {
    const u = RulesScreen.url();
    return `<div class="rs-link on"><b>🔗 رابط شاشة غرفة التصحيح</b>
      <p>انسخه وافتحه على حاسوب الشاشة بأي متصفح، فتظهر الشاشة <strong>مباشرة دون بريد ولا كلمة مرور</strong>، وتتحدّث تلقائياً كل دقيقة بعد أي حفظ هنا.</p>
      <p class="small">⚠ لا ترسله لغير حاسوب الشاشة. وإذا سجّلت الخروج من هذا الجهاز يتوقف الرابط، فانسخه من جديد.</p>
      <input dir="ltr" readonly value="${U.esc(u)}" onclick="this.select()">
      <div class="row-btns"><button class="btn sm primary" data-act="scrCopy">نسخ الرابط</button><a class="btn sm" target="_blank" rel="noopener" href="${U.esc(u)}">فتح</a></div></div>`;
  },
  acts: {
    scrCopy: () => { const u = RulesScreen.url(); (navigator.clipboard ? navigator.clipboard.writeText(u) : Promise.reject()).then(() => UI.toast('تم نسخ رابط الشاشة', 'ok'), () => UI.alert(u, 'رابط الشاشة')); },
  },
};

/* ======================= صفحة «الشاشات» الموحّدة: شاشات اللجان + شاشة قواعد التصحيح + شاشة الكنترول ======================= */
Views.committeeScreens = Views.screens;
Views.rulesScreen = Views.rules;
const ScreensHub = {
  TABS: [['committees', 'شاشات اللجان', 'screens'], ['rules', 'شاشة قواعد التصحيح', 'rules'], ['control', 'شاشة الكنترول', 'dashboard']],
  tab() { const t = LS.get('screens_tab'); return ScreensHub.TABS.some(x => x[0] === t) ? t : 'committees'; },
  control(el) {
    const st = App.state, cfg = Slideshow.cfg(), R = st.rulesShow || {};
    const live = Slideshow.slides(), cyc = live.length * cfg.seconds;
    const n = v => U.arNum(v);
    const mmss = s => n(Math.floor(s / 60) + ':' + U.pad(s % 60));
    const sw = (path, on, label) => `<label class="rs-sw"><input type="checkbox" data-path="controlShow.${path}" data-label="${label}" ${on ? 'checked' : ''}><span></span><b>${label}</b></label>`;
    const liveKeys = live.map(x => x.k);
    const why = k => {
      if (!cfg.on[k]) return '';
      if (liveKeys.includes(k)) return '';
      return { logo: 'لا يوجد شعار', audit: 'التدقيق مخفي من المراحل', record: 'الرصد مخفي من المراحل', today: 'لا امتحانات اليوم', next: 'لا امتحانات قادمة',
        staffToday: 'لا امتحانات اليوم', message: 'اكتب نص الرسالة', days: 'لا أيام امتحانات' }[k] || 'لا بيانات';
    };
    el.innerHTML = `
    <div class="card ctl-hero">
      <div class="ctl-hero-t"><h3>شاشة الكنترول</h3>
        <p class="muted">شاشة إحصائية لغرفة الكنترول تعرض الإنجاز ومواعيد الامتحانات والمراقبين بشرائح متتابعة. تُفتح بزر «▶ شاشة العرض» أعلى الموقع أو من هنا، وتُغلق بتحريك الفأرة أو لمس الشاشة أو بزر Esc.</p></div>
      <div class="ctl-stats">
        <div class="ctl-stat"><b>${n(live.length)}</b><span>شريحة ظاهرة</span></div>
        <div class="ctl-stat"><b>${n(cfg.seconds)}</b><span>ثانية للشريحة</span></div>
        <div class="ctl-stat"><b>${mmss(cyc)}</b><span>دقيقة للدورة</span></div>
        <div class="ctl-stat"><b>${cfg.idleMin ? n(cfg.idleMin) : '—'}</b><span>${cfg.idleMin ? 'دقائق للتشغيل التلقائي' : 'التشغيل التلقائي متوقف'}</span></div>
      </div>
      <div class="row-btns"><button class="btn primary" data-act="ctlShow">▶ تشغيل شاشة الكنترول</button></div>
    </div>
    <div class="grid two">
      <div class="card"><h3>المعاينة</h3>
        <div class="ctl-pv"><div class="ctl-pv-in"></div></div>
        <div class="ctl-pv-nav"><button class="btn sm" data-act="pvPrev">→ السابقة</button><span class="ctl-pv-name"></span><button class="btn sm" data-act="pvNext">التالية ←</button></div>
      </div>
      <div class="card"><h3>التوقيت والتشغيل</h3>
        <label class="field"><span>مدة كل شريحة (ثانية)</span><input type="number" min="3" max="120" data-type="number" data-path="controlShow.seconds" data-label="مدة شريحة شاشة الكنترول" value="${cfg.seconds}"></label>
        <label class="field"><span>تشغيل تلقائي بعد خمول (دقيقة) — ٠ لإيقافه</span><input type="number" min="0" max="120" data-type="number" data-path="controlShow.idleMin" data-label="التشغيل التلقائي لشاشة الكنترول" value="${cfg.idleMin}"></label>
        <label class="field"><span>العنوان أعلى الشاشة (فارغ = عنوان الترويسة)</span><input data-path="controlShow.title" data-label="عنوان شاشة الكنترول" value="${val(cfg.title)}" placeholder="${val(st.header.title || 'نظام الكنترول')}"></label>
        <div class="ctl-sws">${sw('showClock', cfg.showClock, 'الساعة')}${sw('showDate', cfg.showDate, 'التاريخ')}${sw('showDots', cfg.showDots, 'نقاط الشرائح')}${sw('showHint', cfg.showHint, 'عبارة «حرّك الفأرة للعودة»')}</div>
      </div>
    </div>
    <div class="card"><h3>الشرائح وترتيبها</h3>
      <p class="muted small">فعّل ما تريد عرضه ورتّبه بالأسهم. الشريحة المفعّلة التي لا بيانات لها الآن تُتخطى تلقائياً.</p>
      <div class="ctl-list">${cfg.order.map((k, i) => { const K = Slideshow.KINDS.find(x => x[0] === k); const w = why(k); return `
        <div class="ctl-item ${cfg.on[k] ? '' : 'off'}">
          <label class="rs-sw"><input type="checkbox" data-path="controlShow.on.${k}" data-label="شريحة ${K[1]}" ${cfg.on[k] ? 'checked' : ''}><span></span></label>
          <div class="ctl-item-t"><b>${K[1]}</b><small>${K[2]}</small>${w ? `<em>لن تظهر الآن: ${w}</em>` : ''}</div>
          <div class="ctl-mv"><button class="btn sm ghost" data-act="up" data-k="${k}" ${i ? '' : 'disabled'} title="أعلى">▲</button><button class="btn sm ghost" data-act="down" data-k="${k}" ${i < cfg.order.length - 1 ? '' : 'disabled'} title="أسفل">▼</button></div>
        </div>`; }).join('')}</div>
    </div>
    <div class="grid two">
      <div class="card"><h3>الرسالة المخصصة</h3>
        <label class="field"><span>العنوان</span><input data-path="controlShow.msgTitle" data-label="عنوان رسالة شاشة الكنترول" value="${val(cfg.msgTitle)}"></label>
        <label class="field"><span>النص</span><textarea rows="3" data-path="controlShow.msgText" data-label="نص رسالة شاشة الكنترول">${val(cfg.msgText)}</textarea></label>
        <p class="muted small">تظهر عند تفعيل شريحة «رسالة مخصصة».</p>
      </div>
      <div class="card"><h3>الشعار والمظهر</h3>
        <div class="rs-themes">
          <button class="rs-theme dk ${R.theme !== 'light' ? 'on' : ''}" data-act="theme" data-v="dark"><i></i>داكن أزرق</button>
          <button class="rs-theme lt ${R.theme === 'light' ? 'on' : ''}" data-act="theme" data-v="light"><i></i>فاتح عنابي</button>
        </div>
        <div class="ctl-sws">${R.logo ? '' : '<span class="muted small">لا يوجد شعار بعد.</span>'}
          <label class="rs-sw"><input type="checkbox" data-path="rulesShow.watermark" data-label="العلامة المائية" ${R.watermark !== false ? 'checked' : ''}><span></span><b>الشعار خفيفاً في الخلفية</b></label>
          <label class="rs-sw"><input type="checkbox" data-path="rulesShow.showAudit" data-label="إظهار التدقيق" ${R.showAudit !== false ? 'checked' : ''}><span></span><b>مرحلة التدقيق</b></label>
          <label class="rs-sw"><input type="checkbox" data-path="rulesShow.showRecord" data-label="إظهار الرصد" ${R.showRecord !== false ? 'checked' : ''}><span></span><b>مرحلة الرصد</b></label></div>
        <button class="btn sm" data-act="ctlLook">🎨 رفع الشعار أو تغييره</button>
        <p class="muted small">الشعار والمظهر والمراحل مشتركة مع «شاشة قواعد التصحيح».</p>
      </div>
    </div>`;
    // المعاينة المصغرة (نفس الشاشة الحقيقية بمقياس مصغّر)
    let pi = 0;
    const box = el.querySelector('.ctl-pv'), inn = el.querySelector('.ctl-pv-in');
    const draw = () => {
      const m = Slideshow.markup(pi), s = Slideshow.slides();
      inn.className = 'ctl-pv-in ' + m.cls; inn.innerHTML = m.html;
      el.querySelector('.ctl-pv-name').textContent = `${s[((pi % s.length) + s.length) % s.length].name} (${n(((pi % s.length) + s.length) % s.length + 1)}/${n(s.length)})`;
    };
    const fit = () => { inn.style.transform = `scale(${box.clientWidth / 1280})`; };
    draw(); requestAnimationFrame(fit);
    new ResizeObserver(fit).observe(box);
    const move = (k, d) => App.mutate('ترتيب شرائح شاشة الكنترول', st2 => {
      const c = Slideshow.normalize(st2.controlShow); const i = c.order.indexOf(k), j = i + d;
      if (i < 0 || j < 0 || j >= c.order.length) return false;
      [c.order[i], c.order[j]] = [c.order[j], c.order[i]]; st2.controlShow = c;
    });
    bindPaths(el);
    onAct(el, {
      ctlShow: () => setTimeout(() => Slideshow.show(), 50),
      pvPrev: () => { pi--; draw(); }, pvNext: () => { pi++; draw(); },
      up: d => move(d.k, -1), down: d => move(d.k, 1),
      theme: d => App.mutate('مظهر الشاشات', st2 => { if (st2.rulesShow.theme === d.v) return false; st2.rulesShow.theme = d.v; }),
      ctlLook: () => {
        LS.set('screens_tab', 'rules'); App.render();
        setTimeout(() => { const h = U.$$('.card h3').find(x => /الشعار والمظهر/.test(x.textContent)); if (h) h.closest('.card').scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 60);
      },
    });
  },

};
Views.screens = el => {
  const t = ScreensHub.tab();
  el.innerHTML = `<div class="hub-tabs" role="tablist">${ScreensHub.TABS.map(([k, l, ic]) =>
    `<button class="hub-tab ${k === t ? 'active' : ''}" data-act="hubTab" data-k="${k}" role="tab">${icon(ic)}<span>${l}</span></button>`).join('')}</div><div class="hub-body"></div>`;
  onAct(el.firstElementChild, { hubTab: d => { LS.set('screens_tab', d.k); App.render(); } });
  const body = el.lastElementChild;
  if (t === 'rules') Views.rulesScreen(body);
  else if (t === 'control') ScreensHub.control(body);
  else Views.committeeScreens(body);
};
// الروابط القديمة (#rules) تفتح تبويب قواعد التصحيح داخل صفحة الشاشات
Views.rules = el => { LS.set('screens_tab', 'rules'); history.replaceState(null, '', '#screens'); App.view = 'screens'; App.render(); };
