// الإعدادات وقائمة الإدارة
import { t, locale } from '../i18n.js';
import { langCard, bindLangCard } from './shared.js';
import * as store from '../store.js';
import { TYPES, TYPE_KEYS, PRICE_MODES } from '../schema.js';
import { $, $$, esc, num, toast, options, confirmBox, fmtDate } from '../util.js';
import { download } from '../excel.js';

export function renderMore(el) {
  const s = store.settings();
  el.innerHTML = `
    <div class="page-head"><h2>${t('الإدارة')}</h2></div>
    <div class="menu-list">
      <a href="#/settings?tab=company"><span class="ic">🏢</span><div>${t('بيانات المنشأة')}<small>${esc(s.nameAr || t('الاسم، الشعار، السجل التجاري، الرقم الضريبي'))}</small></div></a>
      <a href="#/items"><span class="ic">🥤</span><div>${t('الأصناف والأسعار')}<small>${t('{n} صنف نشط', { n: store.items(true).length })}</small></div></a>
      <a href="#/parties?kind=customer"><span class="ic">👥</span><div>${t('الزبائن')}<small>${t('{n} زبون', { n: store.parties('customer').length })}</small></div></a>
      <a href="#/parties?kind=supplier"><span class="ic">🚚</span><div>${t('الموردون')}<small>${t('{n} مورد', { n: store.parties('supplier').length })}</small></div></a>
    </div>
    <div class="menu-list">
      <a href="#/settings?tab=tax"><span class="ic">🧮</span><div>${t('الضريبة')}<small>${s.vatEnabled ? `${t('مفعّلة')} ${s.vatRate}% — ${s.priceMode === 'notice' ? t('للعلم فقط') : s.priceMode === 'inclusive' ? t('شاملة') : t('غير شاملة')}` : t('غير مفعّلة')}</small></div></a>
      <a href="#/settings?tab=numbering"><span class="ic">#️⃣</span><div>${t('ترقيم الفواتير')}<small>${t('البادئات وأرقام البداية')}</small></div></a>
      <a href="#/settings?tab=sync"><span class="ic">☁️</span><div>${t('الربط مع Google Sheets')}<small>${store.getConn().url ? t('مربوط') : t('غير مربوط — البيانات محفوظة على هذا الجهاز فقط')}</small></div></a>
      <a href="#/settings?tab=backup"><span class="ic">💾</span><div>${t('النسخ الاحتياطي')}<small>${t('تصدير واستيراد ملف JSON')}</small></div></a>
      <a href="#/settings?tab=company"><span class="ic">🌐</span><div>${t('لغة الواجهة')}<small>العربية / English</small></div></a>
    </div>`;
}

const TABS = { company: t('المنشأة'), tax: t('الضريبة'), numbering: t('الترقيم'), sync: 'Google Sheets', backup: t('نسخ احتياطي') };

export function renderSettings(el, { query }) {
  const tab = TABS[query.tab] ? query.tab : 'company';
  el.innerHTML = `
    <div class="page-head"><h2>${t('الإعدادات')}</h2></div>
    ${langCard()}
    <div class="seg" style="margin-bottom:.8rem">${Object.entries(TABS).map(([k, v]) => `<a href="#/settings?tab=${k}" class="${k === tab ? 'on' : ''}">${v}</a>`).join('')}</div>
    <div id="tab"></div>`;
  bindLangCard(el);
  ({ company, tax, numbering, sync, backup })[tab]($('#tab', el));
}

