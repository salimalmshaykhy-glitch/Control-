// الإعدادات وقائمة الإدارة
import * as store from '../store.js';
import { TYPES, TYPE_KEYS, PRICE_MODES } from '../schema.js';
import { $, $$, esc, num, toast, options, confirmBox, fmtDate } from '../util.js';
import { download } from '../excel.js';

export function renderMore(el) {
  const s = store.settings();
  el.innerHTML = `
    <div class="page-head"><h2>الإدارة</h2></div>
    <div class="menu-list">
      <a href="#/settings?tab=company"><span class="ic">🏢</span><div>بيانات المنشأة<small>${esc(s.nameAr || 'الاسم، الشعار، السجل التجاري، الرقم الضريبي')}</small></div></a>
      <a href="#/items"><span class="ic">🥤</span><div>الأصناف والأسعار<small>${store.items(true).length} صنف نشط</small></div></a>
      <a href="#/parties?kind=customer"><span class="ic">👥</span><div>الزبائن<small>${store.parties('customer').length} زبون</small></div></a>
      <a href="#/parties?kind=supplier"><span class="ic">🚚</span><div>الموردون<small>${store.parties('supplier').length} مورد</small></div></a>
    </div>
    <div class="menu-list">
      <a href="#/settings?tab=tax"><span class="ic">🧮</span><div>الضريبة<small>${s.vatEnabled ? `مفعّلة ${s.vatRate}% — ${s.priceMode === 'inclusive' ? 'شاملة' : 'غير شاملة'}` : 'غير مفعّلة'}</small></div></a>
      <a href="#/settings?tab=numbering"><span class="ic">#️⃣</span><div>ترقيم الفواتير<small>البادئات وأرقام البداية</small></div></a>
      <a href="#/settings?tab=sync"><span class="ic">☁️</span><div>الربط مع Google Sheets<small>${store.getConn().url ? 'مربوط' : 'غير مربوط — البيانات محفوظة على هذا الجهاز فقط'}</small></div></a>
      <a href="#/settings?tab=backup"><span class="ic">💾</span><div>النسخ الاحتياطي<small>تصدير واستيراد ملف JSON</small></div></a>
    </div>`;
}

const TABS = { company: 'المنشأة', tax: 'الضريبة', numbering: 'الترقيم', sync: 'Google Sheets', backup: 'نسخ احتياطي' };

export function renderSettings(el, { query }) {
  const tab = TABS[query.tab] ? query.tab : 'company';
  el.innerHTML = `
    <div class="page-head"><h2>الإعدادات</h2></div>
    <div class="seg" style="margin-bottom:.8rem">${Object.entries(TABS).map(([k, v]) => `<a href="#/settings?tab=${k}" class="${k === tab ? 'on' : ''}">${v}</a>`).join('')}</div>
    <div id="tab"></div>`;
  ({ company, tax, numbering, sync, backup })[tab]($('#tab', el));
}

