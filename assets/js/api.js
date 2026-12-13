/* الاتصال بالخادم (Apps Script) + قائمة الانتظار + المزامنة + قفل التعديل */
'use strict';

/* تخزين محلي مع بديل في الذاكرة إذا كان localStorage غير متاح */
const LS = {
  mem: {},
  get(k, def) {
    try { const v = localStorage.getItem('ctl_' + k); if (v != null) return JSON.parse(v); } catch (e) { /* غير متاح */ }
    return k in LS.mem ? U.clone(LS.mem[k]) : def;
  },
  set(k, v) { LS.mem[k] = v === undefined ? null : U.clone(v); try { localStorage.setItem('ctl_' + k, JSON.stringify(v)); } catch (e) { /* المساحة ممتلئة */ } },
  del(k) { delete LS.mem[k]; try { localStorage.removeItem('ctl_' + k); } catch (e) { /* */ } },
};

class NetError extends Error {}

const Api = {
  get url() { return (window.CONFIG && CONFIG.API_URL) || LS.get('api_url', ''); },
  get token() { return LS.get('token', ''); },
  get deviceId() {
    let id = LS.get('device_id', '');
    if (!id) { id = 'd-' + U.uid() + U.uid(); LS.set('device_id', id); }
    return id;
  },
  get deviceName() { return LS.get('device_name', ''); },
  online: navigator.onLine,

  async call(action, data) {
    const body = Object.assign({
      action, token: Api.token, deviceId: Api.deviceId, deviceName: Api.deviceName, version: APP_VERSION,
    }, data || {});
    if (Api.url === 'demo') return Mock.handle(body);
    let res;
    try {
      // text/plain يتجنب طلب CORS التمهيدي مع Apps Script
      res = await fetch(Api.url, { method: 'POST', body: JSON.stringify(body), headers: { 'Content-Type': 'text/plain;charset=utf-8' }, redirect: 'follow' });
    } catch (e) {
      Api.setOnline(false);
      throw new NetError(navigator.onLine
        ? 'تعذّر الوصول إلى الخادم. تأكد أن الرابط صحيح وينتهي بـ /exec، وأن «من لديه حق الوصول» = «أي شخص» في نشر Apps Script.'
        : 'لا يوجد اتصال بالإنترنت');
    }
    if (!res.ok) { Api.setOnline(false); throw new NetError('تعذّر الوصول إلى الخادم (' + res.status + ')'); }
    let json;
    try { json = await res.json(); } catch (e) { throw new NetError('رد غير صالح من الخادم — تأكد من رابط النشر'); }
    Api.setOnline(true);
    if (json && json.auth === false) { App.onAuthLost(); }
    return json;
  },

  setOnline(v) {
    if (Api.online !== v) { Api.online = v; if (window.App) App.renderStatus(); }
  },
};

/* ---------- قائمة الانتظار (حفظ/سجلات) تُرفع تلقائياً عند عودة الاتصال ---------- */
const Queue = {
  items() { return LS.get('queue', []); },
  push(item) { const q = Queue.items(); q.push(Object.assign({ qid: U.uid(), at: Date.now() }, item)); LS.set('queue', q); Queue.flush(); },
  remove(qid) { LS.set('queue', Queue.items().filter(x => x.qid !== qid)); },
  hasSave() { return Queue.items().some(x => x.action === 'saveState'); },
  busy: false,

  async flush() {
    if (Queue.busy || !Api.token) return;
    Queue.busy = true;
    try {
      for (const item of Queue.items()) {
        let res;
        try { res = await Api.call(item.action, item.data); } catch (e) { if (e instanceof NetError) break; throw e; }
        Queue.remove(item.qid);
        if (item.action === 'saveState') await Sync.onSaveResult(res, item.data);
      }
    } catch (e) {
      /* تجاهل بصمت */
    } finally {
      Queue.busy = false;
      if (window.App) App.renderStatus();
    }
  },
};

