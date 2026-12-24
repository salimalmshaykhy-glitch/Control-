import test from 'node:test';
import assert from 'node:assert/strict';
import * as C from '../js/core.js';
import * as X from '../js/smart.js';
import { canonical, validCode } from '../js/scan.js';

const near = (x, y) => assert.ok(Math.abs(x - y) < 1e-9, `${x} ≠ ${y}`);
const ago = (n) => { const d = new Date(); d.setDate(d.getDate() - n); return C.today(d); };
const setup = () => { const st = C.emptyState(); return { st, a: C.ensureStore(st, 'أ').id, b: C.ensureStore(st, 'ب').id, p: C.ensureProduct(st, 'حليب').id }; };

test('الأقسام', () => {
  for (const [n, c] of [['حليب طازج', 'dairy'], ['عصير برتقال', 'drink'], ['برتقال', 'fresh'], ['معجون أسنان', 'care'], ['معجون طماطم', 'can'], ['أرز بسمتي', 'dry'], ['مسحوق غسيل', 'clean'], ['زيت دوار الشمس', 'can'], ['خبز', 'bread'], ['شيء غريب', 'other'], ['الطماطم', 'fresh'], ['ماء', 'drink']]) assert.equal(X.category(n).id, c, n);
});
test('إدخال عدة أغراض ونص ملصوق', () => {
  assert.deepEqual(X.parseItems('حليب، خبز، 2 بيض'), [{ name: 'حليب', qty: 1 }, { name: 'خبز', qty: 1 }, { name: 'بيض', qty: 2 }]);
  assert.deepEqual(X.parseItems('قائمة الشراء:\n• أرز بسمتي ×2 (سوق الجملة)\n• شاي\n\nلإضافتها إلى «وين أرخص»:\nhttps://x.y/#l=abc'), [{ name: 'أرز بسمتي', qty: 2 }, { name: 'شاي', qty: 1 }]);
  assert.deepEqual(X.parseItems('حليب 1,5 لتر'), [{ name: 'حليب 1,5 لتر', qty: 1 }]);
});
test('القائمة داخل الرابط', () => {
  const l = [{ name: 'أرز بسمتي', qty: 2 }, { name: 'شاي', qty: 1 }];
  assert.deepEqual(X.decodeList(X.encodeList(l)), l); assert.deepEqual(X.decodeList('%%%'), []); assert.deepEqual(X.decodeList(btoa('{"a":1}')), []);
});
test('حان وقت شرائها', () => {
  const { st, a, p } = setup();
  for (const d of [21, 14]) C.addPrice(st, { productId: p, storeId: a, price: 1, date: ago(d) });
  assert.equal(X.restock(st).length, 0); // مرتان لا تكفيان
  C.addPrice(st, { productId: p, storeId: a, price: 1, date: ago(7) });
  const [r] = X.restock(st); assert.equal(r.every, 7); assert.equal(r.since, 7);
  C.addToList(st, p); assert.equal(X.restock(st).length, 0);
});
test('حركة الأسعار تقارن المحل نفسه وتتجاهل العروض', () => {
  const { st, a, b, p } = setup();
  C.addPrice(st, { productId: p, storeId: a, price: 1, date: ago(30) }); C.addPrice(st, { productId: p, storeId: b, price: 5, date: ago(3) });
  assert.equal(X.movers(st).length, 0);
  C.addPrice(st, { productId: p, storeId: a, price: 0.5, date: ago(5), offer: true }); C.addPrice(st, { productId: p, storeId: a, price: 1.2, date: ago(1) });
  near(X.movers(st)[0].pct, 20);
});
test('التوفير', () => {
  const { st, a, b, p } = setup(); const c = C.ensureStore(st, 'ج').id;
  C.addPrice(st, { productId: p, storeId: a, price: 4, date: ago(10) }); C.addPrice(st, { productId: p, storeId: b, price: 6, date: ago(9) });
  C.addPrice(st, { productId: p, storeId: c, price: 3, qty: 2, date: ago(1) });
  let s = X.savings(st, ago(2)); near(s.saved, 4); near(s.missed, 0);
  s = X.savings(st, ago(9), ago(9)); near(s.missed, 2); near(s.saved, 0);
});
test('عرض منتهٍ لا يمثل سعر المحل', () => {
  const { st, a, p } = setup();
  C.addPrice(st, { productId: p, storeId: a, price: 2, date: ago(40) }); C.addPrice(st, { productId: p, storeId: a, price: 1, date: ago(20), offer: true });
  assert.equal(C.ranking(st, p)[0].price, 2);
  C.addPrice(st, { productId: p, storeId: a, price: 1.1, date: ago(3), offer: true }); assert.equal(C.ranking(st, p)[0].price, 1.1);
});
test('الأشهر والأدنى', () => {
  const { st, a, p } = setup(); C.addPrice(st, { productId: p, storeId: a, price: 2, date: '2026-01-31' });
  const m = X.months(st, 3, '2026-03-31'); assert.deepEqual(m.map((x) => x.key), ['2026-01', '2026-02', '2026-03']); near(m[0].total, 2);
  assert.equal(X.trend(st, p).low.price, 2);
});
test('الباركود', () => {
  assert.ok(validCode('5449000000996')); assert.ok(!validCode('5449000000997')); assert.ok(validCode('96385074')); assert.equal(canonical('036000291452'), '0036000291452'); assert.ok(validCode('036000291452'));
});
test('الباركود والعرض يبقيان في النسخة الاحتياطية والدمج', () => {
  const { st, a, p } = setup(); st.products[0].codes = ['5449000000996']; C.addPrice(st, { productId: p, storeId: a, price: 1, offer: true });
  const n = C.emptyState(); C.importData(n, JSON.parse(JSON.stringify(C.exportData(st)))); assert.equal(C.findCode(n, '5449000000996').name, 'حليب'); assert.equal(n.prices[0].offer, true);
  const q = C.ensureProduct(n, 'لبن'); C.renameProduct(n, p, 'لبن'); assert.equal(C.findCode(n, '5449000000996'), q);
});
test('أقسام أشهر الأغراض', () => {
  const want = { dairy: 'لبن المراعي|جبنة كرافت|بيض|زبدة|روب|زبادي', fresh: 'طماطم|بصل|بطاطس|موز|خيار|ليمون', meat: 'دجاج طازج|لحم غنم|سمك|روبيان', dry: 'أرز|سكر|طحين|معكرونة|عدس|شوفان', drink: 'ماء|شاي|قهوة|عصير مانجو|بيبسي', clean: 'صابون غسيل|كلوركس|مناديل|أكياس قمامة', care: 'شامبو|معجون أسنان|مزيل عرق', can: 'زيت زيتون|تونة|كاتشب|معجون طماطم', snack: 'شيبس|بسكويت|شوكولاتة|تمر', bread: 'خبز|كرواسون|توست', frozen: 'دجاج مجمد|آيسكريم', baby: 'حفاضات' };
  for (const [c, names] of Object.entries(want)) for (const n of names.split('|')) assert.equal(X.category(n).id, c, n);
});
test('اختيار المستخدم يغلب التصنيف التلقائي ويبقى في النسخة والدمج', () => {
  const { st, a, p } = setup(); assert.equal(X.catOf(st.products[0]).id, 'dairy'); st.products[0].cat = 'drink'; C.addPrice(st, { productId: p, storeId: a, price: 2 });
  assert.equal(X.catOf(st.products[0]).id, 'drink'); assert.equal(X.byCategory(st, '2000-01-01')[0].cat.id, 'drink');
  const n = C.emptyState(); C.importData(n, JSON.parse(JSON.stringify(C.exportData(st)))); assert.equal(n.products[0].cat, 'drink');
  assert.equal(X.catOf({ name: 'حليب', cat: 'zzz' }).id, 'dairy');
});
test('البحث باسم القسم', () => {
  for (const [q, c] of [['ألبان', 'dairy'], ['الالبان', 'dairy'], ['خضار', 'fresh'], ['فواكه', 'fresh'], ['منظفات', 'clean'], ['لحوم', 'meat']]) assert.ok(X.matchCategories(q).some((x) => x.id === c), q);
  assert.equal(X.matchCategories('').length, 0);
});