// ---------- بيانات المنشأة ----------
function company(el) {
  const s = store.settings();
  let logo = s.logo;
  el.innerHTML = `
    <form class="card grid" id="f">
      <div class="row" style="align-items:flex-start;gap:1rem">
        <div class="logo-prev" id="logo-prev">${logo ? `<img src="${logo}" alt="">` : '<span class="muted small">الشعار</span>'}</div>
        <div class="grid" style="flex:1">
          <label class="btn soft sm" style="width:max-content">اختيار شعار<input type="file" accept="image/*" id="logo" hidden></label>
          <button type="button" class="btn ghost sm" id="rm-logo" style="width:max-content">إزالة الشعار</button>
          <span class="muted small">يُصغَّر تلقائيًا ليُحفظ في Google Sheets.</span>
        </div>
      </div>
      <label class="field">اسم المنشأة بالعربية <input name="nameAr" value="${esc(s.nameAr)}"></label>
      <label class="field">اسم المنشأة بالإنجليزية <input name="nameEn" value="${esc(s.nameEn)}" dir="ltr"></label>
      <div class="grid two">
        <label class="field">العنوان <input name="addressAr" value="${esc(s.addressAr)}" placeholder="مثال: صحار، سلطنة عُمان"></label>
        <label class="field">العنوان بالإنجليزية <input name="addressEn" value="${esc(s.addressEn)}" dir="ltr" placeholder="Sohar, Sultanate of Oman"></label>
      </div>
      <div class="grid two">
        <label class="field">ص.ب <input name="poBox" value="${esc(s.poBox)}" class="num-in"></label>
        <label class="field">الرمز البريدي <input name="postalCode" value="${esc(s.postalCode)}" class="num-in"></label>
      </div>
      <label class="field">الهاتف <input name="phone" value="${esc(s.phone)}" inputmode="tel" class="num-in"></label>
      <div class="grid two">
        <label class="field">السجل التجاري <input name="crNo" value="${esc(s.crNo)}" class="num-in"></label>
        <label class="field">الرقم الضريبي <input name="vatNo" value="${esc(s.vatNo)}" class="num-in"></label>
      </div>
      <label class="field">العملة (تظهر في الفاتورة) <input name="currency" value="${esc(s.currency)}"></label>
      <div class="grid two">
        <label class="field">ملاحظة أسفل الفاتورة <input name="footerNote" value="${esc(s.footerNote)}"></label>
        <label class="field">الملاحظة بالإنجليزية <input name="footerNoteEn" value="${esc(s.footerNoteEn)}" dir="ltr"></label>
      </div>
      <label class="field">لغة الفاتورة الافتراضية عند العرض <select name="printLang">${options([['ar', 'العربية'], ['en', 'English']], s.printLang)}</select></label>
      <div class="actions"><button class="btn">حفظ</button></div>
    </form>`;
  $('#logo', el).onchange = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      logo = await shrinkImage(file);
      $('#logo-prev', el).innerHTML = `<img src="${logo}" alt="">`;
    } catch { toast('تعذر قراءة الصورة', 'err'); }
  };
  $('#rm-logo', el).onclick = () => { logo = ''; $('#logo-prev', el).innerHTML = '<span class="muted small">الشعار</span>'; };
  $('#f', el).onsubmit = (e) => {
    e.preventDefault();
    const f = e.target;
    const patch = { logo };
    ['nameAr', 'nameEn', 'addressAr', 'addressEn', 'poBox', 'postalCode', 'phone', 'crNo', 'vatNo', 'currency', 'footerNote', 'footerNoteEn', 'printLang'].forEach((k) => (patch[k] = f[k].value.trim()));
    store.saveSettings(patch);
    toast('تم حفظ بيانات المنشأة');
  };
}

/** تصغير الشعار إلى Data URL أقل من ~45 ألف حرف (حد خلية Google Sheets 50 ألف) */
function shrinkImage(file) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      let size = 320;
      for (let attempt = 0; attempt < 8; attempt++) {
        const scale = Math.min(1, size / Math.max(img.width, img.height));
        const c = document.createElement('canvas');
        c.width = Math.round(img.width * scale);
        c.height = Math.round(img.height * scale);
        const ctx = c.getContext('2d');
        ctx.drawImage(img, 0, 0, c.width, c.height);
        let url = c.toDataURL('image/png');
        if (url.length > 45000) {
          const c2 = document.createElement('canvas');
          c2.width = c.width; c2.height = c.height;
          const x = c2.getContext('2d');
          x.fillStyle = '#fff'; x.fillRect(0, 0, c2.width, c2.height); x.drawImage(c, 0, 0);
          url = c2.toDataURL('image/jpeg', 0.85);
        }
        if (url.length <= 45000) return resolve(url);
        size = Math.round(size * 0.75);
      }
      reject(new Error('too big'));
    };
    img.onerror = reject;
    img.src = URL.createObjectURL(file);
  });
}

