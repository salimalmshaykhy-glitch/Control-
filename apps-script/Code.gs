/**
 * نظام الفواتير — الخادم على Google Apps Script
 * ------------------------------------------------
 * 1) افتح ملف Google Sheets ← الإضافات ← Apps Script، والصق هذا الملف.
 * 2) شغّل الدالة setup() مرة واحدة ووافق على الصلاحيات. انسخ الرمز السري من سجل التنفيذ.
 * 3) نشر ← نشر جديد ← تطبيق ويب: Execute as = Me ، Who has access = Anyone.
 * 4) الصق رابط /exec والرمز السري في صفحة الإعدادات في التطبيق.
 *
 * عند تعديل الكود: نشر ← إدارة عمليات النشر ← تعديل ← إصدار جديد (حتى يبقى الرابط نفسه).
 */

var SCHEMA = {
  Settings: ['key', 'value'],
  Items: ['id', 'name', 'size', 'unit', 'sellPrice', 'buyPrice', 'taxStatus', 'openingQty', 'active', 'sort', 'nameEn'],
  Parties: ['id', 'kind', 'name', 'vatNo', 'crNo', 'phone', 'address', 'notes', 'nameEn', 'addressEn'],
  Invoices: ['id', 'type', 'number', 'seq', 'date', 'partyId', 'partyName', 'partyVat', 'vatEnabled', 'vatRate', 'priceMode',
    'discountType', 'discountValue', 'gross', 'discount', 'netStandard', 'netZero', 'netExempt', 'netNoVat', 'net', 'vat', 'total',
    'paid', 'balance', 'status', 'notes', 'sourceId', 'convertedTo', 'createdAt', 'updatedAt'],
  Lines: ['id', 'invoiceId', 'itemId', 'name', 'size', 'unit', 'qty', 'price', 'taxStatus', 'gross', 'discount', 'net', 'vat', 'total', 'sort'],
  Payments: ['id', 'invoiceId', 'date', 'method', 'amount', 'ref', 'notes']
};

var NUMERIC = ['sellPrice', 'buyPrice', 'openingQty', 'sort', 'seq', 'vatRate', 'discountValue', 'gross', 'discount',
  'netStandard', 'netZero', 'netExempt', 'netNoVat', 'net', 'vat', 'total', 'paid', 'balance', 'qty', 'price', 'amount'];
var BOOLEAN = ['active', 'vatEnabled'];

// ================= الإعداد =================

function setup() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  Object.keys(SCHEMA).forEach(function (name) { ensureSheet_(ss, name); });
  var def = ss.getSheetByName('Sheet1') || ss.getSheetByName('ورقة1');
  if (def && def.getLastRow() === 0 && ss.getSheets().length > 1) ss.deleteSheet(def);
  var props = PropertiesService.getScriptProperties();
  var token = props.getProperty('TOKEN');
  if (!token) {
    token = Utilities.getUuid().replace(/-/g, '').slice(0, 20);
    props.setProperty('TOKEN', token);
  }
  Logger.log('الرمز السري (Token): ' + token);
  return token;
}

/** لتغيير الرمز السري: عدّل القيمة وشغّل الدالة */
function setToken() {
  PropertiesService.getScriptProperties().setProperty('TOKEN', 'ضع-رمزًا-جديدًا-هنا');
}

function ensureSheet_(ss, name) {
  var sh = ss.getSheetByName(name);
  var headers = SCHEMA[name];
  if (!sh) sh = ss.insertSheet(name);
  var current = sh.getLastColumn() ? sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0] : [];
  if (current.join('|') !== headers.join('|')) {
    // إضافة الأعمدة الناقصة في النهاية دون حذف بيانات
    var missing = headers.filter(function (h) { return current.indexOf(h) === -1; });
    if (!current.length || !current[0]) {
      sh.getRange(1, 1, 1, headers.length).setValues([headers]);
    } else if (missing.length) {
      sh.getRange(1, current.length + 1, 1, missing.length).setValues([missing]);
    }
  }
  sh.setFrozenRows(1);
  sh.getRange(1, 1, 1, sh.getLastColumn()).setFontWeight('bold').setBackground('#e3f1f4');
  // الأعمدة النصية بتنسيق نص عادي (حتى لا تتحول التواريخ والأرقام الضريبية)
  var hdr = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0];
  hdr.forEach(function (h, i) {
    if (NUMERIC.indexOf(h) === -1 && BOOLEAN.indexOf(h) === -1) sh.getRange(1, i + 1, sh.getMaxRows(), 1).setNumberFormat('@');
  });
  sh.setRightToLeft(true);
  return sh;
}

