/* نموذج البيانات والقواعد المشتقة */
'use strict';

const Model = {
  SCHEMA: 1,

  defaults() {
    return {
      schemaVersion: Model.SCHEMA,
      settings: {
        startDate: '', endDate: '',
        periodsCount: 2,
        periods: [
          { id: 1, name: 'الفترة الأولى' },
          { id: 2, name: 'الفترة الثانية' },
        ],
        defaultObservers: 2,
        reservesPerSlot: 2,
      },
      header: {
        logo: '',
        right: 'سلطنة عُمان\nوزارة التربية والتعليم',
        left: '',
        title: 'كشف توزيع المراقبين على اللجان',
        signatures: ['رئيس الكنترول', 'مدير المدرسة'],
      },
      screens: {        // شاشات اللجان (PowerPoint)
        title: 'امتحان نهاية الفصل الدراسي الأول – الدور الأول',
        year: '',       // فارغ = يُحسب تلقائياً من تاريخ البداية
        font: 'Arial',
      },
      committees: [],   // {id, num, grade, hall, students, observers, seatFrom}
      staff: [],        // {id, name, role:'teacher'|'admin', subjects[], grades[], maxLoad, exemptAll}
      exemptions: [],   // {id, staffId, from, to, period:0|1|2}
      exams: [],        // {id, grade, date, period, subject, correctionDays, correctionEndedOn}
      assignments: [],  // {id, date, period, committeeId, role:'main'|'reserve', staffId, pinned, conflicts[], absent, activated, replacing}
      days: {},         // date -> {locked, lockedAt, lockedBy}
      slotOff: {},      // 'date|period' -> [committeeId] لجان محذوفة من امتحان تلك الفترة فقط
      progress: {},     // 'subject||grade' -> {correction, audit, record}  القيم: none|progress|done
      meta: {},
    };
  },

  /** صفوف المعلم لمادة معيّنة: المربوطة بها إن وُجد ربط، وإلا صفوفه كلها (فارغة = كل الصفوف) */
  gradesFor(p, subject) {
    const k = Object.keys(p.links || {}).find(x => U.matchKey(x) === U.matchKey(subject));
    return k ? p.links[k] : (p.grades || []);
  },
  /** أول يوم تصحيح: يوم الامتحان نفسه، أو اليوم التالي إن اختير «يبدأ بعد الامتحان» */
  corrStart(x) { return Number(x.corrNext) ? U.addDays(x.date, 1) : x.date; },
  /** هل يدرّس المعلم هذه المادة لهذا الصف؟ */
  teaches(p, subject, grade) {
    if (!p || !(p.subjects || []).some(x => U.matchKey(x) === U.matchKey(subject))) return false;
    const g = Model.gradesFor(p, subject);
    return !g.length || g.some(x => U.matchKey(x) === U.matchKey(grade));
  },
  normalize(st) {
    const d = Model.defaults();
    st = st && typeof st === 'object' ? st : {};
    const out = Object.assign(d, st);
    out.settings = Object.assign(Model.defaults().settings, st.settings || {});
    out.header = Object.assign(Model.defaults().header, st.header || {});
    out.screens = Object.assign(Model.defaults().screens, st.screens || {});
    out.rulesShow = typeof Rules !== 'undefined' ? Rules.normalize(st.rulesShow) : (st.rulesShow || {});
    out.controlShow = typeof Slideshow !== 'undefined' ? Slideshow.normalize(st.controlShow, st.rulesShow) : (st.controlShow || {});
    out.security = Object.assign({ pinHash: '', pinSalt: '' }, st.security || {});
    ['committees', 'staff', 'exemptions', 'exams', 'assignments'].forEach(k => { if (!Array.isArray(out[k])) out[k] = []; });
    ['days', 'progress', 'meta', 'slotOff', 'slotNeed'].forEach(k => { if (!out[k] || typeof out[k] !== 'object') out[k] = {}; });
    out.staff.forEach(p => {
      p.subjects = U.splitList(p.subjects); p.grades = U.splitList(p.grades);
      // ربط كل مادة بصفوفها (لمن يدرّس مواد مختلفة لصفوف مختلفة)؛ مادة بلا ربط = صفوف المعلم كلها
      const L = {};
      if (p.links && typeof p.links === 'object') Object.keys(p.links).forEach(k => {
        const g = U.splitList(p.links[k]);
        if (g.length && p.subjects.some(x => U.matchKey(x) === U.matchKey(k))) L[k] = g;
      });
      p.links = L;
    });
    out.assignments.forEach(a => { a.period = Number(a.period); if (!a.conflicts) a.conflicts = []; });
    // ترحيل: الوقت كان عاماً لكل فترة في الإعدادات، وصار لكل امتحان على حدة
    const oldTimes = {};
    (out.settings.periods || []).forEach(p => { if (p.start || p.end) oldTimes[Number(p.id)] = { start: p.start || '', end: p.end || '' }; delete p.start; delete p.end; });
    out.exams.forEach(x => {
      x.period = Number(x.period) || 1; x.correctionDays = Number(x.correctionDays) || 0; x.corrNext = Number(x.corrNext) ? 1 : 0;
      const o = oldTimes[x.period];
      if (o && !x.start && !x.end && !x.duration) { x.start = o.start; x.end = o.end; }
    });
    return out;
  },

  /** سياق مشتق (فهارس) يُعاد بناؤه بعد كل تعديل */
  ctx(st) {
    const s = st.settings;
    const C = {};
    C.periods = s.periods.slice(0, Number(s.periodsCount) === 1 ? 1 : 2);
    C.periodName = p => (s.periods.find(x => Number(x.id) === Number(p)) || { name: 'الفترة ' + p }).name;
    C.workDays = U.workDays(s.startDate, s.endDate);

    C.staffById = {}; st.staff.forEach(p => { C.staffById[p.id] = p; });
    C.committeeById = {}; st.committees.forEach(c => { C.committeeById[c.id] = c; });
    C.committeesSorted = st.committees.slice().sort((a, b) => a.num - b.num);
    C.grades = Array.from(new Map(st.committees.map(c => c.grade).concat(st.exams.map(x => x.grade)).filter(Boolean)
      .map(g => [U.matchKey(g), g])).values());
    C.sameGrade = (a, b) => U.matchKey(a) === U.matchKey(b);

    C.examKey = {};
    C.examsAt = {};   // كل امتحانات الصف في الفترة (قد تكون أكثر من مادة لاختلاف اختيارات الطلبة)
    const slotMap = {};
    st.exams.forEach(x => {
      if (!U.isDate(x.date)) return;
      const k = U.matchKey(x.grade) + '|' + x.date + '|' + x.period;
      if (!C.examKey[k]) C.examKey[k] = x;
      (C.examsAt[k] = C.examsAt[k] || []).push(x);
      slotMap[x.date + '|' + x.period] = { date: x.date, period: Number(x.period), key: x.date + '|' + x.period };
    });
    C.slots = Object.values(slotMap).sort((a, b) => a.date === b.date ? a.period - b.period : (a.date < b.date ? -1 : 1));
    C.examDates = Array.from(new Set(C.slots.map(x => x.date)));
    C.slotsOn = d => C.slots.filter(x => x.date === d);
    C.examFor = (grade, date, period) => C.examKey[U.matchKey(grade) + '|' + date + '|' + period];
    /** امتحان لجنة بعينها: إن كان للصف أكثر من مادة في الفترة فلكل مادة لجانها (x.committees) */
    /** هل اللجنة مستبعدة من فترة بعينها؟ (حُذفت من ذلك الامتحان، أو أُضيفت لامتحان آخر فقط) */
    C.slotKey = (date, period) => date + '|' + Number(period);
    C.isOff = (c, date, period) => {
      const k = C.slotKey(date, period);
      if (((st.slotOff || {})[k] || []).includes(c.id)) return true;
      return Array.isArray(c.only) && c.only.length > 0 && !c.only.includes(k);
    };
    C.examOf = (c, date, period) => (C.isOff(c, date, period) ? undefined : C.rawExamOf(c, date, period));
    /** اللجان المحذوفة من فترة (لها امتحان لكنها مستبعدة) */
    C.offCommittees = (date, period) => C.committeesSorted.filter(c => C.rawExamOf(c, date, period) && ((st.slotOff || {})[C.slotKey(date, period)] || []).includes(c.id));
    C.rawExamOf = (c, date, period) => {
      const list = C.examsAt[U.matchKey(c.grade) + '|' + date + '|' + period];
      if (!list) return undefined;
      if (list.length === 1) return list[0];
      return list.find(x => Array.isArray(x.committees) && x.committees.includes(c.id))
        || list.find(x => !(x.committees && x.committees.length));
    };
    /** لجان امتحان معيّن */
    C.committeesOfExam = x => C.committeesSorted.filter(c => C.sameGrade(c.grade, x.grade) && C.examOf(c, x.date, x.period) === x);
    C.activeCommittees = (date, period) => C.committeesSorted.filter(c => C.examOf(c, date, period));
    /** عدد المراقبين المطلوب: استثناء الامتحان ← ثم إعداد اللجنة ← ثم الافتراضي */
    C.baseRequired = c => Number(c.observers) || Number(s.defaultObservers) || 1;
    C.required = (c, date, period) => {
      // استثناء للجنة في امتحان واحد (من نافذة «معالجة لجنة ناقصة»)
      if (date && st.slotNeed) { const k = Number(st.slotNeed[date + '|' + Number(period) + '|' + c.id]); if (k) return k; }
      if (date) { const x = C.examOf(c, date, period); if (x && Number(x.observers)) return Number(x.observers); }
      return C.baseRequired(c);
    };
    /** أكبر عدد خانات تحتاجه اللجنة في أي فترة (لأعمدة الجدول اليدوي) */
    C.maxRequired = c => Math.max(C.baseRequired(c), ...st.exams.filter(x => Number(x.observers) && C.sameGrade(x.grade, c.grade)).map(x => Number(x.observers)));

    // أيام التصحيح لكل معلم (تُدمج الفترات المتداخلة تلقائياً لأنها مجموعة)
    C.correction = {};
    st.staff.forEach(p => {
      const m = {};
      if (p.role === 'teacher') {
        st.exams.forEach(x => {
          if (!U.isDate(x.date) || !Model.teaches(p, x.subject, x.grade)) return;
          let d = Model.corrStart(x), left = Number(x.correctionDays) || 0, guard = 0;
          while (left > 0 && guard++ < 200) {
            if (!U.isWeekend(d)) {
              if (x.correctionEndedOn && d > x.correctionEndedOn) break;
              (m[d] = m[d] || []).push(x.subject + ' — ' + x.grade);
              left--;
            }
            d = U.addDays(d, 1);
          }
        });
      }
      C.correction[p.id] = m;
    });

    C.exByStaff = {};
    st.exemptions.forEach(e => { (C.exByStaff[e.staffId] = C.exByStaff[e.staffId] || []).push(e); });
    C.partialExempt = (pid, date, period) => (C.exByStaff[pid] || []).some(e =>
      date >= e.from && date <= (e.to || e.from) && (!Number(e.period) || Number(e.period) === Number(period)));
    C.available = (pid, date, period) => {
      const p = C.staffById[pid];
      if (!p || p.exemptAll) return false;
      if (C.partialExempt(pid, date, period)) return false;
      if (C.correction[pid][date]) return false;
      return true;
    };
    // عدد الأيام المتاحة لكل فرد (بعد خصم الإعفاءات وأيام التصحيح)
    C.availDays = {};
    st.staff.forEach(p => {
      C.availDays[p.id] = C.examDates.filter(d => C.slotsOn(d).some(sl => C.available(p.id, d, sl.period))).length;
    });
    C.teachesSubject = (p, subject) => p && p.role === 'teacher' && p.subjects.some(x => U.matchKey(x) === U.matchKey(subject));
    /** معلمو مادة في صف (للتصحيح): الصفوف الفارغة = كل الصفوف */
    C.teachersOf = (subject, grade) => st.staff.filter(p => p.role === 'teacher' && Model.teaches(p, subject, grade));
    return C;
  },

  /** أرقام الجلوس لكل لجنة: متتالية داخل كل صف حسب ترتيب اللجان وعدد الطلاب، مع إمكانية تحديد البداية يدوياً */
  seatRanges(st) {
    const out = {}, next = {};
    st.committees.slice().sort((a, b) => a.num - b.num).forEach(c => {
      const g = U.matchKey(c.grade);
      const n = Number(c.students) || 0;
      const from = Number(c.seatFrom) > 0 ? Number(c.seatFrom) : (next[g] || 1);
      out[c.id] = { from, to: n ? from + n - 1 : 0, auto: !(Number(c.seatFrom) > 0) };
      next[g] = from + n;
    });
    return out;
  },

  /** زمن الامتحان بالكلمات، محسوب من وقت بدايته ونهايته (لكل امتحان وقته الخاص) */
  examDuration(st, x) {
    const t = U.durationText(U.minutesBetween(x.start, x.end));
    return t || (x.duration ? String(x.duration).trim() : '');
  },

  /** فحص القواعد الصارمة لوضع فرد في خانة. يعيد قائمة الأسباب (فارغة = لا تعارض) */
  violations(st, C, o) {
    const r = [];
    const p = C.staffById[o.staffId];
    if (!p) return ['فرد غير معروف'];
    const ignore = new Set(o.ignoreIds || []);
    if (p.exemptAll) r.push('معفى إعفاءً كلياً طوال الفترة');
    if (C.partialExempt(p.id, o.date, o.period)) r.push('لديه إعفاء في هذا اليوم/الفترة');
    const corr = C.correction[p.id][o.date];
    if (corr) r.push('في أيام تصحيح: ' + corr.join('، '));
    if (o.role === 'main' && o.committeeId) {
      const c = C.committeeById[o.committeeId];
      const ex = c && C.examOf(c, o.date, o.period);
      if (!ex) r.push('اللجنة غير نشطة في هذه الفترة');
      else if (C.teachesSubject(p, ex.subject)) r.push('المعلم يدرّس هذه المادة (' + ex.subject + ')');
    }
    const others = st.assignments.filter(a => !ignore.has(a.id) && a.staffId === p.id);
    const sameDay = others.filter(a => a.date === o.date);
    if (sameDay.some(a => a.period === Number(o.period))) r.push('مكلّف بالفعل في نفس الفترة');
    else if (sameDay.length) r.push('مكلّف بفترة أخرى في نفس اليوم');
    if (o.role === 'main' && o.committeeId) {
      const near = [U.addDays(o.date, -1), U.addDays(o.date, 1)];
      if (others.some(a => a.role === 'main' && a.committeeId === o.committeeId && near.includes(a.date)))
        r.push('مكلّف بنفس اللجنة في يوم متتالٍ');
      if (p.maxLoad != null && p.maxLoad !== '') {
        const load = others.filter(a => (a.role === 'main' && !a.absent) || (a.role === 'reserve' && a.activated)).length;
        if (load >= Number(p.maxLoad)) r.push('تجاوز الحد الأقصى للنصاب (' + p.maxLoad + ')');
      }
    }
    return r;
  },

  /** أرصدة كل فرد */
  credits(st, C) {
    const out = {};
    st.staff.forEach(p => {
      out[p.id] = { main: 0, planned: 0, reserve: 0, activated: 0, absent: 0, corr: Object.keys(C.correction[p.id] || {}).length };
    });
    st.assignments.forEach(a => {
      const c = out[a.staffId];
      if (!c) return;
      if (a.role === 'main') { c.planned++; if (a.absent) c.absent++; else c.main++; }
      else if (a.absent) c.absent++;   // غياب الاحتياط
      else { c.reserve++; if (a.activated) { c.activated++; c.main++; } }
    });
    return out;
  },

  mains(st, date, period, cid) {
    return st.assignments.filter(a => a.role === 'main' && a.date === date && a.period === Number(period) && a.committeeId === cid);
  },
  reserves(st, date, period) {
    return st.assignments.filter(a => a.role === 'reserve' && a.date === date && a.period === Number(period));
  },

  /** اللجان الناقصة (لا تُحسب الأيام المقفلة) */
  shortages(st, C, opts) {
    const out = [];
    C.slots.forEach(sl => {
      if (opts && opts.date && sl.date !== opts.date) return;
      C.activeCommittees(sl.date, sl.period).forEach(c => {
        const have = Model.mains(st, sl.date, sl.period, c.id).length;
        const need = C.required(c, sl.date, sl.period);
        if (have < need) out.push({ date: sl.date, period: sl.period, committee: c, have, need });
      });
    });
    return out;
  },

  /** عناصر متابعة الإنجاز: (المادة + الصف) */
  progressItems(st) {
    const map = {};
    st.exams.forEach(x => {
      if (!x.subject || !x.grade) return;
      const key = U.norm(x.subject) + '||' + U.norm(x.grade);
      if (!map[key]) map[key] = { key, subject: x.subject, grade: x.grade, date: x.date, exams: [] };
      map[key].exams.push(x);
      if (x.date < map[key].date) map[key].date = x.date;
    });
    return Object.values(map).map(it => {
      it.stages = Model.stageChain(Object.assign({ correction: 'none', audit: 'none', record: 'none' }, st.progress[it.key] || {}));
      return it;
    }).sort((a, b) => (a.date + a.grade).localeCompare(b.date + b.grade));
  },

  /** تسلسل المراحل البديهي: تصحيح ← تدقيق ← رصد. بدء مرحلة أو إنهاؤها يعني أن كل ما قبلها منتهٍ.
   *  ks: المرحلة التي غُيّرت (اختياري) فتُعاد المراحل بعدها إلى «لم يبدأ» إن لم تعد منتهية. */
  stageChain(s, ks) {
    const K = ['correction', 'audit', 'record'], o = Object.assign({}, s);
    if (ks) { const i = K.indexOf(ks); if (o[ks] !== 'done') K.slice(i + 1).forEach(k => { o[k] = 'none'; }); }
    for (let i = K.length - 1; i > 0; i--) if (o[K[i]] && o[K[i]] !== 'none') K.slice(0, i).forEach(k => { o[k] = 'done'; });
    return o;
  },

  /** يضبط إعفاء فرد في يوم/فترة. days = أيام الجدول المعروضة، periods = أرقام الفترات.
   *  يعيد بناء سجلات الفرد داخل هذه الأيام بأقل عدد ممكن (يوم كامل = فترة 0، والأيام المتتالية تُدمج). */
  setExempt(st, staffId, days, periods, date, period, on) {
    const covers = (e, d, p) => d >= e.from && d <= (e.to || e.from) && (!Number(e.period) || Number(e.period) === Number(p));
    const mine = st.exemptions.filter(e => e.staffId === staffId);
    const set = new Set();
    days.forEach(d => periods.forEach(p => { if (mine.some(e => covers(e, d, p))) set.add(d + '|' + p); }));
    (period ? [period] : periods).forEach(p => { if (on) set.add(date + '|' + p); else set.delete(date + '|' + p); });
    // سجلات الفرد التي لا تمس أيام الجدول تبقى كما هي
    const keep = mine.filter(e => !days.some(d => d >= e.from && d <= (e.to || e.from)));
    const recs = [];
    const val = d => { const ps = periods.filter(p => set.has(d + '|' + p)); return ps.length === periods.length ? [0] : ps; };
    const sorted = days.slice().sort();
    [0].concat(periods).forEach(pv => {
      let cur = null;
      sorted.forEach(d => {
        if (val(d).includes(pv)) { if (cur) cur.to = d; else { cur = { id: U.uid(), staffId, from: d, to: d, period: pv }; recs.push(cur); } }
        else cur = null;
      });
    });
    st.exemptions = st.exemptions.filter(e => e.staffId !== staffId).concat(keep, recs);
  },

  /** ملخص الإنجاز. النسبة = المواد المنتهية فقط (الجاري يظهر منفصلاً) */
  progressSummary(st) {
    const items = Model.progressItems(st);
    const n = items.length;
    const out = { items, n, cnt: {} };
    ['correction', 'audit', 'record'].forEach(k => {
      const c = { done: 0, progress: 0, none: 0 };
      items.forEach(it => { c[it.stages[k]] = (c[it.stages[k]] || 0) + 1; });
      out.cnt[k] = c;
      out[k] = U.pct(c.done, n);
    });
    out.complete = items.filter(it => it.stages.record === 'done' && it.stages.audit === 'done' && it.stages.correction === 'done').length;
    out.overall = U.pct(out.complete, n);
    return out;
  },
};

if (typeof module !== 'undefined') module.exports = { Model };
