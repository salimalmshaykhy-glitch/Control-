/* رمز رئيس الكنترول: يحجب صفحات المراقبين والأنصبة بعد التوزيع عن بقية مستخدمي الموقع.
 * الرمز يُحفظ مشفّراً (PBKDF2-SHA256 مع ملح عشوائي)، ولا يُحفظ نصاً صريحاً.
 * الفتح يخص هذا الجهاز وهذه الجلسة فقط، ويُقفل تلقائياً بعد 10 دقائق دون استخدام. */
'use strict';

const Guard = {
  /** الصفحات المحجوبة: التوزيع، التقارير والأنصبة، التخطيط، الكادر، الإعفاءات */
  PROTECTED: ['schedule', 'grid', 'reports', 'planning', 'staff', 'exemptions'],
  IDLE_MS: 10 * 60 * 1000,
  ITER: 120000,
  KEY: 'ctl_head_unlock',
  last: Date.now(),
  fails: 0,
  blockedUntil: 0,

  sec() { return (App.state && App.state.security) || {}; },
  /** هل الرمز معيَّن؟ */
  hasPin() { return !!Guard.sec().pinHash; },
  /** الحجب يعمل عند وجود رمز وبعد توليد التوزيع */
  active() { return Guard.hasPin() && !!(App.state && App.state.assignments && App.state.assignments.length); },
  unlocked() {
    try {
      const v = JSON.parse(sessionStorage.getItem(Guard.KEY) || 'null');
      return !!v && v.h === Guard.sec().pinHash && Date.now() - Guard.last < Guard.IDLE_MS;
    } catch (e) { return false; }
  },
  locked() { return Guard.active() && !Guard.unlocked(); },
  isProtected(view) { return Guard.PROTECTED.includes(view); },

  async hash(pin, salt) {
    if (!(window.crypto && crypto.subtle)) throw new Error('المتصفح لا يدعم التشفير. افتح الموقع من رابطه الآمن (https).');
    const enc = new TextEncoder();
    const key = await crypto.subtle.importKey('raw', enc.encode(String(pin)), 'PBKDF2', false, ['deriveBits']);
    const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode(salt), iterations: Guard.ITER }, key, 256);
    return Array.from(new Uint8Array(bits)).map(b => b.toString(16).padStart(2, '0')).join('');
  },
  newSalt() { const a = new Uint8Array(16); crypto.getRandomValues(a); return Array.from(a).map(b => b.toString(16).padStart(2, '0')).join(''); },

  async check(pin) {
    const s = Guard.sec();
    if (!s.pinHash) return true;
    return (await Guard.hash(pin, s.pinSalt)) === s.pinHash;
  },

  /** يحاول الفتح. يعيد نصاً بالخطأ أو '' عند النجاح */
  async tryUnlock(pin) {
    if (Date.now() < Guard.blockedUntil) return `محاولات كثيرة. انتظر ${Math.ceil((Guard.blockedUntil - Date.now()) / 1000)} ثانية.`;
    if (!pin) return 'اكتب الرمز.';
    let ok;
    try { ok = await Guard.check(pin); } catch (e) { return e.message; }
    if (!ok) {
      Guard.fails++;
      if (Guard.fails >= 5) { Guard.fails = 0; Guard.blockedUntil = Date.now() + 60000; return 'رمز غير صحيح. أُوقفت المحاولات دقيقة واحدة.'; }
      return 'رمز غير صحيح.';
    }
    Guard.fails = 0;
    Guard.last = Date.now();
    sessionStorage.setItem(Guard.KEY, JSON.stringify({ h: Guard.sec().pinHash }));
    return '';
  },

  lock() {
    sessionStorage.removeItem(Guard.KEY);
    App.renderStatus();
    App.render();
  },

  /** قبل إجراء حساس (طباعة كشف، نسخة احتياطية): يطلب الرمز إن لزم. يعيد true عند السماح */
  async require() {
    if (!Guard.locked()) { Guard.last = Date.now(); return true; }
    const w = await UI.modal({
      title: 'رمز رئيس الكنترول',
      body: `<p class="muted">هذا الإجراء يعرض أسماء المراقبين، وهو خاص برئيس الكنترول أو من يفوّضه.</p>
        <form onsubmit="return false"><input type="password" name="pin" dir="ltr" autocomplete="off" placeholder="الرمز" class="pin-in"></form><p class="err pin-err"></p>`,
      buttons: [{ id: null, label: 'إلغاء' }, {
        id: 'ok', label: 'فتح', cls: 'primary',
        validate: async m => {
          const err = await Guard.tryUnlock(m.querySelector('[name=pin]').value);
          m.querySelector('.pin-err').textContent = err;
          return !err;
        },
      }],
      onOpen: m => m.querySelector('[name=pin]').addEventListener('keydown', e => { if (e.key === 'Enter') m.querySelector('.modal-foot .primary').click(); }),
    });
    if (w === 'ok') { App.renderStatus(); return true; }
    return false;
  },

  /** شاشة القفل بدل محتوى الصفحة */
  screen(el, view) {
    const label = (NAV.find(n => n[0] === view) || [])[1] || '';
    el.innerHTML = `
    <div class="card lock-card">
      <div class="lock-ic">${icon('lock')}</div>
      <h3>${U.esc(label)} — خاصة برئيس الكنترول</h3>
      <p class="muted">تعرض هذه الصفحة أسماء المراقبين وأنصبتهم وتوزيعهم القادم، ولا تُفتح إلا برمز رئيس الكنترول أو من يفوّضه.</p>
      <form class="pin-form" onsubmit="return false">
        <input type="password" id="pin-in" dir="ltr" autocomplete="off" placeholder="الرمز" class="pin-in">
        <button class="btn primary" id="pin-go">فتح</button>
      </form>
      <p class="err" id="pin-err"></p>
      <p class="muted small">يبقى الفتح على هذا الجهاز فقط، ويُقفل تلقائياً بعد 10 دقائق دون استخدام أو عند إغلاق الموقع.</p>
    </div>`;
    const go = async () => {
      const b = U.$('#pin-go', el); b.disabled = true;
      const err = await Guard.tryUnlock(U.$('#pin-in', el).value);
      b.disabled = false;
      if (err) { U.$('#pin-err', el).textContent = err; U.$('#pin-in', el).select(); return; }
      App.renderStatus(); App.render();
    };
    U.$('#pin-go', el).onclick = go;
    U.$('#pin-in', el).addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); go(); } });
    setTimeout(() => { const i = U.$('#pin-in', el); if (i) i.focus(); }, 50);
  },

  /** بطاقة الإعدادات: تعيين/تغيير/إلغاء الرمز */
  settingsCard() {
    const on = Guard.hasPin();
    return `<div class="card"><h3>${icon('lock')} رمز رئيس الكنترول</h3>
      <p class="muted">يحجب عن بقية مستخدمي الموقع — بعد توزيع المعلمين على اللجان — صفحات:
        <b>${Guard.PROTECTED.map(v => (NAV.find(n => n[0] === v) || [])[1]).join('، ')}</b>،
        وطباعة الكشوف والنسخة الاحتياطية. تبقى بقية الصفحات متاحة للجميع.</p>
      <p>الحالة: ${on ? `<span class="badge ok">مفعّل</span> ${Guard.active() ? '' : '<span class="muted">— يبدأ الحجب بعد توليد التوزيع</span>'}` : '<span class="badge">غير مفعّل</span>'}</p>
      <div class="row-btns">
        ${on ? `<button class="btn" data-act="pinChange">تغيير الرمز</button><button class="btn danger" data-act="pinRemove">إلغاء الرمز</button>`
          : `<button class="btn primary" data-act="pinSet">تعيين الرمز</button>`}
      </div></div>`;
  },

  settingsActs() {
    const save = async (pin, label) => {
      const salt = Guard.newSalt();
      const h = await Guard.hash(pin, salt);
      const ok = await App.mutate(label, st => { st.security = { pinHash: h, pinSalt: salt }; });
      if (ok !== false) { sessionStorage.setItem(Guard.KEY, JSON.stringify({ h })); Guard.last = Date.now(); App.renderStatus(); App.render(); UI.toast('تم. لا تنسَ الضغط على «حفظ».', 'ok'); }
    };
    const ask = async (title, withOld) => {
      const r = await UI.form(title, [
        ...(withOld ? [{ name: 'old', label: 'الرمز الحالي', type: 'password', required: true, dir: 'ltr' }] : []),
        { name: 'pin', label: 'الرمز الجديد (6 خانات على الأقل)', type: 'password', required: true, dir: 'ltr' },
        { name: 'pin2', label: 'تأكيد الرمز الجديد', type: 'password', required: true, dir: 'ltr' },
      ]);
      if (!r) return null;
      if (withOld && !(await Guard.check(r.old))) { UI.alert('الرمز الحالي غير صحيح.'); return null; }
      if (r.pin.length < 6) { UI.alert('الرمز قصير. استخدم 6 خانات على الأقل.'); return null; }
      if (r.pin !== r.pin2) { UI.alert('الرمزان غير متطابقين.'); return null; }
      return r.pin;
    };
    return {
      pinSet: async () => { const p = await ask('تعيين رمز رئيس الكنترول', false); if (p) save(p, 'تعيين رمز رئيس الكنترول'); },
      pinChange: async () => { const p = await ask('تغيير رمز رئيس الكنترول', true); if (p) save(p, 'تغيير رمز رئيس الكنترول'); },
      pinRemove: async () => {
        const r = await UI.form('إلغاء رمز رئيس الكنترول', [{ name: 'old', label: 'الرمز الحالي', type: 'password', required: true, dir: 'ltr' }], 'إلغاء الرمز');
        if (!r) return;
        if (!(await Guard.check(r.old))) return UI.alert('الرمز غير صحيح.');
        App.mutate('إلغاء رمز رئيس الكنترول', st => { st.security = { pinHash: '', pinSalt: '' }; });
      },
    };
  },

  init() {
    ['mousemove', 'keydown', 'touchstart', 'click', 'scroll'].forEach(ev =>
      document.addEventListener(ev, () => { if (Guard.unlocked()) Guard.last = Date.now(); }, { passive: true, capture: true }));
    // قفل تلقائي بعد الخمول
    setInterval(() => {
      if (!Guard.active() || sessionStorage.getItem(Guard.KEY) == null) return;
      if (Date.now() - Guard.last >= Guard.IDLE_MS) Guard.lock();
    }, 20000);
  },
};
