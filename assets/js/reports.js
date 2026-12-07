/* إنجاز المواد، التقارير والإحصائيات، الطباعة، Excel، شاشة العرض */
'use strict';

const STAGES = [['correction', 'التصحيح', 'المعلم'], ['audit', 'التدقيق', 'الكنترول'], ['record', 'الرصد النهائي', 'الكنترول']];
const STATUS = [['none', 'لم يبدأ'], ['progress', 'جارٍ'], ['done', 'منتهٍ']];

/** آخر يوم تصحيح لامتحان */
function correctionLastDay(x) {
  let d = x.date, left = Number(x.correctionDays) || 0, last = null, guard = 0;
  while (left > 0 && guard++ < 200) { if (!U.isWeekend(d)) { last = d; left--; } d = U.addDays(d, 1); }
  return last;
}

/* ======================= إنجاز المواد ======================= */
Views.progress = el => {
  const st = App.state, C = App.ctx();
  const S = Model.progressSummary(st);
  const today = U.today();
  const teachersOf = it => st.staff.filter(p => C.teachesSubject(p, it.subject) && (!p.grades.length || p.grades.some(g => U.norm(g) === U.norm(it.grade))));
  // اقتراحات إنهاء الإعفاء: انتهى التصحيح ولا يزال للمعلمين أيام تصحيح قادمة
  const suggestions = S.items.filter(it => it.stages.correction === 'done' &&
    it.exams.some(x => !x.correctionEndedOn && (correctionLastDay(x) || '') > today) && teachersOf(it).length);

  el.innerHTML = `
  <div class="grid three">
    ${STAGES.map(([k, label], i) => `<div class="card stage-card"><h3>${label}</h3>${UI.ring(S[k], 130, null, `var(--c${i + 1})`)}
      <p class="muted">${S.items.filter(it => it.stages[k] === 'done').length} منتهٍ — ${S.items.filter(it => it.stages[k] === 'progress').length} جارٍ — من ${S.n}</p></div>`).join('')}
  </div>
  ${suggestions.map(it => `<div class="alert info suggest">
    <div>انتهى تصحيح <b>${U.esc(it.subject)} — ${U.esc(it.grade)}</b>. اقتراح: إنهاء إعفاء معلميها (${teachersOf(it).map(p => U.esc(p.name)).join('، ')}) وإعادتهم للمراقبة من الغد.</div>
    <button class="btn primary sm" data-act="endCorr" data-key="${U.esc(it.key)}">إنهاء الإعفاء</button></div>`).join('')}
  <div class="card">
    <h3>متابعة كل مادة (المادة + الصف)</h3>
    <p class="muted">المراحل: التصحيح (المعلم) ← التدقيق (الكنترول) ← الرصد النهائي (الكنترول).</p>
    ${S.items.length ? `<div class="tbl-wrap"><table class="tbl progress-tbl"><thead><tr><th>المادة</th><th>الصف</th><th>تاريخ الامتحان</th>
      ${STAGES.map(s => `<th>${s[1]}</th>`).join('')}<th>الإنجاز</th></tr></thead><tbody>
    ${S.items.map(it => {
      const v = s => s === 'done' ? 1 : s === 'progress' ? 0.5 : 0;
      const pct = Math.round((v(it.stages.correction) + v(it.stages.audit) + v(it.stages.record)) / 3 * 100);
      return `<tr><td><b>${U.esc(it.subject)}</b></td><td>${U.esc(it.grade)}</td><td>${U.dateLabel(it.date)}</td>
        ${STAGES.map(([k]) => `<td><div class="seg">${STATUS.map(([sv, sl]) =>
          `<button class="${it.stages[k] === sv ? 'on ' + sv : ''}" data-act="set" data-key="${U.esc(it.key)}" data-stage="${k}" data-v="${sv}">${sl}</button>`).join('')}</div></td>`).join('')}
        <td class="w-bar">${UI.bar(pct, pct === 100 ? 'ok' : '')}<small>${pct}%</small></td></tr>`;
    }).join('')}</tbody></table></div>` : emptyState('تظهر المواد هنا تلقائياً بعد إدخال جداول الامتحانات.')}
  </div>`;

  onAct(el, {
    set: d => {
      const it = S.items.find(x => x.key === d.key);
      if (it.stages[d.stage] === d.v) return;
      const stageName = STAGES.find(s => s[0] === d.stage)[1];
      App.mutate(`${stageName} ${it.subject} (${it.grade}): ${STATUS.find(s => s[0] === d.v)[1]}`, st => {
        st.progress[d.key] = Object.assign({ correction: 'none', audit: 'none', record: 'none' }, st.progress[d.key] || {}, { [d.stage]: d.v });
      });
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
        <button class="btn primary" data-act="sig">🖨 كشف التوقيع الصباحي</button>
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
    <div class="tbl-wrap"><table class="tbl"><thead><tr><th>م</th><th>الاسم</th><th>الصفة</th><th>رصيد المراقبات الأساسية</th><th>الاحتياط</th><th>نزل من الاحتياط</th><th>أيام التصحيح</th><th>الغياب</th><th>الأيام المتاحة</th></tr></thead><tbody>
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
        const ex = C.examFor(c.grade, sl.date, sl.period);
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
  header(subtitle) {
    const h = App.state.header;
    const nl = s => U.esc(s || '').replace(/\n/g, '<br>');
    // كل سطر في الترويسة يبقى سطراً واحداً؛ يصغر الخط تلقائياً إذا طال السطر
    const longest = Math.max(1, ...[h.right, h.left].join('\n').split('\n').map(x => x.trim().length));
    const fs = Math.max(7, Math.min(11, 380 / longest)).toFixed(1);
    return `<div class="p-head" style="--hfs:${fs}pt"><div class="p-r" style="font-size:${fs}pt">${nl(h.right)}</div><div class="p-logo">${h.logo ? `<img src="${h.logo}">` : ''}</div><div class="p-l" style="font-size:${fs}pt">${nl(h.left)}</div></div>
      <h1 class="p-title">${U.esc(h.title)}</h1>${subtitle ? `<h2 class="p-sub">${subtitle}</h2>` : ''}`;
  },
  footer() {
    const sigs = (App.state.header.signatures || []).filter(Boolean);
    return sigs.length ? `<div class="p-sigs">${sigs.map(s => `<div><b>${U.esc(s)}</b><span>....................................</span></div>`).join('')}</div>` : '';
  },
  go(html, landscape) {
    const root = U.$('#print-root');
    root.innerHTML = (landscape ? '<style>@page{size:A4 landscape}</style>' : '') + `<div class="p-page">${html}</div>`;
    const imgs = U.$$('img', root);
    Promise.all(imgs.map(i => i.complete ? 1 : new Promise(r => { i.onload = i.onerror = r; }))).then(() => {
      setTimeout(() => { try { window.print(); } catch (e) { UI.toast("الطباعة غير متاحة هنا", "warn"); } }, 50);
    });
  },
  name(id) { return U.esc((App.ctx().staffById[id] || {}).name || ''); },

  preview() {
    Print.go(Print.header('معاينة الترويسة') + '<p style="text-align:center">— محتوى الكشف —</p>' + Print.footer());
  },

  signatureSheet(date) {
    const st = App.state, C = App.ctx();
    let body = Print.header(`كشف التوقيع الصباحي — ${U.dateLabel(date)}`);
    C.slotsOn(date).forEach(sl => {
      body += `<h3 class="p-h3">${U.esc(C.periodName(sl.period))}</h3><table class="p-tbl"><thead><tr><th style="width:22%">اللجنة ومقرها</th><th style="width:22%">المادة / الصف</th><th>اسم المراقب</th><th style="width:24%">التوقيع</th></tr></thead><tbody>`;
      C.activeCommittees(date, sl.period).forEach(c => {
        const ex = C.examFor(c.grade, date, sl.period);
        const mains = Model.mains(st, date, sl.period, c.id);
        const rows = Math.max(1, mains.length);
        for (let i = 0; i < rows; i++) {
          body += `<tr>${i === 0 ? `<td rowspan="${rows}"><b>${U.committeeName(c.num)}</b><br><small>${U.esc(c.hall || '')}</small></td><td rowspan="${rows}">${U.esc(ex.subject)}<br><small>${U.esc(c.grade)}</small></td>` : ''}
            <td>${mains[i] ? Print.name(mains[i].staffId) : '<i>— ناقصة —</i>'}</td><td></td></tr>`;
        }
      });
      body += '</tbody></table>';
    });
    body += `<h3 class="p-h3">المراقبون الاحتياط</h3><table class="p-tbl"><thead><tr><th style="width:8%">م</th><th>الاسم</th><th style="width:22%">الفترة</th><th style="width:24%">التوقيع</th></tr></thead><tbody>`;
    let i = 0;
    C.slotsOn(date).forEach(sl => Model.reserves(st, date, sl.period).forEach(a => {
      body += `<tr><td>${++i}</td><td>${Print.name(a.staffId)}</td><td>${U.esc(C.periodName(sl.period))}</td><td></td></tr>`;
    }));
    if (!i) body += '<tr><td colspan="4">—</td></tr>';
    body += '</tbody></table>' + Print.footer();
    Print.go(body);
  },

  dailyLocations(date) {
    const st = App.state, C = App.ctx();
    const rows = [];
    C.slotsOn(date).forEach(sl => C.activeCommittees(date, sl.period).forEach(c =>
      Model.mains(st, date, sl.period, c.id).forEach(a => rows.push({ n: (C.staffById[a.staffId] || {}).name || '', c, p: sl.period }))));
    rows.sort((a, b) => a.n.localeCompare(b.n, 'ar'));
    let body = Print.header(`كشف مواقع المعلمين — ${U.dateLabel(date)}`) +
      `<table class="p-tbl"><thead><tr><th>م</th><th>اسم المعلم</th><th>رقم اللجنة</th><th>القاعة/المقر</th><th>الفترة</th></tr></thead><tbody>${rows.map((r, i) =>
        `<tr><td>${i + 1}</td><td>${U.esc(r.n)}</td><td>${U.committeeName(r.c.num)} (${r.c.num})</td><td>${U.esc(r.c.hall)}</td><td>${U.esc(C.periodName(r.p))}</td></tr>`).join('')}</tbody></table>
      <h3 class="p-h3">المراقبون الاحتياط</h3><table class="p-tbl"><thead><tr><th>م</th><th>الاسم</th><th>الفترة</th></tr></thead><tbody>`;
    let i = 0;
    C.slotsOn(date).forEach(sl => Model.reserves(st, date, sl.period).forEach(a => { body += `<tr><td>${++i}</td><td>${Print.name(a.staffId)}</td><td>${U.esc(C.periodName(sl.period))}</td></tr>`; }));
    if (!i) body += '<tr><td colspan="3">—</td></tr>';
    Print.go(body + '</tbody></table>' + Print.footer());
  },

  dayFinal(date) {
    const st = App.state, C = App.ctx();
    let body = Print.header(`الكشف النهائي لليوم — ${U.dateLabel(date)}`);
    C.slotsOn(date).forEach(sl => {
      const res = Model.reserves(st, date, sl.period);
      body += `<h3 class="p-h3">${U.esc(C.periodName(sl.period))}</h3><table class="p-tbl"><thead><tr><th>اللجنة</th><th>القاعة/المقر</th><th>المادة / الصف</th><th>من راقب فعلياً</th></tr></thead><tbody>`;
      C.activeCommittees(date, sl.period).forEach(c => {
        const ex = C.examFor(c.grade, date, sl.period);
        const names = [];
        Model.mains(st, date, sl.period, c.id).forEach(a => {
          if (!a.absent) names.push(Print.name(a.staffId));
          const sub = res.find(r => r.activated && r.replacing === a.id);
          if (sub) names.push(Print.name(sub.staffId) + ' <small>(من الاحتياط)</small>');
        });
        body += `<tr><td>${U.committeeName(c.num)}</td><td>${U.esc(c.hall)}</td><td>${U.esc(ex.subject)} / ${U.esc(c.grade)}</td><td>${names.join('، ') || '—'}</td></tr>`;
      });
      body += `</tbody></table><table class="p-tbl"><thead><tr><th>المراقب الاحتياط</th><th>الحالة</th></tr></thead><tbody>${res.map(r =>
        `<tr><td>${Print.name(r.staffId)}</td><td>${r.activated ? 'نزل للمراقبة' : 'لم يُستدعَ'}</td></tr>`).join('') || '<tr><td colspan="2">—</td></tr>'}</tbody></table>`;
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
          const ex = C.examFor(c.grade, d, sl.period);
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
      XLSX.utils.book_append_sheet(wb, ws, sheetName);
      wb.Workbook = { Views: [{ RTL: true }] };
      XLSX.writeFile(wb, filename);
    } catch (e) {
      Reporter.error('Excel.writeSheet', e);
      UI.alert(e.message);
    }
  },
};

/* ======================= شاشة العرض الإحصائية (Idle Slideshow) ======================= */
const Slideshow = {
  IDLE_MS: 5 * 60 * 1000,
  SLIDE_MS: 10 * 1000,
  idx: 0, timer: null, shownAt: 0, last: Date.now(),

  init() {
    const reset = () => {
      Slideshow.last = Date.now();
      if (Slideshow.active() && Date.now() - Slideshow.shownAt > 800) Slideshow.hide();
    };
    ['mousemove', 'mousedown', 'keydown', 'touchstart', 'wheel'].forEach(ev => window.addEventListener(ev, reset, { passive: true }));
    setInterval(() => {
      if (!Slideshow.active() && Date.now() - Slideshow.last >= Slideshow.IDLE_MS && !U.$('.modal-backdrop') && !U.$('#shell').hidden) Slideshow.show();
    }, 5000);
  },
  active() { return !U.$('#slideshow').hidden; },

  slides() {
    const st = App.state, C = App.ctx();
    const S = Model.progressSummary(st);
    const today = U.today();
    const done = C.examDates.filter(d => d < today || (st.days[d] && st.days[d].locked)).length;
    const total = C.examDates.length;
    const active = C.slotsOn(today).reduce((n, sl) => n + C.activeCommittees(sl.date, sl.period).length, 0);
    return [
      `<h2>نسبة التصحيح</h2>${UI.ring(S.correction, 320, null, 'var(--c1)')}<p>${S.items.filter(i => i.stages.correction === 'done').length} من ${S.n} مادة</p>`,
      `<h2>نسبة التدقيق</h2>${UI.ring(S.audit, 320, null, 'var(--c2)')}<p>${S.items.filter(i => i.stages.audit === 'done').length} من ${S.n} مادة</p>`,
      `<h2>نسبة الرصد</h2>${UI.ring(S.record, 320, null, 'var(--c3)')}<p>${S.items.filter(i => i.stages.record === 'done').length} من ${S.n} مادة</p>`,
      `<h2>تقدم أيام الامتحانات</h2>${UI.ring(U.pct(done, total), 260, done + '/' + total, 'var(--c4)')}
        <div class="day-dots">${C.examDates.map(d => `<span class="${d < today || (st.days[d] && st.days[d].locked) ? 'done' : d === today ? 'today' : ''}"><i></i><small>${U.dateShort(d)}</small></span>`).join('')}</div>`,
      `<h2>اللجان النشطة اليوم</h2><div class="big-num">${active}</div><p>${U.dateLabel(today)}</p>`,
    ];
  },

  show() {
    if (!App.state) return;
    const el = U.$('#slideshow');
    el.hidden = false;
    Slideshow.shownAt = Date.now();
    Slideshow.idx = 0;
    Slideshow.draw();
    clearInterval(Slideshow.timer);
    Slideshow.timer = setInterval(() => { Slideshow.idx = (Slideshow.idx + 1) % 5; Slideshow.draw(); }, Slideshow.SLIDE_MS);
    if (el.requestFullscreen && !document.fullscreenElement) el.requestFullscreen().catch(() => {});
  },
  draw() {
    const el = U.$('#slideshow');
    const s = Slideshow.slides();
    const now = new Date();
    el.innerHTML = `<div class="ss-top"><span>${U.esc(App.state.header.title || 'نظام الكنترول')}</span><span dir="ltr">${U.pad(now.getHours())}:${U.pad(now.getMinutes())}</span></div>
      <div class="ss-slide">${s[Slideshow.idx]}</div>
      <div class="ss-dots">${s.map((_, i) => `<i class="${i === Slideshow.idx ? 'on' : ''}"></i>`).join('')}</div>
      <div class="ss-hint">حرّك الفأرة أو المس الشاشة للعودة</div>`;
  },
  hide() {
    clearInterval(Slideshow.timer);
    U.$('#slideshow').hidden = true;
    Slideshow.last = Date.now();
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  },
};
