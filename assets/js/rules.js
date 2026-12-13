/* شاشة قواعد التصحيح: عرض متحرك لعبارات يختارها رئيس الكنترول (العبارة، الأيقونة، اللون، المدة، الظهور) */
'use strict';

const Rules = {
  TONES: [['blue', 'أزرق'], ['red', 'أحمر'], ['grn', 'أخضر'], ['amb', 'برتقالي'], ['vio', 'بنفسجي']],
  ICONS: ['📘', '📗', '📕', '📝', '✍️', '🖊', '🖋', '🖍', '✏️', '📏', '🔁', '🔍', '✅', '☑️', '❗', '⚠️', '⛔', '🚫',
    '🔒', '🤫', '📵', '🔕', '📣', '📢', '📦', '🗂', '📋', '📑', '🧾', '📤', '📥', '📌', '⏰', '⌛', '🕐', '👥',
    '🙋', '✋', '👀', '🧮', '💯', '🎯', '💡', '🧠', '🤝', '⭐', '🏆', '📜', '🧹', '🪑', '🔢', '🧑‍🏫', '🖨', '🗒'],

  defaults() {
    const r = (icon, tone, title, text) => ({ id: U.uid(), icon, tone, title, text, show: true });
    return {
      seconds: 2,
      header: 'غرفة التصحيح',
      intro: true, introIcon: '📜', introTitle: 'قواعد واشتراطات التصحيح', introText: 'يُرجى الالتزام التام بالقواعد التالية قبل البدء وأثناء التصحيح',
      outro: true, outroIcon: '✅', outroTitle: 'شكراً لالتزامكم', outroText: 'دقتكم في التصحيح تصنع عدالة النتائج · رئيس الكنترول',
      showNum: true, showCounter: true, showBar: true, showHeader: true, showText: true,
      rules: [
        r('📘', 'blue', 'نموذج الإجابة المعتمد', 'الالتزام التام بنموذج الإجابة وتوزيع الدرجات المعتمد، دون اجتهاد شخصي.'),
        r('🖍', 'red', 'ألوان الأقلام', 'المصحح بالقلم الأحمر، والمدقق بالقلم الأخضر، ويُمنع قلم الرصاص والمصحح الأبيض.'),
        r('✍️', 'blue', 'الدرجات الجزئية', 'كتابة درجة كل سؤال بجانبه بوضوح، ثم نقلها إلى الخانة المخصصة وجمعها.'),
        r('🔁', 'grn', 'مراجعة الجمع', 'مراجعة جمع الدرجات ونقلها قبل تسليم الأوراق للتدقيق.'),
        r('🖊', 'blue', 'التوقيع', 'توقيع المصحح والمدقق على كل ورقة في الخانة المخصصة لكلٍّ منهما.'),
        r('❗', 'amb', 'لا سؤال بلا تصحيح', 'كل سؤال يحمل درجة أو إشارة، حتى لو كانت الإجابة متروكة.'),
        r('🔒', 'red', 'السرية', 'يُمنع إخراج الأوراق من الغرفة أو تصويرها أو الإفصاح عن أي درجة.'),
        r('📵', 'red', 'الهواتف', 'يُمنع استخدام الهاتف داخل غرفة التصحيح.'),
        r('📣', 'amb', 'الملاحظات', 'إبلاغ رئيس الكنترول فوراً عن أي حالة غش أو ورقة ناقصة أو ملاحظة.'),
        r('📦', 'grn', 'التسليم', 'إعادة الأوراق إلى مظاريفها مرتّبة حسب أرقام الجلوس ومكتملة العدد.'),
      ],
    };
  },

  normalize(v) {
    const d = Rules.defaults();
    const out = Object.assign(d, v && typeof v === 'object' ? v : {});
    if (!Array.isArray(out.rules)) out.rules = d.rules;
    out.rules.forEach(r => { if (!r.id) r.id = U.uid(); if (r.show == null) r.show = true; if (!r.tone) r.tone = 'blue'; });
    out.seconds = Math.min(60, Math.max(1, Number(out.seconds) || 2));
    return out;
  },

  /** الشرائح الظاهرة فعلاً بالترتيب */
  slides(cfg) {
    const shown = cfg.rules.filter(r => r.show && String(r.title || r.text || '').trim());
    const out = [];
    if (cfg.intro) out.push({ kind: 'intro', icon: cfg.introIcon, tone: 'amb', title: cfg.introTitle, text: cfg.introText });
    shown.forEach((r, i) => out.push({ kind: 'rule', icon: r.icon, tone: r.tone, title: r.title, text: r.text, n: i + 1, of: shown.length }));
    if (cfg.outro) out.push({ kind: 'outro', icon: cfg.outroIcon, tone: 'grn', title: cfg.outroTitle, text: cfg.outroText });
    return out;
  },

  /** مستند HTML مستقل يعرض الشرائح بالتتابع (للمعاينة، ولملف شاشة الغرفة) */
  doc(cfg) {
    const e = U.esc, list = Rules.slides(cfg), total = list.filter(s => s.kind === 'rule').length;
    const slides = list.map(s => `<div class="slide t-${e(s.tone)} k-${s.kind}" data-n="${s.n || 0}">
      <div class="ic">${e(s.icon || '')}</div>
      ${s.kind === 'rule' && cfg.showNum ? `<div class="num">القاعدة ${s.n} من ${s.of}</div>` : ''}
      <h2>${e(s.title || '')}</h2>${cfg.showText && s.text ? `<p>${e(s.text)}</p>` : ''}</div>`).join('');
    return `<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${e(cfg.introTitle || 'قواعد التصحيح')}</title>
<link href="https://fonts.googleapis.com/css2?family=Tajawal:wght@400;500;700;800&display=swap" rel="stylesheet">
<style>
*{box-sizing:border-box;margin:0}html,body{height:100%;overflow:hidden}
body{position:relative;font-family:Tajawal,Tahoma,Arial,sans-serif;color:#e8eefc;background:#0a1230;user-select:none;cursor:none;font-size:1vw}
#bgw{position:absolute;inset:0;overflow:hidden}#bg{position:absolute;inset:-12%;background:radial-gradient(60% 65% at 85% 0%,#1d3a8a 0,transparent 60%),radial-gradient(48% 55% at 5% 100%,#0d5f58 0,transparent 55%)}
.top{position:absolute;top:0;inset-inline:0;display:flex;align-items:center;gap:1.2em;padding:1.8em 3.1em}
.logo{width:3.6em;height:3.6em;border-radius:1em;background:linear-gradient(135deg,#4f7cff,#2443b8);display:grid;place-items:center;font-size:1em;font-weight:800;box-shadow:0 .5em 1.5em rgba(79,124,255,.4)}.logo b{font-size:1.9em}
.top h1{font-size:1.6em;font-weight:800}.top p{font-size:1.05em;color:#9fb2e0}.sp{flex:1}
.cnt{font-size:1.35em;font-weight:800;direction:ltr;background:rgba(255,255,255,.07);border:1px solid rgba(255,255,255,.12);border-radius:.7em;padding:.3em .9em;color:#c7d6ff}
.slide{position:absolute;inset:14% 8% 12%;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;opacity:0}
.ic{font-size:5.4em;width:1.83em;height:1.83em;border-radius:.5em;margin-bottom:.42em;display:grid;place-items:center;background:var(--c1);box-shadow:0 .28em .75em -.1em var(--c2)}
.num{font-size:1.45em;font-weight:800;color:var(--c3);margin-bottom:.4em}
.slide h2{font-size:4.8em;font-weight:800;line-height:1.15;margin-bottom:.28em}
.k-intro h2,.k-outro h2{font-size:5.6em}
.slide p{font-size:2.4em;line-height:1.6;color:#c9d6f5;max-width:30em;font-weight:500}
.t-blue{--c1:linear-gradient(135deg,#4f7cff,#2443b8);--c2:rgba(79,124,255,.55);--c3:#9db5ff}
.t-red{--c1:linear-gradient(135deg,#ef4444,#991b1b);--c2:rgba(239,68,68,.5);--c3:#fca5a5}
.t-grn{--c1:linear-gradient(135deg,#22c55e,#15803d);--c2:rgba(34,197,94,.5);--c3:#86efac}
.t-amb{--c1:linear-gradient(135deg,#f59e0b,#b45309);--c2:rgba(245,158,11,.5);--c3:#fcd34d}
.t-vio{--c1:linear-gradient(135deg,#a855f7,#6d28d9);--c2:rgba(168,85,247,.5);--c3:#d8b4fe}
.foot{position:absolute;bottom:0;inset-inline:0;padding:0 3.1em 2.4em}
.bar{height:.62em;border-radius:99px;background:rgba(255,255,255,.1);overflow:hidden}.bar i{display:block;height:100%;width:0;border-radius:99px;background:linear-gradient(90deg,#4f7cff,#22c55e)}
.dots{display:flex;gap:.5em;justify-content:center;margin-bottom:.95em}.dots span{width:1.8em;height:.42em;border-radius:99px;background:rgba(255,255,255,.18)}
.dots span.on{background:#fff}.dots span.done{background:rgba(255,255,255,.5)}
.empty{position:absolute;inset:0;display:grid;place-items:center;font-size:2.4em;color:#9fb2e0}
</style></head><body>
<div id="bgw"><div id="bg"></div></div>
${cfg.showHeader ? `<div class="top"><div class="logo"><b>ك</b></div><div><h1>${e(cfg.header || '')}</h1><p>${e(cfg.introTitle || '')}</p></div><div class="sp"></div>${cfg.showCounter ? '<div class="cnt" id="cnt"></div>' : ''}</div>` : ''}
${slides || '<div class="empty">لا توجد عبارات مختارة للعرض</div>'}
${cfg.showBar ? `<div class="foot"><div class="dots" id="dots">${'<span></span>'.repeat(total)}</div><div class="bar"><i id="bar"></i></div></div>` : ''}
<script>
(function(){
var SEG=${Number(cfg.seconds) || 2},S=[].slice.call(document.querySelectorAll('.slide')),D=[].slice.call(document.querySelectorAll('#dots span')),
 cnt=document.getElementById('cnt'),bar=document.getElementById('bar'),bg=document.getElementById('bg'),T=${total},N=S.length,off=0,t0=performance.now();
function ease(x){x=Math.max(0,Math.min(1,x));return 1-Math.pow(1-x,3)}
function frame(now){
 if(!N)return;var t=Math.max(0,(now-t0)/1000+off),cyc=N*SEG;
 var tt=t%cyc,k=Math.min(N-1,Math.floor(tt/SEG)),lt=tt-k*SEG,inn=ease(lt/.4),out=1-ease((lt-(SEG-.3))/.3),ie=ease(lt/.5);
 for(var i=0;i<N;i++){var el=S[i];if(i!==k){el.style.opacity=0;continue}
  el.style.opacity=Math.min(inn,out);el.style.transform='translateY('+((1-inn)*4-(1-out)*3)+'vh) scale('+(.96+.04*inn)+')';
  el.querySelector('.ic').style.transform='scale('+(.6+.4*ie)+') rotate('+((1-ie)*-12)+'deg)'}
 var n=+S[k].getAttribute('data-n'),last=S[k].className.indexOf('k-outro')>=0;
 for(var j=0;j<D.length;j++)D[j].className=(j===n-1)?'on':((n&&j<n-1)||last?'done':'');
 if(cnt)cnt.textContent=n?n+' / '+T:'${e(cfg.introIcon || '📜')}';
 if(bar)bar.style.width=(tt/cyc*100)+'%';
 bg.style.transform='translate('+Math.sin(t/4)*3+'%,'+Math.cos(t/5)*3+'%)';
 requestAnimationFrame(frame)}
requestAnimationFrame(frame);
/* اللمس أو النقر: الانتقال للعبارة التالية فقط */
document.addEventListener('click',function(){var t=(performance.now()-t0)/1000+off;off+=SEG-(t%SEG)});
document.addEventListener('dblclick',function(){if(!document.fullscreenElement&&document.documentElement.requestFullscreen)document.documentElement.requestFullscreen().catch(function(){})});
document.addEventListener('keydown',function(ev){if(ev.key==='f'||ev.key==='F')document.documentElement.requestFullscreen().catch(function(){})});
document.addEventListener('contextmenu',function(ev){ev.preventDefault()});
})();
</script></body></html>`;
  },

  /** عرض بملء الشاشة داخل الموقع */
  play(cfg) {
    const ov = document.createElement('div');
    ov.className = 'rs-play';
    ov.innerHTML = `<iframe title="عرض قواعد التصحيح"></iframe><button class="rs-x" aria-label="إغلاق">✕ إغلاق (Esc)</button>`;
    ov.querySelector('iframe').srcdoc = Rules.doc(cfg);
    const close = () => { document.removeEventListener('keydown', key); if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); ov.remove(); };
    const key = e => { if (e.key === 'Escape') close(); };
    ov.querySelector('.rs-x').onclick = close;
    document.addEventListener('keydown', key);
    document.body.appendChild(ov);
    if (ov.requestFullscreen) ov.requestFullscreen().catch(() => {});
  },

  download(cfg) {
    U.download('شاشة-قواعد-التصحيح.html', Rules.doc(cfg), 'text/html;charset=utf-8');
    UI.toast('تم تنزيل ملف العرض — افتحه على حاسوب الشاشة', 'ok');
  },

  pickIcon(current) {
    return UI.modal({
      title: 'اختيار الأيقونة', icon: '🎨',
      body: `<div class="rs-icons">${Rules.ICONS.map(i => `<button type="button" class="${i === current ? 'on' : ''}" data-i="${i}">${i}</button>`).join('')}</div>
        <label class="field"><span>أو اكتب/الصق أي رمز تعبيري</span><input class="rs-own" maxlength="8" value="${val(current)}"></label>`,
      buttons: [{ id: null, label: 'إلغاء' }, { id: 'ok', label: 'اعتماد', cls: 'primary', collect: w => w.querySelector('.rs-own').value.trim() }],
      onOpen: (w, close) => w.querySelector('.rs-icons').addEventListener('click', e => {
        const b = e.target.closest('[data-i]'); if (b) close(b.dataset.i);
      }),
    });
  },
};

