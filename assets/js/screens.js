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
      const x = C.examOf(c, date, sl.period);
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
        <optgroup label="أخرى"><option value="ppt">⬇ تصدير شاشات هذا اليوم (PowerPoint)</option><option value="live">🖥 تنزيل الشاشة التفاعلية لهذا اليوم (HTML)</option></optgroup></select></label>`;
  },
  bindPicker(root) {
    U.$$('select[data-scr-date]', root).forEach(sel => sel.addEventListener('change', () => {
      const v = sel.value, date = sel.dataset.scrDate;
      sel.value = '';
      if (v === 'ppt') return Screens.export([date], `شاشات-اللجان-${date}.pptx`);
      if (v === 'live') return Screens.exportLive([date], `شاشة-اللجان-التفاعلية-${date}.html`);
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
        <button class="btn scr-live-btn" data-act="liveDay" ${daySlides.length ? '' : 'disabled'}>🖥 تنزيل شاشة تفاعلية لليوم المختار (HTML)</button>
      </div>
      <details class="help-box"><summary>🖥 ما الشاشة التفاعلية؟</summary><div class="help-body">
        <p>ملف واحد لليوم تفتحه بمتصفح Chrome على شاشة كل قاعة، ويُختار رقم اللجنة مرة واحدة فيتذكّرها الجهاز. تعرض بيانات اللجنة كما في الشرائح، ومعها <b>الساعة بتوقيت مسقط</b> و<b>الوقت المتبقي</b>:</p>
        <ul><li>الأرباع تُكتب بالكلمات: ساعتان ونصف، ساعتان وربع، ساعة وثلاثة أرباع، نصف ساعة، ربع ساعة…</li>
        <li>وما عداها بالأرقام: ٢:٢٩ ، أو «٢٩ دقيقة» عند أقل من ساعة.</li>
        <li>قبل البدء: «يبدأ الامتحان بعد…»، وفي آخر ١٥ دقيقة يصفرّ، وآخر ٥ دقائق يحمرّ، ثم «انتهى وقت الامتحان».</li>
        <li>إن كان للجنة امتحان في الفترتين تنتقل الشاشة تلقائياً للفترة الثانية بعد انتهاء الأولى.</li></ul>
        <p class="muted">يعمل دون إنترنت ودون تسجيل دخول، ولا يحتوي إلا بيانات الشاشات. اضغط مرتين لملء الشاشة.</p></div></details>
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
    liveDay: () => Screens.exportLive([Screens.date], `شاشة-اللجان-التفاعلية-${Screens.date}.html`),
  });
};

/* ======================= شاشة اللجنة التفاعلية (HTML) ======================= */
/* ملف مستقل لكل يوم: يختار المشرف لجنته مرة واحدة، فتعرض الشاشة بياناتها مع ساعة بتوقيت مسقط والوقت المتبقي بالكلمات */
Screens.liveDoc = function (dates) {
  const st = App.state;
  const list = Screens.slides(dates).map(s => {
    const x = App.ctx().examOf(s.committee, s.date, s.period) || {};
    return { cid: s.committee.id, num: s.committee.num, date: s.date, period: s.period, start: x.start || '', end: x.end || '',
      head1: s.head1, head2: s.head2, subject: s.subject || '—', when: s.when, committeeName: s.committeeName, seats: s.seats, students: s.students,
      grade: s.committee.grade, periodName: App.ctx().periodName(s.period), dateText: U.dayName(s.date) + ' ' + Screens.dateText(s.date) };
  });
  const D = JSON.stringify({ list, font: st.screens.font || 'Arial' }).replace(/</g, '\\u003c');
  return `<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>شاشة اللجنة</title>
