/* شاشة التوزيع والمتابعة اليومية: توليد، إعادة توزيع، سحب وإفلات، حضور واحتياط، إقفال اليوم */
'use strict';

const Schedule = {
  date: null,
  selected: null, // {aid} أو {pid}

  isLocked(d) { const x = App.state.days[d]; return !!(x && x.locked); },

  render(el) {
    const st = App.state, C = App.ctx();
    const dates = C.examDates;
    if (!dates.length) {
      el.innerHTML = `<div class="card">${emptyState('لا توجد امتحانات بعد. أدخل جداول الامتحانات أولاً.', '<a class="btn primary" href="#exams">جداول الامتحانات</a>')}</div>`;
      return;
    }
    if (!Schedule.date || !dates.includes(Schedule.date)) Schedule.date = dates.find(d => d >= U.today()) || dates[0];
    const date = Schedule.date;
    const locked = Schedule.isLocked(date);
    const allShorts = Model.shortages(st, C).filter(s => !Schedule.isLocked(s.date));
    const credits = Model.credits(st, C);
    const sel = Schedule.selected;
    const selName = sel ? (C.staffById[sel.pid || (st.assignments.find(a => a.id === sel.aid) || {}).staffId] || {}).name : '';

    el.innerHTML = `
    <div class="card sticky-tools">
      <div class="toolbar">
        <button class="btn primary" data-act="generate">⚙ توليد الجدول</button>
        <button class="btn" data-act="redistribute">↻ إعادة توزيع الأيام المتبقية</button>
        <span class="spacer"></span>
        ${allShorts.length ? `<button class="btn danger-ghost" data-act="showShorts">لجان ناقصة <span class="badge bad">${allShorts.length}</span></button>` : '<span class="badge ok">لا لجان ناقصة</span>'}
      </div>
      <div class="day-tabs">${dates.map(d => {
        const sh = allShorts.some(s => s.date === d);
        return `<button class="day-tab ${d === date ? 'active' : ''} ${Schedule.isLocked(d) ? 'locked' : ''} ${d === U.today() ? 'today' : ''}" data-act="day" data-d="${d}">
          <span>${U.dayName(d)}</span><b>${U.dateShort(d)}</b>${Schedule.isLocked(d) ? '<i>🔒</i>' : sh ? '<i class="dot"></i>' : ''}</button>`;
      }).join('')}</div>
    </div>

    <div class="card">
      <div class="toolbar">
        <h3 class="m0">${U.dateLabel(date)} ${locked ? '<span class="badge">🔒 يوم مقفل — سجل نهائي</span>' : ''}</h3>
        <span class="spacer"></span>
        <button class="btn" data-act="printSig">🖨 استمارة توزيع لجان المراقبة</button>
        <button class="btn" data-act="printLoc">🖨 كشف مواقع المعلمين</button>
        ${locked ? '<button class="btn danger-ghost" data-act="unlockDay" title="خاص برئيس الكنترول: يتطلب رمزه">🔓 فتح قفل اليوم</button>' : '<button class="btn warn" data-act="lockDay">✔ اعتماد وإقفال اليوم</button>'}
      </div>
      ${sel ? `<div class="selbar">تم اختيار <b>${U.esc(selName)}</b> — اضغط على لجنة أو خانة الاحتياط أو مراقب آخر للتبديل. <button class="btn sm" data-act="unselect">إلغاء</button></div>` : ''}
      ${!locked ? '<p class="muted hint-line">اسحب المراقب وأفلته في لجنة أخرى أو فترة أخرى (أو اضغط عليه ثم على الوجهة). كل تعديل يدوي يُثبَّت 📌.</p>' : ''}
      ${C.slotsOn(date).map(sl => Schedule.slotHtml(sl, locked, credits)).join('')}
    </div>`;

    Schedule.bind(el);
  },

  /** حذف لجنة من امتحان فترة واحدة فقط، مع التصرف في مراقبيها */
  async committeeOff(cid, date, period) {
    const st = App.state, C = App.ctx(), c = C.committeeById[cid], k = C.slotKey(date, period);
    const ex = C.examOf(c, date, period) || {};
    const mains = Model.mains(st, date, period, cid);
    const where = `امتحان ${ex.subject || ''} — ${U.dateLabel(date)} (${C.periodName(period)})`;
    const added = Array.isArray(c.only) && c.only.length;
    let mode = 'drop';
    if (mains.length) {
      mode = await UI.choose('إخراج لجنة من امتحان', `حذف ${U.committeeName(c.num)} (${c.grade}) من ${where} فقط؟ ${added ? 'هذه لجنة مضافة لهذا الامتحان فستُحذف نهائياً.' : 'تبقى اللجنة في بقية الامتحانات كما هي.'} ماذا تريد بمراقبيها (${mains.length})؟`, [
        { id: 'reserve', label: 'نقلهم إلى الاحتياط', cls: 'primary' }, { id: 'drop', label: 'إزالة تكليفهم', cls: 'danger' }]);
      if (!mode) return;
    } else if (!(await UI.confirm(`حذف ${U.committeeName(c.num)} (${c.grade}) من ${where} فقط؟ ${added ? 'هذه لجنة مضافة لهذا الامتحان فستُحذف نهائياً.' : 'تبقى اللجنة في بقية الامتحانات، ويمكن إعادتها من زر «↺» أسفل اللجان.'}`, 'إخراج لجنة من امتحان', 'حذف من هذا الامتحان', true))) return;
    const ok = await App.mutate(`حذف ${U.committeeName(c.num)} من ${where}`, st => {
      const ids = new Set(mains.map(a => a.id));
      if (mode === 'reserve') st.assignments.forEach(a => { if (ids.has(a.id)) Object.assign(a, { role: 'reserve', committeeId: null, absent: false, activated: false, replacing: null, pinned: true, conflicts: [] }); });
      else st.assignments = st.assignments.filter(a => !ids.has(a.id));
      st.assignments.forEach(a => { if (a.replacing && ids.has(a.replacing)) { a.activated = false; a.replacing = null; } });
      if (added) {
        const cc = st.committees.find(x => x.id === cid);
        cc.only = cc.only.filter(x => x !== k);
        if (!cc.only.length) { st.committees = st.committees.filter(x => x.id !== cid); st.assignments = st.assignments.filter(a => a.committeeId !== cid); }
      } else st.slotOff[k] = Array.from(new Set((st.slotOff[k] || []).concat(cid)));
    });
    if (ok) UI.toast(`حُذفت ${U.committeeName(c.num)} من هذا الامتحان فقط${mode === 'reserve' && mains.length ? ' — ونُقل مراقبوها إلى الاحتياط' : ''}`, 'ok');
  },

  /** إضافة لجنة لامتحان فترة واحدة فقط (لا تظهر في بقية الامتحانات) */
  async committeeAdd(date, period) {
    const st = App.state, C = App.ctx(), k = C.slotKey(date, period);
    const grades = C.grades.filter(g => st.exams.some(x => x.date === date && Number(x.period) === period && C.sameGrade(x.grade, g)));
    if (!grades.length) return UI.alert('لا يوجد امتحان في هذه الفترة.');
    const num = (st.committees.length ? Math.max(...st.committees.map(c => Number(c.num) || 0)) : 0) + 1;
    const r = await UI.form(`إضافة لجنة لامتحان ${U.dateLabel(date)} (${C.periodName(period)})`, [
      { name: 'grade', label: 'الصف', type: 'select', options: grades.map(g => ({ value: g, label: g })), value: grades[0], required: true },
      { name: 'num', label: 'رقم اللجنة', type: 'number', value: num, required: true },
      { name: 'hall', label: 'القاعة/المقر' },
      { name: 'students', label: 'عدد الطلاب', type: 'number' },
      { name: 'observers', label: 'عدد المراقبين', type: 'select', value: '', options: [{ value: '', label: 'حسب الإعداد الافتراضي' }, { value: 1, label: 'مراقب واحد' }, { value: 2, label: 'مراقبان' }, { value: 3, label: '3 مراقبين' }] },
    ], 'إضافة');
    if (!r) return;
    if (st.committees.some(c => Number(c.num) === Number(r.num))) return UI.alert(`يوجد لجنة برقم ${r.num} — اختر رقماً آخر.`);
    const ok = await App.mutate(`إضافة ${U.committeeName(r.num)} لامتحان ${U.dateLabel(date)} (${C.periodName(period)}) فقط`, st => {
      st.committees.push({ id: U.uid(), num: Number(r.num), grade: r.grade, hall: r.hall, students: Number(r.students) || 0, observers: Number(r.observers) || null, only: [k] });
    });
    if (ok) UI.toast('أُضيفت اللجنة لهذا الامتحان فقط — وزّع لها مراقبين بالسحب أو بـ «إعادة توزيع الأيام المتبقية»', 'ok');
  },

  slotHtml(sl, locked, credits) {
    const st = App.state, C = App.ctx();
    const times = st.exams.filter(x => x.date === sl.date && Number(x.period) === sl.period && x.start && x.end);
    const per = times.length ? { start: times.map(x => x.start).sort()[0], end: times.map(x => x.end).sort().pop() } : {};
    const comms = C.activeCommittees(sl.date, sl.period);
    const reserves = Model.reserves(st, sl.date, sl.period);
    const takenToday = new Set(st.assignments.filter(a => a.date === sl.date).map(a => a.staffId));
    const pool = st.staff.filter(p => !takenToday.has(p.id)).map(p => ({ p, ok: C.available(p.id, sl.date, sl.period) }))
      .sort((a, b) => (b.ok - a.ok) || (credits[a.p.id].main - credits[b.p.id].main) || a.p.name.localeCompare(b.p.name, 'ar'));
    const zoneAttrs = (type, cid) => `data-zone="${type}" data-date="${sl.date}" data-period="${sl.period}" ${cid ? `data-cid="${cid}"` : ''}`;

    return `<section class="slot">
      <div class="slot-head"><h4>${U.esc(C.periodName(sl.period))}</h4>${per.start ? `<span class="muted" dir="ltr">${per.start} – ${per.end}</span>` : ''}
        <span class="muted">${comms.length} لجنة نشطة</span></div>
      <div class="com-grid">
      ${comms.map(c => {
        const ex = C.examOf(c, sl.date, sl.period);
        const mains = Model.mains(st, sl.date, sl.period, c.id);
        const need = C.required(c, sl.date, sl.period);
        const short = mains.length < need;
        const conflict = mains.some(a => a.conflicts && a.conflicts.length);
        return `<div class="com-card cm-g${Math.max(0, C.grades.findIndex(g => C.sameGrade(g, c.grade))) % 4} ${short ? 'short' : ''} ${conflict ? 'has-conflict' : ''}" ${zoneAttrs('main', c.id)}>
          <div class="com-head"><b>${U.committeeName(c.num)}</b>${c.hall ? `<span>${U.esc(c.hall)}</span>` : ''}
            ${c.only && c.only.length ? '<em class="com-only" title="لجنة مضافة لهذا الامتحان فقط">مضافة</em>' : ''}
            ${locked ? '' : `<button class="com-del" data-act="comOff" data-cid="${c.id}" data-date="${sl.date}" data-period="${sl.period}" title="حذف اللجنة من هذا الامتحان فقط">🗑</button>`}</div>
          <div class="com-sub">${U.esc(c.grade)} — ${U.esc(ex.subject)}${c.students ? ' · ' + c.students + ' طالباً' : ''}</div>
          <div class="chips">
            ${mains.map(a => Schedule.chipHtml(a, locked, reserves)).join('')}
            ${short ? Array.from({ length: need - mains.length }, () => '<span class="seat-empty">خانة شاغرة</span>').join('') : ''}
          </div>
          ${short ? `<div class="short-tag">ناقصة ${mains.length}/${need}</div>` : ''}
        </div>`;
      }).join('')}
      </div>
      ${locked ? '' : (() => { const off = C.offCommittees(sl.date, sl.period); return `<div class="com-tools">
        ${off.length ? `<div class="com-off"><span>🗑 محذوفة من هذا الامتحان:</span>${off.map(c => `<button class="btn sm" data-act="comOn" data-cid="${c.id}" data-date="${sl.date}" data-period="${sl.period}" title="إعادة اللجنة إلى هذا الامتحان">↺ ${U.committeeName(c.num)} <small>${U.esc(c.grade)}</small></button>`).join('')}</div>` : ''}
        <button class="btn sm com-add" data-act="comAdd" data-date="${sl.date}" data-period="${sl.period}">＋ إضافة لجنة لهذا الامتحان</button></div>`; })()}
      <div class="reserve-zone" ${zoneAttrs('reserve')}>
        <div class="zone-title">المراقبون الاحتياط (${reserves.length})</div>
        <div class="chips">${reserves.map(a => Schedule.chipHtml(a, locked)).join('') || '<span class="muted">لا يوجد</span>'}</div>
      </div>
      ${locked ? '' : `<details class="pool-zone" ${zoneAttrs('pool')}>
        <summary>غير المكلّفين في هذا اليوم (${pool.length}) — اسحب منهم أو أفلت هنا لإزالة تكليف</summary>
        <div class="chips">${pool.map(({ p, ok }) => `<div class="chip pool ${ok ? '' : 'unavail'} ${Schedule.selected && Schedule.selected.pid === p.id ? 'selected' : ''}" draggable="true" data-pid="${p.id}"
          title="${ok ? 'متاح' : 'غير متاح (إعفاء أو تصحيح)'} — رصيده ${credits[p.id].main}">
          <span class="nm">${U.esc(p.name)}</span><small>${credits[p.id].main}</small></div>`).join('')}</div>
      </details>`}
    </section>`;
  },

  chipHtml(a, locked, slotReserves) {
    const st = App.state, C = App.ctx();
    const p = C.staffById[a.staffId] || { name: '—' };
    const cls = ['chip', a.role, a.pinned ? 'pinned' : '', a.conflicts && a.conflicts.length ? 'conflict' : '', a.absent ? 'absent' : '',
      a.activated ? 'activated' : '', Schedule.selected && Schedule.selected.aid === a.id ? 'selected' : ''].join(' ');
    const title = a.conflicts && a.conflicts.length ? 'تعارض: ' + a.conflicts.join(' | ') : '';
    let extra = '';
    if (a.role === 'main' && a.absent) {
      const sub = (slotReserves || []).find(r => r.activated && r.replacing === a.id);
      if (sub) extra = `<div class="sub-line">↤ البديل: <b>${U.esc((C.staffById[sub.staffId] || {}).name)}</b></div>`;
      else if (!locked) {
        const free = (slotReserves || []).filter(r => !r.activated && !r.absent);
        extra = free.length ? `<select class="sub-pick" data-for="${a.id}"><option value="">— تفعيل احتياط بديل —</option>${free.map(r =>
          `<option value="${r.id}">${U.esc((C.staffById[r.staffId] || {}).name)}</option>`).join('')}</select>` : '<div class="sub-line muted">لا يوجد احتياط متاح</div>';
      }
    }
    if (a.role === 'reserve' && a.absent) extra = '<div class="sub-line bad-line">غائب — لا يُستدعى بديلاً</div>';
    if (a.role === 'reserve' && a.activated) {
      const m = st.assignments.find(x => x.id === a.replacing);
      const c = m && C.committeeById[m.committeeId];
      extra = `<div class="sub-line">نزل للمراقبة${c ? ' في ' + U.committeeName(c.num) : ''}</div>`;
    }
    const btns = locked ? '' : `<span class="chip-acts">
      ${a.pinned ? `<button data-act="unpin" data-id="${a.id}" title="إلغاء التثبيت (إعادة للتوزيع التلقائي)">📌</button>` : ''}
      ${a.role === 'main' || (a.role === 'reserve' && !a.activated) ? `<button class="abs-btn ${a.absent ? 'on' : ''}" data-act="absent" data-id="${a.id}" title="${a.absent ? 'إلغاء الغياب (حاضر)' : 'تسجيل غياب'}">${a.absent ? '↺ حاضر' : 'تسجيل غياب'}</button>` : ''}
      ${a.role === 'reserve' && a.activated ? `<button data-act="deactivate" data-id="${a.id}" title="إلغاء نزول الاحتياط">↺</button>` : ''}
      <button data-act="remove" data-id="${a.id}" title="إزالة">✕</button></span>`;
    return `<div class="${cls}" ${locked ? '' : 'draggable="true"'} data-aid="${a.id}" title="${U.esc(title)}">
      <span class="nm">${a.pinned && locked ? '📌 ' : ''}${a.conflicts && a.conflicts.length ? '⚠ ' : ''}${U.esc(p.name)}</span>${btns}${extra}</div>`;
  },

  bind(el) {
    const st = App.state;
    onAct(el, {
      day: d => { Schedule.date = d.d; App.render(); },
      comOff: d => Schedule.committeeOff(d.cid, d.date, Number(d.period)),
      comOn: d => {
        const C = App.ctx(), c = C.committeeById[d.cid], k = C.slotKey(d.date, d.period);
        App.mutate(`إعادة ${U.committeeName(c.num)} إلى امتحان ${U.dateLabel(d.date)} (${C.periodName(Number(d.period))})`, st => {
          st.slotOff[k] = (st.slotOff[k] || []).filter(id => id !== d.cid);
          if (!st.slotOff[k].length) delete st.slotOff[k];
        }).then(ok => ok && UI.toast('أُعيدت اللجنة — وزّع لها مراقبين أو استخدم «إعادة توزيع الأيام المتبقية»', 'ok'));
      },
      comAdd: d => Schedule.committeeAdd(d.date, Number(d.period)),
      generate: () => Schedule.generate(),
      redistribute: () => Schedule.redistribute(),
      printSig: () => Print.signatureSheet(Schedule.date),
      printLoc: () => Print.dailyLocations(Schedule.date),
      lockDay: () => Schedule.lockDay(Schedule.date),
      unlockDay: () => Schedule.unlockDay(Schedule.date),
      unselect: () => { Schedule.selected = null; App.render(); },
      showShorts: () => Schedule.showShorts(),
      unpin: d => App.mutate('إلغاء تثبيت ' + Schedule.label(d.id), st => {
        const a = st.assignments.find(x => x.id === d.id); a.pinned = false;
      }),
      remove: d => App.mutate('إزالة ' + Schedule.label(d.id), st => {
        const a = st.assignments.find(x => x.id === d.id);
        Schedule.detach(st, a);
        st.assignments = st.assignments.filter(x => x.id !== d.id);
      }),
      absent: d => App.mutate((st.assignments.find(x => x.id === d.id).absent ? 'إلغاء غياب ' : 'تسجيل غياب ') + Schedule.label(d.id), st => {
        const a = st.assignments.find(x => x.id === d.id);
        const was = a.absent;
        Schedule.detach(st, a);
        a.absent = !was;
      }),
      deactivate: d => App.mutate('إلغاء نزول الاحتياط ' + Schedule.label(d.id), st => {
        Schedule.detach(st, st.assignments.find(x => x.id === d.id));
      }),
    });

    U.$$('.sub-pick', el).forEach(s => s.addEventListener('change', () => s.value && Schedule.activateReserve(s.value, s.dataset.for)));

    // اختيار بالنقر (بديل للمس على الهاتف)
    el.addEventListener('click', e => {
      if (e.target.closest('button, select, summary, a')) return;
      const chip = e.target.closest('.chip');
      const zone = e.target.closest('[data-zone]');
      if (chip && !Schedule.selected) {
        if (chip.closest('.chip') && !chip.hasAttribute('draggable')) return;
        Schedule.selected = chip.dataset.aid ? { aid: chip.dataset.aid } : { pid: chip.dataset.pid };
        App.render();
        return;
      }
      if (!Schedule.selected) return;
      const src = Schedule.selected;
      if (chip && ((src.aid && chip.dataset.aid === src.aid) || (src.pid && chip.dataset.pid === src.pid))) { Schedule.selected = null; App.render(); return; }
      const tgt = Schedule.targetFrom(chip, zone);
      if (!tgt) return;
      Schedule.selected = null;
      Schedule.move(src, tgt);
    });

    // سحب وإفلات
    U.$$('.chip[draggable]', el).forEach(ch => {
      ch.addEventListener('dragstart', e => {
        e.dataTransfer.setData('text/plain', JSON.stringify(ch.dataset.aid ? { aid: ch.dataset.aid } : { pid: ch.dataset.pid }));
        e.dataTransfer.effectAllowed = 'move';
        ch.classList.add('dragging');
        el.classList.add('is-dragging');
      });
      ch.addEventListener('dragend', () => { ch.classList.remove('dragging'); el.classList.remove('is-dragging'); });
    });
    U.$$('[data-zone]', el).forEach(z => {
      z.addEventListener('dragover', e => { e.preventDefault(); z.classList.add('over'); });
      z.addEventListener('dragleave', e => { if (!z.contains(e.relatedTarget)) z.classList.remove('over'); });
      z.addEventListener('drop', e => {
        e.preventDefault();
        z.classList.remove('over');
        let src;
        try { src = JSON.parse(e.dataTransfer.getData('text/plain')); } catch (err) { return; }
        const chip = e.target.closest('.chip');
        const tgt = Schedule.targetFrom(chip && z.contains(chip) ? chip : null, z);
        if (tgt) Schedule.move(src, tgt);
      });
    });
  },

  targetFrom(chip, zone) {
    if (chip && chip.dataset.aid) {
      const a = App.state.assignments.find(x => x.id === chip.dataset.aid);
      if (a) return { type: a.role, date: a.date, period: a.period, cid: a.committeeId, aid: a.id };
    }
    if (!zone) return null;
    return { type: zone.dataset.zone, date: zone.dataset.date, period: Number(zone.dataset.period), cid: zone.dataset.cid || null };
  },

  label(aid) {
    const st = App.state, C = App.ctx();
    const a = st.assignments.find(x => x.id === aid);
    if (!a) return '';
    const nm = (C.staffById[a.staffId] || {}).name || '';
    const c = a.committeeId && C.committeeById[a.committeeId];
    return `${nm} (${a.date} ${C.periodName(a.period)}${c ? ' ' + U.committeeName(c.num) : ' احتياط'})`;
  },

  placeLabel(t) {
    const C = App.ctx();
    const c = t.cid && C.committeeById[t.cid];
    return `${U.dateLabel(t.date)} — ${C.periodName(t.period)} — ${t.type === 'reserve' ? 'الاحتياط' : c ? U.committeeName(c.num) : ''}`;
  },

  /** فك الارتباط بين غائب وبديله */
  detach(st, a) {
    if (!a) return;
    if (a.role === 'main') {
      st.assignments.forEach(r => { if (r.role === 'reserve' && r.replacing === a.id) { r.activated = false; r.replacing = null; } });
      a.absent = false;
    } else { a.activated = false; a.replacing = null; }
  },

  async move(src, tgt) {
    const st = App.state, C = App.ctx();
    const a = src.aid ? st.assignments.find(x => x.id === src.aid) : null;
    if (src.aid && !a) return;
    if (Schedule.isLocked(tgt.date) || (a && Schedule.isLocked(a.date))) return UI.alert('لا يمكن تعديل يوم مقفل، فهو سجل ثابت ونهائي.');
    const staffId = a ? a.staffId : src.pid;
    const name = (C.staffById[staffId] || {}).name;

    if (tgt.type === 'pool') {
      if (!a) return;
      return App.mutate('إزالة ' + Schedule.label(a.id), st => {
        Schedule.detach(st, st.assignments.find(x => x.id === a.id));
        st.assignments = st.assignments.filter(x => x.id !== a.id);
      });
    }

    if (tgt.aid) { // إفلات على مراقب آخر = تبديل
      const b = st.assignments.find(x => x.id === tgt.aid);
      if (!b || (a && a.id === b.id)) return;
      const ignore = [b.id].concat(a ? [a.id] : []);
      const rA = Model.violations(st, C, { staffId, date: b.date, period: b.period, committeeId: b.committeeId, role: b.role, ignoreIds: ignore });
      const rB = a ? Model.violations(st, C, { staffId: b.staffId, date: a.date, period: a.period, committeeId: a.committeeId, role: a.role, ignoreIds: ignore }) : [];
      const bName = (C.staffById[b.staffId] || {}).name;
      if (rA.length && !(await UI.conflict(rA, name + ' ← ' + Schedule.placeLabel(tgt)))) return;
      if (rB.length && !(await UI.conflict(rB, bName + ' ← ' + Schedule.placeLabel({ type: a.role, date: a.date, period: a.period, cid: a.committeeId })))) return;
      return App.mutate(a ? `تبديل ${name} مع ${bName}` : `استبدال ${bName} بـ ${name} (${Schedule.placeLabel(tgt)})`, st => {
        const B = st.assignments.find(x => x.id === b.id);
        Schedule.detach(st, B);
        if (a) {
          const A = st.assignments.find(x => x.id === a.id);
          Schedule.detach(st, A);
          const pos = x => ({ date: x.date, period: x.period, committeeId: x.committeeId, role: x.role });
          const pa = pos(A), pb = pos(B);
          Object.assign(A, pb, { pinned: true, conflicts: rA });
          Object.assign(B, pa, { pinned: true, conflicts: rB });
        } else {
          Object.assign(B, { staffId, pinned: true, conflicts: rA });
        }
      });
    }

    if (a && a.date === tgt.date && a.period === tgt.period && a.role === tgt.type && (a.committeeId || null) === (tgt.cid || null)) return;
    const reasons = Model.violations(st, C, { staffId, date: tgt.date, period: tgt.period, committeeId: tgt.cid, role: tgt.type, ignoreIds: a ? [a.id] : [] });
    if (reasons.length && !(await UI.conflict(reasons, name + ' ← ' + Schedule.placeLabel(tgt)))) return;
    App.mutate(`${a ? 'نقل' : 'تكليف'} ${name} إلى ${Schedule.placeLabel(tgt)}`, st => {
      const pos = { date: tgt.date, period: tgt.period, committeeId: tgt.type === 'main' ? tgt.cid : null, role: tgt.type, pinned: true, conflicts: reasons };
      if (a) {
        const A = st.assignments.find(x => x.id === a.id);
        Schedule.detach(st, A);
        Object.assign(A, pos);
      } else {
        st.assignments.push(Object.assign({ id: U.uid(), staffId, absent: false, activated: false, replacing: null }, pos));
      }
    });
  },

  async activateReserve(rid, mainId) {
    const st = App.state, C = App.ctx();
    const r = st.assignments.find(x => x.id === rid), m = st.assignments.find(x => x.id === mainId);
    if (!r || !m) return;
    const reasons = Model.violations(st, C, { staffId: r.staffId, date: m.date, period: m.period, committeeId: m.committeeId, role: 'main', ignoreIds: [r.id, m.id] });
    const name = (C.staffById[r.staffId] || {}).name;
    if (reasons.length && !(await UI.conflict(reasons, name + ' بديلاً في ' + U.committeeName(C.committeeById[m.committeeId].num)))) { App.render(); return; }
    App.mutate(`تفعيل الاحتياط ${name} بدلاً من غائب في ${U.committeeName(C.committeeById[m.committeeId].num)} (${m.date})`, st => {
      const R = st.assignments.find(x => x.id === rid);
      R.activated = true; R.replacing = mainId; R.conflicts = reasons;
    });
  },

  async generate() {
    const st = App.state, C = App.ctx();
    if (!st.committees.length || !st.staff.length || !C.slots.length) return UI.alert('أكمل تعريف اللجان والكادر وجداول الامتحانات أولاً.');
    const existing = st.assignments.filter(a => !Schedule.isLocked(a.date)).length;
    if (existing && !(await UI.confirm('سيُعاد توليد التوزيع لكل الأيام غير المقفلة، وتُحذف التعديلات اليدوية عليها. للحفاظ على التعديلات اليدوية استخدم «إعادة توزيع الأيام المتبقية».', 'توليد الجدول', 'توليد', true))) return;
    let res;
    const ok = await App.mutate('توليد الجدول', st => {
      res = Engine.run(st, 'all');
      st.assignments = res.assignments;
      st.meta.generatedAt = new Date().toISOString();
      st.meta.generatedBy = Api.deviceName;
    }, { kind: 'fullSchedule', mode: 'generate' });
    if (ok) Schedule.afterRun(res, 'تم توليد الجدول');
  },

  async redistribute() {
    const st = App.state;
    const today = U.today();
    const C = App.ctx();
    const future = C.examDates.filter(d => d > today && !Schedule.isLocked(d));
    if (!future.length) return UI.alert('لا توجد أيام قادمة غير مقفلة لإعادة توزيعها.');
    const pins = st.assignments.filter(a => a.pinned && future.includes(a.date)).length;
    if (!(await UI.confirm(`سيُعاد توزيع ${future.length} يوماً قادماً (من ${U.dateLabel(future[0])}) لتعويض النقص أو الزيادة، مع تثبيت ${pins} تعديلاً يدوياً كما هي. الأيام الماضية والمقفلة لا تتغير.`, 'إعادة توزيع الأيام المتبقية', 'إعادة التوزيع'))) return;
    let res;
    const ok = await App.mutate('إعادة توزيع الأيام المتبقية', st => {
      res = Engine.run(st, 'future', today);
      st.assignments = res.assignments;
      st.meta.redistributedAt = new Date().toISOString();
    }, { kind: 'fullSchedule', mode: 'redistribute' });
    if (ok) Schedule.afterRun(res, 'تمت إعادة التوزيع');
  },

  async afterRun(res, title) {
    const C = App.ctx();
    const shorts = res.shortages.filter(s => !Schedule.isLocked(s.date));
    const r = await UI.modal({
      title,
      body: `<p>عدد التكليفات: <b>${res.assignments.length}</b></p>
        ${shorts.length ? `<div class="alert bad">لجان ناقصة: <b>${shorts.length}</b> — وُضع المتاح ولم تُكسر أي قاعدة صارمة. عالجها يدوياً.</div>
        <ul class="short-list">${shorts.slice(0, 12).map(s => `<li>${U.dateLabel(s.date)} — ${U.esc(C.periodName(s.period))} — ${U.committeeName(s.committee.num)} (${s.have}/${s.need})</li>`).join('')}${shorts.length > 12 ? '<li>…</li>' : ''}</ul>`
        : '<div class="alert ok">كل اللجان مكتملة.</div>'}
        <p class="muted">راجع الجدول ثم اضغط «حفظ» لاعتماده ومشاركته مع الأجهزة الأخرى.</p>`,
      buttons: [{ id: 'review', label: 'مراجعة قبل الحفظ' }, { id: 'save', label: 'حفظ الآن', cls: 'primary' }],
    });
    if (r === 'save') Sync.save();
  },

  async lockDay(date) {
    const C = App.ctx();
    const shorts = Model.shortages(App.state, C, { date });
    const absentNoSub = App.state.assignments.filter(a => a.date === date && a.absent && a.role === 'main' &&
      !App.state.assignments.some(r => r.activated && r.replacing === a.id)).length;
    let msg = `سيُقفل يوم ${U.dateLabel(date)} سجلاً ثابتاً نهائياً ولا يمكن تعديله بعد ذلك. تأكد من اعتماد الحضور الفعلي والغياب وتفعيل الاحتياط.`;
    if (date > U.today()) msg += '\n\nتنبيه: هذا اليوم لم يأتِ بعد.';
    if (shorts.length) msg += `\n\nيوجد ${shorts.length} لجنة ناقصة في هذا اليوم.`;
    if (absentNoSub) msg += `\n\nيوجد ${absentNoSub} غائب دون بديل.`;
    if (!(await UI.confirm(msg, 'اعتماد وإقفال اليوم', 'إقفال اليوم', true))) return;
    const ok = await App.mutate('اعتماد وإقفال يوم ' + date, st => {
      st.days[date] = { locked: true, lockedAt: new Date().toISOString(), lockedBy: Api.deviceName };
    }, { kind: 'dayClosed', date });
    if (ok) Sync.save();
  },

  /** فتح قفل يوم مقفل: لرئيس الكنترول فقط، بعد إدخال رمزه في كل مرة ثم التأكيد */
  async unlockDay(date) {
    if (!Schedule.isLocked(date)) return;
    if (!Guard.hasPin()) {
      return UI.alert('فتح قفل اليوم خاص برئيس الكنترول. عيّن «رمز رئيس الكنترول» أولاً من صفحة الإعدادات، ثم أعد المحاولة.', 'فتح قفل اليوم');
    }
    const w = await UI.modal({
      title: '🔓 فتح قفل اليوم — رئيس الكنترول',
      body: `<p class="muted">يوم ${U.dateLabel(date)} مقفل سجلاً نهائياً. فتحه خاص برئيس الكنترول، اكتب رمزك للمتابعة.</p>
        <form onsubmit="return false"><input type="password" name="pin" dir="ltr" autocomplete="off" placeholder="رمز رئيس الكنترول" class="pin-in"></form><p class="err pin-err"></p>`,
      buttons: [{ id: null, label: 'إلغاء' }, {
        id: 'ok', label: 'متابعة', cls: 'primary',
        validate: async m => {
          const err = await Guard.tryUnlock(m.querySelector('[name=pin]').value);
          m.querySelector('.pin-err').textContent = err;
          return !err;
        },
      }],
      onOpen: m => { const i = m.querySelector('[name=pin]'); i.focus(); i.addEventListener('keydown', e => { if (e.key === 'Enter') m.querySelector('.modal-foot .primary').click(); }); },
    });
    if (w !== 'ok') return;
    App.renderStatus();
    const msg = `سيُفتح قفل يوم ${U.dateLabel(date)} ويصبح قابلاً للتعديل من جديد (التوزيع، الغياب، الاحتياط).\n\nبعد إنهاء التعديل أعد اعتماده وإقفاله.`;
    if (!(await UI.confirm(msg, 'تأكيد فتح قفل اليوم', 'فتح القفل', true))) return;
    const ok = await App.mutate('فتح قفل يوم ' + date + ' (رئيس الكنترول)', st => {
      const prev = st.days[date] || {};
      st.days[date] = { locked: false, unlockedAt: new Date().toISOString(), unlockedBy: Api.deviceName, prevLockedAt: prev.lockedAt || '' };
    });
    if (ok) { Sync.save(); UI.toast('فُتح قفل اليوم، ويمكن تعديله الآن', 'ok'); }
  },

  showShorts() {
    const C = App.ctx();
    const shorts = Model.shortages(App.state, C).filter(s => !Schedule.isLocked(s.date));
    UI.modal({
      title: 'لجان ناقصة', wide: true,
      body: `<table class="tbl"><thead><tr><th>اليوم</th><th>الفترة</th><th>اللجنة</th><th>المقر</th><th>المتوفر/المطلوب</th><th></th></tr></thead><tbody>${shorts.map(s =>
        `<tr class="short-row"><td>${U.dateLabel(s.date)}</td><td>${U.esc(C.periodName(s.period))}</td><td>${U.committeeName(s.committee.num)}</td><td>${U.esc(s.committee.hall)}</td><td>${s.have}/${s.need}</td>
        <td class="fx-acts"><button class="btn sm primary" data-fix="${s.committee.id}" data-date="${s.date}" data-period="${s.period}">🛠 معالجة</button><button class="btn sm" data-go="${s.date}">انتقال</button></td></tr>`).join('')}</tbody></table>`,
      onOpen: (w, close) => {
        U.$$('[data-go]', w).forEach(b => b.onclick = () => { Schedule.date = b.dataset.go; close(); App.render(); });
        U.$$('[data-fix]', w).forEach(b => b.onclick = () => { close(); Fix.open(b.dataset.date, b.dataset.period, b.dataset.fix); });
      },
    });
  },
};

