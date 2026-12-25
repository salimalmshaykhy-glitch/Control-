// كل الحسابات: الفاتورة، المخزون، الضريبة، كشف الحساب، لوحة الأرقام
import { t } from './i18n.js';
import { num, r3, inRange } from './util.js';
import { TYPES, TYPE_KEYS, PAY_METHODS, sizeRank } from './schema.js';

/**
 * يحسب أسطر الفاتورة وإجمالياتها ويعدّل الكائن نفسه.
 * الخصم يوزَّع على الأسطر بنسبة قيمتها ثم تُحسب الضريبة.
 */
export function computeInvoice(inv) {
  const enabled = !!inv.vatEnabled;
  const rate = enabled ? num(inv.vatRate) / 100 : 0;
  const inclusive = inv.priceMode === 'inclusive';
  // notice: تُحسب الضريبة على المجموع وتُعرض للعلم فقط، ولا تُضاف إلى الإجمالي المستحق
  const notice = inv.priceMode === 'notice';
  const lines = (inv.lines || []).filter((l) => num(l.qty) !== 0);

  let gross = 0;
  lines.forEach((l) => {
    l.qty = num(l.qty);
    l.price = num(l.price);
    l.gross = r3(l.qty * l.price);
    gross += l.gross;
  });
  gross = r3(gross);

  let disc = 0;
  if (inv.discountType === 'percent') disc = r3((gross * num(inv.discountValue)) / 100);
  else if (inv.discountType === 'amount') disc = r3(num(inv.discountValue));
  disc = Math.max(0, Math.min(disc, gross));

  let remaining = disc;
  const t = { netStandard: 0, netZero: 0, netExempt: 0, netNoVat: 0, vat: 0 };
  lines.forEach((l, i) => {
    l.discount = i === lines.length - 1 ? r3(remaining) : r3(gross ? (disc * l.gross) / gross : 0);
    remaining = r3(remaining - l.discount);
    const after = l.gross - l.discount;
    const r = enabled && l.taxStatus === 'standard' ? rate : 0;
    // القيم غير المقرّبة تُجمع للإجمالي، والتقريب يتم مرة واحدة على مستوى الفاتورة
    const net = inclusive && r ? after / (1 + r) : after;
    const vat = inclusive && r ? after - net : after * r;
    l.net = r3(net);
    l.vat = r3(vat);
    l.total = r3(net + vat);
    if (!enabled) t.netNoVat += net;
    else if (l.taxStatus === 'zero') t.netZero += net;
    else if (l.taxStatus === 'exempt') t.netExempt += net;
    else t.netStandard += net;
    t.vat += vat;
  });

  inv.lines = lines;
  inv.gross = gross;
  inv.discount = disc;
  inv.netStandard = r3(t.netStandard);
  inv.netZero = r3(t.netZero);
  inv.netExempt = r3(t.netExempt);
  inv.netNoVat = r3(t.netNoVat);
  inv.vat = r3(t.vat);
  inv.net = r3(t.netStandard + t.netZero + t.netExempt + t.netNoVat);
  if (inclusive) inv.net = r3(after_total(gross, disc) - inv.vat); // الإجمالي = المبلغ المدفوع بالضبط
  inv.total = notice ? inv.net : r3(inv.net + inv.vat);
  inv.paid = r3((inv.payments || []).reduce((s, p) => s + num(p.amount), 0));
  inv.balance = r3(inv.total - inv.paid);
  inv.status = statusOf(inv);
  return inv;
}

function after_total(gross, disc) {
  return r3(gross - disc);
}

export function statusOf(inv) {
  if (inv.type === 'quote') return inv.convertedTo ? 'converted' : 'open';
  if (inv.total <= 0.0005 || inv.paid >= inv.total - 0.0005) return 'paid';
  if (inv.paid > 0.0005) return 'partial';
  return 'unpaid';
}

/** تجميع الأسطر حسب حجم العبوة مع مجموع فرعي */
export function groupBySize(lines) {
  const map = new Map();
  lines.forEach((l) => {
    const k = l.size || 'أخرى';
    if (!map.has(k)) map.set(k, []);
    map.get(k).push(l);
  });
  return [...map.entries()]
    .sort((a, b) => sizeRank(a[0]) - sizeRank(b[0]))
    .map(([size, ls]) => ({
      size,
      lines: ls,
      qty: r3(ls.reduce((s, l) => s + num(l.qty), 0)),
      gross: r3(ls.reduce((s, l) => s + num(l.gross), 0)),
      vat: r3(ls.reduce((s, l) => s + num(l.vat), 0)),
      total: r3(ls.reduce((s, l) => s + num(l.total), 0)),
    }));
}

/** رصيد المخزون لكل صنف حتى تاريخ (اختياري) */
export function stockReport(items, invoices, to = '') {
  const rows = new Map(
    items.map((it) => [it.id, { item: it, opening: num(it.openingQty), purchase: 0, sale: 0, sale_return: 0, purchase_return: 0 }])
  );
  invoices.forEach((inv) => {
    if (inv.type === 'quote' || (to && inv.date > to)) return;
    inv.lines.forEach((l) => {
      let row = rows.get(l.itemId);
      if (!row) {
        row = { item: { id: l.itemId, name: l.name, size: l.size, unit: l.unit, active: false }, opening: 0, purchase: 0, sale: 0, sale_return: 0, purchase_return: 0 };
        rows.set(l.itemId, row);
      }
      row[inv.type] += num(l.qty);
    });
  });
  return [...rows.values()]
    .map((r) => ({ ...r, balance: r3(r.opening + r.purchase - r.sale + r.sale_return - r.purchase_return) }))
    .sort((a, b) => sizeRank(a.item.size) - sizeRank(b.item.size) || num(a.item.sort) - num(b.item.sort));
}