/* ======================= صفحة شاشة القواعد ======================= */
Views.rules = el => {
  const st = App.state, cfg = st.rulesShow;
  const shown = cfg.rules.filter(r => r.show).length;
  const n = Rules.slides(cfg).length, secs = n * cfg.seconds;
  const sw = (path, on, label) => `<label class="rs-sw"><input type="checkbox" data-path="rulesShow.${path}" data-label="${label}" ${on ? 'checked' : ''}><span></span><b>${label}</b></label>`;
  const tone = (path, v) => `<select class="rs-tone" data-path="${path}" data-label="لون العبارة">${Rules.TONES.map(([k, l]) => `<option value="${k}" ${k === v ? 'selected' : ''}>${l}</option>`).join('')}</select>`;

  el.innerHTML = `
  <div class="rs-hero">
    <div class="rs-prev"><iframe title="معاينة" tabindex="-1"></iframe></div>
    <div class="rs-side">
      <h2>📺 شاشة قواعد التصحيح</h2>
      <p class="muted">تُعرض العبارات المختارة واحدة تلو الأخرى بحركة هادئة، وتتكرر تلقائياً. لمس الشاشة ينقل إلى العبارة التالية فقط.</p>
      <div class="rs-stats"><span><b>${shown}</b> عبارة ظاهرة</span><span><b>${cfg.seconds}</b> ث لكل عبارة</span><span><b>${secs % 1 ? secs.toFixed(1) : secs}</b> ث للدورة</span></div>
      <div class="row-btns">
        <button class="btn primary" data-act="play">▶ تشغيل بملء الشاشة</button>
        <button class="btn" data-act="dl">⬇ تنزيل ملف العرض للشاشة</button>
      </div>
      ${Rules.link.html()}
      <details class="help-box"><summary>💡 كيف أشغّلها على شاشة غرفة التصحيح دون أن يظهر الموقع؟</summary>
        <ol><li><b>بالرابط المباشر (الأفضل):</b> أنشئ «رابط العرض» وافتحه بمتصفح Chrome على حاسوب الشاشة. لا يحتاج تسجيل دخول، ولا يصل إلا إلى العبارات الظاهرة، ويتحدّث تلقائياً كل دقيقة.</li>
        <li><b>أو بالملف:</b> اضغط «تنزيل ملف العرض للشاشة» وانقله للحاسوب وافتحه بـ Chrome (يعمل دون إنترنت، لكن يلزم تنزيله من جديد بعد كل تعديل).</li>
        <li>اضغط مرتين على الشاشة (أو مفتاح F) لملء الشاشة. لمس الشاشة لا يفعل إلا الانتقال للعبارة التالية.</li>
        <li>إن تسرّب الرابط أو أردت إيقافه: «إلغاء الرابط» أو «رابط جديد» يوقفه فوراً.</li></ol></details>
    </div>
  </div>

  <div class="grid two">
    <div class="card"><h3>مدة العرض وما يظهر</h3>
      <label class="field"><span>مدة كل عبارة (بالثواني)</span>
        <div class="rs-secs">${[2, 3, 5, 8, 10].map(s => `<button class="btn sm ${Number(cfg.seconds) === s ? 'primary' : ''}" data-act="secs" data-s="${s}">${s} ث</button>`).join('')}
        <input type="number" min="1" max="60" step="0.5" data-type="number" data-path="rulesShow.seconds" data-label="مدة كل عبارة" value="${val(cfg.seconds)}"></div></label>
      <div class="rs-sws">
        ${sw('showHeader', cfg.showHeader, 'الشريط العلوي (العنوان)')}
        ${sw('showCounter', cfg.showCounter, 'عدّاد العبارات (3 / 10)')}
        ${sw('showNum', cfg.showNum, '«القاعدة 3 من 10» فوق العنوان')}
        ${sw('showText', cfg.showText, 'نص الشرح تحت العنوان')}
        ${sw('showBar', cfg.showBar, 'شريط التقدّم والنقاط')}
      </div>
      <label class="field"><span>عنوان الشريط العلوي</span><input data-path="rulesShow.header" data-label="عنوان الشاشة" value="${val(cfg.header)}"></label>
    </div>
    <div class="card"><h3>البداية والختام</h3>
      ${[['intro', 'عبارة البداية'], ['outro', 'عبارة الختام']].map(([k, l]) => `<div class="rs-io ${cfg[k] ? '' : 'off'}">
        <div class="rs-io-h">${sw(k, cfg[k], 'إظهار ' + l)}<button class="rs-icb" data-act="icon" data-k="${k}Icon" title="تغيير الأيقونة">${U.esc(cfg[k + 'Icon'])}</button></div>
        <input data-path="rulesShow.${k}Title" data-label="عنوان ${l}" value="${val(cfg[k + 'Title'])}" placeholder="العنوان">
        <textarea rows="2" data-path="rulesShow.${k}Text" data-label="نص ${l}" placeholder="النص">${val(cfg[k + 'Text'])}</textarea></div>`).join('')}
    </div>
  </div>

  <div class="card"><h3>العبارات المعروضة (${cfg.rules.length})</h3>
    <p class="muted">أطفئ مفتاح العبارة لإخفائها من الشاشة دون حذفها. اضغط الأيقونة لتغييرها، واستخدم الأسهم لتغيير الترتيب.</p>
    <div class="rs-list">${cfg.rules.map((r, i) => `<div class="rs-item t-${U.esc(r.tone)} ${r.show ? '' : 'off'}">
      <div class="rs-ord"><button class="icon-btn" data-act="up" data-id="${r.id}" ${i ? '' : 'disabled'} title="أعلى">▲</button><b>${i + 1}</b>
        <button class="icon-btn" data-act="down" data-id="${r.id}" ${i < cfg.rules.length - 1 ? '' : 'disabled'} title="أسفل">▼</button></div>
      <button class="rs-icb" data-act="icon" data-id="${r.id}" title="تغيير الأيقونة">${U.esc(r.icon)}</button>
      <div class="rs-txt"><input class="rs-ttl" data-path="rulesShow.rules#${r.id}.title" data-label="عنوان العبارة" value="${val(r.title)}" placeholder="عنوان العبارة">
        <textarea rows="2" data-path="rulesShow.rules#${r.id}.text" data-label="نص العبارة" placeholder="الشرح (اختياري)">${val(r.text)}</textarea></div>
      <div class="rs-ctl">
        <label class="rs-sw" title="إظهار في الشاشة"><input type="checkbox" data-path="rulesShow.rules#${r.id}.show" data-label="إظهار العبارة" ${r.show ? 'checked' : ''}><span></span><b>${r.show ? 'تظهر' : 'مخفية'}</b></label>
        ${tone(`rulesShow.rules#${r.id}.tone`, r.tone)}
        <button class="icon-btn rs-del" data-act="del" data-id="${r.id}" title="حذف">🗑</button></div>
    </div>`).join('') || emptyState('لا توجد عبارات بعد.')}</div>
    <div class="row-btns"><button class="btn primary" data-act="add">＋ إضافة عبارة</button>
      <button class="btn" data-act="all" data-v="1">إظهار الكل</button><button class="btn" data-act="all" data-v="">إخفاء الكل</button>
      <button class="btn" data-act="reset">↺ استعادة العبارات المقترحة</button></div>
  </div>`;

  el.querySelector('.rs-prev iframe').srcdoc = Rules.doc(cfg);
  bindPaths(el);
  const R = (st, id) => st.rulesShow.rules.find(r => r.id === id);
  const move = (id, d) => App.mutate('تغيير ترتيب العبارات', st => {
    const a = st.rulesShow.rules, i = a.findIndex(r => r.id === id), j = i + d;
    if (i < 0 || j < 0 || j >= a.length) return false;
    [a[i], a[j]] = [a[j], a[i]];
  });
  onAct(el, Object.assign({}, Rules.link.acts, {
    play: () => Rules.play(App.state.rulesShow),
    dl: () => Rules.download(App.state.rulesShow),
    secs: d => App.mutate('مدة كل عبارة', st => { if (st.rulesShow.seconds === Number(d.s)) return false; st.rulesShow.seconds = Number(d.s); }),
    up: d => move(d.id, -1),
    down: d => move(d.id, 1),
    icon: async d => {
      const cur = d.id ? R(App.state, d.id).icon : App.state.rulesShow[d.k];
      const v = await Rules.pickIcon(cur);
      if (!v || v === cur) return;
      App.mutate('تغيير الأيقونة', st => { if (d.id) R(st, d.id).icon = v; else st.rulesShow[d.k] = v; });
    },
    del: async d => {
      const r = R(App.state, d.id);
      if (!(await UI.confirm(`حذف العبارة «${r.title || 'بلا عنوان'}»؟ (لإخفائها مؤقتاً أطفئ مفتاحها بدل الحذف)`, 'حذف عبارة', 'حذف', true))) return;
      App.mutate('حذف عبارة', st => { st.rulesShow.rules = st.rulesShow.rules.filter(x => x.id !== d.id); });
    },
    add: () => App.mutate('إضافة عبارة', st => { st.rulesShow.rules.push({ id: U.uid(), icon: '📌', tone: 'blue', title: 'عبارة جديدة', text: '', show: true }); })
      .then(ok => { if (ok) setTimeout(() => { const x = U.$$('.rs-ttl', el).pop(); if (x) { x.focus(); x.select(); } }, 60); }),
    all: d => App.mutate(d.v ? 'إظهار كل العبارات' : 'إخفاء كل العبارات', st => { st.rulesShow.rules.forEach(r => { r.show = !!d.v; }); }),
    reset: async () => {
      if (!(await UI.confirm('ستُضاف العبارات العشر المقترحة بدل العبارات الحالية. هل تريد المتابعة؟', 'استعادة العبارات المقترحة', 'استعادة', true))) return;
      App.mutate('استعادة العبارات المقترحة', st => { st.rulesShow.rules = Rules.defaults().rules; });
    },
  }));
};

