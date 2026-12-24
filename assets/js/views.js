/* الشاشات: لوحة التحكم، الإعدادات، اللجان، الكادر، الإعفاءات، الجداول، التخطيط */
'use strict';

const Views = {};

/* ---------- أدوات ربط الحقول بالحالة ---------- */
/** مسار مثل "settings.startDate" أو "staff#id.name" */
function resolvePath(st, path) {
  const segs = path.split('.');
  let obj = st;
  for (let i = 0; i < segs.length - 1; i++) {
    const [k, id] = segs[i].split('#');
    obj = obj[k];
    if (id != null) obj = obj.find(x => String(x.id) === id);
    if (obj == null) return null;
  }
  return { obj, key: segs[segs.length - 1] };
}

function fieldValue(el) {
  const t = el.dataset.type;
  if (el.type === 'checkbox') return el.checked;
  if (t === 'number') return el.value === '' ? null : Number(el.value);
  if (t === 'list') return U.splitList(el.value);
  if (t === 'lines') return el.value.split('\n').map(x => x.trim()).filter(Boolean);
  return el.value;
}

/** يربط كل عنصر يحمل data-path بتعديل الحالة عند التغيير */
function bindPaths(root, labelFn) {
  U.$$('[data-path]', root).forEach(el => {
    el.addEventListener('change', () => {
      const path = el.dataset.path;
      const v = fieldValue(el);
      App.mutate(labelFn ? labelFn(el) : ('تعديل ' + (el.dataset.label || path)), st => {
        const r = resolvePath(st, path);
        if (!r) return false;
        if (JSON.stringify(r.obj[r.key]) === JSON.stringify(v)) return false;
        r.obj[r.key] = v;
      });
    });
  });
}

function onAct(root, handlers) {
  root.addEventListener('click', e => {
    const b = e.target.closest('[data-act]');
    if (!b || !root.contains(b)) return;
    const h = handlers[b.dataset.act];
    if (h) { e.preventDefault(); h(b.dataset, b, e); }
  });
}

const val = v => U.esc(v == null ? '' : v);
const emptyState = (msg, action) => `<div class="empty"><p>${msg}</p>${action || ''}</div>`;

/* ======================= لوحة التحكم ======================= */
Views.dashboard = el => {
  const st = App.state, C = App.ctx();
  const today = U.today();
  const todaySlots = C.slotsOn(today);
  const activeToday = todaySlots.reduce((n, sl) => n + C.activeCommittees(sl.date, sl.period).length, 0);
  const passed = C.examDates.filter(d => d < today || (st.days[d] && st.days[d].locked)).length;
  const total = C.examDates.length;
  const shorts = Model.shortages(st, C).filter(s => !(st.days[s.date] && st.days[s.date].locked));
  const prog = Model.progressSummary(st);
  const conflicts = st.assignments.filter(a => a.conflicts && a.conflicts.length && !(st.days[a.date] && st.days[a.date].locked));
  const setupSteps = [
    [st.settings.startDate && st.settings.endDate, 'تحديد الفترة الامتحانية', 'settings'],
    [st.committees.length, 'تعريف اللجان', 'committees'],
    [st.staff.length, 'إدخال الكادر البشري', 'staff'],
    [st.exams.length, 'إدخال جداول الامتحانات', 'exams'],
    [st.assignments.length, 'توليد جدول التوزيع', 'schedule'],
  ];
  const nextDay = C.examDates.find(d => d >= today);
  const scrDay = todaySlots.length ? today : nextDay;

  el.innerHTML = `
    <div class="grid kpis">
      <div class="kpi"><div class="kpi-n">${activeToday}</div><div class="kpi-l">لجان نشطة اليوم</div></div>
      <div class="kpi"><div class="kpi-n">${passed}/${total}</div><div class="kpi-l">أيام الامتحانات المنجزة</div></div>
      <div class="kpi ${shorts.length ? 'bad' : ''}"><div class="kpi-n">${shorts.length}</div><div class="kpi-l">لجان ناقصة</div></div>
      <div class="kpi ${conflicts.length ? 'warn' : ''}"><div class="kpi-n">${conflicts.length}</div><div class="kpi-l">تعارضات متجاوزة يدوياً</div></div>
    </div>
    ${setupSteps.some(s => !s[0]) ? `<div class="card"><h3>خطوات الإعداد</h3><ol class="steps">${setupSteps.map(s =>
      `<li class="${s[0] ? 'done' : ''}"><a href="#${s[2]}">${s[1]}</a>${s[0] ? ' ✓' : ''}</li>`).join('')}</ol></div>` : ''}
    <div class="grid two">
      <div class="card"><h3>إنجاز المواد</h3>
        ${prog.n ? `<div class="rings">
          ${[['correction', 'التصحيح', 'var(--c1)'], ['audit', 'التدقيق', 'var(--c2)'], ['record', 'الرصد', 'var(--c3)']].map(([k, l, c]) =>
            `<a href="#progress" class="ring-link">${UI.ring(prog[k], 112, null, c, U.pct(prog.cnt[k].progress, prog.n))}<p>${l}</p><small>${prog.cnt[k].done} من ${prog.n}${prog.cnt[k].progress ? ` · ${prog.cnt[k].progress} جارٍ` : ''}</small></a>`).join('')}
        </div>
        <div class="legend center"><span><i class="dot d"></i>منتهٍ</span><span><i class="dot p"></i>جارٍ</span><span><i class="dot n"></i>لم يبدأ</span></div>` : '<p class="muted">يظهر هنا إنجاز التصحيح والتدقيق والرصد بعد إدخال جداول الامتحانات.</p>'}
      </div>
      <div class="card"><h3>اليوم: ${U.dateLabel(today)}</h3>
        ${todaySlots.length ? todaySlots.map(sl => `<p>${U.esc(C.periodName(sl.period))}: <b>${C.activeCommittees(sl.date, sl.period).length}</b> لجنة نشطة</p>`).join('')
          : `<p class="muted">لا توجد امتحانات اليوم.${nextDay && nextDay !== scrDay ? ' أقرب يوم امتحان: ' + U.dateLabel(nextDay) : ''}</p>`}
        <div class="row-btns">
          ${todaySlots.length ? `<a class="btn primary" href="#schedule" data-act="goDay" data-date="${today}">متابعة اليوم</a>
          <button class="btn" data-act="printToday">🖨 استمارة توزيع لجان المراقبة</button>` : ''}
        </div>
        ${scrDay ? `<div class="scr-pick-wrap">${scrDay !== today ? `<small class="muted">أقرب يوم امتحان: ${U.dateLabel(scrDay)}</small>` : ''}${Screens.pickerHtml(scrDay)}</div>` : ''}
      </div>
    </div>
    <div class="card"><h3>لجان ناقصة ${shorts.length ? `<span class="badge bad">${shorts.length}</span>` : ''}</h3>
      ${shorts.length ? `<table class="tbl"><thead><tr><th>اليوم</th><th>الفترة</th><th>اللجنة</th><th>المقر</th><th>المتوفر/المطلوب</th><th></th></tr></thead><tbody>
        ${shorts.map(s => `<tr class="short-row"><td>${U.dateLabel(s.date)}</td><td>${U.esc(C.periodName(s.period))}</td><td>${U.committeeName(s.committee.num)}</td>
        <td>${U.esc(s.committee.hall)}</td><td>${s.have}/${s.need}</td><td><button class="btn sm primary" data-act="fix" data-date="${s.date}" data-period="${s.period}" data-cid="${s.committee.id}">🛠 معالجة</button></td></tr>`).join('')}
      </tbody></table>` : '<p class="muted">لا توجد لجان ناقصة.</p>'}
    </div>`;
  onAct(el, {
    goDay: d => { Schedule.date = d.date; location.hash = 'schedule'; },
    fix: async d => { if (await Guard.require()) Fix.open(d.date, d.period, d.cid); },
    printToday: async () => { if (await Guard.require()) Print.signatureSheet(today); },
    show: () => Slideshow.show(),
  });
  Screens.bindPicker(el);
};

