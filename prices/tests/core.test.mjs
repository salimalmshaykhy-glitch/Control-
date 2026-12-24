// التشغيل: node --test prices/tests/
import test from 'node:test';
import assert from 'node:assert/strict';
import * as C from '../js/core.js';
import { runTool, toDraft } from '../js/ai.js';

const setup = () => {
  const st = C.emptyState();
  const a = C.ensureStore(st, 'الواحة'), b = C.ensureStore(st, 'بقالة الحي'), p = C.ensureProduct(st, 'أرز بسمتي');
  return { st, a, b, p };
};
const near = (x, y) => assert.ok(Math.abs(x - y) < 1e-9, `${x} ≠ ${y}`);

test('قراءة الأرقام العربية والفواصل', () => {
  assert.equal(C.num('١٫٢٥٠'), 1.25); assert.equal(C.num('1,250'), 1.25); assert.equal(C.num('1,250.5'), 1250.5); assert.equal(C.num('abc'), 0);
});
test('تطابق الأسماء رغم اختلاف الكتابة', () => {
  const { st, p } = setup();
  assert.equal(C.ensureProduct(st, 'ارز  البسمتي'), p); assert.equal(st.products.length, 1);
});
test('الحكم: يوجد أرخص، مع اختلاف حجم العبوة', () => {
  const { st, a, b, p } = setup();
  C.addPrice(st, { productId: p.id, storeId: a.id, price: 6, size: 10, unit: 'kg' });
  const v = C.verdict(st, { productId: p.id, storeId: b.id, price: 3.5, size: 5, unit: 'kg' });
  assert.equal(v.kind, 'leave'); near(v.there, 3); near(v.diff, 0.5);
  assert.equal(C.verdict(st, { productId: p.id, storeId: b.id, price: 2.5, size: 5000, unit: 'g' }).kind, 'buy');
  assert.equal(C.verdict(st, { productId: p.id, storeId: b.id, price: 3, size: 5, unit: 'kg' }).kind, 'same');
  assert.equal(C.verdict(st, { productId: p.id, storeId: a.id, price: 3, size: 5, unit: 'kg' }).kind, 'only');
  assert.equal(C.verdict(st, { productId: p.id, storeId: b.id, price: 3, size: 1, unit: 'pc' }).kind, 'first');
});
test('يُعتمد آخر سعر في المحل لا أرخص سعر قديم', () => {
  const { st, a, p } = setup();
  C.addPrice(st, { productId: p.id, storeId: a.id, price: 5, date: '2026-05-01' });
  C.addPrice(st, { productId: p.id, storeId: a.id, price: 2, date: '2026-01-01' });
  assert.equal(C.ranking(st, p.id)[0].price, 5);
});
test('خطة الشراء', () => {
  const { st, a, b, p } = setup(); const s = C.ensureProduct(st, 'سكر');
  C.addPrice(st, { productId: p.id, storeId: a.id, price: 3 }); C.addPrice(st, { productId: p.id, storeId: b.id, price: 4 });
  C.addPrice(st, { productId: s.id, storeId: a.id, price: 2 }); C.addPrice(st, { productId: s.id, storeId: b.id, price: 1 });
  C.addToList(st, p.id, 2); C.addToList(st, s.id);
  const r = C.plan(st); near(r.total, 7); assert.equal(r.groups.length, 2); assert.deepEqual(r.stores.map((x) => x.total), [8, 9]);
});
test('حفظ الفاتورة يتعلم الاسم المطبوع ويشطب من القائمة', () => {
  const { st, p } = setup(); C.addToList(st, p.id);
  const d = toDraft(st, { store: 'لولو', store_id: '', date: '2026-13-40', total: 6, items: [{ raw: 'BASMATI RCE 5K', name: 'أرز بسمتي', product_id: 'x', qty: 2, size: 5, unit: 'kg', price: 3 }] });
  assert.equal(d.date, C.today()); assert.equal(d.items[0].productId, p.id);
  C.commitDraft(st, d);
  assert.equal(C.findProduct(st, 'basmati rce 5k'), p); assert.equal(st.list[0].done, true);
  near(C.spending(st).total, 6); assert.ok(C.duplicateReceipt(st, { ...d, storeId: st.receipts[0].storeId }));
});
test('الدمج عند إعادة التسمية', () => {
  const { st, a, b, p } = setup(); const q = C.ensureProduct(st, 'رز');
  C.addPrice(st, { productId: q.id, storeId: b.id, price: 1 });
  assert.equal(C.renameProduct(st, q.id, 'أرز بسمتي'), p); assert.equal(st.prices[0].productId, p.id); assert.equal(C.findProduct(st, 'رز'), p);
  C.renameStore(st, b.id, 'الواحة'); assert.equal(st.prices[0].storeId, a.id);
});
test('النسخة الاحتياطية: بلا مفتاح، ودمج بلا تكرار، وتجاهل التالف', () => {
  const { st, a, p } = setup(); st.settings.key = 'SECRET'; C.addPrice(st, { productId: p.id, storeId: a.id, price: 3 });
  const text = JSON.stringify(C.exportData(st)); assert.ok(!text.includes('SECRET'));
  const n = C.emptyState(); C.ensureStore(n, 'الواحة'); const data = JSON.parse(text);
  assert.equal(C.importData(n, data), 1); assert.equal(C.importData(n, data), 0); assert.equal(n.stores.length, 2); assert.equal(C.ranking(n, p.id).length, 1);
  data.prices.push({ id: 'z', productId: p.id, storeId: a.id, price: 'x', size: 0, unit: '?', date: '<b>' }); assert.equal(C.importData(n, data), 0);
  assert.throws(() => C.importData(n, {}));
});
test('حذف المثال يُبقي الأسعار الحقيقية', () => {
  const st = C.emptyState(); C.loadDemo(st); C.addPrice(st, { productId: 'demo-p0', storeId: 'demo-s1', price: 3 }); C.clearDemo(st);
  assert.equal(st.prices.length, 1); assert.equal(st.products[0].id, st.prices[0].productId); assert.equal(st.stores[0].name, 'بقالة الحي'); assert.equal(C.hasDemo(st), false);
});
test('أدوات الوكيل', () => {
  const { st, a, p } = setup(); C.addPrice(st, { productId: p.id, storeId: a.id, price: 3, size: 5, unit: 'kg' });
  assert.equal(runTool(st, 'search_products', { query: 'ارز' }).products[0].prices[0].price_per_kg_l_or_piece, 0.6);
  assert.ok(runTool(st, 'record_price', { product: 'أرز بسمتي', store: 'الواحة' }).error); assert.equal(st.prices.length, 1);
  assert.ok(runTool(st, 'record_price', { product: 'أرز بسمتي', store: 'سوق', price: 2 }).ok); assert.equal(st.prices[1].size, 5);
});
test('المشتريات تشمل الأغراض المفردة، وتعديل السعر يحدّث مجموع الفاتورة', () => {
  const { st, a, b, p } = setup();
  C.addPrice(st, { productId: p.id, storeId: a.id, price: 2, qty: 2 }); C.addPrice(st, { productId: p.id, storeId: a.id, price: 9, bought: false });
  const r = C.commitDraft(st, { storeId: b.id, date: C.today(), total: 0, items: [{ name: 'سكر', qty: 1, size: 1, unit: 'pc', price: 1 }, { name: 'شاي', qty: 1, size: 1, unit: 'pc', price: 2 }] });
  const g = C.purchases(st); assert.equal(g.length, 2);
  const loose = g.find((x) => !x.receipt); assert.equal(loose.rows.length, 2); near(loose.total, 4);
  const row = st.prices.find((x) => x.receiptId === r.id); C.editPrice(st, row.id, { price: 5 }); near(r.total, 7);
  C.deletePrice(st, row.id); near(r.total, 2);
  r.total = 10; C.editPrice(st, st.prices.find((x) => x.receiptId === r.id).id, { price: 3 }); near(r.total, 10);
});
test('الغرض الجديد يظهر أولًا قبل تسجيل سعره', () => {
  const st = C.emptyState(); C.loadDemo(st); st.prices.forEach((p) => { p.at -= 1000; }); C.ensureProduct(st, 'تمر');
  assert.equal(C.searchProducts(st, '')[0].name, 'تمر');
});
test('حذف غرض يحدّث فاتورته ويزيل الفاتورة الفارغة', () => {
  const st = C.emptyState(); const i = (name, price) => ({ name, qty: 1, size: 1, unit: 'pc', price });
  C.commitDraft(st, { storeName: 'سوق', date: C.today(), total: 0, items: [i('سكر', 1), i('شاي', 2)] });
  C.deleteProduct(st, C.findProduct(st, 'سكر').id); near(st.receipts[0].total, 2);
  C.deleteProduct(st, C.findProduct(st, 'شاي').id); assert.equal(st.receipts.length, 0); assert.equal(st.prices.length, 0); assert.equal(st.products.length, 0);
});
