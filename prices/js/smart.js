// تحليل السجل: مواعيد الشراء، حركة الأسعار، التوفير، الأقسام. منطق خالص بلا واجهة.
import { byId, dimOf, daysAgo, history, norm, num, today, unitPrice } from './core.js?v=7';

/* ---------- أقسام المحل ---------- */

// ترتيب الفحص مهم: «عصير برتقال» مشروب لا فاكهة، و«معجون أسنان» عناية لا معلبات
const CATS = [
  ['clean', 'المنظفات', 11, 'غسيل منظف كلور صابون اسفنج مناديل محارم اكياس قمامه معطر ديتول تايد بريل فلاش جلي قصدير مبيض ملمع مبيد سله سلات حشرات كلوركس ديتول فيري داوني كمفورت ورق المنيوم نايلون'],
  ['care', 'العناية', 10, 'شامبو اسنان فرشاه مزيل عطر كريم شعر حلاقه لوشن بلسم فوط معقم كولونيا قطن شفره شفرات'],
  ['baby', 'الأطفال', 9, 'حفاض حفاضات بامبرز رضع اطفال سيريلاك بيبي'],
  ['frozen', 'المجمدات', 8, 'مجمد مجمده مجمدات ايسكريم برجر ناجت سمبوسه بطاطا كباب سمبوسك'],
  ['drink', 'المشروبات', 7, 'عصير ماء مياه بيبسي كولا كوكاكولا سفن ميرندا شاي قهوه نسكافيه مشروب شراب فيمتو كرك كابتشينو نسكويك ريدبول طاقه غازي ليبتون تانج سيفن'],
  ['can', 'المعلبات والزيوت', 5, 'زيت معجون صلصه تونه معلب معلبه كاتشب مايونيز خل زيتون فول حمص شطه مربي عسل طحينه ذره صويا كشمش مخلل مخللات سردين نوتيلا'],
  ['snack', 'الحلويات والتسالي', 6, 'شوكولاته بسكويت شيبس  حلوي كيك مكسرات علك فشار تمر حلاوه كاكاو جالكسي كتكات مكسر لوز كاجو فستق جوز ويفر دونات ايس'],
  ['dairy', 'الألبان والبيض', 2, 'حليب لبن روب زبادي جبن جبنه قشطه زبده بيض لبنه كريمه موزاريلا سمن لبان جبنة كرافت المراعي مزون'],
  ['meat', 'اللحوم والأسماك', 3, 'لحم دجاج سمك روبيان كبده مفروم نقانق مرتديلا تونا ستيك ربيان جمبري غنم بقر نقانق سجق ديك'],
  ['bread', 'المخبوزات', 1, 'خبز صمون توست كرواسون رخال فطير روتي برغر كعك تميس سندويش'],
  ['dry', 'الحبوب والبهارات', 4, 'ارز رز سكر ملح طحين دقيق معكرونه مكرونه شعيريه عدس شوفان كورن بهارات فلفل كركم هيل كمون نودلز فاصوليا خميره برغل جريش سميد حبوب زعفران قرفه زنجبيل ماجي مكعبات اندومي نشا فانيلا بيكنج شعير'],
  ['fresh', 'الخضار والفواكه', 0, 'طماط طماطم بصل ثوم خيار خس جزر بطاط ليمون موز تفاح برتقال عنب بطيخ مانجو فراوله باذنجان كوسه بقدونس كزبره نعناع خضار فواكه فاكهه افوكادو رمان ملفوف زهره بروكلي فطر كيوي اناناس جوافه بابايا خوخ مشمش سبانخ جرجير شمام رويد كمثري بطاطس ورقيات'],
].map(([id, name, order, words]) => ({ id, name, order, words: words.split(' ') }));
const OTHER = { id: 'other', name: 'أخرى', order: 12 };
const memo = new Map();
export function category(name) {
  if (!memo.has(name)) {
    const ws = norm(name).split(' ');
    memo.set(name, CATS.find((c) => ws.some((w) => c.words.some((k) => w === k || (k.length > 3 && w.startsWith(k))))) || OTHER);
  }
  return memo.get(name);
}
/** كل الأقسام بترتيبها في المحل. */
export const CATEGORIES = [...CATS, OTHER].sort((a, b) => a.order - b.order);
/** قسم الغرض: ما اختاره المستخدم أولًا، وإلا يُعرف من الاسم. */
export const catOf = (p) => (p && CATEGORIES.find((c) => c.id === p.cat)) || category(p?.name || '');
/** الأقسام التي يذكرها البحث: «ألبان» أو «خضار». */
export function matchCategories(q) {
  const n = norm(q);
  return n.length < 3 ? [] : CATEGORIES.filter((c) => norm(c.name).includes(n));
}
/** إنفاق كل قسم، من الأكبر إلى الأصغر. */
export function byCategory(st, from) {
  const sum = new Map();
  for (const p of st.prices) if (p.bought && p.date >= from) {
    const c = catOf(byId(st.products, p.productId));
    sum.set(c, (sum.get(c) || 0) + p.price * p.qty);
  }
  return [...sum].map(([cat, total]) => ({ cat, total })).sort((a, b) => b.total - a.total);
}

