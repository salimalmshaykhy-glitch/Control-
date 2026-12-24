/* إنجاز المواد، التقارير والإحصائيات، الطباعة، Excel، شاشة العرض */
'use strict';

const STAGES = [['correction', 'التصحيح', 'المعلم'], ['audit', 'التدقيق', 'الكنترول'], ['record', 'الرصد النهائي', 'الكنترول']];
const STATUS = [['none', 'لم يبدأ'], ['progress', 'جارٍ'], ['done', 'منتهٍ']];

/** آخر يوم تصحيح لامتحان */
function correctionLastDay(x) {
  let d = Model.corrStart(x), left = Number(x.correctionDays) || 0, last = null, guard = 0;
  while (left > 0 && guard++ < 200) { if (!U.isWeekend(d)) { last = d; left--; } d = U.addDays(d, 1); }
  return last;
}

/* ======================= إنجاز المواد ======================= */
Views.progress = el => {
  const st = App.state, C = App.ctx();
  const S = Model.progressSummary(st);
  const today = U.today();
  const teachersOf = it => C.teachersOf(it.subject, it.grade);
  // اقتراحات إنهاء الإعفاء: انتهى التصحيح ولا يزال للمعلمين أيام تصحيح قادمة
  const suggestions = S.items.filter(it => it.stages.correction === 'done' &&
    it.exams.some(x => !x.correctionEndedOn && (correctionLastDay(x) || '') > today) && teachersOf(it).length);

  const ST_ICON = {
    none: '<svg viewBox="0 0 16 16"><circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" stroke-width="2"/></svg>',
    progress: '<svg viewBox="0 0 16 16"><circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" stroke-width="2"/><path d="M8 2a6 6 0 0 1 0 12z" fill="currentColor"/></svg>',
    done: '<svg viewBox="0 0 16 16"><circle cx="8" cy="8" r="7" fill="currentColor"/><path d="M4.8 8.3l2.2 2.2 4.2-4.4" fill="none" stroke="#fff" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  };
  const stepsDone = it => STAGES.filter(([k]) => it.stages[k] === 'done').length;
  const isComplete = it => stepsDone(it) === 3;
  const isIdle = it => STAGES.every(([k]) => it.stages[k] === 'none');
  const filters = [
    ['all', 'الكل', () => true],
    ['open', 'قيد العمل', it => !isComplete(it) && !isIdle(it)],
    ['idle', 'لم تبدأ', isIdle],
    ['done', 'مكتملة', isComplete],
  ];
  const pf = filters.some(f => f[0] === App.params.pf) ? App.params.pf : 'all';
  const shown = S.items.filter(filters.find(f => f[0] === pf)[2]);
  const COLORS = ['var(--c1)', 'var(--c2)', 'var(--c3)'];

  el.innerHTML = `
  <div class="stats">
    ${STAGES.map(([k, label, who], i) => UI.stat({ title: label, sub: who, color: COLORS[i], cnt: S.cnt[k], n: S.n })).join('')}
    ${UI.stat({ title: 'مكتملة بالكامل', sub: 'المراحل الثلاث', color: 'var(--ok)', cnt: { done: S.complete }, n: S.n, rows: [['d', 'مكتملة', S.complete], ['n', 'متبقية', S.n - S.complete]] })}
  </div>
  ${suggestions.length ? `<details class="card suggest-box" ${suggestions.length <= 3 ? 'open' : ''}>
    <summary><span class="sg-badge">${suggestions.length}</span> مواد انتهى تصحيحها ويمكن إعادة معلميها للمراقبة من الغد <span class="muted sg-more">عرض</span></summary>
    <ul class="sg-list">${suggestions.map(it => { const t = teachersOf(it); return `<li>
      <div><b>${U.esc(it.subject)}</b> <span class="muted">— ${U.esc(it.grade)}</span>
        <small class="muted">${t.length} ${t.length === 1 ? 'معلم' : t.length === 2 ? 'معلمان' : 'معلمين'}${Guard.locked() ? '' : ': ' + U.esc(t.map(p => p.name).join('، '))}</small></div>
      <button class="btn sm" data-act="endCorr" data-key="${U.esc(it.key)}">إنهاء الإعفاء</button></li>`; }).join('')}</ul>
  </details>` : ''}
  <div class="card">
    <div class="card-head">
      <h3>متابعة كل مادة</h3>
      ${S.items.length ? '<button class="btn primary sm a3-btn" data-act="a3">⬇ تنزيل لوحات A3</button>' : ''}
      <div class="chips">${filters.map(([id, l, fn]) => `<button class="chip-f ${id === pf ? 'on' : ''}" data-act="pf" data-f="${id}">${l} <b>${S.items.filter(fn).length}</b></button>`).join('')}</div>
    </div>
    <p class="muted hint-line">اضغط على حالة المرحلة لتغييرها: <span class="st-key none">${ST_ICON.none} لم يبدأ</span> ← <span class="st-key progress">${ST_ICON.progress} جارٍ</span> ← <span class="st-key done">${ST_ICON.done} منتهٍ</span></p>
    ${S.items.length ? (shown.length ? `<div class="tbl-wrap"><table class="tbl progress-tbl"><thead><tr><th>المادة</th><th>تاريخ الامتحان</th>
      ${STAGES.map(s => `<th class="c">${s[1]}</th>`).join('')}<th class="c">الإنجاز</th></tr></thead><tbody>
    ${shown.map(it => {
      const n = stepsDone(it);
      return `<tr class="${n === 3 ? 'row-done' : ''}"><td><b>${U.esc(it.subject)}</b><div class="muted sm-txt">${U.esc(it.grade)}</div></td><td class="nowrap">${U.dateLabel(it.date)}</td>
        ${STAGES.map(([k, label]) => { const v = it.stages[k]; const L = STATUS.find(x => x[0] === v)[1];
          return `<td class="c"><button class="st-pill ${v}" data-act="cycle" data-key="${U.esc(it.key)}" data-stage="${k}" title="${label}: ${L} — اضغط للتغيير">${ST_ICON[v]}<span>${L}</span></button></td>`; }).join('')}
        <td class="c"><div class="meter" title="${n} من 3 مراحل">${STAGES.map(([k]) => `<i class="${it.stages[k]}"></i>`).join('')}</div><small class="meter-t">${n === 3 ? 'مكتملة ✓' : n + ' من 3'}</small></td></tr>`;
    }).join('')}</tbody></table></div>` : `<p class="muted">لا توجد مواد في هذا التصنيف.</p>`) : emptyState('تظهر المواد هنا تلقائياً بعد إدخال جداول الامتحانات.')}
  </div>`;

  onAct(el, {
    pf: d => { App.params.pf = d.f; App.render(); },
    a3: () => A3.choose(),
    cycle: d => {
      const it = S.items.find(x => x.key === d.key);
      const order = STATUS.map(x => x[0]);
      d.v = order[(order.indexOf(it.stages[d.stage]) + 1) % order.length];
      const stageName = STAGES.find(s => s[0] === d.stage)[1];
      const before = it.stages, after = Model.stageChain(Object.assign({}, before, { [d.stage]: d.v }), d.stage);
      const auto = STAGES.filter(([k]) => k !== d.stage && after[k] !== before[k]).map(([k, l]) => `${l}: ${STATUS.find(s => s[0] === after[k])[1]}`);
      App.mutate(`${stageName} ${it.subject} (${it.grade}): ${STATUS.find(s => s[0] === d.v)[1]}`, st => { st.progress[d.key] = after; })
        .then(ok => { if (ok && auto.length) UI.toast('ضُبط تلقائياً — ' + auto.join('، '), 'ok'); });
    },
    endCorr: async d => {
      const it = S.items.find(x => x.key === d.key);
      const ok = await App.mutate(`إنهاء إعفاء تصحيح ${it.subject} (${it.grade}) وإعادة المعلمين للمراقبة`, st => {
        st.exams.forEach(x => { if (U.norm(x.subject) + '||' + U.norm(x.grade) === d.key) x.correctionEndedOn = today; });
      });
      if (ok) UI.toast('تم. استخدم «إعادة توزيع الأيام المتبقية» لإشراكهم في المراقبة.', 'ok');
    },
  });
};

/* ======================= التقارير والإحصائيات ======================= */
Views.reports = el => {
  const st = App.state, C = App.ctx();
  const cr = Model.credits(st, C);
  const rows = st.staff.slice().sort((a, b) => a.name.localeCompare(b.name, 'ar'));
  const dates = C.examDates;
  const def = dates.find(d => d >= U.today()) || dates[dates.length - 1] || '';
  const lockedDates = dates.filter(d => st.days[d] && st.days[d].locked);
  const dOpts = list => list.map(d => `<option value="${d}" ${d === def ? 'selected' : ''}>${U.dateLabel(d)}</option>`).join('');
  el.innerHTML = `
  <div class="grid two">
    <div class="card"><h3>الكشوف اليومية</h3>
      <label class="field"><span>اليوم</span><select id="r-date">${dOpts(dates)}</select></label>
      <div class="row-btns">
        <button class="btn primary" data-act="sig">🖨 استمارة توزيع لجان المراقبة</button>
        <button class="btn" data-act="loc">🖨 كشف مواقع المعلمين</button>
      </div>
      ${lockedDates.length ? `<label class="field"><span>الكشف النهائي ليوم مقفل</span><select id="r-final">${lockedDates.map(d => `<option value="${d}">${U.dateLabel(d)}</option>`).join('')}</select></label>
      <button class="btn" data-act="final">🖨 الكشف النهائي لليوم</button>` : ''}
    </div>
    <div class="card"><h3>كامل الفترة</h3>
      <div class="row-btns">
        <button class="btn primary" data-act="full">🖨 الجدول الكامل</button>
        <button class="btn" data-act="fullXl">⬇ الجدول الكامل Excel</button>
        <button class="btn" data-act="stats">🖨 إحصائيات الأرصدة</button>
        <button class="btn" data-act="statsXl">⬇ الإحصائيات Excel</button>
        <button class="btn" data-act="prog">🖨 متابعة إنجاز المواد</button>
      </div>
      <p class="muted">للحفظ PDF: اختر «حفظ كـ PDF» من نافذة الطباعة.</p>
    </div>
  </div>
  <div class="card"><h3>لوحة إحصائيات الأفراد</h3>
    <div class="tbl-wrap"><table class="tbl stats-tbl"><thead><tr><th>م</th><th>الاسم</th><th>الصفة</th><th>رصيد المراقبات الأساسية</th><th>الاحتياط</th><th>نزل من الاحتياط</th><th>أيام التصحيح</th><th>الغياب</th><th>الأيام المتاحة</th></tr></thead><tbody>
    ${rows.map((p, i) => { const c = cr[p.id]; return `<tr class="${p.exemptAll ? 'muted-row' : ''}"><td>${i + 1}</td><td>${U.esc(p.name)}</td><td>${p.role === 'admin' ? 'إداري' : 'معلم'}</td>
      <td><b>${c.main}</b></td><td>${c.reserve}</td><td>${c.activated}</td><td>${c.corr}</td><td>${c.absent ? `<span class="badge bad">${c.absent}</span>` : 0}</td><td>${p.exemptAll ? 'معفى' : C.availDays[p.id]}</td></tr>`; }).join('')}
    </tbody></table></div>
  </div>`;
  const d = () => U.$('#r-date', el).value;
  onAct(el, {
    sig: () => d() && Print.signatureSheet(d()),
    loc: () => d() && Print.dailyLocations(d()),
    final: () => Print.dayFinal(U.$('#r-final', el).value),
    full: () => Print.fullSchedule(),
    stats: () => Print.stats(),
    prog: () => Print.progress(),
    fullXl: () => Excel.writeSheet('الجدول-الكامل.xlsx', 'الجدول', Reports.fullRows()),
    statsXl: () => Excel.writeSheet('إحصائيات-الأرصدة.xlsx', 'الإحصائيات', Reports.statsRows()),
  });
};

const Reports = {
  fullRows() {
    const st = App.state, C = App.ctx();
    const out = [['التاريخ', 'اليوم', 'الفترة', 'اللجنة', 'القاعة/المقر', 'الصف', 'المادة', 'المراقبون']];
    C.slots.forEach(sl => {
      C.activeCommittees(sl.date, sl.period).forEach(c => {
        const ex = C.examOf(c, sl.date, sl.period);
        out.push([sl.date, U.dayName(sl.date), C.periodName(sl.period), U.committeeName(c.num), c.hall, c.grade, ex.subject,
          Model.mains(st, sl.date, sl.period, c.id).map(a => (C.staffById[a.staffId] || {}).name).join('، ')]);
      });
      out.push([sl.date, U.dayName(sl.date), C.periodName(sl.period), 'الاحتياط', '', '', '', Model.reserves(st, sl.date, sl.period).map(a => (C.staffById[a.staffId] || {}).name).join('، ')]);
    });
    return out;
  },
  statsRows() {
    const st = App.state, C = App.ctx(), cr = Model.credits(st, C);
    return [['الاسم', 'الصفة', 'رصيد المراقبات الأساسية', 'الاحتياط', 'نزل من الاحتياط', 'أيام التصحيح', 'الغياب', 'الأيام المتاحة']]
      .concat(st.staff.slice().sort((a, b) => a.name.localeCompare(b.name, 'ar')).map(p => {
        const c = cr[p.id];
        return [p.name, p.role === 'admin' ? 'إداري' : 'معلم', c.main, c.reserve, c.activated, c.corr, c.absent, p.exemptAll ? 0 : C.availDays[p.id]];
      }));
  },
};

/* ======================= الطباعة (window.print + قالب @media print) ======================= */
const Print = {
  /** الترويسة الرسمية. subtitle = نوع الكشف، date = يوم الكشف (اختياري: يُعرض اليوم والتاريخان) */
  header(subtitle, date) {
    const h = App.state.header;
    const lines = s => String(s || '').split('\n').map(x => x.trim()).filter(Boolean);
    const R = lines(h.right), L = lines(h.left);
    // كل سطر يبقى سطراً واحداً؛ يصغر الخط تلقائياً إذا طال السطر
    const longest = Math.max(1, ...R.concat(L).map(x => x.length));
    const fs = Math.max(8, Math.min(11.5, 330 / longest)).toFixed(1);
    const col = (arr, cls) => `<div class="${cls}" style="font-size:${fs}pt">${arr.map((x, i) => `<div class="${i === 0 ? 'first' : ''}">${U.esc(x)}</div>`).join('')}</div>`;
    const meta = date ? `<table class="p-meta"><tr>
        <td><span>اليوم</span><b>${U.dayName(date)}</b></td>
        <td><span>التاريخ</span><b>${U.arNum(date.split('-').reverse().join(' / '))}م</b></td>
        <td><span>الموافق</span><b>${U.esc(U.hijri(date))}</b></td>
      </tr></table>` : '';
    return `<div class="p-head">${col(R, 'p-r')}<div class="p-logo">${h.logo ? `<img src="${h.logo}" alt="">` : ''}</div>${col(L, 'p-l')}</div>
      <div class="p-rule"></div>
      <div class="p-titles"><h1 class="p-title">${U.esc(h.title)}</h1>${subtitle ? `<h2 class="p-sub">${subtitle}</h2>` : ''}</div>${meta}`;
  },
  /** عنوان قسم (مثل الفترة) مع وقتها */
  section(title, note) {
    return `<div class="p-sec"><b>${title}</b>${note ? `<span>${note}</span>` : ''}</div>`;
  },
  /** وقت فترة في يوم: من أبكر امتحان إلى آخر امتحان */
  slotTime(date, period) {
    const xs = App.state.exams.filter(x => x.date === date && Number(x.period) === Number(period) && x.start && x.end);
    if (!xs.length) return '';
    const a = xs.map(x => x.start).sort()[0], b = xs.map(x => x.end).sort().pop();
    return `من الساعة <bdi>${U.arNum(a)}</bdi> إلى الساعة <bdi>${U.arNum(b)}</bdi>`;
  },
  footer() {
    const sigs = (App.state.header.signatures || []).filter(Boolean);
    const now = new Date();
    return (sigs.length ? `<div class="p-sigs">${sigs.map(s => `<div class="p-sig"><b>${U.esc(s)}</b>
        <div class="p-sig-line"><span>الاسم:</span><i></i></div><div class="p-sig-line"><span>التوقيع:</span><i></i></div></div>`).join('')}</div>` : '')
      + `<div class="p-foot">طُبع من نظام الكنترول بتاريخ <bdi dir="ltr">${U.arNum(U.today().split('-').reverse().join('/'))}</bdi>م — الساعة <bdi dir="ltr">${U.arNum(String(now.getHours()).padStart(2, '0') + ':' + String(now.getMinutes()).padStart(2, '0'))}</bdi></div>`;
  },
  /** page: true = A4 أفقي، أو نص مقاس الصفحة مثل 'A3 landscape' */
  go(html, page) {
    const root = U.$('#print-root');
    const size = typeof page === 'string' ? page : page ? 'A4 landscape' : '';
    root.innerHTML = (size ? `<style>@page{size:${size}${/^A3/.test(size) ? ';margin:9mm' : ''}}</style>` : '') + `<div class="p-page">${html}<div class="p-copy">${U.esc(COPYRIGHT)}</div></div>`;
    const imgs = U.$$('img', root);
    Promise.all(imgs.map(i => i.complete ? 1 : new Promise(r => { i.onload = i.onerror = r; }))).then(() => {
      setTimeout(() => { try { window.print(); } catch (e) { UI.toast("الطباعة غير متاحة هنا", "warn"); } }, 50);
    });
  },
  name(id) { return U.esc((App.ctx().staffById[id] || {}).name || ''); },

  preview() {
    Print.go(Print.header('معاينة الترويسة') + '<p style="text-align:center">— محتوى الكشف —</p>' + Print.footer());
  },

  /** استمارة توزيع لجان المراقبة: صفحة لكل فترة بنفس تصميم الاستمارة الورقية (الشعار والترويسة من الإعدادات) */
  signatureSheet(date) {
    const st = App.state, C = App.ctx(), h = st.header;
    const seats = Model.seatRanges(st);
    const lines = t => String(t || '').split('\n').map(x => x.trim()).filter(Boolean);
    const R = lines(h.right), L = lines(h.left);
    // «سلطنة عُمان» أعلى الترويسة دائماً في الاستمارة (تُضاف إن لم تُكتب في الإعدادات)
    if (!R.some(x => /سلطنة\s*ع\u064f?مان/.test(x))) R.unshift('سلطنة عُمان');
    const longest = Math.max(1, ...R.concat(L).map(x => x.length));
    const fs = Math.max(8.5, Math.min(13, 300 / longest)).toFixed(1);
    const side = (arr, cls) => `<div class="fm-hs ${cls}" style="font-size:${fs}pt">${arr.map(x => `<div>${U.esc(x)}</div>`).join('')}</div>`;
    const sigs = (h.signatures || []).filter(Boolean);
    const sigR = sigs.length > 1 ? sigs[0] : '', sigL = sigs.length ? sigs[sigs.length - 1] : '';
    const mids = sigs.slice(1, -1);
    const n = v => U.arNum(v);
    const fld = (label, val, cls) => `<div class="fm-f ${cls || ''}"><span class="fm-lb">${label}:</span><span class="fm-v">${val || ''}</span></div>`;
    const dateTxt = n(date.split('-').reverse().map(Number).join(' / ')) + 'م';   // ١٦ / ١٢ / ٢٠٢٦م (اليوم/الشهر/السنة)
    const slots = C.slotsOn(date);
    if (!slots.length) return UI.toast('لا توجد امتحانات في هذا اليوم', 'warn');
    const PER = 10, LINES = 26, MIN = 5;   // أقصى عدد لجان وأسطر مراقبين في الصفحة الواحدة
    const build = (cap, ks) => { let pages = '';
    slots.forEach((sl, si) => {
      const comms = C.activeCommittees(date, sl.period);
      const xs = st.exams.filter(x => x.date === date && Number(x.period) === Number(sl.period) && x.start && x.end);
      // الزمن: مدة الامتحان بالحروف (ساعتان، ساعتان ونصف…)؛ إن اختلفت المدد في الفترة تُذكر كلها
      const time = [...new Set(xs.map(x => U.durationText(U.minutesBetween(x.start, x.end))).filter(Boolean))].join(' / ');
      // نطاق أرقام الجلوس لكل صف في هذه الفترة
      const grades = [];
      comms.forEach(c => { if (!grades.includes(c.grade)) grades.push(c.grade); });
      // لكل صف: ساعة بدء امتحانه وساعة انتهائه (٨:٠٠ ← ١٠:٣٠)
      const hm = t => { const m = String(t || '').match(/^(\d{1,2}):(\d{2})/); if (!m) return ''; const h = Number(m[1]) % 12 || 12; return n(h + ':' + m[2]); };   // نظام ١٢ ساعة
      const ranges = grades.map(g => {
        const gx = xs.filter(x => U.matchKey(x.grade) === U.matchKey(g));
        return { g, from: gx.length ? hm(gx.map(x => x.start).sort()[0]) : '', to: gx.length ? hm(gx.map(x => x.end).sort().pop()) : '' };
      });
      while (ranges.length < 3) ranges.push({ g: '', from: '', to: '' });
      const res = Model.reserves(st, date, sl.period);
      const resN = Math.max(2, res.length);
      const chunks = [];
      // تقسيم اللجان على صفحات حسب عدد أسطر المراقبين حتى لا تزدحم الصفحة
      // توزيع متوازن: عدد اللجان في صفحات الفترة متقارب (لا صفحة مزدحمة وأخرى شبه فارغة)
      const lim = Math.max(1, Math.min(PER, cap[si] || PER));
      let even = Math.ceil(comms.length / Math.max(1, Math.ceil(comms.length / lim)));
      if (even < MIN && comms.length > lim) even = lim;   // لا تقل الصفحة عن ٥ لجان
      let cur = [], used = 0;
      comms.forEach(c => {
        const k = Math.max(C.required(c, date, sl.period), Model.mains(st, date, sl.period, c.id).length, 2);
        if (cur.length && (cur.length >= even || used + k > LINES)) { chunks.push(cur); cur = []; used = 0; }
        cur.push(c); used += k;
      });
      if (cur.length) chunks.push(cur);
      if (!chunks.length) chunks.push([]);
      chunks.forEach((part, pi) => {
        const rows = part.map(c => {
          const ex = C.examOf(c, date, sl.period);
          const mains = Model.mains(st, date, sl.period, c.id);
          const k = Math.max(C.required(c, date, sl.period), mains.length, 2);
          const nm = [], sg = [];
          for (let i = 0; i < k; i++) {
            nm.push(`<div class="fm-ln"><i>${n(i + 1)}-</i><span>${mains[i] ? Print.name(mains[i].staffId) : ''}</span></div>`);
            sg.push(`<div class="fm-ln"><i>${n(i + 1)}-</i><span></span></div>`);
          }
          const sr = seats[c.id] || {};
          return `<tr><td class="fm-cn">${U.ordinal(c.num)}</td><td class="fm-nm">${nm.join('')}</td>
            <td class="fm-c">${c.students ? n(c.students) : ''}</td><td class="fm-c">${sr.to ? n(sr.from) : ''}</td><td class="fm-c">${sr.to ? n(sr.to) : ''}</td>
            <td class="fm-c fm-sub">${U.esc(ex.subject || '')}${grades.length > 1 ? `<small>${U.esc(c.grade)}</small>` : ''}</td><td class="fm-nm">${sg.join('')}</td></tr>`;
        }).join('');
        const resHtml = pi === chunks.length - 1 ? `<div class="fm-res"><b>المراقبين الاحتياط</b>${Array.from({ length: resN }, (_, i) =>
          `<div class="fm-rl"><div class="fm-f fm-grow"><span class="fm-lb">${n(i + 1)}-</span><span class="fm-v">${res[i] ? Print.name(res[i].staffId) : ''}</span></div>${fld('التوقيع', '', 'fm-sg')}</div>`).join('')}</div>` : '';
        pages += `<section class="fm-page" data-si="${si}" style="--k:${ks[si]}">
          <div class="fm-band top"></div>
          <div class="fm-head">${side(R, 'r')}<div class="fm-logo">${h.logo ? `<img src="${h.logo}" alt="">` : ''}</div>${side(L, 'l')}</div>
          <h1 class="fm-title">استمارة توزيع لجان المراقبة${chunks.length > 1 ? ` <small>(${n(pi + 1)}/${n(chunks.length)})</small>` : ''}</h1>
          <div class="fm-box">
            <div class="fm-info">
              <div class="fm-row">${fld('اليوم', U.dayName(date))}${fld('التاريخ', dateTxt)}</div>
              <div class="fm-row">${fld('الفترة', U.esc(C.periodName(sl.period)))}${fld('الزمن', time)}</div>
              ${ranges.map(r => `<div class="fm-row three">${fld('من', `<bdi>${r.from}</bdi>`)}${fld('إلى', `<bdi>${r.to}</bdi>`)}${fld('الصف', U.esc(r.g))}</div>`).join('')}
            </div>
            <div class="fm-tw"><table class="fm-tbl">
              <colgroup><col style="width:11%"><col style="width:26%"><col style="width:8%"><col style="width:8%"><col style="width:8%"><col style="width:19%"><col style="width:20%"></colgroup>
              <thead><tr><th rowspan="2">اللجنة</th><th rowspan="2">اسماء المراقبين</th><th rowspan="2">عدد<br>الطلاب</th><th colspan="2">أرقام الجلوس</th><th rowspan="2">المادة</th><th rowspan="2">التوقيع</th></tr>
              <tr><th>من</th><th>إلى</th></tr></thead>
              <tbody>${rows || '<tr><td colspan="7" class="fm-c">—</td></tr>'}</tbody></table></div>
            ${resHtml}
          </div>
          <div class="fm-sigs">
            <div class="fm-sig r">${U.esc(sigR)}</div>
            ${mids.map(m => `<div class="fm-sig m">${U.esc(m)}</div>`).join('')}
            <div class="fm-sig l"><div>${U.esc(sigL)}</div><div class="fm-ok">يعتمد ،،،</div></div>
          </div>
          <div class="fm-band bot"></div>
        </section>`;
      });
    });
    return pages; };
    // قياس فعلي: إن لم تتسع لجان صفحة ما يُقلَّل عددها في صفحات تلك الفترة ويُعاد البناء
    const root = U.$('#print-root'), cap = slots.map(() => PER), ks = slots.map(() => 0.9);
    root.classList.add('fm-measure');
    let pages = '';
    for (let tries = 0; tries < 80; tries++) {
      pages = build(cap, ks);
      root.innerHTML = `<div class="fm">${pages}</div>`;
      const bad = U.$$('.fm-page', root).find(p => { const tw = p.querySelector('.fm-tw'), t = p.querySelector('.fm-tbl'), b = p.querySelector('.fm-box');
        return t.offsetHeight > tw.clientHeight + 1 || b.scrollHeight > b.clientHeight + 1; });
      if (!bad) break;
      const si = Number(bad.dataset.si), n = bad.querySelectorAll('.fm-tbl tbody tr').length;
      // أولاً تصغير الخط تدريجياً، ثم (عند الضرورة فقط) تقليل اللجان بحد أدنى ٥ في الصفحة
      if (ks[si] > 0.62) ks[si] = Math.round((ks[si] - 0.07) * 100) / 100;
      else if (n > MIN) { cap[si] = n - 1; ks[si] = 0.9; }
      else break;
    }
    root.classList.remove('fm-measure');
    Print.go(`<style>@page{size:A4 portrait;margin:7mm 8mm}</style><div class="fm">${pages}</div>`);
  },

  dailyLocations(date) {
    const st = App.state, C = App.ctx();
    const rows = [];
    C.slotsOn(date).forEach(sl => C.activeCommittees(date, sl.period).forEach(c =>
      Model.mains(st, date, sl.period, c.id).forEach(a => rows.push({ n: (C.staffById[a.staffId] || {}).name || '', c, p: sl.period }))));
    rows.sort((a, b) => a.n.localeCompare(b.n, 'ar'));
    let body = Print.header('كشف مواقع المعلمين', date) +
      `<table class="p-tbl"><thead><tr><th>م</th><th>اسم المعلم</th><th>رقم اللجنة</th><th>القاعة/المقر</th><th>الفترة</th></tr></thead><tbody>${rows.map((r, i) =>
        `<tr><td>${i + 1}</td><td>${U.esc(r.n)}</td><td>${U.committeeName(r.c.num)} (${r.c.num})</td><td>${U.esc(r.c.hall)}</td><td>${U.esc(C.periodName(r.p))}</td></tr>`).join('')}</tbody></table>
      ${Print.section('المراقبون الاحتياط')}<table class="p-tbl"><thead><tr><th>م</th><th>الاسم</th><th>الفترة</th></tr></thead><tbody>`;
    let i = 0;
    C.slotsOn(date).forEach(sl => Model.reserves(st, date, sl.period).forEach(a => { body += `<tr><td>${++i}</td><td>${Print.name(a.staffId)}${a.absent ? ' <small>(غائب)</small>' : ''}</td><td>${U.esc(C.periodName(sl.period))}</td></tr>`; }));
    if (!i) body += '<tr><td colspan="3">—</td></tr>';
    Print.go(body + '</tbody></table>' + Print.footer());
  },

  dayFinal(date) {
    const st = App.state, C = App.ctx();
    let body = Print.header('الكشف النهائي لليوم', date);
    C.slotsOn(date).forEach(sl => {
      const res = Model.reserves(st, date, sl.period);
      body += Print.section(U.esc(C.periodName(sl.period)), Print.slotTime(date, sl.period)) + `<table class="p-tbl"><thead><tr><th>اللجنة</th><th>القاعة/المقر</th><th>المادة / الصف</th><th>من راقب فعلياً</th></tr></thead><tbody>`;
      C.activeCommittees(date, sl.period).forEach(c => {
        const ex = C.examOf(c, date, sl.period);
        const names = [];
        Model.mains(st, date, sl.period, c.id).forEach(a => {
          if (!a.absent) names.push(Print.name(a.staffId));
          const sub = res.find(r => r.activated && r.replacing === a.id);
          if (sub) names.push(Print.name(sub.staffId) + ' <small>(من الاحتياط)</small>');
        });
        body += `<tr><td>${U.committeeName(c.num)}</td><td>${U.esc(c.hall)}</td><td>${U.esc(ex.subject)} / ${U.esc(c.grade)}</td><td>${names.join('، ') || '—'}</td></tr>`;
      });
      body += `</tbody></table><table class="p-tbl"><thead><tr><th>المراقب الاحتياط</th><th>الحالة</th></tr></thead><tbody>${res.map(r =>
        `<tr><td>${Print.name(r.staffId)}</td><td>${r.absent ? 'غائب' : r.activated ? 'نزل للمراقبة' : 'لم يُستدعَ'}</td></tr>`).join('') || '<tr><td colspan="2">—</td></tr>'}</tbody></table>`;
    });
    Print.go(body + Print.footer());
  },

  fullSchedule() {
    const st = App.state, C = App.ctx();
    let body = Print.header('الجدول الكامل للفترة الامتحانية');
    C.examDates.forEach(d => {
      body += `<h3 class="p-h3">${U.dateLabel(d)}</h3>`;
      C.slotsOn(d).forEach(sl => {
        body += `<table class="p-tbl"><thead><tr><th colspan="4">${U.esc(C.periodName(sl.period))}</th></tr><tr><th>اللجنة</th><th>القاعة/المقر</th><th>المادة / الصف</th><th>المراقبون</th></tr></thead><tbody>`;
        C.activeCommittees(d, sl.period).forEach(c => {
          const ex = C.examOf(c, d, sl.period);
          body += `<tr><td>${U.committeeName(c.num)}</td><td>${U.esc(c.hall)}</td><td>${U.esc(ex.subject)} / ${U.esc(c.grade)}</td><td>${Model.mains(st, d, sl.period, c.id).map(a => Print.name(a.staffId)).join('، ') || '—'}</td></tr>`;
        });
        body += `<tr><td colspan="3"><b>الاحتياط</b></td><td>${Model.reserves(st, d, sl.period).map(a => Print.name(a.staffId)).join('، ') || '—'}</td></tr></tbody></table>`;
      });
    });
    Print.go(body + Print.footer(), true);
  },

  stats() {
    const rows = Reports.statsRows();
    Print.go(Print.header('إحصائيات الأرصدة') + `<table class="p-tbl"><thead><tr><th>م</th>${rows[0].map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.slice(1).map((r, i) =>
      `<tr><td>${i + 1}</td>${r.map(v => `<td>${U.esc(v)}</td>`).join('')}</tr>`).join('')}</tbody></table>` + Print.footer());
  },

  progress() {
    const S = Model.progressSummary(App.state);
    const lbl = v => (STATUS.find(s => s[0] === v) || [])[1];
    Print.go(Print.header(`متابعة إنجاز المواد — التصحيح ${S.correction}% · التدقيق ${S.audit}% · الرصد ${S.record}%`) +
      `<table class="p-tbl"><thead><tr><th>المادة</th><th>الصف</th><th>تاريخ الامتحان</th><th>التصحيح</th><th>التدقيق</th><th>الرصد</th></tr></thead><tbody>${S.items.map(it =>
        `<tr><td>${U.esc(it.subject)}</td><td>${U.esc(it.grade)}</td><td>${U.dateLabel(it.date)}</td><td>${lbl(it.stages.correction)}</td><td>${lbl(it.stages.audit)}</td><td>${lbl(it.stages.record)}</td></tr>`).join('')}</tbody></table>` + Print.footer());
  },
};
window.addEventListener('afterprint', () => { U.$('#print-root').innerHTML = ''; });

/* ======================= Excel (SheetJS يُحمَّل عند الحاجة) ======================= */
const Excel = {
  load() {
    if (window.XLSX) return Promise.resolve();
    return new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = 'https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js';
      s.onload = resolve;
      s.onerror = () => reject(new Error('تعذّر تحميل مكتبة Excel — تحقق من الاتصال'));
      document.head.appendChild(s);
    });
  },
  async importRows(file, cb) {
    if (!file) return;
    try {
      await Excel.load();
      const wb = XLSX.read(await file.arrayBuffer(), { type: 'array', cellDates: true });
      let rows = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, defval: '', raw: true });
      rows = rows.filter(r => r.some(v => String(v).trim() !== ''));
      if (rows.length && rows[0].some(v => /الاسم|الصف|رقم|التاريخ|المادة|اللجنة/.test(String(v)))) rows.shift();
      cb(rows);
    } catch (e) {
      Reporter.error('Excel.importRows', e);
      UI.alert('تعذّر قراءة الملف: ' + e.message);
    }
    U.$$('input[type=file]').forEach(i => { i.value = ''; });
  },
  async writeSheet(filename, sheetName, aoa) {
    try {
      await Excel.load();
      const wb = XLSX.utils.book_new();
      const ws = XLSX.utils.aoa_to_sheet(aoa);
      ws['!cols'] = aoa[0].map((_, i) => ({ wch: Math.min(40, Math.max(10, ...aoa.map(r => String(r[i] == null ? '' : r[i]).length + 2))) }));
      XLSX.utils.sheet_add_aoa(ws, [[], [COPYRIGHT]], { origin: -1 }); // سطر الحقوق في آخر الورقة
      XLSX.utils.book_append_sheet(wb, ws, sheetName);
      wb.Workbook = { Views: [{ RTL: true }] };
      wb.Props = { Title: sheetName, Author: 'سليم المشايخي', Company: COPYRIGHT };
      XLSX.writeFile(wb, filename);
    } catch (e) {
      Reporter.error('Excel.writeSheet', e);
      UI.alert(e.message);
    }
  },
};