/* ---------- تسجيل الأخطاء بصمت ---------- */
const Reporter = {
  error(fn, err) {
    try {
      const entry = {
        type: 'error', fn: String(fn || 'غير معروف'), message: String((err && err.message) || err || ''),
        stack: String((err && err.stack) || '').slice(0, 1500), time: new Date().toLocaleString('en-GB'),
      };
      console.error('[' + entry.fn + ']', err);
      if (Api.token) Queue.push({ action: 'log', data: { entry } });
    } catch (e) { /* لا شيء */ }
  },
};
window.addEventListener('error', e => Reporter.error('window.onerror' + (e.filename ? ' @' + String(e.filename).split('/').pop() + ':' + e.lineno : ''), e.error || e.message));
window.addEventListener('unhandledrejection', e => Reporter.error('unhandledrejection', e.reason));

/* ---------- المزامنة وقفل التعديل ---------- */
const Sync = {
  rev: LS.get('rev', -1),
  editing: LS.get('editing', false),
  lock: null,            // {by, mine}
  changes: LS.get('changes', []),
  events: LS.get('events', []),
  lastActivity: Date.now(),
  lastTouch: 0,

  start() {
    ['mousemove', 'keydown', 'touchstart', 'click', 'scroll'].forEach(ev =>
      window.addEventListener(ev, () => { Sync.lastActivity = Date.now(); }, { passive: true }));
    window.addEventListener('online', () => { Api.setOnline(true); Queue.flush(); Sync.pull(); });
    window.addEventListener('offline', () => Api.setOnline(false));
    setInterval(() => { if (!Sync.editing) Sync.pull(); }, 60 * 1000);      // تحديث تلقائي كل دقيقة
    setInterval(() => Sync.editTick(), 30 * 1000);
    setInterval(() => Queue.flush(), 15 * 1000);
    Queue.flush();
    Sync.pull();
  },

  async pull(force) {
    if (Sync.editing || Queue.hasSave()) { if (Sync.editing) Sync.refreshLockInfo(); return; }
    try {
      const res = await Api.call('getState', { rev: force ? -1 : Sync.rev });
      if (!res.ok) return;
      Sync.lock = res.lock;
      if (res.state !== undefined && !Sync.editing && !Queue.hasSave()) {
        Sync.rev = res.rev; LS.set('rev', res.rev);
        App.applyRemoteState(res.state);
      }
      App.renderStatus();
    } catch (e) { if (!(e instanceof NetError)) Reporter.error('Sync.pull', e); }
  },

  async refreshLockInfo() {
    try { const res = await Api.call('getState', { rev: Sync.rev }); if (res.ok) { Sync.lock = res.lock; App.renderStatus(); } } catch (e) { /* */ }
  },

  /** يبدأ التعديل: يطلب القفل من الخادم */
  async startEdit() {
    if (Sync.editing) return true;
    if (Queue.hasSave()) { UI.toast('يوجد حفظ بانتظار الرفع، انتظر عودة الاتصال', 'warn'); return false; }
    try {
      const res = await Api.call('acquireLock');
      if (!res.ok) {
        if (res.locked) { Sync.lock = { by: res.by, mine: false }; App.renderStatus(); UI.alert('التعديل مفتوح على الحاسوب الآخر' + (res.by ? ' (' + res.by + ')' : ''), 'لا يمكن التعديل الآن'); }
        else UI.toast(res.error || 'تعذّر بدء التعديل', 'error');
        return false;
      }
      if (res.rev !== Sync.rev) await Sync.pullDuringLock();
      Sync.editing = true; LS.set('editing', true);
      Sync.lock = { by: Api.deviceName, mine: true };
      Sync.lastActivity = Date.now(); Sync.lastTouch = Date.now();
      App.undoStack = [];
      App.renderStatus();
      return true;
    } catch (e) {
      UI.toast('لا يوجد اتصال — لا يمكن بدء التعديل الآن', 'error');
      return false;
    }
  },

  async pullDuringLock() {
    const res = await Api.call('getState', { rev: -1 });
    if (res.ok) { Sync.rev = res.rev; LS.set('rev', res.rev); App.applyRemoteState(res.state); }
  },

  recordChange(desc, event) {
    Sync.changes.push(desc); LS.set('changes', Sync.changes);
    if (event) { Sync.events.push(event); LS.set('events', Sync.events); }
    LS.set('draft', App.state);
  },

  /** حفظ وإنهاء التعديل (يفتح القفل) */
  async save(reason) {
    if (!Sync.editing) return;
    if (typeof Rules !== 'undefined' && App.state.rulesShow) { try { App.state.rulesShow.snap = Rules.snapshot(App.state); } catch (e) { /* */ } }
    const data = {
      state: App.state, baseRev: Sync.rev, changes: Sync.changes.slice(), events: Sync.events.slice(),
    };
    Sync.editing = false; LS.set('editing', false);
    Sync.changes = []; Sync.events = []; LS.set('changes', []); LS.set('events', []);
    App.undoStack = [];
    LS.set('cache', App.state); LS.del('draft');
    Queue.push({ action: 'saveState', data });
    if (reason !== 'auto') UI.toast(Api.online ? 'جارٍ الحفظ…' : 'لا يوجد اتصال — سيُرفع الحفظ تلقائياً عند عودة الإنترنت', Api.online ? 'info' : 'warn');
    App.renderStatus();
  },

  async onSaveResult(res, data) {
    if (res.ok) {
      Sync.rev = res.rev; LS.set('rev', res.rev);
      Sync.lock = null;
      UI.toast('تم الحفظ', 'ok');
      App.renderStatus();
      return;
    }
    if (res.conflict) {
      const choice = await UI.choose('تعارض في الحفظ',
        'تم تعديل البيانات من الحاسوب الآخر أثناء انقطاع الاتصال. ماذا تريد؟',
        [{ id: 'mine', label: 'اعتماد نسختي (استبدال)', cls: 'danger' }, { id: 'theirs', label: 'تجاهل نسختي وتحميل الأحدث', cls: 'primary' }]);
      if (choice === 'mine') { Queue.push({ action: 'saveState', data: Object.assign({}, data, { force: true }) }); }
      else { U.download('نسختي-غير-المحفوظة.json', JSON.stringify(data.state), 'application/json'); Sync.pull(true); }
      return;
    }
    if (res.locked) {
      UI.alert('تعذّر الحفظ لأن التعديل مفتوح على الحاسوب الآخر (' + (res.by || '') + '). نُزّلت نسختك كملف احتياطي.', 'تعذّر الحفظ');
      U.download('نسختي-غير-المحفوظة.json', JSON.stringify(data.state), 'application/json');
      Sync.pull(true);
      return;
    }
    Reporter.error('saveState', new Error(res.error || 'فشل الحفظ'));
    UI.toast(res.error || 'فشل الحفظ', 'error');
  },

  /** إلغاء التعديل دون حفظ */
  async cancelEdit() {
    Sync.editing = false; LS.set('editing', false);
    Sync.changes = []; Sync.events = []; LS.set('changes', []); LS.set('events', []); LS.del('draft');
    App.undoStack = [];
    try { await Api.call('releaseLock'); } catch (e) { /* */ }
    Sync.lock = null;
    App.applyRemoteState(LS.get('cache', null));
    Sync.pull(true);
  },

  async editTick() {
    if (!Sync.editing) return;
    const idle = Date.now() - Sync.lastActivity;
    if (idle >= 10 * 60 * 1000) {           // 10 دقائق خمول: حفظ تلقائي وفتح القفل
      if (Sync.changes.length) await Sync.save('auto'); else await Sync.cancelEdit();
      UI.toast('أُنهي التعديل تلقائياً بعد 10 دقائق من الخمول', 'info');
      return;
    }
    if (idle < 90 * 1000 && Date.now() - Sync.lastTouch > 60 * 1000) {
      Sync.lastTouch = Date.now();
      try {
        const res = await Api.call('touchLock');
        if (!res.ok && res.locked) { Sync.lock = { by: res.by, mine: false }; App.renderStatus(); }
      } catch (e) { /* غير متصل: نستمر محلياً */ }
    }
  },
};