/* ======================= الإعدادات ======================= */
Views.settings = el => {
  const st = App.state, s = st.settings, h = st.header;
  const wd = U.workDays(s.startDate, s.endDate);
  el.innerHTML = `
  <div class="grid two">
    <div class="card"><h3>الفترة الامتحانية</h3>
      <div class="form-grid">
        <label class="field"><span>تاريخ البداية</span><input type="date" data-path="settings.startDate" data-label="تاريخ البداية" value="${val(s.startDate)}"></label>
        <label class="field"><span>تاريخ النهاية</span><input type="date" data-path="settings.endDate" data-label="تاريخ النهاية" value="${val(s.endDate)}"></label>
      </div>
      <p class="muted">أيام العمل في الفترة: <b>${wd.length}</b> يوماً (تُستثنى الجمعة والسبت تلقائياً).</p>
      <div class="form-grid">
        <label class="field"><span>الفترات اليومية</span><select data-path="settings.periodsCount" data-type="number" data-label="عدد الفترات">
          <option value="1" ${Number(s.periodsCount) === 1 ? 'selected' : ''}>فترة واحدة</option>
          <option value="2" ${Number(s.periodsCount) !== 1 ? 'selected' : ''}>فترتان (أولى/ثانية)</option></select></label>
        <label class="field"><span>المراقبون لكل لجنة (افتراضي)</span><select data-path="settings.defaultObservers" data-type="number" data-label="عدد المراقبين الافتراضي">
          <option value="1" ${Number(s.defaultObservers) === 1 ? 'selected' : ''}>مراقب واحد</option>
          <option value="2" ${Number(s.defaultObservers) === 2 ? 'selected' : ''}>مراقبان</option></select></label>
        <label class="field"><span>عدد الاحتياط لكل فترة امتحان</span><input type="number" min="0" max="20" data-type="number" data-path="settings.reservesPerSlot" data-label="عدد الاحتياط" value="${val(s.reservesPerSlot)}"></label>
      </div>
      <h4>الفترات</h4>
      <div class="form-grid">${s.periods.slice(0, Number(s.periodsCount) === 1 ? 1 : 2).map(p => `
        <label class="field"><span>اسم الفترة ${p.id === 1 ? 'الأولى' : 'الثانية'}</span><input data-path="settings.periods#${p.id}.name" data-label="اسم الفترة" value="${val(p.name)}"></label>`).join('')}</div>
      <p class="muted">وقت كل امتحان (من – إلى) يُكتب في <a href="#exams">جداول الامتحانات</a> لكل مادة على حدة.</p>
    </div>

    <div class="card"><h3>ترويسة الطباعة</h3>
      <div class="logo-row">
        <div class="logo-box">${h.logo ? `<img src="${h.logo}" alt="الشعار">` : '<span class="muted">لا يوجد شعار</span>'}</div>
        <div><label class="btn">رفع شعار المعهد<input type="file" accept="image/*" id="logo-in" hidden></label>
        ${h.logo ? '<button class="btn ghost" data-act="rmLogo">حذف الشعار</button>' : ''}</div>
      </div>
      <label class="field"><span>العنوان الرئيسي</span><input data-path="header.title" data-label="عنوان الترويسة" value="${val(h.title)}"></label>
      <div class="form-grid">
        <label class="field"><span>نص اليمين</span><textarea rows="3" data-path="header.right" data-label="نص يمين الترويسة">${val(h.right)}</textarea></label>
        <label class="field"><span>نص اليسار</span><textarea rows="3" data-path="header.left" data-label="نص يسار الترويسة">${val(h.left)}</textarea></label>
      </div>
      <label class="field"><span>مسميات التوقيع في التذييل (سطر لكل مسمى)</span><textarea rows="3" data-type="lines" data-path="header.signatures" data-label="مسميات التوقيع">${val((h.signatures || []).join('\n'))}</textarea></label>
      <button class="btn" data-act="previewPrint">معاينة الترويسة</button>
    </div>
  </div>

  <div class="grid two">
    <div class="card"><h3>الجهاز والحساب</h3>
      <p>اسم هذا الجهاز: <b>${U.esc(Api.deviceName)}</b> <button class="btn sm" data-act="devName">تغيير</button></p>
      <p class="muted">رقم الإصدار: <b dir="ltr">${APP_VERSION}</b></p>
      <div class="row-btns">
        <button class="btn" data-act="changePw">تغيير كلمة المرور</button>
        <button class="btn danger" data-act="logout">تسجيل الخروج</button>
      </div>
    </div>
    <div class="card"><h3>رابط دعوة أعضاء الكنترول</h3>
      ${Api.url === 'demo' ? '<p class="muted">هذا الجهاز في الوضع التجريبي. يظهر رابط الدعوة هنا عند الاتصال بالخادم الحقيقي.</p>' : `
      <p class="muted">أرسل هذا الرابط لأعضاء الكنترول: يفتحه العضو مرة واحدة على حاسوبه أو هاتفه فيرتبط بالخادم مباشرة، ثم يكتب البريد وكلمة المرور فقط.</p>
      <input class="invite-in" id="invite" dir="ltr" readonly value="${val(App.inviteLink())}">
      <div class="row-btns">
        <button class="btn primary" data-act="copyInvite">نسخ الرابط</button>
        ${navigator.share ? '<button class="btn" data-act="shareInvite">مشاركة…</button>' : ''}
      </div>
      <p class="muted small">الرابط وحده لا يكشف أي بيانات؛ الدخول يحتاج كلمة المرور. أرسله لأعضاء الكنترول فقط.</p>`}
    </div>
    ${Guard.settingsCard()}
    ${newTermCard()}
    <div class="card"><h3>نسخة احتياطية (للطوارئ فقط)</h3>
      <p class="muted">البيانات تُحفظ تلقائياً في Google Sheet ومشتركة بين الأجهزة. استخدم هذا عند الطوارئ فقط.</p>
      <div class="row-btns">
        <button class="btn" data-act="export">تصدير نسخة JSON</button>
        <label class="btn">استيراد نسخة JSON<input type="file" accept=".json,application/json" id="json-in" hidden></label>
      </div>
    </div>
  </div>
  <div class="card"><h3>سجل التعديلات</h3><div id="editlog"><button class="btn" data-act="editLog">عرض آخر التعديلات</button></div></div>`;

  bindPaths(el);
  onAct(el, {
    rmLogo: () => App.mutate('حذف الشعار', st => { st.header.logo = ''; }),
    newTerm: () => newTerm(),
    previewPrint: () => Print.preview(),
    devName: () => App.askDeviceName(false).then(() => App.render()),
    logout: () => App.logout(),
    changePw: async () => {
      const r = await UI.form('تغيير كلمة المرور', [
        { name: 'old', label: 'كلمة المرور الحالية', type: 'password', required: true, dir: 'ltr' },
        { name: 'pw', label: 'كلمة المرور الجديدة', type: 'password', required: true, dir: 'ltr' },
      ]);
      if (!r) return;
      try {
        const res = await Api.call('changePassword', { oldPassword: r.old, newPassword: r.pw });
        UI.toast(res.ok ? 'تم تغيير كلمة المرور' : res.error, res.ok ? 'ok' : 'error');
      } catch (e) { UI.toast(e.message, 'error'); }
    },
    ...Guard.settingsActs(),
    copyInvite: async () => {
      const i = U.$('#invite');
      try { await navigator.clipboard.writeText(i.value); } catch (e) { i.select(); document.execCommand('copy'); }
      UI.toast('تم نسخ رابط الدعوة', 'ok');
    },
    shareInvite: () => navigator.share({ title: 'نظام الكنترول', text: 'رابط الدخول إلى نظام الكنترول (يحتاج كلمة المرور):', url: App.inviteLink() }).catch(() => {}),
    export: async () => (await Guard.require()) && U.download('نسخة-الكنترول-' + U.today() + '.json', JSON.stringify(App.state, null, 1), 'application/json'),
    editLog: async () => {
      const box = U.$('#editlog');
      box.innerHTML = '<p class="muted">جارٍ التحميل…</p>';
      try {
        const r = await Api.call('getEditLog');
        const rows = (r && r.rows) || [];
        box.innerHTML = rows.length ? `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>الوقت</th><th>الجهاز</th><th>التعديل</th></tr></thead><tbody>${rows.map(x =>
          `<tr><td dir="ltr">${U.esc(x[0])}</td><td>${U.esc(x[1])}</td><td>${U.esc(x[2])}</td></tr>`).join('')}</tbody></table></div>` : '<p class="muted">لا توجد تعديلات بعد.</p>';
      } catch (e) { box.innerHTML = `<p class="err">${U.esc(e.message)}</p>`; }
    },
  });
  U.$('#logo-in', el).onchange = async e => {
    const f = e.target.files[0];
    if (!f) return;
    const data = await resizeImage(f, 320);
    App.mutate('رفع شعار المعهد', st => { st.header.logo = data; });
  };
  U.$('#json-in', el).onchange = async e => {
    const f = e.target.files[0];
    e.target.value = '';
    if (!f || !(await Guard.require())) return;
    try {
      const data = JSON.parse(await f.text());
      if (!data || !Array.isArray(data.staff) || !data.settings) throw new Error('ملف غير صالح');
      if (!(await UI.confirm('سيتم استبدال كل البيانات الحالية بمحتوى الملف. هل أنت متأكد؟', 'استيراد نسخة احتياطية', 'استبدال', true))) return;
      App.mutate('استيراد نسخة احتياطية JSON', st => { Object.keys(st).forEach(k => delete st[k]); Object.assign(st, Model.normalize(data)); });
    } catch (err) { UI.alert('تعذّر قراءة الملف: ' + err.message); }
  };
};

function resizeImage(file, max) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const k = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      resolve(c.toDataURL('image/png'));
    };
    img.onerror = reject;
    img.src = URL.createObjectURL(file);
  });
}

/* ======================= اللجان ======================= */
Views.committees = el => {
  const st = App.state, C = App.ctx();
  const list = C.committeesSorted;
  const seats = Model.seatRanges(st);
  const examCount = g => st.exams.filter(x => C.sameGrade(x.grade, g)).length;
  const orphanGrades = C.grades.filter(g => examCount(g) && !st.committees.some(c => C.sameGrade(c.grade, g)));
  el.innerHTML = `
  <div class="card">
    <div class="toolbar">
      <button class="btn primary" data-act="add">+ إضافة لجنة</button>
      <button class="btn" data-act="bulk">إضافة عدة لجان لصف</button>
      <label class="btn">استيراد من Excel<input type="file" accept=".xlsx,.xls,.csv" id="xl-in" hidden></label>
      <span class="muted">أعمدة Excel: رقم اللجنة | الصف | القاعة/المقر | عدد الطلاب — أرقام الجلوس تُحسب تلقائياً متتالية داخل كل صف (يمكن تحديد البداية يدوياً)</span>
    </div>
    <datalist id="grades-dl">${C.grades.map(g => `<option value="${val(g)}">`).join('')}</datalist>
    ${orphanGrades.length ? `<div class="alert warn link-alert"><b>صفوف لها امتحانات مُدخلة لكن بلا لجان:</b>
      <div class="row-btns">${orphanGrades.map(g => `<button class="btn primary sm" data-act="mk" data-g="${val(g)}">+ إنشاء لجان «${U.esc(g)}» (${examsWord(examCount(g))})</button>`).join('')}</div>
      <div class="small">لا داعي لإعادة إدخال الامتحانات: بمجرد إنشاء لجان بنفس اسم الصف ترتبط بها كل امتحاناته تلقائياً.</div></div>` : ''}
    <p class="muted small">🔗 الربط تلقائي بالصف: كل امتحان في جداول الامتحانات يشمل كل اللجان التي لها نفس اسم الصف، أياً كان ترتيب الإدخال (اللجان أولاً أو الامتحانات أولاً).</p>
    ${list.length ? `<div class="tbl-wrap"><table class="tbl edit"><thead><tr><th>رقم</th><th>اللجنة</th><th>الصف التابعة له</th><th>القاعة/المقر</th><th>عدد الطلاب</th><th>أرقام الجلوس</th><th>عدد المراقبين</th><th></th></tr></thead><tbody>
    ${list.map(c => `<tr class="cm-g${Math.max(0, C.grades.findIndex(g => C.sameGrade(g, c.grade))) % 4}">
      <td><input type="number" min="1" class="w-num" data-type="number" data-path="committees#${c.id}.num" data-label="رقم اللجنة" value="${val(c.num)}"></td>
      <td><b>${U.committeeName(c.num)}</b>${c.only && c.only.length ? `<small class="com-only-l" title="أُضيفت من صفحة التوزيع لامتحان بعينه">📌 لامتحان ${c.only.map(k => U.dateLabel(k.split('|')[0])).join('، ')} فقط</small>` : ''}${(n => n ? `<small class="com-off-l">محذوفة من ${n} ${n === 1 ? 'امتحان' : 'امتحانات'}</small>` : '')(Object.values(st.slotOff || {}).filter(a => a.includes(c.id)).length)}</td>
      <td><input list="grades-dl" data-path="committees#${c.id}.grade" data-label="صف اللجنة" value="${val(c.grade)}">
        ${(n => n ? `<small class="link-ok">🔗 مرتبطة بـ ${examsWord(n)}</small>` : `<small class="link-no" title="لا توجد امتحانات بهذا الصف في جداول الامتحانات">لا امتحانات لهذا الصف</small>`)(examCount(c.grade))}</td>
      <td><input data-path="committees#${c.id}.hall" data-label="مقر اللجنة" value="${val(c.hall)}"></td>
      <td><input type="number" min="0" class="w-num" data-type="number" data-path="committees#${c.id}.students" data-label="عدد الطلاب" value="${val(c.students)}"></td>
      <td class="seats-cell"><input type="number" min="1" class="w-num" placeholder="${seats[c.id].from}" title="بداية أرقام الجلوس (اتركه فارغاً للحساب التلقائي)" data-type="number" data-path="committees#${c.id}.seatFrom" data-label="بداية أرقام جلوس ${U.committeeName(c.num)}" value="${val(c.seatFrom)}">
        <span class="muted">${seats[c.id].to ? '← ' + seats[c.id].to : ''}</span></td>
      <td><select data-type="number" data-path="committees#${c.id}.observers" data-label="عدد مراقبي اللجنة">
        <option value="" ${!c.observers ? 'selected' : ''}>افتراضي (${st.settings.defaultObservers})</option>
        <option value="1" ${Number(c.observers) === 1 ? 'selected' : ''}>1</option><option value="2" ${Number(c.observers) === 2 ? 'selected' : ''}>2</option>
        <option value="3" ${Number(c.observers) === 3 ? 'selected' : ''}>3</option></select></td>
      <td><button class="icon-btn danger" data-act="del" data-id="${c.id}" title="حذف">🗑</button></td></tr>`).join('')}
    </tbody></table></div>
    <p class="muted">إجمالي اللجان: ${list.length} — إجمالي الطلاب: ${list.reduce((n, c) => n + (Number(c.students) || 0), 0)}</p>`
    : emptyState('لم تُعرَّف أي لجنة بعد.')}
  </div>`;
  bindPaths(el);
  const nextNum = () => (list.length ? Math.max(...list.map(c => Number(c.num) || 0)) : 0) + 1;
  onAct(el, {
    add: async () => {
      const r = await UI.form('إضافة لجنة', [
        { name: 'num', label: 'رقم اللجنة', type: 'number', value: nextNum(), required: true },
        { name: 'grade', label: 'الصف', required: true, value: C.grades[0] || '' },
        { name: 'hall', label: 'القاعة/المقر' },
        { name: 'students', label: 'عدد الطلاب', type: 'number' },
      ]);
      if (!r) return;
      App.mutate('إضافة ' + U.committeeName(r.num), st => { st.committees.push({ id: U.uid(), num: Number(r.num), grade: r.grade, hall: r.hall, students: Number(r.students) || 0, observers: null }); });
    },
    bulk: () => createCommittees(C.grades.find(g => !st.committees.some(c => C.sameGrade(c.grade, g))) || ''),
    mk: d => createCommittees(d.g),
    del: async d => {
      const c = C.committeeById[d.id];
      if (!(await UI.confirm(`حذف ${U.committeeName(c.num)}؟ ستُحذف تكليفاتها غير المقفلة أيضاً.`, 'حذف لجنة', 'حذف', true))) return;
      App.mutate('حذف ' + U.committeeName(c.num), st => {
        st.committees = st.committees.filter(x => x.id !== d.id);
        st.assignments = st.assignments.filter(a => a.committeeId !== d.id || (st.days[a.date] && st.days[a.date].locked));
      });
    },
  });
  U.$('#xl-in', el).onchange = e => Excel.importRows(e.target.files[0], rows => {
    const items = rows.map(r => ({ num: Number(r[0]), grade: String(r[1] || '').trim(), hall: String(r[2] || '').trim(), students: Number(r[3]) || 0 }))
      .filter(x => x.num && x.grade);
    if (!items.length) return UI.alert('لم يُعثر على صفوف صالحة في الملف.');
    App.mutate(`استيراد ${items.length} لجنة من Excel`, st => {
      items.forEach(it => {
        const ex = st.committees.find(c => Number(c.num) === it.num);
        if (ex) Object.assign(ex, it); else st.committees.push(Object.assign({ id: U.uid(), observers: null }, it));
      });
    });
  });
};

