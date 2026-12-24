// وكيل الذكاء الاصطناعي: يستخدم الطبقة المجانية من Gemini بمفتاح المستخدم، مباشرة من الهاتف.
import {
  UNITS, STALE_DAYS, today, num, validDate, searchProducts, ranking, history, storeName, byId, plan, spending, uid,
  ensureProduct, ensureStore, addPrice, addToList, findProduct, findStore,
} from './core.js?v=7';
import { CATEGORIES, catOf, movers, nameOf, restock, savings } from './smart.js?v=7';

const API = 'https://generativelanguage.googleapis.com/v1beta/';
// عند نفاد الحصة المجانية لنموذج أو إيقافه ننتقل لما بعده
const MODELS = ['gemini-3.8-flash', 'gemini-3.5-flash-lite', 'gemini-flash-latest'];
let good = null;

export class AiError extends Error {}

async function post(model, key, body) {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), 90000);
  try {
    const res = await fetch(`${API}models/${model}:generateContent`, {
      method: 'POST', signal: ctl.signal,
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify(body),
    });
    return { status: res.status, data: await res.json().catch(() => ({})) };
  } catch {
    throw new AiError(ctl.signal.aborted ? 'تأخر الرد كثيرًا. حاول مرة أخرى.' : 'تعذّر الاتصال. تأكد من الإنترنت ثم أعد المحاولة.');
  } finally { clearTimeout(t); }
}

async function generate(key, body) {
  if (!key) throw new AiError('أضف مفتاح Gemini المجاني من الإعدادات أولًا.');
  let status = 0;
  for (const m of [...new Set([good, ...MODELS].filter(Boolean))]) {
    const r = await post(m, key, body);
    status = r.status;
    if (status === 200) {
      const c = r.data.candidates?.[0];
      if (!c?.content?.parts?.length) throw new AiError('لم يصل رد مفهوم. حاول بصورة أوضح أو صياغة أخرى.');
      if (c.finishReason === 'MAX_TOKENS') throw new AiError('الفاتورة طويلة جدًا. صوّرها على جزأين واحفظ كل جزء وحده.');
      good = m;
      return c.content;
    }
    const msg = JSON.stringify(r.data.error || {});
    if (status === 401 || /API_KEY_INVALID|API key/i.test(msg)) throw new AiError('المفتاح غير صحيح. انسخه كاملًا من Google AI Studio.');
    if (status === 403) throw new AiError('هذا المفتاح لا يملك صلاحية استخدام Gemini. أنشئ مفتاحًا جديدًا.');
    if (status === 400) throw new AiError('لم يقبل Gemini الطلب. جرّب صورة أخرى.');
  }
  throw new AiError(status === 429
    ? 'انتهت الحصة المجانية مؤقتًا. انتظر دقيقة، وإن تكرر فجرّب غدًا، أو أدخل الأسعار يدويًا.'
    : 'خدمة Gemini مشغولة الآن. حاول بعد قليل.');
}
const textOf = (c) => c.parts.filter((p) => p.text && !p.thought).map((p) => p.text).join('');

export const testKey = (key) => generate(key, { contents: [{ role: 'user', parts: [{ text: 'قل: تم' }] }] });

/* ---------- قراءة الفاتورة ---------- */

/** يصغّر الصورة حتى تُرسل بسرعة ويبقى النص مقروءًا. */
export async function toPart(file) {
  let blob = file;
  if (file.type !== 'application/pdf') {
    let bmp;
    try { bmp = await createImageBitmap(file, { imageOrientation: 'from-image' }); } catch { throw new AiError('تعذّر فتح هذه الصورة. جرّب صورة JPG أو PNG.'); }
    const k = Math.min(1, 2200 / Math.max(bmp.width, bmp.height));
    const c = document.createElement('canvas');
    c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
    c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
    bmp.close();
    blob = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.86));
  } else if (file.size > 14e6) throw new AiError('ملف PDF كبير جدًا.');
  const url = await new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = no; r.readAsDataURL(blob); });
  return { inlineData: { mimeType: blob.type, data: url.split(',')[1] } };
}