// ---------- بيانات المنشأة ----------
function company(el) {
  const s = store.settings();
  let logo = s.logo;
  el.innerHTML = `
    <form class="card grid" id="f">
      <div class="row" style="align-items:flex-start;gap:1rem">
        <div class="logo-prev" id="logo-prev">${logo ? `<img src="${logo}" alt="">` : t('<span class="muted small">الشعار</span>')}</div>
        <div class="grid" style="flex:1">
          <label class="btn soft sm" style="width:max-content">${t('اختيار شعار')}<input type="file" accept="image/*" id="logo" hidden></label>
          <button type="button" class="btn ghost sm" id="rm-logo" style="width:max-content">${t('إزالة الشعار')}</button>
          <span class="muted small">${t('يُصغَّر تلقائيًا ليُحفظ في Google Sheets.')}</span>
        </div>
      </div>
      <label class="field">${t('اسم المنشأة بالعربية')} <input name="nameAr" value="${esc(s.nameAr)}"></label>
      <label class="field">${t('اسم المنشأة بالإنجليزية')} <input name="nameEn" value="${esc(s.nameEn)}" dir="ltr"></label>
      <div class="grid two">
        <label class="field">${t('العنوان')} <input name="addressAr" value="${esc(s.addressAr)}" placeholder="${t('مثال: صحار، سلطنة عُمان')}"></label>
        <label class="field">${t('العنوان بالإنجليزية')} <input name="addressEn" value="${esc(s.addressEn)}" dir="ltr" placeholder="Sohar, Sultanate of Oman"></label>
      </div>
      <div class="grid two">
        <label class="field">${t('ص.ب')} <input name="poBox" value="${esc(s.poBox)}" class="num-in"></label>
        <label class="field">${t('الرمز البريدي')} <input name="postalCode" value="${esc(s.postalCode)}" class="num-in"></label>
      </div>
      <label class="field">${t('الهاتف')} <input name="phone" value="${esc(s.phone)}" inputmode="tel" class="num-in"></label>
      <div class="grid two">
        <label class="field">${t('السجل التجاري')} <input name="crNo" value="${esc(s.crNo)}" class="num-in"></label>
        <label class="field">${t('الرقم الضريبي')} <input name="vatNo" value="${esc(s.vatNo)}" class="num-in"></label>
      </div>
      <label class="field">${t('العملة (تظهر في الفاتورة)')} <input name="currency" value="${esc(s.currency)}"></label>
      <div class="grid two">
        <label class="field">${t('ملاحظة أسفل الفاتورة')} <input name="footerNote" value="${esc(s.footerNote)}"></label>
        <label class="field">${t('الملاحظة بالإنجليزية')} <input name="footerNoteEn" value="${esc(s.footerNoteEn)}" dir="ltr"></label>
      </div>
      <label class="field">${t('لغة الفاتورة الافتراضية عند العرض')} <select name="printLang">${options([['ar', t('العربية')], ['en', 'English']], s.printLang)}</select></label>
      <label class="field">${t('شكل الفاتورة المطبوعة')} <select name="invoiceLayout">${options([['simple', t('قائمة واحدة — الضريبة منفصلة في الأسفل')], ['detailed', t('مفصّلة — حسب الحجم مع ضريبة كل سطر')]], s.invoiceLayout || 'simple')}</select></label>
      <div class="actions"><button class="btn">${t('حفظ')}</button></div>
    </form>`;
  $('#logo', el).onchange = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      logo = await shrinkImage(file);
      $('#logo-prev', el).innerHTML = `<img src="${logo}" alt="">`;
    } catch { toast(t('تعذر قراءة الصورة'), 'err'); }
  };
  $('#rm-logo', el).onclick = () => { logo = ''; $('#logo-prev', el).innerHTML = t('<span class="muted small">الشعار</span>'); };
  $('#f', el).onsubmit = (e) => {
    e.preventDefault();
    const f = e.target;
    const patch = { logo };
    ['nameAr', 'nameEn', 'addressAr', 'addressEn', 'poBox', 'postalCode', 'phone', 'crNo', 'vatNo', 'currency', 'footerNote', 'footerNoteEn', 'printLang', 'invoiceLayout'].forEach((k) => (patch[k] = f[k].value.trim()));
    store.saveSettings(patch);
    toast(t('تم حفظ بيانات المنشأة'));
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
      <label class="check"><input type="checkbox" name="vatEnabled" ${s.vatEnabled ? 'checked' : ''}> ${t('تفعيل ضريبة القيمة المضافة')}</label>
      <label class="field">${t('النسبة %')} <input name="vatRate" inputmode="decimal" class="num-in" value="${num(s.vatRate)}"></label>
      <fieldset style="border:0;padding:0;margin:0" class="grid">
        <legend class="muted small" style="margin-bottom:.3rem">${t('طريقة التسعير')}</legend>
        ${Object.entries(PRICE_MODES).map(([k, v]) => `<label class="check"><input type="radio" name="priceMode" value="${k}" ${s.priceMode === k ? 'checked' : ''}> ${v}</label>`).join('')}
      </fieldset>
      <div class="help">
        ${t('• هذه الإعدادات هي الافتراضية لكل فاتورة جديدة، ويمكن تغييرها داخل أي فاتورة دون أن يتغير الإعداد العام.')}<br>
        ${t('• الحالة الضريبية لكل صنف (خاضع / نسبة صفرية / معفى) تُضبط من')} <a href="#/items">${t('صفحة الأصناف')}</a>.<br>
        ${t('• تغيير هذه الإعدادات لا يعدّل الفواتير المحفوظة سابقًا.')}
      </div>
      <div class="actions"><button class="btn">${t('حفظ')}</button></div>
    </form>`;
  $('#f', el).onsubmit = (e) => {
    e.preventDefault();
    const f = e.target;
    store.saveSettings({ vatEnabled: f.vatEnabled.checked, vatRate: num(f.vatRate.value), priceMode: f.priceMode.value });
    toast(t('تم حفظ إعدادات الضريبة'));
  };
}

// ---------- الترقيم ----------
function numbering(el) {
  const s = store.settings();
  el.innerHTML = `
    <form class="card grid" id="f">
      <div class="table-wrap"><table class="tbl">
        <thead><tr><th>${t('النوع')}</th><th>${t('البادئة')}</th><th>${t('يبدأ من')}</th><th>${t('الرقم التالي')}</th></tr></thead>
        <tbody>${TYPE_KEYS.map((t) => `<tr>
          <td>${TYPES[t].label}</td>
          <td><input name="prefix_${t}" value="${esc(s['prefix_' + t])}" class="num-in" style="max-width:90px"></td>
          <td><input name="start_${t}" value="${num(s['start_' + t])}" inputmode="numeric" class="num-in" style="max-width:90px"></td>
          <td class="num">${esc(store.nextNumber(t).number)}</td></tr>`).join('')}</tbody>
      </table></div>
      <label class="field">${t('عدد الخانات')} <input name="numberPad" value="${num(s.numberPad)}" inputmode="numeric" class="num-in" style="max-width:90px"></label>
      <p class="muted small">${t('الترقيم مستقل لكل نوع.')} "${t('يبدأ من')}" ${t('مفيد عند الانتقال من قالب Excel لمتابعة آخر رقم. الفواتير المحفوظة تحتفظ بأرقامها.')}</p>
      <div class="actions"><button class="btn">${t('حفظ')}</button></div>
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
    toast(t('تم حفظ إعدادات الترقيم'));
    numbering(el);
  };
}