/* ======================= وضع العرض فقط (رابط شاشة غرفة التصحيح) ======================= */
/* ‎?display=المفتاح&server=رابط-الخادم‎ — لا تسجيل دخول، ولا يُحمَّل أي جزء من الموقع، ويُجلب من الخادم عبارات الشاشة فقط */
const Display = {
  rev: null,
  async fetch(server, key) {
    if (server === 'demo') return Mock.handle({ action: 'display', key });
    const r = await fetch(server, { method: 'POST', body: JSON.stringify({ action: 'display', key }), headers: { 'Content-Type': 'text/plain;charset=utf-8' }, redirect: 'follow' });
    return r.json();
  },
  msg(text) {
    document.body.innerHTML = `<div class="dsp-msg"><div class="logo-dot">ك</div><p>${U.esc(text)}</p></div>`;
  },
  show(cfg) {
    let fr = document.getElementById('dsp');
    if (!fr) { document.body.innerHTML = '<iframe id="dsp" title="شاشة قواعد التصحيح"></iframe>'; fr = document.getElementById('dsp'); }
    fr.srcdoc = Rules.doc(Rules.normalize(cfg));
  },
  async tick(server, key) {
    try {
      const res = await Display.fetch(server, key);
      if (res && res.ok) {
        if (res.rev !== Display.rev) { Display.rev = res.rev; Display.show(res.rules); LS.set('display_cache', { key, rev: res.rev, rules: res.rules }); }
      } else if (res && res.display === false) {
        Display.rev = null; LS.del('display_cache');
        Display.msg((res.error || 'رابط العرض غير صالح') + ' — اطلب رابطاً جديداً من رئيس الكنترول.');
      } else if (res && /غير معروف/.test(res.error || '') && Display.rev == null) {
        Display.msg('الخادم لا يدعم شاشة العرض بعد — يلزم تحديث السكربت ونشر إصدار جديد.');
      }
    } catch (e) {
      if (Display.rev == null) Display.msg('جارٍ الاتصال بالخادم… سيُعاد المحاولة تلقائياً.');
    }
  },
  run(server, key) {
    document.title = 'شاشة قواعد التصحيح';
    document.body.className = 'dsp-mode';
    if (!(server === 'demo' || App.INVITE_RE.test(server)) || !key) return Display.msg('رابط العرض ناقص أو غير صحيح.');
    const c = LS.get('display_cache', null);
    if (c && c.key === key) { Display.rev = c.rev; Display.show(c.rules); } // عرض آخر نسخة فوراً حتى دون إنترنت
    Display.tick(server, key);
    setInterval(() => Display.tick(server, key), 60000); // تحديث كل دقيقة
    const wake = () => { if (navigator.wakeLock) navigator.wakeLock.request('screen').catch(() => {}); };
    wake(); document.addEventListener('visibilitychange', () => { if (!document.hidden) wake(); });
  },
};

