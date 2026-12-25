// الثوابت: أنواع الفواتير، الضريبة، طرق الدفع، الأصناف الافتراضية، أعمدة الأوراق

import { t, isEn } from './i18n.js';

/** يضيف خاصية label (وplural) تُترجم عند القراءة، ويحتفظ بالعربية في labelAr */
function localized(map) {
  const out = {};
  Object.entries(map).forEach(([k, v]) => {
    const o = { ...v, labelAr: v.label };
    Object.defineProperty(o, 'label', { get: () => t(v.label), enumerable: true });
    if (v.plural) Object.defineProperty(o, 'plural', { get: () => t(v.plural), enumerable: true });
    if (v.short) Object.defineProperty(o, 'short', { get: () => t(v.short), enumerable: true });
    out[k] = o;
  });
  return out;
}
/** خريطة نصوص بسيطة تُترجم عند القراءة */
function localizedFlat(map) {
  const out = {};
  Object.entries(map).forEach(([k, v]) => Object.defineProperty(out, k, { get: () => t(v), enumerable: true }));
  return out;
}

export const TYPES = localized({
  sale:            { label: 'فاتورة بيع',     short: 'بيع',          en: 'Sales Invoice',    party: 'customer', prefix: 'S-',  stock: -1, cls: 't-sale' },
  purchase:        { label: 'فاتورة شراء',    short: 'شراء',         en: 'Purchase Invoice', party: 'supplier', prefix: 'P-',  stock: +1, cls: 't-purchase' },
  sale_return:     { label: 'مرتجع مبيعات',   short: 'مرتجع بيع',    en: 'Sales Return',     party: 'customer', prefix: 'SR-', stock: +1, cls: 't-sret' },
  purchase_return: { label: 'مرتجع مشتريات',  short: 'مرتجع شراء',   en: 'Purchase Return',  party: 'supplier', prefix: 'PR-', stock: -1, cls: 't-pret' },
  quote:           { label: 'عرض سعر',        short: 'عرض سعر',      en: 'Quotation',        party: 'customer', prefix: 'Q-',  stock: 0,  cls: 't-quote' },
});
export const TYPE_KEYS = Object.keys(TYPES);

export const PARTY_KINDS = localized({
  customer: { label: 'زبون', plural: 'الزبائن' },
  supplier: { label: 'مورد', plural: 'الموردون' },
});

// النصوص العربية الثابتة (للفاتورة المطبوعة بالعربية مهما كانت لغة الواجهة)
export const TAX_STATUS_AR = { standard: 'خاضع', zero: 'نسبة صفرية 0%', exempt: 'معفى' };
export const PAY_METHODS_AR = { cash: 'نقدًا', transfer: 'تحويل بنكي', cheque: 'شيك' };

export const TAX_STATUS = localizedFlat(TAX_STATUS_AR);

export const PRICE_MODES = localizedFlat({
  notice: 'الضريبة للعلم فقط (5% من المجموع، لا تُضاف إليه)',
  exclusive: 'الأسعار غير شاملة للضريبة (تُضاف فوقها)',
  inclusive: 'الأسعار شاملة للضريبة (تُستخرج منها)',
});

export const PAY_METHODS = localizedFlat(PAY_METHODS_AR);

export const STATUS = localized({
  paid:      { label: 'مسدّدة',      cls: 's-paid' },
  partial:   { label: 'جزئية',       cls: 's-partial' },
  unpaid:    { label: 'غير مسدّدة',  cls: 's-unpaid' },
  open:      { label: 'مفتوح',       cls: 's-open' },
  converted: { label: 'محوّل لفاتورة', cls: 's-converted' },
});
export const PAY_STATUS_KEYS = ['paid', 'partial', 'unpaid'];

export const UNITS = ['كرتون', 'حبة'];

/** أعمدة كل ورقة في Google Sheets (يجب أن تطابق apps-script/Code.gs) */
export const SCHEMA = {
  Settings: ['key', 'value'],
  Items: ['id', 'name', 'size', 'unit', 'sellPrice', 'buyPrice', 'taxStatus', 'openingQty', 'active', 'sort', 'nameEn'],
  Parties: ['id', 'kind', 'name', 'vatNo', 'crNo', 'phone', 'address', 'notes', 'nameEn', 'addressEn'],
  Invoices: ['id', 'type', 'number', 'seq', 'date', 'partyId', 'partyName', 'partyVat', 'vatEnabled', 'vatRate', 'priceMode',
    'discountType', 'discountValue', 'gross', 'discount', 'netStandard', 'netZero', 'netExempt', 'netNoVat', 'net', 'vat', 'total',
    'paid', 'balance', 'status', 'notes', 'sourceId', 'convertedTo', 'createdAt', 'updatedAt'],
  Lines: ['id', 'invoiceId', 'itemId', 'name', 'size', 'unit', 'qty', 'price', 'taxStatus', 'gross', 'discount', 'net', 'vat', 'total', 'sort'],
  Payments: ['id', 'invoiceId', 'date', 'method', 'amount', 'ref', 'notes'],
};