const SCHEMA = {
  type: 'object',
  properties: {
    is_receipt: { type: 'boolean' },
    store: { type: 'string' },
    store_id: { type: 'string', description: 'معرّف المحل المطابق من القائمة أو نص فارغ' },
    date: { type: 'string', description: 'YYYY-MM-DD أو نص فارغ' },
    total: { type: 'number', description: 'المبلغ النهائي المدفوع أو 0' },
    items: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          raw: { type: 'string' }, name: { type: 'string' }, product_id: { type: 'string' },
          qty: { type: 'number' }, size: { type: 'number' }, unit: { type: 'string', enum: Object.keys(UNITS) }, price: { type: 'number' },
          category: { type: 'string', enum: CATEGORIES.map((c) => c.id) },
        },
        required: ['raw', 'name', 'product_id', 'qty', 'size', 'unit', 'price', 'category'],
      },
    },
  },
  required: ['is_receipt', 'store', 'store_id', 'date', 'total', 'items'],
};

export async function readReceipt(st, files) {
  const parts = await Promise.all(files.map(toPart));
  const known = searchProducts(st, '').slice(0, 400).map((p) => `${p.id}\t${p.name}`).join('\n');
  const stores = st.stores.map((s) => `${s.id}\t${s.name}`).join('\n');
  const prompt = `استخرج بيانات فاتورة الشراء من الصور (قد تكون عدة صور لفاتورة واحدة؛ لا تكرر البنود المتداخلة).
تاريخ اليوم ${today()}، والعملة ${st.settings.currency}. التواريخ في الفواتير غالبًا يوم/شهر/سنة.
- raw: نص البند كما هو مطبوع.
- name: اسم عربي قصير وواضح للمنتج مع علامته التجارية إن ظهرت، بلا حجم ولا وزن ولا سعر.
- size و unit: محتوى العبوة الواحدة (كيس 5 كيلو: 5 و kg، علبة 170 غرام: 170 و g، طبق 30 بيضة: 30 و pc). إن لم يظهر الحجم فاكتب 1 و pc.
- المنتجات الموزونة: size=1 و unit=kg و qty=الوزن و price=سعر الكيلو.
- qty: عدد العبوات. price: ما دُفع فعلًا للعبوة الواحدة بعد الخصم وشاملًا الضريبة، فيكون price × qty مساويًا لإجمالي البند.
- product_id: معرّف المنتج نفسه من القائمة أدناه (النوع والعلامة نفسهما وإن اختلف الحجم)، وإلا فنص فارغ. لا تخمّن.
- category: قسم المنتج في المحل: ${CATEGORIES.map((c) => `${c.id}=${c.name}`).join('، ')}.
- تجاهل المجاميع والضريبة والدفع والباقي كبنود. لا تخترع بندًا أو رقمًا لا تراه.
- إن لم تكن الصورة فاتورة أو كانت غير مقروءة فاجعل is_receipt=false و items فارغة.
محلات معروفة:\n${stores || 'لا يوجد'}\nمنتجات معروفة:\n${known || 'لا يوجد'}`;
  const c = await generate(st.settings.key, {
    contents: [{ role: 'user', parts: [...parts, { text: prompt }] }],
    generationConfig: { responseMimeType: 'application/json', responseJsonSchema: SCHEMA, maxOutputTokens: 32000 },
  });
  let d;
  try { d = JSON.parse(textOf(c)); } catch { throw new AiError('لم أفهم الفاتورة. صوّرها من جديد بإضاءة أفضل.'); }
  const draft = toDraft(st, d);
  if (!d.is_receipt || !draft.items.length) throw new AiError('لم أجد بنودًا واضحة في الصورة. قرّب الكاميرا وافرد الفاتورة ثم أعد التصوير.');
  return draft;
}