/** التقرير الضريبي لفترة */
export function taxReport(invoices, from, to) {
  const by = {};
  TYPE_KEYS.filter((t) => t !== 'quote').forEach((t) => {
    by[t] = { count: 0, netStandard: 0, netZero: 0, netExempt: 0, netNoVat: 0, net: 0, vat: 0, total: 0 };
  });
  invoices.forEach((inv) => {
    if (inv.type === 'quote' || !inRange(inv.date, from, to)) return;
    const b = by[inv.type];
    b.count++;
    ['netStandard', 'netZero', 'netExempt', 'netNoVat', 'net', 'vat', 'total'].forEach((k) => (b[k] = r3(b[k] + num(inv[k]))));
  });
  const output = r3(by.sale.vat - by.sale_return.vat);
  const input = r3(by.purchase.vat - by.purchase_return.vat);
  return { by, output, input, net: r3(output - input) };
}

/**
 * كشف حساب طرف.
 * الزبون: البيع مدين (عليه)، التحصيل ومرتجع البيع دائن (له).
 * المورد: الشراء دائن (له)، الدفع ومرتجع الشراء مدين (عليه).
 * الرصيد موجب = لصالحنا (الزبون مدين لنا) / للمورد = مستحق له.
 */
export function statement(party, invoices, from, to) {
  const isCustomer = party.kind === 'customer';
  const entries = [];
  invoices.forEach((inv) => {
    if (inv.partyId !== party.id || inv.type === 'quote') return;
    const T = TYPES[inv.type];
    // الاتجاه: +1 يزيد الرصيد (مستحق على الطرف للزبون / مستحق للطرف للمورد)
    const invSign = inv.type === 'sale' || inv.type === 'purchase' ? 1 : -1;
    const k = inv.date + (inv.createdAt || '') + inv.id;
    entries.push({ date: inv.date, key: k, kind: 'invoice', desc: T.label, ref: inv.number, invId: inv.id, amount: inv.total * invSign, order: 0 });
    (inv.payments || []).forEach((p) => {
      const desc = invSign > 0 ? (isCustomer ? t('تحصيل') : t('دفعة للمورد')) : isCustomer ? t('رد مبلغ للزبون') : t('استرداد من المورد');
      const pd = p.date || inv.date;
      entries.push({ date: pd, key: pd === inv.date ? k : pd, kind: 'payment', desc: `${desc} — ${PAY_METHODS[p.method] || ''}`.replace(/ — $/, ''), ref: inv.number, invId: inv.id, amount: -num(p.amount) * invSign, order: 1, method: p.method });
    });
  });
  entries.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.key < b.key ? -1 : a.key > b.key ? 1 : a.order - b.order));
  let opening = 0;
  const rows = [];
  entries.forEach((e) => {
    if (from && e.date < from) opening = r3(opening + e.amount);
    else if (!to || e.date <= to) rows.push(e);
  });
  let bal = opening;
  let debit = 0, credit = 0;
  rows.forEach((e) => {
    bal = r3(bal + e.amount);
    e.balance = bal;
    // للزبون: الزيادة = مدين. للمورد: الزيادة = دائن.
    const inc = e.amount > 0 ? r3(e.amount) : 0;
    const dec = e.amount < 0 ? r3(-e.amount) : 0;
    e.debit = isCustomer ? inc : dec;
    e.credit = isCustomer ? dec : inc;
    debit = r3(debit + e.debit);
    credit = r3(credit + e.credit);
  });
  return { opening, rows, debit, credit, closing: bal };
}

/** رصيد كل طرف (لكل الفترات) */
export function partyBalance(partyId, invoices) {
  let b = 0;
  invoices.forEach((inv) => {
    if (inv.partyId !== partyId || inv.type === 'quote') return;
    const sign = inv.type === 'sale' || inv.type === 'purchase' ? 1 : -1;
    b += sign * num(inv.balance);
  });
  return r3(b);
}

/** لوحة الأرقام لفترة */
export function dashboard(invoices, from, to) {
  const byType = {};
  TYPE_KEYS.forEach((t) => (byType[t] = { count: 0, total: 0, paid: 0, balance: 0, vat: 0, status: {} }));
  const payIn = { sale: 0, purchase: 0, sale_return: 0, purchase_return: 0 };
  invoices.forEach((inv) => {
    (inv.payments || []).forEach((p) => {
      if (inv.type !== 'quote' && inRange(p.date || inv.date, from, to)) payIn[inv.type] = r3(payIn[inv.type] + num(p.amount));
    });
    if (!inRange(inv.date, from, to)) return;
    const b = byType[inv.type];
    b.count++;
    b.total = r3(b.total + num(inv.total));
    b.paid = r3(b.paid + num(inv.paid));
    b.balance = r3(b.balance + num(inv.balance));
    b.vat = r3(b.vat + num(inv.vat));
    b.status[inv.status] = (b.status[inv.status] || 0) + 1;
  });
  return {
    byType,
    payIn,
    netSales: r3(byType.sale.total - byType.sale_return.total),
    netPurchases: r3(byType.purchase.total - byType.purchase_return.total),
    collected: r3(payIn.sale - payIn.sale_return),
    paidOut: r3(payIn.purchase - payIn.purchase_return),
  };
}

/** ذمم مفتوحة (كل الفترات) */
export function openBalances(invoices) {
  let receivable = 0, payable = 0;
  invoices.forEach((inv) => {
    if (inv.type === 'sale') receivable += num(inv.balance);
    if (inv.type === 'sale_return') receivable -= num(inv.balance);
    if (inv.type === 'purchase') payable += num(inv.balance);
    if (inv.type === 'purchase_return') payable -= num(inv.balance);
  });
  return { receivable: r3(receivable), payable: r3(payable) };
}
