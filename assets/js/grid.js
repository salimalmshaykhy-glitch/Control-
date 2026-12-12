/* التوزيع اليدوي بجدول واحد (على نمط جداول التوزيع السابقة): صف لكل يوم/فترة، وعمود لكل مراقب في كل لجنة.
   يكتب في التكليفات نفسها التي يستخدمها التوزيع التلقائي، ويعرض الملاحظات الصارمة لكل خانة. */
'use strict';

const Grid = {
  pop: null,

  /** أعمدة الجدول وبيانات صفوفه */
  model() {
    const st = App.state, C = App.ctx();
    const comms = C.committeesSorted;
    const resN = Math.max(Number(st.settings.reservesPerSlot) || 0,
      ...C.slots.map(sl => Model.reserves(st, sl.date, sl.period).length), 0);
    const multiPeriod = new Set(C.slots.map(s => s.period)).size > 1;
    return { st, C, comms, resN, multiPeriod, grades: C.grades };
  },

  /** الملاحظات الصارمة لتكليف قائم (تُحسب حية من البيانات الحالية) */
  issues(a) {
    return Model.violations(App.state, App.ctx(), {
      staffId: a.staffId, date: a.date, period: a.period, role: a.role, committeeId: a.committeeId, ignoreIds: [a.id],
    });
  },

  short(name) { return String(name || '').replace(/^أ\.\s*/, ''); },

  cellHtml(a, attrs, locked, tag) {
    tag = tag || 'td';
    const C = App.ctx();
    if (!a) return `<${tag} class="g-cell empty ${locked ? 'locked' : ''}" ${attrs} title="${locked ? 'يوم مقفل' : 'خانة شاغرة — اضغط للاختيار'}">${locked ? '' : '<span>+</span>'}</${tag}>`;
    const p = C.staffById[a.staffId] || { name: '؟' };
    const iss = Grid.issues(a);
    const st = [a.absent ? 'غائب' : '', a.activated ? 'نزل للمراقبة' : ''].filter(Boolean).join('، ');
    return `<${tag} class="g-cell ${iss.length ? 'bad' : ''} ${locked ? 'locked' : ''} ${a.absent ? 'absent' : ''}" ${attrs} data-pid="${a.staffId}" data-aid="${a.id}"
      title="${U.esc(p.name)}${st ? ' (' + st + ')' : ''}${iss.length ? '\n⚠ ' + U.esc(iss.join('\n⚠ ')) : ''}">${iss.length ? '<i class="g-warn">⚠</i>' : ''}${U.esc(Grid.short(p.name))}</${tag}>`;
  },

  render(el) {
    const M = Grid.model(), { st, C, comms, resN, multiPeriod, grades } = M;
    if (!C.slots.length) {
      el.innerHTML = `<div class="card">${emptyState('لا توجد امتحانات بعد. أدخل جداول الامتحانات أولاً.', '<a class="btn primary" href="#exams">جداول الامتحانات</a>')}</div>`;
      return;
    }
    if (!comms.length) {
      el.innerHTML = `<div class="card">${emptyState('لا توجد لجان بعد.', '<a class="btn primary" href="#committees">اللجان</a>')}</div>`;
      return;
    }
    const notes = [];
    let empty = 0;
    const credits = Model.credits(st, C);

    const rows = C.slots.map(sl => {
      const locked = Schedule.isLocked(sl.date);
      const exams = st.exams.filter(x => x.date === sl.date && Number(x.period) === sl.period);
      const subjOf = g => exams.filter(x => C.sameGrade(x.grade, g)).map(x => x.subject).join(' / ');
      const teachers = Array.from(new Set(exams.flatMap(x => C.teachersOf(x.subject, x.grade).map(p => p.id))))
        .map(id => Grid.short(C.staffById[id].name));
      const reserves = Model.reserves(st, sl.date, sl.period);
      const at = (type, cid, i) => `data-type="${type}" data-date="${sl.date}" data-period="${sl.period}" ${cid ? `data-cid="${cid}"` : ''} data-i="${i}"`;
      const where = `${U.dayName(sl.date)} ${U.dateShort(sl.date)}${multiPeriod ? ' – ' + C.periodName(sl.period) : ''}`;

      const commCells = comms.map(c => {
        const cols = C.maxRequired(c), need = C.required(c, sl.date, sl.period);
        const ex = C.examOf(c, sl.date, sl.period);
        if (!ex) return Array.from({ length: cols }, () => `<td class="g-off" title="${U.esc(U.committeeName(c.num))}: لا امتحان للصف ${U.esc(c.grade)} في هذه الفترة — معفاة"></td>`).join('');
        const mains = Model.mains(st, sl.date, sl.period, c.id);
        const cells = [];
        for (let i = 0; i < need; i++) {
          const a = mains[i];
          if (!a && !locked) { empty++; notes.push({ kind: 'empty', where, text: `${U.committeeName(c.num)}: خانة مراقب شاغرة`, sel: `[data-type="m"][data-date="${sl.date}"][data-period="${sl.period}"][data-cid="${c.id}"][data-i="${i}"]` }); }
          if (a) Grid.issues(a).forEach(t => notes.push({ kind: 'bad', where, text: `${U.committeeName(c.num)} — ${(C.staffById[a.staffId] || {}).name}: ${t}`, sel: `[data-aid="${a.id}"]` }));
          cells.push(Grid.cellHtml(a, at('m', c.id, i), locked));
        }
        // مراقبون زائدون عن العدد المطلوب (من توزيع سابق) لا يختفون
        for (let i = need; i < cols; i++) cells.push(`<td class="g-na" title="${U.esc(ex.subject)}: يكفي ${need === 1 ? 'مراقب واحد' : need + ' مراقبين'} لهذا الامتحان (استثناء)"></td>`);
        mains.slice(need).forEach(a => notes.push({ kind: 'bad', where, text: `${U.committeeName(c.num)}: مراقب زائد عن المطلوب — ${(C.staffById[a.staffId] || {}).name}`, sel: `[data-cid="${c.id}"][data-date="${sl.date}"]` }));
        return cells.join('');
      }).join('');

      const resCells = Array.from({ length: resN }, (_, i) => {
        const a = reserves[i];
        if (a) Grid.issues(a).forEach(t => notes.push({ kind: 'bad', where, text: `احتياط — ${(C.staffById[a.staffId] || {}).name}: ${t}`, sel: `[data-aid="${a.id}"]` }));
        return Grid.cellHtml(a, at('r', '', i), locked);
      }).join('');

      return `<tr class="${locked ? 'g-locked' : ''} ${sl.date === U.today() ? 'g-today' : ''}">
        <th class="g-day">${U.dayName(sl.date)}${locked ? ' 🔒' : ''}</th>
        <th class="g-date">${U.esc(U.dateShort(sl.date) + '/' + sl.date.slice(0, 4))}${multiPeriod ? `<small>${U.esc(C.periodName(sl.period))}</small>` : ''}</th>
        ${grades.map(g => { const s = subjOf(g); return s ? `<td class="g-subj">${U.esc(s)}</td>` : '<td class="g-off" title="لا امتحان لهذا الصف"></td>'; }).join('')}
        <td class="g-teach" title="معلمو مواد هذه الفترة: لا يراقبون لجان موادهم">${U.esc(teachers.join(' + ')) || '—'}</td>
        ${commCells}${resCells}</tr>`;
    }).join('');

    const bad = notes.filter(n => n.kind === 'bad');
    const over = st.staff.filter(p => p.maxLoad != null && p.maxLoad !== '' && credits[p.id].main > Number(p.maxLoad));

    el.innerHTML = `
    <div class="card">
      <div class="toolbar">
        <div><h3 class="m0">جدول التوزيع اليدوي</h3>
          <p class="muted small m0">اضغط أي خانة واختر المراقب. المتاحون بلا ملاحظات يظهرون أولاً مرتبين من الأقل نصاباً. أي اختيار يخالف القواعد يُقبل لكن يظهر بالأحمر مع سببه.</p></div>
        <span class="spacer"></span>
        <span class="badge ${bad.length ? 'bad' : 'ok'}">${bad.length ? `⚠ ${bad.length} ملاحظة صارمة` : '✓ لا ملاحظات صارمة'}</span>
        <span class="badge ${empty ? 'warn' : 'ok'}">${empty ? `${empty} خانة شاغرة` : 'كل الخانات مكتملة'}</span>
        <button class="btn" data-act="xl">⬇ Excel</button>
        <button class="btn" data-act="print">🖨 طباعة A3</button>
      </div>
      <div class="g-legend">
        <span><i class="lg off"></i> لجنة معفاة (لا امتحان لصفها)</span>
        <span><i class="lg bad"></i> ملاحظة صارمة</span>
        <span><i class="lg empty"></i> خانة شاغرة</span>
        ${st.exams.some(x => Number(x.observers)) ? '<span><i class="lg na"></i> خانة غير مطلوبة (امتحان باستثناء في عدد المراقبين)</span>' : ''}
        <span class="muted">مرّر المؤشر على اسم لتظليل كل مواضعه في الجدول.</span>
      </div>
      <div class="g-wrap"><table class="g-tbl">
        <thead><tr>
          <th class="g-day" rowspan="2">اليوم</th><th class="g-date" rowspan="2">التاريخ</th>
          ${grades.map(g => `<th class="g-h-subj" rowspan="2">المواد ${U.esc(/^الصف\s/.test(g) ? 'لل' + g : 'للصف ' + g)}</th>`).join('')}
          <th class="g-h-teach" rowspan="2">معلمو المادة</th>
          ${comms.map((c, i) => `<th class="g-h-com ${i % 2 ? 'alt' : ''}" colspan="${C.maxRequired(c)}">${U.esc(U.committeeName(c.num))}</th>`).join('')}
          ${resN ? `<th class="g-h-res" colspan="${resN}">الاحتياط</th>` : ''}
        </tr><tr>
          ${comms.map((c, i) => `<th class="g-h-sub ${i % 2 ? 'alt' : ''}" colspan="${C.maxRequired(c)}">${U.esc(c.grade)}${c.hall ? ' · ' + U.esc(c.hall) : ''}</th>`).join('')}
          ${resN ? `<th class="g-h-sub res" colspan="${resN}">${U.arNum(resN)} لكل فترة</th>` : ''}
        </tr></thead>
        <tbody>${rows}</tbody></table></div>
    </div>
    ${bad.length || empty ? `<div class="card g-notes"><h3>الملاحظات</h3><p class="muted small">اضغط على الملاحظة للانتقال إلى خانتها.</p><ul>
      ${bad.concat(notes.filter(n => n.kind === 'empty')).map(n => `<li class="${n.kind}" data-act="goto" data-sel="${U.esc(n.sel)}"><b>${U.esc(n.where)}</b> — ${U.esc(n.text)}</li>`).join('')}</ul></div>` : ''}
    <div class="card"><h3>نصاب المراقبين ${over.length ? `<span class="badge bad">${over.length} تجاوز الحد</span>` : ''}</h3>
      <div class="g-loads">${st.staff.slice().sort((a, b) => credits[b.id].main - credits[a.id].main || a.name.localeCompare(b.name, 'ar')).map(p => {
        const c = credits[p.id], max = p.maxLoad != null && p.maxLoad !== '' ? Number(p.maxLoad) : null;
        return `<div class="g-load ${max != null && c.main > max ? 'over' : ''} ${p.exemptAll ? 'ex' : ''}" data-pid="${p.id}" title="${U.esc(p.name)}: ${c.main} مراقبة، ${c.reserve} احتياط${max != null ? '، الحد ' + max : ''}${p.exemptAll ? ' — معفى كلياً' : ''}">
          <span>${U.esc(Grid.short(p.name))}</span><b>${U.arNum(c.main)}</b>${c.reserve ? `<small>+${U.arNum(c.reserve)} ح</small>` : ''}</div>`;
      }).join('')}</div></div>`;

    // الصفحة تُبنى من جديد بعد كل تعديل: نعيد الجدول إلى موضع التمرير نفسه (يُحفظ باستمرار أثناء التمرير)
    const w1 = el.querySelector('.g-wrap');
    if (w1) {
      if (Grid.scroll) { w1.scrollLeft = Grid.scroll.x; w1.scrollTop = Grid.scroll.y; }
      w1.addEventListener('scroll', () => { Grid.scroll = { x: w1.scrollLeft, y: w1.scrollTop }; }, { passive: true });
    }
    // وميض الخانة التي عُدّلت للتو
    if (Grid.last) {
      const t = el.querySelector(Grid.last);
      Grid.last = null;
      if (t) t.classList.add('flash');
    }
    Grid.bind(el);
  },

  /** الهاتف: يوم واحد، بطاقة لكل لجنة وخانات مراقبيها، واللجان المعفاة في سطر واحد */
  phoneHtml() {
    const { st, C, comms, resN, multiPeriod } = Grid.model();
    const dates = C.examDates;
    if (!Grid.day || !dates.includes(Grid.day)) Grid.day = dates.find(d => d >= U.today()) || dates[0];
    const d = Grid.day, i = dates.indexOf(d), locked = Schedule.isLocked(d);
    const nav = `<div class="gp-nav">
      <button class="btn" data-act="gday" data-d="${dates[i - 1] || ''}" ${i > 0 ? '' : 'disabled'} aria-label="اليوم السابق">→</button>
      <select class="gp-sel" aria-label="اختر اليوم">${dates.map(x => `<option value="${x}" ${x === d ? 'selected' : ''}>${U.dayName(x)} ${U.dateShort(x)}${Schedule.isLocked(x) ? ' 🔒' : ''}</option>`).join('')}</select>
      <button class="btn" data-act="gday" data-d="${dates[i + 1] || ''}" ${i < dates.length - 1 ? '' : 'disabled'} aria-label="اليوم التالي">←</button></div>`;
    const slots = C.slotsOn(d).map(sl => {
      const at = (type, cid, k) => `data-type="${type}" data-date="${sl.date}" data-period="${sl.period}" ${cid ? `data-cid="${cid}"` : ''} data-i="${k}"`;
      const off = [];
      const cards = comms.map(c => {
        const ex = C.examOf(c, sl.date, sl.period);
        if (!ex) { off.push(U.arNum(c.num)); return ''; }
        const mains = Model.mains(st, sl.date, sl.period, c.id);
        const cells = Array.from({ length: C.required(c, sl.date, sl.period) }, (_, k) => Grid.cellHtml(mains[k], at('m', c.id, k), locked, 'button')).join('');
        return `<div class="gp-com"><div class="gp-h"><b>${U.esc(U.committeeName(c.num))}</b><small>${U.esc(c.grade)} · ${U.esc(ex.subject)}${c.hall ? ' · ' + U.esc(c.hall) : ''}</small></div><div class="gp-cells">${cells}</div></div>`;
      }).join('');
      const res = Model.reserves(st, sl.date, sl.period);
      const resCells = Array.from({ length: resN }, (_, k) => Grid.cellHtml(res[k], at('r', '', k), locked, 'button')).join('');
      return `<section class="gp-slot">${multiPeriod || C.slotsOn(d).length > 1 ? `<h4>${U.esc(C.periodName(sl.period))}</h4>` : ''}
        ${cards}
        ${resN ? `<div class="gp-com res"><div class="gp-h"><b>الاحتياط</b></div><div class="gp-cells">${resCells}</div></div>` : ''}
        ${off.length ? `<div class="gp-off"><i></i>معفاة في هذه الفترة (لا امتحان لصفها): اللجان ${off.join('، ')}</div>` : ''}</section>`;
    }).join('');
    return `<div class="gp">${nav}${locked ? '<p class="muted small">🔒 يوم مقفل — للعرض فقط.</p>' : ''}${slots}</div>`;
  },

  bind(el) {
    // تظليل كل مواضع الشخص نفسه
    const hl = pid => U.$$('[data-pid]', el).forEach(x => x.classList.toggle('hl', !!pid && x.dataset.pid === pid));
    el.addEventListener('mouseover', e => { const t = e.target.closest('[data-pid]'); hl(t ? t.dataset.pid : null); });
    el.addEventListener('mouseleave', () => hl(null));
    el.addEventListener('click', e => {
      const td = e.target.closest('.g-cell');
      if (!td || td.classList.contains('locked')) return;
      Grid.open(td);
    });
    onAct(el, {
      goto: d => {
        const t = el.querySelector(d.sel);
        if (!t) return;
        t.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'center' });
        t.classList.remove('flash'); void t.offsetWidth; t.classList.add('flash');
      },
      xl: () => Grid.excel(),
      gday: d => { if (d.d) { Grid.day = d.d; App.render(); } },
      print: () => Guard.require(() => Grid.print()),
    });
  },

  /** نافذة اختيار المراقب لخانة */
  open(td) {
    Grid.close();
    const st = App.state, C = App.ctx(), d = td.dataset;
    const date = d.date, period = Number(d.period), role = d.type === 'm' ? 'main' : 'reserve', cid = d.cid || null;
    const curId = d.aid || null, cur = curId && st.assignments.find(a => a.id === curId);
    const credits = Model.credits(st, C);
    const c = cid && C.committeeById[cid];
    const ex = c && C.examOf(c, date, period);
    const list = st.staff.map(p => ({
      p, load: credits[p.id].main,
      why: Model.violations(st, C, { staffId: p.id, date, period, role, committeeId: cid, ignoreIds: curId ? [curId] : [] }),
    })).sort((a, b) => (a.why.length > 0) - (b.why.length > 0) || a.load - b.load || a.p.name.localeCompare(b.p.name, 'ar'));
    const pop = document.createElement('div');
    pop.className = 'g-pop';
    pop.innerHTML = `<div class="g-pop-h"><span class="g-pop-ic" aria-hidden="true">${c ? '🏫' : '🛟'}</span><b>${c ? U.esc(U.committeeName(c.num)) : 'الاحتياط'}</b>
        <small>${U.dayName(date)} ${U.dateShort(date)}${ex ? ' · ' + U.esc(ex.subject) : ''}</small></div>
      <input class="g-q" placeholder="بحث بالاسم…">
      <div class="g-list">
        ${cur ? '<button class="g-opt clear" data-pid="">✕ إفراغ الخانة</button>' : ''}
        ${list.map(({ p, load, why }) => `<button class="g-opt ${why.length ? 'no' : 'ok'} ${cur && cur.staffId === p.id ? 'cur' : ''}" data-pid="${p.id}" data-n="${U.esc(p.name)}">
          <span class="av" aria-hidden="true">${U.esc((p.name || '؟').replace(/^(أ\.|الأستاذ[ة]?)\s*/, '').trim().charAt(0))}</span><span class="nm">${U.esc(p.name)}</span><span class="ld" title="مراقباته حتى الآن">${U.arNum(load)}</span>
          ${why.length ? `<small>⚠ ${U.esc(why.join(' · '))}</small>` : ''}</button>`).join('')}
      </div>`;
    document.body.appendChild(pop);
    const r = td.getBoundingClientRect(), W = 300;
    const left = Math.min(window.innerWidth - W - 8, Math.max(8, r.left + r.width / 2 - W / 2));
    const top = r.bottom + 4 + 360 > window.innerHeight ? Math.max(8, r.top - 364) : r.bottom + 4;
    Object.assign(pop.style, { left: left + 'px', top: top + 'px', width: W + 'px' });
    td.classList.add('editing');
    Grid.pop = { el: pop, td };
    if (typeof Mobile !== 'undefined' && Mobile.on) { pop._close = () => Grid.close(); Mobile.pushLayer(pop); }
    const q = pop.querySelector('.g-q');
    setTimeout(() => q.focus(), 20);
    q.addEventListener('input', () => {
      const v = U.norm(q.value.trim());
      U.$$('.g-opt[data-n]', pop).forEach(b => { b.hidden = !!v && !U.norm(b.dataset.n).includes(v); });
    });
    q.addEventListener('keydown', e => {
      if (e.key === 'Enter') { const b = U.$$('.g-opt[data-n]', pop).find(x => !x.hidden); if (b) b.click(); }
    });
    pop.addEventListener('click', e => {
      const b = e.target.closest('.g-opt');
      if (!b) return;
      Grid.close();
      const w = td.closest('.g-wrap');
      if (w) Grid.scroll = { x: w.scrollLeft, y: w.scrollTop };
      Grid.last = `.g-cell[data-type="${d.type}"][data-date="${date}"][data-period="${period}"]${cid ? `[data-cid="${cid}"]` : ''}[data-i="${d.i}"]`;
      Grid.set({ date, period, role, cid, idx: Number(d.i), curId }, b.dataset.pid || null);
    });
    setTimeout(() => {
      Grid._out = e => { if (Grid.pop && !Grid.pop.el.contains(e.target)) Grid.close(); };
      Grid._esc = e => { if (e.key === 'Escape') Grid.close(); };
      document.addEventListener('mousedown', Grid._out);
      document.addEventListener('keydown', Grid._esc);
    });
  },

  close() {
    if (!Grid.pop) return;
    Grid.pop.td.classList.remove('editing');
    const node = Grid.pop.el;
    node.parentNode && node.parentNode.removeChild(node);
    if (typeof Mobile !== 'undefined') Mobile.onLayerClosed(node);
    Grid.pop = null;
    document.removeEventListener('mousedown', Grid._out);
    document.removeEventListener('keydown', Grid._esc);
  },

  /** كتابة الخانة في التكليفات (نفس بيانات التوزيع التلقائي) */
  set(t, staffId) {
    const C = App.ctx();
    const name = staffId ? (C.staffById[staffId] || {}).name : '';
    const place = `${t.cid ? U.committeeName(C.committeeById[t.cid].num) : 'الاحتياط'} ${t.date}`;
    const cur = t.curId && App.state.assignments.find(a => a.id === t.curId);
    if (cur && cur.staffId === staffId) return;
    const desc = !staffId ? `إفراغ خانة في ${place}` : cur ? `استبدال ${(C.staffById[cur.staffId] || {}).name} بـ ${name} في ${place}` : `تكليف ${name} في ${place}`;
    App.mutate(desc, st => {
      if (!staffId) {
        st.assignments = st.assignments.filter(a => a.id !== t.curId);
        st.assignments.forEach(a => { if (a.replacing === t.curId) { a.activated = false; a.replacing = null; } });
      } else if (cur) {
        const A = st.assignments.find(a => a.id === t.curId);
        Object.assign(A, { staffId, pinned: true, absent: false });
        if (A.role === 'reserve') { A.activated = false; A.replacing = null; }
      } else {
        st.assignments.push({ id: U.uid(), date: t.date, period: t.period, committeeId: t.role === 'main' ? t.cid : null, role: t.role, staffId, pinned: true, conflicts: [] });
      }
      // تحديث ملاحظات كل التكليفات غير المقفلة (تتأثر بها الأيام المجاورة والنصاب)
      st.assignments.forEach(a => {
        if (st.days[a.date] && st.days[a.date].locked) return;
        a.conflicts = Model.violations(st, C, { staffId: a.staffId, date: a.date, period: a.period, role: a.role, committeeId: a.committeeId, ignoreIds: [a.id] });
      });
    });
  },

  /** الجدول كمصفوفة (Excel والطباعة) */
  aoa() {
    const { st, C, comms, resN, multiPeriod, grades } = Grid.model();
    const nm = a => a ? Grid.short((C.staffById[a.staffId] || {}).name) : '';
    const h1 = ['اليوم', 'التاريخ'].concat(multiPeriod ? ['الفترة'] : [], grades.map(g => 'المواد ' + (/^الصف\s/.test(g) ? 'لل' + g : 'للصف ' + g)), ['معلمو المادة']);
    comms.forEach(c => { const n = C.maxRequired(c); for (let i = 0; i < n; i++) h1.push(U.committeeName(c.num) + (n > 1 ? ' (' + (i + 1) + ')' : '')); });
    for (let i = 0; i < resN; i++) h1.push('الاحتياط ' + (i + 1));
    const out = [h1];
    C.slots.forEach(sl => {
      const exams = st.exams.filter(x => x.date === sl.date && Number(x.period) === sl.period);
      const row = [U.dayName(sl.date), sl.date.split('-').reverse().join('/')].concat(multiPeriod ? [C.periodName(sl.period)] : [],
        grades.map(g => exams.filter(x => C.sameGrade(x.grade, g)).map(x => x.subject).join(' / ')),
        [Array.from(new Set(exams.flatMap(x => C.teachersOf(x.subject, x.grade).map(p => Grid.short(p.name))))).join(' + ')]);
      comms.forEach(c => {
        const on = C.examOf(c, sl.date, sl.period), mains = Model.mains(st, sl.date, sl.period, c.id);
        const need = C.required(c, sl.date, sl.period); for (let i = 0; i < C.maxRequired(c); i++) row.push(!on ? 'معفاة' : i < need ? nm(mains[i]) : '—');
      });
      const res = Model.reserves(st, sl.date, sl.period);
      for (let i = 0; i < resN; i++) row.push(nm(res[i]));
      out.push(row);
    });
    return out;
  },

  excel() { Excel.writeSheet('جدول-التوزيع-اليدوي.xlsx', 'التوزيع', Grid.aoa()); },

  print() {
    const { st, C, comms, resN, multiPeriod, grades } = Grid.model();
    const nm = a => a ? U.esc(Grid.short((C.staffById[a.staffId] || {}).name)) : '';
    const nCols = 3 + grades.length + comms.reduce((t, c) => t + C.maxRequired(c), 0) + resN;
    const fs = Math.max(6.5, Math.min(10.5, 10.5 - (nCols - 14) * .16)).toFixed(1);
    const head = `<tr><th rowspan="2">اليوم</th><th rowspan="2">التاريخ</th>${grades.map(g => `<th rowspan="2">${U.esc(/^الصف\s/.test(g) ? g : 'الصف ' + g)}</th>`).join('')}
      <th rowspan="2" class="t">معلمو المادة</th>${comms.map(c => `<th class="c" colspan="${C.maxRequired(c)}">${U.esc(U.committeeName(c.num))}</th>`).join('')}${resN ? `<th class="c" colspan="${resN}">الاحتياط</th>` : ''}</tr>
      <tr>${comms.map(c => `<th class="s" colspan="${C.maxRequired(c)}">${U.esc(c.grade)}</th>`).join('')}${resN ? `<th class="s" colspan="${resN}"></th>` : ''}</tr>`;
    const rows = C.slots.map(sl => {
      const exams = st.exams.filter(x => x.date === sl.date && Number(x.period) === sl.period);
      const teach = Array.from(new Set(exams.flatMap(x => C.teachersOf(x.subject, x.grade).map(p => Grid.short(p.name))))).join(' + ');
      const res = Model.reserves(st, sl.date, sl.period);
      return `<tr><td class="b">${U.dayName(sl.date)}</td><td class="b">${U.arNum(sl.date.split('-').reverse().join('/'))}${multiPeriod ? `<br><small>${U.esc(C.periodName(sl.period))}</small>` : ''}</td>
        ${grades.map(g => { const x = exams.filter(e => C.sameGrade(e.grade, g)).map(e => e.subject).join(' / '); return x ? `<td class="b">${U.esc(x)}</td>` : '<td class="off"></td>'; }).join('')}
        <td class="t">${U.esc(teach)}</td>
        ${comms.map(c => {
          const on = C.examOf(c, sl.date, sl.period), m = Model.mains(st, sl.date, sl.period, c.id);
          const need = C.required(c, sl.date, sl.period);
          return Array.from({ length: C.maxRequired(c) }, (_, i) => !on ? '<td class="off"></td>' : i < need ? `<td class="n">${nm(m[i])}</td>` : '<td class="na"></td>').join('');
        }).join('')}
        ${Array.from({ length: resN }, (_, i) => `<td class="n">${nm(res[i])}</td>`).join('')}</tr>`;
    }).join('');
    const table = `<table class="g-print" style="font-size:${fs}pt"><thead>${head}</thead><tbody>${rows}</tbody></table>`;
    // نقيس عرض الجدول ونصغّره ليتسع لعرض ورقة A3 الأفقية (402مم بعد الهوامش)
    const W = (420 - 18) * 96 / 25.4, box = document.createElement('div');
    box.className = 'a3-measure'; box.innerHTML = table; document.body.appendChild(box);
    const w = box.firstElementChild.scrollWidth; box.parentNode.removeChild(box);
    const z = w > W ? (W / w * .99).toFixed(3) : 1;
    Print.go(Print.header('جدول توزيع المراقبين على اللجان') + `<div style="zoom:${z}">${table}</div>` + Print.footer(), 'A3 landscape');
  },
};

Views.grid = el => Grid.render(el);
