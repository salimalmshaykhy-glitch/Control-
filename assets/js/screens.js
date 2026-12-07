/* شاشات اللجان: شريحة لكل لجنة في كل امتحان، تُصدَّر ملف PowerPoint بنفس التصميم */
'use strict';

const Screens = {
  date: null,
  FONTS: ['Arial', 'Tahoma', 'Sakkal Majalla', 'Traditional Arabic', 'Simplified Arabic', 'Calibri'],
  COLORS: { bg: '1F2229', line: 'D9DDE3', text: 'FFFFFF', subject: 'F6C744' },

  /* تخطيط الشريحة بالبوصة (16:9 = 10 × 5.625) مأخوذ من التصميم المرجعي */
  BOX: {
    head: { x: 0.34, y: 0.34, w: 9.33, h: 1.25 },
    subject: { x: 0.34, y: 1.79, w: 9.33, h: 0.98 },
    when: { x: 0.34, y: 2.97, w: 9.33, h: 1.10 },
    committee: { x: 6.91, y: 4.27, w: 2.77, h: 0.95 },
    seats: { x: 3.30, y: 4.27, w: 3.46, h: 0.95 },
    students: { x: 0.34, y: 4.27, w: 2.81, h: 0.95 },
  },
  SIZE: { head1: 22, head2: 20, subject: 40, when: 21, committee: 24, seats: 22, students: 22 },

  year(st) { return (st.screens.year || '').trim() || U.academicYear(st.settings.startDate); },

  /** «العاشر» ← «الصف العاشر»، و«الصف العاشر» تبقى كما هي (بلا تكرار «الصف الصف») */
  gradeText(g) { g = String(g || '').trim(); return /^الصف\s/.test(g) ? g : 'الصف ' + g; },
  /** ٠٨:٠٠ ← ٨:٠٠ */
  clock(t) { return U.arNum(String(t || '').replace(/^0(\d)/, '$1')); },

  dateText(d) { const [y, m, dd] = d.split('-'); return `${U.arNum(dd)} / ${U.arNum(m)} / ${U.arNum(y)}م`; },

  /** كل شرائح يوم معيّن (أو كل الأيام) مع نواقص البيانات لكل شريحة */
  slides(dates) {
    const st = App.state, C = App.ctx();
    const seats = Model.seatRanges(st);
    const out = [];
    dates.forEach(date => C.slotsOn(date).forEach(sl => C.activeCommittees(date, sl.period).forEach(c => {
      const x = C.examFor(c.grade, date, sl.period);
      const r = seats[c.id];
      const duration = Model.examDuration(st, x);
      const issues = [];
      if (!(Number(c.students) > 0)) issues.push('عدد الطلاب غير مُدخل');
      if (!duration) issues.push('وقت الامتحان (من – إلى) غير محدد في جدول الامتحانات');
      if (!String(x.subject || '').trim()) issues.push('المادة غير مُدخلة');
      out.push({
        date, period: sl.period, committee: c, issues,
        head1: (st.screens.title || '').trim(),
        head2: `(${Screens.gradeText(c.grade)} – العام الدراسي: ${Screens.year(st)})`,
        subject: x.subject,
        when: `يوم ${U.dayName(date)} ${Screens.dateText(date)}\n`
          + (x.start && x.end ? `من الساعة ${Screens.clock(x.start)} إلى الساعة ${Screens.clock(x.end)}` + (duration ? `   (${duration})` : '') : `الزمن: ${duration || '—'}`),
        committeeName: U.committeeName(c.num),
        seats: r && r.to ? `أرقام الجلوس: ${U.arNum(r.from)} – ${U.arNum(r.to)}` : 'أرقام الجلوس: —',
        students: `عدد الطلاب: ${Number(c.students) > 0 ? U.arNum(c.students) : '—'}`,
      });
    })));
    return out;
  },

  /** نواقص عامة: صفوف لها امتحانات بلا لجان، عنوان فارغ */
  generalIssues() {
    const st = App.state, C = App.ctx();
    const issues = [];
    if (!(st.screens.title || '').trim()) issues.push('عنوان الامتحان فارغ');
    const gradesWithCommittees = new Set(st.committees.map(c => U.matchKey(c.grade)));
    Array.from(new Set(st.exams.map(x => x.grade))).forEach(g => {
      if (!gradesWithCommittees.has(U.matchKey(g))) issues.push(`الصف «${g}» له امتحانات لكن لا توجد له لجان`);
    });
    if (!C.examDates.length) issues.push('لا توجد امتحانات في الجداول بعد');
    return issues;
  },

  /* ---------- المعاينة (HTML بنفس قياسات الشريحة) ---------- */
  boxHtml(b, inner, cls) {
    const pc = (v, t) => (v / t * 100).toFixed(2) + '%';
    return `<div class="scr-box ${cls || ''}" style="left:${pc(b.x, 10)};top:${pc(b.y, 5.625)};width:${pc(b.w, 10)};height:${pc(b.h, 5.625)}">${inner}</div>`;
  },
  slideHtml(s) {
    const B = Screens.BOX, Z = Screens.SIZE;
    const fs = pt => `style="font-size:${(pt / 720 * 100).toFixed(2)}cqw"`; // عرض الشريحة 720 نقطة
    return `<div class="scr-slide" style="font-family:'${U.esc(App.state.screens.font)}',Tajawal,Arial,sans-serif">
      ${Screens.boxHtml(B.head, `<div ${fs(Z.head1)}>${U.esc(s.head1)}</div><div ${fs(Z.head2)}>${U.esc(s.head2)}</div>`)}
      ${Screens.boxHtml(B.subject, `<div ${fs(Z.subject)}>${U.esc(s.subject)}</div>`, 'subj')}
      ${Screens.boxHtml(B.when, `<div ${fs(Z.when)} class="pre">${U.esc(s.when)}</div>`)}
      ${Screens.boxHtml(B.committee, `<div ${fs(Z.committee)}>${U.esc(s.committeeName)}</div>`)}
      ${Screens.boxHtml(B.seats, `<div ${fs(Z.seats)}>${U.esc(s.seats)}</div>`)}
      ${Screens.boxHtml(B.students, `<div ${fs(Z.students)}>${U.esc(s.students)}</div>`)}
    </div>`;
  },

  /** قائمة منسدلة بشاشات لجان يوم واحد (للوحة التحكم) */
  pickerHtml(date) {
    const C = App.ctx(), list = Screens.slides([date]);
    if (!list.length) return '';
    const groups = C.slotsOn(date).map(sl => {
      const items = list.map((s, i) => [s, i]).filter(([s]) => s.period === sl.period);
      return `<optgroup label="${U.esc(C.periodName(sl.period))}">${items.map(([s, i]) =>
        `<option value="${i}">${U.esc(s.committeeName)} — ${U.esc(s.committee.grade)} — ${U.esc(s.subject)}${s.issues.length ? ' ⚠' : ''}</option>`).join('')}</optgroup>`;
    }).join('');
    return `<label class="scr-pick"><span>${icon('screens')} شاشات اللجان</span>
      <select data-scr-date="${date}"><option value="">اختر لجنة لعرض شاشتها…</option>${groups}
        <optgroup label="أخرى"><option value="ppt">⬇ تصدير شاشات هذا اليوم (PowerPoint)</option></optgroup></select></label>`;
  },
  bindPicker(root) {
    U.$$('select[data-scr-date]', root).forEach(sel => sel.addEventListener('change', () => {
      const v = sel.value, date = sel.dataset.scrDate;
      sel.value = '';
      if (v === 'ppt') return Screens.export([date], `شاشات-اللجان-${date}.pptx`);
      if (v !== '') Screens.present(Screens.slides([date]), Number(v));
    }));
  },

  /** عرض شاشة لجنة بملء الشاشة، مع التنقل بين لجان اليوم */
  present(list, i) {
    if (!list.length) return;
    const ov = document.createElement('div');
    ov.className = 'scr-present';
    const draw = () => {
      const s = list[i];
      ov.innerHTML = `<div class="scr-stage">${Screens.slideHtml(s)}</div>
        <div class="scr-bar">
          <button data-k="prev" title="السابقة">→</button>
          <span>${U.esc(App.ctx().periodName(s.period))} — ${U.esc(s.committeeName)} (${i + 1} من ${list.length})</span>
          <button data-k="next" title="التالية">←</button>
          <button data-k="fs" title="ملء الشاشة">⛶</button>
          <button data-k="x" title="إغلاق (Esc)">✕</button>
        </div>`;
    };
    const go = d => { i = (i + d + list.length) % list.length; draw(); };
    const key = e => {
      if (e.key === 'Escape') close();
      else if (e.key === 'ArrowLeft') go(1);
      else if (e.key === 'ArrowRight') go(-1);
    };
    const close = () => {
      document.removeEventListener('keydown', key);
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
      ov.parentNode && ov.parentNode.removeChild(ov);
    };
    ov.addEventListener('click', e => {
      const k = e.target.closest('[data-k]');
      if (!k) return;
      if (k.dataset.k === 'x') close();
      else if (k.dataset.k === 'next') go(1);
      else if (k.dataset.k === 'prev') go(-1);
      else if (k.dataset.k === 'fs') (document.fullscreenElement ? document.exitFullscreen() : ov.requestFullscreen()).catch(() => {});
    });
    document.addEventListener('keydown', key);
    draw();
    document.body.appendChild(ov);
  },

  /* ---------- التصدير إلى PowerPoint ---------- */
  load() {
    if (window.PptxGenJS) return Promise.resolve();
    return new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = 'https://cdn.jsdelivr.net/npm/pptxgenjs@3.12.0/dist/pptxgen.bundle.js';
      s.onload = resolve;
      s.onerror = () => reject(new Error('تعذّر تحميل مكتبة PowerPoint — تحقق من الاتصال بالإنترنت'));
      document.head.appendChild(s);
    });
  },

  async export(dates, fileName) {
    const st = App.state;
    const slides = Screens.slides(dates);
    if (!slides.length) return UI.alert('لا توجد لجان نشطة في هذا اليوم.');
    const bad = slides.filter(s => s.issues.length).length + Screens.generalIssues().length;
    if (bad && !(await UI.confirm(`توجد بيانات ناقصة في ${bad} موضعاً (ستظهر في الشرائح كـ «—»). هل تريد التصدير رغم ذلك؟`, 'بيانات ناقصة', 'تصدير'))) return;
    try {
      await Screens.load();
      const pptx = new PptxGenJS();
      pptx.layout = 'LAYOUT_16x9';
      pptx.rtlMode = true;
      pptx.title = 'شاشات اللجان';
      const K = Screens.COLORS, B = Screens.BOX, Z = Screens.SIZE, font = st.screens.font || 'Arial';
      slides.forEach(s => {
        const sl = pptx.addSlide();
        sl.background = { color: K.bg };
        const box = (text, b, opt) => sl.addText(text, Object.assign({
          x: b.x, y: b.y, w: b.w, h: b.h, shape: pptx.ShapeType.rect,
          line: { color: K.line, width: 2.25 }, fill: { color: K.bg },
          color: K.text, bold: true, fontFace: font, align: 'center', valign: 'middle',
          rtlMode: true, lang: 'ar-OM', margin: 4, fit: 'shrink',
        }, opt));
        box([{ text: s.head1, options: { fontSize: Z.head1, breakLine: true } }, { text: s.head2, options: { fontSize: Z.head2 } }], B.head, { paraSpaceAfter: 2 });
        box(s.subject || '—', B.subject, { fontSize: Z.subject, color: K.subject });
        box(s.when, B.when, { fontSize: Z.when });
        box(s.committeeName, B.committee, { fontSize: Z.committee });
        box(s.seats, B.seats, { fontSize: Z.seats });
        box(s.students, B.students, { fontSize: Z.students });
      });
      const blob = await pptx.write({ outputType: 'blob' });
      U.download(fileName, blob, 'application/vnd.openxmlformats-officedocument.presentationml.presentation');
      UI.toast(`تم تصدير ${slides.length} شريحة`, 'ok');
    } catch (e) {
      Reporter.error('Screens.export', e);
      UI.alert('تعذّر إنشاء ملف PowerPoint: ' + e.message);
    }
  },
};

