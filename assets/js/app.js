/* نواة التطبيق: الإقلاع، الدخول، التنقل، التعديل والتراجع */
'use strict';

const ICONS = {
  dashboard: 'M3 12l9-9 9 9M5 10v10h5v-6h4v6h5V10',
  lock: 'M6 11h12v10H6zM8 11V7a4 4 0 0 1 8 0v4M12 15v2',
  logout: 'M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10',
  schedule: 'M4 5h16v16H4zM4 9h16M8 3v4M16 3v4M8 13h3M13 13h3M8 17h3',
  grid: 'M3 3h18v18H3zM3 9h18M3 15h18M9 3v18M15 3v18',
  progress: 'M4 20V10M10 20V4M16 20v-7M22 20H2',
  more: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z',
  install: 'M12 3v12M7 10l5 5 5-5M5 21h14',
  share: 'M12 15V3M8 7l4-4 4 4M5 11v10h14V11',
  reports: 'M6 2h9l5 5v15H6zM14 2v6h6M9 13h8M9 17h8',
  screens: 'M2 4h20v13H2zM8 21h8M12 17v4M6 8h12M6 12h7',
  rules: 'M5 3h11l3 3v15H5zM8 8h8M8 12h8M8 16h5',
  planning: 'M4 4h16v6H4zM4 14h7v6H4zM15 14h5v6h-5z',
  exams: 'M3 6h18M3 12h18M3 18h12',
  committees: 'M3 21V8l9-5 9 5v13M9 21v-6h6v6',
  staff: 'M9 11a4 4 0 100-8 4 4 0 000 8zM1 21v-1a7 7 0 0114 0v1M17 11a3 3 0 100-6M23 21v-1a6 6 0 00-4-5.6',
  exemptions: 'M12 2l8 4v6c0 5-3.5 9-8 10-4.5-1-8-5-8-10V6z',
  settings: 'M12 15a3 3 0 100-6 3 3 0 000 6zM19.4 15a1.7 1.7 0 00.3 1.8l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.7 1.7 0 00-1.8-.3 1.7 1.7 0 00-1 1.5V21a2 2 0 11-4 0v-.1a1.7 1.7 0 00-1.1-1.5 1.7 1.7 0 00-1.8.3l-.1.1a2 2 0 11-2.8-2.8l.1-.1a1.7 1.7 0 00.3-1.8 1.7 1.7 0 00-1.5-1H3a2 2 0 110-4h.1a1.7 1.7 0 001.5-1.1 1.7 1.7 0 00-.3-1.8l-.1-.1a2 2 0 112.8-2.8l.1.1a1.7 1.7 0 001.8.3H9a1.7 1.7 0 001-1.5V3a2 2 0 114 0v.1a1.7 1.7 0 001 1.5 1.7 1.7 0 001.8-.3l.1-.1a2 2 0 112.8 2.8l-.1.1a1.7 1.7 0 00-.3 1.8V9a1.7 1.7 0 001.5 1H21a2 2 0 110 4h-.1a1.7 1.7 0 00-1.5 1z',
};
const icon = (name, size) => `<svg class="ico" width="${size || 20}" height="${size || 20}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${ICONS[name] || ''}"/></svg>`;

// بترتيب سير العمل: إدخال البيانات ← التحقق ← التوزيع ← المتابعة ← المخرجات
const NAV = [
  ['dashboard', 'لوحة التحكم'],
  ['exams', 'جداول الامتحانات'],
  ['committees', 'اللجان'],
  ['staff', 'الكادر البشري'],
  ['exemptions', 'الإعفاءات'],
  ['planning', 'كفاية الكادر والأنصبة'],
  ['schedule', 'التوزيع'],
  ['progress', 'إنجاز المواد'],
  ['screens', 'الشاشات'],
  ['reports', 'التقارير والإحصائيات'],
  ['settings', 'الإعدادات'],
];

// صفحات فرعية تظهر كتبويبات داخل خانة واحدة: التوزيع = المتابعة اليومية + الجدول اليدوي
const NAV_GROUPS = { schedule: [['schedule', 'المتابعة اليومية', 'schedule'], ['grid', 'جدول التوزيع اليدوي', 'grid']] };
const navOf = v => Object.keys(NAV_GROUPS).find(k => NAV_GROUPS[k].some(x => x[0] === v)) || v;

