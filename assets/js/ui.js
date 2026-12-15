/* عناصر واجهة عامة: نوافذ، تنبيهات، رسائل قصيرة */
'use strict';

const UI = {
  /** أيقونة النافذة ولونها حسب عنوانها */
  MODAL_ICONS: [
    [/حذف|إزالة|مسح/, '🗑', 'bad'], [/تعارض|تحذير/, '⚠️', 'warn'], [/كلمة المرور|الرمز|رئيس الكنترول|دخول/, '🔐', 'violet'],
    [/استيراد|Excel|تصدير|تنزيل|أرشيف/, '📥', 'teal'], [/طباع|A3|PDF|كشف/, '🖨', 'blue'], [/جهاز|تثبيت/, '📱', 'violet'],
    [/فصل|دور امتحاني|جديد/, '🎓', 'blue'], [/لجن|لجان/, '🏫', 'blue'], [/امتحان|مادة|مواد/, '📝', 'orange'],
    [/إعفاء|معفى/, '🛡', 'teal'], [/غياب|غائب|بديل|احتياط/, '🙋', 'orange'], [/توزيع|مراقب/, '📅', 'blue'],
    [/فرد|معلم|الكادر|الصفوف/, '👤', 'teal'], [/الصفحات/, '🧭', 'blue'], [/تنبيه/, '🔔', 'warn'], [/تأكيد/, '❓', 'blue'],
  ],
  modalIcon(title, danger) {
    if (danger) return ['⚠️', 'bad'];
    const m = UI.MODAL_ICONS.find(([re]) => re.test(title || ''));
    return m ? [m[1], m[2]] : ['✨', 'blue'];
  },

  modal({ title, body, buttons, wide, danger, onOpen, icon }) {
    return new Promise(resolve => {
      const root = document.getElementById('modal-root');
      const wrap = document.createElement('div');
      wrap.className = 'modal-backdrop';
      const [ic, tone] = icon ? [icon, danger ? 'bad' : 'blue'] : UI.modalIcon(title, danger);
      wrap.innerHTML = `<div class="modal ${wide ? 'wide' : ''} ${danger ? 'danger' : ''} mt-${tone}" role="dialog" aria-modal="true">
        <div class="modal-head"><span class="modal-ic" aria-hidden="true">${ic}</span><h3>${U.esc(title || '')}</h3><button class="icon-btn modal-x" data-x aria-label="إغلاق">✕</button></div>
        <div class="modal-body"></div>
        <div class="modal-foot"></div></div>`;
      const bodyEl = wrap.querySelector('.modal-body');
      if (typeof body === 'string') bodyEl.innerHTML = body; else if (body) bodyEl.appendChild(body);
      const foot = wrap.querySelector('.modal-foot');
      const close = v => { wrap.remove(); resolve(v); };
      (buttons || [{ id: 'ok', label: 'حسناً', cls: 'primary' }]).forEach(b => {
        const btn = document.createElement('button');
        btn.className = 'btn ' + (b.cls || '');
        btn.textContent = b.label;
        btn.onclick = async () => {
          if (b.validate && !(await b.validate(wrap))) return;
          close(b.collect ? b.collect(wrap) : b.id);
        };
        foot.appendChild(btn);
      });
      wrap.querySelector('[data-x]').onclick = () => close(null);
      wrap.addEventListener('keydown', e => { if (e.key === 'Escape') close(null); });
      root.appendChild(wrap);
      const first = wrap.querySelector('input,select,textarea');
      if (first) setTimeout(() => first.focus(), 30);
      if (onOpen) onOpen(wrap, close);
    });
  },

  alert(msg, title) { return UI.modal({ title: title || 'تنبيه', body: `<p>${U.esc(msg)}</p>` }); },

  async confirm(msg, title, okLabel, danger) {
    const r = await UI.modal({
      title: title || 'تأكيد', danger, body: `<p>${U.esc(msg)}</p>`,
      buttons: [{ id: 'no', label: 'إلغاء' }, { id: 'yes', label: okLabel || 'تأكيد', cls: danger ? 'danger' : 'primary' }],
    });
    return r === 'yes';
  },

  choose(title, msg, options) {
    return UI.modal({ title, body: `<p>${U.esc(msg)}</p>`, buttons: [{ id: null, label: 'إلغاء' }].concat(options) });
  },

  /** تنبيه أحمر بالتعارضات مع القواعد الصارمة */
  async conflict(reasons, who) {
    const r = await UI.modal({
      title: 'تعارض مع قاعدة صارمة', danger: true,
      body: `<div class="conflict-box"><p><b>${U.esc(who || '')}</b></p><ul>${reasons.map(x => `<li>${U.esc(x)}</li>`).join('')}</ul>
        <p class="muted">يمكنك الحفظ رغم التعارض بعد التأكيد، وستبقى الخانة معلّمة بالتعارض.</p></div>`,
      buttons: [{ id: 'no', label: 'إلغاء' }, { id: 'yes', label: 'حفظ رغم التعارض', cls: 'danger' }],
    });
    return r === 'yes';
  },

  /** نموذج إدخال بسيط: fields = [{name,label,type,value,options,required,placeholder}] */
  form(title, fields, okLabel) {
    const body = fields.map(f => {
      const v = f.value == null ? '' : f.value;
      let input;
      if (f.type === 'select') input = `<select name="f_${f.name}">${f.options.map(o => `<option value="${U.esc(o.value)}" ${String(o.value) === String(v) ? 'selected' : ''}>${U.esc(o.label)}</option>`).join('')}</select>`;
      else if (f.type === 'textarea') input = `<textarea name="f_${f.name}" autocomplete="off" rows="${f.rows || 3}" placeholder="${U.esc(f.placeholder || '')}">${U.esc(v)}</textarea>`;
      else if (f.type === 'checkbox') input = `<label class="check"><input type="checkbox" name="f_${f.name}" ${v ? 'checked' : ''}> ${U.esc(f.text || '')}</label>`;
      else input = `<input name="f_${f.name}" autocomplete="off" autocorrect="off" spellcheck="false" type="${f.type || 'text'}" value="${U.esc(v)}" placeholder="${U.esc(f.placeholder || '')}" ${f.min != null ? 'min="' + f.min + '"' : ''} ${f.dir ? 'dir="' + f.dir + '"' : ''}>`;
      return `<label class="field"><span>${U.esc(f.label)}${f.required ? ' *' : ''}</span>${input}${f.hint ? `<small class="muted">${U.esc(f.hint)}</small>` : ''}</label>`;
    }).join('');
    return UI.modal({
      title, body: `<form class="form-grid" autocomplete="off" onsubmit="return false">${body}</form>`,
      buttons: [{ id: null, label: 'إلغاء' }, {
        id: 'ok', label: okLabel || 'حفظ', cls: 'primary',
        validate: w => {
          for (const f of fields) {
            const el = w.querySelector(`[name="f_${f.name}"]`);
            if (f.required && !String(el.value).trim()) { el.focus(); el.classList.add('invalid'); return false; }
          }
          return true;
        },
        collect: w => {
          const o = {};
          fields.forEach(f => { const el = w.querySelector(`[name="f_${f.name}"]`); o[f.name] = f.type === 'checkbox' ? el.checked : el.value.trim(); });
          return o;
        },
      }],
    });
  },

  /** أيقونة ملوّنة لعناوين البطاقات حسب موضوعها */
  CARD_ICONS: [
    [/^لجان ناقصة/, '🚨', 'bad'], [/^نصاب المراقبين/, '⚖️', 'blue'], [/^نسخة احتياطية/, '💾', 'teal'], [/^معاينة شاشات|^بيانات الشاشات/, '🖥', 'violet'],
    [/^متابعة كل مادة/, '📋', 'green'], [/^لوحة إحصائيات/, '📊', 'blue'], [/^كامل الفترة/, '📚', 'violet'], [/^سجل التعديلات/, '🕘', 'slate'],
    [/^رابط دعوة/, '🔗', 'teal'], [/^خطوات الإعداد/, '🧭', 'blue'], [/^ترويسة الطباعة/, '🖨', 'orange'], [/^بدء فصل/, '🎓', 'blue'],
    [/^اليوم/, '📍', 'green'], [/^الملاحظات/, '📝', 'orange'], [/^الكشوف اليومية/, '🗓', 'blue'], [/^الفترة الامتحانية/, '📆', 'blue'],
    [/^الجهاز والحساب/, '📱', 'violet'], [/^الجاهزية والتصدير/, '🚀', 'green'], [/^الإعفاءات/, '🛡', 'teal'], [/^إنجاز المواد/, '📈', 'green'],
    [/^جدول التوزيع اليدوي/, '🗂', 'blue'], [/^رمز رئيس/, '🔐', 'violet'], [/^التوزيع|^الفترة الأولى|^الفترة الثانية/, '🕐', 'blue'],
    [/^مدة العرض/, '⏱', 'blue'], [/^البداية والختام/, '🎬', 'violet'], [/^العبارات المعروضة/, '📜', 'orange'], [/^الإحصاءات المعروضة/, '📊', 'blue'], [/^الشعار والمظهر/, '🎨', 'orange'],
  ],
  decorate(root) {
    root.querySelectorAll('.card h3:not(.p-h3):not(.h-deco)').forEach(h => {
      const t = h.textContent.trim();
      const m = UI.CARD_ICONS.find(([re]) => re.test(t));
      if (!m) return;
      h.classList.add('h-deco', 'ht-' + m[2]);
      h.insertAdjacentHTML('afterbegin', `<span class="h-ic" aria-hidden="true">${m[1]}</span>`);
    });
    const KPI = [[/نشطة/, '🏫', 'blue'], [/المنجزة|منجز/, '✅', 'green'], [/ناقصة/, '🚨', 'bad'], [/تعارض/, '⚠️', 'orange'], [/مراقب/, '👁', 'orange'], [/أيام/, '📅', 'blue'], [/فترات/, '🕐', 'violet']];
    root.querySelectorAll('.kpi:not(.k-deco)').forEach(k => {
      const l = (k.querySelector('.kpi-l') || {}).textContent || '';
      const m = KPI.find(([re]) => re.test(l));
      if (!m) return;
      k.classList.add('k-deco', 'kt-' + m[2]);
      k.insertAdjacentHTML('afterbegin', `<span class="kpi-ic" aria-hidden="true">${m[1]}</span>`);
    });
  },

  toast(msg, kind) {
    const root = document.getElementById('toast-root');
    const t = document.createElement('div');
    t.className = 'toast ' + (kind || 'info');
    const ic = { ok: '✓', error: '✕', warn: '!', info: 'i' }[kind || 'info'] || 'i';
    t.innerHTML = `<span class="t-ic" aria-hidden="true">${ic}</span><span class="t-m"></span>`;
    t.querySelector('.t-m').textContent = msg;
    root.appendChild(t);
    setTimeout(() => t.classList.add('show'), 10);
    setTimeout(() => { t.classList.remove('show'); setTimeout(() => t.remove(), 300); }, 3200);
  },

  /** حلقة نسبة. part = نسبة إضافية (الجاري) تُرسم بلون أفتح بعد المنتهي */
  ring(pct, size, label, color, part) {
    size = size || 160;
    const cl = v => Math.min(100, Math.max(0, Number(v) || 0));
    const sw = Math.max(8, Math.round(size / 11)), r = size / 2 - sw / 2 - 2, c = 2 * Math.PI * r, h = size / 2;
    const arc = (p, cls, style) => p > 0 ? `<circle cx="${h}" cy="${h}" r="${r}" class="${cls}" style="stroke-width:${sw};${style}"
        stroke-dasharray="${c.toFixed(1)}" stroke-dashoffset="${(c * (1 - p / 100)).toFixed(1)}" transform="rotate(-90 ${h} ${h})"/>` : '';
    const col = color || 'var(--primary)';
    return `<svg class="ring" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" role="img" aria-label="${cl(pct)}%">
      <circle cx="${h}" cy="${h}" r="${r}" class="ring-bg" style="stroke-width:${sw}"/>
      ${arc(cl(cl(pct) + cl(part)), 'ring-fg part', `stroke:${col}`)}${arc(cl(pct), 'ring-fg', `stroke:${col}`)}
      <text x="50%" y="50%" class="ring-txt" style="font-size:${Math.round(size * .24)}px" dominant-baseline="central" text-anchor="middle">${label != null ? label : cl(pct) + '%'}</text></svg>`;
  },

  /** بطاقة مرحلة: حلقة + رقم رئيسي + مفتاح ألوان مختصر */
  stat(o) {
    const { title, sub, color, cnt, n, size } = o;
    const pct = U.pct(cnt.done, n), part = U.pct(cnt.progress || 0, n);
    const rows = o.rows || [['d', 'منتهٍ', cnt.done], ['p', 'جارٍ', cnt.progress], ['n', 'لم يبدأ', cnt.none]];
    return `<div class="stat" style="--sc:${color}">
      <div class="stat-title">${U.esc(title)}${sub ? `<small>${U.esc(sub)}</small>` : ''}</div>
      <div class="stat-row">
        ${UI.ring(pct, size || 92, null, color, part)}
        <ul class="stat-list">${rows.map(([k, l, v]) => `<li><i class="dot ${k}"></i><span>${l}</span><b>${v}</b></li>`).join('')}
          <li class="tot"><span>من أصل</span><b>${n}</b></li></ul>
      </div></div>`;
  },

  bar(pct, cls) { return `<div class="bar ${cls || ''}"><i style="width:${Math.min(100, pct)}%"></i></div>`; },
};