/* ---------- خادم تجريبي محلي (?demo أو رابط "demo") للتجربة دون Apps Script ---------- */
const Mock = {
  DEMO_EMAIL: 'demo@demo.om',
  DEMO_PW: 'demo123',
  db() {
    let d = LS.get('mock_db', null);
    if (!d) { d = { configured: true, email: Mock.DEMO_EMAIL, pw: Mock.DEMO_PW, rev: 1, state: Mock.sample(), sessions: {}, lock: null, edits: [] }; LS.set('mock_db', d); }
    return d;
  },

  /** بيانات تجريبية: 3 صفوف، 12 لجنة، 36 فرداً، أسبوعان من الامتحانات */
  sample() {
    const st = Model.normalize({});
    const start = (() => { let d = U.today(); while (U.isWeekend(d)) d = U.addDays(d, 1); return d; })();
    st.settings.startDate = start;
    st.settings.endDate = U.addDays(start, 13);
    st.header.left = 'المديرية العامة للتربية والتعليم\nمدرسة تجريبية';
    const grades = ['العاشر', 'الحادي عشر', 'الثاني عشر'];
    let n = 1;
    grades.forEach(g => { for (let i = 0; i < 4; i++, n++) st.committees.push({ id: 'c' + n, num: n, grade: g, hall: (n <= 6 ? 'القاعة ' : 'المختبر ') + n, students: 18 + (n * 7) % 10, observers: null }); });
    const first = ['أحمد', 'محمد', 'سالم', 'خالد', 'يوسف', 'علي', 'حمد', 'سعيد', 'ناصر', 'سيف', 'عبدالله', 'مازن', 'فهد', 'هلال', 'بدر', 'راشد', 'زاهر', 'طلال',
      'مريم', 'فاطمة', 'عائشة', 'زينب', 'خديجة', 'شيماء', 'أسماء', 'منى', 'ريم', 'هدى', 'نورة', 'سلمى', 'ليلى', 'آمنة', 'بشرى', 'أمل', 'رحمة', 'وفاء'];
    const last = ['البلوشي', 'الحارثي', 'الكندي', 'الهنائي', 'الرواحي', 'العامري', 'الشكيلي', 'المعمري', 'الغافري', 'السيابي', 'الحبسي', 'الريامي'];
    const subs = ['الرياضيات', 'اللغة العربية', 'اللغة الإنجليزية', 'الفيزياء', 'الكيمياء', 'الأحياء', 'التربية الإسلامية', 'الدراسات الاجتماعية'];
    first.forEach((f, i) => {
      const admin = i % 6 === 5;
      st.staff.push({
        id: 's' + i, name: f + ' ' + last[i % last.length], role: admin ? 'admin' : 'teacher',
        subjects: admin ? [] : [subs[i % subs.length]], grades: admin ? [] : [grades[i % 3], grades[(i + 1) % 3]],
        maxLoad: i === 3 ? 3 : null, exemptAll: i === 11,
      });
    });
    st.exemptions.push({ id: 'e1', staffId: 's7', from: U.addDays(start, 1), to: U.addDays(start, 2), period: 0 });
    const days = U.workDays(st.settings.startDate, st.settings.endDate);
    grades.forEach((g, gi) => days.forEach((d, di) => {
      if ((di + gi) % 3 === 2) return;
      st.exams.push({ id: 'x' + gi + '-' + di, grade: g, date: d, period: 1 + ((di + gi) % 2), subject: subs[(di * 3 + gi) % subs.length], ...(((di + gi) % 2) ? { start: '10:30', end: (di % 3 ? '12:30' : '12:00') } : { start: '08:00', end: (di % 2 ? '10:30' : '10:00') }), correctionDays: 2, correctionEndedOn: null });
    }));
    st.assignments = Engine.run(st, 'all', U.addDays(start, -1)).assignments;
    Model.progressItems(st).slice(0, 4).forEach((it, i) => {
      st.progress[it.key] = { correction: i < 3 ? 'done' : 'progress', audit: i < 2 ? 'done' : i < 3 ? 'progress' : 'none', record: i < 1 ? 'done' : 'none' };
    });
    return st;
  },
  put(d) { LS.set('mock_db', d); },
  async handle(b) {
    await new Promise(r => setTimeout(r, 60));
    const d = Mock.db();
    const ok = x => Object.assign({ ok: true }, x || {});
    if (b.action === 'ping') return ok({ configured: d.configured, version: APP_VERSION });
    if (b.action === 'setup') { d.configured = true; d.email = String(b.email).toLowerCase(); d.pw = b.password; const t = U.uid(); d.sessions[t] = 1; Mock.put(d); return ok({ token: t }); }
    if (b.action === 'login') { if (String(b.email).toLowerCase() !== d.email || b.password !== d.pw) return { ok: false, error: 'البريد الإلكتروني أو كلمة المرور غير صحيحة' }; const t = U.uid(); d.sessions[t] = 1; Mock.put(d); return ok({ token: t }); }
    if (b.action === 'forgot') return ok();
    if (b.action === 'reset') return { ok: false, error: 'غير متاح في الوضع التجريبي' };
    if (b.action === 'display') {
      if (!d.displayKey || b.key !== d.displayKey) return { ok: false, display: false, error: 'رابط العرض غير صالح أو تم إلغاؤه' };
      const r = U.clone((d.state || {}).rulesShow || {}); if (Array.isArray(r.rules)) r.rules = r.rules.filter(x => x.show);
      return ok({ rev: d.rev, rules: r });
    }
    if (!d.sessions[b.token]) return { ok: false, auth: false };
    const lockValid = d.lock && Date.now() - d.lock.ts < 600000 ? d.lock : null;
    switch (b.action) {
      case 'getState': return ok({ rev: d.rev, lock: lockValid ? { by: lockValid.device, mine: lockValid.id === b.deviceId } : null, state: b.rev === d.rev ? undefined : d.state });
      case 'acquireLock': case 'touchLock':
        if (lockValid && lockValid.id !== b.deviceId) return { ok: false, locked: true, by: lockValid.device };
        d.lock = { id: b.deviceId, device: b.deviceName, ts: Date.now() }; Mock.put(d); return ok({ rev: d.rev });
      case 'releaseLock': if (lockValid && lockValid.id === b.deviceId) d.lock = null; Mock.put(d); return ok();
      case 'saveState':
        if (lockValid && lockValid.id !== b.deviceId) return { ok: false, locked: true, by: lockValid.device };
        if (b.baseRev !== d.rev && !b.force) return { ok: false, conflict: true };
        d.state = b.state; d.rev++; d.lock = null;
        (b.changes || []).forEach(c => d.edits.unshift([new Date().toLocaleString('en-GB'), b.deviceName, c]));
        d.edits = d.edits.slice(0, 100);
        Mock.put(d); return ok({ rev: d.rev });
      case 'getEditLog': return ok({ rows: d.edits });
      case 'displayInfo': return ok({ key: d.displayKey || '' });
      case 'displayKey': d.displayKey = U.uid() + U.uid(); Mock.put(d); return ok({ key: d.displayKey });
      case 'displayRevoke': d.displayKey = ''; Mock.put(d); return ok();
      case 'logout': delete d.sessions[b.token]; Mock.put(d); return ok();
      case 'changePassword': if (b.oldPassword !== d.pw) return { ok: false, error: 'كلمة المرور الحالية غير صحيحة' }; d.pw = b.newPassword; Mock.put(d); return ok();
      default: return ok();
    }
  },
};