// ---------- Google Sheets ----------
export function sync(el) {
  const c = store.getConn();
  const st = store.sync;
  el.innerHTML = `
    <form class="card grid" id="f">
      <label class="field">${t('رابط Web App (ينتهي بـ /exec)')} <input name="url" value="${esc(c.url)}" dir="ltr" placeholder="https://script.google.com/macros/s/…/exec"></label>
      <label class="field">${t('الرمز السري (Token)')} <input name="token" value="${esc(c.token)}" dir="ltr" type="password" autocomplete="off"></label>
      <div class="actions" style="margin-top:0">
        <button class="btn">${t('حفظ واختبار الاتصال')}</button>
        ${c.url ? t('<button type="button" class="btn soft" id="sync">مزامنة الآن</button>') : ''}
        ${c.url ? t('<button type="button" class="btn ghost danger" id="unlink">فك الربط</button>') : ''}
      </div>
      <p class="small ${st.error ? 'neg' : 'muted'}">
        ${st.error ? t('آخر خطأ: ') + esc(st.error) : ''}
        ${st.lastSync ? `<br>${t('آخر مزامنة')}: ${new Date(st.lastSync).toLocaleString(locale())}` : ''}
        ${st.pending ? `<br>${t('عمليات بانتظار الإرسال')}: ${st.pending}` : ''}
      </p>
    </form>
    <div class="card help desktop-only">
      <b>${t('خطوات الربط (مرة واحدة)')}:</b>
      <ol>
        <li>${t('أنشئ ملف Google Sheets جديدًا، ثم من القائمة')}: <b>${t('الإضافات ← Apps Script')}</b>.</li>
        <li>${t('الصق محتوى الملف')} <code>apps-script/Code.gs</code> ${t('من المستودع واحفظ.')}</li>
        <li>${t('شغّل الدالة')} <code>setup</code> ${t('مرة واحدة ووافق على الصلاحيات — ستُنشأ الأوراق ويظهر الرمز السري في السجل (Execution log).')}</li>
        <li><b>${t('نشر ← نشر جديد ← تطبيق ويب')}</b>: ${t('التنفيذ باسم')} "${t('أنا')}"${t('، والوصول')} "${t('أي شخص')}" ${t('(Anyone). انسخ الرابط.')}</li>
        <li>${t('الصق الرابط والرمز هنا واضغط حفظ. عند أول ربط تُرفع بياناتك المحلية تلقائيًا إلى الشيت.')}</li>
      </ol>
      ${t('يعمل التطبيق دون اتصال، وتُرسل التغييرات المعلّقة عند عودة الإنترنت.')}
    </div>
    ${c.url && !document.body.dataset.mode ? `<div class="card" id="phone-app">
      <h3>${t('📱 تطبيق الهاتف لإدخال البيانات')}</h3>
      <p class="muted small" style="margin-top:0">${t('افتح هذا الرابط على الهاتف (أو امسح الرمز) ليُضبط الاتصال تلقائيًا، ثم أضفه إلى الشاشة الرئيسية. كل ما يُدخل في الهاتف يظهر هنا تلقائيًا والعكس.')}</p>
      <div class="row" style="align-items:flex-start;gap:1rem">
        <div id="qr" class="logo-prev" style="width:170px;height:170px"></div>
        <div class="grid" style="flex:1;min-width:200px">
          <input id="app-link" readonly dir="ltr" value="${esc(phoneLink(c))}">
          <div class="row"><button type="button" class="btn soft sm" id="copy-link">${t('نسخ الرابط')}</button>
          <a class="btn ghost sm" href="${esc(phoneLink(c))}" target="_blank" rel="noopener">${t('فتح التطبيق')}</a></div>
          <p class="small neg" style="margin:0">${t('⚠️ الرابط يحتوي الرمز السري؛ أرسله فقط لمن يُسمح له بإدخال الفواتير.')}</p>
        </div>
      </div>
    </div>` : ''}
    ${c.url && !document.body.dataset.mode ? `<div class="card"><h3>${t('أدوات متقدمة')}</h3>
      <p class="muted small">${t('رفع كل البيانات المحلية يستبدل محتوى الشيت بالكامل بما في هذا الجهاز.')}</p>
      <button class="btn ghost danger sm" id="push">${t('رفع كل البيانات المحلية واستبدال الشيت')}</button></div>` : ''}`;

  if ($('#qr', el)) drawQR($('#qr', el), phoneLink(c));
  $('#copy-link', el)?.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText($('#app-link', el).value); toast(t('تم نسخ الرابط')); }
    catch { $('#app-link', el).select(); toast(t('انسخ الرابط يدويًا')); }
  });
  $('#f', el).onsubmit = async (e) => {
    e.preventDefault();
    const f = e.target;
    store.setConn(f.url.value, f.token.value);
    if (!f.url.value.trim()) { toast(t('تم الحفظ — العمل محليًا')); return; }
    try {
      const r = await store.testConnection();
      toast(`${t('تم الاتصال بنجاح')}: ${r.name || 'Google Sheets'}`);
      await store.syncNow();
      toast(t('تمت المزامنة'));
    } catch (err) { toast(err.message, 'err'); }
    sync(el);
  };
  $('#sync', el)?.addEventListener('click', async () => {
    try { await store.syncNow(); toast(t('تمت المزامنة')); } catch (err) { toast(err.message, 'err'); }
    sync(el);
  });
  $('#unlink', el)?.addEventListener('click', async () => {
    if (!(await confirmBox(t('فك الربط؟ ستبقى البيانات على هذا الجهاز.'), t('فك الربط')))) return;
    store.setConn('', '');
    sync(el);
  });
  $('#push', el)?.addEventListener('click', async () => {
    if (!(await confirmBox(t('سيتم استبدال كل بيانات الشيت بالبيانات الموجودة على هذا الجهاز. متابعة؟'), t('رفع واستبدال')))) return;
    try { await store.pushAll(); toast(t('تم رفع البيانات')); } catch (err) { toast(err.message, 'err'); }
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
  sc.onerror = () => { box.innerHTML = t('<span class="muted small">تعذر إنشاء الرمز — استخدم الرابط</span>'); };
  document.head.appendChild(sc);
}

// ---------- النسخ الاحتياطي ----------
function backup(el) {
  el.innerHTML = `
    <div class="card grid">
      <p class="muted small" style="margin:0">${t('ملف JSON يحتوي كل البيانات (الإعدادات، الأصناف، الأطراف، الفواتير والدفعات).')}</p>
      <button class="btn" id="exp">${t('⬇︎ تنزيل نسخة احتياطية')}</button>
      <label class="btn ghost">${t('⬆︎ استيراد نسخة احتياطية')}<input type="file" accept=".json,application/json" id="imp" hidden></label>
      <p class="muted small" style="margin:0">${t('الاستيراد يستبدل البيانات على هذا الجهاز. إن كان الربط مع Google Sheets مفعّلًا استخدم بعده')} "${t('رفع كل البيانات المحلية')}" ${t('من تبويب Google Sheets.')}</p>
    </div>`;
  $('#exp', el).onclick = () => download(new Blob([store.exportBackup()], { type: 'application/json' }), `fawater-backup-${new Date().toISOString().slice(0, 10)}.json`);
  $('#imp', el).onchange = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    if (!(await confirmBox(t('استبدال كل البيانات المحلية بمحتوى الملف؟'), t('استيراد')))) return;
    try { store.importBackup(await file.text()); toast(t('تم الاستيراد')); } catch (err) { toast(err.message, 'err'); }
  };
}
