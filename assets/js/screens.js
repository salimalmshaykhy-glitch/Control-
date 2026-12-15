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
        <optgroup label="أخرى"><option value="ppt">⬇ تصدير شاشات هذا اليوم (PowerPoint)</option><option value="live">🖥 تنزيل الشاشة التفاعلية الشاملة (HTML)</option></optgroup></select></label>`;
  },
  bindPicker(root) {
    U.$$('select[data-scr-date]', root).forEach(sel => sel.addEventListener('change', () => {
      const v = sel.value, date = sel.dataset.scrDate;
      sel.value = '';
      if (v === 'ppt') return Screens.export([date], `شاشات-اللجان-${date}.pptx`);
      if (v === 'live') return Screens.exportLive();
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
      pptx.author = 'سليم المشايخي'; pptx.company = COPYRIGHT;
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
        sl.addText(COPYRIGHT, { x: 0.3, y: 5.3, w: 9.4, h: 0.26, fontSize: 8, color: '9AA3B2', fontFace: font, align: 'center', valign: 'middle', rtlMode: true, lang: 'ar-OM' });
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
        <button class="btn scr-live-btn" data-act="liveDay" ${all.length ? '' : 'disabled'}>🖥 تنزيل الشاشة التفاعلية الشاملة (HTML) — كل الأيام وكل اللجان</button>
      </div>
      <details class="help-box"><summary>🖥 ما الشاشة التفاعلية الشاملة؟</summary><div class="help-body">
        <p>ملف واحد يشمل <b>كل الأيام وكل اللجان</b>، يُوضع الملف نفسه على شاشة كل لجنة. يفتحه المراقب بمتصفح Chrome، ويختار <b>التاريخ</b> ثم <b>اللجنة</b>، والباقي تلقائي: الفترة تتبدّل بعد انتهاء الأولى، واليوم يتبدّل كل صباح، ويتذكّر الجهاز لجنته.</p>
        <p>التصميم مطابق لشريحة PowerPoint، مع مربع صغير في الصف السفلي فيه <b>الوقت المتبقي</b> و<b>الساعة بتوقيت مسقط</b>:</p>
        <ul><li>بالكلمات: ساعتان ونصف، ساعتان وثلث، ساعتان وربع، ساعتان، ساعتان إلا ربع، ساعة ونصف، ساعة وثلث، ساعة وربع، ساعة، ساعة إلا ربع، نصف ساعة، ثلث ساعة، ربع ساعة، عشر دقائق.</li>
        <li>وما عداها بالأرقام متبوعة بكلمة دقيقة: «٢:٢٢ دقيقة» أو «١٤ دقيقة» أو «٧ دقائق».</li>
        <li>من ربع ساعة حتى الصفر يُكتب باللون الأحمر، ثم «انتهى الوقت».</li></ul>
        <p><b>⏱ إذا كانت ساعة جهاز متقدّمة أو متأخرة:</b> حرّك الفأرة واضغط «تغيير اللجنة أو التاريخ»، وفي أسفل الصفحة «ضبط ساعة الشاشة» اضغط «+ دقيقة» أو «− دقيقة» (أو اكتب الوقت الصحيح واضغط «اعتماد»)، ثم اختر اللجنة. يُحفظ الضبط في ذلك الجهاز فقط. ويمكن الضبط من الرابط أيضاً بإضافة <code dir="ltr">?fix=+2</code> (تقديم دقيقتين) أو <code dir="ltr">?fix=-1:30</code> (تأخير دقيقة ونصف) في آخر رابط الملف بشريط العنوان.</p>
        <p class="muted">يعمل دون إنترنت ودون تسجيل دخول. بعد أي تعديل في الجداول أو اللجان نزّله من جديد واستبدل القديم. اضغط مرتين لملء الشاشة.</p></div></details>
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
    liveDay: () => Screens.exportLive(),
  });
};

/* ======================= شاشة اللجنة التفاعلية (HTML) ======================= */
/* ملف واحد شامل لكل الأيام وكل اللجان: بنفس تصميم الشريحة تماماً، مع مربع صغير للوقت في الصف السفلي.
   يُفتح على شاشة كل لجنة، فيختار المراقب التاريخ واللجنة، والباقي تلقائي (الفترة، الساعة، الوقت المتبقي). */
Screens.LIVE_BOX = { // الصف السفلي فقط يتغيّر: أربعة مربعات بدل ثلاثة
  committee: { x: 7.34, y: 4.27, w: 2.33, h: 0.95 },
  seats: { x: 4.53, y: 4.27, w: 2.66, h: 0.95 },
  students: { x: 2.39, y: 4.27, w: 1.99, h: 0.95 },
  time: { x: 0.34, y: 4.27, w: 1.90, h: 0.95 },
};
Screens.liveDoc = function (dates) {
  const st = App.state, C = App.ctx();
  const list = Screens.slides(dates).map(s => {
    const x = C.examOf(s.committee, s.date, s.period) || {};
    return { cid: s.committee.id, num: s.committee.num, date: s.date, period: s.period, start: x.start || '', end: x.end || '',
      head1: s.head1, head2: s.head2, subject: s.subject || '—', when: s.when, committeeName: s.committeeName, seats: s.seats, students: s.students,
      grade: s.committee.grade, periodName: C.periodName(s.period), dayText: U.dayName(s.date) + ' ' + Screens.dateText(s.date) };
  });
  const B = Object.assign({}, Screens.BOX, Screens.LIVE_BOX);
  const D = JSON.stringify({ list, copy: COPYRIGHT, font: st.screens.font || 'Arial', B, Z: Object.assign({ time: 22, clock: 13 }, Screens.SIZE) }).replace(/</g, '\\u003c');
  return `<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>شاشة اللجنة</title>