export const NUMERIC = new Set(['sellPrice', 'buyPrice', 'openingQty', 'sort', 'seq', 'vatRate', 'discountValue', 'gross', 'discount',
  'netStandard', 'netZero', 'netExempt', 'netNoVat', 'net', 'vat', 'total', 'paid', 'balance', 'qty', 'price', 'amount']);
export const BOOLEAN = new Set(['active', 'vatEnabled']);

export const DEFAULT_SETTINGS = {
  nameAr: '',
  nameEn: '',
  logo: '',
  poBox: '',
  postalCode: '',
  phone: '',
  crNo: '',
  vatNo: '',
  addressAr: '',
  addressEn: '',
  footerNote: 'شكرًا لتعاملكم معنا',
  footerNoteEn: 'Thank you for your business',
  printLang: 'ar',
  invoiceLayout: 'simple',
  currency: 'ر.ع.',
  vatEnabled: true,
  vatRate: 5,
  priceMode: 'notice',
  numberPad: 4,
  ...Object.fromEntries(TYPE_KEYS.flatMap((t) => [[`prefix_${t}`, TYPES[t].prefix], [`start_${t}`, 1]])),
};

// ---------- الترجمة الإنجليزية للطباعة ----------
export const FLAVOR_EN = {
  'كولا': 'Cola', 'حمضيات': 'Citrus', 'ليمون': 'Lemon', 'توت': 'Berry', 'برتقال': 'Orange',
  'كولا دايت': 'Diet Cola', 'ليمون زيرو': 'Lemon Zero', 'صودا مياه غازية': 'Soda Water', 'كوكتيل': 'Cocktail',
};
export const UNIT_EN = { 'كرتون': 'Carton', 'حبة': 'Piece' };
export const TAX_STATUS_EN = { standard: 'Standard', zero: 'Zero-rated 0%', exempt: 'Exempt' };
export const PAY_METHODS_EN = { cash: 'Cash', transfer: 'Bank Transfer', cheque: 'Cheque' };
export const STATUS_EN = { paid: 'Paid', partial: 'Partially Paid', unpaid: 'Unpaid', open: 'Open', converted: 'Converted' };
export const PARTY_EN = { customer: 'Customer', supplier: 'Supplier' };
/** "250 مل" ← "250 ml" ، "1 لتر" ← "1 L" */
export function sizeEn(size) {
  return String(size || '').replace(/\s*مل\b|\s*مل$/g, ' ml').replace(/\s*لتر/g, ' L').replace(/\s+/g, ' ').trim();
}

/** عرض بيانات الأصناف بلغة الواجهة */
export const itemLabel = (it) => (isEn() ? it.nameEn || FLAVOR_EN[it.name] || it.name : it.name);
export const sizeLabel = (size) => (isEn() ? sizeEn(size) : size);
export const unitLabel = (u) => (isEn() ? UNIT_EN[u] || u : u);
export const partyLabel = (p) => (p ? (isEn() ? p.nameEn || p.name : p.name) : '');

const SIZE_ORDER = ['250 مل', '300 مل', '1 لتر', '2 لتر'];
export function sizeRank(size) {
  const i = SIZE_ORDER.indexOf(size);
  return i === -1 ? 99 : i;
}

/** الأصناف الافتراضية (سعر الشراء يُدخل من صفحة الأصناف) */
export function defaultItems() {
  const flavors7 = ['كولا', 'حمضيات', 'ليمون', 'توت', 'برتقال', 'كولا دايت', 'ليمون زيرو'];
  const list = [];
  const add = (size, name, price) => list.push({ name, size, price });
  flavors7.forEach((f) => add('250 مل', f, 3.9));
  add('250 مل', 'صودا مياه غازية', 3.6);
  add('250 مل', 'كوكتيل', 5.9);
  flavors7.forEach((f) => add('300 مل', f, 3.9));
  ['كولا', 'توت', 'ليمون', 'حمضيات', 'برتقال'].forEach((f) => add('1 لتر', f, 1.85));
  ['كولا', 'توت', 'حمضيات', 'ليمون', 'برتقال'].forEach((f) => add('2 لتر', f, 3.3));
  return list.map((x, i) => ({
    id: 'itm' + String(i + 1).padStart(3, '0'),
    name: x.name,
    nameEn: FLAVOR_EN[x.name] || '',
    size: x.size,
    unit: 'كرتون',
    sellPrice: x.price,
    buyPrice: 0,
    taxStatus: 'standard',
    openingQty: 0,
    active: true,
    sort: i + 1,
  }));
}