/* ======================= الكادر البشري ======================= */
Views.staff = el => {
  const st = App.state, C = App.ctx();
  const examSubjects = Array.from(new Map(st.exams.filter(x => x.subject).map(x => [U.matchKey(x.subject), x.subject])).values());
  const exKeys = new Set(examSubjects.map(U.matchKey));
  const um = new Map();
  if (st.exams.length) st.staff.filter(p => p.role === 'teacher').forEach(p => p.subjects.forEach(s => {
    if (exKeys.has(U.matchKey(s))) return;
    if (!um.has(s)) um.set(s, []);
    um.get(s).push(p.name);
  }));
  const unmatched = Array.from(um.entries());
  const q = App.params.staffQ || '';
  const list = st.staff.filter(p => !q || U.norm(p.name + ' ' + p.subjects.join(' ')).includes(U.norm(q)))
    .sort((a, b) => a.name.localeCompare(b.name, 'ar'));
  el.innerHTML = `
  <div class="card">
    <div class="toolbar">
      <button class="btn primary" data-act="add">+ إضافة فرد</button>
      <label class="btn">استيراد من Excel<input type="file" accept=".xlsx,.xls,.csv" id="xl-in" hidden></label>
      <button class="btn ghost" data-act="tpl">تنزيل نموذج Excel</button>
      <input class="search" id="q" placeholder="بحث بالاسم أو المادة…" value="${val(q)}">
    </div>
    <details class="help-box xl-help">
      <summary>📥 الإدخال من ملف Excel</summary>
      <div class="help-body"><p class="muted" style="margin-top:0">أعمدة Excel بالترتيب: الاسم | الصفة (معلم/إداري) | المواد | الصفوف — افصل بين المواد أو الصفوف بفاصلة.</p>
        <p class="muted">اضغط «تنزيل نموذج Excel» لتحصل على ملف جاهز بهذه الأعمدة، املأه ثم اضغط «استيراد من Excel».</p></div>
    </details>
    ${unmatched.length ? `<div class="alert warn"><b>مواد لا تطابق أي مادة في جداول الامتحانات:</b>
      ${unmatched.map(([sub, names]) => `<span class="tag" title="${val(names.join('، '))}">${U.esc(sub)} <small>(${names.length})</small></span>`).join(' ')}
      <div class="small">لن يُعرف أن هؤلاء يدرّسون المادة. اكتب اسم المادة كما هو في جداول الامتحانات${examSubjects.length ? ': ' + examSubjects.map(U.esc).join('، ') : ''}.</div></div>` : ''}
    ${HELP_SUBJECTS}
    <datalist id="grades-dl">${C.grades.map(g => `<option value="${val(g)}">`).join('')}</datalist>
    ${list.length ? `<div class="tbl-wrap"><table class="tbl edit"><thead><tr><th>م</th><th>الاسم</th><th>الصفة</th><th>المواد</th><th>الصفوف</th><th>حد أقصى للنصاب</th><th>إعفاء كلي</th><th></th></tr></thead><tbody>
    ${list.map((p, i) => `<tr class="sf-${p.role} ${p.exemptAll ? 'muted-row' : ''}">
      <td>${i + 1}</td>
      <td><span class="sf-av" aria-hidden="true">${U.esc((p.name || '؟').replace(/^(أ\.|الأستاذ[ة]?)\s*/, '').trim().charAt(0) || '؟')}</span>${p.exemptAll ? '<span class="sf-ex">معفى كلياً</span>' : ''}<input data-path="staff#${p.id}.name" data-label="اسم" value="${val(p.name)}"></td>
      <td><select data-path="staff#${p.id}.role" data-label="الصفة"><option value="teacher" ${p.role === 'teacher' ? 'selected' : ''}>معلم</option><option value="admin" ${p.role === 'admin' ? 'selected' : ''}>إداري</option></select></td>
      ${p.role === 'admin' ? '<td class="muted">—</td><td class="muted">—</td>' : `
      <td><button class="pick-cell ${p.subjects.some(s => um.has(s)) ? 'bad' : ''}" data-act="pick" data-id="${p.id}" title="اضغط لاختيار المواد">
        ${p.subjects.length ? p.subjects.map(s => { const lg = Model.gradesFor(p, s) !== p.grades ? Model.gradesFor(p, s) : null;
          return `<span class="mini-chip ${um.has(s) ? 'odd' : ''} ${lg ? 'linked' : ''}" ${lg ? `title="${val(s)} للصف: ${val(lg.join('، '))}"` : ''}>${U.esc(s)}${lg ? ` <small>← ${U.esc(lg.join('، '))}</small>` : ''}</span>`; }).join('') : '<span class="pick-empty">+ اختر المواد</span>'}</button></td>
      <td><button class="pick-cell" data-act="pick" data-id="${p.id}" title="اضغط لاختيار الصفوف">
        ${p.grades.length ? p.grades.map(g => `<span class="mini-chip">${U.esc(g)}</span>`).join('') : '<span class="pick-empty">كل الصفوف</span>'}</button></td>`}
      <td><input type="number" min="0" class="w-num" placeholder="تلقائي" data-type="number" data-path="staff#${p.id}.maxLoad" data-label="الحد الأقصى لنصاب ${val(p.name)}" value="${val(p.maxLoad)}"></td>
      <td class="c"><input type="checkbox" data-path="staff#${p.id}.exemptAll" data-label="الإعفاء الكلي لـ ${val(p.name)}" ${p.exemptAll ? 'checked' : ''}></td>
      <td><button class="icon-btn danger" data-act="del" data-id="${p.id}" title="حذف">🗑</button></td></tr>`).join('')}
    </tbody></table></div>
    <p class="muted">المعلمون: ${st.staff.filter(p => p.role === 'teacher').length} — الإداريون: ${st.staff.filter(p => p.role === 'admin').length} — معفون كلياً: ${st.staff.filter(p => p.exemptAll).length}</p>`
    : emptyState(q ? 'لا نتائج.' : 'لم يُضف أي فرد بعد.')}
  </div>`;
  bindPaths(el);
  const qi = U.$('#q', el);
  qi.addEventListener('input', () => { App.params.staffQ = qi.value; clearTimeout(qi._t); qi._t = setTimeout(() => { App.render(); const n = U.$('#q'); n.focus(); n.setSelectionRange(n.value.length, n.value.length); }, 300); });
  onAct(el, {
    add: async () => {
      const r = await UI.form('إضافة فرد', [
        { name: 'name', label: 'الاسم', required: true, hint: 'تُضاف «أ.» قبل الاسم تلقائياً' },
        { name: 'role', label: 'الصفة', type: 'select', value: 'teacher', options: [{ value: 'teacher', label: 'معلم' }, { value: 'admin', label: 'إداري' }] },
        { name: 'maxLoad', label: 'حد أقصى للنصاب (اختياري)', type: 'number' },
      ]);
      if (!r) return;
      // إضافة «أ.» قبل الاسم تلقائياً (دون تكرار إذا كُتبت)
      r.name = 'أ. ' + r.name.replace(/^(أ|ا)\s*[./]\s*/, '').trim();
      let sg = { subjects: [], grades: [] };
      if (r.role === 'teacher') {
        const pick = await pickSubjectsGrades('مواد وصفوف ' + r.name, sg);
        if (!pick) return;
        sg = pick;
      }
      App.mutate('إضافة ' + r.name, st => {
        st.staff.push({ id: U.uid(), name: r.name, role: r.role, subjects: sg.subjects, grades: sg.grades, links: sg.links || {}, maxLoad: r.maxLoad === '' ? null : Number(r.maxLoad), exemptAll: false });
      });
    },
    pick: async d => {
      const p = C.staffById[d.id];
      const r = await pickSubjectsGrades('مواد وصفوف ' + p.name, { subjects: p.subjects, grades: p.grades, links: p.links });
      if (!r) return;
      App.mutate(`مواد وصفوف ${p.name}: ${r.subjects.join('، ') || '—'} / ${r.grades.join('، ') || 'كل الصفوف'}`, st => {
        const x = st.staff.find(y => y.id === d.id);
        x.subjects = r.subjects; x.grades = r.grades; x.links = r.links || {};
      });
    },
    tpl: () => Excel.writeSheet('نموذج-الكادر.xlsx', 'الكادر', [['الاسم', 'الصفة', 'المواد', 'الصفوف'], ['أحمد محمد', 'معلم', 'رياضيات', 'العاشر، الحادي عشر'], ['سالم علي', 'إداري', '', '']]),
    del: async d => {
      const p = C.staffById[d.id];
      if (!(await UI.confirm(`حذف ${p.name}؟ ستُحذف تكليفاته غير المقفلة وإعفاءاته.`, 'حذف فرد', 'حذف', true))) return;
      App.mutate('حذف ' + p.name, st => {
        st.staff = st.staff.filter(x => x.id !== d.id);
        st.exemptions = st.exemptions.filter(x => x.staffId !== d.id);
        st.assignments = st.assignments.filter(a => a.staffId !== d.id || (st.days[a.date] && st.days[a.date].locked));
      });
    },
  });
  U.$('#xl-in', el).onchange = e => Excel.importRows(e.target.files[0], rows => {
    const items = rows.map(r => {
      const role = /ادار|إدار/.test(String(r[1] || '')) ? 'admin' : 'teacher';
      const L = scheduleLists();
      return { name: String(r[0] || '').trim(), role, subjects: role === 'admin' ? [] : U.splitList(r[2]).map(v => canonical(L.subjects, v)), grades: role === 'admin' ? [] : U.splitList(r[3]).map(v => canonical(L.grades, v)) };
    }).filter(x => x.name && x.name !== 'الاسم');
    if (!items.length) return UI.alert('لم يُعثر على صفوف صالحة في الملف.');
    App.mutate(`استيراد ${items.length} فرداً من Excel`, st => {
      items.forEach(it => {
        const ex = st.staff.find(p => U.norm(p.name) === U.norm(it.name));
        if (ex) Object.assign(ex, it); else st.staff.push(Object.assign({ id: U.uid(), maxLoad: null, exemptAll: false }, it));
      });
    });
  });
};