Views.schedule = el => Schedule.render(el);

/* ======================= معالجة لجنة ناقصة: خيارات متعددة في نافذة واحدة ======================= */
const Fix = {
  async open(date, period, cid) {
    period = Number(period);
    const st = App.state, C = App.ctx(), c = C.committeeById[cid];
    if (!c) return;
    const ex = C.examOf(c, date, period) || {};
    const have = Model.mains(st, date, period, cid).length, need = C.required(c, date, period);
    const credits = Model.credits(st, C);
    const busy = new Set(st.assignments.filter(a => a.date === date && Number(a.period) === period).map(a => a.staffId));
    const all = st.staff.filter(p => !busy.has(p.id)).map(p => ({
      p, load: credits[p.id].main,
      why: Model.violations(st, C, { staffId: p.id, date, period, role: 'main', committeeId: cid }),
    })).sort((a, b) => a.load - b.load || a.p.name.localeCompare(b.p.name, 'ar'));
    const ok = all.filter(x => !x.why.length), bad = all.filter(x => x.why.length && !x.p.exemptAll);
    const reserves = Model.reserves(st, date, period).filter(r => !r.activated && !r.absent).map(r => ({
      r, p: C.staffById[r.staffId] || {}, why: Model.violations(st, C, { staffId: r.staffId, date, period, role: 'main', committeeId: cid, ignoreIds: [r.id] }),
    }));
    const n = v => U.arNum(v);
    const person = (x, act, extra) => `<button class="fx-p ${x.why && x.why.length ? 'no' : ''}" data-act="${act}" data-id="${x.r ? x.r.id : x.p.id}">
      <span class="fx-nm">${U.esc(x.p.name || '')}</span>${x.load != null ? `<span class="fx-ld" title="مراقباته حتى الآن">${n(x.load)}</span>` : ''}
      ${x.why && x.why.length ? `<small>⚠ ${U.esc(x.why.join(' · '))}</small>` : ''}${extra || ''}</button>`;
    const sec = (ic, t, d, body, open) => `<details class="fx-sec" ${open ? 'open' : ''}><summary><span class="fx-ic">${ic}</span><b>${t}</b><small>${d}</small></summary><div class="fx-body">${body}</div></details>`;
    const body = `
      <div class="fx-head"><b>${U.committeeName(c.num)}</b><span class="fx-tag">${U.esc(c.grade)}</span>${c.hall ? `<span class="fx-tag">${U.esc(c.hall)}</span>` : ''}
        <span class="muted fx-when">${U.dateLabel(date)} — ${U.esc(C.periodName(period))}${ex.subject ? ' — ' + U.esc(ex.subject) : ''}</span>
        <span class="badge bad">${n(have)} من ${n(need)}</span></div>
      ${sec('✅', 'تكليف مراقب متاح', `${n(ok.length)} متاح بلا أي مخالفة — الأقل نصاباً أولاً`,
        ok.length ? `<input class="fx-q" placeholder="بحث بالاسم…"><div class="fx-list">${ok.map(x => person(x, 'assign')).join('')}</div>` : '<p class="muted">لا يوجد مراقب متاح دون مخالفة في هذه الفترة.</p>', true)}
      ${sec('🛟', 'نقل من احتياط الفترة', reserves.length ? `${n(reserves.length)} في الاحتياط` : 'لا يوجد احتياط متاح',
        reserves.length ? `<div class="fx-list">${reserves.map(x => person(x, 'fromRes')).join('')}</div><p class="muted small">يصبح مراقباً أساسياً في هذه اللجنة ويخرج من الاحتياط.</p>` : '<p class="muted">لا يوجد احتياط غير مستدعى في هذه الفترة.</p>', !ok.length && reserves.length)}
      ${sec('➖', 'الاكتفاء بعدد أقل لهذه اللجنة', 'في هذا الامتحان فقط، دون تغيير بقية اللجان',
        `<div class="fx-row"><label>عدد المراقبين المطلوب:</label><select class="fx-need">${[1, 2, 3, 4].map(k => `<option value="${k}" ${k === Math.max(1, have) ? 'selected' : ''}>${n(k)}</option>`).join('')}</select>
         <button class="btn sm primary" data-act="need">اعتماد</button></div>
         ${Number((st.slotNeed || {})[Fix.key(date, period, cid)]) ? '<button class="btn sm ghost" data-act="needReset">↺ إرجاع العدد الأصلي</button>' : ''}`)}
      ${sec('⚠️', 'تكليف مع تجاوز قاعدة', `${n(bad.length)} مراقب عليه ملاحظة — يظهر بالأحمر في الجدول`,
        bad.length ? `<input class="fx-q" placeholder="بحث بالاسم…"><div class="fx-list">${bad.map(x => person(x, 'force')).join('')}</div>` : '<p class="muted">لا أحد.</p>')}
      ${sec('🚫', 'إخراج اللجنة من هذا الامتحان', 'إذا لم تعد اللجنة مطلوبة (نقل الطلاب لقاعة أخرى مثلاً)',
        '<button class="btn sm danger-ghost" data-act="off">إخراج اللجنة من هذا الامتحان فقط</button>')}
      ${sec('📅', 'فتح اليوم في التوزيع', 'للمعالجة بالسحب والإفلات أو تبديل المراقبين',
        '<button class="btn sm" data-act="go">الانتقال إلى اليوم</button>')}`;
    UI.modal({
      title: 'معالجة لجنة ناقصة', wide: true, body,
      onOpen: (w, close) => {
        U.$$('.fx-q', w).forEach(q => q.addEventListener('input', () => {
          const v = U.norm(q.value.trim());
          U.$$('.fx-p', q.parentElement).forEach(b => { b.hidden = !!v && !U.norm(b.querySelector('.fx-nm').textContent).includes(v); });
        }));
        const done = async p => { const r = await p; if (r !== false) { close(); Fix.next(date, period, cid); } };
        w.addEventListener('click', async e => {
          const b = e.target.closest('[data-act]');
          if (!b) return;
          const a = b.dataset.act, id = b.dataset.id;
          if (a === 'assign') done(Fix.assign(date, period, cid, id));
          else if (a === 'force') {
            const x = bad.find(y => y.p.id === id);
            if (await UI.confirm(`تكليف ${x.p.name} رغم: ${x.why.join('، ')}؟ سيظهر بالأحمر في جدول التوزيع.`, 'تجاوز قاعدة', 'تكليف رغم ذلك', true)) done(Fix.assign(date, period, cid, id));
          } else if (a === 'fromRes') done(Fix.fromReserve(date, period, cid, id));
          else if (a === 'need') done(Fix.setNeed(date, period, cid, Number(w.querySelector('.fx-need').value)));
          else if (a === 'needReset') done(Fix.setNeed(date, period, cid, 0));
          else if (a === 'off') { close(); await Schedule.committeeOff(cid, date, period); }
          else if (a === 'go') { close(); Schedule.date = date; if (location.hash !== '#schedule') location.hash = 'schedule'; else App.render(); }
        });
      },
    });
  },
  key(date, period, cid) { return date + '|' + Number(period) + '|' + cid; },
  name(id) { return (App.ctx().staffById[id] || {}).name || ''; },
  refresh(st, C) {
    st.assignments.forEach(a => {
      if (st.days[a.date] && st.days[a.date].locked) return;
      a.conflicts = Model.violations(st, C, { staffId: a.staffId, date: a.date, period: a.period, role: a.role, committeeId: a.committeeId, ignoreIds: [a.id] });
    });
  },
  assign(date, period, cid, pid) {
    const C = App.ctx();
    return App.mutate(`تكليف ${Fix.name(pid)} في ${U.committeeName(C.committeeById[cid].num)} ${date}`, st => {
      st.assignments.push({ id: U.uid(), date, period, committeeId: cid, role: 'main', staffId: pid, pinned: true, conflicts: [] });
      Fix.refresh(st, C);
    });
  },
  fromReserve(date, period, cid, aid) {
    const C = App.ctx(), A0 = App.state.assignments.find(a => a.id === aid);
    return App.mutate(`نقل ${Fix.name(A0.staffId)} من الاحتياط إلى ${U.committeeName(C.committeeById[cid].num)} ${date}`, st => {
      const A = st.assignments.find(a => a.id === aid);
      Object.assign(A, { role: 'main', committeeId: cid, pinned: true, absent: false, activated: false, replacing: null });
      Fix.refresh(st, C);
    });
  },
  setNeed(date, period, cid, k) {
    const C = App.ctx(), c = C.committeeById[cid];
    return App.mutate(k ? `الاكتفاء بـ ${k} مراقب في ${U.committeeName(c.num)} ${date}` : `إرجاع العدد الأصلي لـ ${U.committeeName(c.num)} ${date}`, st => {
      st.slotNeed = st.slotNeed || {};
      const key = Fix.key(date, period, cid);
      if (k) st.slotNeed[key] = k; else delete st.slotNeed[key];
    });
  },
  /** بعد المعالجة: يُعرض عدد اللجان الناقصة المتبقية */
  next(date, period, cid) {
    const all = Model.shortages(App.state, App.ctx());
    // اللجنة نفسها ما زالت ناقصة (تحتاج مراقباً آخر): تُفتح النافذة لها مرة أخرى
    if (all.some(s => s.date === date && Number(s.period) === Number(period) && s.committee.id === cid)) {
      UI.toast('تم — اللجنة ما زالت تحتاج مراقباً آخر', 'ok');
      return setTimeout(() => Fix.open(date, period, cid), 250);
    }
    UI.toast(all.length ? `تمت المعالجة — بقي ${U.arNum(all.length)} لجنة ناقصة` : 'تمت المعالجة — لا لجان ناقصة الآن ✓', 'ok');
  },
};