export function toDraft(st, d) {
  const store = byId(st.stores, d.store_id) || findStore(st, d.store);
  return {
    source: 'ai', storeId: store?.id || null, storeName: store?.name || String(d.store || '').trim(),
    date: validDate(d.date) && d.date <= today() ? d.date : today(),
    total: num(d.total),
    items: (Array.isArray(d.items) ? d.items : []).filter((i) => i?.name || i?.raw).map((i) => {
      const raw = String(i.raw || '').trim();
      // ما أكّده المستخدم سابقًا أصدق من تخمين النموذج
      const p = findProduct(st, raw) || byId(st.products, i.product_id) || findProduct(st, i.name || '');
      return {
        id: uid(), raw, name: p?.name || String(i.name || raw).trim(), productId: p?.id || null,
        qty: num(i.qty) || 1, size: num(i.size) || 1, unit: UNITS[i.unit] ? i.unit : 'pc', price: num(i.price),
        ...(CATEGORIES.some((c) => c.id === i.category) && { cat: i.category }),
      };
    }),
  };
}

/* ---------- المحادثة مع أدوات على بيانات الهاتف ---------- */

const S = { type: 'string' }, N = { type: 'number' };
const tool = (name, description, properties = {}, required = []) => ({ name, description, parametersJsonSchema: { type: 'object', properties, required } });
const TOOLS = [
  tool('search_products', 'ابحث في المنتجات المسجّلة وأرجع آخر سعر في كل محل من الأرخص للأغلى. نص فارغ يعيد أحدث المنتجات. استخدم category لأغراض قسم كامل.', { query: S, category: { type: 'string', enum: CATEGORIES.map((c) => c.id), description: CATEGORIES.map((c) => `${c.id}=${c.name}`).join('، ') } }, ['query']),
  tool('price_history', 'كل الأسعار السابقة لمنتج واحد.', { product_id: S }, ['product_id']),
  tool('shopping_plan', 'قائمة الشراء الحالية وأين يُشترى كل غرض بأرخص سعر وتكلفة كل محل.'),
  tool('spending', 'مجموع المشتريات وتوزيعها على المحلات بين تاريخين YYYY-MM-DD.', { from: S, to: S }),
  tool('insights', 'أغراض حان وقت شرائها حسب عادة المستخدم، وما ارتفع أو انخفض سعره، والتوفير هذا الشهر.'),
  tool('list_stores', 'أسماء المحلات المسجّلة.'),
  tool('add_to_list', 'أضف غرضًا إلى قائمة الشراء.', { product: S, qty: N }, ['product']),
  tool('record_price', 'سجّل سعرًا ذكره المستخدم صراحة. لا تستخدمها دون سعر ومحل واضحين.', {
    product: S, store: S, price: N, size: N, unit: { type: 'string', enum: Object.keys(UNITS) }, qty: N, bought: { type: 'boolean' }, date: S,
  }, ['product', 'store', 'price']),
];

