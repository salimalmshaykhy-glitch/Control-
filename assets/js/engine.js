/* محرك التوزيع الذكي */
'use strict';

const Engine = {
  PAIR_PENALTY: 0.6, // قاعدة مرنة: تجنّب تكرار نفس الثنائي (بوزن ~ 0.6 مراقبة)

  /**
   * mode = 'all'    : توليد الجدول لكل الأيام غير المقفلة (يحذف التوزيع السابق لها)
   * mode = 'future' : إعادة توزيع الأيام القادمة فقط، مع تثبيت التعديلات اليدوية
   * يعيد {assignments, shortages, stats}
   */
  run(st, mode, today) {
    const C = Model.ctx(st);
    today = today || U.today();
    const s = st.settings;
    const isTarget = d => !(st.days[d] && st.days[d].locked) && (mode === 'all' || d > today);

    const kept = st.assignments.filter(a => !isTarget(a.date) || (mode === 'future' && a.pinned));
    const out = kept.map(a => Object.assign({}, a));

    // فهارس سريعة
    const dayTaken = {};    // pid -> Set(date)
    const comDay = new Set(); // pid|cid|date
    const load = {};        // الرصيد المعتمد في التوازن
    const resCnt = {};
    const pairs = {};
    const bySlotCom = {};   // date|period|cid -> [pid]
    st.staff.forEach(p => { dayTaken[p.id] = new Set(); load[p.id] = 0; resCnt[p.id] = 0; });
    const pairKey = (a, b) => a < b ? a + '|' + b : b + '|' + a;
    const register = a => {
      if (!dayTaken[a.staffId]) return;
      dayTaken[a.staffId].add(a.date);
      if (a.role === 'main') {
        comDay.add(a.staffId + '|' + a.committeeId + '|' + a.date);
        if (!a.absent) load[a.staffId]++;
        const k = a.date + '|' + a.period + '|' + a.committeeId;
        const list = bySlotCom[k] = bySlotCom[k] || [];
        list.forEach(o => { const pk = pairKey(o, a.staffId); pairs[pk] = (pairs[pk] || 0) + 1; });
        list.push(a.staffId);
      } else {
        resCnt[a.staffId]++;
        if (a.activated) load[a.staffId]++;
      }
    };
    out.forEach(register);

    const A = C.availDays;
    const people = st.staff.filter(p => !p.exemptAll && A[p.id] > 0);

    const baseOk = (p, sl) => C.available(p.id, sl.date, sl.period) && !dayTaken[p.id].has(sl.date);
    const mainOk = (p, sl, c, ex) => {
      if (!baseOk(p, sl)) return false;
      if (C.teachesSubject(p, ex.subject)) return false;
      if (comDay.has(p.id + '|' + c.id + '|' + U.addDays(sl.date, -1)) || comDay.has(p.id + '|' + c.id + '|' + U.addDays(sl.date, 1))) return false;
      if (p.maxLoad != null && p.maxLoad !== '' && load[p.id] >= Number(p.maxLoad)) return false;
      return true;
    };

    const mk = (sl, cid, role, pid) => ({
      id: U.uid(), date: sl.date, period: sl.period, committeeId: cid, role, staffId: pid,
      pinned: false, conflicts: [], absent: false, activated: false, replacing: null,
    });

    C.slots.filter(sl => isTarget(sl.date)).forEach(sl => {
      const comms = C.activeCommittees(sl.date, sl.period).map(c => {
        const k = sl.date + '|' + sl.period + '|' + c.id;
        const have = (bySlotCom[k] || []).length;
        return { c, ex: C.examOf(c, sl.date, sl.period), need: Math.max(0, C.required(c, sl.date, sl.period) - have) };
      });
      // الأصعب أولاً: اللجان الأقل في عدد المرشحين
      comms.forEach(o => { o.pool = people.filter(p => mainOk(p, sl, o.c, o.ex)).length; });
      comms.sort((a, b) => a.pool - b.pool || a.c.num - b.c.num);
      const maxNeed = Math.max(0, ...comms.map(o => o.need));
      for (let round = 0; round < maxNeed; round++) {
        comms.forEach(o => {
          if (o.need <= round) return;
          const k = sl.date + '|' + sl.period + '|' + o.c.id;
          const members = bySlotCom[k] || [];
          let best = null, bestScore = Infinity;
          people.forEach(p => {
            if (!mainOk(p, sl, o.c, o.ex)) return;
            const pairCnt = members.reduce((n, m) => n + (pairs[pairKey(m, p.id)] || 0), 0);
            const score = (load[p.id] + 1 + Engine.PAIR_PENALTY * pairCnt) / A[p.id] + Math.random() * 1e-3;
            if (score < bestScore) { bestScore = score; best = p; }
          });
          if (!best) return; // نقص: لا تُكسر القواعد الصارمة
          const a = mk(sl, o.c.id, 'main', best.id);
          out.push(a); register(a);
        });
      }
      // الاحتياط
      const haveRes = out.filter(a => a.role === 'reserve' && a.date === sl.date && a.period === sl.period).length;
      const needRes = Math.max(0, Number(s.reservesPerSlot) - haveRes);
      // يُفضَّل احتياط لا يدرّس أي مادة ممتحنة في هذه الفترة حتى يصلح بديلاً لأي لجنة
      const slotSubjects = Array.from(new Set(comms.map(o => o.ex.subject)));
      for (let i = 0; i < needRes; i++) {
        let best = null, bestScore = Infinity;
        people.forEach(p => {
          if (!baseOk(p, sl)) return;
          const teachesHere = slotSubjects.some(sub => C.teachesSubject(p, sub)) ? 2 : 0;
          const score = teachesHere + (resCnt[p.id] + 1) / A[p.id] + 0.3 * load[p.id] / A[p.id] + Math.random() * 1e-3;
          if (score < bestScore) { bestScore = score; best = p; }
        });
        if (!best) break;
        const a = mk(sl, null, 'reserve', best.id);
        out.push(a); register(a);
      }
    });

    const tmp = Object.assign({}, st, { assignments: out });
    return { assignments: out, shortages: Model.shortages(tmp, C) };
  },

  /** حاسبة كفاية الكادر والأنصبة: الأيام المتاحة ومتوسط النصاب المتوقع لكل فرد */
  plan(st) {
    const C = Model.ctx(st);
    let seats = 0;
    C.slots.forEach(sl => C.activeCommittees(sl.date, sl.period).forEach(c => { seats += C.required(c, sl.date, sl.period); }));
    const people = st.staff.map(p => ({ p, avail: p.exemptAll ? 0 : C.availDays[p.id], corr: Object.keys(C.correction[p.id]).length }));
    // توزيع نسبي مع احترام الحد الأقصى (water-filling)
    let remaining = seats;
    let open = people.filter(x => x.avail > 0);
    people.forEach(x => { x.expected = 0; });
    for (let guard = 0; guard < 20 && open.length && remaining > 0.001; guard++) {
      const sumA = open.reduce((s, x) => s + x.avail, 0);
      const capped = [];
      open.forEach(x => {
        const share = remaining * x.avail / sumA;
        const cap = Math.min(x.p.maxLoad != null && x.p.maxLoad !== '' ? Number(x.p.maxLoad) : Infinity, x.avail);
        if (x.expected + share >= cap) capped.push(x);
      });
      if (!capped.length) { open.forEach(x => { x.expected += remaining * x.avail / sumA; }); remaining = 0; break; }
      capped.forEach(x => {
        const cap = Math.min(x.p.maxLoad != null && x.p.maxLoad !== '' ? Number(x.p.maxLoad) : Infinity, x.avail);
        remaining -= (cap - x.expected); x.expected = cap;
      });
      open = open.filter(x => !capped.includes(x));
    }
    const capacity = people.reduce((s, x) => s + Math.min(x.avail, x.p.maxLoad != null && x.p.maxLoad !== '' ? Number(x.p.maxLoad) : Infinity), 0);
    return { C, seats, capacity, uncovered: Math.max(0, Math.round(remaining)), people, days: C.examDates.length, slots: C.slots.length };
  },
};

if (typeof module !== 'undefined') module.exports = { Engine };