// ================= نقاط الدخول =================

function doGet(e) {
  return handle_(function () {
    var p = e.parameter || {};
    checkToken_(p.token);
    if (p.action === 'ping') return { name: SpreadsheetApp.getActiveSpreadsheet().getName() };
    if (p.action === 'rev') return { rev: getRev_() };
    if (p.action === 'all') return { data: readAll_(), rev: getRev_() };
    throw new Error('إجراء غير معروف');
  });
}

function doPost(e) {
  return handle_(function () {
    var body = JSON.parse(e.postData.contents || '{}');
    checkToken_(body.token);
    var lock = LockService.getScriptLock();
    lock.waitLock(30000);
    try {
      var revBefore = getRev_();
      var out;
      if (body.action === 'ops') out = applyOps_(body.ops || []);
      else if (body.action === 'importAll') out = importAll_(body.data || {});
      else throw new Error('إجراء غير معروف');
      out.revBefore = revBefore;
      out.rev = bumpRev_();
      return out;
    } finally {
      lock.releaseLock();
    }
  });
}

function handle_(fn) {
  var out;
  try {
    out = fn() || {};
    out.ok = true;
  } catch (err) {
    out = { ok: false, error: String(err && err.message ? err.message : err) };
  }
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}

function checkToken_(t) {
  var token = PropertiesService.getScriptProperties().getProperty('TOKEN');
  if (token && t !== token) throw new Error('الرمز السري غير صحيح');
}

/** رقم نسخة البيانات: يتغير مع كل كتابة، لتعرف الأجهزة متى تسحب البيانات من جديد */
function getRev_() {
  return PropertiesService.getScriptProperties().getProperty('REV') || '0';
}

function bumpRev_() {
  var rev = String(Date.now());
  PropertiesService.getScriptProperties().setProperty('REV', rev);
  return rev;
}

// ================= جداول في الذاكرة =================

function Table_(name) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  this.sh = ss.getSheetByName(name) || ensureSheet_(ss, name);
  this.name = name;
  var lastCol = Math.max(this.sh.getLastColumn(), 1);
  this.headers = this.sh.getRange(1, 1, 1, lastCol).getValues()[0].map(String);
  var missing = SCHEMA[name].some(function (h) { return this.headers.indexOf(h) === -1; }, this);
  if (!this.headers[0] || missing) {
    // ورقة جديدة أو ينقصها أعمدة أُضيفت في إصدار أحدث
    ensureSheet_(ss, name);
    this.headers = this.sh.getRange(1, 1, 1, this.sh.getLastColumn()).getValues()[0].map(String);
  }
  var last = this.sh.getLastRow();
  this.rows = last > 1 ? this.sh.getRange(2, 1, last - 1, this.headers.length).getValues() : [];
  this.origLen = this.rows.length;
  this.dirty = false;
  this.idCol = this.headers.indexOf(name === 'Settings' ? 'key' : 'id');
}

Table_.prototype.toObj = function (row) {
  var o = {};
  var self = this;
  this.headers.forEach(function (h, i) {
    var v = row[i];
    if (v instanceof Date) v = Utilities.formatDate(v, Session.getScriptTimeZone(), 'yyyy-MM-dd');
    o[h] = v;
  });
  return o;
};

Table_.prototype.toRow = function (obj) {
  return this.headers.map(function (h) {
    var v = obj[h];
    if (v === undefined || v === null) return '';
    if (NUMERIC.indexOf(h) !== -1) return v === '' ? '' : Number(v) || 0;
    if (BOOLEAN.indexOf(h) !== -1) return v === true || v === 'true' || v === 'TRUE' || v === 1;
    return String(v);
  });
};

Table_.prototype.all = function () {
  var self = this;
  return this.rows.filter(function (r) { return r[self.idCol] !== ''; }).map(function (r) { return self.toObj(r); });
};

Table_.prototype.indexOf = function (id) {
  for (var i = 0; i < this.rows.length; i++) if (String(this.rows[i][this.idCol]) === String(id)) return i;
  return -1;
};