/* ---------- إدخال عدة أغراض دفعة واحدة ---------- */

/** «حليب، خبز، 2 بيض» أو نص قائمة ملصوق من واتساب. */
export function parseItems(text) {
  return String(text).split(/[\n،;؛]+|(?<![\d٠-٩]),|,(?![\d٠-٩])/)
    .map((s) => s.replace(/https?:\S+/g, '').replace(/\([^)]*\)\s*$/, '').replace(/^[\s•*\-–☐✓]+/, '').trim())
    .filter((s) => s && !/[:：]$/.test(s))
    .map((s) => {
      let m = s.match(/^([\d٠-٩]+)\s+(.+)$/);
      if (m) return { name: m[2], qty: num(m[1]) || 1 };
      m = s.match(/^(.+?)\s*[×xX*]\s*([\d٠-٩]+)$/);
      return m ? { name: m[1], qty: num(m[2]) || 1 } : { name: s, qty: 1 };
    })
    .filter((i) => norm(i.name)).map((i) => ({ name: i.name.slice(0, 80), qty: Math.min(i.qty, 99) })).slice(0, 100);
}

/** قائمة داخل رابط: ما بعد # لا يُرسل إلى أي خادم. */
export function encodeList(items) {
  const bytes = new TextEncoder().encode(JSON.stringify(items.map((i) => [i.name, i.qty])));
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
export function decodeList(s) {
  try {
    const raw = atob(s.replace(/-/g, '+').replace(/_/g, '/'));
    const a = JSON.parse(new TextDecoder().decode(Uint8Array.from(raw, (c) => c.charCodeAt(0))));
    return a.filter((x) => Array.isArray(x) && typeof x[0] === 'string' && norm(x[0])).slice(0, 100)
      .map(([name, q]) => ({ name: name.trim().slice(0, 80), qty: Math.min(num(q) || 1, 99) }));
  } catch { return []; }
}

/* ---------- حان وقت شرائها ---------- */

/** أغراض تُشترى بانتظام واقترب موعدها. يحتاج ثلاثة أيام شراء مختلفة على الأقل. */
export function restock(st, now = today()) {
  const days = new Map();
  for (const p of st.prices) if (p.bought) (days.get(p.productId) || days.set(p.productId, new Set()).get(p.productId)).add(p.date);
  const listed = new Set(st.list.filter((l) => !l.done).map((l) => l.productId));
  const out = [];
  for (const [productId, set] of days) {
    if (set.size < 3 || listed.has(productId)) continue;
    const d = [...set].sort().slice(-8);
    const gaps = d.slice(1).map((x, i) => daysAgo(d[i], x)).sort((a, b) => a - b);
    const every = gaps[Math.floor(gaps.length / 2)], since = daysAgo(d.at(-1), now);
    // ما توقف المستخدم عن شرائه منذ زمن لا نقترحه
    if (every >= 2 && since >= every * 0.85 && since <= every * 4) out.push({ productId, every, since });
  }
  return out.sort((a, b) => b.since / b.every - a.since / a.every);
}

/* ---------- حركة الأسعار ---------- */

/** آخر تغيّر لكل غرض في المحل نفسه خلال 90 يومًا، من أكبر ارتفاع إلى أكبر انخفاض. */
export function movers(st, within = 90) {
  const out = [];
  for (const { id } of st.products) {
    const byStore = new Map();
    for (const p of history(st, id)) {
      if (p.offer) continue;
      const k = p.storeId + dimOf(p.unit), g = byStore.get(k);
      if (!g) byStore.set(k, { now: p }); else if (!g.old && p.date !== g.now.date) g.old = p;
    }
    let top = null;
    for (const g of byStore.values()) {
      if (!g.old || daysAgo(g.now.date) > within) continue;
      const pct = (unitPrice(g.now) / unitPrice(g.old) - 1) * 100;
      if (Math.abs(pct) >= 2 && (!top || g.now.date > top.now.date)) top = { productId: id, pct, ...g };
    }
    if (top) out.push(top);
  }
  return out.sort((a, b) => b.pct - a.pct);
}

/** سعر الوحدة عبر الزمن لقياس واحد، مع الأقل والمتوسط. */
export function trend(st, productId, dim) {
  const h = history(st, productId), d = dim || (h[0] && dimOf(h[0].unit));
  const pts = h.filter((p) => dimOf(p.unit) === d).reverse().map((p) => ({ ...p, up: unitPrice(p) }));
  if (!pts.length) return null;
  return { dim: d, pts, days: new Set(pts.map((p) => p.date)).size, low: pts.reduce((a, p) => (p.up <= a.up ? p : a)), avg: pts.reduce((a, p) => a + p.up, 0) / pts.length };
}

/* ---------- التوفير والميزانية ---------- */

/**
 * يقارن كل ما اشتريته بآخر سعر معروف حينها في المحلات الأخرى (خلال 180 يومًا).
 * saved: ما دفعته أقل من متوسطها. missed: ما كنت ستوفره عند أرخصها.
 */
export function savings(st, from, to = today()) {
  let saved = 0, missed = 0;
  for (const { id } of st.products) {
    const h = history(st, id);
    for (const p of h) {
      if (!p.bought || p.date < from || p.date > to) continue;
      const seen = new Map();
      for (const o of h) {
        if (o.storeId !== p.storeId && dimOf(o.unit) === dimOf(p.unit) && o.date <= p.date && daysAgo(o.date, p.date) <= 180 && !seen.has(o.storeId)) seen.set(o.storeId, unitPrice(o));
      }
      if (!seen.size) continue;
      const others = [...seen.values()], amount = (p.price * p.qty) / unitPrice(p), mine = unitPrice(p);
      saved += Math.max(0, others.reduce((a, b) => a + b, 0) / others.length - mine) * amount;
      missed += Math.max(0, mine - Math.min(...others)) * amount;
    }
  }
  return { saved, missed };
}

/** إنفاق آخر n أشهر، من الأقدم إلى الحالي. */
export function months(st, n = 6, now = today()) {
  const [y, m] = now.split('-').map(Number), out = [];
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(y, m - 1 - i, 1);
    out.push({ key: today(d).slice(0, 7), total: 0 });
  }
  for (const p of st.prices) if (p.bought) { const x = out.find((o) => p.date.startsWith(o.key)); if (x) x.total += p.price * p.qty; }
  return out;
}

export const nameOf = (st, id) => byId(st.products, id)?.name || '';
