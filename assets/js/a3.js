/* لوحات إنجاز المواد للطباعة على ورق A3 (تُحفظ PDF من نافذة الطباعة) */
'use strict';

const A3 = {
  COL: { correction: '#2950c8', audit: '#0e9f8f', record: '#d97706', complete: '#16a34a' },
  ICON: {
    none: '<svg viewBox="0 0 16 16"><circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" stroke-width="2"/></svg>',
    progress: '<svg viewBox="0 0 16 16"><circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" stroke-width="2"/><path d="M8 2a6 6 0 0 1 0 12z" fill="currentColor"/></svg>',
    done: '<svg viewBox="0 0 16 16"><circle cx="8" cy="8" r="7.5" fill="currentColor"/><path d="M4.6 8.3l2.3 2.3 4.4-4.6" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  },

  /** حلقة نسبة: الجزء المنتهي بلون كامل، والجاري بلون فاتح */
  ring(done, part, color, label) {
    const r = 40, c = 2 * Math.PI * r;
    const arc = (p, op) => `<circle cx="50" cy="50" r="${r}" fill="none" stroke="${color}" stroke-opacity="${op}" stroke-width="11" stroke-linecap="${p >= 100 ? 'butt' : 'round'}"
      stroke-dasharray="${(c * Math.min(100, p) / 100).toFixed(2)} ${c.toFixed(2)}" transform="rotate(-90 50 50)"/>`;
    return `<svg class="a3-ring" viewBox="0 0 100 100"><circle cx="50" cy="50" r="${r}" fill="none" stroke="#e8ecf3" stroke-width="11"/>
      ${part ? arc(done + part, .28) : ''}${done ? arc(done, 1) : ''}
      <text x="50" y="${label ? 52 : 57}" text-anchor="middle" class="a3-ring-v">${U.arNum(done)}٪</text>
      ${label ? `<text x="50" y="68" text-anchor="middle" class="a3-ring-l">${U.esc(label)}</text>` : ''}</svg>`;
  },

  stLabel: { none: 'لم يبدأ', progress: 'جارٍ', done: 'منتهٍ' },
  pill(v) { return `<span class="a3-st ${v}">${A3.ICON[v]}${A3.stLabel[v]}</span>`; },

  /** آخر يوم تصحيح للمادة؛ متأخرة إذا مضى ولم ينتهِ التصحيح */
  late(it, today) {
    if (it.stages.correction === 'done') return false;
    const last = it.exams.map(correctionLastDay).filter(Boolean).sort().pop();
    return !!last && last < today;
  },

  summary(items) {
    const n = items.length, out = { n, cnt: {} };
    STAGES.forEach(([k]) => {
      const c = { done: 0, progress: 0, none: 0 };
      items.forEach(it => { c[it.stages[k]]++; });
      out.cnt[k] = c;
    });
    out.complete = items.filter(it => STAGES.every(([k]) => it.stages[k] === 'done')).length;
    return out;
  },

  /** شريط الترويسة الملوّن */
  head(title, sub) {
    const h = App.state.header, today = U.today();
    const org = String(h.right || '').split('\n').map(x => x.trim()).filter(Boolean);
    return `<header class="a3-head">
      <div class="a3-org">${org.map((x, i) => `<div class="${i === org.length - 1 ? 'last' : ''}">${U.esc(x)}</div>`).join('')}</div>
      <div class="a3-ttl"><div class="a3-k">${U.esc((App.state.screens.title || '').trim() || h.title || '')}</div><h1>${U.esc(title)}</h1>${sub ? `<div class="a3-s">${sub}</div>` : ''}</div>
      <div class="a3-side">${h.logo ? `<img src="${h.logo}" alt="">` : ''}
        <div class="a3-date"><b>${U.dayName(today)}</b><span><bdi dir="ltr">${U.arNum(today.split('-').reverse().join('/'))}</bdi>م</span><span>${U.esc(U.hijri(today))}</span></div></div>
    </header>`;
  },

  /** بطاقات المؤشرات الأربع */
  kpis(items) {
    const S = A3.summary(items), n = S.n || 1, pc = v => Math.round(v / n * 100);
    const card = (title, sub, color, c) => `<div class="a3-kpi" style="--k:${color}">
      ${A3.ring(pc(c.done), pc(c.progress || 0), color)}
      <div class="a3-kpi-t"><h3>${title}</h3><small>${sub}</small>
        <ul><li><i class="d"></i>منتهٍ <b>${U.arNum(c.done)}</b></li>
        ${c.progress != null ? `<li><i class="p"></i>جارٍ <b>${U.arNum(c.progress)}</b></li>` : ''}
        <li><i class="n"></i>${c.progress != null ? 'لم يبدأ' : 'متبقية'} <b>${U.arNum(c.none)}</b></li></ul></div></div>`;
    return `<section class="a3-kpis">
      ${STAGES.map(([k, l, who]) => card(l, 'مسؤولية ' + who, A3.COL[k], S.cnt[k])).join('')}
      ${card('مكتملة بالكامل', 'المراحل الثلاث', A3.COL.complete, { done: S.complete, none: S.n - S.complete })}
    </section>`;
  },

  /** بطاقة صف: شريط إنجاز وجدول مواده */
  gradeCard(grade, items, today, big) {
    const S = A3.summary(items), pct = U.pct(S.complete, S.n);
    const steps = it => STAGES.filter(([k]) => it.stages[k] === 'done').length;
    return `<article class="a3-grade ${big ? 'big' : ''}">
      <div class="a3-g-head"><h2>${U.esc(/^الصف\s/.test(grade) ? grade : 'الصف ' + grade)}</h2>
        <div class="a3-g-bar"><i style="width:${pct}%"></i></div>
        <span class="a3-g-n"><b>${U.arNum(S.complete)}</b> من ${U.arNum(S.n)} مكتملة</span></div>
      <table class="a3-tbl"><thead><tr><th class="s">المادة</th><th>الامتحان</th>${STAGES.map(([, l]) => `<th>${l}</th>`).join('')}<th>الإنجاز</th></tr></thead><tbody>
      ${items.map(it => { const n = steps(it), late = A3.late(it, today);
        return `<tr class="${n === 3 ? 'ok' : ''} ${late ? 'late' : ''}">
          <td class="s"><b>${U.esc(it.subject)}</b>${late ? '<em>متأخر</em>' : ''}</td>
          <td class="d">${U.dayName(it.date)}<small><bdi dir="ltr">${U.arNum(it.date.slice(5).split('-').reverse().join('/'))}</bdi></small></td>
          ${STAGES.map(([k]) => `<td>${A3.pill(it.stages[k])}</td>`).join('')}
          <td><div class="a3-meter">${STAGES.map(([k]) => `<i class="${it.stages[k]}" style="--k:${A3.COL[k]}"></i>`).join('')}</div><small class="a3-mt">${n === 3 ? 'مكتملة' : U.arNum(n) + ' من ٣'}</small></td></tr>`;
      }).join('')}</tbody></table></article>`;
  },

  legend() {
    return `<div class="a3-legend"><span>دليل الحالات:</span>${['done', 'progress', 'none'].map(A3.pill).join('')}
      <span class="a3-lg-late"><em>متأخر</em> انتهت أيام التصحيح المحددة ولم يكتمل التصحيح</span></div>`;
  },

  groups() {
    const S = Model.progressSummary(App.state), C = App.ctx();
    const map = new Map();
    S.items.forEach(it => { const k = U.matchKey(it.grade); if (!map.has(k)) map.set(k, { grade: it.grade, items: [] }); map.get(k).items.push(it); });
    const order = C.grades.map(g => U.matchKey(g));
    return { all: S.items, groups: Array.from(map.values()).sort((a, b) => order.indexOf(U.matchKey(a.grade)) - order.indexOf(U.matchKey(b.grade))) };
  },

  /** يقيس كل صفحة بعرض ورقة A3 (هامش 9مم) ويصغّرها إن زادت عن ارتفاع الورقة */
  fit(html, land) {
    const mm = v => v * 96 / 25.4;
    const W = mm((land ? 420 : 297) - 18), H = mm((land ? 297 : 420) - 18) - 6;
    const box = document.createElement('div');
    box.className = 'a3-measure';
    box.style.width = W + 'px';
    box.innerHTML = html;
    document.body.appendChild(box);
    U.$$('.a3-page', box).forEach(p => {
      // نوسّع الصفحة بمقدار التصغير ليبقى عرضها المطبوع كامل الورقة، ونكرر القياس
      // ونكبّرها قليلاً (حتى 130٪، في الصفحات العمودية فقط) إن بقي فراغ كبير أسفل الورقة
      let z = 1;
      for (let i = 0; i < 6; i++) {
        p.style.width = (W / z) + 'px';
        const h = p.scrollHeight * z;
        if (h <= H && h >= H * .96) break;
        const nz = Math.min(land ? 1 : 1.3, Math.max(.5, z * H / h * .99));
        if (Math.abs(nz - z) < .005) break;
        z = nz;
      }
      p.style.width = (W / z) + 'px';
      if (p.scrollHeight * z > H) { z = z * H / (p.scrollHeight * z) * .99; p.style.width = (W / z) + 'px'; }
      p.style.zoom = z.toFixed(3);
    });
    const out = box.innerHTML;
    box.parentNode.removeChild(box);
    return out;
  },

  /** mode: board = لوحة شاملة أفقية، grades = صفحة عمودية لكل صف */
  print(mode) {
    const { all, groups } = A3.groups(), today = U.today();
    if (!all.length) return UI.alert('لا توجد مواد بعد. أدخل جداول الامتحانات أولاً.');
    const sigs = (App.state.header.signatures || []).filter(Boolean);
    const foot = `<footer class="a3-foot">${A3.legend()}
      ${sigs.length ? `<div class="a3-sigs">${sigs.map(s => `<div><b>${U.esc(s)}</b><i></i></div>`).join('')}</div>` : ''}</footer>`;
    let html;
    if (mode === 'grades') {
      html = groups.map(g => `<div class="a3-page port">${A3.head('متابعة إنجاز المواد', U.esc(/^الصف\s/.test(g.grade) ? g.grade : 'الصف ' + g.grade))}
        ${A3.kpis(g.items)}${A3.gradeCard(g.grade, g.items, today, true)}${foot}</div>`).join('');
    } else {
      const g = groups.length;
      const cols = g <= 3 ? g : g === 4 ? 2 : 3;
      html = `<div class="a3-page">${A3.head('لوحة متابعة إنجاز المواد', `${U.arNum(all.length)} مادة في ${U.arNum(groups.length)} ${groups.length === 1 ? 'صف' : groups.length === 2 ? 'صفّين' : 'صفوف'}`)}
        ${A3.kpis(all)}<section class="a3-grid c${cols}">${groups.map(g => A3.gradeCard(g.grade, g.items, today, cols === 1)).join('')}</section>${foot}</div>`;
    }
    const land = mode !== 'grades';
    Print.go(A3.fit(`<div class="a3-doc">${html}</div>`, land), land ? 'A3 landscape' : 'A3 portrait');
  },

  async choose() {
    const m = await UI.modal({
      title: 'تنزيل لوحات الإنجاز بحجم A3', wide: true,
      body: `<div class="a3-pick">
        <button class="a3-opt" data-m="board"><span class="a3-ico l"></span><b>لوحة شاملة</b><small>صفحة A3 أفقية: المؤشرات الأربع وكل الصفوف وموادها. مناسبة للتعليق في غرفة الكنترول.</small></button>
        <button class="a3-opt" data-m="grades"><span class="a3-ico p"></span><b>صفحة لكل صف</b><small>صفحات A3 عمودية: لكل صف مؤشراته وجدول مواده بخط كبير.</small></button></div>
        <p class="muted small">تفتح نافذة الطباعة بحجم A3 جاهزاً: اختر الطابعة للطباعة، أو «حفظ بتنسيق PDF» للتنزيل. إن ظهر خيار «رسومات الخلفية» ففعّله لتظهر الألوان.</p>`,
      buttons: [{ id: null, label: 'إلغاء' }],
      onOpen: (w, close) => U.$$('.a3-opt', w).forEach(b => b.addEventListener('click', () => close(b.dataset.m))),
    });
    if (m) A3.print(m);
  },
};