/* ======================= صفحة شاشات اللجان ======================= */
Views.screens = el => {
  const st = App.state, C = App.ctx();
  const dates = C.examDates;
  if (!Screens.date || !dates.includes(Screens.date)) Screens.date = dates.find(d => d >= U.today()) || dates[0] || null;
  const general = Screens.generalIssues();
  const all = Screens.slides(dates);
  const allIssues = all.filter(s => s.issues.length).length + general.length;
  const daySlides = Screens.date ? all.filter(s => s.date === Screens.date) : [];

  el.innerHTML = `
  <div class="grid two">
    <div class="card"><h3>بيانات الشاشات</h3>
      <label class="field"><span>عنوان الامتحان (السطر الأول)</span><input data-path="screens.title" data-label="عنوان شاشات اللجان" value="${val(st.screens.title)}"></label>
      <label class="field"><span>العام الدراسي</span><input data-path="screens.year" data-label="العام الدراسي في الشاشات" placeholder="${val(U.academicYear(st.settings.startDate))}" value="${val(st.screens.year)}">
        <small class="muted">اتركه فارغاً ليُحسب تلقائياً من تاريخ بداية الامتحانات.</small></label>
      <label class="field"><span>خط الشرائح</span><select data-path="screens.font" data-label="خط الشرائح">${Screens.FONTS.map(f =>
        `<option ${f === st.screens.font ? 'selected' : ''}>${f}</option>`).join('')}</select></label>
      <p class="muted">بقية البيانات تُؤخذ تلقائياً: المادة والتاريخ من <a href="#exams">جداول الامتحانات</a>، والزمن من وقت الفترة (أو عمود «الزمن» في الجداول)، واللجنة وعدد الطلاب وأرقام الجلوس من <a href="#committees">اللجان</a>.</p>
    </div>
    <div class="card"><h3>الجاهزية والتصدير</h3>
      ${allIssues ? `<div class="alert bad">توجد بيانات ناقصة في ${allIssues} موضعاً — أكملها لتكون الشاشات جاهزة.</div>`
        : all.length ? `<div class="alert ok">✓ كل الشاشات جاهزة للتصدير (${all.length} شريحة).</div>` : ''}
      ${general.length ? `<ul class="issues">${general.map(i => `<li>${U.esc(i)}</li>`).join('')}</ul>` : ''}
      <div class="row-btns">
        <button class="btn primary" data-act="expDay" ${daySlides.length ? '' : 'disabled'}>⬇ تصدير شاشات اليوم المختار (PowerPoint)</button>
        <button class="btn" data-act="expAll" ${all.length ? '' : 'disabled'}>⬇ تصدير كل الأيام في ملف واحد</button>
      </div>
      ${dates.length ? `<div class="tbl-wrap" style="margin-top:12px"><table class="tbl"><thead><tr><th>اليوم</th><th>الشرائح</th><th>الحالة</th><th></th></tr></thead><tbody>
        ${dates.map(d => { const ds = all.filter(s => s.date === d); const n = ds.filter(s => s.issues.length).length; return `<tr class="${d === Screens.date ? 'sel-row' : ''}">
          <td>${U.dateLabel(d)}</td><td>${ds.length}</td><td>${n ? `<span class="badge bad">${n} ناقصة</span>` : '<span class="badge ok">جاهز</span>'}</td>
          <td><button class="btn sm" data-act="pick" data-d="${d}">معاينة</button></td></tr>`; }).join('')}
      </tbody></table></div>` : ''}
    </div>
  </div>
  ${Screens.date ? `<div class="card"><h3>معاينة شاشات ${U.dateLabel(Screens.date)} (${daySlides.length} شريحة)</h3>
    <div class="scr-grid">${daySlides.map(s => `<figure class="scr-item">${Screens.slideHtml(s)}
      <figcaption>${U.esc(C.periodName(s.period))} — ${U.esc(s.committeeName)}${s.issues.length ? ` <span class="badge bad">${U.esc(s.issues.join('، '))}</span>` : ''}</figcaption></figure>`).join('')}</div>
  </div>` : `<div class="card">${emptyState('أدخل جداول الامتحانات واللجان لتظهر الشاشات هنا.', '<a class="btn primary" href="#exams">جداول الامتحانات</a>')}</div>`}`;

  bindPaths(el);
  onAct(el, {
    pick: d => { Screens.date = d.d; App.render(); },
    expDay: () => Screens.export([Screens.date], `شاشات-اللجان-${Screens.date}.pptx`),
    expAll: () => Screens.export(dates, 'شاشات-اللجان-كل-الأيام.pptx'),
  });
};