Table_.prototype.upsert = function (obj) {
  var key = obj[this.headers[this.idCol]];
  var i = this.indexOf(key);
  var row = this.toRow(obj);
  if (i === -1) this.rows.push(row); else this.rows[i] = row;
  this.dirty = true;
};

Table_.prototype.removeWhere = function (col, value) {
  var c = this.headers.indexOf(col);
  var before = this.rows.length;
  this.rows = this.rows.filter(function (r) { return String(r[c]) !== String(value); });
  if (this.rows.length !== before) this.dirty = true;
};

Table_.prototype.replaceAll = function (objs) {
  var self = this;
  this.rows = objs.map(function (o) { return self.toRow(o); });
  this.dirty = true;
};

Table_.prototype.flush = function () {
  if (!this.dirty) return;
  var n = this.rows.length, w = this.headers.length;
  if (n) this.sh.getRange(2, 1, n, w).setValues(this.rows);
  if (this.origLen > n) this.sh.getRange(n + 2, 1, this.origLen - n, w).clearContent();
  this.origLen = n;
  this.dirty = false;
};

// ================= العمليات =================

function readAll_() {
  var out = {};
  Object.keys(SCHEMA).forEach(function (name) { out[name] = new Table_(name).all(); });
  return out;
}

function applyOps_(ops) {
  var cache = {};
  function T(name) { return cache[name] || (cache[name] = new Table_(name)); }
  var renumbered = [];

  ops.forEach(function (op) {
    switch (op.op) {
      case 'upsert':
        if (['Items', 'Parties'].indexOf(op.sheet) === -1) throw new Error('ورقة غير مسموحة');
        T(op.sheet).upsert(op.row);
        break;
      case 'delete':
        if (['Items', 'Parties'].indexOf(op.sheet) === -1) throw new Error('ورقة غير مسموحة');
        T(op.sheet).removeWhere('id', op.id);
        break;
      case 'settings':
        (op.rows || []).forEach(function (r) { T('Settings').upsert(r); });
        break;
      case 'saveInvoice':
        var inv = op.invoice;
        var invT = T('Invoices');
        var isNew = invT.indexOf(inv.id) === -1;
        if (isNew) {
          var fix = uniqueNumber_(invT, inv);
          if (fix) {
            inv.number = fix.number; inv.seq = fix.seq;
            renumbered.push({ id: inv.id, number: fix.number, seq: fix.seq });
          }
        }
        invT.upsert(inv);
        T('Lines').removeWhere('invoiceId', inv.id);
        (op.lines || []).forEach(function (l) { T('Lines').rows.push(T('Lines').toRow(l)); T('Lines').dirty = true; });
        T('Payments').removeWhere('invoiceId', inv.id);
        (op.payments || []).forEach(function (p) { T('Payments').rows.push(T('Payments').toRow(p)); T('Payments').dirty = true; });
        break;
      case 'deleteInvoice':
        T('Invoices').removeWhere('id', op.id);
        T('Lines').removeWhere('invoiceId', op.id);
        T('Payments').removeWhere('invoiceId', op.id);
        break;
      default:
        throw new Error('عملية غير معروفة: ' + op.op);
    }
  });

  Object.keys(cache).forEach(function (k) { cache[k].flush(); });
  return { renumbered: renumbered };
}

/** إذا كان رقم الفاتورة الجديدة مستخدمًا لنفس النوع (من جهاز آخر) يُعطى الرقم التالي المتاح */
function uniqueNumber_(invT, inv) {
  var cType = invT.headers.indexOf('type'), cNum = invT.headers.indexOf('number'), cSeq = invT.headers.indexOf('seq');
  var taken = false, max = 0;
  invT.rows.forEach(function (r) {
    if (r[cType] !== inv.type) return;
    if (String(r[cNum]) === String(inv.number)) taken = true;
    max = Math.max(max, Number(r[cSeq]) || 0);
  });
  if (!taken) return null;
  var digits = (String(inv.number).match(/(\d+)$/) || ['', '0001'])[1];
  var prefix = String(inv.number).slice(0, String(inv.number).length - digits.length);
  var seq = max + 1;
  var s = String(seq);
  while (s.length < digits.length) s = '0' + s;
  return { seq: seq, number: prefix + s };
}

function importAll_(data) {
  Object.keys(SCHEMA).forEach(function (name) {
    var t = new Table_(name);
    t.replaceAll(data[name] || []);
    t.flush();
  });
  return {};
}