/* ======================= الإعفاءات ======================= */
Views.exemptions = el => {
  const st = App.state, C = App.ctx();
  const days = C.examDates.length ? C.examDates.slice() : C.workDays.slice();
  const periods = C.periods.map(p => Number(p.id));
  const two = periods.length > 1;
  const byPeriod = two && LS.get('ex_mode', 'day') === 'period';
  const q = U.norm(App.params.exq || '');
  const people = st.staff.slice().sort((a, b) => a.name.localeCompare(b.name, 'ar'))
    .filter(p => !q || U.norm(p.name).includes(q));
  const locked = d => !!(st.days[d] && st.days[d].locked);
  const pShort = p => (C.periodName(p).match(/الأولى|الثانية|الثالثة/) || [String(p)])[0];
  const countFor = p => p.exemptAll ? days.length * periods.length : days.reduce((n, d) => n + periods.filter(x => C.partialExempt(p.id, d, x)).length, 0);
  const totalFull = st.staff.filter(p => p.exemptAll).length;
  const totalPart = st.staff.filter(p => !p.exemptAll && countFor(p)).length;

  const cell = (p, d) => {
    if (p.exemptAll) return `<td class="ex-cell all"><span class="ex-full-mark">معفى</span></td>`;
    const corr = C.correction[p.id] && C.correction[p.id][d];
    const dis = locked(d) ? 'disabled' : '';
    const onP = periods.filter(x => C.partialExempt(p.id, d, x));
    let btns;
    if (byPeriod) btns = periods.map(x => {
      const on = onP.includes(x);
      return `<button class="ex-btn ${on ? 'on' : ''}" ${dis} data-act="tog" data-id="${p.id}" data-d="${d}" data-p="${x}"
        title="${U.esc(p.name)} — ${U.dateLabel(d)} — ${U.esc(C.periodName(x))}: ${on ? 'معفى (اضغط للإلغاء)' : 'متاح (اضغط للإعفاء)'}">${pShort(x)}</button>`;
    }).join('');
    else {
      const full = onP.length === periods.length, part = onP.length && !full;
      btns = `<button class="ex-btn wide ${full ? 'on' : part ? 'part' : ''}" ${dis} data-act="tog" data-id="${p.id}" data-d="${d}" data-p="0"
        title="${U.esc(p.name)} — ${U.dateLabel(d)}: ${full ? 'معفى اليوم كله (اضغط للإلغاء)' : part ? 'معفى جزئياً (اضغط لإعفاء اليوم كله)' : 'متاح (اضغط للإعفاء)'}">${full ? 'معفى' : part ? pShort(onP[0]) : 'متاح'}</button>`;
    }
    return `<td class="ex-cell ${corr ? 'corr' : ''}" ${corr ? `title="يوم تصحيح: ${U.esc(corr.join('، '))} — معفى من المراقبة تلقائياً"` : ''}>
      <div class="ex-pair">${btns}</div>${corr ? '<small class="corr-mark">تصحيح</small>' : ''}</td>`;
  };

  el.innerHTML = `
  <div class="card">
    <div class="card-head">
      <h3>الإعفاءات</h3>
      <div class="ex-sum"><span class="tag">إعفاء كلي: <b>${totalFull}</b></span><span class="tag">إعفاء جزئي: <b>${totalPart}</b></span></div>
    </div>
    <p class="muted hint-line">اضغط على خانة اليوم لإعفاء الشخص، واضغط مرة أخرى للإلغاء. الأيام المقفلة لا تُعدّل، وأيام التصحيح معلّمة ومعفاة تلقائياً.</p>
    ${!days.length ? emptyState('حدّد الفترة الامتحانية في الإعدادات وأدخل جداول الامتحانات لتظهر الأيام هنا.') : !st.staff.length ? emptyState('أضف الكادر البشري أولاً.') : `
    <div class="toolbar"><input class="ex-search" id="exq" placeholder="بحث بالاسم…" value="${val(App.params.exq || '')}">
      ${two ? `<div class="seg-mode"><button class="${byPeriod ? '' : 'on'}" data-act="mode" data-m="day">يوم كامل</button><button class="${byPeriod ? 'on' : ''}" data-act="mode" data-m="period">حسب الفترة</button></div>` : ''}
      <span class="legend"><span><i class="dot ex-on"></i>معفى</span><span><i class="dot ex-off"></i>متاح</span><span><i class="dot ex-corr"></i>تصحيح</span></span></div>
    <div class="tbl-wrap ex-wrap"><table class="tbl ex-tbl"><thead><tr>
      <th class="ex-name">الاسم</th><th class="c">إعفاء كلي</th>
      ${days.map(d => `<th class="c ex-day ${locked(d) ? 'locked' : ''}"><div>${U.dayName(d)}</div><small>${U.dateShort(d)}${locked(d) ? ' 🔒' : ''}</small>
</th>`).join('')}
      <th class="c">المجموع</th></tr></thead><tbody>
    ${people.map(p => { const n = countFor(p); return `<tr class="${p.exemptAll ? 'ex-row-all' : ''}">
      <td class="ex-name"><b>${U.esc(p.name)}</b>${p.role === 'admin' ? ' <small class="muted">إداري</small>' : ''}</td>
      <td class="c"><label class="switch" title="إعفاء كلي طوال الفترة"><input type="checkbox" data-act="full" data-id="${p.id}" ${p.exemptAll ? 'checked' : ''}><span></span></label></td>
      ${days.map(d => cell(p, d)).join('')}
      <td class="c">${p.exemptAll ? '<b>كلي</b>' : n ? `<b>${n}</b> <small class="muted">${two ? 'فترة' : 'يوم'}</small>` : '<span class="muted">—</span>'}</td></tr>`; }).join('')}
    </tbody></table></div>
    <p class="muted small">بعد إعفاء طارئ في أيام قادمة، استخدم «إعادة توزيع الأيام المتبقية» من شاشة التوزيع.</p>`}
  </div>`;

  const name = id => C.staffById[id].name;
  onAct(el, {
    mode: d => { LS.set('ex_mode', d.m); App.render(); },
    tog: d => {
      if (Number(d.p) === 0) return App.state && Views.exemptions.dayAll(d);
      const on = !C.partialExempt(d.id, d.d, d.p);
      App.mutate(`${on ? 'إعفاء' : 'إلغاء إعفاء'} ${name(d.id)}: ${U.dateLabel(d.d)}${two ? ' — ' + C.periodName(Number(d.p)) : ''}`,
        st => Model.setExempt(st, d.id, days, periods, d.d, Number(d.p), on));
    },
  });
  Views.exemptions.dayAll = d => {
    const on = !periods.every(x => C.partialExempt(d.id, d.d, x));
    App.mutate(`${on ? 'إعفاء' : 'إلغاء إعفاء'} ${name(d.id)}: ${U.dateLabel(d.d)}${two ? ' (يوم كامل)' : ''}`, st => Model.setExempt(st, d.id, days, periods, d.d, 0, on));
  };
  U.$$('[data-act=full]', el).forEach(cb => cb.addEventListener('change', () => {
    const on = cb.checked;
    App.mutate(`${on ? 'إعفاء كلي' : 'إلغاء الإعفاء الكلي'}: ${name(cb.dataset.id)}`, st => { st.staff.find(p => p.id === cb.dataset.id).exemptAll = on; });
  }));
  const qi = U.$('#exq', el);
  if (qi) qi.addEventListener('input', U.debounce ? U.debounce(() => { App.params.exq = qi.value; App.render(); const n = U.$('#exq'); if (n) { n.focus(); n.setSelectionRange(n.value.length, n.value.length); } }, 250)
    : () => { App.params.exq = qi.value; App.render(); const n = U.$('#exq'); if (n) { n.focus(); n.setSelectionRange(n.value.length, n.value.length); } });
};

/** شرح كيف يربط الموقع المعلم بمادته (يظهر في الكادر وجداول الامتحانات) */
const HELP_SUBJECTS = `<details class="help-box">
  <summary>ℹ️ كيف يعرف الموقع أن المعلم يدرّس مادة معينة؟</summary>
  <div class="help-body">
    <p>من خانتي <b>«المواد»</b> و<b>«الصفوف»</b> لكل معلم في صفحة <a href="#staff">الكادر البشري</a>، بمقارنتها باسم المادة والصف في <a href="#exams">جداول الامتحانات</a>. وعليها تُطبَّق ثلاث قواعد تلقائياً:</p>
    <ol>
      <li><b>لا يراقب امتحان مادته:</b> معلم الرياضيات لا يوضع مراقباً في لجنة يُمتحن فيها الرياضيات، في أي صف.</li>
      <li><b>يُعفى في أيام التصحيح:</b> من يوم الامتحان وحتى انتهاء «أيام التصحيح» المكتوبة للامتحان (دون الجمعة والسبت)، لمعلمي المادة <u>في ذلك الصف فقط</u>. إذا تُركت خانة الصفوف فارغة يُعتبر المعلم مدرّساً للمادة في كل الصفوف.</li>
      <li><b>الاحتياط:</b> يُتجنَّب قدر الإمكان من يدرّس مادة تُمتحن في الفترة نفسها.</li>
    </ol>
    <p><b>الأسهل:</b> في صفحة الكادر اضغط على خانة «المواد» أو «الصفوف» واختر من القائمة المأخوذة من جداول الامتحانات، فتتطابق الكتابة دائماً. وإن كتبتها في Excel: الموقع يتجاهل «ال» والهمزات والتاء المربوطة («رياضيات» = «الرياضيات»، و«الصف العاشر» = «العاشر»)، لكن «إنجليزي» لا تطابق «اللغة الإنجليزية». عمود <b>«معلمو المادة»</b> في جداول الامتحانات يبيّن عدد المعلمين المطابقين لكل امتحان؛ وإذا ظهر «لا يوجد» فراجع الكتابة.</p>
  </div>
</details>`;