/** بطاقة رابط العرض في صفحة القواعد */
Rules.link = {
  key: undefined, err: '',
  url(key) { return location.origin + location.pathname + '?display=' + encodeURIComponent(key) + '&server=' + encodeURIComponent(Api.url); },
  async load(force) {
    if (Rules.link.key !== undefined && !force) return;
    try {
      const r = await Api.call('displayInfo');
      if (r.ok) { Rules.link.key = r.key || ''; Rules.link.err = ''; }
      else { Rules.link.key = null; Rules.link.err = /غير معروف/.test(r.error || '') ? 'old' : (r.error || 'تعذّر'); }
    } catch (e) { Rules.link.key = null; Rules.link.err = 'net'; }
    if (App.view === 'rules') App.render();
  },
  html() {
    const L = Rules.link;
    if (L.key === undefined) { L.load(); return '<div class="rs-link"><b>🔗 رابط العرض المباشر</b><p>جارٍ التحقق…</p></div>'; }
    if (L.err === 'old') return `<div class="rs-link warn"><b>🔗 رابط العرض المباشر</b><p>يحتاج تحديث سكربت Google ونشر إصدار جديد ليعمل.</p></div>`;
    if (L.err) return `<div class="rs-link warn"><b>🔗 رابط العرض المباشر</b><p>تعذّر الاتصال بالخادم.</p><button class="btn sm" data-act="lnkRetry">إعادة المحاولة</button></div>`;
    if (!L.key) return `<div class="rs-link"><b>🔗 رابط العرض المباشر</b><p>رابط تفتحه على حاسوب الشاشة فيعرض العبارات فقط، ويتحدّث تلقائياً كل دقيقة بعد أي تعديل هنا.</p>
      <button class="btn primary sm" data-act="lnkNew">إنشاء رابط العرض</button></div>`;
    return `<div class="rs-link on"><b>🔗 رابط العرض المباشر <span class="badge ok">مفعّل</span></b>
      <input dir="ltr" readonly value="${val(L.url(L.key))}" onclick="this.select()">
      <div class="row-btns"><button class="btn sm primary" data-act="lnkCopy">نسخ الرابط</button><a class="btn sm" target="_blank" rel="noopener" href="${val(L.url(L.key))}">فتح</a>
        <button class="btn sm" data-act="lnkNew">رابط جديد</button><button class="btn sm danger" data-act="lnkOff">إلغاء الرابط</button></div></div>`;
  },
  acts: {
    lnkRetry: () => Rules.link.load(true),
    lnkCopy: () => { const u = Rules.link.url(Rules.link.key); (navigator.clipboard ? navigator.clipboard.writeText(u) : Promise.reject()).then(() => UI.toast('تم نسخ رابط العرض', 'ok'), () => UI.alert(u, 'رابط العرض')); },
    lnkNew: async () => {
      if (Rules.link.key && !(await UI.confirm('سيتوقف الرابط الحالي عن العمل على أي شاشة مفتوح عليها. هل تريد إنشاء رابط جديد؟', 'رابط عرض جديد', 'إنشاء'))) return;
      try { const r = await Api.call('displayKey'); if (!r.ok) throw new Error(r.error); Rules.link.key = r.key; App.render(); UI.toast('تم إنشاء رابط العرض', 'ok'); }
      catch (e) { UI.alert('تعذّر إنشاء الرابط: ' + (e.message || 'خطأ في الاتصال')); }
    },
    lnkOff: async () => {
      if (!(await UI.confirm('سيتوقف رابط العرض فوراً على كل الشاشات. هل تريد الإلغاء؟', 'إلغاء رابط العرض', 'إلغاء الرابط', true))) return;
      try { const r = await Api.call('displayRevoke'); if (!r.ok) throw new Error(r.error); Rules.link.key = ''; App.render(); UI.toast('تم إلغاء رابط العرض', 'ok'); }
      catch (e) { UI.alert('تعذّر الإلغاء: ' + (e.message || 'خطأ في الاتصال')); }
    },
  },
};