/* ======================= شاشة العرض الإحصائية (Idle Slideshow) ======================= */
const Slideshow = {
  /** أنواع الشرائح بالترتيب الافتراضي */
  KINDS: [
    ['logo', 'الشعار', 'شعار المؤسسة كاملاً في وسط الشاشة (يُرفع من تبويب قواعد التصحيح)'],
    ['correction', 'نسبة التصحيح', 'حلقة بنسبة المواد المنتهي تصحيحها'],
    ['audit', 'نسبة التدقيق', 'حلقة بنسبة المواد المنتهي تدقيقها'],
    ['record', 'نسبة الرصد', 'حلقة بنسبة المواد المنتهي رصدها'],
    ['days', 'تقدم أيام الامتحانات', 'الأيام المنجزة من مجموع أيام الامتحانات مع نقطة لكل يوم'],
    ['active', 'اللجان النشطة اليوم', 'عدد اللجان التي فيها امتحان اليوم'],
    ['today', 'امتحانات اليوم', 'مواد اليوم لكل فترة ولكل صف مع أوقاتها'],
    ['next', 'الامتحان القادم', 'أقرب يوم امتحان قادم ومواده'],
    ['staffToday', 'المراقبون اليوم', 'عدد المراقبين الأساسيين والاحتياط والغياب اليوم'],
    ['message', 'رسالة مخصصة', 'عنوان ونص تكتبهما بنفسك (تنبيه، تهنئة، تعليمات)'],
  ],
  defaults() {
    return {
      seconds: 10, idleMin: 5, title: '', showClock: true, showDate: true, showDots: true, showHint: true,
      order: Slideshow.KINDS.map(k => k[0]),
      on: { logo: true, correction: true, audit: true, record: true, days: true, active: true, today: true, next: true, staffToday: false, message: false },
      msgTitle: 'تنبيه', msgText: '',
      theme: 'dark', watermark: true,
    };
  },
  /** إعدادات شاشة الكنترول مستقلة تماماً عن شاشة قواعد التصحيح (الشعار المرفوع فقط مشترك) */
  normalize(c, R) {
    const d = Slideshow.defaults();
    c = c && typeof c === 'object' ? c : {};
    // أول مرة فقط: يُنسخ المظهر الحالي من شاشة القواعد ثم ينفصل عنها
    if (R && c.theme === undefined) d.theme = R.theme === 'light' ? 'light' : 'dark';
    if (R && c.watermark === undefined) d.watermark = R.watermark !== false;
    const out = Object.assign(d, c);
    out.theme = out.theme === 'light' ? 'light' : 'dark'; out.watermark = out.watermark !== false;
    out.on = Object.assign(Slideshow.defaults().on, c.on || {});
    const keys = Slideshow.KINDS.map(k => k[0]);
    out.order = (Array.isArray(c.order) ? c.order.filter(k => keys.includes(k)) : []);
    keys.forEach(k => { if (!out.order.includes(k)) out.order.push(k); });
    out.seconds = Math.min(120, Math.max(3, Number(out.seconds) || 10));
    out.idleMin = Math.min(120, Math.max(0, Number(out.idleMin) || 0));
    return out;
  },
  cfg() { return Slideshow.normalize(App.state && App.state.controlShow, App.state && App.state.rulesShow); },
  get IDLE_MS() { return Slideshow.cfg().idleMin * 60000; },
  get SLIDE_MS() { return Slideshow.cfg().seconds * 1000; },
  idx: 0, timer: null, shownAt: 0, last: Date.now(),

  init() {
    const reset = () => {
      Slideshow.last = Date.now();
      if (Slideshow.active() && Date.now() - Slideshow.shownAt > 800) Slideshow.hide();
    };
    ['mousemove', 'mousedown', 'keydown', 'touchstart', 'wheel'].forEach(ev => window.addEventListener(ev, reset, { passive: true }));
    // الخروج من ملء الشاشة (Esc) يغلق شاشة العرض أيضاً
    document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement && Slideshow.active()) Slideshow.hide(); });
    setInterval(() => {
      if (!App.state) return;
      const ms = Slideshow.IDLE_MS;
      if (ms && !Slideshow.active() && Date.now() - Slideshow.last >= ms && !U.$('.modal-backdrop') && !U.$('.scr-present') && !U.$('.rs-play') && !U.$('#shell').hidden) Slideshow.show();
    }, 5000);
  },
  active() { return !U.$('#slideshow').hidden; },

  /** الشرائح المفعّلة بالترتيب: [{k, name, html}] */
  slides() {
    const st = App.state, C = App.ctx(), cfg = Slideshow.cfg();
    const S = Model.progressSummary(st);
    const today = U.today();
    const R = st.rulesShow || {};
    const logo = R.logo || '';
    const n = v => U.arNum(v);
    const hm = t => { const m = String(t || '').match(/^(\d{1,2}):(\d{2})/); return m ? n((Number(m[1]) % 12 || 12) + ':' + m[2]) : ''; };
    const stage = (k, name, color) => `<h2>نسبة ${name}</h2>${UI.ring(S[k], 320, null, color, U.pct(S.cnt[k].progress, S.n))}<p>${n(S.items.filter(i => i.stages[k] === 'done').length)} من ${n(S.n)} مادة · جارٍ ${n(S.cnt[k].progress)}</p>`;
    const examsBlock = date => {
      const slots = C.slotsOn(date);
      return `<div class="ss-ex">${slots.map(sl => {
        const xs = st.exams.filter(x => x.date === date && Number(x.period) === Number(sl.period));
        const a = xs.map(x => x.start).filter(Boolean).sort()[0], b = xs.map(x => x.end).filter(Boolean).sort().pop();
        return `<div class="ss-exp"><div class="ss-exh"><b>${U.esc(C.periodName(sl.period))}</b>${a ? `<span>${hm(a)} – ${hm(b)}</span>` : ''}</div>
          <div class="ss-exl">${xs.map(x => `<i><b>${U.esc(x.subject)}</b><small>${U.esc(x.grade)}</small></i>`).join('')}</div></div>`;
      }).join('')}</div>`;
    };
    const make = {
      logo: () => logo ? `<img class="ss-logo" src="${logo}" alt="">` : null,
      correction: () => stage('correction', 'التصحيح', 'var(--c1)'),
      audit: () => stage('audit', 'التدقيق', 'var(--c2)'),
      record: () => stage('record', 'الرصد', 'var(--c3)'),
      days: () => {
        const done = C.examDates.filter(d => d < today || (st.days[d] && st.days[d].locked)).length, total = C.examDates.length;
        if (!total) return null;
        return `<h2>تقدم أيام الامتحانات</h2>${UI.ring(U.pct(done, total), 260, n(done) + '/' + n(total), 'var(--c4)')}
          <div class="day-dots">${C.examDates.map(d => `<span class="${d < today || (st.days[d] && st.days[d].locked) ? 'done' : d === today ? 'today' : ''}"><i></i><small>${U.dateShort(d)}</small></span>`).join('')}</div>`;
      },
      active: () => {
        const a = C.slotsOn(today).reduce((t, sl) => t + C.activeCommittees(sl.date, sl.period).length, 0);
        return `<h2>اللجان النشطة اليوم</h2><div class="big-num">${n(a)}</div><p>${U.dateLabel(today)}</p>`;
      },
      today: () => C.slotsOn(today).length ? `<h2>امتحانات اليوم</h2><p class="ss-sub">${U.dateLabel(today)}</p>${examsBlock(today)}` : null,
      next: () => {
        const d = C.examDates.find(x => x > today);
        if (!d) return null;
        const days = Math.round((U.parse(d) - U.parse(today)) / 864e5);
        return `<h2>الامتحان القادم</h2><p class="ss-sub">${U.dateLabel(d)} — ${days === 1 ? 'غداً' : 'بعد ' + n(days) + ' أيام'}</p>${examsBlock(d)}`;
      },
      staffToday: () => {
        const slots = C.slotsOn(today);
        if (!slots.length) return null;
        let mains = 0, absent = 0, res = 0, act = 0;
        slots.forEach(sl => {
          C.activeCommittees(today, sl.period).forEach(c => Model.mains(st, today, sl.period, c.id).forEach(a => { mains++; if (a.absent) absent++; }));
          Model.reserves(st, today, sl.period).forEach(r => { res++; if (r.activated) act++; if (r.absent) absent++; });
        });
        const box = (v, l, cls) => `<div class="ss-k ${cls || ''}"><b>${n(v)}</b><span>${l}</span></div>`;
        return `<h2>المراقبون اليوم</h2><div class="ss-kpis">${box(mains, 'مراقب أساسي')}${box(res, 'احتياط')}${box(act, 'نزل من الاحتياط', 'warn')}${box(absent, 'غياب', absent ? 'bad' : '')}</div>`;
      },
      message: () => (cfg.msgTitle || cfg.msgText) ? `<div class="ss-msg"><h2>${U.esc(cfg.msgTitle)}</h2>${cfg.msgText ? `<p>${U.esc(cfg.msgText).replace(/\n/g, '<br>')}</p>` : ''}</div>` : null,
    };
    const name = k => (Slideshow.KINDS.find(x => x[0] === k) || [])[1];
    const out = cfg.order.filter(k => cfg.on[k] && make[k]).map(k => ({ k, name: name(k), html: make[k]() })).filter(x => x.html);
    return out.length ? out : [{ k: 'active', name: name('active'), html: make.active() }];
  },

  /** تركيب الشاشة (يُستعمل للعرض وللمعاينة المصغرة) */
  markup(idx) {
    const st = App.state, cfg = Slideshow.cfg(), s = Slideshow.slides();
    const i = ((idx % s.length) + s.length) % s.length, cur = s[i];
    const R = st.rulesShow || {}, logo = R.logo || '', now = new Date(), isLogo = cur.k === 'logo';
    const clock = cfg.showClock ? `<span dir="ltr" class="ss-clock">${U.arNum((now.getHours() % 12 || 12) + ':' + U.pad(now.getMinutes()))}</span>` : '';
    const date = cfg.showDate ? `<span class="ss-date">${U.dateLabel(U.today())}</span>` : '';
    return {
      cls: 'slideshow' + (cfg.theme === 'light' ? ' lt' : ''),
      html: (logo && cfg.watermark && !isLogo ? `<div class="ss-wm"><img src="${logo}" alt=""></div>` : '') +
        `<div class="ss-top"><span class="ss-title">${logo ? `<img src="${logo}" alt="">` : ''}${U.esc(cfg.title || st.header.title || 'نظام الكنترول')}</span><span class="ss-tr">${date}${clock}</span></div>
        <div class="ss-slide ${isLogo ? 'ss-logo-s' : ''}">${cur.html}</div>
        ${cfg.showDots ? `<div class="ss-dots">${s.map((_, j) => `<i class="${j === i ? 'on' : ''}"></i>`).join('')}</div>` : ''}
        ${cfg.showHint ? '<div class="ss-hint">حرّك الفأرة أو المس الشاشة للعودة</div>' : ''}<div class="ss-copy">${U.esc(COPYRIGHT)}</div>`,
    };
  },

  show() {
    if (!App.state) return;
    const el = U.$('#slideshow');
    el.hidden = false;
    Slideshow.shownAt = Date.now();
    Slideshow.idx = 0;
    Slideshow.draw();
    clearInterval(Slideshow.timer);
    Slideshow.timer = setInterval(() => { Slideshow.idx++; Slideshow.draw(); }, Slideshow.SLIDE_MS);
    if (el.requestFullscreen && !document.fullscreenElement) el.requestFullscreen().catch(() => {});
  },
  draw() {
    const el = U.$('#slideshow'), m = Slideshow.markup(Slideshow.idx);
    el.className = m.cls;
    el.innerHTML = m.html;
  },
  hide() {
    clearInterval(Slideshow.timer);
    U.$('#slideshow').hidden = true;
    Slideshow.last = Date.now();
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  },
};