<link href="https://fonts.googleapis.com/css2?family=Tajawal:wght@500;700;800&display=swap" rel="stylesheet">
<style>
*{box-sizing:border-box;margin:0}html,body{height:100%;background:#0b0d12;overflow:hidden}
body{font-family:var(--f),Tajawal,Tahoma,Arial,sans-serif;color:#fff;font-weight:700;display:grid;place-items:center;--u:min(1vw,1.7778vh)}
.stage{width:calc(var(--u)*100);height:calc(var(--u)*56.25);background:#1f2229;position:relative;display:grid;grid-template-rows:auto auto auto 1fr;gap:calc(var(--u)*1.6);padding:calc(var(--u)*2.4)}
.bx{border:calc(var(--u)*.3) solid #d9dde3;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;line-height:1.35;padding:calc(var(--u)*.6) calc(var(--u)*1.2)}
.h1{font-size:calc(var(--u)*2.9)}.h2{font-size:calc(var(--u)*2.5)}
.subj{color:#f6c744;font-size:calc(var(--u)*5.2);font-weight:800;padding:calc(var(--u)*.8)}
.row{display:grid;grid-template-columns:1fr 1.25fr 1fr;gap:calc(var(--u)*1.6)}.row .bx{font-size:calc(var(--u)*2.7);min-height:calc(var(--u)*6.4)}
.when{font-size:calc(var(--u)*2.3);color:#dfe3ea;white-space:pre-line}
.live{display:grid;grid-template-columns:1fr 1.5fr;gap:calc(var(--u)*1.6);min-height:0}
.live .bx{gap:calc(var(--u)*.6)}
.lbl{font-size:calc(var(--u)*1.9);color:#aab2c0;font-weight:700}
.clock{font-size:calc(var(--u)*6.4);font-weight:800;line-height:1;display:flex;align-items:baseline;gap:.25em}.clock span{direction:ltr;unicode-bidi:isolate}.clock small{font-size:.45em;color:#cfd5df}.clock em{font-style:normal;font-size:.42em;color:#cfd5df}
.tz{font-size:calc(var(--u)*1.5);color:#8d96a6}
.rem{font-size:calc(var(--u)*6);font-weight:800;line-height:1.15;color:#7ee2a8}
.rem.hm{direction:ltr;unicode-bidi:isolate;font-size:calc(var(--u)*7.4)}.cap{font-size:calc(var(--u)*1.5);color:#8d96a6}
.bar{width:88%;height:calc(var(--u)*1.1);border-radius:99px;background:rgba(255,255,255,.12);overflow:hidden;margin-top:calc(var(--u)*.4);display:flex;justify-content:flex-start}.bar i{display:block;height:100%;width:0;background:#7ee2a8;border-radius:99px;transition:width 1s linear}
.warn .rem{color:#f6c744}.warn .bar i{background:#f6c744}
.crit .rem{color:#ff6b6b;animation:pl 1.2s infinite}.crit .bar i{background:#ff6b6b}.crit{border-color:#ff6b6b!important}
.done .rem{color:#ff6b6b}
@keyframes pl{50%{opacity:.55}}
.chg{position:fixed;top:10px;left:10px;opacity:0;transition:opacity .3s;background:rgba(255,255,255,.12);color:#fff;border:1px solid rgba(255,255,255,.25);border-radius:10px;padding:8px 14px;font:inherit;font-size:15px;cursor:pointer;z-index:5}
body.mv .chg{opacity:.8}
.pick{position:fixed;inset:0;background:#0b0d12;overflow:auto;padding:4vh 4vw;display:none}.pick.on{display:block}
.pick h1{font-size:30px;margin-bottom:6px}.pick p{color:#aab2c0;margin-bottom:22px;font-weight:500;font-size:17px}
.pg{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:14px}
.pg button{font:inherit;text-align:right;background:#1f2229;color:#fff;border:2px solid #3a3f4b;border-radius:16px;padding:16px 18px;cursor:pointer;display:grid;gap:4px}
.pg button:hover,.pg button:focus{border-color:#f6c744;outline:0}.pg b{font-size:22px}.pg span{color:#f6c744;font-size:17px}.pg small{color:#aab2c0;font-weight:500;font-size:14px}
</style></head><body>
<div class="stage" id="stage"></div>
<button class="chg" id="chg">⇦ تغيير اللجنة</button>
<div class="pick" id="pick"><h1>شاشة اللجنة</h1><p>اختر لجنة هذه القاعة مرة واحدة — سيتذكرها الجهاز، وتتبدّل الفترة تلقائياً حسب الوقت. (لتغييرها لاحقاً حرّك الفأرة واضغط «تغيير اللجنة»)</p><div class="pg" id="pg"></div></div>
<script>
(function(){
var D=${D},L=D.list;document.body.style.setProperty('--f',"'"+D.font+"'");
var AR='٠١٢٣٤٥٦٧٨٩';function ar(v){return String(v).replace(/\\d/g,function(d){return AR[d]})}
function esc(s){return String(s==null?'':s).replace(/[&<>"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})}
var q=new URLSearchParams(location.search),FAKE=q.get('t'),T0=Date.now();
var fmt=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Muscat',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'});
function now(){var o={};fmt.formatToParts(new Date()).forEach(function(p){o[p.type]=p.value});
 var d=o.year+'-'+o.month+'-'+o.day,s=(+o.hour)*3600+(+o.minute)*60+(+o.second);
 if(FAKE){var f=FAKE.split(':');d=L.length?L[0].date:d;s=(+f[0])*3600+(+f[1])*60+(+(f[2]||0))+Math.floor((Date.now()-T0)/1000);} /* ‎?t=08:01‎ لتجربة الشاشة على وقت افتراضي */
 return{d:d,s:s}}
function mins(t){var p=String(t||'').split(':');return p.length<2?null:(+p[0])*60+(+p[1])}
/* الوقت المتبقي: الأرباع بالكلمات، وما عداها بالأرقام */
function words(m){
 var h=Math.floor(m/60),r=m%60,H=['','ساعة','ساعتان','ثلاث ساعات','أربع ساعات','خمس ساعات'];
 if(r%15===0&&h<=5){
  if(!h)return r===15?'ربع ساعة':r===30?'نصف ساعة':'ثلاثة أرباع الساعة';
  return H[h]+(r===15?' وربع':r===30?' ونصف':r===45?' وثلاثة أرباع':'');}
 if(!h)return{t:ar(r)+' '+(r===1?'دقيقة واحدة':r===2?'دقيقتان':r<=10?'دقائق':'دقيقة')};
 return{t:ar(h)+':'+ar(('0'+r).slice(-2)),hm:1};
}
var KEY='ctl_scr_committee',cur=null;
try{cur=localStorage.getItem(KEY)}catch(e){}
function mine(){return L.filter(function(s){return s.cid===cur})}
function pickSlide(n){var a=mine();if(!a.length)return null;
 for(var i=0;i<a.length;i++){var e=mins(a[i].end);if(e==null||n.s<e*60)return a[i]}return a[a.length-1]}
function showPick(){var seen={},h='';L.forEach(function(s){if(seen[s.cid])return;seen[s.cid]=1;var all=L.filter(function(x){return x.cid===s.cid});
 h+='<button data-c="'+esc(s.cid)+'"><b>'+esc(s.committeeName)+'</b><span>'+all.map(function(x){return esc(x.subject)}).join(' · ')+'</span><small>'+esc(s.grade)+' — '+all.map(function(x){return esc(x.periodName)}).join(' و')+'</small></button>'});
 document.getElementById('pg').innerHTML=h||'<p>لا توجد لجان في هذا الملف</p>';document.getElementById('pick').className='pick on'}
document.getElementById('pg').onclick=function(e){var b=e.target.closest('[data-c]');if(!b)return;cur=b.getAttribute('data-c');try{localStorage.setItem(KEY,cur)}catch(x){}
 document.getElementById('pick').className='pick';shown=null;tick();if(document.documentElement.requestFullscreen)document.documentElement.requestFullscreen().catch(function(){})};
document.getElementById('chg').onclick=showPick;
var mvT;document.addEventListener('mousemove',function(){document.body.classList.add('mv');clearTimeout(mvT);mvT=setTimeout(function(){document.body.classList.remove('mv')},2500)});
document.addEventListener('dblclick',function(){if(!document.fullscreenElement&&document.documentElement.requestFullscreen)document.documentElement.requestFullscreen().catch(function(){})});
var shown=null;
function frame(s){document.getElementById('stage').innerHTML=
 '<div class="bx"><div class="h1">'+esc(s.head1)+'</div><div class="h2">'+esc(s.head2)+'</div></div>'+
 '<div class="bx subj">'+esc(s.subject)+'</div>'+
 '<div class="row"><div class="bx">'+esc(s.committeeName)+'</div><div class="bx">'+esc(s.seats)+'</div><div class="bx">'+esc(s.students)+'</div></div>'+
 '<div class="live"><div class="bx"><div class="lbl">الساعة الآن</div><div class="clock" id="clk"></div><div class="tz">بتوقيت مسقط</div><div class="when">'+esc(s.when)+'</div></div>'+
 '<div class="bx" id="rbox"><div class="lbl" id="rl"></div><div class="rem" id="rem"></div><div class="cap" id="cap"></div><div class="bar"><i id="bar"></i></div></div></div>'}
function tick(){
 if(!cur||!mine().length){showPick();return}
 var n=now(),s=pickSlide(n);if(s!==shown){shown=s;frame(s)}
 var h=Math.floor(n.s/3600),m=Math.floor(n.s/60)%60,sec=n.s%60,h12=h%12||12;
 document.getElementById('clk').innerHTML='<span dir="ltr">'+ar(h12+':'+('0'+m).slice(-2))+'<small>'+ar(':'+('0'+sec).slice(-2))+'</small></span> <em>'+(h<12?'ص':'م')+'</em>';
 var a=mins(s.start),b=mins(s.end),box=document.getElementById('rbox'),rl=document.getElementById('rl'),rem=document.getElementById('rem'),cap=document.getElementById('cap'),bar=document.getElementById('bar');
 var cls='bx',lbl='',txt='',hm=0,c='',pct=0;
 function put(m){var w=words(m);if(typeof w==='string'){txt=w}else{txt=w.t;hm=w.hm;c=w.hm?'ساعة : دقيقة':''}}
 if(a==null||b==null){lbl='الوقت المتبقي';txt='—';c='وقت الامتحان غير محدد'}
 else if(n.d<s.date){lbl='موعد الامتحان';txt=esc(s.dateText);c='من الساعة '+ar(s.start)}
 else if(n.d>s.date||n.s>=b*60){lbl='الوقت المتبقي';txt='انتهى وقت الامتحان';cls+=' done';pct=100}
 else if(n.s<a*60){lbl='يبدأ الامتحان بعد';put(Math.ceil((a*60-n.s)/60))}
 else{var left=Math.ceil((b*60-n.s)/60);lbl='الوقت المتبقي';put(left);pct=(n.s-a*60)/((b-a)*60)*100;if(left<=5)cls+=' crit';else if(left<=15)cls+=' warn'}
 box.className=cls;rl.textContent=lbl;rem.innerHTML=txt;rem.className='rem'+(hm?' hm':'');cap.textContent=c;bar.style.width=pct+'%';
}
tick();setInterval(tick,1000);
document.addEventListener('contextmenu',function(e){e.preventDefault()});
})();
</script></body></html>`;
};
Screens.exportLive = function (dates, fileName) {
  const n = Screens.slides(dates).length;
  if (!n) return UI.alert('لا توجد لجان نشطة في هذا اليوم.');
  U.download(fileName, Screens.liveDoc(dates), 'text/html;charset=utf-8');
  UI.toast('تم تنزيل الشاشة التفاعلية — افتحها بمتصفح Chrome في كل قاعة واختر اللجنة', 'ok');
};