// ---------- الضريبة ----------
function tax(el) {
  const s = store.settings();
  el.innerHTML = `
    <form class="card grid" id="f">
      <label class="check"><input type="checkbox" name="vatEnabled" ${s.vatEnabled ? 'checked' : ''}> تفعيل ضريبة القيمة المضافة</label>
      <label class="field">النسبة % <input name="vatRate" inputmode="decimal" class="num-in" value="${num(s.vatRate)}"></label>
      <fieldset style="border:0;padding:0;margin:0" class="grid">
        <legend class="muted small" style="margin-bottom:.3rem">طريقة التسعير</legend>
        ${Object.entries(PRICE_MODES).map(([k, v]) => `<label class="check"><input type="radio" name="priceMode" value="${k}" ${s.priceMode === k ? 'checked' : ''}> ${v}</label>`).join('')}
      </fieldset>
      <div class="help">
        • هذه الإعدادات هي الافتراضية لكل فاتورة جديدة، ويمكن تغييرها داخل أي فاتورة دون أن يتغير الإعداد العام.<br>
        • الحالة الضريبية لكل صنف (خاضع / نسبة صفرية / معفى) تُضبط من <a href="#/items">صفحة الأصناف</a>.<br>
        • تغيير هذه الإعدادات لا يعدّل الفواتير المحفوظة سابقًا.
      </div>
      <div class="actions"><button class="btn">حفظ</button></div>
    </form>`;
  $('#f', el).onsubmit = (e) => {
    e.preventDefault();
    const f = e.target;
    store.saveSettings({ vatEnabled: f.vatEnabled.checked, vatRate: num(f.vatRate.value), priceMode: f.priceMode.value });
    toast('تم حفظ إعدادات الضريبة');
  };
}

// ---------- الترقيم ----------
function numbering(el) {
  const s = store.settings();
  el.innerHTML = `
    <form class="card grid" id="f">
      <div class="table-wrap"><table class="tbl">
        <thead><tr><th>النوع</th><th>البادئة</th><th>يبدأ من</th><th>الرقم التالي</th></tr></thead>
        <tbody>${TYPE_KEYS.map((t) => `<tr>
          <td>${TYPES[t].label}</td>
          <td><input name="prefix_${t}" value="${esc(s['prefix_' + t])}" class="num-in" style="max-width:90px"></td>
          <td><input name="start_${t}" value="${num(s['start_' + t])}" inputmode="numeric" class="num-in" style="max-width:90px"></td>
          <td class="num">${esc(store.nextNumber(t).number)}</td></tr>`).join('')}</tbody>
      </table></div>
      <label class="field">عدد الخانات <input name="numberPad" value="${num(s.numberPad)}" inputmode="numeric" class="num-in" style="max-width:90px"></label>
      <p class="muted small">الترقيم مستقل لكل نوع. "يبدأ من" مفيد عند الانتقال من قالب Excel لمتابعة آخر رقم. الفواتير المحفوظة تحتفظ بأرقامها.</p>
      <div class="actions"><button class="btn">حفظ</button></div>
    </form>`;
  $('#f', el).onsubmit = (e) => {
    e.preventDefault();
    const f = e.target;
    const patch = { numberPad: Math.min(8, Math.max(1, num(f.numberPad.value) || 4)) };
    TYPE_KEYS.forEach((t) => {
      patch['prefix_' + t] = f['prefix_' + t].value.trim();
      patch['start_' + t] = Math.max(1, Math.floor(num(f['start_' + t].value)) || 1);
    });
    store.saveSettings(patch);
    toast('تم حفظ إعدادات الترقيم');
    numbering(el);
  };
}