/** إنشاء لجان لصف (من صفحة اللجان أو من جداول الامتحانات). الامتحانات المدخلة ترتبط بها تلقائياً */
const examsWord = n => n === 1 ? 'امتحان واحد' : n === 2 ? 'امتحانان' : n <= 10 ? n + ' امتحانات' : n + ' امتحاناً';
async function createCommittees(grade) {
  const st = App.state;
  const nextNum = (st.committees.length ? Math.max(...st.committees.map(c => Number(c.num) || 0)) : 0) + 1;
  const nEx = st.exams.filter(x => U.matchKey(x.grade) === U.matchKey(grade || '')).length;
  const r = await UI.form('إنشاء لجان ' + (grade ? 'الصف ' + grade : 'لصف'), [
    { name: 'grade', label: 'الصف', required: true, value: grade || '', hint: nEx ? `سترتبط اللجان تلقائياً بـ ${examsWord(nEx)} مُدخلة لهذا الصف.` : 'اكتب اسم الصف كما هو في جداول الامتحانات.' },
    { name: 'count', label: 'عدد اللجان', type: 'number', value: 4, required: true },
    { name: 'students', label: 'عدد الطلاب في كل لجنة (اختياري، يُعدّل لاحقاً)', type: 'number' },
    { name: 'from', label: 'يبدأ ترقيم اللجان من', type: 'number', value: nextNum, required: true },
    { name: 'hall', label: 'بادئة اسم القاعة (اختياري)', placeholder: 'قاعة' },
  ], 'إنشاء اللجان');
  if (!r) return false;
  const n = Math.min(100, Number(r.count) || 0), from = Number(r.from) || 1;
  if (!n) return false;
  const clash = st.committees.filter(c => c.num >= from && c.num < from + n).map(c => c.num);
  if (clash.length && !(await UI.confirm(`أرقام اللجان ${clash.join('، ')} مستخدمة. هل تريد المتابعة؟`, 'أرقام مكررة', 'متابعة'))) return false;
  const ok = await App.mutate(`إنشاء ${n} لجان للصف ${r.grade}`, st => {
    for (let i = 0; i < n; i++) st.committees.push({ id: U.uid(), num: from + i, grade: r.grade, hall: r.hall ? r.hall + ' ' + (from + i) : '', students: Number(r.students) || 0, observers: null });
  });
  if (ok !== false) UI.toast(`أُنشئت ${n} لجان للصف ${r.grade}${nEx ? ' وارتبطت بامتحاناته' : ''}`, 'ok');
  return ok;
}

/** المواد والصفوف المتاحة للاختيار: من جداول الامتحانات (واللجان للصفوف) */
function scheduleLists() {
  const st = App.state, C = App.ctx();
  const uniq = arr => Array.from(new Map(arr.filter(Boolean).map(v => [U.matchKey(v), v])).values());
  return {
    subjects: uniq(st.exams.map(x => x.subject)).sort((a, b) => a.localeCompare(b, 'ar')),
    grades: C.grades.slice(),
  };
}
/** يوحّد كتابة مادة/صف مع جداول الامتحانات إن وُجدت مطابقة («رياضيات» ← «الرياضيات») */
function canonical(list, v) { return list.find(x => U.matchKey(x) === U.matchKey(v)) || v; }

/** نافذة اختيار مواد وصفوف المعلم بالضغط. يعيد {subjects, grades} أو null */
function pickSubjectsGrades(title, cur) {
  const L = scheduleLists();
  cur = cur || { subjects: [], grades: [] };
  const inList = (list, v) => list.some(x => U.matchKey(x) === U.matchKey(v));
  const extraS = cur.subjects.filter(v => !inList(L.subjects, v));
  const extraG = cur.grades.filter(v => !inList(L.grades, v));
  const chips = (name, list, sel, extra) => list.map(v => `<label class="pick-chip"><input type="checkbox" name="${name}" value="${val(v)}" ${sel.some(x => U.matchKey(x) === U.matchKey(v)) ? 'checked' : ''}><span>${U.esc(v)}</span></label>`).join('')
    + extra.map(v => `<label class="pick-chip odd" title="غير موجودة في جداول الامتحانات"><input type="checkbox" name="${name}" value="${val(v)}" checked><span>${U.esc(v)} ⚠</span></label>`).join('');
  const body = `
    <div class="pick-sec"><div class="pick-head"><b>المواد التي يدرّسها</b><small class="muted">من جداول الامتحانات</small></div>
      ${L.subjects.length || extraS.length ? `<div class="pick-grid">${chips('s', L.subjects, cur.subjects, extraS)}</div>` : '<p class="muted small">لا توجد مواد في جداول الامتحانات بعد. أدخل الجداول أولاً أو اكتب المادة أدناه.</p>'}
      <input class="pick-other" name="sOther" placeholder="مادة أخرى غير موجودة في القائمة (اختياري)">
    </div>
    <div class="pick-sec"><div class="pick-head"><b>الصفوف التي يدرّسها</b><small class="muted">إذا لم تختر شيئاً = كل الصفوف</small></div>
      ${L.grades.length || extraG.length ? `<div class="pick-grid">${chips('g', L.grades, cur.grades, extraG)}</div>` : '<p class="muted small">لا توجد صفوف بعد.</p>'}
    </div>
    <div class="pick-sec pick-link-sec"><div class="pick-head"><b>🔗 ربط كل مادة بصفوفها</b><small class="muted">لمن يدرّس مادة لصف ومادة أخرى لصف آخر</small></div>
      <div class="pick-links"></div>
    </div>
    ${extraS.length || extraG.length ? '<p class="muted small">⚠ = مكتوبة سابقاً ولا تطابق جداول الامتحانات؛ ألغِ اختيارها واختر الصحيحة.</p>' : ''}`;
  // حالة الربط: مادة ← صفوف مختارة (مادة غير موجودة هنا = كل صفوف المعلم)
  const links = {};
  Object.keys(cur.links || {}).forEach(k => { links[U.matchKey(k)] = (cur.links[k] || []).map(U.matchKey); });
  const readSel = w => {
    const got = n => U.$$(`input[name=${n}]:checked`, w).map(i => i.value);
    const other = U.splitList(w.querySelector('[name=sOther]').value);
    return { subjects: Array.from(new Set(got('s').concat(other))), grades: got('g') };
  };
  const drawLinks = w => {
    const box = w.querySelector('.pick-links'), sec = w.querySelector('.pick-link-sec');
    const sel = readSel(w);
    const cols = sel.grades.length ? sel.grades : L.grades;
    if (sel.subjects.length < 2 || cols.length < 2) {
      sec.classList.add('dim');
      box.innerHTML = '<p class="muted small">يظهر هنا جدول الربط عند اختيار مادتين أو أكثر وأكثر من صف. بدون ربط: كل مادة تُعدّ لكل الصفوف المختارة.</p>';
      return;
    }
    sec.classList.remove('dim');
    box.innerHTML = `<div class="tbl-wrap"><table class="tbl pick-link-tbl"><thead><tr><th>المادة</th>${cols.map(g => `<th class="c">${U.esc(g)}</th>`).join('')}</tr></thead><tbody>
      ${sel.subjects.map(sub => { const k = U.matchKey(sub), l = links[k];
        return `<tr><td><b>${U.esc(sub)}</b></td>${cols.map(g => `<td class="c"><input type="checkbox" data-ls="${val(sub)}" value="${val(g)}" ${!l || l.includes(U.matchKey(g)) ? 'checked' : ''}></td>`).join('')}</tr>`; }).join('')}
      </tbody></table></div>
      <p class="muted small">أزل علامة ✓ عن الصف الذي لا يدرّس فيه المعلم تلك المادة. مثال: الرياضيات ✓ العاشر فقط، والفيزياء ✓ الحادي عشر فقط.</p>`;
  };
  return UI.modal({
    title, body, wide: true,
    onOpen: w => {
      drawLinks(w);
      w.addEventListener('change', e => {
        const t = e.target;
        if (t.dataset && t.dataset.ls) {
          const k = U.matchKey(t.dataset.ls);
          links[k] = U.$$(`input[data-ls]`, w).filter(i => U.matchKey(i.dataset.ls) === k && i.checked).map(i => U.matchKey(i.value));
          return;
        }
        drawLinks(w);
      });
      w.querySelector('[name=sOther]').addEventListener('change', () => drawLinks(w));
    },
    buttons: [{ id: null, label: 'إلغاء' }, {
      id: 'ok', label: 'حفظ الاختيار', cls: 'primary',
      validate: w => {
        const bad = readSel(w).subjects.filter(sub => { const k = U.matchKey(sub);
          const boxes = U.$$('input[data-ls]', w).filter(i => U.matchKey(i.dataset.ls) === k);
          return boxes.length && !boxes.some(i => i.checked); });
        if (bad.length) { UI.toast('اختر صفاً واحداً على الأقل لمادة: ' + bad.join('، '), 'warn'); return false; }
        return true;
      },
      collect: w => {
        const r = readSel(w), out = {};
        const cols = U.$$('.pick-link-tbl thead th.c', w).length;
        r.subjects.forEach(sub => {
          const k = U.matchKey(sub);
          const boxes = U.$$('input[data-ls]', w).filter(i => U.matchKey(i.dataset.ls) === k);
          if (!boxes.length) return;
          const on = boxes.filter(i => i.checked).map(i => i.value);
          if (on.length && on.length < cols) out[sub] = on;
        });
        r.links = out;
        return r;
      },
    }],
  });
}

/** أكثر من مادة للصف في نفس الفترة (اختلاف اختيارات الطلبة): تحديد لجان كل مادة */
async function splitExams(grade, date, period) {
  const st = App.state, C = App.ctx();
  const exams = st.exams.filter(x => C.sameGrade(x.grade, grade) && x.date === date && Number(x.period) === Number(period));
  const comms = C.committeesSorted.filter(c => C.sameGrade(c.grade, grade));
  if (!comms.length) return UI.alert('لا توجد لجان لهذا الصف بعد. أنشئ اللجان أولاً.');
  // الاختيار الحالي، وإلا توزيع مبدئي متتابع (أول اللجان للمادة الأولى ثم التالية)
  const cur = {};
  const anySet = exams.some(x => x.committees && x.committees.length);
  comms.forEach((c, i) => {
    const own = exams.find(x => (x.committees || []).includes(c.id));
    cur[c.id] = own ? own.id : anySet ? '' : exams[Math.min(exams.length - 1, Math.floor(i * exams.length / comms.length))].id;
  });
  const body = `<p>في ${U.dateLabel(date)} — ${U.esc(C.periodName(period))} للصف <b>${U.esc(grade)}</b> أكثر من مادة. اختر مادة كل لجنة حسب اختيارات طلابها:</p>
    <div class="tbl-wrap"><table class="tbl split-tbl"><thead><tr><th>اللجنة</th>${exams.map(x => `<th class="c">${U.esc(x.subject)}</th>`).join('')}<th class="c muted">لا تمتحن</th></tr></thead><tbody>
    ${comms.map(c => `<tr><td><b>${U.esc(U.committeeName(c.num))}</b>${c.hall ? ` <small class="muted">${U.esc(c.hall)}</small>` : ''}${c.students ? ` <small class="muted">· ${U.arNum(c.students)} طالباً</small>` : ''}</td>
      ${exams.map(x => `<td class="c"><input type="radio" name="c_${c.id}" value="${x.id}" ${cur[c.id] === x.id ? 'checked' : ''}></td>`).join('')}
      <td class="c"><input type="radio" name="c_${c.id}" value="" ${cur[c.id] === '' ? 'checked' : ''}></td></tr>`).join('')}
    </tbody></table></div>
    <p class="muted small">كل لجنة تمتحن المادة المختارة لها فقط: تظهر في كشوف التوقيع وشاشات اللجان بمادتها، ولا يراقبها معلمو مادتها. «لا تمتحن» = اللجنة معفاة في هذه الفترة.</p>`;
  const r = await UI.modal({
    title: 'توزيع مواد الفترة على اللجان', body, wide: true,
    buttons: [{ id: null, label: 'إلغاء' }, {
      id: 'ok', label: 'حفظ التوزيع', cls: 'primary',
      validate: w => {
        const used = new Set(comms.map(c => (w.querySelector(`input[name="c_${c.id}"]:checked`) || {}).value).filter(Boolean));
        const empty = exams.filter(x => !used.has(x.id));
        if (empty.length) { UI.toast(`لم تُحدَّد أي لجنة لمادة: ${empty.map(x => x.subject).join('، ')}`, 'warn'); return false; }
        return true;
      },
      collect: w => Object.fromEntries(comms.map(c => [c.id, (w.querySelector(`input[name="c_${c.id}"]:checked`) || {}).value || ''])),
    }],
  });
  if (!r) return;
  App.mutate(`توزيع مواد ${U.dateLabel(date)} (${C.periodName(period)}) للصف ${grade} على اللجان: ` + exams.map(x => `${x.subject} ← ${comms.filter(c => r[c.id] === x.id).map(c => c.num).join('،')}`).join(' | '), st => {
    st.exams.forEach(x => {
      if (!exams.some(e => e.id === x.id)) return;
      x.committees = comms.filter(c => r[c.id] === x.id).map(c => c.id);
    });
  });
}