<style>
*{box-sizing:border-box;margin:0}html,body{height:100%;background:#0b0d12;overflow:hidden}
body{display:grid;place-items:center;font-family:Tahoma,Arial,sans-serif}
.slide{position:relative;width:min(100vw,177.78vh);aspect-ratio:16/9;background:#1f2229;overflow:hidden;container-type:inline-size;color:#fff;font-weight:700}
.box{position:absolute;border:.3cqw solid #d9dde3;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;line-height:1.35;padding:0 1cqw;overflow:hidden}
.box>div{white-space:nowrap}.subj{color:#f6c744}.pre{white-space:pre!important}
.time .clk{color:#c9ced8;direction:rtl}.time .clk span{direction:ltr;unicode-bidi:isolate}
.time.red .rem{color:#ff5a5a}.time.red{border-color:#ff5a5a}
.time.end .rem{color:#ff5a5a}
.chg{position:fixed;top:10px;left:10px;opacity:0;transition:opacity .3s;background:rgba(255,255,255,.12);color:#fff;border:1px solid rgba(255,255,255,.25);border-radius:10px;padding:8px 14px;font:inherit;font-size:15px;cursor:pointer;z-index:5}
body.mv .chg{opacity:.85}
.pick{position:fixed;inset:0;background:#0b0d12;color:#fff;overflow:auto;padding:4vh 4vw;display:none;font-weight:700}.pick.on{display:block}
.pick h1{font-size:28px;margin-bottom:4px}.pick p{color:#aab2c0;margin:0 0 18px;font-weight:400;font-size:16px}
.pick h2{font-size:19px;color:#f6c744;margin:18px 0 10px}
.dts{display:flex;flex-wrap:wrap;gap:8px}
.dts button,.pg button{font:inherit;background:#1f2229;color:#fff;border:2px solid #3a3f4b;border-radius:14px;cursor:pointer}
.dts button{padding:9px 14px;font-size:15px}.dts button.on{border-color:#f6c744;background:#2b2a22}.dts button small{display:block;color:#f6c744;font-size:12px}
.pg{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:12px}
.pg button{text-align:right;padding:14px 16px;display:grid;gap:3px}
.pg button:hover,.pg button:focus,.dts button:hover{border-color:#f6c744;outline:0}.pg b{font-size:20px}.pg span{color:#f6c744;font-size:16px}.pg small{color:#aab2c0;font-weight:400;font-size:13px}
.none{color:#aab2c0;font-weight:400}
.copy{position:absolute;bottom:.9%;inset-inline:0;text-align:center;color:#9aa3b2;font-weight:400;font-size:1.05cqw;pointer-events:none}
.pick h2 .opt{font-size:13px;color:#aab2c0;font-weight:400}
.ofs{background:#151820;border:1px solid #2c313c;border-radius:14px;padding:14px 16px;display:grid;gap:10px;max-width:760px}
.ofs-now{font-size:16px}.ofs-now b{color:#f6c744;font-size:22px;direction:ltr;unicode-bidi:isolate}#ofsTxt{color:#8fd19e;font-size:14px;font-weight:400}
.ofs-row{display:flex;flex-wrap:wrap;gap:8px;align-items:center;font-size:15px}
.ofs button{font:inherit;font-size:15px;background:#1f2229;color:#fff;border:2px solid #3a3f4b;border-radius:12px;padding:8px 14px;cursor:pointer}
.ofs button:hover{border-color:#f6c744}.ofs button.rst{border-color:#5a3a3a}
.ofs input{font:inherit;font-size:16px;background:#0b0d12;color:#fff;border:2px solid #3a3f4b;border-radius:10px;padding:6px 10px;direction:ltr}
.ofs-hint{font-size:13px!important;margin:0!important}.ofs-hint code{unicode-bidi:isolate;background:#0b0d12;color:#f6c744;padding:1px 6px;border-radius:6px}
</style></head><body>
<div class="slide" id="slide"></div>
<button class="chg" id="chg">⇦ تغيير اللجنة أو التاريخ</button>
<div class="pick" id="pick"><h1>شاشة اللجنة</h1><p>اختر التاريخ ثم لجنة هذه القاعة. يتذكّر الجهاز اللجنة، ويتبدّل اليوم والفترة تلقائياً. (لتغييرها لاحقاً حرّك الفأرة واضغط «تغيير اللجنة أو التاريخ»)</p>
<h2>١) التاريخ</h2><div class="dts" id="dts"></div><h2>٢) اللجنة</h2><div class="pg" id="pg"></div>
<h2>٣) ضبط ساعة الشاشة <small class="opt">(فقط إذا كانت ساعة هذا الجهاز متقدّمة أو متأخرة)</small></h2>
<div class="ofs"><div class="ofs-now">الساعة على الشاشة الآن: <b id="ofsClk"></b> <span id="ofsTxt"></span></div>
<div class="ofs-row"><button data-o="-60">− دقيقة</button><button data-o="-10">− ١٠ ثوانٍ</button><button data-o="10">+ ١٠ ثوانٍ</button><button data-o="60">+ دقيقة</button><button data-o="0" class="rst">إلغاء الضبط</button></div>
<div class="ofs-row">أو اكتب الوقت الصحيح الآن: <input id="ofsIn" type="time" step="1"> <button id="ofsSet">اعتماد</button></div>
<p class="ofs-hint">يُحفظ الضبط في هذا الجهاز فقط. ويمكن ضبطه من الرابط أيضاً بإضافة <code dir="ltr">?fix=+2</code> في آخر رابط الملف لتقديم دقيقتين، أو <code dir="ltr">?fix=-1:30</code> لتأخير دقيقة ونصف.</p></div></div>
<script>
(function(){
var D=${D},L=D.list,B=D.B,Z=D.Z;
var AR='٠١٢٣٤٥٦٧٨٩';function ar(v){return String(v).replace(/\\d/g,function(d){return AR[d]})}
function esc(s){return String(s==null?'':s).replace(/[&<>"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})}
function pc(v,t){return(v/t*100).toFixed(2)+'%'}function fs(pt){return'font-size:'+(pt/720*100).toFixed(2)+'cqw'}
function box(b,inner,cls,id){return'<div class="box '+(cls||'')+'"'+(id?' id="'+id+'"':'')+' style="left:'+pc(b.x,10)+';top:'+pc(b.y,5.625)+';width:'+pc(b.w,10)+';height:'+pc(b.h,5.625)+'">'+inner+'</div>'}
var q=new URLSearchParams(location.search),FAKE=q.get('t'),FD=q.get('d'),T0=Date.now();
/* تقديم/تأخير ساعة الشاشة (بالثواني) لأجهزة ساعتها غير مضبوطة: من الرابط ‎?fix=+2‎ أو ‎?fix=-1:30‎ أو من شاشة الاختيار */
var KO='ctl_scr_offset',OFS=0;try{OFS=+localStorage.getItem(KO)||0}catch(e){}
(function(){var f=q.get('fix');if(f==null)return;f=f.replace(/^ /,'+').trim();var m=/^([+-]?)(\\d+)(?::(\\d{1,2}))?$/.exec(f);if(!m)return;
 OFS=(m[1]==='-'?-1:1)*((+m[2])*60+(+(m[3]||0)));try{localStorage.setItem(KO,OFS)}catch(e){}})();
function setOfs(v){OFS=Math.max(-43200,Math.min(43200,Math.round(v)));try{localStorage.setItem(KO,OFS)}catch(e){}ofsShow();if(shown)tick()}
var fmt=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Muscat',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'});
function now(){var o={};fmt.formatToParts(new Date(Date.now()+OFS*1000)).forEach(function(p){o[p.type]=p.value});
 var d=o.year+'-'+o.month+'-'+o.day,s=(+o.hour)*3600+(+o.minute)*60+(+o.second);
 if(FAKE){var f=FAKE.split(':');s=(+f[0])*3600+(+f[1])*60+(+(f[2]||0))+Math.floor((Date.now()-T0)/1000)}  /* ‎?t=08:01&d=2026-12-16‎ للتجربة */
 if(FD)d=FD;return{d:d,s:s}}
function mins(t){var p=String(t||'').split(':');return p.length<2?null:(+p[0])*60+(+p[1])}
/* الوقت المتبقي: القيم المعروفة بالكلمات، وما عداها بالأرقام */
var H=['','ساعة','ساعتان','ثلاث ساعات','أربع ساعات','خمس ساعات'];
function words(m){
 var h=Math.floor(m/60),r=m%60;
 if(m===15)return'ربع ساعة';if(m===20)return'ثلث ساعة';if(m===30)return'نصف ساعة';if(m===45)return'ساعة إلا ربع';if(m===10)return'عشر دقائق';
 if(h&&h<=5){if(!r)return H[h];if(r===15)return H[h]+' وربع';if(r===20)return H[h]+' وثلث';if(r===30)return H[h]+' ونصف';}
 if(r===45&&h+1<=5)return H[h+1]+' إلا ربع';if(r===40&&h+1<=5)return H[h+1]+' إلا ثلث';
 if(!h)return ar(r)+' '+(r===1?'دقيقة':r===2?'دقيقتان':r<=10?'دقائق':'دقيقة');
 return ar(h)+':'+ar(('0'+r).slice(-2))+' دقيقة';
}
window.__words=words;
var KC='ctl_scr_committee',KD='ctl_scr_date',cur=null,pinD=null;
try{cur=localStorage.getItem(KC);pinD=sessionStorage.getItem(KD)}catch(e){}
var dates=[];L.forEach(function(s){if(dates.indexOf(s.date)<0)dates.push(s.date)});dates.sort();
function dayOf(n){return pinD||n.d}
function mine(d){return L.filter(function(s){return s.cid===cur&&s.date===d})}
function pickSlide(n){var a=mine(dayOf(n));if(!a.length)return null;if(dayOf(n)!==n.d)return a[0];
 for(var i=0;i<a.length;i++){var e=mins(a[i].end);if(e==null||n.s<e*60)return a[i]}return a[a.length-1]}
var selD=null;
function showPick(){var n=now();selD=selD||(dates.indexOf(n.d)>=0?n.d:(dates.filter(function(d){return d>=n.d})[0]||dates[0]));
 document.getElementById('dts').innerHTML=dates.map(function(d){var p=d.split('-');return'<button data-d="'+d+'" class="'+(d===selD?'on':'')+'">'+esc(L.filter(function(s){return s.date===d})[0].dayText.split(' ')[0])+' '+ar(p[2]+'/'+p[1])+(d===n.d?'<small>اليوم</small>':'')+'</button>'}).join('')||'<span class="none">لا توجد أيام</span>';
 var seen={},h='';L.filter(function(s){return s.date===selD}).forEach(function(s){if(seen[s.cid])return;seen[s.cid]=1;var all=L.filter(function(x){return x.cid===s.cid&&x.date===selD});
  h+='<button data-c="'+esc(s.cid)+'"><b>'+esc(s.committeeName)+'</b><span>'+all.map(function(x){return esc(x.subject)}).join(' · ')+'</span><small>'+esc(s.grade)+' — '+all.map(function(x){return esc(x.periodName)}).join(' و')+'</small></button>'});
 document.getElementById('pg').innerHTML=h||'<span class="none">لا توجد لجان في هذا اليوم</span>';document.getElementById('pick').className='pick on';ofsShow()}
document.getElementById('dts').onclick=function(e){var b=e.target.closest('[data-d]');if(b){selD=b.getAttribute('data-d');showPick()}};
document.getElementById('pg').onclick=function(e){var b=e.target.closest('[data-c]');if(!b)return;cur=b.getAttribute('data-c');var n=now();pinD=selD===n.d?null:selD;
 try{localStorage.setItem(KC,cur);if(pinD)sessionStorage.setItem(KD,pinD);else sessionStorage.removeItem(KD)}catch(x){}
 document.getElementById('pick').className='pick';shown=null;tick();if(document.documentElement.requestFullscreen)document.documentElement.requestFullscreen().catch(function(){})};
document.getElementById('chg').onclick=function(){selD=null;showPick()};
function hms(s){s=((s%86400)+86400)%86400;var h=Math.floor(s/3600),m=Math.floor(s/60)%60,x=s%60;return ar((h%12||12)+':'+('0'+m).slice(-2)+':'+('0'+x).slice(-2))+' '+(h<12?'ص':'م')}
function ofsShow(){var n=now(),a=Math.abs(OFS),cnt=function(n,one,two,few){return n===1?one:n===2?two:ar(n)+' '+(n<=10?few:one)},mm=Math.floor(a/60),ss=a%60,
  t=mm?cnt(mm,'دقيقة','دقيقتان','دقائق')+(ss?' و'+cnt(ss,'ثانية','ثانيتان','ثوانٍ'):''):cnt(ss,'ثانية','ثانيتان','ثوانٍ');
 document.getElementById('ofsClk').textContent=hms(n.s);document.getElementById('ofsTxt').textContent=OFS?('(مضبوطة: '+(OFS>0?'تقديم ':'تأخير ')+t+' عن ساعة الجهاز)'):'(ساعة الجهاز دون ضبط)'}
document.querySelector('.ofs').onclick=function(e){var b=e.target.closest('[data-o]');if(!b)return;var v=+b.getAttribute('data-o');setOfs(v?OFS+v:0)};
document.getElementById('ofsSet').onclick=function(){var v=document.getElementById('ofsIn').value;if(!v)return;var p=v.split(':'),want=(+p[0])*3600+(+p[1])*60+(+(p[2]||0));
 var o0=OFS;OFS=0;var dev=now().s;var d=want-dev;if(d>43200)d-=86400;if(d<-43200)d+=86400;setOfs(d);if(!isFinite(d))setOfs(o0)};
setInterval(function(){if(document.getElementById('pick').className.indexOf('on')>=0)ofsShow()},1000);
var mvT;document.addEventListener('mousemove',function(){document.body.classList.add('mv');clearTimeout(mvT);mvT=setTimeout(function(){document.body.classList.remove('mv')},2500)});
document.addEventListener('dblclick',function(){if(!document.fullscreenElement&&document.documentElement.requestFullscreen)document.documentElement.requestFullscreen().catch(function(){})});
/* تصغير النص فقط إن لم يتسع في مربعه */
function fit(){[].forEach.call(document.querySelectorAll('.box>div'),function(el){el.style.transform='';var bx=el.parentNode,w=bx.clientWidth*0.94;if(el.scrollWidth>w){el.style.transform='scale('+(w/el.scrollWidth)+')'}})}
var shown=null;
function frame(s){document.getElementById('slide').innerHTML=
 box(B.head,'<div style="'+fs(Z.head1)+'">'+esc(s.head1)+'</div><div style="'+fs(Z.head2)+'">'+esc(s.head2)+'</div>')+
 box(B.subject,'<div style="'+fs(Z.subject)+'">'+esc(s.subject)+'</div>','subj')+
 box(B.when,'<div class="pre" style="'+fs(Z.when)+'">'+esc(s.when)+'</div>')+
 box(B.committee,'<div style="'+fs(Z.committee)+'">'+esc(s.committeeName)+'</div>')+
 box(B.seats,'<div style="'+fs(Z.seats)+'">'+esc(s.seats)+'</div>')+
 box(B.students,'<div style="'+fs(Z.students)+'">'+esc(s.students)+'</div>')+
 box(B.time,'<div class="rem" id="rem" style="'+fs(Z.time)+'"></div><div class="clk" id="clk" style="'+fs(Z.clock)+'"></div>','time','tbox')+'<div class="copy">'+esc(D.copy)+'</div>';
 document.getElementById('slide').style.fontFamily="'"+D.font+"',Tahoma,Arial,sans-serif";setTimeout(fit,50)}
var last='';
function tick(){
 if(!cur){showPick();return}
 if(document.getElementById('pick').className.indexOf('on')>=0)return;
 var n=now(),s=pickSlide(n);
 if(!s){selD=null;showPick();return}
 if(s!==shown){shown=s;frame(s)}
 var h=Math.floor(n.s/3600),m=Math.floor(n.s/60)%60;
 document.getElementById('clk').innerHTML='الساعة <span>'+ar((h%12||12)+':'+('0'+m).slice(-2))+'</span> '+(h<12?'ص':'م');
 var a=mins(s.start),b=mins(s.end),cls='box time',txt;
 if(a==null||b==null)txt='—';
 else if(s.date>n.d)txt='لم يبدأ بعد';
 else if(s.date<n.d||n.s>=b*60){txt='انتهى الوقت';cls+=' end'}
 else if(n.s<a*60)txt='لم يبدأ بعد';
 else{var left=Math.ceil((b*60-n.s)/60);txt=words(left);if(left<=15)cls+=' red'}
 var t=document.getElementById('tbox');t.className=cls;
 var r=document.getElementById('rem');if(r.textContent!==txt){r.textContent=txt;fit()}
}
window.addEventListener('resize',fit);
tick();setInterval(tick,1000);
document.addEventListener('contextmenu',function(e){e.preventDefault()});
})();
</script></body></html>`;
};
Screens.exportLive = function () {
  const dates = App.ctx().examDates;
  const n = Screens.slides(dates).length;
  if (!n) return UI.alert('لا توجد لجان نشطة بعد — أدخل جداول الامتحانات واللجان أولاً.');
  U.download('شاشة-اللجان-التفاعلية.html', Screens.liveDoc(dates), 'text/html;charset=utf-8');
  UI.toast(`تم تنزيل الشاشة التفاعلية الشاملة (${dates.length} يوماً، ${n} شاشة) — ضعها على شاشة كل لجنة`, 'ok');
};