// ---------- Google Sheets ----------
export function sync(el) {
  const c = store.getConn();
  const st = store.sync;
  el.innerHTML = `
    <form class="card grid" id="f">
      <label class="field">رابط Web App (ينتهي بـ /exec) <input name="url" value="${esc(c.url)}" dir="ltr" placeholder="https://script.google.com/macros/s/…/exec"></label>
      <label class="field">الرمز السري (Token) <input name="token" value="${esc(c.token)}" dir="ltr" type="password" autocomplete="off"></label>
      <div class="actions" style="margin-top:0">
        <button class="btn">حفظ واختبار الاتصال</button>
        ${c.url ? '<button type="button" class="btn soft" id="sync">مزامنة الآن</button>' : ''}
        ${c.url ? '<button type="button" class="btn ghost danger" id="unlink">فك الربط</button>' : ''}
      </div>
      <p class="small ${st.error ? 'neg' : 'muted'}">
        ${st.error ? 'آخر خطأ: ' + esc(st.error) : ''}
        ${st.lastSync ? `<br>آخر مزامنة: ${new Date(st.lastSync).toLocaleString('ar-OM')}` : ''}
        ${st.pending ? `<br>عمليات بانتظار الإرسال: ${st.pending}` : ''}
      </p>
    </form>
    <div class="card help desktop-only">
      <b>خطوات الربط (مرة واحدة):</b>
      <ol>
        <li>أنشئ ملف Google Sheets جديدًا، ثم من القائمة: <b>الإضافات ← Apps Script</b>.</li>
        <li>الصق محتوى الملف <code>apps-script/Code.gs</code> من المستودع واحفظ.</li>
        <li>شغّل الدالة <code>setup</code> مرة واحدة ووافق على الصلاحيات — ستُنشأ الأوراق ويظهر الرمز السري في السجل (Execution log).</li>
        <li><b>نشر ← نشر جديد ← تطبيق ويب</b>: التنفيذ باسم "أنا"، والوصول "أي شخص" (Anyone). انسخ الرابط.</li>
        <li>الصق الرابط والرمز هنا واضغط حفظ. عند أول ربط تُرفع بياناتك المحلية تلقائيًا إلى الشيت.</li>
      </ol>
      يعمل التطبيق دون اتصال، وتُرسل التغييرات المعلّقة عند عودة الإنترنت.
    </div>
    ${c.url && !document.body.dataset.mode ? `<div class="card" id="phone-app">
      <h3>📱 تطبيق الهاتف لإدخال البيانات</h3>
      <p class="muted small" style="margin-top:0">افتح هذا الرابط على الهاتف (أو امسح الرمز) ليُضبط الاتصال تلقائيًا، ثم أضفه إلى الشاشة الرئيسية. كل ما يُدخل في الهاتف يظهر هنا تلقائيًا والعكس.</p>
      <div class="row" style="align-items:flex-start;gap:1rem">
        <div id="qr" class="logo-prev" style="width:170px;height:170px"></div>
        <div class="grid" style="flex:1;min-width:200px">
          <input id="app-link" readonly dir="ltr" value="${esc(phoneLink(c))}">
          <div class="row"><button type="button" class="btn soft sm" id="copy-link">نسخ الرابط</button>
          <a class="btn ghost sm" href="${esc(phoneLink(c))}" target="_blank" rel="noopener">فتح التطبيق</a></div>
          <p class="small neg" style="margin:0">⚠️ الرابط يحتوي الرمز السري؛ أرسله فقط لمن يُسمح له بإدخال الفواتير.</p>
        </div>
      </div>
    </div>` : ''}
    ${c.url && !document.body.dataset.mode ? `<div class="card"><h3>أدوات متقدمة</h3>
      <p class="muted small">رفع كل البيانات المحلية يستبدل محتوى الشيت بالكامل بما في هذا الجهاز.</p>
      <button class="btn ghost danger sm" id="push">رفع كل البيانات المحلية واستبدال الشيت</button></div>` : ''}`;

  if ($('#qr', el)) drawQR($('#qr', el), phoneLink(c));
  $('#copy-link', el)?.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText($('#app-link', el).value); toast('تم نسخ الرابط'); }
    catch { $('#app-link', el).select(); toast('انسخ الرابط يدويًا'); }
  });
  $('#f', el).onsubmit = async (e) => {
    e.preventDefault();
    const f = e.target;
    store.setConn(f.url.value, f.token.value);
    if (!f.url.value.trim()) { toast('تم الحفظ — العمل محليًا'); return; }
    try {
      const r = await store.testConnection();
      toast(`تم الاتصال بنجاح: ${r.name || 'Google Sheets'}`);
      await store.syncNow();
      toast('تمت المزامنة');
    } catch (err) { toast(err.message, 'err'); }
    sync(el);
  };
  $('#sync', el)?.addEventListener('click', async () => {
    try { await store.syncNow(); toast('تمت المزامنة'); } catch (err) { toast(err.message, 'err'); }
    sync(el);
  });
  $('#unlink', el)?.addEventListener('click', async () => {
    if (!(await confirmBox('فك الربط؟ ستبقى البيانات على هذا الجهاز.', 'فك الربط'))) return;
    store.setConn('', '');
    sync(el);
  });
  $('#push', el)?.addEventListener('click', async () => {
    if (!(await confirmBox('سيتم استبدال كل بيانات الشيت بالبيانات الموجودة على هذا الجهاز. متابعة؟', 'رفع واستبدال'))) return;
    try { await store.pushAll(); toast('تم رفع البيانات'); } catch (err) { toast(err.message, 'err'); }
  });
}