const App = {
  state: null,
  C: null,
  undoStack: [],
  view: 'dashboard',
  params: {},
  pendingRender: false,

  /* ---------------- الإقلاع ---------------- */
  async init() {
    const qs = new URLSearchParams(location.search);
    if (qs.get('screen') === 'rules') return RulesScreen.run(qs.get('server') || '', qs.get('k') || '');
    if (qs.has('demo')) LS.set('api_url', 'demo');
    if (qs.has('reset-server')) { LS.del('api_url'); }
    if (qs.has('server')) await App.acceptInvite(qs.get('server'));
    App.view = (location.hash || '#dashboard').slice(1) || 'dashboard';
    window.addEventListener('hashchange', () => { App.view = location.hash.slice(1) || 'dashboard'; App.params = {}; App.render(); App.closeNav(); });
    await App.boot();
  },

  /** رابط الدعوة: ‎?server=رابط-الخادم‎ يربط هذا الجهاز بالخادم مباشرة */
  INVITE_RE: /^https:\/\/script\.google(usercontent)?\.com\/\S+\/exec$/,
  inviteLink() {
    return location.origin + location.pathname + '?server=' + encodeURIComponent(Api.url);
  },
  /** يستخرج رابط الخادم من نص ملصوق: يتجاهل المسافات والعلامات الخفية وما بعد /exec، ويقبل معرّف النشر وحده */
  normServer(raw) {
    let t = String(raw || '').replace(/[\u200B-\u200F\u202A-\u202E\u2066-\u2069\uFEFF\s"'<>«»]/g, '');
    try { if (/%2F|%3A/i.test(t)) t = decodeURIComponent(t); } catch (e) { /* */ }
    const m = t.match(/https:\/\/script\.google(?:usercontent)?\.com\/[^?#&]*?\/exec/);
    if (m) return m[0];
    const id = t.match(/AKfyc[\w-]{20,}/);
    return id ? 'https://script.google.com/macros/s/' + id[0] + '/exec' : '';
  },
  async acceptInvite(raw) {
    const url = App.normServer(raw);
    // إزالة الرابط من شريط العنوان حتى لا يبقى ظاهراً
    history.replaceState(null, '', location.pathname + location.hash);
    if (!App.INVITE_RE.test(url)) { await UI.modal({ title: 'رابط الدعوة', body: `<p>رابط الدعوة غير صحيح أو ناقص: يجب أن يكون بعد «?server=» رابط تطبيق الويب من Apps Script، يبدأ بـ https://script.google.com/ وينتهي بـ /exec.<br><small dir="ltr" style="word-break:break-all">وصل: ${U.esc(String(raw || '').slice(0, 160)) || '(فارغ)'}</small></p>` }); return; }
    const cur = LS.get('api_url', '');
    if (cur === url) return; // متصل بالخادم نفسه أصلاً
    if (cur && cur !== 'demo' && LS.get('token', '')) {
      const pending = (LS.get('changes', []) || []).length + Queue.items().length;
      const ok = await UI.confirm(`هذا الجهاز مرتبط حالياً بخادم آخر.${pending ? ' توجد تعديلات لم تُرفع إليه بعد وستُفقد.' : ''} هل تريد ربطه بالخادم الجديد؟`, 'رابط الدعوة', 'ربط بالخادم الجديد', !!pending);
      if (!ok) return;
    }
    ['token', 'cache', 'rev', 'draft', 'editing', 'changes', 'events', 'queue'].forEach(LS.del);
    LS.set('api_url', url);
  },

  async boot() {
    if (!Api.url) return App.screenConnect();
    if (Api.url === 'demo' && !Api.token) { // الوضع التجريبي: دخول تلقائي ببيانات نموذجية
      if (!Api.deviceName) LS.set('device_name', 'جهاز تجريبي');
      const r = await Api.call('login', { email: Mock.DEMO_EMAIL, password: Mock.DEMO_PW });
      if (r.ok) LS.set('token', r.token);
    }
    if (!Api.token) {
      let info;
      try { info = await Api.call('ping'); } catch (e) { return App.screenError(e.message); }
      if (!info.configured) return App.screenSetup();
      return App.screenLogin();
    }
    if (!Api.deviceName) {
      const ok = await App.askDeviceName(true);
      if (!ok) return;
    }
    App.enterMain();
  },

  enterMain() {
    const draft = Sync.editing ? LS.get('draft', null) : null;
    App.state = Model.normalize(draft || LS.get('cache', null));
    App.C = null;
    U.$('#auth').hidden = true;
    U.$('#shell').hidden = false;
    App.renderNav();
    App.render();
    App.renderStatus();
    Sync.start();
    Slideshow.init();
  },

  /* ---------------- شاشات الدخول ---------------- */
  authScreen(html) {
    U.$('#shell').hidden = true;
    const el = U.$('#auth');
    el.hidden = false;
    el.innerHTML = `<div class="auth-card"><div class="auth-brand"><div class="logo-dot">ك</div><div><h1>نظام الكنترول</h1>
      <p>إدارة مراقبة الامتحانات والتصحيح والرصد</p></div></div>${html}<p class="ver">الإصدار ${APP_VERSION}<br>${U.esc(COPYRIGHT)}</p></div>`;
    return el;
  },

  screenConnect() {
    const el = App.authScreen(`<h2>ربط الموقع بالخادم</h2>
      <p class="muted">الصق رابط تطبيق الويب من Google Apps Script (ينتهي بـ <code>/exec</code>).</p>
      <label class="field"><span>رابط الخادم</span><input id="a-url" dir="ltr" placeholder="https://script.google.com/macros/s/…/exec"></label>
      <button class="btn primary block" id="a-go">متابعة</button>
      <p class="muted small">أو افتح «رابط الدعوة» الذي يرسله رئيس الكنترول، فيُربط الجهاز تلقائياً.</p>
      <button class="btn ghost block" id="a-demo">تجربة بدون خادم (وضع تجريبي على هذا الجهاز فقط)</button>
      <p class="err" id="a-err"></p>`);
    el.querySelector('#a-go').onclick = async () => {
      const url = App.normServer(el.querySelector('#a-url').value);
      if (!/^https:\/\/script\.google(usercontent)?\.com\//.test(url)) { el.querySelector('#a-err').textContent = 'الرابط غير صحيح'; return; }
      LS.set('api_url', url);
      App.boot();
    };
    el.querySelector('#a-demo').onclick = () => { LS.set('api_url', 'demo'); App.boot(); };
  },

  screenError(msg) {
    const el = App.authScreen(`<h2>تعذّر الاتصال</h2><p class="err">${U.esc(msg)}</p>
      <button class="btn primary block" id="a-retry">إعادة المحاولة</button>
      <button class="btn ghost block" id="a-change">تغيير رابط الخادم</button>`);
    el.querySelector('#a-retry').onclick = () => App.boot();
    el.querySelector('#a-change').onclick = () => { LS.del('api_url'); App.boot(); };
  },

  screenSetup() {
    const el = App.authScreen(`<h2>الإعداد الأول</h2>
      <p class="muted">حدّد إيميل الكنترول وكلمة المرور للحساب المشترك. تُحفظ كلمة المرور مشفّرة.</p>
      <label class="field"><span>اسم هذا الجهاز</span><input id="a-dev" placeholder="مثل: حاسوب غرفة الكنترول" value="${U.esc(Api.deviceName)}"></label>
      <label class="field"><span>إيميل الكنترول</span><input id="a-email" type="email" dir="ltr"></label>
      <label class="field"><span>كلمة المرور (6 أحرف على الأقل)</span><input id="a-pw" type="password" dir="ltr"></label>
      <label class="field"><span>تأكيد كلمة المرور</span><input id="a-pw2" type="password" dir="ltr"></label>
      <button class="btn primary block" id="a-go">إنشاء الحساب</button><p class="err" id="a-err"></p>`);
    el.querySelector('#a-go').onclick = async () => {
      const err = el.querySelector('#a-err');
      const dev = el.querySelector('#a-dev').value.trim(), pw = el.querySelector('#a-pw').value;
      if (!dev) { err.textContent = 'اكتب اسم الجهاز'; return; }
      if (pw !== el.querySelector('#a-pw2').value) { err.textContent = 'كلمتا المرور غير متطابقتين'; return; }
      LS.set('device_name', dev);
      try {
        const r = await Api.call('setup', { email: el.querySelector('#a-email').value.trim(), password: pw });
        if (!r.ok) { err.textContent = r.error; return; }
        LS.set('token', r.token);
        App.boot();
      } catch (e) { err.textContent = e.message; }
    };
  },

  screenLogin() {
    const el = App.authScreen(`<h2>تسجيل الدخول</h2>
      <label class="field"><span>إيميل الكنترول</span><input id="a-email" type="email" dir="ltr" autocomplete="username"></label>
      <label class="field"><span>كلمة المرور</span><input id="a-pw" type="password" dir="ltr" autocomplete="current-password"></label>
      <button class="btn primary block" id="a-go">دخول</button>
      <button class="btn link" id="a-forgot">نسيت كلمة المرور؟</button>
      <p class="err" id="a-err"></p>`);
    const go = async () => {
      const err = el.querySelector('#a-err');
      err.textContent = '';
      try {
        const r = await Api.call('login', { email: el.querySelector('#a-email').value.trim(), password: el.querySelector('#a-pw').value });
        if (!r.ok) { err.textContent = r.error; return; }
        LS.set('token', r.token);
        App.boot();
      } catch (e) { err.textContent = e.message; }
    };
    el.querySelector('#a-go').onclick = go;
    el.querySelector('#a-pw').onkeydown = e => { if (e.key === 'Enter') go(); };
    el.querySelector('#a-forgot').onclick = () => App.screenForgot();
  },

  screenForgot() {
    const el = App.authScreen(`<h2>استعادة كلمة المرور</h2>
      <p class="muted">اكتب <b>إيميل الدخول</b> نفسه الذي تسجّل به الدخول إلى الموقع. يصل رمز صالح لمدة 15 دقيقة إلى بريد الحساب وبريد إشعارات الكنترول.</p>
      <label class="field"><span>إيميل الدخول</span><input id="a-email" type="email" dir="ltr"></label>
      <button class="btn primary block" id="a-send">إرسال الرمز</button>
      <div class="alert info" id="a-info" hidden>إذا كان الإيميل مطابقاً لإيميل الدخول فقد أُرسل الرمز. قد يتأخر دقيقة أو دقيقتين، وافحص أيضاً <b>البريد غير الهام (Junk / Spam)</b>.</div>
      <div id="a-step2" hidden>
        <label class="field"><span>الرمز المرسل</span><input id="a-code" dir="ltr" inputmode="numeric"></label>
        <label class="field"><span>كلمة المرور الجديدة</span><input id="a-pw" type="password" dir="ltr"></label>
        <button class="btn primary block" id="a-reset">تعيين كلمة المرور</button>
      </div>
      <button class="btn link" id="a-back">العودة لتسجيل الدخول</button>
      <p class="err" id="a-err"></p>`);
    const err = el.querySelector('#a-err');
    el.querySelector('#a-send').onclick = async () => {
      try {
        const r = await Api.call('forgot', { email: el.querySelector('#a-email').value.trim() });
        if (!r.ok) { err.textContent = r.error; return; }
        err.textContent = '';
        el.querySelector('#a-step2').hidden = false;
        el.querySelector('#a-info').hidden = false;
        const b = el.querySelector('#a-send'); let t = 60; b.disabled = true;
        const tick = () => { b.textContent = t > 0 ? `إعادة الإرسال بعد ${t} ث` : 'إعادة إرسال الرمز'; if (t-- > 0) setTimeout(tick, 1000); else b.disabled = false; };
        tick();
      } catch (e) { err.textContent = e.message; }
    };
    el.querySelector('#a-reset').onclick = async () => {
      try {
        const r = await Api.call('reset', { code: el.querySelector('#a-code').value, password: el.querySelector('#a-pw').value });
        if (!r.ok) { err.textContent = r.error; return; }
        UI.toast('تم تعيين كلمة المرور، سجّل الدخول', 'ok');
        App.screenLogin();
      } catch (e) { err.textContent = e.message; }
    };
    el.querySelector('#a-back').onclick = () => App.screenLogin();
  },

  async askDeviceName(required) {
    const r = await UI.form(required ? 'اسم هذا الجهاز' : 'تغيير اسم الجهاز', [
      { name: 'name', label: 'اسم الجهاز (يظهر في سجل التعديلات)', value: Api.deviceName, placeholder: 'مثل: حاسوب غرفة الكنترول', required: true },
    ]);
    if (!r) { if (required) return App.askDeviceName(true); return false; }
    LS.set('device_name', r.name);
    App.renderStatus();
    return true;
  },

  onAuthLost() {
    if (!Api.token) return;
    LS.del('token');
    location.reload();
  },

  async logout() {
    if (Sync.editing && !(await UI.confirm('يوجد تعديل مفتوح لم يُحفظ. هل تريد الحفظ ثم الخروج؟', 'تسجيل الخروج', 'حفظ والخروج'))) return;
    if (Sync.editing) await Sync.save();
    try { await Api.call('logout'); } catch (e) { /* */ }
    ['token', 'cache', 'rev', 'draft', 'editing', 'changes', 'events'].forEach(LS.del);
    location.hash = '';
    location.reload();
  },

  /* ---------------- البيانات ---------------- */
  ctx() { if (!App.C) App.C = Model.ctx(App.state); return App.C; },

  applyRemoteState(st) {
    App.state = Model.normalize(st);
    App.C = null;
    LS.set('cache', App.state);
    const a = document.activeElement;
    if (a && /INPUT|TEXTAREA|SELECT/.test(a.tagName) && U.$('#view').contains(a)) {
      if (!App.pendingRender) { App.pendingRender = true; a.addEventListener('blur', () => { App.pendingRender = false; App.render(); }, { once: true }); }
      return;
    }
    App.render();
  },

  /** كل تعديل يمر من هنا: يفتح القفل إن لزم، يحفظ نقطة للتراجع، ويسجّل الوصف */
  async mutate(desc, fn, event) {
    if (!Sync.editing) {
      const ok = await Sync.startEdit();
      if (!ok) { App.render(); return false; }
    }
    const before = JSON.stringify(App.state);
    try {
      const r = fn(App.state);
      if (r === false) return false;
    } catch (e) {
      App.state = JSON.parse(before);
      Reporter.error('mutate: ' + desc, e);
      UI.toast('تعذّر تنفيذ العملية', 'error');
      return false;
    }
    App.undoStack.push({ snap: before, desc });
    if (App.undoStack.length > 60) App.undoStack.shift();
    App.C = null;
    Sync.recordChange(desc, event);
    App.render();
    App.renderStatus();
    return true;
  },

  undo() {
    const last = App.undoStack.pop();
    if (!last) return;
    App.state = JSON.parse(last.snap);
    App.C = null;
    Sync.recordChange('تراجع عن: ' + last.desc);
    App.render();
    App.renderStatus();
    UI.toast('تم التراجع عن: ' + last.desc, 'info');
  },

  /* ---------------- العرض ---------------- */
  renderNav() {
    U.$('#nav').innerHTML = NAV.map(([id, label]) => `<a href="#${id}" data-v="${id}">${icon(id)}<span>${label}</span><i class="nav-lock" title="خاصة برئيس الكنترول">${icon('lock')}</i></a>`).join('');
    U.$('#b-logout').innerHTML = `${icon('logout')}<span>تسجيل الخروج</span><small>${U.esc(Api.deviceName || '')}</small>`;
    U.$('#b-logout').onclick = async () => { App.closeNav(); if (await UI.confirm('تسجيل الخروج من هذا الجهاز؟ ستحتاج البريد وكلمة المرور للدخول مرة أخرى.', 'تسجيل الخروج', 'تسجيل الخروج', true)) App.logout(); };
    U.$('#menu-btn').onclick = () => document.body.classList.toggle('nav-open');
    U.$('#nav-backdrop').onclick = () => App.closeNav();
  },
  closeNav() { document.body.classList.remove('nav-open'); },

  render() {
    if (!App.state) return;
    const v = Views[App.view] ? App.view : 'dashboard';
    const nv = navOf(v);
    U.$$('#nav a').forEach(a => { a.classList.toggle('active', a.dataset.v === nv); a.classList.toggle('locked', Guard.isProtected(a.dataset.v) && Guard.locked()); });
    const label = (NAV.find(n => n[0] === nv) || [])[1];
    U.$('#page-title').textContent = label || '';
    if (typeof Mobile !== 'undefined') Mobile.sync(nv);
    const el = U.$('#view');
    const scroll = el.scrollTop;
    const inner = document.createElement('div');
    inner.className = 'view-inner view-' + v;
    el.replaceChildren(inner);
    try {
      if (Guard.isProtected(v) && Guard.locked()) Guard.screen(inner, v);
      else Views[v](inner);
      if (NAV_GROUPS[nv]) inner.insertAdjacentHTML('afterbegin', `<div class="hub-tabs" role="tablist">${NAV_GROUPS[nv].map(([k, l, ic]) =>
        `<a class="hub-tab ${k === v ? 'active' : ''}" href="#${k}" role="tab">${icon(ic)}<span>${l}</span></a>`).join('')}</div>`);
      if (typeof Mobile !== 'undefined') Mobile.cardify(inner);
      UI.decorate(inner);
      U.$$('input:not([type=checkbox]):not([type=file]), textarea', inner).forEach(i => { i.setAttribute('autocomplete', 'off'); });
    } catch (e) {
      Reporter.error('render: ' + v, e);
      inner.innerHTML = '<div class="card"><p class="err">حدث خطأ في عرض هذه الصفحة.</p></div>';
    }
    el.scrollTop = scroll;
  },

  renderStatus() {
    const st = U.$('#status');
    if (!st) return;
    const pending = Queue.items().filter(x => x.action === 'saveState').length;
    let net;
    if (!Api.online) net = `<span class="pill off">● غير متصل${pending ? ' — حفظ بانتظار الرفع' : ''}</span>`;
    else if (pending) net = `<span class="pill warn">● جارٍ رفع الحفظ…</span>`;
    else net = `<span class="pill on">● متصل${Api.url === 'demo' ? ' (تجريبي)' : ''}</span>`;
    let lock = '';
    if (Sync.editing) lock = `<span class="pill edit">✎ التعديل مفتوح على هذا الجهاز</span>`;
    else if (Sync.lock && !Sync.lock.mine) lock = `<span class="pill lock" title="التعديل مفتوح على جهاز آخر">🔒 <span class="pl-t">التعديل مفتوح على الجهاز الآخر${Sync.lock.by ? ': ' + U.esc(Sync.lock.by) : ''}</span></span>`;
    st.innerHTML = net + lock + (Guard.active() && Guard.unlocked() ? `<button class="pill head" id="b-headlock" title="إخفاء صفحات المراقبين الآن">${icon('lock')} قفل صفحات الرئيس</button>` : '');
    const hl = U.$('#b-headlock'); if (hl) hl.onclick = () => Guard.lock();

    const acts = U.$('#edit-actions');
    if (Sync.editing) {
      acts.innerHTML = `<button class="btn" id="b-undo" ${App.undoStack.length ? '' : 'disabled'} title="تراجع عن آخر تعديل">↶ تراجع${App.undoStack.length ? ' (' + App.undoStack.length + ')' : ''}</button>
        <button class="btn ghost" id="b-cancel">إلغاء</button>
        <button class="btn primary" id="b-save">💾 حفظ${Sync.changes.length ? ' (' + Sync.changes.length + ')' : ''}</button>`;
      U.$('#b-undo').onclick = () => App.undo();
      U.$('#b-save').onclick = () => Sync.save();
      U.$('#b-cancel').onclick = async () => {
        if (!Sync.changes.length || await UI.confirm('ستُلغى كل التعديلات غير المحفوظة.', 'إلغاء التعديل', 'إلغاء التعديلات', true)) Sync.cancelEdit();
      };
    } else {
      acts.innerHTML = `<button class="btn primary" id="b-edit">✎ بدء التعديل</button>`;
      U.$('#b-edit').onclick = () => Sync.startEdit().then(() => App.render());
    }
  },
};

// تثبيت الموقع كتطبيق على الهاتف (PWA)
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
  window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
}

document.addEventListener('DOMContentLoaded', () => {
  U.$('#b-show').onclick = () => Slideshow.show();
  Mobile.init();
  Guard.init();
  App.init().catch(e => Reporter.error('App.init', e));
});
