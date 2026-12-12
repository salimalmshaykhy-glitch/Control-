/* واجهة التطبيق على الهاتف: شريط تنقل سفلي، نوافذ منزلقة من الأسفل، زر الرجوع، السحب للتحديث، التثبيت.
   تعمل فقط عندما تكون الشاشة بعرض هاتف؛ الحاسوب لا يتغير. */
'use strict';

const Mobile = {
  mq: window.matchMedia('(max-width: 760px)'),
  TABS: [['dashboard', 'الرئيسية'], ['schedule', 'التوزيع'], ['progress', 'الإنجاز'], ['screens', 'الشاشات']],
  layers: 0,        // عدد النوافذ المفتوحة المسجّلة في سجل الرجوع
  skipPop: 0,       // رجوع نفّذناه نحن (لا يغلق شيئاً)

  get on() { return Mobile.mq.matches; },

  init() {
    const apply = () => document.body.classList.toggle('phone', Mobile.on);
    apply();
    Mobile.mq.addEventListener ? Mobile.mq.addEventListener('change', apply) : Mobile.mq.addListener(apply);
    Mobile.buildTabbar();
    Mobile.watchModals();
    Mobile.pullToRefresh();
    window.addEventListener('popstate', Mobile.onPop);
    // تأثير اهتزاز خفيف عند رسائل النجاح
    const toast = UI.toast;
    UI.toast = (msg, kind) => { if (kind === 'ok') Mobile.buzz(12); return toast.call(UI, msg, kind); };
  },

  buzz(ms) { if (Mobile.on && navigator.vibrate) try { navigator.vibrate(ms || 10); } catch (e) { /* */ } },

  /** على الهاتف: كل صف في الجداول العريضة يصبح بطاقة، وكل خانة تحمل اسم عمودها */
  CARD_TABLES: '.view-reports table.tbl.stats-tbl, .view-staff table.tbl.edit, .view-exams table.tbl.edit, .view-committees table.tbl.edit, table.progress-tbl',
  cardify(root) {
    if (!Mobile.on) return;
    U.$$(Mobile.CARD_TABLES, root).forEach(t => {
      t.classList.add('mcards');
      const heads = U.$$('thead th', t).map(th => th.textContent.trim());
      U.$$('tbody tr', t).forEach(tr => U.$$(':scope > td', tr).forEach((td, i) => { if (heads[i]) td.dataset.l = heads[i]; else td.classList.add('nol'); }));
    });
  },

  /* ---------- شريط التنقل السفلي ---------- */
  buildTabbar() {
    const bar = document.createElement('nav');
    bar.id = 'tabbar';
    bar.className = 'tabbar';
    bar.innerHTML = Mobile.TABS.map(([v, l]) => `<a href="#${v}" data-v="${v}">${icon(v)}<span>${l}</span></a>`).join('')
      + `<button type="button" data-v="more" id="tab-more">${icon('more')}<span>المزيد</span></button>`;
    document.querySelector('.main-area').appendChild(bar);
    bar.addEventListener('click', e => {
      const a = e.target.closest('[data-v]');
      if (!a) return;
      Mobile.buzz(8);
      if (a.dataset.v === 'more') { e.preventDefault(); Mobile.openMore(); }
      else if (location.hash === '#' + a.dataset.v) { e.preventDefault(); window.scrollTo({ top: 0, behavior: 'smooth' }); }
    });
  },

  /** يُستدعى بعد كل عرض لصفحة: تمييز التبويب الحالي */
  sync(view) {
    const inTabs = Mobile.TABS.some(t => t[0] === view);
    U.$$('#tabbar [data-v]').forEach(a => a.classList.toggle('active', a.dataset.v === view || (a.dataset.v === 'more' && !inTabs)));
  },

  /** لوحة «المزيد»: بقية الصفحات بأيقونات كبيرة */
  openMore() {
    const rest = NAV.filter(([v]) => !Mobile.TABS.some(t => t[0] === v));
    const body = `<div class="more-grid">${rest.map(([v, l]) => `<a href="#${v}" class="more-item ${App.view === v ? 'on' : ''} ${Guard.isProtected(v) && Guard.locked() ? 'locked' : ''}" data-go="${v}">
        <span class="more-ico">${icon(v)}</span><span>${U.esc(l)}</span></a>`).join('')}
      <button class="more-item" data-go="__show"><span class="more-ico">${icon('screens')}</span><span>شاشة العرض</span></button>
      ${Mobile.canInstall() ? `<button class="more-item" data-go="__install"><span class="more-ico">${icon('install')}</span><span>تثبيت التطبيق</span></button>` : ''}
      <button class="more-item danger" data-go="__logout"><span class="more-ico">${icon('logout')}</span><span>تسجيل الخروج</span></button></div>
      <p class="more-dev muted small">${U.esc(Api.deviceName || '')} · الإصدار ${APP_VERSION}</p>`;
    UI.modal({
      title: 'كل الصفحات', body, buttons: [],
      onOpen: (w, close) => w.addEventListener('click', e => {
        const a = e.target.closest('[data-go]');
        if (!a) return;
        e.preventDefault();
        const g = a.dataset.go;
        // ننتقل بعد أن يُستهلك سجل الرجوع الخاص بالنافذة (وإلا ألغى الرجوعُ الانتقالَ)
        Mobile.afterPop = () => {
          if (g === '__show') Slideshow.show();
          else if (g === '__logout') U.$('#b-logout').click();
          else if (g === '__install') Mobile.install();
          else location.hash = g;
        };
        close(null);
      }),
    });
  },

  /* ---------- النوافذ: منزلقة من الأسفل + زر الرجوع + السحب للإغلاق ---------- */
  watchModals() {
    const root = U.$('#modal-root');
    new MutationObserver(muts => {
      muts.forEach(m => {
        m.addedNodes.forEach(n => { if (n.nodeType === 1 && n.classList.contains('modal-backdrop')) Mobile.onModalOpen(n); });
        m.removedNodes.forEach(n => { if (n.nodeType === 1 && n.classList.contains('modal-backdrop')) Mobile.onLayerClosed(n); });
      });
    }).observe(root, { childList: true });
  },

  onModalOpen(wrap) {
    if (!Mobile.on) return;
    const modal = wrap.querySelector('.modal');
    const head = wrap.querySelector('.modal-head');
    modal.insertAdjacentHTML('afterbegin', '<div class="sheet-grip" aria-hidden="true"></div>');
    Mobile.pushLayer(wrap);
    // الضغط خارج النافذة يغلقها
    wrap.addEventListener('click', e => { if (e.target === wrap) { const x = wrap.querySelector('[data-x]'); if (x) x.click(); } });
    Mobile.swipeToClose(modal, [modal.querySelector('.sheet-grip'), head], () => { const x = wrap.querySelector('[data-x]'); if (x) x.click(); });
  },

  /** سحب النافذة للأسفل لإغلاقها */
  swipeToClose(sheet, handles, close) {
    let y0 = null, dy = 0;
    handles.filter(Boolean).forEach(h => {
      h.addEventListener('touchstart', e => { y0 = e.touches[0].clientY; dy = 0; sheet.style.transition = 'none'; }, { passive: true });
      h.addEventListener('touchmove', e => {
        if (y0 == null) return;
        dy = Math.max(0, e.touches[0].clientY - y0);
        sheet.style.transform = `translateY(${dy}px)`;
      }, { passive: true });
      h.addEventListener('touchend', () => {
        sheet.style.transition = '';
        if (dy > 90) { sheet.style.transform = 'translateY(100%)'; setTimeout(close, 160); }
        else sheet.style.transform = '';
        y0 = null;
      });
    });
  },

  /** كل نافذة تفتح تُسجَّل في سجل المتصفح ليغلقها زر الرجوع بدل الخروج من الصفحة */
  pushLayer(node) {
    node.dataset.layer = '1';
    Mobile.layers++;
    history.pushState({ layer: Mobile.layers }, '', location.href);
  },

  /** أُغلقت نافذة بزر داخلها: نستهلك سجلها حتى لا يحتاج الرجوع ضغطتين */
  onLayerClosed(node) {
    if (node.dataset.layer !== '1' || node.dataset.popped === '1') {
      if (Mobile.afterPop) { const f = Mobile.afterPop; Mobile.afterPop = null; setTimeout(f, 0); }
      return;
    }
    Mobile.layers = Math.max(0, Mobile.layers - 1);
    Mobile.skipPop++;
    history.back();
  },

  onPop() {
    if (Mobile.skipPop) {
      Mobile.skipPop--;
      if (Mobile.afterPop) { const f = Mobile.afterPop; Mobile.afterPop = null; setTimeout(f, 0); }
      return;
    }
    const open = U.$$('[data-layer="1"]').filter(n => n.isConnected);
    const top = open[open.length - 1];
    if (!top) return;
    top.dataset.popped = '1';
    Mobile.layers = Math.max(0, Mobile.layers - 1);
    if (top.classList.contains('modal-backdrop')) { const x = top.querySelector('[data-x]'); if (x) x.click(); else top.remove(); }
    else if (top._close) top._close();
  },

  /* ---------- السحب للأسفل للتحديث ---------- */
  pullToRefresh() {
    const ind = document.createElement('div');
    ind.className = 'ptr';
    ind.innerHTML = '<span class="ptr-ico">↻</span>';
    document.body.appendChild(ind);
    let y0 = null, dy = 0, busy = false;
    const view = () => U.$('#view');
    document.addEventListener('touchstart', e => {
      if (!Mobile.on || busy || window.scrollY > 0 || U.$('.modal-backdrop') || U.$('.g-pop') || !view() || !view().contains(e.target)) { y0 = null; return; }
      if (e.target.closest('.g-wrap, .tbl-wrap, .day-tabs, input, textarea, select')) { y0 = null; return; }
      y0 = e.touches[0].clientY; dy = 0;
    }, { passive: true });
    document.addEventListener('touchmove', e => {
      if (y0 == null) return;
      dy = e.touches[0].clientY - y0;
      if (dy <= 0 || window.scrollY > 0) { ind.style.opacity = 0; return; }
      const d = Math.min(dy * .5, 90);
      ind.style.opacity = Math.min(1, d / 60);
      ind.style.transform = `translate(-50%, ${d}px) rotate(${d * 4}deg)`;
      ind.classList.toggle('ready', d >= 60);
    }, { passive: true });
    document.addEventListener('touchend', async () => {
      if (y0 == null) return;
      const go = Math.min(dy * .5, 90) >= 60;
      y0 = null;
      if (!go) { ind.style.opacity = 0; ind.style.transform = ''; return; }
      busy = true;
      ind.classList.add('spin');
      Mobile.buzz(10);
      try { await Sync.pull(true); App.C = null; App.render(); App.renderStatus(); UI.toast('تم تحديث البيانات', 'ok'); }
      catch (e) { UI.toast('تعذّر التحديث — تحقق من الاتصال', 'warn'); }
      ind.classList.remove('spin', 'ready'); ind.style.opacity = 0; ind.style.transform = '';
      busy = false;
    });
  },

  /* ---------- التثبيت ---------- */
  deferred: null,
  standalone() { return window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true; },
  isIOS() { return /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1); },
  canInstall() { return !Mobile.standalone() && (Mobile.deferred || Mobile.isIOS() || Mobile.on); },
  async install() {
    if (Mobile.deferred) {
      Mobile.deferred.prompt();
      const r = await Mobile.deferred.userChoice.catch(() => null);
      Mobile.deferred = null;
      if (r && r.outcome === 'accepted') UI.toast('ثُبّت التطبيق على الشاشة الرئيسية', 'ok');
      return;
    }
    const ios = Mobile.isIOS();
    UI.modal({
      title: 'تثبيت تطبيق الكنترول',
      body: ios ? `<ol class="install-steps">
          <li>افتح الموقع في <b>Safari</b>.</li>
          <li>اضغط زر <b>المشاركة</b> <span class="ios-share">${icon('share')}</span> أسفل الشاشة.</li>
          <li>اختر <b>«إضافة إلى الشاشة الرئيسية»</b>.</li>
          <li>اضغط <b>«إضافة»</b>، فتظهر أيقونة «الكنترول» على الشاشة الرئيسية.</li></ol>`
        : `<ol class="install-steps">
          <li>افتح الموقع في <b>Chrome</b>.</li>
          <li>اضغط زر القائمة <b>⋮</b> أعلى الشاشة.</li>
          <li>اختر <b>«تثبيت التطبيق»</b> أو <b>«إضافة إلى الشاشة الرئيسية»</b>.</li></ol>`,
    });
  },
};

window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); Mobile.deferred = e; });
window.addEventListener('appinstalled', () => { Mobile.deferred = null; });