/** رابط تطبيق الهاتف مع بيانات الاتصال (في الجزء بعد # فلا يُرسل لأي خادم) */
function phoneLink(c) {
  const base = new URL('app/', location.href.split('#')[0]).href;
  return `${base}#/setup?u=${encodeURIComponent(c.url)}&t=${encodeURIComponent(c.token)}`;
}

/** رمز QR يُولَّد داخل المتصفح (لا يُرسل الرابط لأي خدمة خارجية) */
const QR_LIB = 'https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.min.js';
function drawQR(box, text) {
  const go = () => {
    const qr = window.qrcode(0, 'M');
    qr.addData(text);
    qr.make();
    box.innerHTML = qr.createSvgTag({ cellSize: 4, margin: 2, scalable: true });
  };
  if (window.qrcode) return go();
  const sc = document.createElement('script');
  sc.src = QR_LIB;
  sc.onload = go;
  sc.onerror = () => { box.innerHTML = '<span class="muted small">تعذر إنشاء الرمز — استخدم الرابط</span>'; };
  document.head.appendChild(sc);
}

// ---------- النسخ الاحتياطي ----------
function backup(el) {
  el.innerHTML = `
    <div class="card grid">
      <p class="muted small" style="margin:0">ملف JSON يحتوي كل البيانات (الإعدادات، الأصناف، الأطراف، الفواتير والدفعات).</p>
      <button class="btn" id="exp">⬇︎ تنزيل نسخة احتياطية</button>
      <label class="btn ghost">⬆︎ استيراد نسخة احتياطية<input type="file" accept=".json,application/json" id="imp" hidden></label>
      <p class="muted small" style="margin:0">الاستيراد يستبدل البيانات على هذا الجهاز. إن كان الربط مع Google Sheets مفعّلًا استخدم بعده "رفع كل البيانات المحلية" من تبويب Google Sheets.</p>
    </div>`;
  $('#exp', el).onclick = () => download(new Blob([store.exportBackup()], { type: 'application/json' }), `fawater-backup-${new Date().toISOString().slice(0, 10)}.json`);
  $('#imp', el).onchange = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    if (!(await confirmBox('استبدال كل البيانات المحلية بمحتوى الملف؟', 'استيراد'))) return;
    try { store.importBackup(await file.text()); toast('تم الاستيراد'); } catch (err) { toast(err.message, 'err'); }
  };
}