const round = (n) => Math.round(n * 1000) / 1000;
export function runTool(st, name, a = {}) {
  const row = (p) => ({ store: storeName(st, p.storeId), price: p.price, size: p.size, unit: p.unit, date: p.date, bought: p.bought, ...(p.offer && { temporary_offer: true }) });
  switch (name) {
    case 'search_products': {
      const all = searchProducts(st, a.query || '').filter((p) => !a.category || catOf(p).id === a.category);
      return { count: all.length, products: all.slice(0, 25).map((p) => ({ id: p.id, name: p.name, category: catOf(p).name, prices: ranking(st, p.id).map((r) => ({ ...row(r), price_per_kg_l_or_piece: round(r.up) })) })) };
    }
    case 'price_history': {
      const p = byId(st.products, a.product_id);
      return p ? { name: p.name, history: history(st, p.id).slice(0, 60).map(row) } : { error: 'منتج غير موجود' };
    }
    case 'shopping_plan': {
      const p = plan(st);
      const nm = (r) => byId(st.products, r.item.productId)?.name;
      return {
        cheapest_split: p.groups.map((g) => ({ store: storeName(st, g.storeId), total: round(g.total), items: g.rows.map((r) => ({ name: nm(r), qty: r.item.qty, cost: round(r.cost) })) })),
        split_total: round(p.total), items_with_prices: p.knownCount,
        one_store: p.stores.map((s) => ({ store: storeName(st, s.storeId), items_covered: s.count, total: round(s.total) })), no_price_yet: p.unknown.map(nm),
      };
    }
    case 'spending': { const s = spending(st, validDate(a.from) && a.from, validDate(a.to) && a.to); return { ...s, total: round(s.total) }; }
    case 'insights': {
      const s = savings(st, today().slice(0, 8) + '01');
      return {
        restock: restock(st).slice(0, 15).map((r) => ({ name: nameOf(st, r.productId), usually_every_days: r.every, last_bought_days_ago: r.since })),
        price_changes: movers(st).slice(0, 25).map((m) => ({ name: nameOf(st, m.productId), store: storeName(st, m.now.storeId), percent: Math.round(m.pct), from: m.old.price, to: m.now.price })),
        month_saved_vs_other_stores_average: round(s.saved), month_could_have_saved_at_cheapest: round(s.missed),
      };
    }
    case 'list_stores': return { stores: st.stores.map((s) => s.name) };
    case 'add_to_list': {
      if (!String(a.product || '').trim()) return { error: 'اسم المنتج ناقص' };
      const p = ensureProduct(st, String(a.product));
      addToList(st, p.id, num(a.qty) || 1);
      return { ok: true, changed: `أضفت «${p.name}» إلى القائمة` };
    }
    case 'record_price': {
      if (!String(a.product || '').trim() || !String(a.store || '').trim() || !(num(a.price) > 0)) return { error: 'المنتج أو المحل أو السعر ناقص' };
      const p = ensureProduct(st, String(a.product)), s = ensureStore(st, String(a.store));
      const last = history(st, p.id)[0];
      addPrice(st, {
        productId: p.id, storeId: s.id, price: num(a.price), size: num(a.size) || last?.size || 1,
        unit: UNITS[a.unit] ? a.unit : (!a.size && last?.unit) || 'pc', qty: num(a.qty) || 1,
        bought: a.bought !== false, date: validDate(a.date) && a.date <= today() ? a.date : today(),
      });
      return { ok: true, changed: `سجّلت «${p.name}» بسعر ${num(a.price)} في ${s.name}` };
    }
    default: return { error: 'أداة غير معروفة' };
  }
}

/** يرجع {text, changes}. الأدوات تعمل على الهاتف، ولا يُرسل للنموذج إلا ما يطلبه منها. */
export async function chat(st, messages) {
  const contents = messages.slice(-12).map((m) => ({ role: m.role === 'user' ? 'user' : 'model', parts: [{ text: m.text }] }));
  while (contents[0]?.role === 'model') contents.shift();
  const body = {
    systemInstruction: { parts: [{ text: `أنت وكيل تسوّق منزلي داخل تطبيق «وين أرخص». تساعد المستخدم على معرفة أين يشتري بأقل سعر اعتمادًا على سجل مشترياته.
اليوم ${today()}، والعملة ${st.settings.currency}. أجب بالعربية بإيجاز، وابدأ بالنتيجة: المحل والسعر والفرق وتاريخ السعر.
لا تذكر سعرًا أو محلًا إلا من نتائج الأدوات. إن لم تجد بيانات فقل ذلك. قارن بسعر الكيلو أو اللتر أو الحبة عند اختلاف الأحجام، ونبّه إن كان السعر أقدم من ${STALE_DAYS} يومًا.
لا تسجّل سعرًا إلا إذا طلب المستخدم ذلك أو أخبرك أنه اشترى. لقراءة صورة فاتورة وجّهه إلى زر الكاميرا.` }] },
    contents, tools: [{ functionDeclarations: TOOLS }],
  };
  const changes = [];
  for (let i = 0; i < 6; i++) {
    let c;
    try { c = await generate(st.settings.key, body); } catch (e) {
      if (changes.length) return { text: `نفّذت المطلوب، لكن تعذّر إكمال الرد: ${e.message}`, changes };
      throw e;
    }
    const calls = c.parts.filter((p) => p.functionCall);
    if (!calls.length) return { text: textOf(c).trim() || 'تم.', changes };
    contents.push({ role: 'model', parts: c.parts }); // كما هو، مع توقيع التفكير
    contents.push({ role: 'user', parts: calls.map(({ functionCall: f }) => {
      const response = runTool(st, f.name, f.args);
      if (response.changed) changes.push(response.changed);
      return { functionResponse: { name: f.name, ...(f.id && { id: f.id }), response } };
    }) });
  }
  return { text: 'لم أصل إلى جواب. جرّب سؤالًا أبسط.', changes };
}