/* ======================= بدء فصل / دور امتحاني جديد ======================= */
function newTermCard() {
  const st = App.state;
  const arch = (st.meta.archives || []).slice(-5).reverse();
  return `<div class="card term-card"><h3>بدء فصل أو دور امتحاني جديد</h3>
    <p class="muted">بضغطة واحدة: يُنزَّل أرشيف كامل للفصل الحالي، ثم تُمسح بيانات الامتحانات وتبقى البيانات الثابتة جاهزة للفصل القادم.</p>
    <div class="term-cols">
      <div class="term-keep"><b>✓ يبقى كما هو</b><ul>
        <li>الكادر البشري (${U.arNum(st.staff.length)}) بموادهم وصفوفهم</li>
        <li>اللجان (${U.arNum(st.committees.length)}) بقاعاتها وعدد مراقبيها</li>
        <li>الترويسة والشعار والتوقيعات، والفترات وإعدادات التوزيع</li>
        <li>كلمة المرور ورمز رئيس الكنترول</li></ul></div>
      <div class="term-clear"><b>✕ يُمسح</b><ul>
        <li>جداول الامتحانات (${U.arNum(st.exams.length)})</li>
        <li>التوزيع (${U.arNum(st.assignments.length)} تكليفاً) والأيام المقفلة</li>
        <li>الإعفاءات (${U.arNum(st.exemptions.length)}) وإنجاز المواد</li>
        <li>تاريخا بداية الفترة ونهايتها</li></ul></div>
    </div>
    <button class="btn warn" data-act="newTerm">↻ بدء فصل جديد…</button>
    ${arch.length ? `<div class="term-arch"><b>الفصول السابقة:</b> ${arch.map(a => `<span class="tag" title="${U.esc(a.title)}">${U.esc(a.title)} — ${U.esc(U.dateShort(a.at.slice(0, 10)) + '/' + a.at.slice(0, 4))}</span>`).join(' ')}
      <small class="muted">ملفات الأرشيف في مجلد التنزيلات، وتُسترجع من «استيراد نسخة JSON».</small></div>` : ''}
  </div>`;
}

async function newTerm() {
  const st = App.state;
  if (!(await Guard.require())) return;
  const oldTitle = (st.screens.title || '').trim();
  const suggest = oldTitle.replace(/الأول/, 'الثاني') === oldTitle ? oldTitle : oldTitle.replace(/الأول/, 'الثاني');
  const r = await UI.modal({
    title: 'بدء فصل أو دور امتحاني جديد', wide: true,
    body: `<div class="term-form">
      <label class="field"><span>عنوان الامتحان الجديد (يظهر في الشاشات واللوحات)</span><input name="title" value="${val(suggest)}"></label>
      <div class="term-dates">
        <label class="field"><span>بداية الفترة الامتحانية (اختياري)</span><input type="date" name="from"></label>
        <label class="field"><span>نهايتها</span><input type="date" name="to"></label>
      </div>
      <label class="chk"><input type="checkbox" name="students"> تصفير أعداد الطلاب وأرقام الجلوس في اللجان (إذا تغيّرت أعداد الطلاب)</label>
      <label class="chk"><input type="checkbox" name="exAll" checked> إلغاء الإعفاء الكلي عن الأفراد المعفيين طوال الفترة السابقة</label>
      <div class="alert warn">سيُنزَّل أولاً ملف أرشيف للفصل الحالي (احتفظ به). للتأكيد اكتب كلمة <b>جديد</b>:
        <input name="confirm" class="term-confirm" autocomplete="off"></div>
    </div>`,
    buttons: [{ id: null, label: 'إلغاء' }, {
      id: 'ok', label: 'تنزيل الأرشيف وبدء الفصل الجديد', cls: 'warn',
      validate: w => {
        if (w.querySelector('[name=confirm]').value.trim() !== 'جديد') { UI.toast('اكتب كلمة «جديد» للتأكيد', 'warn'); return false; }
        const f = w.querySelector('[name=from]').value, t = w.querySelector('[name=to]').value;
        if (f && t && t < f) { UI.toast('تاريخ النهاية قبل البداية', 'warn'); return false; }
        return true;
      },
      collect: w => ({
        title: w.querySelector('[name=title]').value.trim(),
        from: w.querySelector('[name=from]').value, to: w.querySelector('[name=to]').value,
        students: w.querySelector('[name=students]').checked, exAll: w.querySelector('[name=exAll]').checked,
      }),
    }],
  });
  if (!r) return;
  // ١) الأرشيف أولاً: نسخة كاملة تُسترجع من «استيراد نسخة JSON»
  const label = oldTitle || 'الفصل السابق';
  const safe = label.replace(/[\\/:*?"<>|]+/g, '-').replace(/\s+/g, '-').slice(0, 60);
  U.download(`أرشيف-${safe}-${U.today()}.json`, JSON.stringify(App.state, null, 1), 'application/json');
  // ٢) المسح مع الإبقاء على الثوابت
  const counts = { exams: st.exams.length, assignments: st.assignments.length };
  const ok = await App.mutate(`بدء فصل جديد (أُرشف «${label}»: ${counts.exams} امتحاناً و${counts.assignments} تكليفاً)`, st => {
    st.meta.archives = (st.meta.archives || []).concat({ title: label, at: new Date().toISOString(), exams: counts.exams, assignments: counts.assignments });
    st.exams = []; st.assignments = []; st.exemptions = []; st.days = {}; st.progress = {};
    st.settings.startDate = r.from || ''; st.settings.endDate = r.to || '';
    if (r.title) st.screens.title = r.title;
    st.screens.year = '';
    if (r.students) st.committees.forEach(c => { c.students = 0; delete c.seatFrom; });
    if (r.exAll) st.staff.forEach(p => { p.exemptAll = false; });
    ['generatedAt', 'generatedBy', 'redistributedAt'].forEach(k => { delete st.meta[k]; });
  });
  if (ok) UI.alert('بدأ الفصل الجديد. نُزّل ملف الأرشيف في مجلد التنزيلات.\n\nالخطوة التالية: أدخل جداول الامتحانات الجديدة، ثم اضغط «حفظ» في أعلى الصفحة ليُعتمد التغيير على كل الأجهزة. وإذا تراجعت قبل الحفظ فاضغط «تراجع».', 'تم');
}

/* ======================= جداول الامتحانات ======================= */
const AR_MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
/** بطاقة تقويم صغيرة للتاريخ (تظهر على الهاتف فقط) */
const exTile = d => U.isDate(d)
  ? `<span class="ex-tile" aria-hidden="true"><small>${U.dayName(d)}</small><b>${Number(d.slice(8, 10))}</b><small>${AR_MONTHS[Number(d.slice(5, 7)) - 1]}</small></span>`
  : '<span class="ex-tile empty" aria-hidden="true"><b>؟</b><small>التاريخ</small></span>';

Views.exams = el => {
  const st = App.state, C = App.ctx(), s = st.settings;
  const grades = C.grades;
  let g = App.params.grade;
  if (!g || !grades.some(x => C.sameGrade(x, g))) g = grades[0]; else g = grades.find(x => C.sameGrade(x, g));
  const rows = st.exams.filter(x => C.sameGrade(x.grade, g)).sort((a, b) => (a.date + a.period).localeCompare(b.date + b.period));
  const comms = C.committeesSorted.filter(c => C.sameGrade(c.grade, g));
  const DURS = [60, 90, 120, 150, 180];
  const durSelect = x => {
    const cur = U.minutesBetween(x.start, x.end);
    const opts = DURS.concat(cur && !DURS.includes(cur) ? [cur] : []).sort((a, b) => a - b);
    return `<select class="w-dur" data-x-dur="${x.id}"><option value="" ${cur ? '' : 'selected'}>اختر المدة…</option>${opts.map(m =>
      `<option value="${m}" ${m === cur ? 'selected' : ''}>${U.esc(U.durationText(m))}</option>`).join('')}</select>`;
  };
  const DEFAULT_START = '08:00';
  /** وقت البداية الافتراضي: آخر وقت استُخدم لنفس الفترة، وإلا 08:00 */
  const defaultStart = period => {
    const used = st.exams.filter(x => Number(x.period) === Number(period) && x.start).map(x => x.start);
    return used.length ? used.sort((a, b) => used.filter(v => v === b).length - used.filter(v => v === a).length)[0] : DEFAULT_START;
  };
  const warn = x => {
    const w = [];
    if (!U.isDate(x.date)) w.push('تاريخ غير صالح');
    else {
      if (U.isWeekend(x.date)) w.push('يوم إجازة');
      if (s.startDate && (x.date < s.startDate || x.date > s.endDate)) w.push('خارج الفترة');
      const same = rows.filter(y => y.date === x.date && y.period === x.period);
      if (same.length > 1 && (!C.committeesOfExam(x).length || !same.some(y => y.committees && y.committees.length))) w.push('مكرر في نفس الفترة');
    }
    if (!x.start || !x.end || U.minutesBetween(x.start, x.end) <= 0) w.push('مدة الامتحان غير محددة');
    return w;
  };
  const stOf = ExamStatus.of(rows);
  const nSt = k => rows.filter(x => stOf(x) === k).length;
  el.innerHTML = `
  <div class="card">
    <div class="toolbar">
      <div class="tabs">${grades.map(x => `<button class="tab ${C.sameGrade(x, g) ? 'active' : ''}" data-act="tab" data-g="${val(x)}">${U.esc(x)}</button>`).join('')}</div>
      <button class="btn ghost" data-act="newGrade">+ صف جديد</button>
      <label class="btn">استيراد من Excel<input type="file" accept=".xlsx,.xls,.csv" id="xl-in" hidden></label>
    </div>
    <details class="help-box xl-help">
      <summary>📥 الإدخال من ملف Excel</summary>
      <div class="help-body">
    <p class="muted" style="margin-top:0">أعمدة Excel: الصف | التاريخ | الفترة (1/2) | المادة | أيام التصحيح | يبدأ (اختياري، الافتراضي 08:00) | المدة بالساعات (مثل 2 أو 2.5)</p>
    <div class="ai-tip">
      <div><b>💡 لا تكتب ملف Excel بيدك:</b> اضغط «نسخ التعليمات»، ثم الصقها في أي مساعد ذكاء اصطناعي (مثل Claude أو ChatGPT أو Gemini) وأرفق معها صورة جدول الامتحانات أو ملفه (PDF أو Word أو صورة)، وسيُنشئ لك ملف Excel جاهزاً بالتنسيق المطلوب. نزّله ثم اضغط «استيراد من Excel».</div>
      <button class="btn sm" data-act="copyAi">📋 نسخ التعليمات</button>
    </div>
      </div>
    </details>
    ${g ? `
      <p>لجان هذا الصف (ترتبط تلقائياً): ${comms.length ? comms.map(c => `<span class="tag">${U.committeeName(c.num)}</span>`).join(' ') : `<span class="err">لا توجد لجان لهذا الصف بعد.</span> <button class="btn primary sm" data-act="mkComm">+ إنشاء لجان «${U.esc(g)}» الآن</button> <small class="muted">— الامتحانات المدخلة ترتبط بها تلقائياً.</small>`}</p>
      ${rows.length ? `<div class="ex-legend"><button class="ex-st done" data-act="exGo" data-k="done">✓ انتهى <b>${U.arNum(nSt('done'))}</b></button>${nSt('live') ? `<button class="ex-st live" data-act="exGo" data-k="live">● جارٍ الآن <b>${U.arNum(nSt('live'))}</b></button>` : ''}${nSt('today') ? `<button class="ex-st today" data-act="exGo" data-k="today">اليوم <b>${U.arNum(nSt('today'))}</b></button>` : ''}${nSt('next') ? `<button class="ex-st next" data-act="exGo" data-k="next">القادم ↓</button>` : ''}<span class="ex-st">متبقٍ <b>${U.arNum(rows.length - nSt('done') - nSt('live'))}</b></span></div>` : ''}
      ${rows.length ? `<div class="tbl-wrap"><table class="tbl edit"><thead><tr><th>التاريخ</th><th>اليوم</th><th>الفترة</th><th>المادة</th><th>يبدأ</th><th>مدة الامتحان</th><th>ينتهي</th><th title="المعلمون الذين يدرّسون هذه المادة لهذا الصف حسب صفحة الكادر">معلمو المادة</th><th title="عدد المراقبين في كل لجنة لهذا الامتحان فقط">المراقبون لكل لجنة</th><th>أيام التصحيح</th><th></th><th></th></tr></thead><tbody>
      ${rows.map(x => { const w = warn(x), sx = stOf(x); return `<tr class="ex-p${Number(x.period) || 1} ${w.length ? 'warn-row' : ''} ${sx ? 'ex-' + sx : ''}">
        <td>${exTile(x.date)}<input type="date" data-path="exams#${x.id}.date" data-label="تاريخ امتحان ${val(x.subject)}" value="${val(x.date)}"></td>
        <td>${U.isDate(x.date) ? U.dayName(x.date) : ''}</td>
        <td><select class="w-per" data-type="number" data-path="exams#${x.id}.period" data-label="فترة امتحان ${val(x.subject)}">${C.periods.concat(Number(x.period) > C.periods.length ? [{ id: x.period, name: C.periodName(x.period) }] : []).map(p => `<option value="${p.id}" ${Number(p.id) === Number(x.period) ? 'selected' : ''}>${U.esc(p.name)}</option>`).join('')}</select></td>
        <td><input class="w-subj" data-path="exams#${x.id}.subject" data-label="مادة امتحان" value="${val(x.subject)}">${sx ? `<span class="ex-st ${sx}">${ExamStatus.LABEL[sx]}</span>` : ''}</td>
        <td><input type="time" class="w-time" data-x-start="${x.id}" value="${val(x.start)}"></td>
        <td>${durSelect(x)}</td>
        <td class="dur-cell" dir="ltr">${x.start && x.end ? U.esc(x.end) : '<span class="muted">—</span>'}</td>
        <td>${(t => t.length ? `<span class="tag" title="${val(t.map(p => p.name).join('، '))}">${t.length} ${t.length === 1 ? 'معلم' : t.length === 2 ? 'معلمان' : 'معلمين'}</span>`
          : '<span class="badge warn" title="لم يُكتب هذا الاسم للمادة عند أي معلم في صفحة الكادر، أو الصف غير مكتوب عنده">لا يوجد</span>')(C.teachersOf(x.subject, x.grade))}</td>
        <td><select class="w-obs ${Number(x.observers) ? 'obs-ex' : ''}" data-type="number" data-path="exams#${x.id}.observers" data-label="عدد مراقبي امتحان ${val(x.subject)}">
          <option value="" ${!Number(x.observers) ? 'selected' : ''}>حسب اللجنة</option>
          ${[1, 2, 3].map(n => `<option value="${n}" ${Number(x.observers) === n ? 'selected' : ''}>${n === 1 ? 'مراقب واحد' : n === 2 ? 'مراقبان' : '٣ مراقبين'}</option>`).join('')}</select></td>
        <td class="corr-cell"><input type="number" min="0" max="30" class="w-num" data-type="number" data-path="exams#${x.id}.correctionDays" data-label="أيام تصحيح ${val(x.subject)}" value="${val(x.correctionDays)}">
          <select class="w-corr ${Number(x.corrNext) ? 'nx' : ''}" data-type="number" data-path="exams#${x.id}.corrNext" data-label="بداية تصحيح ${val(x.subject)}" title="هل يُحسب يوم الامتحان من أيام التصحيح؟">
            <option value="0" ${Number(x.corrNext) ? '' : 'selected'}>تشمل يوم الامتحان</option><option value="1" ${Number(x.corrNext) ? 'selected' : ''}>تبدأ بعد الامتحان</option></select></td>
        <td>${w.map(m => `<span class="badge warn">${m}</span>`).join(' ')}
          ${(same => same.length > 1 ? `<div class="split-line">${C.committeesOfExam(x).length ? `<span class="tag split">لجان ${C.committeesOfExam(x).map(c => U.arNum(c.num)).join('، ')}</span>` : ''}
            <button class="btn sm ${w.includes('مكرر في نفس الفترة') ? 'primary' : ''}" data-act="split" data-d="${x.date}" data-p="${x.period}">⇄ ${C.committeesOfExam(x).length ? 'تعديل التوزيع على اللجان' : 'توزيع على لجان مختلفة'}</button></div>` : '')(rows.filter(y => y.date === x.date && y.period === x.period))}</td>
        <td><button class="icon-btn danger" data-act="del" data-id="${x.id}">🗑</button></td></tr>`; }).join('')}
      </tbody></table></div>` : emptyState('لا توجد امتحانات لهذا الصف بعد.')}
      <button class="btn primary" data-act="add">+ إضافة امتحان للصف ${U.esc(g)}</button>
      ${HELP_SUBJECTS}`
    : emptyState('أضف صفاً (أو عرّف اللجان أولاً لتظهر صفوفها هنا).', '<button class="btn primary" data-act="newGrade">+ صف جديد</button>')}
  </div>`;
  // الانتقال إلى الامتحان الحالي/القادم: تلقائياً عند فتح الصفحة على الهاتف، وبالضغط على شارات الملخص
  const exGo = (k, smooth) => {
    const r = el.querySelector(k ? `tbody tr.ex-${k}` : 'tbody tr.ex-live, tbody tr.ex-today, tbody tr.ex-next');
    if (!r) return;
    r.scrollIntoView({ behavior: smooth ? 'smooth' : 'auto', block: 'center' });
    r.classList.remove('ex-flash'); void r.offsetWidth; r.classList.add('ex-flash');
  };
  if (!App.params._exGo && el.querySelector('tbody tr.ex-done') && matchMedia('(max-width: 760px)').matches) { App.params._exGo = 1; requestAnimationFrame(() => exGo('', false)); }
  bindPaths(el);
  const addExam = async grade => {
    const last = st.exams.filter(x => C.sameGrade(x.grade, grade)).map(x => x.date).sort().pop();
    let next = last ? U.addDays(last, 1) : (s.startDate || U.today());
    while (U.isWeekend(next)) next = U.addDays(next, 1);
    const r = await UI.form('إضافة امتحان — ' + grade, [
      { name: 'date', label: 'التاريخ', type: 'date', value: next, required: true },
      { name: 'period', label: 'الفترة', type: 'select', value: 1, options: C.periods.map(p => ({ value: p.id, label: p.name })) },
      { name: 'subject', label: 'المادة', required: true },
      { name: 'dur', label: 'مدة الامتحان', type: 'select', value: 120, options: DURS.map(m => ({ value: m, label: U.durationText(m) })) },
      { name: 'start', label: 'يبدأ الساعة', type: 'time', value: defaultStart(1), required: true, hint: 'الافتراضي 08:00 — غيّره فقط إذا بدأ الامتحان في وقت آخر' },
      { name: 'cd', label: 'عدد أيام التصحيح (يبدأ من يوم الامتحان ويُحتسب ضمنها)', type: 'number', value: 2 },
    ]);
    if (!r) return;
    r.end = U.addMinutes(r.start, Number(r.dur));
    if (U.isWeekend(r.date) && !(await UI.confirm('التاريخ يوافق يوم إجازة (الجمعة/السبت). متابعة؟'))) return;
    App.mutate(`إضافة امتحان ${r.subject} للصف ${grade}`, st => {
      st.exams.push({ id: U.uid(), grade, date: r.date, period: Number(r.period), subject: r.subject, start: r.start, end: r.end, correctionDays: Number(r.cd) || 0, correctionEndedOn: null });
    });
  };
  onAct(el, {
    exGo: d => exGo(d.k, true),
    tab: d => { App.params.grade = d.g; App.render(); },
    mkComm: () => createCommittees(g),
    split: d => splitExams(g, d.d, Number(d.p)),
    copyAi: async () => {
      const ps = C.periods.map(p => `${p.id} = ${p.name}`).join('، ');
      const text = `أنشئ لي ملف Excel (‎.xlsx) من جدول الامتحانات المرفق، بورقة واحدة، الصف الأول فيه عناوين الأعمدة، ثم صف لكل امتحان (لكل صف دراسي ومادة)، بهذه الأعمدة السبعة وبهذا الترتيب تماماً:
1) الصف: اسم الصف الدراسي كما في الجدول (مثل: العاشر، الحادي عشر، الثاني عشر).
2) التاريخ: بصيغة YYYY-MM-DD (مثل 2026-12-07)${st.settings.startDate ? `، والفترة الامتحانية من ${st.settings.startDate} إلى ${st.settings.endDate}` : ''}.
3) الفترة: رقم فقط (${ps}).
4) المادة: اسم المادة كما في الجدول (مثل: الرياضيات، اللغة العربية).
5) أيام التصحيح: رقم (إن لم يُذكر فاكتب 2).
6) يبدأ: وقت بداية الامتحان بصيغة 24 ساعة HH:MM (مثل 08:00). إن لم يُذكر فاكتب 08:00.
7) المدة بالساعات: رقم فقط (مثل 1.5 أو 2 أو 2.5 أو 3). إن ذُكر وقت النهاية فاحسب المدة منه.
قواعد: لا تدمج الخلايا، ولا تضف أعمدة أخرى أو ملاحظات أو صفوفاً فارغة، وإذا كان امتحان المادة نفسها لعدة صفوف فاكتب صفاً مستقلاً لكل صف دراسي. أعطني الملف للتنزيل.`;
      try { await navigator.clipboard.writeText(text); UI.toast('نُسخت التعليمات. الصقها في المساعد الذكي مع صورة الجدول.', 'ok'); }
      catch (e) { UI.modal({ title: 'انسخ التعليمات', body: `<textarea class="ai-copy" rows="14" readonly>${U.esc(text)}</textarea>` }); }
    },
    add: () => addExam(g),
    newGrade: async () => {
      const r = await UI.form('صف جديد', [{ name: 'g', label: 'اسم الصف', required: true, placeholder: 'مثل: الثاني عشر' }]);
      if (!r) return;
      App.params.grade = r.g;
      addExam(r.g);
    },
    del: async d => {
      const x = st.exams.find(e => e.id === d.id);
      if (!(await UI.confirm(`حذف امتحان ${x.subject} (${x.grade})؟`, 'حذف امتحان', 'حذف', true))) return;
      App.mutate(`حذف امتحان ${x.subject} للصف ${x.grade}`, st => { st.exams = st.exams.filter(e => e.id !== d.id); });
    },
  });
  /** من Excel: البداية (افتراضي 08:00) والمدة بالساعات (2 أو 2.5) أو وقت نهاية */
  const xlTimes = (a, b) => {
    const start = U.excelTime(a) || DEFAULT_START;
    if (b == null || b === '') return {};
    const t = String(b).replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace('،', '.').trim();
    if (/[:]/.test(t) || (typeof b === 'number' && b < 1)) return { start, end: U.excelTime(b) };
    const h = parseFloat(t);
    return h > 0 && h <= 6 ? { start, end: U.addMinutes(start, Math.round(h * 60)) } : {};
  };
  U.$$('[data-x-dur]', el).forEach(sel => sel.addEventListener('change', () => {
    const id = sel.dataset.xDur, m = Number(sel.value);
    if (!m) return;
    const x = st.exams.find(e => e.id === id);
    App.mutate(`مدة امتحان ${x.subject} (${x.grade}): ${U.durationText(m)}`, st => {
      const e = st.exams.find(y => y.id === id);
      if (!e.start) e.start = defaultStart(e.period);
      e.end = U.addMinutes(e.start, m);
    });
  }));
  U.$$('[data-x-start]', el).forEach(inp => inp.addEventListener('change', () => {
    const id = inp.dataset.xStart, v = inp.value;
    if (!v) return;
    const x = st.exams.find(e => e.id === id);
    const m = U.minutesBetween(x.start, x.end) || 120;
    App.mutate(`بداية امتحان ${x.subject} (${x.grade}): ${v}`, st => {
      const e = st.exams.find(y => y.id === id);
      e.start = v; e.end = U.addMinutes(v, m);
    });
  }));
  U.$('#xl-in', el).onchange = e => Excel.importRows(e.target.files[0], rows => {
    const items = rows.map(r => ({ grade: String(r[0] || '').trim(), date: U.excelDate(r[1]), period: /2|ثاني/.test(String(r[2])) ? 2 : 1, subject: String(r[3] || '').trim(), correctionDays: Number(r[4]) || 0, ...xlTimes(r[5], r[6]) }))
      .filter(x => x.grade && x.date && x.subject);
    items.forEach(x => { if (!x.start) delete x.start; if (!x.end) delete x.end; }); // لا يمسح وقتاً مكتوباً سابقاً
    if (!items.length) return UI.alert('لم يُعثر على صفوف صالحة في الملف.');
    App.mutate(`استيراد ${items.length} امتحاناً من Excel`, st => {
      items.forEach(it => {
        const ex = st.exams.find(x => U.norm(x.grade) === U.norm(it.grade) && x.date === it.date && x.period === it.period);
        if (ex) Object.assign(ex, it); else st.exams.push(Object.assign({ id: U.uid(), correctionEndedOn: null }, it));
      });
    });
  });
};

/* ======================= حاسبة كفاية الكادر والأنصبة ======================= */
Views.planning = el => {
  const P = Engine.plan(App.state);
  const rows = P.people.slice().sort((a, b) => b.expected - a.expected || b.avail - a.avail || a.p.name.localeCompare(b.p.name, 'ar'));
  const inf = P.capacity === Infinity, ok = inf || P.capacity >= P.seats;
  const diff = inf ? 0 : P.capacity - P.seats;
  const tight = ok && !inf && P.seats && diff / P.seats < 0.1;
  const tone = !ok ? 'bad' : tight ? 'warn' : 'ok';
  const pct = inf || !P.capacity ? 100 : Math.min(100, Math.round(P.seats / P.capacity * 100));
  const maxExp = Math.max(1, ...rows.map(x => x.expected));
  const active = rows.filter(x => x.avail && !x.p.exemptAll);
  const avg = active.length ? active.reduce((t, x) => t + x.expected, 0) / active.length : 0;
  const n = v => v;
  const verdict = !ok ? { i: '⚠️', t: 'الكادر لا يكفي', d: `ينقص نحو ${n(-diff)} مراقبة — قلّل الإعفاءات، أو ارفع الحد الأقصى للنصاب، أو اجعل بعض اللجان بمراقب واحد.` }
    : tight ? { i: '🟠', t: 'الكادر يكفي بالكاد', d: `الفائض ${n(diff)} مراقبة فقط — أي غياب أو إعفاء جديد قد يُحدث نقصاً.` }
    : { i: '✅', t: 'الكادر يكفي', d: inf ? 'لا يوجد حد أقصى للنصاب، فالطاقة مفتوحة.' : `فائض ${n(diff)} مراقبة عن المطلوب — التوزيع سيغطي كل اللجان.` };
  el.innerHTML = `
  <div class="pl-hero ${tone}">
    <div class="pl-verdict"><span class="pl-vi">${verdict.i}</span><div><h2>${verdict.t}</h2><p>${verdict.d}</p></div></div>
    <div class="pl-meter" role="img" aria-label="المطلوب ${P.seats} من الطاقة ${inf ? 'غير محدودة' : P.capacity}">
      <div class="pl-bar"><i style="width:${pct}%"></i></div>
      <div class="pl-scale"><span>👁 المطلوب <b>${n(P.seats)}</b></span><span>💪 الطاقة <b>${inf ? '∞' : n(P.capacity)}</b></span></div>
    </div>
  </div>
  ${P.uncovered ? `<div class="alert bad">تقدير: قد يبقى نحو ${P.uncovered} مراقبة دون تغطية بسبب الحدود القصوى والإعفاءات. ستظهر كلجان ناقصة.</div>` : ''}
  <div class="pl-kpis">
    <div class="pl-k c1"><span class="pl-ki">📅</span><b>${n(P.days)}</b><small>أيام امتحانات</small></div>
    <div class="pl-k c2"><span class="pl-ki">🕐</span><b>${n(P.slots)}</b><small>فترات امتحان</small></div>
    <div class="pl-k c3"><span class="pl-ki">👁</span><b>${n(P.seats)}</b><small>مراقبات مطلوبة</small></div>
    <div class="pl-k ${ok ? 'c4' : 'c5'}"><span class="pl-ki">💪</span><b>${inf ? '∞' : n(P.capacity)}</b><small>الطاقة القصوى المتاحة</small></div>
  </div>
  <details class="help-box"><summary>❓ كيف أقرأ هذه الصفحة؟</summary><div class="help-body">
    <p><b>👁 المراقبات المطلوبة</b> = مجموع خانات المراقبين في كل اللجان وكل الفترات (حسب عدد المراقبين لكل لجنة أو امتحان).</p>
    <p><b>💪 الطاقة القصوى</b> = أكبر عدد مراقبات يستطيع الكادر تغطيته بعد خصم الإعفاءات وأيام التصحيح والحد الأقصى للنصاب.</p>
    <p>إذا كانت الطاقة أكبر من المطلوب فالكادر يكفي ✅، وإن كانت أقل يظهر التنبيه بالأحمر ⚠️. هذه الصفحة للعرض فقط ولا تغيّر التوزيع.</p></div></details>
  <div class="card">
    <div class="pl-head"><h3>👥 النصاب المتوقع لكل فرد</h3><span class="tag">المتوسط ${avg.toFixed(1)} مراقبة</span></div>
    <p class="muted small">مرتّبون من الأكثر نصاباً. الأيام المتاحة = أيام الامتحانات بعد خصم الإعفاءات وأيام التصحيح، والنصاب يتناسب معها.</p>
    <div class="pl-legend"><span><i class="d lv-mid"></i>قريب من المتوسط</span><span><i class="d lv-hi"></i>أعلى من المتوسط</span><span><i class="d lv-lo"></i>أقل من المتوسط</span><span><i class="d lv-off"></i>معفى / غير متاح</span></div>
    <div class="pl-list">
    ${rows.map(x => {
      const off = x.p.exemptAll || !x.avail;
      const hasMax = x.p.maxLoad != null && x.p.maxLoad !== '';
      const atMax = hasMax && x.expected >= Number(x.p.maxLoad) - 0.05;
      const lvl = off ? 'off' : x.expected > avg * 1.3 ? 'hi' : x.expected < avg * 0.7 ? 'lo' : 'mid';
      const ch = (x.p.name || '؟').replace(/^(أ\.|الأستاذ[ة]?)\s*/, '').trim().charAt(0) || '؟';
      return `<div class="pl-p ${lvl} ${x.p.role === 'admin' ? 'adm' : ''}">
        <span class="pl-av">${U.esc(ch)}</span>
        <div class="pl-main"><div class="pl-nm"><b>${U.esc(x.p.name)}</b><small>${x.p.role === 'admin' ? 'إداري' : 'معلم'}</small></div>
          ${off ? `<div class="pl-off">${x.p.exemptAll ? '🚫 معفى كلياً' : '⛔ لا أيام متاحة'}</div>` : `
          <div class="pl-chips"><span class="ch av">📅 ${n(x.avail)} ${x.avail === 1 ? 'يوم' : 'أيام'}</span>${x.corr ? `<span class="ch co">✍️ تصحيح ${n(x.corr)}</span>` : ''}${hasMax ? `<span class="ch mx ${atMax ? 'full' : ''}">⚖️ حد ${n(x.p.maxLoad)}${atMax ? ' (مكتمل)' : ''}</span>` : ''}</div>
          <div class="pl-lb"><i style="width:${Math.round(x.expected / maxExp * 100)}%"></i></div>`}</div>
        <div class="pl-exp"><b>${off ? '—' : x.expected.toFixed(1)}</b><small>مراقبة</small></div></div>`;
    }).join('')}
    </div>
  </div>`;
};


/** حالة الامتحان بحسب الوقت الحالي: done انتهى، live جارٍ الآن، today اليوم ولم يبدأ، next اليوم القادم */
const ExamStatus = {
  LABEL: { done: '✓ انتهى', live: '● جارٍ الآن', today: 'اليوم', next: 'القادم' },
  nowHM() { const n = new Date(); return U.pad(n.getHours()) + ':' + U.pad(n.getMinutes()); },
  of(rows) {
    const today = U.today(), hm = ExamStatus.nowHM();
    const nextDate = rows.map(x => x.date).filter(d => U.isDate(d) && d > today).sort()[0];
    return x => {
      if (!U.isDate(x.date)) return '';
      if (x.date < today) return 'done';
      if (x.date === today) {
        if (x.end && hm >= x.end) return 'done';
        if (x.start && hm >= x.start) return 'live';
        return 'today';
      }
      return x.date === nextDate ? 'next' : '';
    };
  },
  sig() { const st = App.state; if (!st) return ''; const f = ExamStatus.of(st.exams); return st.exams.map(f).join(','); },
};
// تحديث تلوين جدول الامتحانات تلقائياً كل دقيقة عند تغيّر الحالة (دون مقاطعة الكتابة)
(() => {
  let last = '';
  setInterval(() => {
    if (App.view !== 'exams' || !App.state) { last = ''; return; }
    const s = ExamStatus.sig();
    if (!last) { last = s; return; }
    const a = document.activeElement;
    if (s !== last && !(a && /^(INPUT|SELECT|TEXTAREA)$/.test(a.tagName)) && !document.querySelector('.modal-back, .modal')) { last = s; App.render(); }
  }, 60000);
})();
